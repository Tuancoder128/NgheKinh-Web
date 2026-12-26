import { batch, computed, signal } from '@preact/signals';
import type { Track } from '../data/model';
import * as userData from '../data/userData';
import { audioSource } from './audioCache';

// Trình phát kinh: một thẻ <audio> cho cả trang, làm giống PlaybackService + PlayerConnection bên Android
// (Media3 ExoPlayer): hàng đợi, lặp lại, hẹn giờ tắt, lưu chỗ nghe dở, điều khiển trên màn hình khoá (mediaSession.ts).

export type LoopMode =
  | { readonly kind: 'off' }
  | { readonly kind: 'all' }
  | { readonly kind: 'one' }
  /** Mỗi bài được tụng lại [count] lần rồi mới sang bài kế. */
  | { readonly kind: 'times'; readonly count: number };

export type SleepTimer =
  | { readonly kind: 'off' }
  | { readonly kind: 'endOfTrack' }
  /** Tắt lúc [endAt] (Date.now()). */
  | { readonly kind: 'at'; readonly endAt: number };

/** Lùi, tới mỗi lần bấm. */
export const SEEK_STEP_MS = 10_000;
/** Đang phát thì lưu chỗ nghe dở mỗi chừng này, để trang bị tắt ngang vẫn nghe tiếp được gần đúng chỗ. */
const SAVE_INTERVAL_MS = 10_000;
/** Hẹn giờ tắt: giảm dần âm lượng trong chừng này cuối rồi tạm dừng. */
const FADE_MS = 15_000;
/** Quá chừng này thì nút "bài trước" về đầu bài, chưa quá thì sang bài trước (như Media3). */
const MAX_SEEK_TO_PREVIOUS_MS = 3_000;

const OFFLINE_MESSAGE =
  'Điện thoại đang không có mạng nên chưa mở được bài này. Bác bật Wi-Fi hoặc 4G rồi bấm phát lại nhé.';
const WEAK_NETWORK_MESSAGE = 'Mạng đang yếu nên chưa tải được bài này. Bác đợi một lát rồi bấm phát lại nhé.';

export const queue = signal<readonly Track[]>([]);
/** Vị trí bài đang phát trong [queue]; -1 khi chưa phát gì. */
export const queueIndex = signal(-1);
export const currentTrack = computed<Track | null>(() => queue.value[queueIndex.value] ?? null);
export const isPlaying = signal(false);
export const isBuffering = signal(false);
/** Độ dài bài (mili giây): đọc từ audio, chưa có thì lấy số ghi trong danh mục. */
export const durationMs = signal(0);
export const positionMs = signal(0);
export const playbackSpeed = signal(userData.speed.value);
export const loopMode = signal<LoopMode>({ kind: 'off' });
/** Lần tụng hiện tại (bắt đầu từ 1) khi dùng lặp "times". */
export const loopIndex = signal(1);
export const sleepTimer = signal<SleepTimer>({ kind: 'off' });
/** Tăng mỗi lần tua xong: để màn hình khoá cập nhật lại vị trí. */
export const seekCount = signal(0);

/** Có bài kế: bài sau trong danh sách, hay quay vòng khi lặp cả danh sách (lặp một bài thì như không lặp). */
export const hasNext = computed(
  () => queueIndex.value >= 0 && (queueIndex.value < queue.value.length - 1 || loopMode.value.kind === 'all'),
);
export const hasPrevious = computed(() => queueIndex.value > 0 || (queueIndex.value >= 0 && loopMode.value.kind === 'all'));

/** Lỗi phát bài, để khung trang báo bằng thông báo. */
type ErrorListener = (message: string) => void;
const errorListeners: ErrorListener[] = [];
export function onPlaybackError(listener: ErrorListener): void {
  errorListeners.push(listener);
}

const audio = new Audio();
audio.preload = 'auto';

/** Muốn phát (như playWhenReady): tạm dừng vì đang tải thì vẫn là muốn phát. */
let wantsPlay = false;
/** Đã phát hết danh sách (như STATE_ENDED): bấm phát thì nghe lại bài cuối từ đầu. */
let ended = false;
/** Hẹn giờ "khi hết bài này": đã dừng ở cuối bài, bấm phát thì sang bài kế. */
let pausedAtEnd = false;
/** Chỗ cần tua tới khi audio của bài mới đọc xong thông tin. */
let pendingSeekMs = 0;
/** Bài hiện lại từ lần nghe trước khi mở lại trang ([restoreQueue]): chưa tải audio, bấm phát mới tải. */
let restored = false;
let saveTimer: number | undefined;
let sleepTimerId: number | undefined;

function sync(): void {
  const playing = wantsPlay && !audio.paused && !audio.ended && audio.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA;
  batch(() => {
    isPlaying.value = playing;
    isBuffering.value = wantsPlay && !playing && !audio.error;
  });
  if (playing) startSaving();
  else stopSaving();
}

function currentDurationMs(): number {
  const fromAudio = audio.duration;
  if (Number.isFinite(fromAudio) && fromAudio > 0) return fromAudio * 1000;
  return (currentTrack.value?.durationSec ?? 0) * 1000;
}

function currentPositionMs(): number {
  if (pendingSeekMs > 0) return pendingSeekMs;
  return audio.currentTime * 1000;
}

function saveCurrentPosition(): void {
  const track = currentTrack.value;
  if (!track) return;
  userData.savePosition(track.id, currentPositionMs(), currentDurationMs());
}

function startSaving(): void {
  if (saveTimer !== undefined) return;
  saveTimer = window.setInterval(saveCurrentPosition, SAVE_INTERVAL_MS);
}

function stopSaving(): void {
  if (saveTimer === undefined) return;
  window.clearInterval(saveTimer);
  saveTimer = undefined;
  saveCurrentPosition();
}

/** Đã nghe hết danh sách, không còn bài kế (kể cả dừng ở cuối bài cuối vì hẹn giờ "khi hết bài này"). */
export function isQueueFinished(): boolean {
  return ended || (pausedAtEnd && !hasNext.value);
}

/** Nạp bài thứ [index] của hàng đợi, tua tới [startMs]; [autoplay] thì phát luôn. */
function loadItem(index: number, startMs: number, autoplay: boolean): void {
  const track = queue.value[index];
  if (!track) return;
  ended = false;
  pausedAtEnd = false;
  restored = false;
  pendingSeekMs = startMs > 0 ? startMs : 0;
  batch(() => {
    queueIndex.value = index;
    positionMs.value = startMs;
    durationMs.value = (track.durationSec ?? 0) * 1000;
    loopIndex.value = 1;
  });
  audio.src = audioSource(track);
  audio.defaultPlaybackRate = playbackSpeed.value;
  audio.playbackRate = playbackSpeed.value;
  audio.volume = 1;
  userData.addRecent(track.id);
  userData.saveLastQueue(queue.value.map((item) => item.id), index);
  wantsPlay = autoplay;
  if (autoplay) startAudio();
  else audio.load();
  sync();
}

function startAudio(): void {
  wantsPlay = true;
  const promise = audio.play();
  promise?.catch((error: unknown) => {
    // Đổi bài giữa chừng (AbortError) thì thôi; trình duyệt chặn tự phát (NotAllowedError) thì chờ bác bấm phát.
    if (error instanceof DOMException && error.name === 'NotAllowedError') {
      wantsPlay = false;
      sync();
    }
  });
  sync();
}

/** Sang bài [index] vì bài trước đã nghe hết: xoá chỗ nghe dở của bài trước. */
function autoTransition(index: number): void {
  const previous = currentTrack.value;
  if (previous) userData.savePosition(previous.id, 0, 0);
  loadItem(index, 0, true);
}

/** Sang bài [index] do bác chọn: giữ chỗ nghe dở của bài đang nghe, phát hay dừng như trước. */
function manualTransition(index: number, play: boolean): void {
  saveCurrentPosition();
  loadItem(index, 0, play);
}

/** Hết một bài: lặp lại, sang bài kế, hay dừng hẳn khi hết danh sách. */
function onItemEnded(): void {
  const mode = loopMode.value;
  if (mode.kind === 'one' || (mode.kind === 'times' && loopIndex.value < mode.count)) {
    if (mode.kind === 'times') loopIndex.value += 1;
    audio.currentTime = 0;
    positionMs.value = 0;
    startAudio();
    return;
  }
  let next = queueIndex.value + 1;
  if (next >= queue.value.length) {
    if (mode.kind !== 'all') {
      ended = true;
      wantsPlay = false;
      positionMs.value = currentDurationMs();
      saveCurrentPosition();
      sync();
      return;
    }
    next = 0;
  }
  if (next === queueIndex.value) {
    // Lặp cả danh sách mà chỉ có một bài: nghe lại bài đó.
    audio.currentTime = 0;
    startAudio();
    return;
  }
  autoTransition(next);
}

audio.addEventListener('loadedmetadata', () => {
  if (pendingSeekMs > 0) {
    const seconds = pendingSeekMs / 1000;
    pendingSeekMs = 0;
    if (!Number.isFinite(audio.duration) || seconds < audio.duration) audio.currentTime = seconds;
  }
  durationMs.value = currentDurationMs();
});
audio.addEventListener('durationchange', () => {
  durationMs.value = currentDurationMs();
});
audio.addEventListener('timeupdate', () => {
  if (pendingSeekMs === 0) positionMs.value = audio.currentTime * 1000;
});
for (const type of ['playing', 'waiting', 'canplay', 'stalled', 'seeked']) {
  audio.addEventListener(type, sync);
}
audio.addEventListener('play', () => {
  // Máy tự phát lại (hết cuộc gọi, hết tiếng báo, trình duyệt mở lại trang ẩn…): coi như bác đã bấm phát, để nút
  // phát / tạm dừng khớp với tiếng đang nghe. Đã bấm dừng ngay sau lệnh phát thì audio đã dừng lại, bỏ qua.
  if (!audio.paused) {
    wantsPlay = true;
    ended = false;
    pausedAtEnd = false;
  }
  sync();
});
audio.addEventListener('pause', () => {
  // Máy tự dừng (cuộc gọi đến, rút tai nghe…): coi như bác đã bấm dừng. Sự kiện tới trễ sau khi đã đổi bài và phát
  // tiếp thì audio không còn dừng nữa, bỏ qua.
  if (!audio.ended && audio.paused) wantsPlay = false;
  sync();
});
audio.addEventListener('seeked', () => {
  seekCount.value += 1;
});
audio.addEventListener('ended', () => {
  // Nghe tới hết bài, kể cả khi bài sắp lặp lại: dấu "Đã nghe", bài kế của nút "Nghe tiếp".
  const track = currentTrack.value;
  if (track) userData.markHeard(track.id);
  if (sleepTimer.value.kind === 'endOfTrack') {
    // Hẹn giờ "khi hết bài này": dừng ở cuối bài; bấm phát thì nghe tiếp bài kế.
    pausedAtEnd = true;
    wantsPlay = false;
    sleepTimer.value = { kind: 'off' };
    saveCurrentPosition();
    sync();
    return;
  }
  onItemEnded();
});
audio.addEventListener('error', () => {
  if (!audio.getAttribute('src')) return;
  wantsPlay = false;
  sync();
  const code = audio.error?.code;
  const message = !navigator.onLine
    ? OFFLINE_MESSAGE
    : code === MediaError.MEDIA_ERR_NETWORK
      ? WEAK_NETWORK_MESSAGE
      : code === MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED
        ? 'Nguồn audio tạm thời không truy cập được.'
        : `Không phát được bài này (mã lỗi ${code ?? '?'}).`;
  errorListeners.forEach((listener) => listener(message));
});

// Trang sắp bị đóng hay ẩn đi (điện thoại có thể tắt trang ở nền): lưu chỗ nghe dở ngay.
window.addEventListener('pagehide', saveCurrentPosition);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') saveCurrentPosition();
});

// ---- Lệnh từ giao diện ----

/** Phát danh sách [tracks] từ bài [index], tua tới [startMs] (chỗ nghe dở). */
export function playQueue(tracks: readonly Track[], index: number, startMs: number): void {
  saveCurrentPosition();
  queue.value = tracks;
  loadItem(index, startMs, true);
}

/**
 * Hiện lại hàng đợi lúc nghe gần nhất khi mở lại trang (chỉ có ở bản web): thanh phát nhỏ có bài [index], dừng ở chỗ
 * nghe dở [startMs]. Chưa tải audio cho đỡ tốn dữ liệu: bác bấm phát mới tải. Đang có bài thì để yên.
 */
export function restoreQueue(tracks: readonly Track[], index: number, startMs: number): void {
  const track = tracks[index];
  if (!track || queueIndex.value >= 0) return;
  restored = true;
  pendingSeekMs = startMs > 0 ? startMs : 0;
  batch(() => {
    queue.value = tracks;
    queueIndex.value = index;
    positionMs.value = startMs;
    durationMs.value = (track.durationSec ?? 0) * 1000;
    loopIndex.value = 1;
  });
}

export function play(): void {
  if (queueIndex.value < 0) return;
  if (restored) {
    // Bài hiện lại từ lần trước: giờ mới tải audio, phát từ chỗ nghe dở (hay chỗ bác vừa tua tới).
    loadItem(queueIndex.value, currentPositionMs(), true);
    return;
  }
  if (pausedAtEnd) {
    pausedAtEnd = false;
    onItemEnded();
    return;
  }
  if (ended) {
    ended = false;
    audio.currentTime = 0;
    positionMs.value = 0;
  }
  if (audio.error) {
    // Lần trước lỗi (như mất mạng): nạp lại bài, phát từ chỗ đang nghe.
    const position = currentPositionMs();
    loadItem(queueIndex.value, position, true);
    return;
  }
  startAudio();
}

export function pause(): void {
  wantsPlay = false;
  audio.pause();
  sync();
}

export function togglePlayPause(): void {
  if (wantsPlay) pause();
  else play();
}

export function seekTo(ms: number): void {
  if (queueIndex.value < 0) return;
  const duration = currentDurationMs();
  const target = Math.max(0, duration > 0 ? Math.min(ms, duration) : ms);
  ended = false;
  pausedAtEnd = false;
  positionMs.value = target;
  if (audio.readyState >= HTMLMediaElement.HAVE_METADATA) {
    pendingSeekMs = 0;
    audio.currentTime = target / 1000;
  } else {
    pendingSeekMs = target;
  }
}

export function seekBack(): void {
  seekTo(currentPositionMs() - SEEK_STEP_MS);
}

export function seekForward(): void {
  seekTo(currentPositionMs() + SEEK_STEP_MS);
}

export function skipNext(): void {
  if (!hasNext.value) return;
  const next = queueIndex.value + 1 < queue.value.length ? queueIndex.value + 1 : 0;
  manualTransition(next, wantsPlay || ended || pausedAtEnd);
}

/** Quá 3 giây thì về đầu bài, ngược lại sang bài trước. */
export function skipPrevious(): void {
  if (queueIndex.value < 0) return;
  if (hasPrevious.value && currentPositionMs() <= MAX_SEEK_TO_PREVIOUS_MS) {
    const previous = queueIndex.value > 0 ? queueIndex.value - 1 : queue.value.length - 1;
    manualTransition(previous, wantsPlay || ended || pausedAtEnd);
  } else {
    seekTo(0);
  }
}

/** Phát từ đầu bài thứ [index] trong hàng đợi, như khi chọn bài trong "Danh sách". */
export function skipTo(index: number): void {
  if (index < 0 || index >= queue.value.length) return;
  if (index === queueIndex.value) {
    seekTo(0);
    play();
    return;
  }
  manualTransition(index, true);
}

export function setSpeed(speed: number): void {
  playbackSpeed.value = speed;
  audio.defaultPlaybackRate = speed;
  audio.playbackRate = speed;
  userData.setSpeed(speed);
}

export function setLoopMode(mode: LoopMode): void {
  batch(() => {
    loopMode.value = mode;
    loopIndex.value = 1;
  });
}

export function setSleepTimer(timer: SleepTimer): void {
  sleepTimer.value = timer;
  window.clearInterval(sleepTimerId);
  sleepTimerId = undefined;
  audio.volume = 1;
  if (timer.kind !== 'at') return;
  // Hẹn giờ tắt: giảm dần âm lượng trong 15 giây cuối rồi tạm dừng (iPhone không cho đổi âm lượng: dừng luôn).
  sleepTimerId = window.setInterval(() => {
    const remaining = timer.endAt - Date.now();
    if (remaining <= 0) {
      window.clearInterval(sleepTimerId);
      sleepTimerId = undefined;
      pause();
      audio.volume = 1;
      sleepTimer.value = { kind: 'off' };
    } else if (remaining <= FADE_MS) {
      audio.volume = Math.max(0, Math.min(1, remaining / FADE_MS));
    }
  }, 250);
}

/**
 * Tắt hẳn như nút ✕ ở thanh phát nhỏ: dừng phát, xoá hàng đợi (mở lại trang cũng không hiện lại); chỗ nghe dở vẫn được
 * lưu.
 */
export function close(): void {
  saveCurrentPosition();
  userData.clearLastQueue();
  setSleepTimer({ kind: 'off' });
  wantsPlay = false;
  ended = false;
  pausedAtEnd = false;
  restored = false;
  pendingSeekMs = 0;
  audio.pause();
  audio.removeAttribute('src');
  audio.load();
  batch(() => {
    queue.value = [];
    queueIndex.value = -1;
    positionMs.value = 0;
    durationMs.value = 0;
    loopIndex.value = 1;
  });
  sync();
}

/** Vị trí đang phát ngay lúc này (mili giây), chính xác hơn [positionMs] vốn chỉ cập nhật vài lần mỗi giây. */
export function livePositionMs(): number {
  return queueIndex.value < 0 ? 0 : currentPositionMs();
}

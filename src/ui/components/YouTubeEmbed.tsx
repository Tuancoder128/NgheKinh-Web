import { effect, signal } from '@preact/signals';
import { useEffect, useLayoutEffect, useRef } from 'preact/hooks';
import { isOnline } from '../../data/network';
import * as audio from '../../player/engine';
import { loadYouTubeApi, PLAYER_STATE, YOUTUBE_HOST, type PlaylistOptions, type YouTubePlayer } from '../../player/youtube';
import { useLatest } from '../hooks';
import { Icon } from '../Icon';
import { Spinner } from './Spinner';
import './YouTubeEmbed.css';

/** Video vừa bắt đầu phát, theo trình phát của YouTube; tên, kênh có thể chưa biết. */
export interface StartedVideo {
  readonly id: string;
  readonly title: string | null;
  readonly author: string | null;
  readonly durationSec: number | null;
}

/**
 * Điều khiển trình phát từ bên ngoài (bấm một video trong danh sách). Gọi ngay trong lúc bác chạm: trình duyệt thấy video
 * phát do bác chạm nên cho phát có tiếng.
 */
export interface EmbedControl {
  play(): void;
  /** Playlist trên YouTube: phát video thứ [index] (tính từ 0). */
  playAt(index: number): void;
  /** Playlist tự chọn: phát video [videoId]. */
  load(videoId: string): void;
}

interface EmbedCallbacks {
  onVideoStarted: (video: StartedVideo) => void;
  onEnded?: () => void;
  onPlayingChange?: (playing: boolean) => void;
  /** Playlist trên YouTube: trình phát đã biết mã các video (tối đa 200 video đầu); [] khi playlist không có video. */
  onPlaylist?: (videoIds: readonly string[]) => void;
  /** Playlist trên YouTube: video đang mở là video thứ [index] (tính từ 0). */
  onPlaylistIndex?: (index: number) => void;
}

interface YouTubeEmbedProps extends EmbedCallbacks {
  /** Playlist trên YouTube: trình phát chạy cả playlist. */
  playlistId?: string;
  /** Video cần phát (playlist tự chọn): đổi mã thì trình phát chuyển sang video đó. */
  videoId?: string;
  /** Màn chứa trình phát đang hiện; ẩn đi (mở màn khác) thì tạm dừng video. */
  active: boolean;
  control?: { current: EmbedControl | null };
}

/** Một màn video cần trình phát (một YouTubeEmbed). */
interface VideoRequest {
  /** Khung giữ chỗ trong màn video: trình phát dùng chung đặt đè lên đúng khung này. */
  slot: HTMLElement | null;
  readonly playlistId: string | undefined;
  /** Video đang chọn (playlist tự chọn). */
  videoId: string | undefined;
  /** Video (playlist tự chọn) đã nạp vào trình phát: không nạp lại video đang mở. */
  loadedVideo: string | null;
  readonly callbacks: { readonly current: EmbedCallbacks };
  /** Đã nạp vào trình phát lần nào chưa: rồi thì quay lại màn này chỉ để sẵn video, không tự phát lại. */
  shown: boolean;
  /** Chỗ đang xem lúc màn bị che (mở màn video khác đè lên): quay lại thì để sẵn đúng video, đúng giây đó. */
  resume: { index: number; seconds: number } | null;
  /** Video đã báo onVideoStarted: không báo lặp. */
  reported: string | null;
  playlistKnown: boolean;
}

/** Trình phát chưa cho biết các video của playlist thì hỏi lại mỗi nửa giây, chừng này lần (10 giây) rồi coi như rỗng. */
const PLAYLIST_TRIES = 20;

/** Chừng này lâu không mở màn video nào thì bỏ trình phát cho nhẹ máy; lần sau mở video thì tạo lại. */
const IDLE_DESTROY_MS = 30 * 60_000;

/** Chạm (hay Enter, Space) để thử phát khi trình duyệt chặn tự phát có tiếng. */
const TAP_EVENTS = ['touchend', 'click', 'keydown'] as const;

/** Màn video đang hiện trình phát; null khi không có. */
const shownRequest = signal<VideoRequest | null>(null);
/** Trình phát đã sẵn sàng; trước đó khung video có vòng xoay. */
const playerReady = signal(false);
/** Không nạp được trình phát (mất mạng, mạng yếu). */
const loadFailed = signal(false);
/** Tăng lên để thử nạp lại trình phát. */
const attempt = signal(0);
/** Trình duyệt chưa cho tự phát có tiếng: nhờ bác chạm nút ▶ trong khung video. */
const needsTap = signal(false);

let player: YouTubePlayer | null = null;
/** Đếm số lần tạo trình phát: trình phát cũ (đã bỏ) báo về thì không nghe. */
let generation = 0;
let creating = false;
/** Màn video có video đang nạp trong trình phát. */
let loaded: VideoRequest | null = null;
let playlistTimer = 0;
let tapArmed = false;
/** Chỗ đặt khung xem của YouTube (trong VideoHost). */
let hostElement: HTMLElement | null = null;

function readyPlayer(): YouTubePlayer | null {
  return playerReady.peek() ? player : null;
}

/**
 * YouTube có khi tự bật phụ đề tự tạo (nhất là lúc không tiếng), mà phụ đề tự tạo của bài tụng sai nhiều và che chữ có
 * sẵn trong video: tắt đi. Phụ đề do người làm (bác tự chọn) thì để nguyên.
 */
function hideAutoCaptions(target: YouTubePlayer): void {
  try {
    const track = target.getOption?.('captions', 'track') as { kind?: string } | null | undefined;
    if (track?.kind === 'asr') target.setOption?.('captions', 'track', {});
  } catch {
    // Trình phát không có phần phụ đề: thôi.
  }
}

/** Màn video [request] hiện ra: trình phát dùng chung chuyển sang màn này (VideoHost nạp video). */
function showRequest(request: VideoRequest): void {
  shownRequest.value = request;
}

/** Màn video [request] bị che hay đóng: nhớ chỗ đang xem rồi tạm dừng (theo quy định của YouTube, không phát nền). */
function hideRequest(request: VideoRequest): void {
  const target = readyPlayer();
  if (target && loaded === request) {
    const index = request.playlistId ? target.getPlaylistIndex() : 0;
    request.resume = { index: Math.max(0, index), seconds: target.getCurrentTime() || 0 };
    target.pauseVideo();
  }
  if (shownRequest.peek() === request) shownRequest.value = null;
}

/** Nạp video của màn [request] vào trình phát: lần đầu thì tự phát; quay lại màn đó thì để sẵn đúng chỗ đang xem. */
function present(target: YouTubePlayer, request: VideoRequest): void {
  window.clearInterval(playlistTimer);
  loaded = request;
  needsTap.value = false;
  request.reported = null;
  const again = request.shown;
  const resume = request.resume;
  request.shown = true;
  request.resume = null;
  // Có lúc trình phát bị tắt tiếng (YouTube nhớ cả sang lần mở sau): luôn bật tiếng trước khi phát.
  target.unMute();
  if (request.playlistId) {
    const options: PlaylistOptions = {
      list: request.playlistId,
      listType: 'playlist',
      index: resume?.index ?? 0,
      startSeconds: resume?.seconds ?? 0,
    };
    if (again) target.cuePlaylist(options);
    else target.loadPlaylist(options);
    if (!request.playlistKnown) pollPlaylist(target, request);
  } else if (request.videoId) {
    request.loadedVideo = request.videoId;
    if (again) target.cueVideoById(request.videoId, resume?.seconds ?? 0);
    else target.loadVideoById(request.videoId);
  }
}

/** Playlist tự chọn: bác chọn video khác (hay hết video, sang video kế) thì trình phát chuyển sang video đó. */
function switchVideo(request: VideoRequest): void {
  const target = readyPlayer();
  if (!target || loaded !== request || !request.videoId || request.loadedVideo === request.videoId) return;
  request.loadedVideo = request.videoId;
  target.loadVideoById(request.videoId);
}

function controlFor(request: VideoRequest): EmbedControl {
  return {
    play: () => {
      if (loaded === request) readyPlayer()?.playVideo();
    },
    playAt: (index) => {
      if (loaded === request) readyPlayer()?.playVideoAt(index);
    },
    load: (videoId) => {
      request.videoId = videoId;
      switchVideo(request);
    },
  };
}

/** Playlist: báo mã các video khi trình phát biết (thường ngay khi nạp xong); [giveUp] thì báo cả khi chưa có video. */
function reportPlaylist(target: YouTubePlayer, request: VideoRequest, giveUp: boolean): boolean {
  if (!request.playlistId || request.playlistKnown) return true;
  const ids = target.getPlaylist();
  if (ids?.length || giveUp) {
    request.playlistKnown = true;
    request.callbacks.current.onPlaylist?.(ids ?? []);
  }
  return request.playlistKnown;
}

function pollPlaylist(target: YouTubePlayer, request: VideoRequest): void {
  if (reportPlaylist(target, request, false)) return;
  let tries = 0;
  playlistTimer = window.setInterval(() => {
    tries += 1;
    if (loaded !== request || reportPlaylist(target, request, tries >= PLAYLIST_TRIES)) {
      window.clearInterval(playlistTimer);
    }
  }, 500);
}

function onStateChange(event: { target: YouTubePlayer; data: number }): void {
  const request = loaded;
  if (event.target !== player || !request) return;
  const playing = event.data === PLAYER_STATE.PLAYING;
  // Video không phát nền: màn video đã bị che (bác rời đi lúc video đang nạp) thì dừng ngay.
  if (playing && shownRequest.peek() !== request) {
    event.target.pauseVideo();
    return;
  }
  const callbacks = request.callbacks.current;
  if (request.playlistId) {
    reportPlaylist(event.target, request, false);
    const index = event.target.getPlaylistIndex();
    if (index >= 0) callbacks.onPlaylistIndex?.(index);
  }
  callbacks.onPlayingChange?.(playing);
  if (playing) {
    // Video đã phát có tiếng (trình duyệt cho tự phát, hay bác đã chạm ▶): thôi nhắc.
    needsTap.value = false;
    hideAutoCaptions(event.target);
    // Không phát chồng tiếng: video chạy thì tạm dừng bài kinh đang nghe.
    if (audio.isPlaying.peek()) audio.pause();
    const data = event.target.getVideoData?.() ?? {};
    const id = data.video_id || request.loadedVideo;
    if (id && id !== request.reported) {
      request.reported = id;
      const duration = event.target.getDuration();
      callbacks.onVideoStarted({
        id,
        title: data.title || null,
        author: data.author || null,
        durationSec: duration > 0 ? Math.round(duration) : null,
      });
    }
  }
  if (event.data === PLAYER_STATE.ENDED) callbacks.onEnded?.();
}

/**
 * Trình duyệt chặn video tự phát có tiếng (Safari trên iPhone với khung xem chưa được chạm lần nào; Chrome khi trang mở
 * thẳng từ đường dẫn, chưa được bấm). Không phát không tiếng: nhờ bác chạm nút ▶ trong khung video, chạm thẳng vào khung
 * xem thì trình duyệt nào cũng cho phát có tiếng; chạm chỗ khác trong màn video cũng thử phát luôn (Chrome cho).
 */
function onAutoplayBlocked(event: { target: YouTubePlayer }): void {
  if (event.target !== player || !loaded || shownRequest.peek() !== loaded || document.hidden) return;
  needsTap.value = true;
  armTapToPlay();
}

/**
 * Lần chạm kế tiếp trong màn video (chạm chữ, chạm lời nhắc, Enter, Space) thử phát có tiếng. Chạm dòng video hay nút thì
 * để nút đó tự làm việc của nó.
 */
function armTapToPlay(): void {
  if (tapArmed) return;
  tapArmed = true;
  const disarm = () => {
    tapArmed = false;
    for (const type of TAP_EVENTS) document.removeEventListener(type, onTap, true);
  };
  function onTap(event: Event) {
    if (event instanceof KeyboardEvent && event.key !== 'Enter' && event.key !== ' ') return;
    const element = event.target instanceof Element ? event.target : null;
    if (!element?.closest('.video-screen') || element.closest('button, a, [role="button"]')) return;
    disarm();
    const target = readyPlayer();
    if (!target || !needsTap.peek() || !loaded || shownRequest.peek() !== loaded) return;
    target.unMute();
    target.playVideo();
  }
  for (const type of TAP_EVENTS) document.addEventListener(type, onTap, true);
}

function createPlayer(): void {
  if (player || creating || !hostElement) return;
  if (!isOnline.peek()) {
    loadFailed.value = true;
    return;
  }
  creating = true;
  const mine = ++generation;
  // Trình phát của YouTube thay thẻ này bằng khung xem; Preact không quản thẻ này.
  const target = document.createElement('div');
  hostElement.append(target);
  loadYouTubeApi()
    .then((api) => {
      if (mine !== generation) {
        target.remove();
        return;
      }
      player = new api.Player(target, {
        host: YOUTUBE_HOST,
        playerVars: { rel: 0, iv_load_policy: 3, playsinline: 1, hl: 'vi', origin: location.origin },
        events: {
          onReady: (event) => {
            if (mine !== generation) return;
            creating = false;
            playerReady.value = true;
            const request = shownRequest.peek();
            if (request) present(event.target, request);
          },
          onStateChange,
          onAutoplayBlocked,
        },
      });
    })
    .catch(() => {
      if (mine !== generation) return;
      creating = false;
      target.remove();
      loadFailed.value = true;
    });
}

function destroyPlayer(): void {
  window.clearInterval(playlistTimer);
  generation += 1;
  try {
    player?.destroy();
  } catch {
    // Khung xem đã hỏng: bỏ luôn.
  }
  player = null;
  creating = false;
  loaded = null;
  playerReady.value = false;
  needsTap.value = false;
  hostElement?.replaceChildren();
}

function retryVideo(): void {
  loadFailed.value = false;
  attempt.value += 1;
}

/**
 * Trình phát chính thức của YouTube trong màn video (YouTubePlaylistPlayer, YouTubeVideoPlayer bên Android). Theo quy
 * định của YouTube, video không phát nền: trang bị ẩn (tắt màn hình, sang việc khác) hay mở màn khác thì tạm dừng.
 *
 * Đây chỉ là khung giữ chỗ: cả trang dùng chung một trình phát (VideoHost) đặt đè lên khung này. Mở ra là video tự phát
 * có tiếng. Safari trên iPhone chặn tự phát có tiếng với khung xem chưa được chạm lần nào: lần đầu bác chạm nút ▶ trong
 * khung video; từ đó cùng khung xem ấy phát các video sau (chủ đề khác, playlist khác) tự có tiếng.
 */
export function YouTubeEmbed({ playlistId, videoId, active, control, ...callbacks }: YouTubeEmbedProps) {
  const slot = useRef<HTMLDivElement>(null);
  const latest = useLatest<EmbedCallbacks>(callbacks);
  const request = useRef<VideoRequest | null>(null);
  request.current ??= {
    slot: null,
    playlistId,
    videoId,
    loadedVideo: null,
    callbacks: latest,
    shown: false,
    resume: null,
    reported: null,
    playlistKnown: false,
  };
  const self = request.current;
  if (control) control.current = controlFor(self);

  // Hiện, ẩn ngay lúc vẽ (layout effect, không đợi vẽ xong): bác vừa chạm mở màn video thì trình phát dùng chung (đã có
  // sẵn) nạp video ngay trong lúc chạm, trình duyệt dễ cho phát có tiếng hơn.
  useLayoutEffect(() => {
    self.slot = slot.current;
  }, []);

  useLayoutEffect(() => {
    if (active) showRequest(self);
    else hideRequest(self);
  }, [active]);

  useLayoutEffect(
    () => () => {
      hideRequest(self);
      if (loaded === self) loaded = null;
    },
    [],
  );

  useLayoutEffect(() => {
    self.videoId = videoId;
    switchVideo(self);
  }, [videoId]);

  const showing = shownRequest.value === self;
  const failed = loadFailed.value;
  const online = isOnline.value;
  return (
    <>
      <div class="video-player" ref={slot}>
        {showing && !failed && !playerReady.value && (
          <div class="video-player__loading">
            <Spinner size={44} stroke={4} color="#fff" />
          </div>
        )}
        {showing && failed && (
          <div class="video-player__error">
            <Icon name="wifiOff" size={32} />
            <p class="t-body-large">
              {online
                ? 'Chưa tải được video. Bác kiểm tra mạng rồi bấm "Thử lại" nhé.'
                : 'Điện thoại đang không có mạng nên chưa xem được video. Bác bật Wi-Fi hoặc 4G rồi bấm "Thử lại" nhé.'}
            </p>
            <button type="button" class="filled-button pressable" onClick={retryVideo}>
              Thử lại
            </button>
          </div>
        )}
      </div>
      {/* Lời nhắc nằm ngay dưới khung video, không che các nút của YouTube. */}
      <div class="video-sound-area" aria-live="polite">
        {showing && !failed && needsTap.value && (
          <p class="video-sound t-body-large">
            <Icon name="playArrow" size={28} />
            <span>Bác chạm vào nút ▶ ở giữa khung video để xem có tiếng nhé.</span>
          </p>
        )}
      </div>
    </>
  );
}

/**
 * Trình phát YouTube dùng chung cho cả trang, đặt đè lên khung giữ chỗ (YouTubeEmbed) của màn video đang mở; không có màn
 * video nào thì ẩn và tạm dừng. Mọi video phát trong cùng một khung xem: Safari trên iPhone cho khung xem đã được chạm
 * một lần tự phát có tiếng các video sau, còn tạo khung mới cho mỗi màn thì lần nào cũng bị chặn. Đặt trong `.screens`
 * (ScreenStack): có lớp phủ thì cũng bị `inert` như các màn.
 */
export function VideoHost() {
  const frame = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const request = shownRequest.value;
  const failed = loadFailed.value;
  const tries = attempt.value;
  const online = isOnline.value;

  useLayoutEffect(() => {
    hostElement = host.current;
    return () => {
      destroyPlayer();
      hostElement = null;
    };
  }, []);

  // Đặt trình phát đè lên khung giữ chỗ của màn video; đổi cỡ, xoay máy, chữ to lên… thì đặt lại.
  useLayoutEffect(() => {
    const element = frame.current;
    const slot = request?.slot;
    const parent = element?.parentElement;
    if (!element || !slot || !parent) return;
    const place = () => {
      const box = slot.getBoundingClientRect();
      const origin = parent.getBoundingClientRect();
      element.style.transform = `translate(${box.left - origin.left}px, ${box.top - origin.top}px)`;
      element.style.width = `${box.width}px`;
      element.style.height = `${box.height}px`;
      element.style.borderRadius = getComputedStyle(slot).borderRadius;
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(slot);
    observer.observe(parent);
    window.addEventListener('resize', place);
    // Khung giữ chỗ có thể dời mà không đổi cỡ (thanh tiêu đề cao lên khi chữ to): đặt lại đều đặn.
    const timer = window.setInterval(place, 500);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', place);
      window.clearInterval(timer);
    };
  }, [request]);

  useLayoutEffect(() => {
    if (!request) {
      readyPlayer()?.pauseVideo();
      const timer = window.setTimeout(destroyPlayer, IDLE_DESTROY_MS);
      return () => window.clearTimeout(timer);
    }
    const target = readyPlayer();
    if (target) {
      if (loaded !== request) present(target, request);
    } else if (!loadFailed.peek()) {
      createPlayer();
    }
    return undefined;
  }, [request, tries]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) readyPlayer()?.pauseVideo();
    };
    document.addEventListener('visibilitychange', onVisibility);
    // Bài kinh được bật lại (từ thanh phát nhỏ, màn hình khoá): tạm dừng video, không phát chồng tiếng.
    const stop = effect(() => {
      if (audio.isPlaying.value) readyPlayer()?.pauseVideo();
    });
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      stop();
    };
  }, []);

  // Có mạng lại thì tự thử lại.
  useEffect(() => {
    if (online && loadFailed.peek()) retryVideo();
  }, [online]);

  // Chưa có khung xem thì trình phát trong suốt: thấy vòng xoay trong khung video của màn bên dưới.
  const visible = request != null && !failed;
  return (
    <div ref={frame} class="video-host" data-hidden={visible ? undefined : ''} inert={!visible}>
      <div ref={host} class="video-player__host" />
    </div>
  );
}

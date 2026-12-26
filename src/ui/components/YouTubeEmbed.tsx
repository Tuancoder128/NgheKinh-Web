import { effect, signal } from '@preact/signals';
import { useEffect, useLayoutEffect, useRef } from 'preact/hooks';
import { isOnline } from '../../data/network';
import * as audio from '../../player/engine';
import { loadYouTubeApi, PLAYER_STATE, YOUTUBE_HOST, type YouTubePlayer } from '../../player/youtube';
import { useLatest } from '../hooks';
import { Icon } from '../Icon';
import { yieldToSound } from '../speech';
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
  /** Playlist trên YouTube: lấy lại danh sách video khi lâu quá chưa có. */
  retryPlaylist(): void;
}

interface EmbedCallbacks {
  onVideoStarted: (video: StartedVideo) => void;
  onEnded?: () => void;
  onPlayingChange?: (playing: boolean) => void;
  /** Playlist trên YouTube: mã các video (tối đa 200 video đầu); báo mỗi lần màn video nạp playlist vào trình phát. */
  onPlaylist?: (videoIds: readonly string[]) => void;
  /** Playlist trên YouTube: đã lâu (PLAYLIST_SLOW_MS) mà chưa lấy được danh sách video. */
  onPlaylistSlow?: () => void;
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
}

/** Một lần lấy danh sách video của playlist (fetchPlaylist). */
interface PlaylistFetch {
  readonly request: VideoRequest;
  /** Trình phát ẩn dựng kèm playlist; null khi trình phát của YouTube chưa tải xong. */
  player: YouTubePlayer | null;
  timer: number;
}

/** Lấy danh sách video của playlist chừng này lâu chưa xong thì báo màn video (hiện nút "Thử lại"), vẫn chờ tiếp. */
const PLAYLIST_SLOW_MS = 15_000;
/** Giữ danh sách video đã lấy chừng này lâu (playlist có thể thêm video mới): mở lại playlist trong lúc đó thì phát ngay. */
const PLAYLIST_CACHE_MS = 6 * 60 * 60_000;

/** Dựng trình phát quá chừng này chưa xong (mạng rớt giữa chừng) thì lần cần tới sau đó dựng lại từ đầu. */
const CREATE_STALE_MS = 20_000;

/**
 * Safari (mọi trình duyệt trên iPhone, iPad bên trong đều là Safari) chỉ cho khung YouTube tự phát có tiếng khi lệnh
 * phát tới khung trong vòng 1 giây từ lúc bác chạm (LocalDOMWindow::processPostMessage của WebKit). Chạm rồi mới dựng
 * trình phát thì không kịp, bác phải bấm thêm ▶; nên ở Trang chủ thì dựng sẵn. Trình duyệt khác cho phát khi trang đã
 * được chạm: không dựng sẵn cho khỏi tốn 4G.
 */
const PREPARE_AT_HOME = navigator.vendor.startsWith('Apple');
/** Mở Trang chủ chừng này rồi mới dựng sẵn trình phát, để trang tải xong phần của mình trước. */
const PREPARE_DELAY_MS = 1_000;

/**
 * Chừng này lâu không mở màn video nào thì bỏ trình phát cho nhẹ máy (nó tốn RAM gần bằng cả trang), lần sau mở video
 * thì dựng lại. Safari thì giữ lâu, vì có trình phát sẵn mới tự phát có tiếng được ([PREPARE_AT_HOME]); trình duyệt khác
 * dựng lại vẫn tự phát được, chỉ chờ thêm một chút.
 */
const IDLE_DESTROY_MS = PREPARE_AT_HOME ? 30 * 60_000 : 2 * 60_000;
/** Bác vào tụng kinh, đọc văn khấn, niệm Phật: bỏ luôn, chờ màn mới mở xong đã (trừ Safari, như trên). */
const READING_DESTROY_MS = PREPARE_AT_HOME ? IDLE_DESTROY_MS : 1_000;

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

/** Mã các video (tối đa 200 video đầu) của từng playlist trên YouTube đã lấy được, và lúc lấy. */
const playlistVideos = new Map<string, { readonly ids: readonly string[]; readonly at: number }>();
/** Màn video đang chờ lấy danh sách video của playlist: khung video hiện vòng xoay. */
const fetchingList = signal<VideoRequest | null>(null);

let player: YouTubePlayer | null = null;
/** Đếm số lần tạo trình phát: trình phát cũ (đã bỏ) báo về thì không nghe. */
let generation = 0;
let creating = false;
/** Lúc bắt đầu dựng trình phát (Date.now()). */
let creatingSince = 0;
/** Màn video có video đang nạp trong trình phát. */
let loaded: VideoRequest | null = null;
/** Lần lấy danh sách video đang chạy; mỗi lúc chỉ một. */
let fetcher: PlaylistFetch | null = null;
let tapArmed = false;
/** Chỗ đặt khung xem của YouTube (trong VideoHost). */
let hostElement: HTMLElement | null = null;
/** Chỗ đặt trình phát ẩn lấy danh sách video (trong VideoHost, dưới khung xem). */
let fetchElement: HTMLElement | null = null;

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
  // Bác vừa tìm bằng giọng nói rồi mở video: micro còn mở thì iPhone phát tiếng rất nhỏ.
  yieldToSound('sắp phát video');
  shownRequest.value = request;
}

/** Màn video [request] bị che hay đóng: nhớ chỗ đang xem rồi tạm dừng (theo quy định của YouTube, không phát nền). */
function hideRequest(request: VideoRequest): void {
  if (fetcher?.request === request) cancelFetch();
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
  needsTap.value = false;
  if (fetcher && fetcher.request !== request) cancelFetch();
  const ids = request.playlistId ? cachedVideos(request.playlistId) : null;
  if (request.playlistId && !ids) {
    // Chưa biết các video của playlist này: tạm dừng video của màn trước, lấy danh sách (fetchPlaylist), có rồi thì
    // present() lại.
    loaded = null;
    target.pauseVideo();
    if (!fetcher) fetchPlaylist(request);
    return;
  }
  loaded = request;
  request.reported = null;
  const again = request.shown;
  const resume = request.resume;
  request.shown = true;
  request.resume = null;
  // Có lúc trình phát bị tắt tiếng (YouTube nhớ cả sang lần mở sau): luôn bật tiếng trước khi phát.
  target.unMute();
  if (ids) {
    request.callbacks.current.onPlaylist?.(ids.slice());
    // Nạp danh sách mã video, không nạp theo mã playlist (xem fetchPlaylist).
    const index = Math.min(resume?.index ?? 0, ids.length - 1);
    if (again) target.cuePlaylist(ids.slice(), index, resume?.seconds ?? 0);
    else target.loadPlaylist(ids.slice(), index);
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
    retryPlaylist: () => {
      if (request.playlistId && shownRequest.peek() === request) fetchPlaylist(request);
    },
  };
}

/** Mã các video đã lấy được của playlist [listId]; null khi chưa lấy, hay đã lâu (playlist có thể thêm video mới). */
function cachedVideos(listId: string): readonly string[] | null {
  const entry = playlistVideos.get(listId);
  return entry && Date.now() - entry.at < PLAYLIST_CACHE_MS ? entry.ids : null;
}

/**
 * Lấy mã các video của playlist trên YouTube cho màn [request]: dựng một trình phát ẩn kèm playlist ấy (dưới khung xem,
 * không thấy, không chạm được), hỏi danh sách tới khi có, rồi bỏ trình phát ẩn và nạp danh sách mã video vào trình phát
 * chung. Không nạp theo mã playlist vào trình phát chung: nạp playlist khác vào trình phát đang có thì YouTube phát và
 * báo nhầm danh sách video của lần nạp trước (thử ngày 19/12/2026); trình phát mới dựng thì luôn đúng, chừng nửa giây.
 * Lâu quá chưa có thì báo màn video (nút "Thử lại") nhưng vẫn chờ tiếp.
 */
function fetchPlaylist(request: VideoRequest): void {
  const listId = request.playlistId;
  const box = fetchElement;
  if (!listId || !box) return;
  cancelFetch();
  const job: PlaylistFetch = { request, player: null, timer: 0 };
  fetcher = job;
  fetchingList.value = request;
  // Trình phát của YouTube thay thẻ này bằng khung xem ẩn.
  const target = document.createElement('div');
  box.append(target);
  loadYouTubeApi()
    .then((api) => {
      if (fetcher !== job) return;
      job.player = new api.Player(target, {
        host: YOUTUBE_HOST,
        playerVars: { listType: 'playlist', list: listId, rel: 0, playsinline: 1, hl: 'vi', origin: location.origin },
      });
    })
    .catch(() => {
      // Chưa tải được trình phát của YouTube (mạng yếu): lâu quá thì báo, bác bấm "Thử lại".
    });
  const since = Date.now();
  let warned = false;
  job.timer = window.setInterval(() => {
    if (fetcher !== job) return;
    let ids: string[] | null = null;
    try {
      ids = job.player?.getPlaylist?.() ?? null;
    } catch {
      // Trình phát ẩn chưa sẵn sàng.
    }
    if (ids?.length) {
      playlistVideos.set(listId, { ids: ids.slice(), at: Date.now() });
      cancelFetch();
      const main = readyPlayer();
      if (main && shownRequest.peek() === request) present(main, request);
      return;
    }
    if (!warned && Date.now() - since >= PLAYLIST_SLOW_MS) {
      warned = true;
      request.callbacks.current.onPlaylistSlow?.();
    }
  }, 250);
}

/** Thôi lấy danh sách video: bỏ trình phát ẩn. */
function cancelFetch(): void {
  const job = fetcher;
  if (!job) return;
  fetcher = null;
  window.clearInterval(job.timer);
  try {
    job.player?.destroy();
  } catch {
    // Khung xem ẩn đã hỏng: bỏ luôn.
  }
  fetchElement?.replaceChildren();
  if (fetchingList.peek() === job.request) fetchingList.value = null;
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
    // Vị trí của video đang mở trong danh sách mã video của playlist.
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

/** Không nạp được trình phát: chỉ báo khi bác đang chờ xem. Đang dựng sẵn thì thôi, lúc bác mở video sẽ thử lại. */
function onLoadFailed(): void {
  if (shownRequest.peek()) loadFailed.value = true;
}

function createPlayer(): void {
  if (player || creating || !hostElement) return;
  if (!isOnline.peek()) {
    onLoadFailed();
    return;
  }
  creating = true;
  creatingSince = Date.now();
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
            // Lần mở trước không nạp được, nay dựng sẵn được rồi: thôi báo lỗi.
            loadFailed.value = false;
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
      onLoadFailed();
    });
}

function destroyPlayer(): void {
  cancelFetch();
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
 * có tiếng. Safari trên iPhone chặn tự phát có tiếng với khung xem chưa được chạm lần nào, trừ khi trình phát đã dựng
 * sẵn trước lúc bác chạm mở màn video (PREPARE_AT_HOME). Bị chặn thì bác chạm nút ▶ trong khung video một lần; từ đó
 * cùng khung xem ấy phát các video sau (chủ đề khác, playlist khác) tự có tiếng.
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
  const fetching = fetchingList.value === self;
  const failed = loadFailed.value;
  const online = isOnline.value;
  return (
    <>
      <div class="video-player" ref={slot}>
        {showing && !failed && (!playerReady.value || fetching) && (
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
 * (ScreenStack): có lớp phủ thì cũng bị `inert` như các màn. [atHome]: đang ở Trang chủ, nơi có hàng thẻ chủ đề;
 * [reading]: đang ở màn tụng kinh, văn khấn, niệm Phật.
 */
export function VideoHost({ atHome, reading }: { atHome: boolean; reading: boolean }) {
  const frame = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const fetchBox = useRef<HTMLDivElement>(null);
  const request = shownRequest.value;
  const fetching = request != null && fetchingList.value === request;
  const failed = loadFailed.value;
  const tries = attempt.value;
  const online = isOnline.value;
  const prepare = PREPARE_AT_HOME && atHome && online;

  useLayoutEffect(() => {
    hostElement = host.current;
    fetchElement = fetchBox.current;
    return () => {
      destroyPlayer();
      hostElement = null;
      fetchElement = null;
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
    if (creating && Date.now() - creatingSince > CREATE_STALE_MS) destroyPlayer();
    if (!request) {
      readyPlayer()?.pauseVideo();
      const timer = prepare
        ? window.setTimeout(createPlayer, PREPARE_DELAY_MS)
        : window.setTimeout(destroyPlayer, reading ? READING_DESTROY_MS : IDLE_DESTROY_MS);
      return () => window.clearTimeout(timer);
    }
    // Playlist của kênh chưa biết các video: lấy danh sách ngay, cùng lúc với dựng trình phát chung.
    if (request.playlistId && !cachedVideos(request.playlistId) && fetcher?.request !== request) fetchPlaylist(request);
    const target = readyPlayer();
    if (target) {
      if (loaded !== request) present(target, request);
    } else if (!loadFailed.peek()) {
      createPlayer();
    }
    return undefined;
  }, [request, tries, prepare, reading]);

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

  // Có mạng lại thì tự thử lại: nạp trình phát, lấy danh sách video đang chờ.
  useEffect(() => {
    if (!online) return;
    if (loadFailed.peek()) retryVideo();
    const waiting = fetcher?.request;
    if (waiting && shownRequest.peek() === waiting) fetchPlaylist(waiting);
  }, [online]);

  // Chưa có khung xem thì trình phát trong suốt: thấy vòng xoay trong khung video của màn bên dưới.
  const visible = request != null && !failed;
  return (
    <div
      ref={frame}
      class="video-host"
      data-hidden={visible ? undefined : ''}
      data-fetching={fetching ? '' : undefined}
      inert={!visible || fetching}
    >
      {/* Trình phát ẩn lấy danh sách video của playlist (fetchPlaylist): nằm dưới khung xem. */}
      <div ref={fetchBox} class="video-player__fetch" aria-hidden="true" inert />
      <div ref={host} class="video-player__host" />
    </div>
  );
}

// Trình phát chính thức của YouTube (IFrame Player API), như bản Android phát hành, và tên video hỏi qua oEmbed. Chỉ khai
// báo phần dùng tới.

export interface YouTubePlayer {
  playVideo(): void;
  pauseVideo(): void;
  mute(): void;
  unMute(): void;
  loadVideoById(videoId: string, startSeconds?: number): void;
  /** Nạp video, để sẵn ở giây [startSeconds], không tự phát. */
  cueVideoById(videoId: string, startSeconds?: number): void;
  /**
   * Nạp danh sách mã video rồi phát video thứ [index] (tính từ 0). Không nạp theo mã playlist (list, listType) vào trình
   * phát đang có: YouTube phát và báo nhầm danh sách video của lần nạp trước.
   */
  loadPlaylist(videoIds: string[], index?: number, startSeconds?: number): void;
  /** Như loadPlaylist nhưng để sẵn video thứ [index] ở giây [startSeconds], không tự phát. */
  cuePlaylist(videoIds: string[], index?: number, startSeconds?: number): void;
  /** Phát video thứ [index] (tính từ 0) của playlist đang nạp. */
  playVideoAt(index: number): void;
  /** Giây đang xem của video đang mở. */
  getCurrentTime(): number;
  /**
   * Mã các video của playlist đang nạp, theo thứ tự; trình phát chỉ biết tối đa 200 video đầu (MAX_EMBED_PLAYLIST).
   * Trình phát dựng kèm playlist (playerVars list) cho biết đúng danh sách sau chừng nửa giây.
   */
  getPlaylist(): string[] | null;
  /** Vị trí (tính từ 0) của video đang mở trong playlist. */
  getPlaylistIndex(): number;
  getPlayerState(): number;
  /** Có ở trình phát nhưng chưa ghi trong tài liệu của YouTube: mã, tên và kênh của video đang phát. */
  getVideoData?(): { video_id?: string; title?: string; author?: string };
  /** Chưa ghi trong tài liệu của YouTube: đọc, đặt tuỳ chọn của một phần trình phát, như phụ đề ('captions', 'track'). */
  getOption?(module: string, option: string): unknown;
  setOption?(module: string, option: string, value: unknown): void;
  getDuration(): number;
  destroy(): void;
}

interface PlayerEvent {
  readonly target: YouTubePlayer;
  readonly data: number;
}

interface PlayerOptions {
  host?: string;
  width?: string;
  height?: string;
  videoId?: string;
  playerVars?: Record<string, string | number>;
  events?: {
    onReady?: (event: { target: YouTubePlayer }) => void;
    onStateChange?: (event: PlayerEvent) => void;
    onError?: (event: PlayerEvent) => void;
    /**
     * Trình duyệt chặn video tự phát (tham số autoplay, loadVideoById, playVideo…), thường vì phát có tiếng khi bác chưa
     * chạm vào khung video: Safari trên iPhone chặn với khung video chưa được chạm lần nào, Chrome chặn khi trang chưa
     * được bấm lần nào.
     */
    onAutoplayBlocked?: (event: { target: YouTubePlayer }) => void;
  };
}

interface YouTubeApi {
  Player: new (element: HTMLElement, options: PlayerOptions) => YouTubePlayer;
}

declare global {
  interface Window {
    YT?: YouTubeApi;
    onYouTubeIframeAPIReady?: () => void;
  }
}

/** Trạng thái của trình phát (YT.PlayerState). */
export const PLAYER_STATE = { ENDED: 0, PLAYING: 1, PAUSED: 2, BUFFERING: 3, CUED: 5 } as const;

/** Trình phát ở chế độ riêng tư hơn của YouTube: chưa bấm xem thì chưa ghi cookie. */
export const YOUTUBE_HOST = 'https://www.youtube-nocookie.com';

let loading: Promise<YouTubeApi> | null = null;

/** Nạp trình phát của YouTube một lần cho cả trang; mất mạng thì báo lỗi, lần sau gọi lại sẽ nạp lại. */
export function loadYouTubeApi(): Promise<YouTubeApi> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  loading ??= new Promise<YouTubeApi>((resolve, reject) => {
    const script = document.createElement('script');
    const previous = window.onYouTubeIframeAPIReady;
    const fail = () => {
      window.clearTimeout(timer);
      script.remove();
      loading = null;
      reject(new Error('Không nạp được trình phát YouTube'));
    };
    // Mạng chập chờn: chờ lâu quá thì báo lỗi để bác bấm "Thử lại", không chờ mãi.
    const timer = window.setTimeout(fail, 20_000);
    window.onYouTubeIframeAPIReady = () => {
      window.clearTimeout(timer);
      previous?.();
      if (window.YT?.Player) resolve(window.YT);
      else fail();
    };
    script.src = 'https://www.youtube.com/iframe_api';
    script.async = true;
    script.onerror = fail;
    document.head.append(script);
  });
  return loading;
}

/** Trang xem trên YouTube của một playlist. */
export function youTubePlaylistUrl(playlistId: string): string {
  return `https://www.youtube.com/playlist?list=${encodeURIComponent(playlistId)}`;
}

/** Trình phát của YouTube chỉ cho biết chừng này video đầu của một playlist. */
export const MAX_EMBED_PLAYLIST = 200;

/** Tên và kênh của một video (fetchYouTubeOEmbed bên Android). */
export interface VideoInfo {
  readonly title: string;
  readonly author: string | null;
}

/** Mỗi lúc chỉ hỏi tên chừng này video, cho đỡ nghẽn khi mạng yếu. */
const MAX_INFO_REQUESTS = 3;
const INFO_TIMEOUT_MS = 15_000;
const infoCache = new Map<string, Promise<VideoInfo | null>>();
const infoQueue: (() => void)[] = [];
let infoRequests = 0;

/**
 * Tên, kênh của video [videoId], hỏi YouTube qua oEmbed (cách chính thức, không cần khoá); null khi không hỏi được.
 * Mỗi video chỉ hỏi một lần mỗi lần mở trang; hỏi hỏng (như mất mạng) thì lần gọi sau hỏi lại.
 */
export function fetchVideoInfo(videoId: string): Promise<VideoInfo | null> {
  let request = infoCache.get(videoId);
  if (!request) {
    request = inTurn(() => requestVideoInfo(videoId));
    infoCache.set(videoId, request);
    void request.then((info) => {
      if (!info) infoCache.delete(videoId);
    });
  }
  return request;
}

/** Chạy [task] khi tới lượt: đang có đủ MAX_INFO_REQUESTS lần hỏi thì chờ một lần hỏi xong. */
async function inTurn<T>(task: () => Promise<T>): Promise<T> {
  if (infoRequests < MAX_INFO_REQUESTS) infoRequests++;
  else await new Promise<void>((resolve) => infoQueue.push(resolve));
  try {
    return await task();
  } finally {
    // Nhường lượt cho lần hỏi đang chờ; không còn ai chờ thì bớt một lần đang hỏi.
    const next = infoQueue.shift();
    if (next) next();
    else infoRequests--;
  }
}

async function requestVideoInfo(videoId: string): Promise<VideoInfo | null> {
  const watchUrl = `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`;
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), INFO_TIMEOUT_MS);
  try {
    const response = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(watchUrl)}`, {
      credentials: 'omit',
      signal: controller.signal,
    });
    if (!response.ok) return null;
    const data = (await response.json()) as { title?: unknown; author_name?: unknown } | null;
    const title = typeof data?.title === 'string' ? data.title.trim() : '';
    if (!title) return null;
    const author = typeof data?.author_name === 'string' ? data.author_name.trim() : '';
    return { title, author: author || null };
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

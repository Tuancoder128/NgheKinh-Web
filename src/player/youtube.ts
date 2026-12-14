// Trình phát chính thức của YouTube (IFrame Player API), như bản Android phát hành. Chỉ khai báo phần dùng tới.

export interface YouTubePlayer {
  playVideo(): void;
  pauseVideo(): void;
  loadVideoById(videoId: string, startSeconds?: number): void;
  getPlayerState(): number;
  /** Có ở trình phát nhưng chưa ghi trong tài liệu của YouTube: mã, tên và kênh của video đang phát. */
  getVideoData?(): { video_id?: string; title?: string; author?: string };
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

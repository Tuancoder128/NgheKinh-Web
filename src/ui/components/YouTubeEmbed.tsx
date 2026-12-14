import { effect } from '@preact/signals';
import { useEffect, useRef, useState } from 'preact/hooks';
import { isOnline } from '../../data/network';
import * as audio from '../../player/engine';
import { loadYouTubeApi, PLAYER_STATE, YOUTUBE_HOST, type YouTubePlayer } from '../../player/youtube';
import { useLatest } from '../hooks';
import { Icon } from '../Icon';
import './YouTubeEmbed.css';

/** Video vừa bắt đầu phát, theo trình phát của YouTube; tên, kênh có thể chưa biết. */
export interface StartedVideo {
  readonly id: string;
  readonly title: string | null;
  readonly author: string | null;
  readonly durationSec: number | null;
}

/** Điều khiển trình phát từ bên ngoài (bấm lại video đang mở trong danh sách thì phát tiếp). */
export interface EmbedControl {
  play(): void;
}

interface YouTubeEmbedProps {
  /** Playlist trên YouTube: trình phát chạy cả playlist. */
  playlistId?: string;
  /** Video cần phát (playlist tự chọn): đổi mã thì trình phát chuyển sang video đó. */
  videoId?: string;
  /** Màn chứa trình phát đang hiện; ẩn đi (mở màn khác) thì tạm dừng video. */
  active: boolean;
  control?: { current: EmbedControl | null };
  onVideoStarted: (video: StartedVideo) => void;
  onEnded?: () => void;
  onPlayingChange?: (playing: boolean) => void;
}

/**
 * Trình phát chính thức của YouTube đặt trong trang (YouTubePlaylistPlayer, YouTubeVideoPlayer bên Android). Theo quy
 * định của YouTube, video không phát nền: trang bị ẩn (tắt màn hình, sang việc khác) hay mở màn khác thì tạm dừng.
 */
export function YouTubeEmbed({ playlistId, videoId, active, control, onVideoStarted, onEnded, onPlayingChange }: YouTubeEmbedProps) {
  const host = useRef<HTMLDivElement>(null);
  const player = useRef<YouTubePlayer | null>(null);
  const ready = useRef(false);
  /** Video đã nạp vào trình phát (playlist tự chọn). */
  const loaded = useRef<string | null>(null);
  const wanted = useLatest(videoId);
  const callbacks = useLatest({ onVideoStarted, onEnded, onPlayingChange });
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const online = isOnline.value;

  const pauseVideo = () => {
    if (ready.current) player.current?.pauseVideo();
  };

  if (control) control.current = { play: () => ready.current && player.current?.playVideo() };

  useEffect(() => {
    const container = host.current;
    if (!container || failed) return;
    if (!isOnline.peek()) {
      setFailed(true);
      return;
    }
    let cancelled = false;
    let reported: string | null = null;
    // Trình phát của YouTube thay thẻ này bằng khung xem; Preact không quản thẻ này.
    const target = document.createElement('div');
    container.append(target);
    loadYouTubeApi()
      .then((api) => {
        if (cancelled) return;
        player.current = new api.Player(target, {
          host: YOUTUBE_HOST,
          width: '100%',
          height: '100%',
          playerVars: {
            autoplay: 1,
            rel: 0,
            iv_load_policy: 3,
            playsinline: 1,
            hl: 'vi',
            origin: location.origin,
            ...(playlistId ? { listType: 'playlist', list: playlistId } : {}),
          },
          events: {
            onReady: (event) => {
              ready.current = true;
              const id = wanted.current;
              if (!playlistId && id) {
                loaded.current = id;
                event.target.loadVideoById(id);
              }
            },
            onStateChange: (event) => {
              const playing = event.data === PLAYER_STATE.PLAYING;
              callbacks.current.onPlayingChange?.(playing);
              if (playing) {
                // Không phát chồng tiếng: video chạy thì tạm dừng bài kinh đang nghe.
                if (audio.isPlaying.peek()) audio.pause();
                const data = event.target.getVideoData?.() ?? {};
                const id = data.video_id || loaded.current;
                if (id && id !== reported) {
                  reported = id;
                  const duration = event.target.getDuration();
                  callbacks.current.onVideoStarted({
                    id,
                    title: data.title || null,
                    author: data.author || null,
                    durationSec: duration > 0 ? Math.round(duration) : null,
                  });
                }
              }
              if (event.data === PLAYER_STATE.ENDED) callbacks.current.onEnded?.();
            },
          },
        });
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
      ready.current = false;
      loaded.current = null;
      player.current?.destroy();
      player.current = null;
      target.remove();
    };
  }, [playlistId, attempt, failed]);

  // Chọn video khác trong danh sách: trình phát chuyển sang video đó.
  useEffect(() => {
    if (playlistId || !videoId || !ready.current || loaded.current === videoId) return;
    loaded.current = videoId;
    player.current?.loadVideoById(videoId);
  }, [videoId]);

  useEffect(() => {
    if (!active) pauseVideo();
  }, [active]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) pauseVideo();
    };
    document.addEventListener('visibilitychange', onVisibility);
    // Bài kinh được bật lại (từ thanh phát nhỏ, màn hình khoá): tạm dừng video, không phát chồng tiếng.
    const stop = effect(() => {
      if (audio.isPlaying.value) pauseVideo();
    });
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      stop();
    };
  }, []);

  // Có mạng lại thì tự thử lại.
  useEffect(() => {
    if (!online || !failed) return;
    setFailed(false);
    setAttempt((count) => count + 1);
  }, [online]);

  const retry = () => {
    setFailed(false);
    setAttempt((count) => count + 1);
  };

  return (
    <div class="video-player">
      <div class="video-player__host" ref={host} />
      {failed && (
        <div class="video-player__error">
          <Icon name="wifiOff" size={32} />
          <p class="t-body-large">
            {online
              ? 'Chưa tải được video. Bác kiểm tra mạng rồi bấm "Thử lại" nhé.'
              : 'Điện thoại đang không có mạng nên chưa xem được video. Bác bật Wi-Fi hoặc 4G rồi bấm "Thử lại" nhé.'}
          </p>
          <button type="button" class="filled-button pressable" onClick={retry}>
            Thử lại
          </button>
        </div>
      )}
    </div>
  );
}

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

/** Điều khiển trình phát từ bên ngoài (bấm một video trong danh sách). */
export interface EmbedControl {
  play(): void;
  /** Playlist trên YouTube: phát video thứ [index] (tính từ 0). */
  playAt(index: number): void;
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
  /** Playlist trên YouTube: trình phát đã biết mã các video (tối đa 200 video đầu); [] khi playlist không có video. */
  onPlaylist?: (videoIds: readonly string[]) => void;
  /** Playlist trên YouTube: video đang mở là video thứ [index] (tính từ 0). */
  onPlaylistIndex?: (index: number) => void;
}

/** Trình phát chưa cho biết các video của playlist thì hỏi lại mỗi nửa giây, chừng này lần (10 giây) rồi coi như rỗng. */
const PLAYLIST_TRIES = 20;

/**
 * Trình duyệt chặn video tự phát có tiếng: 'muted' video đang phát không tiếng, chờ bác bấm nút bật tiếng; 'tap' không
 * tự phát được (hay không bật tiếng được từ ngoài khung video), bác chạm nút ▶ của YouTube trong khung video.
 */
type SoundState = 'normal' | 'muted' | 'tap';

/** Bấm "bật tiếng" xong mà trong chừng này video dừng hay bị chặn thì trình duyệt không cho bật tiếng từ ngoài khung video. */
const UNMUTE_GRACE_MS = 3_000;

/**
 * Phát không tiếng thì YouTube có khi tự bật phụ đề tự tạo, mà phụ đề tự tạo của bài tụng sai nhiều và che chữ có sẵn
 * trong video: có tiếng rồi thì tắt đi. Phụ đề do người làm (bác tự chọn) thì để nguyên.
 */
function hideAutoCaptions(target: YouTubePlayer): void {
  try {
    const track = target.getOption?.('captions', 'track') as { kind?: string } | null | undefined;
    if (track?.kind === 'asr') target.setOption?.('captions', 'track', {});
  } catch {
    // Trình phát không có phần phụ đề: thôi.
  }
}

/**
 * Trình phát chính thức của YouTube đặt trong trang (YouTubePlaylistPlayer, YouTubeVideoPlayer bên Android). Theo quy
 * định của YouTube, video không phát nền: trang bị ẩn (tắt màn hình, sang việc khác) hay mở màn khác thì tạm dừng.
 *
 * Mở ra là video tự phát. Trình duyệt trên điện thoại hay chặn video tự phát có tiếng (Safari trên iPhone luôn chặn,
 * Chrome chặn khi trang mở thẳng từ đường dẫn, chưa được bấm lần nào); khi đó video phát không tiếng (được phép) và
 * dưới khung video hiện nút to "Bấm vào đây để bật tiếng".
 */
export function YouTubeEmbed({
  playlistId,
  videoId,
  active,
  control,
  onVideoStarted,
  onEnded,
  onPlayingChange,
  onPlaylist,
  onPlaylistIndex,
}: YouTubeEmbedProps) {
  const host = useRef<HTMLDivElement>(null);
  const player = useRef<YouTubePlayer | null>(null);
  const ready = useRef(false);
  /** Video đã nạp vào trình phát (playlist tự chọn). */
  const loaded = useRef<string | null>(null);
  const wanted = useLatest(videoId);
  const callbacks = useLatest({ onVideoStarted, onEnded, onPlayingChange, onPlaylist, onPlaylistIndex });
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const online = isOnline.value;
  const [sound, setSoundState] = useState<SoundState>('normal');
  const soundRef = useRef<SoundState>('normal');
  /** Lúc bác bấm "bật tiếng" lần gần nhất. */
  const unmutedAt = useRef(0);
  const isActive = useLatest(active);

  const setSound = (next: SoundState) => {
    soundRef.current = next;
    setSoundState(next);
  };

  const pauseVideo = () => {
    if (ready.current) player.current?.pauseVideo();
  };

  // Trình duyệt chặn video tự phát có tiếng: cho phát không tiếng (được phép), kèm nút bật tiếng. Không tiếng cũng bị
  // chặn (iPhone đang tiết kiệm pin), hay vừa bấm bật tiếng mà trình duyệt vẫn chặn: trả lại tiếng và nhờ bác chạm nút ▶
  // của YouTube, chạm ngay trong khung video thì trình duyệt nào cũng cho phát có tiếng.
  const onAutoplayBlocked = (target: YouTubePlayer) => {
    // Trình phát đã bỏ (rời màn video), đã mở màn khác hay trang đang ẩn thì thôi, không tự phát.
    if (player.current !== target || !isActive.current || document.hidden) return;
    if (soundRef.current === 'normal' && Date.now() - unmutedAt.current > UNMUTE_GRACE_MS) {
      setSound('muted');
      target.mute();
      target.playVideo();
    } else {
      setSound('tap');
      target.unMute();
    }
  };

  // Bấm nút bật tiếng: trang đã được bấm nên Chrome cho bật tiếng. Safari không cho thì video dừng, khi đó nhắc bác chạm
  // nút ▶ trong khung video (xem onStateChange).
  const turnOnSound = () => {
    const target = player.current;
    if (!target || !ready.current) return;
    unmutedAt.current = Date.now();
    setSound('normal');
    target.unMute();
    hideAutoCaptions(target);
    if (target.getPlayerState() !== PLAYER_STATE.PLAYING) target.playVideo();
  };

  if (control) {
    control.current = {
      play: () => ready.current && player.current?.playVideo(),
      playAt: (index) => ready.current && player.current?.playVideoAt(index),
    };
  }

  useEffect(() => {
    const container = host.current;
    if (!container || failed) return;
    if (!isOnline.peek()) {
      setFailed(true);
      return;
    }
    let cancelled = false;
    let reported: string | null = null;
    let playlistKnown = false;
    let playlistTimer = 0;
    // Trình phát mới: tự phát lại có tiếng như thường, trình duyệt chặn thì mới phát không tiếng.
    unmutedAt.current = 0;
    setSound('normal');
    // Playlist: báo mã các video khi trình phát biết (thường ngay lúc sẵn sàng); [giveUp] thì báo cả khi chưa có video.
    const reportPlaylist = (target: YouTubePlayer, giveUp: boolean): boolean => {
      if (!playlistId || playlistKnown) return true;
      const ids = target.getPlaylist();
      if (ids?.length || giveUp) {
        playlistKnown = true;
        callbacks.current.onPlaylist?.(ids ?? []);
      }
      return playlistKnown;
    };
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
              if (!reportPlaylist(event.target, false)) {
                let tries = 0;
                playlistTimer = window.setInterval(() => {
                  tries += 1;
                  if (reportPlaylist(event.target, tries >= PLAYLIST_TRIES)) window.clearInterval(playlistTimer);
                }, 500);
              }
            },
            onStateChange: (event) => {
              if (playlistId) {
                reportPlaylist(event.target, false);
                const index = event.target.getPlaylistIndex();
                if (index >= 0) callbacks.current.onPlaylistIndex?.(index);
              }
              const playing = event.data === PLAYER_STATE.PLAYING;
              callbacks.current.onPlayingChange?.(playing);
              // Bác đã chạm nút ▶ trong khung video: video phát có tiếng, thôi nhắc.
              if (playing && soundRef.current === 'tap') {
                setSound('normal');
                hideAutoCaptions(event.target);
              }
              // Vừa bấm bật tiếng thì video dừng: trình duyệt không cho bật tiếng từ ngoài khung video.
              if (
                event.data === PLAYER_STATE.PAUSED &&
                soundRef.current === 'normal' &&
                Date.now() - unmutedAt.current < UNMUTE_GRACE_MS
              ) {
                setSound('tap');
              }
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
            onAutoplayBlocked: (event) => onAutoplayBlocked(event.target),
          },
        });
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
      window.clearInterval(playlistTimer);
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
    <>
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
      {/* Nút bật tiếng nằm ngay dưới khung video, không che các nút của YouTube. */}
      <div class="video-sound-area" aria-live="polite">
        {!failed && sound === 'muted' && (
          <button type="button" class="video-sound pressable" onClick={turnOnSound}>
            <Icon name="volumeUp" size={28} />
            <span class="video-sound__text">
              <span class="t-body-medium">Video đang tắt tiếng</span>
              <span class="t-title-medium">Bấm vào đây để bật tiếng</span>
            </span>
          </button>
        )}
        {!failed && sound === 'tap' && (
          <p class="video-sound video-sound--hint t-body-large">
            <Icon name="playArrow" size={28} />
            <span>Bác chạm vào nút ▶ ở giữa khung video để xem có tiếng nhé.</span>
          </p>
        )}
      </div>
    </>
  );
}

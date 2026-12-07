import { effect } from '@preact/signals';
import { catalogIndex, trackSubtitle } from '../data/catalog';
import { artworkUrl } from './artwork';
import * as player from './engine';

/**
 * Điều khiển trên màn hình khoá, thông báo đang phát, tai nghe bluetooth (Media Session API): tên bài, người tụng,
 * ảnh bìa, phát / tạm dừng, bài trước / bài kế, lùi / tới 10 giây, kéo thanh phát.
 */
export function startMediaSession(): void {
  if (!('mediaSession' in navigator)) return;
  const session = navigator.mediaSession;

  const handlers: [MediaSessionAction, MediaSessionActionHandler][] = [
    ['play', () => player.play()],
    ['pause', () => player.pause()],
    ['stop', () => player.close()],
    ['previoustrack', () => player.skipPrevious()],
    ['seekbackward', (details) => player.seekTo(player.livePositionMs() - (details.seekOffset ?? 10) * 1000)],
    ['seekforward', (details) => player.seekTo(player.livePositionMs() + (details.seekOffset ?? 10) * 1000)],
    ['seekto', (details) => details.seekTime != null && player.seekTo(details.seekTime * 1000)],
  ];
  for (const [action, handler] of handlers) {
    try {
      session.setActionHandler(action, handler);
    } catch {
      // Trình duyệt chưa có nút này.
    }
  }

  // Nút "bài kế" chỉ hiện khi có bài kế.
  effect(() => {
    const hasNext = player.hasNext.value;
    try {
      session.setActionHandler('nexttrack', hasNext ? () => player.skipNext() : null);
    } catch {
      // Trình duyệt chưa có nút này.
    }
  });

  effect(() => {
    const track = player.currentTrack.value;
    if (!track) {
      session.metadata = null;
      return;
    }
    const category = catalogIndex.value?.categoryById.get(track.categoryId) ?? null;
    const artwork = artworkUrl(category);
    session.metadata = new MediaMetadata({
      title: track.title,
      artist: trackSubtitle(track),
      album: category?.title ?? 'Nghe Kinh',
      artwork: artwork ? [{ src: artwork, sizes: '512x512', type: 'image/png' }] : [],
    });
  });

  effect(() => {
    const hasTrack = player.currentTrack.value != null;
    const playing = player.isPlaying.value || player.isBuffering.value;
    session.playbackState = !hasTrack ? 'none' : playing ? 'playing' : 'paused';
  });

  effect(() => {
    // Theo dõi các giá trị đổi vị trí phát; đọc vị trí thật ngay lúc đó.
    const duration = player.durationMs.value;
    const rate = player.playbackSpeed.value;
    void player.isPlaying.value;
    void player.seekCount.value;
    void player.queueIndex.value;
    if (!session.setPositionState) return;
    try {
      if (duration > 0) {
        session.setPositionState({
          duration: duration / 1000,
          playbackRate: rate,
          position: Math.min(player.livePositionMs(), duration) / 1000,
        });
      } else {
        session.setPositionState();
      }
    } catch {
      // Vị trí chưa hợp lệ (đang nạp bài).
    }
  });
}

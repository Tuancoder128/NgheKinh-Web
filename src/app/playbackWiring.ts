import { effect, untracked } from '@preact/signals';
import { catalogIndex } from '../data/catalog';
import { dropResumedExcept, showText } from '../data/messages';
import { keepListenedAudio } from '../data/userData';
import { CACHE_AFTER_MS, cacheTrack, reconcileAudioCache } from '../player/audioCache';
import * as player from '../player/engine';
import { paletteStyle, playerPaletteOf } from '../player/palette';
import { isDarkTheme, PAGE_BAR_COLORS, setStatusBarColor } from './appearance';
import { overlays } from './nav';

/** Màn đang phát đang mở (có bài để phát). */
export function isPlayerShown(): boolean {
  return overlays.value.includes('player') && player.currentTrack.value != null;
}

/**
 * Nối trình phát với khung trang: báo lỗi phát bằng thông báo; sang bài khác thì bỏ thẻ "Nghe tiếp từ…" của bài cũ;
 * cất bài đã nghe vào máy để nghe khi không có mạng;
 * màu theo bài (biến --pl-* trên :root, để cả các bảng kéo lên nằm ngoài màn đang phát cũng dùng được); màu thanh
 * trạng thái của điện thoại theo màn đang hiện.
 */
export function startPlaybackWiring(): void {
  // Lời báo lỗi phát dài, để lâu cho người lớn tuổi kịp đọc.
  player.onPlaybackError((message) => showText(message, true));

  effect(() => {
    const track = player.currentTrack.value;
    if (track) untracked(() => dropResumedExcept(track.id));
  });

  effect(() => {
    const track = player.currentTrack.value;
    if (!track) return; // Tắt bài thì giữ màu cũ, để màn đang phát thu xuống không đổi màu giữa chừng.
    const category = catalogIndex.value?.categoryById.get(track.categoryId);
    const style = document.documentElement.style;
    for (const [name, value] of Object.entries(paletteStyle(playerPaletteOf(category)))) style.setProperty(name, value);
  });

  // Nghe khi không có mạng: bài nghe liền quá nửa phút thì cất vào máy (xem audioCache.ts).
  effect(() => {
    const track = player.currentTrack.value;
    if (!track || !player.isPlaying.value || !keepListenedAudio.value) return;
    const timer = window.setTimeout(() => void cacheTrack(track), CACHE_AFTER_MS);
    return () => window.clearTimeout(timer);
  });
  // Lúc trang vừa mở còn bận nạp danh mục: đối chiếu bài đã cất sau đó một lát.
  window.setTimeout(() => void reconcileAudioCache(), 5_000);

  effect(() => {
    const track = player.currentTrack.value;
    if (track && overlays.value.includes('player')) {
      setStatusBarColor(playerPaletteOf(catalogIndex.value?.categoryById.get(track.categoryId)).top);
    } else {
      setStatusBarColor(isDarkTheme.value ? PAGE_BAR_COLORS.dark : PAGE_BAR_COLORS.light);
    }
  });
}

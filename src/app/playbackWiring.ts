import { effect, untracked } from '@preact/signals';
import { catalogIndex, type CatalogIndex } from '../data/catalog';
import { dropResumedExcept, showText } from '../data/messages';
import { clearLastQueue, countPlay, keepListenedAudio, lastQueue, positionOf } from '../data/userData';
import { isoDate, today } from '../domain/localDate';
import { CACHE_AFTER_MS, cacheTrack } from '../player/audioCache';
import * as player from '../player/engine';
import { paletteStyle, playerPaletteOf } from '../player/palette';
import { isDarkTheme, PAGE_BAR_COLORS, setStatusBarColor } from './appearance';
import { overlays } from './nav';
import { tidyStoredAudio } from './storedAudio';

/** Nghe liền chừng này thì tính là hôm nay đã nghe bài đó, cho mục "Bài hay nghe" ở Của tôi. */
const PLAY_COUNT_AFTER_MS = 60_000;

/** Màn đang phát đang mở (có bài để phát). */
export function isPlayerShown(): boolean {
  return overlays.value.includes('player') && player.currentTrack.value != null;
}

/**
 * Nối trình phát với khung trang: báo lỗi phát bằng thông báo; sang bài khác thì bỏ thẻ "Nghe tiếp từ…" của bài cũ;
 * cất bài tụng đã nghe vào máy để nghe khi không có mạng; đếm số ngày đã nghe từng bài; mở lại trang thì hiện lại bài nghe
 * gần nhất ở thanh phát nhỏ; màu theo bài (biến --pl-* trên :root, để cả các bảng kéo lên nằm ngoài màn đang phát cũng
 * dùng được); màu thanh trạng thái của điện thoại theo màn đang hiện.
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

  // Nghe khi không có mạng: bài tụng nghe liền quá nửa phút thì trang tự cất vào máy (xem audioCache.ts).
  effect(() => {
    const track = player.currentTrack.value;
    if (!track || !player.isPlaying.value || !keepListenedAudio.value) return;
    const timer = window.setTimeout(() => cacheTrack(track), CACHE_AFTER_MS);
    return () => window.clearTimeout(timer);
  });
  // Dọn bài đã cất, mỗi lần mở trang một lần: đọc xong danh mục một lát mới dọn, lúc trang đã thôi bận.
  let tidied = false;
  effect(() => {
    const index = catalogIndex.value;
    if (!index || tidied) return;
    tidied = true;
    window.setTimeout(() => void tidyStoredAudio(index), 5_000);
  });

  // "Bài hay nghe" ở Của tôi: bài nghe liền một phút thì tính là hôm nay đã nghe (mỗi ngày tính một lần).
  effect(() => {
    const track = player.currentTrack.value;
    if (!track || !player.isPlaying.value) return;
    const timer = window.setTimeout(() => countPlay(track.id, isoDate(today())), PLAY_COUNT_AFTER_MS);
    return () => window.clearTimeout(timer);
  });

  // Mở lại trang: thanh phát nhỏ hiện lại bài nghe gần nhất, dừng ở chỗ nghe dở (đọc xong danh mục mới biết bài).
  let restoreChecked = false;
  effect(() => {
    const index = catalogIndex.value;
    if (!index || restoreChecked) return;
    restoreChecked = true;
    untracked(() => restoreLastQueue(index));
  });

  effect(() => {
    const track = player.currentTrack.value;
    if (track && overlays.value.includes('player')) {
      setStatusBarColor(playerPaletteOf(catalogIndex.value?.categoryById.get(track.categoryId)).top);
    } else {
      setStatusBarColor(isDarkTheme.value ? PAGE_BAR_COLORS.dark : PAGE_BAR_COLORS.light);
    }
  });
}

/**
 * Hiện lại hàng đợi lúc nghe gần nhất, khi bài đang nghe trong đó vẫn còn trong danh mục và còn chỗ nghe dở (nghe hết
 * bài, hay mới nghe vài giây, thì thôi).
 */
function restoreLastQueue(index: CatalogIndex): void {
  const last = lastQueue.value;
  if (!last || player.currentTrack.value) return;
  const id = last.ids[last.index];
  const resumeMs = id == null ? 0 : positionOf(id);
  const tracks = last.ids.flatMap((item) => index.trackById.get(item) ?? []);
  const at = tracks.findIndex((track) => track.id === id);
  if (resumeMs > 0 && at >= 0) player.restoreQueue(tracks, at, resumeMs);
  else clearLastQueue();
}

import type { CatalogIndex } from '../data/catalog';
import { showComingSoon, showText, type UserMessage } from '../data/messages';
import type { Category, Track } from '../data/model';
import { chantProgress, favoriteSet, lastChant, toggleFavorite, unhideInstallFab } from '../data/userData';
import * as player from '../player/engine';
import { playTracks } from '../player/playTracks';
import { FEATURES } from './features';
import { navigate, openOverlay, screens } from './nav';

/** Phát danh sách [tracks] từ bài [index] rồi mở màn đang phát (onOpenPlayer bên Android). */
export function playAndOpen(tracks: readonly Track[], index: number): void {
  playTracks(tracks, index);
  openOverlay('player');
}

/**
 * Nghe tiếp bài [track] ở chỗ nghe dở rồi mở màn đang phát (hàng "Nghe tiếp chỗ đang dở" ở Trang chủ). Bài đó đang ở
 * thanh phát nhỏ (tạm dừng, hay hiện lại từ lần trước) thì phát tiếp; không thì phát cả chủ đề của bài, từ bài đó, để
 * nghe hết phần này thì sang phần kế (như Kinh Địa Tạng – Phần 1/6 rồi Phần 2/6).
 */
export function continueListening(track: Track, index: CatalogIndex): void {
  if (player.currentTrack.value?.id === track.id) {
    player.play();
    openOverlay('player');
    return;
  }
  const tracks = index.tracksIn(track.categoryId);
  const at = tracks.findIndex((item) => item.id === track.id);
  if (at >= 0) playAndOpen(tracks, at);
  else playAndOpen([track], 0);
}

/** Mở bài tụng [id]; [resume] thì tụng tiếp ngay chỗ dở lần trước, không hỏi lại (thẻ "Tụng tiếp" ở Trang chủ). */
export function openChant(id: string, resume = false): void {
  if (FEATURES.chant) navigate({ name: 'chant', id, resume });
  else showComingSoon();
}

/** Mở lại trang trong chừng này thời gian sau khi trang bị ẩn giữa lúc đang tụng thì vào thẳng bài đang tụng. */
const REOPEN_WITHIN_MS = 30 * 60 * 1000;

/**
 * Trang vừa bị tắt giữa lúc bác đang tụng (máy tự tắt trang chạy nền, bác lỡ tay vuốt đóng) mà bác mở lại ngay, trong
 * 30 phút: vào thẳng bài đó, đúng chỗ đang tụng, không phải bấm "Tụng tiếp" (chỉ có ở bản web). Chỉ khi mở trang trơn
 * (biểu tượng trên màn hình chính, địa chỉ trang) và trang không đọc lại được các màn đã mở (tải lại trang thì đã về
 * đúng màn rồi). Quá 30 phút thì về Trang chủ như thường, bài vẫn ở hàng "Tụng tiếp".
 */
export function reopenRecentChant(now: number = Date.now()): void {
  const last = lastChant.peek();
  const list = screens.peek();
  if (!last || !FEATURES.chant || list.length !== 1 || list[0]?.route.name !== 'home') return;
  const since = now - Date.parse(last.at);
  if (!(since >= 0 && since <= REOPEN_WITHIN_MS) || !chantProgress.peek().has(last.id)) return;
  navigate({ name: 'chant', id: last.id, resume: true });
  showText('Trang mở lại đúng chỗ bác đang tụng lúc nãy.', true);
}

/** Mở bài văn khấn [id] để đọc. */
export function openPrayer(id: string): void {
  if (FEATURES.prayer) navigate({ name: 'prayer', id });
  else showComingSoon();
}

/** Mở một chủ đề: chủ đề gồm bài nghe thì mở danh sách bài; chủ đề gồm video thì xem video. */
export function openCategory(category: Category): void {
  if (category.videos.length === 0) navigate({ name: 'category', id: category.id });
  else openVideos(category.id);
}

/** Mở chuyên đề [id] (như "Các đời Đức Pháp chủ"). */
export function openSpotlight(id: string): void {
  if (FEATURES.spotlight) navigate({ name: 'spotlight', id });
  else showComingSoon();
}

/** Mở tiểu sử một vị trong chuyên đề. */
export function openBiography(id: string): void {
  if (FEATURES.spotlight) navigate({ name: 'biography', id });
  else showComingSoon();
}

/** Xem video: playlist của kênh hay của một vị thầy, chủ đề gồm video, video nổi bật (YouTubePlaylistKey bên Android). */
export function openVideos(id: string): void {
  if (FEATURES.video) navigate({ name: 'videos', id });
  else showComingSoon();
}

/** Bấm nút trên thông báo (AppViewModel.onMessageAction bên Android). */
export function onMessageAction(message: UserMessage): void {
  switch (message.kind) {
    case 'resumed':
      // "Nghe từ đầu": chỉ khi vẫn đang ở bài đó.
      if (player.currentTrack.value?.id === message.trackId) player.seekTo(0);
      break;
    case 'unfavorited':
      // "Lấy lại" bài vừa bỏ lưu.
      if (!favoriteSet.value.has(message.trackId)) toggleFavorite(message.trackId, false);
      break;
    case 'installFabHidden':
      // "Hiện lại" nút nổi thêm vào màn hình chính vừa lỡ tay ẩn.
      unhideInstallFab();
      break;
    case 'updateReady':
      // "Tải lại": mở bản mới. Các màn đang mở nhớ trong phiên (nav.ts) nên bác về đúng màn đang xem.
      location.reload();
      break;
    case 'text':
      break;
  }
}

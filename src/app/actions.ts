import { showComingSoon, type UserMessage } from '../data/messages';
import type { Category, Track } from '../data/model';
import { favoriteSet, toggleFavorite } from '../data/userData';
import * as player from '../player/engine';
import { playTracks } from '../player/playTracks';
import { FEATURES } from './features';
import { navigate, openOverlay } from './nav';

/** Phát danh sách [tracks] từ bài [index] rồi mở màn đang phát (onOpenPlayer bên Android). */
export function playAndOpen(tracks: readonly Track[], index: number): void {
  playTracks(tracks, index);
  openOverlay('player');
}

/** Mở bài tụng [id]; [resume] thì tụng tiếp ngay chỗ dở lần trước, không hỏi lại (thẻ "Tụng tiếp" ở Trang chủ). */
export function openChant(id: string, resume = false): void {
  if (FEATURES.chant) navigate({ name: 'chant', id, resume });
  else showComingSoon();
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
      if (!favoriteSet.value.has(message.trackId)) toggleFavorite(message.trackId);
      break;
    case 'text':
      break;
  }
}

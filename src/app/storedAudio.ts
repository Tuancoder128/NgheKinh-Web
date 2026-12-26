import { showStoreFull, showText } from '../data/messages';
import type { Track } from '../data/model';
import type { CatalogIndex } from '../data/catalog';
import { megabytes } from '../domain/text';
import { cachedAudio, keepTrack, tidyAudioCache } from '../player/audioCache';
import * as player from '../player/engine';
import { playTracks } from '../player/playTracks';
import { closeOverlay, openOverlay, overlays, replaceOverlay } from './nav';

// Bài có sẵn trong máy (chỉ có ở bản web): nút "Cất vào máy" ở màn đang phát, bảng các bài đã cất (StoredAudio.tsx).
// Tải, cất, dọn thế nào thì xem src/player/audioCache.ts.

export const STORED_SHEET = 'stored-audio';

/** Mở bảng các bài có sẵn trong máy: từ Cài đặt, thẻ báo mất mạng, hay màn đang phát. */
export function openStoredAudio(): void {
  openOverlay(STORED_SHEET);
}

/** Phát bài [index] trong các bài có sẵn trong máy [tracks], rồi hiện màn đang phát. */
export function playStored(tracks: readonly Track[], index: number): void {
  playTracks(tracks, index);
  // Bảng mở chồng lên màn đang phát thì đóng bảng là thấy; mở từ chỗ khác thì màn đang phát thay chỗ của bảng.
  if (overlays.peek().includes('player')) closeOverlay(STORED_SHEET);
  else replaceOverlay('player');
}

/** Bác bấm "Cất vào máy": tải bài [track] về máy; xong, hết chỗ hay không tải được đều báo. */
export async function keepOnDevice(track: Track): Promise<void> {
  if (!navigator.onLine) {
    showText('Điện thoại đang không có mạng. Khi có mạng, bác bấm “Cất vào máy” lại nhé.', true);
    return;
  }
  switch (await keepTrack(track)) {
    case 'stored':
      showText(`Đã cất vào máy bài “${track.title}”. Không có mạng bác vẫn nghe được.`, true);
      break;
    case 'full':
      if (Object.keys(cachedAudio.peek()).length > 0) showStoreFull();
      else showText('Máy gần hết chỗ trống nên chưa cất được bài này. Có mạng thì bác vẫn nghe như thường.', true);
      break;
    case 'failed':
      showText(`Chưa cất được bài “${track.title}”. Bác xem lại mạng, rồi bấm “Cất vào máy” lần nữa nhé.`, true);
      break;
    case 'cancelled':
      break;
  }
}

/** Dọn các bài đã cất, lúc mở trang; có xoá bài giảng cất từ trước thì báo cho bác biết. */
export async function tidyStoredAudio(index: CatalogIndex): Promise<void> {
  const { count, bytes } = await tidyAudioCache(index.trackById, player.currentTrack.peek()?.id ?? null);
  if (count === 0) return;
  showText(
    `Đã xoá ${count} bài giảng cất sẵn (chừng ${megabytes(bytes)} MB) cho nhẹ máy. Muốn giữ bài nào, bác mở bài đó rồi bấm “Cất vào máy”.`,
    true,
  );
}

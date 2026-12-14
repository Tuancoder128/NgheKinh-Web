import { showText } from '../data/messages';
import type { Chant, Prayer, Track } from '../data/model';
import { hashOf, type Route } from './nav';

// Gửi một bài cho người thân (chỉ có ở bản web): người nhận bấm đường dẫn là mở đúng bài.

/**
 * Mở bảng chia sẻ của điện thoại để bác chọn Zalo, Messenger, tin nhắn…; máy không có bảng đó (như máy tính chạy
 * Firefox) thì chép đường dẫn để bác dán vào tin nhắn.
 */
async function share(route: Route, title: string, text: string): Promise<void> {
  const url = location.href.split('#')[0] + hashOf(route);
  // Gọi ngay khi bấm nút (chưa chờ gì): trình duyệt chỉ mở bảng chia sẻ khi người dùng vừa bấm.
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share({ title, text, url });
      return;
    } catch (error) {
      // Bác đóng bảng chia sẻ: thôi, không báo gì.
      if (error instanceof DOMException && error.name === 'AbortError') return;
      // Trình duyệt không mở được bảng chia sẻ: chép đường dẫn như trên máy tính.
    }
  }
  try {
    await navigator.clipboard.writeText(`${text}\n${url}`);
    showText('Đã chép đường dẫn bài này. Bác mở Zalo, dán vào tin nhắn rồi gửi nhé.', true);
  } catch {
    showText(`Bác chép đường dẫn này để gửi nhé: ${url}`, true);
  }
}

/** Gửi một bài nghe: người nhận mở đường dẫn là thấy bài, bấm "Nghe bài này" là nghe. */
export function shareTrack(track: Track): void {
  const by = track.reciter ? ` (${track.reciter})` : '';
  void share({ name: 'track', id: track.id }, track.title, `Cùng nghe ${track.title}${by} trên Nghe Kinh`);
}

/** Gửi một bài tụng theo lời. */
export function shareChant(chant: Chant): void {
  void share({ name: 'chant', id: chant.id }, chant.title, `Cùng tụng ${chant.title} trên Nghe Kinh`);
}

/** Gửi một bài văn khấn. */
export function sharePrayer(prayer: Prayer): void {
  void share({ name: 'prayer', id: prayer.id }, prayer.title, `${prayer.title} trên Nghe Kinh`);
}

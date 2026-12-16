import { signal } from '@preact/signals';
import { showText } from '../data/messages';
import type { Chant, Prayer, Track } from '../data/model';
import { hashOf, openOverlay, type Route } from './nav';

// Gửi một bài cho người thân (chỉ có ở bản web): bấm "Gửi cho người thân" thì mở bảng gửi (ShareSheet) với các cách gửi
// to, rõ: Facebook, bảng chia sẻ của điện thoại (Zalo, Messenger…), tin nhắn, chép đường dẫn. Người nhận bấm đường dẫn
// là mở đúng bài.

/** Mã lớp phủ của bảng gửi. */
export const SHARE_SHEET = 'share';

/** Bài đang gửi. */
export interface ShareRequest {
  /** Tên bài, cho bảng chia sẻ của điện thoại. */
  readonly title: string;
  /** Lời gửi kèm, như "Cùng nghe Kinh Địa Tạng – Phần 1/6 (Thầy Thích Thông Lai) trên Nghe Kinh". */
  readonly text: string;
  /** Đường dẫn người nhận bấm vào. */
  readonly url: string;
}

export const shareRequest = signal<ShareRequest | null>(null);

/**
 * Đường dẫn gửi đi. Bản build có trang xem trước riêng cho từng bài (s/…, tạo lúc build trong scripts/sharePages.ts):
 * Facebook, Zalo, Messenger hiện đúng tên bài và ảnh, bấm vào là mở bài. Lúc chạy thử (npm run dev) chưa có trang đó
 * nên gửi thẳng địa chỉ của màn (#/…), địa chỉ này vẫn mở được.
 */
function shareUrl(route: Route, page: string): string {
  const base = location.href.split('#')[0];
  return import.meta.env.PROD ? new URL(page, base).href : base + hashOf(route);
}

function openShare(route: Route, page: string, title: string, text: string): void {
  shareRequest.value = { title, text, url: shareUrl(route, page) };
  openOverlay(SHARE_SHEET);
}

/** Gửi một bài nghe: người nhận mở đường dẫn là thấy bài, bấm "Nghe bài này" là nghe. */
export function shareTrack(track: Track): void {
  const by = track.reciter ? ` (${track.reciter})` : '';
  openShare({ name: 'track', id: track.id }, `s/nghe/${track.id}.html`, track.title, `Cùng nghe ${track.title}${by} trên Nghe Kinh`);
}

/** Gửi một bài tụng theo lời. */
export function shareChant(chant: Chant): void {
  openShare({ name: 'chant', id: chant.id }, `s/tung-kinh/${chant.id}.html`, chant.title, `Cùng tụng ${chant.title} trên Nghe Kinh`);
}

/** Gửi một bài văn khấn. */
export function sharePrayer(prayer: Prayer): void {
  openShare({ name: 'prayer', id: prayer.id }, `s/van-khan/${prayer.id}.html`, prayer.title, `${prayer.title} trên Nghe Kinh`);
}

/**
 * Trang chia sẻ của Facebook: trên máy tính mở trang đăng bài, trên điện thoại mở Facebook. Facebook không nhận lời gửi
 * kèm (chỉ đường dẫn): khung xem trước lấy tên bài, ảnh từ trang xem trước của bài.
 */
export function facebookShareUrl(request: ShareRequest): string {
  return `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(request.url)}`;
}

/** Tin nhắn điện thoại có sẵn lời và đường dẫn ("sms:?&body=" mở được cả trên Android lẫn iPhone). */
export function smsUrl(request: ShareRequest): string {
  return `sms:?&body=${encodeURIComponent(`${request.text}\n${request.url}`)}`;
}

/** Máy có bảng chia sẻ (Zalo, Messenger, tin nhắn…): điện thoại, máy tính bảng, vài trình duyệt trên máy tính. */
export function canShareWithDevice(): boolean {
  return typeof navigator.share === 'function';
}

/**
 * Mở bảng chia sẻ của máy. Gọi ngay khi bấm nút (chưa chờ gì): trình duyệt chỉ mở bảng khi người dùng vừa bấm. Trả về
 * true khi đã gửi; false khi bác đóng bảng mà chưa chọn, hay máy không mở được.
 */
export async function shareWithDevice(request: ShareRequest): Promise<boolean> {
  if (!canShareWithDevice()) return false;
  try {
    await navigator.share({ title: request.title, text: request.text, url: request.url });
    return true;
  } catch {
    return false;
  }
}

/** Chép lời và đường dẫn để bác dán vào tin nhắn ở bất cứ đâu. */
export async function copyShare(request: ShareRequest): Promise<void> {
  try {
    await navigator.clipboard.writeText(`${request.text}\n${request.url}`);
    showText('Đã chép lời và đường dẫn. Bác mở Zalo, Messenger hay Facebook, dán vào tin nhắn rồi gửi nhé.', true);
  } catch {
    showText(`Bác chép đường dẫn này để gửi nhé: ${request.url}`, true);
  }
}

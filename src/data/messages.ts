import { signal } from '@preact/signals';
import { formatClock } from '../domain/text';

/**
 * Thông báo dùng chung toàn trang (như UserMessages.kt bên Android): nơi nào cần báo thì thêm vào hàng đợi, khung trang
 * hiện lần lượt từng cái rồi báo lại là đã hiện.
 */
export type UserMessage =
  /** [long]: hiện lâu hơn, cho lời dài (như báo mất mạng) để người lớn tuổi kịp đọc. */
  | { readonly kind: 'text'; readonly id: number; readonly text: string; readonly long: boolean }
  /** "Nghe tiếp từ 12:34" khi mở bài [trackId] đang nghe dở, kèm nút nghe từ đầu. */
  | { readonly kind: 'resumed'; readonly id: number; readonly positionMs: number; readonly trackId: string }
  /** Vừa bỏ lưu bài [trackId], kèm nút "Lấy lại" phòng khi chạm nhầm vào hình trái tim. */
  | { readonly kind: 'unfavorited'; readonly id: number; readonly trackId: string; readonly title: string }
  /** Vừa ẩn nút nổi "Thêm Nghe Kinh vào màn hình chính", kèm nút "Hiện lại" phòng khi chạm nhầm vào dấu ✕. */
  | { readonly kind: 'installFabHidden'; readonly id: number }
  /** Bản mới của trang đã tải xong (src/app/update.ts), kèm nút "Tải lại" để dùng ngay. */
  | { readonly kind: 'updateReady'; readonly id: number };

export function displayText(message: UserMessage): string {
  switch (message.kind) {
    case 'text':
      return message.text;
    case 'resumed':
      return `Nghe tiếp từ ${formatClock(message.positionMs)}`;
    case 'unfavorited':
      return `Đã bỏ lưu bài “${message.title}”`;
    case 'installFabHidden':
      return 'Đã ẩn nút thêm vào màn hình chính. Khi cần, bác vào Cài đặt để thêm.';
    case 'updateReady':
      return 'Đã có bản mới của Nghe Kinh. Bác bấm “Tải lại” để dùng bản mới.';
  }
}

export function actionLabel(message: UserMessage): string | null {
  switch (message.kind) {
    case 'text':
      return null;
    case 'resumed':
      return 'Nghe từ đầu';
    case 'unfavorited':
      return 'Lấy lại';
    case 'installFabHidden':
      return 'Hiện lại';
    case 'updateReady':
      return 'Tải lại';
  }
}

export const messages = signal<readonly UserMessage[]>([]);
// Các hàm thêm, bớt thông báo đọc hàng đợi bằng peek(): gọi từ trong một effect cũng không làm effect đó theo dõi
// (rồi tự kích lại) chính hàng đợi nó vừa sửa.

let nextId = 0;

export function showText(text: string, long = false): void {
  messages.value = [...messages.peek(), { kind: 'text', id: ++nextId, text, long }];
}

export function showResumed(positionMs: number, trackId: string): void {
  messages.value = [...messages.peek(), { kind: 'resumed', id: ++nextId, positionMs, trackId }];
}

export function showUnfavorited(trackId: string, title: string): void {
  messages.value = [...messages.peek(), { kind: 'unfavorited', id: ++nextId, trackId, title }];
}

export function showInstallFabHidden(): void {
  messages.value = [...messages.peek(), { kind: 'installFabHidden', id: ++nextId }];
}

export function showUpdateReady(): void {
  if (messages.peek().some((message) => message.kind === 'updateReady')) return;
  messages.value = [...messages.peek(), { kind: 'updateReady', id: ++nextId }];
}

export function markShown(id: number): void {
  messages.value = messages.peek().filter((message) => message.id !== id);
}

/** Đã sang bài [trackId]: bỏ các thông báo "Nghe tiếp từ…" của bài khác, không còn đúng nữa. */
export function dropResumedExcept(trackId: string): void {
  messages.value = messages.peek().filter((message) => message.kind !== 'resumed' || message.trackId === trackId);
}

/** Chỗ chưa làm xong ở bản web: báo nhẹ nhàng thay vì không phản hồi gì. */
export const COMING_SOON = 'Phần này đang được làm, bác chờ ít hôm nữa nhé.';

export function showComingSoon(): void {
  if (!messages.peek().some((message) => message.kind === 'text' && message.text === COMING_SOON)) {
    showText(COMING_SOON);
  }
}

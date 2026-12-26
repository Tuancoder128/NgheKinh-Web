import { signal } from '@preact/signals';
import { formatClock } from '../domain/text';
import type { RemovedChantProgress } from './userData';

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
  /** Vừa xoá chỗ tụng dở của bài [title], kèm nút "Lấy lại" phòng khi chạm nhầm vào thùng rác. */
  | {
      readonly kind: 'chantRemoved';
      readonly id: number;
      readonly title: string;
      readonly removed: RemovedChantProgress;
    }
  /** Vừa ẩn nút nổi "Thêm Nghe Kinh vào màn hình chính", kèm nút "Hiện lại" phòng khi chạm nhầm vào dấu ✕. */
  | { readonly kind: 'installFabHidden'; readonly id: number }
  /** Bấm "Cất vào máy" mà chỗ cất đã đầy, kèm nút mở bảng các bài có sẵn trong máy. */
  | { readonly kind: 'storeFull'; readonly id: number };

export function displayText(message: UserMessage): string {
  switch (message.kind) {
    case 'text':
      return message.text;
    case 'resumed':
      return `Nghe tiếp từ ${formatClock(message.positionMs)}`;
    case 'unfavorited':
      return `Đã bỏ lưu bài “${message.title}”`;
    case 'chantRemoved':
      return `Đã xoá chỗ tụng dở của bài “${message.title}”`;
    case 'installFabHidden':
      return 'Đã ẩn nút thêm vào màn hình chính. Khi cần, bác vào Cài đặt để thêm.';
    case 'storeFull':
      return 'Chỗ cất bài trong máy đã đầy. Bác xoá bớt bài cũ, rồi bấm “Cất vào máy” lại nhé.';
  }
}

export function actionLabel(message: UserMessage): string | null {
  switch (message.kind) {
    case 'text':
      return null;
    case 'resumed':
      return 'Nghe từ đầu';
    case 'unfavorited':
    case 'chantRemoved':
      return 'Lấy lại';
    case 'installFabHidden':
      return 'Hiện lại';
    case 'storeFull':
      return 'Xoá bớt';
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

/** Xoá liền mấy bài thì chỉ báo bài vừa xoá, không chờ các thẻ báo trước hiện hết: "Lấy lại" luôn là của bài đó. */
export function showChantRemoved(title: string, removed: RemovedChantProgress): void {
  const others = messages.peek().filter((message) => message.kind !== 'chantRemoved');
  messages.value = [...others, { kind: 'chantRemoved', id: ++nextId, title, removed }];
}

export function showInstallFabHidden(): void {
  messages.value = [...messages.peek(), { kind: 'installFabHidden', id: ++nextId }];
}

export function showStoreFull(): void {
  messages.value = [...messages.peek(), { kind: 'storeFull', id: ++nextId }];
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

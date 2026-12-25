/**
 * Đưa tiêu điểm tới tên màn (thẻ h1), để trình đọc màn hình đọc ngay màn vừa mở và phím Tab đi tiếp từ đầu màn. Không
 * cuộn trang; tên màn không phải nút nên không có viền tiêu điểm.
 */
export function focusTitle(frame: Element | null): void {
  if (!(frame instanceof HTMLElement) || frame.hidden || frame.closest('[inert]')) return;
  const title = frame.querySelector<HTMLElement>('h1');
  if (!title) return;
  if (!title.hasAttribute('tabindex')) title.tabIndex = -1;
  title.focus({ preventScroll: true });
}

/** Nút vừa bấm sắp biến mất (thẻ hỏi, nút nổi): đưa tiêu điểm về tên màn đang xem, kẻo phím Tab lại đi từ đầu trang. */
export function focusCurrentTitle(): void {
  focusTitle(document.querySelector('.screen:not([hidden])'));
}

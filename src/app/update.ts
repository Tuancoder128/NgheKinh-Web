import { effect, signal } from '@preact/signals';
import { showUpdateReady } from '../data/messages';
import { isPlaying } from '../player/engine';
import { chantingNow } from '../reading/practice';

// Báo bản mới (chỉ có ở bản web). Mỗi lần đẩy code lên GitHub Pages, service worker tải bản mới ngầm và dùng ngay
// (skipWaiting, clientsClaim trong vite.config.ts), nhưng trang đang mở vẫn chạy bản cũ tới lần mở sau: bác không
// biết, tưởng chưa có phần mới. Nên bản mới sẵn sàng thì báo "Đã có bản mới", có nút "Tải lại". Đang nghe hay đang
// tụng thì chờ bác dừng hẳn rồi mới báo, kẻo ngắt ngang; trang không bao giờ tự tải lại.

/** Dừng nghe, dừng tụng chừng này rồi mới báo: lúc chuyển bài trình phát cũng dừng thoáng qua. */
const IDLE_MS = 5_000;

/**
 * Trang để mở lâu (biểu tượng trên màn hình chính, thẻ trình duyệt chưa đóng): bác quay lại trang thì hỏi có bản mới
 * không, cách lần hỏi trước ít nhất chừng này. Mỗi lần hỏi chỉ tải lại sw.js, vài KB.
 */
const CHECK_EVERY_MS = 60 * 1000;

/** Bản mới đã tải xong, đang dùng cho lần mở sau. */
const updateReady = signal(false);

/** Theo dõi bản mới. Gọi một lần, ở bản build (có service worker). */
export function startUpdateWatch(): void {
  const container = navigator.serviceWorker;
  // Trang đã do service worker trông từ trước: đổi service worker là có bản mới. Lần đầu mở (chưa có bản lưu sẵn) thì
  // service worker mới cài cũng đổi, nhưng không phải bản mới.
  let controlled = container.controller != null;
  container.addEventListener('controllerchange', () => {
    if (controlled) updateReady.value = true;
    controlled = true;
  });

  let timer: number | undefined;
  let notified = false;
  effect(() => {
    const busy = isPlaying.value || chantingNow.value;
    window.clearTimeout(timer);
    if (!updateReady.value || notified || busy) return;
    timer = window.setTimeout(() => {
      if (isPlaying.peek() || chantingNow.peek()) return;
      notified = true;
      showUpdateReady();
    }, IDLE_MS);
  });

  let lastCheck = Date.now();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || Date.now() - lastCheck < CHECK_EVERY_MS) return;
    lastCheck = Date.now();
    void container
      .getRegistration()
      .then((registration) => registration?.update())
      .catch(() => {});
  });
}

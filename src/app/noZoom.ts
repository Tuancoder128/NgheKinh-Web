/**
 * Không cho phóng to cả trang (người dùng muốn thế, 22/12/2026): bác lỡ chụm hai ngón hay chạm hai lần là trang phóng
 * to, lệch đi, không biết thu lại. Chữ to hơn thì dùng cỡ chữ của trang (Cài đặt, thẻ hỏi cỡ chữ ở Trang chủ); ở màn
 * đọc, chụm, mở hai ngón vẫn đổi cỡ chữ (`usePinchToResize` nghe sự kiện chạm, không bị chặn ở đây).
 *
 * - Android (Chrome, Samsung Internet, Zalo, Facebook…): `user-scalable=no` trong index.html.
 * - Trình duyệt hiểu touch-action (Chrome, cả Safari từ iOS 13): `touch-action: pan-x pan-y` ở html (theme.css), chạm
 *   chỉ để cuộn.
 * - Safari (iPhone, iPad, Mac) bỏ qua user-scalable=no: chặn thêm cử chỉ chụm (sự kiện gesturestart, gesturechange chỉ
 *   Safari có).
 * - Máy tính: Ctrl (Mac: ⌘) + lăn chuột, chụm trên bàn di chuột (Chrome, Edge gửi như Ctrl + lăn chuột), Ctrl + "+",
 *   Ctrl + "−". Ctrl + 0 vẫn để: trang đã lỡ phóng to từ trước (trình duyệt nhớ theo từng trang) thì vẫn về cỡ thường.
 *
 * Phóng to trong trình đơn của trình duyệt, hay tuỳ chọn trợ năng của trình duyệt, của máy (bật phóng to ở mọi trang,
 * kính lúp), thì trang không chặn được.
 */
const ZOOM_KEYS = new Set(['+', '=', '-', '_']);
const ZOOM_CODES = new Set(['Equal', 'Minus', 'NumpadAdd', 'NumpadSubtract']);

export function startNoZoom(): void {
  const block = (event: Event) => event.preventDefault();
  for (const type of ['gesturestart', 'gesturechange']) document.addEventListener(type, block, { passive: false });
  window.addEventListener(
    'wheel',
    (event) => {
      if (event.ctrlKey || event.metaKey) event.preventDefault();
    },
    { passive: false, capture: true },
  );
  window.addEventListener(
    'keydown',
    (event) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
      if (ZOOM_KEYS.has(event.key) || ZOOM_CODES.has(event.code)) event.preventDefault();
    },
    { capture: true },
  );
}

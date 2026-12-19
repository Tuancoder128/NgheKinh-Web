/**
 * Thanh điều hướng sát đáy trên iPhone, khi mở Nghe Kinh từ biểu tượng trên màn hình chính.
 *
 * Có bản iOS (từ iOS 26) báo trang cao đủ màn hình (`innerHeight`) nhưng các lớp `position: fixed` (khung trang, bảng
 * kéo lên, hộp hỏi, màn đang phát) lại dừng sớm, cách đáy một khoảng, thường đúng bằng chiều cao thanh trạng thái. Đo
 * chỗ một lớp fixed thật sự dừng: thấp hơn `innerHeight` bao nhiêu thì đặt `--vp-gap` bấy nhiêu, các lớp fixed kéo dài
 * xuống thêm chừng đó (`bottom: calc(-1 * var(--vp-gap, 0px))`) cho tới đáy màn hình. Đo lại khi xoay máy, đổi cỡ, mở
 * lại trang.
 *
 * Kiểu lỗi kia (cả `innerHeight` cũng thấp) thì đo ra lệch 0: phần đó do gốc trang cao 100vh lo (theme.css). Thẻ Safari,
 * Android, máy tính không có `navigator.standalone`: không đo, không đổi gì.
 */

/** Lệch quá chừng này thì là đo nhầm (đang xoay máy, bàn phím…), không kéo dài. Thanh trạng thái iPhone: 47–62 pt. */
const MAX_GAP_PX = 120;

export function startViewportGapFix(): void {
  if ((navigator as Navigator & { standalone?: boolean }).standalone !== true) return;
  const probe = document.createElement('div');
  probe.setAttribute('aria-hidden', 'true');
  probe.style.cssText = 'position:fixed;top:0;bottom:0;left:0;width:0;visibility:hidden;pointer-events:none';
  document.body.append(probe);
  const root = document.documentElement.style;
  const measure = () => {
    const gap = Math.round(window.innerHeight - probe.getBoundingClientRect().bottom);
    if (gap > 0 && gap <= MAX_GAP_PX) root.setProperty('--vp-gap', `${gap}px`);
    else root.removeProperty('--vp-gap');
  };
  // iPhone có khi đổi cỡ trang chậm sau sự kiện (lúc mở, xoay máy, mở lại từ nền): đo thêm vài lần.
  const measureSoon = () => {
    measure();
    for (const delay of [300, 1000, 2500]) window.setTimeout(measure, delay);
  };
  measureSoon();
  window.addEventListener('resize', measure);
  window.addEventListener('orientationchange', measureSoon);
  window.addEventListener('pageshow', measureSoon);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) measureSoon();
  });
}

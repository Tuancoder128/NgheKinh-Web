import { signal } from '@preact/signals';
import { inAppBrowser } from './install';

// Mở thẳng Chrome từ trình duyệt riêng của Zalo, Facebook, Messenger… trên Android (chỉ có ở bản web). Ở trong đó
// không thêm được Nghe Kinh vào màn hình chính, kinh có thể tắt khi tắt màn hình, bài đã lưu chỉ nằm trong đó; người
// lớn tuổi lại khó tìm nút ⋮ → "Mở bằng trình duyệt". Nút "Mở bằng Chrome" nhờ Zalo chuyển trang sang Chrome bằng một
// đường dẫn intent:// của Android. Zalo không cho thì trang vẫn còn đó: chỉ cách làm tay.

const isAndroid = /Android/.test(navigator.userAgent);

/** Đang ở trình duyệt riêng của Zalo, Facebook… trên Android: thử mở thẳng Chrome được. */
export const canOpenInChrome = isAndroid && inAppBrowser != null;

/** Đã thử mà Zalo (Facebook…) không cho mở thẳng Chrome: thôi hiện nút, chỉ cách làm tay. */
export const openInChromeFailed = signal(false);

/** Chờ chừng này mà trang vẫn hiện (Chrome chưa mở lên che) thì coi như Zalo không cho mở. */
const FAIL_AFTER_MS = 2_500;

/**
 * Đường dẫn https mở đúng màn đang xem, qua trang chuyển s/mo.html?d=…: đường dẫn mở Chrome không mang được phần sau
 * dấu #, và trang chuyển ghi dấu cho Nghe Kinh biết bác vừa từ Zalo sang (mở ngay bảng thêm vào màn hình chính).
 */
function currentPageUrl(): string {
  const base = location.href.split('#')[0].split('?')[0];
  const route = location.hash.replace(/^#/, '') || '/';
  return new URL(`s/mo.html?d=${encodeURIComponent(route)}`, base).href;
}

/** Đường dẫn intent:// mở [url] bằng Chrome (máy không có Chrome thì Android mở [url] bằng trình duyệt khác). */
function chromeIntentUrl(url: string): string {
  const { protocol, host, pathname, search } = new URL(url);
  const scheme = protocol.replace(/:$/, '');
  const fallback = encodeURIComponent(url);
  return `intent://${host}${pathname}${search}#Intent;scheme=${scheme};package=com.android.chrome;S.browser_fallback_url=${fallback};end`;
}

/** Đang thử mở (bác bấm hai lần liền thì chỉ thử một lần). */
let opening = false;

/**
 * Bác bấm "Mở bằng Chrome": nhờ Zalo (Facebook…) mở màn đang xem bằng Chrome. Đường dẫn đi qua một khung ẩn, không
 * qua chính trang: Zalo không hiểu đường dẫn đó thì lỗi nằm trong khung ẩn, bác không bị đưa sang một trang báo lỗi.
 * Chrome mở lên thì trang này khuất đi; quá [FAIL_AFTER_MS] mà trang vẫn hiện thì gọi [onFail] (chỉ cách làm tay).
 */
export function openInChrome(onFail: () => void): void {
  if (opening) return;
  opening = true;
  let left = false;
  const onHide = () => {
    if (document.visibilityState === 'hidden') left = true;
  };
  const frame = document.createElement('iframe');
  frame.hidden = true;
  frame.tabIndex = -1;
  frame.setAttribute('aria-hidden', 'true');
  document.addEventListener('visibilitychange', onHide);
  window.setTimeout(() => {
    opening = false;
    document.removeEventListener('visibilitychange', onHide);
    frame.remove();
    if (left || document.visibilityState !== 'visible') return;
    openInChromeFailed.value = true;
    onFail();
  }, FAIL_AFTER_MS);
  frame.src = chromeIntentUrl(currentPageUrl());
  document.body.append(frame);
}

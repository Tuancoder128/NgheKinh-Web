import { signal } from '@preact/signals';
import { inAppBrowser, isAndroid, isIos } from './install';

// Bác bấm đường dẫn trong Zalo, Facebook, Messenger… thì Nghe Kinh mở bằng trình duyệt của máy (chỉ có ở bản web):
// Android mở bằng Chrome, iPhone mở bằng Safari. Ở trong trình duyệt riêng của Zalo thì không thêm được Nghe Kinh vào
// màn hình chính, kinh có thể tắt khi tắt màn hình, bài đã lưu chỉ nằm trong đó; người lớn tuổi lại khó tìm nút ⋮ →
// "Mở bằng trình duyệt". Nên vừa vào trang là trang tự nhờ Zalo chuyển sang Chrome, mỗi lần mở chỉ thử một lần. Zalo
// không cho thì còn nút "Mở bằng Chrome" ("Mở bằng Safari"); nút cũng không được thì mới chỉ cách làm tay.
//
// - Android: đường dẫn intent:// (package com.android.chrome), qua một khung ẩn: Zalo không hiểu thì lỗi nằm trong
//   khung ẩn, bác không bị đưa sang trang báo lỗi. Bác bấm nút mà khung ẩn chưa được thì thử thêm bằng chính trang, chỉ
//   ở Zalo, Facebook, Messenger, Instagram (nơi khác có thể hiện trang báo lỗi).
// - iPhone: đường dẫn x-safari-https:// (iOS 17 trở lên), bằng chính trang.
// Cách nào đã mở được ở nơi này thì ghi lại trong máy: lần sau trang tự mở bằng đúng cách đó. iPhone chỉ tự mở khi bác
// đã bấm "Mở bằng Safari" một lần và được.

/** Trình duyệt sẽ mở: Chrome trên Android, Safari trên iPhone; null khi không phải đang ở trong Zalo, Facebook… */
export const targetBrowser: 'Chrome' | 'Safari' | null =
  inAppBrowser == null ? null : isAndroid ? 'Chrome' : isIos ? 'Safari' : null;

/** Bác đã bấm nút mà Zalo (Facebook…) không cho mở: thôi hiện nút, chỉ cách làm tay. */
export const openInBrowserFailed = signal(false);

/** Đang nhờ Zalo mở Chrome (Safari): nút hiện vòng xoay "Đang mở Chrome…". */
export const openingBrowser = signal(false);

/** Khung ẩn chưa được sau chừng này thì thử bằng chính trang (khi được thử). */
const RETRY_IN_PAGE_MS = 1_500;
/** Chờ chừng này mà trang vẫn hiện (Chrome chưa mở lên che) thì coi như không mở được. */
const FAIL_AFTER_MS = 3_000;

/** Cách mở: frame là qua khung ẩn, page là bằng chính trang. */
type Via = 'frame' | 'page';

/** Cách đã mở được ở nơi này (máy ghi riêng cho Zalo, riêng cho Facebook…). */
const VIA_KEY = 'nk.openBrowserVia';
/** Lúc vừa thử bằng chính trang: trang có mở lại (sau trang báo lỗi) thì biết cách đó không được. */
const PAGE_TRY_KEY = 'nk.openBrowserPageTry';
/** Dấu thử bằng chính trang cũ hơn chừng này thì bỏ qua (Zalo bị tắt giữa chừng chẳng hạn). */
const PAGE_TRY_FRESH_MS = 2 * 60 * 1000;
/** Lần tự mở gần nhất: mỗi lần mở trang chỉ tự thử một lần, và không tự thử lại ngay sau đó. */
const AUTO_KEY = 'nk.autoOpenBrowserAt';
/**
 * Vừa tự thử chưa tới chừng này thì không tự thử nữa: phòng máy không có Chrome mà Zalo mở đường dẫn dự phòng ngay trong
 * Zalo, trang cứ chuyển đi chuyển lại.
 */
const AUTO_AGAIN_AFTER_MS = 15_000;

/** Nơi biết mở đường dẫn intent://: bác bấm nút thì được thử thêm bằng chính trang. */
const mayTryInPage =
  inAppBrowser === 'Zalo' ||
  inAppBrowser === 'Facebook' ||
  inAppBrowser === 'Messenger' ||
  inAppBrowser === 'Instagram';

function read(storage: Storage, key: string): string | null {
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

function write(storage: Storage, key: string, value: string | null): void {
  try {
    if (value == null) storage.removeItem(key);
    else storage.setItem(key, value);
  } catch {
    // Máy không cho ghi: thôi.
  }
}

function knownVia(): Via | null {
  const via = read(localStorage, VIA_KEY);
  return via === 'frame' || via === 'page' ? via : null;
}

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
 * Nhờ Zalo (Facebook…) mở màn đang xem bằng Chrome (Safari), lần lượt theo các cách [ways]. Chrome mở lên thì trang này
 * khuất đi: ghi lại cách đã được. Quá FAIL_AFTER_MS mà trang vẫn hiện thì gọi [onFail].
 */
function tryOpen(ways: readonly Via[], onFail: () => void): void {
  if (opening || targetBrowser == null || ways.length === 0) return;
  opening = true;
  openingBrowser.value = true;
  const url = currentPageUrl();
  const target = targetBrowser === 'Chrome' ? chromeIntentUrl(url) : `x-safari-${url}`;
  let current: Via = ways[0];
  let left: Via | null = null;
  let frame: HTMLIFrameElement | null = null;
  const onHide = () => {
    if (document.visibilityState !== 'hidden' || left != null) return;
    // Ghi ngay: Chrome mở lên thì Zalo có thể đóng hẳn trang này trước khi kịp chờ xong.
    left = current;
    write(localStorage, VIA_KEY, current);
    write(localStorage, PAGE_TRY_KEY, null);
  };
  const go = (via: Via) => {
    current = via;
    if (via === 'page') {
      write(localStorage, PAGE_TRY_KEY, String(Date.now()));
      location.href = target;
      return;
    }
    frame = document.createElement('iframe');
    frame.hidden = true;
    frame.tabIndex = -1;
    frame.setAttribute('aria-hidden', 'true');
    frame.src = target;
    document.body.append(frame);
  };
  document.addEventListener('visibilitychange', onHide);
  go(ways[0]);
  const next = ways[1];
  const retry =
    next == null
      ? 0
      : window.setTimeout(() => {
          if (left == null && document.visibilityState === 'visible') go(next);
        }, RETRY_IN_PAGE_MS);
  window.setTimeout(() => {
    window.clearTimeout(retry);
    opening = false;
    openingBrowser.value = false;
    document.removeEventListener('visibilitychange', onHide);
    frame?.remove();
    write(localStorage, PAGE_TRY_KEY, null);
    if (left == null && document.visibilityState === 'visible') onFail();
  }, FAIL_AFTER_MS);
}

/**
 * Bác bấm "Mở bằng Chrome" ("Mở bằng Safari"): nhờ Zalo (Facebook…) mở màn đang xem bằng trình duyệt của máy. Không
 * được thì nút thôi hiện và gọi [onFail] (chỉ cách làm tay).
 */
export function openInBrowser(onFail: () => void): void {
  const ways: Via[] = targetBrowser === 'Safari' ? ['page'] : mayTryInPage ? ['frame', 'page'] : ['frame'];
  tryOpen(ways, () => {
    openInBrowserFailed.value = true;
    onFail();
  });
}

/**
 * Gọi một lần lúc mở trang, trước khi dựng các màn hình (để đường dẫn bản sao #/lay-lai/… còn nguyên): đang ở trong
 * Zalo, Facebook… thì tự mở bằng Chrome (Safari). Không được thì thôi, trang vẫn ở đây, có nút "Mở bằng Chrome".
 */
export function startAutoOpenInBrowser(): void {
  if (targetBrowser == null) return;
  // Vừa thử bằng chính trang mà trang lại mở ra (bác bấm quay lại từ trang báo lỗi): cách đó không được ở đây.
  const pageTry = Number(read(localStorage, PAGE_TRY_KEY));
  if (pageTry > 0) {
    write(localStorage, PAGE_TRY_KEY, null);
    const since = Date.now() - pageTry;
    if (since >= 0 && since < PAGE_TRY_FRESH_MS) {
      if (knownVia() === 'page') write(localStorage, VIA_KEY, null);
      openInBrowserFailed.value = true;
      return;
    }
  }
  const via = knownVia();
  const ways: Via[] = targetBrowser === 'Safari' ? (via === 'page' ? ['page'] : []) : [via ?? 'frame'];
  if (ways.length === 0 || read(sessionStorage, AUTO_KEY) != null) return;
  const last = Number(read(localStorage, AUTO_KEY));
  const since = Date.now() - last;
  if (last > 0 && since >= 0 && since < AUTO_AGAIN_AFTER_MS) return;
  write(sessionStorage, AUTO_KEY, '1');
  write(localStorage, AUTO_KEY, String(Date.now()));
  tryOpen(ways, () => {});
}

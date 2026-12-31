import { signal } from '@preact/signals';
import { inAppBrowser, isAndroid, isIos, launchedStandalone } from './install';

// Bác bấm đường dẫn trong Zalo, Facebook, Messenger… thì Nghe Kinh mở bằng trình duyệt của máy (chỉ có ở bản web):
// Android mở bằng Chrome, iPhone mở bằng Safari. Ở trong trình duyệt riêng của Zalo thì không thêm được Nghe Kinh vào
// màn hình chính, kinh có thể tắt khi tắt màn hình, bài đã lưu chỉ nằm trong đó; người lớn tuổi lại khó tìm nút ⋮ →
// "Mở bằng trình duyệt". Nên vừa vào trang là trang tự nhờ Zalo chuyển sang Chrome, mỗi lần mở chỉ thử một lần (iPhone:
// chỉ ở Zalo). Zalo không cho thì còn nút "Mở bằng Chrome" ("Mở bằng Safari"); nút cũng không được thì mới chỉ cách làm
// tay.
//
// - Android: đường dẫn intent:// (package com.android.chrome), qua một khung ẩn: Zalo không hiểu thì lỗi nằm trong
//   khung ẩn, bác không bị đưa sang trang báo lỗi. Bác bấm nút mà khung ẩn chưa được thì thử thêm bằng chính trang, chỉ
//   ở Zalo, Facebook, Messenger, Instagram (nơi khác có thể hiện trang báo lỗi).
// - iPhone: mỗi nơi chịu một kiểu đường dẫn (safariWayOut). Nút "Mở bằng Safari" là một đường dẫn thật: có nơi chỉ cho
//   đi khi chính bác chạm vào. Trang chỉ tự thử lúc vừa vào ở Zalo, hay ở nơi đã từng tự mở được: Messenger mà tự thử
//   thì ra màn hình trắng, Instagram thì chặn. Tự thử không được thì 7 ngày sau mới tự thử lại; thử mà mất cả trang thì
//   thôi tự thử hẳn. Nút vẫn còn.
// Cách nào đã mở được ở nơi này thì ghi lại trong máy: lần sau trang tự mở bằng đúng cách đó.
// Cách chắc chắn nhất là chỗ chọn mở đường dẫn bằng trình duyệt trong cài đặt của Zalo (ZALO_SETTING_TIP trong
// InstallCard.tsx): chọn một lần là Zalo tự mở mọi đường dẫn bằng trình duyệt, trang không phải nhờ.
//
// Cũng nhờ Chrome ở trình duyệt Android không hiện được hộp hỏi "Cài đặt" (trình duyệt của Xiaomi, Firefox…): bác bấm
// nút vàng thêm vào màn hình chính thì trang mở bằng Chrome (openInChromeToAdd).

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

/** Cách mở: frame là qua khung ẩn, page là bằng chính trang, link là đường dẫn trong nút bác vừa chạm (iPhone). */
type Via = 'frame' | 'page' | 'link';

/** Cách đã tự mở được ở nơi này (máy ghi riêng cho Zalo, riêng cho Facebook…); 'none': iPhone, thôi tự thử hẳn. */
const VIA_KEY = 'nk.openBrowserVia';
/**
 * Lúc vừa thử bằng chính trang ('link': bác vừa chạm nút trên iPhone): trang có mở lại (sau trang báo lỗi) thì biết
 * cách đó không được.
 */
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
/** Lần tự mở Safari không được gần nhất: AUTO_FAIL_DAYS ngày sau mới tự thử lại (bác bấm nút thì vẫn thử). */
const AUTO_FAIL_KEY = 'nk.autoOpenFailedAt';
const AUTO_FAIL_DAYS = 7;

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

function knownVia(): 'frame' | 'page' | null {
  const via = read(localStorage, VIA_KEY);
  return via === 'frame' || via === 'page' ? via : null;
}

/** Máy không có Chrome thì trình duyệt mở đường dẫn dự phòng có dấu này: trang chuyển ghi lại để thôi mời mở Chrome. */
const NO_CHROME = '&khongchrome=1';
/** iPhone: bác đang xem cách thêm vào màn hình chính, nên sang Safari là mở luôn các bước làm tiếp. */
const ADD_NEXT = '&them=1';

/**
 * Đường dẫn https mở đúng màn đang xem, qua trang chuyển s/mo.html?d=…: đường dẫn mở Chrome không mang được phần sau
 * dấu #, và trang chuyển ghi dấu cho Nghe Kinh biết bác vừa từ Zalo sang (báo đã mở bằng Chrome). [more]: dấu kèm theo
 * cho trang chuyển, NO_CHROME hay ADD_NEXT.
 */
function currentPageUrl(more = ''): string {
  const base = location.href.split('#')[0].split('?')[0];
  const route = location.hash.replace(/^#/, '') || '/';
  return new URL(`s/mo.html?d=${encodeURIComponent(route)}${more}`, base).href;
}

/**
 * iPhone: đường dẫn mở [url] bằng Safari từ nơi đang mở trang; null khi nơi đó chặn hết (TikTok, X, Snapchat,
 * WeChat). Theo những người đã thử trên iPhone thật, tới 27/12/2026 (nguồn trong README, mục "iPhone: chỉ đúng nút của
 * từng nơi"). Zalo thì chưa thấy ai công bố.
 */
function safariWayOut(url: string): string | null {
  const inside = encodeURIComponent(url);
  switch (inAppBrowser) {
    case 'Messenger':
      return `fb-messenger://extbrowser/?url=${inside}`;
    case 'Instagram':
      return `instagram://extbrowser/?url=${inside}`;
    case 'Threads':
      return `barcelona://extbrowser/?url=${inside}`;
    case 'LINE':
      return `${url}&openExternalBrowser=1`;
    case 'TikTok':
    case 'X':
    case 'Snapchat':
    case 'WeChat':
      return null;
    default:
      return `x-safari-${url}`;
  }
}

/** Nơi này có cách để bác chạm một nút là sang Chrome (Safari); không thì chỉ cách làm tay luôn. */
export const canOpenInBrowser =
  targetBrowser === 'Chrome' || (targetBrowser === 'Safari' && safariWayOut(location.href) != null);

/** iPhone: đường dẫn của nút "Mở bằng Safari", mở đúng màn đang xem. [add]: sang đó là mở luôn các bước thêm. */
export function safariLink(add: boolean): string {
  return safariWayOut(currentPageUrl(add ? ADD_NEXT : '')) ?? '';
}

/**
 * iPhone, mở từ biểu tượng trên màn hình chính: có nút mở màn đang xem bằng Safari được không. Để cho việc mà iPhone
 * chặn ở đây, còn ở Safari thì không, như xem vị trí. iOS 16 trở xuống không hiểu đường dẫn này.
 */
export const canLeaveForSafari =
  isIos && launchedStandalone.peek() && !/ OS (?:\d|1[0-6])_/.test(navigator.userAgent);

/** Đường dẫn của nút đó. Không qua trang chuyển s/mo.html: trang đó báo "vừa mở bằng Safari" và mời thêm biểu tượng. */
export function leaveForSafariLink(): string {
  return `x-safari-${location.origin}${location.pathname}${location.hash}`;
}

/** Bác vừa chạm nút đó: quá FAIL_AFTER_MS mà Safari chưa mở lên che trang này thì gọi [onFail]. */
export function watchLeaving(onFail: () => void): void {
  const done = () => {
    window.clearTimeout(timer);
    document.removeEventListener('visibilitychange', onHide);
  };
  const onHide = () => {
    if (document.visibilityState === 'hidden') done();
  };
  const timer = window.setTimeout(() => {
    done();
    onFail();
  }, FAIL_AFTER_MS);
  document.addEventListener('visibilitychange', onHide);
}

/** iPhone: địa chỉ để bác chép rồi tự dán vào Safari, khi trong Zalo, Facebook… không cách nào mở được. */
export function addressToCopy(): string {
  return currentPageUrl(ADD_NEXT);
}

/**
 * Đường dẫn intent:// mở [url] bằng Chrome. Máy không có Chrome thì trình duyệt mở [fallback] (Zalo… thì tuỳ Zalo: có
 * khi mở bằng trình duyệt khác).
 */
function chromeIntentUrl(url: string, fallback: string = url): string {
  const { protocol, host, pathname, search } = new URL(url);
  const scheme = protocol.replace(/:$/, '');
  const back = encodeURIComponent(fallback);
  return `intent://${host}${pathname}${search}#Intent;scheme=${scheme};package=com.android.chrome;S.browser_fallback_url=${back};end`;
}

/**
 * Bác bấm nút vàng "Thêm Nghe Kinh vào màn hình chính" ở trình duyệt Android không hiện được hộp hỏi "Cài đặt"
 * (addViaChrome trong src/app/install.ts): mở màn đang xem bằng Chrome, ở đó nút vàng thêm được một chạm. Gọi ngay trong
 * lúc bấm (trình duyệt chỉ cho mở Chrome ngay sau lần chạm). Máy không có Chrome thì trình duyệt mở đường dẫn dự phòng,
 * trang chuyển ghi lại và nút thôi mời.
 */
export function openInChromeToAdd(): void {
  location.href = chromeIntentUrl(currentPageUrl(), currentPageUrl(NO_CHROME));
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
  const target = targetBrowser === 'Chrome' ? chromeIntentUrl(currentPageUrl()) : safariLink(false);
  let current: Via = ways[0];
  let left: Via | null = null;
  let frame: HTMLIFrameElement | null = null;
  const onHide = () => {
    if (document.visibilityState !== 'hidden' || left != null) return;
    // Ghi ngay: Chrome mở lên thì Zalo có thể đóng hẳn trang này trước khi kịp chờ xong.
    left = current;
    write(localStorage, PAGE_TRY_KEY, null);
    // Bác tự chạm mà được thì chưa chắc trang tự mở cũng được: không ghi là cách tự mở.
    if (current === 'link') return;
    write(localStorage, VIA_KEY, current);
    write(localStorage, AUTO_FAIL_KEY, null);
  };
  const go = (via: Via) => {
    current = via;
    if (via === 'link') {
      // Nút là một đường dẫn thật, trình duyệt tự đi: ở đây chỉ canh xem Safari có mở lên không.
      write(localStorage, PAGE_TRY_KEY, via);
      return;
    }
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
 * Bác bấm "Mở bằng Chrome" ("Mở bằng Safari"): nhờ Zalo (Facebook…) mở màn đang xem bằng trình duyệt của máy (iPhone:
 * nút là một đường dẫn, safariLink). Không được thì nút thôi hiện và gọi [onFail] (chỉ cách làm tay).
 */
export function openInBrowser(onFail: () => void): void {
  const ways: Via[] = targetBrowser === 'Safari' ? ['link'] : mayTryInPage ? ['frame', 'page'] : ['frame'];
  tryOpen(ways, () => {
    openInBrowserFailed.value = true;
    onFail();
  });
}

/** Lần tự mở Safari gần nhất không được, chưa quá AUTO_FAIL_DAYS ngày. */
function autoFailedRecently(): boolean {
  const at = Number(read(localStorage, AUTO_FAIL_KEY));
  const since = Date.now() - at;
  return at > 0 && since >= 0 && since < AUTO_FAIL_DAYS * 24 * 60 * 60 * 1000;
}

/** Lần mở này trang có được tự mở không: mỗi lần mở chỉ thử một lần, và không ngay sau lần tự thử trước. */
function takeAutoTurn(): boolean {
  if (read(sessionStorage, AUTO_KEY) != null) return false;
  const last = Number(read(localStorage, AUTO_KEY));
  const since = Date.now() - last;
  if (last > 0 && since >= 0 && since < AUTO_AGAIN_AFTER_MS) return false;
  write(sessionStorage, AUTO_KEY, '1');
  write(localStorage, AUTO_KEY, String(Date.now()));
  return true;
}

function autoOpenInChrome(): void {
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
  // Qua khung ẩn, không được thì bác không thấy gì: lần sau cứ thử.
  if (takeAutoTurn()) tryOpen([knownVia() ?? 'frame'], () => {});
}

function autoOpenInSafari(): void {
  // Dấu lần thử trước còn đó: thử xong là mất cả trang (màn hình trắng, trang báo lỗi), bác phải mở lại. Tự thử mà vậy
  // thì thôi hẳn. Lần mở này chỉ cách làm tay, trừ nơi mà nút đi bằng cách khác với cách vừa thử.
  const lost = read(localStorage, PAGE_TRY_KEY);
  if (lost != null) {
    write(localStorage, PAGE_TRY_KEY, null);
    if (lost !== 'link') write(localStorage, VIA_KEY, 'none');
    if (lost === 'link' || inAppBrowser === 'Zalo') openInBrowserFailed.value = true;
    return;
  }
  const worked = knownVia() === 'page';
  if (!worked && (inAppBrowser !== 'Zalo' || read(localStorage, VIA_KEY) === 'none' || autoFailedRecently())) return;
  // Zalo có thể báo lỗi mỗi lần thử: không được thì nhớ.
  if (takeAutoTurn()) tryOpen(['page'], () => write(localStorage, AUTO_FAIL_KEY, String(Date.now())));
}

/**
 * Gọi một lần lúc mở trang, trước khi dựng các màn hình (để đường dẫn bản sao #/lay-lai/… còn nguyên): đang ở trong
 * Zalo, Facebook… thì tự mở bằng Chrome (iPhone: ở trong Zalo thì tự mở bằng Safari). Không được thì thôi, trang vẫn ở
 * đây, có nút "Mở bằng Chrome".
 */
export function startAutoOpenInBrowser(): void {
  if (targetBrowser === 'Chrome') autoOpenInChrome();
  else if (targetBrowser === 'Safari') autoOpenInSafari();
}

import { effect, signal } from '@preact/signals';
import { BACKUP_LINK_PREFIX } from '../data/backupLink';
import { currentTrack, isBuffering, isPlaying } from '../player/engine';
import { chantingNow } from '../reading/practice';
import { inAppBrowser } from './install';
import { keepPlaces, overlays, screens } from './nav';
import { pushBusy } from './pushReminder';
import { RESTORE_LINK_DIALOG } from './restoreLink';

// Trang tự chuyển sang bản mới (chỉ có ở bản web). Trang mở bằng bản service worker lưu sẵn trong máy, nên sau mỗi lần đẩy
// code lên GitHub Pages, lần mở đầu tiên vẫn là bản cũ. Bác không phải bấm gì: vừa mở trang, hay vừa quay lại trang đang
// để mở, thì trang hỏi máy chủ; có bản mới thì màn chờ che trang trong lúc tải, xong là trang tự mở lại bằng bản mới, đúng
// màn, đúng chỗ đang xem. Bác đang nghe, đang tụng, đang làm dở việc gì thì không ngắt ngang: bản mới tải ngầm về máy, lần
// mở hay quay lại sau là dùng.

/** Lúc mở trang, màn chờ nán lại cho hỏi xong, tới chừng này kể từ lúc mở; mạng chậm hơn thì cứ hiện trang. */
const OPEN_WAIT_MS = 1_000;
/** Hỏi không được (máy vừa mở khoá, mạng chưa nối lại kịp) thì chờ chừng này rồi hỏi lại một lần. */
const ASK_AGAIN_MS = 1_500;
/** Máy chủ trả lời muộn hơn chừng này thì để lần sau. */
const ANSWER_MS = 4_000;
/** Màn chờ che trang lâu nhất chừng này. Mạng yếu chưa tải xong thì bác cứ dùng bản cũ, bản mới tải tiếp ngầm. */
const DOWNLOAD_MS = 8_000;
/** Mỗi lần quay lại trang thì hỏi bản mới, cách lần hỏi trước ít nhất chừng này (mỗi lần hỏi tải vài KB). */
const CHECK_EVERY_MS = 60_000;
/** Quay lại trang chừng này rồi mới xét: thông báo vừa bấm đã mở bài, tệp vừa chọn đã đọc xong. */
const RETURN_SETTLE_MS = 400;
/** Rời trang lâu hơn chừng này thì việc đang dở coi như đã thôi (như reopenRecentChant trong actions.ts). */
const REST_MS = 30 * 60 * 1000;

/** Vừa mở trang, đang hỏi có bản mới không: màn chờ nán lại (App.tsx), kẻo trang cũ vừa hiện đã bị che. */
export const askingForUpdate = signal(false);

/** Đang tải bản mới: màn chờ che trang tới khi trang mở lại. */
export const takingUpdate = signal(false);

/** Bác đã chạm vào trang (không kể màn chờ) từ lúc mở, hay từ lúc quay lại. */
let touched = false;
/** Trang vừa mở, hay bác vừa quay lại sau khi rời trang quá [REST_MS]. */
let rested = true;
/** Lúc bác rời trang thì chữ đang chạy: quay lại là chữ chạy tiếp (readingLifecycle.ts), rời bao lâu cũng vậy. */
let leftChanting = false;
/** Lúc bài đang nghe dừng gần đây nhất. */
let stoppedAt = 0;

/** Trang mở lại ngay lúc này có ngắt ngang việc bác đang làm không. */
function interrupts(): boolean {
  if (touched || pushBusy.peek() || isPlaying.peek() || isBuffering.peek()) return true;
  if (chantingNow.peek() || leftChanting) return true;
  // Màn video: mở lại là video phát từ đầu.
  if (screens.peek().at(-1)?.route.name === 'videos') return true;
  // Bản sao trong đường dẫn vừa mở, đang chờ bác trả lời: mở lại trang là mất.
  if (overlays.peek().includes(RESTORE_LINK_DIALOG)) return true;
  // Vừa bấm dừng: có thể bác nghe tiếp ngay (mở lại trang thì mất số lần lặp, giờ hẹn tắt).
  if (currentTrack.peek() && Date.now() - stoppedAt < REST_MS) return true;
  if (rested) return false;
  // Rời trang một lúc rồi quay lại: bảng đang mở, chữ đang gõ, bài đang đọc dở thì để yên.
  const typed = document.querySelector<HTMLInputElement>('.search-field__input')?.value;
  const reading = document.querySelector('.screen:not([hidden]) :is(.reading-scroll, .reading-single)');
  return overlays.peek().length > 0 || !!typed || (reading != null && reading.scrollTop > 0);
}

/** Cùng một tệp: bản lưu sẵn trong máy (service worker trả), và bản trên máy chủ (thêm "?…" thì đi thẳng ra mạng). */
const SAVED_PAGE = './index.html';
const SERVER_PAGE = './index.html?moi';

/**
 * Bản mà trang vừa tự mở lại để dùng (nhớ trong phiên). Mỗi bản chỉ thử một lần: lỡ có trục trặc thì trang vẫn mở được
 * bằng bản cũ, không mở đi mở lại mãi.
 */
const TRIED_KEY = 'nk.updateTried';

const sleep = (ms: number) => new Promise<null>((resolve) => window.setTimeout(() => resolve(null), ms));

/** Bản (giờ build, xem vite.config.ts) của [page] khi mới hơn bản đang chạy mà chưa thử mở; không thì null. */
async function newerBuildIn(page: string): Promise<string | null> {
  const html = await (await fetch(page, { cache: 'no-store' })).text();
  const build = /<meta name="nghe-kinh-build" content="([^"]+)"/.exec(html)?.[1];
  return build && build > __BUILD_ID__ && sessionStorage.getItem(TRIED_KEY) !== build ? build : null;
}

/** Bản mới đã nằm sẵn trong máy. */
const savedUpdate = () => newerBuildIn(SAVED_PAGE).catch(() => null);

/** Bản mới trên máy chủ. */
async function askServer(): Promise<string | null> {
  try {
    return await newerBuildIn(SERVER_PAGE);
  } catch {
    // Mất mạng thì hiện trang ngay, không bắt chờ.
    askingForUpdate.value = false;
    await sleep(ASK_AGAIN_MS);
    return newerBuildIn(SERVER_PAGE).catch(() => null);
  }
}

/** Trang này vừa tự mở lại xong, đang chạy đúng bản mới: khỏi hỏi thêm lần nữa. */
function justUpdated(): boolean {
  try {
    if (sessionStorage.getItem(TRIED_KEY) !== __BUILD_ID__) return false;
    sessionStorage.removeItem(TRIED_KEY);
    return true;
  } catch {
    return false;
  }
}

/** Bảo service worker tải bản mới về máy, chờ tới khi dùng được; tải hỏng, hay không có gì để tải thì thôi chờ. */
async function download(): Promise<void> {
  const registration = await navigator.serviceWorker.getRegistration();
  await registration?.update();
  const worker = registration?.installing ?? registration?.waiting ?? registration?.active;
  if (!worker) return;
  await new Promise<void>((resolve) => {
    const look = () => {
      if (worker.state === 'activated' || worker.state === 'redundant') resolve();
    };
    worker.addEventListener('statechange', look);
    look();
  });
}

let running = false;

/** Có bản mới thì tự mở lại trang bằng bản đó. [ask]: hỏi cả máy chủ; không thì chỉ xét bản đã nằm sẵn trong máy. */
async function takeUpdate(ask: boolean): Promise<void> {
  if (running) return;
  running = true;
  try {
    const onServer = ask ? askServer() : null;
    let build = await savedUpdate();
    if (!build) {
      if (!(await Promise.race([onServer, sleep(ANSWER_MS)]))) return;
      const downloaded = download().catch(() => {});
      if (interrupts()) return;
      takingUpdate.value = true;
      await Promise.race([downloaded, sleep(DOWNLOAD_MS)]);
      build = await savedUpdate();
    }
    if (!build || interrupts()) return;
    sessionStorage.setItem(TRIED_KEY, build);
    keepPlaces();
    location.reload();
    // Trang còn chạy thêm một chút rồi mới đóng: màn chờ, nếu đang che, che tới lúc đó.
    await sleep(DOWNLOAD_MS);
  } finally {
    takingUpdate.value = false;
    running = false;
  }
}

/**
 * Tự chuyển sang bản mới lúc mở trang và mỗi lần quay lại trang. Gọi một lần, ở bản build (có service worker), trước
 * startRestoreLink (đường dẫn bản sao còn nguyên trong địa chỉ).
 */
export function startUpdateWatch(): void {
  // Trong Zalo, Facebook…: trang đang tự chuyển sang trình duyệt (openInBrowser.ts), mở lại lúc đó là hỏng việc chuyển.
  if (inAppBrowser != null) return;
  const onTouch = () => {
    if (!askingForUpdate.peek() && !takingUpdate.peek()) touched = true;
  };
  for (const type of ['pointerdown', 'keydown', 'wheel']) {
    window.addEventListener(type, onTouch, { capture: true, passive: true });
  }
  let wasPlaying = false;
  effect(() => {
    if (wasPlaying && !isPlaying.value) stoppedAt = Date.now();
    wasPlaying = isPlaying.value;
  });

  // Lần đầu mở (chưa có bản lưu sẵn) thì trang vừa tải từ mạng, đã là bản mới nhất.
  const saved = navigator.serviceWorker.controller != null;
  if (saved && !justUpdated() && !location.hash.startsWith(BACKUP_LINK_PREFIX)) {
    const show = () => (askingForUpdate.value = false);
    askingForUpdate.value = true;
    window.setTimeout(show, OPEN_WAIT_MS);
    void takeUpdate(true).finally(show);
  }

  let askedAt = Date.now();
  let leftAt = 0;
  document.addEventListener('visibilitychange', () => {
    const now = Date.now();
    if (document.visibilityState === 'hidden') {
      leftAt = now;
      leftChanting = chantingNow.peek();
      return;
    }
    touched = false;
    rested = now - leftAt >= REST_MS;
    const ask = now - askedAt >= CHECK_EVERY_MS;
    if (ask) askedAt = now;
    window.setTimeout(() => void takeUpdate(ask), RETURN_SETTLE_MS);
  });
}

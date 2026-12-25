import { effect, signal } from '@preact/signals';
import { catalogIndex } from '../data/catalog';
import { showText } from '../data/messages';
import { isBuffering, isPlaying } from '../player/engine';
import { chantingNow } from '../reading/practice';
import { keepPlaces, openOverlay, overlays, screens } from './nav';
import { pushBusy } from './pushReminder';

// Báo bản mới (chỉ có ở bản web). Trang mở bằng bản service worker lưu sẵn trong máy, nên mỗi lần đẩy code lên GitHub
// Pages, trang bác đang mở vẫn là bản cũ. Trang hỏi máy chủ lúc mở, lúc bác quay lại, và đều đặn trong lúc để mở. Có bản
// mới thì tải sẵn về máy và hiện hộp báo to giữa màn hình (UpdateDialog.tsx); bác bấm "Tải lại" là trang mở lại bằng bản
// mới, đúng màn, đúng chỗ đang xem. Bác đang nghe, đang tụng, xem video hay làm dở việc gì thì xong việc hộp mới hiện.

export const UPDATE_DIALOG = 'update';

/** Bác quay lại trang thì hỏi bản mới, cách lần hỏi trước ít nhất chừng này (mỗi lần hỏi tải vài KB). */
const CHECK_ON_RETURN_MS = 60_000;
/** Trang để mở thì cứ chừng này hỏi một lần. */
const CHECK_WHILE_OPEN_MS = 5 * 60_000;
/** Hỏi hay tải không được (máy vừa mở khoá, mạng chưa nối lại kịp…) thì chờ chừng này rồi thử lại. */
const TRY_AGAIN_MS = 1_500;
/** Bác rảnh tay chừng này rồi hộp mới hiện, kẻo hiện đúng lúc bác đang chạm chỗ khác. */
const SETTLE_MS = 800;
/** Bác đã bấm "Để sau": rời trang lâu hơn chừng này rồi quay lại thì hiện lại. */
const REMIND_AFTER_MS = 30 * 60_000;
/** Bác bấm "Tải lại" mà chừng này chưa tải xong thì báo. */
const DOWNLOAD_MS = 20_000;

/** Hộp báo đang hỏi, đang chờ tải xong (bác đã bấm "Tải lại"), hay tải không được. */
export const updateStep = signal<'ask' | 'loading' | 'failed'>('ask');

/** Bản mới đã biết là có (giờ build); null khi trang đang chạy bản mới nhất. */
const newBuild = signal<string | null>(null);
/** Bản đã hiện hộp báo, bác chưa tải lại: thôi hiện cho tới khi có bản khác, hay bác quay lại sau [REMIND_AFTER_MS]. */
const shownFor = signal<string | null>(null);

/** Mở trang với ?chandoan=banmoi thì hiện hộp báo dù không có bản mới, để xem thử trên điện thoại. */
const PREVIEW = 'xem-thu';
const previewing = () => new URLSearchParams(location.search).get('chandoan') === 'banmoi';

const sleep = (ms: number) => new Promise<null>((resolve) => window.setTimeout(() => resolve(null), ms));

// ---- Tìm và tải bản mới ----

/** Cùng một tệp: bản lưu sẵn trong máy (service worker trả), và bản trên máy chủ (thêm "?…" thì đi thẳng ra mạng). */
const SAVED_PAGE = './index.html';
const SERVER_PAGE = './index.html?moi';

/** Bản mà trang vừa mở lại để dùng (nhớ trong phiên): lỡ mở lại vẫn ra bản cũ thì không hỏi mãi về bản đó. */
const TRIED_KEY = 'nk.updateTried';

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
    await sleep(TRY_AGAIN_MS);
    return newerBuildIn(SERVER_PAGE).catch(() => null);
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

const DOWNLOAD_TRIES = 3;
let fetching: Promise<string | null> | null = null;

/**
 * Tải bản mới về máy; trả về bản đã nằm sẵn trong máy, null khi chưa được. Trang vừa lên GitHub Pages thì có lúc các tệp
 * chưa đều (trang mới mà sw.js còn cũ): chờ một chút rồi thử lại. Đang tải thì chờ chung lần tải đó.
 */
function fetchUpdate(): Promise<string | null> {
  fetching ??= (async () => {
    for (let i = 0; ; i++) {
      const saved = await savedUpdate();
      if ((saved && saved >= (newBuild.peek() ?? '')) || i >= DOWNLOAD_TRIES) return saved;
      if (i > 0) await sleep(TRY_AGAIN_MS * i);
      await download().catch(() => {});
    }
  })().finally(() => (fetching = null));
  return fetching;
}

/** Ghi nhận bản [build] khi mới hơn bản đã biết. */
function found(build: string | null): void {
  if (build && build > (newBuild.peek() ?? '')) newBuild.value = build;
}

let checking = false;
let checkedAt = 0;

/** Tìm bản mới: xem trong máy trước (trình duyệt có khi đã tự tải), rồi hỏi máy chủ. Có thì tải sẵn về máy. */
async function check(): Promise<void> {
  if (checking) return;
  checking = true;
  checkedAt = Date.now();
  try {
    found(await savedUpdate());
    found(await askServer());
    if (newBuild.peek()) void fetchUpdate();
  } finally {
    checking = false;
  }
}

// ---- Hộp báo ----

/** Đếm những lúc cần xét lại mà không có signal nào đổi: chạm vào ô chữ, rời ô chữ, quay lại trang. */
const nudges = signal(0);

/** Bác đang bận: hộp báo bật lên lúc này là ngắt ngang, hay mở lại trang là mất việc đang làm dở. */
function busy(): boolean {
  void nudges.value;
  if (!catalogIndex.value || document.visibilityState === 'hidden') return true;
  // Đang nghe, đang tụng, đang bật nhắc tụng; bảng, hộp hỏi hay màn đang phát đang mở.
  if (isPlaying.value || isBuffering.value || chantingNow.value || pushBusy.value) return true;
  if (overlays.value.length > 0) return true;
  // Màn đọc thì để bác đọc cho xong; màn video mở lại là video phát từ đầu.
  const screen = screens.value.at(-1)?.route.name;
  if (screen === 'chant' || screen === 'prayer' || screen === 'beads' || screen === 'videos') return true;
  return document.activeElement?.matches('input, textarea') ?? false;
}

const due = () => newBuild.value != null && newBuild.value !== shownFor.value && !busy();

/** Bác bấm "Tải lại": chờ tải xong rồi mở lại trang bằng bản mới, đúng chỗ đang xem. */
export async function takeUpdate(): Promise<void> {
  updateStep.value = 'loading';
  if (newBuild.peek() === PREVIEW) {
    location.replace(location.pathname);
    return;
  }
  const build = await Promise.race([fetchUpdate(), sleep(DOWNLOAD_MS)]);
  // Trong lúc chờ, bác đã bấm "Để sau".
  if (updateStep.peek() !== 'loading') return;
  if (!build) {
    updateStep.value = 'failed';
    return;
  }
  sessionStorage.setItem(TRIED_KEY, build);
  keepPlaces();
  location.reload();
}

/** Hộp báo vừa đóng (bác bấm "Để sau", nút quay lại): lần mở trang sau tự là bản mới, vì bản đó đã tải sẵn. */
export function postponeUpdate(): void {
  shownFor.value = newBuild.peek();
  updateStep.value = 'ask';
}

/** Trang này vừa mở lại xong bằng bản mới. */
function justUpdated(): boolean {
  try {
    if (sessionStorage.getItem(TRIED_KEY) !== __BUILD_ID__) return false;
    sessionStorage.removeItem(TRIED_KEY);
    return true;
  } catch {
    return false;
  }
}

/** Bắt đầu tìm bản mới và báo cho bác. Gọi một lần, ở bản build (có service worker). */
export function startUpdateWatch(): void {
  let timer = 0;
  effect(() => {
    window.clearTimeout(timer);
    if (!due()) return;
    timer = window.setTimeout(() => {
      if (!due()) return;
      openOverlay(UPDATE_DIALOG);
      // Trang đang chuyển màn thì hộp chưa mở được: lát nữa xét lại.
      if (overlays.peek().includes(UPDATE_DIALOG)) shownFor.value = newBuild.peek();
      else nudges.value += 1;
    }, SETTLE_MS);
  });
  for (const type of ['focusin', 'focusout']) {
    // Lúc báo focusout, tiêu điểm chưa kịp rời ô chữ: xét sau đó một nhịp.
    document.addEventListener(type, () => window.setTimeout(() => (nudges.value += 1), 0));
  }

  let leftAt = 0;
  document.addEventListener('visibilitychange', () => {
    const now = Date.now();
    if (document.visibilityState === 'hidden') {
      leftAt = now;
    } else {
      if (now - leftAt >= REMIND_AFTER_MS) shownFor.value = null;
      if (now - checkedAt >= CHECK_ON_RETURN_MS) void check();
    }
    nudges.value += 1;
  });
  window.setInterval(() => {
    if (document.visibilityState === 'visible') void check();
  }, CHECK_WHILE_OPEN_MS);

  if (justUpdated()) showText('Bác đang dùng bản mới nhất của Nghe Kinh.');
  if (previewing()) newBuild.value = PREVIEW;
  // Lần đầu mở (chưa có bản lưu sẵn) thì trang vừa tải từ mạng, đã là bản mới nhất.
  else if (navigator.serviceWorker.controller) void check();
}

import { computed, signal } from '@preact/signals';
import { MOVED_PRAYERS } from '../domain/moved';

// Điều hướng như back stack bên Android (navigation/AppNavigation.kt), gắn với lịch sử của trình duyệt: mỗi màn hình,
// mỗi lớp phủ (màn đang phát, bảng kéo lên) là một mục lịch sử, nên nút quay lại của điện thoại hay trình duyệt đóng
// bảng trước, thu nhỏ màn đang phát, rồi mới về màn hình trước. Địa chỉ dùng dấu # (chạy được trên GitHub Pages).

export type Route =
  | { readonly name: 'home' }
  | { readonly name: 'search' }
  | { readonly name: 'library' }
  | { readonly name: 'settings' }
  | { readonly name: 'category'; readonly id: string }
  /** Một bài nghe người thân gửi (chỉ có ở bản web): chủ đề của bài, đầu trang có nút "Nghe bài này". */
  | { readonly name: 'track'; readonly id: string }
  /** Đọc một bài văn khấn. */
  | { readonly name: 'prayer'; readonly id: string }
  /** Tụng một bài theo lời; [resume] thì tụng tiếp ngay chỗ dở, không hỏi (bấm "Tụng tiếp" ở Trang chủ). */
  | { readonly name: 'chant'; readonly id: string; readonly resume?: boolean }
  /** Niệm Phật, đếm theo chuỗi hạt (chỉ có ở bản web). */
  | { readonly name: 'beads' }
  /** Chuyên đề, như "Các đời Đức Pháp chủ". */
  | { readonly name: 'spotlight'; readonly id: string }
  /** Tiểu sử một vị trong chuyên đề. */
  | { readonly name: 'biography'; readonly id: string }
  /** Xem video YouTube: playlist của kênh, playlist tự chọn, chủ đề gồm video, hay video nổi bật. */
  | { readonly name: 'videos'; readonly id: string };

export type Tab = 'home' | 'search' | 'library' | 'settings';

export interface ScreenEntry {
  readonly kind: 'screen';
  readonly key: number;
  readonly route: Route;
}

interface OverlayEntry {
  readonly kind: 'overlay';
  readonly key: number;
  readonly id: string;
}

type Entry = ScreenEntry | OverlayEntry;

const HOME: Route = { name: 'home' };
const STORAGE_KEY = 'nk.nav';
const SCROLL_KEY = 'nk.scroll';

/** Mọi mục đã mở, đánh số theo vị trí trong lịch sử trình duyệt (state.nk); [depth] là mục đang hiện. */
const entries = signal<readonly Entry[]>([]);
const depth = signal(0);
let nextKey = 1;

const visible = computed(() => entries.value.slice(0, depth.value + 1));

/** Các màn hình đang mở, màn trên cùng ở cuối. Màn dưới vẫn giữ nguyên (chỗ đang cuộn, chữ đang gõ). */
export const screens = computed(() => visible.value.filter((entry): entry is ScreenEntry => entry.kind === 'screen'));

/** Các lớp phủ đang mở, lớp trên cùng ở cuối. */
export const overlays = computed(() =>
  visible.value.filter((entry): entry is OverlayEntry => entry.kind === 'overlay').map((entry) => entry.id),
);

/** Tab đang chọn: tab nằm gần đỉnh nhất. */
export const currentTab = computed<Tab>(() => {
  for (const entry of [...screens.value].reverse()) {
    const name = entry.route.name;
    if (name === 'home' || name === 'search' || name === 'library' || name === 'settings') return name;
  }
  return 'home';
});

/** Tăng mỗi lần bấm lại tab đang mở: màn hình đó cuộn về đầu. */
export const tabReselect = signal({ tab: 'home' as Tab, count: 0 });

export function hashOf(route: Route): string {
  switch (route.name) {
    case 'home':
      return '#/';
    case 'search':
      return '#/tim-kiem';
    case 'library':
      return '#/cua-toi';
    case 'settings':
      return '#/cai-dat';
    case 'category':
      return `#/chu-de/${encodeURIComponent(route.id)}`;
    case 'track':
      return `#/nghe/${encodeURIComponent(route.id)}`;
    case 'prayer':
      return `#/van-khan/${encodeURIComponent(route.id)}`;
    case 'chant':
      return `#/tung-kinh/${encodeURIComponent(route.id)}`;
    case 'beads':
      return '#/niem-phat';
    case 'spotlight':
      return `#/chuyen-de/${encodeURIComponent(route.id)}`;
    case 'biography':
      return `#/tieu-su/${encodeURIComponent(route.id)}`;
    case 'videos':
      return `#/video/${encodeURIComponent(route.id)}`;
  }
}

/** Bài văn khấn [id]; bài đã chuyển sang Văn cúng thì mở ở đó. */
function prayerRoute(id: string): Route {
  return MOVED_PRAYERS.has(id) ? { name: 'chant', id } : { name: 'prayer', id };
}

function routeOf(hash: string): Route {
  const path = hash.replace(/^#\/?/, '');
  const [first, second, third] = path.split('/');
  if (first === 'tim-kiem') return { name: 'search' };
  if (first === 'cua-toi') return { name: 'library' };
  if (first === 'cai-dat') return { name: 'settings' };
  if (first === 'chu-de' && second) return { name: 'category', id: decodeURIComponent(second) };
  if (first === 'nghe' && second) return { name: 'track', id: decodeURIComponent(second) };
  if (first === 'van-khan' && second) return prayerRoute(decodeURIComponent(second));
  // #/tung-kinh/<mã bài>/tiep: bấm thông báo nhắc tụng (public/push-sw.js), tụng tiếp ngay chỗ dở.
  if (first === 'tung-kinh' && second) return { name: 'chant', id: decodeURIComponent(second), resume: third === 'tiep' };
  if (first === 'niem-phat') return { name: 'beads' };
  if (first === 'chuyen-de' && second) return { name: 'spotlight', id: decodeURIComponent(second) };
  if (first === 'tieu-su' && second) return { name: 'biography', id: decodeURIComponent(second) };
  if (first === 'video' && second) return { name: 'videos', id: decodeURIComponent(second) };
  return HOME;
}

const screenEntry = (route: Route): ScreenEntry => ({ kind: 'screen', key: nextKey++, route });

/**
 * Nút đang có tiêu điểm lúc mở mỗi mục (màn hình, lớp phủ): đóng mục đó thì tiêu điểm về lại nút này, để người dùng bàn
 * phím, trình đọc màn hình đi tiếp từ chỗ cũ chứ không bị đưa về đầu trang. Chỉ nhớ trong lần mở trang này.
 */
const openers = new WeakMap<Entry, HTMLElement>();

function rememberOpener(entry: Entry): void {
  const active = document.activeElement;
  if (active instanceof HTMLElement && active !== document.body) openers.set(entry, active);
}

/** Trả tiêu điểm về [element] khi trang đã vẽ lại xong (lớp phủ đã đóng, màn bên dưới đã hiện và bấm được). */
function restoreFocus(element: HTMLElement | undefined): void {
  if (!element) return;
  window.setTimeout(() => {
    if (!element.isConnected || element.closest('[inert]') || element.getClientRects().length === 0) return;
    element.focus({ preventScroll: true });
  }, 0);
}

/** Chỗ đang cuộn của từng màn, theo key của màn: ScreenStack.tsx ghi lúc bác cuộn, trả lại khi màn hiện ra. */
export const scrollOffsets = new Map<number, number>();

/**
 * Trang sắp mở lại bằng bản mới (update.ts): nhớ chỗ đang xem ở từng màn, để mở lại vẫn ở đúng chỗ. Bài đang tụng thì
 * tụng tiếp ngay chỗ dở, không hỏi.
 */
export function keepPlaces(): void {
  entries.value = entries.peek().map((entry) =>
    entry.kind === 'screen' && entry.route.name === 'chant' ? { ...entry, route: { ...entry.route, resume: true } } : entry,
  );
  persist();
  const kept = screens.peek().map(({ key }) => [key, scrollOffsets.get(key) ?? 0]);
  try {
    sessionStorage.setItem(SCROLL_KEY, JSON.stringify(kept));
  } catch {
    // Không nhớ được thì các màn mở lại ở đầu trang.
  }
}

/** Lấy lại chỗ đang cuộn do [keepPlaces] nhớ; chỉ dùng một lần. */
function restoreScrollOffsets(): void {
  try {
    const kept: [number, number][] = JSON.parse(sessionStorage.getItem(SCROLL_KEY) ?? '[]');
    sessionStorage.removeItem(SCROLL_KEY);
    for (const [key, top] of kept) scrollOffsets.set(key, top);
  } catch {
    // Như trên.
  }
}

function persist(): void {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ entries: entries.value, nextKey }));
  } catch {
    // Không lưu được thì tải lại trang sẽ về Trang chủ.
  }
}

/** Đang chờ trình duyệt quay lại (history.go chạy không đồng bộ): bỏ qua lệnh bấm trùng. */
let navigating = false;
let navigatingTimer: number | undefined;
/** Việc làm tiếp sau khi quay lại xong, như mở tab mới sau khi về Trang chủ. */
let afterPop: (() => void) | null = null;

function go(delta: number, then: (() => void) | null = null): void {
  if (delta === 0) {
    then?.();
    return;
  }
  navigating = true;
  afterPop = then;
  window.clearTimeout(navigatingTimer);
  navigatingTimer = window.setTimeout(() => {
    navigating = false;
  }, 1500);
  history.go(delta);
}

function push(entry: Entry, url?: string): void {
  rememberOpener(entry);
  const next = depth.value + 1;
  entries.value = [...entries.value.slice(0, next), entry];
  depth.value = next;
  history.pushState({ nk: next }, '', url);
  persist();
}

/** Mở màn hình mới chồng lên màn đang xem. */
export function navigate(route: Route): void {
  if (navigating) return;
  push(screenEntry(route), hashOf(route));
}

/**
 * Thay màn hình đang xem bằng [route], không thêm mục lịch sử: sang vị trước, vị sau trong tiểu sử, để nút quay lại về
 * thẳng màn chuyên đề (bên Android: backStack[lastIndex] = BiographyKey(id)).
 */
export function replace(route: Route): void {
  if (navigating) return;
  if (entries.value[depth.value]?.kind !== 'screen') return;
  replaceTop(screenEntry(route));
  history.replaceState({ nk: depth.value }, '', hashOf(route));
}

/** Đặt [entry] vào đúng chỗ mục trên cùng: quay lại thì tiêu điểm về nút đã mở mục cũ (như ảnh một vị ở chuyên đề). */
function replaceTop(entry: Entry): void {
  const opener = openers.get(entries.value[depth.value]);
  if (opener) openers.set(entry, opener);
  entries.value = [...entries.value.slice(0, depth.value), entry];
  persist();
}

/** Quay lại màn hình trước (nút ← trên thanh tiêu đề). */
export function back(): void {
  if (navigating || depth.value === 0) return;
  go(-1);
}

/**
 * Chuyển tab. Trang chủ luôn nằm dưới đáy, tab khác đặt ngay trên Trang chủ, nên bấm quay lại từ một tab sẽ về Trang
 * chủ. Tab đó đang mở sẵn ngay trên Trang chủ thì giữ nguyên (chữ đang tìm, chỗ đang cuộn); bấm lại tab đang xem thì
 * cuộn về đầu.
 */
export function selectTab(tab: Tab): void {
  if (navigating) return;
  const targetDepth = tab === 'home' ? 0 : 1;
  const atTarget = entries.value[targetDepth];
  const kept = tab === 'home' || (atTarget?.kind === 'screen' && atTarget.route.name === tab && depth.value >= 1);
  if (kept) {
    if (depth.value === targetDepth) tabReselect.value = { tab, count: tabReselect.value.count + 1 };
    else go(targetDepth - depth.value);
    return;
  }
  go(-depth.value, () => push(screenEntry({ name: tab }), hashOf({ name: tab })));
}

export function openOverlay(id: string): void {
  if (navigating || overlays.value.includes(id)) return;
  push({ kind: 'overlay', key: nextKey++, id });
}

/** Thay lớp phủ trên cùng bằng lớp phủ [id], không thêm mục lịch sử: đóng [id] thì về thẳng màn bên dưới. */
export function replaceOverlay(id: string): void {
  if (navigating || entries.value[depth.value]?.kind !== 'overlay') return;
  replaceTop({ kind: 'overlay', key: nextKey++, id });
}

/** Đóng lớp phủ [id] cùng mọi lớp mở chồng trên nó. */
export function closeOverlay(id: string): void {
  if (navigating) return;
  const index = visible.value.findIndex((entry) => entry.kind === 'overlay' && entry.id === id);
  if (index < 0) return;
  go(index - 1 - depth.value);
}

/**
 * Đóng lớp phủ [id] cùng mọi lớp mở chồng trên nó, xong thì làm [then], như mở một màn: màn mới nằm ngay trên màn bên
 * dưới, bấm quay lại thì về đó, không về lớp phủ.
 */
export function closeOverlayThen(id: string, then: () => void): void {
  if (navigating) return;
  const index = visible.value.findIndex((entry) => entry.kind === 'overlay' && entry.id === id);
  if (index < 0) then();
  else go(index - 1 - depth.value, then);
}

function onPopState(event: PopStateEvent): void {
  navigating = false;
  window.clearTimeout(navigatingTimer);
  const state: unknown = event.state;
  const target = state && typeof state === 'object' && 'nk' in state && typeof state.nk === 'number' ? state.nk : null;
  if (target == null) {
    // Địa chỉ đổi bằng tay (hay bấm một liên kết #…): mở màn hình đó chồng lên.
    const next = depth.value + 1;
    entries.value = [...entries.value.slice(0, next), screenEntry(routeOf(location.hash))];
    depth.value = next;
    history.replaceState({ nk: next }, '');
    persist();
    return;
  }
  if (!entries.value[target]) {
    // Mục không còn nhớ (hiếm gặp): dựng lại theo địa chỉ.
    const filled = [...entries.value];
    for (let i = 0; i < target; i++) filled[i] ??= screenEntry(HOME);
    filled[target] = screenEntry(routeOf(location.hash));
    entries.value = filled;
  }
  const forward = target > depth.value;
  // Mục thấp nhất vừa đóng: tiêu điểm về lại nút đã mở nó.
  const closed = target < depth.value ? entries.value[target + 1] : undefined;
  depth.value = target;
  persist();
  if (forward && entries.value[target].kind === 'overlay') {
    // Lớp phủ không mở lại bằng nút tới của trình duyệt.
    go(-1);
    return;
  }
  const then = afterPop;
  afterPop = null;
  // Quay lại để làm tiếp việc khác (như đổi tab): tiêu điểm để việc đó lo, không trả về nút cũ.
  if (then) then();
  else if (closed) restoreFocus(openers.get(closed));
}

/** Đọc lại các màn hình đã mở (tải lại trang), hay mở thẳng màn hình theo địa chỉ (liên kết chia sẻ). */
export function startNavigation(): void {
  history.scrollRestoration = 'manual';
  window.addEventListener('popstate', onPopState);
  const state: unknown = history.state;
  const current = state && typeof state === 'object' && 'nk' in state && typeof state.nk === 'number' ? state.nk : null;
  let saved: { entries: Entry[]; nextKey: number } | null = null;
  try {
    saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? 'null');
  } catch {
    saved = null;
  }
  if (saved && current != null && Array.isArray(saved.entries) && saved.entries[current]) {
    entries.value = saved.entries.map((entry) =>
      entry.kind === 'screen' && entry.route.name === 'prayer' ? { ...entry, route: prayerRoute(entry.route.id) } : entry,
    );
    nextKey = saved.nextKey;
    restoreScrollOffsets();
    // Lớp phủ không mở lại sau khi tải lại trang: về màn hình nằm dưới.
    let screenIndex = current;
    while (screenIndex > 0 && saved.entries[screenIndex].kind === 'overlay') screenIndex--;
    depth.value = screenIndex;
    if (screenIndex !== current) go(screenIndex - current);
    return;
  }
  const route = routeOf(location.hash);
  entries.value = [screenEntry(HOME)];
  depth.value = 0;
  history.replaceState({ nk: 0 }, '', '#/');
  persist();
  if (route.name !== 'home') navigate(route);
}

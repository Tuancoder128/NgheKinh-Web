import { computed, signal, type Signal } from '@preact/signals';

// Dữ liệu người nghe, lưu trong trình duyệt (localStorage), như DataStore bên Android (UserDataRepository.kt).
// Mỗi khoá một giá trị JSON; mở nhiều thẻ cùng lúc thì thẻ này đổi, thẻ kia đọc lại ngay (sự kiện "storage").

export type ThemeMode = 'SYSTEM' | 'LIGHT' | 'DARK';

/** Cỡ chữ của cả trang: [scale] nhân thêm vào cỡ chữ mặc định. */
export const APP_TEXT_SIZES = { SMALL: 0.9, NORMAL: 1, LARGE: 1.15, LARGER: 1.3, LARGEST: 1.5 } as const;
export type AppTextSize = keyof typeof APP_TEXT_SIZES;

const MAX_RECENTS = 30;
const MAX_POSITIONS = 200;
/** Mới nghe chưa tới chừng này thì không lưu chỗ nghe dở. */
export const MIN_RESUME_MS = 15_000;
/** Còn chừng này nữa là hết bài thì coi như đã nghe hết. */
const END_MARGIN_MS = 20_000;
const MAX_PRACTICE_DAYS = 400;

const PREFIX = 'nk.';

function read<T>(key: string, fallback: T, valid: (value: unknown) => value is T): T {
  try {
    const text = localStorage.getItem(PREFIX + key);
    if (text == null) return fallback;
    const value: unknown = JSON.parse(text);
    return valid(value) ? value : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // Trình duyệt đầy bộ nhớ hay chặn lưu (chế độ ẩn danh cũ): vẫn dùng được trong lần mở này.
  }
}

const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'string');
const isPositions = (value: unknown): value is [string, number][] =>
  Array.isArray(value) &&
  value.every((item) => Array.isArray(item) && typeof item[0] === 'string' && typeof item[1] === 'number');
const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const isTheme = (value: unknown): value is ThemeMode => value === 'SYSTEM' || value === 'LIGHT' || value === 'DARK';
const isTextSize = (value: unknown): value is AppTextSize => typeof value === 'string' && value in APP_TEXT_SIZES;
const isRecord = (value: unknown): value is Record<string, number> =>
  !!value &&
  typeof value === 'object' &&
  !Array.isArray(value) &&
  Object.values(value).every((item) => typeof item === 'number');

interface Stored<T> {
  readonly key: string;
  readonly signal: Signal<T>;
  load(): T;
}

const stored: Stored<unknown>[] = [];

function persisted<T>(key: string, fallback: T, valid: (value: unknown) => value is T): Signal<T> {
  const load = () => read(key, fallback, valid);
  const value = signal(load());
  stored.push({ key, signal: value as Signal<unknown>, load });
  return value;
}

function save<T>(target: Signal<T>, key: string, value: T): void {
  target.value = value;
  write(key, value);
}

/** Bài kinh đã lưu (bấm hình trái tim), theo thứ tự lưu. */
export const favorites = persisted('favorites', [] as string[], isStringArray);
export const favoriteSet = computed(() => new Set(favorites.value));

/** Bài đã nghe, mới nhất trước. */
export const recents = persisted('recents', [] as string[], isStringArray);

/** Chỗ nghe dở của từng bài (mili giây), bài nghe gần nhất trước. */
const positionList = persisted('positions', [] as [string, number][], isPositions);
export const positions = computed(() => new Map(positionList.value));

/** Tốc độ phát, 1 là bình thường. */
export const speed = persisted('speed', 1, isNumber);

export const themeMode = persisted('theme', 'DARK' as ThemeMode, isTheme);
export const appTextSize = persisted('textSize', 'NORMAL' as AppTextSize, isTextSize);

/** Nhật ký công phu: ngày "yyyy-mm-dd" -> số giây đã tụng, đọc. */
export const practiceLog = persisted('practice', {} as Record<string, number>, isRecord);

export function isFavorite(trackId: string): boolean {
  return favoriteSet.value.has(trackId);
}

export function toggleFavorite(trackId: string): void {
  const list = favorites.peek();
  save(favorites, 'favorites', list.includes(trackId) ? list.filter((id) => id !== trackId) : [...list, trackId]);
}

/** Đưa bài lên đầu "Nghe gần đây". */
export function addRecent(trackId: string): void {
  save(recents, 'recents', [trackId, ...recents.peek().filter((id) => id !== trackId)].slice(0, MAX_RECENTS));
}

export function clearRecents(): void {
  save(recents, 'recents', []);
}

/** Lưu vị trí nghe dở; bỏ lưu nếu mới nghe vài giây hoặc đã nghe gần hết. */
export function savePosition(trackId: string, positionMs: number, durationMs: number): void {
  const finished = durationMs > 0 && positionMs >= durationMs - END_MARGIN_MS;
  const rest = positionList.peek().filter(([id]) => id !== trackId);
  const keep = positionMs >= MIN_RESUME_MS && !finished;
  const next = keep ? [[trackId, Math.round(positionMs)] as [string, number], ...rest] : rest;
  if (!keep && rest.length === positionList.peek().length) return;
  save(positionList, 'positions', next.slice(0, MAX_POSITIONS));
}

export function positionOf(trackId: string): number {
  return positions.value.get(trackId) ?? 0;
}

export function setSpeed(value: number): void {
  save(speed, 'speed', value);
}

export function setThemeMode(mode: ThemeMode): void {
  save(themeMode, 'theme', mode);
}

export function setAppTextSize(size: AppTextSize): void {
  save(appTextSize, 'textSize', size);
}

/** Cộng thêm [seconds] giây tụng, đọc vào ngày [isoDate] của nhật ký công phu. */
export function addPractice(isoDate: string, seconds: number): void {
  const log = { ...practiceLog.peek(), [isoDate]: (practiceLog.peek()[isoDate] ?? 0) + seconds };
  const kept = Object.keys(log).sort().reverse().slice(0, MAX_PRACTICE_DAYS);
  save(practiceLog, 'practice', Object.fromEntries(kept.map((key) => [key, log[key]])));
}

// Thẻ khác của trình duyệt vừa ghi: đọc lại khoá đó.
window.addEventListener('storage', (event) => {
  const entry = stored.find((item) => PREFIX + item.key === event.key);
  if (entry) entry.signal.value = entry.load();
});

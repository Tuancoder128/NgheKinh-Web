import { computed, signal, type Signal } from '@preact/signals';
import { NO_BEADS, type Beads } from '../domain/beads';
import { MAX_TURNS } from '../domain/chantTurns';
import { ritesOf, type Memorial, type MemorialDay, type MemorialName, type YearlyDay } from '../domain/memorialDays';
import { DEFAULT_PACE, isPaceSpeed, type ChantPace } from '../domain/pace';
import { DEFAULT_REMINDER, type ReminderSettings } from '../domain/reminderCalendar';

// Dữ liệu người nghe, lưu trong trình duyệt (localStorage), như DataStore bên Android (UserDataRepository.kt).
// Mỗi khoá một giá trị JSON; mở nhiều thẻ cùng lúc thì thẻ này đổi, thẻ kia đọc lại ngay (sự kiện "storage").

export type ThemeMode = 'SYSTEM' | 'LIGHT' | 'DARK';

/** Cỡ chữ của cả trang: [scale] nhân thêm vào cỡ chữ mặc định. */
export const APP_TEXT_SIZES = { SMALL: 0.9, NORMAL: 1, LARGE: 1.15, LARGER: 1.3, LARGEST: 1.5 } as const;
export type AppTextSize = keyof typeof APP_TEXT_SIZES;

/** Tên từng nấc cỡ chữ, ở thẻ "Cỡ chữ" (Cài đặt) và thẻ hỏi cỡ chữ ở Trang chủ. */
export const APP_TEXT_SIZE_LABELS: Record<AppTextSize, string> = {
  SMALL: 'Nhỏ',
  NORMAL: 'Vừa',
  LARGE: 'To',
  LARGER: 'Rất to',
  LARGEST: 'To nhất',
};

const MAX_RECENTS = 30;
const MAX_POSITIONS = 200;
/** Mới nghe chưa tới chừng này thì không lưu chỗ nghe dở. */
export const MIN_RESUME_MS = 15_000;
/** Còn chừng này nữa là hết bài thì coi như đã nghe hết. */
const END_MARGIN_MS = 20_000;
const MAX_PRACTICE_DAYS = 400;
/** Mới ở vài dòng đầu bài thì chưa cần nhớ chỗ tụng dở. */
export const MIN_RESUME_LINE = 3;
const MAX_CHANT_PROGRESS = 50;
/** Ô "Hồi hướng cho" giữ nhiều nhất chừng này ký tự. */
export const MAX_DEDICATION_LENGTH = 200;
export const MAX_PRAYER_FIELD_LENGTH = 150;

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
const isObject = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);
const isRecord = (value: unknown): value is Record<string, number> =>
  isObject(value) && Object.values(value).every((item) => typeof item === 'number');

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

/** Bài đã nghe và video đã xem ("yt:<mã video>"), mới nhất trước. */
export const recents = persisted('recents', [] as string[], isStringArray);

/** Video YouTube đã xem: lưu kèm tên và kênh để hiện lại trong "Nghe gần đây" (RecentVideo bên Android). */
export interface RecentVideo {
  readonly id: string;
  readonly title: string;
  /** Kênh đăng video, hoặc tên vị thầy với playlist tự chọn. */
  readonly channel: string | null;
  readonly durationSec: number | null;
}

const isRecentVideos = (value: unknown): value is Record<string, RecentVideo> =>
  isObject(value) &&
  Object.values(value).every((video) => isObject(video) && typeof video.id === 'string' && typeof video.title === 'string');

/** Tên, kênh của các video trong "Nghe gần đây", theo mã video. */
export const recentVideos = persisted('recentVideos', {} as Record<string, RecentVideo>, isRecentVideos);

const YOUTUBE_PREFIX = 'yt:';

/** Mã một video trong "Nghe gần đây", để không lẫn với mã bài kinh (youTubeMediaId bên Android). */
export function recentVideoKey(videoId: string): string {
  return YOUTUBE_PREFIX + videoId;
}

/** Mã video YouTube của một mục "Nghe gần đây"; null khi đó là bài kinh. */
export function videoIdOfRecent(key: string): string | null {
  return key.startsWith(YOUTUBE_PREFIX) ? key.slice(YOUTUBE_PREFIX.length) : null;
}

/** Chỗ nghe dở của từng bài (mili giây), bài nghe gần nhất trước. */
const positionList = persisted('positions', [] as [string, number][], isPositions);
export const positions = computed(() => new Map(positionList.value));

/** Tốc độ phát, 1 là bình thường. */
export const speed = persisted('speed', 1, isNumber);

export const themeMode = persisted('theme', 'DARK' as ThemeMode, isTheme);
export const appTextSize = persisted('textSize', 'NORMAL' as AppTextSize, isTextSize);

/** Nhật ký công phu: ngày "yyyy-mm-dd" -> số giây đã tụng, đọc. */
export const practiceLog = persisted('practice', {} as Record<string, number>, isRecord);

/** Cỡ chữ (px, như sp bên Android) khi đọc văn khấn, bài tụng: to hơn chữ thường để người lớn tuổi dễ đọc. */
export const DEFAULT_READING_TEXT_SIZE = 22;
export const MIN_READING_TEXT_SIZE = 16;
export const MAX_READING_TEXT_SIZE = 44;
export const READING_TEXT_SIZE_STEP = 2;
export const readingTextSize = persisted('readingTextSize', DEFAULT_READING_TEXT_SIZE, isNumber);

/** Nền của màn hình đọc: theo trang, giấy kem, rõ nét (trắng đen), nền đen chữ vàng ấm. */
export type ReadingTheme = 'APP' | 'PAPER' | 'HIGH_CONTRAST' | 'NIGHT';
export const READING_THEMES: readonly ReadingTheme[] = ['APP', 'PAPER', 'HIGH_CONTRAST', 'NIGHT'];

/** Nền và kiểu chữ chọn bằng nút "Aa", dùng chung cho văn khấn và bài tụng. */
export interface ReadingAppearance {
  readonly theme: ReadingTheme;
  readonly bold: boolean;
  /** Chữ có chân (serif) như sách in. */
  readonly serif: boolean;
  /** Các hàng chữ cách xa nhau hơn, mắt kém đỡ nhìn nhầm hàng. */
  readonly wideSpacing: boolean;
}

const DEFAULT_APPEARANCE: ReadingAppearance = { theme: 'APP', bold: false, serif: false, wideSpacing: false };
const isAppearance = (value: unknown): value is ReadingAppearance =>
  isObject(value) &&
  READING_THEMES.includes(value.theme as ReadingTheme) &&
  typeof value.bold === 'boolean' &&
  typeof value.serif === 'boolean' &&
  typeof value.wideSpacing === 'boolean';
export const readingAppearance = persisted('readingAppearance', DEFAULT_APPEARANCE, isAppearance);

const isPace = (value: unknown): value is ChantPace =>
  isObject(value) && isPaceSpeed(value.speed) && typeof value.bell === 'boolean';
/** Nhịp chữ tự chạy và tiếng chuông khi tụng, đọc văn khấn. */
export const chantPace = persisted('chantPace', DEFAULT_PACE, isPace);

/** Hai cách cho chữ chạy: chữ tự chạy theo nhịp ("Tự chạy"), hay tự sang từng câu ("Câu tiếp"). */
export type ChantMode = 'PACE' | 'STEP';

/**
 * Cách bác cho chữ chạy lần trước (chỉ có ở bản web), để bấm "Tụng tiếp" là chữ chạy luôn theo cách đó, không phải bấm
 * thêm "Tự chạy" hay "Câu tiếp". Null khi bác chưa dùng nút nào (tự cuộn mà tụng): "Tụng tiếp" chỉ mở tới chỗ dở.
 */
export const chantMode = persisted(
  'chantMode',
  null as ChantMode | null,
  (value): value is ChantMode | null => value === null || value === 'PACE' || value === 'STEP',
);

/** Số phút tụng mỗi ngày (buổi tụng hôm nay dừng ở cuối phẩm gần đủ số phút này); 0 là không giới hạn. */
export const dailyChantMinutes = persisted('dailyChantMinutes', 0, isNumber);

/** Bài tụng đã lưu vào "Của tôi" (Chant.id), theo thứ tự lưu. */
export const favoriteChants = persisted('favoriteChants', [] as string[], isStringArray);
export const favoriteChantSet = computed(() => new Set(favoriteChants.value));

/** Chỗ đang tụng dở một bài tụng: dòng đang tụng, trên tổng số dòng của bài lúc lưu. */
export interface ReadingProgress {
  readonly line: number;
  readonly lineCount: number;
}

/** Phần đã tụng, từ 0 đến 1. */
export function progressFraction(progress: ReadingProgress): number {
  return progress.lineCount <= 1 ? 0 : Math.min(1, Math.max(0, progress.line / (progress.lineCount - 1)));
}

const isProgressList = (value: unknown): value is [string, number, number][] =>
  Array.isArray(value) &&
  value.every(
    (item) =>
      Array.isArray(item) && typeof item[0] === 'string' && typeof item[1] === 'number' && typeof item[2] === 'number',
  );
/** Chỗ tụng dở của từng bài, bài tụng gần nhất trước. */
const chantProgressList = persisted('chantProgress', [] as [string, number, number][], isProgressList);
export const chantProgress = computed(
  () => new Map(chantProgressList.value.map(([id, line, lineCount]) => [id, { line, lineCount } as ReadingProgress])),
);

/** Người được hồi hướng công đức khi tụng xong, như "ông bà, cha mẹ"; rỗng khi chưa ghi. */
export const dedication = persisted('dedication', '', (value): value is string => typeof value === 'string');

/**
 * Người tụng, người khấn: thông tin tự điền vào văn khấn và các chỗ trống trong lời kinh, chỉ lưu trong trình duyệt
 * này, không gửi đi đâu. Chuỗi rỗng là chưa ghi: bài để lời nhắc người đọc tự nói.
 *
 * @param wishes điều cầu nguyện chọn lần trước, như ["Bình an", "Sức khỏe"]; rỗng thì cầu bình an
 * @param askDismissed đã bấm "Để sau" ở thẻ hỏi tên đầu bài: thẻ không hiện nữa
 */
export interface PrayerProfile {
  readonly name: string;
  readonly birthYear: string;
  readonly address: string;
  readonly dharmaName: string;
  readonly master: string;
  readonly shrine: string;
  readonly wishes: readonly string[];
  readonly askDismissed: boolean;
}

export const EMPTY_PROFILE: PrayerProfile = {
  name: '',
  birthYear: '',
  address: '',
  dharmaName: '',
  master: '',
  shrine: '',
  wishes: [],
  askDismissed: false,
};

const isProfile = (value: unknown): value is PrayerProfile =>
  isObject(value) &&
  ['name', 'birthYear', 'address', 'dharmaName', 'master', 'shrine'].every((key) => typeof value[key] === 'string') &&
  isStringArray(value.wishes) &&
  typeof value.askDismissed === 'boolean';
export const prayerProfile = persisted('prayerProfile', EMPTY_PROFILE, isProfile);

/** Nơi cúng bác cho biết (offeringPlace.ts) và lúc cho biết (Date.now()); [place] rỗng là bác bấm "Để sau". */
export interface OfferingPlace {
  readonly place: string;
  readonly at: number;
}

const isOfferingPlace = (value: unknown): value is OfferingPlace | null =>
  value === null || (isObject(value) && typeof value.place === 'string' && typeof value.at === 'number');

/**
 * Nơi cúng lần gần nhất (chỉ có ở bản web), để lần sau cúng ở đó thì chạm một cái là xong. Không tự điền vào bài: mỗi
 * lần mở bài văn cúng đều hỏi lại (ChantScreen.tsx).
 */
export const lastOfferingPlace = persisted('offeringPlace', null as OfferingPlace | null, isOfferingPlace);

/** Nhớ nơi cúng bác vừa cho biết; nơi rỗng là xoá nơi đã nhớ. */
export function rememberOfferingPlace(given: OfferingPlace): void {
  save(lastOfferingPlace, 'offeringPlace', given.place === '' ? null : given);
}

export function isFavorite(trackId: string): boolean {
  return favoriteSet.value.has(trackId);
}

/** Lưu hay bỏ lưu bài [trackId]. [notify]: false khi chỉ lấy lại bài vừa lỡ tay bỏ lưu (không tính là lưu thêm). */
export function toggleFavorite(trackId: string, notify = true): void {
  const list = favorites.peek();
  const adding = !list.includes(trackId);
  save(favorites, 'favorites', adding ? [...list, trackId] : list.filter((id) => id !== trackId));
  if (adding && notify) itemSavedListener?.();
}

let itemSavedListener: (() => void) | null = null;

/** Gọi [listener] mỗi lần bác lưu thêm một bài (bài nghe hay bài tụng); bỏ lưu, lấy lại bản sao thì không gọi. */
export function onItemSaved(listener: () => void): void {
  itemSavedListener = listener;
}

/** Đưa bài lên đầu "Nghe gần đây". */
export function addRecent(trackId: string): void {
  pushRecent(trackId, recentVideos.peek());
}

/** Đưa video vừa xem lên đầu "Nghe gần đây". */
export function addRecentVideo(video: RecentVideo): void {
  pushRecent(recentVideoKey(video.id), { ...recentVideos.peek(), [video.id]: video });
}

/** Đưa [key] lên đầu "Nghe gần đây" và bỏ bớt mục cũ, kể cả tên, kênh của video vừa rơi khỏi danh sách. */
function pushRecent(key: string, videos: Record<string, RecentVideo>): void {
  const list = [key, ...recents.peek().filter((id) => id !== key)].slice(0, MAX_RECENTS);
  save(recents, 'recents', list);
  const kept: Record<string, RecentVideo> = {};
  for (const item of list) {
    const videoId = videoIdOfRecent(item);
    if (videoId && videos[videoId]) kept[videoId] = videos[videoId];
  }
  if (Object.keys(kept).length !== Object.keys(recentVideos.peek()).length || videos !== recentVideos.peek()) {
    save(recentVideos, 'recentVideos', kept);
  }
}

/**
 * Xoá danh sách nghe gần đây, cùng số ngày nghe từng bài ("Bài hay nghe" cũng lấy từ những bài đã nghe). Dấu "Đã nghe"
 * thì giữ.
 */
export function clearRecents(): void {
  if (heardList.peek() === null) save(heardList, 'heard', heard.peek());
  save(recents, 'recents', []);
  save(recentVideos, 'recentVideos', {});
  save(playCountList, 'playCounts', []);
}

/** Lưu vị trí nghe dở; bỏ lưu nếu mới nghe vài giây. Đã nghe gần hết thì cũng bỏ, và coi là bài đã nghe hết. */
export function savePosition(trackId: string, positionMs: number, durationMs: number): void {
  const finished = durationMs > 0 && positionMs >= durationMs - END_MARGIN_MS;
  if (finished) markHeard(trackId);
  const rest = positionList.peek().filter(([id]) => id !== trackId);
  const keep = positionMs >= MIN_RESUME_MS && !finished;
  const next = keep ? [[trackId, Math.round(positionMs)] as [string, number], ...rest] : rest;
  if (!keep && rest.length === positionList.peek().length) return;
  save(positionList, 'positions', next.slice(0, MAX_POSITIONS));
}

export function positionOf(trackId: string): number {
  return positions.value.get(trackId) ?? 0;
}

const MAX_PLAY_COUNTS = 200;

const isPlayCounts = (value: unknown): value is [string, number, string][] =>
  Array.isArray(value) &&
  value.every(
    (item) => Array.isArray(item) && typeof item[0] === 'string' && isNumber(item[1]) && typeof item[2] === 'string',
  );

/**
 * Số ngày bác đã nghe từng bài và ngày nghe gần nhất (mỗi ngày tính một lần, nghe liền một phút mới tính, xem
 * playbackWiring.ts), bài nghe gần nhất trước: cho mục "Bài hay nghe" ở Của tôi, để bác không phải nhớ bấm lưu bài mình
 * hay nghe (chỉ có ở bản web). Tính theo ngày, nên một bài dài nghe nhiều lần trong một ngày vẫn chỉ là một.
 */
const playCountList = persisted('playCounts', [] as [string, number, string][], isPlayCounts);
export const playDays = computed(() => new Map(playCountList.value.map(([id, days]) => [id, days])));

/** Tính bài [trackId] là đã nghe ngày [isoDate] (yyyy-mm-dd); ngày đó đã tính rồi thì thôi. */
export function countPlay(trackId: string, isoDate: string): void {
  const list = playCountList.peek();
  const old = list.find(([id]) => id === trackId);
  if (old?.[2] === isoDate) return;
  const entry: [string, number, string] = [trackId, (old?.[1] ?? 0) + 1, isoDate];
  save(playCountList, 'playCounts', [entry, ...list.filter(([id]) => id !== trackId)].slice(0, MAX_PLAY_COUNTS));
}

/** Đủ cho mọi bài trong danh mục (hơn 300 bài). */
const MAX_HEARD = 1_000;

/**
 * Bài đã nghe hết, mới nhất trước (chỉ có ở bản web): dấu "Đã nghe" ở bài giảng, và để nút "Nghe tiếp" biết bài kế. null
 * khi chưa ghi lần nào: máy đã dùng Nghe Kinh từ trước khi có danh sách này thì suy ra từ số ngày nghe từng bài.
 */
const heardList = persisted(
  'heard',
  null as readonly string[] | null,
  (value): value is readonly string[] | null => value === null || isStringArray(value),
);

/** Bài đã nghe hết, mới nhất trước. Chưa ghi lần nào thì là những bài đã nghe quá một phút mà không còn chỗ nghe dở. */
export const heard = computed<readonly string[]>(
  () => heardList.value ?? playCountList.value.map(([id]) => id).filter((id) => !positions.value.has(id)),
);
export const heardSet = computed(() => new Set(heard.value));
// Ghi lại ngay từ lần mở trang đầu tiên có danh sách này, chứ không suy ra mãi: bài mới nghe hơn một phút rồi bấm "Nghe
// từ đầu" thì chưa phải là đã nghe.
if (heardList.peek() === null) save(heardList, 'heard', heard.peek());

/** Bác vừa nghe hết bài [trackId]. */
export function markHeard(trackId: string): void {
  const list = heard.peek();
  if (heardList.peek() !== null && list[0] === trackId) return;
  save(heardList, 'heard', [trackId, ...list.filter((id) => id !== trackId)].slice(0, MAX_HEARD));
}

/** Hàng đợi đang nghe: mã các bài và bài đang nghe trong đó. */
export interface LastQueue {
  readonly ids: readonly string[];
  readonly index: number;
}

const isLastQueue = (value: unknown): value is LastQueue | null =>
  value === null || (isObject(value) && isStringArray(value.ids) && Number.isInteger(value.index));

/**
 * Hàng đợi lúc nghe gần nhất: mở lại trang thì thanh phát nhỏ hiện lại bài đó, dừng ở chỗ nghe dở (chỉ có ở bản web).
 * Bấm ✕ ở thanh phát nhỏ thì xoá. Của riêng máy này, không đưa vào tệp sao lưu.
 */
export const lastQueue = persisted('lastQueue', null as LastQueue | null, isLastQueue);

export function saveLastQueue(ids: readonly string[], index: number): void {
  save(lastQueue, 'lastQueue', { ids: [...ids], index });
}

export function clearLastQueue(): void {
  if (lastQueue.peek() !== null) save(lastQueue, 'lastQueue', null);
}

/** Bài đang tụng dở lúc trang bị ẩn hay bị tắt: mã bài và giờ (ISO). */
export interface LastChant {
  readonly id: string;
  readonly at: string;
}

const isLastChant = (value: unknown): value is LastChant | null =>
  value === null || (isObject(value) && typeof value.id === 'string' && typeof value.at === 'string');

/**
 * Bài đang tụng dở gần nhất khi trang bị ẩn (máy khoá màn hình, bác sang việc khác, máy tự tắt trang chạy nền): mở lại
 * trang ngay sau đó thì vào thẳng bài đó (reopenRecentChant trong actions.ts). Rời bài thì xoá. Chỉ có ở bản web; của
 * riêng máy này, không đưa vào bản sao.
 */
export const lastChant = persisted('lastChant', null as LastChant | null, isLastChant);

export function markChantOpen(chantId: string, now: Date = new Date()): void {
  save(lastChant, 'lastChant', { id: chantId, at: now.toISOString() });
}

export function clearLastChant(): void {
  if (lastChant.peek() !== null) save(lastChant, 'lastChant', null);
}

/**
 * Phần tụng lần tới của bài tụng dở gần nhất, khi bác đã chọn số phút tụng mỗi ngày: từ dòng [line] tụng khoảng
 * [minutes] phút, tới hết ([endsAtPart]) hay tới giữa phần [endTitle]; [toEnd]: tới cuối bài. [doneOn]: ngày
 * (yyyy-mm-dd) bác tụng xong phần của ngày đó.
 */
export interface ChantPlan {
  readonly id: string;
  readonly line: number;
  readonly minutes: number;
  readonly endTitle: string | null;
  readonly endsAtPart: boolean;
  readonly toEnd: boolean;
  readonly doneOn: string | null;
}

const isChantPlan = (value: unknown): value is ChantPlan | null =>
  value === null ||
  (isObject(value) &&
    typeof value.id === 'string' &&
    Number.isInteger(value.line) &&
    isNumber(value.minutes) &&
    (value.endTitle === null || typeof value.endTitle === 'string') &&
    typeof value.endsAtPart === 'boolean' &&
    typeof value.toEnd === 'boolean' &&
    (value.doneOn === null || typeof value.doneOn === 'string'));

/**
 * Màn tụng tính phần tụng lần tới rồi ghi lại đây, để Trang chủ ghi "Phần tụng hôm nay: tới hết Quyển Thượng" mà không
 * phải đọc cả lời bài (chỉ có ở bản web). Của riêng máy này, không đưa vào bản sao: mở bài là tính lại.
 */
export const chantPlan = persisted('chantPlan', null as ChantPlan | null, isChantPlan);

export function saveChantPlan(plan: Omit<ChantPlan, 'doneOn'>): void {
  const old = chantPlan.peek();
  const same = old?.id === plan.id;
  if (
    same &&
    old.line === plan.line &&
    old.minutes === plan.minutes &&
    old.endTitle === plan.endTitle &&
    old.endsAtPart === plan.endsAtPart &&
    old.toEnd === plan.toEnd
  ) {
    return;
  }
  save(chantPlan, 'chantPlan', { ...plan, doneOn: same ? old.doneOn : null });
}

/** Bác vừa tụng xong phần tụng ngày [isoDate] (yyyy-mm-dd) của bài [chantId]. */
export function markChantPortionDone(chantId: string, isoDate: string): void {
  const old = chantPlan.peek();
  const plan: ChantPlan =
    old?.id === chantId
      ? { ...old, doneOn: isoDate }
      : { id: chantId, line: -1, minutes: 0, endTitle: null, endsAtPart: false, toEnd: false, doneOn: isoDate };
  save(chantPlan, 'chantPlan', plan);
}

const isBoolean = (value: unknown): value is boolean => typeof value === 'boolean';

/**
 * Bác đã trả lời câu hỏi "mỗi ngày tụng bao lâu" ở đầu một bài dài (chỉ có ở bản web): không hỏi lại; số phút đổi ở
 * Mục lục của bài.
 */
export const dailyAsked = persisted('dailyAsked', false, isBoolean);

export function markDailyAsked(): void {
  if (!dailyAsked.peek()) save(dailyAsked, 'dailyAsked', true);
}

/**
 * Số biến thần chú bác chọn cho từng bài (mã bài -> số biến), như Chú Đại Bi tụng 7 biến (chỉ có ở bản web). Bài chưa có
 * ở đây là bác chưa chọn: màn tụng hỏi một lần, còn lại thì tụng một biến.
 */
export const chantTurns = persisted('chantTurns', {} as Record<string, number>, isRecord);

/** Số biến thần chú khi tụng bài [chantId]: số bác đã chọn, chưa chọn thì một biến. */
export function chantTurnsOf(chantId: string, all: Readonly<Record<string, number>> = chantTurns.value): number {
  const turns = all[chantId];
  return Number.isInteger(turns) && turns >= 1 && turns <= MAX_TURNS ? turns : 1;
}

export function setChantTurns(chantId: string, turns: number): void {
  if (chantTurns.peek()[chantId] !== turns) save(chantTurns, 'chantTurns', { ...chantTurns.peek(), [chantId]: turns });
}

const isBeads = (value: unknown): value is Beads =>
  isObject(value) &&
  typeof value.phrase === 'string' &&
  [value.bead, value.rounds, value.count].every((item) => Number.isInteger(item) && (item as number) >= 0) &&
  isNumber(value.at) &&
  typeof value.bell === 'boolean' &&
  typeof value.vibrate === 'boolean';

/** Niệm Phật đếm chuỗi hạt (chỉ có ở bản web): câu đang niệm, hạt đang dừng, số chuỗi hôm nay. Đọc qua beadsNow. */
export const savedBeads = persisted('beads', NO_BEADS, isBeads);

export function saveBeads(beads: Beads): void {
  save(savedBeads, 'beads', beads);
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
  if (seconds <= 0) return;
  const log = { ...practiceLog.peek(), [isoDate]: (practiceLog.peek()[isoDate] ?? 0) + seconds };
  const kept = Object.keys(log).sort().reverse().slice(0, MAX_PRACTICE_DAYS);
  save(practiceLog, 'practice', Object.fromEntries(kept.map((key) => [key, log[key]])));
}

export function setReadingTextSize(size: number): void {
  save(readingTextSize, 'readingTextSize', Math.min(MAX_READING_TEXT_SIZE, Math.max(MIN_READING_TEXT_SIZE, size)));
}

export function setReadingAppearance(appearance: ReadingAppearance): void {
  save(readingAppearance, 'readingAppearance', appearance);
}

export function setChantPace(pace: ChantPace): void {
  save(chantPace, 'chantPace', pace);
}

export function setChantMode(mode: ChantMode | null): void {
  if (chantMode.peek() !== mode) save(chantMode, 'chantMode', mode);
}

export function setDailyChantMinutes(minutes: number): void {
  save(dailyChantMinutes, 'dailyChantMinutes', Math.max(0, Math.round(minutes)));
}

export function toggleFavoriteChant(chantId: string): void {
  const list = favoriteChants.peek();
  const adding = !list.includes(chantId);
  save(favoriteChants, 'favoriteChants', adding ? [...list, chantId] : list.filter((id) => id !== chantId));
  if (adding) itemSavedListener?.();
}

/**
 * Nhớ chỗ tụng dở của bài [chantId]. Mới ở vài dòng đầu thì thôi, giữ nguyên chỗ đã nhớ: bác cuộn lên đầu bài để lưu,
 * để gửi, hay vừa bấm "Tụng từ đầu" rồi đổi ý, thì chỗ dở (có khi đã mấy tiếng tụng) vẫn còn. Tới dòng cuối thì bỏ nhớ.
 */
export function saveChantProgress(chantId: string, line: number, lineCount: number): void {
  if (line < MIN_RESUME_LINE) return;
  if (line >= lineCount - 1) {
    removeChantProgress(chantId);
    return;
  }
  const rest = chantProgressList.peek().filter(([id]) => id !== chantId);
  const next = [[chantId, line, lineCount] as [string, number, number], ...rest];
  save(chantProgressList, 'chantProgress', next.slice(0, MAX_CHANT_PROGRESS));
}

/** Chỗ tụng dở vừa xoá, đủ để lấy lại đúng như cũ: bài nào, dở ở đâu, đứng thứ mấy trong danh sách. */
export interface RemovedChantProgress extends ReadingProgress {
  readonly chantId: string;
  readonly index: number;
}

/** Xoá chỗ tụng dở của bài [chantId] (đã tụng hết bài, hay thùng rác ở mục "Đang tụng dở"); null khi không có chỗ dở. */
export function removeChantProgress(chantId: string): RemovedChantProgress | null {
  const list = chantProgressList.peek();
  const index = list.findIndex(([id]) => id === chantId);
  if (index < 0) return null;
  const [, line, lineCount] = list[index];
  save(chantProgressList, 'chantProgress', list.filter((_, i) => i !== index));
  return { chantId, line, lineCount, index };
}

/** Lấy lại chỗ tụng dở vừa lỡ tay xoá, đúng thứ tự cũ; bài đã có chỗ dở mới (vừa tụng lại) thì giữ chỗ mới. */
export function restoreChantProgress({ chantId, line, lineCount, index }: RemovedChantProgress): void {
  const list = [...chantProgressList.peek()];
  if (list.some(([id]) => id === chantId)) return;
  list.splice(index, 0, [chantId, line, lineCount]);
  save(chantProgressList, 'chantProgress', list.slice(0, MAX_CHANT_PROGRESS));
}

export function setDedication(names: string): void {
  save(dedication, 'dedication', names.slice(0, MAX_DEDICATION_LENGTH));
}

/** Đổi thông tin người khấn; mỗi ô giữ nhiều nhất 150 ký tự. */
export function updatePrayerProfile(transform: (profile: PrayerProfile) => PrayerProfile): void {
  const profile = transform(prayerProfile.peek());
  const field = (text: string) => text.slice(0, MAX_PRAYER_FIELD_LENGTH);
  save(prayerProfile, 'prayerProfile', {
    name: field(profile.name),
    birthYear: field(profile.birthYear),
    address: field(profile.address),
    dharmaName: field(profile.dharmaName),
    master: field(profile.master),
    shrine: field(profile.shrine),
    wishes: [...profile.wishes],
    askDismissed: profile.askDismissed,
  });
}

const isMemorialName = (item: unknown): item is Record<string, unknown> & MemorialName =>
  isObject(item) && typeof item.id === 'string' && typeof item.name === 'string' && item.name !== '';
const isMemorialNames = (value: unknown): value is MemorialName[] => Array.isArray(value) && value.every(isMemorialName);
const isIntegerUpTo = (max: number, value: unknown) =>
  Number.isInteger(value) && (value as number) >= 1 && (value as number) <= max;
const isLunarDay = (item: Record<string, unknown>) => isIntegerUpTo(30, item.day) && isIntegerUpTo(12, item.month);
const isMemorialDays = (value: unknown): value is MemorialDay[] =>
  Array.isArray(value) && value.every((item) => isMemorialName(item) && isLunarDay(item));

/**
 * Ngày giỗ trong nhà (chỉ có ở bản web), theo thứ tự bác ghi. Chỉ nằm trong máy và trong bản sao của bác. Ngày mất của
 * người mới mất mà hỏng thì chỗ dùng tự bỏ qua (ritesOf), không bỏ cả danh sách.
 */
export const memorialDays = persisted('memorialDays', [] as MemorialDay[], isMemorialDays);

/**
 * Người đã khuất mà bác không nhớ ngày giỗ, chỉ có tên. Để riêng với [memorialDays]: những chỗ nhắc giỗ chỉ gặp người đã
 * có ngày, và bản trước của trang (thẻ trình duyệt chưa tải lại) vẫn đọc đúng ngày giỗ.
 */
export const undatedMemorials = persisted('undatedMemorials', [] as MemorialName[], isMemorialNames);

/** Ngày dương lịch năm nào cũng có, nên không nhận 29/2. */
const isSolarDay = ({ day, month }: Record<string, unknown>) =>
  isIntegerUpTo(12, month) && isIntegerUpTo(new Date(Date.UTC(2001, month as number, 0)).getUTCDate(), day);
const isYearlyDay = (value: unknown): value is YearlyDay =>
  isObject(value) && (value.solar === undefined ? isLunarDay(value) : value.solar === true && isSolarDay(value));

/** Ngày cúng chung mỗi năm cho những người chưa nhớ ngày giỗ; null khi bác chưa chọn. */
export const sharedMemorialDay = persisted(
  'sharedMemorialDay',
  null as YearlyDay | null,
  (value): value is YearlyDay | null => value === null || isYearlyDay(value),
);

/**
 * Mọi giỗ được nhắc: của từng người đã có ngày, các lễ trong năm đầu của người mới mất, và giỗ chung khi bác đã chọn
 * ngày cho những người chưa nhớ.
 */
export const remindedMemorials = computed((): readonly Memorial[] => {
  const memorials = memorialDays.value.flatMap((memorial): Memorial[] => [...ritesOf(memorial), memorial]);
  const people = undatedMemorials.value;
  const day = sharedMemorialDay.value;
  return day && people.length > 0 ? [...memorials, { ...day, people }] : memorials;
});

function withMemorial<T extends MemorialName>(list: readonly T[], memorial: T): T[] {
  const known = list.some((item) => item.id === memorial.id);
  return known ? list.map((item) => (item.id === memorial.id ? memorial : item)) : [...list, memorial];
}

function dropMemorial<T extends MemorialName>(target: Signal<T[]>, key: string, id: string): void {
  const list = target.peek();
  if (list.some((item) => item.id === id)) save(target, key, list.filter((item) => item.id !== id));
}

/** Thêm một ngày giỗ, hay ghi lại người đã có cùng mã (trước đó có thể mới chỉ có tên). */
export function saveMemorialDay(memorial: MemorialDay): void {
  save(memorialDays, 'memorialDays', withMemorial(memorialDays.peek(), memorial));
  dropMemorial(undatedMemorials, 'undatedMemorials', memorial.id);
}

/** Lưu tên một người mà bác không nhớ ngày giỗ, hay ghi lại người đã có cùng mã (trước đó đã ghi ngày thì bỏ ngày). */
export function saveUndatedMemorial(memorial: MemorialName): void {
  save(undatedMemorials, 'undatedMemorials', withMemorial(undatedMemorials.peek(), memorial));
  dropMemorial(memorialDays, 'memorialDays', memorial.id);
}

/** Chọn ngày giỗ chung; null là thôi, không nhắc giỗ chung nữa. */
export function saveSharedMemorialDay(day: YearlyDay | null): void {
  save(sharedMemorialDay, 'sharedMemorialDay', day);
}

/** Xoá một người khỏi danh sách, đã có ngày giỗ hay mới chỉ có tên. */
export function removeMemorial(id: string): void {
  dropMemorial(memorialDays, 'memorialDays', id);
  dropMemorial(undatedMemorials, 'undatedMemorials', id);
}

const isReminder = (value: unknown): value is ReminderSettings =>
  isObject(value) &&
  typeof value.daily === 'boolean' &&
  typeof value.specialDays === 'boolean' &&
  Number.isInteger(value.hour) &&
  (value.hour as number) >= 0 &&
  (value.hour as number) < 24 &&
  Number.isInteger(value.minute) &&
  (value.minute as number) >= 0 &&
  (value.minute as number) < 60;

/** Nhắc tụng kinh: ngày, giờ nhắc bác chọn ở thẻ "Nhắc tụng kinh" trong Cài đặt. */
export const reminderSettings = persisted('reminder', DEFAULT_REMINDER, isReminder);

export function setReminderSettings(settings: ReminderSettings): void {
  save(reminderSettings, 'reminder', settings);
}

/** Lần thêm lời nhắc vào lịch gần nhất trên máy này; không đưa vào tệp sao lưu (máy mới chưa có lời nhắc). */
export interface CalendarExport {
  /** Lúc tạo tệp lịch (giờ ISO). */
  readonly at: string;
  readonly settings: ReminderSettings;
  /** Ngày cuối có nhắc rằm, mùng 1, ngày vía, ngày giỗ ("2028-12-13"); null khi không nhắc những ngày đó. */
  readonly until: string | null;
  /** Các ngày giỗ có trong lịch (memorialSignature); lần thêm trước khi có phần ngày giỗ thì không ghi. */
  readonly memorials?: string;
}

const isCalendarExport = (value: unknown): value is CalendarExport | null =>
  value === null ||
  (isObject(value) &&
    typeof value.at === 'string' &&
    isReminder(value.settings) &&
    (value.until === null || typeof value.until === 'string') &&
    (value.memorials === undefined || typeof value.memorials === 'string'));

export const calendarExport = persisted('reminderExport', null as CalendarExport | null, isCalendarExport);

export function markCalendarExported(exported: CalendarExport): void {
  save(calendarExport, 'reminderExport', exported);
}

/** Bác báo đã xoá lời nhắc trong lịch (khi chuyển sang báo bằng thông báo của Nghe Kinh). */
export function forgetCalendarExport(): void {
  save(calendarExport, 'reminderExport', null);
}

/**
 * Máy này đã bật báo đúng giờ tụng kinh (src/app/pushReminder.ts); null khi chưa bật. Của riêng máy này, không đưa vào
 * tệp sao lưu.
 */
export interface PushRegistration {
  /** Địa chỉ nhận thông báo trình duyệt cấp cho máy này. */
  readonly endpoint: string;
  /** Cách nhắc, múi giờ máy chủ đang giữ (JSON), để biết khi nào phải báo lại. */
  readonly plan: string;
  /** Lần báo máy chủ gần nhất (giờ ISO). */
  readonly at: string;
}

const isPushRegistration = (value: unknown): value is PushRegistration | null =>
  value === null ||
  (typeof value === 'object' &&
    'endpoint' in value &&
    typeof value.endpoint === 'string' &&
    'plan' in value &&
    typeof value.plan === 'string' &&
    'at' in value &&
    typeof value.at === 'string');

export const pushRegistration = persisted('pushReminder', null as PushRegistration | null, isPushRegistration);

export function setPushRegistration(registration: PushRegistration | null): void {
  save(pushRegistration, 'pushReminder', registration);
}

/** Tự cất bài tụng đã nghe vào máy để nghe khi không có mạng (src/player/audioCache.ts); bác tắt được cho đỡ tốn 4G. */
export const keepListenedAudio = persisted('keepAudio', true, (value): value is boolean => typeof value === 'boolean');

export function setKeepListenedAudio(keep: boolean): void {
  save(keepListenedAudio, 'keepAudio', keep);
}

/** Lần sao lưu gần nhất, ra tệp hay gửi đường dẫn bản sao (giờ ISO); không đưa vào tệp sao lưu. */
export const lastBackupAt = persisted('lastBackup', null as string | null, (value): value is string | null =>
  value === null || typeof value === 'string',
);

/** Ghi lần sao lưu gần nhất: [at] (giờ ISO), mặc định là bây giờ. */
export function markBackedUp(at: string = new Date().toISOString()): void {
  save(lastBackupAt, 'lastBackup', at);
}

/** Lần bác bấm "Để sau" ở thẻ nhắc gửi bản sao ở Trang chủ (giờ ISO); của riêng máy này, không đưa vào bản sao. */
export const backupHintSnoozedAt = persisted('backupHint', null as string | null, (value): value is string | null =>
  value === null || typeof value === 'string',
);

export function snoozeBackupHint(): void {
  save(backupHintSnoozedAt, 'backupHint', new Date().toISOString());
}

/**
 * Lúc mở trang, bác đã từng chọn cỡ chữ chưa (có khoá "nk.textSize"). Người đã chọn rồi thì không hỏi cỡ chữ ở Trang chủ.
 */
export const textSizeChosenEarlier: boolean = (() => {
  try {
    return localStorage.getItem(PREFIX + 'textSize') != null;
  } catch {
    return false;
  }
})();

/**
 * Bác đã trả lời thẻ hỏi cỡ chữ ở Trang chủ (bấm "Vừa rồi"), hay đã tự chỉnh chữ ở Cài đặt (của riêng máy này, không
 * đưa vào tệp sao lưu).
 */
export const textSizeHintDismissed = persisted('textSizeHint', false, (value): value is boolean => typeof value === 'boolean');

export function dismissTextSizeHint(): void {
  if (!textSizeHintDismissed.peek()) save(textSizeHintDismissed, 'textSizeHint', true);
}

/** Số lần đã nhắc thêm Nghe Kinh vào màn hình chính, và lần nhắc gần nhất (giờ ISO; null khi chưa rõ). */
export interface InstallSnooze {
  readonly count: number;
  readonly at: string | null;
}

const isInstallSnooze = (value: unknown): value is InstallSnooze =>
  isObject(value) && Number.isInteger(value.count) && (value.at === null || typeof value.at === 'string');

/**
 * Những lần đã nhắc thêm Nghe Kinh vào màn hình chính: bác bấm "Để sau" ở thẻ Trang chủ, hay bảng nhắc đã hiện (xem
 * src/app/installNudge.ts). Nhắc lại sau ít hôm, nhắc vài lần thì thôi. Của riêng máy này, không đưa vào bản sao.
 */
export const installSnooze = persisted('installSnooze', { count: 0, at: null } as InstallSnooze, isInstallSnooze);

export function snoozeInstallHint(now: Date = new Date()): void {
  save(installSnooze, 'installSnooze', { count: installSnooze.peek().count + 1, at: now.toISOString() });
}

// Bản trước chỉ nhớ bác đã bấm "Để sau" ở thẻ Trang chủ (khoá "nk.installHint"), không nhớ ngày nào: tính là đã nhắc
// một lần, vào hôm mở bản này, để 14 ngày sau mới nhắc lại.
try {
  if (localStorage.getItem(PREFIX + 'installHint') === 'true') {
    if (installSnooze.peek().count === 0) snoozeInstallHint();
    localStorage.removeItem(PREFIX + 'installHint');
  }
  // Bản trước đếm số lần mở trang để hiện thẻ thêm vào màn hình chính; nay đã có nút nổi, không đếm nữa.
  localStorage.removeItem(PREFIX + 'visits');
} catch {
  // Trình duyệt chặn bộ nhớ của trang: thôi.
}

const isTimeOrNull = (value: unknown): value is string | null => value === null || typeof value === 'string';

/**
 * Lúc bác bấm ✕ ở nút nổi "Thêm Nghe Kinh vào màn hình chính" (giờ ISO; null khi chưa bấm): nút ẩn ít hôm rồi hiện lại
 * (src/app/installNudge.ts). Của riêng máy này, không đưa vào bản sao.
 */
export const installFabHidden = persisted('installFabHidden', null as string | null, isTimeOrNull);

/** Như trước lần ẩn nút nổi gần nhất, để "Hiện lại" trả về đúng như cũ. */
let beforeHidingFab: { readonly snooze: InstallSnooze; readonly hidden: string | null } | null = null;

/** Bác bấm ✕ ở nút nổi: ẩn nút, và tính là một lần nhắc như "Để sau" (bảng nhắc cũng chờ 14 ngày). */
export function hideInstallFab(now: Date = new Date()): void {
  beforeHidingFab = { snooze: installSnooze.peek(), hidden: installFabHidden.peek() };
  save(installFabHidden, 'installFabHidden', now.toISOString());
  snoozeInstallHint(now);
}

/** Bác bấm "Hiện lại" ngay sau khi lỡ tay ẩn nút nổi: trả lại như trước khi ẩn. */
export function unhideInstallFab(): void {
  const before = beforeHidingFab;
  if (!before) return;
  beforeHidingFab = null;
  save(installFabHidden, 'installFabHidden', before.hidden);
  save(installSnooze, 'installSnooze', before.snooze);
}

/** Bác đã xem thẻ chào lần đầu mở Nghe Kinh từ biểu tượng trên màn hình chính (của riêng máy này). */
export const standaloneWelcomed = persisted('standaloneWelcome', false, isBoolean);

export function markStandaloneWelcomed(): void {
  if (!standaloneWelcomed.peek()) save(standaloneWelcomed, 'standaloneWelcome', true);
}

/**
 * Xin trình duyệt giữ dữ liệu của trang lâu dài (navigator.storage.persist), để bài đã lưu, chỗ tụng dở, lịch công phu
 * không bị xoá khi máy thiếu chỗ. Chrome, Safari tự quyết, không hỏi gì; Firefox thì hiện một hộp hỏi dễ làm bác bối
 * rối, nên không xin ở Firefox.
 */
export function askToKeepData(): void {
  const storage = navigator.storage;
  if (!storage?.persist || !storage.persisted || /Firefox\//.test(navigator.userAgent)) return;
  storage
    .persisted()
    .then((kept) => (kept ? kept : storage.persist()))
    .catch(() => {});
}

/** Đọc lại mọi giá trị đã lưu (sau khi lấy lại dữ liệu từ tệp sao lưu). */
export function reloadUserData(): void {
  for (const item of stored) item.signal.value = item.load();
}

// Thẻ khác của trình duyệt vừa ghi: đọc lại khoá đó (event.key null là cả kho vừa bị xoá).
window.addEventListener('storage', (event) => {
  if (event.key === null) {
    reloadUserData();
    return;
  }
  const entry = stored.find((item) => PREFIX + item.key === event.key);
  if (entry) entry.signal.value = entry.load();
});

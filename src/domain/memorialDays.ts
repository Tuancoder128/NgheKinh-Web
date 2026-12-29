import { lunarDayLabel, weekdayLabel } from './dates';
import { isoDate, plusDays, type LocalDate } from './localDate';
import { toLunar } from './lunar';
import type { SolarMonth } from './lunarMonth';
import { capitalized } from './text';

// Ngày giỗ trong nhà (chỉ có ở bản web): bác ghi một lần theo âm lịch, trang tự tính ngày dương của từng năm để nhắc.
// Người không ai còn nhớ ngày giỗ thì nhà mình chọn một ngày cúng chung mỗi năm (giỗ chung).

/** Bài văn khấn đọc ngày giỗ, và khi cúng tại nhà ngày rằm, mùng 1 (mã trong danh mục). */
export const FAMILY_PRAYER_ID = 'gia-tien';

/** Bài văn khấn đọc khi đi lễ chùa ngày rằm, mùng 1. */
export const TEMPLE_PRAYER_ID = 'tam-bao';

export const MAX_MEMORIAL_NAME_LENGTH = 60;

/**
 * Một người đã khuất. Bác không nhớ ngày giỗ thì chỉ có tên, được nhắc vào ngày giỗ chung nếu bác đã chọn ngày đó.
 *
 * @param name giỗ của ai, như "Ông nội", "Cụ Nguyễn Văn An"
 */
export interface MemorialName {
  readonly id: string;
  readonly name: string;
}

/** Một ngày trong năm, năm nào cũng nhắc: ngày âm lịch, hay ngày dương lịch ([solar]) như 27/7. */
export interface YearlyDay {
  readonly solar?: true;
  readonly day: number;
  readonly month: number;
}

/**
 * Ngày giỗ của một người.
 *
 * @param day ngày âm lịch, 1 tới 30
 * @param month tháng âm lịch, 1 tới 12
 */
export interface MemorialDay extends MemorialName {
  readonly day: number;
  readonly month: number;
}

/** Giỗ chung: một ngày cúng mỗi năm cho những người chưa nhớ ngày giỗ ([people], ít nhất một người). */
export interface SharedMemorial extends YearlyDay {
  readonly people: readonly MemorialName[];
}

/** Một giỗ được nhắc: của một người, hay giỗ chung. */
export type Memorial = MemorialDay | SharedMemorial;

/** Người này đã có ngày giỗ, hay mới chỉ có tên. */
export const hasDate = (memorial: MemorialName): memorial is MemorialDay => 'day' in memorial;

/** Ngày dương lịch của một lần giỗ, còn mấy ngày nữa (0 là hôm nay). */
export interface MemorialDate {
  readonly date: LocalDate;
  readonly daysLeft: number;
}

/** Những giỗ rơi vào cùng một ngày (như ông và bà cùng ngày giỗ). */
export interface MemorialGroup extends MemorialDate {
  readonly memorials: readonly Memorial[];
}

interface LunarDay {
  /** Ngày dương lịch. */
  readonly date: LocalDate;
  readonly day: number;
  readonly month: number;
  readonly leap: boolean;
  /** Ngày cuối tháng: 29 của tháng thiếu, 30 của tháng đủ. */
  readonly last: boolean;
}

/** Ngày âm lịch của [count] ngày liền nhau, bắt đầu từ [from]. */
function lunarDays(from: LocalDate, count: number): LunarDay[] {
  const days: LunarDay[] = [];
  let date = from;
  let lunar = toLunar(from);
  for (let ahead = 1; ahead <= count; ahead++) {
    const nextDate = plusDays(from, ahead);
    const next = toLunar(nextDate);
    days.push({ date, day: lunar.day, month: lunar.month, leap: lunar.isLeapMonth, last: next.day === 1 });
    date = nextDate;
    lunar = next;
  }
  return days;
}

/** Hai lần giỗ liền nhau cách nhau chừng 354 ngày, qua tháng nhuận thì tới 385. */
const LONGEST_YEAR = 400;
let year: { readonly from: string; readonly days: readonly LunarDay[] } | null = null;

/** Một năm âm lịch kể từ [from], tính một lần rồi nhớ: Trang chủ vẽ lại nhiều lần trong ngày. */
function yearFrom(from: LocalDate): readonly LunarDay[] {
  const key = isoDate(from);
  if (year?.from !== key) year = { from: key, days: lunarDays(from, LONGEST_YEAR) };
  return year.days;
}

/** Giỗ rơi vào ngày [lunar]: tháng nhuận không tính, giỗ ở tháng thường; giỗ ngày 30 mà tháng thiếu thì là ngày 29. */
function fallsOn(memorial: YearlyDay, lunar: LunarDay): boolean {
  if (memorial.solar) return lunar.date.day === memorial.day && lunar.date.month === memorial.month;
  if (lunar.leap || lunar.month !== memorial.month) return false;
  return lunar.day === memorial.day || (lunar.last && lunar.day < memorial.day);
}

/** Lần giỗ sắp tới, kể cả hôm nay [from]. */
export function nextMemorial(memorial: YearlyDay, from: LocalDate): MemorialDate {
  const daysLeft = yearFrom(from).findIndex((lunar) => fallsOn(memorial, lunar));
  return { date: plusDays(from, daysLeft), daysLeft };
}

/** Giỗ rơi vào ngày nào của một tháng dương lịch, để tô trên lịch; null khi tháng đó không có. */
export function memorialInMonth(memorial: YearlyDay, { year, month }: SolarMonth): LocalDate | null {
  const from = { year, month, day: 1 };
  const ahead = lunarDays(from, 31).findIndex((lunar) => fallsOn(memorial, lunar));
  const date = plusDays(from, ahead);
  return ahead >= 0 && date.month === month ? date : null;
}

/** Các ngày giỗ, ngày nào tới trước đứng trước. */
export function byNextDate<T extends YearlyDay>(memorials: readonly T[], from: LocalDate): (T & MemorialDate)[] {
  return memorials
    .map((memorial) => ({ ...memorial, ...nextMemorial(memorial, from) }))
    .sort((a, b) => a.daysLeft - b.daysLeft);
}

/** Ngày giỗ gần nhất trong [within] ngày tới (0 là chỉ hôm nay), gồm mọi giỗ cùng ngày đó; null khi không có. */
export function nearestMemorials(memorials: readonly Memorial[], from: LocalDate, within: number): MemorialGroup | null {
  if (memorials.length === 0) return null;
  const upcoming = byNextDate(memorials, from);
  const { date, daysLeft } = upcoming[0];
  if (daysLeft > within) return null;
  return { date, daysLeft, memorials: upcoming.filter((next) => next.daysLeft === daysLeft) };
}

/** Mọi lần giỗ trong [days] ngày kể từ [from], theo thứ tự ngày: để ghi sẵn vào thông báo, vào lịch. */
export function memorialDates(memorials: readonly Memorial[], from: LocalDate, days: number): MemorialGroup[] {
  if (memorials.length === 0) return [];
  return lunarDays(from, days).flatMap((lunar, daysLeft) => {
    const found = memorials.filter((memorial) => fallsOn(memorial, lunar));
    return found.length > 0 ? [{ memorials: found, date: lunar.date, daysLeft }] : [];
  });
}

/** "mùng 5 tháng 3 âm lịch", "ngày 27 tháng 7 dương lịch". */
export function yearlyDayLabel({ solar, day, month }: YearlyDay): string {
  return solar ? `ngày ${day} tháng ${month} dương lịch` : `${lunarDayLabel(day, month)} âm lịch`;
}

/** Chữ đầu là vai vế thì viết thường khi đứng giữa câu: "giỗ ông nội", "giỗ cụ Nguyễn Văn An". */
export const KINSHIP: ReadonlySet<string> = new Set(
  ('ông bà cụ cố kỵ kị tổ cha mẹ bố ba má thầy u bầm tía chồng vợ anh chị em con cháu bác chú thím cô dì dượng cậu mợ ' +
    'o mệ ngoại nội thân người các').split(' '),
);

function inSentence(name: string): string {
  const first = name.split(' ', 1)[0].toLocaleLowerCase('vi');
  return KINSHIP.has(first) ? first + name.slice(first.length) : name;
}

type Named = Pick<MemorialName, 'name'>;

const joined = (parts: readonly string[]): string =>
  parts.length < 2 ? (parts[0] ?? '') : `${parts.slice(0, -1).join(', ')} và ${parts[parts.length - 1]}`;

/** Tên những người cùng ngày giỗ, viết giữa câu: "ông nội", "ông nội và bà nội", "ông nội, bà nội và cụ Lê Văn An". */
export function memorialNames(people: readonly Named[]): string {
  return joined(people.map(({ name }) => inSentence(name)));
}

/** Những vai vế gọi chung là "các cụ" được. Có người vai khác, như "Chú Ba", "Anh Tư", thì nói "giỗ chung trong nhà". */
const ELDERS = new Set('ông bà cụ cố kỵ kị tổ cha mẹ bố ba má thầy u bầm tía mệ'.split(' '));
const isElder = ({ name }: Named) => ELDERS.has(name.split(' ', 1)[0].toLocaleLowerCase('vi'));

/** Người gọi tên riêng, và những người gọi chung. Giỗ chung mà mới có một người thì gọi tên người đó. */
function peopleOf(memorials: readonly Memorial[]): { named: Named[]; together: Named[] } {
  const named: Named[] = [];
  const together: Named[] = [];
  for (const memorial of memorials) {
    if ('name' in memorial) named.push(memorial);
    else (memorial.people.length === 1 ? named : together).push(...memorial.people);
  }
  return { named, together };
}

/** Giỗ của ai, viết giữa câu: "giỗ ông nội và bà nội", "giỗ chung các cụ", "giỗ ông nội và giỗ chung các cụ". */
export function memorialTitle(memorials: readonly Memorial[]): string {
  const { named, together } = peopleOf(memorials);
  const shared = together.length > 0 ? [`giỗ chung ${together.every(isElder) ? 'các cụ' : 'trong nhà'}`] : [];
  return named.length > 0 ? `giỗ ${joined([...named.map(({ name }) => inSentence(name)), ...shared])}` : joined(shared);
}

/**
 * Đọc trong văn khấn đúng ngày giỗ, ngay sau ngày tháng: "là ngày giỗ của ông nội", "là ngày giỗ chung của cụ Nguyễn Văn
 * An và cụ Lê Văn Bình".
 */
export function memorialInPrayer(memorials: readonly Memorial[]): string {
  const { named, together } = peopleOf(memorials);
  return [
    named.length > 0 && `là ngày giỗ của ${memorialNames(named)}`,
    together.length > 0 && `là ngày giỗ chung của ${memorialNames(together)}`,
  ]
    .filter(Boolean)
    .join(', ');
}

/** "Hôm nay là giỗ ông nội", "Mai là giỗ ông nội", "Còn 3 ngày nữa là giỗ chung các cụ". */
export function memorialCountdown({ memorials, daysLeft }: Pick<MemorialGroup, 'memorials' | 'daysLeft'>): string {
  const what = memorialTitle(memorials);
  if (daysLeft === 0) return `Hôm nay là ${what}`;
  return daysLeft === 1 ? `Mai là ${what}` : `Còn ${daysLeft} ngày nữa là ${what}`;
}

/**
 * Nhắc trước ngày giỗ chừng này ngày; 0 là đúng ngày (người dùng chọn, 26/12/2026). Ngày gần đứng trước: hai giỗ sát nhau
 * thì báo giỗ tới trước.
 */
export const MEMORIAL_NOTICE_DAYS = [0, 1, 3, 7] as const;

/** Những ngày nhắc ở trên, viết thành lời cho các bảng, thẻ: đổi một bên thì đổi cả hai. "7 ngày" không bị ngắt dòng. */
export const MEMORIAL_SCHEDULE = 'trước 7\u00a0ngày, 3\u00a0ngày, 1\u00a0ngày và đúng ngày giỗ';

/** Các ngày giỗ và những ngày nhắc, viết gọn thành một chuỗi: khác lúc thêm vào lịch thì lời nhắc trong lịch đã cũ. */
export function memorialSignature(memorials: readonly Memorial[]): string {
  if (memorials.length === 0) return '';
  const days = memorials
    .map((memorial) =>
      'name' in memorial
        ? `${memorial.day}/${memorial.month} ${memorial.name}`
        : `${yearlyDayLabel(memorial)} ${memorialTitle([memorial])}`,
    )
    .sort();
  return `${MEMORIAL_NOTICE_DAYS.join(',')}: ${days.join('; ')}`;
}

/** Lời nhắc ngày giỗ trong thông báo nhắc tụng của một ngày (public/push-sw.js ghép thành thông báo). */
export interface MemorialNotice {
  /** Dòng trên cùng: "Mai là giỗ ông nội". */
  readonly title: string;
  /** Nối sau "Bác An ơi, ": "ngày giỗ là Thứ Ba, 29/12 (21/11 âm lịch).", rồi tới [others]. */
  readonly text: string;
  /** Riêng phần giỗ khác cũng nhắc hôm đó: "Mai là giỗ bà ngoại (Thứ Tư, 30/12)."; không có thì để trống. */
  readonly others: string;
  /** Hôm đó đúng là ngày giỗ: buổi sáng, buổi trưa thì mời đọc văn khấn. */
  readonly today: boolean;
}

/** Lời nhắc ngày giỗ của từng ngày ("2026-12-28") trong [days] ngày kể từ [from]. */
export function memorialNotices(
  memorials: readonly Memorial[],
  from: LocalDate,
  days: number,
): Record<string, MemorialNotice> {
  // Giỗ tới ngay sau [days] ngày thì lời nhắc trước vẫn nằm trong khoảng đó.
  const groups = memorialDates(memorials, from, days + Math.max(...MEMORIAL_NOTICE_DAYS));
  const notices: Record<string, MemorialNotice> = {};
  for (const daysLeft of MEMORIAL_NOTICE_DAYS) {
    for (const group of groups) {
      const ahead = group.daysLeft - daysLeft;
      if (ahead < 0 || ahead >= days) continue;
      const day = isoDate(plusDays(from, ahead));
      const title = memorialCountdown({ ...group, daysLeft });
      const { date } = group;
      const known = notices[day];
      if (known) {
        const other = `${title} (${weekdayLabel(date, false)}).`;
        notices[day] = { ...known, text: `${known.text} ${other}`, others: `${known.others} ${other}`.trim() };
        continue;
      }
      const lunar = toLunar(date);
      const when = `${lunar.day}/${lunar.month} âm lịch`;
      const text = daysLeft === 0 ? `hôm nay là ${when}.` : `ngày giỗ là ${weekdayLabel(date, false)} (${when}).`;
      notices[day] = { title, text, others: '', today: daysLeft === 0 };
    }
  }
  return notices;
}

/** Tên bác vừa ghi, sửa cho gọn: "giỗ  ông nội" thành "Ông nội". */
export function cleanMemorialName(text: string): string {
  const name = text
    .normalize('NFC')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^(?:ngày |đám )?giỗ (?:của )?/iu, '')
    .replace(/[\s.,;:]+$/u, '');
  return capitalized(name.slice(0, MAX_MEMORIAL_NAME_LENGTH).trim());
}

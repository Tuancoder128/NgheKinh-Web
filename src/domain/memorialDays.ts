import { lunarDayLabel, lunarNumbersLabel, shortDateLabel, weekdayLabel } from './dates';
import { daysBetween, isoDate, parseIsoDate, plusDays, sameDate, type LocalDate } from './localDate';
import { toLunar } from './lunar';
import type { CalendarDay, SolarMonth } from './lunarMonth';
import { capitalized } from './text';

// Ngày giỗ trong nhà (chỉ có ở bản web): bác ghi một lần theo âm lịch, trang tự tính ngày dương của từng năm để nhắc.
// Người không ai còn nhớ ngày giỗ thì nhà mình chọn một ngày cúng chung mỗi năm (giỗ chung). Người mới mất thì bác ghi
// ngày mất, trang tính lễ 49 ngày, 100 ngày và giỗ đầu; từ năm sau nữa nhắc như mọi ngày giỗ khác.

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
 * @param died người mới mất thì có ngày mất theo dương lịch ("2026-11-28"), để tính các lễ trong năm đầu ([ritesOf])
 * @param moved nhà mình cúng sớm (số âm) hay muộn mấy ngày so với cách tính, theo thứ tự [RITES]; không có là đúng ngày
 */
export interface MemorialDay extends MemorialName {
  readonly day: number;
  readonly month: number;
  readonly died?: string;
  readonly moved?: readonly number[];
}

/** Giỗ chung: một ngày cúng mỗi năm cho những người chưa nhớ ngày giỗ ([people], ít nhất một người). */
export interface SharedMemorial extends YearlyDay {
  readonly people: readonly MemorialName[];
}

/** Các lễ trong năm đầu của người mới mất, mỗi lễ một lần. */
export const RITES = ['lễ 49 ngày', 'lễ 100 ngày', 'giỗ đầu'] as const;

/** Một lễ của người mới mất [name], vào ngày [on]. */
export interface Rite {
  readonly name: string;
  readonly rite: (typeof RITES)[number];
  readonly on: LocalDate;
}

/** Một giỗ được nhắc: của một người, giỗ chung, hay một lễ của người mới mất. */
export type Memorial = MemorialDay | SharedMemorial | Rite;

/** Ngày lặp lại hằng năm, hay chỉ có một lần. */
type Occasion = (YearlyDay & Pick<MemorialDay, 'died'>) | Rite;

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
function fallsOn(memorial: Occasion, lunar: LunarDay): boolean {
  if ('on' in memorial) return sameDate(memorial.on, lunar.date);
  if (memorial.solar) return lunar.date.day === memorial.day && lunar.date.month === memorial.month;
  if (lunar.leap || lunar.month !== memorial.month) return false;
  if (lunar.day !== memorial.day && !(lunar.last && lunar.day < memorial.day)) return false;
  const died = dateOfDeath(memorial);
  return !died || daysBetween(died, lunar.date) > FIRST_YEAR;
}

/**
 * Lần giỗ sắp tới, kể cả hôm nay [from]. [daysLeft] là số âm khi không còn: lễ của người mới mất đã qua, hay giỗ của
 * người mới mất, từ năm thứ hai mới tính.
 */
export function nextMemorial(memorial: Occasion, from: LocalDate): MemorialDate {
  if ('on' in memorial) return { date: memorial.on, daysLeft: daysBetween(from, memorial.on) };
  const daysLeft = yearFrom(from).findIndex((lunar) => fallsOn(memorial, lunar));
  return { date: plusDays(from, daysLeft), daysLeft };
}

// ---- Người mới mất: lễ 49 ngày, lễ 100 ngày, giỗ đầu ----

/** Mỗi lễ dời sớm hay muộn được nhiều nhất chừng này ngày. */
export const MAX_MOVE = 30;
/** Giỗ đầu cách ngày mất 354 tới 385 ngày (có tháng nhuận), dời thêm được [MAX_MOVE] ngày. */
const FIRST_MEMORIAL_FROM = 300;
const FIRST_MEMORIAL_WITHIN = 130;
/** Từ ngày mất tới chừng này ngày sau chỉ có một lần giỗ, là giỗ đầu. */
const FIRST_YEAR = 500;
/** Mất hôm nào trong chừng này ngày qua thì còn có thể chưa tới giỗ đầu. */
export const RECENT_DAYS = 385 + MAX_MOVE;

/** Ngày mất của người mới mất; null khi không ghi, hay bản sao hỏng, ghi một ngày lịch không có. */
function dateOfDeath({ died }: Pick<MemorialDay, 'died'>): LocalDate | null {
  const date = typeof died === 'string' ? parseIsoDate(died) : null;
  return date && sameDate(plusDays(date, 0), date) ? date : null;
}

/** Từng lễ dời mấy ngày, theo thứ tự [RITES]; không ghi, hay ghi sai, thì là đúng ngày. */
export function movesOf({ moved }: Pick<MemorialDay, 'moved'>): readonly number[] {
  return RITES.map((_, i) => {
    const days: unknown = Array.isArray(moved) ? moved[i] : 0;
    return Number.isInteger(days) ? Math.max(-MAX_MOVE, Math.min(MAX_MOVE, days as number)) : 0;
  });
}

/**
 * Ghi một người mới mất hôm [died]: giỗ hằng năm là ngày mất theo âm lịch, hay ngày nhà mình dời giỗ đầu tới.
 */
export function recentMemorial(person: MemorialName, died: LocalDate, moved: readonly number[]): MemorialDay {
  const { day, month } = toLunar(plusDays(died, moved[2]));
  return { ...person, day, month, died: isoDate(died), ...(moved.some((days) => days !== 0) && { moved }) };
}

/**
 * Các lễ trong năm đầu của người mới mất; người khác thì không có lễ nào. Ngày mất là ngày thứ nhất, theo cách tính phổ
 * biến; nhà nào cúng khác thì bác dời từng lễ ([MemorialDay.moved]), trang không nói cách nào mới đúng.
 */
export function ritesOf(memorial: MemorialDay): Rite[] {
  const died = dateOfDeath(memorial);
  if (!died) return [];
  const { name, day, month } = memorial;
  const moved = movesOf(memorial);
  const aboutAYearLater = lunarDays(plusDays(died, FIRST_MEMORIAL_FROM), FIRST_MEMORIAL_WITHIN);
  const dates = [
    plusDays(died, 49 - 1 + moved[0]),
    plusDays(died, 100 - 1 + moved[1]),
    // Lần đầu ngày giỗ trở lại. Dời giỗ đầu thì ngày giỗ đã đổi theo (recentMemorial).
    aboutAYearLater.find((lunar) => fallsOn({ day, month }, lunar))?.date,
  ];
  return RITES.flatMap((rite, i) => {
    const on = dates[i];
    return on ? [{ name, rite, on }] : [];
  });
}

/** Ngày mất của người chưa qua giỗ đầu, tính tới [now]; null với những người khác. */
export function recentDeath(memorial: MemorialDay, now: LocalDate): LocalDate | null {
  const first = ritesOf(memorial).find(({ rite }) => rite === 'giỗ đầu');
  return first && daysBetween(now, first.on) >= 0 ? dateOfDeath(memorial) : null;
}

/** [date] có thể là ngày mất của người chưa tới giỗ đầu, tính tới [now]. */
export function isRecent(date: LocalDate, now: LocalDate): boolean {
  const days = daysBetween(date, now);
  return days >= 0 && days <= RECENT_DAYS;
}

/**
 * Ngày [day] tháng [month] âm lịch gần đây nhất, tính tới [now]: ngày mất của người mới mất. Tháng nhuận cũng tính.
 * Tháng thiếu không có ngày 30 thì là ngày 29.
 */
export function latestLunarDay(day: number, month: number, now: LocalDate): CalendarDay {
  for (let ago = 0; ; ago++) {
    const date = plusDays(now, -ago);
    const lunar = toLunar(date);
    if (lunar.month !== month) continue;
    if (lunar.day === day || (lunar.day < day && toLunar(plusDays(date, 1)).day === 1)) return { date, lunar };
  }
}

/** Giỗ rơi vào ngày nào của một tháng dương lịch, để tô trên lịch; null khi tháng đó không có. */
export function memorialInMonth(memorial: YearlyDay, { year, month }: SolarMonth): LocalDate | null {
  const from = { year, month, day: 1 };
  const ahead = lunarDays(from, 31).findIndex((lunar) => fallsOn(memorial, lunar));
  const date = plusDays(from, ahead);
  return ahead >= 0 && date.month === month ? date : null;
}

/** Các ngày giỗ sắp tới, ngày nào tới trước đứng trước. */
export function byNextDate<T extends Occasion>(memorials: readonly T[], from: LocalDate): (T & MemorialDate)[] {
  return memorials
    .map((memorial) => ({ ...memorial, ...nextMemorial(memorial, from) }))
    .filter(({ daysLeft }) => daysLeft >= 0)
    .sort((a, b) => a.daysLeft - b.daysLeft);
}

/** Ngày giỗ gần nhất trong [within] ngày tới (0 là chỉ hôm nay), gồm mọi giỗ cùng ngày đó; null khi không có. */
export function nearestMemorials(memorials: readonly Memorial[], from: LocalDate, within: number): MemorialGroup | null {
  const upcoming = byNextDate(memorials, from);
  if (upcoming.length === 0 || upcoming[0].daysLeft > within) return null;
  const { date, daysLeft } = upcoming[0];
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

/** Như [yearlyDayLabel]; lễ của người mới mất thì là ngày âm lịch hôm đó. */
export function memorialDayLabel(memorial: Memorial): string {
  if (!('on' in memorial)) return yearlyDayLabel(memorial);
  const { day, month, isLeapMonth } = toLunar(memorial.on);
  return `${lunarDayLabel(day, month)}${isLeapMonth ? ' nhuận' : ''} âm lịch`;
}

/** "mất ngày 28/11/2026 (20/10 âm lịch)"; phần trong ngoặc không bị ngắt dòng. */
export const deathLabel = (died: LocalDate): string =>
  `mất ngày ${shortDateLabel(died)} (${lunarNumbersLabel(died).replaceAll(' ', '\u00a0')})`;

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
    if ('rite' in memorial) continue;
    if ('name' in memorial) named.push(memorial);
    else (memorial.people.length === 1 ? named : together).push(...memorial.people);
  }
  return { named, together };
}

/** Những người mới mất cùng có lễ [rite] trong [memorials]. */
const peopleWith = (rite: Rite['rite'], memorials: readonly Memorial[]) =>
  memorials.filter((memorial): memorial is Rite => 'rite' in memorial && memorial.rite === rite);

/** Một khúc của câu gọi tên giỗ. Khúc cho biết giỗ của ai ([who]: tên người, "các cụ") thì chỗ hiện ra tô đậm. */
export interface TitlePart {
  readonly text: string;
  readonly who?: true;
}

/**
 * Giỗ của ai, viết giữa câu, chia thành từng khúc: "giỗ " + "ông nội" + " và " + "bà nội"; "giỗ chung " + "các cụ";
 * "lễ 49 ngày của " + "ông nội".
 */
export function memorialTitleParts(memorials: readonly Memorial[]): TitlePart[] {
  const { named, together } = peopleOf(memorials);
  const nameOf = ({ name }: Named): TitlePart => ({ text: inSentence(name), who: true });
  const list = (items: readonly TitlePart[][]) =>
    items.flatMap((item, i) => (i === 0 ? item : [{ text: i < items.length - 1 ? ', ' : ' và ' }, ...item]));
  const names = named.map((person, i) => (i === 0 ? [{ text: 'giỗ ' }, nameOf(person)] : [nameOf(person)]));
  const shared: TitlePart[] = [
    { text: 'giỗ chung ' },
    { text: together.every(isElder) ? 'các cụ' : 'trong nhà', who: true },
  ];
  const rites = RITES.flatMap((rite) => {
    const people = peopleWith(rite, memorials);
    return people.length > 0 ? [[{ text: `${rite} của ` }, ...list(people.map((person) => [nameOf(person)]))]] : [];
  });
  return list([...names, ...(together.length > 0 ? [shared] : []), ...rites]);
}

/**
 * Như [memorialTitleParts], liền một câu: "giỗ ông nội và bà nội", "giỗ chung các cụ", "giỗ ông nội và giỗ chung các
 * cụ", "lễ 49 ngày của ông nội".
 */
export const memorialTitle = (memorials: readonly Memorial[]): string =>
  memorialTitleParts(memorials)
    .map(({ text }) => text)
    .join('');

/**
 * Có người tới ngày giỗ: giỗ hằng năm, giỗ chung, giỗ đầu. Chỉ có lễ 49 ngày, 100 ngày thì không, và trang không mời
 * đọc Văn khấn Gia tiên: bài đó khấn ngày giỗ.
 */
export const hasAnniversary = (memorials: readonly Memorial[]): boolean =>
  memorials.some((memorial) => !('rite' in memorial) || memorial.rite === 'giỗ đầu');

/** Gọi chung ngày của [memorials]: "ngày giỗ", hay "ngày cúng" khi chỉ có lễ 49 ngày, 100 ngày. */
export const dayName = (memorials: readonly Memorial[]): string =>
  hasAnniversary(memorials) ? 'ngày giỗ' : 'ngày cúng';

/**
 * Đọc trong văn khấn đúng ngày giỗ, ngay sau ngày tháng: "là ngày giỗ của ông nội", "là ngày giỗ chung của cụ Nguyễn Văn
 * An và cụ Lê Văn Bình", "là ngày giỗ đầu của ông nội". Lễ 49 ngày, 100 ngày thì không ghi vào bài này.
 */
export function memorialInPrayer(memorials: readonly Memorial[]): string {
  const { named, together } = peopleOf(memorials);
  const first = peopleWith('giỗ đầu', memorials);
  return [
    named.length > 0 && `là ngày giỗ của ${memorialNames(named)}`,
    together.length > 0 && `là ngày giỗ chung của ${memorialNames(together)}`,
    first.length > 0 && `là ngày giỗ đầu của ${memorialNames(first)}`,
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
    .flatMap((memorial) => {
      // Các lễ tính ra từ ngày mất, đã ghi cùng người đó.
      if ('rite' in memorial) return [];
      if (!('name' in memorial)) return [`${yearlyDayLabel(memorial)} ${memorialTitle([memorial])}`];
      const { day, month, name } = memorial;
      const died = dateOfDeath(memorial);
      return [[`${day}/${month} ${name}`, ...(died ? [isoDate(died), ...movesOf(memorial)] : [])].join(' ')];
    })
    .sort();
  return `${MEMORIAL_NOTICE_DAYS.join(',')}: ${days.join('; ')}`;
}

/** Lời nhắc ngày giỗ trong thông báo nhắc tụng của một ngày (public/push-sw.js ghép thành thông báo). */
export interface MemorialNotice {
  /** Dòng trên cùng: "Mai là giỗ ông nội". */
  readonly title: string;
  /**
   * Nối sau "Bác An ơi, ": "ngày giỗ là Thứ Ba, 29/12 (21/11 âm lịch).", rồi tới [others]. Chỉ có lễ 49 ngày, 100 ngày
   * thì là "ngày cúng là…".
   */
  readonly text: string;
  /** Riêng phần giỗ khác cũng nhắc hôm đó: "Mai là giỗ bà ngoại (Thứ Tư, 30/12)."; không có thì để trống. */
  readonly others: string;
  /** Hôm đó đúng là ngày giỗ ([hasAnniversary]): buổi sáng, buổi trưa thì mời đọc văn khấn. */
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
      const { date, memorials } = group;
      const known = notices[day];
      if (known) {
        const other = `${title} (${weekdayLabel(date, false)}).`;
        notices[day] = { ...known, text: `${known.text} ${other}`, others: `${known.others} ${other}`.trim() };
        continue;
      }
      const when = lunarNumbersLabel(date);
      const text =
        daysLeft === 0 ? `hôm nay là ${when}.` : `${dayName(memorials)} là ${weekdayLabel(date, false)} (${when}).`;
      notices[day] = { title, text, others: '', today: daysLeft === 0 && hasAnniversary(memorials) };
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

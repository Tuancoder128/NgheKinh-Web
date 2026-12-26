import { parseBirthYear } from './birthYear';
import { plusDays, type LocalDate } from './localDate';
import { toLunar } from './lunar';
import type { CalendarDay } from './lunarMonth';
import { cleanMemorialName, KINSHIP } from './memorialDays';
import { NUMBER_WORDS, vietnameseNumber } from './spokenNumber';
import { capitalized, foldVietnamese } from './text';

// Hiểu lời bác nói khi ghi ngày giỗ bằng giọng nói (MemorialVoice.tsx, chỉ có ở bản web): giỗ của ai, ngày mấy tháng mấy.
// Bác nói liền một câu hay nói từng điều, điều nào trước cũng được: "giỗ ông nội ngày mười lăm tháng ba", "rằm tháng bảy là
// giỗ cụ An", "mẹ tôi mất ngày 3 tháng 5 năm 1998 dương lịch", "bà ngoại, không nhớ ngày". Số thì máy có lúc viết bằng chữ,
// có lúc bằng chữ số. Chỗ nào hiểu sai thì bác thấy ngay trên bảng, trước khi lưu.

/** Điều đang hỏi bác: cả câu, giỗ của ai, ngày giỗ, hay ngày giỗ còn thiếu ngày, còn thiếu tháng. */
export type MemorialQuestion = 'all' | 'name' | 'date' | 'day' | 'month';

/** Ngày giỗ nghe được. */
export type SpokenDate =
  /**
   * Ngày, tháng âm lịch; 0 là chưa nghe thấy. Bác nói cả năm mà không nói âm lịch hay dương lịch thì [orSolar] là ngày đó
   * theo dương lịch, để hỏi lại cho chắc.
   */
  | { readonly kind: 'lunar'; readonly day: number; readonly month: number; readonly orSolar: CalendarDay | null }
  /** Bác nói ngày dương lịch, có cả năm. */
  | { readonly kind: 'solar'; readonly solar: CalendarDay }
  /** Ngày dương lịch mà thiếu năm: chưa đổi ra âm lịch được. */
  | { readonly kind: 'needsYear' }
  /** Lịch không có ngày này, như 31 tháng 3 âm lịch. */
  | { readonly kind: 'noSuchDay' };

export interface SpokenMemorial {
  /** Giỗ của ai, như "Ông nội", "Cụ Nguyễn Văn An"; rỗng khi không nghe thấy. */
  readonly name: string;
  readonly date: SpokenDate | null;
  /** Bác nói không nhớ ngày giỗ. */
  readonly forgotten: boolean;
}

/** Những điều đang có ở bảng ghi, chọn bằng tay hay đã nói. */
export interface MemorialDraft {
  /** Rỗng khi chưa có. */
  readonly name: string;
  /** Ngày, tháng âm lịch; 0 khi chưa có. */
  readonly day: number;
  readonly month: number;
  /** Ngày trên lịch mà bác chạm vào, hay nói theo dương lịch; null khi bác chọn, nói thẳng ngày âm. */
  readonly picked: CalendarDay | null;
  /** Không nhớ ngày giỗ, chỉ ghi tên. */
  readonly undated: boolean;
}

/** Ghi điều vừa nghe được vào [draft]; điều nào bác không nói tới thì giữ nguyên. */
export function withSpoken(draft: MemorialDraft, { name, date, forgotten }: SpokenMemorial): MemorialDraft {
  const named = name ? { ...draft, name } : draft;
  if (forgotten) return { ...named, undated: true };
  if (date?.kind === 'solar') return withSolarDay(named, date.solar);
  if (date?.kind !== 'lunar') return named;
  return { ...named, day: date.day || draft.day, month: date.month || draft.month, picked: null, undated: false };
}

export function withSolarDay(draft: MemorialDraft, solar: CalendarDay): MemorialDraft {
  return { ...draft, day: solar.lunar.day, month: solar.lunar.month, picked: solar, undated: false };
}

/** Điều còn thiếu, để hỏi tiếp; null khi đã đủ. */
export function nextQuestion({ name, day, month, undated }: MemorialDraft): MemorialQuestion | null {
  if (!name) return undated || day > 0 || month > 0 ? 'name' : 'all';
  if (undated || (day > 0 && month > 0)) return null;
  return day > 0 ? 'month' : month > 0 ? 'day' : 'date';
}

/** Một chữ nghe được: như máy viết, và viết thường để so. */
interface Word {
  readonly text: string;
  readonly low: string;
}

/** Đoạn chữ từ [from] tới trước [to]. */
interface Range {
  readonly from: number;
  readonly to: number;
}

/** Số đọc được từ một đoạn chữ. */
interface Found extends Range {
  readonly value: number;
}

/** Đứng vào chỗ một đoạn đã hiểu rồi, để chữ hai bên không dính thành một tên. */
const GAP: Word = { text: '', low: '' };

export function parseSpokenMemorial(spoken: string, question: MemorialQuestion, today: LocalDate): SpokenMemorial {
  let { words, calendar } = takeCalendar(wordsOf(spoken));
  const forgotten = findForgotten(words);
  if (forgotten) words = cut(words, forgotten);
  const phrase = findDate(words, question, today);
  if (phrase) words = cut(words, phrase);
  const date = phrase && toDate(phrase, calendar);
  // "Không nhớ rõ, hình như mười lăm tháng ba": nói đủ ngày tháng thì lấy ngày đó.
  const dated = date?.kind === 'solar' || (date?.kind === 'lunar' && date.day > 0 && date.month > 0);
  return {
    name: findName(words, question),
    date: forgotten && !dated ? null : date,
    forgotten: forgotten !== null && !dated,
  };
}

/** Chữ nói đệm quanh ngày tháng, bỏ đi để không lẫn vào tên: "ông nội hình như mười lăm tháng ba". */
const ASIDES =
  /(?:hình như|có lẽ|chắc là|nghe nói|chỉ (?:còn )?(?:nhớ|biết)|tính (?:theo|ra)|tức là|vào khoảng|khoảng)(?!\p{L})/giu;

/** Từng chữ trong lời nói, bỏ dấu câu. Ngày viết tắt "15/3/2010" thì viết ra "ngày 15 tháng 3 năm 2010". */
function wordsOf(spoken: string): Word[] {
  const text = spoken
    .normalize('NFC')
    .replace(ASIDES, ' ')
    .replace(
      /(^|\D)(\d{1,2})\s?[/.-]\s?(\d{1,2})(?:\s?[/.-]\s?(\d{4}|\d{2}))?(?!\d)/g,
      (_, before, day, month, year) => `${before} ngày ${day} tháng ${month} ${year ? `năm ${year}` : ''} `,
    );
  return (text.match(/\p{L}+|\d+/gu) ?? []).map((word) => ({ text: word, low: word.toLocaleLowerCase('vi') }));
}

const cut = (words: readonly Word[], { from, to }: Range): Word[] => [...words.slice(0, from), GAP, ...words.slice(to)];

const isDigits = (word: Word | undefined) => word !== undefined && /^\d+$/.test(word.low);
const isOneOf = (set: ReadonlySet<string>, word: Word | undefined) => word !== undefined && set.has(word.low);

// ---- Âm lịch hay dương lịch, không nhớ ngày ----

type Calendar = 'lunar' | 'solar';

const CALENDARS: ReadonlyMap<string, Calendar> = new Map([
  ['âm', 'lunar'],
  ['ta', 'lunar'],
  ['dương', 'solar'],
  ['tây', 'solar'],
]);

/**
 * Bỏ những chữ nói ngày âm hay ngày dương, đứng đâu trong câu cũng vậy: "âm lịch", "lịch ta", "ngày dương", "tháng 3 âm".
 * Người tên Dương thì giữ. Nói cả hai lịch thì ngày nói trước đi với chữ nói trước.
 */
function takeCalendar(words: readonly Word[]): { words: Word[]; calendar: Calendar | null } {
  const rest: Word[] = [];
  let calendar: Calendar | null = null;
  for (let i = 0; i < words.length; i++) {
    const kind = CALENDARS.get(words[i].low);
    const previous = rest.at(-1);
    const next = words[i + 1];
    if (!kind || !(next?.low === 'lịch' || previous?.low === 'lịch' || previous?.low === 'ngày' || endsWithDate(rest, !next))) {
      rest.push(words[i]);
      continue;
    }
    calendar ??= kind;
    if (next?.low === 'lịch') i++;
    else if (previous?.low === 'lịch') rest.pop();
  }
  return { words: rest, calendar };
}

/** Vừa nói xong tháng; ở cuối câu ([last]) thì xong cả năm cũng được: "15 tháng 3 năm 2010 dương". */
function endsWithDate(words: readonly Word[], last: boolean): boolean {
  const at = words.map(({ low }) => low).lastIndexOf('tháng');
  if (at < 0) return false;
  const to = monthAt(words, at + 1)?.to;
  return to === words.length || (last && to !== undefined && yearAt(words, to, MAX_YEAR).to === words.length);
}

const NOT = new Set(['không', 'chưa', 'chẳng', 'chả', 'hổng', 'hông']);
const KNOW = new Set(['nhớ', 'biết', 'rõ', 'có']);
/** Chữ hay đi sau "không nhớ", "quên": "không nhớ ngày mất nữa", "quên mất rồi". */
const AFTER_FORGOTTEN = new Set(
  'ngày hôm tháng năm giỗ mất nào gì mấy cả nữa đâu rồi được rõ chính xác lắm hết là ạ'.split(' '),
);

/** Đoạn "không nhớ ngày", "chẳng ai còn nhớ", "quên mất rồi"; null khi không có. */
function findForgotten(words: readonly Word[]): Range | null {
  const notBefore = (at: number) => {
    for (let i = at - 1; i >= Math.max(0, at - 3); i--) if (isOneOf(NOT, words[i])) return i;
    return -1;
  };
  const at = words.findIndex((word, i) => word.low === 'quên' || (isOneOf(KNOW, word) && notBefore(i) >= 0));
  if (at < 0) return null;
  let to = at + 1;
  while (isOneOf(AFTER_FORGOTTEN, words[to]) && !(words[to].low === 'tháng' && monthAt(words, to + 1))) to++;
  return { from: words[at].low === 'quên' ? at : notBefore(at), to };
}

// ---- Ngày, tháng, năm ----

interface DatePhrase extends Range {
  /** 0 khi chưa nói. */
  readonly day: number;
  readonly month: number;
  readonly year: number | null;
}

/** Chữ dẫn vào ngày: "ngày mười lăm", "mùng năm" (máy có lúc viết "mồng", "mừng"). */
const DAY_WORDS = new Set(['ngày', 'mùng', 'mồng', 'mừng', 'hôm']);
/** Chữ đứng trước ngày mà không thuộc tên người: "là ngày…", "vào hôm…". */
const LEAD_WORDS = new Set([...DAY_WORDS, 'là', 'vào', 'đúng', 'nhằm', 'trúng']);
const FULL_MOON = new Set(['rằm', 'răm', 'dằm', 'giằm']);
/** So không dấu, vì máy hay nghe hai tên này ra chữ khác: "tháng riêng", "tháng chập". */
const MONTH_NAMES: ReadonlyMap<string, number> = new Map([
  ['gieng', 1],
  ['rieng', 1],
  ['dieng', 1],
  ['chap', 12],
  ['trap', 12],
  ['cham', 12],
]);

/** "Hôm nay là giỗ ông nội": cách hôm nay mấy ngày. */
const NEAR_DAYS: ReadonlyMap<string, number> = new Map([
  ['hôm nay', 0],
  ['bữa nay', 0],
  ['ngày mai', 1],
  ['hôm qua', -1],
]);

function findDate(words: readonly Word[], question: MemorialQuestion, today: LocalDate): DatePhrase | null {
  for (let at = 0; at < words.length; at++) {
    const month = words[at].low === 'tháng' ? monthAt(words, at + 1) : null;
    if (!month) continue;
    // "Ngày mười lăm tháng ba"; có người nói ngược: "tháng ba ngày mười lăm".
    const before = dayBefore(words, at);
    const after = before ? null : dayAt(words, month.to);
    const year = yearAt(words, after?.to ?? month.to, today.year);
    return {
      day: (before ?? after)?.value ?? 0,
      month: month.value,
      year: year.value,
      from: before?.from ?? leadBefore(words, at),
      to: year.to,
    };
  }
  // "Mùng ba Tết" là mùng 3 tháng Giêng, "ba mươi Tết" là 30 tháng Chạp.
  const newYear = words.findIndex(({ low }) => low === 'tết');
  const near = newYear > 0 ? dayBefore(words, newYear) : null;
  if (near && (near.value <= 10 || near.value >= 20)) {
    return { day: near.value, month: near.value <= 10 ? 1 : 12, year: null, from: near.from, to: newYear + 1 };
  }
  for (let at = 0; at < words.length - 1; at++) {
    const days = NEAR_DAYS.get(textOf(words.slice(at, at + 2)));
    if (days === undefined) continue;
    const { day, month } = toLunar(plusDays(today, days));
    return { day, month, year: null, from: at, to: at + 2 };
  }
  // Mới nói ngày: "ngày mười lăm", "mùng năm", "ngày rằm".
  for (let at = 0; at < words.length; at++) {
    const day = dayAt(words, at);
    if (day) return { day: day.value, month: 0, year: null, from: leadBefore(words, at), to: day.to };
  }
  // Hỏi "tháng mấy ạ" thì bác có khi chỉ nói "ba", "Chạp"; hỏi ngày thì chỉ nói "mười lăm".
  const { from, to } = withoutFillers(words);
  const month = question === 'month' ? monthAt(words, from) : null;
  if (month?.to === to) return { day: 0, month: month.value, year: null, from, to };
  const day = question === 'date' || question === 'day' ? numberAt(words, from, 31) : null;
  return day?.to === to ? { day: day.value, month: 0, year: null, from, to } : null;
}

/** Ngày nói ngay trước chữ thứ [to]: "ngày mười lăm", "mùng 5", "rằm". */
function dayBefore(words: readonly Word[], to: number): Found | null {
  if (isOneOf(FULL_MOON, words[to - 1])) return { value: 15, from: leadBefore(words, to - 1), to };
  // Cụm dài nhất đọc ra số: "hai mươi ba" là 23, không phải 3.
  for (let from = Math.max(0, to - 3); from < to; from++) {
    const value = numberOf(words.slice(from, to));
    if (value !== null && value >= 1 && value <= 31) return { value, from: leadBefore(words, from), to };
  }
  return null;
}

/** Ngày nói từ chữ thứ [at], phải có chữ dẫn (hay chữ "rằm", mà không phải "cô Rằm") thì mới chắc là ngày. */
function dayAt(words: readonly Word[], at: number): Found | null {
  let start = at;
  while (isOneOf(LEAD_WORDS, words[start])) start++;
  if (isOneOf(FULL_MOON, words[start]) && !(start === at && isOneOf(TITLES, words[at - 1]))) {
    return { value: 15, from: at, to: start + 1 };
  }
  const led = words.slice(at, start).some((word) => isOneOf(DAY_WORDS, word));
  return led ? numberAt(words, start, 31) : null;
}

/** Tháng nói từ chữ thứ [at]: "ba", "12", "Giêng", "hai nhuận" (giỗ hằng năm tính theo tháng thường). */
function monthAt(words: readonly Word[], at: number): Found | null {
  const named = MONTH_NAMES.get(foldVietnamese(words[at]?.low ?? ''));
  const month = named ? { value: named, from: at, to: at + 1 } : numberAt(words, at, 12);
  return month && words[month.to]?.low === 'nhuận' ? { ...month, to: month.to + 1 } : month;
}

/** Năm nói từ chữ thứ [at], ngay sau ngày tháng: "năm 2010". "Năm Canh Dần", "năm ngoái" thì bỏ qua, không lấy làm tên. */
function yearAt(words: readonly Word[], at: number, currentYear: number): { value: number | null; to: number } {
  const said = words[at]?.low === 'năm';
  const start = said ? at + 1 : at;
  if (isDigits(words[start]) && (said || words[start].low.length === 4)) {
    return { value: parseBirthYear(words[start].low, currentYear), to: start + 1 };
  }
  if (!said) return { value: null, to: at };
  let to = start;
  while (isOneOf(NUMBER_WORDS, words[to])) to++;
  if (to > start) return { value: parseBirthYear(textOf(words.slice(at, to)), currentYear), to };
  while (to < Math.min(words.length, start + 2) && words[to] !== GAP && !isMemorialWord(words, to) && !isKin(words[to])) to++;
  return { value: null, to };
}

/** Số từ 1 tới [max] nói từ chữ thứ [at], lấy cụm dài nhất đọc ra số. */
function numberAt(words: readonly Word[], at: number, max: number): Found | null {
  for (let to = Math.min(words.length, at + 3); to > at; to--) {
    const value = numberOf(words.slice(at, to));
    if (value !== null && value >= 1 && value <= max) return { value, from: at, to };
  }
  return null;
}

/** Chỉ đứng sau hàng chục. Đứng một mình là máy nghe sót phần đầu, như "(mười) lăm tháng ba": thà hỏi lại ngày. */
const UNITS_AFTER_TENS = new Set(['lăm', 'nhăm', 'mốt']);

function numberOf(words: readonly Word[]): number | null {
  if (words.length === 1 && isDigits(words[0])) return Number(words[0].low);
  if (words.length === 1 && isOneOf(UNITS_AFTER_TENS, words[0])) return null;
  return vietnameseNumber(words.flatMap(({ low }) => (low === 'hăm' ? ['hai', 'mươi'] : [low])));
}

function leadBefore(words: readonly Word[], at: number): number {
  let from = at;
  while (from > 0 && isOneOf(LEAD_WORDS, words[from - 1])) from--;
  return from;
}

function toDate({ day, month, year }: DatePhrase, calendar: Calendar | null): SpokenDate {
  const solar = year ? calendarDay(year, month, day) : null;
  // Tháng âm lịch không có ngày 31: bác nói cả năm thì đó là ngày dương lịch.
  if (calendar === 'solar' || (calendar === null && day === 31 && year)) {
    if (!year || day === 0) return { kind: 'needsYear' };
    return solar ? { kind: 'solar', solar } : { kind: 'noSuchDay' };
  }
  if (day === 31) return { kind: 'noSuchDay' };
  return { kind: 'lunar', day, month, orSolar: calendar === null ? solar : null };
}

function calendarDay(year: number, month: number, day: number): CalendarDay | null {
  if (day < 1 || day > new Date(Date.UTC(year, month, 0)).getUTCDate()) return null;
  const date = { year, month, day };
  return { date, lunar: toLunar(date) };
}

// ---- Giỗ của ai ----

const MEMORIAL_WORDS = new Set(['giỗ', 'giổ', 'dỗ', 'dổ', 'giộ']);
/** Máy có lúc nghe "giỗ" ra những chữ này: "vỗ ông nội", "giờ bà ngoại". Không có họ Đỗ, họ Võ. */
const SOUNDS_LIKE_MEMORIAL = new Set('giờ giở giỏ gió giữ dỡ dở vỗ rỗ rổ gỗ'.split(' '));
const DEATH = new Set('mất,chết,qua đời,đã khuất,khuất núi,tạ thế,từ trần,hy sinh,hi sinh,viên tịch'.split(','));
const LEADING_FILLERS = new Set('là của cho thì à ờ ừ ạ dạ vâng vào hôm nay ngày tháng đám cúng đầu hết theo tôi'.split(' '));
const TRAILING_FILLERS = new Set('là vào hôm ngày thì đã à ạ ơi nhé nha nhá nhỉ đấy đó rồi nào theo'.split(' '));

/** Vai vế trong nhà ngoài những chữ ở KINSHIP, viết thường khi đứng sau chữ khác: "anh cả", "con gái", "liệt sĩ". */
const MORE_KINSHIP = new Set('trai gái ruột dâu rể cả nuôi đẻ liệt sĩ sỹ'.split(' '));
/** Sau những chữ này là tên hay thứ bậc: "chú Ba" không phải cha, "bác 2" là bác Hai. */
const TITLES = new Set('ông bà cụ bác chú thím cô dì dượng cậu mợ anh chị'.split(' '));
const NAMES_AFTER_TITLE = new Set(['ba', 'bá', 'thân']);
/** Chữ nối trong tên, viết thường: "Ông nội và bà nội", "Nhà tôi", "Chồng tôi là anh Tuấn". */
const JOINING = new Set('và với cùng của là nhà'.split(' '));
const BIRTH_ORDER = ['', '', 'Hai', 'Ba', 'Tư', 'Năm', 'Sáu', 'Bảy', 'Tám', 'Chín', 'Mười'];

const isKin = (word: Word | undefined) => isOneOf(KINSHIP, word);

function isMemorialWord(words: readonly Word[], at: number): boolean {
  if (isOneOf(MEMORIAL_WORDS, words[at])) return true;
  return isKin(words[at + 1]) && isOneOf(SOUNDS_LIKE_MEMORIAL, words[at]);
}

/** Tên trong những chữ còn lại, sau khi đã cắt ngày tháng ra. */
function findName(words: readonly Word[], question: MemorialQuestion): string {
  const parts: Word[][] = [[]];
  for (const word of words) {
    if (word === GAP) parts.push([]);
    else parts[parts.length - 1].push(word);
  }
  // Tên đứng ngay sau chữ "giỗ", hay ngay trước: "ông nội giỗ ngày…".
  for (const part of parts) {
    const at = part.findIndex((_, i) => isMemorialWord(part, i));
    if (at < 0) continue;
    const after = personIn(part.slice(at + 1));
    const person = after.length > 0 ? after : personIn(part.slice(0, at));
    if (person.length > 0) return spelled(person);
  }
  // Không nói chữ "giỗ": "ông nội", "cụ Nguyễn Văn An", hay chỉ "Nguyễn Văn An".
  const people = parts.filter((part) => !part.some((_, i) => isMemorialWord(part, i))).map(personIn);
  const kin = people.find((person) => isKin(person[0]));
  if (question === 'all' || question === 'name') {
    return spelled(kin ?? people.find(({ length }) => length > 0 && length <= MAX_PLAIN_NAME_WORDS) ?? []);
  }
  // Đang hỏi ngày thì tên đã có rồi: chỉ đổi khi bác nói rõ người khác ("bà nội"), không lấy nhầm chữ thừa.
  return kin && kin.length > 1 ? spelled(kin) : '';
}

/** Tên không có vai vế đứng trước thì dài nhất chừng này chữ; dài hơn là câu gì khác. */
const MAX_PLAIN_NAME_WORDS = 5;

/** Phần chỉ người trong một đoạn: bỏ "mất hôm…", "của", "tôi", "ạ". */
function personIn(part: readonly Word[]): readonly Word[] {
  for (let at = 0; at < part.length; at++) {
    const length = isOneOf(DEATH, part[at]) ? 1 : DEATH.has(textOf(part.slice(at, at + 2))) ? 2 : 0;
    if (length === 0) continue;
    // "Ông nội mất ngày…", hay "ngày mất của ông nội".
    const before = withoutOwner(part.slice(0, at));
    return before.length > 0 ? before : withoutOwner(part.slice(at + length));
  }
  return withoutOwner(part);
}

/** "Ông nội tôi", "mẹ của con", "bà ngoại nhà mình" thì bỏ phần "của tôi". "Nhà tôi" là vợ hay chồng bác thì giữ. */
function withoutOwner(part: readonly Word[]): readonly Word[] {
  const { from, to } = withoutFillers(part);
  let end = to;
  if (isOneOf(OWNERS, part[end - 1]) || (end - 2 > from && part[end - 2].low === 'của' && isKin(part[end - 1]))) {
    end--;
    while (end > from && isOneOf(OWNER_LEADS, part[end - 1])) end--;
  }
  return part.slice(from, end > from ? end : to);
}

const OWNERS = new Set(['tôi', 'tui', 'tớ', 'mình']);
const OWNER_LEADS = new Set(['của', 'nhà', 'gia', 'đình', 'chúng']);

function withoutFillers(words: readonly Word[]): Range {
  let from = 0;
  let to = words.length;
  while (from < to && (words[from] === GAP || isOneOf(LEADING_FILLERS, words[from]))) from++;
  while (to > from && (words[to - 1] === GAP || isOneOf(TRAILING_FILLERS, words[to - 1]))) to--;
  return { from, to };
}

/** Viết hoa cho đúng: vai vế viết thường, tên riêng viết hoa, như "Cụ Nguyễn Văn An", "Bà ngoại", "Chú Ba". */
function spelled(person: readonly Word[]): string {
  let proper = false;
  const words = person.map((word, i) => {
    if (word.low === 'tôi' || (isOneOf(JOINING, word) && i < person.length - 1)) {
      proper = false;
      return word.low;
    }
    const titled = isOneOf(TITLES, person[i - 1]);
    const kin = isKin(word) ? !(titled && NAMES_AFTER_TITLE.has(word.low)) : MORE_KINSHIP.has(word.text);
    if (!proper && kin) return word.low;
    proper = true;
    return (titled && isDigits(word) && BIRTH_ORDER[Number(word.low)]) || capitalized(word.text);
  });
  return cleanMemorialName(words.join(' '));
}

const MAX_YEAR = 9999;
const textOf = (words: readonly Word[]) => words.map(({ low }) => low).join(' ');

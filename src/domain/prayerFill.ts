import { isLetterOrDigit, isWhitespace } from './chars';
import type { NewYearEve } from './newYearEve';
import type { LineMark, ReadingLine } from './readingText';

/**
 * Chỗ trống "……" trong văn khấn, lời kinh được điền giúp; tên dùng làm [LineMark.key] (PrayerBlank bên Android).
 * Có trong [EDITABLE_BLANKS] thì người dùng chạm vào để ghi (họ tên, năm sinh, nơi ở, pháp danh, thầy chủ lễ, nơi đến
 * lễ, nơi đang cúng); ngày âm lịch tự điền, điều cầu nguyện chọn bằng nút ngay dưới dòng. Năm sinh thì chỉ Văn khấn
 * Giao thừa có chỗ trống riêng; ở các bài khác, có năm sinh thì đọc ngay sau tên, "…con là: Nguyễn Văn An, sinh năm
 * 1955". Nơi đang cúng (PLACE) chỉ có ở văn cúng, xem offeringPlace.ts.
 */
export type PrayerBlank =
  | 'DATE'
  | 'NAME'
  | 'BIRTH_YEAR'
  | 'ADDRESS'
  | 'DHARMA_NAME'
  | 'MASTER'
  | 'WISH'
  | 'SHRINE'
  | 'PLACE';

export const EDITABLE_BLANKS: ReadonlySet<PrayerBlank> = new Set([
  'NAME',
  'BIRTH_YEAR',
  'ADDRESS',
  'DHARMA_NAME',
  'MASTER',
  'SHRINE',
  'PLACE',
]);

export function isEditableBlank(key: string): key is PrayerBlank {
  return EDITABLE_BLANKS.has(key as PrayerBlank);
}

/**
 * Thông tin điền vào văn khấn.
 *
 * @param date ngày âm lịch hôm nay, như "ngày mùng 1 tháng 10 năm Bính Ngọ"
 * @param name họ tên người khấn; rỗng thì nhắc người đọc tự xưng tên
 * @param address nơi ở; rỗng thì nhắc người đọc tự nói nơi ở
 * @param wishes điều cầu nguyện, như "bình an, sức khỏe"
 * @param shrine nơi đến lễ (Điện, Phủ, Đền); rỗng thì đọc "Điện, Phủ này"
 * @param birthYear năm sinh, như "1955"; có thì đọc ngay sau tên, rỗng thì thôi
 * @param memorial hôm nay giỗ ai, như "là ngày giỗ của ông nội" (memorialInPrayer), đọc ngay sau ngày; rỗng thì thôi
 * @param newYearEve năm cũ, năm mới và các vị quan của hai năm đó, cho Văn khấn Giao thừa
 */
export interface PrayerFill {
  readonly date: string;
  readonly name: string;
  readonly address: string;
  readonly wishes: string;
  readonly shrine: string;
  readonly birthYear: string;
  readonly memorial: string;
  readonly newYearEve: NewYearEve;
}

/** Lời nhắc thay cho chỗ trống khi chưa có thông tin: người đọc tự nói. */
export const NAME_PROMPT = 'tự xưng họ tên mình';
export const BIRTH_YEAR_PROMPT = 'tự nói năm sinh';
export const ADDRESS_PROMPT = 'tự nói nơi ở';

/** Chưa ghi nơi đến lễ thì đọc "đến nơi Điện, Phủ này", vẫn trọn ý. */
export const DEFAULT_SHRINE = 'Điện, Phủ này';

export const DOTS = '[.…]{2,}';
export const DATE_BLANK = new RegExp(`ngày\\s*${DOTS}\\s*tháng\\s*${DOTS}\\s*năm\\s*${DOTS}`, 'giu');
const NAME_BLANK = new RegExp(`(con là:?\\s*)(${DOTS})`, 'giu');
const BIRTH_YEAR_BLANK = new RegExp(`(sinh năm:?\\s*)(${DOTS})`, 'giu');
const ADDRESS_BLANK = new RegExp(`(Ngụ tại:?\\s*)(${DOTS})`, 'giu');
const WISH_BLANK = new RegExp(`(nguyện được\\s*)(${DOTS}(\\s*\\([^)]*\\))?)`, 'giu');
const SHRINE_BLANK = new RegExp(`Điện \\(Phủ, Đền\\)\\s*${DOTS}`, 'giu');
const OLD_YEAR_BLANK = new RegExp(`(giao thừa năm\\s*)(${DOTS})`, 'giu');
const NEW_YEAR_BLANK = new RegExp(`(chuyển sang năm\\s*)(${DOTS})`, 'giu');
const OLD_OFFICIALS_BLANK = new RegExp(`(Cựu niên đương cai Hành khiển:\\s*)(${DOTS})`, 'giu');
const NEW_OFFICIALS_BLANK = new RegExp(`(Đương niên Thiên quan:\\s*)(${DOTS})`, 'giu');

/** "(chúng) " trước "con là": có tên người khấn thì bỏ, đọc thẳng "Tín chủ con là: …". */
const PLURAL_HINT = /\(chúng\)\s*(con là)/giu;

/**
 * Điền các chỗ "……" của một dòng văn khấn: ngày âm lịch, họ tên (kèm năm sinh), nơi ở, điều cầu nguyện, nơi đến lễ,
 * và ở Văn khấn Giao thừa thì cả tên hai năm, các vị quan của hai năm đó.
 * Chỗ chưa có thông tin (tên, năm sinh, nơi ở) thay bằng lời nhắc người đọc tự nói. Mỗi chỗ điền được đánh dấu bằng một
 * [LineMark], để màn hình tô màu và cho chạm vào sửa.
 */
export function fillPrayerBlanks(line: ReadingLine, fill: PrayerFill): ReadingLine {
  const source = fill.name.length > 0 ? line.text.replace(PLURAL_HINT, '$1') : line.text;
  const blanks: Blank[] = [];
  const memorial: BlankPiece[] =
    fill.memorial.length === 0
      ? []
      : [
          { text: ', ', kind: null },
          { text: fill.memorial, kind: 'DATE' },
        ];
  for (const match of source.matchAll(DATE_BLANK)) {
    blanks.push({ ...wholeRange(match), pieces: [{ text: fill.date, kind: 'DATE' }, ...memorial] });
  }
  const birthYears = [...source.matchAll(BIRTH_YEAR_BLANK)];
  for (const match of birthYears) {
    const known = fill.birthYear.length > 0;
    const birthYear: BlankPiece = { text: fill.birthYear || BIRTH_YEAR_PROMPT, kind: 'BIRTH_YEAR', prompt: !known };
    blanks.push({ ...suffixRange(match, 2), pieces: [birthYear] });
  }
  for (const match of source.matchAll(NAME_BLANK)) {
    const name: BlankPiece = { text: fill.name || NAME_PROMPT, kind: 'NAME', prompt: fill.name.length === 0 };
    const birthYear: BlankPiece[] =
      fill.birthYear.length === 0 || birthYears.length > 0
        ? []
        : [
            { text: ', ', kind: null },
            { text: `sinh năm ${fill.birthYear}`, kind: 'BIRTH_YEAR' },
          ];
    blanks.push({ ...suffixRange(match, 2), pieces: [name, ...birthYear] });
  }
  const address: BlankPiece = { text: fill.address || ADDRESS_PROMPT, kind: 'ADDRESS', prompt: fill.address.length === 0 };
  for (const match of source.matchAll(ADDRESS_BLANK)) blanks.push({ ...suffixRange(match, 2), pieces: [address] });
  for (const match of source.matchAll(WISH_BLANK)) {
    blanks.push({ ...suffixRange(match, 2), pieces: [{ text: fill.wishes, kind: 'WISH' }] });
  }
  for (const match of source.matchAll(SHRINE_BLANK)) {
    blanks.push({ ...wholeRange(match), pieces: [{ text: fill.shrine || DEFAULT_SHRINE, kind: 'SHRINE' }] });
  }
  const { oldYear, newYear } = fill.newYearEve;
  const yearly = [
    [OLD_YEAR_BLANK, oldYear.name],
    [NEW_YEAR_BLANK, newYear.name],
    [OLD_OFFICIALS_BLANK, `${oldYear.officials}.`],
    [NEW_OFFICIALS_BLANK, `${newYear.officials}.`],
  ] as const;
  for (const [blank, text] of yearly) {
    for (const match of source.matchAll(blank)) {
      blanks.push({ ...suffixRange(match, 2), pieces: [{ text, kind: 'DATE' }] });
    }
  }
  return withBlanksFilled(line, source, blanks);
}

/** Một đoạn chữ thay vào chỗ trống; [kind] null là chữ thường, không đánh dấu (như dấu phẩy trước "sinh năm"). */
export interface BlankPiece {
  readonly text: string;
  readonly kind: PrayerBlank | null;
  readonly prompt?: boolean;
}

/** Chỗ cần thay (từ [start] tới trước [end] trong dòng) và các đoạn chữ thay vào; [pieces] rỗng là bỏ hẳn chỗ đó. */
export interface Blank {
  readonly start: number;
  readonly end: number;
  readonly pieces: readonly BlankPiece[];
}

/** Cả chỗ khớp của [match]. */
export function wholeRange(match: RegExpMatchArray): { start: number; end: number } {
  const start = match.index ?? 0;
  return { start, end: start + match[0].length };
}

/** Nhóm [group] của [match], nằm ở cuối chỗ khớp (mọi nhóm cần thay đều ở cuối, nên khỏi cần cờ "d" của regex). */
export function suffixRange(match: RegExpMatchArray, group: number): { start: number; end: number } {
  const end = (match.index ?? 0) + match[0].length;
  return { start: end - (match[group]?.length ?? 0), end };
}

/**
 * Dòng có chữ là [source] đã thay các chỗ [blanks] (chỗ nào chồng lên chỗ trước thì bỏ qua). Lời thay vào đứng cách chữ
 * trước, chữ sau một khoảng trắng, như "Ngụ tại: … cùng toàn gia quyến"; mỗi đoạn có [BlankPiece.kind] được đánh dấu
 * bằng một [LineMark]. Không có chỗ nào thì trả lại nguyên dòng.
 */
export function withBlanksFilled(line: ReadingLine, source: string, blanks: readonly Blank[]): ReadingLine {
  if (blanks.length === 0) return line;
  let result = '';
  const marks: LineMark[] = [];
  let from = 0;
  for (const blank of [...blanks].sort((a, b) => a.start - b.start)) {
    if (blank.start < from) continue;
    result += source.slice(from, blank.start);
    from = blank.end;
    if (blank.pieces.length === 0) continue;
    if (result.length > 0 && !isWhitespace(result[result.length - 1])) result += ' ';
    for (const piece of blank.pieces) {
      const start = result.length;
      result += piece.text;
      if (piece.kind == null) continue;
      marks.push({
        start,
        end: result.length,
        prompt: piece.prompt ?? false,
        key: piece.kind,
        editable: EDITABLE_BLANKS.has(piece.kind),
      });
    }
    if (isLetterOrDigit(source[from])) result += ' ';
  }
  result += source.slice(from);
  return { ...line, text: result, marks };
}

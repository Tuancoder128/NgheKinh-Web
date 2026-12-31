import { isLetter, isWhitespace } from './chars';
import { noteRanges } from './chantText';
import { AT_HOME } from './offeringPlace';
import {
  ADDRESS_PROMPT,
  DATE_BLANK,
  DOTS,
  NAME_PROMPT,
  suffixRange,
  wholeRange,
  withBlanksFilled,
  type Blank,
  type BlankPiece,
} from './prayerFill';
import type { ReadingLine } from './readingText';

/**
 * Thông tin người tụng điền vào các chỗ trống trong lời kinh, như "Đệ tử chúng con tên..." của Lương Hoàng Sám (ChantFill
 * bên Android). Chuỗi rỗng là chưa có: chỗ đó để lời nhắc người tụng tự nói (pháp danh thì bỏ hẳn).
 *
 * @param birthYear năm sinh, như "1955", để tính tuổi
 * @param dharmaName pháp danh, như "Diệu Hiền"
 * @param master pháp hiệu thầy chủ lễ, như "Thích Minh Tâm"
 * @param currentYear năm nay, để tính tuổi
 * @param date ngày âm lịch hôm nay, như "ngày mùng 1 tháng 10 năm Bính Ngọ"
 * @param place nơi đang cúng, như "bờ sông Hàn, Đà Nẵng", hay [AT_HOME]; chỉ văn cúng có chỗ đọc (offeringPlace.ts)
 */
export interface ChantFill {
  readonly name: string;
  readonly birthYear: string;
  readonly address: string;
  readonly dharmaName: string;
  readonly master: string;
  readonly currentYear: number;
  readonly date: string;
  readonly place: string;
}

/** Tuổi mụ (năm nay − năm sinh + 1), như thường dùng khi cúng lễ; rỗng khi chưa có năm sinh. */
export function ageOf(fill: ChantFill): string {
  if (!/^[+-]?\d+$/.test(fill.birthYear)) return '';
  const age = fill.currentYear - Number(fill.birthYear) + 1;
  return age > 0 ? String(age) : '';
}

/** Lời nhắc tự nói, khi chưa có tuổi (năm sinh), pháp hiệu thầy chủ lễ hay nơi đang cúng. */
export const AGE_PROMPT = 'tự nói tuổi';
export const MASTER_PROMPT = 'tự nói pháp hiệu thầy chủ lễ, nếu có';
export const PLACE_PROMPT = 'tự nói nơi cúng';

const GAP = '(?:\\.{3}|…)';
/** Đầu chữ: ngay trước không phải chữ cái, chữ số (như \b bên Kotlin, hiểu cả chữ có dấu). */
const WORD_START = '(?:^|[^\\p{L}\\p{Nd}_])';

/** "chúng con tên...", "đệ tử tên...": chỗ xưng tên. */
const NAME_AFTER_TEN = new RegExp(`${WORD_START}(tên)\\s*(${GAP})`, 'gu');

/** "cầu sám đệ tử... đẳng" (quyển 1) hay "đệ tử đẳng..." (các quyển sau): tên đứng giữa. */
const DISCIPLES_GAP_BEFORE = new RegExp(`(đệ tử)(\\s*${GAP}\\s*)(?=đẳng)`, 'gu');
const DISCIPLES_GAP_AFTER = new RegExp(`(đệ tử\\s+)(đẳng\\s*${GAP})`, 'gu');

/** "kiến sám mỗ giáp (tên người lập lễ sám)...": người lập lễ, tức người tụng. */
const ORGANIZER = new RegExp(`mỗ giáp\\s*\\(tên người[^)]*\\)\\s*${GAP}?`, 'gu');

/** "Tỳ kheo mỗ giáp (tên hiệu vị Tăng chủ lễ)...": thầy chủ lễ. */
const MASTER_BLANK = new RegExp(`mỗ giáp\\s*\\(tên hiệu[^)]*\\)\\s*${GAP}?`, 'gu');

/** "tựu vu mỗ xứ... (tịnh lam hay là già xứ)": nơi làm lễ (chùa hay nhà). */
const PLACE = new RegExp(`mỗ xứ\\s*${GAP}?\\s*(\\([^)]*\\))?`, 'gu');

/** "Pháp danh...", "tuổi...", "hiện trú...": câu xưng danh đầu bài sám. */
const DHARMA_NAME_BLANK = new RegExp(`(Pháp danh)\\s*(${GAP})`, 'gu');
const DHARMA_NAME_WHOLE = new RegExp(`Pháp danh\\s*${GAP}\\s*`, 'gu');
const AGE_BLANK = new RegExp(`${WORD_START}(tuổi)\\s*(${GAP})`, 'gu');
const RESIDENCE = new RegExp(`(hiện trú)\\s*(${GAP})`, 'gu');

/**
 * "…tại……" ở câu thưa của văn cúng: nơi đang cúng. Nghi thức cúng thí thực in sẵn hai vế để chọn một, "tại nhà linh
 * chùa…… (hoặc) tại tư gia……": thay cả hai bằng một nơi.
 */
const TEMPLE_OR_HOME = `nhà linh chùa\\s*${DOTS}\\s*\\(hoặc\\)\\s*tại tư gia\\s*`;
const OFFERING_PLACE = new RegExp(`(tại\\s*)((?:${TEMPLE_OR_HOME})?${DOTS})`, 'gu');
const TEMPLE = /^chùa\s/iu;

const COMMA: BlankPiece = { text: ',', kind: null };
const DISCIPLES: BlankPiece = { text: ' đẳng', kind: null };

/**
 * Điền các chỗ trống của một dòng kinh bằng thông tin người tụng (xem [ChantFill]), mỗi chỗ đánh dấu bằng một
 * [LineMark] để tô màu và chạm vào sửa:
 * - "chúng con tên..." → "chúng con tên Nguyễn Văn An,";
 * - "cầu sám đệ tử... đẳng", "đệ tử đẳng..." → "đệ tử Nguyễn Văn An đẳng";
 * - "kiến sám mỗ giáp (tên người lập lễ sám)..." → tên người tụng; "Tỳ kheo mỗ giáp (tên hiệu vị Tăng chủ lễ)..." →
 *   pháp hiệu thầy chủ lễ; "mỗ xứ... (tịnh lam hay là già xứ)" → nơi ở;
 * - "Pháp danh... tuổi... hiện trú..." → pháp danh (chưa có thì bỏ), tuổi mụ, nơi ở;
 * - "Hôm nay là ngày…… tháng…… năm…… tại……" (văn cúng, chỉ có ở bản web) → ngày âm lịch hôm nay, nơi đang cúng: "tại bờ
 *   sông Hàn"; ở nhà thì "tại tư gia" và nơi ở; cúng thí thực ở chùa thì "tại nhà linh chùa…" như trong sách.
 *
 * Ghi chú trong ngoặc của chỗ trống được bỏ đi; chỗ trống giữa câu thì có dấu phẩy sau lời điền vào. Dòng không có chỗ
 * trống nào thì trả lại nguyên dòng.
 */
export function fillChantBlanks(line: ReadingLine, fill: ChantFill): ReadingLine {
  // Lương Hoàng Sám có hàng nghìn dòng: xét nhanh trước khi dùng regex.
  if (line.kind === 'HEADING' || line.kind === 'NOTE') return line;
  const text = line.text;
  if (!text.includes('...') && !text.includes('…') && !text.includes('mỗ ')) return line;
  const age = ageOf(fill);
  const name: BlankPiece = { text: fill.name || NAME_PROMPT, kind: 'NAME', prompt: fill.name.length === 0 };
  const address: BlankPiece = { text: fill.address || ADDRESS_PROMPT, kind: 'ADDRESS', prompt: fill.address.length === 0 };
  const master: BlankPiece = { text: fill.master || MASTER_PROMPT, kind: 'MASTER', prompt: fill.master.length === 0 };
  const agePiece: BlankPiece = { text: age || AGE_PROMPT, kind: 'BIRTH_YEAR', prompt: age.length === 0 };
  const dharmaName: BlankPiece = { text: fill.dharmaName, kind: 'DHARMA_NAME' };
  // Nơi đang cúng, đọc ngay sau chữ "tại"; [printed] là chữ in sẵn ở chỗ đó. Ở nhà mà chưa ghi nơi ở thì nhắc tự nói.
  const placePieces = (printed: string): BlankPiece[] => {
    const at = (words: string): BlankPiece => ({ text: words, kind: 'PLACE' });
    if (fill.place === '') return [{ text: PLACE_PROMPT, kind: 'PLACE', prompt: true }];
    if (fill.place === AT_HOME) {
      return fill.address ? [at(`tư gia ${fill.address}`)] : [at('tư gia'), { text: ' ', kind: null }, address];
    }
    return [at(TEMPLE.test(fill.place) && printed.startsWith('nhà linh') ? `nhà linh ${fill.place}` : fill.place)];
  };

  // Thay nhóm [group] của [match] (0 là cả chỗ khớp) bằng [pieces]; giữa câu thì thêm dấu phẩy: "tên Nguyễn Văn An, lại
  // chí thành…".
  const blank = (match: RegExpMatchArray, group: number, ...pieces: BlankPiece[]): Blank => {
    const range = group === 0 ? wholeRange(match) : suffixRange(match, group);
    let i = (match.index ?? 0) + match[0].length;
    while (i < text.length && isWhitespace(text[i])) i++;
    const midSentence = i < text.length && isLetter(text[i]);
    return { ...range, pieces: midSentence ? [...pieces, COMMA] : pieces };
  };

  const blanks: Blank[] = [];
  for (const match of text.matchAll(NAME_AFTER_TEN)) blanks.push(blank(match, 3, name));
  // Ngay sau tên là "đẳng", không thêm dấu phẩy.
  for (const match of text.matchAll(DISCIPLES_GAP_BEFORE)) blanks.push({ ...suffixRange(match, 2), pieces: [name] });
  for (const match of text.matchAll(DISCIPLES_GAP_AFTER)) blanks.push(blank(match, 2, name, DISCIPLES));
  for (const match of text.matchAll(ORGANIZER)) blanks.push(blank(match, 0, name));
  for (const match of text.matchAll(MASTER_BLANK)) blanks.push(blank(match, 0, master));
  for (const match of text.matchAll(PLACE)) blanks.push(blank(match, 0, address));
  if (fill.dharmaName.length === 0) {
    for (const match of text.matchAll(DHARMA_NAME_WHOLE)) blanks.push({ ...wholeRange(match), pieces: [] });
  } else {
    for (const match of text.matchAll(DHARMA_NAME_BLANK)) blanks.push(blank(match, 2, dharmaName));
  }
  for (const match of text.matchAll(AGE_BLANK)) blanks.push(blank(match, 3, agePiece));
  for (const match of text.matchAll(RESIDENCE)) blanks.push(blank(match, 2, address));
  for (const match of text.matchAll(DATE_BLANK)) blanks.push(blank(match, 0, { text: fill.date, kind: 'DATE' }));
  for (const match of text.matchAll(OFFERING_PLACE)) blanks.push(blank(match, 2, ...placePieces(match[2])));
  if (blanks.length === 0) return line;
  const filled = withBlanksFilled(line, text, blanks);
  // Chữ trong dòng đổi chỗ: tính lại vị trí các ghi chú trong ngoặc còn lại.
  return { ...filled, notes: noteRanges(filled.text, line.kind) };
}

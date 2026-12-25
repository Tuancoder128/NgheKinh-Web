import { anyChar, countChars, isDigit, isLetter, isLetterOrDigit, isLowerCase, isWhitespace } from './chars';
import { countWords, readingLine, spokenWords, type ReadingLine, type ReadingLineKind, type SpokenWord, type TextRange } from './readingText';
import { foldVietnamese } from './text';

/**
 * Chia lời một bài tụng thành dòng (parseChantText bên Android). Lời là chữ thường, để dán nguyên lời kinh chép từ sách
 * hay file PDF mà ít phải sửa:
 * - Dòng bắt đầu bằng "#", dòng viết hoa hết như "1. NGUYỆN HƯƠNG", và dòng như "Phẩm 1", "Quyển thượng" là tiêu đề;
 *   không tụng.
 * - Sách xuống dòng theo khổ giấy, nên dòng bắt đầu bằng chữ thường được nối vào dòng trên. Dòng bắt đầu bằng chữ hoa
 *   thì chỉ nối khi dòng trên chưa hết câu và là văn xuôi (xem [continues]). Còn lại mỗi dòng đứng riêng như một câu
 *   thơ. Văn xuôi nối xong thì mỗi câu một dòng, để dòng đang tụng không quá dài.
 * - Dòng trống ngắt đoạn: hai dòng ở hai bên không bao giờ bị nối.
 * - Chữ "O" đứng riêng ở cuối dòng là dấu chuông ("OOO" là ba tiếng), không tụng; sau tiếng chuông luôn xuống dòng.
 * - Phần trong ngoặc như "(3 lần)", "(1 lạy)" là ghi chú, không tụng; dòng chỉ có ghi chú thì đứng riêng. Câu có ghi chú
 *   "(3 lần)" ở cuối (hay ghi chú đó đứng riêng ngay dưới câu) thì tụng đủ ba lần; đoạn có ghi chú này không chia câu,
 *   để cả đoạn (như một câu chú dài) được lặp lại cùng nhau.
 * - Dòng bắt đầu bằng "Nam mô" là câu niệm, luôn đứng riêng một dòng.
 * - Số trang và dòng đầu trang có dấu "•" khi chép từ PDF, như "2 • KINH DƯỢC SƯ", được bỏ qua.
 */
export function parseChantText(text: string): ReadingLine[] {
  const result: ReadingLine[] = [];
  let pending: PendingLine | null = null;

  const flush = () => {
    if (pending) result.push(...pending.toLines());
    pending = null;
  };

  // File lưu bằng Notepad có thể có dấu BOM ở đầu. Chữ có dấu viết tổ hợp (dấu rời) thì gộp lại thành một ký tự.
  const source = text.replace(/^﻿+/, '').normalize('NFC');
  for (const raw of source.split(/\r\n|\n|\r/)) {
    const [content, bells] = splitBells(raw.trim());
    // Đọc qua biến riêng: TypeScript không thấy [flush] gán lại [pending] nên tưởng nó luôn null.
    const current = pending as PendingLine | null;
    if (content.length === 0 && bells > 0) {
      // Dòng chỉ có dấu chuông: chuông của dòng trên.
    } else if (!anyChar(content, isLetterOrDigit)) {
      // Dòng trống hay dòng chỉ có ký hiệu như "***": ngắt đoạn.
      flush();
    } else if (isPageHeader(content)) {
      // Câu có thể còn tiếp ở trang sau, nên bỏ qua dòng đầu trang mà không ngắt đoạn.
    } else if (isHeading(content)) {
      // Mỗi dòng tiêu đề đứng riêng: tên phẩm dài bị xuống dòng và tiêu đề nhỏ ngay dưới không phân biệt được.
      flush();
      pending = new PendingLine(content.replace(/^#/, '').trim(), true);
    } else if (current && !current.heading && current.continuesWith(content)) {
      current.append(content);
    } else {
      flush();
      pending = new PendingLine(content);
    }
    if (bells > 0) {
      const last = pending as PendingLine | null;
      if (last) {
        last.bells += bells;
        flush();
      } else if (result.length > 0) {
        const previous = result[result.length - 1];
        result[result.length - 1] = { ...previous, bells: previous.bells + bells };
      }
    }
  }
  flush();
  // Ghi chú "(3 lần)" đứng riêng một dòng thì là số lần tụng câu ngay trên.
  for (let index = 1; index < result.length; index++) {
    const line = result[index];
    const previous = result[index - 1];
    if (line.kind === 'NOTE' && previous.repeat === 1 && isChanted(previous)) {
      const count = repeatCount(line.text);
      if (count != null) result[index - 1] = { ...previous, repeat: count };
    }
  }
  return result;
}

function isChanted(line: ReadingLine): boolean {
  return line.kind !== 'HEADING' && line.kind !== 'NOTE' && line.kind !== 'TURN';
}

/**
 * Chỗ thỉnh chuông cho bài mà sách không ghi dấu chuông nào: mỗi câu niệm "Nam mô…" một tiếng (câu "(3 lần)" thỉnh sau
 * lần cuối), câu tụng cuối của mỗi phần (ngay trước tiêu đề phần sau) một tiếng, và câu tụng cuối bài ba tiếng. Chỉ đổi
 * số tiếng chuông, chữ của bài giữ nguyên.
 */
export function withDefaultBells(lines: readonly ReadingLine[]): ReadingLine[] {
  const bells = lines.map((line): number => (line.kind === 'INVOCATION' ? 1 : 0));
  let lastChanted = -1;
  lines.forEach((line, index) => {
    // Ghi chú xen giữa câu cuối phần và tiêu đề phần sau không tính.
    if (line.kind === 'HEADING') {
      if (lastChanted >= 0) bells[lastChanted] = Math.max(bells[lastChanted], 1);
    } else if (isChanted(line)) {
      lastChanted = index;
    }
  });
  if (lastChanted >= 0) bells[lastChanted] = END_BELLS;
  return lines.map((line, index) => (bells[index] === line.bells ? line : { ...line, bells: bells[index] }));
}

/** Tách tên phần của [partTitles] thành biến đang tụng ("Biến 3/7", null khi không có) và tên phần. */
export function splitTurn(title: string | null): readonly [turn: string | null, part: string | null] {
  const turn = title?.match(/^Biến\u00a0\d+\/\d+(?= · )/)?.[0];
  return title && turn ? [turn, title.slice(turn.length + ' · '.length)] : [null, title];
}

/**
 * Tên phần chứa từng dòng, để ghi trên thanh tiến độ khi tụng: quyển và phẩm (chương, phần) gần nhất phía trên, như
 * "QUYỂN THỨ BA · CHƯƠNG THỨ BẢY"; bài không chia quyển, phẩm thì là tiêu đề gần nhất. Trong thần chú tụng nhiều biến
 * thì ghi biến trước: "Biến 3/7 · 6. THẦN CHÚ ĐẠI BI". null khi phía trên chưa có tiêu đề nào.
 */
export function partTitles(lines: readonly ReadingLine[]): (string | null)[] {
  const levels = lines.map((line) => (line.kind === 'HEADING' ? partLevel(line.text) : null));
  const hasParts = levels.some((level) => level != null);
  let volume: string | null = null;
  let chapter: string | null = null;
  let nearest: string | null = null;
  let turn: string | null = null;
  return lines.map((line, index) => {
    // Hết biến cuối là ghi chú số biến của sách, rồi tới tiêu đề phần sau.
    if (line.kind === 'TURN') turn = line.text;
    else if (line.kind === 'HEADING' || line.kind === 'NOTE') turn = null;
    if (line.kind === 'HEADING') {
      const level = levels[index];
      if (level === 'VOLUME') {
        volume = line.text;
        chapter = null;
      } else if (level === 'CHAPTER') {
        chapter = line.text;
      } else {
        nearest = line.text;
      }
    }
    const joined = [turn, ...(hasParts ? [volume, chapter] : [nearest])]
      .filter((part): part is string => part != null)
      .join(' · ');
    return joined.length > 0 ? joined : null;
  });
}

export type PartLevel = 'VOLUME' | 'CHAPTER';

/** "Quyển thứ ba" là một quyển; "Phẩm 1", "Chương thứ bảy" là một phẩm. Dòng báo hết quyển như "Quyển thượng hết" thì không. */
export function partLevel(heading: string): PartLevel | null {
  const folded = foldVietnamese(heading);
  if (folded.endsWith(' het')) return null;
  if (folded.startsWith('quyen ')) return 'VOLUME';
  if (folded.startsWith('pham ') || folded.startsWith('chuong ') || folded.startsWith('phan ')) return 'CHAPTER';
  return null;
}

/** Các chữ cần tụng thành tiếng của một dòng: tiêu đề, "Biến 3/7", ghi chú và phần trong ngoặc thì không tụng. */
export function chantedWords(line: ReadingLine): SpokenWord[] {
  if (!isChanted(line)) return [];
  const words = spokenWords(line.text);
  if (line.notes.length === 0) return words;
  return words.filter((word) => !line.notes.some((note) => word.end - 1 >= note.start && word.end - 1 < note.end));
}

/** Dòng đang gom: các dòng sách bị xuống dòng giữa câu được nối lại rồi mới chia câu. */
class PendingLine {
  private text: string;
  readonly heading: boolean;
  bells = 0;
  private readonly invocation: boolean;
  /** Dòng sách cuối cùng đã gom vào, để xét dòng kế tiếp có viết tiếp câu này không. */
  private lastLine: string;
  /** Đã nối từ hai dòng sách trở lên, tức là văn xuôi: câu thơ mỗi dòng đứng riêng, không bao giờ bị nối. */
  private prose = false;

  constructor(text: string, heading = false) {
    this.text = text;
    this.heading = heading;
    this.invocation = !heading && isInvocation(text);
    this.lastLine = text;
  }

  /** Dòng sách [next] viết tiếp câu đang gom (xem [continues]). */
  continuesWith(next: string): boolean {
    return continues(this.lastLine, next, this.invocation, this.prose);
  }

  append(more: string): void {
    // Chữ bị ngắt bằng gạch nối ở cuối dòng ("Bồ-" + "tát") thì nối liền.
    if (!this.text.endsWith('-')) this.text += ' ';
    this.text += more;
    this.lastLine = more;
    this.prose = true;
  }

  toLines(): ReadingLine[] {
    const text = tidySpaces(this.text);
    if (this.heading) return [readingLine(text, 'HEADING', { bells: this.bells })];
    // Đoạn phải tụng nhiều lần (ghi chú "(3 lần)" ở cuối) giữ nguyên một dòng để lặp lại cả đoạn.
    const sentences =
      text.endsWith(')') && repeatCount(text.slice(text.lastIndexOf('(') + 1)) != null
        ? [text]
        : joinAfterBlanks(splitSentences(text));
    return sentences.map((sentence, index) => lineOf(sentence, index === sentences.length - 1 ? this.bells : 0));
  }
}

/**
 * Chỗ hết câu: sau dấu chấm, chấm than, chấm hỏi (có thể kèm dấu đóng ngoặc kép) là khoảng trắng rồi một chữ viết hoa
 * (có thể sau dấu mở ngoặc kép, gạch đầu dòng). Xét bằng tay thay cho regex nhìn ngược ("lookbehind"), vì iPhone đời cũ
 * không hiểu regex đó.
 */
function splitSentences(text: string): string[] {
  const result: string[] = [];
  let start = 0;
  const spaces = /\s+/gu;
  let match: RegExpExecArray | null;
  while ((match = spaces.exec(text)) != null) {
    const at = match.index;
    const after = at + match[0].length;
    if (at === 0 || after >= text.length) continue;
    if (!SENTENCE_END.test(text.slice(Math.max(0, at - 2), at))) continue;
    if (!SENTENCE_START.test(text.slice(after, after + 12))) continue;
    result.push(text.slice(start, at));
    start = after;
  }
  result.push(text.slice(start));
  return result;
}

/**
 * Chỗ trống để điền thông tin người tụng ("tên...", "Pháp danh...", "đệ tử đẳng...") không phải chỗ hết câu, dù sau
 * dấu ba chấm là chữ hoa: nối câu sau vào, để "Đệ tử chúng con tên... Pháp danh... tuổi..." vẫn là một dòng.
 */
function joinAfterBlanks(sentences: string[]): string[] {
  if (sentences.length < 2) return sentences;
  const result: string[] = [];
  for (const sentence of sentences) {
    const last = result[result.length - 1];
    if (last !== undefined && last.endsWith('...') && BLANK_END.test(last)) {
      result[result.length - 1] = `${last} ${sentence}`;
    } else {
      result.push(sentence);
    }
  }
  return result;
}

function lineOf(text: string, bells: number): ReadingLine {
  const kind: ReadingLineKind = isNote(text) ? 'NOTE' : isInvocation(text) ? 'INVOCATION' : 'BODY';
  const notes = noteRanges(text, kind);
  let repeat = 1;
  for (const note of notes) {
    const count = repeatCount(text.slice(note.start, note.end));
    if (count != null) {
      repeat = count;
      break;
    }
  }
  return readingLine(text, kind, { bells, notes, repeat });
}

/** Vị trí các ghi chú trong ngoặc của một dòng, như "(3 lần)"; dòng chỉ có ghi chú thì không tính riêng. */
export function noteRanges(text: string, kind: ReadingLineKind): TextRange[] {
  if (kind === 'NOTE' || !text.includes('(')) return [];
  const ranges: TextRange[] = [];
  for (const match of text.matchAll(NOTE_GLOBAL)) ranges.push({ start: match.index, end: match.index + match[0].length });
  return ranges;
}

/** Số lần tụng ghi trong ghi chú như "(3 lần)", "(108 lần)"; null khi ghi chú không nói số lần (như "(1 lạy)"). */
function repeatCount(note: string): number | null {
  const match = REPEAT.exec(foldVietnamese(note));
  if (!match) return null;
  const count = Number(match[1]);
  return Number.isInteger(count) && count >= 2 && count <= MAX_REPEAT ? count : null;
}

/** Cả dòng là một ghi chú trong ngoặc, như "(3 lần)". */
function isNote(line: string): boolean {
  return line.startsWith('(') && line.endsWith(')') && NOTE_WHOLE.test(line);
}

/** Số trang, hay dòng đầu trang có dấu "•" kèm số trang. */
function isPageHeader(line: string): boolean {
  if (line.length > 0 && !anyChar(line, (ch) => !isDigit(ch))) return true;
  return line.includes('•') && PAGE_HEADER.test(line);
}

/** Tách các dấu chuông ở cuối dòng: "Phật. O" -> ("Phật.", 1), "(1 lạy) OOO" -> ("(1 lạy)", 3). */
function splitBells(line: string): [string, number] {
  let end = line.length;
  let bells = 0;
  for (;;) {
    let start = end;
    while (start > 0 && line[start - 1] === 'O') start--;
    if (start === end) break;
    // Chữ O phải đứng riêng: ngay trước là đầu dòng, khoảng trắng hay dấu câu ("ác.O"), không phải chữ ("THẢO").
    if (start > 0 && isLetterOrDigit(line[start - 1])) break;
    bells += end - start;
    end = start;
    while (end > 0 && isWhitespace(line[end - 1])) end--;
  }
  return [line.slice(0, end), bells];
}

/**
 * Dòng sách [next] viết tiếp câu đang dở ở dòng sách [previous] (sách xuống dòng theo khổ giấy).
 * @param invocation dòng đang gom là một câu niệm "Nam mô…"
 * @param prose dòng đang gom đã nối từ hai dòng sách trở lên, tức là văn xuôi
 */
function continues(previous: string, next: string, invocation: boolean, prose: boolean): boolean {
  // Ghi chú đứng riêng, câu niệm luôn mở đầu một dòng mới (các danh hiệu Phật thường không có dấu câu).
  if (isNote(next) || isInvocation(next)) return false;
  if (previous.endsWith('-')) return true;
  let firstLetter: string | undefined;
  for (let i = 0; i < next.length; i++) {
    if (isLetter(next[i])) {
      firstLetter = next[i];
      break;
    }
  }
  if (firstLetter === undefined) return false;
  if (isLowerCase(firstLetter)) return true;
  // Câu niệm chỉ nối khi bị xuống dòng giữa danh hiệu ("…Quang Vương" + "Phật"); danh hiệu đã trọn tới chữ Phật, Bồ-tát,
  // Như Lai thì dòng sau là câu mới, dù không có dấu câu.
  if (invocation) {
    const lastWord = foldVietnamese(previous.slice(previous.lastIndexOf(' ') + 1));
    return !endsPhrase(previous) && !TITLE_ENDINGS.has(lastWord.slice(lastWord.lastIndexOf('-') + 1));
  }
  // "…cầu sám đệ tử đẳng..." (chỗ điền tên người tụng) ở cuối dòng sách: câu chữ Hán còn tiếp ở dòng sau.
  if (previous.endsWith('...') && DISCIPLES_BLANK_END.test(previous)) return true;
  if (endsSentence(previous)) return false;
  // Văn xuôi chưa hết câu (kể cả sau dấu phẩy): dòng sau viết hoa vì mở đầu bằng tên riêng ("…tán dương công đức" +
  // "Bồ-tát Địa Tạng"), hay là phần sau của một danh hiệu ("…đức Hương Thượng" + "Phật, đức Hương Quang…").
  if (prose) return true;
  if (endsPhrase(previous)) return false;
  // Sách khổ hẹp (như Kinh A Di Đà, Kinh Địa Tạng) thì văn xuôi cũng chỉ bảy, tám chữ một dòng như câu thơ, nên xét thêm
  // các dấu hiệu dòng bị ngắt giữa câu, giữa danh hiệu.
  if (startsWithTitleEnd(next) || isTailFragment(previous, next) || startsWithHyphenatedName(next)) return true;
  if (hasSentenceInside(next) || hasSentenceInside(previous)) return true;
  // Dòng sau viết hoa mà dòng trên chưa hết câu. Câu thơ (lục bát, song thất, năm chữ) không quá tám chữ một dòng và
  // thường không có dấu câu ở cuối; văn xuôi kín khổ sách thì dài hơn.
  return Math.max(countWords(previous), countWords(next)) > MAX_VERSE_SYLLABLES;
}

/** Dấu cuối dòng, không kể dấu đóng ngoặc kép; undefined khi dòng trống. */
function lastMark(line: string): string | undefined {
  let end = line.length;
  while (end > 0 && '"”’»'.includes(line[end - 1])) end--;
  return end > 0 ? line[end - 1] : undefined;
}

/** Cuối dòng có dấu câu (không kể dấu đóng ngoặc kép), hoặc là một ghi chú trong ngoặc. */
function endsPhrase(line: string): boolean {
  const mark = lastMark(line);
  return mark === undefined || ',.;:!?…)'.includes(mark);
}

/** Cuối dòng hết câu, hết ý: như [endsPhrase] nhưng không kể dấu phẩy. */
function endsSentence(line: string): boolean {
  const mark = lastMark(line);
  return mark === undefined || '.;:!?…)'.includes(mark);
}

/** Các chữ của vế đầu dòng (tới dấu câu đầu tiên), và dấu câu đó; null khi cả dòng không có dấu câu. */
function firstClause(line: string): [string[], string] | null {
  let end = -1;
  for (let i = 0; i < line.length; i++) {
    if (CLAUSE_MARKS.includes(line[i])) {
      end = i;
      break;
    }
  }
  if (end <= 0) return null;
  return [line.slice(0, end).split(' ').filter((word) => word.length > 0), line[end]];
}

/** Dòng mở đầu bằng phần cuối của một danh hiệu bị xuống dòng: "Phật, …", "Kiên Phật, …", "Lai, …". */
function startsWithTitleEnd(line: string): boolean {
  const words = firstClause(line)?.[0];
  const last = words?.[words.length - 1];
  if (!words || last === undefined) return false;
  const folded = foldVietnamese(last);
  return words.length <= MAX_TITLE_TAIL_WORDS && TITLE_ENDINGS.has(folded.slice(folded.lastIndexOf('-') + 1));
}

/** Dòng chỉ là mẩu cuối câu, một hai chữ, như "Cực Lạc?", "Địa Tạng.", ngay sau một dòng dài hơn. */
function isTailFragment(previous: string, next: string): boolean {
  const mark = lastMark(next);
  return (
    countWords(next) <= MAX_TAIL_WORDS &&
    mark !== undefined &&
    '.!?…'.includes(mark) &&
    countWords(previous) >= MIN_WORDS_BEFORE_TAIL
  );
}

/** Dòng mở đầu bằng một tên có gạch nối rồi dấu phẩy, như "A-di-đà, thì ở phương Đông…" (sau "…tán dương Phật"). */
function startsWithHyphenatedName(line: string): boolean {
  const clause = firstClause(line);
  if (!clause) return false;
  const [words, mark] = clause;
  return mark === ',' && words.length === 1 && words[0].includes('-');
}

/**
 * Giữa dòng có chỗ hết câu rồi còn chữ, như "…nhân duyên lớn. Các", "Bồ-tát Địa Tạng: “Lành thay! Lành thay!": văn
 * xuôi, vì câu thơ không hết câu giữa dòng. Dấu ba chấm ". . ." (liệt kê còn nữa) không tính.
 */
function hasSentenceInside(line: string): boolean {
  return SENTENCE_INSIDE.test(line.replaceAll('. . .', '…'));
}

function isHeading(line: string): boolean {
  if (line.startsWith('#')) return true;
  // Dòng "Phẩm 1", "Quyển thượng" ngắn: chỉ bỏ dấu dòng ngắn cho nhanh.
  if (line.length <= MAX_CHAPTER_LINE && CHAPTER.test(foldVietnamese(line))) return true;
  // Câu niệm viết hoa như "NAM MÔ A DI ĐÀ PHẬT" vẫn để tụng.
  return !isInvocation(line) && countChars(line, isLetter) >= 2 && !anyChar(line, isLowerCase);
}

/** Dòng mở đầu bằng "Nam mô" (hay "Nam-mô"); chỉ cần xét vài ký tự đầu. */
export function isInvocation(line: string): boolean {
  const start = foldVietnamese(line.slice(0, 7)).replaceAll('-', ' ');
  return start === 'nam mo' || start.startsWith('nam mo ');
}

/** Gộp khoảng trắng thừa và bỏ khoảng trắng trước dấu câu, sau dấu mở ngoặc (thường gặp khi chép từ PDF). */
function tidySpaces(text: string): string {
  return text.replace(SPACES, ' ').replace(SPACE_BEFORE_PUNCTUATION, '$1').replace(SPACE_AFTER_OPENING, '$1').trim();
}

/** Số chữ nhiều nhất của một câu thơ (lục bát có câu tám chữ). */
const MAX_VERSE_SYLLABLES = 8;

/** Vế đầu dòng dài nhất (số chữ cách nhau) còn coi là phần cuối của danh hiệu: "Tịnh Nguyệt Như Lai,". */
const MAX_TITLE_TAIL_WORDS = 4;

/** Mẩu cuối câu bị xuống dòng: nhiều nhất hai chữ, sau một dòng ít nhất bốn chữ. */
const MAX_TAIL_WORDS = 2;
const MIN_WORDS_BEFORE_TAIL = 4;

/** Dấu câu kết thúc một vế. */
const CLAUSE_MARKS = ',.;:!?…';

/** Chỗ hết câu giữa dòng: dấu chấm, chấm than, chấm hỏi hay hai chấm, rồi một chữ. */
const SENTENCE_INSIDE = /[.!?:]["”’»]?\s+["“‘«]?[\p{L}\p{N}]/u;

/** Hai bên chỗ hết câu (xem [splitSentences]). */
const SENTENCE_END = /[.!?…]["”’»]?$/u;
const SENTENCE_START = /^["“‘«\-–]*\p{Lu}/u;

/** Chữ cuối của một danh hiệu đã trọn (đã bỏ dấu): Phật, Bồ-tát, Ma-ha-tát, Như Lai, Tam Bảo. */
const TITLE_ENDINGS = new Set(['phat', 'tat', 'lai', 'bao']);

/** Ghi chú trong ngoặc, như "(3 lần)". */
const NOTE_GLOBAL = /\([^()]*\)/g;
const NOTE_WHOLE = /^\([^()]*\)$/;

/** Số lần trong ghi chú đã bỏ dấu: "(3 lan)", "(niem 108 lan)". */
const REPEAT = /(\d+)\s*lan\b/;

/** Lặp nhiều nhất chừng này lần (như niệm 108 lần); số lớn hơn có lẽ là chép sai. */
const MAX_REPEAT = 1080;

/** Số tiếng chuông tự thỉnh ở cuối bài, với bài mà sách không ghi dấu chuông. */
const END_BELLS = 3;

const MAX_CHAPTER_LINE = 30;

/** Dòng mở đầu một phẩm, một quyển (đã bỏ dấu): "Phẩm 1", "Phẩm thứ mười ba", "Quyển thượng". */
const CHAPTER = /^(?:pham|quyen|chuong|phan)\s+(?:\d+|[ivxlc]+|thu(?:\s+\S+){1,3}|thuong|trung|ha)$/;

/** Số trang ("7"), dòng đầu trang như "2 • KINH DƯỢC SƯ" hay "NGHI THỨC DẪN NHẬP • 1" (cả số trang La Mã "viii"). */
const PAGE_HEADER = /^\d+$|^[0-9ivxlc]+\s*•|•\s*[0-9ivxlc]+$/i;

/** Câu kết thúc bằng một chỗ trống để điền thông tin người tụng (xem chantFill.ts), không phải hết câu. */
const BLANK_END = /(?:(?:^|[^\p{L}\p{Nd}_])(?:tên|tuổi)|Pháp danh|hiện trú|đệ tử(?:\s+đẳng)?)\s*\.\.\.$/u;

/** Dòng sách kết thúc bằng chỗ điền tên trong câu chữ Hán "…cầu sám đệ tử đẳng...": câu còn tiếp ở dòng sau. */
const DISCIPLES_BLANK_END = /đệ tử(?:\s+đẳng)?\s*\.\.\.$/u;

/** Mọi khoảng trắng, kể cả khoảng trắng không ngắt hay gặp khi chép từ PDF. */
const SPACES = /[\s\p{Zs}]+/gu;
const SPACE_BEFORE_PUNCTUATION = /\s+([,.;:!?…)”’»])/gu;
const SPACE_AFTER_OPENING = /([(“‘«])\s+/gu;

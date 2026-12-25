import { readingLine, type ReadAlongText, type ReadingLine } from './readingText';
import { foldVietnamese } from './text';

// Thần chú tụng nhiều biến, như Chú Đại Bi tụng 3, 7 hay 21 biến (chỉ có ở bản web).

/** Các số biến để bác chọn. Sách còn ghi 49 và 108 biến. */
export const TURN_CHOICES = [1, 3, 7, 21] as const;

/** Nhiều nhất chừng này biến (sách ghi tới 108); số lớn hơn là dữ liệu lưu trong máy bị hỏng. */
export const MAX_TURNS = 108;

/** Ghi chú của sách về số biến, đã bỏ dấu: "(tuy theo thoi gian cho phep, tung 7, 21, 49 hoac 108 bien)". */
const TURN_NOTE = /\btung\b.*\d\s*bien\b/;

/**
 * Đoạn thần chú mà ngay bên dưới sách ghi tụng nhiều biến, như "(Tùy theo thời gian cho phép, tụng 7, 21, 49 hoặc 108
 * biến)": từ dòng [first] tới hết dòng [last]. Đó là các dòng liền trên ghi chú, tới tiêu đề hay tới câu phải niệm nhiều
 * lần như "Nam-mô Đại Bi hội thượng Phật, Bồ tát (3 lần)": câu đó chỉ niệm một lượt trước khi vào chú. Bài đã viết đủ số
 * biến ([withTurns]) thì đây là biến cuối. Bài không có ghi chú như vậy thì null.
 */
function turnBlockOf(lines: readonly ReadingLine[]): { first: number; last: number } | null {
  const note = lines.findIndex((line) => line.kind === 'NOTE' && TURN_NOTE.test(foldVietnamese(line.text)));
  let first = note;
  while (first > 0 && isMantraLine(lines[first - 1])) first--;
  return first < note ? { first, last: note - 1 } : null;
}

function isMantraLine(line: ReadingLine): boolean {
  return line.kind !== 'HEADING' && line.kind !== 'NOTE' && line.kind !== 'TURN' && line.repeat === 1;
}

/**
 * Lời bài khi tụng thần chú [turns] biến: viết lại đoạn thần chú đủ số biến, đầu mỗi biến có dòng "Biến 3/7", để chữ tự
 * chạy, đi từng câu hay tự cuộn mà tụng đều biết đang ở biến thứ mấy. Tụng một biến thì giữ nguyên lời như trong sách.
 */
export function withTurns(lines: readonly ReadingLine[], turns: number): readonly ReadingLine[] {
  const block = turns > 1 ? turnBlockOf(lines) : null;
  if (!block) return lines;
  const mantra = lines.slice(block.first, block.last + 1);
  const repeated: ReadingLine[] = [];
  for (let turn = 1; turn <= turns; turn++) {
    repeated.push(readingLine(`Biến\u00a0${turn}/${turns}`, 'TURN'), ...mantra);
  }
  return [...lines.slice(0, block.first), ...repeated, ...lines.slice(block.last + 1)];
}

/**
 * Thần chú của bài đang tụng, đã viết đủ số biến.
 *
 * @param headingLine dòng tiêu đề của phần có thần chú, như "6. THẦN CHÚ ĐẠI BI"; null khi phía trên không có tiêu đề
 * @param firstWord chữ đầu tiên của biến thứ nhất
 * @param words số chữ của một biến
 * @param turns số biến
 */
export interface Mantra {
  readonly headingLine: number | null;
  readonly firstWord: number;
  readonly words: number;
  readonly turns: number;
}

/** Thần chú tụng được nhiều biến của bài [reading]; null khi bài không có. */
export function mantraOf(reading: ReadAlongText): Mantra | null {
  const lines = reading.lines;
  const last = turnBlockOf(lines);
  if (!last) return null;
  const turns = Math.max(1, lines.filter((line) => line.kind === 'TURN').length);
  const words = reading.firstWordOf(last.last + 1) - reading.firstWordOf(last.first);
  let headingLine = last.first;
  while (headingLine >= 0 && lines[headingLine].kind !== 'HEADING') headingLine--;
  return {
    headingLine: headingLine >= 0 ? headingLine : null,
    firstWord: reading.firstWordOf(last.first) - (turns - 1) * words,
    words,
    turns,
  };
}

/**
 * Đổi số biến giữa chừng: chữ thứ [word] của bài đang có [mantra], khi tụng [turns] biến thì là chữ thứ mấy. Đang ở giữa
 * một biến thì vẫn ở đúng chữ đó của biến đó; biến đó không còn (bớt số biến) thì tụng nốt ở biến cuối. Vừa hết một biến
 * thì sang biến kế, hay đi tiếp bài nếu đã đủ số biến mới: tụng xong biến cuối mà chọn thêm là tụng tiếp luôn.
 */
export function movedWord(word: number, mantra: Mantra, turns: number): number {
  const { firstWord, words } = mantra;
  if (word < firstWord) return word;
  if (word > firstWord + words * mantra.turns) return word + words * (turns - mantra.turns);
  const inside = (word - firstWord) % words;
  const done = (word - firstWord - inside) / words;
  return firstWord + words * Math.min(done, inside > 0 ? turns - 1 : turns) + inside;
}

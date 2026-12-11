import { chantedWords, partTitles, withDefaultBells } from './chantText';
import type { ChantPace } from './pace';
import { chantSeconds, ReadAlongText, type ReadingLine } from './readingText';

// Bài tụng để chữ chạy theo, và độ dài bài để ước thời gian tụng (ChantLengths.kt bên Android).

/** Sách không ghi dấu chuông nào: trang tự thỉnh chuông theo cách tụng thường dùng (xem withDefaultBells). */
export function needsDefaultBells(lines: readonly ReadingLine[]): boolean {
  return lines.length > 0 && !lines.some((line) => line.bells > 0);
}

/**
 * Bài tụng kèm các chữ cần tụng để chữ chạy theo: tiêu đề, ghi chú và dấu chuông không tụng; câu có ghi chú "(3 lần)"
 * phải tụng đủ ba lần thì chữ mới sang câu sau. Sách không ghi dấu chuông thì tự đặt chỗ thỉnh chuông.
 */
export function chantReadAlong(lines: readonly ReadingLine[]): ReadAlongText {
  return new ReadAlongText(needsDefaultBells(lines) ? withDefaultBells(lines) : lines, chantedWords, true);
}

/**
 * Độ dài một bài tụng để ước thời gian tụng theo nhịp người tụng chọn (xem [chantSeconds]).
 *
 * @param words số chữ cần tụng, tính cả các câu phải lặp như "(3 lần)"
 * @param restBeats tổng số nhịp nghỉ thêm ở dấu câu, cuối dòng, sang phần
 * @param bellSeconds tổng số giây thỉnh chuông
 */
export interface ChantLength {
  readonly words: number;
  readonly restBeats: number;
  readonly bellSeconds: number;
}

/** Số phút tụng cả bài theo nhịp [pace]. */
export function chantMinutes(length: ChantLength, pace: ChantPace): number {
  return chantSeconds(length.words, length.restBeats, length.bellSeconds, pace) / 60;
}

/** Các dòng từ dòng [from] tới đầu đoạn kế thuộc phần [title] (null: phía trên chưa có tiêu đề nào). */
export interface PartSpan {
  readonly from: number;
  readonly title: string | null;
}

/**
 * Độ dài một bài tụng, và tên phần (quyển, phẩm…) của các dòng, gom theo từng đoạn dòng liền nhau cùng tên (gọn hơn
 * giữ từng dòng: bộ kinh dài có hàng nghìn dòng), để thẻ "Tụng tiếp" ghi đang tụng tới phần nào.
 */
export interface MeasuredChant {
  readonly length: ChantLength;
  readonly lineCount: number;
  readonly parts: readonly PartSpan[];
}

export function measureReading(reading: ReadAlongText): MeasuredChant {
  const titles = partTitles(reading.lines);
  const parts: PartSpan[] = [];
  titles.forEach((title, line) => {
    if (line === 0 || title !== titles[line - 1]) parts.push({ from: line, title });
  });
  return {
    length: { words: reading.wordCount, restBeats: reading.totalRestBeats, bellSeconds: reading.totalBellSeconds },
    lineCount: titles.length,
    parts,
  };
}

/** Tên phần chứa dòng [line] (chưa viết lại cho dễ đọc); null khi dòng nằm trước tiêu đề đầu tiên. */
export function partTitleAt(measured: MeasuredChant, line: number): string | null {
  const parts = measured.parts;
  let low = 0;
  let high = parts.length - 1;
  let found = -1;
  while (low <= high) {
    const middle = (low + high) >>> 1;
    if (parts[middle].from <= line) {
      found = middle;
      low = middle + 1;
    } else {
      high = middle - 1;
    }
  }
  return found >= 0 ? parts[found].title : null;
}

import { partLevel, type PartLevel } from './chantText';
import type { ChantPace } from './pace';
import type { ReadAlongText } from './readingText';

export type ContentsLevel =
  /** Một quyển. */
  | 'VOLUME'
  /** Một phẩm, một chương. */
  | 'CHAPTER'
  /** Một phần của bài không chia quyển, phẩm (như "Nguyện hương", "Khai kinh"). */
  | 'SECTION';

/**
 * Một mục trong mục lục bài tụng.
 *
 * @param line dòng đầu tiên của mục (dòng tiêu đề)
 * @param title tên mục, như "QUYỂN THỨ HAI · ĐẦU QUYỂN HAI"
 * @param words số chữ cần tụng từ mục này tới mục kế tiếp, tính cả các câu phải lặp như "(3 lần)"
 */
export interface ContentsEntry {
  readonly line: number;
  readonly title: string;
  readonly level: ContentsLevel;
  readonly words: number;
}

/**
 * Một khối tiêu đề liền nhau làm thành một mục của mục lục.
 *
 * @param partName tên quyển, phẩm trong khối (như "QUYỂN THỨ NHẤT"); null khi khối không có
 * @param names các tiêu đề của khối, đã bỏ tiêu đề lặp lại ở đầu mỗi quyển
 */
interface HeadingBlock {
  readonly line: number;
  readonly level: ContentsLevel;
  readonly partName: string | null;
  readonly names: readonly string[];
}

/**
 * Mục lục của bài tụng (ChantContents.kt bên Android). Bài có quyển, phẩm (chương) thì mỗi quyển, phẩm là một mục; bài
 * không chia quyển, phẩm thì mỗi tiêu đề là một mục. Các dòng tiêu đề liền nhau gộp thành một mục, bỏ những tiêu đề lặp
 * lại ở đầu mỗi quyển (như tên bộ kinh, chữ "HẾT"); tên mục là hai tiêu đề đầu của khối. Phần mở đầu in trước một quyển
 * mà mang đúng tên quyển của mục ngay sau thì gọi bằng tiêu đề cuối của khối, cho khỏi lẫn hai mục cùng tên. Mục không có
 * chữ nào để tụng thì bỏ. Phần có chữ tụng trước tiêu đề đầu tiên thành mục "Phần đầu".
 */
export function contentsOf(reading: ReadAlongText): ContentsEntry[] {
  const lines = reading.lines;
  const headings: number[] = [];
  lines.forEach((line, index) => {
    if (line.kind === 'HEADING') headings.push(index);
  });
  if (headings.length === 0) return [];
  const levels = new Map<number, PartLevel | null>(headings.map((line) => [line, partLevel(lines[line].text)]));
  const hasParts = [...levels.values()].some((level) => level != null);
  // Tiêu đề gặp từ ba lần trở lên là tên bộ kinh, chữ "HẾT"… in lại ở đầu, cuối mỗi quyển: không dùng làm tên mục.
  const counts = new Map<string, number>();
  for (const line of headings) {
    const key = lines[line].text.trim().toUpperCase();
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const repeated = new Set([...counts].filter(([, count]) => count >= 3).map(([key]) => key));

  // Các khối tiêu đề liền nhau.
  const blocks: number[][] = [];
  for (const line of headings) {
    const last = blocks[blocks.length - 1];
    if (last && last[last.length - 1] === line - 1) last.push(line);
    else blocks.push([line]);
  }

  const entries: HeadingBlock[] = [];
  for (const block of blocks) {
    const blockLevels = block.map((line) => levels.get(line)).filter((level) => level != null);
    let level: ContentsLevel;
    if (blockLevels.includes('VOLUME')) level = 'VOLUME';
    else if (blockLevels.includes('CHAPTER')) level = 'CHAPTER';
    else if (hasParts) continue;
    else level = 'SECTION';
    const names = block.map((line) => lines[line].text.trim());
    const kept = names.filter((name) => !repeated.has(name.toUpperCase()));
    const partLine = block.find((line) => levels.get(line) != null);
    entries.push({
      line: block[0],
      level,
      partName: partLine !== undefined ? lines[partLine].text.trim() : null,
      names: kept.length > 0 ? kept : names,
    });
  }
  if (entries.length === 0) return [];
  const starts = entries.map((entry) => entry.line);
  const result = entries
    .map((heading, index): ContentsEntry => {
      const end = starts[index + 1] ?? lines.length;
      const nextPart = entries[index + 1]?.partName;
      const beforeSamePart = heading.partName != null && heading.partName === nextPart;
      const title = beforeSamePart ? heading.names[heading.names.length - 1] : heading.names.slice(0, 2).join(' · ');
      return {
        line: heading.line,
        title,
        level: heading.level,
        words: reading.firstWordOf(end) - reading.firstWordOf(heading.line),
      };
    })
    .filter((entry) => entry.words > 0);
  const before = reading.firstWordOf(starts[0]);
  return before > 0 ? [{ line: 0, title: 'Phần đầu', level: 'SECTION', words: before }, ...result] : result;
}

/**
 * Dòng cuối của buổi tụng hôm nay khi tụng khoảng [minutes] phút theo nhịp [pace] từ dòng [fromLine]: dừng ở cuối một
 * mục gần đủ thời gian. Tụng hết mục đang dở nếu chỉ dài hơn quá nửa thời gian định tụng; không thì dừng ở cuối mục
 * trước đó nếu đã tụng được quá nửa thời gian; không có mục nào hợp thì dừng ở cuối câu vừa đủ thời gian.
 */
export function sessionEnd(
  reading: ReadAlongText,
  contents: readonly ContentsEntry[],
  fromLine: number,
  minutes: number,
  pace: ChantPace,
): number {
  const start = reading.firstWordOf(fromLine);
  const budget = minutes * 60;
  if (reading.pacedSeconds(start, reading.wordCount, pace) <= budget) return reading.lines.length - 1;
  // Chỗ bắt đầu các mục phía sau, tính theo số giây tụng từ chỗ bắt đầu buổi tụng.
  const boundaries = contents
    .map((entry) => entry.line)
    .filter((line) => line > fromLine)
    .map((line) => [line, reading.pacedSeconds(start, reading.firstWordOf(line), pace)] as const);
  const after = boundaries.find(([, seconds]) => seconds >= budget);
  const before = [...boundaries].reverse().find(([, seconds]) => seconds < budget);
  if (after && after[1] <= (budget * 3) / 2) return after[0] - 1;
  if (before && before[1] >= budget / 2) return before[0] - 1;
  return reading.lineOfWord(reading.wordAtSeconds(start, budget, pace));
}

/** Số phút tụng mục [entry] theo nhịp [pace]. */
export function minutesOf(reading: ReadAlongText, entry: ContentsEntry, pace: ChantPace): number {
  const start = reading.firstWordOf(entry.line);
  return reading.pacedSeconds(start, start + entry.words, pace) / 60;
}

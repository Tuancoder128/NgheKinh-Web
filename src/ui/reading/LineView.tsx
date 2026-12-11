import type { ComponentChildren } from 'preact';
import { memo } from 'preact/compat';
import { isWhitespace } from '../../domain/chars';
import type { LineMark, ReadingLine, ReadPosition, TextRange } from '../../domain/readingText';
import { Icon } from '../Icon';

const NO_BREAK_SPACE = ' ';

interface LineViewProps {
  line: ReadingLine;
  index: number;
  /** Dòng ngay trên cũng là tiêu đề. */
  afterHeading: boolean;
  /** Chỗ đang đọc nếu đây là dòng đang đọc; null với các dòng khác. */
  position: ReadPosition | null;
  /** Dòng đã đọc qua, nằm trên dòng đang đọc. */
  isRead: boolean;
  /** Chạm vào đoạn đánh dấu sửa được (như tên người khấn) thì mở bảng sửa. */
  markClickable: boolean;
}

/**
 * Một dòng của bài đọc (ReadingLineText bên Android). Khi chữ đang chạy, dòng đang đọc nằm trong một thẻ bo tròn hiện
 * dần ra; phần đã đọc đổi sang màu nhấn (không đổi độ đậm, để chữ không nhảy hàng), chữ đang tụng có ô bo tròn riêng;
 * dòng đã đọc qua thì mờ hẳn đi. Mỗi dòng chỉ nhận chỗ đang đọc khi chính nó là dòng đang đọc, nên chữ chạy sang chữ
 * mới thì chỉ dòng đó vẽ lại.
 */
export const LineView = memo(function LineView({
  line,
  index,
  afterHeading,
  position,
  isRead,
  markClickable,
}: LineViewProps) {
  const classes = ['rl-line', `rl-line--${line.kind.toLowerCase().replace('_', '-')}`];
  if (position) classes.push('rl-line--current');
  if (isRead) classes.push('rl-line--read');
  if (afterHeading && line.kind === 'HEADING') classes.push('rl-line--after-heading');
  return (
    <div class={classes.join(' ')} data-line={index}>
      <p class="rl-text">
        {line.kind === 'LIST_ITEM' && (
          <span class="rl-dash" aria-hidden="true">
            {`–${NO_BREAK_SPACE}${NO_BREAK_SPACE}`}
          </span>
        )}
        {lineContent(line, position, isRead, markClickable)}
      </p>
    </div>
  );
});

/** Một đoạn chữ cùng kiểu trong dòng. */
interface Run {
  readonly start: number;
  readonly end: number;
  readonly mark: LineMark | null;
  readonly note: boolean;
  readonly read: boolean;
}

/**
 * Chữ của dòng, chia thành các đoạn cùng kiểu: chỗ đã điền và lời nhắc tự nói (nền màu), ghi chú trong ngoặc (nghiêng,
 * nhỏ), phần đã đọc (màu nhấn), chữ đang tụng (ô bo tròn). Chữ cuối dòng dính liền với "Lần 2/3" và hình chuông, để
 * chuông không bị rớt xuống đứng một mình ở hàng dưới.
 */
function lineContent(
  line: ReadingLine,
  position: ReadPosition | null,
  isRead: boolean,
  markClickable: boolean,
): ComponentChildren {
  const text = noBreakInNotes(line.text, line.notes);
  const length = text.length;
  const readChars = position && position.readChars > 0 ? Math.min(position.readChars, length) : 0;
  // Chữ đang tụng (chữ cuối của phần đã đọc), để tô ô sáng riêng.
  const wordStart =
    position && readChars > 0 && position.currentWordStart >= 0 ? Math.min(position.currentWordStart, length) : -1;
  // Câu phải tụng nhiều lần, như "(3 lần)": đang tụng lần thứ mấy, như lần chuỗi hạt.
  const roundLabel = position && position.rounds > 1 ? `Lần${NO_BREAK_SPACE}${position.round}/${position.rounds}` : null;
  const hasTail = line.bells > 0 || roundLabel != null;
  const tailStart = hasTail ? lastWordStart(text) : length;

  const cuts = new Set([0, length, readChars, tailStart]);
  if (wordStart >= 0) cuts.add(wordStart);
  for (const mark of line.marks) cuts.add(mark.start).add(mark.end);
  for (const note of line.notes) cuts.add(note.start).add(note.end);
  const points = [...cuts].filter((point) => point >= 0 && point <= length).sort((a, b) => a - b);
  const runs: Run[] = [];
  for (let i = 0; i + 1 < points.length; i++) {
    const start = points[i];
    const end = points[i + 1];
    if (end <= start) continue;
    runs.push({
      start,
      end,
      mark: line.marks.find((mark) => start >= mark.start && start < mark.end) ?? null,
      note: line.notes.some((note) => start >= note.start && start < note.end),
      read: start < readChars,
    });
  }

  const startedMarks = new Set<LineMark>();
  const runNode = (run: Run): ComponentChildren => {
    const content = text.slice(run.start, run.end);
    const names: string[] = [];
    if (run.note) names.push('rl-note');
    const mark = run.mark;
    const clickable = mark != null && markClickable && mark.editable;
    if (mark) {
      names.push('rl-mark', mark.prompt ? 'rl-mark--prompt' : 'rl-mark--filled');
      if (isRead) names.push('rl-mark--read');
      if (clickable) names.push('rl-mark--editable');
    }
    if (run.read) names.push('rl-read');
    if (names.length === 0) return content;
    // Chỗ sửa được: chỉ đoạn đầu của mỗi chỗ nhận phím Tab, để mỗi chỗ chỉ dừng một lần.
    const first = clickable && !startedMarks.has(mark);
    if (clickable) startedMarks.add(mark);
    return (
      <span
        key={run.start}
        class={names.join(' ')}
        data-mark={clickable ? mark.key : undefined}
        role={first ? 'button' : undefined}
        tabIndex={first ? 0 : undefined}
      >
        {content}
      </span>
    );
  };

  /** Các đoạn trong [from, to), gói chữ đang tụng vào ô sáng nếu chữ đó nằm trong khoảng này. */
  const range = (from: number, to: number): ComponentChildren[] => {
    const inside = runs.filter((run) => run.start >= from && run.end <= to);
    if (wordStart < from || wordStart >= readChars || readChars > to) return inside.map(runNode);
    return [
      ...inside.filter((run) => run.end <= wordStart).map(runNode),
      <span key="word" class="rl-word">
        {inside.filter((run) => run.start >= wordStart && run.end <= readChars).map(runNode)}
      </span>,
      ...inside.filter((run) => run.start >= readChars).map(runNode),
    ];
  };

  if (!hasTail) return range(0, length);
  return [
    ...range(0, tailStart),
    <span key="tail" class="rl-tail">
      {range(tailStart, length)}
      {roundLabel && (
        <>
          {NO_BREAK_SPACE}
          <span class="rl-round">{roundLabel}</span>
        </>
      )}
      {line.bells > 0 && (
        <>
          {NO_BREAK_SPACE}
          <span class="rl-bells" role="img" aria-label={line.bells === 1 ? 'thỉnh một tiếng chuông' : `thỉnh ${line.bells} tiếng chuông`}>
            {Array.from({ length: line.bells }, (_, bell) => (
              <Icon key={bell} name="notificationsNone" class="rl-bell" />
            ))}
          </span>
        </>
      )}
    </span>,
  ];
}

/** Ghi chú như "(3 lần)" không bị ngắt xuống hai hàng: khoảng trắng trong ghi chú thành khoảng trắng không ngắt. */
function noBreakInNotes(text: string, notes: readonly TextRange[]): string {
  if (notes.length === 0) return text;
  let result = '';
  for (let i = 0; i < text.length; i++) {
    const inNote = text[i] === ' ' && notes.some((note) => i >= note.start && i < note.end);
    result += inNote ? NO_BREAK_SPACE : text[i];
  }
  return result;
}

/** Vị trí đầu chữ cuối cùng của dòng (sau khoảng trắng cuối). */
function lastWordStart(text: string): number {
  let i = text.length;
  while (i > 0 && !isWhitespace(text[i - 1])) i--;
  return i;
}

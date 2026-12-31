import { isLetterOrDigit, isWhitespace } from './chars';
import { PACE_SPEEDS, type ChantPace } from './pace';

// Bài đọc (văn khấn, bài tụng) đã chia dòng, và các chữ cần đọc để chữ chạy theo (ReadingText.kt, ReadAlong.kt bên
// Android). Vị trí trong dòng tính theo ký tự UTF-16 của [ReadingLine.text]; đoạn [start, end) không gồm [end].

/** Kiểu hiển thị một dòng của bài đọc. */
export type ReadingLineKind =
  /** Tiêu đề một phần của bài tụng, như "1. Nguyện hương": căn giữa, chữ đậm; không đọc thành tiếng. */
  | 'HEADING'
  /** Câu niệm "Nam mô…": căn giữa, nổi bật. */
  | 'INVOCATION'
  /** Ghi chú trong ngoặc như "(3 lạy)": căn giữa, chữ nghiêng nhỏ hơn; không đọc thành tiếng. */
  | 'NOTE'
  /** "Biến 3/7" ở đầu mỗi biến thần chú, do trang thêm vào (xem withTurns); không đọc thành tiếng. */
  | 'TURN'
  /** Một ý liệt kê; dấu gạch đầu dòng do giao diện vẽ. */
  | 'LIST_ITEM'
  | 'BODY';

/** Một đoạn chữ trong dòng: từ ký tự [start] tới trước ký tự [end]. */
export interface TextRange {
  readonly start: number;
  readonly end: number;
}

/**
 * Một đoạn được đánh dấu trong dòng: chỗ đã điền thông tin, hay lời nhắc người đọc tự nói ([prompt]), như "tự xưng họ
 * tên mình". [key] cho biết là chỗ nào; [editable] thì chạm vào là mở bảng ghi đúng chỗ đó (như tên người khấn), không
 * thì chỉ tô màu (như ngày âm lịch tự điền).
 */
export interface LineMark extends TextRange {
  readonly prompt: boolean;
  readonly key: string;
  readonly editable: boolean;
}

/**
 * Một dòng của bài đọc.
 *
 * @param bells số tiếng chuông ở cuối dòng (dấu "O" trong sách kinh)
 * @param notes các đoạn ghi chú nằm trong dòng như "(3 lần)": chữ nhỏ, nhạt hơn và không đọc thành tiếng
 * @param repeat số lần tụng câu này theo ghi chú như "(3 lần)"; 1 khi không ghi
 * @param marks các đoạn được đánh dấu trong dòng, như chỗ đã điền tên người khấn vào văn khấn
 */
export interface ReadingLine {
  readonly text: string;
  readonly kind: ReadingLineKind;
  readonly bells: number;
  readonly notes: readonly TextRange[];
  readonly repeat: number;
  readonly marks: readonly LineMark[];
}

const EMPTY: readonly never[] = [];

export function readingLine(
  text: string,
  kind: ReadingLineKind,
  extra: Partial<Omit<ReadingLine, 'text' | 'kind'>> = {},
): ReadingLine {
  return {
    text,
    kind,
    bells: extra.bells ?? 0,
    notes: extra.notes ?? EMPTY,
    repeat: extra.repeat ?? 1,
    marks: extra.marks ?? EMPTY,
  };
}

/**
 * Dòng đang đọc và số ký tự đầu dòng đã đọc xong (tính trên [ReadingLine.text]).
 *
 * @param round đang tụng lần thứ mấy (từ 1) của câu phải tụng [rounds] lần, như câu có ghi chú "(3 lần)"
 * @param currentWordStart vị trí ký tự đầu của chữ đang tụng (chữ cuối trong phần đã đọc); -1 khi chưa đọc chữ nào của
 *   dòng, như khi đi từng câu thì cả dòng sáng mà không tô từng chữ
 */
export interface ReadPosition {
  readonly line: number;
  readonly readChars: number;
  readonly round: number;
  readonly rounds: number;
  readonly currentWordStart: number;
}

/** Giữa hai tiếng chuông liền nhau ("OOO" là ba tiếng), tính bằng giây. */
export const BELL_GAP_SECONDS = 1.6;

/** Sau tiếng chuông cuối, chờ chuông ngân bớt rồi mới tụng tiếp (giây); chuông vẫn ngân nhỏ dần dưới câu sau. */
export const BELL_RING_SECONDS = 3;

/** Thời gian thỉnh [bells] tiếng chuông liền nhau, gồm cả lúc chờ chuông ngân sau tiếng cuối (giây). */
export function bellSeconds(bells: number): number {
  return bells <= 0 ? 0 : (bells - 1) * BELL_GAP_SECONDS + BELL_RING_SECONDS;
}

/**
 * Thời gian (giây) chữ tự chạy qua [words] chữ theo nhịp [pace]: mỗi chữ một nhịp, cộng [restBeats] nhịp nghỉ thêm ở
 * dấu câu, cuối dòng, sang phần (nhân với hệ số nghỉ lấy hơi của nhịp đó), cộng [bells] giây thỉnh chuông nếu bật
 * chuông. Dùng để ước thời gian tụng, khớp đúng với khi chữ tự chạy.
 */
export function chantSeconds(words: number, restBeats: number, bells: number, pace: ChantPace): number {
  const speed = PACE_SPEEDS[pace.speed];
  return (words + restBeats * speed.breath) / speed.wordsPerSecond + (pace.bell ? bells : 0);
}

/** Một chữ (âm tiết) trong dòng: từ ký tự [start] tới trước ký tự [end]. */
export type SpokenWord = TextRange;

/**
 * Các chữ (âm tiết) của [text] theo thứ tự: chuỗi chữ cái, chữ số liền nhau; dấu câu và chỗ để trống như "….." không
 * tính.
 */
export function spokenWords(text: string, length = text.length): SpokenWord[] {
  const words: SpokenWord[] = [];
  let start = -1;
  for (let i = 0; i <= length; i++) {
    const inWord = i < length && isLetterOrDigit(text[i]);
    if (inWord && start < 0) {
      start = i;
    } else if (!inWord && start >= 0) {
      words.push({ start, end: i });
      start = -1;
    }
  }
  return words;
}

/** Số chữ (âm tiết) của [text]. */
export function countWords(text: string): number {
  let count = 0;
  let inWord = false;
  for (let i = 0; i < text.length; i++) {
    const letter = isLetterOrDigit(text[i]);
    if (letter && !inWord) count++;
    inWord = letter;
  }
  return count;
}

/**
 * Bài đã chia dòng, kèm các chữ cần đọc thành tiếng của từng dòng để chữ chạy theo (ReadAlongText bên Android).
 *
 * @param expandRepeats câu có ghi chú lặp như "(3 lần)" được tính đủ số lần: chữ chỉ sang câu sau khi đã tụng đủ.
 */
export class ReadAlongText {
  readonly lines: readonly ReadingLine[];
  /** Số chữ cần đọc của cả bài; câu lặp thì chữ của câu được tính đủ số lần. */
  readonly wordCount: number;
  private readonly expandRepeats: boolean;
  /** Dòng, vị trí đầu và cuối (trong dòng) của từng chữ cần đọc. */
  private readonly wordLine: Int32Array;
  private readonly wordStart: Int32Array;
  private readonly wordEnd: Int32Array;
  /** Lần tụng thứ mấy (từ 1) của câu chứa từng chữ. */
  private readonly rounds: Int32Array;
  /** Chữ đầu tiên cần đọc từ mỗi dòng trở đi; phần tử cuối là tổng số chữ. */
  private readonly lineStarts: Int32Array;
  /** Số nhịp nghỉ thêm cộng dồn của các chữ trước chữ thứ i; phần tử cuối là của cả bài. */
  private readonly restBeatsBefore: Float64Array;
  /** Số giây thỉnh chuông cộng dồn của các chữ trước chữ thứ i; phần tử cuối là của cả bài. */
  private readonly bellSecondsBefore: Float64Array;

  constructor(
    lines: readonly ReadingLine[],
    spokenWordsOf: (line: ReadingLine) => SpokenWord[],
    expandRepeats = false,
  ) {
    this.lines = lines;
    this.expandRepeats = expandRepeats;
    const spoken = lines.map(spokenWordsOf);
    let count = 0;
    spoken.forEach((words, line) => (count += words.length * this.roundsOf(line)));
    this.wordCount = count;
    this.wordLine = new Int32Array(count);
    this.wordStart = new Int32Array(count);
    this.wordEnd = new Int32Array(count);
    this.rounds = new Int32Array(count);
    let index = 0;
    spoken.forEach((words, line) => {
      const rounds = this.roundsOf(line);
      for (let round = 1; round <= rounds; round++) {
        for (const word of words) {
          this.wordLine[index] = line;
          this.wordStart[index] = word.start;
          this.wordEnd[index] = word.end;
          this.rounds[index] = round;
          index++;
        }
      }
    });

    this.lineStarts = new Int32Array(lines.length + 1);
    let word = count;
    for (let line = lines.length; line >= 0; line--) {
      while (word > 0 && this.wordLine[word - 1] >= line) word--;
      this.lineStarts[line] = word;
    }

    // Tính ngay khi dựng bài: để tới lúc cần (thanh tiến độ, mục lục) mới tính thì bộ kinh dài giật một nhịp.
    this.restBeatsBefore = new Float64Array(count + 1);
    this.bellSecondsBefore = new Float64Array(count + 1);
    for (let i = 0; i < count; i++) {
      this.restBeatsBefore[i + 1] = this.restBeatsBefore[i] + this.restBeatsAfter(i);
      this.bellSecondsBefore[i + 1] = this.bellSecondsBefore[i] + bellSeconds(this.bellsAfter(i));
    }
  }

  /** Dòng chứa chữ thứ [index]. */
  lineOfWord(index: number): number {
    return this.wordLine[Math.min(Math.max(index, 0), this.wordCount - 1)];
  }

  /** Đang đọc dòng chứa chữ kế tiếp; đọc hết bài thì cả dòng cuối coi như đã đọc. */
  positionOf(cursor: number): ReadPosition | null {
    const count = this.wordCount;
    if (count === 0) return null;
    if (cursor >= count) {
      const line = this.wordLine[count - 1];
      return {
        line,
        readChars: Number.MAX_SAFE_INTEGER,
        round: this.rounds[count - 1],
        rounds: this.roundsOf(line),
        currentWordStart: -1,
      };
    }
    const index = Math.max(cursor, 0);
    const line = this.wordLine[index];
    // Chữ ngay trước, cùng dòng và cùng lần tụng: đầu dòng tới hết chữ đó đã đọc xong, và đó là chữ đang tụng.
    const previous = index - 1 >= 0 && this.sameSegment(index - 1, index) ? index - 1 : -1;
    return {
      line,
      readChars: previous >= 0 ? this.wordEnd[previous] : 0,
      round: this.rounds[index],
      rounds: this.roundsOf(line),
      currentWordStart: previous >= 0 ? this.wordStart[previous] : -1,
    };
  }

  /**
   * Chỗ đang đọc khi đang tụng chữ thứ [index] (chữ tự chạy): dòng của chữ đó, đã đọc tới hết chữ đó, và đó là chữ
   * đang tụng. Khác [positionOf] ở chữ cuối câu: dòng vẫn đứng ở câu đó, chữ cuối cũng sáng, chưa nhảy sang câu sau.
   */
  positionOfWord(index: number): ReadPosition | null {
    if (index < 0 || index >= this.wordCount) return null;
    const line = this.wordLine[index];
    return {
      line,
      readChars: this.wordEnd[index],
      round: this.rounds[index],
      rounds: this.roundsOf(line),
      currentWordStart: this.wordStart[index],
    };
  }

  /** Hai chữ cùng một câu: cùng dòng, cùng lần tụng (câu "(3 lần)" có ba câu). */
  private sameSegment(a: number, b: number): boolean {
    return this.wordLine[a] === this.wordLine[b] && this.rounds[a] === this.rounds[b];
  }

  /** Chữ đầu tiên của câu (một dòng ở một lần tụng) chứa chữ thứ [index]; hết bài thì là tổng số chữ. */
  segmentStart(index: number): number {
    if (index >= this.wordCount) return this.wordCount;
    let start = Math.max(index, 0);
    while (start > 0 && this.sameSegment(start - 1, start)) start--;
    return start;
  }

  /** Chữ đầu tiên của câu kế sau câu chứa chữ thứ [index]; hết bài thì là tổng số chữ. */
  nextSegmentStart(index: number): number {
    if (index >= this.wordCount) return this.wordCount;
    let next = Math.max(index, 0) + 1;
    while (next < this.wordCount && this.sameSegment(next - 1, next)) next++;
    return next;
  }

  /** Chữ đầu tiên của câu ngay trước câu chứa chữ thứ [index] (đã hết bài thì là câu cuối); đầu bài thì 0. */
  previousSegmentStart(index: number): number {
    const current = this.segmentStart(index);
    return current <= 0 ? 0 : this.segmentStart(current - 1);
  }

  /** Chữ đầu tiên cần đọc từ dòng [line] trở đi (dòng tiêu đề, ghi chú không có chữ nào để đọc). */
  firstWordOf(line: number): number {
    return this.lineStarts[Math.min(Math.max(line, 0), this.lines.length)];
  }

  /**
   * Chữ thứ [word] của [before] (cùng bài, chỉ khác lời điền vào chỗ trống) ở bài này là chữ thứ mấy: cùng dòng, cùng
   * thứ tự trong dòng; dòng đó nay ngắn hơn thì là chữ cuối dòng.
   */
  sameWordAs(before: ReadAlongText, word: number): number {
    if (word >= before.wordCount) return this.wordCount;
    const line = before.lineOfWord(word);
    const first = this.firstWordOf(line);
    const last = this.firstWordOf(line + 1) - 1;
    return Math.max(first, Math.min(first + word - before.firstWordOf(line), last));
  }

  /**
   * Thời gian dành cho chữ thứ [index] khi chữ tự chạy theo nhịp, tính bằng số nhịp: 1 nhịp cho mỗi chữ; sau dấu phẩy
   * nghỉ thêm nửa nhịp; hết câu, hết dòng hay hết một lần tụng thì nghỉ thêm một nhịp; sang phần mới (qua dòng tiêu
   * đề) hay sang biến kế (qua dòng "Biến 3/7") thì nghỉ thêm hai nhịp. Phần nghỉ thêm nhân với [breath]: nhịp chậm thì
   * nghỉ lấy hơi lâu hơn.
   */
  beatsAfter(index: number, breath = 1): number {
    return 1 + this.restBeatsAfter(index) * breath;
  }

  /** Số nhịp nghỉ thêm ngay sau chữ thứ [index] (ngoài một nhịp của chính chữ đó). */
  private restBeatsAfter(index: number): number {
    if (index < 0 || index >= this.wordCount) return 0;
    const line = this.wordLine[index];
    const nextLine = index + 1 < this.wordCount ? this.wordLine[index + 1] : -1;
    // Ký tự đầu tiên sau chữ, bỏ khoảng trắng.
    const text = this.lines[line].text;
    let i = this.wordEnd[index];
    while (i < text.length && isWhitespace(text[i])) i++;
    const after = text[i];
    if (nextLine > line + 1) {
      for (let between = line + 1; between < nextLine; between++) {
        const kind = this.lines[between].kind;
        if (kind === 'HEADING' || kind === 'TURN') return 2;
      }
    }
    if (nextLine !== line || this.rounds[index + 1] !== this.rounds[index]) return 1;
    if (after !== undefined && '.!?…'.includes(after)) return 1;
    if (after !== undefined && ',;:'.includes(after)) return 0.5;
    return 0;
  }

  /** Tổng số nhịp nghỉ thêm của cả bài, để ước thời gian tụng mà không phải giữ cả bài (xem [chantSeconds]). */
  get totalRestBeats(): number {
    return this.restBeatsBefore[this.wordCount];
  }

  /** Tổng số giây thỉnh chuông của cả bài. */
  get totalBellSeconds(): number {
    return this.bellSecondsBefore[this.wordCount];
  }

  /** Thời gian (giây) chữ tự chạy từ chữ thứ [from] tới trước chữ thứ [to] theo nhịp [pace]. */
  pacedSeconds(from: number, to: number, pace: ChantPace): number {
    const start = Math.min(Math.max(from, 0), this.wordCount);
    const end = Math.min(Math.max(to, start), this.wordCount);
    return chantSeconds(
      end - start,
      this.restBeatsBefore[end] - this.restBeatsBefore[start],
      this.bellSecondsBefore[end] - this.bellSecondsBefore[start],
      pace,
    );
  }

  /** Chữ đầu tiên mà tụng từ chữ thứ [from] tới hết chữ đó thì đủ [seconds] giây theo nhịp [pace]; không tới thì chữ cuối. */
  wordAtSeconds(from: number, seconds: number, pace: ChantPace): number {
    let low = Math.min(Math.max(from, 0), this.wordCount);
    let high = this.wordCount;
    while (low < high) {
      const middle = (low + high) >>> 1;
      if (this.pacedSeconds(from, middle + 1, pace) >= seconds) high = middle;
      else low = middle + 1;
    }
    return Math.min(low, this.wordCount - 1);
  }

  /** Số tiếng chuông thỉnh ngay sau chữ thứ [index]: chữ cuối của dòng có dấu chuông, ở lần tụng cuối. */
  bellsAfter(index: number): number {
    if (index < 0 || index >= this.wordCount) return 0;
    const line = this.wordLine[index];
    const next = index + 1 < this.wordCount ? this.wordLine[index + 1] : -1;
    return next !== line ? this.lines[line].bells : 0;
  }

  private roundsOf(line: number): number {
    return this.expandRepeats ? Math.max(this.lines[line].repeat, 1) : 1;
  }
}

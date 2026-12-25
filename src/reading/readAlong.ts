import { signal } from '@preact/signals';
import { PACE_SPEEDS, type ChantPace } from '../domain/pace';
import { BELL_GAP_SECONDS, BELL_RING_SECONDS, type ReadAlongText, type ReadPosition } from '../domain/readingText';
import * as player from '../player/engine';
import { ringBell } from './bell';

// Cho chữ chạy trong bài đọc (ReadAlongSession.kt bên Android), dùng chung cho văn khấn và bài tụng.

/** Các dòng đang thấy trên màn hình, từ [first] tới [last]. */
export interface LineRange {
  readonly first: number;
  readonly last: number;
}

export interface FollowState {
  /** Chữ đang tự chạy theo nhịp (kể cả lúc đếm ngược trước khi chạy). */
  readonly pacing: boolean;
  /** Người tụng đang tự đi từng câu bằng nút "Câu tiếp". */
  readonly stepping: boolean;
  /** Số chữ đã đọc tới. */
  readonly cursor: number;
  /** Đếm ngược trước khi chữ tự chạy (3, 2, 1); null khi không đếm. */
  readonly countdown: number | null;
  /** Vừa nhảy sang chỗ khác: chỗ cũ để quay lại được trong ít giây; null khi không có. */
  readonly undoCursor: number | null;
  /** Chữ đang tụng khi chữ tự chạy (là chữ cursor - 1 nếu không chạm sang dòng khác); -1 khi không tự chạy. */
  readonly pacedWord: number;
}

const INITIAL_FOLLOW: FollowState = {
  pacing: false,
  stepping: false,
  cursor: 0,
  countdown: null,
  undoCursor: null,
  pacedWord: -1,
};

/** Trạng thái chữ chạy để hiện trên màn hình đọc. */
export interface ReadAlongUiState {
  readonly pacing: boolean;
  readonly stepping: boolean;
  readonly countdown: number | null;
  /** Vừa nhảy sang chỗ khác, còn quay lại chỗ cũ được. */
  readonly canUndoJump: boolean;
  /** Chỗ đang đọc; null khi chữ chưa chạy lần nào. */
  readonly position: ReadPosition | null;
  /** Đã đọc hết bài. */
  readonly finished: boolean;
}

/** Trạng thái chữ chạy của bài [text]; bài null (đang tải) thì chưa có chỗ đang đọc. */
export function readAlongState(text: ReadAlongText | null, follow: FollowState): ReadAlongUiState {
  const started = follow.pacing || follow.stepping || follow.cursor > 0;
  // Chữ đang tự chạy: sáng tới hết chữ đang tụng, kể cả chữ cuối câu (theo con trỏ thì lúc tụng chữ cuối câu, dòng
  // đã nhảy sang câu sau). Vừa chạm sang dòng khác thì theo con trỏ: dòng mới sáng, chưa đọc chữ nào.
  const pacedWord =
    follow.pacing && follow.pacedWord >= 0 && follow.pacedWord === follow.cursor - 1 ? follow.pacedWord : null;
  let position: ReadPosition | null = null;
  if (text && started) {
    position = (pacedWord != null ? text.positionOfWord(pacedWord) : null) ?? text.positionOf(follow.cursor);
  }
  return {
    pacing: follow.pacing,
    stepping: follow.stepping,
    countdown: follow.countdown,
    canUndoJump: follow.undoCursor != null,
    position,
    finished: text != null && text.wordCount > 0 && follow.cursor >= text.wordCount,
  };
}

/** Việc chạy nền có thể huỷ: lúc huỷ, mọi lần chờ đang dở kết thúc ngay. */
class Job {
  cancelled = false;
  private readonly waiting = new Map<number, (completed: boolean) => void>();

  /** Chờ [ms] mili giây; true khi chờ đủ, false khi việc bị huỷ giữa chừng. */
  sleep(ms: number): Promise<boolean> {
    if (this.cancelled) return Promise.resolve(false);
    return new Promise((resolve) => {
      const timer = window.setTimeout(() => {
        this.waiting.delete(timer);
        resolve(!this.cancelled);
      }, ms);
      this.waiting.set(timer, resolve);
    });
  }

  cancel(): void {
    this.cancelled = true;
    for (const [timer, resolve] of this.waiting) {
      window.clearTimeout(timer);
      resolve(false);
    }
    this.waiting.clear();
  }
}

/** Đếm ngược 3, 2, 1 trước khi chữ tự chạy, mỗi số một giây. */
const COUNTDOWN = 3;
const COUNTDOWN_STEP_MS = 1000;
/**
 * Còn quay lại chỗ cũ được trong chừng này sau khi nhảy sang chỗ khác (bên Android: 6 giây, người lớn tuổi không kịp
 * đọc rồi bấm).
 */
const UNDO_MS = 15_000;
/** Lâu chừng này không bấm "Câu tiếp" thì thôi đi từng câu. */
const STEP_IDLE_MS = 10 * 60_000;

/**
 * Cho chữ chạy trong bài, theo một trong hai cách: chữ tự chạy theo nhịp (không cần mạng) kèm tiếng chuông, hoặc người
 * tụng tự đi từng câu bằng nút "Câu tiếp" theo sức mình.
 *
 * @param text bài đang mở; null khi còn đang tải
 */
export class ReadAlongSession {
  readonly state = signal<FollowState>(INITIAL_FOLLOW);
  private job: Job | null = null;
  private readonly extraJobs = new Set<Job>();
  private undoTimer: number | undefined;
  private stepIdleTimer: number | undefined;
  /** Chữ tự chạy tới chữ này thì dừng, sau khi thỉnh xong chuông của câu trước đó; null khi không hẹn dừng. */
  private stopAtCursor: number | null = null;
  /** Chữ đang tự chạy thì màn hình bị khuất nên đã dừng: màn hình hiện lại thì tụng tiếp ([resumeAfterHidden]). */
  private pausedWhileHidden = false;

  constructor(private readonly text: () => ReadAlongText | null) {}

  private update(change: Partial<FollowState>): void {
    this.state.value = { ...this.state.peek(), ...change };
  }

  /**
   * Cho chữ tự chạy theo nhịp: từ đầu câu đang dừng, hay từ dòng đầu màn hình nếu đã cuộn đi chỗ khác; đã chạy hết bài
   * thì chạy lại từ đầu. Trước khi chạy, thỉnh một tiếng chuông và đếm ngược 3, 2, 1 để người tụng kịp đặt máy, chắp
   * tay. Hết dòng có dấu chuông thì thỉnh chuông, chờ chuông ngân rồi mới chạy tiếp. [pace] được đọc lại ở từng chữ,
   * nên đổi nhanh chậm hay tắt chuông là có hiệu lực ngay.
   */
  startPacing(visibleLines: LineRange | null, pace: () => ChantPace): void {
    const text = this.text();
    if (!text || this.job) return;
    // Đang phát kinh thì tạm dừng, để chỉ nghe tiếng chuông theo chữ.
    player.pause();
    this.stopAtCursor = null;
    this.pausedWhileHidden = false;
    window.clearTimeout(this.stepIdleTimer);
    const current = this.state.peek();
    const start = current.stepping
      ? Math.min(current.cursor, text.wordCount - 1)
      : this.startCursor(text, current.cursor, visibleLines);
    this.update({ pacing: true, stepping: false, cursor: text.segmentStart(start) });
    const job = new Job();
    this.job = job;
    void this.runPacing(job, pace).finally(() => this.endJob(job));
  }

  private async runPacing(job: Job, pace: () => ChantPace): Promise<void> {
    if (pace().bell) ringBell();
    for (let count = COUNTDOWN; count >= 1; count--) {
      this.update({ countdown: count });
      if (!(await job.sleep(COUNTDOWN_STEP_MS))) return;
    }
    this.update({ countdown: null });
    for (;;) {
      // Lời bài đọc lại ở từng chữ: đang tụng mà đổi số biến thần chú thì bài dài ra hay ngắn lại ([moveWords]).
      const text = this.text();
      const index = this.state.peek().cursor;
      if (!text || index >= text.wordCount) break;
      const settings = pace();
      const speed = PACE_SPEEDS[settings.speed];
      this.update({ cursor: index + 1, pacedWord: index });
      if (!(await job.sleep((text.beatsAfter(index, speed.breath) * 1000) / speed.wordsPerSecond))) return;
      // Người tụng chạm sang dòng khác trong lúc chờ thì thôi, không thỉnh chuông của dòng cũ.
      const bells = this.state.peek().cursor === index + 1 ? text.bellsAfter(index) : 0;
      if (settings.bell && bells > 0) {
        for (let ring = 0; ring < bells; ring++) {
          ringBell();
          const wait = ring < bells - 1 ? BELL_GAP_SECONDS : BELL_RING_SECONDS;
          if (!(await job.sleep(wait * 1000))) return;
        }
      }
      if (this.state.peek().cursor === this.stopAtCursor) break;
    }
  }

  /** Việc tự chạy [job] đã xong hay bị huỷ: thôi tự chạy (nếu chưa có lần chạy mới thay chỗ). */
  private endJob(job: Job): void {
    if (this.job !== job) return;
    this.job = null;
    this.update({ pacing: false, countdown: null, pacedWord: -1 });
  }

  /** Thôi cho chữ tự chạy. */
  stop(): void {
    const job = this.job;
    if (!job) return;
    job.cancel();
    this.endJob(job);
  }

  /**
   * Màn hình đọc bị khuất (chuyển sang thẻ khác, tắt màn hình, có cuộc gọi): chữ đang tự chạy, kể cả lúc đếm ngược, thì
   * dừng ngay và thôi thỉnh chuông, chờ mở lại mới tụng tiếp ([resumeAfterHidden]). Đã tới cuối buổi tụng hôm nay thì
   * chỉ dừng, mở lại không chạy sang phần ngày mai.
   */
  pauseWhileHidden(): void {
    if (!this.job) return;
    this.pausedWhileHidden = this.stopAtCursor == null;
    this.stop();
  }

  /**
   * Mở lại sau khi màn hình đọc bị khuất, chữ đã dừng vì bị khuất. [onTop]: màn hình này đang hiện trên cùng thì tụng
   * tiếp từ đầu câu đang dở, có thỉnh chuông và đếm ngược 3, 2, 1 như khi bấm "Tự chạy"; màn hình khác đang che lên
   * thì chữ đứng ở câu đó, bấm "Tự chạy" là tụng tiếp.
   */
  resumeAfterHidden(onTop: boolean, pace: () => ChantPace): void {
    if (!this.pausedWhileHidden) return;
    this.pausedWhileHidden = false;
    if (onTop) this.startPacing(null, pace);
  }

  /**
   * Người tụng bấm "Câu tiếp": có câu đang sáng (đang đi từng câu, hay vừa bấm "Dừng") thì sang câu kế; chưa có câu nào
   * sáng, hay đã cuộn đi chỗ khác, thì câu sẽ tụng (dòng đầu màn hình) sáng lên trước. Đi qua dòng có dấu chuông thì
   * thỉnh chuông (nếu bật chuông), không phải chờ chuông ngân mới bấm tiếp được. Câu "(3 lần)" phải bấm đủ ba lần.
   */
  step(visibleLines: LineRange | null, pace: ChantPace): void {
    const text = this.text();
    if (!text || text.wordCount === 0) return;
    const current = this.state.peek();
    const start = this.startCursor(text, current.cursor, visibleLines);
    // Câu đang sáng là câu vừa tụng: trước đây bấm "Dừng" rồi "Câu tiếp" thì chỉ sáng lại đúng câu đó, như nút hỏng.
    const lit = current.stepping || (current.cursor > 0 && start === current.cursor);
    if (!lit) {
      this.stepFrom(text, start);
      return;
    }
    this.beforeStepping();
    const next = text.nextSegmentStart(current.cursor);
    const bells = text.bellsAfter(next - 1);
    if (pace.bell && bells > 0 && next > current.cursor) this.ringBells(bells);
    this.update({ cursor: next, stepping: next < text.wordCount });
    this.keepSteppingAwhile();
  }

  /** Bắt đầu đi từng câu ở chỗ đang dừng: câu đó sáng lên để tụng, bấm "Câu tiếp" thì mới sang câu kế. */
  startStepping(): void {
    const text = this.text();
    if (!text || text.wordCount === 0 || this.state.peek().stepping) return;
    this.stepFrom(text, this.startCursor(text, this.state.peek().cursor, null));
  }

  private stepFrom(text: ReadAlongText, cursor: number): void {
    this.beforeStepping();
    this.update({ stepping: true, cursor: text.segmentStart(cursor) });
    this.keepSteppingAwhile();
  }

  /** Đi từng câu thì thôi tự chạy; đang phát kinh thì tạm dừng, để chỉ nghe giọng mình tụng. */
  private beforeStepping(): void {
    this.stop();
    this.stopAtCursor = null;
    if (!this.state.peek().stepping) player.pause();
  }

  /** Người tụng bấm "Câu trước": quay lại câu ngay trước câu đang sáng. */
  stepBack(): void {
    const text = this.text();
    if (!text) return;
    const current = this.state.peek();
    if (!current.stepping && current.cursor < text.wordCount) return;
    this.update({ stepping: true, cursor: text.previousSegmentStart(current.cursor) });
    this.keepSteppingAwhile();
  }

  /**
   * Hẹn chữ tự chạy dừng khi chạy tới chữ thứ [cursor], sau khi thỉnh xong chuông của câu ngay trước đó (như ở cuối
   * buổi tụng hôm nay); [cursor] null thì thôi hẹn. Bắt đầu chạy lại, hay chạm sang dòng khác, thì hẹn cũ bỏ.
   */
  stopAt(cursor: number | null): void {
    this.stopAtCursor = cursor;
  }

  /** Hết buổi tụng hôm nay khi đang đi từng câu: thôi đi từng câu, chữ đứng ở chỗ đó. */
  stopStepping(): void {
    window.clearTimeout(this.stepIdleTimer);
    this.update({ stepping: false });
  }

  /**
   * Người dùng chạm vào một dòng: chữ chạy tiếp từ đầu dòng đó. [undoable]: đang tự chạy hay đi từng câu thì có thể là
   * chạm nhầm, nên nhớ chỗ cũ ít giây để quay lại được ([undoJump]); nhảy tới chỗ đã chọn (mục lục, chỗ dở) thì nơi gọi
   * tự nhớ chỗ cũ nếu cần ([rememberPlace]).
   */
  selectLine(line: number, undoable = true): void {
    const text = this.text();
    if (!text) return;
    this.stopAtCursor = null;
    const previous = this.state.peek();
    // Ghi chú sau câu cuối bài, không còn chữ nào để tụng: về câu cuối, kẻo thành ra đã tụng hết bài.
    const target = Math.min(text.firstWordOf(line), text.segmentStart(text.wordCount - 1));
    if (target === previous.cursor) return;
    if (undoable && (previous.pacing || previous.stepping)) this.rememberPlace(previous.cursor);
    this.update({ cursor: target });
    if (previous.stepping) this.keepSteppingAwhile();
  }

  /**
   * Nhớ chỗ [cursor] ít giây, để quay lại được ([undoJump]). Nhảy liền mấy lần (chạm nhầm hai dòng, chọn nhầm mục) thì
   * chỗ cũ vẫn là chỗ trước lần nhảy đầu tiên.
   */
  rememberPlace(cursor: number): void {
    this.update({ undoCursor: this.state.peek().undoCursor ?? cursor });
    window.clearTimeout(this.undoTimer);
    this.undoTimer = window.setTimeout(() => this.update({ undoCursor: null }), UNDO_MS);
  }

  /** Quay lại chỗ đang tụng trước khi nhảy sang chỗ khác. */
  undoJump(): void {
    window.clearTimeout(this.undoTimer);
    this.stopAtCursor = null;
    const undo = this.state.peek().undoCursor;
    if (undo != null) this.update({ cursor: undo, undoCursor: null });
  }

  /**
   * Bài vừa dài ra hay ngắn lại (đổi số biến thần chú): [moved] cho biết chữ thứ mấy của bài cũ nay là chữ thứ mấy. Chữ
   * đang tự chạy thì chạy tiếp từ đó.
   */
  moveWords(moved: (word: number) => number): void {
    const { cursor, undoCursor, pacedWord } = this.state.peek();
    if (this.stopAtCursor != null) this.stopAtCursor = moved(this.stopAtCursor);
    this.update({
      cursor: moved(cursor),
      undoCursor: undoCursor == null ? null : moved(undoCursor),
      pacedWord: pacedWord >= 0 && pacedWord === cursor - 1 ? moved(cursor) - 1 : -1,
    });
  }

  /** Rời bài: thôi mọi việc đang chạy. */
  dispose(): void {
    this.stop();
    for (const job of this.extraJobs) job.cancel();
    this.extraJobs.clear();
    window.clearTimeout(this.undoTimer);
    window.clearTimeout(this.stepIdleTimer);
  }

  /** Thỉnh [bells] tiếng chuông liền nhau, không chặn người tụng bấm tiếp. */
  private ringBells(bells: number): void {
    const job = new Job();
    this.extraJobs.add(job);
    void (async () => {
      for (let ring = 0; ring < bells; ring++) {
        ringBell();
        if (ring < bells - 1 && !(await job.sleep(BELL_GAP_SECONDS * 1000))) break;
      }
      this.extraJobs.delete(job);
    })();
  }

  /** Lâu không bấm "Câu tiếp" thì thôi đi từng câu: trình phát nhỏ hiện lại. */
  private keepSteppingAwhile(): void {
    window.clearTimeout(this.stepIdleTimer);
    if (!this.state.peek().stepping) return;
    this.stepIdleTimer = window.setTimeout(() => this.update({ stepping: false }), STEP_IDLE_MS);
  }

  /** Dòng chữ sẽ bắt đầu chạy, nếu cho chạy lúc đang thấy [visibleLines] (xem [startCursor]). */
  startLine(visibleLines: LineRange | null): number {
    const text = this.text();
    if (!text || text.wordCount === 0) return 0;
    return text.lineOfWord(this.startCursor(text, this.state.peek().cursor, visibleLines));
  }

  /**
   * Chỗ bắt đầu chạy: chỗ đang dừng; chỗ đó không nằm trong [visibleLines] (người đọc đã cuộn tới chỗ khác) thì từ dòng
   * đầu tiên đang thấy. Đã hết bài thì từ đầu, như lời nhắc ở cuối bài; hết bài mà cuộn lên tụng lại một đoạn thì từ
   * dòng đầu tiên đang thấy.
   */
  private startCursor(text: ReadAlongText, cursor: number, visibleLines: LineRange | null): number {
    const finished = cursor >= text.wordCount;
    const line = text.positionOf(cursor)?.line;
    if (visibleLines && line != null && (visibleLines.last < line || (!finished && line < visibleLines.first))) {
      const first = text.firstWordOf(visibleLines.first);
      if (first < text.wordCount) return first;
    }
    return finished ? 0 : cursor;
  }
}

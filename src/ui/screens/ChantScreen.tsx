import { useEffect, useId, useMemo, useRef, useState } from 'preact/hooks';
import { chantRemembered } from '../../app/installNudge';
import { back, openOverlay } from '../../app/nav';
import { shareChant } from '../../app/share';
import { catalogIndex } from '../../data/catalog';
import { showText } from '../../data/messages';
import type { Chant, Source } from '../../data/model';
import {
  chantPace,
  chantProgress,
  clearLastChant,
  dailyAsked,
  dailyChantMinutes,
  favoriteChantSet,
  lastChant,
  markChantOpen,
  markChantPortionDone,
  markDailyAsked,
  prayerProfile,
  progressFraction,
  saveChantPlan,
  saveChantProgress,
  setChantPace,
  setDailyChantMinutes,
  toggleFavoriteChant,
  updatePrayerProfile,
  type PrayerProfile,
  type ReadingProgress,
} from '../../data/userData';
import { contentsOf, minutesOf, sessionEnd, type ContentsEntry } from '../../domain/chantContents';
import { fillChantBlanks, type ChantFill } from '../../domain/chantFill';
import { chantReadAlong, needsDefaultBells } from '../../domain/chantLength';
import { partTitles } from '../../domain/chantText';
import { lunarDateLabel } from '../../domain/dates';
import { approxDurationLabel } from '../../domain/durations';
import { isoDate, today, type LocalDate } from '../../domain/localDate';
import type { ChantPace } from '../../domain/pace';
import { isEditableBlank } from '../../domain/prayerFill';
import type { ReadAlongText, ReadingLine } from '../../domain/readingText';
import { percentLabel, readableTitle } from '../../domain/text';
import { unlockBell } from '../../reading/bell';
import { chantLinesOf } from '../../reading/chantLines';
import { liveReadingTextSize, PracticeTimer } from '../../reading/practice';
import { ReadAlongSession, readAlongState, type FollowState, type LineRange } from '../../reading/readAlong';
import { InAppNotice } from '../components/InAppNotice';
import { useOverlay } from '../hooks';
import { Icon } from '../Icon';
import {
  isProfileBlank,
  PERSON_FIELDS,
  PrayerFieldSheet,
  profileField,
  withProfileField,
  type FieldRequest,
  type ProfileBlank,
} from '../reading/PrayerFieldSheet';
import { useReadingLifecycle } from '../reading/readingLifecycle';
import { ReadingScreen, type ReadingProgressBar } from '../reading/ReadingScreen';
import { ChantCompletionSheet, type ChantCompletion } from './ChantCompletionSheet';
import { ChantContentsSheet } from './ChantContentsSheet';
import { AskNameCard } from './PrayerScreen';
import './Chant.css';

/**
 * Buổi tụng hôm nay: từ chỗ bắt đầu tụng tới hết dòng [endLine], khoảng [minutes] phút theo nhịp đang chọn.
 *
 * @param endTitle tên mục (phẩm, quyển…) chứa dòng cuối
 * @param endsAtPart dòng cuối là hết một mục, không dừng giữa chừng
 */
export interface ChantSession {
  readonly endLine: number;
  readonly minutes: number;
  readonly endTitle: string | null;
  readonly endsAtPart: boolean;
}

/** Chỗ tụng dở lần trước: dòng, phần đã tụng, tên phần và mấy chữ đầu câu để người tụng nhận ra chỗ cũ. */
interface ResumeOffer {
  readonly line: number;
  readonly fraction: number;
  readonly partTitle: string | null;
  readonly excerpt: string;
}

/** Thông tin trống, chỉ để dò xem bài có chỗ trống nào không. */
const PROBE_FILL: ChantFill = {
  name: '',
  birthYear: '',
  address: '',
  dharmaName: '',
  master: '',
  currentYear: 0,
  date: '',
};

/**
 * Lời bài tụng đã chia dòng, chưa điền thông tin người tụng: chia dòng một bộ kinh dài chỉ một lần, dù thông tin người
 * tụng có đổi.
 */
class ParsedChant {
  /** Bài có chỗ trống để điền thông tin người tụng (như "Đệ tử chúng con tên..." của Lương Hoàng Sám). */
  readonly hasBlanks: boolean;

  constructor(
    readonly chant: Chant,
    readonly source: Source | null,
    readonly lines: readonly ReadingLine[],
  ) {
    this.hasBlanks = lines.some((line) => fillChantBlanks(line, PROBE_FILL) !== line);
  }
}

/** Đọc mấy chữ đầu câu tụng dở để người tụng nhận ra chỗ cũ. */
const EXCERPT_WORDS = 10;

/**
 * Bài tụng đã chia dòng, đã điền thông tin người tụng vào các chỗ trống ([fill] null khi bài không có chỗ trống nào),
 * kèm các chữ cần tụng để chữ tự chạy (xem chantReadAlong).
 */
class ChantContent {
  readonly chant: Chant;
  readonly source: Source | null;
  readonly reading: ReadAlongText;
  /** Sách không ghi dấu chuông nào: trang tự thỉnh chuông theo cách tụng thường dùng, báo cho người tụng biết. */
  readonly inferredBells: boolean;
  /** Bài có chỗ xưng tên người tụng, để hỏi tên ở đầu bài khi chưa có. */
  readonly hasNameBlank: boolean;
  /** Tên phần (quyển, phẩm…) chứa từng dòng, viết hoa chữ đầu mỗi tiếng cho dễ đọc. */
  readonly partTitles: readonly (string | null)[];
  /** Mục lục: các quyển, phẩm (hay các phần) của bài. */
  readonly contents: readonly ContentsEntry[];

  constructor(parsed: ParsedChant, fill: ChantFill | null) {
    this.chant = parsed.chant;
    this.source = parsed.source;
    const lines = fill ? parsed.lines.map((line) => fillChantBlanks(line, fill)) : parsed.lines;
    this.inferredBells = needsDefaultBells(lines);
    this.hasNameBlank = lines.some((line) => line.marks.some((mark) => mark.key === 'NAME'));
    this.reading = chantReadAlong(lines);
    const readable = new Map<string, string>();
    this.partTitles = partTitles(this.reading.lines).map((title) => {
      if (title == null) return null;
      let text = readable.get(title);
      if (text === undefined) {
        text = readableTitle(title);
        readable.set(title, text);
      }
      return text;
    });
    this.contents = contentsOf(this.reading).map((entry) => ({ ...entry, title: readableTitle(entry.title) }));
  }

  /**
   * Tiến độ khi đang tụng dòng [line], từ chữ [from]: phần đã tụng (theo số chữ, để câu "(3 lần)" ở cuối bài chưa tụng
   * xong thì chưa tới 100%), tên phần, và số phút còn lại theo nhịp [pace]; tụng hết bài thì không ghi số phút.
   */
  progressAt(line: number, from: number, pace: ChantPace): ReadingProgressBar {
    const total = this.reading.wordCount;
    return {
      fraction:
        total === 0
          ? progressFraction({ line, lineCount: this.reading.lines.length })
          : Math.min(Math.max(from, 0), total) / total,
      partTitle: this.partTitles[line] ?? null,
      minutesLeft: from < total ? this.reading.pacedSeconds(from, total, pace) / 60 : null,
    };
  }

  /** Số phút tụng từng mục của mục lục theo nhịp [pace]. */
  contentsMinutes(pace: ChantPace): number[] {
    return this.contents.map((entry) => minutesOf(this.reading, entry, pace));
  }

  totalMinutes(pace: ChantPace): number {
    return this.reading.pacedSeconds(0, this.reading.wordCount, pace) / 60;
  }

  /** Buổi tụng khoảng [minutes] phút theo nhịp [pace] từ dòng [fromLine]; null khi không giới hạn số phút hay bài chưa có lời. */
  session(fromLine: number, minutes: number, pace: ChantPace): ChantSession | null {
    const reading = this.reading;
    if (minutes <= 0 || reading.wordCount === 0) return null;
    const end = sessionEnd(reading, this.contents, fromLine, minutes, pace);
    let endTitle: string | null = null;
    for (const entry of this.contents) if (entry.line <= end) endTitle = entry.title;
    return {
      endLine: end,
      minutes: reading.pacedSeconds(reading.firstWordOf(fromLine), reading.firstWordOf(end + 1), pace) / 60,
      endTitle,
      endsAtPart: end === reading.lines.length - 1 || this.contents.some((entry) => entry.line === end + 1),
    };
  }

  resumeOffer(saved: ReadingProgress): ResumeOffer | null {
    const lines = this.reading.lines;
    if (lines.length === 0) return null;
    // Lời kinh được chia dòng lại sau lần lưu (như khi sửa chỗ ngắt câu) thì số dòng khác đi: tìm lại chỗ dở theo phần
    // đã tụng, để không nhảy quá hay lùi lại.
    const savedLine =
      saved.lineCount === lines.length ? saved.line : Math.round(progressFraction(saved) * (lines.length - 1));
    const line = Math.min(Math.max(savedLine, 0), lines.length - 1);
    const words = lines[line].text.split(' ');
    const excerpt = words.slice(0, EXCERPT_WORDS).join(' ') + (words.length > EXCERPT_WORDS ? '…' : '');
    return {
      line,
      fraction: progressFraction({ line, lineCount: lines.length }),
      partTitle: this.partTitles[line] ?? null,
      excerpt,
    };
  }
}

/** Phần riêng của màn hình tụng, ngoài lời bài và chữ chạy. */
interface ScreenState {
  /** Chỗ tụng dở đọc được lúc mở bài; null khi không có. */
  readonly saved: ReadingProgress | null;
  /** Người tụng đã chọn tụng tiếp hay tụng từ đầu (hoặc đã cho chữ chạy): từ đó mới ghi lại chỗ đang tụng. */
  readonly decided: boolean;
  readonly jumpToLine: number | null;
  /** Dòng bắt đầu buổi tụng hôm nay; null khi chưa bắt đầu (buổi tụng tính từ dòng đang xem). */
  readonly sessionStart: number | null;
  /** Đã tụng hết buổi hôm nay: tụng thêm thì chữ không tự dừng nữa. */
  readonly sessionDone: boolean;
}

/** Chờ người tụng dừng cuộn, dừng tụng một lúc rồi mới ghi chỗ đang tụng vào máy. */
const SAVE_DELAY_MS = 800;

/** Bài dài từ chừng này phút trở lên thì lần đầu mở hỏi mỗi ngày tụng bao lâu (DailyPortionCard). */
const LONG_CHANT_MINUTES = 90;

/**
 * Tụng một bài kinh với chữ to (ChantScreen.kt bên Android). Bấm "Tự chạy": đếm ngược 3-2-1 rồi chữ tự chạy theo nhịp,
 * không cần audio hay mạng, tới dấu chuông thì thỉnh chuông. Bấm "Câu tiếp" (hay phím mũi tên, phím cách): tự sang
 * từng câu theo sức mình. Tiêu đề từng phần, ghi chú như "(3 lần)" và dấu chuông không tụng; câu "(3 lần)" phải tụng đủ
 * ba lần chữ mới sang câu sau. Mở lại bài đang tụng dở thì hỏi có tụng tiếp chỗ cũ không; thanh trên cùng cho biết đã
 * tụng được bao nhiêu và còn khoảng bao lâu, kèm nút "Mục lục" để nhảy tới quyển, phẩm và chọn số phút tụng mỗi ngày.
 * Có chọn số phút thì cuối buổi tụng hôm nay có dòng đánh dấu, và chữ tự dừng ở đó. Tụng xong buổi hay hết bài thì hiện
 * bảng hồi hướng và lịch công phu.
 *
 * Chỗ trống trong lời kinh (như "Đệ tử chúng con tên..." của Lương Hoàng Sám) đã điền thông tin người tụng; chưa có thì
 * là ô vàng nhắc tự nói. Chạm vào chỗ đó (hay bấm "Bắt đầu nói" ở thẻ đầu bài) để nói cho trang nhớ.
 *
 * Văn cúng (chỉ có ở bản web) cũng tụng ở màn này, đủ các chức năng trên, trừ chia theo số phút mỗi ngày: một buổi lễ
 * thì cúng cho trọn, không để chữ dừng giữa chừng. Lời giới thiệu của người soạn gấp sẵn ở đầu bài.
 *
 * @param resume tụng tiếp ngay chỗ dở lần trước, không hỏi lại (bấm "Tụng tiếp" ở Trang chủ)
 */
export function ChantScreen({
  id,
  resume,
  screenKey,
  active,
}: {
  id: string;
  resume: boolean;
  screenKey: number;
  active: boolean;
}) {
  const chant = catalogIndex.value?.chantById.get(id) ?? null;
  const [parsed, setParsed] = useState<ParsedChant | null>(null);
  useEffect(() => {
    if (!chant) return;
    let cancelled = false;
    const source = chant.sourceId ? (catalogIndex.peek()?.sourceById.get(chant.sourceId) ?? null) : null;
    void chantLinesOf(chant).then((lines) => {
      if (!cancelled) setParsed(new ParsedChant(chant, source, lines ?? []));
    });
    return () => {
      cancelled = true;
    };
  }, [chant]);

  const profile = prayerProfile.value;
  // Bài không có chỗ trống nào thì thông tin người tụng đổi cũng không phải dựng lại.
  const fill = parsed?.hasBlanks ? toChantFill(profile, today()) : null;
  const fillKey = fill ? JSON.stringify(fill) : '';
  const content = useMemo(() => (parsed ? new ChantContent(parsed, fill) : null), [parsed, fillKey]);
  const contentRef = useRef(content);
  contentRef.current = content;

  const readAlong = useMemo(() => new ReadAlongSession(() => contentRef.current?.reading ?? null), []);
  const practice = useMemo(
    () =>
      new PracticeTimer(() => {
        const follow = readAlong.state.peek();
        return follow.pacing || follow.stepping;
      }),
    [],
  );
  useReadingLifecycle({ screenKey, active, session: readAlong, practice, pace: () => chantPace.peek() });

  const [screen, setScreen] = useState<ScreenState>(() => {
    const saved = chantProgress.peek().get(id) ?? null;
    return { saved, decided: saved == null, jumpToLine: null, sessionStart: null, sessionDone: false };
  });
  // Chỗ tụng dở lúc mở bài: rời bài mà chỗ tụng đã khác thì báo đã nhớ chỗ mới.
  const openedWith = useRef(screen.saved);
  // Các dòng đang thấy trên màn hình: dòng đang xem cho thanh tiến độ, và chỗ chữ bắt đầu chạy.
  const [visibleLines, setVisibleLines] = useState<LineRange | null>(null);
  const visibleRef = useRef<LineRange | null>(null);

  const follow = readAlong.state.value;
  const reading = content?.reading ?? null;
  const pace = chantPace.value;
  // Văn cúng là một buổi lễ, không chia theo số phút mỗi ngày.
  const byDays = chant != null && !chant.offering;
  const dailyMinutes = byDays ? dailyChantMinutes.value : 0;
  const running = follow.pacing || follow.stepping;
  const line = reading ? currentLine(reading, follow, visibleLines) : 0;
  // Tiến độ tính từ chữ đang tụng khi chữ đang chạy, hay khi chỗ dừng là dòng đang tụng; còn không (đã cuộn đi chỗ
  // khác) thì từ đầu dòng đang xem.
  const from = !reading
    ? 0
    : running || (follow.cursor > 0 && reading.positionOf(follow.cursor)?.line === line)
      ? follow.cursor
      : reading.firstWordOf(line);
  const progress = content ? content.progressAt(line, from, pace) : null;
  const resumeOffer = content && screen.saved && !screen.decided ? content.resumeOffer(screen.saved) : null;
  const daySession = content ? content.session(screen.sessionStart ?? line, dailyMinutes, pace) : null;
  const lastLine = reading ? reading.lines.length - 1 : -1;

  const resumeAt = (target: number) =>
    setScreen((state) => ({ ...state, decided: true, jumpToLine: target, sessionStart: target }));

  // Mở từ thẻ "Tụng tiếp" ở Trang chủ: tụng tiếp ngay chỗ dở, không hỏi lại.
  const resumeHandled = useRef(false);
  useEffect(() => {
    if (!content || resumeHandled.current) return;
    resumeHandled.current = true;
    if (!resume || !screen.saved) return;
    const offer = content.resumeOffer(screen.saved);
    if (offer) resumeAt(offer.line);
  }, [content]);

  // Ghi lại chỗ đang tụng khi người tụng dừng tay một lúc; tụng hết bài thì thôi nhớ chỗ dở. Rời bài, ẩn trang thì ghi
  // ngay, không chờ.
  const finished = reading != null && reading.wordCount > 0 && follow.cursor >= reading.wordCount;
  const saveLine = finished ? 0 : line;
  const lineCount = reading?.lines.length ?? 0;
  const pendingSave = useRef<(() => void) | null>(null);
  /**
   * Ghi phần tụng lần tới cho hàng "Phần tụng hôm nay" ở Trang chủ (chantPlan), khi bác đã chọn số phút tụng mỗi ngày:
   * tính từ chỗ vừa ghi, như buổi tụng lần sau mở bài sẽ tính.
   */
  const savePlan = () => {
    const text = contentRef.current;
    const minutes = dailyChantMinutes.peek();
    const saved = chantProgress.peek().get(id);
    if (!text || !byDays || minutes <= 0 || !saved) return;
    const session = text.session(saved.line, minutes, chantPace.peek());
    if (!session) return;
    saveChantPlan({
      id,
      line: saved.line,
      minutes: session.minutes,
      endTitle: session.endTitle,
      endsAtPart: session.endsAtPart,
      toEnd: session.endLine >= text.reading.lines.length - 1,
    });
  };
  useEffect(() => {
    if (!screen.decided || lineCount === 0) return;
    const run = () => {
      pendingSave.current = null;
      saveChantProgress(id, saveLine, lineCount);
      savePlan();
    };
    pendingSave.current = run;
    const timer = window.setTimeout(run, SAVE_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [screen.decided, saveLine, lineCount, dailyMinutes, pace]);
  // Trang bị ẩn giữa lúc đang ở bài (khoá màn hình, sang việc khác): nhớ là đang mở bài này, để trang bị tắt rồi mở lại
  // ngay thì vào thẳng bài (reopenRecentChant trong actions.ts). Rời bài thì thôi nhớ, và báo đã nhớ chỗ tụng tới đâu.
  const decidedRef = useRef(screen.decided);
  decidedRef.current = screen.decided;
  const activeRef = useRef(active);
  activeRef.current = active;
  useEffect(() => {
    const flush = () => pendingSave.current?.();
    const hiding = () => {
      flush();
      if (decidedRef.current && activeRef.current) markChantOpen(id);
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') hiding();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', hiding);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', hiding);
      flush();
      if (lastChant.peek()?.id === id) clearLastChant();
      // Chờ màn bên dưới hiện lại xong rồi mới báo (hay mở bảng nhắc thêm vào màn hình chính).
      window.setTimeout(() => {
        const saved = chantProgress.peek().get(id);
        const before = openedWith.current;
        if (!saved || (before != null && before.line === saved.line)) return;
        chantRemembered(contentRef.current?.partTitles[saved.line] ?? null, percentLabel(progressFraction(saved)));
      }, 0);
    };
  }, []);

  const completionId = `chant-completion-${screenKey}`;
  const completionSheet = useOverlay(completionId);
  const [completion, setCompletion] = useState<ChantCompletion>('CHANT');
  /** Tụng xong (hết buổi hôm nay hay hết bài): hiện bảng hồi hướng và công phu. */
  const complete = (kind: ChantCompletion) => {
    setCompletion(kind);
    if (kind === 'SESSION') {
      setScreen((state) => ({ ...state, sessionDone: true }));
      // Trang chủ ghi "Hôm nay bác đã tụng xong" (HomeToday.tsx).
      markChantPortionDone(id, isoDate(today()));
    }
    openOverlay(completionId);
  };

  // Tụng tới hết buổi hôm nay thì chữ thôi chạy và báo xong buổi; chỗ dừng là đầu phần kế tiếp, mai tụng tiếp.
  const sessionReached = (() => {
    const start = screen.sessionStart;
    if (!content || !reading || !running || screen.sessionDone || start == null) return false;
    const end = content.session(start, dailyMinutes, pace)?.endLine;
    return end != null && end < reading.lines.length - 1 && follow.cursor >= reading.firstWordOf(end + 1);
  })();
  useEffect(() => {
    if (!sessionReached) return;
    // Tự chạy thì chữ dừng sau khi thỉnh xong chuông của câu cuối buổi; đi từng câu thì thôi đi.
    const current = readAlong.state.peek();
    if (current.pacing) readAlong.stopAt(current.cursor);
    else readAlong.stopStepping();
    complete('SESSION');
  }, [sessionReached]);

  // Chữ chạy tới hết bài thì báo tụng xong: so với lần trước đó, chữ còn chưa hết bài mà đang chạy.
  const previousFollow = useRef(follow);
  useEffect(() => {
    const previous = previousFollow.current;
    previousFollow.current = follow;
    const total = reading?.wordCount ?? 0;
    const wasRunning = previous.pacing || previous.stepping || follow.pacing || follow.stepping;
    if (total > 0 && wasRunning && previous.cursor < total && follow.cursor >= total) complete('CHANT');
  }, [follow]);

  /**
   * Người tụng bắt đầu cho chữ chạy: từ đây ghi lại chỗ đang tụng; lần đầu thì buổi tụng hôm nay bắt đầu ở chỗ chữ bắt
   * đầu chạy (chỗ đang dừng, hay dòng đầu màn hình nếu đã cuộn đi chỗ khác).
   */
  const beginChanting = () => {
    const text = contentRef.current?.reading ?? null;
    const current = readAlong.state.peek();
    const visible = visibleRef.current;
    setScreen((state) => ({
      ...state,
      decided: true,
      sessionStart: state.sessionStart ?? (text ? startLine(text, current, visible) : null),
    }));
  };

  /** Chọn một mục trong mục lục: cuộn tới đó, chữ chạy tiếp (hay bắt đầu chạy) từ đầu mục; buổi tụng tính lại từ đó. */
  const jumpTo = (target: number) => {
    setScreen((state) => ({ ...state, decided: true, jumpToLine: target, sessionStart: target, sessionDone: false }));
    readAlong.selectLine(target, false);
  };

  const fieldSheet = useOverlay(`chant-field-${screenKey}`);
  const [request, setRequest] = useState<FieldRequest | null>(null);
  const openFields = (start: ProfileBlank, guided: boolean) => {
    // Họ tên, năm sinh, nơi ở cùng một bảng, có hàng ô các bước; pháp danh, thầy chủ lễ một mình.
    setRequest({ id: Date.now(), fields: PERSON_FIELDS.includes(start) ? PERSON_FIELDS : [start], start, guided });
    fieldSheet.show();
  };
  const contentsSheet = useOverlay(`chant-contents-${screenKey}`);
  const contentsMinutes = useMemo(() => content?.contentsMinutes(pace) ?? [], [content, pace]);

  const askName = content != null && content.hasNameBlank && profile.name === '' && !profile.askDismissed;
  const totalMinutes = useMemo(() => content?.totalMinutes(pace) ?? 0, [content, pace]);
  // Lần đầu mở một bài dài (chưa tụng dở, chưa chọn số phút mỗi ngày): hỏi mỗi ngày tụng bao lâu, trước khi hỏi tên.
  const askDaily =
    content != null &&
    byDays &&
    openedWith.current == null &&
    dailyMinutes === 0 &&
    !dailyAsked.value &&
    totalMinutes >= LONG_CHANT_MINUTES;
  /** Bác chọn ở thẻ hỏi đầu bài dài: [minutes] phút mỗi ngày (0: tụng cả bài, không chia). */
  const chooseDaily = (minutes: number) => {
    markDailyAsked();
    const where = 'Đổi được ở nút Mục lục (hình danh sách) ở trên cùng.';
    if (minutes > 0) {
      setScreen((state) => ({ ...state, sessionDone: false }));
      setDailyChantMinutes(minutes);
      showText(`Mỗi ngày bác tụng ${approxDurationLabel(minutes)}, tụng tới đó chữ sẽ tự dừng. ${where}`, true);
    } else {
      showText(`Bác tụng cả bài, không chia theo ngày. ${where}`, true);
    }
    // Thẻ biến mất: tiêu điểm về tên màn, phím Tab đi tiếp từ đầu màn.
    const title = document.querySelector<HTMLElement>('.screen:not([hidden]) h1');
    if (title) {
      if (!title.hasAttribute('tabindex')) title.tabIndex = -1;
      title.focus({ preventScroll: true });
    }
  };
  // Dòng đánh dấu hết buổi tụng hôm nay (buổi tụng tới hết bài thì không cần). Giữ nguyên hàm khi dòng và số phút ghi
  // trên đó không đổi, để chữ chạy thì các khối dòng khác không phải vẽ lại.
  const endLine = daySession && daySession.endLine < lastLine ? daySession.endLine : null;
  const endLabel = daySession ? approxDurationLabel(daySession.minutes) : '';
  const belowLine = useMemo(
    () => (endLine == null ? null : (index: number) => (index === endLine ? <SessionEndMarker label={endLabel} /> : null)),
    [endLine, endLabel],
  );

  return (
    <>
      <ReadingScreen
        screenKey={screenKey}
        active={active}
        title={chant?.title ?? ''}
        lines={content ? content.reading.lines : null}
        loading={chant != null && parsed == null}
        readAlong={readAlongState(reading, follow)}
        verb="tụng"
        pace={pace}
        onBack={back}
        onTogglePace={() => {
          unlockBell();
          if (readAlong.state.peek().pacing) {
            readAlong.stop();
          } else {
            beginChanting();
            readAlong.startPacing(visibleRef.current, () => chantPace.peek());
          }
        }}
        onPaceChange={(changed) => {
          unlockBell();
          setChantPace(changed);
        }}
        onStep={() => {
          unlockBell();
          beginChanting();
          readAlong.step(visibleRef.current, chantPace.peek());
          practice.onActivity();
        }}
        onStepBack={() => {
          readAlong.stepBack();
          practice.onActivity();
        }}
        onUndoJump={() => readAlong.undoJump()}
        onSelectLine={(target) => readAlong.selectLine(target)}
        onVisibleLinesChange={(range) => {
          practice.onActivity();
          visibleRef.current = range;
          setVisibleLines(range);
        }}
        header={
          content && (
            <>
              <ChantHeader
                content={content}
                isFavorite={favoriteChantSet.value.has(id)}
                onToggleFavorite={() => toggleFavoriteChant(id)}
              />
              <InAppNotice why="chỗ tụng dở chỉ được nhớ ở đây, và không thêm được Nghe Kinh ra màn hình chính." />
              {askDaily ? (
                <DailyPortionCard minutes={totalMinutes} onChoose={chooseDaily} />
              ) : (
                askName && (
                  <AskNameCard
                    where="bài tụng"
                    onSpeak={() => openFields(PERSON_FIELDS[0], true)}
                    onLater={() => updatePrayerProfile((old) => ({ ...old, askDismissed: true }))}
                  />
                )
              )}
            </>
          )
        }
        progress={progress}
        onOpenContents={lastLine >= 0 ? contentsSheet.show : null}
        jumpToLine={screen.jumpToLine}
        onJumpHandled={() => setScreen((state) => ({ ...state, jumpToLine: null }))}
        belowLine={belowLine}
        aboveControls={
          resumeOffer && (
            <ResumeCard
              offer={resumeOffer}
              onResume={() => resumeAt(resumeOffer.line)}
              onStartOver={() => setScreen((state) => ({ ...state, decided: true, sessionStart: 0 }))}
            />
          )
        }
        onMarkClick={(key) => {
          if (isEditableBlank(key) && isProfileBlank(key)) openFields(key, false);
        }}
      />
      <PrayerFieldSheet
        open={fieldSheet.open}
        request={request}
        value={(field) => profileField(prayerProfile.value, field)}
        onSave={(field, value) => updatePrayerProfile((old) => withProfileField(old, field, value))}
        onClose={fieldSheet.hide}
      />
      {content && (
        <ChantContentsSheet
          open={contentsSheet.open}
          onClose={contentsSheet.hide}
          contents={content.contents}
          contentsMinutes={contentsMinutes}
          currentLine={line}
          totalMinutes={totalMinutes}
          dailyMinutes={dailyMinutes}
          session={daySession}
          onJump={(target) => {
            contentsSheet.hide();
            jumpTo(target);
          }}
          onDailyMinutesChange={
            byDays
              ? (minutes) => {
                  // Buổi tụng hôm nay vẫn tính từ chỗ đã bắt đầu, và lại tự dừng khi tụng đủ.
                  setScreen((state) => ({ ...state, sessionDone: false }));
                  setDailyChantMinutes(minutes);
                }
              : null
          }
        />
      )}
      <ChantCompletionSheet
        open={completionSheet.open}
        onClose={completionSheet.hide}
        completion={completion}
        chantTitle={chant?.title ?? ''}
        textSize={liveReadingTextSize.value}
      />
    </>
  );
}

/**
 * Đầu bài: tên bài, lời giới thiệu ngắn, nguồn bản dịch, nút lưu vào "Của tôi" và cách dùng ngắn gọn. Sách không ghi
 * dấu chuông thì ghi rõ chỗ thỉnh chuông do trang tự đặt. Bài có lời giới thiệu dài của người soạn thì gấp sẵn dưới
 * cùng, bác muốn đọc mới mở: đó không phải lời tụng, để mở sẵn thì phải cuộn mãi mới tới lời tụng.
 */
function ChantHeader({
  content,
  isFavorite,
  onToggleFavorite,
}: {
  content: ChantContent;
  isFavorite: boolean;
  onToggleFavorite: () => void;
}) {
  const { chant, source } = content;
  const hasText = content.reading.lines.length > 0;
  return (
    <div class="chant-header">
      <h2 class="chant-header__heading">{chant.heading ?? chant.title}</h2>
      {chant.subtitle && <p class="t-title-medium chant-header__subtitle">{chant.subtitle}</p>}
      {/* Giấy phép và ghi chú xin phép của bản dịch chỉ nằm trong danh mục (catalog.json); ở đây chỉ ghi nguồn. */}
      {source && <p class="t-body-medium chant-header__source">Nguồn: {source.name}</p>}
      <div class="chant-header__actions">
        <button
          type="button"
          class="tonal-button chant-header__action pressable"
          aria-pressed={isFavorite}
          onClick={onToggleFavorite}
        >
          <Icon name={isFavorite ? 'favorite' : 'favoriteBorder'} size={18} />
          <span class="t-label-large">{isFavorite ? 'Đã lưu vào Của tôi' : 'Lưu vào Của tôi'}</span>
        </button>
        <button type="button" class="tonal-button chant-header__action pressable" onClick={() => shareChant(chant)}>
          <Icon name="share" size={18} />
          <span class="t-label-large">Gửi cho người thân</span>
        </button>
      </div>
      <p class="t-body-large chant-header__hint">
        {hasText
          ? 'Bấm “Tự chạy” để chữ tự chạy theo nhịp, hoặc “Câu tiếp” để tự sang từng câu.' +
            (content.inferredBells
              ? ' Sách không ghi chỗ thỉnh chuông, nên chuông sẽ tự thỉnh sau mỗi câu “Nam mô…”, cuối mỗi phần và ba tiếng cuối bài.'
              : '')
          : 'Bài này chưa có lời để tụng theo.'}
      </p>
      {chant.intro.length > 0 && (
        <details class="chant-intro">
          <summary class="chant-intro__title pressable">
            <Icon name="menuBook" size={24} />
            <span class="t-title-medium">Lời giới thiệu của người soạn</span>
            <Icon name="keyboardArrowDown" class="chant-intro__arrow" />
          </summary>
          {chant.intro.map((paragraph) => (
            <p key={paragraph} class="chant-intro__paragraph">
              {paragraph}
            </p>
          ))}
        </details>
      )}
      <hr class="chant-header__divider" />
    </div>
  );
}

/** Các mức số phút tụng mỗi ngày ở thẻ hỏi đầu bài dài (như ở Mục lục, trừ "Không giới hạn": nút riêng bên dưới). */
const DAILY_CHOICES = [15, 30, 45, 60] as const;

/**
 * Lần đầu mở một bài dài (như Kinh Địa Tạng, khoảng 5 giờ 50 phút): hỏi mỗi ngày bác muốn tụng bao lâu (chỉ có ở bản
 * web). Chọn số phút thì cuối buổi có dòng đánh dấu và chữ tự dừng ở đó, như chọn ở Mục lục; "Tụng cả bài" thì không
 * chia. Hỏi một lần thôi.
 */
function DailyPortionCard({ minutes, onChoose }: { minutes: number; onChoose: (minutes: number) => void }) {
  const id = useId();
  return (
    <section class="ask-name daily-ask" aria-labelledby={`${id}-title`}>
      <p id={`${id}-title`} class="ask-name__title">
        Bài này dài {approxDurationLabel(minutes)}. Mỗi ngày bác muốn tụng bao lâu?
      </p>
      <p class="t-body-large">
        Tụng tới đó chữ sẽ tự dừng; hôm sau bấm “Tụng tiếp” ở Trang chủ là tụng tiếp. Đổi lúc nào cũng được ở Mục lục.
      </p>
      <div class="daily-ask__choices">
        {DAILY_CHOICES.map((choice) => (
          <button
            key={choice}
            type="button"
            class="filled-button pressable daily-ask__choice"
            onClick={() => onChoose(choice)}
          >
            {choice === 60 ? '1 giờ' : `${choice} phút`}
          </button>
        ))}
      </div>
      <button type="button" class="outlined-button pressable daily-ask__whole" onClick={() => onChoose(0)}>
        Tụng cả bài, không chia
      </button>
    </section>
  );
}

/**
 * Hỏi có tụng tiếp chỗ dở lần trước không: tên phần, phần đã tụng và mấy chữ đầu câu để nhận ra chỗ cũ. Hai nút to,
 * cùng cỡ: người lớn tuổi dễ thấy cả hai lựa chọn, khó bấm nhầm.
 */
function ResumeCard({
  offer,
  onResume,
  onStartOver,
}: {
  offer: ResumeOffer;
  onResume: () => void;
  onStartOver: () => void;
}) {
  return (
    <section class="resume-card" aria-label="Tụng tiếp chỗ dở lần trước">
      <p class="t-title-medium clamp-2">
        Lần trước tụng tới {percentLabel(offer.fraction)}
        {offer.partTitle ? ` · ${offer.partTitle}` : ''}
      </p>
      <p class="t-body-large clamp-2 resume-card__excerpt">“{offer.excerpt}”</p>
      <div class="resume-card__actions">
        <button type="button" class="outlined-button resume-card__over pressable" onClick={onStartOver}>
          <span class="t-title-medium">Tụng từ đầu</span>
        </button>
        <button type="button" class="filled-button pressable" onClick={onResume}>
          <span class="t-title-medium">Tụng tiếp</span>
        </button>
      </div>
    </section>
  );
}

/** Dòng đánh dấu hết buổi tụng hôm nay, ngay dưới câu cuối của buổi. */
function SessionEndMarker({ label }: { label: string }) {
  return (
    <div class="session-end" role="note">
      <p class="t-title-medium session-end__title">Hết buổi tụng hôm nay</p>
      <p class="t-body-large">Tụng {label}. Mai tụng tiếp từ đây.</p>
    </div>
  );
}

/**
 * Dòng đang tụng: chữ đang tự chạy hay đang đi từng câu thì là dòng đang sáng; đã dừng mà chỗ dừng còn trên màn hình thì
 * vẫn là chỗ dừng (để lần sau tụng tiếp đúng chỗ); còn không (người tụng đã cuộn đi chỗ khác) thì là dòng đầu tiên đang
 * thấy.
 */
function currentLine(reading: ReadAlongText, follow: FollowState, visible: LineRange | null): number {
  const running = follow.pacing || follow.stepping;
  const stopped = running || follow.cursor > 0 ? (reading.positionOf(follow.cursor)?.line ?? null) : null;
  if (running) return stopped ?? 0;
  if (stopped != null && (visible == null || (stopped >= visible.first && stopped <= visible.last))) return stopped;
  return visible?.first ?? 0;
}

/** Dòng chữ sẽ bắt đầu chạy: chỗ đang dừng (hết bài thì từ đầu), hay dòng đầu màn hình nếu đã cuộn đi chỗ khác. */
function startLine(reading: ReadAlongText, follow: FollowState, visible: LineRange | null): number {
  const cursor = follow.cursor >= reading.wordCount ? 0 : follow.cursor;
  const line = reading.positionOf(cursor)?.line ?? 0;
  return visible != null && (line < visible.first || line > visible.last) ? visible.first : line;
}

/** Thông tin người tụng điền vào các chỗ trống của lời kinh; [date] là hôm nay, để tính tuổi và ghi ngày cúng. */
function toChantFill(profile: PrayerProfile, date: LocalDate): ChantFill {
  return {
    name: profile.name,
    birthYear: profile.birthYear,
    address: profile.address,
    dharmaName: profile.dharmaName,
    master: profile.master,
    currentYear: date.year,
    date: lunarDateLabel(date),
  };
}

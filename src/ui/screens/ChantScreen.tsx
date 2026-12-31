import { useEffect, useId, useMemo, useRef, useState } from 'preact/hooks';
import { listenToSutra, takeChantSection, takeChantStart } from '../../app/actions';
import { focusCurrentTitle } from '../../app/focusTitle';
import { back, openOverlay } from '../../app/nav';
import { shareChant } from '../../app/share';
import { askPosition, canFindPlace } from '../../app/whereAmI';
import { catalogIndex } from '../../data/catalog';
import { showText } from '../../data/messages';
import type { Chant, Source, Track } from '../../data/model';
import { recordingsOf } from '../../data/sutraPairs';
import {
  chantMode,
  chantPace,
  chantProgress,
  chantTurns,
  chantTurnsOf,
  clearLastChant,
  dailyAsked,
  dailyChantMinutes,
  favoriteChantSet,
  lastChant,
  lastOfferingPlace,
  markChantOpen,
  markChantPortionDone,
  markDailyAsked,
  MIN_RESUME_LINE,
  prayerProfile,
  progressFraction,
  rememberOfferingPlace,
  removeChantProgress,
  saveChantPlan,
  saveChantProgress,
  setChantMode,
  setChantPace,
  setChantTurns,
  setDailyChantMinutes,
  toggleFavoriteChant,
  updatePrayerProfile,
  type OfferingPlace,
  type PrayerProfile,
  type ReadingProgress,
} from '../../data/userData';
import { contentsOf, minutesOf, sessionEnd, type ContentsEntry } from '../../domain/chantContents';
import { fillChantBlanks, type ChantFill } from '../../domain/chantFill';
import { chantReadAlong, needsDefaultBells } from '../../domain/chantLength';
import { partTitles, splitTurn } from '../../domain/chantText';
import { mantraOf, movedWord, TURN_CHOICES, withTurns, type Mantra } from '../../domain/chantTurns';
import { lunarDateLabel } from '../../domain/dates';
import { approxDurationLabel } from '../../domain/durations';
import { isoDate, today, type LocalDate } from '../../domain/localDate';
import { AT_HOME, isSameRite, placeLabel, tidyPlace } from '../../domain/offeringPlace';
import type { ChantPace } from '../../domain/pace';
import { isEditableBlank } from '../../domain/prayerFill';
import type { ReadAlongText, ReadingLine } from '../../domain/readingText';
import { percentLabel, readableTitle } from '../../domain/text';
import { unlockBell } from '../../reading/bell';
import { chantLinesOf } from '../../reading/chantLines';
import { liveReadingTextSize, PracticeTimer } from '../../reading/practice';
import { ReadAlongSession, readAlongState, type FollowState, type LineRange } from '../../reading/readAlong';
import { InAppNotice } from '../components/InAppNotice';
import { NotFoundScreen } from '../components/NotFoundScreen';
import { useLatest, useNow, useOverlay } from '../hooks';
import { Icon } from '../Icon';
import {
  isProfileBlank,
  PERSON_FIELDS,
  PrayerFieldSheet,
  profileField,
  withProfileField,
  type FieldKey,
  type FieldRequest,
} from '../reading/PrayerFieldSheet';
import { useReadingLifecycle } from '../reading/readingLifecycle';
import { ReadingScreen, type ReadingProgressBar } from '../reading/ReadingScreen';
import { speechSupported } from '../speech';
import { ChantCompletionSheet, type ChantCompletion } from './ChantCompletionSheet';
import { ChantContentsSheet } from './ChantContentsSheet';
import { TurnChoices, TurnsCard } from './ChantTurns';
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
  place: '',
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
 * thần chú viết đủ số biến bác chọn (withTurns), kèm các chữ cần tụng để chữ tự chạy (xem chantReadAlong).
 */
class ChantContent {
  readonly chant: Chant;
  readonly source: Source | null;
  readonly reading: ReadAlongText;
  /** Sách không ghi dấu chuông nào: trang tự thỉnh chuông theo cách tụng thường dùng, báo cho người tụng biết. */
  readonly inferredBells: boolean;
  /** Bài có chỗ xưng tên người tụng, để hỏi tên lúc mới mở bài khi chưa có. */
  readonly hasNameBlank: boolean;
  /** Bài có câu thưa nơi đang cúng (văn cúng), để hỏi mỗi lần mở bài. */
  readonly hasPlaceBlank: boolean;
  /** Tên phần (quyển, phẩm…) chứa từng dòng, viết hoa chữ đầu mỗi tiếng cho dễ đọc. */
  readonly partTitles: readonly (string | null)[];
  /** Mục lục: các quyển, phẩm (hay các phần) của bài. */
  readonly contents: readonly ContentsEntry[];
  /** Thần chú tụng được nhiều biến, như Chú Đại Bi; null khi bài không có. */
  readonly mantra: Mantra | null;

  constructor(
    parsed: ParsedChant,
    fill: ChantFill | null,
    readonly turns: number,
  ) {
    this.chant = parsed.chant;
    this.source = parsed.source;
    const lines = fill ? parsed.lines.map((line) => fillChantBlanks(line, fill)) : parsed.lines;
    this.inferredBells = needsDefaultBells(lines);
    const hasBlank = (key: string) => lines.some((line) => line.marks.some((mark) => mark.key === key));
    this.hasNameBlank = hasBlank('NAME');
    this.hasPlaceBlank = hasBlank('PLACE');
    this.reading = chantReadAlong(withTurns(lines, turns));
    const mantra = mantraOf(this.reading);
    this.mantra = mantra;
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
    this.contents = contentsOf(this.reading).map((entry) => {
      const title = readableTitle(entry.title);
      const repeated = mantra != null && mantra.turns > 1 && entry.line === mantra.headingLine;
      return { ...entry, title: repeated ? `${title} · ${mantra.turns} biến` : title };
    });
  }

  /**
   * Tiến độ khi đang tụng dòng [line], từ chữ [from]: phần đã tụng (theo số chữ, để câu "(3 lần)" ở cuối bài chưa tụng
   * xong thì chưa tới 100%), biến đang tụng, tên phần, và số phút còn lại theo nhịp [pace]; tụng hết bài thì không ghi
   * số phút.
   */
  progressAt(line: number, from: number, pace: ChantPace): ReadingProgressBar {
    const total = this.reading.wordCount;
    const [turn, partTitle] = splitTurn(this.partTitles[line] ?? null);
    return {
      fraction:
        total === 0
          ? progressFraction({ line, lineCount: this.reading.lines.length })
          : Math.min(Math.max(from, 0), total) / total,
      turn,
      partTitle,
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

  /** Số phút tụng cả bài với từng số biến để chọn (TURN_CHOICES); rỗng khi bài không có thần chú tụng nhiều biến. */
  turnMinutes(pace: ChantPace): number[] {
    const mantra = this.mantra;
    if (!mantra) return [];
    const one = this.reading.pacedSeconds(mantra.firstWord, mantra.firstWord + mantra.words, pace) / 60;
    const rest = this.totalMinutes(pace) - one * mantra.turns;
    return TURN_CHOICES.map((choice) => rest + one * choice);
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
    // Dừng ở dòng "Biến 3/7" thì ghi câu đầu của biến đó.
    const words = lines[lines[line].kind === 'TURN' ? line + 1 : line].text.split(' ');
    // Thẻ hỏi đã đặt câu trong ngoặc kép, nên bỏ ngoặc kép có sẵn ở đầu, cuối câu kinh.
    const excerpt = (words.slice(0, EXCERPT_WORDS).join(' ') + (words.length > EXCERPT_WORDS ? '…' : '')).replace(
      /^["“”]+|["“”]+$/g,
      '',
    );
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

/** Phần buổi tụng hôm nay của [ScreenState]: nhớ trước khi nhảy sang chỗ khác, để quay lại chỗ cũ thì cũng như cũ. */
type SessionState = Pick<ScreenState, 'sessionStart' | 'sessionDone'>;

/** Chờ người tụng dừng cuộn, dừng tụng một lúc rồi mới ghi chỗ đang tụng vào máy. */
const SAVE_DELAY_MS = 800;

/**
 * Bấm "Tụng tiếp" thì chữ tự chạy luôn như lần trước; bác bấm "Dừng" trong chừng này thời gian là bác không muốn tự
 * chạy (muốn tự cuộn mà tụng): lần sau thôi, chờ bác tự bấm "Tự chạy".
 */
const REGRET_MS = 10_000;

/** Bài dài từ chừng này phút trở lên thì lần đầu mở hỏi mỗi ngày tụng bao lâu (DailyPortionCard). */
const LONG_CHANT_MINUTES = 90;

/** Bớt số biến rồi chọn lại khi mới tụng thêm chưa tới chừng này chữ (chừng nửa phút) thì về đúng biến đang tụng. */
const SAME_PLACE_WORDS = 60;

/**
 * Tụng một bài kinh với chữ to (ChantScreen.kt bên Android). Bấm "Tự chạy": đếm ngược 3-2-1 rồi chữ tự chạy theo nhịp,
 * không cần audio hay mạng, tới dấu chuông thì thỉnh chuông. Bấm "Câu tiếp" (hay phím mũi tên, phím cách): tự sang
 * từng câu theo sức mình. Tiêu đề từng phần, ghi chú như "(3 lần)" và dấu chuông không tụng; câu "(3 lần)" phải tụng đủ
 * ba lần chữ mới sang câu sau. Mở lại bài đang tụng dở thì hỏi có tụng tiếp chỗ cũ không; thanh trên cùng cho biết đã
 * tụng được bao nhiêu và còn khoảng bao lâu, kèm nút "Mục lục" để nhảy tới quyển, phẩm và chọn số phút tụng mỗi ngày.
 * Có chọn số phút thì cuối buổi tụng hôm nay có dòng đánh dấu, và chữ tự dừng ở đó. Tụng xong buổi hay hết bài thì hiện
 * bảng hồi hướng và lịch công phu.
 *
 * Bấm "Tụng tiếp", "Tụng từ đầu", hay "Tụng" ở Mục lục thì chữ chạy luôn, theo cách bác tụng lần trước (chantMode, chỉ
 * có ở bản web). Những câu phải hỏi trước khi tụng (tụng tiếp chỗ dở không, mỗi ngày tụng bao lâu, họ tên) hiện lần
 * lượt, mỗi lúc một câu, ở đáy màn hình, chỗ các nút cho chữ chạy.
 *
 * Chỗ trống trong lời kinh (như "Đệ tử chúng con tên..." của Lương Hoàng Sám) đã điền thông tin người tụng; chưa có thì
 * là ô vàng nhắc tự nói. Chạm vào chỗ đó (hay bấm "Bắt đầu nói" ở thẻ hỏi lúc mới mở bài) để nói cho trang nhớ.
 *
 * Văn cúng (chỉ có ở bản web) cũng tụng ở màn này, đủ các chức năng trên, trừ chia theo số phút mỗi ngày: một buổi lễ
 * thì cúng cho trọn, không để chữ dừng giữa chừng. Lời giới thiệu của người soạn gấp sẵn ở đầu bài. Mỗi lần mở bài hỏi
 * bác đang cúng ở đâu, để câu thưa đầu bài đọc đúng nơi đó; đổi được ở nút "Nơi cúng" đầu bài.
 *
 * Bài có thần chú tụng nhiều biến (Chú Đại Bi, chỉ có ở bản web): bác chọn 1, 3, 7 hay 21 biến ở thẻ hỏi lúc mở bài lần
 * đầu, ở Mục lục, hay ngay trước phần thần chú. Lời thần chú viết đủ số biến, mỗi biến có dòng "Biến 3/7". Buổi tụng dài
 * ngắn là theo số biến, nên cũng không chia theo số phút mỗi ngày.
 *
 * @param resume tới ngay chỗ dở lần trước, không hỏi lại (bấm "Tụng tiếp" ở Trang chủ, thông báo nhắc tụng)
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
  const now = useNow(60_000, true);
  const day = today(new Date(now));
  // Nơi đang cúng, đọc trong văn cúng: có khi bác cúng ở nhà, khi ở chùa, khi ra bờ sông, nên mỗi lần mở bài đều hỏi.
  // Tụng tiếp chỗ dở của buổi cúng vừa rồi thì không hỏi lại.
  const [offeringPlace, setOfferingPlace] = useState<OfferingPlace | null>(() => {
    if (!resume) return null;
    const last = lastOfferingPlace.peek();
    return last && isSameRite(last.at, now) ? last : { place: '', at: now };
  });
  // null khi bác chưa trả lời, hay trả lời đã lâu (trang để mở qua đêm): hỏi lại.
  const place = offeringPlace && isSameRite(offeringPlace.at, now) ? offeringPlace.place : null;
  // Bài không có chỗ trống nào thì thông tin người tụng đổi cũng không phải dựng lại.
  const fill = parsed?.hasBlanks ? toChantFill(profile, day, place ?? '') : null;
  const fillKey = fill ? JSON.stringify(fill) : '';
  // Số biến thần chú của lần mở bài này: chỉ đổi qua [changeTurns], để chỗ đang tụng đổi theo cùng lúc.
  const [turns, setTurns] = useState(() => chantTurnsOf(id, chantTurns.peek()));
  const content = useMemo(() => (parsed ? new ChantContent(parsed, fill, turns) : null), [parsed, fillKey, turns]);
  const contentRef = useRef(content);
  const shown = contentRef.current;
  contentRef.current = content;

  // Các bài nghe của cùng bộ kinh (nút "Nghe kinh này" ở đầu bài).
  const recordings = catalogIndex.value ? recordingsOf(catalogIndex.value, id) : [];

  const readAlong = useMemo(() => new ReadAlongSession(() => contentRef.current?.reading ?? null), []);
  // Vừa điền lại nơi cúng, họ tên…: câu đó dài ra hay ngắn lại, nên tính lại chữ đang tụng theo dòng, kẻo chữ nhảy sang
  // câu khác. Đổi số biến thần chú thì [changeTurns] đã tính.
  if (shown && content && shown !== content && shown.chant === content.chant && shown.turns === content.turns) {
    readAlong.moveWords((word) => content.reading.sameWordAs(shown.reading, word));
  }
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
    return { saved, decided: saved == null || resume, jumpToLine: null, sessionStart: null, sessionDone: false };
  });
  // Vừa bấm "Tụng tiếp", "Tụng ngay": lời bài tải xong là chữ chạy luôn.
  const [startNow] = useState(() => takeChantStart(id));
  // Mở từ kết quả tìm kiếm tới một mục giữa bài, như "Thần chú Vãng Sanh"; null khi mở cả bài.
  const [section] = useState(() => takeChantSection(id));
  // Chỗ tụng dở lúc mở bài: đang tụng dở thì không hỏi số biến, số phút mỗi ngày nữa.
  const openedWith = useRef(screen.saved);
  // Các dòng đang thấy trên màn hình: dòng đang xem cho thanh tiến độ, và chỗ chữ bắt đầu chạy.
  const [visibleLines, setVisibleLines] = useState<LineRange | null>(null);
  const visibleRef = useRef<LineRange | null>(null);

  const follow = readAlong.state.value;
  const reading = content?.reading ?? null;
  const pace = chantPace.value;
  // Văn cúng là một buổi lễ, Chú Đại Bi dài ngắn theo số biến: không chia theo số phút mỗi ngày.
  const byDays = chant != null && !chant.offering && content?.mantra == null;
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
  const finished = reading != null && reading.wordCount > 0 && follow.cursor >= reading.wordCount;
  // Đang ở đầu bài: chưa cuộn qua dòng đầu (phần đầu bài dài hơn màn hình thì có khi chưa thấy dòng nào).
  const atTop = visibleLines == null || visibleLines.first === 0;

  /** Tới dòng [target] để tụng từ đó: câu đó sáng lên, buổi tụng hôm nay tính lại từ đó. */
  const moveTo = (target: number) => {
    setScreen((state) => ({ ...state, decided: true, jumpToLine: target, sessionStart: target, sessionDone: false }));
    readAlong.selectLine(target, false);
  };

  const autoStartedAt = useRef<number | null>(null);
  /**
   * Cho chữ chạy theo cách bác tụng lần trước: tự chạy theo nhịp, hay đi từng câu; từ câu đang sáng, hay từ dòng đầu
   * [visible] nếu câu đó không còn trên màn hình. Bác chưa dùng cách nào thì thôi: câu đã sáng, bác tự cuộn mà tụng hay
   * bấm nút bác muốn. Chữ đang chạy rồi thì cứ chạy tiếp.
   */
  const runAsLastTime = (visible: LineRange | null) => {
    const mode = chantMode.peek();
    const { pacing, stepping } = readAlong.state.peek();
    if (mode == null || pacing || stepping) return;
    if (mode === 'PACE') {
      autoStartedAt.current = Date.now();
      readAlong.startPacing(visible, () => chantPace.peek());
    } else {
      readAlong.startStepping();
    }
    practice.onActivity();
  };

  const undoSession = useRef<SessionState | null>(null);
  const rememberSession = ({ sessionStart, sessionDone }: SessionState) => {
    if (readAlong.state.peek().undoCursor == null) undoSession.current = { sessionStart, sessionDone };
  };
  /**
   * Nhớ chỗ đang tụng trước khi nhảy sang chỗ khác, để có nút "Quay lại chỗ cũ" phòng khi bấm nhầm; thẻ hỏi tụng tiếp
   * còn hiện thì đó là chỗ dở lần trước. Mới ở vài dòng đầu, hay đã tụng hết bài, thì không cần.
   */
  const rememberPlace = () => {
    if (!reading || finished) return;
    if (resumeOffer) {
      rememberSession({ sessionStart: resumeOffer.line, sessionDone: false });
      readAlong.rememberPlace(reading.firstWordOf(resumeOffer.line));
    } else if (line >= MIN_RESUME_LINE) {
      rememberSession(screen);
      readAlong.rememberPlace(from);
    }
  };

  /** Chỗ đang tụng ở bài cũ ([word], [mantra]) khi bớt số biến làm mất biến đó, và chỗ đó ở bài mới ([now]). */
  const droppedTurn = useRef<{ mantra: Mantra; word: number; now: number } | null>(null);
  /**
   * Đổi số biến thần chú sang [count]: bài dài ra hay ngắn lại ở giữa, còn câu đang tụng, chỗ dở đã nhớ vẫn là câu đó.
   * Đang ở biến 15/21 mà bấm nhầm "3 biến" rồi bấm lại "21 biến" thì vẫn về biến 15, không mất công đếm.
   */
  const changeTurns = (count: number) => {
    setChantTurns(id, count);
    const mantra = content?.mantra;
    if (!parsed || !content || !mantra || count === mantra.turns) return;
    const next = new ChantContent(parsed, fill, count);
    // Chỗ dở lần trước khi thẻ hỏi tụng tiếp còn hiện, không thì chỗ đang tụng (hay đang xem).
    const here = resumeOffer ? content.reading.firstWordOf(resumeOffer.line) : from;
    const dropped = droppedTurn.current;
    const since = dropped ? here - dropped.now : -1;
    const start =
      dropped && since >= 0 && since <= SAME_PLACE_WORDS
        ? { mantra: dropped.mantra, word: dropped.word + since }
        : { mantra, word: here };
    const now = movedWord(start.word, start.mantra, count);
    const kept = next.mantra != null && movedWord(now, next.mantra, start.mantra.turns) === start.word;
    droppedTurn.current = kept ? null : { ...start, now };
    const moved = (word: number) => (word === here ? now : movedWord(word, mantra, count));
    const lineOf = (target: number) => {
      const word = content.reading.firstWordOf(target);
      return word < mantra.firstWord ? target : next.reading.lineOfWord(moved(word));
    };

    const saved = chantProgress.peek().get(id);
    const progressNow = saved && { line: lineOf(saved.line), lineCount: next.reading.lines.length };
    if (progressNow) saveChantProgress(id, progressNow.line, progressNow.lineCount);
    setTurns(count);
    readAlong.moveWords(moved);
    setScreen((state) => ({ ...state, saved: state.saved && progressNow ? progressNow : state.saved }));
    if (from < mantra.firstWord) return;
    // Đang xem phần thần chú hay phần sau: các dòng phía trên đã khác, đặt lại câu đang xem (thấy cả dòng "Biến 3/7").
    const target = next.reading.lineOfWord(moved(from));
    const top = next.reading.lines[target - 1]?.kind === 'TURN' ? target - 1 : target;
    const range = { first: top, last: target };
    visibleRef.current = range;
    setVisibleLines(range);
    setScreen((state) => ({ ...state, jumpToLine: top }));
  };

  // Mở từ "Tụng tiếp" ở Trang chủ, "Đang tụng dở" ở Của tôi, hay thông báo nhắc tụng thì tới ngay chỗ dở, không hỏi lại.
  // Vừa bấm nút thì chữ chạy luôn ([startNow]); bài chưa tụng lần nào mà còn câu phải hỏi trước (mỗi ngày tụng bao lâu,
  // họ tên) thì chờ bác trả lời.
  const opened = useRef(false);
  useEffect(() => {
    if (!content || opened.current) return;
    opened.current = true;
    const offer = resume && screen.saved ? content.resumeOffer(screen.saved) : null;
    if (offer) moveTo(offer.line);
    // Tới mục bác vừa tìm. Đang tụng dở chỗ khác thì chỉ là xem: chỗ dở, thẻ hỏi tụng tiếp vẫn còn, tới khi bác cho chữ
    // chạy ở đây (beginChanting, có nút "Quay lại chỗ cũ").
    const part = content.contents.find(({ title }) => title === section);
    if (part && screen.saved) {
      readAlong.selectLine(part.line, false);
      setScreen((state) => ({ ...state, jumpToLine: part.line }));
    } else if (part) {
      moveTo(part.line);
    }
    if (!startNow || chantMode.peek() == null || content.reading.wordCount === 0) return;
    if (!offer) {
      if (question != null) return;
      moveTo(0);
    }
    runAsLastTime(null);
  }, [content]);

  // Ghi lại chỗ đang tụng khi người tụng dừng tay một lúc; tụng hết bài thì thôi nhớ chỗ dở. Rời bài, ẩn trang thì ghi
  // ngay, không chờ.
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
      if (finished) removeChantProgress(id);
      else saveChantProgress(id, line, lineCount);
      savePlan();
    };
    pendingSave.current = run;
    const timer = window.setTimeout(run, SAVE_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [screen.decided, finished, line, lineCount, dailyMinutes, pace]);
  // Trang bị ẩn giữa lúc đang ở bài (khoá màn hình, sang việc khác): nhớ là đang mở bài này, để trang bị tắt rồi mở lại
  // ngay thì vào thẳng bài (reopenRecentChant trong actions.ts). Rời bài thì thôi nhớ, không báo gì.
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
   * Người tụng bắt đầu cho chữ chạy: từ đây ghi lại chỗ đang tụng. Lần đầu, hay tụng lại sau khi đã hết bài, thì buổi
   * tụng hôm nay bắt đầu ở chỗ chữ bắt đầu chạy (chỗ đang dừng, hay dòng đầu màn hình nếu đã cuộn đi chỗ khác).
   */
  const beginChanting = () => {
    // Chưa chọn ở thẻ hỏi tụng tiếp mà cho chữ chạy ở chỗ khác: chỗ dở lần trước vẫn quay lại được.
    if (resumeOffer) rememberPlace();
    const start = readAlong.startLine(visibleRef.current);
    setScreen((state) =>
      finished
        ? { ...state, decided: true, sessionStart: start, sessionDone: false }
        : { ...state, decided: true, sessionStart: state.sessionStart ?? start },
    );
  };

  const fieldSheet = useOverlay(`chant-field-${screenKey}`);
  const [request, setRequest] = useState<FieldRequest<FieldKey> | null>(null);
  const openFields = (start: FieldKey, guided: boolean, position?: Promise<GeolocationPosition>) => {
    // Họ tên, năm sinh, nơi ở cùng một bảng, có hàng ô các bước; pháp danh, thầy chủ lễ, nơi cúng một mình.
    const person: readonly FieldKey[] = PERSON_FIELDS;
    setRequest({ id: Date.now(), fields: person.includes(start) ? person : [start], start, guided, position });
    fieldSheet.show();
  };
  /** Bác cho biết nơi đang cúng (rỗng là xoá): đọc trong bài, và nhớ để lần sau cúng ở đó thì chạm một cái là xong. */
  const saveOfferingPlace = (answer: string) => {
    const given = { place: tidyPlace(answer), at: Date.now() };
    setOfferingPlace(given);
    rememberOfferingPlace(given);
  };
  const contentsSheet = useOverlay(`chant-contents-${screenKey}`);
  const contentsMinutes = useMemo(() => content?.contentsMinutes(pace) ?? [], [content, pace]);

  // Lần đầu mở bài có thần chú tụng nhiều biến (chưa tụng dở): hỏi tụng mấy biến.
  const askTurns = content?.mantra != null && openedWith.current == null && chantTurns.value[id] === undefined;
  const turnMinutes = useMemo(() => content?.turnMinutes(pace) ?? [], [content, pace]);
  const chooseTurns = (count: number) => {
    changeTurns(count);
    showText(`Bác tụng ${count} biến ${chant?.title ?? ''}. Đổi được ở nút Mục lục ở trên cùng.`, true);
    focusCurrentTitle();
  };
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
    const where = 'Đổi được ở nút Mục lục ở trên cùng.';
    if (minutes > 0) {
      setScreen((state) => ({ ...state, sessionDone: false }));
      setDailyChantMinutes(minutes);
      showText(`Mỗi ngày bác tụng ${approxDurationLabel(minutes)}, tụng tới đó chữ sẽ tự dừng. ${where}`, true);
    } else {
      showText(`Bác tụng cả bài, không chia theo ngày. ${where}`, true);
    }
    focusCurrentTitle();
  };
  // Thẻ hỏi trước khi tụng, ở đáy màn hình, mỗi lúc một câu hỏi: văn cúng thì đang cúng ở đâu (hỏi trước tiên, vì bấm
  // "Tụng từ đầu" là chữ chạy tới câu thưa ngay); có tụng tiếp chỗ dở không; Chú Đại Bi thì tụng mấy biến; bài dài thì
  // mỗi ngày tụng bao lâu; bài có chỗ xưng tên thì họ tên. Trừ câu hỏi tụng tiếp, chỉ hỏi ở đầu bài, lúc chưa tụng:
  // cuộn xuống là nhường chỗ cho các nút "Tự chạy", "Câu tiếp".
  const notStarted = atTop && !running && follow.cursor === 0;
  const lastPlace = lastOfferingPlace.value?.place;
  const question = notStarted && content?.hasPlaceBlank && place == null ? (
    <PlaceCard
      last={lastPlace && lastPlace !== AT_HOME ? lastPlace : null}
      onSpeak={() => openFields('PLACE', false)}
      onFind={() => openFields('PLACE', false, askPosition())}
      onPick={(picked) => {
        saveOfferingPlace(picked);
        // Cúng ở nhà mà chưa ghi nơi ở: hỏi luôn, để đọc "tại tư gia…".
        if (picked === AT_HOME && profile.address === '') openFields('ADDRESS', false);
        else focusCurrentTitle();
      }}
      onLater={() => {
        setOfferingPlace({ place: '', at: Date.now() });
        focusCurrentTitle();
      }}
    />
  ) : resumeOffer ? (
    <ResumeCard
      offer={resumeOffer}
      onResume={() => {
        unlockBell();
        moveTo(resumeOffer.line);
        runAsLastTime(null);
        focusCurrentTitle();
      }}
      onStartOver={() => {
        unlockBell();
        rememberPlace();
        moveTo(0);
        runAsLastTime(null);
        focusCurrentTitle();
      }}
    />
  ) : notStarted && askTurns ? (
    <TurnsCard title={chant?.title ?? ''} minutes={turnMinutes} onChoose={chooseTurns} />
  ) : notStarted && askDaily ? (
    <DailyPortionCard minutes={totalMinutes} onChoose={chooseDaily} />
  ) : notStarted && askName ? (
    <AskNameCard
      where="bài tụng"
      onSpeak={() => openFields(PERSON_FIELDS[0], true)}
      onLater={() => {
        updatePrayerProfile((old) => ({ ...old, askDismissed: true }));
        focusCurrentTitle();
      }}
    />
  ) : null;
  // Dòng đánh dấu hết buổi tụng hôm nay (buổi tụng tới hết bài thì không cần), hay các nút chọn số biến dưới tiêu đề
  // phần thần chú. Giữ nguyên hàm khi dòng và chữ ghi trên đó không đổi, để chữ chạy thì các khối dòng khác không phải
  // vẽ lại.
  const endLine = daySession && daySession.endLine < lastLine ? daySession.endLine : null;
  const endLabel = daySession ? approxDurationLabel(daySession.minutes) : '';
  const turnsLine = content?.mantra?.headingLine ?? null;
  const latestChangeTurns = useLatest(changeTurns);
  const belowLine = useMemo(() => {
    if (turnsLine != null) {
      const choose = (count: number) => latestChangeTurns.current(count);
      return (index: number) =>
        index === turnsLine ? <TurnChoices turns={turns} minutes={turnMinutes} onChoose={choose} /> : null;
    }
    if (endLine == null) return null;
    return (index: number) => (index === endLine ? <SessionEndMarker label={endLabel} /> : null);
  }, [endLine, endLabel, turnsLine, turns, turnMinutes]);

  if (!chant && catalogIndex.value) return <NotFoundScreen />;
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
            if (autoStartedAt.current != null && Date.now() - autoStartedAt.current < REGRET_MS) setChantMode(null);
          } else {
            setChantMode('PACE');
            beginChanting();
            readAlong.startPacing(visibleRef.current, () => chantPace.peek());
          }
          autoStartedAt.current = null;
        }}
        onPaceChange={(changed) => {
          unlockBell();
          setChantPace(changed);
        }}
        onStep={() => {
          unlockBell();
          setChantMode('STEP');
          beginChanting();
          readAlong.step(visibleRef.current, chantPace.peek());
          practice.onActivity();
        }}
        onStepBack={() => {
          readAlong.stepBack();
          practice.onActivity();
        }}
        onUndoJump={() => {
          const before = undoSession.current;
          if (before) setScreen((state) => ({ ...state, ...before }));
          readAlong.undoJump();
        }}
        onSelectLine={(target) => {
          rememberSession(screen);
          readAlong.selectLine(target);
        }}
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
                recordings={recordings}
                onListen={() => {
                  // Màn đang phát mở lên trên thì màn này vẫn hiện: không dừng thì chữ chạy, chuông lẫn tiếng kinh.
                  readAlong.stop();
                  readAlong.stopStepping();
                  listenToSutra(recordings);
                }}
                isFavorite={favoriteChantSet.value.has(id)}
                onToggleFavorite={() => toggleFavoriteChant(id)}
                place={content.hasPlaceBlank ? (place ?? '') : null}
                onChangePlace={() => openFields('PLACE', false)}
              />
              <InAppNotice why="chỗ tụng dở chỉ được nhớ ở đây, và không thêm được Nghe Kinh ra màn hình chính." />
            </>
          )
        }
        progress={progress}
        onOpenContents={lastLine >= 0 ? contentsSheet.show : null}
        jumpToLine={screen.jumpToLine}
        onJumpHandled={() => setScreen((state) => ({ ...state, jumpToLine: null }))}
        belowLine={belowLine}
        question={question}
        questionOnly={atTop}
        onMarkClick={(key) => {
          if (key === 'PLACE' || (isEditableBlank(key) && isProfileBlank(key))) openFields(key, false);
        }}
      />
      <PrayerFieldSheet
        open={fieldSheet.open}
        request={request}
        value={(field) => (field === 'PLACE' ? placeLabel(place ?? '') : profileField(prayerProfile.value, field))}
        onSave={(field, value) => {
          if (field === 'PLACE') saveOfferingPlace(value);
          else updatePrayerProfile((old) => withProfileField(old, field, value));
        }}
        onClose={fieldSheet.hide}
      />
      {content && (
        <ChantContentsSheet
          open={contentsSheet.open}
          onClose={contentsSheet.hide}
          contents={content.contents}
          contentsMinutes={contentsMinutes}
          // Chưa chọn ở thẻ hỏi tụng tiếp thì mục đang tụng là mục có chỗ dở lần trước.
          currentLine={resumeOffer ? resumeOffer.line : line}
          totalMinutes={totalMinutes}
          turns={content.mantra ? { turns, minutes: turnMinutes, onChoose: changeTurns } : null}
          dailyMinutes={dailyMinutes}
          session={daySession}
          onJump={(target) => {
            contentsSheet.hide();
            unlockBell();
            rememberPlace();
            moveTo(target);
            runAsLastTime(null);
          }}
          onContinue={() => {
            contentsSheet.hide();
            unlockBell();
            if (resumeOffer) {
              moveTo(resumeOffer.line);
              runAsLastTime(null);
            } else if (chantMode.peek() != null && !running) {
              beginChanting();
              runAsLastTime(visibleRef.current);
            }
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
 * Đầu bài, gọn để lời tụng hiện ra sớm: tên bài, lời giới thiệu ngắn, nguồn bản dịch, nút lưu vào "Của tôi", nút gửi,
 * và nút "Nghe kinh này" khi trang có bài nghe của cùng bộ kinh ([recordings]). Văn cúng thì có nút ghi hay đổi nơi
 * đang cúng ([place]: rỗng khi chưa ghi, null khi bài không đọc nơi cúng). Cách dùng hai nút "Tự chạy", "Câu tiếp" chỉ
 * ghi tới khi bác đã dùng. Sách không ghi dấu chuông thì ghi rõ chỗ thỉnh chuông do trang tự đặt.
 * Bài có lời giới thiệu dài của người soạn thì gấp sẵn dưới cùng, bác muốn đọc mới mở: đó không phải lời tụng, để mở
 * sẵn thì phải cuộn mãi mới tới lời tụng.
 */
function ChantHeader({
  content,
  recordings,
  onListen,
  isFavorite,
  onToggleFavorite,
  place,
  onChangePlace,
}: {
  content: ChantContent;
  recordings: readonly Track[];
  onListen: () => void;
  isFavorite: boolean;
  onToggleFavorite: () => void;
  place: string | null;
  onChangePlace: () => void;
}) {
  const { chant, source } = content;
  const hasText = content.reading.lines.length > 0;
  // Giữ nguyên trong lần mở này: vừa bấm "Tự chạy" mà lời dặn biến mất thì chữ nhảy lên.
  const [showHowTo] = useState(() => chantMode.peek() == null);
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
          <span class="t-label-large">{isFavorite ? 'Đã lưu' : 'Lưu vào Của tôi'}</span>
        </button>
        <button type="button" class="tonal-button chant-header__action pressable" onClick={() => shareChant(chant)}>
          <Icon name="share" size={18} />
          <span class="t-label-large">Gửi người thân</span>
        </button>
        {recordings.length > 0 && (
          <button type="button" class="tonal-button chant-header__action pressable" onClick={onListen}>
            <Icon name="headphones" size={18} />
            <span class="t-label-large">Nghe kinh này</span>
          </button>
        )}
      </div>
      {place != null && (
        <button
          type="button"
          class="tonal-button chant-header__action chant-header__place pressable"
          onClick={onChangePlace}
        >
          <Icon name="place" size={18} />
          <span class="t-label-large">{place ? `Nơi cúng: ${placeLabel(place)}` : 'Ghi nơi cúng'}</span>
          {place && <span class="t-label-large chant-header__change">Đổi</span>}
        </button>
      )}
      {!hasText && <p class="t-body-large chant-header__hint">Bài này chưa có lời để tụng theo.</p>}
      {hasText && showHowTo && (
        <p class="t-body-large chant-header__hint">
          Bấm “Tự chạy” để chữ tự chạy theo nhịp, hoặc “Câu tiếp” để tự sang từng câu.
        </p>
      )}
      {hasText && content.inferredBells && (
        <p class="t-body-medium chant-header__hint">
          Sách không ghi chỗ thỉnh chuông, nên chuông tự thỉnh sau mỗi câu “Nam mô…”, cuối mỗi phần và ba tiếng cuối bài.
        </p>
      )}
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

/**
 * Mở một bài văn cúng là hỏi bác đang cúng ở đâu (chỉ có ở bản web): nói hay gõ, hay để máy tìm chỗ bác đang đứng; còn
 * cúng ở nhà, hay lại ở chỗ lần trước ([last]; null khi chưa có), thì chạm một cái là xong.
 */
function PlaceCard({
  last,
  onSpeak,
  onFind,
  onPick,
  onLater,
}: {
  last: string | null;
  onSpeak: () => void;
  onFind: () => void;
  onPick: (place: string) => void;
  onLater: () => void;
}) {
  const id = useId();
  return (
    <section class="ask-card ask-card--place" aria-labelledby={`${id}-title`}>
      <p id={`${id}-title`} class="t-title-medium">
        Bác đang cúng ở đâu?
      </p>
      <p class="t-body-large ask-card__text">Trong bài sẽ đọc đúng nơi này.</p>
      <div class={last ? 'place-ask place-ask--again' : 'place-ask'}>
        <button type="button" class="filled-button pressable place-ask__wide" onClick={onSpeak}>
          <Icon name={speechSupported ? 'mic' : 'keyboard'} />
          <span>{speechSupported ? 'Nói hay gõ nơi cúng' : 'Ghi nơi cúng'}</span>
        </button>
        {canFindPlace && (
          <button type="button" class="outlined-button pressable place-ask__wide" onClick={onFind}>
            <Icon name="myLocation" />
            <span>Lấy chỗ bác đang đứng</span>
          </button>
        )}
        {last && (
          <button type="button" class="outlined-button pressable place-ask__last" onClick={() => onPick(last)}>
            <Icon name="replay" />
            <span class="clamp-2">Như lần trước: {last}</span>
          </button>
        )}
        <button type="button" class="outlined-button pressable" onClick={() => onPick(AT_HOME)}>
          <Icon name="home" />
          <span>Tại nhà</span>
        </button>
        <button type="button" class="outlined-button pressable" onClick={onLater}>
          Để sau
        </button>
      </div>
    </section>
  );
}

/** Các mức số phút tụng mỗi ngày ở thẻ hỏi bài dài (như ở Mục lục, trừ "Không giới hạn": nút riêng bên dưới). */
const DAILY_CHOICES = [15, 30, 45, 60] as const;

/**
 * Lần đầu mở một bài dài (như Kinh Địa Tạng, khoảng 5 giờ 50 phút): hỏi mỗi ngày bác muốn tụng bao lâu (chỉ có ở bản
 * web). Chọn số phút thì cuối buổi có dòng đánh dấu và chữ tự dừng ở đó, như chọn ở Mục lục; "Tụng cả bài" thì không
 * chia. Hỏi một lần thôi; chọn xong thì thông báo cho biết đổi lại ở đâu.
 */
function DailyPortionCard({ minutes, onChoose }: { minutes: number; onChoose: (minutes: number) => void }) {
  const id = useId();
  return (
    <section class="ask-card" aria-labelledby={`${id}-title`}>
      <p id={`${id}-title`} class="t-title-medium">
        Bài này dài {approxDurationLabel(minutes)}. Mỗi ngày bác muốn tụng bao lâu?
      </p>
      <div class="daily-ask">
        {DAILY_CHOICES.map((choice) => (
          <button key={choice} type="button" class="filled-button pressable" onClick={() => onChoose(choice)}>
            {choice === 60 ? '1 giờ' : `${choice} phút`}
          </button>
        ))}
        <button type="button" class="outlined-button pressable daily-ask__whole" onClick={() => onChoose(0)}>
          Tụng cả bài, không chia
        </button>
      </div>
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
    <section class="ask-card" aria-label="Tụng tiếp chỗ dở lần trước">
      <p class="t-title-medium clamp-3">
        Lần trước tụng tới {percentLabel(offer.fraction)}
        {offer.partTitle ? ` · ${offer.partTitle}` : ''}
      </p>
      <p class="t-body-large clamp-2 ask-card__excerpt">“{offer.excerpt}”</p>
      <div class="ask-card__actions">
        <button type="button" class="outlined-button pressable" onClick={onStartOver}>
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

/**
 * Thông tin người tụng điền vào các chỗ trống của lời kinh; [date] là hôm nay, để tính tuổi và ghi ngày cúng, [place]
 * là nơi đang cúng.
 */
function toChantFill(profile: PrayerProfile, date: LocalDate, place: string): ChantFill {
  return {
    name: profile.name,
    birthYear: profile.birthYear,
    address: profile.address,
    dharmaName: profile.dharmaName,
    master: profile.master,
    currentYear: date.year,
    date: lunarDateLabel(date),
    place,
  };
}

import { Fragment, type ComponentChildren, type RefObject } from 'preact';
import { memo } from 'preact/compat';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { overlays } from '../../app/nav';
import { isDarkTheme } from '../../app/appearance';
import { readingAppearance } from '../../data/userData';
import { approxDurationLabel } from '../../domain/durations';
import { PACE_SPEED_ORDER, PACE_SPEEDS, type ChantPace } from '../../domain/pace';
import type { ReadingLine, ReadPosition } from '../../domain/readingText';
import { percentLabel } from '../../domain/text';
import * as player from '../../player/engine';
import { changeReadingTextSize, chantingNow, liveReadingTextSize } from '../../reading/practice';
import type { LineRange, ReadAlongUiState } from '../../reading/readAlong';
import { Spinner } from '../components/Spinner';
import { useLatest, useOverlay, usePresence } from '../hooks';
import { Icon } from '../Icon';
import { ReadingAppearanceSheet, TextSizeButtons, type ReadingView } from './ReadingAppearanceSheet';
import { LineView } from './LineView';
import './Reading.css';

/**
 * Thanh tiến độ dưới thanh tiêu đề: phần đã tụng (0 đến 1), tên phần đang tụng (quyển, phẩm…) nếu có, và số phút còn
 * lại theo nhịp đang chọn ([minutesLeft] null thì không ghi). [turn] là biến đang tụng của thần chú tụng nhiều biến
 * ("Biến 3/7"), null với phần khác.
 */
export interface ReadingProgressBar {
  readonly fraction: number;
  readonly turn: string | null;
  readonly partTitle: string | null;
  readonly minutesLeft: number | null;
}

export interface ReadingScreenProps {
  /** Số của màn hình trong lịch sử, để tên các bảng kéo lên của màn này không trùng màn khác. */
  readonly screenKey: number;
  /** Màn hình này đang hiện trên cùng (phím bấm chỉ tác dụng khi đó). */
  readonly active: boolean;
  readonly title: string;
  /** Các dòng của bài; null khi bài đang tải thì chỉ hiện thanh tiêu đề. */
  readonly lines: readonly ReadingLine[] | null;
  /** Bài đang được chia dòng (bộ kinh dài): hiện vòng xoay chờ dưới thanh tiêu đề. */
  readonly loading?: boolean;
  readonly readAlong: ReadAlongUiState;
  /** Việc người dùng làm, "đọc" hay "tụng", dùng trong lời nhắc. */
  readonly verb: string;
  readonly pace: ChantPace;
  readonly onBack: () => void;
  readonly onTogglePace: () => void;
  readonly onPaceChange: (pace: ChantPace) => void;
  readonly onStep: () => void;
  readonly onStepBack: () => void;
  readonly onUndoJump: () => void;
  readonly onSelectLine: (line: number) => void;
  /** Các dòng đang thấy trên màn hình đổi (khi cuộn, hay khi đổi câu ở cách xem từng câu). */
  readonly onVisibleLinesChange: (lines: LineRange) => void;
  /** Phần đầu bài (tên bài, lời dặn), cuộn cùng bài. */
  readonly header: ComponentChildren;
  readonly progress?: ReadingProgressBar | null;
  readonly onOpenContents?: (() => void) | null;
  /** Cuộn ngay tới dòng này (như khi chọn tụng tiếp chỗ dở), xong thì gọi [onJumpHandled]. */
  readonly jumpToLine?: number | null;
  readonly onJumpHandled?: () => void;
  /** Thêm nội dung ngay dưới một dòng, như các nút chọn điều cầu nguyện. */
  readonly belowLine?: ((index: number) => ComponentChildren) | null;
  /** Thẻ hỏi trước khi cho chữ chạy (.ask-card), như có tụng tiếp chỗ dở không, ở ngay trên các nút cho chữ chạy. */
  readonly question?: ComponentChildren;
  /** Chỉ hiện thẻ hỏi, chưa hiện "Tự chạy", "Câu tiếp": bác trả lời xong đã, đỡ phải chọn giữa bốn nút. */
  readonly questionOnly?: boolean;
  /** Chạm vào một đoạn được đánh dấu trong dòng (LineMark.key), như chỗ tên người khấn trong văn khấn. */
  readonly onMarkClick?: ((key: string) => void) | null;
}

/**
 * Màn hình đọc chữ to dùng chung cho văn khấn và bài tụng (ReadingScreen.kt bên Android): chỉnh cỡ chữ bằng nút A−/A+
 * hoặc chụm, mở hai ngón tay; đổi nền, kiểu chữ và cách hiện (cả bài hay từng câu) bằng nút "Aa". Hai cách cho chữ
 * chạy: "Tự chạy" (chữ sáng dần theo nhịp, có đếm ngược và tiếng chuông), hoặc "Câu tiếp" (người tụng tự bấm sang câu
 * theo sức mình; phím mũi tên, phím cách, bút lật trang cũng sang câu được). Câu đang tụng tô nền đậm, chữ đang tụng có
 * ô sáng riêng, câu đã tụng mờ đi, và bài tự cuộn theo.
 */
export function ReadingScreen(props: ReadingScreenProps) {
  const { screenKey, active, lines, readAlong } = props;
  const textSize = liveReadingTextSize.value;
  const appearance = readingAppearance.value;
  const appearanceSheet = useOverlay(`reading-appearance-${screenKey}`);
  // Cách hiện chữ của lần mở bài này: bài nào cũng mở ra ở "Cả bài", chọn "Từng câu" chỉ giữ tới lúc rời bài.
  const [view, setView] = useState<ReadingView>('ALL');
  // Dòng đầu tiên đang thấy ở cách xem cả bài: chuyển sang xem từng câu thì hiện câu đó.
  const [viewLine, setViewLine] = useState(0);
  const [viewLastLine, setViewLastLine] = useState<number | null>(null);
  const dark = appearance.theme === 'NIGHT' || (appearance.theme === 'APP' && isDarkTheme.value);
  const keysEnabled = active && overlays.value.length === 0;
  useStepKeys(keysEnabled, readAlong.stepping, props.onStep, props.onStepBack);
  const controls = useRef<HTMLDivElement>(null);
  useControlsClearance(controls, active && lines != null && lines.length > 0);
  // Đang chờ bác trả lời thẻ hỏi: các nút cho chữ chạy chưa hiện.
  const asking = props.question != null && props.questionOnly === true;
  // Đã hết bài, còn đang ở cuối bài: bấm nút là tụng lại từ đầu (ReadAlongSession.startCursor). Cuộn lên chỗ khác thì
  // chữ bắt đầu ở chỗ đang xem, nên thôi nhắc.
  const atEnd =
    readAlong.finished &&
    (view === 'LINE' || viewLastLine == null || readAlong.position == null || viewLastLine >= readAlong.position.line);

  const classes = [
    'reading',
    `reading--${appearance.theme.toLowerCase().replace('_', '-')}`,
    dark ? 'reading--dark' : 'reading--light',
    appearance.bold ? 'reading--bold' : '',
    appearance.serif ? 'reading--serif' : '',
    appearance.wideSpacing ? 'reading--wide' : '',
    // Thanh phát nhỏ đang hiện ngay dưới màn hình đọc.
    player.currentTrack.value != null && !chantingNow.value ? 'reading--chrome-below' : '',
  ];
  const style = { '--rt': `${textSize / 16}rem`, '--rt-px': `${textSize}px` };
  const latest = useLatest(props);
  const onVisibleLinesChange = useMemo(
    () => (range: LineRange) => {
      setViewLine(range.first);
      setViewLastLine(range.last);
      latest.current.onVisibleLinesChange(range);
    },
    [],
  );

  return (
    <div class={classes.filter(Boolean).join(' ')} style={style}>
      <ReadingHeader
        title={props.title}
        textSize={textSize}
        onBack={props.onBack}
        onOpenAppearance={appearanceSheet.show}
        progress={lines ? props.progress ?? null : null}
        onOpenContents={lines ? props.onOpenContents ?? null : null}
      />
      {!lines && props.loading && (
        <div class="reading-loading">
          <Spinner size={40} stroke={4} color="var(--primary)" />
        </div>
      )}
      {lines && (
        <div class="reading-body">
          {view === 'LINE' && lines.length > 0 ? (
            <ReadingSingleLine
              lines={lines}
              focusLine={Math.min(Math.max(readAlong.position?.line ?? viewLine, 0), lines.length - 1)}
              position={readAlong.position}
              textSize={textSize}
              // Chạm vào vùng chữ là "Câu tiếp"; đang tự chạy thì không, để khỏi chạm nhầm.
              onTap={readAlong.pacing || asking ? null : props.onStep}
              onMarkClick={props.onMarkClick ?? null}
              onFocusLineChange={(line) => latest.current.onVisibleLinesChange({ first: line, last: line })}
              jumpToLine={props.jumpToLine ?? null}
              onJumpHandled={(line) => {
                setViewLine(line);
                latest.current.onJumpHandled?.();
              }}
            />
          ) : (
            <ReadingAllLines
              lines={lines}
              position={readAlong.position}
              textSize={textSize}
              selectable={readAlong.pacing || readAlong.stepping}
              header={props.header}
              belowLine={props.belowLine ?? null}
              onSelectLine={props.onSelectLine}
              onMarkClick={props.onMarkClick ?? null}
              onVisibleLinesChange={onVisibleLinesChange}
              jumpToLine={props.jumpToLine ?? null}
              onJumpHandled={() => latest.current.onJumpHandled?.()}
              startLine={viewLine}
            />
          )}
          {readAlong.countdown != null && <CountdownOverlay count={readAlong.countdown} />}
          {lines.length > 0 && (
            <div class="reading-controls" ref={controls}>
              {props.question}
              {!asking && (
                <FollowControls
                  readAlong={readAlong}
                  atEnd={atEnd}
                  verb={props.verb}
                  onTogglePace={props.onTogglePace}
                  onStep={props.onStep}
                  onStepBack={props.onStepBack}
                  onUndoJump={props.onUndoJump}
                />
              )}
            </div>
          )}
        </div>
      )}
      {lines && lines.length > 0 && (
        <PacingBar
          visible={readAlong.pacing}
          pace={props.pace}
          onStop={props.onTogglePace}
          onPaceChange={props.onPaceChange}
        />
      )}
      <ReadingAppearanceSheet
        open={appearanceSheet.open}
        onClose={appearanceSheet.hide}
        appearance={appearance}
        view={view}
        onViewChange={setView}
      />
    </div>
  );
}

/**
 * Phần đầu màn hình đọc, gom gọn để dành chỗ cho chữ kinh. Hàng trên: nút quay lại, tên bài, các nút A−, A+, Aa. Hàng
 * dưới: "Đã tụng 42% · còn 25 phút", tên phần đang tụng nếu bài chia phần, và nút "Mục lục" ghi rõ chữ (bên
 * Android là một hình danh sách ở hàng trên, người lớn tuổi khó đoán); chạm vào đâu trên hàng cũng mở mục lục. Dưới cùng
 * là vạch tiến độ mỏng. Điện thoại xoay ngang thì hai hàng gom làm một.
 */
function ReadingHeader({
  title,
  textSize,
  onBack,
  onOpenAppearance,
  progress,
  onOpenContents,
}: {
  title: string;
  textSize: number;
  onBack: () => void;
  onOpenAppearance: () => void;
  progress: ReadingProgressBar | null;
  onOpenContents: (() => void) | null;
}) {
  // Nhiều nhất hai hàng chữ; không đủ chỗ thì cắt bớt tên phần, phần đã tụng và thời gian còn lại vẫn đủ. Đang tụng
  // thần chú nhiều biến thì ghi biến thứ mấy trước tiên: đó là điều bác cần xem nhất lúc đó.
  const status = progress && (
    <span class="reading-header__status t-title-small clamp-2">
      {[
        progress.turn,
        `${progress.turn ? 'đã' : 'Đã'} tụng ${percentLabel(progress.fraction)}`,
        // Bỏ chữ "khoảng" cho gọn: nút "Mục lục" chiếm chỗ, chữ to thì hàng này dễ bị cắt.
        progress.minutesLeft != null
          ? `còn ${approxDurationLabel(progress.minutesLeft).replace('khoảng ', '')}`
          : null,
        progress.partTitle?.trim(),
      ]
        .filter(Boolean)
        .join(' · ')}
    </span>
  );
  return (
    <header class="reading-header">
      <div class="reading-header__row">
        {/* data-no-fullscreen: chạm nút quay lại thì không vào kín màn hình (sắp rời màn đọc rồi). */}
        <button type="button" class="icon-button pressable" onClick={onBack} aria-label="Quay lại" data-no-fullscreen>
          <Icon name="arrowBack" />
        </button>
        <h1 class="reading-header__title clamp-1">{title}</h1>
        <TextSizeButtons textSize={textSize} />
        <button
          type="button"
          class="reading-tonal pressable"
          onClick={onOpenAppearance}
          aria-label="Đổi nền, kiểu chữ và cách hiện"
        >
          <span class="reading-aa" aria-hidden="true">
            Aa
          </span>
        </button>
      </div>
      {progress && (
        <>
          {onOpenContents ? (
            <button type="button" class="reading-header__progress" onClick={onOpenContents}>
              {status}{' '}
              <span class="reading-header__contents">
                <Icon name="list" size={22} />
                <span class="t-title-small">Mục lục</span>
              </span>
            </button>
          ) : (
            <p class="reading-header__progress">{status}</p>
          )}
          <div
            class="reading-progress"
            role="progressbar"
            aria-label="Phần đã tụng"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(progress.fraction * 100)}
          >
            <span style={{ transform: `scaleX(${Math.min(1, Math.max(0, progress.fraction))})` }} />
          </div>
        </>
      )}
    </header>
  );
}

/** Số dòng mỗi khối: khối ở xa chỗ đang xem thì trình duyệt khỏi phải xếp chữ (bài sám có hàng nghìn dòng). */
const CHUNK_LINES = 40;

/**
 * Cả bài: các dòng đang đọc tô sáng và tự cuộn theo. Chữ chạy tới dòng nào thì cuộn dòng đó lên khoảng một phần ba
 * khung, để vẫn thấy vài dòng kế tiếp; dòng dài mà hàng chữ đang đọc xuống quá nửa khung thì cuộn tiếp. Nhảy tới một
 * dòng (tụng tiếp, mục lục) thì đặt dòng đó lên đầu khung.
 */
function ReadingAllLines({
  lines,
  position,
  textSize,
  selectable,
  header,
  belowLine,
  onSelectLine,
  onMarkClick,
  onVisibleLinesChange,
  jumpToLine,
  onJumpHandled,
  startLine,
}: {
  lines: readonly ReadingLine[];
  position: ReadPosition | null;
  textSize: number;
  selectable: boolean;
  header: ComponentChildren;
  belowLine: ((index: number) => ComponentChildren) | null;
  onSelectLine: (line: number) => void;
  onMarkClick: ((key: string) => void) | null;
  onVisibleLinesChange: (lines: LineRange) => void;
  jumpToLine: number | null;
  onJumpHandled: () => void;
  /** Dòng đang xem khi mở cách xem này (từ cách xem từng câu quay lại): cuộn tới đó. */
  startLine: number;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const latest = useLatest({ selectable, onSelectLine, onMarkClick, onVisibleLinesChange });
  usePinchToResize(scroller, textSize);

  // Báo các dòng đang thấy mỗi khi cuộn hay khung đổi cỡ.
  useEffect(() => {
    const element = scroller.current;
    if (!element) return;
    let frame = 0;
    let last = '';
    const report = () => {
      frame = 0;
      const range = visibleLineRange(element);
      if (!range) return;
      const key = `${range.first}:${range.last}`;
      if (key === last) return;
      last = key;
      latest.current.onVisibleLinesChange(range);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(report);
    };
    element.addEventListener('scroll', schedule, { passive: true });
    const observer = new ResizeObserver(schedule);
    observer.observe(element);
    schedule();
    return () => {
      element.removeEventListener('scroll', schedule);
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [lines]);

  const placing = useRef(0);
  /** Đặt dòng [line] cách mép trên khung [gap] px, không cuộn từ từ: tới được cả dòng ở rất xa. */
  const place = (line: number, gap = TOP_GAP) => {
    const element = scroller.current;
    if (!element) return;
    cancelAnimationFrame(placing.current);
    let frames = 0;
    // Khối chữ ở xa chưa được xếp nên chỉ ước chiều cao: đặt dòng vào chỗ, rồi chỉnh lại vài khung hình sau khi các
    // khối quanh đó đã xếp xong.
    const step = () => {
      const target = element.querySelector<HTMLElement>(`[data-line="${line}"]`);
      if (target) {
        const delta = target.getBoundingClientRect().top - element.getBoundingClientRect().top - gap;
        if (Math.abs(delta) > 2) element.scrollTop += delta;
      }
      if (++frames < 6) placing.current = requestAnimationFrame(step);
    };
    step();
  };
  // Mở lại cách xem cả bài: về dòng đang xem ở cách xem từng câu.
  useLayoutEffect(() => {
    if (startLine > 0 && !position) place(startLine);
    return () => cancelAnimationFrame(placing.current);
  }, []);
  /** Dòng đang tụng đã cuộn tới rồi. */
  const followedLine = useRef<number | null>(null);
  useLayoutEffect(() => {
    if (jumpToLine == null) return;
    place(jumpToLine);
    // Câu vừa sáng ở chỗ mới nằm ngay đầu khung rồi, khỏi cuộn theo chữ nữa.
    followedLine.current = position?.line ?? null;
    onJumpHandled();
  }, [jumpToLine]);

  // Chữ chạy sang dòng mới: cuộn dòng đó lên một phần ba khung. Cùng dòng mà hàng chữ đang đọc xuống quá nửa khung
  // (dòng dài, chữ to): cuộn tiếp cho hàng đó lên lại một phần ba.
  useLayoutEffect(() => {
    const element = scroller.current;
    const line = position?.line ?? null;
    if (!element || line == null) {
      followedLine.current = null;
      return;
    }
    const view = element.getBoundingClientRect();
    const height = element.clientHeight;
    if (line !== followedLine.current) {
      const before = followedLine.current;
      followedLine.current = line;
      const target = element.querySelector<HTMLElement>(`[data-line="${line}"]`);
      if (!target) return;
      const top = target.getBoundingClientRect().top - view.top;
      // Vừa nhảy tới chỗ này, câu kế còn ở nửa trên khung: để yên, kẻo chữ lùi xuống giữa lúc đang tụng.
      if (before != null && line > before && top >= 0 && top <= height / 3) return;
      // Chỗ ở xa (quay lại chỗ cũ, tụng lại từ đầu): đặt thẳng, vì cuộn từ từ qua các khối chưa xếp chữ thì tới sai chỗ.
      if (Math.abs(top) > height * 3) place(line, height / 3);
      else element.scrollTo({ top: element.scrollTop + top - height / 3, behavior: 'smooth' });
      return;
    }
    const word = element.querySelector<HTMLElement>('.rl-line--current .rl-word');
    if (!word) return;
    const top = word.getBoundingClientRect().top - view.top;
    if (top > height / 2) {
      element.scrollTo({ top: element.scrollTop + top - height / 3, behavior: 'smooth' });
    }
  }, [position]);

  const onClick = (event: MouseEvent) => {
    const target = event.target as Element;
    const mark = target.closest<HTMLElement>('[data-mark]');
    const handlers = latest.current;
    if (mark && handlers.onMarkClick) {
      handlers.onMarkClick(mark.dataset.mark ?? '');
      return;
    }
    if (!handlers.selectable) return;
    const line = target.closest<HTMLElement>('[data-line]');
    if (line) handlers.onSelectLine(Number(line.dataset.line));
  };

  const readLine = position?.line ?? -1;
  const width = window.innerWidth - 48;
  const chunks: number[] = [];
  for (let start = 0; start < lines.length; start += CHUNK_LINES) chunks.push(start);
  return (
    <div
      ref={scroller}
      class={selectable ? 'reading-scroll reading-scroll--selectable' : 'reading-scroll'}
      onClick={onClick}
      onKeyDown={onMarkKey}
    >
      <div class="reading-content">
        {header}
        {chunks.map((start) => {
          const end = Math.min(start + CHUNK_LINES, lines.length);
          return (
            <LineChunk
              key={start}
              lines={lines}
              start={start}
              end={end}
              position={position && position.line >= start && position.line < end ? position : null}
              readCount={readLine < 0 ? 0 : Math.min(Math.max(readLine - start, 0), end - start)}
              markClickable={onMarkClick != null}
              belowLine={belowLine}
              estimate={estimateHeight(lines, start, end, textSize, width)}
            />
          );
        })}
      </div>
    </div>
  );
}

interface LineChunkProps {
  lines: readonly ReadingLine[];
  start: number;
  end: number;
  /** Chỗ đang đọc, chỉ khi dòng đang đọc nằm trong khối này. */
  position: ReadPosition | null;
  /** Số dòng đầu khối đã đọc qua. */
  readCount: number;
  markClickable: boolean;
  belowLine: ((index: number) => ComponentChildren) | null;
  /** Chiều cao ước chừng (px) khi khối chưa được xếp chữ. */
  estimate: number;
}

/**
 * Một khối dòng liền nhau. Chữ chạy sang chữ mới thì chỉ khối có dòng đang đọc vẽ lại; các khối khác giữ nguyên.
 */
const LineChunk = memo(function LineChunk({
  lines,
  start,
  end,
  position,
  readCount,
  markClickable,
  belowLine,
  estimate,
}: LineChunkProps) {
  const items: ComponentChildren[] = [];
  for (let index = start; index < end; index++) {
    items.push(
      <Fragment key={index}>
        <LineView
          line={lines[index]}
          index={index}
          afterHeading={lines[index - 1]?.kind === 'HEADING'}
          position={position?.line === index ? position : null}
          isRead={index - start < readCount}
          markClickable={markClickable}
        />
        {belowLine?.(index)}
      </Fragment>,
    );
  }
  return (
    <div class="rl-chunk" style={{ containIntrinsicSize: `auto ${Math.round(estimate)}px` }}>
      {items}
    </div>
  );
});

/** Chiều cao ước chừng của các dòng [start, end) khi chưa xếp chữ: số hàng chữ theo độ dài dòng và cỡ chữ. */
function estimateHeight(lines: readonly ReadingLine[], start: number, end: number, textSize: number, width: number) {
  const charsPerRow = Math.max(8, width / (textSize * 0.5));
  const row = textSize * 1.6;
  let height = 0;
  for (let index = start; index < end; index++) {
    const line = lines[index];
    height += Math.ceil((line.text.length + 2) / charsPerRow) * row + textSize * 0.45 + 8;
  }
  return height;
}

/**
 * Các dòng đang thấy trong khung cuộn: tìm khối đang thấy trước, rồi tìm dòng trong khối. Dòng chỉ còn thò mép dưới
 * trong khoảng [TOP_GAP] trên cùng thì không tính: nhảy tới một dòng (tụng tiếp, mục lục) là đặt dòng đó cách mép trên
 * [TOP_GAP], nên mép dòng phía trên có thể còn thấy; tính cả nó thì chỗ dở lưu lại lùi lên một dòng sau mỗi lần mở bài.
 */
function visibleLineRange(scroller: HTMLElement): LineRange | null {
  const view = scroller.getBoundingClientRect();
  const top = view.top + TOP_GAP;
  const chunks = scroller.querySelectorAll<HTMLElement>('.rl-chunk');
  const linesOf = (chunk: HTMLElement) => chunk.querySelectorAll<HTMLElement>(':scope > [data-line]');
  let firstChunk = lowerBound(chunks.length, (i) => chunks[i].getBoundingClientRect().bottom > top);
  const lastChunk = lowerBound(chunks.length, (i) => chunks[i].getBoundingClientRect().top >= view.bottom) - 1;
  if (firstChunk >= chunks.length || lastChunk < firstChunk) return null;
  let firstLines = linesOf(chunks[firstChunk]);
  let first = lowerBound(firstLines.length, (i) => firstLines[i].getBoundingClientRect().bottom > top);
  // Phần còn thấy của khối là phần dưới dòng cuối (như dòng báo hết buổi tụng): dòng đầu đang thấy ở khối sau.
  if (first >= firstLines.length && firstChunk < lastChunk) {
    firstChunk++;
    firstLines = linesOf(chunks[firstChunk]);
    first = 0;
  }
  const lastLines = linesOf(chunks[lastChunk]);
  const last = lowerBound(lastLines.length, (i) => lastLines[i].getBoundingClientRect().top >= view.bottom) - 1;
  const firstLine = firstLines[Math.min(first, firstLines.length - 1)];
  const lastLine = lastLines[Math.max(last, 0)];
  if (!firstLine || !lastLine) return null;
  const range = { first: Number(firstLine.dataset.line), last: Number(lastLine.dataset.line) };
  return range.last >= range.first ? range : { first: range.first, last: range.first };
}

/** Vị trí đầu tiên thoả [test] trong dãy [count] phần tử đã xếp theo thứ tự ([test] sai rồi mới đúng). */
/** Khoảng cách từ mép trên khung tới dòng vừa nhảy tới (px). */
const TOP_GAP = 8;

function lowerBound(count: number, test: (index: number) => boolean): number {
  let low = 0;
  let high = count;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if (test(middle)) high = middle;
    else low = middle + 1;
  }
  return low;
}

/** Phím Enter, phím cách trên một chỗ đánh dấu bấm được (như tên người khấn): mở bảng sửa như khi chạm. */
function onMarkKey(event: KeyboardEvent) {
  if (event.key !== 'Enter' && event.key !== ' ') return;
  const mark = (event.target as Element).closest<HTMLElement>('[data-mark]');
  if (!mark) return;
  event.preventDefault();
  mark.click();
}

/**
 * Xem từng câu: câu đang tụng thật to, câu trước mờ ở trên, câu kế nhỏ hơn ở dưới; hợp khi đặt máy xa trên bàn thờ.
 * Đổi câu thì chữ hiện dần sang câu mới. Câu dài quá màn hình thì cuộn theo hàng chữ đang đọc.
 */
function ReadingSingleLine({
  lines,
  focusLine,
  position,
  textSize,
  onTap,
  onMarkClick,
  onFocusLineChange,
  jumpToLine,
  onJumpHandled,
}: {
  lines: readonly ReadingLine[];
  focusLine: number;
  position: ReadPosition | null;
  textSize: number;
  onTap: (() => void) | null;
  onMarkClick: ((key: string) => void) | null;
  onFocusLineChange: (line: number) => void;
  jumpToLine: number | null;
  onJumpHandled: (line: number) => void;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const latest = useLatest({ onTap, onMarkClick });
  usePinchToResize(scroller, textSize);
  useEffect(() => {
    if (jumpToLine != null) onJumpHandled(jumpToLine);
  }, [jumpToLine]);
  // Chỗ bắt đầu chạy và chỗ lưu tụng dở tính theo câu đang hiện.
  useEffect(() => {
    onFocusLineChange(focusLine);
    scroller.current?.scrollTo({ top: 0, behavior: 'smooth' });
  }, [focusLine]);
  useLayoutEffect(() => {
    const element = scroller.current;
    const word = element?.querySelector<HTMLElement>('.rl-line--current .rl-word');
    if (!element || !word) return;
    const top = word.getBoundingClientRect().top - element.getBoundingClientRect().top;
    if (top > element.clientHeight / 2) {
      element.scrollTo({ top: element.scrollTop + top - element.clientHeight / 3, behavior: 'smooth' });
    }
  }, [position]);

  const onClick = (event: MouseEvent) => {
    const mark = (event.target as Element).closest<HTMLElement>('[data-mark]');
    if (mark && latest.current.onMarkClick) {
      latest.current.onMarkClick(mark.dataset.mark ?? '');
      return;
    }
    latest.current.onTap?.();
  };

  const at = (line: number) => (position?.line === line ? position : null);
  const isRead = (line: number) => position != null && line < position.line;
  const sized = (scale: number) => ({ '--rt': `${(textSize * scale) / 16}rem`, '--rt-px': `${textSize * scale}px` });
  const previous = lines[focusLine - 1];
  const next = lines[focusLine + 1];
  return (
    <div
      ref={scroller}
      class={onTap ? 'reading-single reading-single--tappable' : 'reading-single'}
      onClick={onClick}
      onKeyDown={onMarkKey}
    >
      <div class="reading-single__content" key={focusLine}>
        {previous && (
          <div class="reading-single__previous" style={sized(0.85)}>
            <LineView
              line={previous}
              index={focusLine - 1}
              afterHeading={false}
              position={at(focusLine - 1)}
              isRead={isRead(focusLine - 1)}
              markClickable={false}
            />
          </div>
        )}
        <div style={sized(1.35)}>
          <LineView
            line={lines[focusLine]}
            index={focusLine}
            afterHeading={false}
            position={at(focusLine)}
            isRead={isRead(focusLine)}
            markClickable={onMarkClick != null}
          />
        </div>
        {next && (
          <div class="reading-single__next" style={sized(0.95)}>
            <LineView
              line={next}
              index={focusLine + 1}
              afterHeading={false}
              position={at(focusLine + 1)}
              isRead={isRead(focusLine + 1)}
              markClickable={false}
            />
          </div>
        )}
      </div>
    </div>
  );
}

/** Đếm ngược trước khi chữ tự chạy: số rất to giữa vùng chữ, trên nền mờ, để người tụng kịp đặt máy, chắp tay. */
function CountdownOverlay({ count }: { count: number }) {
  return (
    <div class="reading-countdown" role="status" aria-live="assertive">
      <p class="t-headline-small">Chuẩn bị tụng</p>
      <p class="reading-countdown__number">{count}</p>
    </div>
  );
}

/**
 * Các nút cho chữ chạy, nổi ở đáy vùng chữ. Chưa chạy hay đang đi từng câu: hai nút to "Tự chạy" (theo nhịp) và "Câu
 * tiếp" (tự bấm sang câu theo sức mình), đang đi từng câu thì có thêm nút "Câu trước"; đọc hết bài thì kèm dòng nhắc.
 * Vừa nhảy sang chỗ khác thì có nút "Quay lại chỗ cũ" trong ít giây, phòng khi bấm nhầm.
 */
function FollowControls({
  readAlong,
  atEnd,
  verb,
  onTogglePace,
  onStep,
  onStepBack,
  onUndoJump,
}: {
  readAlong: ReadAlongUiState;
  /** Đã hết bài, đang ở cuối bài. */
  atEnd: boolean;
  verb: string;
  onTogglePace: () => void;
  onStep: () => void;
  onStepBack: () => void;
  onUndoJump: () => void;
}) {
  return (
    <div class="follow-controls">
      {readAlong.canUndoJump && (
        <button type="button" class="tonal-button pressable follow-controls__undo" onClick={onUndoJump}>
          <Icon name="undo" />
          <span class="t-title-medium">Quay lại chỗ cũ</span>
        </button>
      )}
      {!readAlong.pacing && (
        <>
          {atEnd && (
            <p class="follow-controls__finished t-body-large">
              Đã {verb} hết bài. Bấm nút để {verb} lại từ đầu.
            </p>
          )}
          <div class="follow-controls__row">
            <button type="button" class="reading-fab reading-fab--pace pressable" onClick={onTogglePace}>
              <Icon name="playArrow" />
              <span class="t-title-medium">Tự chạy</span>
            </button>
            <div class="follow-controls__step">
              {readAlong.stepping && (
                <button
                  type="button"
                  class="reading-step-back pressable"
                  onClick={onStepBack}
                  aria-label="Câu trước"
                >
                  <Icon name="arrowUpward" />
                </button>
              )}
              <button type="button" class="reading-fab reading-fab--step pressable" onClick={onStep}>
                <Icon name="arrowDownward" />
                <span class="t-title-medium">Câu tiếp</span>
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

/**
 * Hàng nút khi chữ đang tự chạy, nằm sát đáy màn hình, dưới vùng chữ (không nổi lên che chữ), to và rõ cho người lớn
 * tuổi. Hàng trên chọn nhanh chậm: bốn nấc rộng đều nhau, nấc đang chọn tô vàng nghệ. Hàng dưới là nút "Dừng" đỏ son
 * thật to, cạnh nút "Chuông" ghi rõ "Đang bật" hay "Đang tắt".
 */
function PacingBar({
  visible,
  pace,
  onStop,
  onPaceChange,
}: {
  visible: boolean;
  pace: ChantPace;
  onStop: () => void;
  onPaceChange: (pace: ChantPace) => void;
}) {
  const { mounted, shown } = usePresence(visible, 250);
  if (!mounted) return null;
  const state = pace.bell ? 'Đang bật' : 'Đang tắt';
  return (
    <div class={shown ? 'pacing-slot pacing-slot--shown' : 'pacing-slot'}>
      <div class="pacing-slot__clip">
        <div class="pacing-bar">
          <div class="pacing-bar__speeds" role="radiogroup" aria-label="Nhanh chậm">
            {PACE_SPEED_ORDER.map((speed) => {
              const selected = pace.speed === speed;
              return (
                <button
                  key={speed}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  class={selected ? 'pacing-speed pacing-speed--selected pressable' : 'pacing-speed pressable'}
                  onClick={() => onPaceChange({ ...pace, speed })}
                >
                  {PACE_SPEEDS[speed].label}
                </button>
              );
            })}
          </div>
          <div class="pacing-bar__actions">
            <button type="button" class="pacing-stop pressable" onClick={onStop}>
              <Icon name="stop" size={28} />
              <span>Dừng</span>
            </button>
            <button
              type="button"
              role="switch"
              aria-checked={pace.bell}
              aria-label={`Chuông, ${state.toLowerCase()}`}
              class={pace.bell ? 'bell-toggle bell-toggle--on pressable' : 'bell-toggle pressable'}
              onClick={() => onPaceChange({ ...pace, bell: !pace.bell })}
            >
              <Icon name={pace.bell ? 'notificationsActive' : 'notificationsOff'} size={26} />
              <span class="bell-toggle__text" aria-hidden="true">
                <span class="t-label-large">Chuông</span>
                <span class="bell-toggle__state">{state}</span>
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Chụm, mở hai ngón tay để đổi cỡ chữ. Chỉ bắt cử chỉ hai ngón: vuốt một ngón vẫn để cuộn bài như thường (khung đọc
 * đặt touch-action: pan-y nên trình duyệt không tự phóng to cả trang).
 */
function usePinchToResize(ref: RefObject<HTMLElement>, textSize: number): void {
  const size = useLatest(textSize);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    let startDistance = 0;
    let startSize = 0;
    const distance = (touches: TouchList) =>
      Math.hypot(touches[0].clientX - touches[1].clientX, touches[0].clientY - touches[1].clientY);
    const onStart = (event: TouchEvent) => {
      if (event.touches.length !== 2) return;
      startDistance = distance(event.touches);
      startSize = size.current;
    };
    const onMove = (event: TouchEvent) => {
      if (event.touches.length !== 2 || startDistance <= 0) return;
      event.preventDefault();
      changeReadingTextSize((startSize * distance(event.touches)) / startDistance);
    };
    const onEnd = (event: TouchEvent) => {
      if (event.touches.length < 2) startDistance = 0;
    };
    element.addEventListener('touchstart', onStart, { passive: true });
    element.addEventListener('touchmove', onMove, { passive: false });
    element.addEventListener('touchend', onEnd, { passive: true });
    element.addEventListener('touchcancel', onEnd, { passive: true });
    return () => {
      element.removeEventListener('touchstart', onStart);
      element.removeEventListener('touchmove', onMove);
      element.removeEventListener('touchend', onEnd);
      element.removeEventListener('touchcancel', onEnd);
    };
  }, []);
}

/**
 * Thông báo ở đáy trang (Snackbar) nổi lên trên các nút cho chữ chạy của màn đọc đang mở (và thẻ hỏi tụng tiếp ngay
 * trên các nút), không che "Tự chạy", "Câu tiếp": đo từ đầu khối nút tới đáy màn hình, ghi vào biến --reading-controls
 * (Snackbar.css). Rời màn đọc thì xoá.
 */
export function useControlsClearance(controls: RefObject<HTMLDivElement>, enabled: boolean): void {
  useLayoutEffect(() => {
    const element = controls.current;
    if (!enabled || !element) return;
    const root = document.documentElement.style;
    const update = () => {
      const clearance = Math.max(0, Math.round(window.innerHeight - element.getBoundingClientRect().top));
      root.setProperty('--reading-controls', `${clearance}px`);
    };
    update();
    // Khối nút đổi cỡ (hiện thẻ hỏi tụng tiếp, nút quay lại chỗ cũ), hay vùng chữ đổi cỡ (hiện thanh nhịp tụng).
    const observer = new ResizeObserver(update);
    observer.observe(element);
    if (element.parentElement) observer.observe(element.parentElement);
    window.addEventListener('resize', update);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', update);
      root.removeProperty('--reading-controls');
    };
  }, [enabled]);
}

/**
 * Phím bấm khi đang đi từng câu (thay cho nút âm lượng bên Android): mũi tên xuống, sang phải, phím cách, Page Down là
 * "Câu tiếp"; mũi tên lên, sang trái, Page Up là "Câu trước". Bút lật trang trình chiếu cũng gửi các phím này. Lúc
 * khác các phím vẫn cuộn trang như thường.
 */
function useStepKeys(enabled: boolean, stepping: boolean, onStep: () => void, onStepBack: () => void): void {
  const latest = useLatest({ stepping, onStep, onStepBack });
  useEffect(() => {
    if (!enabled) return;
    const onKey = (event: KeyboardEvent) => {
      const current = latest.current;
      if (!current.stepping || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) return;
      if (event.key === ' ' && target?.closest('button, a, summary, [role="button"]')) return;
      if (['ArrowDown', 'ArrowRight', 'PageDown', ' '].includes(event.key)) {
        event.preventDefault();
        current.onStep();
      } else if (['ArrowUp', 'ArrowLeft', 'PageUp'].includes(event.key)) {
        event.preventDefault();
        current.onStepBack();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [enabled]);
}

import { useLayoutEffect, useRef } from 'preact/hooks';
import type { ContentsEntry } from '../../domain/chantContents';
import { approxDurationLabel } from '../../domain/durations';
import { capitalized } from '../../domain/text';
import { Sheet, SheetHeader } from '../components/Sheet';
import { Icon } from '../Icon';
import type { ChantSession } from './ChantScreen';
import { TIME_NOTE, TurnButtons, type TurnButtonsProps } from './ChantTurns';

/** Các mức số phút tụng mỗi ngày; 0 là không giới hạn. */
const DAILY_MINUTES = [0, 15, 30, 45, 60] as const;

function dailyMinutesLabel(minutes: number): string {
  if (minutes === 0) return 'Không giới hạn';
  if (minutes === 60) return '1 giờ';
  return `${minutes} phút`;
}

interface ContentsProps {
  readonly contents: readonly ContentsEntry[];
  /** Số phút tụng từng mục, cùng thứ tự với [contents]. */
  readonly contentsMinutes: readonly number[];
  /** Dòng đang tụng (hay đang xem), để đánh dấu mục đang tụng. */
  readonly currentLine: number;
  readonly totalMinutes: number;
  /** Các nút chọn số biến thần chú (Chú Đại Bi); null với bài không có thần chú tụng nhiều biến. */
  readonly turns: TurnButtonsProps | null;
  /** Số phút tụng mỗi ngày; 0 là không giới hạn. */
  readonly dailyMinutes: number;
  /** Buổi tụng hôm nay; null khi không giới hạn số phút. */
  readonly session: ChantSession | null;
  /** Mở bài ở đầu mục bắt đầu từ dòng này. */
  readonly onJump: (line: number) => void;
  /** Bấm "Tụng tiếp" ở mục đang tụng: đóng mục lục, tụng tiếp đúng chỗ đang dở. */
  readonly onContinue: () => void;
  /** Chọn số phút tụng mỗi ngày; null với bài không chia theo ngày (văn cúng, Chú Đại Bi): không hiện phần đó. */
  readonly onDailyMinutesChange: ((minutes: number) => void) | null;
}

/**
 * Mục lục của bài (ContentsSheet bên Android): chọn số phút tụng mỗi ngày (buổi tụng hôm nay dừng ở cuối phẩm gần đủ
 * số phút đó), hay số biến thần chú với Chú Đại Bi, và các quyển, phẩm (hay các phần) kèm thời gian tụng ước tính theo nhịp đang chọn; mục đang tụng được tô
 * nền. Mỗi mục có nút "Tụng" để tụng từ đó (chữ chạy luôn nếu lần trước bác cho chữ chạy). Tên bảng và nút "Đóng" nằm
 * ngoài phần cuộn: bảng mở ở mục đang tụng (đã cuộn xuống) vẫn thấy nút đóng.
 */
export function ChantContentsSheet({
  open,
  onClose,
  ...props
}: ContentsProps & { readonly open: boolean; readonly onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} label="Mục lục">
      <SheetHeader title="Mục lục" subtitle={`Tụng cả bài ${approxDurationLabel(props.totalMinutes)}`} onClose={onClose} />
      <ContentsList {...props} />
    </Sheet>
  );
}

function ContentsList({
  contents,
  contentsMinutes,
  currentLine,
  turns,
  dailyMinutes,
  session,
  onJump,
  onContinue,
  onDailyMinutesChange,
}: ContentsProps) {
  const list = useRef<HTMLDivElement>(null);
  let current = -1;
  contents.forEach((entry, index) => {
    if (entry.line <= currentLine) current = index;
  });
  // Mở ra là thấy mục đang tụng, phía trên còn vài mục. Mục đó đã thấy sẵn thì để yên ở đầu bảng, cho bác thấy cả phần
  // chọn số phút mỗi ngày, số biến.
  useLayoutEffect(() => {
    const element = list.current;
    if (!element || current <= 2) return;
    const row = element.querySelector<HTMLElement>(`[data-entry="${current}"]`);
    const target = element.querySelector<HTMLElement>(`[data-entry="${current - 2}"]`);
    const view = element.getBoundingClientRect();
    if (!row || !target || row.getBoundingClientRect().bottom <= view.bottom) return;
    element.scrollTop += target.getBoundingClientRect().top - view.top;
  }, []);

  return (
    <div ref={list} class="sheet-body contents-list">
      {turns && (
        <div class="contents-daily">
          <h3 class="t-title-medium">Tụng mấy biến</h3>
          <p class="t-body-large">{TIME_NOTE}</p>
          <TurnButtons {...turns} />
          <hr class="contents-daily__divider" />
        </div>
      )}
      {onDailyMinutesChange && (
        <div class="contents-daily">
          <h3 class="t-title-medium">Mỗi ngày tụng</h3>
          <div class="contents-daily__chips">
            {DAILY_MINUTES.map((minutes) => {
              const selected = minutes === dailyMinutes;
              return (
                <button
                  key={minutes}
                  type="button"
                  aria-pressed={selected}
                  class={selected ? 'filter-chip filter-chip--selected contents-chip pressable' : 'filter-chip contents-chip pressable'}
                  onClick={() => onDailyMinutesChange(minutes)}
                >
                  {selected && <Icon name="check" size={18} />}
                  <span class="t-title-medium">{dailyMinutesLabel(minutes)}</span>
                </button>
              );
            })}
          </div>
          {session && (
            <p class="t-body-large contents-daily__session">
              Hôm nay tụng {approxDurationLabel(session.minutes)}
              {session.endTitle ? (session.endsAtPart ? `, tới hết ${session.endTitle}` : `, tới giữa ${session.endTitle}`) : ''}
              . Tụng tới đó chữ sẽ tự dừng.
            </p>
          )}
          <hr class="contents-daily__divider" />
        </div>
      )}
      {contents.map((entry, index) => (
        <ContentsRow
          key={entry.line}
          index={index}
          entry={entry}
          minutes={contentsMinutes[index] ?? null}
          isCurrent={index === current}
          isBefore={index < current}
          // Mục đang tụng: đóng mục lục, tụng tiếp đúng chỗ đang dở; mục khác: mở bài ở đầu mục đó.
          onClick={index === current ? onContinue : () => onJump(entry.line)}
        />
      ))}
    </div>
  );
}

/**
 * Một mục trong mục lục, kèm nút "Tụng" to, rõ ở bên phải để người lớn tuổi biết bấm vào đâu: bấm là mở bài đúng đầu
 * mục đó. Mục đang tụng có nút "Tụng tiếp": đóng mục lục, tụng tiếp đúng chỗ đang dở. Chạm vào cả hàng cũng vậy.
 */
function ContentsRow({
  index,
  entry,
  minutes,
  isCurrent,
  isBefore,
  onClick,
}: {
  index: number;
  entry: ContentsEntry;
  minutes: number | null;
  isCurrent: boolean;
  isBefore: boolean;
  onClick: () => void;
}) {
  const detail = [minutes != null ? capitalized(approxDurationLabel(minutes)) : null, isCurrent ? 'đang tụng' : null]
    .filter((part) => part != null)
    .join(' · ');
  const classes = [
    'contents-row',
    isCurrent ? 'contents-row--current' : '',
    isBefore ? 'contents-row--before' : '',
    entry.level === 'CHAPTER' ? 'contents-row--chapter' : '',
    entry.level === 'VOLUME' ? 'contents-row--volume' : '',
  ];
  return (
    <div class={classes.filter(Boolean).join(' ')} data-entry={index} onClick={onClick}>
      <div class="contents-row__text">
        <p class="t-title-medium contents-row__title">{entry.title}</p>
        {detail && <p class="t-body-large contents-row__detail">{detail}</p>}
      </div>
      <button
        type="button"
        class={isCurrent ? 'filled-button contents-row__button pressable' : 'tonal-button contents-row__button pressable'}
        onClick={(event) => {
          event.stopPropagation();
          onClick();
        }}
      >
        <Icon name="playArrow" size={22} />
        <span class="t-title-medium">{isCurrent ? 'Tụng tiếp' : 'Tụng'}</span>
      </button>
    </div>
  );
}

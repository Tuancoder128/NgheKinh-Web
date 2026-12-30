import { useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { lunarDayLabel, SHORT_WEEKDAYS, weekdayLabel } from '../../domain/dates';
import type { DayEventKind } from '../../domain/dayEvents';
import { daysBetween, dayOfWeek, plusDays, sameDate, today, type LocalDate } from '../../domain/localDate';
import {
  clampMonth,
  compareMonths,
  lunarMonthsLabel,
  monthDays,
  monthOf,
  plusMonths,
  type CalendarDay,
  type SolarMonth,
} from '../../domain/lunarMonth';
import { Icon } from '../Icon';
import { LotusMark, PaperHills, PaperPond } from './LunarCalendarArt';
import './LunarCalendar.css';

/** Phím mũi tên đi mấy ngày. */
const KEY_STEPS: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
/** Dòng "Âm lịch" dài nhất hay gặp (tháng có Tết ghi tên hai năm): lịch chừa sẵn chỗ cho dòng này. */
const LONGEST_MONTHS = 'tháng Chạp năm Bính Tuất, tháng Giêng năm Đinh Hợi';

interface LunarCalendarProps {
  /** Tháng đang mở. */
  view: SolarMonth;
  onView: (view: SolarMonth) => void;
  /** Tháng đầu và tháng cuối lịch đi tới được. */
  first: SolarMonth;
  last: SolarMonth;
  /** Ngày tô vàng: ngày đang chọn, hay những ngày đã tụng. */
  marked: (date: LocalDate) => boolean;
  /** Chạm một ngày để chọn; không có thì lịch chỉ để xem. */
  onPick?: (day: CalendarDay) => void;
  /** Ngày cuối cùng chọn được, các ngày sau thì mờ đi; không có thì chọn ngày nào cũng được. */
  until?: LocalDate;
  /** Dấu ở góc ô của ngày có lễ, có giỗ; không có thì lịch không đánh dấu ngày nào. */
  badges?: (date: LocalDate) => readonly DayEventKind[];
  /** Lời đọc thêm về một ngày cho trình đọc màn hình, như "đã tụng". */
  note?: (date: LocalDate) => string | null;
}

/**
 * Tờ lịch tháng có cả ngày dương (số to) và ngày âm (số nhỏ ở dưới) như lịch treo tường, vẽ theo ảnh mẫu người dùng đưa
 * (26/12/2026): giấy kem, thanh thứ màu nâu, Chủ nhật, mùng 1, rằm chữ vàng, hoa sen ở góc. Dùng để chọn ngày giỗ
 * (MemorialDays.tsx), làm lịch công phu (PracticeCalendar.tsx) và lịch âm dương xem hằng ngày (DayCalendar.tsx). Mùng 1
 * ghi cả tháng ("1/11"). Mũi tên hai bên sang tháng trước, tháng sau; hai ô ở giữa tới thẳng một tháng của nhiều năm
 * trước.
 *
 * Lịch lúc nào cũng cao sáu hàng, dòng "Âm lịch" luôn chừa đủ chỗ cho dòng dài nhất: bác bấm mũi tên liền mấy lần thì mọi
 * thứ đứng yên dưới ngón tay, không chạm nhầm một ngày.
 */
export function LunarCalendar(props: LunarCalendarProps) {
  const { view, onView, first, last, marked, onPick, until, badges, note } = props;
  const now = today();
  const days = useMemo(() => monthDays(view), [view.year, view.month]);
  const grid = useRef<HTMLDivElement>(null);
  /** Ngày vừa tới bằng phím mũi tên. */
  const [cursor, setCursor] = useState<LocalDate | null>(null);
  useLayoutEffect(() => {
    if (cursor) grid.current?.querySelector<HTMLElement>(`[data-day="${cursor.day}"]`)?.focus();
  }, [cursor]);

  const inView = (date: LocalDate) => compareMonths(date, view) === 0;
  const tooLate = (date: LocalDate) => until !== undefined && daysBetween(until, date) > 0;
  // Phím Tab chỉ dừng ở một ngày, từ đó đi bằng phím mũi tên: khỏi phải bấm Tab ba mươi lần mới qua được lịch.
  const chosen = days.find((day) => marked(day.date))?.date;
  const tabStop = [cursor, chosen, now].find((date) => date && inView(date)) ?? days[0].date;
  const onKeyDown = (event: KeyboardEvent) => {
    const step = KEY_STEPS[event.key];
    const day = Number((event.target as HTMLElement).dataset.day);
    if (!step || !day) return;
    event.preventDefault();
    const next = plusDays({ ...view, day }, step);
    if (compareMonths(next, first) < 0 || compareMonths(next, last) > 0 || tooLate(next)) return;
    if (!inView(next)) onView(monthOf(next));
    setCursor(next);
  };

  return (
    <div class="lunar-calendar">
      <div class="lunar-calendar__header">
        <button
          type="button"
          class="lunar-calendar__arrow lunar-calendar__arrow--back pressable"
          aria-label="Tháng trước"
          disabled={compareMonths(view, first) <= 0}
          onClick={() => onView(plusMonths(view, -1))}
        >
          <Icon name="keyboardArrowRight" size={34} />
        </button>
        <div class="lunar-calendar__month">
          <select
            class="lunar-calendar__select"
            aria-label="Tháng dương lịch"
            value={view.month}
            onChange={(event) => onView({ ...view, month: Number(event.currentTarget.value) })}
          >
            {range(view.year === first.year ? first.month : 1, view.year === last.year ? last.month : 12).map((month) => (
              <option key={month} value={month}>
                Tháng {month}
              </option>
            ))}
          </select>
          <span class="lunar-calendar__divider" aria-hidden="true" />
          <select
            class="lunar-calendar__select"
            aria-label="Năm dương lịch"
            value={view.year}
            onChange={(event) => onView(clampMonth({ ...view, year: Number(event.currentTarget.value) }, first, last))}
          >
            {range(first.year, last.year).map((year) => (
              <option key={year} value={year}>
                {year}
              </option>
            ))}
          </select>
        </div>
        <button
          type="button"
          class="lunar-calendar__arrow pressable"
          aria-label="Tháng sau"
          disabled={compareMonths(view, last) >= 0}
          onClick={() => onView(plusMonths(view, 1))}
        >
          <Icon name="keyboardArrowRight" size={34} />
        </button>
      </div>
      <div class="lunar-calendar__rule">
        <LotusMark />
      </div>
      <p class="lunar-calendar__lunar" aria-live="polite">
        <PaperHills />
        <span class="lunar-calendar__pill">
          <span class="visually-hidden">
            Tháng {view.month} năm {view.year}.{' '}
          </span>
          Âm lịch: {keepTogether(lunarMonthsLabel(days))}
        </span>
        <span class="lunar-calendar__pill lunar-calendar__pill--room" aria-hidden="true">
          Âm lịch: {keepTogether(LONGEST_MONTHS)}
        </span>
      </p>
      <div class="lunar-calendar__weekdays" aria-hidden="true">
        {SHORT_WEEKDAYS.map((name) => (
          <span key={name}>{name}</span>
        ))}
      </div>
      <div
        class="lunar-calendar__days"
        ref={grid}
        role={onPick ? 'group' : 'list'}
        aria-label={`Lịch tháng ${view.month} năm ${view.year}`}
        onKeyDown={onPick ? onKeyDown : undefined}
      >
        {days.map((day, index) => {
          const { date, lunar } = day;
          const isMarked = marked(date);
          const isToday = sameDate(date, now);
          const weekday = dayOfWeek(date);
          const classes = [
            'lunar-day',
            weekday === 7 ? 'lunar-day--sunday' : '',
            lunar.day === 1 || lunar.day === 15 ? 'lunar-day--special' : '',
            isToday ? 'lunar-day--today' : '',
            isMarked ? 'lunar-day--marked' : '',
            onPick ? 'lunar-day--button pressable' : '',
          ];
          const spoken = [
            isToday ? 'Hôm nay' : null,
            weekdayLabel(date),
            `${lunarDayLabel(lunar.day, lunar.month)}${lunar.isLeapMonth ? ' nhuận' : ''} âm lịch`,
            note?.(date),
          ];
          const cell = {
            class: classes.filter(Boolean).join(' '),
            // Ngày mùng 1 dương lịch đứng đúng cột thứ, các ngày sau tự nối theo.
            style: index === 0 ? { gridColumnStart: weekday } : undefined,
            'aria-label': spoken.filter(Boolean).join(', '),
          };
          const numbers = (
            <>
              <span class="lunar-day__solar">{date.day}</span>
              <span class="lunar-day__lunar">{lunar.day === 1 ? `1/${lunar.month}` : lunar.day}</span>
              {badges?.(date).map((kind) => <DayBadge key={kind} kind={kind} />)}
            </>
          );
          if (!onPick) {
            return (
              <span key={date.day} role="listitem" {...cell}>
                {numbers}
              </span>
            );
          }
          return (
            <button
              key={date.day}
              type="button"
              {...cell}
              data-day={date.day}
              tabIndex={sameDate(date, tabStop) ? 0 : -1}
              aria-pressed={isMarked}
              disabled={tooLate(date)}
              onClick={() => {
                setCursor(null);
                onPick(day);
              }}
            >
              {numbers}
            </button>
          );
        })}
      </div>
      <PaperPond />
    </div>
  );
}

/** Dấu của ngày có lễ là chấm tròn, ngày có giỗ là hình thoi: khác cả hình, bác khó nhìn màu vẫn phân biệt được. */
export function DayBadge({ kind }: { kind: DayEventKind }) {
  return <span class={`day-badge day-badge--${kind}`} aria-hidden="true" />;
}

/** Chật phải xuống dòng thì không cắt giữa "tháng Chạp", "năm Bính Ngọ". */
function keepTogether(months: string): string {
  return months.replaceAll('tháng ', 'tháng\u00a0').replace(/năm (\S+) /g, 'năm\u00a0$1\u00a0');
}

/** Các số từ [from] tới [to]. */
function range(from: number, to: number): number[] {
  return Array.from({ length: to - from + 1 }, (_, index) => from + index);
}

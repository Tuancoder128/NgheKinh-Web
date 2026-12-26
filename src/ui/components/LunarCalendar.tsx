import { useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { lunarDayLabel, SHORT_WEEKDAYS, weekdayLabel } from '../../domain/dates';
import { dayOfWeek, plusDays, sameDate, today, type LocalDate } from '../../domain/localDate';
import { lunarMonthsLabel, monthDays, monthOf, plusMonths, type CalendarDay, type SolarMonth } from '../../domain/lunarMonth';
import { Icon } from '../Icon';
import './LunarCalendar.css';

/** Lịch lùi được tới năm này, đủ để tìm ngày mất của ông bà, cụ kỵ. */
const FIRST_YEAR = 1900;
/** Lần giỗ sắp tới xa nhất là 385 ngày nữa: đang tháng 12 thì có thể rơi vào năm sau nữa. */
const YEARS_AHEAD = 2;
const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);
/** Phím mũi tên đi mấy ngày. */
const KEY_STEPS: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };

interface LunarCalendarProps {
  /** Tháng đang mở. */
  view: SolarMonth;
  onView: (view: SolarMonth) => void;
  /** Ngày đang chọn, để tô đậm; null khi chưa chọn hay không nằm trong tháng đang mở. */
  chosen: LocalDate | null;
  onPick: (day: CalendarDay) => void;
}

/**
 * Lịch tháng có cả ngày dương (số to) và ngày âm (số nhỏ ở dưới) như lịch treo tường, để chọn một ngày. Mùng 1 ghi cả
 * tháng ("1/11"). Mũi tên hai bên sang tháng trước, tháng sau; hai ô ở giữa tới thẳng một tháng của nhiều năm trước.
 *
 * Lịch lúc nào cũng cao sáu hàng: bác bấm mũi tên liền mấy lần thì nút đứng yên dưới ngón tay, không chạm nhầm một ngày.
 */
export function LunarCalendar({ view, onView, chosen, onPick }: LunarCalendarProps) {
  const now = today();
  const lastYear = now.year + YEARS_AHEAD;
  const days = useMemo(() => monthDays(view), [view.year, view.month]);
  const grid = useRef<HTMLDivElement>(null);
  /** Ngày vừa tới bằng phím mũi tên. */
  const [cursor, setCursor] = useState<LocalDate | null>(null);
  useLayoutEffect(() => {
    if (cursor) grid.current?.querySelector<HTMLElement>(`[data-day="${cursor.day}"]`)?.focus();
  }, [cursor]);

  const inView = (date: LocalDate) => date.year === view.year && date.month === view.month;
  // Phím Tab chỉ dừng ở một ngày, từ đó đi bằng phím mũi tên: khỏi phải bấm Tab ba mươi lần mới qua được lịch.
  const tabStop = [cursor, chosen, now].find((date) => date && inView(date)) ?? days[0].date;
  const onKeyDown = (event: KeyboardEvent) => {
    const step = KEY_STEPS[event.key];
    const day = Number((event.target as HTMLElement).dataset.day);
    if (!step || !day) return;
    event.preventDefault();
    const next = plusDays({ ...view, day }, step);
    if (next.year < FIRST_YEAR || next.year > lastYear) return;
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
          disabled={view.year === FIRST_YEAR && view.month === 1}
          onClick={() => onView(plusMonths(view, -1))}
        >
          <Icon name="keyboardArrowRight" size={30} />
        </button>
        <div class="lunar-calendar__month">
          <select
            class="lunar-calendar__select"
            aria-label="Tháng dương lịch"
            value={view.month}
            onChange={(event) => onView({ ...view, month: Number(event.currentTarget.value) })}
          >
            {MONTHS.map((month) => (
              <option key={month} value={month}>
                Tháng {month}
              </option>
            ))}
          </select>
          <select
            class="lunar-calendar__select"
            aria-label="Năm dương lịch"
            value={view.year}
            onChange={(event) => onView({ ...view, year: Number(event.currentTarget.value) })}
          >
            {Array.from({ length: lastYear - FIRST_YEAR + 1 }, (_, i) => FIRST_YEAR + i).map((year) => (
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
          disabled={view.year === lastYear && view.month === 12}
          onClick={() => onView(plusMonths(view, 1))}
        >
          <Icon name="keyboardArrowRight" size={30} />
        </button>
      </div>
      <p class="t-body-large lunar-calendar__lunar" aria-live="polite">
        <span>
          <span class="visually-hidden">
            Tháng {view.month} năm {view.year}.{' '}
          </span>
          Âm lịch: {lunarMonthsLabel(days)}
        </span>
      </p>
      <div class="lunar-calendar__weekdays t-title-small" aria-hidden="true">
        {SHORT_WEEKDAYS.map((name) => (
          <span key={name}>{name}</span>
        ))}
      </div>
      <div
        class="lunar-calendar__days"
        ref={grid}
        role="group"
        aria-label={`Lịch tháng ${view.month} năm ${view.year}`}
        onKeyDown={onKeyDown}
      >
        {days.map((day, index) => {
          const { date, lunar } = day;
          const selected = chosen !== null && sameDate(chosen, date);
          const isToday = sameDate(date, now);
          const weekday = dayOfWeek(date);
          const classes = [
            'lunar-day pressable',
            weekday === 7 ? 'lunar-day--sunday' : '',
            lunar.day === 1 || lunar.day === 15 ? 'lunar-day--special' : '',
            isToday ? 'lunar-day--today' : '',
            selected ? 'lunar-day--chosen' : '',
          ];
          const lunarLabel = `${lunarDayLabel(lunar.day, lunar.month)}${lunar.isLeapMonth ? ' nhuận' : ''} âm lịch`;
          return (
            <button
              key={date.day}
              type="button"
              class={classes.filter(Boolean).join(' ')}
              // Ngày mùng 1 dương lịch đứng đúng cột thứ, các ngày sau tự nối theo.
              style={index === 0 ? { gridColumnStart: weekday } : undefined}
              data-day={date.day}
              tabIndex={sameDate(date, tabStop) ? 0 : -1}
              aria-pressed={selected}
              aria-label={`${isToday ? 'Hôm nay, ' : ''}${weekdayLabel(date)}, ${lunarLabel}`}
              onClick={() => {
                setCursor(null);
                onPick(day);
              }}
            >
              <span class="lunar-day__solar">{date.day}</span>
              <span class="lunar-day__lunar">{lunar.day === 1 ? `1/${lunar.month}` : lunar.day}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

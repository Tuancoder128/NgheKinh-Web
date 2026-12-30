import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { openOverlay } from '../../app/nav';
import { remindedMemorials } from '../../data/userData';
import { lunarDayLabel, weekdayLabel } from '../../domain/dates';
import { monthEvents, type DayEvent } from '../../domain/dayEvents';
import { daysBetween, sameDate, type LocalDate } from '../../domain/localDate';
import { lunarYearName, toLunar } from '../../domain/lunar';
import { compareMonths, FIRST_MONTH, LAST_MONTH, monthOf, SAME_CALENDAR_SINCE } from '../../domain/lunarMonth';
import { capitalized } from '../../domain/text';
import { useIgnoreDoubleTap, useOverlay, useToday } from '../hooks';
import { DayBadge, LunarCalendar } from './LunarCalendar';
import { Sheet, SheetHeader } from './Sheet';
import './PracticeCalendar.css';
import './DayCalendar.css';

const DAY_SHEET = 'day-calendar';
const TITLE = 'Lịch âm dương';
/** Ngày cách hôm nay xa hơn chừng này thì thôi không đếm còn mấy ngày. */
const COUNTED_DAYS = 400;
/** Khoảng trắng không ngắt dòng. */
const NBSP = '\u00a0';

/** Mở tờ lịch âm dương, ở tháng này và đang chọn hôm nay. */
export function openDayCalendar(): void {
  openOverlay(DAY_SHEET);
}

/**
 * Bảng xem lịch âm dương hằng ngày (chỉ có ở bản web, người dùng nhờ 29/12/2026): khung trang (App.tsx) giữ sẵn, mở từ
 * dòng ngày âm ở thẻ "Hôm nay" (HomeToday.tsx) hay từ ô tìm kiếm.
 */
export function DayCalendarSheet() {
  const sheet = useOverlay(DAY_SHEET);
  return (
    <Sheet open={sheet.open} onClose={sheet.hide} label={TITLE} variant="practice">
      <SheetHeader title={TITLE} onClose={sheet.hide} />
      <DayCalendar />
    </Sheet>
  );
}

/**
 * Tờ lịch như khi chọn ngày giỗ, nền nâu như lịch công phu: chạm một ngày thì thẻ ở dưới ghi ngày đó là ngày âm nào, có
 * lễ gì, giỗ ai. Ngày có lễ, có giỗ được đánh dấu ngay trên tờ lịch; danh sách dưới cùng ghi tên từng ngày trong tháng,
 * cũng là để giải nghĩa các dấu.
 */
function DayCalendar() {
  const now = useToday();
  const [picked, setPicked] = useState(now);
  const [view, setView] = useState(() => monthOf(now));
  const memorials = remindedMemorials.value;
  const events = monthEvents(view, memorials, now);
  const on = (date: LocalDate) => events.filter((event) => sameDate(event.date, date));
  const pickedEvents = monthEvents(monthOf(picked), memorials, now).filter(({ date }) => sameDate(date, picked));
  const isToday = sameDate(picked, now) && compareMonths(view, monthOf(now)) === 0;

  const body = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLElement>(null);
  /** Bác đã chạm chọn ngày mấy lần, kể cả chạm lại đúng ngày đang chọn. */
  const [picks, setPicks] = useState(0);
  /** Tờ lịch vừa phải trượt lên mấy lần. */
  const [moves, setMoves] = useState(0);
  const ignoreDoubleTap = useIgnoreDoubleTap(moves);
  // Điện thoại thấp thì thẻ ghi ngày nằm khuất ở dưới: chọn xong thì kéo lên cho bác thấy. Tờ lịch trượt đi dưới ngón
  // tay, nên bỏ qua cú chạm tới ngay sau đó, kẻo bác chạm đúp lại chọn nhầm ngày khác.
  useLayoutEffect(() => {
    if (picks === 0 || !body.current) return;
    const before = body.current.scrollTop;
    card.current?.scrollIntoView({ block: 'nearest' });
    if (body.current.scrollTop !== before) setMoves((count) => count + 1);
  }, [picks]);

  const backToToday = () => {
    setPicked(now);
    setView(monthOf(now));
    // Nút vừa bấm biến mất: đưa tiêu điểm về thẻ, để phím Tab và trình đọc màn hình đi tiếp từ đây.
    card.current?.focus({ preventScroll: true });
  };

  return (
    <div class="sheet-body practice-calendar" ref={body} onClickCapture={ignoreDoubleTap}>
      <div class="practice-calendar__body">
        <LunarCalendar
          view={view}
          onView={setView}
          first={FIRST_MONTH}
          last={LAST_MONTH}
          marked={(date) => sameDate(date, picked)}
          onPick={({ date }) => {
            setPicked(date);
            setPicks((count) => count + 1);
          }}
          badges={(date) => on(date).map(({ kind }) => kind)}
          note={(date) => on(date).map(({ name }) => name).join(', ') || null}
        />
        <div class="practice-calendar__side">
          <section class="day-card" ref={card} tabIndex={-1} aria-label="Ngày đang xem">
            <div class="day-card__top">
              <p class="t-title-medium">{weekdayLabel(picked)}</p>
              {!isToday && (
                <button type="button" class="day-card__today pressable" onClick={backToToday}>
                  Về hôm nay
                </button>
              )}
            </div>
            <DayText date={picked} now={now} />
            <Events events={pickedEvents} />
          </section>
          <section class="day-month" aria-labelledby="day-month-title">
            <h3 id="day-month-title" class="t-title-medium day-month__title">
              Trong tháng {view.month}/{view.year}
            </h3>
            <Events events={events} dated />
          </section>
        </div>
      </div>
    </div>
  );
}

/** "Ngày 21 tháng 11 âm lịch" chữ vàng to, dưới là "Năm Bính Ngọ · hôm nay". */
function DayText({ date, now }: { date: LocalDate; now: LocalDate }) {
  const lunar = toLunar(date);
  const day = `${capitalized(lunarDayLabel(lunar.day, lunar.month))}${lunar.isLeapMonth ? ' nhuận' : ''}`;
  const away = awayLabel(daysBetween(now, date));
  return (
    <>
      {/* Chữ to phải xuống dòng thì không cắt giữa "Ngày 21", "tháng 11", "âm lịch", "hôm nay". */}
      <p class="day-card__lunar">{`${day.replace(/ (?!tháng)/g, NBSP)} âm${NBSP}lịch`}</p>
      <p class="t-body-large">
        Năm {lunarYearName(lunar).replace(' ', NBSP)}
        {away && ` · ${away.replaceAll(' ', NBSP)}`}
      </p>
      {date.year < SAME_CALENDAR_SINCE && (
        <p class="t-body-large">Lịch in hồi đó có tháng lệch một ngày so với lịch này.</p>
      )}
    </>
  );
}

/** Còn mấy ngày nữa tới ngày đó, hay đã qua mấy ngày; xa quá thì null. */
function awayLabel(days: number): string | null {
  if (days === 0) return 'hôm nay';
  if (days === 1) return 'ngày mai';
  if (days === -1) return 'hôm qua';
  if (Math.abs(days) > COUNTED_DAYS) return null;
  return days > 0 ? `còn ${days} ngày nữa` : `đã qua ${-days} ngày`;
}

/** Tên các ngày lễ, ngày giỗ, đứng sau đúng dấu của ngày đó trên tờ lịch; [dated] thì ghi thêm là hôm nào. */
function Events({ events, dated = false }: { events: readonly DayEvent[]; dated?: boolean }) {
  if (events.length === 0) return null;
  return (
    <ul class="day-events">
      {events.map(({ kind, date, name }) => (
        <li key={`${date.day}-${kind}`} class="day-events__item">
          <span class="day-events__mark" aria-hidden="true">
            <DayBadge kind={kind} />
          </span>
          <span>
            <span class="t-title-medium">{name}</span>
            {dated && <span class="t-body-large day-events__date">{weekdayLabel(date, false)}</span>}
          </span>
        </li>
      ))}
    </ul>
  );
}

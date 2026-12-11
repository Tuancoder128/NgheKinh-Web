import { Fragment } from 'preact';
import { practiceLog } from '../../data/userData';
import { practiceDurationLabel } from '../../domain/durations';
import { today } from '../../domain/localDate';
import { practiceSummary, type PracticeSummary } from '../../domain/practice';
import { GoldenLotus } from '../player/PlayerSheets';
import { Icon } from '../Icon';
import { Sheet, SheetCloseButton } from './Sheet';
import './PracticeCalendar.css';

/** Thứ trong tuần, tuần bắt đầu từ thứ Hai như lịch treo tường ở Việt Nam. */
const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

/** Khoảng trắng không ngắt dòng: hai chữ nối bằng nó luôn nằm chung một dòng. */
const NBSP = ' ';

/** "7 ngày liên tiếp", kèm lời nhắc khi hôm nay chưa tụng. */
export function streakLabel(summary: PracticeSummary): string {
  if (summary.streak === 0) return 'Tụng mỗi ngày để có chuỗi ngày liên tiếp.';
  if (summary.practicedToday) return `${summary.streak} ngày liên tiếp`;
  return `${summary.streak} ngày liên tiếp · hôm nay chưa tụng`;
}

/**
 * Lịch công phu của tháng trên nền nâu trầm (PracticeCalendar.kt bên Android). Mỗi ngày một ô bo tròn: ngày đã tụng nền
 * vàng, hôm nay viền vàng sáng, ngày chưa tụng nền nâu. Dưới lịch là chú thích ba màu ô để người mới xem cũng hiểu
 * ngay, rồi thẻ ghi số ngày và tổng thời gian đã tụng trong tháng, cùng chuỗi ngày tụng liên tiếp. Chỉ để tự nhìn lại,
 * không so với ai. Lịch giữ bảng màu riêng ở cả giao diện sáng lẫn tối.
 *
 * @param onClose có thì hiện nút "Đóng" cùng hàng với tên lịch, khi lịch nằm riêng trong bảng kéo lên
 */
export function PracticeCalendar({ summary, onClose }: { summary: PracticeSummary; onClose?: (() => void) | null }) {
  const { year, month, day: todayDay } = summary.today;
  // Ô trống trước ngày mùng 1 dương lịch, để ngày đầu tháng đứng đúng cột thứ.
  const offset = (new Date(year, month - 1, 1).getDay() + 6) % 7;
  const length = new Date(year, month, 0).getDate();
  const cells = [];
  for (let blank = 0; blank < offset; blank++) {
    cells.push(<span key={`blank-${blank}`} class="practice-day practice-day--blank" aria-hidden="true" />);
  }
  for (let day = 1; day <= length; day++) {
    const practiced = summary.days.has(day);
    const isToday = day === todayDay;
    const classes = ['practice-day', practiced ? 'practice-day--done' : '', isToday ? 'practice-day--today' : ''];
    const label = `${isToday ? 'Hôm nay, ' : ''}ngày ${day}, ${practiced ? 'đã tụng' : 'chưa tụng'}`;
    cells.push(
      <span key={day} role="listitem" class={classes.filter(Boolean).join(' ')} aria-label={label}>
        {day}
      </span>,
    );
  }
  return (
    <section class="practice-calendar" aria-label={`Công phu tháng ${month}`}>
      <div class="practice-calendar__header">
        <div class="practice-calendar__heading">
          {/* Không ngắt dòng giữa "tháng" và số tháng: chật thì xuống dòng thành "Công phu / tháng 11". */}
          <h2 class="practice-calendar__title">
            Công phu tháng{NBSP}
            {month}
          </h2>
          <div class="practice-ornament" aria-hidden="true">
            <span class="practice-ornament__line" />
            <GoldenLotus size={22} />
            <span class="practice-ornament__line practice-ornament__line--end" />
          </div>
        </div>
        {onClose && <SheetCloseButton onClick={onClose} />}
      </div>
      <div class="practice-weekdays" aria-hidden="true">
        {WEEKDAYS.map((name, index) => (
          <span key={name} class={index === WEEKDAYS.length - 1 ? 'practice-weekday practice-weekday--sunday' : 'practice-weekday'}>
            {name}
          </span>
        ))}
      </div>
      <div class="practice-days" role="list">
        {cells}
      </div>
      <Legend />
      <SummaryCard summary={summary} />
    </section>
  );
}

/** Ba loại ô trong lịch, theo thứ tự trên chú thích. */
const LEGEND = [
  { kind: 'done', label: 'Đã tụng' },
  { kind: 'today', label: 'Hôm nay' },
  { kind: 'none', label: 'Chưa tụng' },
] as const;

/**
 * Chú thích dưới lịch, để người mới xem cũng hiểu ngay màu ô nào là gì: khung bo tròn viền vàng, hai bên có mấy đường
 * lượn vàng mờ trang trí. Các mục nằm trên một hàng, ngăn nhau bằng vạch mảnh; chật (màn hình hẹp, chữ phóng to) thì
 * xuống hàng và bỏ vạch.
 */
function Legend() {
  return (
    <div class="practice-legend">
      <svg class="practice-legend__waves" viewBox="0 0 100 44" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="practice-wave" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stop-color="#f2c25a" stop-opacity="0" />
            <stop offset="0.2" stop-color="#f2c25a" stop-opacity="0.5" />
            <stop offset="0.5" stop-color="#f2c25a" stop-opacity="0" />
            <stop offset="0.8" stop-color="#f2c25a" stop-opacity="0.5" />
            <stop offset="1" stop-color="#f2c25a" stop-opacity="0" />
          </linearGradient>
        </defs>
        {[0, 1, 2].map((line) => {
          const shift = (line - 1) * 6;
          return (
            <path
              key={line}
              d={`M0 ${31 + shift} C30 ${4 + shift} 70 ${40 + shift} 100 ${13 + shift}`}
              fill="none"
              stroke="url(#practice-wave)"
              stroke-width="1.2"
              vector-effect="non-scaling-stroke"
              opacity={0.9 - line * 0.25}
            />
          );
        })}
      </svg>
      <div class="practice-legend__box">
        {LEGEND.map((item, index) => (
          <Fragment key={item.kind}>
            {index > 0 && <span class="practice-legend__divider" aria-hidden="true" />}
            <span class="practice-legend__item">
              <span class={`practice-legend__swatch practice-legend__swatch--${item.kind}`} aria-hidden="true" />
              <span class="t-body-large">{item.label}</span>
            </span>
          </Fragment>
        ))}
      </div>
    </div>
  );
}

/**
 * Thẻ tổng kết dưới lịch: biểu tượng tờ lịch có đồng hồ, số ngày và tổng thời gian đã tụng trong tháng chữ vàng to, rồi
 * chuỗi ngày tụng liên tiếp. Góc thẻ có hoa sen mờ trang trí.
 */
function SummaryCard({ summary }: { summary: PracticeSummary }) {
  // Không ngắt dòng giữa "12 ngày", "1 giờ 45 phút": chật thì chỉ xuống dòng sau dấu "·".
  const duration = practiceDurationLabel(summary.totalSeconds).replaceAll(' ', NBSP);
  return (
    <div class="practice-summary">
      <span class="practice-summary__lotus" aria-hidden="true">
        <GoldenLotus size={80} />
      </span>
      <span class="practice-summary__icon" aria-hidden="true">
        <Icon name="calendarMonth" size={42} />
        <span class="practice-summary__clock">
          <Icon name="schedule" size={20} />
        </span>
      </span>
      <span class="practice-summary__divider" aria-hidden="true" />
      <div class="practice-summary__text">
        {summary.days.size === 0 ? (
          <p class="t-body-large">Tháng này chưa có ngày nào tụng.</p>
        ) : (
          <>
            <p class="t-body-large">Tháng này đã tụng</p>
            <p class="practice-summary__total">
              {summary.days.size}
              {NBSP}ngày{NBSP}· {duration}
            </p>
          </>
        )}
        <p class="t-body-large practice-summary__streak">
          <Icon name="infoOutlined" size={18} />
          <span>{streakLabel(summary)}</span>
        </p>
      </div>
    </div>
  );
}

/**
 * Lịch công phu tháng này trong bảng kéo lên (mở từ hàng công phu ở Trang chủ). Bảng cùng màu nâu trầm với lịch nên liền
 * một khối; màn hình thấp hay chữ phóng to thì cuộn được để xem hết lịch.
 */
export function PracticeSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} label="Lịch công phu" variant="practice">
      <div class="sheet-body practice-sheet">
        <PracticeCalendar summary={practiceSummary(practiceLog.value, today())} onClose={onClose} />
      </div>
    </Sheet>
  );
}

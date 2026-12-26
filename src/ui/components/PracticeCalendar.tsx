import { Fragment } from 'preact';
import { useState } from 'preact/hooks';
import { practiceLog } from '../../data/userData';
import { practiceDurationLabel } from '../../domain/durations';
import { isoDate, today, type LocalDate } from '../../domain/localDate';
import { compareMonths, monthOf, type SolarMonth } from '../../domain/lunarMonth';
import {
  firstPracticeYear,
  practiceMonth,
  practiceStreak,
  type PracticeMonth,
  type PracticeStreak,
} from '../../domain/practice';
import { GoldenLotus } from '../player/PlayerSheets';
import { Icon } from '../Icon';
import { LunarCalendar } from './LunarCalendar';
import { Sheet, SheetHeader } from './Sheet';
import './PracticeCalendar.css';

/** Khoảng trắng không ngắt dòng: hai chữ nối bằng nó luôn nằm chung một dòng. */
const NBSP = ' ';

/** "7 ngày liên tiếp", kèm lời nhắc khi hôm nay chưa tụng. */
function streakLabel({ streak, practicedToday }: PracticeStreak): string {
  if (streak === 0) return 'Tụng mỗi ngày để có chuỗi ngày liên tiếp.';
  return practicedToday ? `${streak} ngày liên tiếp` : `${streak} ngày liên tiếp · hôm nay chưa tụng`;
}

/**
 * Lịch công phu: tờ lịch có ngày dương, ngày âm (LunarCalendar), ngày đã tụng tô vàng, hôm nay có viền; lùi về các tháng
 * trước xem lại được. Dưới lịch là chú thích ba kiểu ô để người mới xem cũng hiểu ngay, rồi thẻ ghi số ngày và tổng thời
 * gian đã tụng trong tháng đang xem, cùng chuỗi ngày tụng liên tiếp. Chỉ để tự nhìn lại, không so với ai. Nền nâu, giấy
 * kem giữ nguyên ở cả giao diện sáng lẫn tối. (Bên Android lịch chỉ có tháng này, không có ngày âm.)
 */
export function PracticeCalendar() {
  const log = practiceLog.value;
  const now = today();
  const thisMonth = monthOf(now);
  const [view, setView] = useState(thisMonth);
  const month = practiceMonth(log, view);
  // Người mới cũng lùi về được ít nhất là đầu năm ngoái, để hai mũi tên, ô chọn năm không phải là nút chết.
  const first: SolarMonth = { year: Math.min(firstPracticeYear(log) ?? now.year, now.year - 1), month: 1 };
  const practiced = (date: LocalDate) => month.days.has(date.day);
  return (
    <div class="practice-calendar">
      <div class="practice-calendar__body">
        <LunarCalendar
          view={view}
          onView={setView}
          first={first}
          last={thisMonth}
          marked={practiced}
          note={(date) => (practiced(date) ? 'đã tụng' : isoDate(date) <= isoDate(now) ? 'chưa tụng' : null)}
        />
        <div class="practice-calendar__side">
          <Legend />
          <SummaryCard name={monthName(view, thisMonth)} month={month} streak={practiceStreak(log, now)} />
        </div>
      </div>
    </div>
  );
}

/** "Tháng này", "Tháng 11", "Tháng 12/2025". */
function monthName(view: SolarMonth, thisMonth: SolarMonth): string {
  if (compareMonths(view, thisMonth) === 0) return 'Tháng này';
  return view.year === thisMonth.year ? `Tháng ${view.month}` : `Tháng ${view.month}/${view.year}`;
}

/** Ba kiểu ô trong lịch, theo thứ tự trên chú thích. */
const LEGEND = [
  { kind: 'done', label: 'Đã tụng' },
  { kind: 'today', label: 'Hôm nay' },
  { kind: 'none', label: 'Chưa tụng' },
] as const;

/**
 * Chú thích dưới lịch, để người mới xem cũng hiểu ngay kiểu ô nào là gì. Các mục nằm trên một hàng, ngăn nhau bằng vạch
 * mảnh; chật (màn hình hẹp, chữ phóng to) thì xuống hàng và bỏ vạch.
 */
function Legend() {
  return (
    <div class="practice-legend">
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
  );
}

/**
 * Thẻ tổng kết dưới lịch: biểu tượng tờ lịch có đồng hồ, số ngày và tổng thời gian đã tụng trong tháng đang xem chữ vàng
 * to, rồi chuỗi ngày tụng liên tiếp. Góc thẻ có hoa sen mờ trang trí.
 */
function SummaryCard({ name, month, streak }: { name: string; month: PracticeMonth; streak: PracticeStreak }) {
  // Không ngắt dòng giữa "12 ngày", "1 giờ 45 phút": chật thì chỉ xuống dòng sau dấu "·".
  const duration = practiceDurationLabel(month.totalSeconds).replaceAll(' ', NBSP);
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
        {month.days.size === 0 ? (
          <p class="t-body-large">{name} chưa có ngày nào tụng.</p>
        ) : (
          <>
            <p class="t-body-large">{name} đã tụng</p>
            <p class="practice-summary__total">
              {month.days.size}
              {NBSP}ngày{NBSP}· {duration}
            </p>
          </>
        )}
        <p class="t-body-large practice-summary__streak">
          <Icon name="infoOutlined" size={18} />
          <span>{streakLabel(streak)}</span>
        </p>
      </div>
    </div>
  );
}

/** Lịch công phu trong khung nâu bo góc, nằm giữa một bảng khác (bảng tụng xong). */
export function PracticePanel() {
  return (
    <section class="practice-panel" aria-labelledby="practice-panel-title">
      <h3 id="practice-panel-title" class="t-title-large practice-panel__title">
        Lịch công phu
      </h3>
      <PracticeCalendar />
    </section>
  );
}

/**
 * Lịch công phu trong bảng kéo lên (mở từ hàng công phu ở Trang chủ). Màn hình thấp hay chữ phóng to thì cuộn được để xem
 * hết lịch.
 */
export function PracticeSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} label="Lịch công phu" variant="practice">
      <SheetHeader title="Lịch công phu" onClose={onClose} />
      <div class="sheet-body practice-sheet">
        <PracticeCalendar />
      </div>
    </Sheet>
  );
}

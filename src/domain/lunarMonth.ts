import { lunarMonthLabel } from './dates';
import type { LocalDate } from './localDate';
import { lunarYearName, toLunar, type LunarDate } from './lunar';

// Lịch tháng có cả ngày dương và ngày âm (chỉ có ở bản web): lịch âm dương xem hằng ngày, chọn ngày giỗ, lịch công phu
// (LunarCalendar.tsx).

/** Một tháng dương lịch; [month] từ 1 tới 12. */
export interface SolarMonth {
  readonly year: number;
  readonly month: number;
}

/** Một ngày trên lịch: ngày dương và ngày âm. */
export interface CalendarDay {
  readonly date: LocalDate;
  readonly lunar: LunarDate;
}

/** Lịch lùi được tới tháng này, đủ để tìm ngày mất của ông bà, cụ kỵ. */
export const FIRST_MONTH: SolarMonth = { year: 1900, month: 1 };
/** Lịch âm dương xem được tới tháng này. Từ năm 2054 cách tính ngày âm (lunar.ts) có ngày sai. */
export const LAST_MONTH: SolarMonth = { year: 2050, month: 12 };

/**
 * Trước năm này lịch in có tháng lệch một ngày so với cách tính bây giờ (theo giờ Hà Nội): miền Bắc đổi cách tính từ
 * 1/1/1968 (Quyết định 121/CP), miền Nam dùng giờ sớm hơn một tiếng tới 13/6/1975.
 */
export const SAME_CALENDAR_SINCE = 1976;

export function monthOf({ year, month }: LocalDate): SolarMonth {
  return { year, month };
}

export function plusMonths({ year, month }: SolarMonth, months: number): SolarMonth {
  const index = year * 12 + (month - 1) + months;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

/** Âm khi [a] trước [b], 0 khi cùng một tháng. */
export function compareMonths(a: SolarMonth, b: SolarMonth): number {
  return a.year * 12 + a.month - (b.year * 12 + b.month);
}

/** Tháng gần [month] nhất trong khoảng từ [first] tới [last]. */
export function clampMonth(month: SolarMonth, first: SolarMonth, last: SolarMonth): SolarMonth {
  return compareMonths(month, first) < 0 ? first : compareMonths(month, last) > 0 ? last : month;
}

/** Các ngày trong một tháng dương lịch. */
export function monthDays({ year, month }: SolarMonth): CalendarDay[] {
  const length = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return Array.from({ length }, (_, index) => {
    const date = { year, month, day: index + 1 };
    return { date, lunar: toLunar(date) };
  });
}

/**
 * Các tháng âm lịch nằm trong những ngày [days] liền nhau: "tháng 10, tháng 11 năm Bính Ngọ", "tháng Chạp năm Bính Ngọ,
 * tháng Giêng năm Đinh Mùi".
 */
export function lunarMonthsLabel(days: readonly CalendarDay[]): string {
  const months = days.filter(({ lunar }, index) => index === 0 || lunar.day === 1).map(({ lunar }) => lunar);
  return months
    .map((lunar, index) => {
      const name = `tháng ${lunarMonthLabel(lunar)}`;
      return months[index + 1]?.year === lunar.year ? name : `${name} năm ${lunarYearName(lunar)}`;
    })
    .join(', ');
}

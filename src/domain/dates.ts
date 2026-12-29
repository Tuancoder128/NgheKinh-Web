import { dayOfWeek, today, type LocalDate } from './localDate';
import { lunarYearName, toLunar, type LunarDate } from './lunar';

const WEEKDAYS = ['Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy', 'Chủ Nhật'];

/** Tên thứ viết tắt trên đầu lịch; tuần bắt đầu từ thứ Hai như lịch treo tường ở Việt Nam. */
export const SHORT_WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

/** "Thứ Tư, 28 tháng 10, 2026" */
export function todayLabel(date: LocalDate = today()): string {
  return `${WEEKDAYS[dayOfWeek(date) - 1]}, ${date.day} tháng ${date.month}, ${date.year}`;
}

/** "ngày 20 tháng 9 năm Bính Ngọ"; đầu tháng là "mùng", tháng 1 là "Giêng", tháng 12 là "Chạp", có ghi tháng nhuận. */
export function lunarDateLabel(date: LocalDate = today()): string {
  const lunar = toLunar(date);
  const day = lunar.day <= 10 ? `mùng ${lunar.day}` : String(lunar.day);
  return `ngày ${day} tháng ${lunarMonthLabel(lunar)} năm ${lunarYearName(lunar)}`;
}

/** "Mùng 1 tháng 10 · Bính Ngọ", "Ngày 20 tháng Chạp · Bính Ngọ": ngày âm lịch ngắn gọn cho thẻ "Hôm nay" ở Trang chủ. */
export function lunarShortLabel(date: LocalDate = today()): string {
  const lunar = toLunar(date);
  const day = lunar.day <= 10 ? `Mùng ${lunar.day}` : `Ngày ${lunar.day}`;
  return `${day} tháng ${lunarMonthLabel(lunar)} · ${lunarYearName(lunar)}`;
}

/** Tháng âm lịch: tháng 1 là "Giêng", tháng 12 là "Chạp", còn lại ghi số; có ghi tháng nhuận. */
export function lunarMonthLabel(lunar: LunarDate): string {
  const month = lunarMonthName(lunar.month);
  return lunar.isLeapMonth ? `${month} nhuận` : month;
}

/** Tên tháng âm lịch, đứng sau chữ "tháng": "Giêng", "2"… "11", "Chạp". */
export function lunarMonthName(month: number): string {
  return month === 1 ? 'Giêng' : month === 12 ? 'Chạp' : String(month);
}

/** "mùng 5 tháng 3", "ngày 23 tháng Chạp": ngày âm lịch lặp lại hằng năm, như ngày giỗ. */
export function lunarDayLabel(day: number, month: number): string {
  return `${day <= 10 ? 'mùng' : 'ngày'} ${day} tháng ${lunarMonthName(month)}`;
}

/** "20/10 âm lịch", "17/6 nhuận âm lịch": ngày âm lịch của ngày dương [date], ngắn gọn. */
export function lunarNumbersLabel(date: LocalDate): string {
  const { day, month, isLeapMonth } = toLunar(date);
  return `${day}/${month}${isLeapMonth ? ' nhuận' : ''} âm lịch`;
}

/** "11/4/2027": ngày dương lịch, ngắn gọn. */
export function shortDateLabel({ day, month, year }: LocalDate): string {
  return `${day}/${month}/${year}`;
}

/** "Chủ Nhật, 11/4/2027": thứ và ngày dương lịch, ngắn gọn; ngày sắp tới thì khỏi ghi năm ([withYear] là false). */
export function weekdayLabel(date: LocalDate, withYear = true): string {
  return `${WEEKDAYS[dayOfWeek(date) - 1]}, ${date.day}/${date.month}${withYear ? `/${date.year}` : ''}`;
}

/** Giờ nói như người Việt: "5 giờ sáng", "7 giờ 30 tối". */
export function timeLabel(hour: number, minute: number): string {
  const period =
    hour === 0 || hour === 22 || hour === 23
      ? 'đêm'
      : hour <= 10
        ? 'sáng'
        : hour <= 12
          ? 'trưa'
          : hour <= 17
            ? 'chiều'
            : 'tối';
  const clock = hour === 0 ? 12 : hour > 12 ? hour - 12 : hour;
  return minute === 0 ? `${clock} giờ ${period}` : `${clock} giờ ${minute} ${period}`;
}

export function greeting(now: Date = new Date()): string {
  const hour = now.getHours();
  if (hour >= 4 && hour <= 10) return 'Chào buổi sáng';
  if (hour >= 11 && hour <= 13) return 'Chào buổi trưa';
  if (hour >= 14 && hour <= 17) return 'Chào buổi chiều';
  return 'Chào buổi tối';
}

/** Ngày của một thời điểm, như "17/12/2026". */
export function dayLabel(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
}

/** Ngày của một giờ ISO, như "17/12/2026"; null khi không có hay sai. */
export function isoDayLabel(iso: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : dayLabel(date);
}

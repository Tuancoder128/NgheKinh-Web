import { plusDays, today, type LocalDate } from './localDate';
import { lunarYearName, toLunar } from './lunar';

/**
 * Hành khiển, Hành binh, Phán quan của năm Tý, năm Sửu… tới năm Hợi: ba vị quan coi việc trần gian, mười hai năm một
 * vòng. Văn khấn Giao thừa tiễn các vị của năm cũ, đón các vị của năm mới. Năm Ngọ, năm Mùi theo bài người dùng đưa
 * (29/12/2026); các năm khác theo bảng đăng trên Thể thao & Văn hóa, VietNamNet, Znews (có nơi chép khác vài tên).
 */
const OFFICIALS: readonly (readonly [string, string, string])[] = [
  ['Chu Vương', 'Thiên Ôn', 'Lý Tào'],
  ['Triệu Vương', 'Tam Thập Lục Thương', 'Khúc Tào'],
  ['Ngụy Vương', 'Mộc Tinh', 'Tiêu Tào'],
  ['Trịnh Vương', 'Thạch Tinh', 'Liễu Tào'],
  ['Sở Vương', 'Hỏa Tinh', 'Biểu Tào'],
  ['Ngô Vương', 'Thiên Hao', 'Hứa Tào'],
  ['Tần Vương', 'Thiên Mao', 'Ngọc Tào'],
  ['Tống Vương', 'Ngũ Đạo', 'Lâm Tào'],
  ['Tề Vương', 'Ngũ Miếu', 'Tống Tào'],
  ['Lỗ Vương', 'Ngũ Nhạc', 'Cự Tào'],
  ['Việt Vương', 'Thiên Bá', 'Thành Tào'],
  ['Lưu Vương', 'Ngũ Ôn', 'Nguyễn Tào'],
];

/** Một năm âm lịch trong văn khấn Giao thừa: tên năm, như "Bính Ngọ", và các vị quan coi năm đó. */
export interface OfficialsYear {
  readonly name: string;
  readonly officials: string;
}

export interface NewYearEve {
  readonly oldYear: OfficialsYear;
  readonly newYear: OfficialsYear;
}

/** Mã bài Văn khấn Giao thừa (src/data/vanKhan.json). */
export const NEW_YEAR_PRAYER_ID = 'giao-thua';

/** Bác khấn giao thừa lúc sang canh thì máy đã ghi mùng 1: tới giờ này sáng mùng 1 vẫn coi là đêm giao thừa. */
const NIGHT_ENDS_HOUR = 4;

/**
 * Lúc này có phải đêm giao thừa không, để thẻ Hôm nay ở Trang chủ đưa sẵn Văn khấn Giao thừa: 'eve' là cả ngày cuối
 * tháng Chạp (29 hay 30), 'newYear' là từ nửa đêm tới gần sáng mùng 1 Tết; null với lúc khác.
 */
export function newYearNight(now: Date): 'eve' | 'newYear' | null {
  const isNewYear = (date: LocalDate) => {
    const lunar = toLunar(date);
    return lunar.day === 1 && lunar.month === 1 && !lunar.isLeapMonth;
  };
  const date = today(now);
  if (isNewYear(plusDays(date, 1))) return 'eve';
  return isNewYear(date) && now.getHours() < NIGHT_ENDS_HOUR ? 'newYear' : null;
}

/** Giao thừa sắp tới; trong tháng Giêng thì là giao thừa vừa qua, vì bác khấn lúc sang canh thì máy đã ghi mùng 1. */
export function newYearEveOf(date: LocalDate): NewYearEve {
  const lunar = toLunar(date);
  const yearOf = (year: number): OfficialsYear => {
    const [governor, marshal, judge] = OFFICIALS[(year + 8) % 12];
    return {
      name: lunarYearName({ ...lunar, year }),
      officials: `${governor} Hành khiển, ${marshal} Hành binh chi thần, ${judge} Phán quan`,
    };
  };
  const newYear = lunar.month === 1 ? lunar.year : lunar.year + 1;
  return { oldYear: yearOf(newYear - 1), newYear: yearOf(newYear) };
}

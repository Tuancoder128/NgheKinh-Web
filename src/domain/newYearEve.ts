import type { LocalDate } from './localDate';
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

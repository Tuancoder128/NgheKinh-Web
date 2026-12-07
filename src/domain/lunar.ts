import type { LocalDate } from './localDate';

/** Ngày âm lịch Việt Nam; [isLeapMonth] là tháng nhuận. */
export interface LunarDate {
  readonly day: number;
  readonly month: number;
  readonly year: number;
  readonly isLeapMonth: boolean;
}

/** Âm lịch Việt Nam tính theo giờ Hà Nội (GMT+7), nên có năm Tết lệch một ngày so với âm lịch Trung Quốc. */
const TIME_ZONE = 7.0;

const CAN = ['Giáp', 'Ất', 'Bính', 'Đinh', 'Mậu', 'Kỷ', 'Canh', 'Tân', 'Nhâm', 'Quý'];
const CHI = ['Tý', 'Sửu', 'Dần', 'Mão', 'Thìn', 'Tỵ', 'Ngọ', 'Mùi', 'Thân', 'Dậu', 'Tuất', 'Hợi'];

/** Tên năm âm lịch theo can chi, ví dụ năm 2026 là "Bính Ngọ". */
export function lunarYearName(lunar: LunarDate): string {
  return `${CAN[(lunar.year + 6) % 10]} ${CHI[(lunar.year + 8) % 12]}`;
}

/**
 * Đổi ngày dương sang ngày âm lịch Việt Nam, theo thuật toán âm lịch của Hồ Ngọc Đức:
 * tháng âm bắt đầu từ ngày Sóc (trăng mới); tháng 11 là tháng chứa ngày Đông chí;
 * năm có 13 tháng thì tháng nhuận là tháng đầu tiên không chứa trung khí.
 */
export function toLunar(date: LocalDate): LunarDate {
  const { day, month, year } = date;
  const dayNumber = julianDay(day, month, year);
  const k = Math.floor((dayNumber - 2415021.076998695) / 29.530588853);
  let monthStart = newMoonDay(k + 1);
  if (monthStart > dayNumber) monthStart = newMoonDay(k);
  let a11 = lunarMonth11(year);
  let b11 = a11;
  let lunarYear: number;
  if (a11 >= monthStart) {
    lunarYear = year;
    a11 = lunarMonth11(year - 1);
  } else {
    lunarYear = year + 1;
    b11 = lunarMonth11(year + 1);
  }
  const diff = Math.floor((monthStart - a11) / 29);
  let lunarMonth = diff + 11;
  let isLeapMonth = false;
  if (b11 - a11 > 365) {
    const leapMonthDiff = leapMonthOffset(a11);
    if (diff >= leapMonthDiff) {
      lunarMonth = diff + 10;
      isLeapMonth = diff === leapMonthDiff;
    }
  }
  if (lunarMonth > 12) lunarMonth -= 12;
  if (lunarMonth >= 11 && diff < 4) lunarYear -= 1;
  return { day: dayNumber - monthStart + 1, month: lunarMonth, year: lunarYear, isLeapMonth };
}

/** Số ngày Julius của một ngày dương (lịch Gregory, trước 15/10/1582 dùng lịch Julius). */
function julianDay(day: number, month: number, year: number): number {
  const a = Math.floor((14 - month) / 12);
  const y = year + 4800 - a;
  const m = month + 12 * a - 3;
  const base = day + Math.floor((153 * m + 2) / 5) + 365 * y + Math.floor(y / 4);
  const jd = base - Math.floor(y / 100) + Math.floor(y / 400) - 32045;
  return jd < 2299161 ? base - 32083 : jd;
}

/** Ngày (số ngày Julius, theo giờ Việt Nam) có Sóc thứ [k] tính từ Sóc ngày 1/1/1900. */
function newMoonDay(k: number): number {
  const t = k / 1236.85;
  const t2 = t * t;
  const t3 = t2 * t;
  const dr = Math.PI / 180;
  let jd1 = 2415020.75933 + 29.53058868 * k + 0.0001178 * t2 - 0.000000155 * t3;
  jd1 += 0.00033 * Math.sin((166.56 + 132.87 * t - 0.009173 * t2) * dr);
  const m = 359.2242 + 29.10535608 * k - 0.0000333 * t2 - 0.00000347 * t3; // dị thường trung bình của Mặt Trời
  const mpr = 306.0253 + 385.81691806 * k + 0.0107306 * t2 + 0.00001236 * t3; // dị thường trung bình của Mặt Trăng
  const f = 21.2964 + 390.67050646 * k - 0.0016528 * t2 - 0.00000239 * t3; // đối số vĩ độ của Mặt Trăng
  let c1 = (0.1734 - 0.000393 * t) * Math.sin(m * dr) + 0.0021 * Math.sin(2 * dr * m);
  c1 = c1 - 0.4068 * Math.sin(mpr * dr) + 0.0161 * Math.sin(dr * 2 * mpr);
  c1 -= 0.0004 * Math.sin(dr * 3 * mpr);
  c1 = c1 + 0.0104 * Math.sin(dr * 2 * f) - 0.0051 * Math.sin(dr * (m + mpr));
  c1 = c1 - 0.0074 * Math.sin(dr * (m - mpr)) + 0.0004 * Math.sin(dr * (2 * f + m));
  c1 = c1 - 0.0004 * Math.sin(dr * (2 * f - m)) - 0.0006 * Math.sin(dr * (2 * f + mpr));
  c1 = c1 + 0.001 * Math.sin(dr * (2 * f - mpr)) + 0.0005 * Math.sin(dr * (2 * mpr + m));
  const deltaT =
    t < -11
      ? 0.001 + 0.000839 * t + 0.0002261 * t2 - 0.00000845 * t3 - 0.000000081 * t * t3
      : -0.000278 + 0.000265 * t + 0.000262 * t2;
  return Math.floor(jd1 + c1 - deltaT + 0.5 + TIME_ZONE / 24);
}

/** Kinh độ Mặt Trời lúc 0 giờ (giờ Việt Nam) của ngày [dayNumber], tính theo cung 30 độ (0..11). */
function sunLongitude(dayNumber: number): number {
  const t = (dayNumber - 2451545.5 - TIME_ZONE / 24) / 36525;
  const t2 = t * t;
  const dr = Math.PI / 180;
  const m = 357.5291 + 35999.0503 * t - 0.0001559 * t2 - 0.00000048 * t * t2;
  const l0 = 280.46645 + 36000.76983 * t + 0.0003032 * t2;
  let dl = (1.9146 - 0.004817 * t - 0.000014 * t2) * Math.sin(dr * m);
  dl = dl + (0.019993 - 0.000101 * t) * Math.sin(dr * 2 * m) + 0.00029 * Math.sin(dr * 3 * m);
  let l = (l0 + dl) * dr;
  l -= Math.PI * 2 * Math.floor(l / (Math.PI * 2));
  return Math.floor((l / Math.PI) * 6);
}

/** Ngày bắt đầu tháng 11 âm lịch (tháng chứa Đông chí) của năm dương [year]. */
function lunarMonth11(year: number): number {
  const off = julianDay(31, 12, year) - 2415021;
  const k = Math.floor(off / 29.530588853);
  const newMoon = newMoonDay(k);
  return sunLongitude(newMoon) >= 9 ? newMoonDay(k - 1) : newMoon;
}

/** Vị trí tháng nhuận, tính từ tháng 11 âm lịch bắt đầu ngày [a11]. */
function leapMonthOffset(a11: number): number {
  const k = Math.floor((a11 - 2415021.076998695) / 29.530588853 + 0.5);
  let i = 1;
  let arc = sunLongitude(newMoonDay(k + i));
  let last: number;
  do {
    last = arc;
    i++;
    arc = sunLongitude(newMoonDay(k + i));
  } while (arc !== last && i < 14);
  return i - 1;
}

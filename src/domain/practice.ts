import { isoDate, plusDays, type LocalDate } from './localDate';

/** Tụng, đọc ít nhất chừng này giây trong ngày mới tính là ngày có công phu (mở bài xem qua thì không tính). */
export const MIN_PRACTICE_SECONDS = 60;

/**
 * Công phu trong tháng của [today]: những ngày có tụng, tổng thời gian, và chuỗi ngày tụng liên tiếp.
 *
 * @param days ngày trong tháng (1 tới 31) có công phu -> số giây đã tụng, đọc
 * @param totalSeconds tổng thời gian tụng, đọc trong tháng, kể cả những ngày tụng chưa đủ một phút
 * @param streak số ngày liên tiếp có công phu tính tới hôm nay; hôm nay chưa tụng thì tính tới hôm qua
 */
export interface PracticeSummary {
  readonly today: LocalDate;
  readonly days: ReadonlyMap<number, number>;
  readonly totalSeconds: number;
  readonly streak: number;
  readonly practicedToday: boolean;
}

/** Tóm tắt công phu từ nhật ký (ngày "yyyy-mm-dd" -> số giây đã tụng, đọc). */
export function practiceSummary(log: Readonly<Record<string, number>>, today: LocalDate): PracticeSummary {
  const seconds = (date: LocalDate) => log[isoDate(date)] ?? 0;
  const monthPrefix = isoDate(today).slice(0, 8);
  const practicedToday = seconds(today) >= MIN_PRACTICE_SECONDS;
  let day = practicedToday ? today : plusDays(today, -1);
  let streak = 0;
  while (seconds(day) >= MIN_PRACTICE_SECONDS) {
    streak++;
    day = plusDays(day, -1);
  }
  const days = new Map<number, number>();
  let totalSeconds = 0;
  for (const [key, value] of Object.entries(log)) {
    if (!key.startsWith(monthPrefix)) continue;
    totalSeconds += value;
    if (value >= MIN_PRACTICE_SECONDS) days.set(Number(key.slice(8)), value);
  }
  return { today, days, totalSeconds, streak, practicedToday };
}

import { isoDate, parseIsoDate, plusDays, type LocalDate } from './localDate';
import type { SolarMonth } from './lunarMonth';

/** Tụng, đọc ít nhất chừng này giây trong ngày mới tính là ngày có công phu (mở bài xem qua thì không tính). */
export const MIN_PRACTICE_SECONDS = 60;

/** Nhật ký công phu: ngày "yyyy-mm-dd" -> số giây đã tụng, đọc. */
export type PracticeLog = Readonly<Record<string, number>>;

/** Chuỗi ngày tụng liên tiếp tính tới hôm nay. */
export interface PracticeStreak {
  /** Số ngày liên tiếp có công phu; hôm nay chưa tụng thì tính tới hôm qua. */
  readonly streak: number;
  readonly practicedToday: boolean;
}

export function practiceStreak(log: PracticeLog, today: LocalDate): PracticeStreak {
  const seconds = (date: LocalDate) => log[isoDate(date)] ?? 0;
  const practicedToday = seconds(today) >= MIN_PRACTICE_SECONDS;
  let day = practicedToday ? today : plusDays(today, -1);
  let streak = 0;
  while (seconds(day) >= MIN_PRACTICE_SECONDS) {
    streak++;
    day = plusDays(day, -1);
  }
  return { streak, practicedToday };
}

/** Bác đã có ngày nào tụng chưa. */
export const hasPractised = (log: PracticeLog): boolean =>
  Object.values(log).some((seconds) => seconds >= MIN_PRACTICE_SECONDS);

/** Công phu của một tháng dương lịch. */
export interface PracticeMonth {
  /** Các ngày trong tháng (1 tới 31) có công phu. */
  readonly days: ReadonlySet<number>;
  /** Tổng thời gian tụng, đọc trong tháng, kể cả những ngày tụng chưa đủ một phút. */
  readonly totalSeconds: number;
}

export function practiceMonth(log: PracticeLog, { year, month }: SolarMonth): PracticeMonth {
  const prefix = isoDate({ year, month, day: 1 }).slice(0, 8);
  const days = new Set<number>();
  let totalSeconds = 0;
  for (const [key, value] of Object.entries(log)) {
    if (!key.startsWith(prefix)) continue;
    totalSeconds += value;
    if (value >= MIN_PRACTICE_SECONDS) days.add(Number(key.slice(8)));
  }
  return { days, totalSeconds };
}

/** Năm của ngày đầu tiên trong nhật ký; null khi chưa tụng lần nào. */
export function firstPracticeYear(log: PracticeLog): number | null {
  const years = Object.keys(log).flatMap((key) => parseIsoDate(key)?.year ?? []);
  return years.length > 0 ? Math.min(...years) : null;
}

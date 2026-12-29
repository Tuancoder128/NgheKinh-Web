/**
 * Ngày theo lịch (không có giờ), như LocalDate bên Android. Tính bằng mốc UTC nên cộng trừ ngày không lệch vì giờ mùa
 * hè hay múi giờ của máy.
 */
export interface LocalDate {
  readonly year: number;
  /** 1 tới 12. */
  readonly month: number;
  /** 1 tới 31. */
  readonly day: number;
}

const DAY_MS = 86_400_000;

/** Hôm nay theo giờ của máy. */
export function today(now: Date = new Date()): LocalDate {
  return { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() };
}

export function plusDays(date: LocalDate, days: number): LocalDate {
  const moved = new Date(Date.UTC(date.year, date.month - 1, date.day) + days * DAY_MS);
  return { year: moved.getUTCFullYear(), month: moved.getUTCMonth() + 1, day: moved.getUTCDate() };
}

/** Từ [from] tới [to] là mấy ngày; số âm khi [to] ở trước. */
export function daysBetween(from: LocalDate, to: LocalDate): number {
  return (Date.UTC(to.year, to.month - 1, to.day) - Date.UTC(from.year, from.month - 1, from.day)) / DAY_MS;
}

/** 1 là Thứ Hai … 7 là Chủ Nhật, như DayOfWeek bên Android. */
export function dayOfWeek(date: LocalDate): number {
  const sundayFirst = new Date(Date.UTC(date.year, date.month - 1, date.day)).getUTCDay();
  return sundayFirst === 0 ? 7 : sundayFirst;
}

/** "2026-12-07": khoá lưu nhật ký công phu. */
export function isoDate(date: LocalDate): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.year}-${pad(date.month)}-${pad(date.day)}`;
}

export function parseIsoDate(text: string): LocalDate | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  return match ? { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) } : null;
}

export function sameDate(a: LocalDate, b: LocalDate): boolean {
  return a.year === b.year && a.month === b.month && a.day === b.day;
}

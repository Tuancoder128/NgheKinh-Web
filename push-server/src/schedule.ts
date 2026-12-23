import { plusDays, type LocalDate } from '../../src/domain/localDate';
import { specialDayOf } from '../../src/domain/specialDays';

/** Cách nhắc của một máy (ReminderSettings ở trang), giờ nhắc đổi ra phút trong ngày. */
export interface Plan {
  readonly daily: boolean;
  readonly specialDays: boolean;
  /** Phút trong ngày theo giờ của máy: 19:00 là 1140. */
  readonly minute: number;
  readonly timeZone: string;
}

/** Tìm lần nhắc kế tiếp trong chừng này ngày: rằm và mùng 1 cách nhau nhiều nhất 16 ngày. */
const LOOK_AHEAD_DAYS = 40;

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatterOf(timeZone: string): Intl.DateTimeFormat {
  let formatter = formatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
    });
    formatters.set(timeZone, formatter);
  }
  return formatter;
}

export function isTimeZone(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > 64) return false;
  try {
    formatterOf(value);
    return true;
  } catch {
    return false;
  }
}

/** Ngày và phút trong ngày mà đồng hồ ở [timeZone] đang chỉ, lúc [epochMinute] (số phút từ 1970, giờ quốc tế). */
function localTimeAt(epochMinute: number, timeZone: string): { readonly date: LocalDate; readonly minute: number } {
  const parts: Record<string, number> = {};
  for (const { type, value } of formatterOf(timeZone).formatToParts(epochMinute * 60_000)) parts[type] = Number(value);
  return {
    date: { year: parts.year, month: parts.month, day: parts.day },
    minute: parts.hour * 60 + parts.minute,
  };
}

const wallMinute = (date: LocalDate, minute: number) => Date.UTC(date.year, date.month - 1, date.day) / 60_000 + minute;

/** Lúc đồng hồ ở [timeZone] chỉ phút [minute] của ngày [date] (số phút từ 1970, giờ quốc tế). */
function epochMinuteOf(date: LocalDate, minute: number, timeZone: string): number {
  const wall = wallMinute(date, minute);
  let epoch = wall;
  // Trừ độ lệch múi giờ; tính hai lần vì nơi có giờ mùa hè, độ lệch có thể đổi ngay hôm đó.
  for (let i = 0; i < 2; i++) {
    const local = localTimeAt(epoch, timeZone);
    epoch = wall - (wallMinute(local.date, local.minute) - epoch);
  }
  return epoch;
}

/**
 * Lần nhắc đầu tiên sau [nowMinute] theo [plan]: mỗi ngày, hay chỉ ngày rằm, mùng 1, ngày vía (cùng cách tính âm lịch
 * với trang). Tính theo giờ ở nơi của máy, nên nơi có giờ mùa hè vẫn nhắc đúng 7 giờ tối. null khi không nhắc gì.
 */
export function nextReminder(plan: Plan, nowMinute: number): number | null {
  if (!plan.daily && !plan.specialDays) return null;
  const today = localTimeAt(nowMinute, plan.timeZone).date;
  for (let ahead = 0; ahead <= LOOK_AHEAD_DAYS; ahead++) {
    const date = plusDays(today, ahead);
    if (!plan.daily && !specialDayOf(date)) continue;
    const at = epochMinuteOf(date, plan.minute, plan.timeZone);
    if (at > nowMinute) return at;
  }
  return null;
}

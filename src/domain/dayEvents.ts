import type { LocalDate } from './localDate';
import { compareMonths, monthDays, monthOf, plusMonths, type SolarMonth } from './lunarMonth';
import { memorialDates, memorialTitle, type Memorial } from './memorialDays';
import { specialDayOf } from './specialDays';
import { capitalized } from './text';

// Ngày lễ, ngày giỗ đánh dấu trên tờ lịch âm dương mở từ Trang chủ (DayCalendar.tsx, chỉ có ở bản web).

/** 'feast' là rằm, mùng 1, ngày vía; 'memorial' là ngày giỗ, ngày cúng nhà mình đã ghi. */
export type DayEventKind = 'feast' | 'memorial';

export interface DayEvent {
  readonly kind: DayEventKind;
  readonly date: LocalDate;
  /** "Rằm tháng Bảy – Lễ Vu Lan", "Vía Đức Phật A Di Đà", "Giỗ ông nội". */
  readonly name: string;
}

/**
 * Lùi về xa hơn chừng này tháng thì không ghi ngày giỗ nữa: trang không biết các cụ mất năm nào, kẻo lịch năm 1975 lại
 * có giỗ của người khi đó còn sống.
 */
const MEMORIAL_MONTHS_BACK = 12;

/** "Hôm nay rằm tháng Bảy âm lịch – Lễ Vu Lan" thành "Rằm tháng Bảy – Lễ Vu Lan". */
const feastName = (title: string): string =>
  capitalized(title.replace(/^Hôm nay /, '').replace(/ \([^()]*\)$/, '').replace(' âm lịch', ''));

/** Các ngày lễ, ngày giỗ [memorials] trong một tháng dương lịch, theo thứ tự ngày; hôm nay là [now]. */
export function monthEvents(month: SolarMonth, memorials: readonly Memorial[], now: LocalDate): DayEvent[] {
  const days = monthDays(month);
  const longAgo = compareMonths(month, plusMonths(monthOf(now), -MEMORIAL_MONTHS_BACK)) < 0;
  const groups = longAgo ? [] : memorialDates(memorials, days[0].date, days.length);
  return days.flatMap(({ date }): DayEvent[] => {
    const special = specialDayOf(date);
    const group = groups.find((it) => it.date.day === date.day);
    return [
      ...(special ? [{ kind: 'feast' as const, date, name: feastName(special.title) }] : []),
      ...(group ? [{ kind: 'memorial' as const, date, name: capitalized(memorialTitle(group.memorials)) }] : []),
    ];
  });
}

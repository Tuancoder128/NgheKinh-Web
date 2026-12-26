import { isoDate, today } from '../domain/localDate';
import { memorialSignature } from '../domain/memorialDays';
import { reminderCalendar, specialDaysUntil, type ReminderSettings } from '../domain/reminderCalendar';
import { catalogIndex } from './catalog';
import { saveFile } from './saveFile';
import { markCalendarExported, remindedMemorials } from './userData';

/** Tên tệp lịch tải về. */
export const CALENDAR_FILE_NAME = 'nghe-kinh-nhac-tung-kinh.ics';

/** Tạo tệp lịch có lời nhắc tụng kinh theo [settings], có cả ngày giỗ, rồi tải về để bác mở bằng lịch của điện thoại. */
export function addRemindersToCalendar(settings: ReminderSettings): void {
  const from = today();
  const index = catalogIndex.peek();
  const memorials = remindedMemorials.peek();
  const content = reminderCalendar({
    settings,
    memorials,
    from,
    siteUrl: location.href.split('#')[0],
    chantTitle: (id) => index?.chantById.get(id)?.title ?? null,
    prayerTitle: (id) => index?.prayerById.get(id)?.title ?? null,
    now: new Date(),
  });
  saveFile(CALENDAR_FILE_NAME, content, 'text/calendar;charset=utf-8');
  markCalendarExported({
    at: new Date().toISOString(),
    settings,
    until: settings.specialDays || memorials.length > 0 ? isoDate(specialDaysUntil(from)) : null,
    memorials: memorialSignature(memorials),
  });
}

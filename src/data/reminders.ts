import { isoDate, today } from '../domain/localDate';
import { reminderCalendar, specialDaysUntil, type ReminderSettings } from '../domain/reminderCalendar';
import { catalogIndex } from './catalog';
import { saveFile } from './saveFile';
import { markCalendarExported } from './userData';

/** Tên tệp lịch tải về. */
export const CALENDAR_FILE_NAME = 'nghe-kinh-nhac-tung-kinh.ics';

/** Tạo tệp lịch có lời nhắc tụng kinh theo [settings] rồi tải về, để bác mở bằng lịch của điện thoại. */
export function addRemindersToCalendar(settings: ReminderSettings): void {
  const from = today();
  const chants = catalogIndex.peek()?.chantById;
  const content = reminderCalendar({
    settings,
    from,
    siteUrl: location.href.split('#')[0],
    chantTitle: (id) => chants?.get(id)?.title ?? null,
    now: new Date(),
  });
  saveFile(CALENDAR_FILE_NAME, content, 'text/calendar;charset=utf-8');
  markCalendarExported({
    at: new Date().toISOString(),
    settings,
    until: settings.specialDays ? isoDate(specialDaysUntil(from)) : null,
  });
}

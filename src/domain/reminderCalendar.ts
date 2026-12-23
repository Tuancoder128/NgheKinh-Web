import { isoDate, plusDays, type LocalDate } from './localDate';
import { specialDayOf, suggestedChantId, type SpecialDay } from './specialDays';

/**
 * Nhắc tụng kinh (ReminderSettings bên Android): nhắc mỗi ngày, nhắc ngày rằm, mùng 1, ngày vía, lúc [hour]:[minute].
 * Dùng cho cả hai cách nhắc của bản web: thông báo của Nghe Kinh (src/app/pushReminder.ts), và lịch của điện thoại, qua
 * một tệp lịch (.ics) tạo ở đây, cho trình duyệt không nhận được thông báo.
 */
export interface ReminderSettings {
  readonly daily: boolean;
  readonly specialDays: boolean;
  readonly hour: number;
  readonly minute: number;
}

/** Như bên Android: nhắc mỗi ngày và ngày rằm, mùng 1, ngày vía, lúc 7 giờ tối. */
export const DEFAULT_REMINDER: ReminderSettings = { daily: true, specialDays: true, hour: 19, minute: 0 };

/**
 * Ngày rằm, mùng 1, ngày vía có trong tệp lịch: hai năm kể từ hôm nay. Ngày âm lịch không lặp lại đều theo dương
 * lịch, nên lịch không tự tính tiếp được; hết hai năm thì thêm lại.
 */
export const SPECIAL_DAYS_AHEAD = 730;

export interface CalendarRequest {
  readonly settings: ReminderSettings;
  /** Ngày đầu tiên có nhắc (hôm nay). */
  readonly from: LocalDate;
  /** Địa chỉ trang Nghe Kinh, không có phần "#…". */
  readonly siteUrl: string;
  /** Tên bài tụng theo mã; null khi không có trong danh mục. */
  readonly chantTitle: (id: string) => string | null;
  readonly now: Date;
}

/** Ngày cuối cùng có nhắc rằm, mùng 1, ngày vía trong tệp lịch tạo hôm [from]. */
export function specialDaysUntil(from: LocalDate): LocalDate {
  return plusDays(from, SPECIAL_DAYS_AHEAD - 1);
}

/**
 * Tệp lịch (iCalendar, RFC 5545) với lời nhắc tụng kinh:
 * - Nhắc mỗi ngày: một sự kiện lặp lại hằng ngày "Đến giờ tụng kinh". Ngày rằm, mùng 1, ngày vía đã có sự kiện riêng
 *   thì bỏ ngày đó đi, để không nhắc hai lần cùng giờ (bên Android cũng chỉ hiện một thông báo).
 * - Ngày rằm, mùng 1, ngày vía: mỗi ngày một sự kiện, tên ngày kèm bài kinh hợp ngày (hay Kinh Dược Sư cầu an, như gợi
 *   ý ở Trang chủ), bấm vào đường dẫn là mở thẳng bài đó.
 * Giờ ghi theo giờ của máy (không kèm múi giờ): đi đâu cũng nhắc đúng 7 giờ tối ở nơi đó. Lịch nhắc ngay lúc bắt đầu.
 */
export function reminderCalendar(request: CalendarRequest): string {
  const { settings, from, siteUrl, chantTitle, now } = request;
  const clock = `${pad(settings.hour)}${pad(settings.minute)}`;
  const at = (date: LocalDate) => `${isoDate(date).replaceAll('-', '')}T${clock}00`;
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const special = settings.specialDays ? specialDates(from) : [];
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Nghe Kinh//Nhac tung kinh//VI',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${text('Nghe Kinh – nhắc tụng kinh')}`,
  ];
  // Mã sự kiện có cả giờ nhắc: thêm lại đúng tệp cũ thì lịch nhận ra là sự kiện đã có; đổi giờ là sự kiện mới.
  const event = (uid: string, start: string, summary: string, description: string, url: string, extra: string[] = []) => [
    'BEGIN:VEVENT',
    `UID:${uid}-${clock}@nghe-kinh`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${start}`,
    'DURATION:PT30M',
    ...extra,
    `SUMMARY:${text(summary)}`,
    `DESCRIPTION:${text(description)}`,
    `URL:${url}`,
    // Không tính là bận: lời nhắc không chiếm chỗ trong lịch hẹn.
    'TRANSP:TRANSPARENT',
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${text(summary)}`,
    'TRIGGER:PT0M',
    'END:VALARM',
    'END:VEVENT',
  ];
  if (settings.daily) {
    const skipped = special.length > 0 ? [`EXDATE:${special.map(({ date }) => at(date)).join(',')}`] : [];
    lines.push(
      ...event(
        'nhac-moi-ngay',
        at(from),
        'Đến giờ tụng kinh',
        `Mở Nghe Kinh để tụng kinh, niệm Phật: ${siteUrl}`,
        siteUrl,
        ['RRULE:FREQ=DAILY', ...skipped],
      ),
    );
  }
  for (const { date, day } of special) {
    const chantId = day.chantId ?? suggestedChantId(day);
    const title = chantTitle(chantId);
    const url = title ? `${siteUrl}#/tung-kinh/${encodeURIComponent(chantId)}` : siteUrl;
    const name = capitalize(day.title.replace(/^Hôm nay /, ''));
    const summary = day.chantId && title ? `${name} · tụng ${title}` : `${name} · ${day.reason}`;
    const description = !title
      ? `${capitalize(day.reason)}. Mở Nghe Kinh: ${url}`
      : day.chantId
        ? `Cùng tụng ${title} (${day.reason}). Mở bài: ${url}`
        : `Gợi ý tụng ${title}, ${day.reason}. Mở bài: ${url}`;
    lines.push(...event(`nhac-${isoDate(date)}`, at(date), summary, description, url));
  }
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}

function specialDates(from: LocalDate): { date: LocalDate; day: SpecialDay }[] {
  const days: { date: LocalDate; day: SpecialDay }[] = [];
  for (let ahead = 0; ahead < SPECIAL_DAYS_AHEAD; ahead++) {
    const date = plusDays(from, ahead);
    const day = specialDayOf(date);
    if (day) days.push({ date, day });
  }
  return days;
}

const pad = (value: number) => String(value).padStart(2, '0');

const capitalize = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

/** Chữ trong tệp lịch: thêm "\" trước "\", ";", ",", và viết xuống dòng thành "\n". */
const text = (value: string) => value.replace(/[\\;,]/g, (ch) => `\\${ch}`).replace(/\r?\n/g, '\\n');

const encoder = new TextEncoder();

/**
 * Dòng dài hơn 75 byte thì gập lại (dòng sau bắt đầu bằng một dấu cách), như RFC 5545 yêu cầu. Tính theo byte UTF-8 và
 * không cắt giữa một chữ có dấu.
 */
function fold(line: string): string {
  const parts: string[] = [];
  let current = '';
  let size = 0;
  for (const ch of line) {
    const bytes = encoder.encode(ch).length;
    // Dòng gập lại có thêm dấu cách ở đầu, nên chỉ còn 74 byte cho chữ.
    if (size + bytes > (parts.length === 0 ? 75 : 74)) {
      parts.push(current);
      current = '';
      size = 0;
    }
    current += ch;
    size += bytes;
  }
  parts.push(current);
  return parts.join('\r\n ');
}

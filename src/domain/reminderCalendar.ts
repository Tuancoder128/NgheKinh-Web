import { lunarDayLabel } from './dates';
import { isoDate, plusDays, type LocalDate } from './localDate';
import { FAMILY_PRAYER_ID, memorialDates, memorialNames, type MemorialDay } from './memorialDays';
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
 * Ngày rằm, mùng 1, ngày vía, ngày giỗ có trong tệp lịch: hai năm kể từ hôm nay. Ngày âm lịch không lặp lại đều theo
 * dương lịch, nên lịch không tự tính tiếp được; hết hai năm thì thêm lại.
 */
export const SPECIAL_DAYS_AHEAD = 730;

/** Sự kiện ngày giỗ bắt đầu lúc 6 giờ sáng, kịp sửa soạn lễ cúng. */
const MEMORIAL_HOUR = 6;
/** Lịch nhắc trước ngày giỗ chừng này ngày. Một ngày đứng trước: có máy chỉ nhận lời nhắc đầu tiên trong tệp. */
const MEMORIAL_ALARMS = [1, 3] as const;

export interface CalendarRequest {
  readonly settings: ReminderSettings;
  /** Ngày giỗ trong nhà bác đã ghi. */
  readonly memorials: readonly MemorialDay[];
  /** Ngày đầu tiên có nhắc (hôm nay). */
  readonly from: LocalDate;
  /** Địa chỉ trang Nghe Kinh, không có phần "#…". */
  readonly siteUrl: string;
  /** Tên bài tụng, bài văn khấn theo mã; null khi không có trong danh mục. */
  readonly chantTitle: (id: string) => string | null;
  readonly prayerTitle: (id: string) => string | null;
  readonly now: Date;
}

/** Ngày cuối cùng có nhắc rằm, mùng 1, ngày vía, ngày giỗ trong tệp lịch tạo hôm [from]. */
export function specialDaysUntil(from: LocalDate): LocalDate {
  return plusDays(from, SPECIAL_DAYS_AHEAD - 1);
}

/**
 * Tệp lịch (iCalendar, RFC 5545) với lời nhắc tụng kinh:
 * - Nhắc mỗi ngày: một sự kiện lặp lại hằng ngày "Đến giờ tụng kinh". Ngày rằm, mùng 1, ngày vía đã có sự kiện riêng
 *   thì bỏ ngày đó đi, để không nhắc hai lần cùng giờ (bên Android cũng chỉ hiện một thông báo).
 * - Ngày rằm, mùng 1, ngày vía: mỗi ngày một sự kiện, tên ngày kèm bài kinh hợp ngày (hay Kinh Dược Sư cầu an, như gợi
 *   ý ở Trang chủ), bấm vào đường dẫn là mở thẳng bài đó.
 * - Ngày giỗ trong nhà: mỗi lần giỗ một sự kiện lúc 6 giờ sáng; lịch nhắc trước 1 ngày, trước 3 ngày vào giờ bác chọn,
 *   và sáng hôm đó. Đường dẫn mở Văn khấn Gia tiên.
 * Giờ ghi theo giờ của máy (không kèm múi giờ): đi đâu cũng nhắc đúng 7 giờ tối ở nơi đó. Lịch nhắc ngay lúc bắt đầu.
 */
export function reminderCalendar(request: CalendarRequest): string {
  const { settings, memorials, from, siteUrl, chantTitle, prayerTitle, now } = request;
  const clock = `${pad(settings.hour)}${pad(settings.minute)}`;
  const at = (date: LocalDate, time = clock) => `${isoDate(date).replaceAll('-', '')}T${time}00`;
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
  // [early]: ngoài lúc bắt đầu, nhắc thêm trước đó chừng này phút.
  const event = (
    uid: string,
    start: string,
    summary: string,
    description: string,
    url: string,
    extra: string[] = [],
    early: number[] = [],
  ) => [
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
    ...[...early.map((minutes) => `-PT${minutes}M`), 'PT0M'].flatMap((trigger) => [
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${text(summary)}`,
      `TRIGGER:${trigger}`,
      'END:VALARM',
    ]),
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
  const prayer = prayerTitle(FAMILY_PRAYER_ID);
  const prayerUrl = prayer ? `${siteUrl}#/van-khan/${FAMILY_PRAYER_ID}` : siteUrl;
  // Từ giờ bác chọn của mấy hôm trước tới 6 giờ sáng ngày giỗ.
  const early = MEMORIAL_ALARMS.map((days) => days * 1440 + MEMORIAL_HOUR * 60 - (settings.hour * 60 + settings.minute));
  for (const group of memorialDates(memorials, from, SPECIAL_DAYS_AHEAD)) {
    const { day, month } = group.memorials[0];
    const lunar = `${capitalize(lunarDayLabel(day, month))} âm lịch`;
    lines.push(
      ...event(
        `gio-${isoDate(group.date)}`,
        at(group.date, `${pad(MEMORIAL_HOUR)}00`),
        `Giỗ ${memorialNames(group.memorials)}`,
        prayer ? `${lunar}. Đọc ${prayer}: ${prayerUrl}` : `${lunar}. Mở Nghe Kinh: ${prayerUrl}`,
        prayerUrl,
        [],
        early,
      ),
    );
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

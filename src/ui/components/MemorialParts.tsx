import type { ComponentChildren, RefObject } from 'preact';
import { lunarMonthName, weekdayLabel } from '../../domain/dates';
import { today } from '../../domain/localDate';
import { SAME_CALENDAR_SINCE, type CalendarDay } from '../../domain/lunarMonth';
import {
  memorialTitleParts,
  nextMemorial,
  yearlyDayLabel,
  type Memorial,
  type MemorialDate,
  type YearlyDay,
} from '../../domain/memorialDays';
import { capitalized } from '../../domain/text';
import { Icon } from '../Icon';

// Phần dùng chung của ngày giỗ từng người (MemorialDays.tsx) và ngày giỗ chung (SharedMemorial.tsx).

/** "còn 106 ngày", "ngày mai", "hôm nay"; không cắt giữa chừng khi xuống dòng. */
export function daysLeftLabel(daysLeft: number): string {
  const label = daysLeft === 0 ? 'hôm nay' : daysLeft === 1 ? 'ngày mai' : `còn ${daysLeft} ngày`;
  return label.replaceAll(' ', '\u00a0');
}

/** "Chủ Nhật, 11/4/2027 · còn 106 ngày"; chật thì xuống dòng ở dấu "·". */
export function nextLabel({ date, daysLeft }: MemorialDate): string {
  return `${weekdayLabel(date)} · ${daysLeftLabel(daysLeft)}`;
}

/** Tên ngắn chừng này chữ, như "ông ngoại", thì không ngắt dòng ở giữa. */
const SHORT_NAME = 10;

/** Tên người đã khuất, in đậm và có màu, để bác nhìn là thấy ngay giỗ của ai (người dùng nhờ, 31/12/2026). */
export const DeceasedName = ({ name }: { name: string }) => (
  <strong class="memorial-name">{name.length <= SHORT_NAME ? name.replaceAll(' ', '\u00a0') : name}</strong>
);

/** Đứng đầu dòng: "Giỗ ông nội và bà nội", "Lễ 49 ngày của ông nội"; tên người in đậm. */
export const MemorialTitle = ({ memorials }: { memorials: readonly Memorial[] }) => (
  <span class="memorial-title">
    {memorialTitleParts(memorials).map(({ text, who }, i) =>
      who ? <DeceasedName key={i} name={text} /> : i === 0 ? capitalized(text) : text,
    )}
  </span>
);

/** Một dòng trong danh sách, chạm để sửa: tên, ngày giỗ hay ngày mất [day] (nếu có), rồi từng dòng [notes]. */
export function MemorialListRow({
  title,
  day,
  notes,
  onClick,
}: {
  title: ComponentChildren;
  day?: string;
  notes: readonly string[];
  onClick: () => void;
}) {
  return (
    <button type="button" class="memorial-row pressable" onClick={onClick}>
      <span class="memorial-row__text">
        <span class="t-title-large">{title}</span>
        {day && <span class="t-body-large">{capitalized(day)}</span>}
        {notes.map((note) => (
          <span key={note} class="t-body-large memorial-row__next">
            {note}
          </span>
        ))}
      </span>
      <span class="t-title-small memorial-row__action">Sửa</span>
    </button>
  );
}

const DAYS = Array.from({ length: 30 }, (_, i) => i + 1);
const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);

/** Hai ô chọn ngày, tháng âm lịch; 0 là chưa chọn. */
export function LunarDayFields({
  day,
  month,
  onChange,
  dayField,
  monthField,
}: {
  day: number;
  month: number;
  onChange: (day: number, month: number) => void;
  dayField: RefObject<HTMLSelectElement>;
  monthField: RefObject<HTMLSelectElement>;
}) {
  return (
    <div class="memorial-form__date">
      <label class="field-input">
        <span class="t-body-medium field-input__label">Ngày âm lịch</span>
        <select
          ref={dayField}
          class="field-input__box memorial-select t-title-medium"
          value={day}
          onChange={(event) => onChange(Number(event.currentTarget.value), month)}
        >
          <option value={0}>Chọn ngày</option>
          {DAYS.map((item) => (
            <option key={item} value={item}>
              {item <= 10 ? `Mùng ${item}` : `Ngày ${item}`}
            </option>
          ))}
        </select>
      </label>
      <label class="field-input">
        <span class="t-body-medium field-input__label">Tháng âm lịch</span>
        <select
          ref={monthField}
          class="field-input__box memorial-select t-title-medium"
          value={month}
          onChange={(event) => onChange(day, Number(event.currentTarget.value))}
        >
          <option value={0}>Chọn tháng</option>
          {MONTHS.map((item) => (
            <option key={item} value={item}>
              Tháng {lunarMonthName(item)}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}

/** Ngày giỗ đang chọn và lần giỗ sắp tới theo dương lịch. [picked] là ngày bác chạm trên lịch để ra ngày này. */
export function NextDate({ on, picked = null }: { on: YearlyDay; picked?: CalendarDay | null }) {
  return (
    <div class="memorial-form__next" role="status">
      <Icon name="calendarMonth" size={24} />
      <div>
        <p class="t-title-large">{capitalized(yearlyDayLabel(on))}</p>
        <p class="t-body-large">
          Lần tới: {nextLabel(nextMemorial(on, today()))}
          {!on.solar && on.day === 30 && '. Tháng thiếu không có ngày 30 thì nhắc ngày 29'}.
        </p>
        {picked?.lunar.isLeapMonth && (
          <p class="t-body-large">Bác chọn ngày trong tháng nhuận: giỗ hằng năm tính theo tháng thường.</p>
        )}
        {picked && picked.date.year < SAME_CALENDAR_SINCE && (
          <p class="t-body-large">
            Lịch in hồi đó có tháng lệch một ngày. Nhà mình vẫn cúng ngày nào thì bác chọn đúng ngày đó.
          </p>
        )}
      </div>
    </div>
  );
}

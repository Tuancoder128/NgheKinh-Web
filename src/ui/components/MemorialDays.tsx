import { signal } from '@preact/signals';
import { useId, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { closeOverlay, openOverlay, replaceOverlay, selectTab } from '../../app/nav';
import { DEVICE, pushWay } from '../../app/pushReminder';
import { showText } from '../../data/messages';
import {
  memorialDays,
  pushRegistration,
  reminderSettings,
  removeMemorialDay,
  saveMemorialDay,
  setReminderSettings,
} from '../../data/userData';
import { lunarDayLabel, lunarMonthName, timeLabel, weekdayLabel } from '../../domain/dates';
import { sameDate, today } from '../../domain/localDate';
import { compareMonths, monthOf, type CalendarDay, type SolarMonth } from '../../domain/lunarMonth';
import {
  byNextDate,
  cleanMemorialName,
  MAX_MEMORIAL_NAME_LENGTH,
  MEMORIAL_SCHEDULE,
  memorialInMonth,
  memorialNames,
  nearestMemorials,
  nextMemorial,
  type MemorialDate,
  type MemorialDay,
} from '../../domain/memorialDays';
import { capitalized } from '../../domain/text';
import { useNow, useOverlay } from '../hooks';
import { Icon, TrashIcon } from '../Icon';
import { PushReminder } from '../screens/PushReminder';
import { ConfirmDialog } from './ConfirmDialog';
import { LunarCalendar } from './LunarCalendar';
import { Sheet, SheetHeader } from './Sheet';
import './Cards.css';
import './MemorialDays.css';

// Ngày giỗ trong nhà (chỉ có ở bản web): bác ghi một lần theo âm lịch, gần tới ngày thì thẻ "Hôm nay" ở Trang chủ báo
// (HomeToday.tsx), thông báo nhắc tụng và lịch của điện thoại cũng nhắc (pushReminder.ts, reminderCalendar.ts).

const LIST_SHEET = 'memorial-days';
const FORM_SHEET = 'memorial-form';
const REMOVE_DIALOG = 'memorial-remove';

interface FormRequest {
  /** Ngày giỗ đang sửa; null là đang thêm. */
  readonly memorial: MemorialDay | null;
  /** Lưu xong thì hiện bảng các ngày giỗ: ghi ngày đầu tiên, mở thẳng từ Trang chủ. */
  readonly thenList: boolean;
}

const formRequest = signal<FormRequest>({ memorial: null, thenList: false });

function openForm(memorial: MemorialDay | null, thenList = false): void {
  formRequest.value = { memorial, thenList };
  openOverlay(FORM_SHEET);
}

/** Mở bảng các ngày giỗ; chưa ghi ngày nào thì mở luôn bảng ghi, bác đỡ một lần bấm. */
export function openMemorialDays(): void {
  if (memorialDays.peek().length === 0) openForm(null, true);
  else openOverlay(LIST_SHEET);
}

/** "còn 106 ngày", "ngày mai", "hôm nay"; không cắt giữa chừng khi xuống dòng. */
function daysLeftLabel(daysLeft: number): string {
  const label = daysLeft === 0 ? 'hôm nay' : daysLeft === 1 ? 'ngày mai' : `còn ${daysLeft} ngày`;
  return label.replaceAll(' ', '\u00a0');
}

/** "Chủ Nhật, 11/4/2027 · còn 106 ngày"; chật thì xuống dòng ở dấu "·". */
function nextLabel({ date, daysLeft }: MemorialDate): string {
  return `${weekdayLabel(date)} · ${daysLeftLabel(daysLeft)}`;
}

const useToday = () => today(new Date(useNow(60_000, true)));

/** Nút "Ngày giỗ trong nhà" trong nhóm nút tới nhanh ở Trang chủ: mở bảng ghi; đã ghi thì cho biết ngày giỗ gần nhất. */
export function MemorialButton() {
  const next = nearestMemorials(memorialDays.value, useToday(), Infinity);
  return (
    <button type="button" class="home-jump__button home-jump__button--wide pressable" onClick={openMemorialDays}>
      <Icon name="calendarMonth" size={28} />
      <span>
        <span class="t-title-medium">Ngày giỗ trong nhà</span>
        {next && (
          <span class="t-body-medium home-jump__note">
            Giỗ {memorialNames(next.memorials)} · {daysLeftLabel(next.daysLeft)}
          </span>
        )}
      </span>
    </button>
  );
}

/** Các ngày giỗ đã ghi, ngày tới trước đứng trước (chạm một dòng để sửa, xoá), và nút thêm. */
export function MemorialList() {
  const memorials = byNextDate(memorialDays.value, useToday());
  return (
    <div class="memorial-list">
      {memorials.map((memorial) => (
        <button key={memorial.id} type="button" class="memorial-row pressable" onClick={() => openForm(memorial)}>
          <span class="memorial-row__text">
            <span class="t-title-large">Giỗ {memorialNames([memorial])}</span>
            <span class="t-body-large">{capitalized(lunarDayLabel(memorial.day, memorial.month))} âm lịch</span>
            <span class="t-body-large memorial-row__next">{nextLabel(memorial)}</span>
          </span>
          <span class="t-title-small memorial-row__action">Sửa</span>
        </button>
      ))}
      <button
        type="button"
        class={memorials.length > 0 ? 'outlined-button memorial-list__add pressable' : 'filled-button memorial-list__add pressable'}
        onClick={() => openForm(null)}
      >
        <Icon name="add" />
        <span class="t-title-medium">Thêm ngày giỗ</span>
      </button>
    </div>
  );
}

/** Bảng các ngày giỗ, bảng ghi một ngày giỗ, hộp hỏi trước khi xoá: khung trang (App.tsx) giữ sẵn, mở từ đâu cũng được. */
export function MemorialSheets() {
  const list = useOverlay(LIST_SHEET);
  const form = useOverlay(FORM_SHEET);
  const { memorial, thenList } = formRequest.value;
  const formTitle = memorial ? 'Sửa ngày giỗ' : 'Thêm ngày giỗ';
  return (
    <>
      <Sheet open={list.open} onClose={list.hide} label="Ngày giỗ trong nhà">
        <SheetHeader
          title="Ngày giỗ trong nhà"
          subtitle="Bác ghi ngày âm lịch một lần, năm nào Nghe Kinh cũng nhắc."
          onClose={list.hide}
        />
        <div class="sheet-body memorial-body">
          <MemorialList />
          {memorialDays.value.length > 0 && <MemorialReminder />}
        </div>
      </Sheet>
      <Sheet open={form.open} onClose={form.hide} label={formTitle}>
        <SheetHeader title={formTitle} onClose={form.hide} />
        <MemorialForm memorial={memorial} thenList={thenList} />
      </Sheet>
      <RemoveDialog memorial={memorial} />
    </>
  );
}

/**
 * Bác sẽ được nhắc thế nào: thẻ đầu Trang chủ thì luôn báo; muốn điện thoại tự báo thì cần bật thông báo nhắc tụng, và
 * nhắc mỗi ngày, vì máy chủ chỉ biết giờ nhắc chứ không biết ngày giỗ (tên người đã khuất không rời khỏi máy).
 */
function MemorialReminder() {
  const { daily, hour, minute } = reminderSettings.value;
  const on = pushRegistration.value !== null;
  const time = timeLabel(hour, minute);
  const box = useRef<HTMLElement>(null);
  const shown = useRef(false);
  // Bật xong thì nút vừa bấm biến mất: tiêu điểm ở lại phần này, trình đọc màn hình đọc luôn lời báo mới.
  useLayoutEffect(() => {
    if (shown.current && document.activeElement === document.body) box.current?.focus({ preventScroll: true });
    shown.current = true;
  }, [on, daily]);
  return (
    <section class="memorial-reminder" ref={box} tabIndex={-1}>
      <p class="t-body-large">Trước ngày giỗ 7 ngày, thẻ đầu Trang chủ sẽ báo.</p>
      {on && daily && (
        <p class="t-body-large">
          Thông báo trên {DEVICE} cũng nhắc {MEMORIAL_SCHEDULE}, lúc {time}.
        </p>
      )}
      {on && !daily && (
        <>
          <p class="t-body-large">
            Muốn {DEVICE} cũng nhắc {MEMORIAL_SCHEDULE}, bác bật thêm “Nhắc mỗi ngày”.
          </p>
          <button
            type="button"
            class="filled-button pressable memorial-reminder__button"
            onClick={() => {
              setReminderSettings({ ...reminderSettings.peek(), daily: true });
              showText(`Từ nay Nghe Kinh nhắc bác mỗi ngày, lúc ${time}.`);
            }}
          >
            <Icon name="notificationsActive" size={22} />
            <span class="t-title-medium">Bật nhắc mỗi ngày</span>
          </button>
        </>
      )}
      {!on && pushWay.value !== 'none' && (
        <>
          <p class="t-body-large">
            Muốn {DEVICE} tự nhắc {MEMORIAL_SCHEDULE}, bác bật thông báo nhắc tụng.
          </p>
          <PushReminder />
        </>
      )}
      {!on && pushWay.value === 'none' && (
        <>
          <p class="t-body-large">
            Muốn {DEVICE} tự nhắc {MEMORIAL_SCHEDULE}, bác vào Cài đặt, tới mục “Nhắc tụng kinh”, bấm “Thêm vào lịch”.
          </p>
          <button type="button" class="outlined-button pressable memorial-reminder__button" onClick={() => selectTab('settings')}>
            <Icon name="settings" size={22} />
            <span class="t-title-medium">Mở Cài đặt</span>
          </button>
        </>
      )}
    </section>
  );
}

/** Người hay được làm giỗ trong nhà: chạm là điền vào ô tên. */
const PEOPLE = ['Ông nội', 'Bà nội', 'Ông ngoại', 'Bà ngoại', 'Cha', 'Mẹ', 'Chồng', 'Vợ'];
const DAYS = Array.from({ length: 30 }, (_, i) => i + 1);
const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);

/** Lịch lùi được tới tháng này, đủ để tìm ngày mất của ông bà, cụ kỵ. */
const FIRST_MONTH: SolarMonth = { year: 1900, month: 1 };
/** Lần giỗ sắp tới xa nhất là 385 ngày nữa: đang tháng 12 thì có thể rơi vào năm sau nữa. */
const YEARS_AHEAD = 2;

/**
 * Ghi một ngày giỗ: giỗ của ai (chạm nút có sẵn hay gõ tên), rồi ngày giỗ. Bác nhớ ngày âm thì chọn ở hai ô ngày, tháng,
 * lịch mở ngay tới lần giỗ sắp tới; bác chỉ biết ngày dương thì chạm vào ngày đó trên lịch, hai ô tự đổi theo. Chọn xong
 * thì thấy ngay lần tới rơi vào hôm nào, để bác biết đã chọn đúng. Thiếu điều gì thì bấm "Lưu" mới nhắc, nút không bao
 * giờ mờ đi.
 */
function MemorialForm({ memorial, thenList }: FormRequest) {
  const id = useId();
  const [name, setName] = useState(memorial?.name ?? '');
  const [day, setDay] = useState(memorial?.day ?? 0);
  const [month, setMonth] = useState(memorial?.month ?? 0);
  /** Tháng đang mở trên lịch. */
  const [view, setView] = useState(() => monthOf(memorial ? nextMemorial(memorial, today()).date : today()));
  /** Ngày vừa chạm trên lịch; chọn bằng hai ô ngày, tháng thì là null. */
  const [picked, setPicked] = useState<CalendarDay | null>(null);
  const [missing, setMissing] = useState<string | null>(null);
  const nameField = useRef<HTMLTextAreaElement>(null);
  const dayField = useRef<HTMLSelectElement>(null);
  const monthField = useRef<HTMLSelectElement>(null);
  const who = cleanMemorialName(name);

  const choose = (nextDay: number, nextMonth: number) => {
    setDay(nextDay);
    setMonth(nextMonth);
    setPicked(null);
    setMissing(null);
    if (nextDay > 0 && nextMonth > 0) setView(monthOf(nextMemorial({ day: nextDay, month: nextMonth }, today()).date));
  };
  const pick = (chosen: CalendarDay) => {
    setDay(chosen.lunar.day);
    setMonth(chosen.lunar.month);
    setPicked(chosen);
    setMissing(null);
  };
  // Tháng có ngày vừa chạm thì tô đúng ngày đó, kể cả ngày trong tháng nhuận; tháng khác thì tô ngày giỗ rơi vào.
  const pickedHere = picked !== null && compareMonths(picked.date, view) === 0;
  const chosenDate = pickedHere ? picked.date : day > 0 && month > 0 ? memorialInMonth({ day, month }, view) : null;

  const save = () => {
    const [text, field] =
      who === ''
        ? (['Bác chọn hay gõ giỗ của ai nhé.', nameField] as const)
        : day === 0
          ? (['Bác chọn ngày giỗ nhé.', dayField] as const)
          : month === 0
            ? (['Bác chọn tháng giỗ nhé.', monthField] as const)
            : [null, null];
    setMissing(text);
    if (field) {
      field.current?.focus();
      return;
    }
    const saved: MemorialDay = { id: memorial?.id ?? Date.now().toString(36), name: who, day, month };
    saveMemorialDay(saved);
    if (thenList) replaceOverlay(LIST_SHEET);
    else closeOverlay(FORM_SHEET);
    showText(`Đã ghi giỗ ${memorialNames([saved])}, ${lunarDayLabel(day, month)} âm lịch.`);
  };

  return (
    <form
      class="sheet-body memorial-form"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        save();
      }}
    >
      <div class="memorial-form__columns">
        <fieldset class="memorial-form__group">
          <legend class="t-title-medium">Giỗ của ai?</legend>
          <div class="memorial-form__people">
            {PEOPLE.map((person) => {
              const selected = person === who;
              return (
                <button
                  key={person}
                  type="button"
                  aria-pressed={selected}
                  class={selected ? 'filter-chip filter-chip--selected memorial-chip pressable' : 'filter-chip memorial-chip pressable'}
                  onClick={() => {
                    setName(selected ? '' : person);
                    setMissing(null);
                  }}
                >
                  {selected && <Icon name="check" size={20} />}
                  <span class="t-title-medium">{person}</span>
                </button>
              );
            })}
          </div>
          <label class="field-input">
            <span class="t-body-medium field-input__label">Hay gõ tên người khác</span>
            <textarea
              ref={nameField}
              class="field-input__box t-body-large"
              rows={1}
              maxLength={MAX_MEMORIAL_NAME_LENGTH}
              enterkeyhint="done"
              autocomplete="off"
              placeholder="Ví dụ: cụ Nguyễn Văn An"
              value={name}
              aria-describedby={missing ? `${id}-missing` : undefined}
              onKeyDown={(event) => {
                // Ô chữ nhiều dòng để tên dài không bị khuất, nhưng tên thì không xuống dòng: Enter là gõ xong.
                if (event.key !== 'Enter' || event.isComposing) return;
                event.preventDefault();
                event.currentTarget.blur();
              }}
              onInput={(event) => {
                setName(event.currentTarget.value.replace(/\n/g, ' '));
                setMissing(null);
              }}
            />
          </label>
        </fieldset>
        <fieldset class="memorial-form__group">
          <legend class="t-title-medium">Giỗ ngày nào?</legend>
          <div class="memorial-form__date">
            <label class="field-input">
              <span class="t-body-medium field-input__label">Ngày âm lịch</span>
              <select
                ref={dayField}
                class="field-input__box memorial-select t-title-medium"
                value={day}
                onChange={(event) => choose(Number(event.currentTarget.value), month)}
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
                onChange={(event) => choose(day, Number(event.currentTarget.value))}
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
          <p class="memorial-form__hint t-body-large">
            Hay bác chạm vào ngày trên lịch. Số to là ngày dương, số nhỏ ở dưới là ngày âm.
          </p>
          <LunarCalendar
            view={view}
            onView={setView}
            first={FIRST_MONTH}
            last={{ year: today().year + YEARS_AHEAD, month: 12 }}
            marked={(date) => chosenDate !== null && sameDate(chosenDate, date)}
            onPick={pick}
          />
          {day > 0 && month > 0 ? (
            <NextDate day={day} month={month} picked={picked} />
          ) : (
            <p class="memorial-form__hint t-body-large">
              Chỉ nhớ ngày mất theo dương lịch thì bác đổi tháng, năm ở đầu lịch, rồi chạm vào ngày đó.
            </p>
          )}
        </fieldset>
      </div>
      {/* Nút lưu nằm sẵn ở đáy bảng: lịch dài hơn màn hình, bác không phải cuộn xuống tìm. */}
      <div class="memorial-form__footer">
        <p class="memorial-form__missing t-title-small" id={`${id}-missing`} role="alert">
          {missing}
        </p>
        <button type="submit" class="filled-button pressable memorial-form__save">
          <span class="t-title-medium">Lưu ngày giỗ</span>
        </button>
      </div>
      {memorial && (
        <button type="button" class="text-button pressable memorial-form__remove" onClick={() => openOverlay(REMOVE_DIALOG)}>
          <TrashIcon size={22} />
          <span class="t-title-medium">Xoá ngày giỗ này</span>
        </button>
      )}
    </form>
  );
}

/**
 * Trước năm này lịch in có tháng lệch một ngày so với cách tính bây giờ (theo giờ Hà Nội): miền Bắc đổi cách tính từ
 * 1/1/1968 (Quyết định 121/CP), miền Nam dùng giờ sớm hơn một tiếng tới 13/6/1975.
 */
const SAME_CALENDAR_SINCE = 1976;

/** Ngày giỗ đang chọn và lần giỗ sắp tới theo dương lịch, ngay dưới lịch. */
function NextDate({ day, month, picked }: { day: number; month: number; picked: CalendarDay | null }) {
  const next = nextMemorial({ day, month }, today());
  return (
    <div class="memorial-form__next" role="status">
      <Icon name="calendarMonth" size={24} />
      <div>
        <p class="t-title-large">{capitalized(lunarDayLabel(day, month))} âm lịch</p>
        <p class="t-body-large">
          Lần tới: {nextLabel(next)}
          {day === 30 && '. Tháng thiếu không có ngày 30 thì nhắc ngày 29'}.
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

function RemoveDialog({ memorial }: { memorial: MemorialDay | null }) {
  const dialog = useOverlay(REMOVE_DIALOG);
  const name = memorial ? memorialNames([memorial]) : '';
  return (
    <ConfirmDialog
      open={dialog.open}
      title={`Xoá giỗ ${name}?`}
      confirmLabel="Xoá"
      dismissLabel="Không xoá"
      destructive
      onConfirm={() => {
        if (memorial) removeMemorialDay(memorial.id);
        closeOverlay(FORM_SHEET);
        showText(`Đã xoá giỗ ${name}.`);
      }}
      onDismiss={dialog.hide}
    >
      Nghe Kinh sẽ không nhắc ngày giỗ này nữa.
    </ConfirmDialog>
  );
}

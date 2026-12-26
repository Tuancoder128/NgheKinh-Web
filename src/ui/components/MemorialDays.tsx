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
import { today } from '../../domain/localDate';
import {
  byNextDate,
  cleanMemorialName,
  MAX_MEMORIAL_NAME_LENGTH,
  MEMORIAL_SCHEDULE,
  memorialNames,
  nextMemorial,
  type MemorialDate,
  type MemorialDay,
} from '../../domain/memorialDays';
import { capitalized } from '../../domain/text';
import { useNow, useOverlay } from '../hooks';
import { Icon, TrashIcon } from '../Icon';
import { PushReminder } from '../screens/PushReminder';
import { ConfirmDialog } from './ConfirmDialog';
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

/** "Chủ Nhật, 11/4/2027 · còn 106 ngày" */
function nextLabel({ date, daysLeft }: MemorialDate): string {
  return `${weekdayLabel(date)} · ${daysLeft === 0 ? 'hôm nay' : daysLeft === 1 ? 'ngày mai' : `còn ${daysLeft} ngày`}`;
}

const useToday = () => today(new Date(useNow(60_000, true)));

/** Thẻ "Ngày giỗ trong nhà" cuối phần Văn khấn ở Trang chủ: mở bảng ghi; đã ghi thì cho biết ngày giỗ gần nhất. */
export function MemorialCard() {
  const next = byNextDate(memorialDays.value, useToday()).at(0);
  return (
    <button type="button" class="reading-card pressable" onClick={openMemorialDays}>
      <span class="reading-card__icon">
        <Icon name="calendarMonth" size={28} />
      </span>
      <span class="reading-card__text">
        <span class="t-title-large">Ngày giỗ trong nhà</span>
        <span class="t-body-large reading-card__subtitle">
          {next ? `Gần nhất là giỗ ${memorialNames([next])}` : 'Ghi một lần theo âm lịch, gần tới ngày thì nhắc bác'}
        </span>
        {next && <span class="t-label-large reading-card__progress-label">{nextLabel(next)}</span>}
      </span>
      <Icon name="keyboardArrowRight" class="card-arrow" />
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
        <SheetHeader
          title={formTitle}
          subtitle={thenList ? 'Bác ghi một lần, năm nào Nghe Kinh cũng nhắc.' : undefined}
          onClose={form.hide}
        />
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

/**
 * Ghi một ngày giỗ: giỗ của ai (chạm nút có sẵn hay gõ tên), ngày và tháng âm lịch; chọn xong thì thấy ngay năm nay rơi
 * vào hôm nào, để bác biết đã chọn đúng. Thiếu điều gì thì bấm "Lưu" mới nhắc, nút không bao giờ mờ đi.
 */
function MemorialForm({ memorial, thenList }: FormRequest) {
  const id = useId();
  const [name, setName] = useState(memorial?.name ?? '');
  const [day, setDay] = useState(memorial?.day ?? 0);
  const [month, setMonth] = useState(memorial?.month ?? 0);
  const [missing, setMissing] = useState<string | null>(null);
  const nameField = useRef<HTMLTextAreaElement>(null);
  const dayField = useRef<HTMLSelectElement>(null);
  const monthField = useRef<HTMLSelectElement>(null);
  const who = cleanMemorialName(name);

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
        <legend class="t-title-medium">Ngày giỗ theo âm lịch</legend>
        <div class="memorial-form__date">
          <label class="field-input">
            <span class="t-body-medium field-input__label">Ngày</span>
            <select
              ref={dayField}
              class="field-input__box memorial-select t-title-medium"
              value={day}
              onChange={(event) => {
                setDay(Number(event.currentTarget.value));
                setMissing(null);
              }}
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
            <span class="t-body-medium field-input__label">Tháng</span>
            <select
              ref={monthField}
              class="field-input__box memorial-select t-title-medium"
              value={month}
              onChange={(event) => {
                setMonth(Number(event.currentTarget.value));
                setMissing(null);
              }}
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
        {day > 0 && month > 0 && <NextDate day={day} month={month} />}
      </fieldset>
      <p class="memorial-form__missing t-title-small" id={`${id}-missing`} role="alert">
        {missing}
      </p>
      <button type="submit" class="filled-button pressable memorial-form__save">
        <span class="t-title-medium">Lưu ngày giỗ</span>
      </button>
      {memorial && (
        <button type="button" class="text-button pressable memorial-form__remove" onClick={() => openOverlay(REMOVE_DIALOG)}>
          <TrashIcon size={22} />
          <span class="t-title-medium">Xoá ngày giỗ này</span>
        </button>
      )}
    </form>
  );
}

/** Lần giỗ sắp tới theo dương lịch, ngay dưới hai ô chọn ngày. */
function NextDate({ day, month }: { day: number; month: number }) {
  const next = nextMemorial({ id: '', name: '', day, month }, today());
  return (
    <p class="memorial-form__next t-body-large" role="status">
      <Icon name="calendarMonth" size={22} />
      <span>
        Lần tới: {nextLabel(next)}
        {day === 30 && '. Tháng thiếu không có ngày 30 thì nhắc ngày 29'}.
      </span>
    </p>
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

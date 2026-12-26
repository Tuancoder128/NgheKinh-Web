import { signal } from '@preact/signals';
import { useId, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { closeOverlay, openOverlay, replaceOverlay, selectTab } from '../../app/nav';
import { DEVICE, pushWay } from '../../app/pushReminder';
import { showText } from '../../data/messages';
import {
  memorialDays,
  pushRegistration,
  reminderSettings,
  removeMemorial,
  saveMemorialDay,
  saveUndatedMemorial,
  setReminderSettings,
  undatedMemorials,
} from '../../data/userData';
import { lunarDayLabel, lunarMonthName, timeLabel, weekdayLabel } from '../../domain/dates';
import { sameDate, today } from '../../domain/localDate';
import { compareMonths, monthOf, type CalendarDay, type SolarMonth } from '../../domain/lunarMonth';
import {
  byNextDate,
  cleanMemorialName,
  hasDate,
  MAX_MEMORIAL_NAME_LENGTH,
  MEMORIAL_SCHEDULE,
  memorialInMonth,
  memorialNames,
  nearestMemorials,
  nextMemorial,
  type MemorialDate,
  type MemorialName,
} from '../../domain/memorialDays';
import type { MemorialDraft } from '../../domain/spokenMemorial';
import { capitalized } from '../../domain/text';
import { useIgnoreDoubleTap, useNow, useOverlay } from '../hooks';
import { Icon, TrashIcon } from '../Icon';
import { PushReminder } from '../screens/PushReminder';
import { speechSupported } from '../speech';
import { CheckRow } from './CheckRow';
import { ConfirmDialog } from './ConfirmDialog';
import { LunarCalendar } from './LunarCalendar';
import { MemorialVoice, type VoiceStage } from './MemorialVoice';
import { Sheet, SheetHeader } from './Sheet';
import './Cards.css';
import './MemorialDays.css';

// Ngày giỗ trong nhà (chỉ có ở bản web): bác ghi một lần theo âm lịch, gần tới ngày thì thẻ "Hôm nay" ở Trang chủ báo
// (HomeToday.tsx), thông báo nhắc tụng và lịch của điện thoại cũng nhắc (pushReminder.ts, reminderCalendar.ts). Không nhớ
// ngày thì đánh dấu một ô, chỉ lưu tên: có trong danh sách, không được nhắc. Chọn bằng tay hay nói đều được
// (MemorialVoice.tsx).

const LIST_SHEET = 'memorial-days';
const FORM_SHEET = 'memorial-form';
const REMOVE_DIALOG = 'memorial-remove';

interface FormRequest {
  /** Người đang sửa, có ngày giỗ hay mới chỉ có tên; null là đang thêm. */
  readonly memorial: MemorialName | null;
  /** Lưu xong thì hiện bảng các ngày giỗ: ghi người đầu tiên, mở thẳng từ Trang chủ. */
  readonly thenList: boolean;
}

const formRequest = signal<FormRequest>({ memorial: null, thenList: false });

function openForm(memorial: MemorialName | null, thenList = false): void {
  formRequest.value = { memorial, thenList };
  openOverlay(FORM_SHEET);
}

/** Mở bảng các ngày giỗ; chưa ghi ai thì mở luôn bảng ghi, bác đỡ một lần bấm. */
export function openMemorialDays(): void {
  if (memorialDays.peek().length + undatedMemorials.peek().length === 0) openForm(null, true);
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

/**
 * Các ngày giỗ đã ghi, ngày tới trước đứng trước, rồi tới những người chưa có ngày (chạm một dòng để sửa, xoá), và nút
 * thêm.
 */
export function MemorialList() {
  const memorials = byNextDate(memorialDays.value, useToday());
  const undated = undatedMemorials.value;
  const empty = memorials.length + undated.length === 0;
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
      {undated.map((memorial) => (
        <button key={memorial.id} type="button" class="memorial-row pressable" onClick={() => openForm(memorial)}>
          <span class="memorial-row__text">
            <span class="t-title-large">{memorial.name}</span>
            <span class="t-body-large memorial-row__next">Chưa nhớ ngày giỗ</span>
          </span>
          <span class="t-title-small memorial-row__action">Sửa</span>
        </button>
      ))}
      <button
        type="button"
        class={empty ? 'filled-button memorial-list__add pressable' : 'outlined-button memorial-list__add pressable'}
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
  // Danh sách vừa hiện ra, lúc mở hay lúc bảng ghi đóng lại.
  const ignoreDoubleTap = useIgnoreDoubleTap(list.open && !form.open);
  return (
    <>
      <Sheet open={list.open} onClose={list.hide} label="Ngày giỗ trong nhà">
        <SheetHeader
          title="Ngày giỗ trong nhà"
          subtitle="Bác ghi ngày âm lịch một lần, năm nào Nghe Kinh cũng nhắc."
          onClose={list.hide}
        />
        <div class="sheet-body memorial-body" onClickCapture={ignoreDoubleTap}>
          <MemorialList />
          {memorialDays.value.length > 0 && <MemorialReminder />}
        </div>
      </Sheet>
      <Sheet open={form.open} onClose={form.hide} label={formTitle}>
        <SheetHeader title={formTitle} onClose={form.hide} />
        <MemorialForm open={form.open} memorial={memorial} thenList={thenList} />
      </Sheet>
      <RemoveDialog memorial={memorial} />
    </>
  );
}

/**
 * Bác sẽ được nhắc thế nào: thẻ đầu Trang chủ thì luôn báo; muốn điện thoại tự báo thì cần bật thông báo nhắc tụng, và
 * nhắc mỗi ngày, vì máy chủ chỉ biết giờ nhắc chứ không biết ngày giỗ (tên người đã khuất không gửi lên máy chủ).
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
 * giờ mờ đi. Đầu bảng có nút để nói thay vì chọn; đang nói thì các ô ẩn đi, nói tới đâu điền tới đó.
 *
 * Nhiều cụ không ai còn nhớ ngày giỗ (người dùng nhờ, 26/12/2026): đánh dấu ô "Không nhớ ngày giỗ" thì phần chọn ngày
 * biến mất, chỉ cần tên là lưu được. Ô nằm ngay trên phần chọn ngày, bác không phải cuộn qua tờ lịch mới thấy.
 */
function MemorialForm({ open, memorial, thenList }: FormRequest & { open: boolean }) {
  const id = useId();
  const dated = memorial && hasDate(memorial) ? memorial : null;
  const [name, setName] = useState(memorial?.name ?? '');
  const [day, setDay] = useState(dated?.day ?? 0);
  const [month, setMonth] = useState(dated?.month ?? 0);
  /** Bác không nhớ ngày giỗ, chỉ lưu tên. Ngày đang chọn dở vẫn giữ, bỏ dấu là hiện lại. */
  const [undated, setUndated] = useState(memorial !== null && dated === null);
  /** Tháng đang mở trên lịch. */
  const [view, setView] = useState(() => monthOf(dated ? nextMemorial(dated, today()).date : today()));
  /** Ngày vừa chạm trên lịch; chọn bằng hai ô ngày, tháng thì là null. */
  const [picked, setPicked] = useState<CalendarDay | null>(null);
  const [missing, setMissing] = useState<string | null>(null);
  /** Bác đang nói để ghi; null là đang chọn bằng tay. */
  const [stage, setStage] = useState<VoiceStage | null>(null);
  const ignoreDoubleTap = useIgnoreDoubleTap(stage);
  const dateGroup = useRef<HTMLFieldSetElement>(null);
  /** Phần "Giỗ ngày nào?" đang ở đâu trên màn hình, ghi lại lúc bác vừa chạm ô đánh dấu. */
  const topBefore = useRef<number | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const nameField = useRef<HTMLTextAreaElement>(null);
  const dayField = useRef<HTMLSelectElement>(null);
  const monthField = useRef<HTMLSelectElement>(null);
  const who = cleanMemorialName(name);

  // Phần chọn ngày ẩn đi thì bảng ngắn lại, mọi thứ tụt xuống. Chừa lại đúng chừng đó chỗ trống để ô vừa chạm đứng yên:
  // bác lỡ chạm hai lần liền cũng không trúng nhầm một nút tên ở trên.
  useLayoutEffect(() => {
    const group = dateGroup.current;
    if (!group || !form.current || topBefore.current === null) return;
    group.style.minHeight = '';
    const moved = group.getBoundingClientRect().top - topBefore.current;
    if (moved <= 0) return;
    group.style.minHeight = `${group.offsetHeight + moved}px`;
    form.current.scrollTop += moved;
  }, [undated]);

  const draft: MemorialDraft = { name: who, day, month, picked, undated };
  /** Điền vào bảng, lịch mở tới ngày vừa điền. */
  const fill = (next: MemorialDraft) => {
    if (next.name !== who) setName(next.name);
    setDay(next.day);
    setMonth(next.month);
    setPicked(next.picked);
    setUndated(next.undated);
    setMissing(null);
    if (next.day > 0 && next.month > 0) setView(monthOf((next.picked ?? nextMemorial(next, today())).date));
  };
  const choose = (nextDay: number, nextMonth: number) => fill({ ...draft, day: nextDay, month: nextMonth, picked: null });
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
        : undated
          ? [null, null]
          : day === 0
            ? (['Bác chọn ngày giỗ nhé. Không nhớ thì đánh dấu ô “Không nhớ ngày giỗ”.', dayField] as const)
            : month === 0
              ? (['Bác chọn tháng giỗ nhé.', monthField] as const)
              : [null, null];
    setMissing(text);
    if (field) {
      field.current?.focus();
      // Chưa có ngày thì đưa cả phần "Giỗ ngày nào?" lên đầu bảng: lời nhắc chỉ vào ô đánh dấu, nằm trên ô chọn ngày.
      if (field === dayField && form.current && dateGroup.current) {
        form.current.scrollTop += dateGroup.current.getBoundingClientRect().top - form.current.getBoundingClientRect().top;
      }
      return;
    }
    const saved: MemorialName = { id: memorial?.id ?? Date.now().toString(36), name: who };
    if (undated) saveUndatedMemorial(saved);
    else saveMemorialDay({ ...saved, day, month });
    if (thenList) replaceOverlay(LIST_SHEET);
    else closeOverlay(FORM_SHEET);
    showText(
      undated
        ? `Đã lưu tên ${memorialNames([saved])}. Nhớ ra ngày giỗ thì bác ghi thêm nhé.`
        : `Đã ghi giỗ ${memorialNames([saved])}, ${lunarDayLabel(day, month)} âm lịch.`,
    );
  };

  return (
    <form
      ref={form}
      class={stage ? 'sheet-body memorial-form memorial-form--voice' : 'sheet-body memorial-form'}
      noValidate
      onClickCapture={ignoreDoubleTap}
      onSubmit={(event) => {
        event.preventDefault();
        save();
      }}
    >
      {speechSupported && (
        <MemorialVoice open={open} draft={draft} stage={stage} onStage={setStage} onHear={fill}>
          {undated ? (
            <p class="t-title-large">Chưa nhớ ngày giỗ</p>
          ) : (
            <NextDate day={day} month={month} picked={picked} />
          )}
        </MemorialVoice>
      )}
      {stage === null && (
        <>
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
            <fieldset class="memorial-form__group" ref={dateGroup}>
              <legend class="t-title-medium">Giỗ ngày nào?</legend>
              <CheckRow
                title="Không nhớ ngày giỗ"
                description="Bác cứ lưu tên, nhớ ra thì ghi ngày sau."
                checked={undated}
                onChange={(checked) => {
                  topBefore.current = dateGroup.current!.getBoundingClientRect().top;
                  setUndated(checked);
                  setMissing(null);
                }}
              />
              {undated ? (
                <p class="memorial-form__hint t-body-large">
                  {memorial && !dated
                    ? 'Nhớ ra rồi thì bác bỏ dấu, rồi chọn ngày.'
                    : 'Chưa có ngày nên Nghe Kinh chưa nhắc giỗ.'}
                </p>
              ) : (
                <>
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
                </>
              )}
            </fieldset>
          </div>
          {/* Nút lưu nằm sẵn ở đáy bảng: lịch dài hơn màn hình, bác không phải cuộn xuống tìm. */}
          <div class="memorial-form__footer">
            <p class="memorial-form__missing t-title-small" id={`${id}-missing`} role="alert">
              {missing}
            </p>
            <button type="submit" class="filled-button pressable memorial-form__save">
              <span class="t-title-medium">{undated ? 'Lưu tên' : 'Lưu ngày giỗ'}</span>
            </button>
          </div>
          {memorial && (
            <button type="button" class="text-button pressable memorial-form__remove" onClick={() => openOverlay(REMOVE_DIALOG)}>
              <TrashIcon size={22} />
              <span class="t-title-medium">{dated ? 'Xoá ngày giỗ này' : 'Xoá tên này'}</span>
            </button>
          )}
        </>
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

function RemoveDialog({ memorial }: { memorial: MemorialName | null }) {
  const dialog = useOverlay(REMOVE_DIALOG);
  const dated = memorial !== null && hasDate(memorial);
  const what = memorial ? `${dated ? 'giỗ' : 'tên'} ${memorialNames([memorial])}` : '';
  return (
    <ConfirmDialog
      open={dialog.open}
      title={`Xoá ${what}?`}
      confirmLabel="Xoá"
      dismissLabel="Không xoá"
      destructive
      onConfirm={() => {
        if (memorial) removeMemorial(memorial.id);
        closeOverlay(FORM_SHEET);
        showText(`Đã xoá ${what}.`);
      }}
      onDismiss={dialog.hide}
    >
      {dated ? 'Nghe Kinh sẽ không nhắc ngày giỗ này nữa.' : 'Tên này sẽ không còn trong danh sách.'}
    </ConfirmDialog>
  );
}

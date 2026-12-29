import { useId, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { closeOverlay, openOverlay } from '../../app/nav';
import { showText } from '../../data/messages';
import { saveSharedMemorialDay, sharedMemorialDay } from '../../data/userData';
import { shortDateLabel } from '../../domain/dates';
import { nextMemorial, yearlyDayLabel, type YearlyDay } from '../../domain/memorialDays';
import { useIgnoreDoubleTap, useOverlay, useToday } from '../hooks';
import { Icon, TrashIcon } from '../Icon';
import { ConfirmDialog } from './ConfirmDialog';
import { LunarDayFields, MemorialListRow, NextDate, nextLabel } from './MemorialParts';
import { RadioRow } from './RadioRow';
import { Sheet, SheetHeader } from './Sheet';
import './MemorialDays.css';

// Giỗ chung (người dùng chọn, 26/12/2026): những người không ai còn nhớ ngày giỗ thì nhà mình chọn một ngày cúng chung
// mỗi năm, Nghe Kinh nhắc như ngày giỗ.

export const SHARED_SHEET = 'shared-memorial';
const REMOVE_DIALOG = 'shared-memorial-remove';

/**
 * Ngày giỗ chung, ngay dưới những người chưa nhớ ngày giỗ: chọn rồi thì là một dòng như các ngày giỗ khác, chưa chọn
 * thì là lời mời kèm nút.
 */
export function SharedMemorialRow() {
  const date = useToday();
  const day = sharedMemorialDay.value;
  const box = useRef<HTMLDivElement>(null);
  // Đóng bảng thì tiêu điểm về chỗ đang giữ lúc mở (nav.ts). Chọn ngày hay bỏ ngày xong thì nút vừa bấm không còn, nên
  // cho cả phần này giữ.
  const open = () => {
    box.current?.focus({ preventScroll: true });
    openOverlay(SHARED_SHEET);
  };
  return (
    <div class={day ? 'shared-memorial' : 'shared-memorial shared-memorial--invite'} ref={box} tabIndex={-1}>
      {day ? (
        <MemorialListRow
          title="Ngày giỗ chung"
          day={yearlyDayLabel(day)}
          notes={[nextLabel(nextMemorial(day, date))]}
          onClick={open}
        />
      ) : (
        <>
          <p class="t-body-large">
            Người chưa nhớ ngày giỗ thì nhà mình chọn một ngày cúng chung, năm nào Nghe Kinh cũng nhắc.
          </p>
          <button type="button" class="outlined-button pressable shared-memorial__button" onClick={open}>
            <Icon name="calendarMonth" size={22} />
            <span class="t-title-medium">Chọn ngày giỗ chung</span>
          </button>
        </>
      )}
    </div>
  );
}

/** Bảng chọn ngày giỗ chung, và hộp hỏi trước khi bỏ. */
export function SharedMemorialSheet() {
  const sheet = useOverlay(SHARED_SHEET);
  const dialog = useOverlay(REMOVE_DIALOG);
  return (
    <>
      <Sheet open={sheet.open} onClose={sheet.hide} label="Ngày giỗ chung">
        <SheetHeader title="Ngày giỗ chung" onClose={sheet.hide} />
        <SharedMemorialForm />
      </Sheet>
      <ConfirmDialog
        open={dialog.open}
        title="Bỏ ngày giỗ chung?"
        confirmLabel="Bỏ"
        dismissLabel="Không bỏ"
        destructive
        onConfirm={() => {
          saveSharedMemorialDay(null);
          closeOverlay(SHARED_SHEET);
          showText('Đã bỏ ngày giỗ chung.');
        }}
        onDismiss={dialog.hide}
      >
        Nghe Kinh sẽ không nhắc giỗ chung nữa. Tên người đã khuất vẫn còn trong danh sách.
      </ConfirmDialog>
    </>
  );
}

/** Những ngày chạm là chọn xong: đầu năm, giữa năm, cuối năm, và 27/7 cho nhà có liệt sĩ. */
const SUGGESTED: readonly { readonly title: string; readonly note: string; readonly on: YearlyDay }[] = [
  { title: 'Rằm tháng Giêng', note: 'Đầu năm', on: { day: 15, month: 1 } },
  { title: 'Rằm tháng Bảy', note: 'Lễ Vu Lan', on: { day: 15, month: 7 } },
  { title: 'Rằm tháng Chạp', note: 'Cuối năm', on: { day: 15, month: 12 } },
  { title: 'Ngày 27/7 dương\u00a0lịch', note: 'Ngày Thương binh, Liệt\u00a0sĩ', on: { solar: true, day: 27, month: 7 } },
];
const OTHER = 'Ngày khác';
const sameDay = (a: YearlyDay, b: YearlyDay) => a.solar === b.solar && a.day === b.day && a.month === b.month;

/**
 * Chọn một trong [SUGGESTED], hay ngày âm lịch khác. Dòng nào cũng ghi sẵn lần tới là hôm nào, nên chạm chọn thì bảng
 * đứng yên; chỉ "Ngày khác" mới mở thêm hai ô chọn ngày, tháng ở dưới.
 */
function SharedMemorialForm() {
  const id = useId();
  const date = useToday();
  const saved = sharedMemorialDay.value;
  const [title, setTitle] = useState(() => saved && (SUGGESTED.find(({ on }) => sameDay(on, saved))?.title ?? OTHER));
  /** Ngày âm lịch ở "Ngày khác"; 0 là chưa chọn. */
  const [other, setOther] = useState<YearlyDay>(() => (saved && title === OTHER ? saved : { day: 0, month: 0 }));
  const [missing, setMissing] = useState<string | null>(null);
  const choices = useRef<HTMLDivElement>(null);
  const otherBox = useRef<HTMLDivElement>(null);
  const dayField = useRef<HTMLSelectElement>(null);
  const monthField = useRef<HTMLSelectElement>(null);
  const missingText = useRef<HTMLParagraphElement>(null);
  const otherOpen = title === OTHER;
  const otherChosen = other.day > 0 && other.month > 0;
  const on = otherOpen ? (otherChosen ? other : undefined) : SUGGESTED.find((item) => item.title === title)?.on;
  const ignoreDoubleTap = useIgnoreDoubleTap(otherOpen);

  // Hai ô chọn, rồi lần giỗ tới, hiện ở cuối bảng: kéo lên cho bác thấy, kẻo khuất dưới nút lưu.
  const shown = useRef(false);
  useLayoutEffect(() => {
    if (shown.current) otherBox.current?.lastElementChild?.scrollIntoView({ block: 'nearest' });
    shown.current = true;
  }, [otherOpen, otherChosen]);
  // Màn hình thấp thì lời nhắc nằm cuối bảng, ngay trên nút bác vừa bấm.
  useLayoutEffect(() => {
    if (missing) missingText.current?.scrollIntoView({ block: 'nearest' });
  }, [missing]);

  const rows = [
    ...SUGGESTED.map(({ title, note, on }) => ({
      title,
      note: `${note}. Lần\u00a0tới\u00a0${shortDateLabel(nextMemorial(on, date).date)}`,
    })),
    { title: OTHER, note: 'Bác chọn ngày, tháng âm\u00a0lịch' },
  ];
  const select = (next: string) => {
    setTitle(next);
    setMissing(null);
  };
  const save = () => {
    if (on) {
      saveSharedMemorialDay(on);
      closeOverlay(SHARED_SHEET);
      showText(`Đã ghi ngày giỗ chung, ${yearlyDayLabel(on)}.`);
    } else if (!otherOpen) {
      setMissing('Bác chọn một ngày nhé.');
      choices.current?.querySelector('button')?.focus({ preventScroll: true });
    } else if (other.day === 0) {
      setMissing('Bác chọn ngày nhé.');
      dayField.current?.focus();
    } else {
      setMissing('Bác chọn tháng nhé.');
      monthField.current?.focus();
    }
  };

  return (
    <form
      class="sheet-body memorial-form"
      noValidate
      onClickCapture={ignoreDoubleTap}
      onSubmit={(event) => {
        event.preventDefault();
        save();
      }}
    >
      <p class="t-body-large shared-memorial__intro">
        Cho người chưa nhớ ngày giỗ. Nhà mình vẫn cúng ngày nào thì bác chọn ngày đó.
      </p>
      <div
        class="radio-rows"
        role="radiogroup"
        aria-label="Nhà mình cúng chung ngày nào"
        aria-describedby={missing ? `${id}-missing` : undefined}
        ref={choices}
      >
        {rows.map((row) => (
          <RadioRow key={row.title} selected={row.title === title} onSelect={() => select(row.title)}>
            <span class="shared-memorial__choice">
              <span class="t-title-large">{row.title}</span>
              <span class="t-body-large">{row.note}</span>
            </span>
          </RadioRow>
        ))}
      </div>
      {otherOpen && (
        <div class="shared-memorial__other" ref={otherBox}>
          <LunarDayFields
            day={other.day}
            month={other.month}
            onChange={(day, month) => {
              setOther({ day, month });
              setMissing(null);
            }}
            dayField={dayField}
            monthField={monthField}
          />
          {otherChosen && <NextDate on={other} />}
        </div>
      )}
      <div class="memorial-form__footer">
        <p class="memorial-form__missing t-title-small" id={`${id}-missing`} role="alert" ref={missingText}>
          {missing}
        </p>
        <button type="submit" class="filled-button pressable memorial-form__save">
          <span class="t-title-medium">Lưu ngày giỗ chung</span>
        </button>
      </div>
      {saved && (
        <button type="button" class="text-button pressable memorial-form__remove" onClick={() => openOverlay(REMOVE_DIALOG)}>
          <TrashIcon size={22} />
          <span class="t-title-medium">Bỏ ngày giỗ chung</span>
        </button>
      )}
    </form>
  );
}

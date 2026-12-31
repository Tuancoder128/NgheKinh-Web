import { signal } from '@preact/signals';
import { useId, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { closeOverlay, openOverlay, replaceOverlay, selectTab } from '../../app/nav';
import { DEVICE, pushWay } from '../../app/pushReminder';
import { showText } from '../../data/messages';
import {
  memorialDays,
  pushRegistration,
  remindedMemorials,
  reminderSettings,
  removeMemorial,
  saveMemorialDay,
  saveUndatedMemorial,
  setReminderSettings,
  sharedMemorialDay,
  undatedMemorials,
} from '../../data/userData';
import { timeLabel, weekdayLabel } from '../../domain/dates';
import { plusDays, sameDate, today } from '../../domain/localDate';
import { toLunar } from '../../domain/lunar';
import { compareMonths, FIRST_MONTH, monthOf, type CalendarDay } from '../../domain/lunarMonth';
import {
  byNextDate,
  cleanMemorialName,
  deathLabel,
  hasDate,
  isRecent,
  latestLunarDay,
  MAX_MEMORIAL_NAME_LENGTH,
  MEMORIAL_SCHEDULE,
  memorialInMonth,
  memorialNames,
  memorialTitle,
  movesOf,
  nearestMemorials,
  nextMemorial,
  RECENT_DAYS,
  recentDeath,
  recentMemorial,
  RITES,
  ritesOf,
  yearlyDayLabel,
  type MemorialGroup,
  type MemorialName,
} from '../../domain/memorialDays';
import type { MemorialDraft } from '../../domain/spokenMemorial';
import { capitalized } from '../../domain/text';
import { useIgnoreDoubleTap, useOverlay, useToday } from '../hooks';
import { Icon, TrashIcon } from '../Icon';
import { PushReminder } from '../screens/PushReminder';
import { speechSupported } from '../speech';
import { CheckRow } from './CheckRow';
import { ConfirmDialog } from './ConfirmDialog';
import { LunarCalendar } from './LunarCalendar';
import {
  daysLeftLabel,
  DeceasedName,
  LunarDayFields,
  MemorialListRow,
  MemorialTitle,
  NextDate,
  nextLabel,
} from './MemorialParts';
import { MemorialRites } from './MemorialRites';
import { MemorialVoice, type VoiceStage } from './MemorialVoice';
import { SHARED_SHEET, SharedMemorialRow, SharedMemorialSheet } from './SharedMemorial';
import { Sheet, SheetHeader } from './Sheet';
import './Cards.css';
import './MemorialDays.css';

// Ngày giỗ trong nhà (chỉ có ở bản web): bác ghi một lần theo âm lịch, gần tới ngày thì thẻ "Hôm nay" ở Trang chủ báo
// (HomeToday.tsx), thông báo nhắc tụng và lịch của điện thoại cũng nhắc (pushReminder.ts, reminderCalendar.ts). Không nhớ
// ngày thì đánh dấu một ô, chỉ lưu tên, rồi chọn một ngày cúng chung để được nhắc (SharedMemorial.tsx). Người mới mất
// thì đánh dấu một ô khác, ghi ngày mất, trang tính lễ 49 ngày, 100 ngày, giỗ đầu (MemorialRites.tsx). Ghi bằng tay hay
// nói đều được (MemorialVoice.tsx).

const LIST_SHEET = 'memorial-days';
const FORM_SHEET = 'memorial-form';
const REMOVE_DIALOG = 'memorial-remove';

interface FormRequest {
  /** Người đang sửa, có ngày giỗ hay mới chỉ có tên; null là đang thêm. */
  readonly memorial: MemorialName | null;
  /** Lưu xong thì hiện bảng các ngày giỗ: ghi người đầu tiên, mở thẳng từ Trang chủ. */
  readonly thenList: boolean;
  /** Đánh dấu sẵn ô "Mới mất, chưa tới giỗ đầu". */
  readonly recent: boolean;
}

const formRequest = signal<FormRequest>({ memorial: null, thenList: false, recent: false });

function openForm(memorial: MemorialName | null, thenList = false, recent = false): void {
  formRequest.value = { memorial, thenList, recent };
  openOverlay(FORM_SHEET);
}

/**
 * Bác tìm "49 ngày", "giỗ đầu" ở ô tìm kiếm: mở thẳng bảng ghi người mới mất. Đã ghi rồi thì mở danh sách, các lễ sắp
 * tới nằm ở đó.
 */
export function openRecentMemorial(): void {
  const now = today();
  if (memorialDays.peek().some((memorial) => recentDeath(memorial, now))) openOverlay(LIST_SHEET);
  else openForm(null, true, true);
}

/** Mở bảng các ngày giỗ; chưa ghi ai thì mở luôn bảng ghi, bác đỡ một lần bấm. */
export function openMemorialDays(): void {
  if (memorialDays.peek().length + undatedMemorials.peek().length === 0) openForm(null, true);
  else openOverlay(LIST_SHEET);
}

/** Ngày giỗ gần nhất, tính cả giỗ chung và lễ của người mới mất; null khi chưa ghi ngày nào. */
const useNextMemorial = () => nearestMemorials(remindedMemorials.value, useToday(), Infinity);

/**
 * Nút "Ngày giỗ trong nhà" trong nhóm nút tới nhanh ở Trang chủ: mở bảng ghi; đã ghi thì cho biết ngày giỗ gần nhất.
 * Chưa ghi thì nói giúp được gì: nhà có người mới mất không đoán ra là vào đây.
 */
export function MemorialButton() {
  const next = useNextMemorial();
  return (
    <button type="button" class="home-jump__button home-jump__button--wide pressable" onClick={openMemorialDays}>
      <Icon name="calendarMonth" size={28} />
      <span>
        <span class="t-title-medium">Ngày giỗ trong nhà</span>
        <span class="t-body-medium home-jump__note">
          {next ? <NextMemorial next={next} /> : 'Nhắc ngày giỗ, tính lễ 49\u00a0ngày, 100\u00a0ngày'}
        </span>
      </span>
    </button>
  );
}

/** "Giỗ ông nội · còn 12 ngày"; chật thì xuống dòng sau dấu "·". */
const NextMemorial = ({ next }: { next: MemorialGroup }) => (
  <>
    <MemorialTitle memorials={next.memorials} />
    {'\u00a0· '}
    {daysLeftLabel(next.daysLeft)}
  </>
);

/**
 * Dòng đầu danh sách ở Cài đặt: chạm thì cả danh sách mở ra ở dưới, chạm nữa thì thu lại. Đang thu lại thì cho biết đã
 * ghi mấy người, ngày giỗ gần nhất.
 */
function UnfoldRow({ open, count, onClick }: { open: boolean; count: number; onClick: () => void }) {
  const next = useNextMemorial();
  return (
    <button type="button" class="memorial-row pressable" aria-expanded={open} onClick={onClick}>
      <span class="memorial-row__text">
        <span class="t-title-medium">{open ? 'Thu gọn danh sách' : `Xem danh sách ${count} người`}</span>
        {!open && next && (
          <span class="t-body-large memorial-row__next">
            Gần nhất: <NextMemorial next={next} />
          </span>
        )}
      </span>
      <Icon name="keyboardArrowDown" size={28} class="memorial-row__arrow" />
    </button>
  );
}

/**
 * Các ngày giỗ đã ghi, ngày tới trước đứng trước, rồi tới những người chưa có ngày và ngày giỗ chung của họ (chạm một
 * dòng để sửa, xoá), và nút thêm. Người mới mất thì ghi ngày mất và những lễ sắp tới, qua giỗ đầu thì như mọi người.
 *
 * Ở Cài đặt ([folded]) thì danh sách thu lại còn một dòng, chạm mới mở ra, để trang ngắn (người dùng nhờ, 31/12/2026).
 * Đang thu lại mà ghi thêm người thì lưu xong hiện bảng các ngày giỗ, để bác thấy người vừa ghi, và lời mời chọn ngày
 * giỗ chung.
 */
export function MemorialList({ folded = false }: { folded?: boolean }) {
  const date = useToday();
  const [open, setOpen] = useState(!folded);
  const ignoreDoubleTap = useIgnoreDoubleTap(open);
  const memorials = memorialDays.value
    .map((memorial) => {
      const { day, month } = memorial;
      const died = recentDeath(memorial, date);
      const rites = died ? byNextDate(ritesOf(memorial), date) : [];
      return { memorial, died, rites, next: rites[0] ?? nextMemorial({ day, month }, date) };
    })
    .sort((a, b) => a.next.daysLeft - b.next.daysLeft);
  const undated = undatedMemorials.value;
  const count = memorials.length + undated.length;
  return (
    <div class="memorial-list" onClickCapture={ignoreDoubleTap}>
      {folded && count > 0 && <UnfoldRow open={open} count={count} onClick={() => setOpen(!open)} />}
      {open && (
        <>
          {memorials.map(({ memorial, died, rites, next }) => (
            <MemorialListRow
              key={memorial.id}
              title={died ? <DeceasedName name={memorial.name} /> : <MemorialTitle memorials={[memorial]} />}
              day={died ? deathLabel(died) : yearlyDayLabel(memorial)}
              notes={died ? rites.map((rite) => `${capitalized(rite.rite)}: ${nextLabel(rite)}`) : [nextLabel(next)]}
              onClick={() => openForm(memorial)}
            />
          ))}
          {undated.map((memorial) => (
            <MemorialListRow
              key={memorial.id}
              title={<DeceasedName name={memorial.name} />}
              notes={[sharedMemorialDay.value ? 'Nhắc vào ngày giỗ chung' : 'Chưa nhớ ngày giỗ']}
              onClick={() => openForm(memorial)}
            />
          ))}
          {undated.length > 0 && <SharedMemorialRow />}
        </>
      )}
      <button
        type="button"
        class={`${count === 0 ? 'filled-button' : 'outlined-button'} memorial-list__add pressable`}
        onClick={() => openForm(null, !open)}
      >
        <Icon name="add" />
        <span class="t-title-medium">Thêm ngày giỗ</span>
      </button>
    </div>
  );
}

/**
 * Bảng các ngày giỗ, bảng ghi một ngày giỗ, bảng chọn ngày giỗ chung, hộp hỏi trước khi xoá: khung trang (App.tsx) giữ
 * sẵn, mở từ đâu cũng được.
 */
export function MemorialSheets() {
  const list = useOverlay(LIST_SHEET);
  const form = useOverlay(FORM_SHEET);
  const shared = useOverlay(SHARED_SHEET);
  const { memorial, thenList, recent } = formRequest.value;
  const formTitle = memorial ? 'Sửa ngày giỗ' : 'Thêm ngày giỗ';
  // Danh sách vừa hiện ra, lúc mở hay lúc bảng ở trên đóng lại.
  const ignoreDoubleTap = useIgnoreDoubleTap(list.open && !form.open && !shared.open);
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
          {remindedMemorials.value.length > 0 && <MemorialReminder />}
        </div>
      </Sheet>
      <Sheet open={form.open} onClose={form.hide} label={formTitle}>
        <SheetHeader title={formTitle} onClose={form.hide} />
        <MemorialForm open={form.open} memorial={memorial} thenList={thenList} recent={recent} />
      </Sheet>
      <RemoveDialog memorial={memorial} />
      <SharedMemorialSheet />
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
      <p class="t-body-large">Trước 7{'\u00a0'}ngày, thẻ đầu Trang chủ sẽ báo ngày giỗ, ngày cúng.</p>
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

/** Lần giỗ sắp tới xa nhất là 385 ngày nữa: đang tháng 12 thì có thể rơi vào năm sau nữa. */
const YEARS_AHEAD = 2;
/** Chưa dời lễ nào. */
const NOT_MOVED: readonly number[] = RITES.map(() => 0);

/**
 * Ghi một ngày giỗ: giỗ của ai (chạm nút có sẵn hay gõ tên), rồi ngày giỗ. Bác nhớ ngày âm thì chọn ở hai ô ngày, tháng,
 * lịch mở ngay tới lần giỗ sắp tới; bác chỉ biết ngày dương thì chạm vào ngày đó trên lịch, hai ô tự đổi theo. Chọn xong
 * thì thấy ngay lần tới rơi vào hôm nào, để bác biết đã chọn đúng. Thiếu điều gì thì bấm "Lưu" mới nhắc, nút không bao
 * giờ mờ đi. Đầu bảng có nút để nói thay vì chọn; đang nói thì các ô ẩn đi, nói tới đâu điền tới đó.
 *
 * Nhiều cụ không ai còn nhớ ngày giỗ (người dùng nhờ, 26/12/2026): đánh dấu ô "Không nhớ ngày giỗ" thì phần chọn ngày
 * biến mất, chỉ cần tên là lưu được. Ô nằm ngay trên phần chọn ngày, bác không phải cuộn qua tờ lịch mới thấy. Ngày giỗ
 * chung thì lưu tên xong mới mời chọn, ở danh sách: chọn ngay trong bảng này thì bác dễ tưởng xong rồi, quên lưu tên.
 *
 * Người mới mất (người dùng duyệt, 29/12/2026): đánh dấu ô "Mới mất, chưa tới giỗ đầu" thì vẫn hai ô và tờ lịch ấy,
 * nhưng là để chọn ngày mất, trong vòng một năm nay; chọn xong thì hiện ngay các lễ trong năm đầu (MemorialRites.tsx).
 */
function MemorialForm({ open, memorial, thenList, recent: askedRecent }: FormRequest & { open: boolean }) {
  const id = useId();
  const now = today();
  const dated = memorial && hasDate(memorial) ? memorial : null;
  /** Ngày mất đã ghi, khi người này chưa qua giỗ đầu. */
  const savedDeath = dated && recentDeath(dated, now);
  const [name, setName] = useState(memorial?.name ?? '');
  /**
   * Ngày vừa chạm trên lịch; chọn bằng hai ô ngày, tháng thì là null. Người mới mất thì luôn là ngày mất, chọn cách nào
   * cũng vậy.
   */
  const [picked, setPicked] = useState<CalendarDay | null>(
    savedDeath && { date: savedDeath, lunar: toLunar(savedDeath) },
  );
  const [day, setDay] = useState(picked?.lunar.day ?? dated?.day ?? 0);
  const [month, setMonth] = useState(picked?.lunar.month ?? dated?.month ?? 0);
  /** Bác không nhớ ngày giỗ, chỉ lưu tên. Ngày đang chọn dở vẫn giữ, bỏ dấu là hiện lại. */
  const [undated, setUndated] = useState(memorial !== null && dated === null);
  /** Người mới mất: đang chọn ngày mất, không phải ngày giỗ. */
  const [recent, setRecent] = useState(askedRecent || savedDeath !== null);
  /** Nhà mình dời từng lễ mấy ngày (MemorialDay.moved). */
  const [moved, setMoved] = useState(dated && savedDeath ? movesOf(dated) : NOT_MOVED);
  /** Tháng đang mở trên lịch. */
  const [view, setView] = useState(() =>
    monthOf(savedDeath ?? (dated ? nextMemorial({ day: dated.day, month: dated.month }, now).date : now)),
  );
  const [missing, setMissing] = useState<string | null>(null);
  /** Bác đang nói để ghi; null là đang chọn bằng tay. */
  const [stage, setStage] = useState<VoiceStage | null>(null);
  const who = cleanMemorialName(name);
  /** Người mới mất đã có ngày mất. Người đã qua giỗ đầu thì là null: ghi, nhắc như mọi ngày giỗ. */
  const inFirstYear = recent && picked && recentMemorial({ id: memorial?.id ?? '', name: who }, picked.date, moved);
  const withRites = inFirstYear && recentDeath(inFirstYear, now) ? inFirstYear : null;
  const ritesShown = withRites !== null;
  const ignoreStageTap = useIgnoreDoubleTap(stage);
  const ignoreRitesTap = useIgnoreDoubleTap(ritesShown);
  const ritesBox = useRef<HTMLDivElement>(null);
  const dateGroup = useRef<HTMLFieldSetElement>(null);
  /** Phần "Giỗ ngày nào?" đang ở đâu trên màn hình, ghi lại lúc bác vừa chạm ô đánh dấu. */
  const topBefore = useRef<number | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const nameField = useRef<HTMLTextAreaElement>(null);
  const dayField = useRef<HTMLSelectElement>(null);
  const monthField = useRef<HTMLSelectElement>(null);

  // Vừa chọn ngày mất thì các lễ hiện dưới tờ lịch: kéo lên cho bác thấy, kẻo khuất dưới nút lưu. Vừa mở bảng, hay vừa
  // chạm ô đánh dấu, thì để yên.
  const drawn = useRef(false);
  useLayoutEffect(() => {
    if (drawn.current && topBefore.current === null) ritesBox.current?.scrollIntoView({ block: 'nearest' });
    drawn.current = true;
  }, [ritesShown]);

  // Phần chọn ngày ẩn đi thì bảng ngắn lại, mọi thứ tụt xuống. Chừa lại đúng chừng đó chỗ trống để ô vừa chạm đứng yên:
  // bác lỡ chạm hai lần liền cũng không trúng nhầm một nút tên ở trên.
  useLayoutEffect(() => {
    const group = dateGroup.current;
    const before = topBefore.current;
    topBefore.current = null;
    if (!group || !form.current || before === null) return;
    group.style.minHeight = '';
    const moved = group.getBoundingClientRect().top - before;
    if (moved <= 0) return;
    group.style.minHeight = `${group.offsetHeight + moved}px`;
    form.current.scrollTop += moved;
  }, [undated, recent]);

  const draft: MemorialDraft = { name: who, day, month, picked, undated };
  /**
   * Điền vào bảng, lịch mở tới ngày vừa điền. Người mới mất ([asRecent]) thì ngày âm lịch vừa chọn là ngày mất, lần gần
   * đây nhất; bác nói ra một ngày đã lâu, hay nói không nhớ ngày, thì thôi không coi là mới mất nữa.
   */
  const fill = (next: MemorialDraft, asRecent = recent) => {
    const chosen = next.day > 0 && next.month > 0;
    const on = asRecent && chosen && !next.picked ? latestLunarDay(next.day, next.month, now) : next.picked;
    if (next.name !== who) setName(next.name);
    setDay(on?.lunar.day ?? next.day);
    setMonth(on?.lunar.month ?? next.month);
    setPicked(on);
    setUndated(next.undated);
    setRecent(asRecent && !next.undated && (on === null || isRecent(on.date, now)));
    setMoved(NOT_MOVED);
    setMissing(null);
    if (chosen) setView(monthOf((on ?? nextMemorial({ day: next.day, month: next.month }, now)).date));
    else if (asRecent) setView(monthOf(now));
  };
  /** Bác vừa đánh dấu, hay bỏ dấu, ô "Mới mất": ngày đang chọn đã lâu thì không phải ngày mất, bác chọn lại. */
  const askRecent = (checked: boolean) => {
    const usable = !checked || !picked || isRecent(picked.date, now);
    fill({ ...(usable ? draft : { ...draft, day: 0, month: 0, picked: null }), undated: false }, checked);
  };
  const choose = (nextDay: number, nextMonth: number) => fill({ ...draft, day: nextDay, month: nextMonth, picked: null });
  const pick = (chosen: CalendarDay) => {
    setDay(chosen.lunar.day);
    setMonth(chosen.lunar.month);
    setPicked(chosen);
    setMoved(NOT_MOVED);
    setMissing(null);
  };
  // Tháng có ngày vừa chạm thì tô đúng ngày đó, kể cả ngày trong tháng nhuận; tháng khác thì tô ngày giỗ rơi vào. Ngày
  // mất của người mới mất thì chỉ có một.
  const pickedHere = picked !== null && (recent || compareMonths(picked.date, view) === 0);
  const chosenDate = pickedHere ? picked.date : day > 0 && month > 0 ? memorialInMonth({ day, month }, view) : null;

  const save = () => {
    const [text, field] =
      who === ''
        ? ([`Bác chọn hay gõ ${recent ? 'cúng cho ai' : 'giỗ của ai'} nhé.`, nameField] as const)
        : undated
          ? [null, null]
          : day === 0
            ? ([
                recent
                  ? 'Bác chọn ngày mất nhé.'
                  : 'Bác chọn ngày giỗ nhé. Không nhớ thì đánh dấu ô “Không nhớ ngày giỗ”.',
                dayField,
              ] as const)
            : month === 0
              ? ([`Bác chọn tháng ${recent ? 'mất' : 'giỗ'} nhé.`, monthField] as const)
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
    else saveMemorialDay(withRites ? { ...withRites, ...saved } : { ...saved, day, month });
    if (thenList) replaceOverlay(LIST_SHEET);
    else closeOverlay(FORM_SHEET);
    const nextRite = withRites && byNextDate(ritesOf(withRites), now)[0];
    showText(
      nextRite
        ? `Đã ghi. Sắp tới là ${memorialTitle([nextRite])}, ${weekdayLabel(nextRite.on)}.`
        : !undated
          ? `Đã ghi giỗ ${memorialNames([saved])}, ${yearlyDayLabel({ day, month })}.`
          : sharedMemorialDay.peek()
            ? `Đã lưu tên ${memorialNames([saved])}, nhắc vào ngày giỗ chung.`
            : `Đã lưu tên ${memorialNames([saved])}. Nhớ ra ngày giỗ thì bác ghi thêm nhé.`,
    );
  };

  return (
    <form
      ref={form}
      class={stage ? 'sheet-body memorial-form memorial-form--voice' : 'sheet-body memorial-form'}
      noValidate
      onClickCapture={(event) => {
        ignoreStageTap(event);
        ignoreRitesTap(event);
      }}
      onSubmit={(event) => {
        event.preventDefault();
        save();
      }}
    >
      {speechSupported && (
        <MemorialVoice open={open} draft={draft} recent={recent} stage={stage} onStage={setStage} onHear={fill}>
          {undated ? (
            <div>
              <p class="t-title-large">Chưa nhớ ngày giỗ</p>
              <UndatedNote />
            </div>
          ) : withRites && picked ? (
            <MemorialRites memorial={withRites} died={picked.date} />
          ) : (
            <NextDate on={{ day, month }} picked={picked} />
          )}
        </MemorialVoice>
      )}
      {stage === null && (
        <>
          <div class="memorial-form__columns">
            <fieldset class="memorial-form__group">
              <legend class="t-title-medium">{recent ? 'Cúng cho ai?' : 'Giỗ của ai?'}</legend>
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
              <legend class="t-title-medium">{recent ? 'Mất ngày nào?' : 'Giỗ ngày nào?'}</legend>
              <CheckRow
                title="Mới mất, chưa tới giỗ đầu"
                description="Nghe Kinh tính giúp lễ 49 ngày, 100 ngày và giỗ đầu."
                checked={recent}
                onChange={(checked) => {
                  topBefore.current = dateGroup.current!.getBoundingClientRect().top;
                  askRecent(checked);
                }}
              />
              <CheckRow
                title="Không nhớ ngày giỗ"
                description="Bác cứ lưu tên, nhớ ra thì ghi ngày sau."
                checked={undated}
                onChange={(checked) => {
                  topBefore.current = dateGroup.current!.getBoundingClientRect().top;
                  setUndated(checked);
                  setRecent(false);
                  setMissing(null);
                }}
              />
              {undated ? (
                memorial && !dated ? (
                  <p class="memorial-form__hint t-body-large">Nhớ ra rồi thì bác bỏ dấu, rồi chọn ngày.</p>
                ) : (
                  <UndatedNote />
                )
              ) : (
                <>
                  <LunarDayFields day={day} month={month} onChange={choose} dayField={dayField} monthField={monthField} />
                  <p class="memorial-form__hint t-body-large">
                    Hay bác chạm vào ngày trên lịch. Số to là ngày dương, số nhỏ ở dưới là ngày âm.
                  </p>
                  <LunarCalendar
                    view={view}
                    onView={setView}
                    first={recent ? monthOf(plusDays(now, -RECENT_DAYS)) : FIRST_MONTH}
                    last={recent ? monthOf(now) : { year: now.year + YEARS_AHEAD, month: 12 }}
                    marked={(date) => chosenDate !== null && sameDate(chosenDate, date)}
                    onPick={pick}
                    until={recent ? now : undefined}
                  />
                  {withRites && picked ? (
                    <div ref={ritesBox}>
                      <MemorialRites memorial={withRites} died={picked.date} onMove={setMoved} />
                    </div>
                  ) : day > 0 && month > 0 ? (
                    <>
                      <NextDate on={{ day, month }} picked={picked} />
                      {recent && (
                        <p class="memorial-form__hint t-body-large">
                          Người này đã qua giỗ đầu, nên Nghe Kinh nhắc giỗ hằng năm.
                        </p>
                      )}
                    </>
                  ) : recent ? (
                    <p class="memorial-form__hint t-body-large">
                      Chọn xong thì hiện lễ 49 ngày, lễ 100 ngày và giỗ đầu vào hôm nào.
                    </p>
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
              <span class="t-title-medium">
                {undated ? 'Lưu tên' : withRites || (recent && !picked) ? 'Lưu các ngày cúng' : 'Lưu ngày giỗ'}
              </span>
            </button>
          </div>
          {memorial && (
            <button type="button" class="text-button pressable memorial-form__remove" onClick={() => openOverlay(REMOVE_DIALOG)}>
              <TrashIcon size={22} />
              <span class="t-title-medium">
                {savedDeath ? 'Xoá các ngày cúng này' : dated ? 'Xoá ngày giỗ này' : 'Xoá tên này'}
              </span>
            </button>
          )}
        </>
      )}
    </form>
  );
}

/** Người không có ngày giỗ thì được nhắc lúc nào. */
function UndatedNote() {
  const shared = sharedMemorialDay.value;
  return (
    <p class="memorial-form__hint t-body-large">
      {shared
        ? `Nghe Kinh nhắc vào ngày giỗ chung, ${yearlyDayLabel(shared)}.`
        : 'Lưu tên xong, bác chọn một ngày cúng chung thì năm nào Nghe Kinh cũng nhắc.'}
    </p>
  );
}

function RemoveDialog({ memorial }: { memorial: MemorialName | null }) {
  const dialog = useOverlay(REMOVE_DIALOG);
  const dated = memorial !== null && hasDate(memorial);
  const recent = dated && recentDeath(memorial, today()) !== null;
  const what = memorial
    ? `${recent ? 'các ngày cúng của' : dated ? 'giỗ' : 'tên'} ${memorialNames([memorial])}`
    : '';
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
      {recent
        ? 'Nghe Kinh sẽ không nhắc lễ 49 ngày, 100 ngày và giỗ của người này nữa.'
        : dated
          ? 'Nghe Kinh sẽ không nhắc ngày giỗ này nữa.'
          : 'Tên này sẽ không còn trong danh sách.'}
    </ConfirmDialog>
  );
}

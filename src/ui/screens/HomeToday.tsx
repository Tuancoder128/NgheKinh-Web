import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { continueListening, openChant, openPrayer } from '../../app/actions';
import { trackSubtitle, type CatalogIndex } from '../../data/catalog';
import type { Chant, Track } from '../../data/model';
import {
  chantPlan,
  chantProgress,
  dailyChantMinutes,
  positions,
  practiceLog,
  progressFraction,
  remindedMemorials,
  type ChantPlan,
} from '../../data/userData';
import { lunarNumbersLabel, lunarShortLabel, weekdayLabel } from '../../domain/dates';
import { approxDurationLabel } from '../../domain/durations';
import { isoDate, today } from '../../domain/localDate';
import { toLunar } from '../../domain/lunar';
import {
  dayName,
  FAMILY_PRAYER_ID,
  hasAnniversary,
  nearestMemorials,
  TEMPLE_PRAYER_ID,
  type MemorialGroup,
} from '../../domain/memorialDays';
import { NEW_YEAR_PRAYER_ID, newYearNight } from '../../domain/newYearEve';
import { hasPractised, practiceStreak, type PracticeStreak } from '../../domain/practice';
import { nextMoonDayLabel, specialDayOf, suggestedChantId } from '../../domain/specialDays';
import { capitalized, percentLabel } from '../../domain/text';
import * as player from '../../player/engine';
import { chantMinutesOf, chantPartTitle } from '../../reading/chantLines';
import { openDayCalendar } from '../components/DayCalendar';
import { openMemorialDays } from '../components/MemorialDays';
import { MemorialTitle } from '../components/MemorialParts';
import { PracticeSheet } from '../components/PracticeCalendar';
import { useNow, useOverlay } from '../hooks';
import { Icon, TopicIcon } from '../Icon';

const PRACTICE_SHEET = 'practice-calendar';
/** Ngày giỗ còn chừng này ngày nữa là tới thì thẻ Hôm nay báo, để nhà kịp sửa soạn. */
const MEMORIAL_SHOWN_DAYS = 7;

/**
 * Bài tụng dở: dòng tụng dở, phần đã tụng, tên phần (quyển, phẩm…) đang tụng và số phút tụng nốt ước tính.
 *
 * @param partTitle null khi bài không chia phần hay chưa chia dòng xong
 * @param minutesLeft theo nhịp người tụng đang chọn; null khi chưa đếm xong số chữ của bài
 */
interface ResumeChant {
  readonly chant: Chant;
  readonly line: number;
  readonly fraction: number;
  readonly partTitle: string | null;
  readonly minutesLeft: number | null;
}

/** Bài tụng dở gần nhất (chỗ tụng dở lưu theo thứ tự mới nhất trước); null khi không có. */
function latestResume(index: CatalogIndex): ResumeChant | null {
  for (const [id, saved] of chantProgress.value) {
    const chant = index.chantById.get(id);
    if (!chant || chant.trackIds.length > 0) continue;
    const fraction = progressFraction(saved);
    const minutes = chantMinutesOf(id);
    return {
      chant,
      line: saved.line,
      fraction,
      partTitle: chantPartTitle(id, saved.line),
      minutesLeft: minutes == null ? null : minutes * (1 - fraction),
    };
  }
  return null;
}

/** Bài đang nghe dở: phần đã nghe và số phút nghe nốt (null khi danh mục không ghi độ dài bài). */
interface ResumeTrack {
  readonly track: Track;
  readonly fraction: number;
  readonly minutesLeft: number | null;
}

/**
 * Bài đang nghe dở gần nhất (chỗ nghe dở lưu theo thứ tự mới nhất trước, như mục "Đang nghe dở" ở Của tôi); null khi
 * không có, hay khi bác đang nghe: đang nghe thì không cần nhắc nghe tiếp.
 */
function latestListening(index: CatalogIndex): ResumeTrack | null {
  if (player.isPlaying.value || player.isBuffering.value) return null;
  for (const [id, positionMs] of positions.value) {
    const track = index.trackById.get(id);
    if (!track) continue;
    const durationMs = (track.durationSec ?? 0) * 1000;
    return {
      track,
      fraction: durationMs > 0 ? Math.min(1, positionMs / durationMs) : 0,
      minutesLeft: durationMs > 0 ? Math.max(0, durationMs - positionMs) / 60_000 : null,
    };
  }
  return null;
}

const leftLabel = (minutes: number | null) => (minutes == null ? null : `còn ${approxDurationLabel(minutes)}`);

/**
 * Phần tụng hôm nay của bài tụng dở [resume], khi bác đã chọn số phút tụng mỗi ngày (màn tụng tính rồi ghi lại, xem
 * chantPlan): null khi không chọn, hay khi phần đã ghi không khớp chỗ tụng dở (của bài khác, hay ghi từ chỗ khác).
 */
function todayPortion(resume: ResumeChant, todayIso: string): ChantPlan | null {
  const plan = chantPlan.value;
  if (dailyChantMinutes.value <= 0 || plan?.id !== resume.chant.id) return null;
  return plan.doneOn === todayIso || plan.line === resume.line ? plan : null;
}

/** "Tới hết Quyển Thượng" (hay "Tới giữa Phẩm thứ Hai", "Tới hết bài"): phần tụng hôm nay dừng ở đâu. */
function portionEnd(plan: ChantPlan): string | null {
  if (plan.toEnd) return 'Tới hết bài';
  if (!plan.endTitle) return null;
  return plan.endsAtPart ? `Tới hết ${plan.endTitle}` : `Tới giữa ${plan.endTitle}`;
}

/**
 * Thẻ "Hôm nay" ở đầu Trang chủ (TodayPanel bên Android), gom việc của hôm nay vào một chỗ, từ trên xuống:
 * - ngày âm lịch, chạm vào thì mở lịch âm dương (DayCalendar.tsx, chỉ có ở bản web); ngày rằm, mùng 1, ngày vía thì có
 *   bài nên tụng kèm nút "Tụng ngay", ngày thường thì cho biết còn mấy ngày nữa tới rằm hay mùng 1;
 * - ngày rằm, mùng 1: hai nút mở thẳng văn khấn cúng tại nhà, lễ tại chùa (chỉ có ở bản web). Ngày cuối tháng Chạp thì
 *   báo đêm nay giao thừa, có nút mở thẳng Văn khấn Giao thừa; nút đó còn tới gần sáng mùng 1 Tết, vì bác khấn lúc sang
 *   canh thì máy đã ghi mùng 1;
 * - ngày giỗ bác đã ghi, từ bảy ngày trước (chỉ có ở bản web); đúng ngày thì chạm vào là mở Văn khấn Gia tiên. Người
 *   mới mất thì có lễ 49 ngày, 100 ngày và giỗ đầu;
 * - bài đang tụng dở gần nhất: chạm một lần là tụng tiếp ngay chỗ dở, chữ chạy luôn theo cách bác tụng lần trước (bên
 *   Android còn phải bấm thêm "Tự chạy"). Đã chọn số phút tụng mỗi ngày thì ghi phần tụng
 *   hôm nay (tới hết phần nào, khoảng bao lâu), tụng xong thì ghi "Hôm nay bác đã tụng xong" và mai tụng tiếp phần nào
 *   (chỉ có ở bản web). Các bài dở khác nằm ở tab Của tôi;
 * - bài đang nghe dở gần nhất (chỉ có ở bản web), khi bác không đang nghe: chạm một lần là nghe tiếp ngay chỗ dở;
 * - công phu: số ngày tụng liên tiếp, hôm nay đã tụng chưa; chạm vào thì xem lịch công phu. Bác chưa tụng ngày nào thì
 *   không có hàng này (bên Android ghi "0 ngày tụng liên tiếp"), cho các nút tới nhanh lên gần đầu trang.
 *
 * Bài đang tụng dở cũng là bài nên tụng hôm nay thì chỉ có hàng "Tụng tiếp", không có thêm nút "Tụng ngay" của cùng bài
 * đó (bên Android thì ngược lại: chỉ còn nút "Tụng ngay", bấm vào còn phải chọn tụng tiếp hay tụng từ đầu, và ngày đó
 * không thấy bác đang tụng dở tới đâu).
 */
export function TodayPanel({ index }: { index: CatalogIndex }) {
  const now = new Date(useNow(60_000, true));
  const date = today(now);
  const night = newYearNight(now);
  const special = specialDayOf(date);
  const chant = special ? index.standaloneChants.find((item) => item.id === suggestedChantId(special)) : undefined;
  const resume = latestResume(index);
  const todayIso = isoDate(date);
  const portion = resume ? todayPortion(resume, todayIso) : null;
  const portionDone = portion?.doneOn === todayIso;
  const listening = latestListening(index);
  const practice = practiceStreak(practiceLog.value, date);
  const moonDay = [1, 15].includes(toLunar(date).day);
  const prayerIds = [
    ...(night ? [NEW_YEAR_PRAYER_ID] : []),
    ...(moonDay ? [FAMILY_PRAYER_ID, TEMPLE_PRAYER_ID] : []),
  ];
  const memorial = nearestMemorials(remindedMemorials.value, date, MEMORIAL_SHOWN_DAYS);
  const sheet = useOverlay(PRACTICE_SHEET);
  return (
    <section class="today-panel">
      <button type="button" class="today-panel__lunar pressable" onClick={openDayCalendar}>
        <Icon name="calendarMonth" size={20} />
        <span class="t-title-small today-panel__date">
          <span>{lunarShortLabel(date)}</span>
          <span class="today-panel__calendar">
            Xem lịch
            <Icon name="keyboardArrowRight" size={20} />
          </span>
        </span>
      </button>
      <h2 class="t-title-large today-panel__title">
        {special?.title ?? (night ? 'Đêm nay giao thừa, mai là mùng 1 Tết' : nextMoonDayLabel(date))}
      </h2>
      {special && chant && (
        <>
          <p class="t-body-large today-panel__suggestion">
            Nên tụng {chant.title}, {special.reason}.
          </p>
          {resume?.chant.id !== chant.id && (
            <button
              type="button"
              class="filled-button pressable today-panel__chant"
              onClick={() => openChant(chant.id, false, true)}
            >
              <Icon name="playArrow" size={18} />
              <span class="t-title-medium">Tụng ngay</span>
            </button>
          )}
        </>
      )}
      <PrayersToday title={moonDay ? 'Văn khấn hôm nay' : 'Văn khấn đêm nay'} ids={prayerIds} index={index} />
      {memorial && <MemorialRow group={memorial} index={index} />}
      {resume && (
        <ResumeRow
          label={portion ? (portionDone ? 'Hôm nay bác đã tụng xong' : 'Phần tụng hôm nay') : 'Tụng tiếp chỗ đang dở'}
          title={resume.chant.title}
          fraction={resume.fraction}
          progress={`Đã tụng ${percentLabel(resume.fraction)}`}
          detail={
            portion && portionDone ? (
              <ResumeDetail
                first={resume.partTitle ? `Mai tụng tiếp: ${resume.partTitle}` : 'Mai tụng tiếp chỗ đang dở'}
                left={null}
                fallback=""
              />
            ) : portion ? (
              <ResumeDetail
                first={portionEnd(portion)}
                left={approxDurationLabel(portion.minutes)}
                fallback={`Đã tụng ${percentLabel(resume.fraction)}`}
              />
            ) : (
              <ResumeDetail
                first={resume.partTitle}
                left={leftLabel(resume.minutesLeft)}
                fallback={`Đã tụng ${percentLabel(resume.fraction)}`}
              />
            )
          }
          // Hôm nay đã tụng xong phần mình rồi thì chỉ mở tới chỗ tụng tiếp, chữ không tự chạy.
          onClick={() => openChant(resume.chant.id, true, !portionDone)}
        />
      )}
      {listening && (
        <ResumeRow
          label="Nghe tiếp chỗ đang dở"
          title={listening.track.title}
          fraction={listening.fraction}
          progress={`Đã nghe ${percentLabel(listening.fraction)}`}
          detail={
            <ResumeDetail
              first={trackSubtitle(listening.track) || null}
              left={leftLabel(listening.minutesLeft)}
              fallback={`Đã nghe ${percentLabel(listening.fraction)}`}
            />
          }
          onClick={() => continueListening(listening.track, index)}
        />
      )}
      {hasPractised(practiceLog.value) && (
        <>
          <hr class="today-panel__divider" />
          <PracticeRow practice={practice} onClick={sheet.show} />
        </>
      )}
      <PracticeSheet open={sheet.open} onClose={sheet.hide} />
    </section>
  );
}

/**
 * Ngày rằm, mùng 1, đêm giao thừa: mở thẳng các bài văn khấn [ids] đọc hôm nay, khỏi phải tìm ở dưới. Nút ghi nơi bác
 * khấn; Văn khấn Giao thừa thì ghi tên bài, một mình một hàng.
 */
function PrayersToday({ title, ids, index }: { title: string; ids: readonly string[]; index: CatalogIndex }) {
  const prayers = ids.flatMap((id) => index.prayerById.get(id) ?? []);
  if (prayers.length === 0) return null;
  return (
    <div class="today-prayers" role="group" aria-label={title}>
      <p class="t-title-medium today-prayers__title">{title}</p>
      <div class="today-prayers__buttons">
        {prayers.map((prayer) => {
          const place = prayer.id === NEW_YEAR_PRAYER_ID ? null : prayer.place;
          return (
            <button
              key={prayer.id}
              type="button"
              class={`today-prayers__button pressable${place ? '' : ' today-prayers__button--wide'}`}
              aria-label={place ? `${place}: ${prayer.title}` : undefined}
              onClick={() => openPrayer(prayer.id)}
            >
              <TopicIcon iconKey={prayer.icon} size={28} />
              <span class="t-title-medium">{place ?? prayer.title}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Hàng báo ngày giỗ gần nhất, xếp như hàng "Tụng tiếp". Trước ngày giỗ thì ghi còn mấy ngày, hôm nào, chạm vào xem các
 * ngày giỗ; đúng ngày thì chạm vào là mở Văn khấn Gia tiên.
 */
function MemorialRow({ group, index }: { group: MemorialGroup; index: CatalogIndex }) {
  const { memorials, date, daysLeft } = group;
  const prayer = daysLeft === 0 && hasAnniversary(memorials) ? index.prayerById.get(FAMILY_PRAYER_ID) : undefined;
  const day = dayName(memorials);
  const when = daysLeft === 0 ? 'Hôm nay là' : daysLeft === 1 ? 'Mai là' : `Còn ${daysLeft} ngày nữa là`;
  return (
    <button
      type="button"
      class="resume-row pressable"
      onClick={prayer ? () => openPrayer(prayer.id) : openMemorialDays}
    >
      <span class="resume-row__icon">
        <TopicIcon iconKey="incense" size={32} />
      </span>
      <span class="resume-row__text">
        <span class="t-title-medium resume-row__label">
          {when} {day}
        </span>
        <span class="t-title-large">
          <MemorialTitle memorials={memorials} />
        </span>
        <span class="t-body-medium resume-row__detail">
          {prayer ? `Bấm để đọc ${prayer.title}` : `${weekdayLabel(date, false)} · ${lunarNumbersLabel(date)}`}
        </span>
      </span>
    </button>
  );
}

interface ResumeRowProps {
  /** Dòng vàng đậm trên cùng: "Tụng tiếp chỗ đang dở", "Nghe tiếp chỗ đang dở". */
  readonly label: string;
  readonly title: string;
  readonly fraction: number;
  /** Lời đọc màn hình của vòng tiến độ: "Đã tụng 40%". */
  readonly progress: string;
  readonly detail: ComponentChildren;
  readonly onClick: () => void;
}

/**
 * Hàng "Tụng tiếp" (hay "Nghe tiếp") bài đang dở gần nhất, trên nền đậm hơn thẻ Hôm nay một chút cho nổi. Xếp chữ như
 * đầu thẻ (dòng vàng nhỏ, dưới là chữ to): nút phát giữa vòng tròn tiến độ; dòng "Tụng tiếp chỗ đang dở" đậm, màu vàng
 * để người lớn tuổi nhận ra ngay; tên bài chữ to; phần đang tụng (hay người tụng) và thời gian còn lại. Chạm vào đâu
 * trên hàng cũng tụng (nghe) tiếp ngay chỗ dở.
 */
function ResumeRow({ label, title, fraction, progress, detail, onClick }: ResumeRowProps) {
  return (
    <button type="button" class="resume-row pressable" onClick={onClick}>
      <ProgressPlay fraction={fraction} label={progress} />
      <span class="resume-row__text">
        <span class="t-title-medium resume-row__label">{label}</span>
        <span class="t-title-large clamp-2">{title}</span>
        {detail}
      </span>
    </button>
  );
}

/**
 * "Phẩm thứ Mười Ba · còn khoảng 25 phút" (hay "Thầy Thích Thông Lai · còn khoảng 20 phút") trên một hàng. Không vừa
 * một hàng (chữ đầu dài, hay chữ phóng to) thì thời gian còn lại xuống hàng dưới, thay vì cắt chữ đầu còn "12....";
 * chữ đầu dài quá thì cắt bớt, thời gian còn lại luôn hiện đủ. Chưa biết cả hai (bài không chia phần, chưa đếm xong số
 * chữ) thì ghi [fallback], như đã tụng được bao nhiêu.
 */
function ResumeDetail({ first, left, fallback }: { first: string | null; left: string | null; fallback: string }) {
  const line = first != null && left != null ? `${first} · ${left}` : null;
  const box = useRef<HTMLSpanElement>(null);
  const probe = useRef<HTMLSpanElement>(null);
  const [fits, setFits] = useState(true);
  // Đo cả hàng chữ (ẩn) mỗi khi hàng hay chỗ trống đổi cỡ (xoay màn hình, đổi cỡ chữ) để biết có vừa một hàng không.
  useLayoutEffect(() => {
    const container = box.current;
    const measure = probe.current;
    if (!container || !measure) return;
    const check = () => setFits(measure.offsetWidth <= container.clientWidth);
    check();
    const observer = new ResizeObserver(check);
    observer.observe(container);
    observer.observe(measure);
    return () => observer.disconnect();
  }, [line]);

  if (line == null) {
    const text = first ?? (left != null ? capitalized(left) : fallback);
    return <span class="t-body-medium resume-row__detail clamp-1">{text}</span>;
  }
  return (
    <span ref={box} class="t-body-medium resume-row__detail">
      <span ref={probe} class="resume-row__probe" aria-hidden="true">
        {line}
      </span>
      {fits ? (
        <span class="clamp-1">{line}</span>
      ) : (
        <>
          <span class="clamp-1">{first}</span>
          <span>{capitalized(left!)}</span>
        </>
      )}
    </span>
  );
}

const RING_RADIUS = 26;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

/** Nút phát giữa vòng tròn tiến độ: cung vàng là phần đã tụng (đã nghe), mới chút ít cũng thấy một chấm ở đỉnh vòng. */
function ProgressPlay({ fraction, label }: { fraction: number; label: string }) {
  const sweep = Math.min(1, Math.max(0.015, fraction)) * RING_LENGTH;
  return (
    <span class="progress-play" role="img" aria-label={label}>
      <svg class="progress-play__ring" width="56" height="56" viewBox="0 0 56 56" aria-hidden="true">
        <circle cx="28" cy="28" r="20" class="progress-play__fill" />
        <circle cx="28" cy="28" r={RING_RADIUS} class="progress-play__track" />
        <circle
          cx="28"
          cy="28"
          r={RING_RADIUS}
          class="progress-play__arc"
          stroke-dasharray={`${sweep} ${RING_LENGTH}`}
          transform="rotate(-90 28 28)"
        />
      </svg>
      <Icon name="playArrow" size={30} />
    </span>
  );
}

/**
 * Hàng công phu cuối thẻ Hôm nay: số ngày tụng liên tiếp trong ô tròn vàng (màu ô ngày đã tụng của lịch công phu), và
 * hôm nay đã tụng chưa. Chạm vào đâu trên hàng cũng mở lịch công phu tháng này.
 */
function PracticeRow({ practice, onClick }: { practice: PracticeStreak; onClick: () => void }) {
  const status = practice.practicedToday
    ? 'Hôm nay đã tụng'
    : practice.streak > 0
      ? 'Hôm nay chưa tụng'
      : 'Tụng hôm nay để bắt đầu';
  return (
    <button type="button" class="practice-row pressable" aria-label={`${practice.streak} ngày tụng liên tiếp. ${status}. Xem lịch công phu`} onClick={onClick}>
      <span class={practice.streak > 0 ? 'streak-badge streak-badge--active' : 'streak-badge'}>{practice.streak}</span>
      <span class="practice-row__text">
        <span class="t-title-medium practice-row__title">ngày tụng liên tiếp</span>
        <span class="practice-row__status">
          <Icon
            name={practice.practicedToday ? 'checkCircle' : 'radioButtonUnchecked'}
            size={16}
            class={practice.practicedToday ? 'practice-row__done' : undefined}
          />
          <span class="t-body-medium">{status}</span>
        </span>
      </span>
      <Icon name="keyboardArrowRight" class="card-arrow" />
    </button>
  );
}

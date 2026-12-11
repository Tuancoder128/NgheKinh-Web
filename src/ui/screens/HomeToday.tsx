import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { openChant } from '../../app/actions';
import type { CatalogIndex } from '../../data/catalog';
import type { Chant } from '../../data/model';
import { chantProgress, practiceLog, progressFraction } from '../../data/userData';
import { lunarShortLabel } from '../../domain/dates';
import { approxDurationLabel } from '../../domain/durations';
import { today } from '../../domain/localDate';
import { practiceSummary, type PracticeSummary } from '../../domain/practice';
import { nextMoonDayLabel, specialDayOf, suggestedChantId } from '../../domain/specialDays';
import { capitalized, percentLabel } from '../../domain/text';
import { chantMinutesOf, chantPartTitle } from '../../reading/chantLines';
import { PracticeSheet } from '../components/PracticeCalendar';
import { useNow, useOverlay } from '../hooks';
import { Icon } from '../Icon';

const PRACTICE_SHEET = 'practice-calendar';

/**
 * Bài tụng dở: phần đã tụng, tên phần (quyển, phẩm…) đang tụng và số phút tụng nốt ước tính.
 *
 * @param partTitle null khi bài không chia phần hay chưa chia dòng xong
 * @param minutesLeft theo nhịp người tụng đang chọn; null khi chưa đếm xong số chữ của bài
 */
interface ResumeChant {
  readonly chant: Chant;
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
      fraction,
      partTitle: chantPartTitle(id, saved.line),
      minutesLeft: minutes == null ? null : minutes * (1 - fraction),
    };
  }
  return null;
}

/**
 * Thẻ "Hôm nay" ở đầu Trang chủ (TodayPanel bên Android), gom việc của hôm nay vào một chỗ, từ trên xuống:
 * - ngày âm lịch; ngày rằm, mùng 1, ngày vía thì có bài nên tụng kèm nút "Tụng ngay", ngày thường thì cho biết còn mấy
 *   ngày nữa tới rằm hay mùng 1;
 * - bài đang tụng dở gần nhất: chạm một lần là tụng tiếp ngay chỗ dở. Các bài dở khác nằm ở tab Của tôi;
 * - công phu: số ngày tụng liên tiếp, hôm nay đã tụng chưa; chạm vào thì xem lịch công phu tháng này.
 *
 * Bài đang tụng dở cũng là bài nên tụng hôm nay thì chỉ còn nút "Tụng ngay": màn tụng tự hỏi tụng tiếp hay tụng từ đầu.
 */
export function TodayPanel({ index }: { index: CatalogIndex }) {
  const date = today(new Date(useNow(60_000, true)));
  const special = specialDayOf(date);
  const chant = special ? index.standaloneChants.find((item) => item.id === suggestedChantId(special)) : undefined;
  const latest = latestResume(index);
  const resume = latest && latest.chant.id !== chant?.id ? latest : null;
  const practice = practiceSummary(practiceLog.value, date);
  const sheet = useOverlay(PRACTICE_SHEET);
  return (
    <section class="today-panel">
      <p class="today-panel__lunar">
        <Icon name="calendarMonth" size={20} />
        <span class="t-title-small">{lunarShortLabel(date)}</span>
      </p>
      <h2 class="t-title-large today-panel__title">{special?.title ?? nextMoonDayLabel(date)}</h2>
      {special && chant && (
        <>
          <p class="t-body-large today-panel__suggestion">
            Nên tụng {chant.title}, {special.reason}.
          </p>
          <button type="button" class="filled-button pressable today-panel__chant" onClick={() => openChant(chant.id)}>
            <Icon name="playArrow" size={18} />
            <span class="t-title-medium">Tụng ngay</span>
          </button>
        </>
      )}
      {resume && <ResumeRow resume={resume} onClick={() => openChant(resume.chant.id, true)} />}
      <hr class="today-panel__divider" />
      <PracticeRow practice={practice} onClick={sheet.show} />
      <PracticeSheet open={sheet.open} onClose={sheet.hide} />
    </section>
  );
}

/**
 * Hàng "Tụng tiếp" bài đang tụng dở gần nhất, trên nền đậm hơn thẻ Hôm nay một chút cho nổi. Xếp chữ như đầu thẻ (dòng
 * vàng nhỏ, dưới là chữ to): nút phát giữa vòng tròn tiến độ; dòng "Tụng tiếp chỗ đang dở" đậm, màu vàng để người lớn
 * tuổi nhận ra ngay; tên bài chữ to; phần đang tụng và thời gian tụng nốt. Chạm vào đâu trên hàng cũng tụng tiếp ngay
 * chỗ dở.
 */
function ResumeRow({ resume, onClick }: { resume: ResumeChant; onClick: () => void }) {
  return (
    <button type="button" class="resume-row pressable" onClick={onClick}>
      <ProgressPlay fraction={resume.fraction} />
      <span class="resume-row__text">
        <span class="t-title-medium resume-row__label">Tụng tiếp chỗ đang dở</span>
        <span class="t-title-large clamp-2">{resume.chant.title}</span>
        <ResumeDetail resume={resume} />
      </span>
    </button>
  );
}

/**
 * "Phẩm thứ Mười Ba · còn khoảng 25 phút" trên một hàng. Không vừa một hàng (tên phần dài, hay chữ phóng to) thì thời
 * gian còn lại xuống hàng dưới, thay vì cắt tên phần còn "12...."; tên phần dài quá thì cắt bớt, thời gian còn lại luôn
 * hiện đủ. Chưa biết cả hai (bài không chia phần, chưa đếm xong số chữ) thì ghi đã tụng được bao nhiêu.
 */
function ResumeDetail({ resume }: { resume: ResumeChant }) {
  const part = resume.partTitle;
  const left = resume.minutesLeft == null ? null : `còn ${approxDurationLabel(resume.minutesLeft)}`;
  const line = part != null && left != null ? `${part} · ${left}` : null;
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
    const text = part ?? (left != null ? capitalized(left) : `Đã tụng ${percentLabel(resume.fraction)}`);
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
          <span class="clamp-1">{part}</span>
          <span>{capitalized(left!)}</span>
        </>
      )}
    </span>
  );
}

const RING_RADIUS = 26;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

/** Nút phát giữa vòng tròn tiến độ: cung vàng là phần đã tụng, mới tụng chút ít cũng thấy một chấm ở đỉnh vòng. */
function ProgressPlay({ fraction }: { fraction: number }) {
  const sweep = Math.min(1, Math.max(0.015, fraction)) * RING_LENGTH;
  return (
    <span class="progress-play" role="img" aria-label={`Đã tụng ${percentLabel(fraction)}`}>
      <svg width="56" height="56" viewBox="0 0 56 56" aria-hidden="true">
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
function PracticeRow({ practice, onClick }: { practice: PracticeSummary; onClick: () => void }) {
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

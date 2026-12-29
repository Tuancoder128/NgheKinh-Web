import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { lunarNumbersLabel, weekdayLabel } from '../../domain/dates';
import type { LocalDate } from '../../domain/localDate';
import { toLunar } from '../../domain/lunar';
import {
  deathLabel,
  MAX_MOVE,
  movesOf,
  nextMemorial,
  RITES,
  ritesOf,
  yearlyDayLabel,
  type MemorialDay,
} from '../../domain/memorialDays';
import { capitalized } from '../../domain/text';
import { useIgnoreDoubleTap, useToday } from '../hooks';
import { Icon } from '../Icon';
import { daysLeftLabel } from './MemorialParts';
import './MemorialRites.css';

/**
 * Lễ 49 ngày, lễ 100 ngày, giỗ đầu của người mới mất rơi vào hôm nào (người dùng duyệt, 29/12/2026): hiện ngay khi bác
 * chọn ngày mất ở bảng ghi (MemorialDays.tsx), để bác xem trước khi lưu.
 *
 * Tính ngày mất là ngày thứ nhất. Mỗi nhà, mỗi vùng cúng một khác, nên bấm "Đổi ngày cúng" thì dời được từng lễ sớm hay
 * muộn; trang không nói ngày nào mới đúng.
 */
export function MemorialRites({
  memorial,
  died,
  onMove,
}: {
  memorial: MemorialDay;
  /** Ngày mất. */
  died: LocalDate;
  /** Dời các lễ, theo thứ tự RITES; không có thì chỉ để xem. */
  onMove?: (moved: readonly number[]) => void;
}) {
  const date = useToday();
  const moved = movesOf(memorial);
  const [changing, setChanging] = useState(false);
  const ignoreDoubleTap = useIgnoreDoubleTap(changing);
  const box = useRef<HTMLDivElement>(null);
  // Nút "Đổi ngày cúng" vừa bấm biến mất: tiêu điểm ở lại phần này.
  useLayoutEffect(() => {
    if (changing) box.current?.focus({ preventScroll: true });
  }, [changing]);
  const move = (index: number, days: number) =>
    onMove?.(moved.map((old, i) => (i === index ? Math.max(-MAX_MOVE, Math.min(MAX_MOVE, old + days)) : old)));

  return (
    <div class="memorial-rites" ref={box} tabIndex={-1} onClickCapture={ignoreDoubleTap}>
      <p class="t-title-large" role="status">
        {capitalized(deathLabel(died))}
      </p>
      {ritesOf(memorial).map((rite) => {
        const { daysLeft } = nextMemorial(rite, date);
        const index = RITES.indexOf(rite.rite);
        const days = moved[index];
        return (
          <div key={rite.rite} class="memorial-rites__rite">
            <div role="status">
              <p class="t-title-medium memorial-rites__name">
                {capitalized(rite.rite)} · {daysLeft < 0 ? 'đã\u00a0qua' : daysLeftLabel(daysLeft)}
              </p>
              <p class="t-title-large">{weekdayLabel(rite.on)}</p>
              <p class="t-body-large">
                {capitalized(lunarNumbersLabel(rite.on))}
                {days !== 0 && `, ${days < 0 ? 'sớm' : 'muộn'} ${Math.abs(days)} ngày so với cách tính`}
              </p>
            </div>
            {changing && (
              <div class="memorial-rites__move">
                <MoveButton label="Sớm 1 ngày" rite={rite.rite} onClick={() => move(index, -1)} />
                <MoveButton label="Muộn 1 ngày" rite={rite.rite} onClick={() => move(index, 1)} />
              </div>
            )}
          </div>
        );
      })}
      <p class="t-body-large memorial-rites__note">
        Sau giỗ đầu, năm nào Nghe Kinh cũng nhắc giỗ vào {yearlyDayLabel(memorial)}
        {memorial.day === 30 && '; tháng thiếu không có ngày 30 thì nhắc ngày 29'}.
        {toLunar(died).isLeapMonth && ' Mất trong tháng nhuận thì giỗ hằng năm tính theo tháng thường.'}
      </p>
      {!changing && (
        <p class="t-body-large memorial-rites__note">
          Tính ngày mất là ngày thứ nhất. Nhà mình cúng ngày khác thì bác{' '}
          {onMove ? 'đổi ở nút dưới đây' : 'bấm “Sửa bằng tay” để đổi'}.
        </p>
      )}
      {onMove && !changing && (
        <button
          type="button"
          class="outlined-button pressable memorial-rites__change"
          onClick={() => setChanging(true)}
        >
          <Icon name="calendarMonth" size={22} />
          <span class="t-title-medium">Đổi ngày cúng</span>
        </button>
      )}
    </div>
  );
}

function MoveButton({ label, rite, onClick }: { label: string; rite: string; onClick: () => void }) {
  return (
    <button type="button" class="outlined-button pressable" aria-label={`${label}: ${rite}`} onClick={onClick}>
      <span class="t-title-medium">{label}</span>
    </button>
  );
}

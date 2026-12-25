import { openBeads } from '../../app/actions';
import { savedBeads } from '../../data/userData';
import { beadsLabel, beadsNow, type Beads } from '../../domain/beads';
import { useNow } from '../hooks';
import { Icon, TopicIcon } from '../Icon';
import './Cards.css';

/** Số hạt, số chuỗi niệm Phật tính tới lúc này: qua nửa đêm thì tự về lại từ đầu. */
export function useBeads(enabled = true): Beads {
  const now = useNow(60_000, enabled);
  const saved = savedBeads.value;
  // [now] mỗi phút mới đổi: vừa chạm xong thì lấy lúc chạm, kẻo ngay sau nửa đêm lại tính theo ngày cũ.
  return beadsNow(saved, new Date(Math.max(now, saved.at)));
}

/**
 * Thẻ "Niệm Phật" (chỉ có ở bản web), cuối phần Tụng kinh ở Trang chủ và trong kết quả tìm kiếm: mở màn đếm chuỗi hạt. Hôm
 * nay đã niệm thì ghi được mấy chuỗi, mấy câu.
 */
export function BeadsCard({ onClick = openBeads }: { onClick?: () => void }) {
  const label = beadsLabel(useBeads());
  return (
    <button type="button" class="reading-card pressable" onClick={onClick}>
      <span class="reading-card__icon">
        <TopicIcon iconKey="prayer-beads" size={30} />
      </span>
      <span class="reading-card__text">
        <span class="t-title-large">Niệm Phật</span>
        <span class="t-body-large reading-card__subtitle">Niệm một câu, chạm một cái, trang đếm từng chuỗi 108 hạt</span>
        {label && <span class="t-label-large reading-card__progress-label">Hôm nay: {label}</span>}
      </span>
      <Icon name="keyboardArrowRight" class="card-arrow" />
    </button>
  );
}

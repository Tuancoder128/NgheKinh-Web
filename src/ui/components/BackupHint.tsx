import { useId } from 'preact/hooks';
import { shareBackup } from '../../app/share';
import { showText } from '../../data/messages';
import {
  backupHintSnoozedAt,
  favoriteChants,
  favorites,
  lastBackupAt,
  practiceLog,
  snoozeBackupHint,
} from '../../data/userData';
import { Icon } from '../Icon';
import './HintCard.css';

/** Nhắc gửi bản sao khi đã lưu chừng này bài (nghe và tụng), hay đã tụng chừng này ngày. */
const MIN_SAVED = 5;
const MIN_PRACTICE_DAYS = 10;
/** Sao lưu, hay bấm "Để sau", thì chừng này ngày sau mới nhắc lại. */
const REMIND_EVERY_MS = 30 * 24 * 60 * 60 * 1000;

const within = (iso: string | null, now: number) => {
  const at = iso ? Date.parse(iso) : Number.NaN;
  return Number.isFinite(at) && now - at < REMIND_EVERY_MS;
};

/**
 * Có nhắc gửi bản sao ở Trang chủ không: bác đã lưu khá nhiều (mất thì tiếc), mà ba mươi ngày nay chưa gửi bản sao,
 * chưa bấm "Để sau".
 */
export function shouldRemindBackup(now: number = Date.now()): boolean {
  const saved = favorites.value.length + favoriteChants.value.length;
  if (saved < MIN_SAVED && Object.keys(practiceLog.value).length < MIN_PRACTICE_DAYS) return false;
  return !within(lastBackupAt.value, now) && !within(backupHintSnoozedAt.value, now);
}

/**
 * Thẻ nhắc gửi bản sao ở Trang chủ (chỉ có ở bản web): bài đã lưu chỉ nằm trong trình duyệt, đổi máy hay xoá dữ liệu
 * trình duyệt là mất. Nút to "Gửi bản sao" mở bảng gửi bản sao cho chính bác; gửi xong thì thẻ tự ẩn, ba mươi ngày sau
 * mới nhắc lại. "Để sau" cũng vậy.
 */
export function BackupHint() {
  const id = useId();
  return (
    <section class="hint-card hint-card--home" aria-labelledby={`${id}-title`}>
      <div class="hint-card__head">
        <span class="hint-card__badge" aria-hidden="true">
          <Icon name="cloudUpload" size={26} />
        </span>
        <h2 id={`${id}-title`} class="t-title-large">
          Giữ lại những bài bác đã lưu
        </h2>
      </div>
      <p class="t-body-large hint-card__text">
        Bác gửi một bản sao cho chính mình, như vào mục “Cloud của tôi” trong Zalo. Đổi máy hay lỡ xoá mất, bác bấm vào
        bản sao là lấy lại được hết.
      </p>
      <div class="hint-card__actions">
        <button type="button" class="filled-button pressable" onClick={() => void shareBackup()}>
          <Icon name="cloudUpload" size={20} />
          <span>Gửi bản sao</span>
        </button>
        <button
          type="button"
          class="text-button pressable"
          onClick={() => {
            snoozeBackupHint();
            showText('Khi cần, bác vào Cài đặt, mục “Sao lưu dữ liệu” để gửi bản sao nhé.', true);
          }}
        >
          Để sau
        </button>
      </div>
    </section>
  );
}

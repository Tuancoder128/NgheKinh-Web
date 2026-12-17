import { inAppBrowser, installWay } from '../../app/install';
import { openInstallHelp } from '../../app/installNudge';
import { Icon } from '../Icon';
import './HintCard.css';

/**
 * Dòng nhắc khi đang mở trang ngay trong Zalo, Facebook, Messenger… (chỉ có ở bản web): ở đầu bài tụng, bài văn khấn và
 * bài nghe được gửi, những chỗ người thân hay gửi đường dẫn tới. [why] nói mở ở đây thì thiệt gì, như "chỗ tụng dở chỉ
 * được nhớ ở đây". Bấm "Xem cách mở bằng trình duyệt" thì bảng nhắc chỉ từng bước (InstallSheet).
 */
export function InAppNotice({ why }: { why: string }) {
  if (installWay.value !== 'inApp') return null;
  const where = inAppBrowser ? `trong ${inAppBrowser}` : 'ngay trong tin nhắn';
  return (
    <div class="in-app-notice" role="note">
      <p class="t-body-large in-app-notice__text">
        <Icon name="openInBrowser" size={24} class="in-app-notice__icon" />
        <span>
          Bác đang mở {where}: {why}
        </span>
      </p>
      {/* data-no-fullscreen: ở màn đọc, chạm nút này thì không vào kín màn hình (sắp phải mở bằng trình duyệt). */}
      <button type="button" class="tonal-button pressable in-app-notice__button" onClick={openInstallHelp} data-no-fullscreen>
        <Icon name="openInBrowser" size={20} />
        <span class="t-title-medium">Xem cách mở bằng trình duyệt</span>
      </button>
    </div>
  );
}

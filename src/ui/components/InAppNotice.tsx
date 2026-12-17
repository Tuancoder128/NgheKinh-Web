import { inAppBrowser, installWay } from '../../app/install';
import { openInstallHelp } from '../../app/installNudge';
import { openingBrowser, openInBrowser, openInBrowserFailed, targetBrowser } from '../../app/openInBrowser';
import { Icon } from '../Icon';
import { Spinner } from './Spinner';
import './HintCard.css';

/**
 * Nút "Mở bằng Chrome" ("Mở bằng Safari" trên iPhone) có hiện không: đang ở trong Zalo, Facebook… trên điện thoại, và
 * bác chưa bấm mà bị chặn.
 */
export function showsOpenInBrowser(): boolean {
  return targetBrowser != null && installWay.value === 'inApp' && !openInBrowserFailed.value;
}

/**
 * Nút "Mở bằng Chrome" (Android) hay "Mở bằng Safari" (iPhone), chỉ có ở bản web: khi đang mở trang trong Zalo,
 * Facebook, Messenger…, chạm một lần là nhờ Zalo mở màn đang xem bằng trình duyệt của máy (src/app/openInBrowser.ts;
 * vừa vào trang thì trang đã tự thử một lần). Không được thì bảng chỉ cách làm tay mở ra, kèm lời báo, và nút thôi hiện.
 * Trình duyệt thật thì không hiện.
 */
export function OpenInBrowserButton() {
  if (!showsOpenInBrowser()) return null;
  const where = inAppBrowser || 'Trang này';
  const opening = openingBrowser.value;
  return (
    // data-no-fullscreen: ở màn đọc, chạm nút này thì không vào kín màn hình (sắp sang trình duyệt).
    <button
      type="button"
      class="filled-button pressable open-in-browser"
      data-no-fullscreen
      aria-busy={opening}
      onClick={() =>
        openInBrowser(() =>
          openInstallHelp(`${where} chưa cho mở thẳng ${targetBrowser}. Bác làm theo các bước dưới đây nhé.`),
        )
      }
    >
      <span class="hint-card__add-icon" aria-hidden="true">
        {opening ? <Spinner size={22} stroke={2.5} color="currentColor" /> : <Icon name="openInBrowser" size={22} />}
      </span>
      <span>{opening ? `Đang mở ${targetBrowser}…` : `Mở bằng ${targetBrowser}`}</span>
    </button>
  );
}

/**
 * Dòng nhắc khi đang mở trang ngay trong Zalo, Facebook, Messenger… (chỉ có ở bản web): ở đầu bài tụng, bài văn khấn và
 * bài nghe được gửi, những chỗ người thân hay gửi đường dẫn tới. [why] nói mở ở đây thì thiệt gì, như "chỗ tụng dở chỉ
 * được nhớ ở đây". Có nút "Mở bằng Chrome" ("Mở bằng Safari"); "Xem cách mở bằng trình duyệt" thì bảng nhắc chỉ từng
 * bước (InstallSheet).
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
      <OpenInBrowserButton />
      {/* data-no-fullscreen: ở màn đọc, chạm nút này thì không vào kín màn hình (sắp phải mở bằng trình duyệt). */}
      <button
        type="button"
        class="tonal-button pressable in-app-notice__button"
        onClick={() => openInstallHelp()}
        data-no-fullscreen
      >
        <Icon name="openInBrowser" size={20} />
        <span class="t-title-medium">Xem cách mở bằng trình duyệt</span>
      </button>
    </div>
  );
}

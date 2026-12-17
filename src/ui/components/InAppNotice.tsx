import { inAppBrowser, installWay } from '../../app/install';
import { openInstallHelp } from '../../app/installNudge';
import { canOpenInChrome, openInChrome, openInChromeFailed } from '../../app/openInBrowser';
import { Icon } from '../Icon';
import './HintCard.css';

/** Nút "Mở bằng Chrome" có hiện không: đang ở trong Zalo, Facebook… trên Android, và chưa thử mà bị Zalo chặn. */
export function showsOpenInChrome(): boolean {
  return canOpenInChrome && installWay.value === 'inApp' && !openInChromeFailed.value;
}

/**
 * Nút "Mở bằng Chrome" (chỉ có ở bản web): khi đang mở trang trong Zalo, Facebook, Messenger… trên Android, chạm một lần
 * là nhờ Zalo mở màn đang xem bằng Chrome (src/app/openInBrowser.ts). Zalo không cho thì bảng chỉ cách làm tay mở ra,
 * kèm lời báo, và nút thôi hiện. iPhone, trình duyệt thật thì không hiện.
 */
export function OpenInChromeButton() {
  if (!showsOpenInChrome()) return null;
  const where = inAppBrowser || 'Trang này';
  return (
    // data-no-fullscreen: ở màn đọc, chạm nút này thì không vào kín màn hình (sắp sang Chrome).
    <button
      type="button"
      class="filled-button pressable open-in-chrome"
      data-no-fullscreen
      onClick={() =>
        openInChrome(() => openInstallHelp(`${where} chưa cho mở thẳng Chrome. Bác làm theo các bước dưới đây nhé.`))
      }
    >
      <Icon name="openInBrowser" size={22} />
      <span>Mở bằng Chrome</span>
    </button>
  );
}

/**
 * Dòng nhắc khi đang mở trang ngay trong Zalo, Facebook, Messenger… (chỉ có ở bản web): ở đầu bài tụng, bài văn khấn và
 * bài nghe được gửi, những chỗ người thân hay gửi đường dẫn tới. [why] nói mở ở đây thì thiệt gì, như "chỗ tụng dở chỉ
 * được nhớ ở đây". Trên Android có nút "Mở bằng Chrome"; "Xem cách mở bằng trình duyệt" thì bảng nhắc chỉ từng bước
 * (InstallSheet).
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
      <OpenInChromeButton />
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

import { inAppBrowser, installWay, isIos } from '../../app/install';
import { openInstallHelp } from '../../app/installNudge';
import {
  canOpenInBrowser,
  openingBrowser,
  openInBrowser,
  openInBrowserFailed,
  safariLink,
  targetBrowser,
} from '../../app/openInBrowser';
import { Icon } from '../Icon';
import { Spinner } from './Spinner';
import './HintCard.css';

/**
 * Nút "Mở bằng Chrome" ("Mở bằng Safari" trên iPhone) có hiện không: đang ở trong Zalo, Facebook… trên điện thoại, nơi
 * đó có cách cho sang trình duyệt, và bác chưa bấm mà bị chặn.
 */
export function showsOpenInBrowser(): boolean {
  return canOpenInBrowser && installWay.value === 'inApp' && !openInBrowserFailed.value;
}

/**
 * Nút "Mở bằng Chrome" (Android) hay "Mở bằng Safari" (iPhone), chỉ có ở bản web: khi đang mở trang trong Zalo,
 * Facebook, Messenger…, chạm một lần là nhờ Zalo mở màn đang xem bằng trình duyệt của máy (src/app/openInBrowser.ts;
 * vừa vào trang thì trang đã tự thử một lần). Không được thì bảng chỉ cách làm tay mở ra, kèm lời báo, và nút thôi hiện.
 * Trình duyệt thật thì không hiện. [add]: nút nằm ở chỗ chỉ cách thêm vào màn hình chính, nên trên iPhone sang Safari
 * là mở luôn các bước làm tiếp.
 */
export function OpenInBrowserButton({ add = false }: { add?: boolean }) {
  if (!showsOpenInBrowser()) return null;
  const where = inAppBrowser || 'Trang này';
  const opening = openingBrowser.value;
  if (targetBrowser === 'Safari') {
    // iPhone: một đường dẫn thật, vì có nơi chỉ cho sang Safari khi chính bác chạm vào đường dẫn.
    return (
      <a
        class="filled-button pressable open-in-browser"
        href={safariLink(add)}
        aria-busy={opening}
        onClick={(event) => {
          // Đang mở (bác bấm hai lần liền, hay trang vừa tự thử): để yên.
          if (openingBrowser.peek()) {
            event.preventDefault();
            return;
          }
          // Màn đang xem có thể đã đổi từ lúc vẽ nút.
          event.currentTarget.href = safariLink(add);
          openInBrowser(() => openInstallHelp('Safari chưa mở ra thì bác làm theo các bước dưới đây nhé.'));
        }}
      >
        <ButtonFace opening={opening} />
      </a>
    );
  }
  return (
    <button
      type="button"
      class="filled-button pressable open-in-browser"
      aria-busy={opening}
      onClick={() =>
        openInBrowser(() =>
          openInstallHelp(`${where} chưa cho mở thẳng ${targetBrowser}. Bác làm theo các bước dưới đây nhé.`),
        )
      }
    >
      <ButtonFace opening={opening} />
    </button>
  );
}

function ButtonFace({ opening }: { opening: boolean }) {
  return (
    <>
      <span class="hint-card__add-icon" aria-hidden="true">
        {opening ? <Spinner size={22} stroke={2.5} color="currentColor" /> : <Icon name="openInBrowser" size={22} />}
      </span>
      <span>{opening ? `Đang mở ${targetBrowser}…` : `Mở bằng ${targetBrowser}`}</span>
    </>
  );
}

/** Nút "Xem cách mở bằng trình duyệt" ("… bằng Safari" trên iPhone): mở bảng chỉ từng bước (InstallSheet). */
export function OpenStepsButton() {
  return (
    <button type="button" class="tonal-button pressable in-app-notice__button" onClick={() => openInstallHelp()}>
      <Icon name="openInBrowser" size={20} />
      <span class="t-title-medium">Xem cách mở bằng {isIos ? 'Safari' : 'trình duyệt'}</span>
    </button>
  );
}

/**
 * Dòng nhắc khi đang mở trang ngay trong Zalo, Facebook, Messenger… (chỉ có ở bản web): ở đầu bài tụng, bài văn khấn và
 * bài nghe được gửi, những chỗ người thân hay gửi đường dẫn tới. [why] nói mở ở đây thì thiệt gì, như "chỗ tụng dở chỉ
 * được nhớ ở đây". Có nút "Mở bằng Chrome" ("Mở bằng Safari") và "Xem cách mở bằng trình duyệt".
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
      <OpenStepsButton />
    </div>
  );
}

import { useState } from 'preact/hooks';
import { addToHomeScreen, ASK_FAILED_NOTE, askingToInstall, installAskFailed, installReadyAgain } from '../../app/install';
import { installFabShown, openInstallHelp } from '../../app/installNudge';
import { showInstallFabHidden } from '../../data/messages';
import { hideInstallFab } from '../../data/userData';
import { Icon } from '../Icon';
import { Spinner } from './Spinner';
import './InstallFab.css';

/** Nút chưa hiện lần nào từ lúc mở trang: lần hiện đầu tiên thì trượt lên, rời màn đọc quay lại thì đứng yên. */
let firstShow = true;

/**
 * Nút nổi "Thêm Nghe Kinh vào màn hình chính", ngay trên thanh phát nhỏ và thanh điều hướng (chỉ có ở bản web): hiện
 * ngay từ lần đầu bác mở trang bằng trình duyệt trên điện thoại, màu vàng nổi bật cho dễ thấy, tới khi bác thêm xong
 * (src/app/installNudge.ts). Chạm vào là hiện ngay hộp hỏi "Cài đặt" của trình duyệt; trình duyệt chưa sẵn sàng (lần
 * đầu mở bằng Chrome) thì chờ tới khi sẵn sàng, có vòng xoay, không chỉ từng bước. iPhone, hay chờ hết cỡ mà trình duyệt
 * vẫn không cho, thì mở bảng chỉ từng bước (InstallSheet). Dấu ✕ ẩn nút 14 ngày, kèm nút "Hiện lại" ở thông báo phòng
 * khi chạm nhầm.
 */
export function InstallFab() {
  const shown = installFabShown();
  const asking = askingToInstall.value;
  // Đang chờ trình duyệt sẵn sàng (lần đầu mở bằng Chrome có khi tới nửa phút), hay đã sẵn sàng sau khi chờ.
  const detail = asking
    ? 'Đang chuẩn bị, bác chờ chút (có khi nửa phút)…'
    : installReadyAgain.value
      ? 'Xong rồi, bác chạm vào đây để thêm'
      : 'Lần sau chạm một lần là mở';
  const [enter] = useState(() => {
    const enter = firstShow && shown;
    if (shown) firstShow = false;
    return enter;
  });
  if (!shown) return null;
  const add = async () => {
    const result = await addToHomeScreen();
    if (result === 'notAllowed') openInstallHelp(installAskFailed.peek() ? ASK_FAILED_NOTE : null);
  };
  const hide = () => {
    hideInstallFab();
    showInstallFabHidden();
    // Nút vừa biến mất: tiêu điểm về tên màn đang xem, phím Tab đi tiếp từ đầu màn.
    const title = document.querySelector<HTMLElement>('.screen:not([hidden]) h1');
    if (title) {
      if (!title.hasAttribute('tabindex')) title.tabIndex = -1;
      title.focus({ preventScroll: true });
    }
  };
  return (
    <div class={enter ? 'install-fab install-fab--enter' : 'install-fab'}>
      <button type="button" class="install-fab__main pressable" onClick={add} aria-busy={asking}>
        <span class="install-fab__icon" aria-hidden="true">
          {asking ? (
            <Spinner size={28} stroke={3} color="currentColor" />
          ) : (
            <Icon name="addToHomeScreen" size={28} />
          )}
        </span>
        <span class="install-fab__text">
          <span class="install-fab__title">Thêm Nghe Kinh vào màn hình chính</span>
          <span class="install-fab__detail">{detail}</span>
        </span>
      </button>
      <button
        type="button"
        class="install-fab__close pressable"
        aria-label="Ẩn nút thêm vào màn hình chính"
        onClick={hide}
      >
        <Icon name="close" size={24} />
      </button>
    </div>
  );
}

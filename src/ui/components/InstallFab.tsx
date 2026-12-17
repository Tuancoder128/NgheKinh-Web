import { useState } from 'preact/hooks';
import { installWay, promptInstall } from '../../app/install';
import { installFabShown, openInstallHelp } from '../../app/installNudge';
import { showInstallFabHidden } from '../../data/messages';
import { hideInstallFab } from '../../data/userData';
import { Icon } from '../Icon';
import './InstallFab.css';

/** Nút chưa hiện lần nào từ lúc mở trang: lần hiện đầu tiên thì trượt lên, rời màn đọc quay lại thì đứng yên. */
let firstShow = true;

/**
 * Nút nổi "Thêm Nghe Kinh vào màn hình chính", ngay trên thanh phát nhỏ và thanh điều hướng (chỉ có ở bản web): hiện
 * ngay từ lần đầu bác mở trang bằng trình duyệt trên điện thoại, màu vàng nổi bật cho dễ thấy, tới khi bác thêm xong
 * (src/app/installNudge.ts). Trình duyệt cho trang tự hỏi thì chạm vào là hiện hộp hỏi của trình duyệt; iPhone hay
 * trình duyệt chưa cho tự hỏi thì mở bảng chỉ từng bước (InstallSheet). Dấu ✕ ẩn nút 14 ngày, kèm nút "Hiện lại" ở
 * thông báo phòng khi chạm nhầm.
 */
export function InstallFab() {
  const shown = installFabShown();
  const [enter] = useState(() => {
    const enter = firstShow && shown;
    if (shown) firstShow = false;
    return enter;
  });
  if (!shown) return null;
  const add = () => {
    if (installWay.peek() === 'prompt') void promptInstall();
    else openInstallHelp();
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
      <button type="button" class="install-fab__main pressable" onClick={add}>
        <span class="install-fab__icon" aria-hidden="true">
          <Icon name="addToHomeScreen" size={28} />
        </span>
        <span class="install-fab__text">
          <span class="install-fab__title">Thêm Nghe Kinh vào màn hình chính</span>
          <span class="install-fab__detail">Lần sau chạm một lần là mở</span>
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

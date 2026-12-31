import { useState } from 'preact/hooks';
import { focusCurrentTitle } from '../../app/focusTitle';
import { addViaChrome, installWay, promptInstall } from '../../app/install';
import { installFabShown, openInstallHelp } from '../../app/installNudge';
import { openInChromeToAdd } from '../../app/openInBrowser';
import { showInstallFabHidden } from '../../data/messages';
import { hideInstallFab } from '../../data/userData';
import { useIgnoreDoubleTap } from '../hooks';
import { Icon } from '../Icon';
import './InstallFab.css';

/**
 * Nút chưa hiện lần nào từ lúc mở trang: lần hiện đầu tiên (có khi chừng nửa phút sau, khi Chrome sẵn sàng) thì trượt
 * lên cho bác để ý; rời màn đọc quay lại thì đứng yên.
 */
let firstShow = true;

/**
 * Nút nổi "Thêm Nghe Kinh vào màn hình chính", ngay trên thanh phát nhỏ và thanh điều hướng (chỉ có ở bản web), màu
 * vàng nổi bật cho dễ thấy, tới khi bác thêm xong (src/app/installNudge.ts). Chạm vào là hộp hỏi "Cài đặt" của trình
 * duyệt hiện ngay, không phải chờ, không chỉ từng bước: trên Android nút chỉ hiện khi trình duyệt đã sẵn sàng (Chrome
 * lần đầu mở trang thì chừng nửa phút sau, khi bác đã chạm vào trang). Trình duyệt Android không hiện được hộp hỏi
 * (trình duyệt của Xiaomi, Firefox…) thì nút mời mở bằng Chrome để thêm. iPhone không cho trang tự thêm: chạm là bảng
 * các bước tự làm (InstallSheet), và nút chờ bác kéo trang hay mở màn khác mới hiện. Dấu ✕ ẩn nút 14 ngày, kèm nút
 * "Hiện lại" ở thông báo phòng khi chạm nhầm.
 */
export function InstallFab() {
  return installFabShown() ? <InstallFabBar /> : null;
}

/** Nút nổi đang hiện: dựng mỗi lần nút hiện ra, nên biết được đây có phải lần hiện đầu tiên không. */
function InstallFabBar() {
  const viaChrome = installWay.value === 'android' && addViaChrome.value;
  const [enter] = useState(() => {
    const enter = firstShow;
    firstShow = false;
    return enter;
  });
  // Nút hiện ra giữa lúc bác đang kéo, đang chạm chỗ khác.
  const ignoreDoubleTap = useIgnoreDoubleTap(true);
  // Gọi ngay trong lúc chạm: trình duyệt chỉ cho mở hộp hỏi (hay mở Chrome) ngay sau lần chạm.
  const add = () => {
    const now = installWay.peek();
    if (now === 'prompt') void promptInstall();
    else if (now === 'android') openInChromeToAdd();
    else openInstallHelp();
  };
  const hide = () => {
    hideInstallFab();
    showInstallFabHidden();
    // Nút vừa biến mất: tiêu điểm về tên màn đang xem, phím Tab đi tiếp từ đầu màn.
    focusCurrentTitle();
  };
  return (
    <div class={enter ? 'install-fab install-fab--enter' : 'install-fab'} onClickCapture={ignoreDoubleTap}>
      <button type="button" class="install-fab__main pressable" onClick={add}>
        <span class="install-fab__icon" aria-hidden="true">
          <Icon name={viaChrome ? 'openInBrowser' : 'addToHomeScreen'} size={28} />
        </span>
        <span class="install-fab__text">
          <span class="install-fab__title">Thêm Nghe Kinh vào màn hình chính</span>
          <span class="install-fab__detail">{viaChrome ? 'Mở bằng Chrome để thêm' : 'Lần sau chạm một lần là mở'}</span>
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

import { useEffect } from 'preact/hooks';
import { canAskToInstall, inAppBrowser, installWay, type InstallWay, promptInstall } from '../../app/install';
import { INSTALL_SHEET, installNudge, type InstallNudge } from '../../app/installNudge';
import { useOverlay } from '../hooks';
import { Icon } from '../Icon';
import { OpenInBrowserButton } from './InAppNotice';
import { installCopy, InstallSteps, ZALO_SETTING_TIP } from './InstallCard';
import { Sheet, SheetHeader } from './Sheet';
import './HintCard.css';

/**
 * Tên và lời của bảng theo lý do bảng hiện. iPhone thì nói chung chung: mở từ biểu tượng trên iPhone có thể là một kho
 * riêng, chưa chắc thấy chỗ tụng dở bên Safari.
 */
function sheetCopy(way: InstallWay, nudge: InstallNudge | null): { title: string; text: string } {
  const copy = installCopy(way);
  if (way === 'inApp' || way === 'ios' || nudge == null || nudge.reason === 'help') return copy;
  if (nudge.reason === 'chant') {
    return {
      title: 'Để lần sau chạm một lần là tụng tiếp',
      text:
        'Bác thêm Nghe Kinh vào màn hình chính nhé: lần sau chạm vào biểu tượng là mở, bấm “Tụng tiếp” là tụng tiếp ' +
        'đúng chỗ này, không phải tìm lại đường dẫn.',
    };
  }
  return {
    title: 'Để lần sau mở lại bài đã lưu cho nhanh',
    text:
      'Bác thêm Nghe Kinh vào màn hình chính nhé: lần sau chạm vào biểu tượng là mở, bài đã lưu nằm ở tab Của tôi, ' +
      'không phải tìm lại đường dẫn.',
  };
}

/**
 * Bảng nhắc thêm Nghe Kinh vào màn hình chính (chỉ có ở bản web), hiện đúng lúc bác cần (src/app/installNudge.ts): vừa
 * rời bài đang tụng dở (trên đầu báo đã nhớ chỗ tụng tới đâu), vừa lưu một bài. Trình duyệt đã sẵn sàng thì một nút to:
 * bấm là hộp hỏi "Cài đặt" của trình duyệt hiện ngay (Android chưa sẵn sàng thì bảng không mở); iPhone thì chỉ từng
 * bước, vì Apple không cho trang tự thêm. Đang mở trong Zalo, Facebook… thì nút "Mở bằng Chrome" và cách mở bằng trình
 * duyệt (Zalo: kèm chỗ chọn để Zalo luôn mở bằng trình duyệt); bảng này cũng mở khi bác bấm "Xem cách mở bằng trình
 * duyệt", hay nút vàng trên iPhone. Thêm xong thì bảng tự đóng.
 */
export function InstallSheet() {
  const overlay = useOverlay(INSTALL_SHEET);
  const nudge = installNudge.value;
  const way = installWay.value;
  const ask = canAskToInstall();
  const { title, text } = sheetCopy(way, nudge);
  const { steps } = installCopy(way);
  const done = way === 'installed' || way === 'none';
  useEffect(() => {
    if (overlay.open && done) overlay.hide();
  }, [overlay.open, done]);
  // Gọi ngay trong lúc chạm (trình duyệt chỉ cho mở hộp hỏi ngay sau lần chạm); hộp hỏi hiện lên trên, bảng đóng lại.
  const add = () => {
    void promptInstall();
    overlay.hide();
  };
  return (
    <Sheet open={overlay.open && nudge != null && !done} onClose={overlay.hide} label={title}>
      <SheetHeader title={title} subtitle={nudge?.note ?? null} onClose={overlay.hide} />
      <div class="sheet-body hint-card install-sheet">
        <p class="t-body-large install-sheet__text">{text}</p>
        {/* Đang ở trong Zalo, Facebook…: chạm một lần là mở bằng Chrome (iPhone: Safari), không phải làm theo các bước. */}
        <OpenInBrowserButton />
        {!ask && <InstallSteps steps={steps} />}
        {way === 'inApp' && inAppBrowser === 'Zalo' && <p class="t-body-large hint-card__tip">{ZALO_SETTING_TIP}</p>}
        {ask && (
          // data-no-fullscreen: ở màn đọc, chạm nút này thì không vào kín màn hình, để hộp hỏi của trình duyệt hiện.
          <button type="button" class="filled-button pressable install-sheet__add" data-no-fullscreen onClick={add}>
            <span class="hint-card__add-icon" aria-hidden="true">
              <Icon name="addToHomeScreen" size={22} />
            </span>
            <span>Thêm vào màn hình chính</span>
          </button>
        )}
      </div>
    </Sheet>
  );
}

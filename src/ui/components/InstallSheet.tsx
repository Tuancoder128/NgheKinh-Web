import { useEffect } from 'preact/hooks';
import { installWay, promptInstall, type InstallWay } from '../../app/install';
import { INSTALL_SHEET, installNudge, type InstallNudge } from '../../app/installNudge';
import { useOverlay } from '../hooks';
import { Icon } from '../Icon';
import { installCopy, InstallSteps } from './InstallCard';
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
 * rời bài đang tụng dở (trên đầu báo đã nhớ chỗ tụng tới đâu), vừa lưu một bài. Trình duyệt cho trang tự hỏi thì một
 * nút to; không thì chỉ từng bước. Đang mở trong Zalo, Facebook… thì chỉ cách mở bằng trình duyệt trước; bảng này cũng
 * mở khi bác bấm "Xem cách mở bằng trình duyệt". Thêm xong thì bảng tự đóng.
 */
export function InstallSheet() {
  const overlay = useOverlay(INSTALL_SHEET);
  const nudge = installNudge.value;
  const way = installWay.value;
  const { title, text } = sheetCopy(way, nudge);
  const { steps } = installCopy(way);
  const done = way === 'installed' || way === 'none';
  useEffect(() => {
    if (overlay.open && done) overlay.hide();
  }, [overlay.open, done]);
  return (
    <Sheet open={overlay.open && nudge != null && !done} onClose={overlay.hide} label={title}>
      <SheetHeader title={title} subtitle={nudge?.note ?? null} onClose={overlay.hide} />
      <div class="sheet-body hint-card install-sheet">
        <p class="t-body-large install-sheet__text">{text}</p>
        <InstallSteps steps={steps} />
        {way === 'prompt' && (
          <button
            type="button"
            class="filled-button pressable install-sheet__add"
            onClick={() => {
              // Hộp hỏi của trình duyệt phải mở ngay trong lúc bấm; rồi mới đóng bảng.
              void promptInstall();
              overlay.hide();
            }}
          >
            <Icon name="addToHomeScreen" size={22} />
            <span>Thêm vào màn hình chính</span>
          </button>
        )}
      </div>
    </Sheet>
  );
}

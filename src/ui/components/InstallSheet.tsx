import { useEffect } from 'preact/hooks';
import {
  addButtonLabel,
  addToHomeScreen,
  ASK_FAILED_NOTE,
  askingToInstall,
  canAskToInstall,
  inAppBrowser,
  installWay,
  type InstallWay,
  WAITING_NOTE,
} from '../../app/install';
import { INSTALL_SHEET, installNudge, type InstallNudge } from '../../app/installNudge';
import { useOverlay } from '../hooks';
import { Icon } from '../Icon';
import { OpenInBrowserButton } from './InAppNotice';
import { installCopy, InstallSteps, ZALO_SETTING_TIP } from './InstallCard';
import { Sheet, SheetHeader } from './Sheet';
import { Spinner } from './Spinner';
import './HintCard.css';

/** Lời khi một nút là thêm được: nói trước rằng hộp hỏi "Cài đặt" của trình duyệt sẽ hiện ra. */
const ASK_TEXT = 'Bác bấm nút “Thêm vào màn hình chính” dưới đây, rồi bấm “Cài đặt” trong hộp hỏi hiện ra.';

/**
 * Tên và lời của bảng theo lý do bảng hiện, và theo việc một nút có thêm được không ([ask]). iPhone thì nói chung
 * chung: mở từ biểu tượng trên iPhone có thể là một kho riêng, chưa chắc thấy chỗ tụng dở bên Safari.
 */
function sheetCopy(way: InstallWay, nudge: InstallNudge | null, ask: boolean): { title: string; text: string } {
  const copy = installCopy(way);
  if (way === 'inApp' || way === 'ios' || nudge == null || nudge.reason === 'help') return copy;
  if (nudge.reason === 'switched') {
    return {
      title: copy.title,
      text: ask
        ? `${ASK_TEXT} Lần sau chạm vào biểu tượng Nghe Kinh là mở, không phải tìm lại đường dẫn trong tin nhắn.`
        : copy.text,
    };
  }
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
 * rời bài đang tụng dở (trên đầu báo đã nhớ chỗ tụng tới đâu), vừa lưu một bài, vừa chuyển từ Zalo, Facebook… sang
 * trình duyệt (tự chuyển, hay nút "Mở bằng Chrome"). Trình duyệt cho trang tự hỏi (hay có thể cho, chỉ chưa báo) thì
 * một nút to: bấm là hiện hộp hỏi "Cài đặt" của trình duyệt, chưa sẵn sàng thì nút quay vòng chờ; iPhone, hay chờ hết cỡ
 * mà trình duyệt vẫn không cho, thì chỉ từng bước. Đang mở trong Zalo, Facebook… thì chỉ cách mở bằng trình duyệt trước
 * (Zalo: kèm mẹo chọn mở bằng trình duyệt cho lần sau); bảng này cũng mở khi bác bấm "Xem cách mở bằng trình duyệt".
 * Thêm xong thì bảng tự đóng.
 */
export function InstallSheet() {
  const overlay = useOverlay(INSTALL_SHEET);
  const nudge = installNudge.value;
  const way = installWay.value;
  const ask = canAskToInstall();
  const asking = askingToInstall.value;
  const { title, text } = sheetCopy(way, nudge, ask);
  const { steps } = installCopy(way);
  const done = way === 'installed' || way === 'none';
  useEffect(() => {
    if (overlay.open && done) overlay.hide();
  }, [overlay.open, done]);
  const add = async () => {
    const result = await addToHomeScreen();
    if (result === 'asked') {
      overlay.hide();
    } else if (result === 'notAllowed') {
      // Chờ hết cỡ mà trình duyệt vẫn không cho: bảng ở lại, hiện các bước tự làm, trên đầu báo vì sao.
      const current = installNudge.peek();
      if (current) installNudge.value = { ...current, note: ASK_FAILED_NOTE };
    }
    // ready: bảng ở lại, nút đã đổi thành "Xong rồi, bác bấm vào đây để thêm".
  };
  // Trình duyệt đã cho trang tự hỏi (báo muộn) thì lời "chưa cho" trên đầu bảng không còn đúng.
  const note = ask && nudge?.note === ASK_FAILED_NOTE ? null : (nudge?.note ?? null);
  return (
    <Sheet open={overlay.open && nudge != null && !done} onClose={overlay.hide} label={title}>
      <SheetHeader title={title} subtitle={note} onClose={overlay.hide} />
      <div class="sheet-body hint-card install-sheet">
        <p class="t-body-large install-sheet__text">{text}</p>
        {/* Đang ở trong Zalo, Facebook…: chạm một lần là mở bằng Chrome (iPhone: Safari), không phải làm theo các bước. */}
        <OpenInBrowserButton />
        {!ask && <InstallSteps steps={steps} />}
        {way === 'inApp' && inAppBrowser === 'Zalo' && <p class="t-body-large hint-card__tip">{ZALO_SETTING_TIP}</p>}
        {ask && (
          // data-no-fullscreen: ở màn đọc, chạm nút này thì không vào kín màn hình, để hộp hỏi của trình duyệt hiện.
          <button
            type="button"
            class="filled-button pressable install-sheet__add"
            aria-busy={asking}
            data-no-fullscreen
            onClick={add}
          >
            <span class="hint-card__add-icon" aria-hidden="true">
              {asking ? (
                <Spinner size={22} stroke={2.5} color="currentColor" />
              ) : (
                <Icon name="addToHomeScreen" size={22} />
              )}
            </span>
            <span>{addButtonLabel()}</span>
          </button>
        )}
        {ask && asking && (
          <p class="t-body-large hint-card__waiting" role="status">
            {WAITING_NOTE}
          </p>
        )}
      </div>
    </Sheet>
  );
}

import { useEffect, useState } from 'preact/hooks';
import {
  canAskToInstall,
  inAppBrowser,
  installWay,
  type InstallWay,
  isIos,
  promptInstall,
} from '../../app/install';
import { INSTALL_SHEET, installNudge, type InstallNudge } from '../../app/installNudge';
import { addressToCopy } from '../../app/openInBrowser';
import { showText } from '../../data/messages';
import { useOverlay } from '../hooks';
import { Icon } from '../Icon';
import { OpenInBrowserButton, showsOpenInBrowser } from './InAppNotice';
import { installCopy, InstallSteps, ZALO_SETTING_TIP } from './InstallCard';
import { Sheet, SheetHeader } from './Sheet';
import './HintCard.css';

/**
 * Trong Messenger cũng có chỗ chọn như Zalo (ZALO_SETTING_TIP): FPT Shop, đọc ngày 30/12/2026. Messenger đổi trình đơn
 * thì sửa lời này.
 */
const MESSENGER_SETTING_TIP =
  'Để từ nay Messenger luôn mở đường dẫn bằng trình duyệt: trong Messenger bấm Menu → Cài đặt → “Ảnh và file phương ' +
  'tiện”, rồi bật “Mở liên kết bằng trình duyệt bên ngoài”.';

/** iPhone: bác bấm nút của Safari là bảng của Safari che mất các bước. */
const READ_FIRST = 'Bấm nút đầu tiên thì bảng này bị che, nên bác đọc hết các bước rồi hãy làm nhé.';

/**
 * Tên và lời của bảng theo lý do bảng hiện. iPhone thì nói chung chung: mở từ biểu tượng trên iPhone có thể là một kho
 * riêng, chưa chắc thấy bài đã lưu bên Safari; và nói ngắn, cho các bước hiện đủ trên một màn hình.
 */
function sheetCopy(way: InstallWay, nudge: InstallNudge | null): { title: string; text: string } {
  const copy = installCopy(way);
  if (way === 'ios') {
    return { title: copy.title, text: nudge?.reason === 'saved' ? `${copy.text} ${READ_FIRST}` : READ_FIRST };
  }
  if (way === 'inApp') {
    if (!isIos) return copy;
    return { title: copy.title, text: 'Phải mở bằng Safari thì mới thêm được Nghe Kinh vào màn hình chính.' };
  }
  if (nudge?.reason !== 'saved') return copy;
  return {
    title: 'Để lần sau mở lại bài đã lưu cho nhanh',
    text:
      'Bác thêm Nghe Kinh vào màn hình chính nhé: lần sau chạm vào biểu tượng là mở, bài đã lưu nằm ở tab Của tôi, ' +
      'không phải tìm lại đường dẫn.',
  };
}

/**
 * Bảng nhắc thêm Nghe Kinh vào màn hình chính (chỉ có ở bản web), hiện lúc bác vừa lưu một bài
 * (src/app/installNudge.ts). Trình duyệt đã sẵn sàng thì một nút to: bấm là hộp hỏi "Cài đặt" của trình duyệt hiện ngay
 * (Android chưa sẵn sàng thì bảng không mở); iPhone thì chỉ từng bước, vì Apple không cho trang tự thêm. Đang mở trong
 * Zalo, Facebook… thì nút "Mở bằng Chrome" và cách mở bằng trình duyệt (Zalo: kèm chỗ chọn để Zalo luôn mở bằng trình
 * duyệt; iPhone: Messenger cũng vậy, cuối bảng còn nút chép đường dẫn); bảng này cũng mở khi bác bấm "Xem cách mở bằng
 * trình duyệt", hay nút vàng trên iPhone. Thêm xong thì bảng tự đóng.
 */
export function InstallSheet() {
  const overlay = useOverlay(INSTALL_SHEET);
  const nudge = installNudge.value;
  const way = installWay.value;
  const ask = canAskToInstall();
  const { title, text } = sheetCopy(way, nudge);
  const { steps } = installCopy(way);
  const leaving = isIos && way === 'inApp';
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
      {/* iPhone: trong bảng chỉ có chữ, không có nút nào cho bàn phím dừng; chữ to thì phải cuộn, nên dừng ở bảng. */}
      <div class="sheet-body hint-card install-sheet" tabIndex={way === 'ios' ? 0 : undefined}>
        <p class="t-body-large install-sheet__text">{text}</p>
        {/* Đang ở trong Zalo, Facebook…: chạm một lần là mở bằng Chrome (iPhone: Safari), không phải làm theo các bước. */}
        <OpenInBrowserButton add />
        {leaving && showsOpenInBrowser() && (
          <p class="t-body-large hint-card__tip">Bấm nút trên mà Safari không mở ra thì bác làm theo các bước này:</p>
        )}
        {!ask && <InstallSteps steps={steps} />}
        {way === 'inApp' && inAppBrowser === 'Zalo' && <p class="t-body-large hint-card__tip">{ZALO_SETTING_TIP}</p>}
        {leaving && inAppBrowser === 'Messenger' && (
          <p class="t-body-large hint-card__tip">{MESSENGER_SETTING_TIP}</p>
        )}
        {leaving && <CopyAddress />}
        {ask && (
          <button type="button" class="filled-button pressable install-sheet__add" onClick={add}>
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

/**
 * Chép [text] bằng lệnh cũ của trình duyệt, ngay trong lúc chạm; false khi không chép được. Messenger, Facebook trên
 * iPhone không cho dùng navigator.clipboard, lệnh cũ này thì chạy (đã có người thử trên iPhone thật, nguồn trong
 * README, mục "iPhone: chỉ đúng nút của từng nơi"). Lệnh cũ chỉ chép được chữ đang chọn, nên phải có một ô chữ, bác
 * không thấy.
 */
function copyInTap(text: string): boolean {
  const button = document.activeElement;
  const field = document.createElement('textarea');
  field.value = text;
  field.readOnly = true; // không bật bàn phím
  field.setAttribute('aria-hidden', 'true');
  field.className = 'copy-field';
  document.body.append(field);
  field.focus({ preventScroll: true });
  field.select();
  field.setSelectionRange(0, text.length);
  let done = false;
  try {
    done = document.execCommand('copy');
  } catch {
    // Trình duyệt bỏ hẳn lệnh cũ: còn cách mới.
  }
  field.remove();
  if (button instanceof HTMLElement) button.focus({ preventScroll: true });
  return done;
}

/**
 * iPhone, đường cuối khi trong Zalo, Messenger… không tìm ra chỗ mở bằng Safari: chép đường dẫn, bác tự mở Safari rồi
 * dán vào. Ở đâu cũng làm được; mở ra là có luôn các bước làm tiếp.
 */
function CopyAddress() {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    const address = addressToCopy();
    try {
      if (!copyInTap(address)) await navigator.clipboard.writeText(address);
      setCopied(true);
    } catch {
      setCopied(false);
      showText(`Chưa chép được. Bác mở Safari rồi gõ địa chỉ này nhé: ${address.split('/s/mo.html')[0]}`, true);
    }
  };
  return (
    <>
      <p class="t-body-large hint-card__tip">
        Vẫn chưa được thì bác bấm nút này để chép đường dẫn, mở Safari (hình la bàn), giữ ngón tay ở ô địa chỉ, rồi bấm
        “Dán và đi”.
      </p>
      <button type="button" class="tonal-button pressable install-sheet__copy" onClick={() => void copy()}>
        <Icon name={copied ? 'check' : 'link'} size={20} />
        <span class="t-title-medium" role="status">
          {copied ? 'Đã chép, bác mở Safari nhé' : 'Chép đường dẫn'}
        </span>
      </button>
    </>
  );
}

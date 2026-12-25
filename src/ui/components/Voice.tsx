import { useState } from 'preact/hooks';
import { Icon } from '../Icon';
import { speechDebug, speechLog } from '../speech';
import './Voice.css';

// Phần chung của hai bảng nghe giọng nói: ô tìm kiếm (SearchScreen.tsx) và người khấn (PrayerFieldSheet.tsx).

/** iPhone: micro của bàn phím vẫn nghe được khi micro của trang không nghe (speechIphone.ts). */
export function KeyboardMicButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" class="outlined-button pressable keyboard-mic" onClick={onClick}>
      <Icon name="keyboard" />
      <span class="t-title-medium">Nói bằng micro của bàn phím</span>
    </button>
  );
}

/** Nhật ký nghe giọng nói, chỉ hiện khi đang chẩn đoán (speechDebug), để chép hay chụp gửi. */
export function SpeechLog() {
  const [copied, setCopied] = useState(false);
  if (!speechDebug.value) return null;
  const text = speechLog.value.join('\n');
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      // Không chép được thì chụp màn hình.
    }
  };
  return (
    <>
      <button type="button" class="outlined-button pressable speech-log__copy" onClick={() => void copy()}>
        {copied ? 'Đã chép nhật ký' : 'Chép nhật ký'}
      </button>
      <pre class="speech-log">{text || 'Chưa nghe lần nào.'}</pre>
    </>
  );
}

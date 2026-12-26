import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { Icon } from '../Icon';
import { speechDebug, speechLog } from '../speech';
import type { ListeningState } from '../useListening';
import { Spinner } from './Spinner';
import './Voice.css';

// Phần chung của các bảng nghe giọng nói: người khấn (PrayerFieldSheet.tsx), ngày giỗ (MemorialVoice.tsx) và ô tìm kiếm
// (SearchScreen.tsx, phần đang nghe vẽ riêng).

/**
 * Đang nghe: micro nhấp nháy, chữ nghe được hiện dần; [children] là hàng nút ở dưới, như "Bỏ qua", "Dừng nghe". iPhone
 * mở micro mất vài giây: vòng xoay, nhắc bác chờ. Mở rồi mà lâu không nghe thấy gì thì nhắc bác nói to hơn, kèm cách
 * nói bằng micro của bàn phím; vẫn đang nghe.
 */
export function Listening({
  state: { text, opening, quiet },
  prompt,
  onKeyboardMic,
  children,
}: {
  state: ListeningState;
  /** Chữ hiện khi micro đã mở mà bác chưa nói. */
  prompt: string;
  onKeyboardMic: (() => void) | null;
  children: ComponentChildren;
}) {
  return (
    <div class="field-listening" aria-live="polite">
      <span class={opening ? 'field-listening__mic field-listening__mic--opening' : 'field-listening__mic'}>
        {opening ? <Spinner size={44} stroke={4} color="currentColor" /> : <Icon name="mic" size={44} />}
      </span>
      <p class="t-title-large field-listening__heard">{text || (opening ?? prompt)}</p>
      {quiet && !opening && (
        <p class="t-body-large field-listening__quiet">
          Máy chưa nghe thấy gì. Bác nói to hơn chút, hay đưa điện thoại lại gần miệng nhé.
        </p>
      )}
      {onKeyboardMic && <KeyboardMicButton onClick={onKeyboardMic} />}
      <div class="field-sheet__row">{children}</div>
    </div>
  );
}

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

import { useEffect, useRef, useState } from 'preact/hooks';
import { listen, onIphone, openingText, type SpeechRequest } from './speech';

/** Lượt nghe đang mở, để vẽ phần "Đang nghe" (components/Voice.tsx). */
export interface ListeningState {
  /** Chữ nghe được tới lúc này. */
  readonly text: string;
  /** iPhone: chữ báo micro đang mở, bác chờ một chút hãy nói; null khi đã mở. */
  readonly opening: string | null;
  /** iPhone: micro mở một lúc rồi mà chưa nghe thấy gì. Vẫn đang nghe. */
  readonly quiet: boolean;
}

export interface Listener {
  /** null khi không nghe. */
  readonly state: ListeningState | null;
  /** Lời báo vì sao lượt vừa rồi không nghe được; null khi không có. */
  readonly error: string | null;
  /** iPhone: micro của trang có lúc không nghe được, khi đó mời bác nói bằng micro của bàn phím. */
  readonly offerKeyboardMic: boolean;
  /**
   * Nghe một câu, nghe xong thì gọi [onFinal]. Lượt đầu phải gọi ngay trong lúc bấm: trình duyệt điện thoại chỉ cho mở
   * micro khi bác vừa chạm. Lượt sau, mở từ [onFinal] của lượt trước, thì được.
   */
  start(request: SpeechRequest, onFinal: (spoken: string) => void): void;
  /** Thôi nghe, bỏ chữ đang nghe dở. */
  stop(): void;
  clearError(): void;
}

/** Nghe giọng nói trong một bảng (speech.ts): bảng người khấn, bảng ghi ngày giỗ. Bảng đóng ([open]) thì thôi nghe. */
export function useListening(open: boolean): Listener {
  const [state, setState] = useState<ListeningState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [offerKeyboardMic, setOfferKeyboardMic] = useState(false);
  const cancel = useRef<(() => void) | null>(null);

  const update = (change: Partial<ListeningState>) => setState((old) => old && { ...old, ...change });
  const end = () => {
    cancel.current = null;
    setState(null);
  };
  const stop = () => {
    cancel.current?.();
    end();
  };
  // Làm ở phần dọn dẹp: hiệu ứng của lần vẽ đầu chạy trễ, có khi sau cả lúc bác bấm micro.
  useEffect(() => (open ? stop : undefined), [open]);
  const start = (request: SpeechRequest, onFinal: (spoken: string) => void) => {
    stop();
    setError(null);
    setState({ text: '', opening: null, quiet: false });
    cancel.current = listen(
      {
        onOpening: (slow) => {
          update({ opening: openingText(slow) });
          if (slow) setOfferKeyboardMic(true);
        },
        onListening: () => update({ opening: null }),
        onQuiet: () => {
          update({ quiet: true });
          setOfferKeyboardMic(true);
        },
        onPartial: (text) => update(text ? { text, quiet: false } : { text }),
        onFinal: (spoken) => {
          end();
          onFinal(spoken);
        },
        onError: (message) => {
          end();
          setError(message);
          if (onIphone()) setOfferKeyboardMic(true);
        },
      },
      request,
    );
  };
  return { state, error, offerKeyboardMic, start, stop, clearError: () => setError(null) };
}

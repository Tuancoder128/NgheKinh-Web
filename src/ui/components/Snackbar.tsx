import { useEffect, useState } from 'preact/hooks';
import { onMessageAction } from '../../app/actions';
import { isPlayerShown } from '../../app/playbackWiring';
import { actionLabel, displayText, markShown, messages, type UserMessage } from '../../data/messages';
import { useLatest } from '../hooks';
import { Icon } from '../Icon';
import './Snackbar.css';

/** Như SnackbarDuration bên Android: ngắn 4 giây, dài 10 giây. */
const SHORT_MS = 4_000;
const LONG_MS = 10_000;
const EXIT_MS = 150;

/**
 * Thông báo ở đáy trang, hiện lần lượt từng cái (SnackbarHost trong AppRoot.kt bên Android). Riêng "Nghe tiếp từ…" có
 * thẻ riêng (ResumeToast). Nằm ngay trên các thanh ở đáy; khi màn đang phát mở thì nằm sát đáy.
 */
export function SnackbarHost() {
  const message = messages.value.find((item) => item.kind !== 'resumed') ?? null;
  return (
    <div class={isPlayerShown() ? 'snackbar-host snackbar-host--player' : 'snackbar-host'} role="status" aria-live="polite">
      {message && <Snackbar key={message.id} message={message} />}
    </div>
  );
}

function Snackbar({ message }: { message: UserMessage }) {
  const [leaving, setLeaving] = useState(false);
  const action = actionLabel(message);
  // "Lấy lại" bài vừa bỏ lưu, vừa xoá, và lời dài như báo mất mạng: để lâu hơn, người lớn tuổi kịp đọc và bấm.
  const long =
    message.kind === 'unfavorited' ||
    message.kind === 'chantRemoved' ||
    message.kind === 'installFabHidden' ||
    message.kind === 'storeFull' ||
    (message.kind === 'text' && message.long);
  const dismiss = useLatest((acted: boolean) => {
    if (leaving) return;
    if (acted) onMessageAction(message);
    setLeaving(true);
    window.setTimeout(() => markShown(message.id), EXIT_MS);
  });
  useEffect(() => {
    const timer = window.setTimeout(() => dismiss.current(false), long ? LONG_MS : SHORT_MS);
    return () => window.clearTimeout(timer);
  }, []);
  return (
    <div class={leaving ? 'snackbar snackbar--leaving' : 'snackbar'}>
      <p class="snackbar__text">{displayText(message)}</p>
      {action ? (
        <button type="button" class="snackbar__action pressable" onClick={() => dismiss.current(true)}>
          {action}
        </button>
      ) : (
        <button
          type="button"
          class="icon-button pressable snackbar__close"
          onClick={() => dismiss.current(false)}
          aria-label="Đóng thông báo"
        >
          <Icon name="close" />
        </button>
      )}
    </div>
  );
}

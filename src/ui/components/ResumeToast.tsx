import { useEffect, useRef } from 'preact/hooks';
import { onMessageAction } from '../../app/actions';
import { isPlayerShown } from '../../app/playbackWiring';
import { catalogIndex } from '../../data/catalog';
import { markShown, messages, type UserMessage } from '../../data/messages';
import { formatClock } from '../../domain/text';
import { playerPaletteOf } from '../../player/palette';
import { usePresence } from '../hooks';
import { Icon } from '../Icon';
import { TrackArtwork } from './Artwork';
import './ResumeToast.css';

type ResumedMessage = Extract<UserMessage, { kind: 'resumed' }>;

const VISIBLE_MS = 10_000;

/**
 * Thẻ báo khi mở một bài đang nghe dở (ResumeToast.kt bên Android): nhãn "▶ Nghe tiếp từ 18:57", ảnh bìa, tên bài,
 * người tụng, nút tròn vàng "Từ đầu" để nghe lại từ đầu, và nút ✕. Nền như kính mang màu của bài, viền vàng sáng. Hiện
 * 10 giây rồi tự tắt. Trên màn đang phát thì nằm ở trên, đè lên lá Bồ-đề, để không che nút phát; màn khác thì nằm trên
 * thanh phát nhỏ.
 */
export function ResumeToast() {
  const message = messages.value.find((item): item is ResumedMessage => item.kind === 'resumed') ?? null;
  // Giữ thẻ vừa hiện, để lúc thẻ trượt đi (thông báo đã xoá khỏi hàng đợi) vẫn còn nội dung.
  const last = useRef<ResumedMessage | null>(message);
  if (message) last.current = message;
  const { mounted, shown } = usePresence(message != null, 250);
  const id = message?.id;
  useEffect(() => {
    if (id == null) return;
    const timer = window.setTimeout(() => markShown(id), VISIBLE_MS);
    return () => window.clearTimeout(timer);
  }, [id]);

  const current = message ?? last.current;
  if (!mounted || !current) return null;
  const track = catalogIndex.value?.trackById.get(current.trackId);
  const category = track ? catalogIndex.value?.categoryById.get(track.categoryId) : undefined;
  const palette = playerPaletteOf(category);
  const fromTop = isPlayerShown();
  const classes = ['resume-toast', fromTop ? 'resume-toast--top' : 'resume-toast--bottom'];
  if (shown) classes.push('resume-toast--shown');
  return (
    <div class={classes.join(' ')} role="status">
      <div class="resume-toast__card" style={{ '--rt-top': palette.top, '--rt-light': palette.light }}>
        <TrackArtwork category={category} size={56} corner={16} />
        <div class="resume-toast__text">
          <span class="resume-toast__label">
            <Icon name="playArrow" size={14} />
            Nghe tiếp từ {formatClock(current.positionMs)}
          </span>
          <span class="popup-title resume-toast__title clamp-3">{track?.title}</span>
          {track?.reciter && <span class="t-body-medium resume-toast__reciter">{track.reciter}</span>}
        </div>
        <span class="resume-toast__divider" />
        <button
          type="button"
          class="resume-toast__restart"
          onClick={() => {
            onMessageAction(current);
            markShown(current.id);
          }}
          aria-label="Nghe từ đầu"
        >
          <span class="resume-toast__restart-circle" style={{ color: palette.onCream }}>
            <Icon name="replay" size={26} />
          </span>
          <span class="resume-toast__restart-label" aria-hidden="true">
            Từ đầu
          </span>
        </button>
        <span class="resume-toast__divider" />
        <button
          type="button"
          class="icon-button pressable resume-toast__close"
          onClick={() => markShown(current.id)}
          aria-label="Đóng thông báo"
        >
          <Icon name="close" size={26} />
        </button>
      </div>
    </div>
  );
}

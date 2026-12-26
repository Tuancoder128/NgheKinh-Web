import type { ComponentChildren } from 'preact';
import { createPortal } from 'preact/compat';
import { useEffect, useRef } from 'preact/hooks';
import { Icon } from '../Icon';
import { useIsTopOverlay, useLatest, usePresence } from '../hooks';
import './Sheet.css';

interface SheetProps {
  open: boolean;
  onClose: () => void;
  /** Tên của bảng cho trình đọc màn hình. */
  label: string;
  /**
   * "player": bảng của màn đang phát, nền theo màu bài (biến --pl-*); "practice": bảng lịch công phu, nền nâu sau tờ
   * lịch giấy kem.
   */
  variant?: 'app' | 'player' | 'practice';
  /** Biến màu của màn đang phát (bảng nằm ngoài khung màn đó nên phải truyền vào). */
  style?: Record<string, string>;
  children: ComponentChildren;
}

const EXIT_MS = 260;
/** Bảng vừa mở chừng này thì chạm nền mờ không đóng: bác chạm nút mở bảng hai lần liền, lần sau rơi vào nền mờ. */
const DOUBLE_TAP_MS = 500;

/**
 * Bảng kéo lên từ đáy (ModalBottomSheet bên Android): nền mờ phía sau, chạm nền mờ, bấm Esc, kéo thanh nắm xuống hay
 * bấm nút đỏ "Đóng" đều đóng bảng.
 *
 * Bảng mở thì trang phía sau "inert" (ScreenStack, BottomChrome, màn đang phát): phím Tab và ngón tay người dùng trình
 * đọc màn hình không lọt xuống dưới. Đóng bảng thì tiêu điểm về lại nút đã mở bảng (nav.ts).
 */
export function Sheet({ open, onClose, label, variant = 'app', style, children }: SheetProps) {
  const { mounted, shown } = usePresence(open, EXIT_MS);
  const top = useIsTopOverlay(open);
  const panel = useRef<HTMLDivElement>(null);
  const drag = useRef<{ startY: number; pointerId: number } | null>(null);
  const latestClose = useLatest(onClose);
  // Hai bảng chồng nhau thì phím Esc chỉ đóng bảng trên cùng.
  const latestTop = useLatest(top);
  const openedAt = useRef(0);
  if (!open) openedAt.current = 0;
  else if (openedAt.current === 0) openedAt.current = Date.now();

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && latestTop.current) {
        event.stopPropagation();
        latestClose.current();
      }
    };
    document.addEventListener('keydown', onKey);
    const timer = window.setTimeout(() => panel.current?.focus({ preventScroll: true }), 30);
    return () => {
      document.removeEventListener('keydown', onKey);
      window.clearTimeout(timer);
    };
  }, [open]);

  if (!mounted) return null;

  const onScrimClick = () => {
    if (Date.now() - openedAt.current > DOUBLE_TAP_MS) onClose();
  };
  const onPointerDown = (event: PointerEvent) => {
    drag.current = { startY: event.clientY, pointerId: event.pointerId };
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  };
  const onPointerMove = (event: PointerEvent) => {
    const state = drag.current;
    if (!state || state.pointerId !== event.pointerId || !panel.current) return;
    const dy = Math.max(0, event.clientY - state.startY);
    panel.current.style.transition = 'none';
    panel.current.style.transform = `translateY(${dy}px)`;
  };
  const onPointerUp = (event: PointerEvent) => {
    const state = drag.current;
    drag.current = null;
    if (!state || !panel.current) return;
    const dy = event.clientY - state.startY;
    panel.current.style.transition = '';
    panel.current.style.transform = '';
    if (dy > 80) onClose();
  };

  return createPortal(
    <div class={`sheet-layer${shown ? ' sheet-layer--shown' : ''}`} style={style} inert={!top}>
      <div class="sheet-scrim" onClick={onScrimClick} />
      <div
        ref={panel}
        class={`sheet sheet--${variant}`}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
      >
        <div
          class="sheet__handle-area"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          <span class="sheet__handle" />
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

interface SheetHeaderProps {
  title: string;
  subtitle?: string | null;
  onClose: () => void;
}

/** Tiêu đề bảng kéo lên, kèm nút đỏ "Đóng" (nút nào cũng có, dễ thấy chỗ bấm để đóng). */
export function SheetHeader({ title, subtitle, onClose }: SheetHeaderProps) {
  return (
    <div class="sheet-header">
      <div class="sheet-header__text">
        <h2 class="t-title-large">{title}</h2>
        {subtitle && <p class="t-body-large sheet-header__subtitle">{subtitle}</p>}
      </div>
      <SheetCloseButton onClick={onClose} />
    </div>
  );
}

/** Nút "✕ Đóng" màu đỏ son, chữ trắng đậm. */
export function SheetCloseButton({ onClick, bordered = false }: { onClick: () => void; bordered?: boolean }) {
  return (
    <button type="button" class={`sheet-close pressable${bordered ? ' sheet-close--bordered' : ''}`} onClick={onClick}>
      <Icon name="close" size={22} />
      <span>Đóng</span>
    </button>
  );
}

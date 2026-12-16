import type { ComponentChildren } from 'preact';
import { createPortal } from 'preact/compat';
import { useEffect, useId, useRef } from 'preact/hooks';
import { useIsTopOverlay, useLatest, usePresence } from '../hooks';
import './ConfirmDialog.css';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  children: ComponentChildren;
  confirmLabel: string;
  dismissLabel: string;
  onConfirm: () => void;
  onDismiss: () => void;
  /** Việc khó lấy lại (xoá, thay dữ liệu): nút đồng ý màu đỏ son, khác hẳn nút không đồng ý. */
  destructive?: boolean;
}

/**
 * Hộp hỏi lại trước việc khó lấy lại được (AlertDialog bên Android), như xoá danh sách nghe gần đây. Mở hộp thì trình
 * đọc màn hình đọc cả tên hộp lẫn lời hỏi, trang phía sau "inert"; đóng hộp thì tiêu điểm về lại nút đã mở hộp (nav.ts).
 *
 * Hai nút to, khác hẳn nhau (bên Android là hai nút chữ giống nhau): "Không xoá" có viền, nút đồng ý nền đầy; việc khó
 * lấy lại thì nút đồng ý đỏ son, như nút "Dừng", "Đóng", để người lớn tuổi không bấm nhầm.
 */
export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  dismissLabel,
  onConfirm,
  onDismiss,
  destructive = false,
}: ConfirmDialogProps) {
  const { mounted, shown } = usePresence(open, 200);
  const top = useIsTopOverlay(open);
  const panel = useRef<HTMLDivElement>(null);
  const latestDismiss = useLatest(onDismiss);
  const id = useId();
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        latestDismiss.current();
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
  return createPortal(
    <div class={shown ? 'dialog-layer dialog-layer--shown' : 'dialog-layer'} inert={!top}>
      <div class="dialog-scrim" onClick={onDismiss} />
      <div
        ref={panel}
        class="dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        aria-describedby={`${id}-text`}
        tabIndex={-1}
      >
        <h2 id={`${id}-title`} class="t-headline-small dialog__title">
          {title}
        </h2>
        <div id={`${id}-text`} class="t-body-large dialog__text">
          {children}
        </div>
        <div class="dialog__buttons">
          <button type="button" class="outlined-button pressable dialog__button" onClick={onDismiss}>
            {dismissLabel}
          </button>
          <button
            type="button"
            class={`filled-button pressable dialog__button${destructive ? ' dialog__button--danger' : ''}`}
            onClick={onConfirm}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

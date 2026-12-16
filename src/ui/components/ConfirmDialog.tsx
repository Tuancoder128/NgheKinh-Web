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
}

/**
 * Hộp hỏi lại trước việc khó lấy lại được (AlertDialog bên Android), như xoá danh sách nghe gần đây. Mở hộp thì trình
 * đọc màn hình đọc cả tên hộp lẫn lời hỏi, trang phía sau "inert"; đóng hộp thì tiêu điểm về lại nút đã mở hộp (nav.ts).
 */
export function ConfirmDialog({ open, title, children, confirmLabel, dismissLabel, onConfirm, onDismiss }: ConfirmDialogProps) {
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
          <button type="button" class="text-button pressable" onClick={onDismiss}>
            {dismissLabel}
          </button>
          <button type="button" class="text-button pressable" onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

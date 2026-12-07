import type { ComponentChildren } from 'preact';
import { createPortal } from 'preact/compat';
import { useEffect, useRef } from 'preact/hooks';
import { useLatest, usePresence } from '../hooks';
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

/** Hộp hỏi lại trước việc khó lấy lại được (AlertDialog bên Android), như xoá danh sách nghe gần đây. */
export function ConfirmDialog({ open, title, children, confirmLabel, dismissLabel, onConfirm, onDismiss }: ConfirmDialogProps) {
  const { mounted, shown } = usePresence(open, 200);
  const panel = useRef<HTMLDivElement>(null);
  const latestDismiss = useLatest(onDismiss);
  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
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
      previous?.focus?.({ preventScroll: true });
    };
  }, [open]);
  if (!mounted) return null;
  return createPortal(
    <div class={shown ? 'dialog-layer dialog-layer--shown' : 'dialog-layer'}>
      <div class="dialog-scrim" onClick={onDismiss} />
      <div ref={panel} class="dialog" role="alertdialog" aria-modal="true" aria-label={title} tabIndex={-1}>
        <h2 class="t-headline-small dialog__title">{title}</h2>
        <div class="t-body-large dialog__text">{children}</div>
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

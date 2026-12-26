import type { ComponentChildren } from 'preact';
import { createPortal } from 'preact/compat';
import { useEffect, useId, useRef } from 'preact/hooks';
import { useIgnoreDoubleTap, useIsTopOverlay, useLatest, usePresence } from '../hooks';
import './ConfirmDialog.css';

interface DialogFrameProps {
  open: boolean;
  /** Mã để trình đọc màn hình tìm tên hộp (`${id}-title`) và lời trong hộp (`${id}-text`). */
  id: string;
  onDismiss: () => void;
  /** Hộp báo to, chữ giữa; chạm nền mờ không đóng, kẻo bác chạm nhầm là mất lời báo. */
  large?: boolean;
  children: ComponentChildren;
}

/**
 * Khung hộp hỏi ở giữa màn hình: nền mờ phía sau, phím Esc để đóng. Mở hộp thì trình đọc màn hình đọc cả tên hộp lẫn lời
 * trong hộp, trang phía sau "inert"; đóng hộp thì tiêu điểm về lại nút đã mở hộp (nav.ts).
 */
export function DialogFrame({ open, id, onDismiss, large = false, children }: DialogFrameProps) {
  const { mounted, shown } = usePresence(open, 200);
  const top = useIsTopOverlay(open);
  const panel = useRef<HTMLDivElement>(null);
  // Bác chạm đúp nút mở hộp: lần chạm thứ hai rơi vào nút trong hộp hay nền mờ, không phải để trả lời.
  const ignoreDoubleTap = useIgnoreDoubleTap(open);
  const latestDismiss = useLatest(onDismiss);
  const latestTop = useLatest(top);
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && latestTop.current) {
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
    <div
      class={`dialog-layer${shown ? ' dialog-layer--shown' : ''}${large ? ' dialog-layer--large' : ''}`}
      inert={!top}
      onClickCapture={ignoreDoubleTap}
    >
      <div class="dialog-scrim" onClick={large ? undefined : onDismiss} />
      <div
        ref={panel}
        class="dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        aria-describedby={`${id}-text`}
        tabIndex={-1}
      >
        {children}
      </div>
    </div>,
    document.body,
  );
}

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
 * Hộp hỏi lại trước việc khó lấy lại được (AlertDialog bên Android), như xoá danh sách nghe gần đây.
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
  const id = useId();
  return (
    <DialogFrame open={open} id={id} onDismiss={onDismiss}>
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
    </DialogFrame>
  );
}

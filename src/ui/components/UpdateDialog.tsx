import { useEffect, useId } from 'preact/hooks';
import { postponeUpdate, takeUpdate, UPDATE_DIALOG, updateStep } from '../../app/update';
import { useOverlay } from '../hooks';
import { BodhiLeaf } from '../Icon';
import { DialogFrame } from './ConfirmDialog';
import { Spinner } from './Spinner';
import './UpdateDialog.css';

/**
 * Hộp báo "Nghe Kinh có bản mới" to giữa màn hình, hiện mỗi lần có bản mới (chỉ có ở bản web, src/app/update.ts). Bác bấm
 * "Tải lại" là trang mở lại bằng bản mới, đúng chỗ đang xem; chưa tải xong thì nút có vòng xoay, xong là tự mở lại.
 */
export function UpdateDialog() {
  const dialog = useOverlay(UPDATE_DIALOG);
  const step = updateStep.value;
  const id = useId();
  // Đóng bằng cách nào ("Để sau", phím Esc, nút quay lại) cũng là để sau.
  useEffect(() => (dialog.open ? postponeUpdate : undefined), [dialog.open]);
  const loading = step === 'loading';
  return (
    <DialogFrame open={dialog.open} id={id} onDismiss={dialog.hide} large>
      <div class="update-dialog__body">
        <BodhiLeaf size={72} class="update-dialog__leaf" />
        <h2 id={`${id}-title`} class="t-headline-medium update-dialog__title">
          Nghe Kinh có bản mới
        </h2>
        <p id={`${id}-text`} class="update-dialog__text" role="status">
          {step === 'failed'
            ? 'Chưa tải được bản mới, có thể vì mạng yếu. Bác bấm “Thử lại”, hoặc để sau cũng được.'
            : 'Bác bấm “Tải lại” để dùng bản mới nhé. Bài đã lưu, chỗ đang tụng, đang nghe vẫn còn nguyên.'}
        </p>
      </div>
      {/* Đang tải thì nút vẫn giữ tiêu điểm (không dùng disabled), bấm thêm không sao. */}
      <button
        type="button"
        class="filled-button pressable update-dialog__reload"
        aria-disabled={loading}
        onClick={() => {
          if (!loading) void takeUpdate();
        }}
      >
        {loading && <Spinner size={26} stroke={3} color="currentColor" />}
        {loading ? 'Đang tải bản mới…' : step === 'failed' ? 'Thử lại' : 'Tải lại'}
      </button>
      <button type="button" class="text-button pressable update-dialog__later" onClick={dialog.hide}>
        Để sau
      </button>
    </DialogFrame>
  );
}

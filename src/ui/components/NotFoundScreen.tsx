import { back } from '../../app/nav';
import { Icon } from '../Icon';
import { EmptyState } from './Rows';

/**
 * Đường dẫn mở một bài không có trong danh mục (đường dẫn cũ, chép thiếu chữ): nói cho bác biết, có nút quay lại, thay vì
 * một màn trắng.
 */
export function NotFoundScreen() {
  return (
    <>
      <header class="top-bar">
        <button type="button" class="icon-button pressable" onClick={back} aria-label="Quay lại">
          <Icon name="arrowBack" />
        </button>
        <h1 class="t-title-large top-bar__title clamp-1">Nghe Kinh</h1>
      </header>
      <EmptyState
        title="Không tìm thấy bài này"
        message="Có thể bài đã được đổi tên hay chuyển chỗ. Bác bấm nút quay lại để chọn bài khác nhé."
      />
    </>
  );
}

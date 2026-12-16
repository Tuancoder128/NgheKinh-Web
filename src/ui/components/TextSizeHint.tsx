import { useId } from 'preact/hooks';
import {
  APP_TEXT_SIZE_LABELS,
  APP_TEXT_SIZES,
  appTextSize,
  dismissTextSizeHint,
  setAppTextSize,
  textSizeChosenEarlier,
  textSizeHintDismissed,
  type AppTextSize,
} from '../../data/userData';
import { Icon } from '../Icon';
import './HintCard.css';

const TEXT_SIZES = Object.keys(APP_TEXT_SIZES) as AppTextSize[];

/**
 * Có hỏi cỡ chữ ở Trang chủ không: chỉ hỏi người chưa từng chọn cỡ chữ, tới khi bác bấm "Vừa rồi" hay tự chỉnh chữ ở
 * Cài đặt.
 */
export function shouldAskTextSize(): boolean {
  return !textSizeChosenEarlier && !textSizeHintDismissed.value;
}

/**
 * Thẻ hỏi cỡ chữ ở Trang chủ, lần đầu mở trang (chỉ có ở bản web): "Chữ thế này bác đọc có rõ không?", hai nút to "Nhỏ
 * hơn" / "To hơn" đổi chữ cả trang ngay (như thẻ "Cỡ chữ" ở Cài đặt), và nút "Vừa rồi" để thôi hỏi. Người lớn tuổi
 * không phải tự tìm vào Cài đặt mới biết chữ to được.
 */
export function TextSizeHint() {
  const id = useId();
  const size = appTextSize.value;
  if (!shouldAskTextSize()) return null;
  const position = TEXT_SIZES.indexOf(size);
  const step = (delta: number) => {
    const next = TEXT_SIZES[position + delta];
    if (next) setAppTextSize(next);
  };
  return (
    <section class="hint-card hint-card--home" aria-labelledby={`${id}-title`}>
      <div class="hint-card__head">
        <span class="hint-card__badge" aria-hidden="true">
          Aa
        </span>
        <h2 id={`${id}-title`} class="t-title-large">
          Chữ thế này bác đọc có rõ không?
        </h2>
      </div>
      <p class="t-body-large hint-card__text">
        Bấm "To hơn" cho chữ to hơn, "Nhỏ hơn" cho chữ nhỏ lại. Chữ ở mọi trang đổi ngay; sau này bác đổi lại ở Cài đặt.
      </p>
      <p class="t-title-medium hint-card__size" aria-live="polite">
        Cỡ chữ: <strong>{APP_TEXT_SIZE_LABELS[size]}</strong>
      </p>
      <div class="hint-card__sizes">
        <button
          type="button"
          class="outlined-button pressable hint-card__size-button"
          disabled={position <= 0}
          onClick={() => step(-1)}
          aria-label="Chữ nhỏ hơn"
        >
          A− Nhỏ hơn
        </button>
        <button
          type="button"
          class="outlined-button pressable hint-card__size-button"
          disabled={position >= TEXT_SIZES.length - 1}
          onClick={() => step(1)}
          aria-label="Chữ to hơn"
        >
          A+ To hơn
        </button>
      </div>
      <div class="hint-card__actions">
        <button type="button" class="filled-button pressable hint-card__done" onClick={dismissTextSizeHint}>
          <Icon name="check" size={20} />
          <span>Vừa rồi</span>
        </button>
      </div>
    </section>
  );
}

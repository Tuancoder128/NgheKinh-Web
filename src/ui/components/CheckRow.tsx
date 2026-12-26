import { Icon } from '../Icon';
import './CheckRow.css';

/** Một lựa chọn có ô đánh dấu: chạm cả dòng để chọn, bỏ chọn. */
export function CheckRow({
  title,
  description,
  checked,
  onChange,
}: {
  title: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      class={checked ? 'check-row check-row--on pressable' : 'check-row pressable'}
      onClick={() => onChange(!checked)}
    >
      <span class="check-row__box" aria-hidden="true">
        {checked && <Icon name="check" size={20} />}
      </span>
      <span class="check-row__text">
        <span class="t-body-large">{title}</span>
        <span class="t-body-medium check-row__note">{description}</span>
      </span>
    </button>
  );
}

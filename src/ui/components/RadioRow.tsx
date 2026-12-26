import type { ComponentChildren } from 'preact';
import { Icon } from '../Icon';
import './RadioRow.css';

/** Một lựa chọn trong nhóm chỉ chọn được một (khung ngoài có role="radiogroup"): chạm cả dòng để chọn. */
export function RadioRow({
  selected,
  onSelect,
  children,
}: {
  selected: boolean;
  onSelect: () => void;
  children: ComponentChildren;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      class={selected ? 'radio-row radio-row--selected pressable' : 'radio-row pressable'}
      onClick={onSelect}
    >
      <Icon name={selected ? 'checkCircle' : 'radioButtonUnchecked'} />
      {children}
    </button>
  );
}

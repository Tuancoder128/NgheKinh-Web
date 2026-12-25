import {
  MAX_READING_TEXT_SIZE,
  MIN_READING_TEXT_SIZE,
  READING_TEXT_SIZE_STEP,
  READING_THEMES,
  setReadingAppearance,
  type ReadingAppearance,
  type ReadingTheme,
} from '../../data/userData';
import { changeReadingTextSize, liveReadingTextSize } from '../../reading/practice';
import { Sheet, SheetHeader } from '../components/Sheet';

/** Cách hiện chữ của màn hình đọc: cả bài (cuộn theo câu đang tụng) hay từng câu thật to. Không lưu lại. */
export type ReadingView = 'ALL' | 'LINE';

const VIEWS: readonly { view: ReadingView; label: string; description: string }[] = [
  { view: 'ALL', label: 'Cả bài', description: 'Cuộn theo câu đang tụng' },
  { view: 'LINE', label: 'Từng câu', description: 'Câu đang tụng thật to, hợp khi đặt máy xa' },
];

const THEME_LABELS: Record<ReadingTheme, string> = {
  APP: 'Thường',
  PAPER: 'Giấy kem',
  HIGH_CONTRAST: 'Rõ nét',
  NIGHT: 'Nền đen',
};

/** Màu của ô mẫu mỗi nền: nền, chữ, thẻ câu đang tụng và vạch màu nhấn. "Thường" lấy màu đang dùng của trang. */
const SWATCHES: Record<ReadingTheme, { background: string; text: string; card: string; accent: string }> = {
  APP: {
    background: 'var(--background)',
    text: 'var(--on-surface)',
    card: 'var(--primary-container)',
    accent: 'var(--primary)',
  },
  PAPER: { background: '#F3E7CF', text: '#2A1C0F', card: '#E9CFA3', accent: '#6E3609' },
  HIGH_CONTRAST: { background: '#FFFFFF', text: '#000000', card: '#FFE47A', accent: '#0B3D91' },
  NIGHT: { background: '#000000', text: '#FFE3A3', card: '#4A3310', accent: '#FFB547' },
};

/**
 * Bảng chọn cách hiện (cả bài hay từng câu), nền (thường, giấy kem, rõ nét, nền đen) và kiểu chữ (đậm, có chân, giãn
 * dòng rộng) của màn hình đọc. Có nút đỏ "Đóng" ở góc trên như mọi bảng kéo lên, và nút "Xong" to ở cuối.
 */
export function ReadingAppearanceSheet({
  open,
  onClose,
  appearance,
  view,
  onViewChange,
}: {
  open: boolean;
  onClose: () => void;
  appearance: ReadingAppearance;
  view: ReadingView;
  onViewChange: (view: ReadingView) => void;
}) {
  const change = (update: Partial<ReadingAppearance>) => setReadingAppearance({ ...appearance, ...update });
  return (
    <Sheet open={open} onClose={onClose} label="Cách hiện chữ">
      <SheetHeader title="Cách hiện chữ" onClose={onClose} />
      <div class="sheet-body appearance-sheet">
        <div class="appearance-sheet__views" role="radiogroup" aria-label="Cách hiện">
          {VIEWS.map((choice) => {
            const selected = choice.view === view;
            return (
              <button
                key={choice.view}
                type="button"
                role="radio"
                aria-checked={selected}
                class={selected ? 'view-choice view-choice--selected pressable' : 'view-choice pressable'}
                onClick={() => onViewChange(choice.view)}
              >
                <span class="t-title-medium view-choice__label">{choice.label}</span>
                <span class="t-body-medium view-choice__description">{choice.description}</span>
              </button>
            );
          })}
        </div>
        <h3 class="t-title-large appearance-sheet__title">Nền và kiểu chữ</h3>
        <div class="appearance-sheet__themes" role="radiogroup" aria-label="Nền">
          {READING_THEMES.map((theme) => {
            const selected = theme === appearance.theme;
            const swatch = SWATCHES[theme];
            return (
              <button
                key={theme}
                type="button"
                role="radio"
                aria-checked={selected}
                class={selected ? 'theme-choice theme-choice--selected' : 'theme-choice'}
                onClick={() => change({ theme })}
              >
                <span class="theme-choice__page" style={{ background: swatch.background }} aria-hidden="true">
                  <span class="theme-choice__aa" style={{ color: swatch.text }}>
                    Aa
                  </span>
                  <span
                    class="theme-choice__sample"
                    style={{
                      background: `linear-gradient(90deg, ${swatch.accent} 12px, ${swatch.card} 12px)`,
                    }}
                  />
                </span>
                <span class="t-body-large theme-choice__label">{THEME_LABELS[theme]}</span>
              </button>
            );
          })}
        </div>
        <SwitchRow
          title="Chữ đậm"
          description="Nét chữ dày hơn, dễ đọc khi mắt kém"
          checked={appearance.bold}
          onChange={(bold) => change({ bold })}
        />
        <SwitchRow
          title="Chữ có chân"
          description="Kiểu chữ như sách kinh in"
          checked={appearance.serif}
          onChange={(serif) => change({ serif })}
        />
        <SwitchRow
          title="Giãn dòng rộng"
          description="Các hàng chữ cách xa nhau hơn, đỡ nhìn nhầm hàng"
          checked={appearance.wideSpacing}
          onChange={(wideSpacing) => change({ wideSpacing })}
        />
        <button type="button" class="filled-button pressable appearance-sheet__done" onClick={onClose}>
          Xong
        </button>
      </div>
    </Sheet>
  );
}

/** Một dòng bật / tắt trong bảng: tên, lời giải thích, công tắc ở cuối dòng. */
export function SwitchRow({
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
      role="switch"
      aria-checked={checked}
      class="switch-row pressable"
      onClick={() => onChange(!checked)}
    >
      <span class="switch-row__text">
        <span class="t-title-medium">{title}</span>
        <span class="t-body-medium switch-row__description">{description}</span>
      </span>
      <span class={checked ? 'switch switch--on' : 'switch'} aria-hidden="true">
        <span class="switch__thumb" />
      </span>
    </button>
  );
}

/**
 * Hai nút A−/A+ đổi cỡ chữ đọc. Chữ "A" là biểu tượng trong nút tròn cỡ cố định, nên giữ cỡ dù chữ của trang phóng
 * to, kẻo tràn ra mép nút.
 */
export function TextSizeButtons({ textSize }: { textSize: number }) {
  return (
    <span class="text-size-buttons">
      <button
        type="button"
        class="reading-tonal pressable"
        disabled={textSize <= MIN_READING_TEXT_SIZE}
        onClick={() => changeReadingTextSize(liveReadingTextSize.peek() - READING_TEXT_SIZE_STEP)}
        aria-label="Thu nhỏ chữ"
      >
        <span class="text-size-buttons__label" style={{ fontSize: '16px' }} aria-hidden="true">
          A−
        </span>
      </button>
      <button
        type="button"
        class="reading-tonal pressable"
        disabled={textSize >= MAX_READING_TEXT_SIZE}
        onClick={() => changeReadingTextSize(liveReadingTextSize.peek() + READING_TEXT_SIZE_STEP)}
        aria-label="Phóng to chữ"
      >
        <span class="text-size-buttons__label" style={{ fontSize: '21px' }} aria-hidden="true">
          A+
        </span>
      </button>
    </span>
  );
}

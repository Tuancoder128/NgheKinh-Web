import { useState } from 'preact/hooks';
import { dedication, MAX_DEDICATION_LENGTH, practiceLog, setDedication } from '../../data/userData';
import { today } from '../../domain/localDate';
import { practiceSummary } from '../../domain/practice';
import { PracticeCalendar } from '../components/PracticeCalendar';
import { Sheet, SheetHeader } from '../components/Sheet';
import { Icon } from '../Icon';

/** Tụng xong tới đâu: hết buổi tụng hôm nay, hay hết cả bài. */
export type ChantCompletion = 'SESSION' | 'CHANT';

/** Bài kệ hồi hướng quen tụng cuối mỗi buổi tụng kinh. */
const DEDICATION_VERSE = [
  'Nguyện đem công đức này',
  'Hướng về khắp tất cả',
  'Đệ tử và chúng sanh',
  'Đều trọn thành Phật đạo.',
].join('\n');

/** Người hay được hồi hướng: chạm là thêm vào (hay bỏ khỏi) ô "Hồi hướng cho". */
const DEDICATION_SUGGESTIONS = ['Ông bà, cha mẹ', 'Người thân đã khuất', 'Người đang đau bệnh', 'Tất cả chúng sinh'];

/** Bảng hiện khi tụng xong một bài: hết buổi hôm nay, hay hết bài. */
export function ChantCompletionSheet({
  open,
  onClose,
  completion,
  chantTitle,
  textSize,
}: {
  open: boolean;
  onClose: () => void;
  completion: ChantCompletion;
  chantTitle: string;
  textSize: number;
}) {
  return (
    <CompletionSheet
      open={open}
      onClose={onClose}
      title={completion === 'SESSION' ? 'Xong buổi tụng hôm nay' : `Tụng xong ${chantTitle}`}
      subtitle={completion === 'SESSION' ? 'Mai mở bài này, bấm “Tụng tiếp” là tụng từ chỗ này.' : null}
      textSize={textSize}
    />
  );
}

/**
 * Bảng khi tụng xong, niệm Phật xong (CompletionSheet bên Android): bài kệ hồi hướng, ô ghi người được hồi hướng (lưu lại
 * cho lần sau), và lịch công phu tháng này. Người tụng đọc bài hồi hướng rồi bấm "Xong".
 *
 * @param textSize cỡ chữ đọc người dùng chọn, để bài hồi hướng to như lời kinh
 */
export function CompletionSheet({
  open,
  onClose,
  title,
  subtitle,
  textSize,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle: string | null;
  textSize: number;
}) {
  return (
    <Sheet open={open} onClose={onClose} label={title}>
      <SheetHeader title={title} subtitle={subtitle} onClose={onClose} />
      <div class="sheet-body completion-body">
        <DedicationCard textSize={textSize} />
        <PracticeCalendar summary={practiceSummary(practiceLog.value, today())} />
        <button type="button" class="filled-button completion-body__done pressable" onClick={onClose}>
          <span class="t-title-medium">Xong</span>
        </button>
      </div>
    </Sheet>
  );
}

/**
 * Bài kệ hồi hướng chữ to, kèm ô ghi người được hồi hướng và vài gợi ý chạm là thêm. Ghi tới đâu lưu tới đó, nên đóng
 * bảng cách nào (nút Đóng, nút quay lại…) cũng không mất.
 */
function DedicationCard({ textSize }: { textSize: number }) {
  const [names, setNames] = useState(() => dedication.peek());
  const change = (value: string) => {
    const next = value.slice(0, MAX_DEDICATION_LENGTH);
    setNames(next);
    setDedication(next.trim());
  };
  const chosen = dedicatees(names);
  return (
    <section class="dedication">
      <Icon name="notificationsNone" size={32} class="dedication__bell" />
      <h3 class="t-title-large dedication__title">Hồi hướng</h3>
      <p class="dedication__verse" style={{ fontSize: `${textSize}px`, lineHeight: `${textSize * 1.5}px` }}>
        {DEDICATION_VERSE}
      </p>
      <label class="field-input dedication__field">
        <span class="t-body-medium field-input__label">Hồi hướng cho</span>
        <textarea
          class="field-input__box t-body-large"
          rows={1}
          maxLength={MAX_DEDICATION_LENGTH}
          placeholder="Ví dụ: ông bà, cha mẹ"
          value={names}
          onInput={(event) => change(event.currentTarget.value)}
        />
      </label>
      <div class="dedication__chips">
        {DEDICATION_SUGGESTIONS.map((suggestion) => {
          const selected = chosen.some((name) => sameName(name, suggestion));
          return (
            <button
              key={suggestion}
              type="button"
              aria-pressed={selected}
              class={selected ? 'filter-chip filter-chip--selected dedication__chip pressable' : 'filter-chip dedication__chip pressable'}
              onClick={() => change(toggled(names, suggestion))}
            >
              {selected && <Icon name="check" size={18} />}
              <span class="t-title-small">{suggestion}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

function sameName(a: string, b: string): boolean {
  return a.toLocaleLowerCase('vi') === b.toLocaleLowerCase('vi');
}

/** Người được hồi hướng, ghi cách nhau bằng dấu phẩy… trừ khi một gợi ý có sẵn dấu phẩy, như "Ông bà, cha mẹ". */
function dedicatees(names: string): string[] {
  let rest = names;
  const found = DEDICATION_SUGGESTIONS.filter((suggestion) => {
    const at = rest.toLocaleLowerCase('vi').indexOf(suggestion.toLocaleLowerCase('vi'));
    if (at >= 0) rest = rest.slice(0, at) + rest.slice(at + suggestion.length);
    return at >= 0;
  });
  return [
    ...found,
    ...rest
      .split(',')
      .map((part) => part.trim())
      .filter((part) => part.length > 0),
  ];
}

/** Thêm [name] vào danh sách người được hồi hướng, hay bỏ ra nếu đã có. */
function toggled(names: string, name: string): string {
  const current = dedicatees(names);
  const updated = current.some((item) => sameName(item, name))
    ? current.filter((item) => !sameName(item, name))
    : [...current, name];
  return updated.join(', ');
}

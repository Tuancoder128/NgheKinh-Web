import { useId } from 'preact/hooks';
import { TURN_CHOICES } from '../../domain/chantTurns';
import { approxDurationLabel } from '../../domain/durations';

// Chọn số biến thần chú, như tụng 3, 7 hay 21 biến Chú Đại Bi (chỉ có ở bản web): thẻ hỏi lúc mở bài lần đầu, phần đầu
// Mục lục, và ngay dưới tiêu đề phần thần chú. Chỗ nào cũng là bốn nút như nhau.

/** Giải thích thời gian ghi trên các nút. */
export const TIME_NOTE = 'Thời gian ghi dưới là để tụng cả bài.';

export interface TurnButtonsProps {
  /** Số biến đang chọn; null khi bác chưa chọn. */
  readonly turns: number | null;
  /** Số phút tụng cả bài với từng số biến của TURN_CHOICES, cùng thứ tự. */
  readonly minutes: readonly number[];
  readonly onChoose: (turns: number) => void;
}

/**
 * Bốn nút to: số biến, dưới là thời gian tụng cả bài, để bác biết tụng bao lâu mà không phải bấm thử. Bốn nút một hàng;
 * chỗ hẹp hay chữ to thì hai hàng.
 */
export function TurnButtons({ turns, minutes, onChoose }: TurnButtonsProps) {
  return (
    <div class="turn-buttons">
      <div class="turn-buttons__grid">
        {TURN_CHOICES.map((choice, index) => {
          const time = approxDurationLabel(minutes[index] ?? 0);
          return (
            <button
              key={choice}
              type="button"
              aria-pressed={turns == null ? undefined : choice === turns}
              aria-label={`${choice} biến, cả bài ${time}`}
              class={choice === turns ? 'turn-button turn-button--selected pressable' : 'turn-button pressable'}
              onClick={() => onChoose(choice)}
            >
              <span class="turn-button__count">{choice} biến</span>
              <span class="turn-button__time">{timeLabel(time)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** "khoảng 1 giờ 10 phút" -> "1 giờ 10 phút", nút hẹp thì chỉ xuống hàng sau chữ "giờ". */
function timeLabel(label: string): string {
  return label.replace('khoảng ', '').replace(/(\d+) /g, '$1\u00a0');
}

/** Lần đầu mở bài có thần chú tụng nhiều biến: hỏi tụng mấy biến. Hỏi một lần thôi; đổi lại ở Mục lục hay trong bài. */
export function TurnsCard({
  title,
  minutes,
  onChoose,
}: {
  title: string;
  minutes: readonly number[];
  onChoose: (turns: number) => void;
}) {
  const id = useId();
  return (
    <section class="ask-card" aria-labelledby={`${id}-title`}>
      <p id={`${id}-title`} class="t-title-medium">
        Bác tụng mấy biến {title}?
      </p>
      <p class="t-body-large ask-card__text">{TIME_NOTE}</p>
      <TurnButtons turns={null} minutes={minutes} onChoose={onChoose} />
    </section>
  );
}

/** Các nút chọn số biến ngay dưới tiêu đề phần thần chú, trước khi vào chú: bác tới đây mới tính tụng mấy biến. */
export function TurnChoices(props: TurnButtonsProps) {
  return (
    <div class="turn-choices" role="group" aria-label="Tụng mấy biến">
      <p class="t-body-large turn-choices__title">Tụng mấy biến? {TIME_NOTE}</p>
      <TurnButtons {...props} />
    </div>
  );
}

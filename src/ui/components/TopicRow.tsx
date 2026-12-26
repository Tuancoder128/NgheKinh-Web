import { useEffect, useRef, useState } from 'preact/hooks';
import { overlays } from '../../app/nav';
import type { Category } from '../../data/model';
import { useLatest } from '../hooks';
import { usePageVisible } from '../reading/readingLifecycle';
import { CategoryCard } from './Rows';
import './TopicRow.css';

/** Mỗi chủ đề phóng to chừng này rồi tới chủ đề kế (người dùng chọn, 26/12/2026). */
const STEP_MS = 5_000;
/** Bác vừa chạm, vuốt hàng này thì để yên lâu hơn, cho kịp đọc rồi chạm. */
const REST_MS = 10_000;
/** Hàng vừa tự chạy trong chừng này mà bác chạm: bác nhắm thẻ đứng ở chỗ đó trước lúc chạy. */
const AIM_MS = 450;
/** Cú click tới sau lần chạm quá chừng này thì không phải của lần chạm đó. */
const TAP_MS = 1_000;

export interface Topic {
  readonly category: Category;
  /** Số bài, số video. */
  readonly count: number;
}

/**
 * Hàng "Chủ đề" ở Trang chủ (người dùng nhờ, 26/12/2026; bên Android hàng đứng yên): lần lượt từ trái sang phải, mỗi 5
 * giây một chủ đề được phóng to hơn các chủ đề còn lại, hết hàng thì về lại chủ đề đầu. Chạm thẻ nào, to hay nhỏ, cũng mở
 * ngay chủ đề đó.
 *
 * Hàng chỉ tự chạy khi bác đang nhìn thấy: khuất màn hình, có bảng che lên, chuyển sang trang khác thì dừng. Bác chạm,
 * vuốt, chỉ chuột hay đi phím Tab tới thì đứng yên; tay rời ra một lúc mới chạy tiếp từ chủ đề đang to. Máy đặt giảm
 * chuyển động thì không tự chạy.
 */
export function TopicRow({ topics, onOpen }: { topics: readonly Topic[]; onOpen: (category: Category) => void }) {
  const row = useRef<HTMLDivElement>(null);
  const [focused, setFocused] = useState(0);
  const [onScreen, setOnScreen] = useState(false);
  const [touched, setTouched] = useState(false);
  const [keyboard, setKeyboard] = useState(false);
  const pageVisible = usePageVisible();
  const covered = overlays.value.length > 0;
  /** Hàng đang cuộn vì bác vuốt, không phải tự chạy. */
  const byHand = useRef(false);
  /** Chuột đang chỉ vào một thẻ. */
  const overCard = useRef(false);
  /** Lần tự chạy gần nhất, và chỗ đứng của các thẻ ngay trước đó. */
  const move = useRef<{ at: number; places: DOMRect[] } | null>(null);
  /** Thẻ bác nhắm khi chạm đúng lúc hàng vừa chạy. */
  const aimed = useRef<{ at: number; index: number } | null>(null);
  /** Chưa tới lúc này (performance.now()) thì chưa chạy tiếp. */
  const notBefore = useRef(0);
  const latest = useLatest({ focused, count: topics.length });

  const cards = () => [...(row.current?.querySelectorAll<HTMLElement>('.category-card') ?? [])];
  /** Chỗ còn cuộn được. Bề ngang cả hàng không đổi dù thẻ nào đang to. */
  const room = (box: HTMLElement) => box.scrollWidth - box.clientWidth;

  useEffect(() => {
    if (!row.current) return;
    const observer = new IntersectionObserver(([entry]) => setOnScreen(entry.intersectionRatio >= 0.6), { threshold: [0, 0.6] });
    observer.observe(row.current);
    return () => observer.disconnect();
  }, []);

  const running = topics.length > 1 && onScreen && pageVisible && !covered && !touched && !keyboard;
  useEffect(() => {
    if (!running || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const advance = () => {
      const box = row.current;
      if (!box) return;
      const { focused: current, count } = latest.current;
      const next = (current + 1) % count;
      move.current = { at: performance.now(), places: cards().map((card) => card.getBoundingClientRect()) };
      byHand.current = false;
      setFocused(next);
      // Chủ đề đầu ở mép trái, chủ đề cuối ở mép phải, các chủ đề giữa dịch dần từ trái sang phải.
      box.scrollTo({ left: (room(box) * next) / (count - 1), behavior: 'smooth' });
    };
    let due = Math.max(performance.now() + STEP_MS, notBefore.current);
    let timer = 0;
    const wait = () => {
      timer = window.setTimeout(() => {
        // Bác vừa vuốt, hàng còn đang trôi: lùi lại.
        due = Math.max(due, notBefore.current);
        if (performance.now() >= due) {
          advance();
          due = performance.now() + STEP_MS;
        }
        wait();
      }, due - performance.now());
    };
    wait();
    return () => window.clearTimeout(timer);
  }, [running]);

  const rest = () => {
    notBefore.current = performance.now() + REST_MS;
  };
  const onScroll = () => {
    const box = row.current;
    if (!box || !byHand.current || overCard.current || room(box) <= 0) return;
    rest();
    setFocused(Math.round((box.scrollLeft / room(box)) * (topics.length - 1)));
  };
  const onPointerDown = (event: PointerEvent) => {
    const now = performance.now();
    const last = move.current;
    aimed.current = null;
    if (last && now - last.at < AIM_MS) {
      const index = last.places.findIndex((place) => event.clientX >= place.left && event.clientX <= place.right);
      if (index >= 0) aimed.current = { at: now, index };
      // Đang trôi thì dừng lại dưới ngón tay.
      row.current?.scrollTo({ left: row.current.scrollLeft, behavior: 'instant' });
    }
    byHand.current = true;
    setTouched(true);
  };
  const release = () => {
    rest();
    setTouched(false);
  };
  const onPointerOver = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse') return;
    const index = cards().indexOf((event.target as Element).closest<HTMLElement>('.category-card')!);
    overCard.current = index >= 0;
    if (index >= 0) setFocused(index);
    setTouched(true);
  };
  const onPointerLeave = () => {
    overCard.current = false;
    setTouched(false);
  };
  const onFocusIn = (event: FocusEvent) => {
    const card = event.target as HTMLElement;
    // Chạm mở một chủ đề rồi quay lại thì tiêu điểm cũng về thẻ đó: chỉ đứng yên khi bác đi bằng bàn phím.
    if (!card.matches(':focus-visible')) return;
    byHand.current = false;
    setFocused(cards().indexOf(card));
    setKeyboard(true);
  };
  const open = (index: number) => {
    const aim = aimed.current;
    aimed.current = null;
    const target = aim && performance.now() - aim.at < TAP_MS ? aim.index : index;
    if (!topics[target]) return;
    setFocused(target);
    onOpen(topics[target].category);
  };

  return (
    <div
      class="h-scroll topic-row"
      ref={row}
      onScroll={onScroll}
      onWheel={() => {
        byHand.current = true;
      }}
      onPointerDown={onPointerDown}
      onPointerUp={(event) => {
        if (event.pointerType !== 'mouse') release();
      }}
      onPointerCancel={release}
      onPointerOver={onPointerOver}
      onPointerLeave={onPointerLeave}
      onFocusIn={onFocusIn}
      onFocusOut={() => setKeyboard(false)}
      // Thẻ trôi khỏi ngón tay giữa lúc chạm và lúc nhấc: trình duyệt báo click ở cả hàng chứ không ở thẻ nào.
      onClick={(event) => {
        if (event.target === row.current && aimed.current) open(-1);
      }}
    >
      {topics.map(({ category, count }, index) => (
        <CategoryCard
          key={category.id}
          category={category}
          trackCount={count}
          focused={index === focused}
          onClick={() => open(index)}
        />
      ))}
    </div>
  );
}

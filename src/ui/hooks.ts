import type { RefObject } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { closeOverlay, openOverlay, overlays } from '../app/nav';
import { today, type LocalDate } from '../domain/localDate';

/**
 * Hiện / ẩn có hiệu ứng: [mounted] còn vẽ (kể cả lúc đang ẩn dần), [shown] là trạng thái đích để CSS chuyển dần.
 * Mở thì vẽ trước ở trạng thái ẩn rồi mới bật [shown], để trình duyệt có cái mà chuyển.
 */
export function usePresence(open: boolean, exitMs: number): { mounted: boolean; shown: boolean } {
  const [mounted, setMounted] = useState(open);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (open) {
      setMounted(true);
      let inner = 0;
      const outer = requestAnimationFrame(() => {
        inner = requestAnimationFrame(() => setShown(true));
      });
      return () => {
        cancelAnimationFrame(outer);
        cancelAnimationFrame(inner);
      };
    }
    setShown(false);
    const timer = window.setTimeout(() => setMounted(false), exitMs);
    return () => window.clearTimeout(timer);
  }, [open, exitMs]);
  return { mounted: mounted || open, shown: shown && open };
}

/** Kích thước (px) của phần tử, đo lại mỗi khi đổi. */
export function useElementSize<T extends Element>(): [RefObject<T>, { width: number; height: number }] {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const update = () => {
      const rect = element.getBoundingClientRect();
      setSize((old) => (old.width === rect.width && old.height === rect.height ? old : { width: rect.width, height: rect.height }));
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return [ref, size];
}

/** Giờ hiện tại (Date.now()), cập nhật mỗi [intervalMs] khi [enabled]. */
export function useNow(intervalMs: number, enabled: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!enabled) return;
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(timer);
  }, [intervalMs, enabled]);
  return now;
}

/** Hôm nay; trang mở qua nửa đêm thì tự đổi. */
export const useToday = (): LocalDate => today(new Date(useNow(60_000, true)));

/**
 * Một lớp phủ (bảng kéo lên…) gắn với lịch sử trình duyệt: mở là thêm một mục lịch sử, nên nút quay lại của điện
 * thoại đóng bảng trước.
 */
export function useOverlay(id: string): { open: boolean; show: () => void; hide: () => void } {
  return {
    open: overlays.value.includes(id),
    show: () => openOverlay(id),
    hide: () => closeOverlay(id),
  };
}

/** Bác chạm đúp thì hai lần chạm cách nhau chưa tới chừng này. */
export const DOUBLE_TAP_MS = 500;

/**
 * Phần vừa hiện ra, hay [view] vừa đổi, thì bỏ qua cú chạm tới ngay sau đó: bác chạm đúp một nút, lần chạm thứ hai rơi
 * vào nút khác vừa hiện ra đúng chỗ ấy. Đặt hàm trả về vào onClickCapture của phần đó.
 */
export function useIgnoreDoubleTap(view: unknown): (event: Event) => void {
  const seen = useRef(view);
  const changedAt = useRef(Date.now());
  if (seen.current !== view) {
    seen.current = view;
    changedAt.current = Date.now();
  }
  return (event) => {
    if (Date.now() - changedAt.current >= DOUBLE_TAP_MS) return;
    event.preventDefault();
    event.stopPropagation();
  };
}

/**
 * Lớp phủ đang mở này có nằm trên cùng không. Lúc mở, nhớ số lớp phủ đang mở (gồm cả lớp này); có lớp khác mở chồng lên
 * thì số đó tăng và lớp này bị che: đặt nó "inert" (không bấm, không Tab tới, trình đọc màn hình không đọc).
 */
export function useIsTopOverlay(open: boolean): boolean {
  const depthWhenOpened = useRef(0);
  const count = overlays.value.length;
  if (!open) depthWhenOpened.current = 0;
  else if (depthWhenOpened.current === 0) depthWhenOpened.current = count;
  return open && count <= depthWhenOpened.current;
}

/** Hàm gọi lại mới nhất, dùng trong hiệu ứng chỉ chạy một lần mà không giữ hàm cũ. */
export function useLatest<T>(value: T): { readonly current: T } {
  const ref = useRef(value);
  ref.current = value;
  return ref;
}

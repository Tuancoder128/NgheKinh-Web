import { useEffect, useState } from 'preact/hooks';
import { isPhone } from '../../app/install';
import { overlays } from '../../app/nav';
import type { ChantPace } from '../../domain/pace';
import { prepareBell, suspendBell } from '../../reading/bell';
import { reportChanting, type PracticeTimer } from '../../reading/practice';
import type { ReadAlongSession } from '../../reading/readAlong';
import { useLatest } from '../hooks';

/**
 * Số khung hình chờ sau khi màn hình đọc hiện lại, trước khi chữ chạy tiếp (PauseWhileHidden.kt bên Android): đủ để
 * lệnh mở màn khác, mở trình phát được xử lý xong, mà người dùng không thấy chậm.
 */
const SETTLE_FRAMES = 4;

/** Trang đang hiện trước mặt người dùng (không ở thẻ khác, không tắt màn hình). */
export function usePageVisible(): boolean {
  const [visible, setVisible] = useState(() => document.visibilityState === 'visible');
  useEffect(() => {
    const update = () => setVisible(document.visibilityState === 'visible');
    document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, []);
  return visible;
}

/**
 * Giữ màn hình sáng khi [enabled] (đặt máy trên bàn thờ mà tụng, không phải chạm cho màn hình khỏi tắt). Trang khuất
 * thì trình duyệt tự thôi giữ, hiện lại thì xin giữ lại.
 */
export function useWakeLock(enabled: boolean): void {
  useEffect(() => {
    if (!enabled || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let released = false;
    navigator.wakeLock
      .request('screen')
      .then((sentinel) => {
        if (released) void sentinel.release().catch(() => {});
        else lock = sentinel;
      })
      .catch(() => {});
    return () => {
      released = true;
      void lock?.release().catch(() => {});
    };
  }, [enabled]);
}

/**
 * Trên điện thoại, máy tính bảng, màn đọc (bài tụng, văn khấn) hiện kín màn hình như bên Android: ẩn thanh địa chỉ, thanh
 * công cụ của trình duyệt và thanh điều hướng của máy (Fullscreen API), chữ kinh được thêm chỗ. Rời màn đọc thì trở lại
 * như cũ.
 *
 * Trình duyệt chỉ cho vào kín màn hình ngay sau khi bác bấm: mở bài từ một thẻ thì vào luôn; mở lại trang hay mở từ
 * đường dẫn thì vào ở lần chạm đầu tiên trên màn. Bác tự thoát (vuốt từ mép màn hình, nút quay lại của máy) thì thôi,
 * không vào lại tới lần mở bài sau. iPhone chưa cho trang web hiện kín màn hình (trừ khi thêm vào màn hình chính).
 *
 * @param active màn đọc này đang ở trên cùng các màn đã mở
 */
export function useFullscreenWhileReading(active: boolean): void {
  useEffect(() => {
    const root = document.documentElement;
    if (!active || !isPhone || !document.fullscreenEnabled || typeof root.requestFullscreen !== 'function') return;
    let entered = false;
    let declined = false;
    const enter = () => {
      if (declined || document.fullscreenElement) return;
      root.requestFullscreen({ navigationUI: 'hide' }).then(
        () => {
          entered = true;
        },
        () => {},
      );
    };
    const onChange = () => {
      if (document.fullscreenElement || !entered) return;
      entered = false;
      // Thoát lúc trang còn hiện (vuốt, nút quay lại của máy) là bác muốn thôi; trang khuất thì trình duyệt tự thoát.
      if (document.visibilityState === 'visible') declined = true;
    };
    // Chạm vào đâu trên màn cũng vào kín màn hình (nếu chưa), trừ nút sắp rời màn đọc (data-no-fullscreen), kẻo màn
    // hình chớp lên rồi thoát ngay.
    const onTap = (event: Event) => {
      if (event.target instanceof Element && event.target.closest('[data-no-fullscreen]')) return;
      enter();
    };
    document.addEventListener('fullscreenchange', onChange);
    document.addEventListener('click', onTap, true);
    enter();
    return () => {
      document.removeEventListener('fullscreenchange', onChange);
      document.removeEventListener('click', onTap, true);
      if (entered && document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    };
  }, [active]);
}

/**
 * Những việc chung của màn hình đọc (văn khấn, bài tụng) theo lúc màn hình hiện hay khuất:
 * - đếm thời gian đọc cho nhật ký công phu khi màn hình đang hiện;
 * - khuất (sang thẻ khác, tắt màn hình, có cuộc gọi, mở màn khác lên trên) thì chữ đang tự chạy dừng lại; hiện lại thì
 *   tụng tiếp từ câu đó, trừ khi trình phát đang che lên;
 * - báo đang tụng để thanh phát nhỏ ẩn đi; giữ màn hình sáng; tạo sẵn tiếng chuông;
 * - trên điện thoại, hiện kín màn hình khi màn này ở trên cùng.
 *
 * @param active màn hình này đang ở trên cùng các màn đã mở
 */
export function useReadingLifecycle({
  screenKey,
  active,
  session,
  practice,
  pace,
}: {
  screenKey: number;
  active: boolean;
  session: ReadAlongSession;
  practice: PracticeTimer;
  pace: () => ChantPace;
}): void {
  const visible = usePageVisible();
  const shown = active && visible;
  const follow = session.state.value;
  const chanting = shown && (follow.pacing || follow.stepping);
  const latest = useLatest({ active, pace });

  useEffect(() => {
    reportChanting(screenKey, chanting);
  }, [chanting]);
  useWakeLock(shown);
  useFullscreenWhileReading(active);

  useEffect(() => {
    prepareBell();
    return () => {
      session.dispose();
      practice.stop();
      reportChanting(screenKey, false);
      suspendBell();
    };
  }, []);

  useEffect(() => {
    if (!shown) {
      practice.stop();
      session.pauseWhileHidden();
      suspendBell();
      return;
    }
    practice.start();
    let frames = 0;
    let frame = 0;
    const settle = () => {
      if (++frames < SETTLE_FRAMES) {
        frame = requestAnimationFrame(settle);
        return;
      }
      const onTop = latest.current.active && !overlays.peek().includes('player');
      session.resumeAfterHidden(onTop, () => latest.current.pace());
    };
    frame = requestAnimationFrame(settle);
    return () => cancelAnimationFrame(frame);
  }, [shown]);
}

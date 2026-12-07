import { signal } from '@preact/signals';

/** Thẻ báo mạng ở đáy trang; null là không báo gì. */
export type NetworkNotice = 'offline' | 'backOnline';

/** Mất mạng quá chừng này mới báo, để lúc máy chuyển từ Wi-Fi sang 4G không báo nhầm. */
const OFFLINE_NOTICE_DELAY_MS = 2_000;
/** Có mạng lại thì báo chừng này rồi ẩn. */
const BACK_ONLINE_NOTICE_MS = 4_000;

export const isOnline = signal(navigator.onLine);
export const networkNotice = signal<NetworkNotice | null>(null);

let timer: number | undefined;
/** Đã báo mất mạng lần này (kể cả khi bác đã đóng thẻ): có mạng lại thì báo. */
let offlineShown = false;

function onOffline(): void {
  isOnline.value = false;
  window.clearTimeout(timer);
  timer = window.setTimeout(() => {
    if (navigator.onLine) return;
    // Lần mất mạng mới: báo lại, dù lần trước đã đóng thẻ.
    offlineShown = true;
    networkNotice.value = 'offline';
  }, OFFLINE_NOTICE_DELAY_MS);
}

function onOnline(): void {
  isOnline.value = true;
  window.clearTimeout(timer);
  if (!offlineShown) {
    networkNotice.value = null;
    return;
  }
  offlineShown = false;
  networkNotice.value = 'backOnline';
  timer = window.setTimeout(() => {
    networkNotice.value = null;
  }, BACK_ONLINE_NOTICE_MS);
}

/** Bấm ✕ trên thẻ: ẩn tới lần mất mạng sau. */
export function closeNetworkNotice(): void {
  if (networkNotice.value === 'backOnline') window.clearTimeout(timer);
  networkNotice.value = null;
}

export function startNetworkMonitor(): void {
  window.addEventListener('offline', onOffline);
  window.addEventListener('online', onOnline);
  if (!navigator.onLine) onOffline();
}

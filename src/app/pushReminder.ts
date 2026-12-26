import { effect, signal } from '@preact/signals';
import { catalogIndex, type CatalogIndex } from '../data/catalog';
import { showText } from '../data/messages';
import type { Chant } from '../data/model';
import {
  chantProgress,
  prayerProfile,
  progressFraction,
  pushRegistration,
  remindedMemorials,
  reminderSettings,
  setPushRegistration,
} from '../data/userData';
import { timeLabel } from '../domain/dates';
import { isoDate, plusDays, today } from '../domain/localDate';
import { FAMILY_PRAYER_ID, memorialNotices } from '../domain/memorialDays';
import type { ReminderSettings } from '../domain/reminderCalendar';
import { specialDayOf } from '../domain/specialDays';
import { callName, percentLabel } from '../domain/text';
import { chantingNow } from '../reading/practice';
import { openChant, openPrayer } from './actions';
import { inAppBrowser, isIos, isPhone, launchedStandalone } from './install';
import { screens } from './nav';
import { PUSH_KEY, PUSH_SERVER } from './pushConfig';

// Báo đúng giờ tụng kinh, kể cả khi đã đóng trang (ChantReminders.kt bên Android). Trình duyệt không cho trang tự hẹn
// giờ, nên máy chủ nhắc tụng (push-server/, chạy trên Cloudflare) giữ giờ nhắc của từng máy, tới giờ thì gửi một tín
// hiệu trống; service worker (public/push-sw.js) nhận rồi hiện lời nhắc. Máy chủ chỉ biết địa chỉ nhận thông báo do
// trình duyệt cấp, giờ nhắc và múi giờ. Tên bác, bài đang tụng dở, ngày giỗ trong nhà để sẵn trong máy cho service
// worker đọc (writeNotice).

/**
 * Báo đúng giờ được không ở nơi đang mở trang:
 * - ready: bật được, hay đang bật;
 * - ios: iPhone, iPad mở bằng Safari: chỉ bật được khi mở từ biểu tượng trên màn hình chính (iOS 16.4 trở lên);
 * - inApp: đang mở trong Zalo, Facebook…;
 * - blocked: thông báo của trang đang bị chặn;
 * - none: trình duyệt không có phần này, hay trang chưa có máy chủ. Khi đó nhắc bằng lịch của điện thoại.
 */
export type PushWay = 'ready' | 'ios' | 'inApp' | 'blocked' | 'none';

function currentWay(): PushWay {
  // Bản chạy thử (npm run dev) không có service worker.
  if (PUSH_SERVER === '' || !import.meta.env.PROD) return 'none';
  if (inAppBrowser != null) return 'inApp';
  if (!('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window)) {
    return isIos && !launchedStandalone.peek() ? 'ios' : 'none';
  }
  return Notification.permission === 'denied' ? 'blocked' : 'ready';
}

export const pushWay = signal<PushWay>(currentWay());

/** Đang bật, tắt hay gửi thử: thẻ trong Cài đặt chờ xong mới cho bấm tiếp. */
export const pushBusy = signal(false);

/** Đổi cách nhắc rồi mà chưa báo được cho máy chủ (mất mạng): máy chủ còn nhắc theo giờ cũ. */
export const pushOutdated = signal(false);

/** Vừa gửi thử xong: thẻ chỉ thêm chỗ xem khi bác không thấy gì (máy đang tắt thông báo thì trang không biết được). */
export const pushTested = signal(false);

/** "điện thoại" hay "máy tính", tuỳ nơi đang mở trang. */
export const DEVICE = isPhone ? 'điện thoại' : 'máy tính';

/** "7 giờ tối mỗi ngày"; null khi bác không chọn ngày nào để nhắc. */
export function reminderTimeLabel(settings: ReminderSettings): string | null {
  const time = timeLabel(settings.hour, settings.minute);
  if (settings.daily) return `${time} mỗi ngày`;
  return settings.specialDays ? `${time} ngày rằm, mùng 1 và ngày vía` : null;
}

const NOTICE_CACHE = 'nk-nhac-tung';
/** Lời nhắc để sẵn những ngày rằm, mùng 1, ngày vía, ngày giỗ trong chừng này ngày tới. */
const DAYS_AHEAD = 400;
/** Bác đang chọn giờ hay đang tụng thì chờ ngớt chừng này rồi mới lưu, không lưu theo từng lần đổi. */
const SETTLE_MS = 1500;
/** Chừng này ngày báo lại máy chủ một lần dù không đổi gì, phòng khi máy chủ đã quên máy này. */
const REFRESH_DAYS = 7;
const CALL_TIMEOUT_MS = 15_000;
/** Chờ trình duyệt tới chừng này: lần đầu, xin địa chỉ nhận thông báo có khi mất hơn nửa phút (Chrome mới cài). */
const BROWSER_TIMEOUT_MS = 60_000;

/** Gọi máy chủ. [leaving]: bác đang rời trang, trình duyệt gửi nốt dù trang đã đóng. */
async function call(path: string, body: object, leaving = false): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), CALL_TIMEOUT_MS);
  try {
    return await fetch(PUSH_SERVER + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      keepalive: leaving,
      signal: controller.signal,
    });
  } finally {
    window.clearTimeout(timer);
  }
}

/** Cách nhắc gửi cho máy chủ: những gì bác chọn, kèm múi giờ của máy. */
const currentPlan = () => ({
  ...reminderSettings.peek(),
  timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
});

/** Chờ trình duyệt làm xong [work], quá lâu thì báo lỗi, để thẻ không kẹt mãi ở "Đang bật…". */
function inTime<T>(work: Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error('trình duyệt không trả lời')), BROWSER_TIMEOUT_MS);
    work.then(resolve, reject).finally(() => window.clearTimeout(timer));
  });
}

/** Địa chỉ nhận thông báo cấp cho khoá khác (máy chủ đã cài lại): phải xin địa chỉ mới. */
function fromOtherServer(subscription: PushSubscription): boolean {
  const key = subscription.options.applicationServerKey;
  if (!key) return false;
  const text = btoa(String.fromCharCode(...new Uint8Array(key)));
  return text.replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '') !== PUSH_KEY;
}

/** Địa chỉ nhận thông báo của máy này, chưa có thì xin trình duyệt cấp; null khi bác chưa cho phép thông báo. */
async function subscribe(): Promise<PushSubscription | null> {
  // Lần đầu mở trang, service worker phải tải xong phần lưu sẵn thì mới chạy.
  const { pushManager } = await inTime(navigator.serviceWorker.ready);
  const existing = await pushManager.getSubscription();
  if (existing && !fromOtherServer(existing)) return existing;
  await existing?.unsubscribe();
  if (Notification.permission !== 'granted') return null;
  return inTime(pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: PUSH_KEY }));
}

/** Báo máy chủ địa chỉ của máy này và cách nhắc đang chọn. */
async function register(endpoint: string, leaving = false): Promise<void> {
  const plan = currentPlan();
  const known = pushRegistration.peek()?.endpoint;
  const response = await call('/nhac', { ...plan, endpoint, replaces: known === endpoint ? undefined : known }, leaving);
  if (!response.ok) throw new Error(`/nhac: ${response.status}`);
  setPushRegistration({ endpoint, plan: JSON.stringify(plan), at: new Date().toISOString() });
}

/** Việc với máy chủ làm lần lượt: đang báo giờ mới mà bác bấm "Tắt nhắc" thì tắt sau cùng, không bị bật lại. */
let queue: Promise<unknown> = Promise.resolve();

function inOrder<T>(work: () => Promise<T>): Promise<T> {
  const result = queue.then(work);
  queue = result.catch(() => {});
  return result;
}

/** Bác bấm một nút của thẻ: làm [work], lỗi thì báo [failed]. Đang làm việc khác thì thôi. */
async function onTap(work: () => Promise<void>, failed: string): Promise<void> {
  if (pushBusy.peek()) return;
  pushBusy.value = true;
  try {
    await work();
  } catch (error) {
    console.warn('Nhắc tụng kinh', error);
    showText(navigator.onLine ? failed : 'Máy đang mất mạng. Có mạng rồi bác bấm lại nhé.', true);
  } finally {
    pushBusy.value = false;
  }
}

/** Bật báo đúng giờ trên máy này. Gọi ngay trong lần bấm của bác: iPhone chỉ cho hỏi quyền thông báo lúc đó. */
export function enablePushReminder(): Promise<void> {
  return onTap(async () => {
    const permission = await Notification.requestPermission();
    pushWay.value = currentWay();
    if (permission === 'default') {
      showText('Chưa bật được vì bác chưa cho phép thông báo. Bác bấm lại, rồi chọn “Cho phép” nhé.', true);
    }
    if (permission !== 'granted') return;
    await inOrder(async () => {
      const subscription = await subscribe();
      if (!subscription) throw new Error('không có địa chỉ nhận thông báo');
      await register(subscription.endpoint);
    });
    await writeNotice();
    const time = reminderTimeLabel(reminderSettings.peek());
    showText(time ? `Đã bật nhắc tụng kinh, lúc ${time}.` : 'Đã bật nhắc tụng kinh.', true);
  }, 'Chưa bật được nhắc tụng. Bác thử lại sau ít phút, hoặc thêm vào lịch nhé.');
}

/** Thôi báo trên máy này. Mất mạng vẫn tắt được: địa chỉ đã bỏ thì máy chủ gửi tới cũng không hiện nữa. */
export function disablePushReminder(): Promise<void> {
  return onTap(async () => {
    await inOrder(async () => {
      const endpoint = pushRegistration.peek()?.endpoint;
      const registration = await navigator.serviceWorker.getRegistration();
      const subscription = await registration?.pushManager.getSubscription();
      const dropped = subscription ? await subscription.unsubscribe().catch(() => false) : true;
      const told = await call('/nhac/tat', { endpoint }).then(
        (response) => response.ok,
        () => false,
      );
      if (!dropped && !told) throw new Error('chưa bỏ được địa chỉ nhận thông báo');
      setPushRegistration(null);
    });
    pushTested.value = false;
    showText('Đã tắt nhắc tụng kinh trên máy này.');
  }, 'Chưa tắt được. Bác thử lại sau ít phút nhé.');
}

/** Nhờ máy chủ gửi thử ngay một thông báo, đi đúng đường của lời nhắc thật. */
export function sendTestReminder(): Promise<void> {
  return onTap(async () => {
    const response = await inOrder(async () => {
      const endpoint = pushRegistration.peek()?.endpoint;
      if (!endpoint) throw new Error('chưa bật');
      await writeNotice();
      const first = await call('/nhac/thu', { endpoint });
      if (first.status !== 404) return first;
      // Máy chủ không còn nhớ máy này: báo lại rồi gửi.
      await register(endpoint);
      return call('/nhac/thu', { endpoint });
    });
    if (response.ok) {
      pushTested.value = true;
      showText(`Đã gửi thử. Ít giây nữa ${DEVICE} sẽ báo, bác xem ở chỗ hiện thông báo nhé.`, true);
    } else if (response.status === 429) showText('Vừa gửi thử rồi. Bác chờ một phút rồi bấm lại nhé.', true);
    else throw new Error(`/nhac/thu: ${response.status}`);
  }, 'Chưa gửi thử được. Bác tắt nhắc rồi bật lại xem sao nhé.');
}

/** Báo máy chủ khi cách nhắc, múi giờ hay địa chỉ của máy đã đổi, hay lâu chưa báo. Mất mạng thì lần sau báo tiếp. */
async function sync(): Promise<void> {
  const saved = pushRegistration.peek();
  if (!saved) return;
  const outdated = () => pushRegistration.peek()?.plan !== JSON.stringify(currentPlan());
  try {
    const subscription = await subscribe();
    if (!subscription) {
      // Bác đã tắt thông báo của trang trong trình duyệt: thẻ trong Cài đặt trở lại như chưa bật.
      setPushRegistration(null);
      return;
    }
    const old = Date.now() - Date.parse(saved.at) > REFRESH_DAYS * 86_400_000;
    if (subscription.endpoint !== saved.endpoint || old || outdated()) await register(subscription.endpoint);
  } catch (error) {
    console.warn('Chưa báo được cách nhắc mới cho máy chủ', error);
  } finally {
    pushOutdated.value = pushRegistration.peek() !== null && outdated();
  }
}

interface NoticeChant {
  readonly id: string;
  readonly title: string;
}

const noticeChant = (chant: Chant | undefined): NoticeChant | null =>
  chant && chant.trackIds.length === 0 ? { id: chant.id, title: chant.title } : null;

/** Bài đang tụng dở gần nhất, như hàng "Tụng tiếp" ở Trang chủ. */
function chantInProgress(index: CatalogIndex): (NoticeChant & { readonly percent: string }) | null {
  for (const [id, saved] of chantProgress.peek()) {
    const chant = noticeChant(index.chantById.get(id));
    if (chant) return { ...chant, percent: percentLabel(progressFraction(saved)) };
  }
  return null;
}

/** Ngày rằm, mùng 1, ngày vía sắp tới, kèm bài hợp ngày. */
function upcomingDays(index: CatalogIndex): Record<string, { title: string; chant: NoticeChant | null }> {
  const days: Record<string, { title: string; chant: NoticeChant | null }> = {};
  for (let ahead = 0; ahead <= DAYS_AHEAD; ahead++) {
    const date = plusDays(today(), ahead);
    const day = specialDayOf(date);
    if (day) {
      days[isoDate(date)] = {
        title: day.title,
        chant: noticeChant(day.chantId ? index.chantById.get(day.chantId) : undefined),
      };
    }
  }
  return days;
}

/** Lời nhắc trước ngày giỗ và đúng ngày giỗ, kèm bài văn khấn mời đọc hôm đó. */
function upcomingMemorials(index: CatalogIndex) {
  const prayer = index.prayerById.get(FAMILY_PRAYER_ID);
  const invited = prayer ? { id: prayer.id, title: prayer.title } : null;
  return Object.fromEntries(
    Object.entries(memorialNotices(remindedMemorials.peek(), today(), DAYS_AHEAD)).map(
      ([day, { title, text, today: onTheDay }]) => [day, { title, text, prayer: onTheDay ? invited : null }],
    ),
  );
}

/** Để sẵn trong máy những gì service worker cần để ghi lời nhắc (đọc ở public/push-sw.js). */
async function writeNotice(): Promise<void> {
  const index = catalogIndex.peek();
  if (!index) return;
  const { name, dharmaName } = prayerProfile.peek();
  const notice = {
    server: PUSH_SERVER,
    key: PUSH_KEY,
    settings: currentPlan(),
    name: callName(name, dharmaName),
    chant: chantInProgress(index),
    days: upcomingDays(index),
    memorials: upcomingMemorials(index),
  };
  const cache = await caches.open(NOTICE_CACHE);
  // Không dùng Response.json(): iOS 16 báo được đúng giờ nhưng chưa có hàm đó.
  const file = new Response(JSON.stringify(notice), { headers: { 'Content-Type': 'application/json' } });
  await cache.put(new URL('nhac-tung.json', document.baseURI).href, file);
}

/** Bác bấm thông báo lúc Nghe Kinh đang mở: mở bài trong lời nhắc. Đang tụng thì để yên, không ngắt ngang. */
function openFromNotice(hash: string): void {
  const [, kind, code, resume] = /^#\/(tung-kinh|van-khan)\/([^/]+)(\/tiep)?$/.exec(hash) ?? [];
  if (!code || chantingNow.peek()) return;
  const id = decodeURIComponent(code);
  const screen = kind === 'van-khan' ? 'prayer' : 'chant';
  const top = screens.peek().at(-1)?.route;
  if (top?.name === screen && top.id === id) return;
  if (screen === 'prayer') openPrayer(id);
  else openChant(id, resume !== undefined);
}

/** Bác đổi giờ xong là khoá máy hay đóng trang ngay: báo máy chủ luôn, không chờ, kẻo tới giờ mới chọn lại không nhắc. */
function saveBeforeLeaving(): void {
  const saved = pushRegistration.peek();
  // Đang tắt nhắc (hay đang bật, gửi thử) thì thôi, kẻo tắt xong lại bị bật.
  if (!saved || pushBusy.peek() || saved.plan === JSON.stringify(currentPlan())) return;
  // Gửi thẳng, không xếp hàng sau việc đang dở (inOrder): trang đóng rồi thì không còn lúc nào khác để gửi.
  register(saved.endpoint, true).catch((error: unknown) => {
    // Lần mở trang sau báo lại (sync).
    console.warn('Chưa báo được cách nhắc mới cho máy chủ', error);
  });
}

/**
 * Theo dõi để lời nhắc luôn đúng: cách nhắc, tên bác, bài đang tụng dở, ngày giỗ, địa chỉ của máy. Gọi một lần lúc mở
 * trang.
 */
export function startPushReminder(): void {
  if (pushWay.peek() !== 'ready' && pushWay.peek() !== 'blocked') return;
  navigator.serviceWorker.addEventListener('message', (event: MessageEvent<{ type?: string; hash?: string } | null>) => {
    if (event.data?.type === 'nhac-tung' && event.data.hash) openFromNotice(event.data.hash);
  });

  let syncTimer: number | undefined;
  effect(() => {
    void reminderSettings.value;
    window.clearTimeout(syncTimer);
    if (pushRegistration.value) syncTimer = window.setTimeout(() => void inOrder(sync), SETTLE_MS);
  });

  let noticeTimer: number | undefined;
  const saveNotice = () => {
    window.clearTimeout(noticeTimer);
    noticeTimer = undefined;
    writeNotice().catch((error: unknown) => console.warn('Chưa để sẵn được lời nhắc', error));
  };
  effect(() => {
    void [reminderSettings.value, prayerProfile.value, chantProgress.value, remindedMemorials.value, catalogIndex.value];
    window.clearTimeout(noticeTimer);
    noticeTimer = pushRegistration.value ? window.setTimeout(saveNotice, SETTLE_MS) : undefined;
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      // Bác rời trang ngay sau khi tụng, đổi giờ hay sửa tên: lưu luôn, không chờ.
      if (noticeTimer !== undefined) saveNotice();
      saveBeforeLeaving();
      return;
    }
    // Bác vừa đổi quyền thông báo trong cài đặt của máy rồi quay lại.
    pushWay.value = currentWay();
    void inOrder(sync);
  });
  window.addEventListener('online', () => void inOrder(sync));
}

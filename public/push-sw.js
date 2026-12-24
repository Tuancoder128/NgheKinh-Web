// Nhắc tụng kinh (ChantReminders.kt bên Android): service worker của trang (sw.js, do vite-plugin-pwa tạo) nạp tệp này.
// Tới giờ, máy chủ nhắc tụng (push-server/) gửi một tín hiệu trống tới điện thoại; tệp này tự ghi lời nhắc, từ những gì
// trang đã để sẵn trong Cache Storage "nk-nhac-tung" (src/app/pushReminder.ts): tên bác (thẻ "Người tụng, người khấn"),
// bài đang tụng dở, các ngày rằm, mùng 1, ngày vía sắp tới. Bấm vào thông báo thì mở đúng bài đó. Tên bác, bài bác đang
// tụng vì thế không rời khỏi máy của bác.

const REMINDER_CACHE = 'nk-nhac-tung';
const REMINDER_FILE = new URL('nhac-tung.json', self.registration.scope).href;

async function readReminder() {
  try {
    const saved = await (await caches.open(REMINDER_CACHE)).match(REMINDER_FILE);
    return saved ? await saved.json() : {};
  } catch {
    return {};
  }
}

/** "2026-12-25" theo giờ của máy. */
function todayIso() {
  const now = new Date();
  const pad = (value) => String(value).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** "buổi tối" theo giờ của máy, chia buổi như lời chào ở Trang chủ (greeting trong src/domain/dates.ts). */
function partOfDay() {
  const hour = new Date().getHours();
  if (hour >= 4 && hour <= 10) return 'buổi sáng';
  if (hour >= 11 && hour <= 13) return 'buổi trưa';
  if (hour >= 14 && hour <= 17) return 'buổi chiều';
  return 'buổi tối';
}

/** Lời mời, và chỗ mở khi bấm: ngày rằm, ngày vía thì bài hợp ngày; không thì bài đang tụng dở (như bên Android). */
function inviteOf(chantOfDay, chant) {
  if (chantOfDay) {
    return [`Mời bác tụng ${chantOfDay.title} nhé.`, `#/tung-kinh/${encodeURIComponent(chantOfDay.id)}`];
  }
  if (!chant) return ['Mời bác chạm vào đây để tụng kinh, niệm Phật nhé.', '#/'];
  // Mới tụng vài câu của bài dài thì là "0%": không nói ra.
  const done = /^[1-9]\d?%$/.test(chant.percent) ? `, bác đã tụng được ${chant.percent} rồi` : '';
  return [`Mời bác tụng tiếp ${chant.title} nhé${done}.`, `#/tung-kinh/${encodeURIComponent(chant.id)}/tiep`];
}

/**
 * Lời nhắc gọi tên bác nếu trong Cài đặt đã có: "Bác An ơi, đến giờ tụng kinh rồi ạ". Tên ngày rằm, ngày vía nằm ở phần
 * dưới, vì dòng trên cùng dài quá thì điện thoại cắt bớt.
 */
function noticeOf(reminder) {
  const day = reminder.settings?.specialDays ? reminder.days?.[todayIso()] : undefined;
  const [invite, hash] = inviteOf(day?.chant, reminder.chant);
  const body = `${invite} Chúc bác ${partOfDay()} an lạc.`;
  return {
    title: `${reminder.name ? `Bác ${reminder.name}` : 'Bác'} ơi, đến giờ tụng kinh rồi ạ`,
    body: day ? `${day.title}. ${body}` : body,
    hash,
  };
}

self.addEventListener('push', (event) => {
  // Lần nào nhận tín hiệu cũng phải hiện thông báo: Safari, Chrome thu lại quyền của trang nào nhận mà im lặng.
  event.waitUntil(
    readReminder().then((reminder) => {
      const { title, body, hash } = noticeOf(reminder);
      return self.registration.showNotification(title, {
        body,
        lang: 'vi',
        icon: 'icons/icon-192.png',
        badge: 'icons/badge-96.png',
        // Lời nhắc mới thay lời nhắc cũ bác chưa bấm, và vẫn kêu.
        tag: 'nhac-tung',
        renotify: true,
        data: { hash },
      });
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(openPage(event.notification.data?.hash ?? '#/'));
});

/** Nghe Kinh đang mở thì đưa lên trước, trang tự mở bài (pushReminder.ts); chưa mở thì mở trang ở bài đó. */
async function openPage(hash) {
  const scope = self.registration.scope;
  const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  const page = windows.find((client) => client.url.startsWith(scope));
  if (!page) return self.clients.openWindow(scope + hash);
  page.postMessage({ type: 'nhac-tung', hash });
  return page.focus();
}

// Trình duyệt đổi địa chỉ nhận thông báo (hiếm): báo máy chủ địa chỉ mới, kẻo từ đó thôi nhắc mà bác không biết.
self.addEventListener('pushsubscriptionchange', (event) => {
  event.waitUntil(
    readReminder().then(async ({ server, key, settings }) => {
      if (!server || !key || !settings) return;
      const subscription =
        event.newSubscription ??
        (await self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }));
      await fetch(`${server}/nhac`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...settings,
          endpoint: subscription.endpoint,
          replaces: event.oldSubscription?.endpoint,
        }),
      });
    }),
  );
});

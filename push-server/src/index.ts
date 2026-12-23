import { isTimeZone, nextReminder, type Plan } from './schedule';
import { publicKeyOf, sendPush, sendPushes } from './webPush';

// Máy chủ nhắc tụng kinh của bản web (Cloudflare Workers + D1, gói miễn phí). Trang tĩnh trên GitHub Pages không chạy
// được khi đã đóng, nên tới giờ thì máy chủ này gửi thông báo tới điện thoại, như AlarmManager bên Android.
// - POST /nhac: bật nhắc hay đổi giờ. POST /nhac/tat: tắt. POST /nhac/thu: gửi thử ngay một thông báo.
// - Mỗi phút (scheduled): gửi cho các máy tới giờ.
// - GET /khoa: khoá công khai VAPID, setup.mjs ghi vào trang.

interface Env {
  readonly DB: D1Database;
  /** Địa chỉ trang Nghe Kinh: chỉ trang này được gọi, và là nơi liên lạc ghi trong chữ ký VAPID. */
  readonly SITE: string;
  /** Khoá riêng VAPID (JWK P-256), nằm trong mục bí mật của Cloudflare. */
  readonly VAPID_PRIVATE_KEY: string;
  /** Chỉ khi thử trên máy (.dev.vars): trang khác được gọi, và dịch vụ thông báo giả; mỗi thứ một địa chỉ gốc. */
  readonly DEV_ORIGIN?: string;
  readonly DEV_PUSH_ORIGIN?: string;
}

interface Row {
  readonly endpoint: string;
  readonly daily: number;
  readonly special_days: number;
  readonly minute: number;
  readonly time_zone: string;
  readonly next_at: number;
  readonly tries: number;
}

/** Mỗi phút gửi nhiều nhất chừng này: gói miễn phí cho 50 lần gọi ra ngoài mỗi lần chạy. Còn lại thì phút sau gửi tiếp. */
const BATCH = 45;

/** Trễ quá chừng này phút (máy chủ nghỉ lâu) thì bỏ lần nhắc đó, chờ lần sau: khỏi nhắc lúc bác đã ngủ. */
const MAX_LATE_MINUTES = 60;

/** Dịch vụ thông báo lỗi tạm thời: gửi lại sau 2 phút, nhiều nhất 3 lần. */
const RETRY_MINUTES = 2;
const MAX_TRIES = 3;

const MAX_BODY = 4096;

/** Dịch vụ thông báo của các trình duyệt: Chrome, Samsung Internet, Cốc Cốc (Google), Firefox, Safari, Edge. */
const PUSH_HOSTS =
  /^(fcm\.googleapis\.com|jmt\d+\.google\.com|[a-z0-9.-]+\.push\.services\.mozilla\.com|[a-z0-9.-]+\.push\.apple\.com|[a-z0-9.-]+\.notify\.windows\.com)$/;

const minuteNow = () => Math.floor(Date.now() / 60_000);

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const origin = request.headers.get('Origin') ?? '';
    const allowed = origin === new URL(env.SITE).origin || (env.DEV_ORIGIN !== undefined && origin === env.DEV_ORIGIN);
    const headers: Record<string, string> = allowed
      ? {
          'Access-Control-Allow-Origin': origin,
          'Access-Control-Allow-Methods': 'POST',
          'Access-Control-Allow-Headers': 'Content-Type',
          'Access-Control-Max-Age': '86400',
          Vary: 'Origin',
        }
      : {};
    const reply = (status: number, body: Record<string, unknown>) => Response.json(body, { status, headers });

    if (request.method === 'OPTIONS') return new Response(null, { status: allowed ? 204 : 403, headers });
    if (request.method === 'GET') {
      if (url.pathname === '/khoa') return new Response(publicKeyOf(env.VAPID_PRIVATE_KEY));
      return new Response('Nghe Kinh: máy chủ nhắc tụng kinh.', {
        status: url.pathname === '/' ? 200 : 404,
        headers: { 'Content-Type': 'text/plain; charset=utf-8' },
      });
    }
    if (request.method !== 'POST') return reply(405, { error: 'method' });
    if (!allowed) return reply(403, { error: 'origin' });

    const text = await request.text();
    let body: Record<string, unknown>;
    try {
      const parsed: unknown = text.length <= MAX_BODY ? JSON.parse(text) : null;
      if (!parsed || typeof parsed !== 'object') throw new Error();
      body = parsed as Record<string, unknown>;
    } catch {
      return reply(400, { error: 'body' });
    }
    const endpoint = body.endpoint;
    if (!isEndpoint(endpoint, env)) return reply(400, { error: 'endpoint' });

    switch (url.pathname) {
      case '/nhac':
        return saveReminder(endpoint, body, env, reply);
      case '/nhac/tat':
        await env.DB.prepare('DELETE FROM reminders WHERE endpoint = ?').bind(endpoint).run();
        return reply(200, { ok: true });
      case '/nhac/thu':
        return testReminder(endpoint, env, reply);
      default:
        return reply(404, { error: 'path' });
    }
  },

  async scheduled(controller: ScheduledController, env: Env): Promise<void> {
    await sendDue(env, Math.floor(controller.scheduledTime / 60_000));
  },
} satisfies ExportedHandler<Env>;

type Reply = (status: number, body: Record<string, unknown>) => Response;

/** Chỉ nhận địa chỉ của các dịch vụ thông báo thật: máy chủ này gọi tới địa chỉ đó, không để ai dùng nó gọi đi nơi khác. */
function isEndpoint(value: unknown, env: Env): value is string {
  if (typeof value !== 'string' || value.length > 1500) return false;
  try {
    const url = new URL(value);
    if (env.DEV_PUSH_ORIGIN !== undefined && url.origin === env.DEV_PUSH_ORIGIN) return true;
    return url.protocol === 'https:' && url.port === '' && PUSH_HOSTS.test(url.hostname);
  } catch {
    return false;
  }
}

async function saveReminder(endpoint: string, body: Record<string, unknown>, env: Env, reply: Reply): Promise<Response> {
  const { hour, minute, daily, specialDays, timeZone, replaces } = body;
  const valid =
    Number.isInteger(hour) &&
    (hour as number) >= 0 &&
    (hour as number) < 24 &&
    Number.isInteger(minute) &&
    (minute as number) >= 0 &&
    (minute as number) < 60 &&
    typeof daily === 'boolean' &&
    typeof specialDays === 'boolean' &&
    isTimeZone(timeZone);
  if (!valid) return reply(400, { error: 'settings' });
  const plan: Plan = { daily, specialDays, minute: (hour as number) * 60 + (minute as number), timeZone };
  const nextAt = nextReminder(plan, minuteNow());
  await env.DB.prepare(
    `INSERT INTO reminders (endpoint, daily, special_days, minute, time_zone, next_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (endpoint) DO UPDATE SET daily = excluded.daily, special_days = excluded.special_days,
       minute = excluded.minute, time_zone = excluded.time_zone, next_at = excluded.next_at, tries = 0,
       updated_at = excluded.updated_at`,
  )
    .bind(endpoint, +daily, +specialDays, plan.minute, timeZone, nextAt, new Date().toISOString())
    .run();
  // Trình duyệt vừa đổi địa chỉ nhận thông báo: bỏ địa chỉ cũ, kẻo nhắc hai lần.
  if (typeof replaces === 'string' && replaces !== endpoint) {
    await env.DB.prepare('DELETE FROM reminders WHERE endpoint = ?').bind(replaces).run();
  }
  return reply(200, { ok: true, nextAt: nextAt === null ? null : new Date(nextAt * 60_000).toISOString() });
}

/** Gửi thử ngay một thông báo tới máy đã bật nhắc; mỗi phút một lần. */
async function testReminder(endpoint: string, env: Env, reply: Reply): Promise<Response> {
  const now = minuteNow();
  const claimed = await env.DB.prepare('UPDATE reminders SET tested_at = ? WHERE endpoint = ? AND tested_at < ?')
    .bind(now, endpoint, now)
    .run();
  if (claimed.meta.changes === 0) {
    const known = await env.DB.prepare('SELECT 1 FROM reminders WHERE endpoint = ?').bind(endpoint).first();
    return known ? reply(429, { error: 'wait' }) : reply(404, { error: 'unknown' });
  }
  const outcome = await sendPush(endpoint, env.VAPID_PRIVATE_KEY, env.SITE);
  if (outcome === 'gone') await env.DB.prepare('DELETE FROM reminders WHERE endpoint = ?').bind(endpoint).run();
  return outcome === 'sent' ? reply(200, { ok: true }) : reply(502, { error: outcome });
}

/** Gửi cho các máy tới giờ nhắc lúc [now] (phút). Hẹn lần sau trước khi gửi, để có lỗi giữa chừng cũng không nhắc hai lần. */
async function sendDue(env: Env, now: number): Promise<void> {
  const { results } = await env.DB.prepare('SELECT * FROM reminders WHERE next_at <= ? ORDER BY next_at LIMIT ?')
    .bind(now, BATCH)
    .all<Row>();
  if (results.length === 0) return;

  // Nhiều máy cùng giờ, cùng cách nhắc thì lần sau cũng như nhau: tính một lần.
  const known = new Map<string, number | null>();
  const nextOf = (row: Row) => {
    const key = `${row.daily}${row.special_days} ${row.minute} ${row.time_zone}`;
    let next = known.get(key);
    if (next === undefined) {
      next = nextReminder(
        { daily: row.daily === 1, specialDays: row.special_days === 1, minute: row.minute, timeZone: row.time_zone },
        now,
      );
      known.set(key, next);
    }
    return next;
  };
  await setNext(env, results.map((row) => ({ endpoint: row.endpoint, next: nextOf(row), tries: 0 })));

  const due = results.filter((row) => now - row.next_at <= MAX_LATE_MINUTES);
  const outcomes = await sendPushes(due.map((row) => row.endpoint), env.VAPID_PRIVATE_KEY, env.SITE);
  const gone = due.filter((_, i) => outcomes[i] === 'gone').map((row) => row.endpoint);
  const again = due.filter((row, i) => outcomes[i] === 'retry' && row.tries < MAX_TRIES);
  if (gone.length > 0) {
    await env.DB.prepare('DELETE FROM reminders WHERE endpoint IN (SELECT value FROM json_each(?))')
      .bind(JSON.stringify(gone))
      .run();
  }
  if (again.length > 0) {
    await setNext(env, again.map((row) => ({ endpoint: row.endpoint, next: now + RETRY_MINUTES, tries: row.tries + 1 })));
  }
  const sent = outcomes.filter((outcome) => outcome === 'sent').length;
  // Người quản lý xem dòng này ở Cloudflare (README, mục "Quản lý máy chủ").
  console.log(
    `Tới giờ ${results.length} máy: đã gửi ${sent}, máy đã gỡ ${gone.length}, chờ gửi lại ${again.length}, ` +
      `không gửi được ${due.length - sent - gone.length - again.length}, bỏ vì trễ ${results.length - due.length}`,
  );
}

/** Ghi lần nhắc kế tiếp cho nhiều máy bằng một câu lệnh (gói miễn phí giới hạn số câu lệnh mỗi lần chạy). */
async function setNext(
  env: Env,
  items: readonly { readonly endpoint: string; readonly next: number | null; readonly tries: number }[],
): Promise<void> {
  await env.DB.prepare(
    `UPDATE reminders SET next_at = item.next, tries = item.tries
     FROM (SELECT value ->> 'endpoint' AS endpoint, value ->> 'next' AS next, value ->> 'tries' AS tries
           FROM json_each(?)) AS item
     WHERE reminders.endpoint = item.endpoint`,
  )
    .bind(JSON.stringify(items))
    .run();
}

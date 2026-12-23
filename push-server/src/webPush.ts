// Gửi thông báo qua dịch vụ của trình duyệt (Web Push, RFC 8030), ký bằng khoá VAPID (RFC 8292). Thông báo gửi đi không
// kèm chữ nào: service worker của trang (public/push-sw.js) tự ghi lời nhắc từ dữ liệu trên máy của bác. Nhờ vậy máy chủ
// không cần biết bác đang tụng bài gì, cũng khỏi phải mã hoá từng tin (gói miễn phí chỉ có 10 ms tính toán mỗi lần chạy).

/** sent: đã nhận; gone: máy đã gỡ, đã chặn thông báo; retry: lỗi tạm thời; refused: bị từ chối (xem nhật ký). */
export type PushOutcome = 'sent' | 'gone' | 'retry' | 'refused';

/** Máy đang tắt hay mất mạng: có mạng lại trong 3 giờ thì vẫn hiện, muộn hơn thì thôi (khỏi nhắc giữa đêm). */
const KEEP_SECONDS = 3 * 60 * 60;

/** Chữ ký dùng lại được trong 12 giờ (dịch vụ thông báo nhận nhiều nhất 24 giờ). */
const TOKEN_SECONDS = 12 * 60 * 60;

const encoder = new TextEncoder();

const base64Url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '');

const base64UrlJson = (value: unknown) => base64Url(encoder.encode(JSON.stringify(value)));

function decodeBase64Url(text: string): Uint8Array {
  const binary = atob(text.replaceAll('-', '+').replaceAll('_', '/'));
  return Uint8Array.from(binary, (ch) => ch.charCodeAt(0));
}

/** Khoá công khai ứng với khoá riêng (JWK P-256): trang dùng khoá này khi xin địa chỉ nhận thông báo. */
export function publicKeyOf(privateKey: string): string {
  const { x, y } = JSON.parse(privateKey) as { x: string; y: string };
  return base64Url(Uint8Array.of(4, ...decodeBase64Url(x), ...decodeBase64Url(y)));
}

const tokens = new Map<string, { readonly token: string; readonly until: number }>();

/** Chữ ký cho một dịch vụ thông báo ([audience], như https://fcm.googleapis.com). */
async function tokenFor(audience: string, privateKey: string, contact: string): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const known = tokens.get(audience);
  if (known && known.until > now + 60) return known.token;
  const until = now + TOKEN_SECONDS;
  const { kty, crv, x, y, d } = JSON.parse(privateKey) as JsonWebKey;
  const key = await crypto.subtle.importKey('jwk', { kty, crv, x, y, d }, { name: 'ECDSA', namedCurve: 'P-256' }, false, [
    'sign',
  ]);
  const unsigned = `${base64UrlJson({ typ: 'JWT', alg: 'ES256' })}.${base64UrlJson({ aud: audience, exp: until, sub: contact })}`;
  const signature = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, encoder.encode(unsigned));
  const token = `${unsigned}.${base64Url(new Uint8Array(signature))}`;
  tokens.set(audience, { token, until });
  return token;
}

/** Gửi một lượt cho nhiều máy, kết quả theo đúng thứ tự [endpoints]. */
export async function sendPushes(
  endpoints: readonly string[],
  privateKey: string,
  contact: string,
): Promise<PushOutcome[]> {
  // Ký trước cho từng dịch vụ thông báo để cả lượt dùng chung một chữ ký, không ký lại cho từng máy.
  for (const audience of new Set(endpoints.map((endpoint) => new URL(endpoint).origin))) {
    // Ký không được thì sendPush báo lỗi cho từng máy.
    await tokenFor(audience, privateKey, contact).catch(() => undefined);
  }
  return Promise.all(endpoints.map((endpoint) => sendPush(endpoint, privateKey, contact)));
}

/** Lý do Apple ghi trong câu trả lời, như " BadJwtToken". Chỉ lấy đúng một chữ đó, kẻo địa chỉ của máy lọt vào nhật ký. */
const reasonOf = (answer: string) => {
  const reason = /"reason"\s*:\s*"([A-Za-z]{1,40})"/.exec(answer)?.[1];
  return reason ? ` ${reason}` : '';
};

export async function sendPush(endpoint: string, privateKey: string, contact: string): Promise<PushOutcome> {
  const audience = new URL(endpoint).origin;
  try {
    const token = await tokenFor(audience, privateKey, contact);
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `vapid t=${token}, k=${publicKeyOf(privateKey)}`,
        TTL: String(KEEP_SECONDS),
        // Điện thoại đang ngủ (Doze) cũng báo ngay.
        Urgency: 'high',
        // Đừng thêm dòng Topic (gộp các tin máy chưa nhận): Apple từ chối tin có dòng đó, mã 400 (thấy với iPhone thật
        // 23/12/2026; nhiều dự án khác cũng gặp, lý do ghi là BadWebPushTopic). Google thì vẫn nhận, nên thử bằng Chrome
        // không biết. Tin tới máy rồi thì `tag` ở public/push-sw.js đã thay lời nhắc cũ.
      },
    });
    if (response.ok) {
      await response.body?.cancel();
      return 'sent';
    }
    const reason = reasonOf(await response.text().catch(() => ''));
    if (response.status === 404 || response.status === 410) return 'gone';
    if (response.status === 429 || response.status >= 500) return 'retry';
    // Không ghi địa chỉ nhận thông báo vào nhật ký: đó là của riêng máy bác.
    console.warn(`Dịch vụ thông báo từ chối: ${audience}, mã ${response.status}${reason}`);
    return 'refused';
  } catch (error) {
    console.warn(`Chưa gửi được tới ${audience}: ${String(error)}`);
    return 'retry';
  }
}

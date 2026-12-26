import { collectBackupData, type Backup } from './backup';

// Bản sao bằng đường dẫn (chỉ có ở bản web), thay cho tải tệp: người lớn tuổi khó tìm lại tệp trong máy, còn đường dẫn
// thì gửi vào Zalo ("Cloud của tôi") hay email của mình được, sang máy mới bấm vào là lấy lại. Dữ liệu nén gzip, mã
// base64url, nằm sau dấu # nên trình duyệt không gửi lên máy chủ của trang. Đường dẫn đã gửi đi nằm trong tin nhắn của
// bác: đổi cách mã thì vẫn phải đọc được kiểu cũ (số phiên bản đứng đầu).

/** Phần đầu địa chỉ của đường dẫn bản sao: #/lay-lai/<phiên bản><cách mã><dữ liệu>. */
export const BACKUP_LINK_PREFIX = '#/lay-lai/';
const VERSION = '1';
/** Cách mã: JSON nén gzip; JSON không nén (trình duyệt chưa có CompressionStream, như Safari trước 16.4). */
const GZIP = 'g';
const PLAIN = 'j';

/**
 * Trong đường dẫn chỉ giữ chỗ nghe dở của chừng này bài nghe gần nhất (làm tròn tới giây), số lần nghe của chừng này bài
 * nghe gần nhất, và chừng này bài nghe hết gần nhất, cho đường dẫn gọn (tệp sao lưu vẫn giữ hết). Người nghe nhiều nhất,
 * đường dẫn cũng chỉ vài nghìn ký tự.
 */
const LINK_POSITIONS = 50;
const LINK_PLAY_COUNTS = 50;
const LINK_HEARD = 50;

const isObject = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);

function compact(data: Record<string, unknown>): Record<string, unknown> {
  const result = { ...data };
  if (Array.isArray(result.positions)) {
    result.positions = result.positions
      .slice(0, LINK_POSITIONS)
      .map((item: unknown) =>
        Array.isArray(item) && typeof item[1] === 'number' ? [item[0], Math.round(item[1] / 1000) * 1000] : item,
      );
  }
  if (Array.isArray(result.playCounts)) result.playCounts = result.playCounts.slice(0, LINK_PLAY_COUNTS);
  if (Array.isArray(result.heard)) result.heard = result.heard.slice(0, LINK_HEARD);
  return result;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(text: string): Uint8Array<ArrayBuffer> | null {
  if (!/^[A-Za-z0-9_-]+$/.test(text)) return null;
  try {
    const binary = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  } catch {
    return null;
  }
}

async function pipe(bytes: Uint8Array<ArrayBuffer>, through: CompressionStream | DecompressionStream) {
  const stream = new Blob([bytes]).stream().pipeThrough(through);
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** Đường dẫn bản sao của mọi thứ bác đã lưu trên trình duyệt này (như tệp sao lưu). */
export async function createBackupLink(now = new Date()): Promise<string> {
  const json = new TextEncoder().encode(JSON.stringify({ at: now.toISOString(), data: compact(collectBackupData()) }));
  let body: Uint8Array = json;
  let encoding = PLAIN;
  if (typeof CompressionStream === 'function') {
    try {
      body = await pipe(json, new CompressionStream('gzip'));
      encoding = GZIP;
    } catch {
      // Nén lỗi: gửi không nén, dài hơn nhưng vẫn lấy lại được.
    }
  }
  // Bỏ phần "?…" (như fbclid khi mở từ Facebook) cho đường dẫn gọn.
  return location.origin + location.pathname + BACKUP_LINK_PREFIX + VERSION + encoding + toBase64Url(body);
}

/** Phần dữ liệu của đường dẫn bản sao trên địa chỉ [hash]; null khi đó không phải đường dẫn bản sao. */
export function backupLinkPayload(hash: string): string | null {
  if (!hash.startsWith(BACKUP_LINK_PREFIX)) return null;
  const payload = hash.slice(BACKUP_LINK_PREFIX.length);
  return payload.length > 2 ? payload : null;
}

/**
 * Đọc đường dẫn bản sao:
 * - ok: đọc được;
 * - broken: thiếu hay hỏng (tin nhắn bị cắt bớt, chép thiếu);
 * - unsupported: trình duyệt cũ chưa giải nén được.
 */
export type BackupLinkResult =
  | { readonly kind: 'ok'; readonly backup: Backup }
  | { readonly kind: 'broken' }
  | { readonly kind: 'unsupported' };

export async function readBackupLink(payload: string): Promise<BackupLinkResult> {
  const encoding = payload[1];
  const bytes = fromBase64Url(payload.slice(2));
  if (payload[0] !== VERSION || !bytes || (encoding !== GZIP && encoding !== PLAIN)) return { kind: 'broken' };
  let json = bytes;
  if (encoding === GZIP) {
    if (typeof DecompressionStream !== 'function') return { kind: 'unsupported' };
    try {
      json = await pipe(bytes, new DecompressionStream('gzip'));
    } catch {
      return { kind: 'broken' };
    }
  }
  try {
    const parsed: unknown = JSON.parse(new TextDecoder().decode(json));
    if (!isObject(parsed) || !isObject(parsed.data)) return { kind: 'broken' };
    return { kind: 'ok', backup: { createdAt: typeof parsed.at === 'string' ? parsed.at : null, data: parsed.data } };
  } catch {
    return { kind: 'broken' };
  }
}

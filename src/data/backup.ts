import { saveFile } from './saveFile';
import { markBackedUp, reloadUserData } from './userData';

// Sao lưu ra tệp và lấy lại từ tệp. Bản Android có điện thoại tự sao lưu; bản web giữ mọi thứ trong trình duyệt
// (localStorage, khoá "nk.…"), xoá dữ liệu trình duyệt hay đổi máy là mất, nên bác tự lưu một bản sao ra tệp.

const PREFIX = 'nk.';
const KIND = 'nghe-kinh-sao-luu';
const VERSION = 1;

/**
 * Không đưa vào tệp: số chữ từng bài tụng (đếm lại được); lần sao lưu, lần thêm lời nhắc vào lịch gần nhất, danh sách
 * bài đã cất để nghe khi không có mạng, thẻ thêm vào màn hình chính đã bấm "Để sau", thẻ hỏi cỡ chữ đã trả lời (của riêng
 * máy này: máy mới chưa có lời nhắc trong lịch, chưa có bài cất, chưa có biểu tượng trên màn hình chính).
 */
const SKIPPED = new Set(['chantLengths', 'lastBackup', 'reminderExport', 'audioCache', 'installHint', 'textSizeHint']);

/** Tệp sao lưu lớn hơn chừng này thì chắc chắn không phải tệp của Nghe Kinh. */
const MAX_FILE_BYTES = 5 * 1024 * 1024;

export interface Backup {
  /** Lúc sao lưu (giờ ISO), null khi tệp không ghi. */
  readonly createdAt: string | null;
  readonly data: Readonly<Record<string, unknown>>;
}

const isKey = (name: string) => /^[A-Za-z][A-Za-z0-9_-]*$/.test(name) && !SKIPPED.has(name);

function collect(): Record<string, unknown> {
  const data: Record<string, unknown> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key?.startsWith(PREFIX) || !isKey(key.slice(PREFIX.length))) continue;
    try {
      data[key.slice(PREFIX.length)] = JSON.parse(localStorage.getItem(key) ?? 'null');
    } catch {
      // Giá trị hỏng thì bỏ qua.
    }
  }
  return data;
}

/** Tên tệp sao lưu, như "nghe-kinh-sao-luu-2026-12-14.json". */
function fileName(now: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${KIND}-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.json`;
}

/** Tải tệp sao lưu về máy (thường vào mục Tải xuống). */
export function downloadBackup(): void {
  const now = new Date();
  const content = JSON.stringify({ kind: KIND, version: VERSION, createdAt: now.toISOString(), data: collect() }, null, 2);
  saveFile(fileName(now), content, 'application/json');
  markBackedUp();
}

/** Đọc tệp bác chọn; null khi không phải tệp sao lưu của Nghe Kinh. */
export async function readBackup(file: File): Promise<Backup | null> {
  if (file.size > MAX_FILE_BYTES) return null;
  try {
    const parsed: unknown = JSON.parse(await file.text());
    if (!parsed || typeof parsed !== 'object') return null;
    const { kind, createdAt, data } = parsed as Record<string, unknown>;
    if (kind !== KIND || !data || typeof data !== 'object' || Array.isArray(data)) return null;
    return { createdAt: typeof createdAt === 'string' ? createdAt : null, data: data as Record<string, unknown> };
  } catch {
    return null;
  }
}

/**
 * Thay dữ liệu đang có trên trình duyệt này bằng dữ liệu trong tệp. Giá trị nào sai kiểu thì khi đọc sẽ tự về mặc định
 * (xem userData.ts), nên tệp sửa tay hỏng một phần cũng không làm hỏng trang.
 */
export function restoreBackup(backup: Backup): void {
  for (const key of Object.keys(localStorage)) {
    if (key.startsWith(PREFIX) && isKey(key.slice(PREFIX.length))) localStorage.removeItem(key);
  }
  for (const [name, value] of Object.entries(backup.data)) {
    if (!isKey(name)) continue;
    try {
      localStorage.setItem(PREFIX + name, JSON.stringify(value));
    } catch {
      // Trình duyệt hết chỗ: phần còn lại vẫn lấy lại được.
    }
  }
  reloadUserData();
}

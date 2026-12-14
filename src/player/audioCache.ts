import { signal } from '@preact/signals';
import type { Track } from '../data/model';

// Nghe khi không có mạng (AudioCache.kt bên Android: bài đã nghe phát lại được khi mất mạng, tối đa 800 MB, đầy thì
// bỏ bài lâu không nghe nhất). Trình duyệt không cất sẵn audio như ExoPlayer, nên trang tự làm:
// - Bác nghe một bài quá nửa phút thì trang tải cả bài (archive.org cho tải từ trang khác) và cất vào Cache Storage.
// - Lần sau phát bài đó, trình phát mở địa chỉ "audio-offline/<mã bài>" cùng trang, service worker trả bài từ máy
//   (public/audio-sw.js), nên nghe và tua được cả khi không có mạng.
// Chỉ làm khi trang có service worker (bản đã build); danh sách bài đã cất ghi ở "nk.audioCache" (không sao lưu: tệp
// audio không đi theo tệp sao lưu).

/** Phải trùng với AUDIO_CACHE trong public/audio-sw.js. */
const CACHE_NAME = 'nk-audio-v1';
const PATH = 'audio-offline/';
const STORAGE_KEY = 'nk.audioCache';
/** Như bên Android. Máy còn ít chỗ thì cất ít hơn (xem [budgetBytes]). */
export const MAX_CACHE_BYTES = 800 * 1024 * 1024;
/** Bài quá lớn so với chỗ cất thì thôi, kẻo một bài đẩy hết các bài khác ra. */
const MAX_SHARE_OF_BUDGET = 0.5;
/** Nghe liền chừng này mới cất: bấm nhầm, nghe thử vài giây thì không tốn mạng tải cả bài. */
export const CACHE_AFTER_MS = 30_000;

export interface CachedAudio {
  readonly bytes: number;
  /** Lần nghe gần nhất (Date.now()), để bỏ bài lâu không nghe nhất khi đầy. */
  readonly usedAt: number;
}

function load(): Record<string, CachedAudio> {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
    if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).filter(
        (entry): entry is [string, CachedAudio] =>
          !!entry[1] &&
          typeof (entry[1] as CachedAudio).bytes === 'number' &&
          typeof (entry[1] as CachedAudio).usedAt === 'number',
      ),
    );
  } catch {
    return {};
  }
}

/** Bài đã cất trong máy, theo mã bài. */
export const cachedAudio = signal<Readonly<Record<string, CachedAudio>>>(load());

function save(next: Record<string, CachedAudio>): void {
  cachedAudio.value = next;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Hết chỗ ghi: lần mở trang sau đối chiếu lại với Cache Storage.
  }
}

// Thẻ khác của trang vừa cất hay xoá bài.
window.addEventListener('storage', (event) => {
  if (event.key === STORAGE_KEY || event.key === null) cachedAudio.value = load();
});

/** Trang đang có service worker lo việc trả bài đã cất. */
export function canPlayOffline(): boolean {
  return 'caches' in window && !!navigator.serviceWorker?.controller;
}

/** Địa chỉ cùng trang của bài đã cất, không kèm phần "?src=" (là khoá trong Cache Storage). */
function cacheKey(trackId: string): string {
  return new URL(PATH + encodeURIComponent(trackId), document.baseURI).href;
}

/**
 * Địa chỉ để phát [track]: bài đã cất thì mở từ máy (kèm địa chỉ gốc để service worker chuyển sang khi bài trong máy đã
 * bị trình duyệt xoá), chưa cất thì phát thẳng từ nơi lưu trữ gốc.
 */
export function audioSource(track: Track): string {
  const entry = cachedAudio.peek()[track.id];
  if (!entry || !canPlayOffline()) return track.audioUrl;
  save({ ...cachedAudio.peek(), [track.id]: { ...entry, usedAt: Date.now() } });
  return `${cacheKey(track.id)}?src=${encodeURIComponent(track.audioUrl)}`;
}

/** Chỗ dành cho bài cất: 800 MB, hay một nửa chỗ trình duyệt cho trang nếu máy còn ít chỗ. */
async function budgetBytes(): Promise<number> {
  try {
    const quota = (await navigator.storage?.estimate?.())?.quota;
    if (quota) return Math.min(MAX_CACHE_BYTES, quota * 0.5);
  } catch {
    // Không hỏi được: dùng mức vừa phải.
  }
  return 300 * 1024 * 1024;
}

const totalBytes = (entries: Readonly<Record<string, CachedAudio>>) =>
  Object.values(entries).reduce((sum, entry) => sum + entry.bytes, 0);

/** Bỏ bài lâu không nghe nhất cho tới khi còn đủ chỗ cho [bytes] nữa. */
async function makeRoom(cache: Cache, bytes: number, budget: number): Promise<void> {
  const entries = { ...cachedAudio.peek() };
  const oldestFirst = Object.entries(entries).sort(([, a], [, b]) => a.usedAt - b.usedAt);
  for (const [trackId] of oldestFirst) {
    if (totalBytes(entries) + bytes <= budget) break;
    await cache.delete(cacheKey(trackId));
    delete entries[trackId];
  }
  save(entries);
}

let downloading: string | null = null;
/** Bài chờ cất sau bài đang tải. */
let waiting: Track | null = null;

/** Trình duyệt đang bật tiết kiệm dữ liệu (Chrome trên Android). */
export function savesData(): boolean {
  return (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
}

/**
 * Cất [track] vào máy (nếu chưa cất, đang có mạng, không bật tiết kiệm dữ liệu): tải cả bài rồi ghi vào Cache Storage.
 * Mỗi lần tải một bài; bài khác cần cất trong lúc đó thì chờ tới lượt. Mất mạng giữa chừng hay hết chỗ thì thôi,
 * lần nghe sau tải lại.
 */
export async function cacheTrack(track: Track): Promise<void> {
  if (cachedAudio.peek()[track.id] || !canPlayOffline() || !navigator.onLine || savesData()) return;
  if (downloading) {
    if (downloading !== track.id) waiting = track;
    return;
  }
  downloading = track.id;
  try {
    const budget = await budgetBytes();
    const response = await fetch(track.audioUrl, { cache: 'no-store' });
    const bytes = Number(response.headers.get('content-length'));
    if (response.status !== 200 || !response.body || !bytes || bytes > budget * MAX_SHARE_OF_BUDGET) {
      await response.body?.cancel();
      return;
    }
    const cache = await caches.open(CACHE_NAME);
    await makeRoom(cache, bytes, budget);
    await cache.put(
      cacheKey(track.id),
      new Response(response.body, {
        headers: { 'Content-Type': response.headers.get('content-type') ?? 'audio/mpeg', 'Content-Length': String(bytes) },
      }),
    );
    save({ ...cachedAudio.peek(), [track.id]: { bytes, usedAt: Date.now() } });
  } catch {
    // Mất mạng giữa chừng, trình duyệt hết chỗ: không cất bài này.
  } finally {
    downloading = null;
    const next = waiting;
    waiting = null;
    if (next) void cacheTrack(next);
  }
}

/** Xoá mọi bài đã cất (nút trong Cài đặt). */
export async function clearAudioCache(): Promise<void> {
  waiting = null;
  save({});
  try {
    await caches.delete(CACHE_NAME);
  } catch {
    // Không xoá được thì thôi: danh sách đã trống, bài cũ không được dùng nữa.
  }
}

/**
 * Đối chiếu danh sách bài đã cất với Cache Storage (trình duyệt có thể xoá bớt khi máy chật, hay ghi danh sách bị
 * lỗi): bỏ khỏi danh sách bài không còn trong máy, xoá tệp không có trong danh sách.
 */
export async function reconcileAudioCache(): Promise<void> {
  if (!('caches' in window)) return;
  try {
    const cache = await caches.open(CACHE_NAME);
    const keys = new Set((await cache.keys()).map((request) => request.url));
    const entries = cachedAudio.peek();
    const kept = Object.fromEntries(Object.entries(entries).filter(([trackId]) => keys.has(cacheKey(trackId))));
    if (Object.keys(kept).length !== Object.keys(entries).length) save(kept);
    const known = new Set(Object.keys(kept).map(cacheKey));
    for (const key of keys) if (!known.has(key)) await cache.delete(key);
  } catch {
    // Trình duyệt không cho dùng Cache Storage (chế độ riêng tư…): không có bài nào cất được.
  }
}

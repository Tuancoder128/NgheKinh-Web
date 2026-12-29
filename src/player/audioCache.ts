import { signal } from '@preact/signals';
import type { Track } from '../data/model';
import { isLecture } from '../domain/listening';

// Nghe khi không có mạng. Trình duyệt không cất sẵn audio như ExoPlayer bên Android, nên trang tự làm, và chỉ cất bài đáng
// cất cho nhẹ máy:
// - Bài tụng (12 bài): bác nghe đi nghe lại hằng ngày, nên nghe quá nửa phút là trang tự cất (cacheTrack), lâu không nghe
//   thì tự xoá (tidyAudioCache).
// - Bài giảng (hơn 300 bài, trung bình 28 MB một bài): thường chỉ nghe một lần, nên trang không tự cất. Bác muốn giữ bài
//   nào thì bấm "Cất vào máy" (keepTrack); bài đó ở lại tới khi bác xoá.
// Cả hai cộng lại nhiều nhất MAX_CACHE_BYTES; đầy thì bài trang tự cất, lâu không nghe nhất, nhường chỗ.
//
// Trang tải cả bài (archive.org cho tải từ trang khác) rồi ghi vào Cache Storage. Phát bài đã cất thì trình phát mở địa
// chỉ "audio-offline/<mã bài>" cùng trang, service worker trả bài từ máy (public/audio-sw.js), nên nghe và tua được cả
// khi không có mạng. Danh sách bài đã cất ghi ở "nk.audioCache" (không sao lưu: tệp audio không đi theo tệp sao lưu).

/** Phải trùng với AUDIO_CACHE trong public/audio-sw.js. */
const CACHE_NAME = 'nk-audio-v1';
const PATH = 'audio-offline/';
const STORAGE_KEY = 'nk.audioCache';
/** Vừa đủ chỗ cho cả 12 bài tụng (396 MB). */
export const MAX_CACHE_BYTES = 400 * 1024 * 1024;
/** Bài trang tự cất mà chừng này ngày không nghe thì tự xoá. */
export const UNUSED_DAYS = 60;
/** Bài quá lớn so với chỗ cất thì trang không tự cất, kẻo một bài đẩy hết các bài khác ra. */
const MAX_SHARE_OF_BUDGET = 0.5;
/** Nghe liền chừng này mới tự cất: bấm nhầm, nghe thử vài giây thì không tốn mạng tải cả bài. */
export const CACHE_AFTER_MS = 30_000;

export interface CachedAudio {
  readonly bytes: number;
  /** Lần nghe gần nhất (Date.now()): đầy thì bỏ bài lâu không nghe nhất, và để biết bài nào đã lâu không nghe. */
  readonly usedAt: number;
  /** Bác bấm "Cất vào máy": giữ tới khi bác xoá. Không có thì là bài trang tự cất. */
  readonly kept?: boolean;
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

/** Bỏ các bài [trackIds] khỏi danh sách. */
function forget(trackIds: readonly string[]): void {
  save(Object.fromEntries(Object.entries(cachedAudio.peek()).filter(([id]) => !trackIds.includes(id))));
}

// Thẻ khác của trang vừa cất hay xoá bài.
window.addEventListener('storage', (event) => {
  if (event.key === STORAGE_KEY || event.key === null) cachedAudio.value = load();
});

/** Trình duyệt này cất bài được (trong Zalo trên iPhone chẳng hạn thì không). */
export function canStoreAudio(): boolean {
  return 'caches' in window && 'serviceWorker' in navigator;
}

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

/**
 * Chỗ dành cho bài cất: [MAX_CACHE_BYTES], hay một nửa hạn mức trình duyệt cho trang khi hạn mức thấp. Hạn mức tính theo
 * cả bộ nhớ của máy chứ không theo chỗ còn trống (trình duyệt không cho trang biết máy còn trống bao nhiêu), nên máy gần
 * đầy vẫn có hạn mức cao: mức tối đa phải đặt thấp sẵn.
 */
async function budgetBytes(): Promise<number> {
  try {
    const quota = (await navigator.storage?.estimate?.())?.quota;
    if (quota) return Math.min(MAX_CACHE_BYTES, quota * 0.5);
  } catch {
    // Không hỏi được: dùng mức vừa phải.
  }
  return 300 * 1024 * 1024;
}

const totalBytes = (entries: readonly CachedAudio[]) => entries.reduce((sum, entry) => sum + entry.bytes, 0);

/**
 * Chừa chỗ cho [bytes] nữa: bỏ bớt bài trang tự cất, lâu không nghe nhất trước. Bài bác bấm cất thì không đụng tới; riêng
 * những bài đó đã chiếm hết chỗ thì trả về false.
 */
async function makeRoom(cache: Cache, bytes: number, budget: number): Promise<boolean> {
  const entries = Object.entries(cachedAudio.peek());
  const automatic = entries.filter(([, entry]) => !entry.kept).sort(([, a], [, b]) => a.usedAt - b.usedAt);
  let excess = totalBytes(entries.map(([, entry]) => entry)) + bytes - budget;
  if (excess > totalBytes(automatic.map(([, entry]) => entry))) return false;
  for (const [trackId, entry] of automatic) {
    if (excess <= 0) break;
    await cache.delete(cacheKey(trackId));
    forget([trackId]);
    excess -= entry.bytes;
  }
  return true;
}

/** Trình duyệt đang bật tiết kiệm dữ liệu (Chrome trên Android). */
export function savesData(): boolean {
  return (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
}

// ---- Tải bài để cất: mỗi lúc một bài, bài bác bấm cất đi trước bài trang tự cất ----

/** Bài đang tải để cất. */
export interface AudioDownload {
  readonly track: Track;
  /** Bác bấm "Cất vào máy"; không thì là trang tự cất. */
  readonly kept: boolean;
  /** Đã tải được mấy phần, từ 0 tới 1. */
  readonly fraction: number;
}

export const audioDownload = signal<AudioDownload | null>(null);
/** Những bài bác bấm "Cất vào máy", đang chờ tới lượt. */
export const waitingToKeep = signal<readonly Track[]>([]);

/** Kết quả một lần bấm "Cất vào máy": cất xong, hết chỗ, tải hỏng (mạng), hay bác thôi không cất nữa. */
export type KeepResult = 'stored' | 'full' | 'failed' | 'cancelled';

/** Chỗ chờ kết quả của từng bài bác bấm cất. */
const keepers = new Map<string, (result: KeepResult) => void>();
/** Bài tụng chờ trang tự cất sau bài đang tải; chỉ nhớ bài mới nghe nhất. */
let waitingToCache: Track | null = null;
let abort: AbortController | null = null;

function settle(trackId: string, result: KeepResult): void {
  keepers.get(trackId)?.(result);
  keepers.delete(trackId);
}

/** Tải cả bài rồi ghi vào Cache Storage. */
async function fetchAndStore(track: Track, signal: AbortSignal): Promise<KeepResult> {
  const response = await fetch(track.audioUrl, { cache: 'no-store', signal });
  const bytes = Number(response.headers.get('content-length'));
  if (response.status !== 200 || !response.body || !bytes) {
    await response.body?.cancel();
    return 'failed';
  }
  const cache = await caches.open(CACHE_NAME);
  const budget = await budgetBytes();
  const tooBig = !audioDownload.peek()?.kept && bytes > budget * MAX_SHARE_OF_BUDGET;
  if (tooBig || !(await makeRoom(cache, bytes, budget))) {
    await response.body.cancel();
    return 'full';
  }
  let loaded = 0;
  const counted = response.body.pipeThrough(
    new TransformStream<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>({
      transform(chunk, controller) {
        loaded += chunk.byteLength;
        const current = audioDownload.peek();
        const fraction = Math.min(1, loaded / bytes);
        // Mỗi phần trăm báo một lần, để màn đang phát không vẽ lại cho từng gói tin.
        if (current && Math.floor(fraction * 100) > Math.floor(current.fraction * 100)) {
          audioDownload.value = { ...current, fraction };
        }
        controller.enqueue(chunk);
      },
    }),
  );
  await cache.put(
    cacheKey(track.id),
    new Response(counted, {
      headers: { 'Content-Type': response.headers.get('content-type') ?? 'audio/mpeg', 'Content-Length': String(bytes) },
    }),
  );
  if (loaded !== bytes || signal.aborted) {
    // Mạng đứt giữa chừng mà trình duyệt không báo lỗi thì bài cụt; hay bác bấm "Thôi" đúng lúc vừa ghi xong.
    await cache.delete(cacheKey(track.id));
    return signal.aborted ? 'cancelled' : 'failed';
  }
  const kept = audioDownload.peek()?.kept;
  save({ ...cachedAudio.peek(), [track.id]: { bytes, usedAt: Date.now(), ...(kept && { kept }) } });
  return 'stored';
}

async function download(track: Track, kept: boolean): Promise<void> {
  const controller = new AbortController();
  abort = controller;
  audioDownload.value = { track, kept, fraction: 0 };
  let result: KeepResult;
  try {
    result = await fetchAndStore(track, controller.signal);
  } catch (error) {
    // Mất mạng giữa chừng, trình duyệt hết chỗ, hay bác bấm "Thôi".
    const full = error instanceof DOMException && error.name === 'QuotaExceededError';
    result = controller.signal.aborted ? 'cancelled' : full ? 'full' : 'failed';
  }
  abort = null;
  audioDownload.value = null;
  settle(track.id, result);
  startNext();
}

function startNext(): void {
  const [next, ...rest] = waitingToKeep.peek();
  if (next) {
    waitingToKeep.value = rest;
    void download(next, true);
    return;
  }
  const automatic = waitingToCache;
  waitingToCache = null;
  if (automatic) cacheTrack(automatic);
}

/**
 * Trang tự cất bài tụng [track] vừa nghe (khi chưa cất, đang có mạng, không bật tiết kiệm dữ liệu); bài giảng thì thôi.
 * Đang tải bài khác thì chờ. Mất mạng giữa chừng hay hết chỗ thì thôi, lần nghe sau tải lại.
 */
export function cacheTrack(track: Track): void {
  if (isLecture(track.categoryId) || cachedAudio.peek()[track.id]) return;
  if (!canPlayOffline() || !navigator.onLine || savesData()) return;
  const current = audioDownload.peek();
  if (!current) void download(track, false);
  else if (current.track.id !== track.id) waitingToCache = track;
}

/**
 * Bác bấm "Cất vào máy": tải cả bài [track], giữ tới khi bác xoá. Đang tải bài khác thì chờ tới lượt; trang đang tự cất
 * đúng bài này thì tải tiếp, thành bài bác cất.
 */
export function keepTrack(track: Track): Promise<KeepResult> {
  const entry = cachedAudio.peek()[track.id];
  if (entry) {
    save({ ...cachedAudio.peek(), [track.id]: { ...entry, kept: true } });
    return Promise.resolve('stored');
  }
  return new Promise((resolve) => {
    settle(track.id, 'cancelled');
    keepers.set(track.id, resolve);
    const current = audioDownload.peek();
    const waiting = waitingToKeep.peek();
    if (!current) void download(track, true);
    else if (current.track.id === track.id) audioDownload.value = { ...current, kept: true };
    else if (!waiting.some((item) => item.id === track.id)) waitingToKeep.value = [...waiting, track];
  });
}

/** Thôi cất bài [trackId], đang tải hay còn chờ tới lượt. */
export function cancelKeep(trackId: string): void {
  if (audioDownload.peek()?.track.id === trackId) {
    abort?.abort();
    return;
  }
  waitingToKeep.value = waitingToKeep.peek().filter((track) => track.id !== trackId);
  settle(trackId, 'cancelled');
}

// ---- Xoá, dọn ----

/**
 * Xoá các bài [trackIds] khỏi máy. Bài [current] đang ở thanh phát nhỏ thì chỉ ra khỏi danh sách, tệp để lại tới lần dọn
 * sau ([tidyAudioCache]), kẻo đang nghe mà mất tiếng.
 */
export async function removeCachedAudio(trackIds: readonly string[], current: string | null): Promise<void> {
  forget(trackIds);
  try {
    const cache = await caches.open(CACHE_NAME);
    for (const id of trackIds) if (id !== current) await cache.delete(cacheKey(id));
  } catch {
    // Không xoá được thì thôi: bài đã ra khỏi danh sách, lần dọn sau xoá nốt.
  }
}

/** Xoá mọi bài đã cất, thôi những bài đang tải. */
export async function clearAudioCache(current: string | null): Promise<void> {
  waitingToCache = null;
  for (const track of waitingToKeep.peek()) cancelKeep(track.id);
  abort?.abort();
  await removeCachedAudio(Object.keys(cachedAudio.peek()), current);
}

/** Bài giảng vừa xoá khi dọn (xem [tidyAudioCache]). */
export interface RemovedLectures {
  readonly count: number;
  readonly bytes: number;
}

/**
 * Dọn bài đã cất, mỗi lần mở trang một lần:
 * - bỏ bài trang tự cất mà [UNUSED_DAYS] ngày không nghe, và bài không còn trong danh mục ([trackById]);
 * - bỏ bài giảng trang từng tự cất: tới tháng 12/2026 bài nào nghe quá nửa phút cũng được cất, có máy tới 800 MB;
 * - đối chiếu danh sách với Cache Storage: trình duyệt có thể đã xoá bớt, hay ghi danh sách bị lỗi.
 * Bài đang ở thanh phát nhỏ ([current]) thì để lần sau, kẻo đang nghe mà mất tệp. Đang mất mạng thì bài nào còn nghe
 * được cũng để lần sau: xoá lúc đó là bác mất bài để nghe, mà chưa tải lại được. Trả về các bài giảng vừa xoá, để báo.
 */
export async function tidyAudioCache(
  trackById: ReadonlyMap<string, Track>,
  current: string | null,
): Promise<RemovedLectures> {
  let count = 0;
  let bytes = 0;
  if (!canStoreAudio() || trackById.size === 0) return { count, bytes };
  try {
    const cache = await caches.open(CACHE_NAME);
    const files = new Set((await cache.keys()).map((request) => request.url));
    const oldest = Date.now() - UNUSED_DAYS * 24 * 60 * 60_000;
    const entries = Object.entries(cachedAudio.peek());
    const staying = entries.filter(([id, entry]) => {
      const track = trackById.get(id);
      if (!track || !files.has(cacheKey(id))) return false;
      if (entry.kept || id === current || !navigator.onLine) return true;
      if (!isLecture(track.categoryId)) return entry.usedAt >= oldest;
      count += 1;
      bytes += entry.bytes;
      return false;
    });
    if (staying.length !== entries.length) save(Object.fromEntries(staying));
    const known = new Set(staying.map(([id]) => cacheKey(id)));
    const loading = audioDownload.peek();
    if (loading) known.add(cacheKey(loading.track.id));
    for (const file of files) if (!known.has(file)) await cache.delete(file);
  } catch {
    // Trình duyệt không cho dùng Cache Storage (chế độ riêng tư…): không có bài nào cất được.
  }
  return { count, bytes };
}

import { effect, signal } from '@preact/signals';
import { catalogIndex, chantText } from '../data/catalog';
import type { Chant } from '../data/model';
import { chantPace, chantTurns, chantTurnsOf } from '../data/userData';
import { chantMinutes, chantReadAlong, measureReading, partTitleAt, type MeasuredChant } from '../domain/chantLength';
import { parseChantText } from '../domain/chantText';
import { withTurns } from '../domain/chantTurns';
import type { ReadingLine } from '../domain/readingText';
import { readableTitle } from '../domain/text';
import type { ChantJob, ChantJobResult } from './chantWorker';

// Lời các bài tụng đã chia dòng, dùng chung cho màn hình tụng và thẻ bài (ChantLines.kt, ChantLengths.kt bên Android).
// Chia dòng ở luồng nền; trình duyệt không chạy được luồng nền thì chia ngay trên trang.

let worker: Worker | null | undefined;
let nextJobId = 1;
const waiting = new Map<number, (result: ChantJobResult | null) => void>();

function chantWorker(): Worker | null {
  if (worker !== undefined) return worker;
  try {
    const created = new Worker(new URL('./chantWorker.ts', import.meta.url), { type: 'module' });
    created.onmessage = (event: MessageEvent<ChantJobResult>) => {
      const resolve = waiting.get(event.data.id);
      waiting.delete(event.data.id);
      resolve?.(event.data);
    };
    // Luồng nền không chạy được (trình duyệt cũ): các việc đang chờ làm lại ngay trên trang.
    created.onerror = () => {
      worker = null;
      created.terminate();
      for (const resolve of waiting.values()) resolve(null);
      waiting.clear();
    };
    worker = created;
  } catch {
    worker = null;
  }
  return worker;
}

/** Làm việc [kind] với lời bài [chant] (tụng [turns] biến) ở luồng nền; null khi luồng nền không chạy được. */
function runJob(chant: Chant, kind: ChantJob['kind'], turns = 1): Promise<ChantJobResult | null> {
  const target = chantWorker();
  if (!target) return Promise.resolve(null);
  const id = nextJobId++;
  const job: ChantJob = {
    id,
    kind,
    text: chant.text,
    url: chant.textAsset ? new URL(`./data/${chant.textAsset}`, document.baseURI).href : null,
    turns,
  };
  return new Promise((resolve) => {
    waiting.set(id, resolve);
    target.postMessage(job);
  });
}

async function parseHere(chant: Chant): Promise<ReadingLine[] | null> {
  const text = await chantText(chant);
  return text == null ? null : parseChantText(text);
}

/** Nhớ chừng này bài: bài đang tụng và vài bài vừa mở, không giữ cả kho kinh trong bộ nhớ. */
const MAX_RECENT = 3;
/** Bài -> việc chia dòng (đang chạy hay đã xong), bài dùng gần nhất ở cuối. */
const recent = new Map<string, Promise<ReadingLine[] | null>>();

/**
 * Lời bài [chant] đã chia dòng (chưa điền thông tin người tụng); null khi bài không có lời hay không đọc được file lời.
 * Mỗi bài chỉ chia một lần rồi nhớ lại vài bài dùng gần nhất: mở lại bài vừa tụng thì có lời ngay.
 */
export function chantLinesOf(chant: Chant): Promise<ReadingLine[] | null> {
  const cached = recent.get(chant.id);
  if (cached) {
    recent.delete(chant.id);
    recent.set(chant.id, cached);
    return cached;
  }
  const parsing = runJob(chant, 'lines').then((result) => (result ? (result.lines ?? null) : parseHere(chant)));
  recent.set(chant.id, parsing);
  if (recent.size > MAX_RECENT) recent.delete(recent.keys().next().value!);
  // Không đọc được lời (như mất mạng khi chưa lưu sẵn): không nhớ kết quả, lần sau đọc lại.
  void parsing.then((lines) => {
    if (lines == null && recent.get(chant.id) === parsing) recent.delete(chant.id);
  });
  return parsing;
}

/** Mã bài tụng -> độ dài bài (đủ số biến thần chú bác chọn) và tên phần từng dòng; bài chưa đếm xong thì chưa có. */
export const chantLengths = signal<ReadonlyMap<string, MeasuredChant>>(new Map());

/** Số phút tụng cả bài [chantId] theo nhịp đang chọn; null khi chưa đếm xong số chữ của bài. */
export function chantMinutesOf(chantId: string): number | null {
  const measured = chantLengths.value.get(chantId);
  return measured ? chantMinutes(measured.length, chantPace.value) : null;
}

/**
 * Tên phần (quyển, phẩm…) chứa dòng [line] của bài [chantId], viết lại cho dễ đọc; null khi bài không chia phần hay
 * chưa chia dòng xong.
 */
export function chantPartTitle(chantId: string, line: number): string | null {
  const measured = chantLengths.value.get(chantId);
  if (!measured || line < 0 || line >= measured.lineCount) return null;
  const title = partTitleAt(measured, line);
  return title == null ? null : readableTitle(title);
}

const LENGTHS_KEY = 'nk.chantLengths';

/** Độ dài các bài đã đếm, lưu trong máy; [stamp] là bản trang lúc đếm. */
interface SavedLengths {
  readonly stamp: string;
  readonly chants: readonly SavedChant[];
}

interface SavedChant extends MeasuredChant {
  readonly id: string;
  /** Lời và số biến lúc đếm (xem [lengthKey]). */
  readonly textKey: string;
}

/** Bài -> lời và số biến của độ dài đang có trong [chantLengths]. */
const measuredKeys = new Map<string, string>();

/** Lời bài, để biết số đã lưu còn đúng không: file lời (chỉ đổi khi có bản trang mới), hay độ dài và mã băm lời. */
function textKey(chant: Chant): string | null {
  if (chant.text) {
    let hash = 0;
    for (let i = 0; i < chant.text.length; i++) hash = (Math.imul(hash, 31) + chant.text.charCodeAt(i)) | 0;
    return `text:${chant.text.length}:${hash}`;
  }
  return chant.textAsset ? `asset:${chant.textAsset}` : null;
}

/** Lời bài và số biến thần chú ([turns]): khác đi thì độ dài bài cũng khác. */
function lengthKey(chant: Chant, turns: number): string | null {
  const text = textKey(chant);
  return text != null && turns > 1 ? `${text}:${turns} biến` : text;
}

function readSaved(): Map<string, SavedChant> {
  try {
    const saved = JSON.parse(localStorage.getItem(LENGTHS_KEY) ?? 'null') as SavedLengths | null;
    if (!saved || saved.stamp !== __BUILD_ID__ || !Array.isArray(saved.chants)) return new Map();
    return new Map(saved.chants.map((chant) => [chant.id, chant]));
  } catch {
    return new Map();
  }
}

function saveLengths(chants: readonly Chant[]): void {
  const lengths = chantLengths.peek();
  const entries: SavedChant[] = [];
  for (const chant of chants) {
    const measured = lengths.get(chant.id);
    const key = measuredKeys.get(chant.id);
    if (measured && key) entries.push({ id: chant.id, textKey: key, ...measured });
  }
  try {
    localStorage.setItem(LENGTHS_KEY, JSON.stringify({ stamp: __BUILD_ID__, chants: entries } satisfies SavedLengths));
  } catch {
    // Máy hết chỗ lưu: lần sau đếm lại.
  }
}

/** Chờ lúc trang rảnh (không cuộn, không vẽ) rồi mới làm. */
function whenIdle(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(() => resolve(), { timeout: 3000 });
    else setTimeout(resolve, 500);
  });
}

async function measureHere(chant: Chant, turns: number): Promise<MeasuredChant | null> {
  await whenIdle();
  const lines = await parseHere(chant);
  return lines ? measureReading(chantReadAlong(withTurns(lines, turns))) : null;
}

/**
 * Đếm độ dài các bài tụng [chants] để ghi thời gian tụng trên thẻ bài. Phải chia dòng cả bộ kinh mới đếm được, nên làm
 * ở luồng nền rồi lưu kết quả trong máy: các lần mở trang sau chỉ đọc lại, không chia dòng lại cả kho kinh. Có bản trang
 * mới (lời kinh hay cách chia dòng có thể đã đổi) thì đếm lại; bác đổi số biến thần chú của bài nào thì đếm lại bài đó.
 */
async function measureChants(chants: readonly Chant[]): Promise<void> {
  const wanted = chants
    .map((chant) => {
      const turns = chantTurnsOf(chant.id, chantTurns.peek());
      return { chant, turns, key: lengthKey(chant, turns) };
    })
    .filter(({ chant, key }) => key != null && measuredKeys.get(chant.id) !== key);
  if (wanted.length === 0) return;
  const saved = readSaved();
  const known = new Map(chantLengths.peek());
  const missing: typeof wanted = [];
  for (const item of wanted) {
    const entry = saved.get(item.chant.id);
    if (entry && entry.textKey === item.key) {
      known.set(item.chant.id, { length: entry.length, lineCount: entry.lineCount, parts: entry.parts });
      measuredKeys.set(item.chant.id, item.key);
    } else {
      missing.push(item);
    }
  }
  chantLengths.value = known;
  if (missing.length === 0) return;
  // Trang vừa mở thì còn bận vẽ Trang chủ: chờ rảnh rồi mới đếm.
  await whenIdle();
  for (const { chant, turns, key } of missing) {
    const result = await runJob(chant, 'measure', turns);
    const measured = result ? (result.measured ?? null) : await measureHere(chant, turns);
    if (!measured || !key) continue;
    measuredKeys.set(chant.id, key);
    chantLengths.value = new Map(chantLengths.peek()).set(chant.id, measured);
  }
  saveLengths(chants);
}

/**
 * Đọc xong danh mục thì đếm độ dài các bài tụng, rồi đếm lại bài nào bác đổi số biến thần chú. Lần đếm sau chờ lần trước
 * xong, để không đếm trùng.
 */
export function startChantLengths(): void {
  let measuring: Promise<void> = Promise.resolve();
  effect(() => {
    const index = catalogIndex.value;
    void chantTurns.value;
    if (!index) return;
    measuring = measuring.then(() => measureChants(index.standaloneChants)).catch(() => undefined);
  });
}

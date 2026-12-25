// Nghe giọng nói trên iPhone, iPad (speech.ts gọi khi onIphone()).
//
// iOS 27 có lỗi (WebKit bug 326069): lượt nghe tắt rồi mà Safari vẫn để bộ thu chạy. Tới lúc trang không còn gì giữ âm
// thanh thì iPhone dừng bộ thu, còn Safari vẫn tưởng nó đang chạy. Lượt nghe sau báo đã mở (chấm cam sáng) nhưng chỉ thu
// được im lặng: nói mãi không ra chữ, không báo lỗi ("điếc"). WebKit đã sửa, nhưng các bản iOS đã phát hành tới 24/12/2026
// chưa có bản sửa đó.
//
// Safari có tự dò: hai lần dò liền mà bộ thu không ra tiếng thì nó bỏ bộ thu đó, lượt sau có bộ thu mới, nghe được. Nó dò
// 20 giây một lần, đếm lại từ đầu mỗi khi micro mở hay tắt; riêng khi micro tắt sau lúc đã dò được một lần thì 2 giây một
// lần. Nên micro mở đủ lâu rồi mới tắt thì chỉ "điếc" vài giây; mở vài giây đã tắt thì "điếc" chừng 40 giây (như tìm bằng
// giọng nói rồi tìm lại). Trang làm theo đó:
// - Một lượt micro dùng chung cho mọi điều, mọi chỗ (bảng người khấn, ô tìm kiếm). Nghe xong thì để micro mở, lần sau nghe
//   tiếp bằng chính lượt đó và chỉ lấy chữ mới (Mark). PARK_MS không ai nói nữa mới tắt; sang màn khác thì tắt sớm hơn,
//   nhưng cũng để mở đủ RECYCLE_MS.
// - Lúc micro mở, trang phát lặp một đoạn im lặng (holdAudio): còn nó thì iPhone không dừng bộ thu. Lượt nghe tự hết sớm
//   thì giữ thêm HOLD_MS, để bác nói lại được ngay.
// - Trang sắp phát tiếng (bài kinh, video, tiếng chuông) thì phải tắt micro và thôi giữ âm thanh ngay (yieldToSound), không
//   thì iPhone phát tiếng rất nhỏ. Rời trang, bấm gõ chữ (nhường micro cho bàn phím) cũng vậy.
// - Trang nhớ bộ thu đang tốt hay hỏng (CaptureUnit). Bác bấm micro lúc nó còn hỏng thì chờ nó khỏi, hay mở rồi tắt một
//   lượt cho Safari dò nhanh, xong mới nghe. Lúc đó hiện "Đang mở micro", không để bác nói vào micro "điếc".
// - Vẫn "điếc" (do trang khác, thẻ khác): micro mở RECYCLE_MS không ra chữ nào thì tắt rồi mở lại. Vẫn không ra chữ thì báo,
//   kèm cách nói bằng micro của bàn phím (của iPhone, không dính lỗi này).
// - Không đọc câu hỏi bằng giọng máy: giọng máy làm lượt nghe đang mở tắt theo.

import { computed, effect, untracked } from '@preact/signals';
import { screens } from '../app/nav';
import { parseBirthYear } from '../domain/birthYear';
import { foldVietnamese } from '../domain/text';
import { isBuffering, isPlaying } from '../player/engine';
import {
  errorMessage,
  note,
  prepareAudio,
  QUIET_AFTER_SPEECH_MS,
  setAudioType,
  type Recognition,
  type RecognitionConstructor,
  type RecognitionResults,
  type SpeechCallbacks,
  type SpeechRequest,
} from './speechShared';

/** Micro mở mà chừng này chưa ra chữ nào thì nhắc bác (vẫn nghe tiếp). */
const QUIET_HINT_MS = 10_000;
/** Lần dò đầu của Safari: 20 giây sau khi micro mở hay tắt, thêm một chút cho chắc (xem đầu tệp). */
const CHECK_MS = 21_500;
/** Micro mở mà chừng này chưa ra chữ nào thì coi như "điếc": tắt rồi mở lại. Phải lâu hơn CHECK_MS. */
const RECYCLE_MS = 23_000;
/** Nghe tiếp bằng lượt đã mở sẵn từ trước mà lượt đó chưa ra chữ nào: chờ ít nhất chừng này rồi mới coi như "điếc". */
const RECYCLE_AGAIN_MS = 8_000;
/** Bộ thu hỏng, Safari đang dò 2 giây một lần: chừng này sau là đã bỏ nó. Chờ dư một chút: mở sớm thì "điếc" lại từ đầu. */
const RECOVER_MS = 6_000;
/** Bộ thu hỏng, Safari đang dò 20 giây một lần: chừng này sau mới bỏ nó. */
const SLOW_RECOVER_MS = 42_000;
/** Mở một lượt chỉ để Safari dò nhanh: để mở chừng này rồi tắt. */
const REBUILD_OPEN_MS = 600;
/** Phải chờ lâu hơn chừng này mới mở được micro thì báo bác biết, mời nói bằng micro của bàn phím. */
const SLOW_OPENING_MS = 8_000;
/** Lượt nghe vừa tắt thì chờ chừng này mới mở lượt khác. */
const REOPEN_DELAY_MS = 500;
/** Mở micro quá chừng này chưa xong (bác còn đang đọc lời hỏi quyền của iPhone) thì thôi. */
const OPENING_MAX_MS = 60_000;
/** Số lượt mở micro tối đa cho một lần nghe. */
const MAX_OPENINGS = 5;
/** Nghe xong (hay bác bấm dừng, đóng bảng) thì để micro mở thêm chừng này, phòng khi bác nói nữa. */
const PARK_MS = 30_000;
/** Lượt nghe tự hết sớm thì giữ âm thanh thêm chừng này. */
const HOLD_MS = 60_000;
/** Câu y hệt câu trước, đến trong chừng này: Safari báo lặp, không phải bác nói lại. */
const ECHO_MS = 1_500;

// ---- Chữ nghe được ----

/** Một câu nghe được trong lượt micro. */
interface Utterance {
  readonly text: string;
  /** Máy đã chốt câu này (sau đó là câu khác). */
  readonly final: boolean;
  /** Lúc câu vừa hiện ra. */
  readonly at: number;
  /** Lúc máy chốt câu; null khi chưa chốt. */
  readonly finalAt: number | null;
  /** Câu trước, khi câu này chép lại cả câu đó ở đầu rồi mới thêm chữ; rỗng khi không chép. */
  readonly copied: string;
}

/** Chỗ bắt đầu nghe một điều: chữ nghe được trước chỗ này là của điều trước (hay lúc không hỏi gì), không lấy. */
interface Mark {
  /** Số câu đầu không lấy. */
  skip: number;
  /** Câu kế tiếp đang nghe dở lúc đánh dấu: phần chữ đã có, không lấy. Rỗng khi lúc đó không có câu nào dở. */
  tail: string;
  /** Câu dở đó đã có thêm chữ mới chưa. */
  grown: boolean;
}

function readUtterances(results: RecognitionResults, old: readonly Utterance[]): Utterance[] {
  const now = Date.now();
  const list: Utterance[] = [];
  for (let i = 0; i < results.length; i++) {
    const text = (results[i][0]?.transcript ?? '').trim();
    const final = results[i].isFinal;
    const known = old.at(i);
    const previous = list.at(-1)?.text ?? '';
    list.push({
      text,
      final,
      at: known?.at ?? now,
      finalAt: final ? (known?.finalAt ?? now) : null,
      copied: known ? known.copied : copies(text, previous) ? previous : '',
    });
  }
  return list;
}

function markNow(utterances: readonly Utterance[]): Mark {
  const last = utterances.at(-1);
  return last && !last.final
    ? { skip: utterances.length - 1, tail: last.text, grown: false }
    : { skip: utterances.length, tail: '', grown: false };
}

/** Chữ mới kể từ [mark]. */
function wordsSince(mark: Mark, utterances: readonly Utterance[]): string {
  if (utterances.length < mark.skip) {
    // Máy đã bỏ các câu cũ: câu nào đang có cũng là câu mới.
    mark.skip = 0;
    mark.tail = '';
  }
  const pieces: string[] = [];
  for (let i = mark.skip; i < utterances.length; i++) {
    const utterance = utterances[i];
    if (isEcho(utterance, utterances[i - 1])) continue;
    let text = utterance.text;
    if (i === mark.skip && mark.tail) text = withoutTail(mark, utterance);
    else if (utterance.copied) text = withoutStart(text, utterance.copied) ?? text;
    if (text) pieces.push(text);
  }
  return pieces.join(' ');
}

/** Phần mới của câu đang nghe dở lúc đánh dấu. */
function withoutTail(mark: Mark, { text, final }: Utterance): string {
  const rest = withoutStart(text, mark.tail);
  if (rest != null) {
    if (rest) mark.grown = true;
    return rest;
  }
  if (final && !mark.grown) {
    // Máy chốt câu cũ, viết lại khác hẳn (như số đọc bằng chữ thành chữ số): không có chữ mới.
    mark.skip += 1;
    mark.tail = '';
    return '';
  }
  // Máy bỏ câu cũ không chốt, đây là câu khác.
  mark.tail = '';
  return text;
}

/**
 * Phần còn lại của [text] sau khi bỏ [used] ở đầu; null khi [text] không bắt đầu bằng chữ đó. Máy có khi sửa lại chữ cũ
 * đôi chút ("phố văn tuân" thành "Phó Văn Tuấn"), hay viết năm sinh thành số, nên so gần giống.
 */
function withoutStart(text: string, used: string): string | null {
  const words = wordsOf(text);
  const target = lettersOf(used);
  let start = '';
  let count = 0;
  let smallest = Infinity;
  words.forEach((word, i) => {
    start += lettersOf(word);
    const difference = editDistance(start, target);
    if (difference >= smallest) return;
    smallest = difference;
    count = i + 1;
  });
  if (smallest <= target.length / 3) return words.slice(count).join(' ');
  const thisYear = new Date().getFullYear();
  const year = parseBirthYear(used, thisYear);
  if (year == null) return null;
  const end = words.findIndex((_, i) => parseBirthYear(words.slice(0, i + 1).join(' '), thisYear) === year);
  return end < 0 ? null : words.slice(end + 1).join(' ');
}

/** Câu [text] vừa hiện ra đã có cả câu trước ở đầu rồi thêm chữ: máy chép lại, không phải bác nói lại. */
function copies(text: string, previous: string): boolean {
  return wordsOf(previous).length > 1 && foldVietnamese(text).startsWith(`${foldVietnamese(previous)} `);
}

function isEcho(utterance: Utterance, previous: Utterance | undefined): boolean {
  return (
    previous?.finalAt != null &&
    utterance.at - previous.finalAt < ECHO_MS &&
    lettersOf(utterance.text) === lettersOf(previous.text)
  );
}

const wordsOf = (text: string) => text.split(/\s+/u).filter((word) => word !== '');

/** Chỉ chữ cái, chữ số, bỏ dấu, viết thường, liền nhau: để so hai câu. */
const lettersOf = (text: string) => foldVietnamese(text).replace(/[^\p{L}\p{N}]+/gu, '');

/** Số chữ cái phải thêm, bớt, đổi để [a] thành [b]. */
function editDistance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next.push(Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)));
    }
    row = next;
  }
  return row[b.length];
}

// ---- Micro ----

/** Lượt micro đang mở (hay đang mở dở). */
interface Mic {
  readonly id: number;
  readonly recognition: Recognition;
  /** Lúc micro mở xong; null khi còn đang mở. */
  openedAt: number | null;
  utterances: readonly Utterance[];
}

/** Lần nghe đang nhận chữ của micro. */
interface Listener {
  opened(): void;
  heard(): void;
  /** Lượt micro đã hết: mã lỗi của trình duyệt, rỗng khi tự tắt, "interrupted" khi trang tắt để làm việc khác. */
  ended(error: string): void;
}

let mic: Mic | null = null;
let micCount = 0;
let listener: Listener | null = null;
let parkTimer = 0;
/** Chưa tới lúc này thì chưa mở lượt micro khác. */
let notBefore = 0;

function openMicrophone(Recognizer: RecognitionConstructor): boolean {
  holdAudio();
  const recognition = new Recognizer();
  recognition.lang = 'vi-VN';
  recognition.interimResults = true;
  // Nghe liền nhiều câu: hết câu này micro vẫn mở, bác im lặng cũng không tự tắt.
  recognition.continuous = true;
  recognition.maxAlternatives = 1;
  const current: Mic = { id: ++micCount, recognition, openedAt: null, utterances: [] };
  recognition.onstart = () => {
    note(`#${current.id} micro mở`);
    current.openedAt = Date.now();
    recount();
    // Mở micro làm iPhone đổi cách phát tiếng, có khi ngắt đoạn im lặng: phát lại.
    holdAudio();
    listener?.opened();
  };
  recognition.onaudiostart = () => {
    note(`#${current.id} có tiếng vào micro`);
    recount();
  };
  recognition.onresult = ({ results }) => {
    current.utterances = readUtterances(results, current.utterances);
    note(`#${current.id} ${current.utterances.map(({ text, final }) => `${final ? 'chốt' : 'nghe'} "${text}"`).join(' · ')}`);
    listener?.heard();
  };
  // Sau khi báo lỗi, Safari có khi không báo tắt nữa: lỗi hay tắt đều là hết lượt này.
  recognition.onerror = ({ error }) => lose(current, error);
  recognition.onend = () => lose(current, '');
  mic = current;
  try {
    recognition.start();
    note(`#${current.id} start()`);
    return true;
  } catch (error) {
    note(`#${current.id} start() lỗi: ${String(error)}`);
    drop(current);
    restAudio();
    return false;
  }
}

/** Thôi nhận tin của lượt micro [current]. */
function drop(current: Mic): void {
  const { recognition } = current;
  recognition.onstart = null;
  recognition.onaudiostart = null;
  recognition.onresult = null;
  recognition.onerror = null;
  recognition.onend = null;
  if (mic === current) mic = null;
  window.clearTimeout(parkTimer);
  if (current.openedAt != null) recount();
  notBefore = Date.now() + REOPEN_DELAY_MS;
}

/** Lượt micro tự hết: báo lỗi, hay trình duyệt tự tắt. */
function lose(current: Mic, error: string): void {
  note(`#${current.id} ${error ? `lỗi: ${error}` : 'tự tắt'}`);
  drop(current);
  // Micro đang mở mà báo không thu được: Safari vừa dò ra bộ thu hỏng và bỏ nó, lượt sau có bộ thu mới.
  if (error === 'audio-capture') unit = null;
  restAudio();
  listener?.ended(error);
}

/** Tắt micro. */
function shut(reason: string): void {
  const current = mic;
  if (!current) return;
  note(`#${current.id} tắt micro (${reason})`);
  drop(current);
  try {
    current.recognition.abort();
  } catch {
    // Đã tắt rồi.
  }
  restAudio();
}

/** Để micro mở thêm [time] rồi mới tắt; chữ nghe được lúc này bỏ đi. */
function park(time = PARK_MS): void {
  window.clearTimeout(parkTimer);
  if (mic) parkTimer = window.setTimeout(() => shut('không ai nói nữa'), time);
  else restAudio();
}

/** Thôi lần nghe đang dở, báo bác bấm "Nói lại". */
function interrupt(): void {
  const interrupted = listener;
  listener = null;
  interrupted?.ended('interrupted');
}

/** Tắt micro và nhường hẳn âm thanh ngay, vì trang sắp làm việc khác. Đang nghe dở thì lần nghe đó thôi. */
export function closeMicrophone(reason: string): void {
  shut(reason);
  releaseAudio();
  interrupt();
}

/**
 * Trang sắp phát tiếng (bài kinh, video, tiếng chuông): tắt micro, thôi giữ âm thanh. Micro còn mở, hay trang còn giữ âm
 * thanh kiểu đang thu, thì iPhone phát tiếng rất nhỏ như đang gọi điện.
 */
export function yieldToSound(reason: string): void {
  // Trang chưa dùng micro lần nào.
  if (!context && !mic) return;
  closeMicrophone(reason);
  setAudioType('playback');
}

/** Sang màn khác: thôi nghe. Micro tắt luôn, hay khi đã mở đủ RECYCLE_MS (xem đầu tệp). */
function leaveScreen(): void {
  interrupt();
  if (!mic) return;
  const rest = RECYCLE_MS - (mic.openedAt == null ? 0 : Date.now() - mic.openedAt);
  if (rest > 0) park(rest);
  else shut('sang màn khác');
}

let watching = false;

/** Rời trang, sang màn khác hay sắp phát tiếng thì tắt micro. */
function watchPage(): void {
  if (watching) return;
  watching = true;
  const leavePage = () => {
    closeMicrophone('rời trang');
    saveUnit();
  };
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') leavePage();
    // Lúc trang ẩn, iPhone cho Safari ngủ, việc dò bộ thu cũng dừng: bộ thu hỏng thì tính lại từ lúc quay lại.
    else if (unit?.brokenAt != null) unit.countedFrom = unit.brokenAt = Date.now();
  });
  window.addEventListener('pagehide', leavePage);
  const topScreen = computed(() => screens.value.at(-1)?.key);
  let seen = topScreen.peek();
  effect(() => {
    const key = topScreen.value;
    if (key === seen) return;
    seen = key;
    untracked(leaveScreen);
  });
  // Lần chạy đầu là lúc bác vừa bấm micro: bài đang phát (nếu có) đang được dừng, không phải sắp phát.
  let ready = false;
  effect(() => {
    if ((isPlaying.value || isBuffering.value) && ready) untracked(() => yieldToSound('sắp phát bài'));
  });
  ready = true;
}

// ---- Bộ thu của iPhone ----

/** Bộ thu mà Safari đang để chạy, từ lượt micro gần đây (xem đầu tệp). */
interface CaptureUnit {
  /** Lúc Safari đếm lại từ đầu để dò: mỗi khi micro mở hay tắt. */
  countedFrom: number;
  /** Safari đã dò được ít nhất một lần: micro tắt rồi thì nó dò 2 giây một lần, không phải 20 giây. */
  checked: boolean;
  /** Lúc trang thôi giữ âm thanh, từ đó coi như bộ thu hỏng cho tới khi Safari bỏ nó; null khi còn tốt. */
  brokenAt: number | null;
}

/** Bộ thu hỏng không khỏi khi tải lại trang, nên nhớ cả qua lần tải lại. */
const UNIT_KEY = 'nk.captureUnit';

/** null khi chưa mở micro, hay Safari đã bỏ bộ thu cũ: lượt sau có bộ thu mới. */
let unit: CaptureUnit | null = savedUnit();

function savedUnit(): CaptureUnit | null {
  try {
    const saved: unknown = JSON.parse(sessionStorage.getItem(UNIT_KEY) ?? 'null');
    if (!saved || typeof saved !== 'object') return null;
    const { countedFrom, checked, brokenAt } = saved as Partial<CaptureUnit>;
    if (typeof countedFrom !== 'number' || typeof brokenAt !== 'number') return null;
    return { countedFrom, checked: checked === true, brokenAt };
  } catch {
    return null;
  }
}

function saveUnit(): void {
  try {
    const current = currentUnit();
    if (current) sessionStorage.setItem(UNIT_KEY, JSON.stringify(current));
    else sessionStorage.removeItem(UNIT_KEY);
  } catch {
    // Không nhớ được thì thôi: vẫn còn cách tắt rồi mở lại khi "điếc".
  }
}

/** Lúc chắc chắn Safari đã bỏ bộ thu hỏng này. */
function healedAt({ countedFrom, checked, brokenAt }: CaptureUnit): number {
  if (brokenAt == null) return Infinity;
  return Math.max(countedFrom, brokenAt) + (checked ? RECOVER_MS : SLOW_RECOVER_MS);
}

function currentUnit(): CaptureUnit | null {
  if (unit && Date.now() >= healedAt(unit)) unit = null;
  return unit;
}

/** Micro vừa mở hay tắt: Safari đếm lại từ đầu. */
function recount(): void {
  const now = Date.now();
  unit = currentUnit() ?? { countedFrom: now, checked: false, brokenAt: null };
  if (now - unit.countedFrom >= CHECK_MS) unit.checked = true;
  unit.countedFrom = now;
}

/** Còn chờ [wait] nữa mới mở micro được. [rebuild]: phải mở rồi tắt một lượt trước đã, cho Safari dò nhanh. */
function readiness(): { readonly wait: number; readonly rebuild: boolean } {
  const now = Date.now();
  const rest = Math.max(0, notBefore - now);
  const broken = currentUnit();
  if (broken?.brokenAt == null) return { wait: rest, rebuild: false };
  const heal = Math.max(rest, healedAt(broken) - now);
  const check = Math.max(rest, broken.countedFrom + CHECK_MS - now);
  return broken.checked || heal <= check + RECOVER_MS ? { wait: heal, rebuild: false } : { wait: check, rebuild: true };
}

// ---- Giữ âm thanh của trang ----

let context: AudioContext | null = null;
let holdTimer = 0;

/** Phát lặp một đoạn im lặng (xem đầu tệp). Lần đầu phải gọi ngay trong lúc bác bấm: iPhone chỉ cho phát tiếng khi đó. */
function holdAudio(): void {
  window.clearTimeout(holdTimer);
  if (!context) {
    if (typeof AudioContext === 'undefined') return;
    try {
      const created = new AudioContext();
      const silence = created.createBufferSource();
      silence.buffer = created.createBuffer(1, created.sampleRate, created.sampleRate);
      silence.loop = true;
      silence.connect(created.destination);
      silence.start();
      created.onstatechange = () => {
        note(`giữ âm thanh: ${created.state}`);
        if (created.state === 'running') return;
        // iPhone ngắt tiếng của trang: micro còn mở thì phát lại, tắt rồi thì coi như bộ thu hỏng.
        if (mic) window.setTimeout(() => mic && holdAudio(), 300);
        else releaseAudio();
      };
      context = created;
    } catch (error) {
      note(`không giữ được âm thanh: ${String(error)}`);
      return;
    }
  }
  if (context.state !== 'running') void context.resume().catch(() => {});
}

/** Micro vừa tắt. Safari đang dò nhanh thì thôi giữ âm thanh luôn, vài giây nữa là có bộ thu mới; chưa thì giữ thêm. */
function restAudio(): void {
  window.clearTimeout(holdTimer);
  if (unit?.checked || context?.state !== 'running') releaseAudio();
  else holdTimer = window.setTimeout(releaseAudio, HOLD_MS);
}

/** Thôi giữ âm thanh: từ đây bộ thu coi như hỏng. */
function releaseAudio(): void {
  window.clearTimeout(holdTimer);
  if (mic) return;
  const current = currentUnit();
  if (current) current.brokenAt ??= Date.now();
  void context?.suspend().catch(() => {});
}

// ---- Nghe ----

/** Bắt đầu nghe; trả về hàm dừng nghe (bỏ dở, không báo gì nữa). */
export function listenOnIphone(
  Recognizer: RecognitionConstructor,
  callbacks: SpeechCallbacks,
  request: SpeechRequest,
): () => void {
  watchPage();
  window.clearTimeout(parkTimer);
  // Giữ âm thanh trước rồi mới dừng bài đang phát: dừng bài lúc không còn gì giữ thì iPhone dừng luôn bộ thu.
  holdAudio();
  prepareAudio();

  let done = false;
  let mark: Mark = { skip: 0, tail: '', grown: false };
  let heard = '';
  let settled = false;
  /** Số lượt micro lần nghe này đã mở. */
  let openings = 0;
  /** Lượt đang mở được mở ngay lúc bác bấm. */
  let inTap = false;
  let recycled = false;
  /** Lượt đang mở chỉ để Safari dò nhanh, không để nghe. */
  let rebuilding = false;
  /** Lượt này micro đã mở xong. */
  let opened = false;
  let openTimer = 0;
  let hintTimer = 0;
  let silenceTimer = 0;
  let finishTimer = 0;

  const clearTimers = () => {
    for (const timer of [openTimer, hintTimer, silenceTimer, finishTimer]) window.clearTimeout(timer);
  };
  const detach = () => {
    done = true;
    clearTimers();
    if (listener === me) listener = null;
  };
  const finish = () => {
    if (done) return;
    detach();
    note(`lấy chữ: "${heard}"`);
    park();
    callbacks.onFinal(heard);
  };
  const fail = (error: string) => {
    if (done) return;
    detach();
    note(`thôi nghe: ${error || 'không mở được micro'}`);
    shut('không nghe được');
    callbacks.onError(errorMessage(error, request));
  };

  const open = () => {
    clearTimers();
    const { wait, rebuild } = readiness();
    if (wait > 0 || rebuild) note(`chờ ${(wait / 1000).toFixed(1)} giây${rebuild ? ', mở rồi tắt một lượt' : ''}`);
    rebuilding = rebuild;
    inTap = openings === 0 && wait === 0;
    callbacks.onOpening?.(rebuild || wait > SLOW_OPENING_MS);
    if (wait > 0) openTimer = window.setTimeout(openNow, wait);
    else openNow();
  };
  const openNow = () => {
    openings += 1;
    opened = false;
    mark = { skip: 0, tail: '', grown: false };
    openTimer = window.setTimeout(() => fail(''), OPENING_MAX_MS);
    if (!openMicrophone(Recognizer)) fail(inTap ? '' : 'no-speech');
  };

  /** Bắt đầu đếm lúc im lặng: một lúc thì nhắc bác, lâu nữa thì coi như micro "điếc", tắt rồi mở lại một lần. */
  const watchSilence = () => {
    window.clearTimeout(hintTimer);
    window.clearTimeout(silenceTimer);
    if (mic?.openedAt == null) return;
    const silentFor = mic.utterances.length > 0 ? 0 : Date.now() - mic.openedAt;
    hintTimer = window.setTimeout(() => callbacks.onQuiet?.(), QUIET_HINT_MS);
    silenceTimer = window.setTimeout(onSilence, Math.max(RECYCLE_MS - silentFor, RECYCLE_AGAIN_MS));
  };
  const onSilence = () => {
    if (recycled) {
      fail(mic && mic.utterances.length > 0 ? 'no-speech' : 'iphone-silent');
      return;
    }
    recycled = true;
    shut('lâu không ra chữ');
    open();
  };

  const me: Listener = {
    opened() {
      window.clearTimeout(openTimer);
      opened = true;
      if (rebuilding) {
        openTimer = window.setTimeout(() => {
          shut('cho Safari dò lại');
          open();
        }, REBUILD_OPEN_MS);
        return;
      }
      callbacks.onListening?.();
      watchSilence();
    },
    heard() {
      if (rebuilding) return;
      const utterances = mic?.utterances ?? [];
      const text = wordsSince(mark, utterances);
      const nowSettled = utterances.at(-1)?.final ?? false;
      if (text === heard && nowSettled === settled) return;
      const changed = text !== heard;
      heard = text;
      settled = nowSettled;
      window.clearTimeout(finishTimer);
      if (changed) callbacks.onPartial(text);
      if (!text) {
        if (changed) watchSilence();
        return;
      }
      window.clearTimeout(hintTimer);
      window.clearTimeout(silenceTimer);
      finishTimer = window.setTimeout(finish, settled ? request.pauseMs : QUIET_AFTER_SPEECH_MS);
    },
    ended(error) {
      clearTimers();
      // Trang sắp làm việc khác (rời trang, phát bài…) thì không lấy chữ dở: lấy là bảng người khấn hỏi luôn điều kế.
      if (heard && error !== 'interrupted') {
        finish();
        return;
      }
      switch (error) {
        case '':
        case 'no-speech':
        case 'aborted':
          if (openings < MAX_OPENINGS) open();
          else fail('no-speech');
          break;
        case 'interrupted':
          // Micro đã tắt, hay để mở thêm một lúc (leaveScreen).
          detach();
          note('thôi nghe: trang làm việc khác');
          callbacks.onError(errorMessage('no-speech', request));
          break;
        case 'audio-capture':
          // Lượt đang nghe mà bộ thu hỏng (xem lose): mở lại được. Bác vừa bấm mà báo ngay thì là máy không cho.
          if (opened && !recycled) {
            recycled = true;
            open();
          } else {
            fail(error);
          }
          break;
        case 'not-allowed':
        case 'service-not-allowed':
          // Lượt không mở ngay lúc bác bấm: iPhone có thể không cho; báo bấm "Nói lại", không báo chưa được phép.
          fail(inTap ? error : 'no-speech');
          break;
        default:
          fail(error);
      }
    },
  };

  listener = me;
  if (mic) {
    // Micro còn mở từ điều trước: nghe tiếp, chỉ lấy chữ từ đây.
    mark = markNow(mic.utterances);
    note(`nghe tiếp bằng #${mic.id}`);
    if (mic.openedAt == null) {
      callbacks.onOpening?.(false);
      openTimer = window.setTimeout(() => fail(''), OPENING_MAX_MS);
    } else {
      opened = true;
      callbacks.onListening?.();
      watchSilence();
    }
  } else {
    open();
  }

  return () => {
    if (done) return;
    detach();
    note('thôi nghe (bấm dừng, sang điều khác hay đóng bảng)');
    park();
  };
}

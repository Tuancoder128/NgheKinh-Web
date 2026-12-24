// Nghe giọng nói trên iPhone, iPad (speech.ts gọi khi onIphone()).
//
// iOS 27 có lỗi (WebKit bug 326069): một lượt nghe tắt đi, trên trang không còn gì giữ âm thanh, thì iPhone tắt bộ thu mà
// vẫn tưởng bộ thu đang chạy. Lượt nghe sau báo đã mở (chấm cam sáng) nhưng chỉ thu được im lặng: nói mãi không ra chữ,
// không báo lỗi. Vì thế họ tên nghe được, còn năm sinh, nơi ở, pháp danh… thì không. WebKit đã sửa, nhưng các bản iOS đã
// phát hành tới 24/12/2026 chưa có bản sửa đó. Trang tránh bằng mấy cách:
// - Một lượt micro dùng chung cho mọi điều. Nghe xong điều này thì để micro mở, điều kế nghe tiếp bằng chính lượt đó và
//   chỉ lấy chữ mới (Mark). Nghe xong, bác bấm dừng hay đóng bảng thì PARK_MS sau mới tắt, phòng khi bác nói điều khác.
// - Từ lúc mở micro tới sau khi tắt vài giây, trang phát lặp một đoạn im lặng (holdAudio): còn nó thì iPhone không tắt bộ
//   thu, lượt sau không "điếc".
// - Vẫn "điếc" (như đã bị từ trước): micro mở RECYCLE_MS không ra chữ nào thì tắt, chờ RECOVER_MS rồi mở lại. Bộ thu chạy
//   quá 20 giây thì iPhone mới tự dò lại, thấy hỏng thì dựng lại; tắt mở sớm hơn thì lại phải đếm từ đầu. Mở lại vẫn không
//   ra chữ thì báo, kèm cách nói bằng micro của bàn phím (của iPhone, không dính lỗi này).
// - Không đọc câu hỏi bằng giọng máy: giọng máy làm lượt nghe đang mở tắt theo.
// - Tắt micro trước khi trang phát tiếng (mở bài kinh, tiếng chuông): micro còn mở thì iPhone phát tiếng rất nhỏ. Rời
//   trang, sang màn khác, bấm gõ chữ (nhường micro cho bàn phím) cũng tắt.

import { computed, effect, untracked } from '@preact/signals';
import { screens } from '../app/nav';
import { parseBirthYear } from '../domain/birthYear';
import { foldVietnamese } from '../domain/text';
import { isBuffering, isPlaying } from '../player/engine';
import {
  errorMessage,
  note,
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
/** Micro mở mà chừng này chưa ra chữ nào thì coi như "điếc": tắt rồi mở lại. Phải quá 20 giây, xem đầu tệp. */
const RECYCLE_MS = 21_000;
/** Nghe tiếp bằng lượt đã mở sẵn từ trước mà lượt đó chưa ra chữ nào: chờ ít nhất chừng này rồi mới coi như "điếc". */
const RECYCLE_AGAIN_MS = 8_000;
/** Tắt lượt "điếc" rồi chờ chừng này mới mở lại, cho iPhone kịp dựng lại bộ thu. */
const RECOVER_MS = 5_000;
/** Lượt nghe vừa tắt thì chờ chừng này mới mở lượt khác. */
const REOPEN_DELAY_MS = 500;
/** Mở micro quá chừng này chưa xong (bác còn đang đọc lời hỏi quyền của iPhone) thì thôi. */
const OPENING_MAX_MS = 60_000;
/** Số lượt mở micro tối đa cho một lần nghe. */
const MAX_OPENINGS = 5;
/** Nghe xong (hay bác bấm dừng, đóng bảng) thì để micro mở thêm chừng này, phòng khi bác nói điều khác. */
const PARK_MS = 30_000;
/** Micro tắt rồi, chừng này sau mới thôi giữ âm thanh. */
const RELEASE_AUDIO_MS = 8_000;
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
    // Mở micro làm iPhone đổi cách phát tiếng, có khi ngắt đoạn im lặng: phát lại.
    holdAudio();
    listener?.opened();
  };
  recognition.onaudiostart = () => note(`#${current.id} có tiếng vào micro`);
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
  notBefore = Date.now() + REOPEN_DELAY_MS;
  releaseAudio();
}

/** Lượt micro tự hết: báo lỗi, hay trình duyệt tự tắt. */
function lose(current: Mic, error: string): void {
  note(`#${current.id} ${error ? `lỗi: ${error}` : 'tự tắt'}`);
  drop(current);
  listener?.ended(error);
}

/** Tắt micro. */
function shut(reason: string): void {
  const current = mic;
  if (!current) return;
  note(`#${current.id} tắt micro (${reason})`);
  drop(current);
  const silentFor = current.openedAt != null && current.utterances.length === 0 ? Date.now() - current.openedAt : 0;
  if (silentFor >= RECYCLE_MS) notBefore = Date.now() + RECOVER_MS;
  try {
    current.recognition.abort();
  } catch {
    // Đã tắt rồi.
  }
}

/** Để micro mở thêm một lúc rồi mới tắt; chữ nghe được lúc này bỏ đi. */
function park(): void {
  window.clearTimeout(parkTimer);
  if (mic) parkTimer = window.setTimeout(() => shut('không ai nói nữa'), PARK_MS);
}

/** Tắt micro ngay, vì trang sắp làm việc khác. Đang nghe dở thì lần nghe đó thôi, báo bác bấm "Nói lại". */
export function closeMicrophone(reason: string): void {
  const interrupted = listener;
  listener = null;
  shut(reason);
  interrupted?.ended('interrupted');
}

let watching = false;

/** Rời trang, sang màn khác hay sắp phát tiếng thì tắt micro. */
function watchPage(): void {
  if (watching) return;
  watching = true;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') closeMicrophone('rời trang');
  });
  window.addEventListener('pagehide', () => closeMicrophone('rời trang'));
  const topScreen = computed(() => screens.value.at(-1)?.key);
  let seen = topScreen.peek();
  effect(() => {
    const key = topScreen.value;
    if (key === seen) return;
    seen = key;
    untracked(() => closeMicrophone('sang màn khác'));
  });
  effect(() => {
    if (!isPlaying.value && !isBuffering.value) return;
    untracked(() => {
      if (!mic && !listener) return;
      closeMicrophone('sắp phát bài');
      // Micro vừa tắt mà để "auto" thì iPhone có khi vẫn phát tiếng nhỏ như lúc đang thu.
      setAudioType('playback');
    });
  });
}

// ---- Giữ âm thanh của trang ----

let context: AudioContext | null = null;
let releaseTimer = 0;

/** Phát lặp một đoạn im lặng (xem đầu tệp). Lần đầu phải gọi ngay trong lúc bác bấm: iPhone chỉ cho phát tiếng khi đó. */
function holdAudio(): void {
  window.clearTimeout(releaseTimer);
  if (!context) {
    if (typeof AudioContext === 'undefined') return;
    try {
      const created = new AudioContext();
      const silence = created.createBufferSource();
      silence.buffer = created.createBuffer(1, created.sampleRate, created.sampleRate);
      silence.loop = true;
      silence.connect(created.destination);
      silence.start();
      created.onstatechange = () => note(`giữ âm thanh: ${created.state}`);
      context = created;
    } catch (error) {
      note(`không giữ được âm thanh: ${String(error)}`);
      return;
    }
  }
  if (context.state !== 'running') void context.resume().catch(() => {});
}

function releaseAudio(): void {
  window.clearTimeout(releaseTimer);
  releaseTimer = window.setTimeout(() => {
    if (!mic) void context?.suspend().catch(() => {});
  }, RELEASE_AUDIO_MS);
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
  holdAudio();

  let done = false;
  let mark: Mark = { skip: 0, tail: '', grown: false };
  let heard = '';
  let settled = false;
  /** Số lượt micro lần nghe này đã mở. */
  let openings = 0;
  let recycled = false;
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
  /** Xong việc nghe: để micro mở cho điều kế, hay tắt luôn. */
  const rest = () => (request.keepMic ? park() : shut('nghe xong'));
  const finish = () => {
    if (done) return;
    detach();
    note(`lấy chữ: "${heard}"`);
    rest();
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
    callbacks.onOpening?.();
    const wait = notBefore - Date.now();
    if (wait > 0) openTimer = window.setTimeout(openNow, wait);
    else openNow();
  };
  const openNow = () => {
    openings += 1;
    mark = { skip: 0, tail: '', grown: false };
    openTimer = window.setTimeout(() => fail(''), OPENING_MAX_MS);
    if (!openMicrophone(Recognizer)) fail(openings === 1 ? '' : 'no-speech');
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
      callbacks.onListening?.();
      watchSilence();
    },
    heard() {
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
          fail('no-speech');
          break;
        case 'not-allowed':
        case 'service-not-allowed':
          // Lượt mở lại không do bác bấm: iPhone có thể không cho; báo bấm "Nói lại", không báo chưa được phép.
          fail(openings === 1 ? error : 'no-speech');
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
      callbacks.onOpening?.();
      openTimer = window.setTimeout(() => fail(''), OPENING_MAX_MS);
    } else {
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
    rest();
  };
}

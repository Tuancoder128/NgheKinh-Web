// Nghe giọng nói bằng bộ nhận giọng của trình duyệt (Web Speech API, tiếng Việt), thay cho RecognizerIntent bên
// Android (SpeechInput.kt). Chrome trên Android và Safari trên iPhone có; trình duyệt không có thì ẩn nút micro.
//
// Bộ nghe của trình duyệt khó tính hơn bảng nghe của Google bên Android, nên trang tự lo mấy việc:
// - Mỗi lúc chỉ một lượt nghe. Nghe xong (hay bác bấm dừng) là thôi nhận chữ và tắt micro; lượt mới thì thôi lượt cũ.
// - Chrome trên Android tự tắt micro sau vài giây im lặng, lúc bác còn đang đọc câu hỏi hay đang nghĩ: chưa nghe được
//   chữ nào thì trang tự mở lại micro, chờ bác nói tới WAIT_FOR_SPEECH_MS, bác không phải bấm lại.
// - Bác nói xong mà QUIET_AFTER_SPEECH_MS không có chữ mới thì lấy chữ đã nghe được (có trình duyệt không báo xong câu).
// - Một lượt mở micro mà STUCK_AFTER_MS không ra chữ nào thì mở lượt khác.
// - iPhone, iPad: Safari (iOS 27) chỉ nghe được lượt đầu, các lượt sau "điếc": không ra chữ, không báo lỗi, chỉ đóng hẳn
//   Safari mới hết (WebKit bug 321436, chưa sửa). Cách người ta thử thấy được: trước mỗi lượt nghe, đọc một câu ngắn
//   bằng giọng máy, đọc xong chừng 0,4 giây mới mở micro; và không bao giờ cắt ngang lượt nghe (stop, abort, hay mở lượt
//   mới khi lượt cũ còn mở, Safari tự cắt lượt cũ): cắt một lần là mọi lượt sau "điếc". Nên trên iPhone, máy đọc to câu
//   hỏi ("Bác nói năm sinh của bác.") rồi mới nghe. Lượt đã ra chữ thì để tự tắt (quá RETIRE_GRACE_MS mới cắt) rồi mới
//   mở lượt mới. Lượt chưa ra chữ (bác chưa nói, bấm dừng, đóng bảng) thì không cắt, không mở lượt khác: để nó mở, lần
//   nghe sau nghe tiếp bằng chính lượt đó; chờ WAIT_FOR_SPEECH_MS không ra chữ thì báo (kèm cách tắt hẳn Safari, nói
//   bằng micro trên bàn phím).
// - Trước khi nghe: trả âm thanh của trang về mặc định (tiếng chuông đặt "chỉ phát" để kêu cả khi gạt im lặng, mà như
//   thế iPhone không thu được micro), và tạm dừng bài đang phát cho micro khỏi nghe lẫn tiếng kinh.
//
// Mở trang với ?chandoan=giong thì bảng nói hiện nhật ký nghe ở dưới (speechLog), để chụp gửi khi micro không nghe.

import { signal } from '@preact/signals';
import { isPlaying, pause } from '../player/engine';

interface RecognitionAlternative {
  readonly transcript: string;
}

interface RecognitionResult {
  readonly isFinal: boolean;
  readonly length: number;
  readonly [index: number]: RecognitionAlternative;
}

interface RecognitionEvent {
  readonly results: { readonly length: number; readonly [index: number]: RecognitionResult };
}

interface RecognitionErrorEvent {
  readonly error: string;
}

interface Recognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onaudiostart: (() => void) | null;
  onresult: ((event: RecognitionEvent) => void) | null;
  onerror: ((event: RecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

type RecognitionConstructor = new () => Recognition;

type AudioSessionNavigator = Navigator & { audioSession?: { type: string } };

const RecognitionClass: RecognitionConstructor | undefined =
  (window as unknown as { SpeechRecognition?: RecognitionConstructor }).SpeechRecognition ??
  (window as unknown as { webkitSpeechRecognition?: RecognitionConstructor }).webkitSpeechRecognition;

/** Trình duyệt này nghe được giọng nói. */
export const speechSupported = RecognitionClass != null;

export interface SpeechCallbacks {
  /** Chữ nghe được tới lúc này (chưa xong câu). */
  onPartial: (text: string) => void;
  /** Nghe xong một câu. */
  onFinal: (text: string) => void;
  /** Không nghe được: lời báo cho người dùng. */
  onError: (message: string) => void;
  /** iPhone: máy đang đọc câu hỏi, chưa mở micro; bác nghe hết câu rồi hãy nói. */
  onAsking?: () => void;
  /** Micro đã mở, bác nói được rồi. */
  onListening?: () => void;
}

/**
 * Lời của việc đang nói: [say] là việc phải nói lại ("nói tên bài"), [instead] là việc làm thay khi không nói được ("gõ
 * chữ để tìm"), [feature] là tên việc nghe giọng nói ("Tìm bằng giọng nói"), [prompt] là câu hỏi máy đọc to trên iPhone
 * trước khi nghe ("Bác nói tên bài cần tìm.").
 */
export interface SpeechWording {
  readonly say: string;
  readonly instead: string;
  readonly feature: string;
  readonly prompt: string;
}

/** Lời của ô tìm kiếm. */
const SEARCH_WORDING: SpeechWording = {
  say: 'nói tên bài',
  instead: 'gõ chữ để tìm',
  feature: 'Tìm bằng giọng nói',
  prompt: 'Bác nói tên bài cần tìm.',
};

/** Bác đã nói mà chừng này không có chữ mới thì coi như nói xong (có trình duyệt không bao giờ báo xong câu). */
const QUIET_AFTER_SPEECH_MS = 2_500;
/**
 * Chờ bác bắt đầu nói tối đa chừng này, tính từ lúc bấm micro; trong lúc chờ, micro tự tắt thì mở lượt khác. iPhone:
 * một lượt mở micro mà chừng này không ra chữ thì báo (không mở lượt khác).
 */
const WAIT_FOR_SPEECH_MS = 20_000;
/** Chrome: một lượt mở micro mà chừng này không ra chữ nào thì thôi lượt đó, mở lượt khác. */
const STUCK_AFTER_MS = 10_000;
/** Chrome: thôi lượt cũ rồi chờ chừng này mới mở lượt mới, cho bộ nghe kịp nhả micro. */
const REOPEN_DELAY_MS = 300;
/** Số lượt mở micro tối đa cho một lần bấm. */
const MAX_ATTEMPTS = 8;
/** iPhone: mỗi lượt mở micro phải đọc lại câu hỏi, nên chỉ hỏi lại một lần. */
const MAX_ATTEMPTS_IPHONE = 2;
/** iPhone: đọc xong câu hỏi chừng này mới mở micro (người ta đo thấy 0,4 giây là được). */
const AFTER_PROMPT_MS = 400;
/** iPhone: lượt nghe đã ra chữ, đã thôi mà chừng này chưa tự tắt thì mới cắt (cắt ngang làm các lượt sau "điếc"). */
const RETIRE_GRACE_MS = 5_000;
/** iPhone: chờ lượt cũ tự tắt quá chừng này thì thôi, báo không nghe được (khỏi đứng mãi ở "Máy đang hỏi…"). */
const WAIT_PREVIOUS_MAX_MS = 10_000;
/** Đọc câu hỏi quá chừng này (cộng 120 ms mỗi chữ cái) mà chưa báo đọc xong thì thôi chờ, mở micro luôn. */
const PROMPT_TIMEOUT_MS = 4_000;
/** Nhật ký chẩn đoán giữ chừng này dòng cuối. */
const LOG_LINES = 80;

const DEBUG_KEY = 'nk.speechDebug';

/** Đang chẩn đoán nghe giọng nói: mở trang với ?chandoan=giong (giữ tới khi đóng thẻ). */
export const speechDebug: boolean = (() => {
  try {
    if (new URLSearchParams(location.search).get('chandoan') === 'giong') sessionStorage.setItem(DEBUG_KEY, '1');
    return sessionStorage.getItem(DEBUG_KEY) === '1';
  } catch {
    return false;
  }
})();

/** Nhật ký nghe giọng nói (chỉ ghi khi [speechDebug]): mỗi dòng một việc, kèm số giây kể từ lúc mở trang. */
export const speechLog = signal<readonly string[]>([]);

function note(text: string): void {
  if (!speechDebug) return;
  speechLog.value = [...speechLog.peek(), `${(performance.now() / 1000).toFixed(1)} ${text}`].slice(-LOG_LINES);
}

let environmentNoted = false;

/** Ghi một lần: máy, trình duyệt, kiểu âm thanh của trang, số giọng đọc tiếng Việt. */
function noteEnvironment(): void {
  if (!speechDebug || environmentNoted) return;
  environmentNoted = true;
  const agent = navigator.userAgent;
  const system = agent.match(/(?:iPhone OS|CPU OS|Android|Mac OS X|Windows NT) [\d_.]+/)?.[0] ?? '?';
  const browsers = agent.match(/(?:CriOS|FxiOS|EdgiOS|EdgA|SamsungBrowser|Zalo|Version|Chrome|Firefox)\/[\d.]+/g) ?? [];
  const audio = (navigator as AudioSessionNavigator).audioSession?.type ?? '-';
  const voices = window.speechSynthesis?.getVoices().filter((voice) => voice.lang.toLowerCase().startsWith('vi'));
  note(
    `máy: ${system.replace(/_/g, '.')} · ${browsers.join(' ') || '?'} · iphone=${onIphone()} · âm thanh=${audio}` +
      ` · giọng Việt=${voices?.length ?? '-'}`,
  );
}

/**
 * iPhone, iPad (cả iPad hiện như máy Mac): mọi trình duyệt ở đó đều là Safari bên trong. Như isIos (install.ts), nhưng
 * đọc lại mỗi lần nghe (đổi userAgent là thử được).
 */
function onIphone(): boolean {
  const agent = navigator.userAgent;
  return /iPad|iPhone|iPod/.test(agent) || (/Macintosh/.test(agent) && navigator.maxTouchPoints > 1);
}

/** Một lượt mở micro. */
interface Session {
  readonly id: number;
  readonly recognition: Recognition;
  /** Đã tắt hẳn (trình duyệt báo hết lượt, hay đã bị cắt). */
  ended: boolean;
  /** Đã ra chữ nào chưa. */
  heardAnything: boolean;
  /** iPhone: hẹn cắt khi đã thôi mà lượt này chưa tự tắt. */
  cutTimer: number;
  /** Xong khi lượt này tắt hẳn. */
  readonly whenEnded: Promise<void>;
  markEnded(): void;
}

let sessionCount = 0;
/** Lượt nghe đang nhận chữ; null khi không có. */
let active: Session | null = null;
/** Lượt nghe mở gần nhất: iPhone chờ nó tắt hẳn rồi mới mở lượt mới. */
let lastSession: Session | null = null;
/** Lúc thôi lượt nghe gần nhất (Chrome: mở lượt mới ngay sau đó dễ hỏng). */
let lastRetiredAt = 0;

function newSession(recognition: Recognition): Session {
  let resolve = () => {};
  const whenEnded = new Promise<void>((done) => {
    resolve = done;
  });
  const session: Session = {
    id: ++sessionCount,
    recognition,
    ended: false,
    heardAnything: false,
    cutTimer: 0,
    whenEnded,
    markEnded() {
      if (session.ended) return;
      session.ended = true;
      resolve();
    },
  };
  return session;
}

/**
 * Thôi nhận chữ của một lượt nghe. Chrome: tắt micro ngay. iPhone: cắt ngang làm các lượt sau "điếc". Lượt đã ra chữ thì
 * để tự tắt (thường ngay khi bác ngưng nói), quá RETIRE_GRACE_MS mới cắt. Lượt chưa ra chữ thì để mở, không cắt: lần
 * nghe sau nghe tiếp bằng chính lượt đó (begin).
 */
function retire(session: Session): void {
  const recognition = session.recognition;
  recognition.onstart = null;
  recognition.onaudiostart = null;
  recognition.onresult = null;
  recognition.onerror = null;
  if (active === session) active = null;
  lastRetiredAt = Date.now();
  if (session.ended) {
    recognition.onend = null;
    return;
  }
  const cut = () => {
    if (session.ended) return;
    note(`#${session.id} cắt`);
    recognition.onend = null;
    try {
      recognition.abort();
    } catch {
      // Đã tắt rồi.
    }
    session.markEnded();
  };
  if (!onIphone()) {
    cut();
    return;
  }
  recognition.onend = () => {
    note(`#${session.id} tự tắt`);
    recognition.onend = null;
    window.clearTimeout(session.cutTimer);
    session.markEnded();
  };
  if (session.heardAnything) session.cutTimer = window.setTimeout(cut, RETIRE_GRACE_MS);
  else note(`#${session.id} để mở (chưa ra chữ)`);
}

/** Câu đang đọc: giữ lại, kẻo trình duyệt dọn mất thì không báo đọc xong. */
let utterance: SpeechSynthesisUtterance | null = null;

/** Đọc to [text] bằng giọng máy; đọc xong (hay không đọc được) thì gọi [then]. Trả về hàm thôi đọc. */
function speak(text: string, then: () => void): () => void {
  const synth = window.speechSynthesis;
  if (!synth || typeof SpeechSynthesisUtterance === 'undefined') {
    note('không có giọng đọc');
    then();
    return () => {};
  }
  let finished = false;
  let safety = 0;
  const proceed = (why: string) => {
    if (finished) return;
    finished = true;
    window.clearTimeout(safety);
    note(`đọc xong (${why})`);
    then();
  };
  // Hàng đợi đọc có khi kẹt (một câu không báo đọc xong thì các câu sau cũng đứng): dọn trước khi đọc.
  if (synth.speaking || synth.pending) synth.cancel();
  const spoken = new SpeechSynthesisUtterance(text);
  spoken.lang = 'vi-VN';
  const voice = synth.getVoices().find((candidate) => candidate.lang.toLowerCase().replace('_', '-').startsWith('vi'));
  if (voice) spoken.voice = voice;
  spoken.onend = () => proceed('end');
  spoken.onerror = (event) => proceed(`lỗi ${event.error}`);
  utterance = spoken;
  safety = window.setTimeout(() => {
    synth.cancel();
    proceed('quá lâu');
  }, PROMPT_TIMEOUT_MS + text.length * 120);
  note(`đọc "${text}" (${voice?.name ?? 'giọng mặc định'})`);
  synth.speak(spoken);
  return () => {
    if (finished) return;
    finished = true;
    window.clearTimeout(safety);
    if (utterance === spoken) synth.cancel();
  };
}

/**
 * Trước khi nghe: trả âm thanh của trang về mặc định (tiếng chuông đặt "chỉ phát" để kêu cả khi gạt im lặng; như thế
 * iPhone không thu được micro), và tạm dừng bài đang phát cho micro khỏi nghe lẫn tiếng kinh.
 */
function prepareAudio(): void {
  try {
    const session = (navigator as AudioSessionNavigator).audioSession;
    if (session && session.type !== 'auto') {
      note(`âm thanh ${session.type} → auto`);
      session.type = 'auto';
    }
  } catch {
    // Trình duyệt không cho đổi.
  }
  if (isPlaying.peek()) {
    note('dừng bài đang phát');
    pause();
  }
}

/** Bắt đầu nghe; trả về hàm dừng nghe (bỏ dở, không báo gì nữa). */
export function listen(callbacks: SpeechCallbacks, wording: SpeechWording = SEARCH_WORDING): () => void {
  if (!RecognitionClass) {
    callbacks.onError(NO_VOICE_MESSAGE);
    return () => {};
  }
  const Recognizer = RecognitionClass;
  const iphone = onIphone();
  const maxAttempts = iphone ? MAX_ATTEMPTS_IPHONE : MAX_ATTEMPTS;
  noteEnvironment();
  note(`nghe: ${wording.say}`);
  // Lượt trước (ở bảng này hay chỗ khác) còn mở thì thôi nhận chữ của nó.
  if (active) retire(active);
  prepareAudio();
  const startedAt = Date.now();
  let done = false;
  let heard = '';
  let attempts = 0;
  let session: Session | null = null;
  let quietTimer = 0;
  let stuckTimer = 0;
  let openTimer = 0;
  let stopAsking: (() => void) | null = null;

  const release = () => {
    window.clearTimeout(quietTimer);
    window.clearTimeout(stuckTimer);
    window.clearTimeout(openTimer);
    stopAsking?.();
    stopAsking = null;
    if (session) retire(session);
    session = null;
  };
  const finish = (text: string) => {
    if (done) return;
    done = true;
    note(`lấy chữ: "${text}"`);
    release();
    callbacks.onFinal(text);
  };
  const fail = (error: string) => {
    if (done) return;
    done = true;
    note(`thôi nghe: ${error || 'không mở được micro'}`);
    release();
    callbacks.onError(errorMessage(error, wording));
  };
  // Lượt nghe đã tắt (im lặng, không ra chữ, trình duyệt tự tắt): có chữ thì lấy chữ đó; chưa có chữ mà còn trong thời
  // gian chờ thì mở lượt khác; hết thời gian chờ thì báo.
  const reopenOrEnd = (error: string) => {
    if (done) return;
    if (heard.trim()) {
      finish(heard);
      return;
    }
    if (attempts >= maxAttempts || Date.now() - startedAt >= WAIT_FOR_SPEECH_MS) {
      fail(error);
      return;
    }
    release();
    begin();
  };
  // Lượt nghe mở mà lâu không ra chữ. Chrome: thôi lượt đó, mở lượt khác. iPhone: không mở lượt khác (phải cắt lượt cũ,
  // mà cắt thì các lượt sau "điếc"): chờ tới WAIT_FOR_SPEECH_MS rồi báo; lượt đó để mở cho lần bấm "Nói lại".
  const armStuck = (id: number) => {
    window.clearTimeout(stuckTimer);
    const after = iphone ? WAIT_FOR_SPEECH_MS : STUCK_AFTER_MS;
    stuckTimer = window.setTimeout(() => {
      note(`#${id} ${after / 1000} giây chưa ra chữ`);
      if (iphone) fail('iphone-silent');
      else reopenOrEnd('no-speech');
    }, after);
  };
  // Nhận chữ, lỗi, lúc tắt của lượt nghe [current] cho lần nghe này.
  const watch = (current: Session) => {
    const recognition = current.recognition;
    const id = current.id;
    recognition.onstart = () => {
      note(`#${id} micro mở`);
      if (!done && session === current) callbacks.onListening?.();
    };
    recognition.onaudiostart = () => note(`#${id} có tiếng vào micro`);
    recognition.onresult = (event) => {
      if (done || session !== current) return;
      window.clearTimeout(stuckTimer);
      window.clearTimeout(quietTimer);
      const text = transcriptOf(event.results);
      if (text.trim()) {
        heard = text;
        current.heardAnything = true;
      }
      let final = false;
      for (let i = 0; i < event.results.length; i++) final ||= event.results[i].isFinal;
      note(`#${id} ${final ? 'xong câu' : 'đang nghe'}: "${text}"`);
      if (final && heard.trim()) {
        finish(heard);
        return;
      }
      callbacks.onPartial(heard);
      if (heard.trim()) quietTimer = window.setTimeout(() => finish(heard), QUIET_AFTER_SPEECH_MS);
      else armStuck(id);
    };
    recognition.onerror = (event) => {
      note(`#${id} lỗi: ${event.error}`);
      if (done || session !== current) return;
      switch (event.error) {
        case 'no-speech':
        case 'aborted':
          reopenOrEnd('no-speech');
          break;
        case 'not-allowed':
        case 'service-not-allowed':
          // Lần mở lại không do bác bấm: trình duyệt có thể không cho; báo bấm "Nói lại", không báo chưa được phép.
          if (attempts === 1) fail(event.error);
          else reopenOrEnd('no-speech');
          break;
        default:
          fail(event.error);
      }
    };
    recognition.onend = () => {
      note(`#${id} tắt`);
      current.markEnded();
      if (done || session !== current) return;
      reopenOrEnd('no-speech');
    };
    session = current;
    active = current;
    armStuck(id);
  };
  const open = () => {
    if (done) return;
    const recognition = new Recognizer();
    const current = newSession(recognition);
    recognition.lang = 'vi-VN';
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.maxAlternatives = 1;
    lastSession = current;
    watch(current);
    try {
      recognition.start();
      note(`#${current.id} start()`);
    } catch (error) {
      note(`#${current.id} start() lỗi: ${String(error)}`);
      current.markEnded();
      fail(attempts === 1 ? '' : 'no-speech');
    }
  };
  // Mở một lượt nghe. Chrome: mở ngay (vừa thôi lượt cũ thì chờ REOPEN_DELAY_MS). iPhone: chờ lượt cũ tự tắt hẳn, đọc
  // câu hỏi, đọc xong AFTER_PROMPT_MS mới mở micro.
  const begin = () => {
    attempts += 1;
    const attempt = attempts;
    const stillWanted = () => !done && attempt === attempts;
    if (!iphone) {
      const wait = lastRetiredAt + REOPEN_DELAY_MS - Date.now();
      if (wait > 0) openTimer = window.setTimeout(open, wait);
      else open();
      return;
    }
    const previous = lastSession;
    // Lượt cũ còn mở mà chưa ra chữ nào (bác vừa bấm "Bỏ qua", "Dừng nghe" rồi nói lại…): nghe tiếp bằng chính lượt đó,
    // không đọc câu hỏi, không mở lượt mới (mở lượt mới phải chờ lượt cũ tự tắt hay cắt nó, mà cắt thì lượt sau "điếc").
    if (attempt === 1 && previous && !previous.ended && !previous.heardAnything) {
      window.clearTimeout(previous.cutTimer);
      note(`nghe tiếp bằng #${previous.id}`);
      watch(previous);
      callbacks.onListening?.();
      return;
    }
    callbacks.onAsking?.();
    const ask = () => {
      if (!stillWanted()) return;
      stopAsking = speak(wording.prompt, () => {
        stopAsking = null;
        if (stillWanted()) openTimer = window.setTimeout(open, AFTER_PROMPT_MS);
      });
    };
    // Lượt cũ đã tắt thì đọc ngay trong lúc bấm (lần đầu đọc, Safari đòi bác vừa chạm).
    if (!previous || previous.ended) {
      ask();
    } else {
      note(`chờ #${previous.id} tự tắt`);
      openTimer = window.setTimeout(() => {
        note(`#${previous.id} ${WAIT_PREVIOUS_MAX_MS / 1000} giây chưa tắt`);
        if (stillWanted()) fail('iphone-silent');
      }, WAIT_PREVIOUS_MAX_MS);
      void previous.whenEnded.then(() => {
        window.clearTimeout(openTimer);
        ask();
      });
    }
  };

  begin();
  return () => {
    if (done) return;
    done = true;
    note('thôi nghe (bấm dừng, sang điều khác hay đóng bảng)');
    release();
  };
}

/**
 * Chữ nghe được trong một lượt. Chrome trên Android có khi gửi lặp lại cả câu thành nhiều phần ("xin", "xin chào",
 * "xin chào bác"): phần sau đã chứa phần trước thì chỉ lấy phần sau, không ghép thành chữ lặp.
 */
function transcriptOf(results: RecognitionEvent['results']): string {
  let text = '';
  for (let i = 0; i < results.length; i++) {
    const part = results[i][0]?.transcript ?? '';
    const before = text.trim().toLocaleLowerCase('vi');
    if (before && part.trim().toLocaleLowerCase('vi').startsWith(before)) text = part;
    else text += part;
  }
  return text;
}

export const NO_VOICE_MESSAGE = 'Máy này chưa nghe được giọng nói, bác gõ chữ nhé.';

function errorMessage(error: string, { say, instead, feature }: SpeechWording): string {
  switch (error) {
    case 'no-speech':
    case 'aborted':
      return `Chưa nghe rõ tiếng bác. Bác bấm “Nói lại” rồi ${say} nhé.`;
    case 'audio-capture':
      return `Chưa mở được micro của máy. Bác ${instead} nhé.`;
    case 'not-allowed':
    case 'service-not-allowed':
      return `Trình duyệt chưa được phép dùng micro. Bác cho phép dùng micro rồi bấm “Nói lại”, hoặc ${instead} nhé.`;
    case 'network':
      return `${feature} cần có mạng. Bác bật Wi-Fi hoặc 4G rồi bấm “Nói lại”, hoặc ${instead} nhé.`;
    case 'iphone-silent':
      // iPhone: micro mở mà không ra chữ; có thể Safari đã "điếc" (WebKit bug 321436), chỉ tắt hẳn Safari mới hết.
      return (
        `Máy chưa nghe được tiếng bác. Bác bấm “Nói lại” rồi ${say}. Vẫn không được thì bác vuốt tắt hẳn Safari rồi mở ` +
        `lại trang này, hoặc ${instead}: bàn phím iPhone có nút micro để nói.`
      );
    default:
      return `Chưa nghe được. Bác bấm “Nói lại”, hoặc ${instead} nhé.`;
  }
}

// Nghe giọng nói bằng bộ nhận giọng của trình duyệt (Web Speech API, tiếng Việt), thay cho RecognizerIntent bên
// Android (SpeechInput.kt). Chrome trên Android và Safari trên iPhone có; trình duyệt không có thì ẩn nút micro.
//
// Bộ nghe của trình duyệt khó tính hơn bảng nghe của Google bên Android, nên trang tự lo mấy việc:
// - Mỗi lúc chỉ một lượt nghe. Nghe xong (hay bác bấm dừng) là tắt hẳn micro, và lượt mới thì dừng hẳn lượt cũ: lượt
//   cũ còn mở thì giữ micro, lượt sau nói mãi không ra chữ (trước đây ở bảng người khấn chỉ điều hỏi đầu tiên, họ tên,
//   là nghe được).
// - Chrome trên Android tự tắt micro sau vài giây im lặng, lúc bác còn đang đọc câu hỏi hay đang nghĩ: chưa nghe được
//   chữ nào thì trang tự mở lại micro, chờ bác nói tới WAIT_FOR_SPEECH_MS, bác không phải bấm lại.
// - Safari có khi không bao giờ báo xong câu: bác nói xong, im QUIET_AFTER_SPEECH_MS là lấy chữ đã nghe được.
// - Một lượt mở micro mà không có tin gì cả (kẹt) thì mở lại.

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
  onresult: ((event: RecognitionEvent) => void) | null;
  onerror: ((event: RecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

type RecognitionConstructor = new () => Recognition;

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
}

/**
 * Lời báo khi không nghe được, theo việc đang nói: [say] là việc phải nói lại ("nói tên bài"), [instead] là việc làm
 * thay khi không nói được ("gõ chữ để tìm"), [feature] là tên việc nghe giọng nói ("Tìm bằng giọng nói").
 */
export interface SpeechWording {
  readonly say: string;
  readonly instead: string;
  readonly feature: string;
}

/** Lời báo của ô tìm kiếm. */
const SEARCH_WORDING: SpeechWording = { say: 'nói tên bài', instead: 'gõ chữ để tìm', feature: 'Tìm bằng giọng nói' };

/** Lượt nghe đang mở (mỗi lúc chỉ một lượt): bắt đầu lượt mới thì dừng hẳn lượt này, kẻo nó còn giữ micro. */
let active: Recognition | null = null;

/** Bác đã nói mà chừng này không có chữ mới thì coi như nói xong (Safari có khi không bao giờ báo xong câu). */
const QUIET_AFTER_SPEECH_MS = 2_500;
/**
 * Chờ bác bắt đầu nói tối đa chừng này, tính từ lúc bấm micro. Trong lúc chờ, trình duyệt tự tắt micro (Chrome trên
 * Android: vài giây im lặng) thì trang mở lại.
 */
const WAIT_FOR_SPEECH_MS = 20_000;
/** Một lượt mở micro mà chừng này không có tin gì (không chữ, không lỗi, không tắt): coi như kẹt, mở lại. */
const STUCK_AFTER_MS = 10_000;
/** Mở lại micro sau chừng này, cho bộ nghe kịp nhả micro của lượt trước. */
const REOPEN_DELAY_MS = 300;

/** Tắt hẳn một lượt nghe, không nhận tin gì của nó nữa. */
function shutDown(recognition: Recognition): void {
  recognition.onresult = null;
  recognition.onerror = null;
  recognition.onend = null;
  try {
    recognition.abort();
  } catch {
    // Đã tắt rồi.
  }
  if (active === recognition) active = null;
}

/** Bắt đầu nghe; trả về hàm dừng nghe (bỏ dở, không báo gì nữa). */
export function listen(callbacks: SpeechCallbacks, wording: SpeechWording = SEARCH_WORDING): () => void {
  if (!RecognitionClass) {
    callbacks.onError(NO_VOICE_MESSAGE);
    return () => {};
  }
  const Recognizer = RecognitionClass;
  // Lượt trước (ở bảng này hay chỗ khác) còn mở thì tắt hẳn, nhả micro cho lượt này.
  if (active) shutDown(active);
  const startedAt = Date.now();
  let done = false;
  let heard = '';
  let recognition: Recognition | null = null;
  let quietTimer = 0;
  let stuckTimer = 0;
  let reopenTimer = 0;

  const release = () => {
    window.clearTimeout(quietTimer);
    window.clearTimeout(stuckTimer);
    window.clearTimeout(reopenTimer);
    if (recognition) shutDown(recognition);
    recognition = null;
  };
  const finish = (text: string) => {
    if (done) return;
    done = true;
    release();
    callbacks.onFinal(text);
  };
  const fail = (error: string) => {
    if (done) return;
    done = true;
    release();
    callbacks.onError(errorMessage(error, wording));
  };
  // Micro đã tắt (im lặng, kẹt, trình duyệt tự tắt): có chữ thì lấy chữ đó; chưa có chữ mà còn trong thời gian chờ thì
  // mở lại micro; hết thời gian chờ thì báo.
  const reopenOrEnd = (error: string) => {
    if (done) return;
    if (heard.trim()) {
      finish(heard);
      return;
    }
    if (Date.now() - startedAt >= WAIT_FOR_SPEECH_MS) {
      fail(error);
      return;
    }
    release();
    reopenTimer = window.setTimeout(() => begin(false), REOPEN_DELAY_MS);
  };
  const begin = (first: boolean) => {
    if (done) return;
    const current = new Recognizer();
    current.lang = 'vi-VN';
    current.interimResults = true;
    current.continuous = false;
    current.maxAlternatives = 1;
    current.onresult = (event) => {
      if (done || recognition !== current) return;
      window.clearTimeout(stuckTimer);
      window.clearTimeout(quietTimer);
      const text = transcriptOf(event.results);
      if (text.trim()) heard = text;
      let final = false;
      for (let i = 0; i < event.results.length; i++) final ||= event.results[i].isFinal;
      if (final && heard.trim()) {
        finish(heard);
        return;
      }
      callbacks.onPartial(heard);
      if (heard.trim()) quietTimer = window.setTimeout(() => finish(heard), QUIET_AFTER_SPEECH_MS);
      else stuckTimer = window.setTimeout(() => reopenOrEnd('no-speech'), STUCK_AFTER_MS);
    };
    current.onerror = (event) => {
      if (done || recognition !== current) return;
      switch (event.error) {
        case 'no-speech':
        case 'aborted':
          reopenOrEnd('no-speech');
          break;
        case 'not-allowed':
        case 'service-not-allowed':
          // Lần mở lại không do bác bấm (Safari đòi bác bấm mới cho mở micro): báo bấm "Nói lại", không báo chưa
          // được phép, vì lần đầu đã được phép.
          if (first) fail(event.error);
          else reopenOrEnd('no-speech');
          break;
        default:
          fail(event.error);
      }
    };
    current.onend = () => {
      if (done || recognition !== current) return;
      reopenOrEnd('no-speech');
    };
    recognition = current;
    active = current;
    stuckTimer = window.setTimeout(() => reopenOrEnd('no-speech'), STUCK_AFTER_MS);
    try {
      current.start();
    } catch {
      fail(first ? '' : 'no-speech');
    }
  };
  begin(true);
  return () => {
    if (done) return;
    done = true;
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
    default:
      return `Chưa nghe được. Bác bấm “Nói lại”, hoặc ${instead} nhé.`;
  }
}

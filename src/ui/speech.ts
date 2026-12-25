// Nghe giọng nói bằng bộ nhận giọng của trình duyệt (Web Speech API, tiếng Việt), thay cho RecognizerIntent bên
// Android (SpeechInput.kt). Chrome trên Android và Safari trên iPhone có; trình duyệt không có thì ẩn nút micro.
//
// iPhone có lỗi riêng nên nghe theo cách riêng (speechIphone.ts). Ở đây là cách nghe của Chrome. Bộ nghe của trình duyệt
// khó tính hơn bảng nghe của Google bên Android, nên trang tự lo mấy việc:
// - Mỗi lúc chỉ một lượt nghe. Nghe xong (hay bác bấm dừng) là thôi nhận chữ và tắt micro; lượt mới thì thôi lượt cũ.
// - Chrome trên Android tự tắt micro sau vài giây im lặng, lúc bác còn đang đọc câu hỏi hay đang nghĩ: chưa nghe được
//   chữ nào thì trang tự mở lại micro, chờ bác nói tới WAIT_FOR_SPEECH_MS, bác không phải bấm lại.
// - Bác nói xong mà QUIET_AFTER_SPEECH_MS không có chữ mới thì lấy chữ đã nghe được (có trình duyệt không báo xong câu).
// - Một lượt mở micro mà STUCK_AFTER_MS không ra chữ nào thì mở lượt khác.

import { listenOnIphone } from './speechIphone';
import {
  errorMessage,
  NO_VOICE_MESSAGE,
  note,
  noteEnvironment,
  onIphone,
  prepareAudio,
  QUIET_AFTER_SPEECH_MS,
  RecognitionClass,
  type Recognition,
  type RecognitionConstructor,
  type RecognitionResults,
  type SpeechCallbacks,
  type SpeechRequest,
} from './speechShared';

export { closeMicrophone, yieldToSound } from './speechIphone';
export {
  NO_VOICE_MESSAGE,
  onIphone,
  openingText,
  setAudioType,
  speechDebug,
  speechLog,
  speechSupported,
  toggleSpeechDebug,
  type SpeechRequest,
} from './speechShared';

/** Chờ bác bắt đầu nói tối đa chừng này, tính từ lúc bấm micro; trong lúc chờ, micro tự tắt thì mở lượt khác. */
const WAIT_FOR_SPEECH_MS = 20_000;
/** Một lượt mở micro mà chừng này không ra chữ nào thì thôi lượt đó, mở lượt khác. */
const STUCK_AFTER_MS = 10_000;
/** Thôi lượt cũ rồi chờ chừng này mới mở lượt mới, cho bộ nghe kịp nhả micro. */
const REOPEN_DELAY_MS = 300;
/** Số lượt mở micro tối đa cho một lần bấm. */
const MAX_ATTEMPTS = 8;

/** Lượt nghe đang nhận chữ (Chrome); null khi không có. */
let active: Recognition | null = null;
/** Lúc thôi lượt nghe gần nhất: mở lượt mới ngay sau đó dễ hỏng. */
let lastRetiredAt = 0;

/** Bắt đầu nghe; trả về hàm dừng nghe (bỏ dở, không báo gì nữa). */
export function listen(callbacks: SpeechCallbacks, request: SpeechRequest): () => void {
  if (!RecognitionClass) {
    callbacks.onError(NO_VOICE_MESSAGE);
    return () => {};
  }
  noteEnvironment();
  note(`nghe: ${request.say}`);
  // Lượt trước (ở bảng này hay chỗ khác) còn mở thì thôi nhận chữ của nó.
  if (active) retire(active);
  if (onIphone()) return listenOnIphone(RecognitionClass, callbacks, request);
  prepareAudio();
  return listenOnChrome(RecognitionClass, callbacks, request);
}

/** Thôi nhận chữ của một lượt nghe và tắt micro. */
function retire(recognition: Recognition): void {
  recognition.onstart = null;
  recognition.onaudiostart = null;
  recognition.onresult = null;
  recognition.onerror = null;
  recognition.onend = null;
  if (active === recognition) active = null;
  lastRetiredAt = Date.now();
  try {
    recognition.abort();
  } catch {
    // Đã tắt rồi.
  }
}

function listenOnChrome(
  Recognizer: RecognitionConstructor,
  callbacks: SpeechCallbacks,
  request: SpeechRequest,
): () => void {
  const startedAt = Date.now();
  let done = false;
  let heard = '';
  let attempts = 0;
  let session: Recognition | null = null;
  let quietTimer = 0;
  let stuckTimer = 0;
  let openTimer = 0;

  const release = () => {
    window.clearTimeout(quietTimer);
    window.clearTimeout(stuckTimer);
    window.clearTimeout(openTimer);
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
    callbacks.onError(errorMessage(error, request));
  };
  // Lượt nghe đã tắt (im lặng, không ra chữ, trình duyệt tự tắt): có chữ thì lấy chữ đó; chưa có chữ mà còn trong thời
  // gian chờ thì mở lượt khác; hết thời gian chờ thì báo.
  const reopenOrEnd = () => {
    if (done) return;
    if (heard.trim()) {
      finish(heard);
    } else if (attempts >= MAX_ATTEMPTS || Date.now() - startedAt >= WAIT_FOR_SPEECH_MS) {
      fail('no-speech');
    } else {
      release();
      begin();
    }
  };
  const armStuck = (id: number) => {
    window.clearTimeout(stuckTimer);
    stuckTimer = window.setTimeout(() => {
      note(`#${id} ${STUCK_AFTER_MS / 1000} giây chưa ra chữ`);
      reopenOrEnd();
    }, STUCK_AFTER_MS);
  };
  const open = () => {
    if (done) return;
    const id = attempts;
    const recognition = new Recognizer();
    recognition.lang = 'vi-VN';
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.maxAlternatives = 1;
    recognition.onstart = () => {
      note(`#${id} micro mở`);
      callbacks.onListening?.();
    };
    recognition.onaudiostart = () => note(`#${id} có tiếng vào micro`);
    recognition.onresult = ({ results }) => {
      window.clearTimeout(stuckTimer);
      window.clearTimeout(quietTimer);
      const text = transcriptOf(results);
      if (text.trim()) heard = text;
      let final = false;
      for (let i = 0; i < results.length; i++) final ||= results[i].isFinal;
      note(`#${id} ${final ? 'xong câu' : 'đang nghe'}: "${text}"`);
      if (final && heard.trim()) {
        finish(heard);
        return;
      }
      callbacks.onPartial(heard);
      if (heard.trim()) quietTimer = window.setTimeout(() => finish(heard), QUIET_AFTER_SPEECH_MS);
      else armStuck(id);
    };
    recognition.onerror = ({ error }) => {
      note(`#${id} lỗi: ${error}`);
      switch (error) {
        case 'no-speech':
        case 'aborted':
          reopenOrEnd();
          break;
        case 'not-allowed':
        case 'service-not-allowed':
          // Lần mở lại không do bác bấm: trình duyệt có thể không cho; báo bấm "Nói lại", không báo chưa được phép.
          if (attempts === 1) fail(error);
          else reopenOrEnd();
          break;
        default:
          fail(error);
      }
    };
    recognition.onend = () => {
      note(`#${id} tắt`);
      reopenOrEnd();
    };
    session = recognition;
    active = recognition;
    armStuck(id);
    try {
      recognition.start();
      note(`#${id} start()`);
    } catch (error) {
      note(`#${id} start() lỗi: ${String(error)}`);
      fail(attempts === 1 ? '' : 'no-speech');
    }
  };
  // Mở một lượt nghe; vừa thôi lượt cũ thì chờ REOPEN_DELAY_MS.
  const begin = () => {
    attempts += 1;
    const wait = lastRetiredAt + REOPEN_DELAY_MS - Date.now();
    if (wait > 0) openTimer = window.setTimeout(open, wait);
    else open();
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
function transcriptOf(results: RecognitionResults): string {
  let text = '';
  for (let i = 0; i < results.length; i++) {
    const part = results[i][0]?.transcript ?? '';
    const before = text.trim().toLocaleLowerCase('vi');
    if (before && part.trim().toLocaleLowerCase('vi').startsWith(before)) text = part;
    else text += part;
  }
  return text;
}

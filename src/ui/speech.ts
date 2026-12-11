// Nghe giọng nói bằng bộ nhận giọng của trình duyệt (Web Speech API, tiếng Việt), thay cho RecognizerIntent bên
// Android (SpeechInput.kt). Chrome trên Android và Safari trên iPhone có; trình duyệt không có thì ẩn nút micro.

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

/** Bắt đầu nghe; trả về hàm dừng nghe (bỏ dở, không báo gì nữa). */
export function listen(callbacks: SpeechCallbacks, wording: SpeechWording = SEARCH_WORDING): () => void {
  if (!RecognitionClass) {
    callbacks.onError(NO_VOICE_MESSAGE);
    return () => {};
  }
  const recognition = new RecognitionClass();
  recognition.lang = 'vi-VN';
  recognition.interimResults = true;
  recognition.continuous = false;
  recognition.maxAlternatives = 1;
  let done = false;
  let heard = '';
  recognition.onresult = (event) => {
    let text = '';
    let final = false;
    for (let i = 0; i < event.results.length; i++) {
      const result = event.results[i];
      text += result[0]?.transcript ?? '';
      final ||= result.isFinal;
    }
    heard = text;
    if (final && !done) {
      done = true;
      callbacks.onFinal(text);
    } else if (!done) {
      callbacks.onPartial(text);
    }
  };
  recognition.onerror = (event) => {
    if (done) return;
    done = true;
    callbacks.onError(errorMessage(event.error, wording));
  };
  recognition.onend = () => {
    if (done) return;
    done = true;
    // Hết lượt nghe mà chưa xong câu: lấy chữ đã nghe được, không có thì báo chưa nghe rõ.
    if (heard.trim()) callbacks.onFinal(heard);
    else callbacks.onError(errorMessage('no-speech', wording));
  };
  try {
    recognition.start();
  } catch {
    done = true;
    callbacks.onError(errorMessage('', wording));
  }
  return () => {
    if (done) return;
    done = true;
    recognition.abort();
  };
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

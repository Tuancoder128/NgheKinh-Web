// Phần dùng chung khi nghe giọng nói (speech.ts, speechIphone.ts): kiểu của Web Speech API, việc dọn âm thanh của trang
// trước khi mở micro, lời báo khi không nghe được, và nhật ký chẩn đoán.

import { signal } from '@preact/signals';
import { isBuffering, isPlaying, pause } from '../player/engine';

interface RecognitionAlternative {
  readonly transcript: string;
}

interface RecognitionResult {
  readonly isFinal: boolean;
  readonly length: number;
  readonly [index: number]: RecognitionAlternative;
}

export interface RecognitionResults {
  readonly length: number;
  readonly [index: number]: RecognitionResult;
}

export interface Recognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onaudiostart: (() => void) | null;
  onresult: ((event: { readonly results: RecognitionResults }) => void) | null;
  onerror: ((event: { readonly error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

export type RecognitionConstructor = new () => Recognition;

export const RecognitionClass: RecognitionConstructor | undefined =
  (window as unknown as { SpeechRecognition?: RecognitionConstructor }).SpeechRecognition ??
  (window as unknown as { webkitSpeechRecognition?: RecognitionConstructor }).webkitSpeechRecognition;

/** Trình duyệt này nghe được giọng nói. */
export const speechSupported = RecognitionClass != null;

export const NO_VOICE_MESSAGE = 'Máy này chưa nghe được giọng nói, bác gõ chữ nhé.';

export interface SpeechCallbacks {
  /** Chữ nghe được tới lúc này (chưa xong câu). */
  onPartial: (text: string) => void;
  /** Nghe xong một câu. */
  onFinal: (text: string) => void;
  /** Không nghe được: lời báo cho người dùng. */
  onError: (message: string) => void;
  /**
   * iPhone: đang mở micro (hay tắt rồi mở lại), chưa nghe được, bác chờ một chút rồi hãy nói. [slow]: chờ khá lâu, có khi
   * gần nửa phút; nên mời bác nói bằng micro của bàn phím.
   */
  onOpening?: (slow: boolean) => void;
  /** Micro đã mở, bác nói được rồi. */
  onListening?: () => void;
  /** iPhone: micro mở một lúc rồi mà chưa nghe thấy gì. Vẫn đang nghe. */
  onQuiet?: () => void;
}

/** Một việc cần nghe: lời để báo cho bác, và (chỉ iPhone) lúc nào thì coi như bác nói xong. */
export interface SpeechRequest {
  /** Việc phải nói lại, như "nói tên bài". */
  readonly say: string;
  /** Việc làm thay khi không nói được, như "gõ chữ để tìm". */
  readonly instead: string;
  /** Tên việc nghe giọng nói, như "Tìm bằng giọng nói". */
  readonly feature: string;
  /** iPhone: máy chốt câu rồi, bác ngưng thêm chừng này thì coi như nói xong. */
  readonly pauseMs: number;
}

/** Chữ hiện lúc iPhone đang mở micro, chưa nghe được ([slow] như ở SpeechCallbacks.onOpening). */
export function openingText(slow: boolean): string {
  return slow
    ? 'Micro đang mở lại, bác chờ chừng nửa phút, hay bấm nút dưới đây để nói ngay.'
    : 'Đang mở micro, bác chờ một chút…';
}

/** Bác đã nói mà chừng này không có chữ mới thì coi như nói xong (có trình duyệt không bao giờ báo xong câu). */
export const QUIET_AFTER_SPEECH_MS = 2_500;

/**
 * iPhone, iPad (cả iPad hiện như máy Mac): mọi trình duyệt ở đó đều là Safari bên trong. Như isIos (install.ts), nhưng
 * đọc lại mỗi lần nghe (đổi userAgent là thử được).
 */
export function onIphone(): boolean {
  const agent = navigator.userAgent;
  return /iPad|iPhone|iPod/.test(agent) || (/Macintosh/.test(agent) && navigator.maxTouchPoints > 1);
}

/** Lời báo khi không nghe được, theo mã lỗi của trình duyệt (hay "iphone-silent": micro mở mà không ra chữ). */
export function errorMessage(error: string, { say, instead, feature }: SpeechRequest): string {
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
      return `Máy chưa nghe được tiếng bác. Bác bấm “Nói lại” rồi ${say}, hoặc bấm “Nói bằng micro của bàn phím” nhé.`;
    default:
      return `Chưa nghe được. Bác bấm “Nói lại”, hoặc ${instead} nhé.`;
  }
}

// ---- Âm thanh của trang ----

type AudioSessionNavigator = Navigator & { audioSession?: { type: string } };

/**
 * Kiểu âm thanh của trang (Audio Session API, chỉ Safari có): "auto" thì thu được micro; "playback" thì phát như nghe
 * nhạc, kêu cả khi gạt im lặng, nhưng iPhone không thu được micro.
 */
export function setAudioType(type: 'auto' | 'playback'): void {
  try {
    const session = (navigator as AudioSessionNavigator).audioSession;
    if (!session || session.type === type) return;
    note(`âm thanh ${session.type} → ${type}`);
    session.type = type;
  } catch {
    // Trình duyệt không cho đổi.
  }
}

/** Trước khi nghe: cho trang thu được micro, và tạm dừng bài đang phát cho micro khỏi nghe lẫn tiếng kinh. */
export function prepareAudio(): void {
  setAudioType('auto');
  if (isPlaying.peek() || isBuffering.peek()) {
    note('dừng bài đang phát');
    pause();
  }
}

// ---- Nhật ký chẩn đoán ----

/** Nhật ký giữ chừng này dòng cuối. */
const LOG_LINES = 120;
const DEBUG_KEY = 'nk.speechDebug';

/**
 * Đang chẩn đoán nghe giọng nói: bảng nói hiện nhật ký nghe, để chép hay chụp gửi khi micro không nghe. Bật bằng cách mở
 * trang với ?chandoan=giong, hay chạm năm lần liền vào dòng "Phiên bản web" cuối tab Cài đặt (mở từ biểu tượng thì không
 * có thanh địa chỉ). Giữ tới khi đóng trang.
 */
export const speechDebug = signal(
  (() => {
    try {
      if (new URLSearchParams(location.search).get('chandoan') === 'giong') sessionStorage.setItem(DEBUG_KEY, '1');
      return sessionStorage.getItem(DEBUG_KEY) === '1';
    } catch {
      return false;
    }
  })(),
);

/** Bật hay tắt nhật ký nghe; trả về đang bật hay không. */
export function toggleSpeechDebug(): boolean {
  speechDebug.value = !speechDebug.peek();
  try {
    if (speechDebug.peek()) sessionStorage.setItem(DEBUG_KEY, '1');
    else sessionStorage.removeItem(DEBUG_KEY);
  } catch {
    // Không nhớ được thì tải lại trang là tắt.
  }
  return speechDebug.peek();
}

/** Nhật ký nghe giọng nói, chỉ nằm trong máy: mỗi dòng một việc, kèm số giây kể từ lúc mở trang. */
export const speechLog = signal<readonly string[]>([]);

export function note(text: string): void {
  speechLog.value = [...speechLog.peek(), `${(performance.now() / 1000).toFixed(1)} ${text}`].slice(-LOG_LINES);
}

let environmentNoted = false;

/** Ghi một lần: bản trang, máy, trình duyệt, mở từ đâu, kiểu âm thanh của trang. */
export function noteEnvironment(): void {
  if (environmentNoted) return;
  environmentNoted = true;
  const agent = navigator.userAgent;
  const system = agent.match(/(?:iPhone OS|CPU OS|Android|Mac OS X|Windows NT) [\d_.]+/)?.[0] ?? '?';
  const browsers = agent.match(/(?:CriOS|FxiOS|EdgiOS|EdgA|SamsungBrowser|Zalo|Version|Chrome|Firefox)\/[\d.]+/g) ?? [];
  const standalone = window.matchMedia('(display-mode: standalone)').matches;
  const audio = (navigator as AudioSessionNavigator).audioSession?.type ?? '-';
  note(
    `bản ${__BUILD_ID__} · ${system.replace(/_/g, '.')} · ${browsers.join(' ') || '?'} · iphone=${onIphone()}` +
      ` · biểu tượng=${standalone} · âm thanh=${audio}`,
  );
}

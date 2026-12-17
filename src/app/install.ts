import { signal } from '@preact/signals';
import { showText } from '../data/messages';

// Thêm Nghe Kinh vào màn hình chính (chỉ có ở bản web). Có biểu tượng riêng thì người lớn tuổi mở lại dễ, không phải tìm
// đường dẫn trong tin nhắn, và mở từ biểu tượng thì trang hiện kín màn hình, không có thanh địa chỉ. Trên iPhone, Safari
// còn xoá dữ liệu của trang (bài đã lưu, chỗ tụng dở, lịch công phu) nếu bảy ngày không mở, trừ trang đã thêm vào màn
// hình chính.

/**
 * Cách thêm trên máy đang dùng:
 * - installed: đang mở từ biểu tượng trên màn hình chính, hay vừa thêm xong: không nhắc nữa;
 * - prompt: trình duyệt cho trang tự hỏi (Chrome, Edge, Samsung Internet…): một nút "Thêm vào màn hình chính";
 * - ios: iPhone, iPad: bác tự bấm nút Chia sẻ rồi chọn "Thêm vào MH chính";
 * - android: Android mà trình duyệt chưa cho trang tự hỏi: bấm nút ⋮ của trình duyệt rồi chọn "Thêm vào màn hình chính";
 * - inApp: đang mở bên trong Zalo, Facebook, Messenger…: phải mở bằng trình duyệt trước;
 * - none: máy tính hay trình duyệt khác: không nhắc.
 */
export type InstallWay = 'installed' | 'prompt' | 'ios' | 'android' | 'inApp' | 'none';

/** Sự kiện beforeinstallprompt (chưa có trong thư viện kiểu của TypeScript). */
interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
  readonly userChoice: Promise<{ readonly outcome: 'accepted' | 'dismissed' }>;
}

const agent = navigator.userAgent;
export const isIos = /iPad|iPhone|iPod/.test(agent) || (/Macintosh/.test(agent) && navigator.maxTouchPoints > 1);
export const isAndroid = /Android/.test(agent);

/** Điện thoại, máy tính bảng: chỉ ở đây Trang chủ mới nhắc thêm vào màn hình chính. */
export const isPhone = isIos || isAndroid;

/** Trình duyệt Samsung Internet (có sẵn trên máy Samsung): nút trình đơn ≡ nằm ở góc dưới, không phải ⋮ ở góc trên. */
export const isSamsungInternet = /SamsungBrowser/.test(agent);

/**
 * Tên nơi đang mở trang, khi đó là trình duyệt riêng bên trong Zalo, Facebook, Messenger… (người thân gửi đường dẫn qua
 * tin nhắn, bác bấm vào là mở ngay trong đó); '' khi không rõ tên; null khi đang ở trình duyệt thật. Ở trong đó không
 * thêm được vào màn hình chính, và bài đã lưu, chỗ tụng dở chỉ nằm trong đó, mở bằng Chrome hay Safari sẽ không thấy.
 */
export const inAppBrowser: string | null = (() => {
  if (/Zalo/i.test(agent)) return 'Zalo';
  if (/Orca-Android|MessengerForiOS|MessengerLiteForiOS/i.test(agent)) return 'Messenger';
  if (/FBAN|FBAV|FB_IAB|FBIOS/.test(agent)) return 'Facebook';
  if (/Instagram/.test(agent)) return 'Instagram';
  if (/TikTok|musical_ly|BytedanceWebview/i.test(agent)) return 'TikTok';
  if (isAndroid && /; wv\)/.test(agent)) return '';
  return null;
})();

/**
 * Tên trình duyệt đang mở trang, khi biết chắc: Safari trên iPhone, Chrome trên Android; null khi không rõ (trình duyệt
 * khác, hay đang ở trong Zalo, Facebook…).
 */
export const browserName: 'Safari' | 'Chrome' | null = (() => {
  if (inAppBrowser != null) return null;
  if (isIos) return /CriOS|FxiOS|EdgiOS|OPiOS/.test(agent) ? null : 'Safari';
  if (!isAndroid || !/Chrome\/\d/.test(agent)) return null;
  return /EdgA|OPR|SamsungBrowser|MiuiBrowser|YaBrowser|UCBrowser|Firefox|HeyTapBrowser|Vivaldi|coc_coc/i.test(agent)
    ? null
    : 'Chrome';
})();

function isStandalone(): boolean {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: fullscreen)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

/**
 * Lần mở này bác mở từ biểu tượng Nghe Kinh trên màn hình chính (trang kín màn hình, không có thanh địa chỉ): Trang chủ
 * chào một lần (InstalledWelcome).
 */
export const launchedStandalone = signal(isStandalone());

function firstWay(): InstallWay {
  if (launchedStandalone.peek()) return 'installed';
  if (inAppBrowser != null) return 'inApp';
  if (isIos) return 'ios';
  if (isAndroid) return 'android';
  return 'none';
}

/** Trình duyệt không hỏi được nữa (bác bấm "Huỷ" ở hộp hỏi): chỉ cách tự thêm, như máy chưa cho trang tự hỏi. */
const declinedWay = (): InstallWay => (isAndroid ? 'android' : 'none');

export const installWay = signal<InstallWay>(firstWay());

let deferred: InstallPromptEvent | null = null;

/** Nghe trình duyệt báo cho thêm vào màn hình chính được. Gọi sớm, trước khi trang vẽ xong. */
export function startInstallHelp(): void {
  window.addEventListener('beforeinstallprompt', (event) => {
    if (installWay.peek() === 'installed' || installWay.peek() === 'inApp') return;
    // Không để trình duyệt tự hiện thanh nhỏ của nó: thẻ ở Trang chủ, Cài đặt nói rõ hơn và có nút to.
    event.preventDefault();
    deferred = event as InstallPromptEvent;
    installWay.value = 'prompt';
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    installReadyAgain.value = false;
    installWay.value = 'installed';
    showText('Đã thêm Nghe Kinh vào màn hình chính. Lần sau bác chạm vào biểu tượng Nghe Kinh là mở.', true);
  });
  void checkInstalledAlready();
}

/**
 * Máy đã có biểu tượng Nghe Kinh trên màn hình chính mà bác lại mở bằng trình duyệt (như bấm đường dẫn trong tin nhắn).
 * Chrome trên Android cho trang biết điều này, nhờ manifest khai related_applications (vite.config.ts).
 */
export const installedAlready = signal(false);

/** Hỏi Chrome xem máy đã có biểu tượng Nghe Kinh chưa: có rồi thì thôi nhắc thêm. */
async function checkInstalledAlready(): Promise<void> {
  const nav = navigator as { getInstalledRelatedApps?: () => Promise<readonly { readonly platform: string }[]> };
  if (!isAndroid || inAppBrowser != null || launchedStandalone.peek() || !nav.getInstalledRelatedApps) return;
  try {
    const apps = await nav.getInstalledRelatedApps();
    if (!apps.some((app) => app.platform === 'webapp') || installWay.peek() === 'installed') return;
    deferred = null;
    installedAlready.value = true;
    installWay.value = 'installed';
  } catch {
    // Trình duyệt không cho hỏi: cứ nhắc như thường.
  }
}

/** Bấm "Thêm vào màn hình chính": trình duyệt hiện hộp hỏi của nó. */
export async function promptInstall(): Promise<void> {
  const event = deferred;
  if (!event) return;
  deferred = null;
  installReadyAgain.value = false;
  try {
    await event.prompt();
  } catch (error) {
    if (error instanceof DOMException && error.name === 'NotAllowedError') {
      // Lần chạm đã quá lâu nên trình duyệt chưa cho mở hộp hỏi: giữ lại, bác bấm lần nữa là hiện.
      deferred = event;
      installReadyAgain.value = true;
    } else {
      installWay.value = declinedWay();
    }
    return;
  }
  try {
    const { outcome } = await event.userChoice;
    installWay.value = outcome === 'accepted' ? 'installed' : declinedWay();
  } catch {
    installWay.value = declinedWay();
  }
}

/**
 * Trình duyệt Android này biết cho trang tự hỏi (Chrome, Edge, Samsung Internet…), chỉ là chưa báo. Chrome chỉ báo khi
 * bác đã xem trang chừng nửa phút và đã chạm vào trang ít nhất một lần, tính cả những lần mở trước
 * (https://web.dev/articles/install-criteria): lần đầu mở trang bằng Chrome, như vừa chuyển từ Zalo sang, thì phải chờ.
 */
const mayAskSoon = isAndroid && 'onbeforeinstallprompt' in window;

/** Chrome đòi bác xem trang chừng này (tính từ lúc mở trang) mới cho trang tự hỏi, nếu trước đó chưa từng xem trang. */
const ENGAGEMENT_MS = 30_000;
/** Chờ thêm chừng này sau mốc nửa phút, phòng Chrome báo chậm. */
const ENGAGEMENT_SLACK_MS = 8_000;
/** Trang đã mở lâu rồi mà trình duyệt chưa báo: chờ chừng này sau lần bấm (lần chạm có khi làm Chrome báo ngay). */
const WAIT_AFTER_TAP_MS = 8_000;

/** Bác vừa bấm thêm, đang chờ trình duyệt báo: nút hiện vòng xoay "Đang chuẩn bị…". */
export const askingToInstall = signal(false);

/**
 * Trình duyệt báo cho thêm khi lần chạm của bác đã quá lâu (trình duyệt chỉ cho mở hộp hỏi vài giây sau khi bác bấm):
 * nút đổi thành "Xong rồi, bác bấm vào đây để thêm", bấm lần nữa là hiện hộp hỏi.
 */
export const installReadyAgain = signal(false);

/** Đã chờ mà trình duyệt vẫn không cho trang tự hỏi: chỉ cách tự thêm (đường cuối cùng). */
export const installAskFailed = signal(false);

/** Lần chạm vừa rồi của bác vẫn còn hiệu lực: mở được hộp hỏi ngay. */
function tapStillCounts(): boolean {
  const activation = (navigator as { userActivation?: { readonly isActive: boolean } }).userActivation;
  return activation?.isActive ?? true;
}

/** Bấm "Thêm vào màn hình chính" thì hiện được hộp hỏi "Cài đặt" của trình duyệt (có khi phải chờ một chút). */
export function canAskToInstall(): boolean {
  const way = installWay.value;
  return way === 'prompt' || (way === 'android' && mayAskSoon && !installAskFailed.value);
}

/** Chờ trình duyệt báo cho thêm, tối đa [ms]; true khi đã có hộp hỏi để mở. */
function waitForPrompt(ms: number): Promise<boolean> {
  if (deferred) return Promise.resolve(true);
  return new Promise((resolve) => {
    const done = () => {
      window.clearTimeout(timer);
      window.removeEventListener('beforeinstallprompt', done);
      // startInstallHelp nghe trước nên đã giữ hộp hỏi (trừ khi không được hỏi nữa).
      resolve(deferred != null);
    };
    const timer = window.setTimeout(done, ms);
    window.addEventListener('beforeinstallprompt', done);
  });
}

/**
 * Bác bấm "Thêm vào màn hình chính": hiện ngay hộp hỏi "Cài đặt" của trình duyệt, bác bấm "Cài đặt" là biểu tượng Nghe
 * Kinh nằm trên màn hình chính. Không trang web nào tự thêm được mà không hỏi: hộp hỏi đó là của trình duyệt.
 * Trình duyệt chưa sẵn sàng (lần đầu mở bằng Chrome) thì chờ tới khi sẵn sàng, nút hiện vòng xoay, không chỉ từng bước:
 * sẵn sàng trong vài giây sau lần bấm thì hộp hỏi tự hiện, lâu hơn thì nút đổi thành "Xong rồi, bác bấm vào đây để
 * thêm". Kết quả: asked khi hộp hỏi đã hiện; ready khi phải bấm thêm lần nữa; notAllowed khi trình duyệt không cho
 * (iPhone, trình duyệt không biết hỏi, hay chờ hết cỡ vẫn không thấy báo): chỉ từng bước; busy khi đang chờ từ lần
 * bấm trước.
 */
export async function addToHomeScreen(): Promise<'asked' | 'ready' | 'notAllowed' | 'busy'> {
  if (askingToInstall.peek()) return 'busy';
  if (!canAskToInstall()) return 'notAllowed';
  if (!deferred) {
    askingToInstall.value = true;
    // Chờ tới mốc nửa phút từ lúc mở trang (performance.now() tính từ lúc đó), ít nhất WAIT_AFTER_TAP_MS.
    const waitMs = Math.max(ENGAGEMENT_MS + ENGAGEMENT_SLACK_MS - performance.now(), WAIT_AFTER_TAP_MS);
    const ready = await waitForPrompt(waitMs);
    askingToInstall.value = false;
    if (!ready) {
      installAskFailed.value = true;
      return 'notAllowed';
    }
    if (!tapStillCounts()) {
      installReadyAgain.value = true;
      return 'ready';
    }
  }
  // Hộp hỏi hiện ngay khi gọi; bác trả lời thế nào thì promptInstall tự ghi lại.
  void promptInstall();
  return 'asked';
}

/** Lời trên đầu bảng chỉ từng bước khi đã chờ hết cỡ mà trình duyệt vẫn không cho trang tự hỏi. */
export const ASK_FAILED_NOTE = 'Trình duyệt chưa cho trang tự thêm lúc này. Bác làm theo các bước dưới đây nhé.';

/** Chữ trên nút thêm: đang chờ trình duyệt sẵn sàng, đã sẵn sàng sau khi chờ, hay bình thường. */
export function addButtonLabel(): string {
  if (askingToInstall.value) return 'Đang chuẩn bị, bác chờ chút…';
  if (installReadyAgain.value) return 'Xong rồi, bác bấm vào đây để thêm';
  return 'Thêm vào màn hình chính';
}

/** Lời dưới nút thêm lúc đang chờ: lần đầu mở bằng trình duyệt thì có khi phải chờ chừng nửa phút. */
export const WAITING_NOTE =
  'Lần đầu mở bằng trình duyệt thì có khi phải chờ chừng nửa phút mới thêm được. Hộp hỏi hiện ra thì bác bấm ' +
  '“Cài đặt”.';

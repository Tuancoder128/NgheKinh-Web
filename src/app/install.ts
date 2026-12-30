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
 * - ios: iPhone, iPad: bác tự làm theo các bước, mỗi trình duyệt, mỗi đời Safari một khác
 *   (src/ui/components/iosSteps.ts);
 * - android: Android mà trình duyệt chưa cho trang tự hỏi (Chrome lần đầu mở trang phải chờ bác xem trang chừng nửa
 *   phút) hay không biết hỏi: nút vàng chưa hiện, trừ khi mời mở bằng Chrome (addViaChrome); Cài đặt có các bước tự làm;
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
/** iPad (có khi khai như máy Mac): nút Chia sẻ của Safari ở góc trên bên phải, không phải cuối màn hình như iPhone. */
export const isIpad = isIos && !/iPhone|iPod/.test(agent);

/** Điện thoại, máy tính bảng: chỉ ở đây Trang chủ mới nhắc thêm vào màn hình chính. */
export const isPhone = isIos || isAndroid;

/** Trình duyệt Samsung Internet (có sẵn trên máy Samsung): nút trình đơn ≡ nằm ở góc dưới, không phải ⋮ ở góc trên. */
export const isSamsungInternet = /SamsungBrowser/.test(agent);

/** iPhone, iPad: chữ riêng của những nơi không có trong danh sách chung của inAppBrowser. */
const IOS_PLACES: readonly (readonly [RegExp, string])[] = [
  [/WAiOS|WhatsApp/, 'WhatsApp'],
  [/Viber/, 'Viber'],
  [/\bLine\//, 'LINE'],
  [/Twitter/, 'X'],
  [/Snapchat/, 'Snapchat'],
  [/LinkedInApp/, 'LinkedIn'],
  [/MicroMessenger/, 'WeChat'],
  [/GSA\//, 'Google'],
];

/** iPhone, iPad: các trình duyệt thật ngoài Safari, tự thêm được vào màn hình chính (từ iOS 16.4). */
const IOS_BROWSERS =
  /CriOS|EdgiOS|FxiOS|Focus\/|OPiOS|OPT\/|OPX\/|YaBrowser|DuckDuckGo|Ddg\/|Brave|Vivaldi|UCBrowser|coc_coc/i;

/**
 * iPhone, iPad: tên nơi đang mở trang khi đó không phải trình duyệt thật ('' khi không rõ tên). Safari luôn khai đủ
 * "Version/…" và "Safari/…"; cửa sổ riêng của nơi khác thì thiếu một trong hai, nên nơi lạ cũng nhận ra được. Telegram
 * khai y như Safari, chỉ lộ ở một biến nó đặt trong trang. Trang mở từ biểu tượng trên màn hình chính của iOS cũ cũng
 * khai thiếu chữ Safari: không tính.
 */
function iosPlace(): string | null {
  if (isStandalone()) return null;
  const named = IOS_PLACES.find(([mark]) => mark.test(agent));
  if (named) return named[1];
  if ('TelegramWebviewProxy' in window) return 'Telegram';
  return IOS_BROWSERS.test(agent) || /Version\/\d.*Safari\//.test(agent) ? null : '';
}

/**
 * Tên nơi đang mở trang, khi đó là trình duyệt riêng bên trong Zalo, Facebook, Messenger… (người thân gửi đường dẫn qua
 * tin nhắn, bác bấm vào là mở ngay trong đó); '' khi không rõ tên; null khi đang ở trình duyệt thật. Ở trong đó không
 * thêm được vào màn hình chính, và bài đã lưu, chỗ tụng dở chỉ nằm trong đó, mở bằng Chrome hay Safari sẽ không thấy.
 */
export const inAppBrowser: string | null = (() => {
  if (/Zalo/i.test(agent)) return 'Zalo';
  if (/Orca-Android|MessengerForiOS|MessengerLiteForiOS/i.test(agent)) return 'Messenger';
  // Messenger đời mới trên iPhone khai như Facebook, chỉ khác số ở FBOP.
  if (/FBAN\/FBIOS.*FBOP\/80\b/.test(agent)) return 'Messenger';
  // Facebook đời mới trên iPhone chỉ còn khai "MetaIAB Facebook", phần còn lại y như Safari.
  if (/FBAN|FBAV|FB_IAB|FBIOS|MetaIAB Facebook/.test(agent)) return 'Facebook';
  if (/Instagram/.test(agent)) return 'Instagram';
  if (/Barcelona/.test(agent)) return 'Threads';
  if (/TikTok|musical_ly|\btrill|BytedanceWebview/i.test(agent)) return 'TikTok';
  if (isIos) return iosPlace();
  if (isAndroid && /; wv\)/.test(agent)) return '';
  return null;
})();

/**
 * Tên trình duyệt đang mở trang, khi biết chắc: Safari, Chrome trên iPhone; Chrome trên Android; null khi không rõ
 * (trình duyệt khác, hay đang ở trong Zalo, Facebook…).
 */
export const browserName: 'Safari' | 'Chrome' | null = (() => {
  if (inAppBrowser != null) return null;
  if (isIos) return /CriOS/.test(agent) ? 'Chrome' : IOS_BROWSERS.test(agent) ? null : 'Safari';
  if (!isAndroid || !/Chrome\/\d/.test(agent)) return null;
  return /EdgA|OPR|SamsungBrowser|MiuiBrowser|YaBrowser|UCBrowser|Firefox|HeyTapBrowser|Vivaldi|coc_coc/i.test(agent)
    ? null
    : 'Chrome';
})();

/**
 * Đời Safari trên iPhone, iPad, như 27 (cùng số với đời iOS); 0 khi không phải Safari. Không đọc số "iPhone OS": từ iOS
 * 26 số đó đứng yên ở 18.
 */
export const safariVersion = isIos && browserName === 'Safari' ? Number(/Version\/(\d+)/.exec(agent)?.[1] ?? 0) : 0;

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

/** Bác bấm "Huỷ" ở hộp hỏi: trình duyệt không hỏi nữa trong lần mở này (Android: lần mở trang sau lại hỏi được). */
const declinedWay = (): InstallWay => (isAndroid ? 'android' : 'none');

export const installWay = signal<InstallWay>(firstWay());

let deferred: InstallPromptEvent | null = null;

/** Trình duyệt đã cho trang tự hỏi ít nhất một lần trong lần mở này. */
let offered = false;

/**
 * Android, trình duyệt thật mà không phải Chrome (trình duyệt của Xiaomi, Samsung Internet, Cốc Cốc, Firefox…): có
 * trình duyệt không bao giờ hiện hộp hỏi "Cài đặt" cho trang.
 */
const otherAndroidBrowser = isAndroid && inAppBrowser == null && browserName !== 'Chrome';

/** Trình duyệt không phải Chrome chờ chừng này (tính từ lúc mở trang) mà vẫn chưa cho trang tự hỏi thì coi như không. */
const OTHER_BROWSER_WAIT_MS = 40_000;

/**
 * Lúc nhờ mở Chrome mà máy không có Chrome: trình duyệt mở đường dẫn dự phòng s/mo.html?…&khongchrome=1, trang đó ghi
 * khoá này (src/app/openInBrowser.ts). Nhớ trong NO_CHROME_DAYS ngày, rồi lại mời mở Chrome.
 */
const NO_CHROME_KEY = 'nk.noChrome';
const NO_CHROME_DAYS = 30;

function hasNoChrome(): boolean {
  try {
    const at = Number(localStorage.getItem(NO_CHROME_KEY));
    const since = Date.now() - at;
    return at > 0 && since >= 0 && since < NO_CHROME_DAYS * 24 * 60 * 60 * 1000;
  } catch {
    return false;
  }
}

/**
 * Nút vàng mời "Mở bằng Chrome để thêm" (InstallFab, thẻ trong Cài đặt): đang ở trình duyệt Android không phải Chrome,
 * trình duyệt đó không biết hiện hộp hỏi "Cài đặt" (hay chờ 40 giây vẫn chưa hiện), và máy có Chrome. Sang Chrome thì
 * nút vàng thêm được một chạm.
 */
export const addViaChrome = signal(false);

/**
 * Android: chờ trình duyệt sẵn sàng hiện hộp hỏi "Cài đặt" tới chừng này, tính từ lúc mở trang. Chrome lần đầu mở trang
 * đòi bác xem trang chừng nửa phút và chạm vào trang một lần.
 */
const WAIT_FOR_READY_MS = 45_000;

/**
 * Android, trình duyệt thật, trình duyệt biết hỏi nhưng chưa sẵn sàng (Chrome lần đầu mở trang, chừng nửa phút đầu):
 * thẻ trong Cài đặt báo đang chuẩn bị (vòng xoay), không chỉ từng bước; sẵn sàng là thẻ có nút thêm một chạm. Hết chờ,
 * hay bác vừa bấm "Huỷ" ở hộp hỏi, mà trình duyệt vẫn chưa sẵn sàng thì thẻ mới chỉ từng bước (đường cuối).
 */
export const waitingForInstall = signal(false);

/** Nghe trình duyệt báo cho thêm vào màn hình chính được. Gọi sớm, trước khi trang vẽ xong. */
export function startInstallHelp(): void {
  window.addEventListener('beforeinstallprompt', (event) => {
    if (installWay.peek() === 'installed' || installWay.peek() === 'inApp') return;
    // Không để trình duyệt tự hiện thanh nhỏ của nó: nút vàng ở đáy trang to hơn, nói rõ hơn.
    event.preventDefault();
    deferred = event as InstallPromptEvent;
    offered = true;
    addViaChrome.value = false;
    // Đã sẵn sàng: thôi chờ. Bác bấm "Huỷ" ở hộp hỏi thì thẻ trong Cài đặt chỉ từng bước luôn.
    waitingForInstall.value = false;
    installWay.value = 'prompt';
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    waitingForInstall.value = false;
    installWay.value = 'installed';
    showText('Đã thêm Nghe Kinh vào màn hình chính. Lần sau bác chạm vào biểu tượng Nghe Kinh là mở.', true);
  });
  void checkInstalledAlready();
  if (isAndroid && inAppBrowser == null && !launchedStandalone.peek() && 'onbeforeinstallprompt' in window) {
    waitingForInstall.value = true;
    window.setTimeout(
      () => {
        waitingForInstall.value = false;
      },
      Math.max(0, WAIT_FOR_READY_MS - performance.now()),
    );
  }
  if (otherAndroidBrowser && !launchedStandalone.peek() && !hasNoChrome()) {
    if (!('onbeforeinstallprompt' in window)) {
      addViaChrome.value = true;
    } else {
      window.setTimeout(() => {
        if (!offered && installWay.peek() === 'android') addViaChrome.value = true;
      }, OTHER_BROWSER_WAIT_MS);
    }
  }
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

/**
 * Bác bấm "Thêm vào màn hình chính": hiện ngay hộp hỏi "Cài đặt" của trình duyệt, bác bấm "Cài đặt" là biểu tượng Nghe
 * Kinh nằm trên màn hình chính. Không trang web nào tự thêm được mà không hỏi: hộp hỏi đó là của trình duyệt. Nút thêm
 * chỉ hiện khi trình duyệt đã sẵn sàng (installWay 'prompt', canAskToInstall), nên bấm là hộp hỏi hiện ngay, không
 * phải chờ, không chỉ từng bước. Chrome chỉ sẵn sàng khi bác đã xem trang chừng nửa phút và đã chạm vào trang ít nhất
 * một lần, tính cả những lần mở trước (https://web.dev/articles/install-criteria): lần đầu mở bằng Chrome thì nút hiện
 * muộn một chút. Gọi ngay trong lúc bấm (trình duyệt chỉ cho mở hộp hỏi ngay sau lần chạm).
 */
export async function promptInstall(): Promise<void> {
  const event = deferred;
  if (!event) return;
  deferred = null;
  try {
    await event.prompt();
  } catch (error) {
    // Trình duyệt chưa cho mở hộp hỏi lúc này: giữ lại, bác bấm lần nữa là hiện.
    if (error instanceof DOMException && error.name === 'NotAllowedError') deferred = event;
    else installWay.value = declinedWay();
    return;
  }
  try {
    const { outcome } = await event.userChoice;
    installWay.value = outcome === 'accepted' ? 'installed' : declinedWay();
  } catch {
    installWay.value = declinedWay();
  }
}

/** Bấm nút thêm là hiện ngay được hộp hỏi "Cài đặt" của trình duyệt. */
export function canAskToInstall(): boolean {
  return installWay.value === 'prompt';
}

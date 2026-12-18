import { signal } from '@preact/signals';
import { showText } from '../data/messages';
import { installFabHidden, installSnooze, onItemSaved, snoozeInstallHint } from '../data/userData';
import { addViaChrome, browserName, inAppBrowser, installedAlready, installWay, isPhone } from './install';
import { openOverlay, overlays } from './nav';

// Nhắc thêm Nghe Kinh vào màn hình chính (chỉ có ở bản web):
// - nút nổi "Thêm Nghe Kinh vào màn hình chính" ngay trên thanh điều hướng (InstallFab), tới khi thêm xong; bấm ✕ thì
//   14 ngày sau mới hiện lại. Android: nút chỉ hiện khi chạm một lần là hộp hỏi "Cài đặt" của trình duyệt hiện ngay
//   (Chrome lần đầu mở trang thì chừng nửa phút sau mới sẵn sàng), hay khi mời mở bằng Chrome để thêm; không bao giờ
//   bắt chờ hay chỉ từng bước. iPhone: hiện ngay, chạm là ba bước trong Safari (Apple không cho trang tự thêm);
// - bảng nhắc (InstallSheet) đúng lúc bác cần: vừa rời một bài đang tụng dở, vừa lưu một bài (Android: chỉ khi trình
//   duyệt đã sẵn sàng); nhắc rồi thì 14 ngày sau mới nhắc lại;
// - đang mở trong Zalo, Facebook… thì thẻ ở Trang chủ chỉ cách mở bằng trình duyệt trước ("Để sau": 14 ngày).
// Bấm ✕, bấm "Để sau" hay bảng nhắc hiện đều tính một lần nhắc; nhắc đủ ba lần thì thôi, chỉ còn thẻ trong Cài đặt.

/** Mã lớp phủ của bảng nhắc thêm vào màn hình chính. */
export const INSTALL_SHEET = 'install';

/** Vì sao bảng nhắc hiện. */
export interface InstallNudge {
  /** chant: vừa rời bài đang tụng dở; saved: vừa lưu một bài; help: bác bấm nút nổi (iPhone), hay "Xem cách mở bằng
   * trình duyệt". */
  readonly reason: 'chant' | 'saved' | 'help';
  /** Lời báo trên đầu bảng, như "Đã nhớ chỗ bác tụng tới: Quyển Thượng." */
  readonly note: string | null;
}

export const installNudge = signal<InstallNudge | null>(null);

const SNOOZE_DAYS = 14;
const MAX_NUDGES = 3;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Nút nổi ẩn bao lâu sau khi bác bấm ✕. */
const FAB_HIDE_DAYS = 14;

/** Lúc [at] (giờ ISO) cách [now] chưa tới [days] ngày. */
function within(at: string, days: number, now: Date): boolean {
  const since = now.getTime() - Date.parse(at);
  return since >= 0 && since < days * DAY_MS;
}

/**
 * Còn nhắc thêm vào màn hình chính được không: đang ở điện thoại, chưa có biểu tượng, chưa nhắc đủ ba lần, và lần nhắc
 * trước đã quá 14 ngày.
 */
export function installNudgeDue(now: Date = new Date()): boolean {
  const way = installWay.value;
  if (!isPhone || way === 'installed' || way === 'none') return false;
  const { count, at } = installSnooze.value;
  if (count >= MAX_NUDGES) return false;
  return count === 0 || at == null || !within(at, SNOOZE_DAYS, now);
}

/**
 * Nút nổi "Thêm Nghe Kinh vào màn hình chính" có hiện không: ở điện thoại, trong trình duyệt thật (trong Zalo,
 * Facebook… thì không: phải mở bằng trình duyệt trước), chạm vào là làm được ngay (Android: trình duyệt đã sẵn sàng
 * hiện hộp hỏi "Cài đặt", hay mời mở bằng Chrome; iPhone: luôn hiện), chưa có biểu tượng, chưa nhắc đủ ba lần, và bác
 * không vừa bấm ✕ trong 14 ngày qua. Bảng nhắc vừa hiện không làm nút ẩn đi.
 */
export function installFabShown(now: Date = new Date()): boolean {
  const way = installWay.value;
  const ready = way === 'prompt' || way === 'ios' || (way === 'android' && addViaChrome.value);
  if (!isPhone || !ready) return false;
  if (installSnooze.value.count >= MAX_NUDGES) return false;
  const hidden = installFabHidden.value;
  return hidden == null || !within(hidden, FAB_HIDE_DAYS, now);
}

/** Thẻ thêm vào màn hình chính ở Trang chủ: chỉ khi đang mở trong Zalo, Facebook… (ở trình duyệt thật đã có nút nổi). */
export function installCardDue(): boolean {
  return installWay.value === 'inApp' && installNudgeDue();
}

/** Mở bảng nhắc vì [reason], kèm lời báo [note], nếu tới lượt nhắc; true khi bảng đã mở. */
function nudge(reason: 'chant' | 'saved', note: string | null): boolean {
  // Android mà trình duyệt chưa sẵn sàng: bảng chỉ còn các bước tự làm, không mời (không tính là đã nhắc).
  if (installWay.peek() === 'android') return false;
  if (!installNudgeDue() || overlays.peek().includes(INSTALL_SHEET)) return false;
  installNudge.value = { reason, note };
  openOverlay(INSTALL_SHEET);
  // Trang đang chuyển màn thì không mở được lớp phủ: để lần sau, không tính là đã nhắc.
  if (!overlays.peek().includes(INSTALL_SHEET)) return false;
  snoozeInstallHint();
  return true;
}

/**
 * Bác bấm nút nổi trên iPhone, hay "Xem cách mở bằng trình duyệt" (đang mở trong Zalo, Facebook…): bảng chỉ từng bước
 * luôn mở, không tính là một lần nhắc. [note] nằm trên đầu bảng, như khi Zalo không cho mở thẳng Chrome. Bảng đang mở
 * thì chỉ đổi lời báo.
 */
export function openInstallHelp(note: string | null = null): void {
  installNudge.value = { reason: 'help', note };
  openOverlay(INSTALL_SHEET);
}

/**
 * Bác vừa rời một bài đang tụng dở, chỗ dở ở phần [partTitle] (null khi bài không chia phần: ghi phần đã tụng
 * [percent]). Báo cho yên tâm là trang đã nhớ chỗ đó; tới lượt nhắc thì lời báo nằm trên đầu bảng nhắc thêm vào màn
 * hình chính.
 */
export function chantRemembered(partTitle: string | null, percent: string): void {
  const note = partTitle ? `Đã nhớ chỗ bác tụng tới: ${partTitle}.` : `Đã nhớ chỗ bác đang tụng dở (đã tụng ${percent}).`;
  if (nudge('chant', note)) return;
  if (installWay.peek() === 'inApp') {
    const where = inAppBrowser ? `trong ${inAppBrowser}` : 'ở đây';
    showText(`${note} Chỗ này chỉ được nhớ ${where}: bác mở bằng trình duyệt để lần sau vẫn còn.`, true);
  } else {
    showText(`${note} Lần sau bác bấm “Tụng tiếp” ở Trang chủ là tụng tiếp.`, true);
  }
}

/** Nhắc thêm vào màn hình chính mỗi khi bác lưu thêm một bài. Gọi một lần lúc mở trang. */
export function startInstallNudge(): void {
  // Chờ bấm xong (nút lưu có thể nằm trong một effect, hay đang mở bảng khác): rồi mới mở bảng nhắc.
  onItemSaved(() => window.setTimeout(() => nudge('saved', 'Đã lưu vào Của tôi.'), 0));
  offerAfterSwitch();
}

/** Dấu trang s/mo.html ghi khi trang vừa chuyển từ Zalo, Facebook… sang trình duyệt (src/app/openInBrowser.ts). */
const SWITCHED_KEY = 'nk.switchedFromInApp';

/** Chờ màn đầu tiên hiện xong rồi mới báo, cho bác thấy đã sang đúng bài. */
const SWITCHED_NOTE_DELAY_MS = 700;

/**
 * Trang vừa chuyển từ Zalo, Facebook… sang trình duyệt (tự chuyển, hay bác bấm "Mở bằng Chrome", src/app/openInBrowser.ts):
 * báo cho bác yên tâm là đã mở bằng trình duyệt. Thêm vào màn hình chính thì có nút vàng ở đáy trang: Chrome mới mở
 * trang lần đầu thì chừng nửa phút sau nút mới hiện, nên báo trước. Máy đã có biểu tượng rồi thì báo cho bác biết.
 */
function offerAfterSwitch(): void {
  let switched = false;
  try {
    switched = sessionStorage.getItem(SWITCHED_KEY) === '1';
    sessionStorage.removeItem(SWITCHED_KEY);
  } catch {
    return;
  }
  if (!switched) return;
  window.setTimeout(() => {
    const way = installWay.peek();
    const name = browserName ?? 'trình duyệt';
    if (installedAlready.peek()) {
      showText(
        'Nghe Kinh đã có trên màn hình chính của máy này. Lần sau bác chạm vào biểu tượng Nghe Kinh là mở, không phải ' +
          'tìm đường dẫn.',
        true,
      );
      return;
    }
    if (!isPhone || way === 'installed' || way === 'inApp' || way === 'none') return;
    showText(
      way === 'android' && !addViaChrome.peek()
        ? `Đã mở Nghe Kinh bằng ${name}. Lát nữa, ở Trang chủ có nút vàng “Thêm Nghe Kinh vào màn hình chính”: bác ` +
            'chạm vào là thêm.'
        : `Đã mở Nghe Kinh bằng ${name}.`,
      true,
    );
  }, SWITCHED_NOTE_DELAY_MS);
}

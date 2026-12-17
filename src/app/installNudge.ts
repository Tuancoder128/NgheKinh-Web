import { signal } from '@preact/signals';
import { showText } from '../data/messages';
import { installFabHidden, installSnooze, onItemSaved, snoozeInstallHint } from '../data/userData';
import { browserName, inAppBrowser, installedAlready, installWay, isPhone } from './install';
import { openOverlay, overlays } from './nav';

// Nhắc thêm Nghe Kinh vào màn hình chính (chỉ có ở bản web):
// - nút nổi "Thêm Nghe Kinh vào màn hình chính" ngay trên thanh điều hướng (InstallFab): hiện ngay từ lần đầu bác mở
//   trang bằng trình duyệt trên điện thoại, tới khi thêm xong; bấm ✕ thì 14 ngày sau mới hiện lại;
// - bảng nhắc (InstallSheet) đúng lúc bác cần: vừa rời một bài đang tụng dở, vừa lưu một bài; nhắc rồi thì 14 ngày sau
//   mới nhắc lại;
// - đang mở trong Zalo, Facebook… thì thẻ ở Trang chủ chỉ cách mở bằng trình duyệt trước ("Để sau": 14 ngày).
// Bấm ✕, bấm "Để sau" hay bảng nhắc hiện đều tính một lần nhắc; nhắc đủ ba lần thì thôi, chỉ còn thẻ trong Cài đặt.

/** Mã lớp phủ của bảng nhắc thêm vào màn hình chính. */
export const INSTALL_SHEET = 'install';

/** Vì sao bảng nhắc hiện. */
export interface InstallNudge {
  /**
   * chant: vừa rời bài đang tụng dở; saved: vừa lưu một bài; help: bác bấm nút nổi, hay "Xem cách mở bằng trình
   * duyệt"; switched: vừa chuyển từ Zalo, Facebook… sang trình duyệt (tự chuyển, hay nút "Mở bằng Chrome").
   */
  readonly reason: 'chant' | 'saved' | 'help' | 'switched';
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
 * Facebook… thì không: phải mở bằng trình duyệt trước), chưa có biểu tượng, chưa nhắc đủ ba lần, và bác không vừa bấm ✕
 * trong 14 ngày qua. Bảng nhắc vừa hiện không làm nút ẩn đi.
 */
export function installFabShown(now: Date = new Date()): boolean {
  const way = installWay.value;
  if (!isPhone || (way !== 'prompt' && way !== 'ios' && way !== 'android')) return false;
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
  if (!installNudgeDue() || overlays.peek().includes(INSTALL_SHEET)) return false;
  installNudge.value = { reason, note };
  openOverlay(INSTALL_SHEET);
  // Trang đang chuyển màn thì không mở được lớp phủ: để lần sau, không tính là đã nhắc.
  if (!overlays.peek().includes(INSTALL_SHEET)) return false;
  snoozeInstallHint();
  return true;
}

/**
 * Bác bấm nút nổi (iPhone, trình duyệt chưa cho trang tự hỏi), hay "Xem cách mở bằng trình duyệt" (đang mở trong
 * Zalo, Facebook…): bảng chỉ từng bước luôn mở, không tính là một lần nhắc. [note] nằm trên đầu bảng, như khi Zalo
 * không cho mở thẳng Chrome. Bảng đang mở thì chỉ đổi lời báo.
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

/** Chờ màn đầu tiên hiện xong rồi mới mở bảng, cho bác thấy đã sang đúng bài. */
const SWITCHED_SHEET_DELAY_MS = 700;

/**
 * Trang vừa chuyển từ Zalo, Facebook… sang trình duyệt (tự chuyển, hay bác bấm "Mở bằng Chrome", src/app/openInBrowser.ts):
 * mở ngay bảng thêm vào màn hình chính, một nút là hiện hộp hỏi "Cài đặt" (iPhone: các bước trong Safari), vì sang đây
 * là để có biểu tượng. Máy đã có biểu tượng rồi thì chỉ báo cho bác biết. Không tính là một lần nhắc.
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
    if (installedAlready.peek()) {
      showText(
        'Nghe Kinh đã có trên màn hình chính của máy này. Lần sau bác chạm vào biểu tượng Nghe Kinh là mở, không phải ' +
          'tìm đường dẫn.',
        true,
      );
      return;
    }
    if (!isPhone || way === 'installed' || way === 'inApp' || way === 'none') return;
    if (overlays.peek().length > 0) return;
    installNudge.value = { reason: 'switched', note: `Đã mở Nghe Kinh bằng ${browserName ?? 'trình duyệt'}.` };
    openOverlay(INSTALL_SHEET);
  }, SWITCHED_SHEET_DELAY_MS);
}

import { signal } from '@preact/signals';
import { showText } from '../data/messages';
import {
  addVisit,
  chantProgress,
  favoriteChants,
  favorites,
  installSnooze,
  onItemSaved,
  practiceLog,
  recents,
  snoozeInstallHint,
  visitCount,
} from '../data/userData';
import { inAppBrowser, installWay, isPhone } from './install';
import { openOverlay, overlays } from './nav';

// Nhắc thêm Nghe Kinh vào màn hình chính đúng lúc bác cần (chỉ có ở bản web): vừa rời một bài đang tụng dở, vừa lưu một
// bài; thẻ ở Trang chủ chỉ hiện khi bác đã nghe, tụng hay lưu bài nào đó, hoặc đã mở trang tới lần thứ ba. Bảng nhắc
// (InstallSheet), thẻ Trang chủ dùng chung một lượt nhắc: nhắc rồi thì 14 ngày sau mới nhắc lại, nhắc ba lần thì thôi,
// chỉ còn thẻ trong Cài đặt.

/** Mã lớp phủ của bảng nhắc thêm vào màn hình chính. */
export const INSTALL_SHEET = 'install';

/** Vì sao bảng nhắc hiện. */
export interface InstallNudge {
  /** chant: vừa rời bài đang tụng dở; saved: vừa lưu một bài; help: bác bấm "Xem cách mở bằng trình duyệt". */
  readonly reason: 'chant' | 'saved' | 'help';
  /** Lời báo trên đầu bảng, như "Đã nhớ chỗ bác tụng tới: Quyển Thượng." */
  readonly note: string | null;
}

export const installNudge = signal<InstallNudge | null>(null);

const SNOOZE_DAYS = 14;
const MAX_NUDGES = 3;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Mở trang tới lần này thì thẻ ở Trang chủ hiện, dù bác chưa nghe, chưa tụng bài nào. */
const VISITS_BEFORE_CARD = 3;

/**
 * Còn nhắc thêm vào màn hình chính được không: đang ở điện thoại, chưa có biểu tượng, chưa nhắc đủ ba lần, và lần nhắc
 * trước đã quá 14 ngày.
 */
export function installNudgeDue(now: Date = new Date()): boolean {
  const way = installWay.value;
  if (!isPhone || way === 'installed' || way === 'none') return false;
  const { count, at } = installSnooze.value;
  if (count >= MAX_NUDGES) return false;
  if (count === 0 || at == null) return true;
  const since = now.getTime() - Date.parse(at);
  return !(since >= 0 && since < SNOOZE_DAYS * DAY_MS);
}

/** Bác đã nghe, tụng hay lưu bài nào chưa. */
export function hasUsedPage(): boolean {
  return (
    recents.value.length > 0 ||
    chantProgress.value.size > 0 ||
    favorites.value.length > 0 ||
    favoriteChants.value.length > 0 ||
    Object.keys(practiceLog.value).length > 0
  );
}

/**
 * Thẻ thêm vào màn hình chính ở Trang chủ: tới lượt nhắc, và bác đang mở trong Zalo, Facebook… (phải mở bằng trình
 * duyệt trước), hay đã dùng trang, hay đã mở trang ba lần.
 */
export function installCardDue(): boolean {
  return (
    installNudgeDue() &&
    (installWay.value === 'inApp' || hasUsedPage() || visitCount.value >= VISITS_BEFORE_CARD)
  );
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

/** Bác bấm "Xem cách mở bằng trình duyệt" (đang mở trong Zalo, Facebook…): luôn mở, không tính là một lần nhắc. */
export function openInstallHelp(): void {
  installNudge.value = { reason: 'help', note: null };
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

const VISIT_KEY = 'nk.visit';

/**
 * Đếm một lần mở trang (tải lại trang trong cùng phiên thì không tính), và nhắc thêm vào màn hình chính mỗi khi bác lưu
 * thêm một bài. Gọi một lần lúc mở trang.
 */
export function startInstallNudge(): void {
  try {
    if (!sessionStorage.getItem(VISIT_KEY)) {
      sessionStorage.setItem(VISIT_KEY, '1');
      addVisit();
    }
  } catch {
    // Trình duyệt chặn bộ nhớ của trang: không đếm.
  }
  // Chờ bấm xong (nút lưu có thể nằm trong một effect, hay đang mở bảng khác): rồi mới mở bảng nhắc.
  onItemSaved(() => window.setTimeout(() => nudge('saved', 'Đã lưu vào Của tôi.'), 0));
}

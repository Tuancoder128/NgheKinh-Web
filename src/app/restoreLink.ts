import { signal } from '@preact/signals';
import type { Backup } from '../data/backup';
import { BACKUP_LINK_PREFIX, backupLinkPayload, readBackupLink } from '../data/backupLink';
import { showText } from '../data/messages';
import { inAppBrowser } from './install';
import { openOverlay, overlays } from './nav';

// Mở đường dẫn bản sao (#/lay-lai/…, gửi từ "Gửi bản sao cho chính bác", src/data/backupLink.ts): đọc bản sao rồi hỏi
// bác có lấy lại không (RestoreLinkDialog). Phần dữ liệu không phải là một màn hình nên bỏ khỏi địa chỉ trước khi dựng
// các màn hình, để bấm quay lại hay tải lại trang không hỏi lại.

/** Mã lớp phủ của hộp hỏi lấy lại bản sao. */
export const RESTORE_LINK_DIALOG = 'restore-link';

/** Bản sao trong đường dẫn bác vừa mở, chờ bác trả lời có lấy lại không. */
export const linkedBackup = signal<Backup | null>(null);

/**
 * Gọi trước startNavigation: trang mở bằng đường dẫn bản sao thì lấy phần dữ liệu ra, trả địa chỉ về Trang chủ, đọc
 * bản sao rồi hỏi. Trang đang mở mà bác dán đường dẫn bản sao vào ô địa chỉ thì cũng vậy.
 */
export function startRestoreLink(): void {
  take();
  window.addEventListener('hashchange', take);
}

function take(): void {
  const payload = backupLinkPayload(location.hash);
  if (!payload) return;
  history.replaceState(history.state, '', '#/');
  void readBackupLink(payload).then((result) => {
    if (result.kind === 'ok') ask(result.backup, payload);
    else if (result.kind === 'broken') {
      showText(
        'Đường dẫn bản sao bị thiếu một đoạn (có thể bị cắt khi gửi) nên chưa lấy lại được. Bác mở lại tin nhắn, bấm ' +
          'đúng vào đường dẫn, hay chép trọn đường dẫn rồi dán vào trình duyệt nhé.',
        true,
      );
    } else {
      showText(
        'Trình duyệt này cũ quá nên chưa đọc được bản sao. Bác mở đường dẫn bằng Chrome hay Safari mới hơn nhé.',
        true,
      );
    }
  });
}

function ask(backup: Backup, payload: string): void {
  linkedBackup.value = backup;
  openOverlay(RESTORE_LINK_DIALOG);
  if (!overlays.peek().includes(RESTORE_LINK_DIALOG)) {
    // Đang quay về một màn (như tải lại trang khi đang mở bảng): quay xong mới hỏi.
    window.addEventListener('popstate', () => ask(backup, payload), { once: true });
    return;
  }
  // Trong Zalo, Facebook…: để lại dữ liệu trên địa chỉ của hộp hỏi, để "Mở bằng trình duyệt" mang theo bản sao. Đóng
  // hộp hỏi là về mục bên dưới, địa chỉ đã không còn dữ liệu.
  if (inAppBrowser != null) history.replaceState(history.state, '', BACKUP_LINK_PREFIX + payload);
}

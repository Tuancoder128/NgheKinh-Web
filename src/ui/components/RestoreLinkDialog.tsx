import { inAppBrowser } from '../../app/install';
import { linkedBackup, RESTORE_LINK_DIALOG } from '../../app/restoreLink';
import { restoreBackup } from '../../data/backup';
import { showText } from '../../data/messages';
import {
  favoriteChants,
  favorites,
  memorialDays,
  positions,
  practiceLog,
  undatedMemorials,
} from '../../data/userData';
import { isoDayLabel } from '../../domain/dates';
import { useOverlay } from '../hooks';
import { ConfirmDialog } from './ConfirmDialog';

/**
 * Hộp hỏi "Lấy lại bản sao của bác?" khi mở đường dẫn bản sao (chỉ có ở bản web, src/app/restoreLink.ts): bản sao ngày
 * nào, có những gì; trình duyệt này đang có bài đã lưu, ngày giỗ thì nói rõ sẽ bị thay. Đang mở trong Zalo, Facebook…
 * thì chỉ cách mở bằng trình duyệt trước, vì lấy lại ở đó thì bài chỉ nằm trong đó.
 */
export function RestoreLinkDialog() {
  const dialog = useOverlay(RESTORE_LINK_DIALOG);
  const backup = linkedBackup.value;
  const date = backup ? isoDayLabel(backup.createdAt) : null;
  const contents = backup ? contentsOf(backup.data) : null;
  const saved = favorites.value.length + favoriteChants.value.length + positions.value.size;
  const memorials = memorialDays.value.length + undatedMemorials.value.length;
  const hasData = saved + memorials + Object.keys(practiceLog.value).length > 0;
  const place = inAppBrowser ? `trong ${inAppBrowser}` : 'ở ngoài trình duyệt';
  const there = inAppBrowser ? `trong ${inAppBrowser}` : 'ở đây';
  return (
    <ConfirmDialog
      open={dialog.open && backup != null}
      title="Lấy lại bản sao của bác?"
      confirmLabel={inAppBrowser != null ? 'Lấy lại ở đây' : 'Lấy lại'}
      destructive
      dismissLabel="Không"
      onDismiss={dialog.hide}
      onConfirm={() => {
        dialog.hide();
        if (!backup) return;
        restoreBackup(backup);
        showText('Đã lấy lại bản sao của bác.');
      }}
    >
      <p>
        {date ? `Bản sao ngày ${date}` : 'Bản sao này'}
        {contents ? ` có ${contents}.` : ' chưa có bài nào được lưu.'}
      </p>
      {hasData && (
        <p>Bài đã lưu, ngày giỗ, chỗ nghe dở, chỗ tụng dở đang có trên trình duyệt này sẽ được thay bằng bản sao.</p>
      )}
      {inAppBrowser != null && (
        <p>
          Bác đang mở trang {place}: lấy lại ở đây thì bài chỉ nằm {there}. Muốn dùng ở trình duyệt, bác bấm nút ba chấm
          (⋮ hoặc •••) ở góc trên, chọn mở bằng trình duyệt rồi lấy lại ở đó.
        </p>
      )}
    </ConfirmDialog>
  );
}

/** "12 bài nghe đã lưu, 2 bài tụng đã lưu và 30 ngày công phu"; null khi bản sao chưa có gì trong những thứ đó. */
function contentsOf(data: Readonly<Record<string, unknown>>): string | null {
  const count = (value: unknown) =>
    Array.isArray(value) ? value.length : value && typeof value === 'object' ? Object.keys(value).length : 0;
  const parts = [
    [count(data.favorites), 'bài nghe đã lưu'],
    [count(data.favoriteChants), 'bài tụng đã lưu'],
    [count(data.memorialDays), 'ngày giỗ'],
    [count(data.undatedMemorials), 'người chưa nhớ ngày giỗ'],
    [count(data.positions), 'bài đang nghe dở'],
    [count(data.chantProgress), 'bài đang tụng dở'],
    [count(data.practice), 'ngày công phu'],
  ] as const;
  const shown = parts.filter(([amount]) => amount > 0).map(([amount, label]) => `${amount} ${label}`);
  if (shown.length === 0) return null;
  return shown.length === 1 ? shown[0] : `${shown.slice(0, -1).join(', ')} và ${shown[shown.length - 1]}`;
}

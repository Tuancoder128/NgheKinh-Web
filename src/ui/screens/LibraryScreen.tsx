import { playAndOpen } from '../../app/actions';
import { catalogIndex } from '../../data/catalog';
import { showUnfavorited } from '../../data/messages';
import type { Track } from '../../data/model';
import { clearRecents, favoriteSet, positions, recents, toggleFavorite } from '../../data/userData';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmptyState, SectionHeader, TrackRow } from '../components/Rows';
import { useOverlay } from '../hooks';
import { Icon } from '../Icon';
import './Library.css';

/** "Đang nghe dở" chỉ hiện chừng này bài mới nghe nhất; bài cũ hơn vẫn có ở "Nghe gần đây". */
const MAX_LISTENING = 10;
const CONFIRM_CLEAR = 'confirm-clear-recents';

/**
 * "Của tôi" (LibraryScreen.kt bên Android): một trang cuộn, mỗi mục một tiêu đề to, xếp theo việc hay cần nhất: đang
 * nghe dở (chạm là nghe tiếp), bài nghe đã lưu, nghe gần đây, cuối cùng là nút xoá danh sách nghe gần đây (có hỏi lại).
 * Mục nào chưa có bài thì không hiện. Bài tụng dở, bài tụng đã lưu sẽ có khi bản web có phần tụng theo lời.
 */
export function LibraryScreen() {
  const index = catalogIndex.value;
  const confirm = useOverlay(CONFIRM_CLEAR);
  if (!index) return null;
  const pick = (ids: Iterable<string>) => {
    const tracks: Track[] = [];
    for (const id of ids) {
      const track = index.trackById.get(id);
      if (track) tracks.push(track);
    }
    return tracks;
  };
  // Chỗ nghe dở lưu theo thứ tự mới nhất trước.
  const listening = pick(positions.value.keys()).slice(0, MAX_LISTENING);
  const listeningIds = new Set(listening.map((track) => track.id));
  const favorites = index.catalog.tracks.filter((track) => favoriteSet.value.has(track.id));
  const recent = pick(recents.value).filter((track) => !listeningIds.has(track.id));

  // Bỏ lưu thì báo kèm nút "Lấy lại", vì bài biến mất khỏi "Bài nghe đã lưu" ngay.
  const toggle = (track: Track) => () => {
    const wasFavorite = favoriteSet.value.has(track.id);
    toggleFavorite(track.id);
    if (wasFavorite) showUnfavorited(track.id, track.title);
  };

  if (listening.length === 0 && favorites.length === 0 && recent.length === 0) {
    return (
      <EmptyState
        title="Chưa có bài nào ở đây"
        message="Bài bác đang nghe dở và các bài bác đã lưu sẽ hiện ở đây, để mở lại cho nhanh. Muốn lưu một bài kinh, bác chạm vào hình trái tim bên cạnh bài."
      />
    );
  }
  return (
    <div class="screen-scroll">
      <div class="screen-content library">
        {listening.length > 0 && (
          <>
            <SectionHeader title="Đang nghe dở" subtitle="Chạm vào bài để nghe tiếp" />
            {listening.map((track, i) => (
              <TrackRow key={track.id} track={track} onClick={() => playAndOpen(listening, i)} onToggleFavorite={toggle(track)} />
            ))}
          </>
        )}
        {favorites.length > 0 && (
          <>
            <SectionHeader title="Bài nghe đã lưu" />
            {favorites.map((track, i) => (
              <TrackRow key={track.id} track={track} onClick={() => playAndOpen(favorites, i)} onToggleFavorite={toggle(track)} />
            ))}
          </>
        )}
        {recent.length > 0 && (
          <>
            <SectionHeader title="Nghe gần đây" />
            {recent.map((track, i) => (
              <TrackRow key={track.id} track={track} onClick={() => playAndOpen(recent, i)} onToggleFavorite={toggle(track)} />
            ))}
            <button type="button" class="library__clear pressable" onClick={confirm.show}>
              <Icon name="deleteOutline" size={22} />
              <span class="t-title-medium">Xoá danh sách nghe gần đây</span>
            </button>
          </>
        )}
      </div>
      <ConfirmDialog
        open={confirm.open}
        title="Xoá danh sách nghe gần đây?"
        confirmLabel="Xoá"
        dismissLabel="Không xoá"
        onDismiss={confirm.hide}
        onConfirm={() => {
          confirm.hide();
          clearRecents();
        }}
      >
        Các bài trong mục Nghe gần đây sẽ không còn hiện ở đây và ở Trang chủ. Bài đang nghe dở và các bài đã lưu vẫn giữ
        nguyên.
      </ConfirmDialog>
    </div>
  );
}

import { useState } from 'preact/hooks';
import { openChant, openVideos, playAndOpen } from '../../app/actions';
import { catalogIndex } from '../../data/catalog';
import { showChantRemoved, showUnfavorited } from '../../data/messages';
import type { Chant, Track } from '../../data/model';
import {
  chantProgress,
  clearRecents,
  favoriteChantSet,
  favoriteSet,
  playDays,
  positions,
  recentVideoKey,
  recentVideos,
  recents,
  removeChantProgress,
  toggleFavorite,
  videoIdOfRecent,
  type RecentVideo,
} from '../../data/userData';
import { ChantCard } from '../components/Cards';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmptyState, SectionHeader, TrackRow } from '../components/Rows';
import { VideoRow } from '../components/VideoRow';
import { useOverlay } from '../hooks';
import { Icon } from '../Icon';
import './Library.css';

/** "Đang nghe dở" chỉ hiện chừng này bài mới nghe nhất; bài cũ hơn vẫn có ở "Nghe gần đây". */
const MAX_LISTENING = 10;
/** "Bài hay nghe": bài đã nghe từ chừng này ngày trở lên, nhiều ngày nhất trước, tối đa chừng này bài. */
const MIN_OFTEN_DAYS = 3;
const MAX_OFTEN = 10;
const CONFIRM_CLEAR = 'confirm-clear-recents';
/** Vừa xoá một bài thì các bài dưới dồn lên: chừng này mili giây không nhận chạm, kẻo chạm hai lần là xoá cả bài kế. */
const SETTLE_MS = 700;

/**
 * "Của tôi" (LibraryScreen.kt bên Android): một trang cuộn, không chia tab con (người lớn tuổi hay không để ý hàng tab
 * nhỏ trên đầu), mỗi mục một tiêu đề to, xếp theo việc hay cần nhất, từ trên xuống:
 * 1. Đang tụng dở: chạm là tụng tiếp ngay đúng chỗ dở, không hỏi lại. Nút thùng rác xoá chỗ dở của bài (chỉ có ở bản
 *    web); lỡ tay thì có "Lấy lại".
 * 2. Đang nghe dở: chạm là nghe tiếp.
 * 3. Bài tụng đã lưu, 4. Bài nghe đã lưu.
 * 5. Bài hay nghe (chỉ có ở bản web): bài bác nghe nhiều ngày mà chưa lưu, tự có, không phải nhớ bấm lưu.
 * 6. Nghe gần đây (cả video đã xem; bài đã có ở "Đang nghe dở", "Bài hay nghe" thì thôi), cuối cùng là nút xoá danh
 *    sách này cùng "Bài hay nghe" (có hỏi lại, vì chạm nhầm là mất cả danh sách).
 * Mục nào chưa có bài thì không hiện.
 */
export function LibraryScreen() {
  const index = catalogIndex.value;
  const confirm = useOverlay(CONFIRM_CLEAR);
  const [settling, setSettling] = useState(false);
  if (!index) return null;
  const pick = (ids: Iterable<string>) => {
    const tracks: Track[] = [];
    for (const id of ids) {
      const track = index.trackById.get(id);
      if (track) tracks.push(track);
    }
    return tracks;
  };
  // Chỗ tụng dở, chỗ nghe dở đều lưu theo thứ tự mới nhất trước. Lời gắn với audio thì tụng ở màn đang phát.
  const chanting: Chant[] = [];
  for (const id of chantProgress.value.keys()) {
    const chant = index.chantById.get(id);
    if (chant && chant.trackIds.length === 0) chanting.push(chant);
  }
  const savedChants = index.standaloneChants.filter((chant) => favoriteChantSet.value.has(chant.id));
  const listening = pick(positions.value.keys()).slice(0, MAX_LISTENING);
  const listeningIds = new Set(listening.map((track) => track.id));
  const favorites = index.catalog.tracks.filter((track) => favoriteSet.value.has(track.id));
  // Nhiều ngày nhất trước; bằng nhau thì bài nghe gần đây hơn trước (số ngày nghe lưu theo thứ tự mới nghe nhất trước).
  const often = pick(
    [...playDays.value]
      .filter(([id, days]) => days >= MIN_OFTEN_DAYS && !favoriteSet.value.has(id))
      .sort((a, b) => b[1] - a[1])
      .map(([id]) => id),
  ).slice(0, MAX_OFTEN);
  const shownIds = new Set([...listeningIds, ...often.map((track) => track.id)]);
  // "Nghe gần đây" đúng thứ tự đã nghe, gồm bài kinh và video; bài không còn trong danh mục thì bỏ qua.
  const recent: ({ kind: 'track'; track: Track } | { kind: 'video'; video: RecentVideo })[] = [];
  for (const key of recents.value) {
    const videoId = videoIdOfRecent(key);
    const video = videoId ? recentVideos.value[videoId] : undefined;
    const track = videoId ? undefined : index.trackById.get(key);
    if (video) recent.push({ kind: 'video', video });
    else if (track && !shownIds.has(track.id)) recent.push({ kind: 'track', track });
  }
  const recentTracks = recent.flatMap((entry) => (entry.kind === 'track' ? [entry.track] : []));

  // Bỏ lưu thì báo kèm nút "Lấy lại", vì bài biến mất khỏi "Bài nghe đã lưu" ngay.
  const toggle = (track: Track) => () => {
    const wasFavorite = favoriteSet.value.has(track.id);
    toggleFavorite(track.id);
    if (wasFavorite) showUnfavorited(track.id, track.title);
  };

  // Xoá chỗ tụng dở cũng vậy: bài biến mất khỏi "Đang tụng dở" ngay.
  const removeChanting = (chant: Chant) => () => {
    const removed = removeChantProgress(chant.id);
    if (!removed) return;
    showChantRemoved(chant.title, removed);
    setSettling(true);
    window.setTimeout(() => setSettling(false), SETTLE_MS);
  };

  const empty =
    chanting.length === 0 &&
    listening.length === 0 &&
    savedChants.length === 0 &&
    favorites.length === 0 &&
    often.length === 0 &&
    recent.length === 0;
  if (empty) {
    return (
      <EmptyState
        title="Chưa có bài nào ở đây"
        message="Bài bác đang tụng dở, đang nghe dở và các bài bác đã lưu sẽ hiện ở đây, để mở lại cho nhanh. Muốn lưu một bài kinh, bác chạm vào hình trái tim bên cạnh bài, hoặc nút “Lưu vào Của tôi” ở đầu bài tụng."
      />
    );
  }
  return (
    <div class="screen-scroll">
      <div class={settling ? 'screen-content library library--settling' : 'screen-content library'}>
        {chanting.length > 0 && (
          <>
            <SectionHeader title="Đang tụng dở" subtitle="Chạm vào bài để tụng tiếp đúng chỗ đang dở" />
            {chanting.map((chant) => (
              <ChantCard
                key={chant.id}
                chant={chant}
                onClick={() => openChant(chant.id, true)}
                onRemove={removeChanting(chant)}
              />
            ))}
          </>
        )}
        {listening.length > 0 && (
          <>
            <SectionHeader title="Đang nghe dở" subtitle="Chạm vào bài để nghe tiếp" />
            {listening.map((track, i) => (
              <TrackRow key={track.id} track={track} onClick={() => playAndOpen(listening, i)} onToggleFavorite={toggle(track)} />
            ))}
          </>
        )}
        {savedChants.length > 0 && (
          <>
            <SectionHeader title="Bài tụng đã lưu" />
            {savedChants.map((chant) => (
              <ChantCard key={chant.id} chant={chant} onClick={() => openChant(chant.id)} />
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
        {often.length > 0 && (
          <>
            <SectionHeader title="Bài hay nghe" subtitle="Bài bác nghe nhiều ngày, tự có ở đây" />
            {often.map((track, i) => (
              <TrackRow key={track.id} track={track} onClick={() => playAndOpen(often, i)} onToggleFavorite={toggle(track)} />
            ))}
          </>
        )}
        {recent.length > 0 && (
          <>
            <SectionHeader title="Nghe gần đây" />
            {recent.map((entry) =>
              entry.kind === 'track' ? (
                <TrackRow
                  key={entry.track.id}
                  track={entry.track}
                  onClick={() => playAndOpen(recentTracks, recentTracks.indexOf(entry.track))}
                  onToggleFavorite={toggle(entry.track)}
                />
              ) : (
                <VideoRow
                  key={recentVideoKey(entry.video.id)}
                  video={entry.video}
                  showUploader
                  onClick={() => openVideos(recentVideoKey(entry.video.id))}
                />
              ),
            )}
          </>
        )}
        {(recent.length > 0 || often.length > 0) && (
          <button type="button" class="library__clear pressable" onClick={confirm.show}>
            <Icon name="deleteOutline" size={22} />
            <span class="t-title-medium">Xoá danh sách nghe gần đây</span>
          </button>
        )}
      </div>
      <ConfirmDialog
        open={confirm.open}
        title="Xoá danh sách nghe gần đây?"
        confirmLabel="Xoá"
        destructive
        dismissLabel="Không xoá"
        onDismiss={confirm.hide}
        onConfirm={() => {
          confirm.hide();
          clearRecents();
        }}
      >
        Các bài trong mục Nghe gần đây và Bài hay nghe sẽ không còn hiện ở đây và ở Trang chủ. Bài đang nghe dở và các
        bài đã lưu vẫn giữ nguyên.
      </ConfirmDialog>
    </div>
  );
}

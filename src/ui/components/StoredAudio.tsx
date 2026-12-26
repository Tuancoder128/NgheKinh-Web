import { useEffect, useRef, useState } from 'preact/hooks';
import { keepOnDevice, openStoredAudio, playStored, STORED_SHEET } from '../../app/storedAudio';
import { catalogIndex } from '../../data/catalog';
import type { Track } from '../../data/model';
import { formatLength, megabytes } from '../../domain/text';
import {
  audioDownload,
  cachedAudio,
  cancelKeep,
  canStoreAudio,
  clearAudioCache,
  removeCachedAudio,
  UNUSED_DAYS,
  waitingToKeep,
} from '../../player/audioCache';
import { currentTrack } from '../../player/engine';
import { useOverlay } from '../hooks';
import { Icon, TrashIcon } from '../Icon';
import { ConfirmDialog } from './ConfirmDialog';
import { Sheet, SheetHeader } from './Sheet';
import { Spinner } from './Spinner';
import './StoredAudio.css';

// Bài có sẵn trong máy, nghe được cả khi không có mạng (chỉ có ở bản web; tải, cất, dọn: src/player/audioCache.ts).

const REMOVE_DIALOG = 'stored-audio-remove';
const CLEAR_DIALOG = 'stored-audio-clear';

/**
 * Nút "Cất vào máy" dưới tên bài ở màn đang phát: đang cất thì cho biết tới đâu, cất rồi thì ghi "Có sẵn trong máy" (bấm
 * để xem các bài đã cất, thôi cất hay xoá). Vẫn là một nút suốt các bước, để người dùng trình đọc màn hình không bị lạc.
 */
export function StoreButton({ track }: { track: Track }) {
  if (!canStoreAudio()) return null;
  const stored = cachedAudio.value[track.id] !== undefined;
  const loading = audioDownload.value;
  // Trang tự cất bài tụng thì làm lặng lẽ, không hiện ra đây.
  const percent = loading?.kept && loading.track.id === track.id ? Math.floor(loading.fraction * 100) : null;
  const waiting = waitingToKeep.value.some((item) => item.id === track.id);
  const busy = percent !== null || waiting;
  return (
    <button
      type="button"
      class="store-button pressable"
      onClick={() => (stored || busy ? openStoredAudio() : void keepOnDevice(track))}
    >
      {busy ? <Spinner size={18} stroke={2.5} color="currentColor" /> : <Icon name={stored ? 'downloadDone' : 'download'} size={20} />}
      <span>{percent !== null ? `Đang cất ${percent}%` : waiting ? 'Chờ cất' : stored ? 'Có sẵn trong máy' : 'Cất vào máy'}</span>
    </button>
  );
}

/** Các bài đã cất, theo thứ tự trong danh mục. */
function storedTracks(): Track[] {
  const entries = cachedAudio.value;
  return catalogIndex.value?.catalog.tracks.filter((track) => entries[track.id] !== undefined) ?? [];
}

/** Tất cả các bài đã cất chiếm chừng này MB. */
const storedMegabytes = () => megabytes(Object.values(cachedAudio.value).reduce((sum, entry) => sum + entry.bytes, 0));

/** "3 bài, chừng 84 MB"; null khi chưa cất bài nào. */
export function storedSummary(): string | null {
  const count = Object.keys(cachedAudio.value).length;
  return count > 0 ? `${count} bài, chừng ${storedMegabytes()} MB` : null;
}

/** Bảng các bài có sẵn trong máy và hộp hỏi trước khi xoá: khung trang (App.tsx) giữ sẵn, mở từ đâu cũng được. */
export function StoredAudioSheets() {
  const list = useOverlay(STORED_SHEET);
  const remove = useOverlay(REMOVE_DIALOG);
  const clear = useOverlay(CLEAR_DIALOG);
  const [removing, setRemoving] = useState<Track | null>(null);
  const summary = storedSummary();
  return (
    <>
      <Sheet open={list.open} onClose={list.hide} label="Bài có sẵn trong máy">
        <SheetHeader
          title="Bài có sẵn trong máy"
          subtitle={summary ? `${summary}. Không có mạng vẫn nghe được.` : undefined}
          onClose={list.hide}
        />
        <StoredList
          onRemove={(track) => {
            setRemoving(track);
            remove.show();
          }}
          onClear={clear.show}
        />
      </Sheet>
      <ConfirmDialog
        open={remove.open}
        title="Xoá bài này khỏi máy?"
        confirmLabel="Xoá"
        destructive
        dismissLabel="Không xoá"
        onDismiss={remove.hide}
        onConfirm={() => {
          remove.hide();
          if (removing) void removeCachedAudio([removing.id], currentTrack.peek()?.id ?? null);
        }}
      >
        Bài “{removing?.title}” sẽ được xoá khỏi máy cho đỡ chật. Khi có mạng, bác vẫn nghe bài này như thường.
      </ConfirmDialog>
      <ConfirmDialog
        open={clear.open}
        title="Xoá tất cả khỏi máy?"
        confirmLabel="Xoá tất cả"
        destructive
        dismissLabel="Không xoá"
        onDismiss={clear.hide}
        onConfirm={() => {
          clear.hide();
          void clearAudioCache(currentTrack.peek()?.id ?? null);
        }}
      >
        {summary} sẽ được xoá khỏi máy cho đỡ chật. Khi có mạng, bác vẫn nghe các bài đó như thường.
      </ConfirmDialog>
    </>
  );
}

function StoredList({ onRemove, onClear }: { onRemove: (track: Track) => void; onClear: () => void }) {
  const tracks = storedTracks();
  const loading = audioDownload.value;
  const waiting = waitingToKeep.value;
  const box = useRef<HTMLDivElement>(null);
  const rows = tracks.length + waiting.length + (loading?.kept ? 1 : 0);
  // Xoá một bài, thôi cất một bài thì nút vừa bấm mất theo: tiêu điểm ở lại bảng này chứ không rơi về đầu trang.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (document.activeElement === document.body) box.current?.focus({ preventScroll: true });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [rows]);
  return (
    <div class="sheet-body stored-audio" ref={box} tabIndex={-1}>
      {loading?.kept && <KeepingRow track={loading.track} state={`Đang cất ${Math.floor(loading.fraction * 100)}%`} />}
      {waiting.map((track) => (
        <KeepingRow key={track.id} track={track} state="Chờ cất" />
      ))}
      {tracks.map((track, i) => (
        <StoredRow key={track.id} track={track} onPlay={() => playStored(tracks, i)} onRemove={() => onRemove(track)} />
      ))}
      {rows === 0 && <p class="t-title-medium stored-audio__empty">Chưa có bài nào trong máy.</p>}
      <p class="t-body-large stored-audio__note">
        Muốn giữ bài nào để nghe khi không có mạng, bác mở bài đó rồi bấm “Cất vào máy” ở dưới tên bài. Bài kinh tụng bác
        đã nghe thì Nghe Kinh tự cất, {UNUSED_DAYS} ngày không nghe thì tự xoá.
      </p>
      {tracks.length > 1 && (
        <button type="button" class="outlined-button pressable stored-audio__clear" onClick={onClear}>
          <TrashIcon size={22} />
          <span class="t-title-medium">Xoá tất cả</span>
        </button>
      )}
    </div>
  );
}

/** Một bài đang cất, hay chờ tới lượt, kèm nút "Thôi". */
function KeepingRow({ track, state }: { track: Track; state: string }) {
  return (
    <div class="stored-row stored-row--keeping">
      <Spinner size={26} stroke={3} color="var(--primary)" />
      <span class="stored-row__text">
        <span class="t-title-large">{track.title}</span>
        <span class="t-body-large stored-row__meta">{state}</span>
      </span>
      <button
        type="button"
        class="text-button pressable stored-row__cancel"
        onClick={() => cancelKeep(track.id)}
        aria-label={`Thôi, không cất bài ${track.title}`}
      >
        Thôi
      </button>
    </div>
  );
}

/** Một bài đã cất: chạm vào tên để nghe, thùng rác để xoá khỏi máy. */
function StoredRow({ track, onPlay, onRemove }: { track: Track; onPlay: () => void; onRemove: () => void }) {
  const bytes = cachedAudio.value[track.id]?.bytes ?? 0;
  const isCurrent = currentTrack.value?.id === track.id;
  return (
    <div class="stored-row">
      <button type="button" class="stored-row__main pressable" onClick={onPlay}>
        <Icon name="playArrow" size={28} class="stored-row__play" />
        <span class="stored-row__text">
          <span class="t-title-large" style={{ color: isCurrent ? 'var(--primary)' : undefined }}>
            {track.title}
          </span>
          <span class="t-body-large stored-row__meta">
            {[track.reciter, formatLength(track.durationSec), `${megabytes(bytes)} MB`].filter(Boolean).join(' · ')}
          </span>
        </span>
      </button>
      <button
        type="button"
        class="icon-button pressable stored-row__remove"
        onClick={onRemove}
        aria-label={`Xoá khỏi máy: ${track.title}`}
      >
        <TrashIcon size={26} />
      </button>
    </div>
  );
}

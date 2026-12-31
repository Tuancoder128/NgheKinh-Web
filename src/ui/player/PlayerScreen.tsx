import { useEffect, useRef } from 'preact/hooks';
import { chantSutra } from '../../app/actions';
import { closeOverlay, openOverlay, overlays } from '../../app/nav';
import { shareTrack } from '../../app/share';
import { catalogIndex, trackSubtitle } from '../../data/catalog';
import type { Track } from '../../data/model';
import { chantOf } from '../../data/sutraPairs';
import { favoriteSet, toggleFavorite } from '../../data/userData';
import { formatClock } from '../../domain/text';
import * as player from '../../player/engine';
import type { LoopMode } from '../../player/engine';
import { Icon } from '../Icon';
import { StoreButton } from '../components/StoredAudio';
import { useNow, usePresence } from '../hooks';
import { InfoSheet, OptionSheet, QueueSheet } from './PlayerSheets';
import {
  GoldenSeekBar,
  LeafArtwork,
  PlayerBackdrop,
  PlayerControlButton,
  PlayerToolbar,
  PlayPauseButton,
} from './PlayerVisuals';
import './player.css';

const SPEEDS = [0.75, 1, 1.25, 1.5, 2];
const SLEEP_MINUTES = [15, 30, 45, 60, 90];
const LOOP_OPTIONS: [LoopMode, string][] = [
  [{ kind: 'off' }, 'Không lặp'],
  [{ kind: 'all' }, 'Lặp cả danh sách'],
  [{ kind: 'one' }, 'Lặp bài này mãi'],
  [{ kind: 'times', count: 3 }, 'Tụng 3 lần mỗi bài'],
  [{ kind: 'times', count: 7 }, 'Tụng 7 lần mỗi bài'],
  [{ kind: 'times', count: 21 }, 'Tụng 21 lần mỗi bài'],
  [{ kind: 'times', count: 108 }, 'Tụng 108 lần mỗi bài'],
];

const SHEET = {
  loop: 'player-loop',
  speed: 'player-speed',
  sleep: 'player-sleep',
  queue: 'player-queue',
  info: 'player-info',
};

const sameLoop = (a: LoopMode, b: LoopMode) =>
  a.kind === b.kind && (a.kind !== 'times' || (b.kind === 'times' && a.count === b.count));

function loopLabel(mode: LoopMode): string {
  switch (mode.kind) {
    case 'off':
      return 'Lặp';
    case 'all':
      // Bên Android ghi "Lặp DS": chữ viết tắt người lớn tuổi khó đoán, nên ghi "Lặp hết" (lặp cả danh sách).
      return 'Lặp hết';
    case 'one':
      return 'Lặp bài';
    case 'times':
      return `${mode.count} lần`;
  }
}

/** 1 -> "1x", 1.25 -> "1.25x" (như bên Android, dấu chấm). */
const speedLabel = (speed: number) => `${speed}x`;

/**
 * Màn đang phát trượt lên từ đáy, phủ cả trang; mở khi chạm thanh phát nhỏ hay chọn một bài. Là một hộp thoại cho trình
 * đọc màn hình: mở ra thì tiêu điểm tới tên bài, trang phía sau "inert"; đóng thì tiêu điểm về lại nút đã mở (nav.ts).
 */
export function PlayerOverlay() {
  const track = player.currentTrack.value;
  const list = overlays.value;
  const wanted = list.includes('player');
  const open = wanted && track != null;
  // Bảng kéo lên của màn này (lặp lại, hẹn giờ…) mở chồng lên: màn bị che, không bấm, không Tab tới được.
  const covered = list[list.length - 1] !== 'player';
  const { mounted, shown } = usePresence(open, 320);
  const layer = useRef<HTMLDivElement>(null);
  // Lúc trượt xuống mà bài vừa tắt thì vẫn vẽ bài cũ cho tới khi khuất hẳn.
  const lastTrack = useRef<Track | null>(track);
  if (track) lastTrack.current = track;

  // Bài đang phát bị tắt (từ màn hình khoá…) khi đang mở màn này: đóng lại, bỏ mục lịch sử của nó.
  useEffect(() => {
    if (wanted && !track) closeOverlay('player');
  }, [wanted, track]);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => {
      layer.current?.querySelector<HTMLElement>('.player__title')?.focus({ preventScroll: true });
    }, 30);
    return () => {
      window.clearTimeout(timer);
      // Đóng màn này mà nút đã mở nó không còn (như bài vừa nghe rời khỏi "Gợi ý cho bác"): tiêu điểm về thanh phát nhỏ,
      // chỗ của bài đang phát, thay vì rơi về đầu trang. Tiêu điểm còn kẹt trên màn đang trượt xuống (đã "inert") cũng
      // là mất chỗ.
      window.setTimeout(() => {
        const active = document.activeElement;
        if (active && active !== document.body && active.isConnected && !active.closest('[inert]')) return;
        document.querySelector<HTMLElement>('.mini-player__open')?.focus({ preventScroll: true });
      }, 50);
    };
  }, [open]);

  if (!mounted || !lastTrack.current) return null;
  return (
    <div
      ref={layer}
      class={shown ? 'player-layer player-layer--shown' : 'player-layer'}
      role="dialog"
      aria-modal="true"
      aria-label="Đang phát"
      aria-hidden={!open}
      inert={!open || covered}
    >
      <PlayerScreen track={lastTrack.current} />
    </div>
  );
}

function PlayerScreen({ track }: { track: Track }) {
  const index = catalogIndex.value;
  const category = index?.categoryById.get(track.categoryId);
  // Bài tụng theo lời của cùng bộ kinh (nút "Tụng kinh này").
  const chant = index ? chantOf(index, [track]) : null;
  const isPlaying = player.isPlaying.value;
  const loopMode = player.loopMode.value;
  const sleepTimer = player.sleepTimer.value;
  const speed = player.playbackSpeed.value;
  const isFavorite = favoriteSet.value.has(track.id);
  const now = useNow(1000, sleepTimer.kind === 'at');
  const sleepRemainingMs = sleepTimer.kind === 'at' ? Math.max(0, sleepTimer.endAt - now) : 0;
  const subtitle = trackSubtitle(track);

  const pills: string[] = [];
  if (loopMode.kind === 'times') pills.push(`Lần ${Math.min(player.loopIndex.value, loopMode.count)}/${loopMode.count}`);
  if (sleepTimer.kind === 'at') pills.push(`Tắt sau ${formatClock(sleepRemainingMs)}`);
  if (sleepTimer.kind === 'endOfTrack') pills.push('Tắt khi hết bài');

  const sleepSubtitle =
    sleepTimer.kind === 'at'
      ? `Sẽ tắt sau ${formatClock(sleepRemainingMs)}`
      : sleepTimer.kind === 'endOfTrack'
        ? 'Sẽ tắt khi hết bài này'
        : 'Tự dừng phát khi hết giờ đã chọn';

  return (
    <>
      <PlayerBackdrop />
      <div class="player">
        <div class="player__header">
          <button type="button" class="icon-button pressable player__icon" onClick={() => closeOverlay('player')} aria-label="Thu nhỏ">
            <Icon name="keyboardArrowDown" size={34} />
          </button>
          <div class="player__header-text">
            <span class="t-label-large player__eyebrow">ĐANG PHÁT</span>
            <span class="t-title-large player__category">{category?.title ?? ''}</span>
          </div>
          <button
            type="button"
            class="icon-button pressable player__icon"
            onClick={() => openOverlay(SHEET.info)}
            aria-label="Thông tin bài kinh"
          >
            <Icon name="infoOutlined" size={28} />
          </button>
        </div>

        <div class="player__art">
          <LeafArtwork breathing={isPlaying} />
        </div>

        <div class="player__title-row">
          <button
            type="button"
            class="icon-button pressable player__share"
            onClick={() => shareTrack(track)}
            aria-label="Gửi bài này cho người thân"
            title="Gửi bài này cho người thân"
          >
            <Icon name="share" />
          </button>
          <div class="player__titles">
            <h1 class="t-headline-small player__title clamp-2" tabIndex={-1}>
              {track.title}
            </h1>
            {subtitle.trim() && <p class="t-body-large player__subtitle">{subtitle}</p>}
          </div>
          <button
            type="button"
            class="icon-button pressable player__favorite"
            style={{ color: isFavorite ? 'var(--player-gold)' : 'rgba(244, 234, 208, 0.8)' }}
            onClick={() => toggleFavorite(track.id)}
            aria-label="Yêu thích"
            aria-pressed={isFavorite}
          >
            <Icon name={isFavorite ? 'favorite' : 'favoriteBorder'} />
          </button>
        </div>

        <div class="player__pills">
          {pills.map((pill, i) => (
            <span key={i} class="status-pill t-label-large">
              {pill}
            </span>
          ))}
          {chant && (
            <button key="chant" type="button" class="store-button pressable" onClick={() => chantSutra(chant.id)}>
              <Icon name="autoStories" size={20} />
              <span>Tụng kinh này</span>
            </button>
          )}
          <StoreButton key="store" track={track} />
        </div>

        <GoldenSeekBar positionMs={player.positionMs.value} durationMs={player.durationMs.value} onSeekTo={player.seekTo} />

        <div class="player__controls">
          <PlayerControlButton icon="replay10" label="Lùi 10 giây" iconSize={32} onClick={player.seekBack} />
          <PlayerControlButton icon="skipPrevious" label="Về đầu bài / bài trước" iconSize={40} onClick={player.skipPrevious} />
          <PlayPauseButton isPlaying={isPlaying} isBuffering={player.isBuffering.value} onClick={player.togglePlayPause} />
          <PlayerControlButton
            icon="skipNext"
            label="Bài kế"
            iconSize={40}
            onClick={player.skipNext}
            enabled={player.hasNext.value}
          />
          <PlayerControlButton icon="forward10" label="Tới 10 giây" iconSize={32} onClick={player.seekForward} />
        </div>

        <PlayerToolbar
          actions={[
            {
              icon: loopMode.kind === 'one' || loopMode.kind === 'times' ? 'repeatOne' : 'repeat',
              label: loopLabel(loopMode),
              active: loopMode.kind !== 'off',
              onClick: () => openOverlay(SHEET.loop),
            },
            {
              icon: 'speed',
              label: speed === 1 ? 'Tốc độ' : speedLabel(speed),
              active: speed !== 1,
              onClick: () => openOverlay(SHEET.speed),
            },
            {
              icon: 'timer',
              label: 'Hẹn giờ',
              active: sleepTimer.kind !== 'off',
              onClick: () => openOverlay(SHEET.sleep),
            },
            { icon: 'formatListBulleted', label: 'Danh sách', active: false, onClick: () => openOverlay(SHEET.queue) },
          ]}
        />
      </div>

      <OptionSheet
        overlayId={SHEET.loop}
        title="Lặp lại"
        subtitle="Chạm vào dòng để chọn"
        options={LOOP_OPTIONS.map(([mode, label]) => [label, sameLoop(mode, loopMode)])}
        onSelect={(i) => player.setLoopMode(LOOP_OPTIONS[i][0])}
      />
      <OptionSheet
        overlayId={SHEET.speed}
        title="Tốc độ"
        subtitle="1x là tốc độ bình thường"
        options={SPEEDS.map((value) => [speedLabel(value), value === speed])}
        onSelect={(i) => player.setSpeed(SPEEDS[i])}
      />
      <OptionSheet
        overlayId={SHEET.sleep}
        title="Hẹn giờ tắt"
        subtitle={sleepSubtitle}
        highlightSubtitle={sleepTimer.kind !== 'off'}
        options={[
          ['Tắt hẹn giờ', sleepTimer.kind === 'off'],
          ...SLEEP_MINUTES.map((minutes): [string, boolean] => [`${minutes} phút`, false]),
          ['Khi hết bài này', sleepTimer.kind === 'endOfTrack'],
        ]}
        onSelect={(i) => {
          if (i === 0) player.setSleepTimer({ kind: 'off' });
          else if (i <= SLEEP_MINUTES.length) player.setSleepTimer({ kind: 'at', endAt: Date.now() + SLEEP_MINUTES[i - 1] * 60_000 });
          else player.setSleepTimer({ kind: 'endOfTrack' });
        }}
      />
      <QueueSheet
        overlayId={SHEET.queue}
        queue={player.queue.value}
        currentIndex={player.queueIndex.value}
        isPlaying={isPlaying}
        onSelect={player.skipTo}
      />
      <InfoSheet overlayId={SHEET.info} track={track} />
    </>
  );
}

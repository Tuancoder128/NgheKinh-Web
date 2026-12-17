import { openOverlay } from '../../app/nav';
import { catalogIndex, trackSubtitle } from '../../data/catalog';
import * as player from '../../player/engine';
import { Icon } from '../Icon';
import { TrackArtwork } from './Artwork';
import { Spinner } from './Spinner';
import './MiniPlayer.css';

/**
 * Thanh phát nhỏ trên thanh điều hướng (MiniPlayer.kt bên Android): ảnh bìa, tên bài, người tụng, nút phát / tạm dừng,
 * bài kế và tắt hẳn; chạm vào thẻ thì mở màn đang phát. Vạch mảnh ở đáy là phần đã nghe. Là một vùng có tên ("Bài đang
 * phát") để trình đọc màn hình nhảy tới được, như thanh điều hướng.
 */
export function MiniPlayer() {
  const track = player.currentTrack.value;
  if (!track) return null;
  const category = catalogIndex.value?.categoryById.get(track.categoryId);
  const playing = player.isPlaying.value;
  return (
    <section class="mini-player" aria-label="Bài đang phát">
      <button
        type="button"
        class="mini-player__open"
        onClick={() => openOverlay('player')}
        aria-label={`Mở màn đang phát: ${track.title}`}
      />
      <div class="mini-player__row">
        <TrackArtwork category={category} size={46} corner={12} />
        <div class="mini-player__text">
          <span class="t-title-small mini-player__title">{track.title}</span>
          <span class="t-body-medium mini-player__subtitle">{trackSubtitle(track)}</span>
        </div>
        <button
          type="button"
          class="icon-button pressable mini-player__button"
          onClick={player.togglePlayPause}
          aria-label={playing ? 'Tạm dừng' : 'Phát'}
        >
          {player.isBuffering.value ? (
            <Spinner size={22} stroke={2} color="var(--primary)" />
          ) : (
            <Icon name={playing ? 'pause' : 'playArrow'} />
          )}
        </button>
        <button
          type="button"
          class="icon-button pressable mini-player__button"
          onClick={player.skipNext}
          disabled={!player.hasNext.value}
          aria-label="Bài kế"
        >
          <Icon name="skipNext" />
        </button>
        <button
          type="button"
          class="icon-button pressable mini-player__button mini-player__close"
          onClick={player.close}
          aria-label="Tắt bài đang phát"
        >
          <Icon name="close" />
        </button>
      </div>
      <MiniProgress />
    </section>
  );
}

/** Vạch tiến độ: tách riêng để chỉ vạch này vẽ lại mỗi lần vị trí phát đổi. */
function MiniProgress() {
  const duration = player.durationMs.value;
  const fraction = duration > 0 ? Math.min(1, Math.max(0, player.positionMs.value / duration)) : 0;
  return (
    <div class="mini-player__progress" aria-hidden="true">
      <span style={{ transform: `scaleX(${fraction})` }} />
    </div>
  );
}

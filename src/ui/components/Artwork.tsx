import type { Category } from '../../data/model';
import { gradient } from '../colors';
import { BodhiLeaf } from '../Icon';
import './Artwork.css';

interface TrackArtworkProps {
  category: Category | null | undefined;
  size: number;
  corner?: number;
  /** Lá chiếm chừng này cạnh ảnh. */
  leafFraction?: number;
}

/** Ảnh bìa: nền gradient theo chủ đề, vầng sáng và lá Bồ-đề có vân màu kem ở giữa. */
export function TrackArtwork({ category, size, corner = 14, leafFraction = 0.58 }: TrackArtworkProps) {
  return (
    <div
      class="track-art"
      style={{ width: `${size}px`, height: `${size}px`, borderRadius: `${corner}px`, background: gradient(category?.colors) }}
      aria-hidden="true"
    >
      <span class="track-art__halo" />
      <BodhiLeaf size={Math.round(size * leafFraction)} class="track-art__leaf" />
    </div>
  );
}

interface PlayingBarsProps {
  isPlaying: boolean;
  /** Chiều cao (px). */
  height: number;
  color: string;
}

/** Ba vạch nhấp nhô báo hiệu bài đang phát, chân vạch thẳng hàng ở đáy; tạm dừng thì vạch đứng yên. */
export function PlayingBars({ isPlaying, height, color }: PlayingBarsProps) {
  return (
    <span class={isPlaying ? 'playing-bars playing-bars--on' : 'playing-bars'} style={{ height: `${height}px`, color }} aria-hidden="true">
      <span />
      <span />
      <span />
    </span>
  );
}

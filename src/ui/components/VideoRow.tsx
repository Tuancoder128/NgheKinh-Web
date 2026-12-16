import { useState } from 'preact/hooks';
import { youTubeThumbnailUrl } from '../../data/model';
import { formatClock, formatLength } from '../../domain/text';
import { PlayingBars } from './Artwork';
import { ListItemCard } from './Rows';

/** Một video trong danh sách: mã, tên, kênh đăng và độ dài (nếu biết). */
export interface VideoRowItem {
  readonly id: string;
  readonly title: string;
  readonly channel: string | null;
  readonly durationSec: number | null;
}

interface VideoRowProps {
  video: VideoRowItem;
  /** Video đang mở trong trình phát: ảnh có vạch nhấp nhô, tên đổi màu. */
  isCurrent?: boolean;
  isPlaying?: boolean;
  /** Hiện kênh đăng video (playlist gồm video của nhiều kênh). */
  showUploader?: boolean;
  onClick: () => void;
}

/** Một video YouTube (YouTubeVideoRow bên Android): ảnh 16:9 kèm độ dài ở góc, tên video, kênh đăng. */
export function VideoRow({ video, isCurrent = false, isPlaying = false, showUploader = false, onClick }: VideoRowProps) {
  const [thumbFailed, setThumbFailed] = useState(false);
  // Trình đọc màn hình đọc đủ như mắt thấy: tên, kênh (khi có hiện), độ dài, video nào đang mở.
  const spoken = [
    video.title,
    showUploader ? video.channel : null,
    formatLength(video.durationSec),
    isCurrent ? (isPlaying ? 'đang phát' : 'đang mở') : null,
  ]
    .filter(Boolean)
    .join(', ');
  return (
    <ListItemCard onClick={onClick} label={spoken}>
      <span class="video-row__thumb">
        {!thumbFailed && (
          <img
            src={youTubeThumbnailUrl(video.id)}
            alt=""
            loading="lazy"
            decoding="async"
            onError={() => setThumbFailed(true)}
          />
        )}
        {isCurrent && (
          <span class="video-row__playing">
            <PlayingBars isPlaying={isPlaying} height={18} color="#fff" />
          </span>
        )}
        {video.durationSec != null && video.durationSec > 0 && (
          <span class="t-label-medium video-row__duration">{formatClock(video.durationSec * 1000)}</span>
        )}
      </span>
      <span class="track-row__text">
        <span class="video-row__title clamp-3" style={{ color: isCurrent ? 'var(--primary)' : undefined }}>
          {video.title}
        </span>
        {showUploader && video.channel && <span class="t-body-large video-row__uploader clamp-1">{video.channel}</span>}
      </span>
    </ListItemCard>
  );
}

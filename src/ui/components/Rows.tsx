import { useComputed } from '@preact/signals';
import type { ComponentChildren } from 'preact';
import { catalogIndex } from '../../data/catalog';
import type { Category, Track } from '../../data/model';
import { favoriteSet, heardSet, positions, toggleFavorite } from '../../data/userData';
import { isLecture } from '../../domain/listening';
import { formatClock, formatLength } from '../../domain/text';
import { cachedAudio } from '../../player/audioCache';
import { currentTrack, isPlaying } from '../../player/engine';
import { gradient } from '../colors';
import { BodhiLeaf, Icon, TopicIcon } from '../Icon';
import { PlayingBars, TrackArtwork } from './Artwork';
import './Rows.css';

interface ListItemCardProps {
  onClick: () => void;
  /** Tên đọc cho trình đọc màn hình khi chạm vào thẻ. */
  label: string;
  children: ComponentChildren;
  /** Nút phụ ở cuối thẻ (như hình trái tim), bấm riêng không mở thẻ. */
  trailing?: ComponentChildren;
}

/** Thẻ một dòng trong danh sách: nền hơi trong, viền mảnh, chạm cả thẻ để mở. */
export function ListItemCard({ onClick, label, children, trailing }: ListItemCardProps) {
  return (
    <div class="list-card">
      <button type="button" class="list-card__main" onClick={onClick} aria-label={label}>
        {children}
      </button>
      {trailing}
    </div>
  );
}

interface TrackRowProps {
  track: Track;
  onClick: () => void;
  /** Bấm hình trái tim; mặc định là lưu / bỏ lưu bài. */
  onToggleFavorite?: () => void;
}

/**
 * Một bài kinh: ảnh bìa (có vạch nhấp nhô khi đang phát), tên, người tụng, độ dài, chỗ nghe dở, nút lưu. Bản web có thêm
 * dấu "Đã nghe" ở bài giảng (bài tụng thì nghe đi nghe lại, không cần dấu) và "Có sẵn trong máy" ở bài đã cất.
 */
export function TrackRow({ track, onClick, onToggleFavorite }: TrackRowProps) {
  const category = catalogIndex.value?.categoryById.get(track.categoryId);
  // Mỗi dòng chỉ vẽ lại khi giá trị của chính nó đổi, không phải cả danh sách.
  const isCurrent = useComputed(() => currentTrack.value?.id === track.id);
  const playing = useComputed(() => isCurrent.value && isPlaying.value);
  const favorite = useComputed(() => favoriteSet.value.has(track.id));
  const resumeMs = useComputed(() => positions.value.get(track.id) ?? 0);
  const done = useComputed(() => isLecture(track.categoryId) && resumeMs.value === 0 && heardSet.value.has(track.id));
  const stored = useComputed(() => cachedAudio.value[track.id] !== undefined);
  const length = formatLength(track.durationSec);
  const meta = [track.reciter, length].filter(Boolean).join(' · ');
  // Trình đọc màn hình đọc đủ như mắt thấy: hai bài cùng tên của hai thầy khác nhau thì nghe ra khác nhau.
  const spoken = [
    track.title,
    track.reciter,
    length,
    resumeMs.value > 0 ? `đang nghe dở, tới ${formatClock(resumeMs.value)}` : null,
    done.value ? 'đã nghe' : null,
    stored.value ? 'có sẵn trong máy' : null,
    isCurrent.value ? (playing.value ? 'đang phát' : 'đang tạm dừng') : null,
  ]
    .filter(Boolean)
    .join(', ');
  return (
    <ListItemCard
      onClick={onClick}
      label={spoken}
      trailing={
        <button
          type="button"
          class="icon-button pressable list-card__trailing"
          onClick={onToggleFavorite ?? (() => toggleFavorite(track.id))}
          // Tên nút không đổi theo trạng thái: aria-pressed đã cho biết đang lưu hay chưa. Kèm tên bài để biết nút của
          // bài nào khi đọc lướt cả danh sách.
          aria-label={`Yêu thích: ${track.title}`}
          aria-pressed={favorite.value}
          style={{ color: favorite.value ? 'var(--primary)' : 'var(--on-surface)' }}
        >
          <Icon name={favorite.value ? 'favorite' : 'favoriteBorder'} />
        </button>
      }
    >
      <span class="track-row__art">
        <TrackArtwork category={category} size={56} />
        {isCurrent.value && (
          <span class="track-row__playing">
            <PlayingBars isPlaying={playing.value} height={18} color="#fff" />
          </span>
        )}
      </span>
      <span class="track-row__text">
        <span class="track-row__title clamp-3" style={{ color: isCurrent.value ? 'var(--primary)' : undefined }}>
          {track.title}
        </span>
        {meta && <span class="track-row__meta t-body-large clamp-2">{meta}</span>}
        {(resumeMs.value > 0 || done.value || stored.value) && (
          <span class="track-row__marks t-body-large">
            {resumeMs.value > 0 && (
              <span class="track-row__mark track-row__resume">
                <Icon name="schedule" size={18} />
                Đang nghe dở · {formatClock(resumeMs.value)}
              </span>
            )}
            {done.value && (
              <span class="track-row__mark">
                <Icon name="check" size={18} />
                Đã nghe
              </span>
            )}
            {stored.value && (
              <span class="track-row__mark">
                <Icon name="downloadDone" size={18} />
                Có sẵn trong máy
              </span>
            )}
          </span>
        )}
      </span>
    </ListItemCard>
  );
}

interface CategoryCardProps {
  category: Category;
  trackCount: number;
  onClick: () => void;
  /** Đang được phóng to ở hàng "Chủ đề" (TopicRow). */
  focused?: boolean;
}

/** Thẻ chủ đề màu ở hàng cuộn ngang: icon chủ đề mờ to ở góc, icon nhỏ trong vòng tròn, tên và số bài. */
export function CategoryCard({ category, trackCount, onClick, focused = false }: CategoryCardProps) {
  const count = category.videos.length === 0 ? `${trackCount} bài` : `${trackCount} video`;
  return (
    <button
      type="button"
      class={focused ? 'category-card category-card--focused pressable' : 'category-card pressable'}
      style={{ background: gradient(category.colors) }}
      onClick={onClick}
    >
      <TopicIcon iconKey={category.icon} size={88} class="category-card__watermark" />
      <span class="category-card__circle">
        <TopicIcon iconKey={category.icon} size={30} />
      </span>
      <span class="category-card__text">
        <span class="category-card__title t-title-large clamp-2">{category.title}</span>
        <span class="t-label-large category-card__count">{count}</span>
      </span>
    </button>
  );
}

interface SectionHeaderProps {
  /** Mã của tên mục, để nút tới nhanh ở Trang chủ cuộn tới. */
  id?: string;
  title: string;
  subtitle?: string | null;
  action?: string;
  onAction?: () => void;
}

export function SectionHeader({ id, title, subtitle, action, onAction }: SectionHeaderProps) {
  return (
    <div class="section-header">
      <div class="section-header__text">
        <h2 id={id} class="t-title-large">
          {title}
        </h2>
        {subtitle && <p class="t-body-medium section-header__subtitle">{subtitle}</p>}
      </div>
      {action && onAction && (
        <button type="button" class="text-button pressable" onClick={onAction}>
          {action}
        </button>
      )}
    </div>
  );
}

export function EmptyState({ title, message }: { title: string; message: string }) {
  return (
    <div class="empty-state">
      <BodhiLeaf size={72} class="empty-state__leaf" />
      <p class="t-title-medium empty-state__title">{title}</p>
      <p class="t-body-medium empty-state__message">{message}</p>
    </div>
  );
}

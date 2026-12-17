import { useMemo } from 'preact/hooks';
import { playAndOpen } from '../../app/actions';
import { back } from '../../app/nav';
import { catalogIndex } from '../../data/catalog';
import type { Category, Track } from '../../data/model';
import { formatLength } from '../../domain/text';
import { endColor, gradient } from '../colors';
import { InAppNotice } from '../components/InAppNotice';
import { EmptyState, TrackRow } from '../components/Rows';
import { Icon, TopicIcon } from '../Icon';
import './Category.css';

/**
 * Một chủ đề (CategoryScreen.kt bên Android): thẻ đầu màu của chủ đề có nút "Phát tất cả", rồi các bài. Mở từ đường
 * dẫn người thân gửi ([sharedTrack]) thì trên cùng có thẻ bài được gửi.
 */
export function CategoryScreen({ id, sharedTrack = null }: { id: string; sharedTrack?: Track | null }) {
  const index = catalogIndex.value;
  const category = index?.categoryById.get(id);
  const tracks = useMemo(() => index?.tracksIn(id) ?? [], [index, id]);
  const sharedIndex = sharedTrack ? tracks.findIndex((track) => track.id === sharedTrack.id) : -1;
  return (
    <>
      <header class="top-bar">
        <button type="button" class="icon-button pressable" onClick={back} aria-label="Quay lại">
          <Icon name="arrowBack" />
        </button>
        <h1 class="t-title-large top-bar__title clamp-1">{category?.title}</h1>
      </header>
      {!category ? (
        <EmptyState title="Không tìm thấy chủ đề này" message="Bác bấm nút quay lại để chọn chủ đề khác nhé." />
      ) : tracks.length === 0 ? (
        <EmptyState title="Chủ đề này chưa có bài" message="Danh mục sẽ được bổ sung trong lần cập nhật tới." />
      ) : (
        <div class="screen-scroll">
          <div class="screen-content">
            {sharedTrack && sharedIndex >= 0 && (
              <>
                <SharedTrackCard track={sharedTrack} onPlay={() => playAndOpen(tracks, sharedIndex)} />
                <InAppNotice why="kinh có thể tắt khi tắt màn hình. Mở bằng trình duyệt thì nghe được cả lúc tắt màn hình." />
              </>
            )}
            <CategoryHeader
              category={category}
              trackCount={tracks.length}
              totalSec={tracks.reduce((sum, track) => sum + (track.durationSec ?? 0), 0)}
              onPlayAll={() => playAndOpen(tracks, 0)}
            />
            {tracks.map((track, i) => (
              <TrackRow key={track.id} track={track} onClick={() => playAndOpen(tracks, i)} />
            ))}
          </div>
        </div>
      )}
    </>
  );
}

/** Bài người thân gửi qua đường dẫn (#/nghe/<mã bài>, chỉ có ở bản web): mở chủ đề của bài, thẻ bài ở trên cùng. */
export function SharedTrackScreen({ id }: { id: string }) {
  const track = catalogIndex.value?.trackById.get(id);
  if (track) return <CategoryScreen id={track.categoryId} sharedTrack={track} />;
  return (
    <>
      <header class="top-bar">
        <button type="button" class="icon-button pressable" onClick={back} aria-label="Quay lại">
          <Icon name="arrowBack" />
        </button>
        <h1 class="t-title-large top-bar__title clamp-1">Nghe Kinh</h1>
      </header>
      <EmptyState
        title="Không tìm thấy bài này"
        message="Có thể bài đã được đổi tên hay chuyển chỗ. Bác bấm nút quay lại để chọn bài khác nhé."
      />
    </>
  );
}

/** Thẻ bài được gửi: tên bài, người tụng, độ dài, nút to "Nghe bài này" (trình duyệt chỉ cho phát tiếng khi bấm). */
function SharedTrackCard({ track, onPlay }: { track: Track; onPlay: () => void }) {
  const meta = [track.reciter, formatLength(track.durationSec)].filter(Boolean).join(' · ');
  return (
    <section class="shared-card" aria-label="Bài được gửi cho bác">
      <p class="t-label-large shared-card__eyebrow">Bài được gửi cho bác</p>
      <h2 class="t-title-large shared-card__title">{track.title}</h2>
      {meta && <p class="t-body-large shared-card__meta">{meta}</p>}
      <button type="button" class="filled-button pressable shared-card__play" onClick={onPlay}>
        <Icon name="playArrow" />
        Nghe bài này
      </button>
    </section>
  );
}

interface CategoryHeaderProps {
  category: Category;
  trackCount: number;
  totalSec: number;
  onPlayAll: () => void;
}

function CategoryHeader({ category, trackCount, totalSec, onPlayAll }: CategoryHeaderProps) {
  return (
    <div class="category-header" style={{ background: gradient(category.colors) }}>
      <TopicIcon iconKey={category.icon} size={150} class="category-header__watermark" />
      <span class="category-header__circle">
        <TopicIcon iconKey={category.icon} size={40} />
      </span>
      <h2 class="t-headline-small category-header__title">{category.title}</h2>
      {category.subtitle && <p class="t-body-medium category-header__subtitle">{category.subtitle}</p>}
      <p class="t-label-large category-header__count">
        {[`${trackCount} bài`, formatLength(totalSec)].filter(Boolean).join(' · ')}
      </p>
      <button
        type="button"
        class="filled-button pressable category-header__play"
        style={{ color: endColor(category.colors) }}
        onClick={onPlayAll}
      >
        <Icon name="playArrow" />
        Phát tất cả
      </button>
    </div>
  );
}

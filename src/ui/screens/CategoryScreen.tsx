import { useMemo } from 'preact/hooks';
import { playAndOpen } from '../../app/actions';
import { back } from '../../app/nav';
import { catalogIndex } from '../../data/catalog';
import type { Category } from '../../data/model';
import { formatLength } from '../../domain/text';
import { endColor, gradient } from '../colors';
import { EmptyState, TrackRow } from '../components/Rows';
import { Icon, TopicIcon } from '../Icon';
import './Category.css';

/** Một chủ đề (CategoryScreen.kt bên Android): thẻ đầu màu của chủ đề có nút "Phát tất cả", rồi các bài. */
export function CategoryScreen({ id }: { id: string }) {
  const index = catalogIndex.value;
  const category = index?.categoryById.get(id);
  const tracks = useMemo(() => index?.tracksIn(id) ?? [], [index, id]);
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

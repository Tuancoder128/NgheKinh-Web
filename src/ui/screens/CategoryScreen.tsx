import { useId, useMemo, useState } from 'preact/hooks';
import { chantSutra, nextTrackIndex, playAndOpen, playNextAndOpen } from '../../app/actions';
import { back } from '../../app/nav';
import { catalogIndex } from '../../data/catalog';
import type { Category, Track } from '../../data/model';
import { chantOf } from '../../data/sutraPairs';
import { heardSet } from '../../data/userData';
import { isLecture, talkYears } from '../../domain/listening';
import { formatLength } from '../../domain/text';
import { endColor, gradient } from '../colors';
import { InAppNotice } from '../components/InAppNotice';
import { NotFoundScreen } from '../components/NotFoundScreen';
import { EmptyState, TrackRow } from '../components/Rows';
import { Icon, TopicIcon } from '../Icon';
import './Category.css';

/**
 * Một chủ đề (CategoryScreen.kt bên Android): thẻ đầu màu của chủ đề có nút "Phát tất cả", rồi các bài. Bản web có thêm
 * nút "Nghe tiếp" khi bác đã nghe chủ đề này, nút "Tụng kinh này" khi cả chủ đề là một bộ kinh có lời để tụng, và nút
 * chọn năm khi bài nào cũng ghi năm giảng (danh sách pháp thoại hơn 200 bài). Mở từ đường dẫn người thân gửi
 * ([sharedTrack]) thì trên cùng có thẻ bài được gửi.
 */
export function CategoryScreen({ id, sharedTrack = null }: { id: string; sharedTrack?: Track | null }) {
  const index = catalogIndex.value;
  const category = index?.categoryById.get(id);
  const tracks = useMemo(() => index?.tracksIn(id) ?? [], [index, id]);
  const sharedIndex = sharedTrack ? tracks.findIndex((track) => track.id === sharedTrack.id) : -1;
  const years = useMemo(() => talkYears(tracks.map((track) => track.description)), [tracks]);
  const [year, setYear] = useState<number | null>(null);
  const shown = years && year !== null ? tracks.filter((_, i) => years.of[i] === year) : tracks;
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
            <CategoryHeader category={category} tracks={tracks} />
            {years && <YearChips years={years.list} selected={year} count={shown.length} onSelect={setYear} />}
            {shown.map((track, i) => (
              <TrackRow key={track.id} track={track} onClick={() => playAndOpen(shown, i)} />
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
  return track ? <CategoryScreen id={track.categoryId} sharedTrack={track} /> : <NotFoundScreen />;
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

interface YearChipsProps {
  years: readonly number[];
  selected: number | null;
  /** Số bài đang hiện. */
  count: number;
  onSelect: (year: number | null) => void;
}

/** Chọn năm giảng cho danh sách ngắn lại: "Tất cả" hay một năm. */
function YearChips({ years, selected, count, onSelect }: YearChipsProps) {
  const id = useId();
  return (
    <div class="year-chips" role="group" aria-labelledby={id}>
      <p id={id} class="t-title-medium year-chips__label">
        Chọn năm giảng
      </p>
      {[null, ...years].map((year) => (
        <button
          key={year ?? 0}
          type="button"
          class={year === selected ? 'filter-chip filter-chip--selected year-chip pressable' : 'filter-chip year-chip pressable'}
          aria-pressed={year === selected}
          onClick={() => onSelect(year)}
        >
          {year === selected && <Icon name="check" size={18} />}
          {year ?? 'Tất cả'}
        </button>
      ))}
      <p class="t-body-large year-chips__count" role="status">
        {selected === null ? '' : `${count} bài giảng năm ${selected}`}
      </p>
    </div>
  );
}

/** Thẻ đầu chủ đề: đã nghe chủ đề này rồi thì nút to là "Nghe tiếp" kèm tên bài, "Phát từ bài đầu" là nút phụ. */
function CategoryHeader({ category, tracks }: { category: Category; tracks: readonly Track[] }) {
  const next = nextTrackIndex(category.id, tracks);
  const chant = catalogIndex.value ? chantOf(catalogIndex.value, tracks) : null;
  const heardCount = isLecture(category.id) ? tracks.filter((track) => heardSet.value.has(track.id)).length : 0;
  const totalSec = tracks.reduce((sum, track) => sum + (track.durationSec ?? 0), 0);
  return (
    <div class="category-header" style={{ background: gradient(category.colors) }}>
      <TopicIcon iconKey={category.icon} size={150} class="category-header__watermark" />
      <span class="category-header__circle">
        <TopicIcon iconKey={category.icon} size={40} />
      </span>
      <h2 class="t-headline-small category-header__title">{category.title}</h2>
      {category.subtitle && <p class="t-body-medium category-header__subtitle">{category.subtitle}</p>}
      <p class="t-label-large category-header__count">
        {[`${tracks.length} bài`, formatLength(totalSec), heardCount > 0 && `đã nghe ${heardCount} bài`]
          .filter(Boolean)
          .join(' · ')}
      </p>
      <button
        type="button"
        class={next === null ? 'filled-button pressable category-header__play' : 'filled-button pressable category-header__play category-header__play--next'}
        style={{ color: endColor(category.colors) }}
        onClick={() => (next === null ? playAndOpen(tracks, 0) : playNextAndOpen(tracks, next))}
      >
        <Icon name="playArrow" />
        {next === null ? (
          'Phát tất cả'
        ) : (
          <span class="category-header__next">
            <span class="t-title-large">Nghe tiếp</span>
            <span class="t-body-large">{tracks[next].title}</span>
          </span>
        )}
      </button>
      {next !== null && next > 0 && (
        <button type="button" class="outlined-button pressable category-header__first" onClick={() => playAndOpen(tracks, 0)}>
          Phát từ bài đầu
        </button>
      )}
      {chant && (
        <button
          type="button"
          class="outlined-button pressable category-header__first"
          onClick={() => chantSutra(chant.id)}
        >
          <Icon name="autoStories" size={20} />
          Tụng kinh này
        </button>
      )}
    </div>
  );
}

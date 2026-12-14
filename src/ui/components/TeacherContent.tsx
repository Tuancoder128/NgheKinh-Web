import { openCategory, openVideos } from '../../app/actions';
import { catalogIndex, categoryCount, type TeacherItem } from '../../data/catalog';
import type { Category } from '../../data/model';
import { PlaylistRow } from './Cards';
import { CategoryCard } from './Rows';

/** Nhãn nhỏ phía trên một hàng thẻ. */
export function RowCaption({ text }: { text: string }) {
  return <p class="t-label-large row-caption">{text}</p>;
}

/** Hàng thẻ chủ đề cuộn ngang: chủ đề gồm bài nghe mở danh sách bài, chủ đề gồm video mở màn xem video. */
export function CategoryRow({ categories }: { categories: readonly Category[] }) {
  const index = catalogIndex.value;
  if (!index) return null;
  return (
    <div class="h-scroll">
      {categories.map((category) => (
        <CategoryCard
          key={category.id}
          category={category}
          trackCount={categoryCount(index, category)}
          onClick={() => openCategory(category)}
        />
      ))}
    </div>
  );
}

/** Bài giảng của một vị thầy: hàng audio rồi các hàng video (TeacherContent.kt bên Android). Dùng ở chuyên đề và tiểu sử. */
export function TeacherContent({ item }: { item: TeacherItem }) {
  return (
    <div class="teacher-content">
      {item.categories.length > 0 && (
        <>
          <RowCaption text="Nghe audio" />
          <CategoryRow categories={item.categories} />
        </>
      )}
      {item.videoRows.map((row, i) => (
        <div key={row.channelName ?? `curated-${i}`}>
          <RowCaption text={row.channelName ? `Video kênh ${row.channelName}` : 'Video tuyển chọn từ nhiều kênh'} />
          <PlaylistRow playlists={row.playlists} onOpen={openVideos} />
        </div>
      ))}
    </div>
  );
}

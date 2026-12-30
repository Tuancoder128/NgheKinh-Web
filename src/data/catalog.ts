import { computed, signal } from '@preact/signals';
import {
  normalizeCatalog,
  type Biography,
  type Catalog,
  type Category,
  type Chant,
  type Prayer,
  type Source,
  type Spotlight,
  type Teacher,
  type Track,
  type YouTubePlaylist,
} from './model';
import tungKinh from './tungKinh.json';
import vanCung from './vanCung.json';
import vanKhan from './vanKhan.json';

/** Danh mục kèm bảng tra theo mã, dựng một lần sau khi đọc. */
export interface CatalogIndex {
  readonly catalog: Catalog;
  readonly trackById: ReadonlyMap<string, Track>;
  readonly categoryById: ReadonlyMap<string, Category>;
  readonly sourceById: ReadonlyMap<string, Source>;
  readonly chantById: ReadonlyMap<string, Chant>;
  readonly prayerById: ReadonlyMap<string, Prayer>;
  readonly spotlightById: ReadonlyMap<string, Spotlight>;
  readonly teacherById: ReadonlyMap<string, Teacher>;
  tracksIn(categoryId: string): Track[];
  /**
   * Playlist YouTube theo mã (của một kênh, playlist tự chọn của một vị thầy, chủ đề gồm video tự chọn, hay video nổi
   * bật ở Trang chủ), kèm tên kênh hay tên vị thầy (Catalog.youtubePlaylist bên Android).
   */
  youtubePlaylist(id: string): { readonly ownerName: string; readonly playlist: YouTubePlaylist } | null;
  /** Tiểu sử theo mã, kèm chuyên đề chứa nó và thứ tự trong chuyên đề (0, 1, 2…). */
  biography(id: string): { readonly spotlight: Spotlight; readonly person: Biography; readonly index: number } | null;
  /** Bài tụng thành bài riêng (kinh, văn cúng): lời gắn với audio thì thuộc về bài audio đó. */
  readonly standaloneChants: readonly Chant[];
}

function indexCatalog(catalog: Catalog): CatalogIndex {
  const byId = <T extends { id: string }>(items: readonly T[]) => new Map(items.map((item) => [item.id, item]));
  return {
    catalog,
    trackById: byId(catalog.tracks),
    categoryById: byId(catalog.categories),
    sourceById: byId(catalog.sources),
    chantById: byId(catalog.chants),
    prayerById: byId(catalog.prayers),
    spotlightById: byId(catalog.spotlights),
    teacherById: byId(catalog.teachers),
    tracksIn: (categoryId) => catalog.tracks.filter((track) => track.categoryId === categoryId),
    youtubePlaylist: (id) => findPlaylist(catalog, id),
    biography: (id) => {
      for (const spotlight of catalog.spotlights) {
        const index = spotlight.people.findIndex((person) => person.id === id);
        if (index >= 0) return { spotlight, person: spotlight.people[index], index };
      }
      return null;
    },
    standaloneChants: catalog.chants.filter((chant) => chant.trackIds.length === 0),
  };
}

function findPlaylist(catalog: Catalog, id: string): { ownerName: string; playlist: YouTubePlaylist } | null {
  for (const channel of catalog.youtubeChannels) {
    const playlist = channel.playlists.find((item) => item.id === id);
    if (playlist) return { ownerName: channel.name, playlist };
  }
  for (const teacher of catalog.teachers) {
    const playlist = teacher.playlists.find((item) => item.id === id);
    if (playlist) return { ownerName: teacher.name, playlist };
  }
  const category = catalog.categories.find((item) => item.id === id && item.videos.length > 0);
  if (category) {
    // Ghi nguồn bằng tên kênh đăng video.
    return {
      ownerName: category.videos.find((video) => video.channel)?.channel ?? category.title,
      playlist: { id: category.id, title: category.title, videoCount: null, thumbnailUrl: null, videos: category.videos },
    };
  }
  const highlight = catalog.highlights.find((item) => item.id === id);
  if (highlight) {
    return {
      ownerName: highlight.video.channel ?? highlight.title,
      playlist: { id: highlight.id, title: highlight.title, videoCount: null, thumbnailUrl: null, videos: [highlight.video] },
    };
  }
  return null;
}

/** Một hàng video trong mục của vị thầy: playlist của một kênh ([channelName]), hoặc playlist tự chọn (null). */
export interface VideoRowItem {
  readonly channelName: string | null;
  readonly playlists: readonly YouTubePlaylist[];
}

/** Bài giảng của một vị thầy (TeacherItems.kt bên Android): hàng các mục audio, rồi các hàng video. */
export interface TeacherItem {
  readonly teacher: Teacher;
  readonly categories: readonly Category[];
  readonly videoRows: readonly VideoRowItem[];
}

export function teacherItem(index: CatalogIndex, teacher: Teacher): TeacherItem {
  const curated: VideoRowItem[] = teacher.playlists.length > 0 ? [{ channelName: null, playlists: teacher.playlists }] : [];
  const channels = teacher.youtubeChannelIds
    .map((id) => index.catalog.youtubeChannels.find((channel) => channel.id === id))
    .filter((channel) => channel !== undefined)
    .map((channel) => ({ channelName: channel.name, playlists: channel.playlists }));
  return {
    teacher,
    categories: teacher.categoryIds.map((id) => index.categoryById.get(id)).filter((category) => category !== undefined),
    videoRows: [...curated, ...channels],
  };
}

/** Số bài trên thẻ chủ đề: số bài audio, hay số video với chủ đề gồm video tự chọn. */
export function categoryCount(index: CatalogIndex, category: Category): number {
  return category.videos.length > 0 ? category.videos.length : index.tracksIn(category.id).length;
}

/** null khi chưa đọc xong; lúc đó trang hiện màn chờ. */
export const catalogIndex = signal<CatalogIndex | null>(null);

/** Lỗi đọc danh mục lần đầu (chưa có bản lưu sẵn mà lại mất mạng). */
export const catalogError = signal<string | null>(null);

export const catalog = computed(() => catalogIndex.value?.catalog ?? null);

/**
 * Thêm các bài chỉ có ở bản web vào danh mục [raw]: bài tụng kinh (tungKinh.json) rồi văn cúng (vanCung.json), và văn
 * khấn (vanKhan.json). Danh mục chép từ bản Android nên không ghi thẳng vào đó được: lần `npm run sync-android` sau là
 * mất.
 */
function withWebOnly(raw: Record<string, unknown>): Record<string, unknown> {
  const listed = (key: 'sources' | 'chants' | 'prayers') => (Array.isArray(raw[key]) ? raw[key] : []);
  return {
    ...raw,
    sources: [...listed('sources'), ...vanCung.sources],
    chants: [...listed('chants'), ...tungKinh.chants, ...vanCung.chants],
    prayers: [...listed('prayers'), ...vanKhan.prayers],
  };
}

/**
 * Đọc danh mục đi kèm trang (public/data/catalog.json). Bản web cập nhật danh mục cùng lúc với trang, nên không cần
 * tải danh mục riêng như CATALOG_URL bên Android; service worker giữ bản đã tải để mở được khi không có mạng.
 */
export async function loadCatalog(): Promise<void> {
  try {
    const response = await fetch('./data/catalog.json', { cache: 'no-cache' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    catalogIndex.value = indexCatalog(normalizeCatalog(withWebOnly(await response.json())));
    catalogError.value = null;
  } catch (error) {
    console.error('Không đọc được danh mục', error);
    catalogError.value = navigator.onLine
      ? 'Chưa mở được danh mục kinh. Bác tải lại trang giúp nhé.'
      : 'Điện thoại đang không có mạng nên chưa mở được danh mục kinh. Bác bật Wi-Fi hoặc 4G rồi tải lại trang nhé.';
  }
}

/** Lời một bài tụng: viết thẳng trong danh mục, hoặc đọc từ file đi kèm trang; null khi không đọc được. */
export async function chantText(chant: Chant): Promise<string | null> {
  if (chant.text) return chant.text;
  if (!chant.textAsset) return null;
  try {
    const response = await fetch(`./data/${chant.textAsset}`);
    return response.ok ? await response.text() : null;
  } catch {
    return null;
  }
}

/** Dòng dưới tên bài khi đang phát: người tụng, không có thì tên nguồn (như MediaItems.kt bên Android). */
export function trackSubtitle(track: Track): string {
  return track.reciter ?? catalogIndex.value?.sourceById.get(track.sourceId)?.name ?? '';
}

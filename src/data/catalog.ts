import { computed, signal } from '@preact/signals';
import { normalizeCatalog, type Catalog, type Category, type Chant, type Prayer, type Source, type Track } from './model';

/** Danh mục kèm bảng tra theo mã, dựng một lần sau khi đọc. */
export interface CatalogIndex {
  readonly catalog: Catalog;
  readonly trackById: ReadonlyMap<string, Track>;
  readonly categoryById: ReadonlyMap<string, Category>;
  readonly sourceById: ReadonlyMap<string, Source>;
  readonly chantById: ReadonlyMap<string, Chant>;
  readonly prayerById: ReadonlyMap<string, Prayer>;
  tracksIn(categoryId: string): Track[];
  /** Bài tụng thành bài riêng: lời gắn với audio thì thuộc về bài audio đó. */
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
    tracksIn: (categoryId) => catalog.tracks.filter((track) => track.categoryId === categoryId),
    standaloneChants: catalog.chants.filter((chant) => chant.trackIds.length === 0),
  };
}

/** null khi chưa đọc xong; lúc đó trang hiện màn chờ. */
export const catalogIndex = signal<CatalogIndex | null>(null);

/** Lỗi đọc danh mục lần đầu (chưa có bản lưu sẵn mà lại mất mạng). */
export const catalogError = signal<string | null>(null);

export const catalog = computed(() => catalogIndex.value?.catalog ?? null);

/**
 * Đọc danh mục đi kèm trang (public/data/catalog.json). Bản web cập nhật danh mục cùng lúc với trang, nên không cần
 * tải danh mục riêng như CATALOG_URL bên Android; service worker giữ bản đã tải để mở được khi không có mạng.
 */
export async function loadCatalog(): Promise<void> {
  try {
    const response = await fetch('./data/catalog.json', { cache: 'no-cache' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    catalogIndex.value = indexCatalog(normalizeCatalog(await response.json()));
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

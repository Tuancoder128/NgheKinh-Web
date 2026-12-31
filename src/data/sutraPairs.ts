import type { CatalogIndex } from './catalog';
import type { Chant, Track } from './model';

/**
 * Bài tụng theo lời và các bài nghe của cùng một bộ kinh (chỉ có ở bản web, người dùng duyệt 31/12/2026): đang tụng thì
 * bấm "Nghe kinh này", đang nghe thì bấm "Tụng kinh này". Lời dịch của bài tụng có khi khác lời đọc, nên trang không
 * hứa là chữ chạy khớp tiếng.
 *
 * Không ghi vào danh mục: catalog.json chép từ bản Android nên lần chép sau là mất, còn trackIds của bài tụng ở đó là
 * lời chạy theo đúng một bài audio, bài có trackIds thì không hiện ở mục Tụng kinh.
 */
const PAIRS: readonly { readonly chant: string; readonly tracks: readonly string[] }[] = [
  {
    chant: 'kinh-dia-tang',
    tracks: ['dia-tang-1', 'dia-tang-2', 'dia-tang-3', 'dia-tang-4', 'dia-tang-5', 'dia-tang-6'],
  },
  { chant: 'kinh-a-di-da', tracks: ['tq-tung-a-di-da'] },
  { chant: 'kinh-duoc-su', tracks: ['tq-tung-duoc-su'] },
];

/** Các bài nghe cùng bộ kinh với bài tụng [chantId], theo thứ tự nghe; rỗng khi không có. */
export function recordingsOf(index: CatalogIndex, chantId: string): readonly Track[] {
  const ids = PAIRS.find((pair) => pair.chant === chantId)?.tracks ?? [];
  return ids.flatMap((id) => index.trackById.get(id) ?? []);
}

/** Bài tụng cùng bộ kinh với mọi bài nghe trong [tracks]; null khi không có, hay khi [tracks] gồm nhiều bộ kinh. */
export function chantOf(index: CatalogIndex, tracks: readonly Track[]): Chant | null {
  const pair = PAIRS.find((it) => tracks.length > 0 && tracks.every((track) => it.tracks.includes(track.id)));
  return (pair && index.chantById.get(pair.chant)) ?? null;
}

// Nghe hết bài này sang bài kế (chỉ có ở bản web): chủ đề nào là bài tụng, chủ đề nào là bài giảng, và nút "Nghe tiếp" ở
// đầu danh sách mở bài nào.

/**
 * Loại của một danh sách bài nghe:
 * - separate: mỗi bài là một kinh tụng riêng, bác nghe đi nghe lại hằng ngày;
 * - parts: các phần nối nhau của một bộ kinh tụng;
 * - lectures: bài giảng, pháp thoại, thường nghe một lần rồi sang bài kế.
 */
export type ListKind = 'separate' | 'parts' | 'lectures';

/**
 * Các chủ đề gồm bài tụng, theo mã chủ đề. Ghi ở đây chứ không ghi trong danh mục: danh mục chép từ bản Android nên lần
 * chép sau là mất. Danh mục có thêm chủ đề bài tụng thì thêm vào đây, không thì trang coi là bài giảng.
 */
const CHANTED = new Map<string, ListKind>([
  ['tri-quang-tung-kinh', 'separate'],
  ['dia-tang', 'parts'],
]);

export const listKind = (categoryId: string): ListKind => CHANTED.get(categoryId) ?? 'lectures';

export const isLecture = (categoryId: string): boolean => listKind(categoryId) === 'lectures';

/** Những gì bác đã nghe, để tìm bài nghe tiếp. */
export interface ListeningState {
  /** Bài đang ở thanh phát nhỏ mà danh sách chưa phát hết; null khi không có. */
  readonly current: string | null;
  /** Bài mở gần đây, mới nhất trước. */
  readonly recents: readonly string[];
  /** Chỗ nghe dở, bài nghe gần nhất trước. */
  readonly positions: ReadonlyMap<string, number>;
  /** Bài đã nghe hết, mới nhất trước. */
  readonly heard: readonly string[];
}

/**
 * Bài nên nghe tiếp trong danh sách [ids]: bài đang ở thanh phát nhỏ; không có thì theo bài bác nghe gần nhất: đang dở
 * thì chính bài đó, đã hết thì bài kế. Bài giảng thì bỏ qua những bài đã nghe, tới cuối danh sách thì quay lại những bài
 * còn sót; nghe hết cả rồi thì cứ theo thứ tự. null khi chưa nghe bài nào, hay không còn bài kế.
 */
export function nextTrackId(ids: readonly string[], kind: ListKind, state: ListeningState): string | null {
  const inList = new Set(ids);
  if (state.current && inList.has(state.current)) return state.current;
  const { positions } = state;
  const heard = new Set(kind === 'separate' ? [] : state.heard);
  const latest = [...state.recents, ...positions.keys(), ...heard].find(
    (id) => inList.has(id) && (positions.has(id) || heard.has(id)),
  );
  if (latest === undefined) return null;
  if (positions.has(latest)) return latest;
  const at = ids.indexOf(latest);
  const following = ids[at + 1] ?? null;
  if (kind === 'parts') return following;
  return [...ids.slice(at + 1), ...ids.slice(0, at)].find((id) => !heard.has(id)) ?? following;
}

/** Năm giảng, theo lời giới thiệu của bài: "Giảng ngày 26/07/2015 · MS 275", "Năm 2014 · MS 173"; null khi không ghi. */
export function talkYear(description: string | null): number | null {
  const year = description?.match(/\b(?:19|20)\d{2}\b/)?.[0];
  return year ? Number(year) : null;
}

export interface TalkYears {
  /** Năm giảng của từng bài, theo thứ tự danh sách. */
  readonly of: readonly number[];
  /** Các năm, từ cũ tới mới. */
  readonly list: readonly number[];
}

/** Năm giảng của cả danh sách; null khi có bài không ghi năm (chọn năm thì bài đó biến mất), hay chỉ có một năm. */
export function talkYears(descriptions: readonly (string | null)[]): TalkYears | null {
  const of = descriptions.map(talkYear).filter((year) => year !== null);
  const list = [...new Set(of)].sort((a, b) => a - b);
  return of.length === descriptions.length && list.length > 1 ? { of, list } : null;
}

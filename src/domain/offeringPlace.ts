// Nơi đang cúng, đọc trong các bài văn cúng (chỉ có ở bản web). Có khi bác cúng ở nhà, khi ở chùa, khi ra bờ sông, nên
// bác cho biết mỗi lần mở bài; không lấy nơi ở trong Cài đặt, trừ khi bác chọn "Tại nhà".

/** Nơi cúng là nhà bác: trong bài đọc "tư gia" và nơi ở ghi trong Cài đặt. */
export const AT_HOME = 'nhà';

const SAME_RITE_MS = 6 * 60 * 60 * 1000;

/**
 * Nơi cúng bác cho biết lúc [at] thì lúc [now] còn dùng được, vì vẫn là buổi cúng đó; lâu hơn thì phải hỏi lại. Không
 * tính theo ngày: có buổi cúng qua nửa đêm, như đêm giao thừa.
 */
export function isSameRite(at: number, now: number): boolean {
  return Math.abs(now - at) < SAME_RITE_MS;
}

/** Bác nói cả câu, như "tôi đang ở bờ sông Hàn", "hôm nay con cúng tại…": phần trước tên nơi cúng. */
const LEAD = new RegExp(
  '^(?:(?:dạ|vâng|à|ừ)\\s+)?(?:hôm nay\\s+)?(?:(?:chúng\\s+)?(?:tôi|con|cháu|em|mình|bác)\\s+)?' +
    '(?:(?:hiện đang|hiện|đang)\\s+)?(?:(?:cúng|làm lễ|phóng sinh|tụng|đứng|ngồi)\\s+)?(?:ở|tại)\\s+',
  'iu',
);

/** Dấu câu và chữ "ạ" ở cuối: "ở nhà ạ." Đừng bỏ cả "nhé", "nha": có xã Mường Nhé, xã Phong Nha. */
const TAIL = /(?:[\s.,!?;:]+ạ)?[\s.,!?;:]*$/u;

/** Chỉ nói "nhà", "nhà tôi", "tư gia", không kèm tên nơi nào ("nhà văn hoá thôn Đông" thì không phải). */
const HOME = /^(?:nhà(?:\s+(?:riêng|tôi|con|cháu|em|mình|bác|chúng con|chúng tôi))?|(?:tư )?gia)$/iu;

/**
 * Chữ đầu viết hoa chỉ vì đứng đầu câu: "Bờ sông Hàn", "Thôn 3"; tên riêng như "Bến Tre" thì chữ sau cũng viết hoa, trừ
 * vài thành phố nước ngoài: "Frankfurt am Main", "Rio de Janeiro".
 */
const SENTENCE_CASE = /^(?:Chùa(?=\s)|\p{Lu}\p{Ll}*(?=\s(?!(?:am|de)\s)[\p{Ll}\d]))/u;

/**
 * Nơi cúng cho gọn, để đọc ngay sau chữ "tại": bỏ lời dẫn ("tôi đang ở…"), chữ "ạ", dấu câu ở cuối; ở nhà thì là
 * [AT_HOME]. Rỗng khi bác chưa cho biết.
 */
export function tidyPlace(text: string): string {
  const place = text
    .normalize('NFC')
    .trim()
    .replace(/\s+/gu, ' ')
    .replace(TAIL, '')
    .replace(LEAD, '');
  if (HOME.test(place)) return AT_HOME;
  return place.replace(SENTENCE_CASE, (word) => word.charAt(0).toLocaleLowerCase('vi') + word.slice(1));
}

/** Nơi cúng để hiện trên nút, trong bảng; rỗng khi bác chưa cho biết. */
export function placeLabel(place: string): string {
  return place === AT_HOME ? 'tại nhà' : place;
}

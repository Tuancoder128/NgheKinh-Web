const COMBINING_MARKS = /\p{Mn}+/gu;
const LOWERCASE = /\p{Ll}/u;
const LETTER = /\p{L}/u;

/** Chữ có dấu đã bỏ dấu, viết thường; nhớ kết quả từng ký tự cho nhanh. */
const foldedChars = new Map<string, string>();

/** Bỏ dấu tiếng Việt để tìm kiếm: "Kinh A Di Đà" -> "kinh a di da". */
export function foldVietnamese(text: string): string {
  let folded = '';
  for (const ch of text) {
    if (ch.charCodeAt(0) < 0x80) {
      folded += ch.toLowerCase();
      continue;
    }
    let value = foldedChars.get(ch);
    if (value === undefined) {
      value = ch === 'đ' || ch === 'Đ' || ch === 'Ð' ? 'd' : ch.normalize('NFD').replace(COMBINING_MARKS, '').toLowerCase();
      foldedChars.set(ch, value);
    }
    folded += value;
  }
  return folded;
}

/**
 * Tiêu đề viết hoa toàn bộ như trong sách đổi thành viết hoa chữ đầu mỗi tiếng cho dễ đọc: "CHƯƠNG THỨ NHẤT · QUY Y
 * TAM BẢO" -> "Chương Thứ Nhất · Quy Y Tam Bảo". Phần nào (ngăn bằng " · ") đã có chữ thường thì giữ nguyên; ghi chú
 * chữ thường trong ngoặc ở cuối thì không kể: "PHỤC NGUYỆN 1 (tùy chọn)" -> "Phục Nguyện 1 (tùy chọn)".
 */
export function readableTitle(text: string): string {
  return text
    .split(' · ')
    .map((part) => {
      const last = part.match(/\s*\([^()]*\)$/)?.[0] ?? '';
      const note = LOWERCASE.test(last) ? last : '';
      const name = part.slice(0, part.length - note.length);
      if (LOWERCASE.test(name)) return part;
      let result = '';
      let startOfWord = true;
      for (const ch of name) {
        result += startOfWord ? ch.toUpperCase() : ch.toLowerCase();
        startOfWord = !LETTER.test(ch);
      }
      return result + note;
    })
    .join(' · ');
}

/** Viết hoa chữ đầu: "còn khoảng 5 phút" -> "Còn khoảng 5 phút". */
export function capitalized(text: string): string {
  return text.charAt(0).toLocaleUpperCase('vi') + text.slice(1);
}

/** Chỗ ngăn người này với người kia khi ô họ tên ghi mấy người: "và", "cùng", dấu phẩy, gạch ngang có dấu cách… */
const NEXT_PERSON = /[,;/&+()]|\s[-–]\s|\s(?:và|cùng|với)(?=\s|$)/iu;

/**
 * Tên để gọi bác trong thông báo nhắc tụng: chữ cuối của họ tên ("Nguyễn Văn An" -> "An", gọi là "bác An"). Ghi mấy
 * người ("Nguyễn Văn An và gia đình") thì gọi người đầu. Chưa có họ tên thì gọi bằng pháp danh ("Diệu Hiền"); chưa có
 * cả hai thì rỗng.
 */
export function callName(fullName: string, dharmaName: string): string {
  const wordsOf = (text: string): readonly string[] =>
    text
      .normalize('NFC')
      .split(NEXT_PERSON)
      .map((person) => person.match(/\p{L}+/gu) ?? [])
      .find((words) => words.length > 0) ?? [];
  const name = wordsOf(fullName).slice(-1);
  return (name.length > 0 ? name : wordsOf(dharmaName))
    .map((word) => capitalized(word.toLocaleLowerCase('vi')))
    .join(' ');
}

/** 0.423 -> "42%". */
export function percentLabel(fraction: number): string {
  return `${Math.round(Math.min(1, Math.max(0, fraction)) * 100)}%`;
}

/** "#C58A4E" hay "#FFC58A4E" (ARGB như bên Android) -> màu CSS; sai định dạng thì trả về [fallback]. */
export function parseHexColor(hex: string | null | undefined, fallback: string): string {
  const digits = hex?.replace(/^#/, '');
  if (!digits || !/^[0-9a-fA-F]+$/.test(digits)) return fallback;
  if (digits.length === 6) return `#${digits}`;
  if (digits.length === 8) return `#${digits.slice(2)}${digits.slice(0, 2)}`;
  return fallback;
}

/** 125_000 -> "2:05", 3_725_000 -> "1:02:05". */
export function formatClock(ms: number): string {
  const totalSec = Math.floor(Math.max(0, ms) / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  const two = (value: number) => String(value).padStart(2, '0');
  return h > 0 ? `${h}:${two(m)}:${two(s)}` : `${m}:${two(s)}`;
}

/** 2801 giây -> "47 phút", 10807 -> "3 giờ 0 phút"; số luôn đi cùng chữ sau nó, không ngắt làm hai hàng. */
export function formatLength(sec: number | null | undefined): string | null {
  if (sec == null || sec <= 0) return null;
  const h = Math.floor(sec / 3600);
  const m = Math.floor(((sec % 3600) + 30) / 60);
  if (h > 0) return `${h}\u00a0giờ ${m}\u00a0phút`;
  if (m > 0) return `${m}\u00a0phút`;
  return `${sec}\u00a0giây`;
}

/** Số MB, làm tròn (chưa tới 1 MB thì ghi 1). */
export const megabytes = (bytes: number): number => Math.max(1, Math.round(bytes / (1024 * 1024)));

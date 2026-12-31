import { foldVietnamese } from './text';

// Tên bác hay gọi mà danh mục không ghi (chỉ có ở bản web, người dùng duyệt 29/12/2026): gõ "Quán Thế Âm" thì ra Chú
// Đại Bi, gõ "thần chú vãng sanh" thì ra đúng mục đó trong Kinh A Di Đà. Dùng ở search.ts.
//
// Chỉ ghi tên của chính bài, chính mục, hay của vị được niệm trong bài. Việc cầu ("cầu siêu"), bài trang chưa có ("phổ
// môn") thì đừng ghi: bác mở ra lại không thấy điều mình tìm.

/** Tên khác của bài tụng, và mã bài; nhiều bài thì bài nên mở nhất đứng trước. */
export const CHANT_NAMES: readonly { readonly names: readonly string[]; readonly chants: readonly string[] }[] = [
  { names: ['quan thế âm', 'quán thế âm', 'quan âm', 'quán âm', 'phật bà'], chants: ['chu-dai-bi', 'kinh-cuu-kho'] },
  { names: ['đại bi', 'thiên thủ thiên nhãn'], chants: ['chu-dai-bi'] },
  { names: ['cứu khổ', 'bạch y'], chants: ['kinh-cuu-kho'] },
  { names: ['địa tạng'], chants: ['kinh-dia-tang'] },
  { names: ['a di đà', 'tiểu bản a di đà', 'tiểu bổn a di đà'], chants: ['kinh-a-di-da'] },
  { names: ['dược sư'], chants: ['kinh-duoc-su'] },
  { names: ['thất phật dược sư', 'bảy vị phật dược sư', 'bảy đức phật dược sư'], chants: ['danh-hieu-duoc-su'] },
  { names: ['lương hoàng', 'đại sám lương hoàng', 'từ bi đạo tràng'], chants: ['luong-hoang-sam'] },
  { names: ['mông sơn', 'cúng chúng sinh', 'cúng chúng sanh'], chants: ['nghi-thuc-cung-thi-thuc'] },
];

/**
 * Mục nằm giữa một bài tụng mà bác hay tìm riêng.
 *
 * @param title tên hiện ở kết quả tìm
 * @param note nói thêm cho đúng với lời có trong bài
 * @param chant mã bài
 * @param section tên mục đúng như ở Mục lục của bài, để mở tới đó (ChantScreen.tsx); đổi lời bài thì xem lại
 */
export const SECTION_NAMES: readonly {
  readonly names: readonly string[];
  readonly title: string;
  readonly note?: string;
  readonly chant: string;
  readonly section: string;
}[] = [
  {
    names: ['vãng sanh', 'vãng sinh', 'bạt nhất thiết nghiệp chướng', 'bạt trừ nhất thiết nghiệp chướng'],
    title: 'Thần chú Vãng Sanh',
    chant: 'kinh-a-di-da',
    section: 'Bạt Trừ Nhất Thiết Nghiệp Chướng · Đắc Sanh Tịnh Độ Đà-La-Ni',
  },
  {
    names: ['bát nhã', 'tâm kinh', 'ma ha bát nhã'],
    title: 'Bát Nhã Tâm Kinh',
    note: 'âm Hán Việt',
    chant: 'kinh-duoc-su',
    section: 'Ma Ha Bát Nhã Ba La Mật Đa Tâm Kinh',
  },
  {
    names: ['bát nhã', 'tâm kinh', 'ma ha bát nhã', 'tinh hoa trí tuệ'],
    title: 'Kinh Tinh Hoa Trí Tuệ',
    note: 'Bát Nhã Tâm Kinh lời Việt',
    chant: 'kinh-a-di-da',
    section: '7. Kinh Tinh Hoa Trí Tuệ',
  },
  {
    names: ['chú dược sư'],
    title: 'Thần chú Dược Sư',
    chant: 'kinh-duoc-su',
    section: 'Dược Sư Quán Đảnh Chơn Ngôn',
  },
  {
    names: ['lăng nghiêm', 'thủ lăng nghiêm', 'đại phật đỉnh', 'đại phật đảnh'],
    title: 'Chú Lăng Nghiêm',
    note: 'chỉ có câu tâm chú',
    chant: 'kinh-cuu-kho',
    section: 'Đại Phật Đỉnh Thủ Lăng Nghiêm Chú',
  },
  {
    names: ['lục tự đại minh', 'án ma ni', 'úm ma ni', 'om ma ni', 'om mani', 'ma ni bát'],
    title: 'Lục Tự Đại Minh Chân Ngôn',
    note: 'Án ma ni bát minh hồng',
    chant: 'kinh-cuu-kho',
    section: 'Lục Tự Đại Minh Chân Ngôn',
  },
  {
    names: ['mười hai lời nguyện', '12 lời nguyện', 'mười hai nguyện', '12 nguyện'],
    title: 'Mười hai lời nguyện Quán Thế Âm',
    chant: 'chu-dai-bi',
    section: '8. Mười Hai Lời Nguyện',
  },
  {
    names: ['mười hai lời nguyện', '12 lời nguyện', 'mười hai nguyện', '12 nguyện', 'thập nhị nguyện'],
    title: 'Thập nhị nguyện Quán Âm',
    chant: 'kinh-cuu-kho',
    section: 'Thập Nhị Nguyện',
  },
  {
    names: ['cực lạc', 'thế giới cực lạc', 'tây phương cực lạc'],
    title: 'Thế Giới Cực Lạc',
    chant: 'kinh-a-di-da',
    section: '2. Thế Giới Cực Lạc',
  },
  { names: ['sám di đà'], title: 'Sám Di Đà', chant: 'kinh-a-di-da', section: '10-A. Sám Di-Đà' },
  { names: ['sám niệm phật'], title: 'Sám Niệm Phật', chant: 'kinh-a-di-da', section: '10-B. Sám Niệm Phật' },
  { names: ['sám nhất tâm'], title: 'Sám Nhất Tâm', chant: 'kinh-a-di-da', section: '10-C. Sám Nhất Tâm' },
  { names: ['sám tống táng'], title: 'Sám Tống Táng', chant: 'kinh-a-di-da', section: '10-E. Sám Tống Táng' },
];

/** Tìm chỗ tính lễ 49 ngày, 100 ngày, giỗ đầu cho người mới mất. */
export const RITE_NAMES = [
  '49',
  'bốn mươi chín ngày',
  'bốn chín ngày',
  '100 ngày',
  'một trăm ngày',
  'trăm ngày',
  'chung thất',
  'cúng thất',
  'tốt khốc',
  'giỗ đầu',
  'mới mất',
  'người mới mất',
];

/** Tìm chỗ ghi, xem ngày giỗ trong nhà. */
export const MEMORIAL_NAMES = ['giỗ', 'đám giỗ', 'ngày mất'];

/**
 * Tìm tờ lịch âm dương. Không ghi "xem ngày": người ta hay nói vậy khi xem ngày tốt xấu, trang không có. Chữ "lịch"
 * đứng một mình thì xét riêng ở [asksForCalendar]: "lịch sử Đức Phật" không phải tìm lịch.
 */
const CALENDAR_NAMES = [
  'lịch âm',
  'âm lịch',
  'lịch dương',
  'dương lịch',
  'lịch vạn niên',
  'lịch ta',
  'lịch tháng',
  'lịch năm',
  'lịch hôm nay',
  'lịch hằng ngày',
  'lịch hàng ngày',
  'lịch treo tường',
  'lịch tết',
  'xem lịch',
  'tờ lịch',
  'ngày âm',
  'xem ngày âm',
  'đổi ngày âm',
  'đổi ngày dương',
  'đổi lịch',
  'hôm nay ngày',
  'hôm nay là ngày',
  'hôm nay mùng',
];

/** Chữ hay gõ trước tên bài: "bài thần chú…", "nam mô đức…", "cách tính…". */
const LEADING = (
  'kinh bài thần chú tụng trì đọc nghe niệm nam mô đức phật bồ tát mẹ hiền bà cúng lễ vía ngày văn khấn cách tính'
).split(' ');
/** Tìm theo tên thì trước tên còn hay có hai chữ này: "cầu siêu 49 ngày". */
const BEFORE_NAME = [...LEADING, 'cầu', 'siêu'];

export const wordsOf = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFC')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);

/** Gõ không dấu thì chữ nào bỏ dấu ra giống vậy cũng được; đã gõ dấu thì phải đúng dấu: "giờ" không phải "giỗ". */
export const same = (typed: string, word: string) => typed === word || typed === foldVietnamese(word);

/**
 * [typed] gọi [name]: đúng tên, có thêm chữ sau tên, hay mới gõ dở. Tên hai chữ trở lên thì phải gõ tới chữ thứ hai:
 * "bát" còn là nhiều bài khác, "bát nh" mới là "bát nhã".
 */
function calls(typed: readonly string[], name: string): boolean {
  const words = name.split(' ');
  if (typed.length < Math.min(words.length, 2)) return false;
  const unfinished = typed.length > 1 && typed.length <= words.length ? typed.length - 1 : -1;
  return words
    .slice(0, typed.length)
    .every(
      (word, i) =>
        same(typed[i], word) ||
        (i === unfinished && (word.startsWith(typed[i]) || foldVietnamese(word).startsWith(typed[i]))),
    );
}

/** [text] gọi một trong [names], kể cả khi có chữ ở [BEFORE_NAME] đứng trước tên. */
export function asksFor(text: string, names: readonly string[]): boolean {
  const typed = wordsOf(text);
  for (let start = 0; start < typed.length; start++) {
    if (names.some((name) => calls(typed.slice(start), name))) return true;
    if (!BEFORE_NAME.some((word) => same(typed[start], word))) return false;
  }
  return false;
}

/** [text] là tìm tờ lịch âm dương, kể cả khi chỉ gõ "lịch". */
export function asksForCalendar(text: string): boolean {
  const typed = wordsOf(text);
  return (typed.length === 1 && same(typed[0], 'lịch')) || asksFor(text, CALENDAR_NAMES);
}

/** Miền Nam nói "sanh", miền Bắc nói "sinh": "phóng sanh" là "phóng sinh". */
const otherSpelling = (word: string) => (word === 'sanh' ? 'sinh' : word === 'sinh' ? 'sanh' : word);

/**
 * Những cách gõ khác của [text], thử lần lượt khi [text] không ra gì: bỏ dần từng chữ [LEADING] ở đầu ("kinh cầu siêu"
 * thành "cầu siêu"), và đổi "sanh", "sinh". Chỉ còn một chữ thì thôi, trừ chữ như "kinh", "chú": "cúng xe" mà tìm "xe"
 * thì ra bài không liên quan.
 */
export function otherWordings(text: string): string[] {
  const typed = wordsOf(text);
  const leads = (word: string) => LEADING.some((leading) => same(word, leading));
  const name = typed.findIndex((word) => !leads(word));
  const starts = typed.slice(0, (name < 0 ? typed.length - 1 : name) + 1).map((_, start) => typed.slice(start));
  return starts
    .filter((words) => words.length > 1 || words.every(leads))
    .flatMap((words) => [words.join(' '), words.map(otherSpelling).join(' ')]);
}

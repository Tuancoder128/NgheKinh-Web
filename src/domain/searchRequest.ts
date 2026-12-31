import { same, wordsOf } from './searchNames';

// Câu bác nói vào micro, hay gõ, như nhờ người khác mở bài: "mở kinh Địa Tạng", "cho tôi nghe kinh Địa Tạng với" (chỉ
// có ở bản web, người dùng duyệt 31/12/2026). Danh mục không có những chữ nhờ đó, nên bỏ chúng ra rồi mới tìm
// (search.ts).

const list = (words: string): readonly string[] => words.split(' ');

/** Việc bác nhờ, đứng trước tên bài. */
const ASKED = list('mở bật tìm kiếm nghe xem coi');
/** Chữ đưa đẩy; chữ đứng sau phải là chữ của câu nhờ, vì "cho", "cần" còn nằm trong tên bài. */
const HELPING = list('cho xin hãy giúp giùm dùm nhờ muốn cần vào');
/**
 * Như trên, mà phải gõ đúng dấu và chữ sau là loại bài: "hộ niệm", "phát nguyện", "phat ba quan am" không phải câu nhờ.
 */
const HELPING_EXACT = list('hộ phát');
/** Bác tự xưng, hay gọi người được nghe: "tôi muốn…", "cho mẹ nghe…". */
const PEOPLE = list('tôi tui bác mẹ má ba bố cha con cháu em mình ông bà cô chú dì cậu anh chị');
/** Loại bài: "giúp bài…", "phát kinh…". */
const KINDS = list('kinh bài chú văn video phim nhạc');
/** Việc bác tự làm, vẫn để lại trong tên cần tìm: "tôi muốn tụng kinh…". */
const PRACTISED = list('tụng đọc niệm trì khấn cúng');
/** Chữ cuối câu nhờ: "mở… lên cho tôi nghe với". */
const CLOSING = list('đi nhé nha với ạ lên giúp giùm dùm hộ nghe xem coi');
/** "Nghe giảng…", "nghe thầy… tụng", "đọc… cho tôi nghe". */
const VOICED = list('giảng tụng đọc nói');
/** Chữ nối trước tên bài: "các bài giảng của…", "nghe giảng về…", "nghe tiếp…". */
const JOINING = list('bài các những mấy của về tiếp lại');
/** Danh mục ghi "HT. Thích Trí Quảng"; bác thì nói "hòa thượng", "thầy". */
const TITLES = ['hòa thượng', 'hoà thượng', 'thượng tọa', 'thượng toạ', 'đại đức', 'sư thầy', 'thầy'].map(list);

/**
 * @param names tên cần tìm sau khi bỏ chữ nhờ, thử lần lượt
 * @param teacher vị thầy bác muốn nghe, như "trí quảng"; null khi không nói
 * @param hears bác bảo "nghe": tìm theo [names], dù cả câu cũng ra được bài nào đó
 * @param listen bác muốn nghe tiếng ("nghe", "bật"): bài kinh nghe đứng đầu kết quả
 */
export interface SearchRequest {
  readonly names: readonly string[];
  readonly teacher: string | null;
  readonly hears: boolean;
  readonly listen: boolean;
}

const isOne = (words: readonly string[], typed: string | undefined) =>
  typed !== undefined && words.some((word) => same(typed, word));

/** Bỏ các chữ nhờ ở đầu câu [typed]: trả về vị trí chữ đầu của tên bài. */
function nameStart(typed: readonly string[]): number {
  const helps = (word: string | undefined) => isOne(HELPING, word) || HELPING_EXACT.includes(word ?? '');
  const inRequest = (word: string | undefined) => helps(word) || isOne(ASKED, word);
  let at = 0;
  for (; at < typed.length; at++) {
    const word = typed[at];
    const next = typed[at + 1];
    if (isOne(ASKED, word)) continue;
    if (helps(word) && (inRequest(next) || isOne(PEOPLE, next) || isOne(KINDS, next))) continue;
    if (isOne(HELPING, word) && isOne(PRACTISED, next)) continue;
    if (isOne(PEOPLE, word) && (inRequest(next) || (at > 0 && helps(typed[at - 1])))) continue;
    if (same(word, 'làm') && isOne(['ơn'], next)) at++;
    else break;
  }
  return at;
}

/**
 * Bỏ các chữ nhờ ở cuối câu, không lùi quá [start]: trả về vị trí ngay sau chữ cuối của tên bài. Chữ cuối câu phải đúng
 * dấu: gõ không dấu thì "di" còn là "a di đà", "nha" còn là "bát nhã".
 */
function nameEnd(typed: readonly string[], start: number): number {
  let end = typed.length;
  while (end - 1 > start) {
    if (CLOSING.includes(typed[end - 1]) && !isOne(['lắng'], typed[end - 2])) {
      end--;
      continue;
    }
    // "… cho tôi", "… giúp ông bà".
    let whom = end;
    while (end - whom < 2 && isOne(PEOPLE, typed[whom - 1])) whom--;
    if (whom === end || whom - 1 <= start || !isOne(list('cho giúp giùm dùm hộ'), typed[whom - 1])) break;
    end = whom - 1;
  }
  return end;
}

/** Tách tên vị thầy khỏi [words]: hai chữ sau "thầy", "hòa thượng Thích"… ("thầy tụng kinh…" thì chưa nói thầy nào). */
function splitTeacher(words: readonly string[]): { rest: readonly string[]; teacher: readonly string[] } {
  for (let at = 0; at < words.length; at++) {
    const title = TITLES.find((it) => it.every((word, i) => words[at + i] !== undefined && same(words[at + i], word)));
    if (!title) continue;
    let name = at + title.length;
    if (isOne(['thích'], words[name])) name++;
    const teacher = words.slice(name, name + 2);
    const named = teacher.length === 2 && !teacher.some((word) => isOne(VOICED, word) || isOne(KINDS, word));
    return { rest: [...words.slice(0, at), ...words.slice(named ? name + 2 : name)], teacher: named ? teacher : [] };
  }
  return { rest: words, teacher: [] };
}

/** Tách tên bài khỏi câu nhờ [text]; null khi không phải câu nhờ, hay khi bỏ xong không còn chữ nào. */
export function asRequest(text: string): SearchRequest | null {
  const typed = wordsOf(text);
  const start = nameStart(typed);
  const end = nameEnd(typed, start);
  const asked = [...typed.slice(0, start), ...typed.slice(end)];
  const { rest, teacher } = splitTeacher(typed.slice(start, end));
  if (asked.length === 0 && teacher.length === 0) return null;
  const hears = asked.includes('nghe');
  const listen = hears || asked.some((word) => word === 'phát' || same(word, 'bật'));
  const joins = (word: string) => isOne(JOINING, word) || ((listen || teacher.length > 0) && isOne(VOICED, word));
  const own = rest.filter((word) => !joins(word));
  const name = rest.slice(rest.indexOf(own[0]), rest.lastIndexOf(own[own.length - 1]) + 1);
  // "Nghe giảng": không còn chữ nào khác thì tìm chính chữ cuối.
  const names = own.length > 0 ? [name, own, teacher] : [teacher.length > 0 ? teacher : rest.slice(-1)];
  // "Kinh Phật" là kinh nói chung: chỉ có văn khấn mới ghi đủ hai chữ.
  if (name.length === 2 && same(name[0], 'kinh') && same(name[1], 'phật')) names.push(['kinh']);
  const wanted = [...new Set(names.map((words) => words.join(' ')))].filter(Boolean);
  if (wanted.length === 0) return null;
  return {
    names: wanted,
    teacher: teacher.join(' ') || null,
    hears,
    listen,
  };
}

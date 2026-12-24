/**
 * Năm sinh từ lời nói (chữ máy nghe được) hay chữ gõ, như "1955", "sinh năm 1955", "55", "năm lăm", "sinh năm năm lăm",
 * "một nghìn chín trăm năm mươi lăm", "một nghìn chín trăm năm lăm" (BirthYear.kt bên Android), "một chín năm mươi" (chỉ
 * có ở bản web). Năm hai chữ số là năm 19xx, trừ khi như vậy thì quá già (thì là 20xx). null khi không ra một năm sinh
 * hợp lý, từ 1900 tới [currentYear].
 */
export function parseBirthYear(spoken: string, currentYear: number): number | null {
  // Máy nghe thường viết sẵn thành số.
  const groups = spoken.match(/\d+/g) ?? [];
  if (groups.length > 0) {
    const fourDigits = groups.find((group) => group.length === 4);
    if (fourDigits !== undefined) return inRange(Number(fourDigits), currentYear);
    // "19 55" bị tách đôi.
    const joined = groups.join('');
    if (joined.length === 4) return inRange(Number(joined), currentYear);
    const twoDigits = [...groups].reverse().find((group) => group.length === 2);
    return twoDigits !== undefined ? twoDigitYear(Number(twoDigits), currentYear) : null;
  }
  const words = spoken
    .toLowerCase()
    .split(/[^\p{L}]+/u)
    .filter((word) => word.length > 0);
  const start = words.findIndex((word) => NUMBER_WORDS.has(word));
  if (start < 0) return null;
  const run: string[] = [];
  for (const word of words.slice(start)) {
    if (!NUMBER_WORDS.has(word)) break;
    run.push(word);
  }
  // "năm" đứng đầu có khi là "năm" của "sinh năm", không phải số 5: đọc cả câu không ra năm thì bỏ chữ đó đi.
  const candidates = run.length > 1 && run[0] === 'năm' ? [run, run.slice(1)] : [run];
  for (const candidate of candidates) {
    const number = vietnameseNumber(candidate) ?? yearInHalves(candidate);
    if (number == null) continue;
    if (number >= MIN_YEAR && number <= currentYear) return number;
    if (number >= 10 && number <= 99) {
      const year = twoDigitYear(number, currentYear);
      if (year != null) return year;
    }
  }
  return null;
}

function inRange(year: number, currentYear: number): number | null {
  return year >= MIN_YEAR && year <= currentYear ? year : null;
}

/** "55" là 1955; "05" là 2005 vì 1905 thì quá già. "19", "20" là mới nói nửa đầu của năm (một chín…, hai không…). */
function twoDigitYear(twoDigits: number, currentYear: number): number | null {
  if (twoDigits === 19 || twoDigits === 20) return null;
  const year = currentYear - (1900 + twoDigits) > MAX_AGE ? 2000 + twoDigits : 1900 + twoDigits;
  return year <= currentYear ? year : null;
}

/** Năm đọc thành hai nửa: "một chín năm mươi", "mười chín bốn mươi hai" là 19 rồi 50, 42; "hai không mười lăm" là 2015. */
function yearInHalves(words: readonly string[]): number | null {
  const century = CENTURY_WORDS.get(words.slice(0, 2).join(' '));
  const rest = words.slice(2);
  // Mới nói "một chín năm" thì chưa đủ hai số cuối.
  if (century === undefined || (rest.length < 2 && rest[0] !== 'mười')) return null;
  const lastTwo = vietnameseNumber(rest);
  return lastTwo != null && lastTwo <= 99 ? century + lastTwo : null;
}

/**
 * Số đọc bằng chữ tiếng Việt: đọc từng chữ số ("năm lăm" là 55, "một chín năm lăm" là 1955) hay đọc đủ hàng ("một nghìn
 * chín trăm năm mươi lăm", "hai nghìn không trăm linh năm", "chín trăm năm lăm"). null khi không đọc ra số.
 */
function vietnameseNumber(words: readonly string[]): number | null {
  if (!words.some((word) => PLACE_WORDS.has(word))) {
    if (words.length === 0 || words.length > 4 || words.some((word) => !DIGIT_WORDS.has(word))) return null;
    return Number(words.map((word) => DIGIT_WORDS.get(word)).join(''));
  }
  let thousands = 0;
  let hundreds = 0;
  let tens = 0;
  let tensRead = false;
  let afterHundreds = false;
  // Chữ số vừa đọc, chưa biết thuộc hàng nào: tới "nghìn", "trăm", "mươi" thì biết; hết câu thì là hàng đơn vị.
  let pending: number | null = null;
  for (const word of words) {
    if (word === 'nghìn' || word === 'ngàn') {
      if (pending == null) return null;
      thousands = pending;
      pending = null;
    } else if (word === 'trăm') {
      if (pending == null) return null;
      hundreds = pending;
      pending = null;
      afterHundreds = true;
    } else if (word === 'mươi') {
      if (pending == null) return null;
      tens = pending;
      pending = null;
      tensRead = true;
    } else if (word === 'mười' || word === 'linh' || word === 'lẻ') {
      if (pending != null || tensRead) return null;
      tens = word === 'mười' ? 1 : 0;
      tensRead = true;
    } else {
      const digit = DIGIT_WORDS.get(word);
      if (digit === undefined) return null;
      if (pending != null) {
        // "…chín trăm năm lăm": hai chữ số liền nhau sau "trăm" là hàng chục và hàng đơn vị.
        if (!afterHundreds || tensRead) return null;
        tens = pending;
        tensRead = true;
      }
      pending = digit;
    }
  }
  return thousands * 1000 + hundreds * 100 + tens * 10 + (pending ?? 0);
}

const DIGIT_WORDS: ReadonlyMap<string, number> = new Map([
  ['không', 0],
  ['một', 1],
  ['mốt', 1],
  ['hai', 2],
  ['ba', 3],
  ['bốn', 4],
  ['tư', 4],
  ['năm', 5],
  ['lăm', 5],
  ['nhăm', 5],
  ['sáu', 6],
  ['bảy', 7],
  ['bẩy', 7],
  ['tám', 8],
  ['chín', 9],
]);
const CENTURY_WORDS: ReadonlyMap<string, number> = new Map([
  ['một chín', 1900],
  ['mười chín', 1900],
  ['hai không', 2000],
]);
const PLACE_WORDS = new Set(['nghìn', 'ngàn', 'trăm', 'mươi', 'mười', 'linh', 'lẻ']);
const NUMBER_WORDS = new Set([...DIGIT_WORDS.keys(), ...PLACE_WORDS]);
const MIN_YEAR = 1900;
const MAX_AGE = 110;

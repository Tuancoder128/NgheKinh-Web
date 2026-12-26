// Số đọc bằng chữ tiếng Việt trong lời bác nói: năm sinh (birthYear.ts), ngày giỗ (spokenMemorial.ts).

/**
 * Số đọc bằng chữ tiếng Việt: đọc từng chữ số ("năm lăm" là 55, "một chín năm lăm" là 1955) hay đọc đủ hàng ("một nghìn
 * chín trăm năm mươi lăm", "hai nghìn không trăm linh năm", "chín trăm năm lăm"). null khi không đọc ra số.
 */
export function vietnameseNumber(words: readonly string[]): number | null {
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
const PLACE_WORDS = new Set(['nghìn', 'ngàn', 'trăm', 'mươi', 'mười', 'linh', 'lẻ']);

/** Mọi chữ có thể nằm trong một số. */
export const NUMBER_WORDS: ReadonlySet<string> = new Set([...DIGIT_WORDS.keys(), ...PLACE_WORDS]);

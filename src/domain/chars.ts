// Xét từng ký tự như Char.isLetter(), isLetterOrDigit()… bên Kotlin. Lời kinh dài hàng trăm nghìn ký tự nên xét nhanh
// chữ ASCII, còn chữ có dấu thì nhớ kết quả từng ký tự (regex chạy cho mỗi ký tự thì chậm).

const LETTER_OR_DIGIT = /[\p{L}\p{Nd}]/u;
const LETTER = /\p{L}/u;
const LOWER = /\p{Ll}/u;
const UPPER = /\p{Lu}/u;
const WHITESPACE = /\s/u;

function cached(test: RegExp): (ch: string) => boolean {
  const memo = new Map<string, boolean>();
  return (ch) => {
    let value = memo.get(ch);
    if (value === undefined) {
      value = test.test(ch);
      memo.set(ch, value);
    }
    return value;
  };
}

const letterOrDigitOther = cached(LETTER_OR_DIGIT);
const letterOther = cached(LETTER);
const lowerOther = cached(LOWER);
const upperOther = cached(UPPER);
const whitespaceOther = cached(WHITESPACE);

/** Chữ cái hay chữ số (một ký tự UTF-16, như Char bên Kotlin). */
export function isLetterOrDigit(ch: string | undefined): boolean {
  if (!ch) return false;
  const code = ch.charCodeAt(0);
  if (code < 0x80) return (code >= 48 && code <= 57) || (code >= 65 && code <= 90) || (code >= 97 && code <= 122);
  return letterOrDigitOther(ch);
}

export function isLetter(ch: string | undefined): boolean {
  if (!ch) return false;
  const code = ch.charCodeAt(0);
  if (code < 0x80) return (code >= 65 && code <= 90) || (code >= 97 && code <= 122);
  return letterOther(ch);
}

export function isLowerCase(ch: string | undefined): boolean {
  if (!ch) return false;
  const code = ch.charCodeAt(0);
  if (code < 0x80) return code >= 97 && code <= 122;
  return lowerOther(ch);
}

export function isUpperCase(ch: string | undefined): boolean {
  if (!ch) return false;
  const code = ch.charCodeAt(0);
  if (code < 0x80) return code >= 65 && code <= 90;
  return upperOther(ch);
}

export function isWhitespace(ch: string | undefined): boolean {
  if (!ch) return false;
  const code = ch.charCodeAt(0);
  if (code < 0x80) return code === 32 || (code >= 9 && code <= 13);
  return whitespaceOther(ch);
}

/** Chữ số 0–9 (Char.isDigit cho chữ số thường gặp). */
export function isDigit(ch: string | undefined): boolean {
  if (!ch) return false;
  const code = ch.charCodeAt(0);
  return code >= 48 && code <= 57;
}

/** Có ký tự nào thoả [test] không (duyệt từng ký tự UTF-16). */
export function anyChar(text: string, test: (ch: string) => boolean): boolean {
  for (let i = 0; i < text.length; i++) if (test(text[i])) return true;
  return false;
}

export function countChars(text: string, test: (ch: string) => boolean): number {
  let count = 0;
  for (let i = 0; i < text.length; i++) if (test(text[i])) count++;
  return count;
}

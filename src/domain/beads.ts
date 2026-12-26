import { isoDate, today } from './localDate';

// Đếm niệm Phật theo chuỗi hạt (chỉ có ở bản web): niệm một câu thì chạm một cái, trang nhớ đang ở hạt thứ mấy và hôm nay
// được mấy chuỗi.

/** Số hạt của một chuỗi. */
export const BEADS_PER_ROUND = 108;

export interface BeadPhrase {
  readonly id: string;
  readonly text: string;
  /** Các cụm của một câu dài: xuống dòng thì xuống ở giữa hai cụm, không cắt "Đại Từ Đại / Bi". */
  readonly parts?: readonly string[];
}

/** Câu người dùng chọn (26/12/2026), thay "Nam mô Quán Thế Âm Bồ Tát". */
const QUAN_THE_AM = ['Nam mô', 'Đại Từ Đại Bi', 'Cứu Khổ Cứu Nạn', 'Quảng Đại Linh Cảm', 'Quán Thế Âm Bồ Tát'];

/**
 * Các câu niệm để chọn; câu đầu là câu có sẵn khi mở lần đầu, và thay cho câu không còn trong danh sách. Câu "A Di Đà Phật"
 * đã bỏ (người dùng bảo, 26/12/2026): máy nào đang chọn câu đó thì nay là "Nam mô A Di Đà Phật", số hạt giữ nguyên.
 */
export const BEAD_PHRASES: readonly BeadPhrase[] = [
  { id: 'nam-mo-a-di-da', text: 'Nam mô A Di Đà Phật' },
  { id: 'thich-ca', text: 'Nam mô Bổn Sư Thích Ca Mâu Ni Phật' },
  { id: 'quan-the-am', text: QUAN_THE_AM.join(' '), parts: QUAN_THE_AM },
  { id: 'duoc-su', text: 'Nam mô Dược Sư Lưu Ly Quang Vương Phật' },
  { id: 'dia-tang', text: 'Nam mô Địa Tạng Vương Bồ Tát' },
];

export interface Beads {
  /** Mã câu đang niệm (BEAD_PHRASES). */
  readonly phrase: string;
  /** Hạt đang dừng trong chuỗi: 0 khi chưa niệm, 108 khi vừa đủ chuỗi. */
  readonly bead: number;
  /** Số chuỗi đã đủ và số câu đã niệm, trong ngày của lần chạm cuối. */
  readonly rounds: number;
  readonly count: number;
  /** Lần chạm cuối (mili giây, như Date.now()). */
  readonly at: number;
  /** Đủ chuỗi thì thỉnh một tiếng chuông. */
  readonly bell: boolean;
  /** Mỗi hạt máy rung nhẹ, để không nhìn vẫn biết là đã đếm (iPhone không cho trang rung). */
  readonly vibrate: boolean;
}

export const NO_BEADS: Beads = {
  phrase: BEAD_PHRASES[0].id,
  bead: 0,
  rounds: 0,
  count: 0,
  at: 0,
  bell: true,
  vibrate: true,
};

export function phraseOf(beads: Beads): BeadPhrase {
  return BEAD_PHRASES.find((phrase) => phrase.id === beads.phrase) ?? BEAD_PHRASES[0];
}

/** Mới chạm trong chừng này mà đã sang ngày khác thì là bác đang niệm lúc qua nửa đêm. */
const PAST_MIDNIGHT_MS = 30 * 60 * 1000;

/**
 * Số hạt, số chuỗi tính tới lúc [now]. Sang ngày mới thì đếm lại từ đầu, chuỗi dở hôm trước cũng thôi: mở ra thấy "hạt 57"
 * của hôm qua thì bác không hiểu vì sao. Đang niệm mà qua nửa đêm thì vẫn đếm tiếp chuỗi đó.
 */
export function beadsNow(saved: Beads, now: Date): Beads {
  if (isoDate(today(new Date(saved.at))) === isoDate(today(now))) return saved;
  const since = now.getTime() - saved.at;
  const going = since >= 0 && since < PAST_MIDNIGHT_MS && saved.bead < BEADS_PER_ROUND;
  return { ...saved, bead: going ? saved.bead : 0, rounds: 0, count: 0 };
}

/** Thêm một câu vừa niệm: sang hạt kế; hạt thứ 108 thì đủ một chuỗi, câu sau là hạt đầu của chuỗi mới. */
export function countBead(saved: Beads, now: Date): Beads {
  const beads = beadsNow(saved, now);
  const bead = beads.bead >= BEADS_PER_ROUND ? 1 : beads.bead + 1;
  const rounds = bead === BEADS_PER_ROUND ? beads.rounds + 1 : beads.rounds;
  return { ...beads, bead, rounds, count: beads.count + 1, at: now.getTime() };
}

/** Bớt câu vừa đếm nhầm: lùi một hạt. Đang ở hạt 108 thì chuỗi đó cũng chưa đủ nữa. */
export function uncountBead(saved: Beads, now: Date): Beads {
  const beads = beadsNow(saved, now);
  if (beads.bead === 0) return beads;
  const rounds = beads.bead === BEADS_PER_ROUND ? Math.max(0, beads.rounds - 1) : beads.rounds;
  return { ...beads, bead: beads.bead - 1, rounds, count: Math.max(0, beads.count - 1), at: now.getTime() };
}

/** "2 chuỗi · 243 câu", chưa đủ chuỗi nào thì "57 câu"; hôm nay chưa niệm thì null. Số đi liền chữ, không xuống hàng. */
export function beadsLabel(beads: Beads): string | null {
  if (beads.count === 0) return null;
  const count = `${beads.count}\u00a0câu`;
  return beads.rounds > 0 ? `${beads.rounds}\u00a0chuỗi · ${count}` : count;
}

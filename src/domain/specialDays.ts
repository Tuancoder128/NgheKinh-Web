import { plusDays, type LocalDate } from './localDate';
import { toLunar } from './lunar';

/**
 * Ngày đặc biệt theo âm lịch để nhắc tụng kinh.
 *
 * @param title như "Hôm nay rằm tháng Bảy âm lịch – Lễ Vu Lan"
 * @param chantId bài tụng hợp ngày (mã trong danh mục); null thì nhắc bài đang tụng dở
 * @param reason vì sao nên tụng hôm nay, ghi sau tên bài ở Trang chủ, như "cầu an đầu tháng"
 */
export interface SpecialDay {
  readonly title: string;
  readonly chantId: string | null;
  readonly reason: string;
}

const KINH_DIA_TANG = 'kinh-dia-tang';
const KINH_DUOC_SU = 'kinh-duoc-su';
const KINH_A_DI_DA = 'kinh-a-di-da';
const CHU_DAI_BI = 'chu-dai-bi';

/** Vía Đức Bồ Tát Quán Thế Âm: ngày 19 của ba tháng này. */
const QUAN_THE_AM_MONTHS = [2, 6, 9];

/** Bài gợi ý tụng hôm nay ở Trang chủ: bài hợp ngày, hay Kinh Dược Sư cầu an vào các ngày rằm, mùng 1 khác. */
export function suggestedChantId(day: SpecialDay): string {
  return day.chantId ?? KINH_DUOC_SU;
}

/** Tên tháng âm lịch: tháng Giêng, tháng Hai… tháng Chạp. */
const LUNAR_MONTHS = ['Giêng', 'Hai', 'Ba', 'Tư', 'Năm', 'Sáu', 'Bảy', 'Tám', 'Chín', 'Mười', 'Mười Một', 'Chạp'];

/** Các ngày rằm có tên riêng. */
const FULL_MOON_FEASTS: Record<number, string> = {
  1: 'Tết Thượng Nguyên',
  4: 'Lễ Phật Đản',
  7: 'Lễ Vu Lan',
  10: 'Tết Hạ Nguyên',
};

/**
 * Ngày vía, ngày rằm, mùng 1 theo âm lịch Việt Nam; null với ngày thường.
 * - Vía Đức Bồ Tát Địa Tạng ngày 30 tháng Bảy, vía Đức Phật Dược Sư ngày 30 tháng Chín (tháng thiếu thì là ngày 29,
 *   ngày cuối tháng), vía Đức Phật A Di Đà ngày 17 tháng Mười Một: kèm bài kinh hợp ngày. Tháng nhuận không tính vía.
 * - Vía Đức Bồ Tát Quán Thế Âm ngày 19 các tháng Hai, Sáu, Chín, kèm Chú Đại Bi (chỉ có ở bản web, 29/12/2026).
 * - Lễ Phật thành đạo mùng 8 tháng Chạp (chỉ có ở bản web, 29/12/2026) như Lễ Phật Đản: không kèm bài riêng.
 * - Rằm tháng Bảy (Lễ Vu Lan) gợi ý tụng Kinh Địa Tạng; các ngày rằm, mùng 1 khác nhắc bài đang tụng dở.
 */
export function specialDayOf(date: LocalDate): SpecialDay | null {
  const lunar = toLunar(date);
  const month = `tháng ${LUNAR_MONTHS[lunar.month - 1]}` + (lunar.isLeapMonth ? ' nhuận' : '');
  const regularMonth = !lunar.isLeapMonth;
  const lastDayOfMonth = toLunar(plusDays(date, 1)).day === 1;
  if (regularMonth && lunar.month === 7 && lastDayOfMonth) {
    return {
      title: `Hôm nay vía Đức Bồ Tát Địa Tạng (${lunar.day} ${month} âm lịch)`,
      chantId: KINH_DIA_TANG,
      reason: 'ngày vía Đức Bồ Tát Địa Tạng',
    };
  }
  if (regularMonth && lunar.month === 9 && lastDayOfMonth) {
    return {
      title: `Hôm nay vía Đức Phật Dược Sư (${lunar.day} ${month} âm lịch)`,
      chantId: KINH_DUOC_SU,
      reason: 'ngày vía Đức Phật Dược Sư',
    };
  }
  if (regularMonth && lunar.month === 11 && lunar.day === 17) {
    return {
      title: `Hôm nay vía Đức Phật A Di Đà (17 ${month} âm lịch)`,
      chantId: KINH_A_DI_DA,
      reason: 'ngày vía Đức Phật A Di Đà',
    };
  }
  if (regularMonth && QUAN_THE_AM_MONTHS.includes(lunar.month) && lunar.day === 19) {
    return {
      title: `Hôm nay vía Đức Bồ Tát Quán Thế Âm (19 ${month} âm lịch)`,
      chantId: CHU_DAI_BI,
      reason: 'ngày vía Đức Bồ Tát Quán Thế Âm',
    };
  }
  if (regularMonth && lunar.month === 12 && lunar.day === 8) {
    return {
      title: `Hôm nay lễ Phật thành đạo (mùng 8 ${month} âm lịch)`,
      chantId: null,
      reason: 'cầu an ngày lễ Phật',
    };
  }
  if (lunar.day === 15) {
    const feast = regularMonth ? FULL_MOON_FEASTS[lunar.month] : undefined;
    const vuLan = regularMonth && lunar.month === 7;
    return {
      title: `Hôm nay rằm ${month} âm lịch` + (feast ? ` – ${feast}` : ''),
      chantId: vuLan ? KINH_DIA_TANG : null,
      reason: vuLan ? 'Lễ Vu Lan, báo hiếu cha mẹ' : 'cầu an ngày rằm',
    };
  }
  if (lunar.day === 1) {
    const tet = regularMonth && lunar.month === 1;
    return {
      title: tet ? 'Hôm nay mùng 1 Tết' : `Hôm nay mùng 1 ${month} âm lịch`,
      chantId: null,
      reason: tet ? 'cầu an đầu năm' : 'cầu an đầu tháng',
    };
  }
  return null;
}

/**
 * Ngày rằm hay mùng 1 sắp tới, để ngày thường cũng biết sắp tới ngày nào: "Mai là rằm tháng Mười", "Còn 3 ngày nữa
 * là mùng 1 tháng Mười Một".
 */
export function nextMoonDayLabel(date: LocalDate): string {
  for (let ahead = 1; ; ahead++) {
    const lunar = toLunar(plusDays(date, ahead));
    if (lunar.day === 1 || lunar.day === 15) {
      const day = lunar.day === 15 ? 'rằm' : 'mùng 1';
      const name = `${day} tháng ${LUNAR_MONTHS[lunar.month - 1]}` + (lunar.isLeapMonth ? ' nhuận' : '');
      return ahead === 1 ? `Mai là ${name}` : `Còn ${ahead} ngày nữa là ${name}`;
    }
  }
}

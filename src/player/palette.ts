import type { Category } from '../data/model';
import { endColor } from '../ui/colors';

/**
 * Màu của màn hình đang phát và các bảng kéo lên, theo màu chủ đề của bài (như PlayerPalette.kt bên Android). Chỉ lấy
 * sắc màu và độ tươi từ màu đậm của ô ảnh bìa; độ sáng tối cố định như nền rừng xanh, nên chữ màu kem luôn rõ.
 */
export interface PlayerPalette {
  /** Nền màn hình, đậm dần từ trên xuống dưới. Màu giữa cũng là nền của các bảng kéo lên. */
  readonly top: string;
  readonly middle: string;
  readonly bottom: string;
  /** Ánh sáng nhạt cùng sắc màu: nắng rọi ở góc trên, đốm sáng nhoè, vạt sáng ở đáy. */
  readonly light: string;
  /** Lá Bồ-đề mờ trang trí ở góc nền và ở các bảng. */
  readonly leaf: string;
  /** Vòng tròn số thứ tự bài trong "Danh sách bài". */
  readonly badge: string;
  /** Nền thanh công cụ ở đáy, hơi trong. */
  readonly toolbar: string;
  /** Icon trên nền màu kem: nút phát / tạm dừng, dấu tích của cách đang chọn. */
  readonly onCream: string;
}

/** Chữ màu kem và vàng kim, giống nhau cho mọi bài. */
export const PLAYER_CREAM = '#F4EAD0';
export const PLAYER_GOLD = '#E8C77A';

/** Rừng xanh lúc sớm: cho bài không có màu chủ đề. */
const FOREST_PALETTE: PlayerPalette = {
  top: '#35512F',
  middle: '#1E3A21',
  bottom: '#0F2313',
  light: '#DCE8A8',
  leaf: '#5E8F4C',
  badge: '#34452A',
  toolbar: 'rgba(20, 42, 22, 0.4)',
  onCream: '#1C3A20',
};

/** Đổi màu "#RRGGBB" sang [sắc độ 0..360, độ tươi 0..1, độ sáng 0..1], như ColorUtils.colorToHSL. */
function toHsl(hex: string): [number, number, number] {
  const value = parseInt(hex.slice(1, 7), 16);
  const r = ((value >> 16) & 0xff) / 255;
  const g = ((value >> 8) & 0xff) / 255;
  const b = (value & 0xff) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (delta !== 0) {
    if (max === r) h = ((g - b) / delta) % 6;
    else if (max === g) h = (b - r) / delta + 2;
    else h = (r - g) / delta + 4;
    s = delta / (1 - Math.abs(2 * l - 1));
  }
  h = (h * 60) % 360;
  if (h < 0) h += 360;
  return [h, s, l];
}

const hsl = (h: number, s: number, l: number, alpha = 1) =>
  `hsl(${h.toFixed(1)} ${(s * 100).toFixed(1)}% ${(l * 100).toFixed(1)}%${alpha < 1 ? ` / ${alpha}` : ''})`;

export function playerPaletteOf(category: Category | null | undefined): PlayerPalette {
  if (!category || category.colors.length === 0) return FOREST_PALETTE;
  const [hue, rawSaturation] = toHsl(endColor(category.colors));
  // Màu nhạt quá thì nền ngả xám, tươi quá thì chói mắt.
  const saturation = Math.min(0.5, Math.max(0.22, rawSaturation));
  const tone = (lightness: number, moreSaturated = 1, alpha = 1) =>
    hsl(hue, Math.min(saturation * moreSaturated, 0.6), lightness, alpha);
  return {
    top: tone(0.25),
    middle: tone(0.16, 1.15),
    bottom: tone(0.09, 1.3),
    light: hsl(hue, 0.5, 0.82),
    leaf: tone(0.45, 1.2),
    badge: tone(0.22),
    toolbar: tone(0.12, 1.3, 0.4),
    onCream: tone(0.17, 1.4),
  };
}

/** Bảng màu thành biến CSS (--pl-top…) cho khung màn hình đang phát; đổi bài thì màu chuyển dần (xem player.css). */
export function paletteStyle(palette: PlayerPalette): Record<string, string> {
  return {
    '--pl-top': palette.top,
    '--pl-middle': palette.middle,
    '--pl-bottom': palette.bottom,
    '--pl-light': palette.light,
    '--pl-leaf': palette.leaf,
    '--pl-badge': palette.badge,
    '--pl-toolbar': palette.toolbar,
    '--pl-on-cream': palette.onCream,
  };
}

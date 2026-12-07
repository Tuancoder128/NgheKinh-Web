import { parseHexColor } from '../domain/text';

// Màu nền gradient của chủ đề, văn khấn, chuyên đề, video nổi bật: hai mã màu trong danh mục; thiếu thì nâu nghệ.

const DEFAULT_START = '#C9823A';
const DEFAULT_END = '#6E3514';

export function startColor(colors: readonly string[] | null | undefined): string {
  return parseHexColor(colors?.[0], DEFAULT_START);
}

export function endColor(colors: readonly string[] | null | undefined): string {
  return parseHexColor(colors?.[1], DEFAULT_END);
}

/** Gradient chéo từ góc trên trái xuống góc dưới phải, như Brush.linearGradient bên Android. */
export function gradient(colors: readonly string[] | null | undefined): string {
  return `linear-gradient(to bottom right, ${startColor(colors)}, ${endColor(colors)})`;
}

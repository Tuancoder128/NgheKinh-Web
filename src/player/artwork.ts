import leafSvg from '../assets/vectors/bo-de.svg?raw';
import type { Category } from '../data/model';
import { endColor, startColor } from '../ui/colors';

// Ảnh bìa cho màn hình khoá và thông báo đang phát (như ArtworkFactory bên Android): nền gradient theo chủ đề, vầng
// sáng và lá Bồ-đề màu kem ở giữa. Vẽ một lần mỗi chủ đề rồi nhớ lại.

const LEAF_PATH = /\sd="([^"]+)"/.exec(leafSvg)?.[1] ?? '';
const SIZE = 512;
const cache = new Map<string, string>();

export function artworkUrl(category: Category | null): string | null {
  const key = category?.id ?? '';
  const cached = cache.get(key);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const background = ctx.createLinearGradient(0, 0, SIZE, SIZE);
  background.addColorStop(0, startColor(category?.colors));
  background.addColorStop(1, endColor(category?.colors));
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, SIZE, SIZE);
  ctx.fillStyle = 'rgba(255, 233, 184, 0.18)';
  ctx.beginPath();
  ctx.arc(SIZE / 2, SIZE / 2, SIZE * 0.34, 0, Math.PI * 2);
  ctx.fill();
  const inset = SIZE * 0.2;
  ctx.translate(inset, inset);
  ctx.scale((SIZE - inset * 2) / 24, (SIZE - inset * 2) / 24);
  ctx.fillStyle = '#FFF3D6';
  ctx.fill(new Path2D(LEAF_PATH), 'evenodd');
  const url = canvas.toDataURL('image/png');
  cache.set(key, url);
  return url;
}

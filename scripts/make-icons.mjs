// Biểu tượng của bản web: lá bồ đề xanh trong vòng tròn vàng, nền trắng, làm từ design/icon-source.webp (ảnh người dùng
// gửi ngày 24/12/2026, 1254 × 1254 px, ngoài vòng vàng là nền trong). Chạy lại khi đổi ảnh:  npm run icons
//
// - icon-192.png, icon-512.png, favicon-48.png: vòng vàng gần chạm mép, ngoài vòng để trong: nằm trên nền tối (màn mở đầu
//   của Android, thẻ trình duyệt, thông báo) vẫn là hình tròn viền vàng, không có bốn góc trắng.
// - apple-touch-icon.png (180 px): nền trắng kín ô, iPhone tự bo góc (để nền trong thì iPhone tô đen).
// - maskable-192.png, maskable-512.png (Android cắt theo hình của máy: tròn, bo góc…): nền trắng kín ô, vòng vàng nằm gọn
//   trong vùng chắc chắn còn thấy (hình tròn giữa, đường kính 80% cạnh).
// - design/icon-version.json: dấu của lần làm này, vite.config.ts ghi vào địa chỉ biểu tượng (?v=…). Máy đã thêm Nghe Kinh
//   vào màn hình chính chỉ biết có biểu tượng mới khi địa chỉ đổi (Chrome từ bản 144).
//
// Chỉ bản web dùng biểu tượng này (bản Android, iOS giữ biểu tượng lá vàng); sync-from-android.mjs không chép biểu tượng.
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const web = path.resolve(import.meta.dirname, '..');
const source = path.join(web, 'design/icon-source.webp');
const out = (file) => path.join(web, 'public/icons', file);

/** Vòng vàng trong ảnh gốc: tâm, và bán kính tới điểm xa tâm nhất, đo bằng điểm ảnh. Đổi ảnh thì đo lại. */
const RING = { x: 619.5, y: 605, r: 597.5 };
const WHITE = '#ffffff';
const CLEAR = { r: 255, g: 255, b: 255, alpha: 0 };

/** Tệp, cỡ (px), vòng vàng chiếm bao nhiêu cạnh, nền (không có là để trong). */
const ICONS = [
  { file: 'icon-512.png', size: 512, share: 0.97 },
  { file: 'icon-192.png', size: 192, share: 0.97 },
  { file: 'favicon-48.png', size: 48, share: 1 },
  { file: 'apple-touch-icon.png', size: 180, share: 0.9, background: WHITE },
  { file: 'maskable-512.png', size: 512, share: 0.8, background: WHITE },
  { file: 'maskable-192.png', size: 192, share: 0.8, background: WHITE },
];

const { width: W, height: H } = await sharp(source).metadata();

/** Ảnh vuông có tâm là tâm vòng vàng, vòng chiếm `share` cạnh; chỗ nằm ngoài ảnh gốc để trong. */
async function framed(share) {
  const side = Math.ceil((2 * RING.r) / share);
  const left = Math.round(RING.x - side / 2);
  const top = Math.round(RING.y - side / 2);
  const pad = Math.max(0, -left, -top, left + side - W, top + side - H);
  const padded = await sharp(source)
    .ensureAlpha()
    .extend({ top: pad, bottom: pad, left: pad, right: pad, background: CLEAR })
    .png()
    .toBuffer();
  return sharp(padded).extract({ left: left + pad, top: top + pad, width: side, height: side }).png().toBuffer();
}

for (const { file, size, share, background } of ICONS) {
  const image = sharp(await framed(share)).resize(size, size, { kernel: 'lanczos3' });
  if (background) image.flatten({ background });
  // PNG 256 màu có trộn điểm: nhẹ chừng một phần ba PNG đủ màu, phóng to 2 lần vẫn không thấy khác.
  await image.png({ palette: true, quality: 100, effort: 10, dither: 1, compressionLevel: 9 }).toFile(out(file));
}

// Hình nhỏ trên thanh trạng thái của Android khi có thông báo nhắc tụng (public/push-sw.js): Android chỉ lấy phần trong
// suốt rồi tự tô một màu, nên là lá bồ đề trắng trên nền trong.
await sharp(path.join(web, 'public/images/la-bo-de-mask-384.webp'))
  .resize(88, 88, { fit: 'contain', background: CLEAR })
  .extend({ top: 4, bottom: 4, left: 4, right: 4, background: CLEAR })
  .linear([0, 0, 0, 1], [255, 255, 255, 0])
  .png({ compressionLevel: 9 })
  .toFile(out('badge-96.png'));

// Dấu của lần làm này, tính từ chính các tệp vừa làm: ảnh không đổi thì dấu không đổi, máy đã cài khỏi bị hỏi lại.
const hash = createHash('sha256');
for (const { file } of ICONS) hash.update(await readFile(out(file)));
const version = hash.digest('hex').slice(0, 8);
await writeFile(path.join(web, 'design/icon-version.json'), `${JSON.stringify({ version })}\n`);

console.log(`Đã làm ${ICONS.length + 1} biểu tượng từ ${path.relative(web, source)}, dấu ${version}.`);

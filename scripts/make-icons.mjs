// Biểu tượng trên màn hình chính của bản web: lá bồ đề xanh trong vòng tròn vàng, làm từ design/icon-source.png (ảnh
// người dùng gửi ngày 21/12/2026, 440 × 395 px). Chạy lại khi đổi ảnh:  npm run icons
//
// - icon-192.png, icon-512.png, apple-touch-icon.png (180 px), favicon-48.png: ảnh vuông lớn nhất có tâm là tâm vòng
//   tròn vàng, tràn nền (iPhone tự bo góc).
// - maskable-192.png, maskable-512.png (Android cắt theo hình của máy: tròn, bo góc…): vòng tròn vàng nằm gọn trong vùng
//   chắc chắn còn thấy (hình tròn giữa, đường kính 80% cạnh). Phần nằm ngoài ảnh gốc được nối bằng mép ảnh kéo dài rồi
//   làm mờ, mép ảnh mờ dần vào đó.
//
// Chỉ bản web đổi biểu tượng (bản Android, iOS tạm giữ biểu tượng lá vàng). Biểu tượng bản web không chép từ Android nữa
// (sync-from-android.mjs bỏ phần này), để chép danh mục không đè mất nó.
import path from 'node:path';
import sharp from 'sharp';

const web = path.resolve(import.meta.dirname, '..');
const source = path.join(web, 'design/icon-source.png');
const out = (file) => path.join(web, 'public/icons', file);

/** Vòng tròn vàng trong ảnh gốc: tâm và bán kính (tính cả quầng sáng quanh vòng), đo bằng điểm ảnh. Đổi ảnh thì đo lại. */
const RING = { x: 215.5, y: 199, r: 177 };
/** Vùng chắc chắn còn thấy của biểu tượng maskable: hình tròn giữa, bán kính 40% cạnh. */
const SAFE_RADIUS = 0.4;
/** Bề rộng (px) phần mép ảnh gốc mờ dần vào nền mờ. */
const FEATHER = 12;

const { width: W, height: H } = await sharp(source).metadata();
const flat = () => sharp(source).removeAlpha();

/** Thu nhỏ (hay phóng to) cho vừa cỡ, bỏ kênh trong suốt; phóng to thì làm nét lại một chút. */
function resized(input, inputSize, size) {
  const image = sharp(input).removeAlpha().resize(size, size, { kernel: 'lanczos3' });
  return size > inputSize ? image.sharpen({ sigma: 0.6 }) : image;
}

/**
 * Lưu PNG 256 màu có trộn điểm: nhẹ chừng một phần ba PNG đủ màu (biểu tượng nằm trong phần tải sẵn lần đầu mở trang),
 * phóng to 2 lần vẫn không thấy khác.
 */
const savePng = (image, file) =>
  image.png({ palette: true, quality: 100, effort: 10, dither: 1, compressionLevel: 9 }).toFile(out(file));

/**
 * Khung vuông cạnh `side` px ảnh gốc, tâm là tâm vòng tròn. Phần ngoài ảnh gốc: kéo dài hàng, cột điểm ảnh ở mép rồi làm
 * mờ (màu liền với mép ảnh, không sáng lên như khi lấy cả ảnh làm mờ); mép ảnh gốc mờ dần vào đó.
 */
async function framed(side) {
  const left = Math.round(RING.x - side / 2);
  const top = Math.round(RING.y - side / 2);
  const pad = {
    left: Math.max(0, -left),
    top: Math.max(0, -top),
    right: Math.max(0, left + side - W),
    bottom: Math.max(0, top + side - H),
  };
  const extended = await flat().extend({ ...pad, extendWith: 'copy' }).toBuffer();
  const backdrop = await sharp(extended)
    .extract({ left: Math.max(0, left), top: Math.max(0, top), width: side, height: side })
    .blur(10)
    .toBuffer();
  const x0 = Math.max(0, left);
  const y0 = Math.max(0, top);
  const w = Math.min(W, left + side) - x0;
  const h = Math.min(H, top + side) - y0;
  const rgb = await flat().extract({ left: x0, top: y0, width: w, height: h }).raw().toBuffer();
  const rgba = Buffer.alloc(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    const sx = x0 + (i % w);
    const sy = y0 + Math.floor(i / w);
    const distance = Math.min(
      left < 0 ? sx + 0.5 : Infinity,
      top < 0 ? sy + 0.5 : Infinity,
      left + side > W ? W - sx - 0.5 : Infinity,
      top + side > H ? H - sy - 0.5 : Infinity,
    );
    rgb.copy(rgba, i * 4, i * 3, i * 3 + 3);
    rgba[i * 4 + 3] = Math.round(255 * Math.min(1, distance / FEATHER));
  }
  return sharp(backdrop)
    .composite([{ input: rgba, raw: { width: w, height: h, channels: 4 }, left: x0 - left, top: y0 - top }])
    .png()
    .toBuffer();
}

// Ảnh vuông lớn nhất quanh vòng tròn, tràn nền.
const half = Math.floor(Math.min(RING.x, W - RING.x, RING.y, H - RING.y));
const square = await flat()
  .extract({ left: Math.round(RING.x - half), top: Math.round(RING.y - half), width: 2 * half, height: 2 * half })
  .toBuffer();
for (const [file, size] of [['icon-512.png', 512], ['icon-192.png', 192], ['apple-touch-icon.png', 180], ['favicon-48.png', 48]]) {
  await savePng(resized(square, 2 * half, size), file);
}

// Maskable: khung đủ rộng để vòng tròn nằm trong vùng an toàn.
const maskableSide = Math.ceil(RING.r / SAFE_RADIUS);
const maskable = await framed(maskableSide);
for (const [file, size] of [['maskable-512.png', 512], ['maskable-192.png', 192]]) {
  await savePng(resized(maskable, maskableSide, size), file);
}

// Hình nhỏ trên thanh trạng thái của Android khi có thông báo nhắc tụng (public/push-sw.js): Android chỉ lấy phần trong
// suốt rồi tự tô một màu, nên là lá bồ đề trắng trên nền trong.
await sharp(path.join(web, 'public/images/la-bo-de-mask-384.webp'))
  .resize(88, 88, { fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 0 } })
  .extend({ top: 4, bottom: 4, left: 4, right: 4, background: { r: 255, g: 255, b: 255, alpha: 0 } })
  .linear([0, 0, 0, 1], [255, 255, 255, 0])
  .png({ compressionLevel: 9 })
  .toFile(out('badge-96.png'));

console.log(`Đã làm biểu tượng từ ${path.relative(web, source)}: vuông ${2 * half} px, maskable ${maskableSide} px.`);

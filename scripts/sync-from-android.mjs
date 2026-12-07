// Chép dữ liệu, ảnh, icon từ dự án Android sang bản web, để hai bản dùng chung một danh mục kinh.
// Chạy lại mỗi khi sửa danh mục hay ảnh bên Android:  npm run sync-android  (mặc định đọc ../NgheKinh)
//
// - app/src/main/assets/catalog.json, chants/*.txt  -> public/data/
// - ảnh trong res/drawable-nodpi                      -> public/images/ (đổi sang WebP cho nhẹ)
// - icon vector (res/drawable/ic_topic_*.xml, ic_bo_de.xml) -> src/assets/vectors/*.svg (tô màu bằng currentColor)
// - logo docs/logo/la-bo-de.webp, icon thích ứng      -> public/icons/ (biểu tượng trên màn hình chính)
import { copyFile, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const web = path.resolve(import.meta.dirname, '..');
const android = path.resolve(web, process.argv[2] ?? '../NgheKinh');
const assets = path.join(android, 'app/src/main/assets');
const res = path.join(android, 'app/src/main/res');

const out = (...parts) => path.join(web, ...parts);

async function main() {
  await syncCatalog();
  await syncImages();
  await syncVectors();
  await syncAppIcons();
  console.log('Đã chép xong từ', android);
}

/** Danh mục và lời kinh. Danh mục không được có nội dung Làng Mai (xem CLAUDE.md). */
async function syncCatalog() {
  const raw = await readFile(path.join(assets, 'catalog.json'), 'utf8');
  JSON.parse(raw); // báo lỗi ngay nếu JSON hỏng
  if (/làng mai|lang mai|langmai|plum ?village|nhất hạnh|nhat hanh/i.test(raw)) {
    throw new Error('catalog.json có nội dung Làng Mai: không chép.');
  }
  await mkdir(out('public/data/chants'), { recursive: true });
  await writeFile(out('public/data/catalog.json'), raw);
  await rm(out('public/data/chants'), { recursive: true, force: true });
  await mkdir(out('public/data/chants'), { recursive: true });
  for (const name of await readdir(path.join(assets, 'chants'))) {
    if (name.endsWith('.txt')) await copyFile(path.join(assets, 'chants', name), out('public/data/chants', name));
  }
}

async function syncImages() {
  const nodpi = path.join(res, 'drawable-nodpi');
  await mkdir(out('public/images'), { recursive: true });
  // Ảnh bìa Trang chủ: Đức Phật thiền định dưới cội Bồ-đề (đã là WebP).
  await copyFile(path.join(nodpi, 'duc_phat_bo_de.webp'), out('public/images/duc-phat-bo-de.webp'));
  // Lá Bồ-đề thật ở màn đang phát: giữ nguyên màu và vân lá.
  await sharp(path.join(nodpi, 'la_bo_de.png')).webp({ quality: 90, alphaQuality: 100 })
    .toFile(out('public/images/la-bo-de.webp'));
  // Lá có vân dùng làm mặt nạ một màu (icon tô màu): một bản nhỏ cho icon nhỏ, một bản to cho hình mờ to, để gân lá
  // không nhoè thành chấm khi thu nhỏ quá nhiều một lần.
  for (const height of [96, 384]) {
    await sharp(path.join(nodpi, 'ic_la_bo_de.png')).resize({ height }).webp({ lossless: true })
      .toFile(out(`public/images/la-bo-de-mask-${height}.webp`));
  }
}

/** Icon vector của Android -> SVG tô bằng currentColor (như Icon(tint) của Compose). */
async function syncVectors() {
  const drawable = path.join(res, 'drawable');
  const names = (await readdir(drawable)).filter((n) => /^ic_topic_.*\.xml$/.test(n) || n === 'ic_bo_de.xml');
  await mkdir(out('src/assets/vectors'), { recursive: true });
  for (const name of names) {
    const svg = vectorToSvg(await readFile(path.join(drawable, name), 'utf8'));
    const file = name.replace(/^ic_(topic_)?/, '').replace(/\.xml$/, '').replace(/_/g, '-') + '.svg';
    await writeFile(out('src/assets/vectors', file), svg);
  }
}

function vectorToSvg(xml) {
  const attr = (tag, key) => tag.match(new RegExp(`android:${key}="([^"]*)"`))?.[1];
  const vector = xml.match(/<vector[\s\S]*?>/)[0];
  const width = attr(vector, 'viewportWidth');
  const height = attr(vector, 'viewportHeight');
  const paths = [...xml.matchAll(/<path[\s\S]*?\/>/g)].map(([tag]) => {
    const parts = [`d="${attr(tag, 'pathData')}"`];
    const fill = attr(tag, 'fillColor');
    if (fill) {
      parts.push('fill="currentColor"');
      const opacity = colorAlpha(fill) * Number(attr(tag, 'fillAlpha') ?? 1);
      if (opacity < 1) parts.push(`fill-opacity="${round(opacity)}"`);
      if (attr(tag, 'fillType') === 'evenOdd') parts.push('fill-rule="evenodd"');
    } else {
      parts.push('fill="none"');
    }
    const stroke = attr(tag, 'strokeColor');
    if (stroke) {
      parts.push('stroke="currentColor"', `stroke-width="${attr(tag, 'strokeWidth') ?? 1}"`);
      const opacity = colorAlpha(stroke) * Number(attr(tag, 'strokeAlpha') ?? 1);
      if (opacity < 1) parts.push(`stroke-opacity="${round(opacity)}"`);
      const cap = attr(tag, 'strokeLineCap');
      const join = attr(tag, 'strokeLineJoin');
      if (cap) parts.push(`stroke-linecap="${cap}"`);
      if (join) parts.push(`stroke-linejoin="${join}"`);
    }
    return `<path ${parts.join(' ')}/>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}">${paths.join('')}</svg>\n`;
}

/** "#80FFFFFF" -> 0.5; "#FFFFFF" -> 1. */
function colorAlpha(color) {
  const hex = color.replace('#', '');
  return hex.length === 8 ? parseInt(hex.slice(0, 2), 16) / 255 : 1;
}

const round = (value) => Math.round(value * 1000) / 1000;

/**
 * Biểu tượng trên màn hình chính: logo lá Bồ-đề (khung bo góc nền kem) cho trình duyệt; bản tràn nền cho máy tự bo theo
 * hình của máy (Android "maskable", iPhone), dựng từ lớp trước của icon thích ứng Android trên nền kem của logo.
 */
async function syncAppIcons() {
  await mkdir(out('public/icons'), { recursive: true });
  const logo = path.join(android, 'docs/logo/la-bo-de.webp');
  for (const size of [192, 512]) {
    await sharp(logo).resize(size, size).png().toFile(out(`public/icons/icon-${size}.png`));
  }
  await sharp(logo).resize(48, 48).png().toFile(out('public/icons/favicon-48.png'));
  const foreground = path.join(res, 'mipmap-xxxhdpi/ic_launcher_foreground.webp');
  const cream = { r: 0xfc, g: 0xf8, b: 0xef, alpha: 1 };
  for (const [file, size] of [['maskable-512.png', 512], ['maskable-192.png', 192], ['apple-touch-icon.png', 180]]) {
    const layer = await sharp(foreground).resize(size, size).toBuffer();
    await sharp({ create: { width: size, height: size, channels: 4, background: cream } })
      .composite([{ input: layer }])
      .png()
      .toFile(out('public/icons', file));
  }
}

await main();

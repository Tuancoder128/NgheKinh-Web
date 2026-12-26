// Chép dữ liệu, ảnh, icon từ dự án Android sang bản web, để hai bản dùng chung một danh mục kinh.
// Chạy lại mỗi khi sửa danh mục hay ảnh bên Android:  npm run sync-android  (mặc định đọc ../NgheKinh)
//
// - app/src/main/assets/catalog.json, chants/*.txt  -> public/data/
// - ảnh trong res/drawable-nodpi                      -> public/images/ (đổi sang WebP cho nhẹ)
// - icon vector (res/drawable/ic_topic_*.xml, ic_bo_de.xml) -> src/assets/vectors/*.svg (tô màu bằng currentColor)
//
// Biểu tượng trên màn hình chính (public/icons) không chép từ đây nữa: bản web có biểu tượng riêng, làm bằng
// npm run icons (scripts/make-icons.mjs).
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
  console.log('Đã chép xong từ', android);
}

/** Dấu hiệu nội dung Làng Mai (xem CLAUDE.md): tên gọi, và chữ "Bụt" thay cho "Phật". */
const LANG_MAI = /làng mai|lang mai|langmai|plum ?village|nhất hạnh|nhat hanh|\bbụt\b/i;

/**
 * Mục bỏ khỏi lời kinh ở bản web, từ tiêu đề [from] tới ngay trước tiêu đề [to]. Tệp bên Android vẫn còn, nên lần chép
 * nào cũng phải bỏ lại. Mục 10-D của Kinh A Di Đà trùng cả bài "Phát nguyện" ghi tên Thiền sư Thích Nhất Hạnh.
 */
const REMOVED_PARTS = {
  'kinh-a-di-da.txt': { from: '10-D. SÁM PHÁT NGUYỆN', to: '10-E. SÁM TỐNG TÁNG' },
};

/** Chữ sai trong danh mục, đã sửa ở bản web: tệp bên Android vẫn còn, nên lần chép nào cũng sửa lại. */
const CATALOG_FIXES = [['Nam mô a di Đà Phật', 'Nam mô A Di Đà Phật']];

function withFixes(raw) {
  return CATALOG_FIXES.reduce((text, [wrong, right]) => text.replaceAll(wrong, right), raw);
}

function withoutRemovedPart(name, text) {
  const part = REMOVED_PARTS[name];
  const start = part ? text.indexOf(part.from) : -1;
  if (start < 0) return text;
  const end = text.indexOf(part.to, start);
  if (end < 0) throw new Error(`${name}: sau "${part.from}" không thấy "${part.to}", xem lại REMOVED_PARTS.`);
  return text.slice(0, start) + text.slice(end);
}

/** Danh mục và lời kinh. Có nội dung Làng Mai thì báo lỗi, không chép gì (xem CLAUDE.md). */
async function syncCatalog() {
  const raw = withFixes(await readFile(path.join(assets, 'catalog.json'), 'utf8'));
  JSON.parse(raw); // báo lỗi ngay nếu JSON hỏng
  if (LANG_MAI.test(raw)) throw new Error('catalog.json có nội dung Làng Mai: không chép.');
  const chants = [];
  for (const name of await readdir(path.join(assets, 'chants'))) {
    if (!name.endsWith('.txt')) continue;
    const text = withoutRemovedPart(name, await readFile(path.join(assets, 'chants', name), 'utf8'));
    if (LANG_MAI.test(text)) throw new Error(`${name} có nội dung Làng Mai: không chép.`);
    chants.push({ name, text });
  }
  await mkdir(out('public/data/chants'), { recursive: true });
  await writeFile(out('public/data/catalog.json'), raw);
  await rm(out('public/data/chants'), { recursive: true, force: true });
  await mkdir(out('public/data/chants'), { recursive: true });
  for (const { name, text } of chants) await writeFile(out('public/data/chants', name), text);
}

async function syncImages() {
  const nodpi = path.join(res, 'drawable-nodpi');
  await mkdir(out('public/images'), { recursive: true });
  // Ảnh bìa Trang chủ: Đức Phật thiền định dưới cội Bồ-đề (đã là WebP), thêm bản AVIF nhẹ hơn một nửa. Bản WebP cho máy
  // đời cũ không mở được AVIF.
  const buddha = path.join(nodpi, 'duc_phat_bo_de.webp');
  await copyFile(buddha, out('public/images/duc-phat-bo-de.webp'));
  await sharp(buddha).avif({ quality: 50 }).toFile(out('public/images/duc-phat-bo-de.avif'));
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

await main();

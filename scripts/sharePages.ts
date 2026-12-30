import type { HtmlTagDescriptor, Plugin } from 'vite';
import catalog from '../public/data/catalog.json';
import tungKinh from '../src/data/tungKinh.json';
import vanCung from '../src/data/vanCung.json';
import vanKhan from '../src/data/vanKhan.json';
import { MOVED_PRAYERS } from '../src/domain/moved';

// Trang xem trước khi gửi bài cho người thân (chỉ có ở bản web). Địa chỉ các màn dùng dấu # (#/nghe/<mã bài>), mà
// Facebook, Zalo, Messenger đọc trang để vẽ khung xem trước thì bỏ phần sau dấu #: bài nào cũng hiện giống nhau, không
// tên bài, không ảnh. Nên lúc build, mỗi bài có một trang nhỏ s/<loại>/<mã bài>.html mang tên bài, lời giới thiệu và ảnh
// (thẻ Open Graph); người nhận bấm vào thì trang tự chuyển sang đúng bài. Đường dẫn này đã nằm trong tin nhắn của người
// ta: không đổi tên thư mục, tên tệp.

/** Địa chỉ trang trên GitHub Pages. Thẻ Open Graph phải ghi đường dẫn đầy đủ; đổi chỗ đặt trang thì sửa ở đây. */
export const SITE_URL = 'https://tuancoder128.github.io/NgheKinh-Web/';

/** Ảnh xem trước (1200×630, cỡ Facebook đề nghị), cắt từ ảnh bìa Trang chủ. */
const IMAGE = 'images/chia-se.jpg';
const IMAGE_ALT = 'Đức Phật thiền định dưới cội Bồ-đề';
const SITE_DESCRIPTION = 'Nghe kinh, tụng kinh mỗi ngày: Kinh A Di Đà, Dược Sư, Địa Tạng, văn khấn.';

/** Mã bài dùng được trong tên tệp và đường dẫn. */
const SAFE_ID = /^[a-z0-9-]+$/;

interface CatalogData {
  readonly tracks: readonly { id: string; title: string; reciter?: string | null; durationSec?: number | null }[];
  readonly chants: readonly { id: string; title: string; subtitle?: string | null; offering?: boolean }[];
  readonly prayers: readonly { id: string; title: string; meaning?: string | null }[];
}

interface Preview {
  readonly title: string;
  readonly description: string;
  readonly url: string;
}

const escapeHtml = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** 2801 giây -> "47 phút", 4080 -> "1 giờ 8 phút" (như formatLength trong src/domain/text.ts). */
function lengthLabel(sec: number | null | undefined): string | null {
  if (sec == null || sec <= 0) return null;
  const h = Math.floor(sec / 3600);
  const m = Math.floor(((sec % 3600) + 30) / 60);
  if (h > 0) return `${h} giờ ${m} phút`;
  return m > 0 ? `${m} phút` : `${sec} giây`;
}

/** Thẻ Open Graph (Facebook, Zalo, Messenger) và thẻ cho X: [thuộc tính, tên, nội dung]. */
function previewMeta({ title, description, url }: Preview): [string, string, string][] {
  return [
    ['property', 'og:type', 'website'],
    ['property', 'og:site_name', 'Nghe Kinh'],
    ['property', 'og:locale', 'vi_VN'],
    ['property', 'og:title', title],
    ['property', 'og:description', description],
    ['property', 'og:url', url],
    ['property', 'og:image', SITE_URL + IMAGE],
    ['property', 'og:image:width', '1200'],
    ['property', 'og:image:height', '630'],
    ['property', 'og:image:alt', IMAGE_ALT],
    ['name', 'twitter:card', 'summary_large_image'],
  ];
}

/**
 * Trang nhỏ của một bài: khung xem trước cho người gửi ([title], [description]), rồi tự chuyển người nhận sang màn
 * [route] của Nghe Kinh; trong lúc chờ ghi "Đang mở [name]…".
 */
function sharePage(path: string, route: string, name: string, title: string, description: string): string {
  const url = SITE_URL + path;
  const target = `../../#/${route}`;
  const meta = previewMeta({ title, description, url })
    .map(([attribute, name, content]) => `<meta ${attribute}="${name}" content="${escapeHtml(content)}">`)
    .join('\n    ');
  return `<!doctype html>
<html lang="vi">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${escapeHtml(title)} · Nghe Kinh</title>
    <meta name="description" content="${escapeHtml(description)}">
    <link rel="canonical" href="${url}">
    ${meta}
    <meta name="theme-color" content="#17120E">
    <link rel="icon" type="image/png" sizes="48x48" href="../../icons/favicon-48.png">
    <style>
      html, body { margin: 0; height: 100%; background: #17120e; color: #f4ece1; font: 18px/1.5 system-ui, sans-serif; }
      body { display: flex; align-items: center; justify-content: center; padding: 0 24px; text-align: center; }
      a { color: #e2be7a; }
    </style>
    <script>location.replace(${JSON.stringify(target)});</script>
  </head>
  <body>
    <p>Đang mở ${escapeHtml(name)} trên Nghe Kinh…<br><a href="${target}">Bấm vào đây nếu trang chưa tự mở</a></p>
  </body>
</html>
`;
}

/**
 * Plugin Vite: thêm thẻ xem trước cho Trang chủ (index.html), và lúc build thì tạo trang xem trước cho từng bài nghe
 * (s/nghe/), bài tụng và văn cúng (s/tung-kinh/), văn khấn (s/van-khan/). src/app/share.ts gửi đi đúng các đường dẫn
 * này.
 */
export function sharePages(): Plugin {
  return {
    name: 'nghe-kinh-share-pages',
    transformIndexHtml(): HtmlTagDescriptor[] {
      return previewMeta({ title: 'Nghe Kinh', description: SITE_DESCRIPTION, url: SITE_URL }).map(
        ([attribute, name, content]) => ({ tag: 'meta', attrs: { [attribute]: name, content }, injectTo: 'head' }),
      );
    },
    generateBundle() {
      const data = catalog as unknown as CatalogData;
      // [at]: thư mục khác thư mục của bài, cho địa chỉ cũ của bài đã chuyển phần.
      const emit = (folder: string, id: string, name: string, title: string, description: string, at = folder) => {
        if (!SAFE_ID.test(id)) return;
        const path = `s/${at}/${id}.html`;
        const source = sharePage(path, `${folder}/${id}`, name, title, description);
        this.emitFile({ type: 'asset', fileName: path, source });
      };
      for (const track of data.tracks) {
        const about = [track.reciter, lengthLabel(track.durationSec)].filter(Boolean).join(' · ');
        const description = `${about ? `${about}. ` : ''}Bấm để nghe trên Nghe Kinh.`;
        emit('nghe', track.id, track.title, `Cùng nghe ${track.title}`, description);
      }
      // Bài chỉ có ở bản web (tungKinh.json, vanCung.json, vanKhan.json) không nằm trong catalog.json: xem withWebOnly
      // ở catalog.ts.
      const webOnly = [...tungKinh.chants, ...vanCung.chants] as CatalogData['chants'];
      for (const chant of [...data.chants, ...webOnly]) {
        const about = chant.subtitle ? `${chant.subtitle}. ` : '';
        const description = `${about}Tụng theo lời trên Nghe Kinh: chữ to, tự chạy theo nhịp.`;
        const title = chant.offering ? chant.title : `Cùng tụng ${chant.title}`;
        emit('tung-kinh', chant.id, chant.title, title, description);
        if (MOVED_PRAYERS.has(chant.id)) emit('tung-kinh', chant.id, chant.title, title, description, 'van-khan');
      }
      for (const prayer of [...data.prayers, ...vanKhan.prayers]) {
        const about = prayer.meaning ? `${prayer.meaning.trim()} ` : '';
        emit('van-khan', prayer.id, prayer.title, prayer.title, `${about}Đọc văn khấn trên Nghe Kinh.`);
      }
    },
  };
}

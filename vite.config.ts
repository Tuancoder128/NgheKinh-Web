import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import iconVersion from './design/icon-version.json';
import packageJson from './package.json';
import { sharePages } from './scripts/sharePages';

/** Lúc build, để biết bản nào mới hơn: ghi trong mã (__BUILD_ID__) và trong index.html (src/app/update.ts so hai chỗ này). */
const buildId = new Date().toISOString();

/**
 * Địa chỉ một biểu tượng, kèm dấu của lần làm biểu tượng (npm run icons): đổi ảnh thì địa chỉ đổi theo. Từ bản 144, Chrome
 * coi biểu tượng cùng địa chỉ là chưa đổi, nên thiếu dấu này thì máy đã thêm Nghe Kinh vào màn hình chính giữ mãi biểu
 * tượng cũ; Safari, thẻ trình duyệt cũng nhớ ảnh theo địa chỉ.
 */
const iconUrl = (file: string) => `icons/${file}?v=${iconVersion.version}`;

// Bản web của Nghe Kinh: một trang (PWA) chạy được trên GitHub Pages ở thư mục con, nên mọi đường dẫn đều tương đối
// ('./') và điều hướng bằng dấu # trong địa chỉ.
export default defineConfig({
  base: './',
  esbuild: { jsx: 'automatic', jsxImportSource: 'preact' },
  build: { target: 'es2022', assetsInlineLimit: 0 },
  // Số phiên bản ghi cuối tab Cài đặt; và lần build, để biết bản trang đã đổi (độ dài bài tụng đã đếm thì đếm lại).
  define: {
    __APP_VERSION__: JSON.stringify(packageJson.version),
    __BUILD_ID__: JSON.stringify(buildId),
  },
  server: { port: 5173 },
  plugins: [
    {
      name: 'nghe-kinh-index',
      transformIndexHtml: (html) => ({
        html: html.replace(/icons\/([\w-]+\.png)/g, (_, file: string) => iconUrl(file)),
        tags: [{ tag: 'meta', attrs: { name: 'nghe-kinh-build', content: buildId }, injectTo: 'head' }],
      }),
    },
    // Thẻ xem trước khi gửi đường dẫn (Facebook, Zalo…), và trang xem trước s/… cho từng bài (scripts/sharePages.ts).
    sharePages(),
    VitePWA({
      // Tự đăng ký trong main.tsx, để chỉ đăng ký ở bản build.
      injectRegister: false,
      registerType: 'autoUpdate',
      manifest: {
        id: './',
        name: 'Nghe Kinh',
        short_name: 'Nghe Kinh',
        description: 'Nghe kinh, tụng kinh mỗi ngày: Kinh A Di Đà, Dược Sư, Địa Tạng, văn khấn.',
        lang: 'vi',
        dir: 'ltr',
        start_url: './',
        scope: './',
        display: 'standalone',
        // Cho Chrome trên Android biết trang này chính là Nghe Kinh đã thêm vào màn hình chính (getInstalledRelatedApps,
        // src/app/install.ts): bác bấm đường dẫn mà máy đã có biểu tượng thì thôi nhắc thêm. Không có
        // prefer_related_applications: Chrome vẫn cho thêm như thường.
        related_applications: [{ platform: 'webapp', url: './manifest.webmanifest' }],
        background_color: '#17120E',
        theme_color: '#17120E',
        icons: [
          { src: iconUrl('icon-192.png'), sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: iconUrl('icon-512.png'), sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: iconUrl('maskable-192.png'), sizes: '192x192', type: 'image/png', purpose: 'maskable' },
          { src: iconUrl('maskable-512.png'), sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      // Biểu tượng trong manifest chỉ dùng lúc thêm vào màn hình chính, khi đó trình duyệt tự tải: không lưu sẵn. Hai tệp
      // trang dùng luôn (thẻ trình duyệt, thông báo nhắc tụng) thì ghi ở globPatterns.
      includeManifestIcons: false,
      workbox: {
        // Lưu sẵn cả trang, danh mục, lời kinh và ảnh để mở được khi không có mạng. Audio đã nghe thì trang tự cất
        // (src/player/audioCache.ts) và audio-sw.js trả bài từ máy.
        globPatterns: ['**/*.{js,css,html,svg,webp,avif,woff2,json,txt}', 'icons/{favicon-48,icon-192}.png'],
        // Bỏ qua dấu ?v=… của biểu tượng khi tìm trong phần lưu sẵn (hai mẫu đầu là mặc định của Workbox).
        ignoreURLParametersMatching: [/^utm_/, /^fbclid$/, /^v$/],
        // Trang xem trước của từng bài (s/…): không lưu sẵn (cả trăm trang, chỉ người nhận đường dẫn mới mở), và mở
        // thẳng từ mạng chứ không thay bằng khung trang chính, để trang đó tự chuyển sang đúng bài.
        // Ảnh Đức Phật ở Trang chủ: lưu sẵn bản AVIF (138 KB). Bản WebP (300 KB) chỉ cho máy đời cũ không mở được AVIF
        // (iPhone trước iOS 16): máy nào dùng tới thì mới lưu (runtimeCaching).
        // Địa chỉ máy chủ bản đồ: hỏi lại mỗi lần dùng, để tắt là mọi máy theo ngay (src/app/whereAmI.ts).
        globIgnores: ['s/**', 'images/duc-phat-bo-de.webp', 'data/ban-do.json'],
        runtimeCaching: [
          {
            urlPattern: /\/images\/duc-phat-bo-de\.webp$/,
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'nk-anh' },
          },
        ],
        // push-sw.js: hiện thông báo nhắc tụng kinh (src/app/pushReminder.ts).
        importScripts: ['audio-sw.js', 'push-sw.js'],
        navigateFallback: 'index.html',
        navigateFallbackDenylist: [/\/s\//],
        cleanupOutdatedCaches: true,
        // Bản mới dùng ngay khi tải xong. Trang đang mở thì src/app/update.ts lo lúc nào mở lại, để không ngắt ngang.
        skipWaiting: true,
        clientsClaim: true,
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
      },
    }),
  ],
});

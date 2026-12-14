import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import packageJson from './package.json';

// Bản web của Nghe Kinh: một trang (PWA) chạy được trên GitHub Pages ở thư mục con, nên mọi đường dẫn đều tương đối
// ('./') và điều hướng bằng dấu # trong địa chỉ.
export default defineConfig({
  base: './',
  esbuild: { jsx: 'automatic', jsxImportSource: 'preact' },
  build: { target: 'es2022', assetsInlineLimit: 0 },
  // Số phiên bản ghi cuối tab Cài đặt; và lần build, để biết bản trang đã đổi (độ dài bài tụng đã đếm thì đếm lại).
  define: {
    __APP_VERSION__: JSON.stringify(packageJson.version),
    __BUILD_ID__: JSON.stringify(new Date().toISOString()),
  },
  server: { port: 5173 },
  plugins: [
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
        background_color: '#17120E',
        theme_color: '#17120E',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icons/maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
          { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Lưu sẵn cả trang, danh mục, lời kinh và ảnh để mở được khi không có mạng. Audio đã nghe thì trang tự cất
        // (src/player/audioCache.ts) và audio-sw.js trả bài từ máy.
        globPatterns: ['**/*.{js,css,html,svg,webp,woff2,json,txt}', 'icons/favicon-48.png'],
        importScripts: ['audio-sw.js'],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
        // Bản mới dùng ngay khi tải xong, nhưng không tự tải lại trang: đang nghe kinh thì không bị ngắt.
        skipWaiting: true,
        clientsClaim: true,
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
      },
    }),
  ],
});

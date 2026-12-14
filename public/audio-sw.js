// Nghe khi không có mạng (AudioCache.kt bên Android): service worker của trang (sw.js, do vite-plugin-pwa tạo) nạp tệp
// này. Bài đã cất nằm trong Cache Storage "nk-audio-v1" (trang tự tải và cất, xem src/player/audioCache.ts); trình phát
// mở bài đã cất bằng địa chỉ "audio-offline/<mã bài>?src=<địa chỉ gốc>" cùng trang, và tệp này trả bài từ máy, kể cả
// từng đoạn khi tua (Range). Không thấy bài trong máy (trình duyệt đã xoá bớt cho đỡ chật) thì chuyển sang địa chỉ gốc.

const AUDIO_CACHE = 'nk-audio-v1';
const AUDIO_PATH = new URL('audio-offline/', self.registration.scope).pathname;

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !url.pathname.startsWith(AUDIO_PATH)) return;
  event.respondWith(serveAudio(request, url));
});

async function serveAudio(request, url) {
  const cache = await caches.open(AUDIO_CACHE);
  const cached = await cache.match(url.origin + url.pathname);
  if (cached) return partialResponse(request, cached);
  const source = url.searchParams.get('src');
  if (source && /^https:\/\//.test(source)) return Response.redirect(source, 302);
  return new Response(null, { status: 404 });
}

/** Trả cả bài, hay đúng đoạn trình phát xin (Range: bytes=đầu-cuối), như máy chủ audio. */
async function partialResponse(request, response) {
  const blob = await response.blob();
  const size = blob.size;
  const type = response.headers.get('content-type') || 'audio/mpeg';
  const range = request.headers.get('range');
  if (!range) {
    return new Response(blob, {
      status: 200,
      headers: { 'Content-Type': type, 'Content-Length': String(size), 'Accept-Ranges': 'bytes' },
    });
  }
  const match = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
  let start = -1;
  let end = size - 1;
  if (match && match[1] !== '') {
    start = Number(match[1]);
    if (match[2] !== '') end = Math.min(Number(match[2]), size - 1);
  } else if (match && match[2] !== '') {
    // "bytes=-500": 500 byte cuối.
    start = Math.max(0, size - Number(match[2]));
  }
  if (start < 0 || start >= size || start > end) {
    return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
  }
  return new Response(blob.slice(start, end + 1, type), {
    status: 206,
    headers: {
      'Content-Type': type,
      'Content-Length': String(end - start + 1),
      'Content-Range': `bytes ${start}-${end}/${size}`,
      'Accept-Ranges': 'bytes',
    },
  });
}

// Màn chờ: lá Bồ-đề trên nền nâu đêm, vẽ sẵn trong index.html để hiện ngay khi mở trang.

const FADE_MS = 600;

/** Mở trang xong: màn chờ mờ đi (lá, chữ trước, rồi nền) rồi gỡ khỏi trang, như lúc rời màn chờ bên Android. */
export function hideSplash(): void {
  const splash = document.getElementById('splash');
  if (!splash) return;
  splash.classList.add('leaving');
  window.setTimeout(() => splash.remove(), FADE_MS);
}

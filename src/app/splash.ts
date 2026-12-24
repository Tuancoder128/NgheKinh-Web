// Màn chờ: lá Bồ-đề trên nền nâu đêm, vẽ sẵn trong index.html để hiện ngay khi mở trang. Mở xong thì mờ đi rồi gỡ khỏi
// trang (App.tsx); trang đang mở mà tự chuyển sang bản mới (update.ts) thì che lên lại.

const FADE_MS = 600;

const splash = document.getElementById('splash');
const label = splash?.querySelector('.label');
const app = document.getElementById('app');
let removal: number | undefined;

/** Mở trang: màn chờ mờ đi (lá, chữ trước, rồi nền), như lúc rời màn chờ bên Android. */
export function hideSplash(): void {
  if (!splash) return;
  splash.classList.add('leaving');
  if (app) app.inert = false;
  window.clearTimeout(removal);
  removal = window.setTimeout(() => splash.remove(), FADE_MS);
}

/** Che cả trang bằng màn chờ, kèm lời báo [message]; trang bên dưới không bấm, không Tab tới được. */
export function showSplash(message: string): void {
  if (!splash || !label) return;
  window.clearTimeout(removal);
  // Lời báo "mở chậm" của lần mở trước (kịch bản trong index.html) không còn đúng.
  splash.querySelector('.help')?.remove();
  splash.classList.remove('leaving', 'helping');
  splash.classList.add('updating');
  if (app) app.inert = true;
  if (!splash.isConnected) document.body.prepend(splash);
  label.textContent = message;
}

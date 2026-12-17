import { render } from 'preact';
import '@fontsource/noto-serif/latin-600.css';
import '@fontsource/noto-serif/latin-ext-600.css';
import '@fontsource/noto-serif/vietnamese-600.css';
import './styles/theme.css';
import { App } from './app/App';
import { startAppearance } from './app/appearance';
import { startInstallHelp } from './app/install';
import { startNavigation } from './app/nav';
import { startPlaybackWiring } from './app/playbackWiring';
import { startRestoreLink } from './app/restoreLink';
import { loadCatalog } from './data/catalog';
import { startNetworkMonitor } from './data/network';
import { askToKeepData } from './data/userData';
import { startMediaSession } from './player/mediaSession';
import { startChantLengths } from './reading/chantLines';

startAppearance();
// Trình duyệt có thể báo "thêm vào màn hình chính được" ngay lúc mở trang: nghe trước khi vẽ.
startInstallHelp();
// Đường dẫn bản sao (#/lay-lai/…) không phải một màn hình: lấy dữ liệu ra khỏi địa chỉ trước khi dựng các màn hình.
startRestoreLink();
startNavigation();
startNetworkMonitor();
startMediaSession();
startPlaybackWiring();
void loadCatalog();
startChantLengths();

render(<App />, document.getElementById('app')!);

// Xin giữ dữ liệu của bác (bài đã lưu, chỗ tụng dở, lịch công phu) lâu dài, không bị xoá khi máy thiếu chỗ.
askToKeepData();

// Service worker giữ sẵn trang và danh mục kinh, để mở được cả khi không có mạng (chỉ ở bản đã build).
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch((error: unknown) => console.warn('Không cài được service worker', error));
  });
}

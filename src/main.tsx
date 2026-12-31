import { render } from 'preact';
import '@fontsource/noto-serif/latin-600.css';
import '@fontsource/noto-serif/latin-ext-600.css';
import '@fontsource/noto-serif/vietnamese-600.css';
import './styles/theme.css';
import { reopenRecentChant } from './app/actions';
import { App } from './app/App';
import { startAppearance } from './app/appearance';
import { startInstallHelp } from './app/install';
import { startInstallNudge, takeAddMark } from './app/installNudge';
import { startNavigation } from './app/nav';
import { startNoZoom } from './app/noZoom';
import { startAutoOpenInBrowser } from './app/openInBrowser';
import { startPlaybackWiring } from './app/playbackWiring';
import { startPushReminder } from './app/pushReminder';
import { startRestoreLink } from './app/restoreLink';
import { startUpdateWatch } from './app/update';
import { startViewportGapFix } from './app/viewportGap';
import { loadCatalog } from './data/catalog';
import { startNetworkMonitor } from './data/network';
import { askToKeepData } from './data/userData';
import { startMediaSession } from './player/mediaSession';
import { startChantLengths } from './reading/chantLines';

startAppearance();
// Không cho phóng to cả trang (chụm hai ngón trên iPhone, Ctrl + lăn chuột, Ctrl + "+"): xem src/app/noZoom.ts.
startNoZoom();
// iPhone mở từ biểu tượng trên màn hình chính: các lớp fixed có khi dừng cách đáy một khoảng, kéo chúng xuống tới đáy.
startViewportGapFix();
// Trình duyệt có thể báo "thêm vào màn hình chính được" ngay lúc mở trang: nghe trước khi vẽ.
startInstallHelp();
// Bấm đường dẫn trong Zalo, Facebook…: tự mở bằng Chrome (Android), Safari (iPhone). Gọi trước khi đường dẫn bản sao
// (#/lay-lai/…) bị lấy ra khỏi địa chỉ, để bản sao đi theo sang trình duyệt.
startAutoOpenInBrowser();
// iPhone, vừa từ Zalo, Messenger… sang Safari để thêm vào màn hình chính: lấy dấu đó ra khỏi địa chỉ.
takeAddMark();
// Có bản mới thì báo cho bác bấm "Tải lại" (chỉ ở bản đã build). Hỏi ngay từ đầu, trong lúc trang còn đang dựng.
const hasServiceWorker = import.meta.env.PROD && 'serviceWorker' in navigator;
if (hasServiceWorker) startUpdateWatch();
// Mở trang trơn (biểu tượng trên màn hình chính, địa chỉ trang), không phải đường dẫn tới một bài hay đường dẫn bản sao.
const openedPlain = /^#?\/?$/.test(location.hash);
// Đường dẫn bản sao (#/lay-lai/…) không phải một màn hình: lấy dữ liệu ra khỏi địa chỉ trước khi dựng các màn hình.
startRestoreLink();
startNavigation();
// Trang vừa bị tắt giữa lúc bác đang tụng mà bác mở lại ngay: vào thẳng bài đó, đúng chỗ.
if (openedPlain) reopenRecentChant();
startInstallNudge();
startNetworkMonitor();
startMediaSession();
startPlaybackWiring();
void loadCatalog();
startChantLengths();
// Nhắc tụng kinh đúng giờ: báo máy chủ khi bác đổi giờ, để sẵn bài đang tụng dở cho lời nhắc.
startPushReminder();

render(<App />, document.getElementById('app')!);

// Tải sẵn nét chữ của tiêu đề popup (cả hai tệp: chữ a, chữ ạ), kẻo popup đầu tiên mở ra rồi chữ mới đổi phông, các nút
// bên dưới xê dịch.
window.addEventListener('load', () => void document.fonts.load('800 1em "Popup Serif"', 'aạ').catch(() => {}));

// Xin giữ dữ liệu của bác (bài đã lưu, chỗ tụng dở, lịch công phu) lâu dài, không bị xoá khi máy thiếu chỗ.
askToKeepData();

// Service worker giữ sẵn trang và danh mục kinh, để mở được cả khi không có mạng.
if (hasServiceWorker) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch((error: unknown) => console.warn('Không cài được service worker', error));
  });
}

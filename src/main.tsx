import { render } from 'preact';
import '@fontsource/noto-serif/latin-600.css';
import '@fontsource/noto-serif/latin-ext-600.css';
import '@fontsource/noto-serif/vietnamese-600.css';
import './styles/theme.css';
import { App } from './app/App';
import { startAppearance } from './app/appearance';
import { startNavigation } from './app/nav';
import { startPlaybackWiring } from './app/playbackWiring';
import { loadCatalog } from './data/catalog';
import { startNetworkMonitor } from './data/network';
import { startMediaSession } from './player/mediaSession';
import { startChantLengths } from './reading/chantLines';

startAppearance();
startNavigation();
startNetworkMonitor();
startMediaSession();
startPlaybackWiring();
void loadCatalog();
startChantLengths();

render(<App />, document.getElementById('app')!);

// Service worker giữ sẵn trang và danh mục kinh, để mở được cả khi không có mạng (chỉ ở bản đã build).
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch((error: unknown) => console.warn('Không cài được service worker', error));
  });
}

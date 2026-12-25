import { useEffect, useLayoutEffect, useRef } from 'preact/hooks';
import { catalogIndex } from '../data/catalog';
import { BiographyScreen } from '../ui/screens/BiographyScreen';
import { CategoryScreen, SharedTrackScreen } from '../ui/screens/CategoryScreen';
import { ChantScreen } from '../ui/screens/ChantScreen';
import { HomeScreen } from '../ui/screens/HomeScreen';
import { LibraryScreen } from '../ui/screens/LibraryScreen';
import { PrayerScreen } from '../ui/screens/PrayerScreen';
import { SearchScreen } from '../ui/screens/SearchScreen';
import { SettingsScreen } from '../ui/screens/SettingsScreen';
import { SpotlightScreen } from '../ui/screens/SpotlightScreen';
import { VideoScreen } from '../ui/screens/VideoScreen';
import { VideoHost } from '../ui/components/YouTubeEmbed';
import { overlays, screens, scrollOffsets, tabReselect, type Route, type ScreenEntry } from './nav';

/** Màn của bốn tab ở thanh điều hướng: đổi tab thì tiêu điểm ở lại nút tab, không nhảy vào màn. */
const TAB_ROUTES = new Set<Route['name']>(['home', 'search', 'library', 'settings']);

/** Đã vẽ xong lần đầu: từ đây, màn nào mới mở thì đưa tiêu điểm tới tên màn (lúc mới mở trang thì không). */
let appStarted = false;

/**
 * Các màn hình đã mở, chồng lên nhau như back stack bên Android. Màn dưới vẫn giữ nguyên (chữ đang gõ, chỗ đang cuộn),
 * chỉ ẩn đi; quay lại thì hiện đúng như lúc rời.
 */
export function ScreenStack() {
  const list = screens.value;
  const top = list[list.length - 1];
  // Có lớp phủ (màn đang phát, bảng kéo lên, hộp hỏi) che lên thì các màn bên dưới không bấm, không Tab tới được, trình
  // đọc màn hình cũng không đọc.
  const covered = overlays.value.length > 0;
  useEffect(() => {
    document.title = top ? titleOf(top.route) : 'Nghe Kinh';
  }, [top]);
  useEffect(() => {
    appStarted = true;
  }, []);
  return (
    <main class="screens" inert={covered}>
      {/*
       * Trình phát YouTube dùng chung, đặt đè lên khung video của màn video đang mở (xem YouTubeEmbed.tsx). Đứng trước các
       * màn: phím Tab, trình đọc màn hình tới video trước danh sách video, như thứ tự trên màn hình.
       */}
      <VideoHost atHome={top?.route.name === 'home'} />
      {list.map((entry) => (
        <ScreenFrame key={entry.key} entry={entry} active={entry === top} />
      ))}
    </main>
  );
}

/**
 * Đưa tiêu điểm tới tên màn (thẻ h1), để trình đọc màn hình đọc ngay màn vừa mở và phím Tab đi tiếp từ đầu màn. Không
 * cuộn trang; tên màn không phải nút nên không có viền tiêu điểm.
 */
function focusTitle(frame: HTMLElement | null): void {
  if (!frame || frame.hidden || frame.closest('[inert]')) return;
  const title = frame.querySelector<HTMLElement>('h1');
  if (!title) return;
  if (!title.hasAttribute('tabindex')) title.tabIndex = -1;
  title.focus({ preventScroll: true });
}

function ScreenFrame({ entry, active }: { entry: ScreenEntry; active: boolean }) {
  const frame = useRef<HTMLDivElement>(null);
  const scroller = () => frame.current?.querySelector<HTMLElement>('.screen-scroll') ?? null;

  // Chỗ đang cuộn: màn bị ẩn (display: none) thì trình duyệt có thể quên, nên tự nhớ để trả lại khi hiện.
  useLayoutEffect(() => {
    if (!active) return;
    const element = scroller();
    const top = scrollOffsets.get(entry.key) ?? 0;
    if (element && element.scrollTop !== top) element.scrollTop = top;
  }, [active]);

  // Mở màn mới (bài tụng, chủ đề, tiểu sử…): tiêu điểm tới tên màn. Quay lại màn cũ thì nav.ts trả tiêu điểm về nút đã
  // bấm để mở màn vừa đóng.
  useEffect(() => {
    if (!active || !appStarted || TAB_ROUTES.has(entry.route.name)) return;
    const timer = window.setTimeout(() => focusTitle(frame.current), 0);
    return () => window.clearTimeout(timer);
  }, []);

  // Bấm lại tab đang xem: cuộn về đầu.
  const reselect = tabReselect.value;
  const seenReselect = useRef(reselect.count);
  useEffect(() => {
    if (reselect.count === seenReselect.current) return;
    seenReselect.current = reselect.count;
    if (active && reselect.tab === entry.route.name) scroller()?.scrollTo({ top: 0, behavior: 'smooth' });
  }, [reselect]);

  return (
    <div
      ref={frame}
      class="screen"
      hidden={!active}
      onScrollCapture={(event) => {
        const target = event.target as HTMLElement;
        if (active && target.classList?.contains('screen-scroll')) scrollOffsets.set(entry.key, target.scrollTop);
      }}
    >
      <RouteView route={entry.route} screenKey={entry.key} active={active} />
    </div>
  );
}

function RouteView({ route, screenKey, active }: { route: Route; screenKey: number; active: boolean }) {
  switch (route.name) {
    case 'home':
      return <HomeScreen />;
    case 'search':
      return <SearchScreen />;
    case 'library':
      return <LibraryScreen />;
    case 'settings':
      return <SettingsScreen />;
    case 'category':
      return <CategoryScreen id={route.id} />;
    case 'track':
      return <SharedTrackScreen id={route.id} />;
    case 'prayer':
      return <PrayerScreen id={route.id} screenKey={screenKey} active={active} />;
    case 'chant':
      return <ChantScreen id={route.id} resume={route.resume ?? false} screenKey={screenKey} active={active} />;
    case 'spotlight':
      return <SpotlightScreen id={route.id} active={active} />;
    case 'biography':
      return <BiographyScreen id={route.id} />;
    case 'videos':
      return <VideoScreen id={route.id} active={active} />;
  }
}

function titleOf(route: Route): string {
  switch (route.name) {
    case 'home':
      return 'Nghe Kinh';
    case 'search':
      return 'Tìm kiếm · Nghe Kinh';
    case 'library':
      return 'Của tôi · Nghe Kinh';
    case 'settings':
      return 'Cài đặt · Nghe Kinh';
    case 'category': {
      const title = catalogIndex.value?.categoryById.get(route.id)?.title;
      return title ? `${title} · Nghe Kinh` : 'Nghe Kinh';
    }
    case 'track': {
      const title = catalogIndex.value?.trackById.get(route.id)?.title;
      return title ? `${title} · Nghe Kinh` : 'Nghe Kinh';
    }
    case 'prayer': {
      const title = catalogIndex.value?.prayerById.get(route.id)?.title;
      return title ? `${title} · Nghe Kinh` : 'Văn khấn · Nghe Kinh';
    }
    case 'chant': {
      const title = catalogIndex.value?.chantById.get(route.id)?.title;
      return title ? `${title} · Nghe Kinh` : 'Tụng kinh · Nghe Kinh';
    }
    case 'spotlight': {
      const title = catalogIndex.value?.spotlightById.get(route.id)?.title;
      return title ? `${title} · Nghe Kinh` : 'Chuyên đề · Nghe Kinh';
    }
    case 'biography': {
      const person = catalogIndex.value?.biography(route.id)?.person;
      return person ? `${person.name} · Nghe Kinh` : 'Tiểu sử · Nghe Kinh';
    }
    case 'videos': {
      const title = catalogIndex.value?.youtubePlaylist(route.id)?.playlist.title;
      return title ? `${title} · Nghe Kinh` : 'Video · Nghe Kinh';
    }
  }
}

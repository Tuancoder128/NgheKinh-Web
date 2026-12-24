import { useEffect, useLayoutEffect, useRef } from 'preact/hooks';
import { catalogError, catalogIndex } from '../data/catalog';
import { chantingNow } from '../reading/practice';
import { AppBackdrop } from '../ui/components/AppBackdrop';
import { BottomNavBar } from '../ui/components/BottomNavBar';
import { InstallFab } from '../ui/components/InstallFab';
import { InstallSheet } from '../ui/components/InstallSheet';
import { MiniPlayer } from '../ui/components/MiniPlayer';
import { NetworkBanner } from '../ui/components/NetworkBanner';
import { RestoreLinkDialog } from '../ui/components/RestoreLinkDialog';
import { ResumeToast } from '../ui/components/ResumeToast';
import { ShareSheet } from '../ui/components/ShareSheet';
import { SnackbarHost } from '../ui/components/Snackbar';
import { BodhiLeaf } from '../ui/Icon';
import { PlayerOverlay } from '../ui/player/PlayerScreen';
import { overlays, screens } from './nav';
import { ScreenStack } from './ScreenStack';
import { hideSplash, showSplash } from './splash';
import { askingForUpdate, takingUpdate } from './update';
import './App.css';

/**
 * Khung trang (AppRoot bên Android): ảnh nền nằm yên, các màn hình ở giữa, dưới đáy là thẻ báo mạng, thanh phát nhỏ
 * và thanh điều hướng; màn đang phát trượt lên che tất cả; thông báo nổi trên cùng.
 */
export function App() {
  const index = catalogIndex.value;
  const error = catalogError.value;
  useSplash((index != null || error != null) && !askingForUpdate.value, takingUpdate.value);

  if (!index) return error ? <CatalogError message={error} /> : null;
  return (
    <div class="app">
      <AppBackdrop />
      <ScreenStack />
      <BottomChrome />
      <PlayerOverlay />
      {/* Bảng "Gửi cho người thân": mở từ màn đang phát, màn tụng kinh, màn văn khấn (src/app/share.ts); cũng là bảng
          "Gửi bản sao cho chính bác". */}
      <ShareSheet />
      {/* Bảng nhắc thêm Nghe Kinh vào màn hình chính, hiện đúng lúc bác cần (src/app/installNudge.ts). */}
      <InstallSheet />
      {/* Hộp hỏi lấy lại bản sao khi mở đường dẫn bản sao (src/app/restoreLink.ts). */}
      <RestoreLinkDialog />
      <SnackbarHost />
      <ResumeToast />
    </div>
  );
}

/**
 * Màn chờ che trang tới khi [ready] (đọc xong danh mục hay đọc lỗi, và hỏi xong có bản mới không); che lên lại lúc
 * [updating] (đang lấy bản mới, rồi trang tự mở lại).
 */
function useSplash(ready: boolean, updating: boolean): void {
  useEffect(() => {
    if (updating) showSplash('Đang mở bản mới của Nghe Kinh, bác chờ một chút nhé…');
    else if (ready) hideSplash();
  }, [ready, updating]);
}

/**
 * Các thanh ở đáy: nút nổi thêm Nghe Kinh vào màn hình chính (điện thoại, khi chưa thêm), thẻ báo mạng, thanh phát
 * nhỏ, thanh điều hướng. Chiều cao cả khối đo lúc chạy (biến
 * --bottom-chrome), để màn hình dừng ngay trên khối này và thông báo nổi lên trên nó. Màn đọc văn khấn, bài tụng
 * chiếm cả màn hình như bên Android: không có thanh điều hướng, thẻ báo mạng; đang tụng thì thanh phát nhỏ cũng ẩn,
 * cho người lớn tuổi khỏi bấm nhầm.
 */
function BottomChrome() {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const root = document.documentElement.style;
    const update = () => root.setProperty('--bottom-chrome', `${element.offsetHeight}px`);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const list = screens.value;
  const top = list[list.length - 1]?.route.name;
  const reading = top === 'prayer' || top === 'chant';
  // Lớp phủ che lên (màn đang phát, bảng kéo lên, hộp hỏi): các thanh ở đáy không bấm, không Tab tới được.
  const covered = overlays.value.length > 0;
  return (
    <div class={reading ? 'bottom-chrome bottom-chrome--reading' : 'bottom-chrome'} ref={ref} inert={covered}>
      {!reading && <InstallFab />}
      {!reading && <NetworkBanner />}
      {!chantingNow.value && <MiniPlayer />}
      {!reading && <BottomNavBar />}
    </div>
  );
}

/** Lần đầu mở mà chưa đọc được danh mục kinh (chưa có bản lưu sẵn, lại mất mạng). */
function CatalogError({ message }: { message: string }) {
  return (
    <div class="catalog-error" role="alert">
      <BodhiLeaf size={72} class="catalog-error__leaf" />
      <p class="t-title-medium">{message}</p>
      <button type="button" class="filled-button pressable catalog-error__button" onClick={() => location.reload()}>
        Tải lại trang
      </button>
    </div>
  );
}

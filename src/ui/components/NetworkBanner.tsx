import { useRef } from 'preact/hooks';
import { openStoredAudio } from '../../app/storedAudio';
import { closeNetworkNotice, networkNotice, type NetworkNotice } from '../../data/network';
import { cachedAudio } from '../../player/audioCache';
import { usePresence } from '../hooks';
import { Icon } from '../Icon';
import './NetworkBanner.css';

/**
 * Thẻ báo mạng ngay trên thanh phát nhỏ (NetworkBanner.kt bên Android): mất mạng thì báo và chỉ cách bật lại; có mạng
 * trở lại thì báo vài giây rồi tự ẩn. Thẻ mở ra, thu lại từ từ.
 */
export function NetworkBanner() {
  const notice = networkNotice.value;
  // Giữ điều vừa báo, để lúc thẻ đang thu lại vẫn còn chữ.
  const last = useRef<NetworkNotice | null>(notice);
  if (notice) last.current = notice;
  const { mounted, shown } = usePresence(notice != null, 300);
  const content = notice ?? last.current;
  return (
    // Vùng này luôn có sẵn, để máy đọc màn hình đọc lên ngay khi thẻ hiện hay đổi lời.
    <div class={shown ? 'net-banner net-banner--shown' : 'net-banner'} role="status" aria-live="polite">
      <div class="net-banner__clip">
        {mounted && content && (
          <div class="net-banner__card">{content === 'offline' ? <OfflineContent /> : <BackOnlineContent />}</div>
        )}
      </div>
    </div>
  );
}

function OfflineContent() {
  const count = Object.keys(cachedAudio.value).length;
  return (
    <div class="net-banner__offline">
      <Icon name="wifiOff" size={28} class="net-banner__icon" />
      <div class="net-banner__text">
        <p class="t-title-medium net-banner__title">Điện thoại đang không có mạng</p>
        <p class="t-body-large">
          {count > 0
            ? `Bác vẫn tụng kinh, đọc văn khấn và nghe được ${count} bài có sẵn trong máy. Muốn nghe bài khác, xem video thì bật Wi-Fi hoặc 4G nhé.`
            : 'Bác vẫn tụng kinh, đọc văn khấn được. Muốn nghe kinh, xem video thì bật Wi-Fi hoặc 4G nhé.'}
        </p>
        {count > 0 && (
          <button type="button" class="outlined-button pressable net-banner__stored" onClick={openStoredAudio}>
            <Icon name="headphones" size={22} />
            Xem bài nghe được
          </button>
        )}
      </div>
      <button type="button" class="icon-button pressable" onClick={closeNetworkNotice} aria-label="Đóng thông báo">
        <Icon name="close" size={26} />
      </button>
    </div>
  );
}

function BackOnlineContent() {
  return (
    <div class="net-banner__online">
      <Icon name="wifi" size={28} class="net-banner__online-icon" />
      <p class="t-title-medium net-banner__title">Điện thoại đã có mạng trở lại</p>
    </div>
  );
}

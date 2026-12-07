import { currentTab, selectTab, type Tab } from '../../app/nav';
import { Icon, type IconName } from '../Icon';
import './BottomNavBar.css';

const TABS: readonly { tab: Tab; label: string; icon: IconName }[] = [
  { tab: 'home', label: 'Trang chủ', icon: 'home' },
  { tab: 'search', label: 'Tìm kiếm', icon: 'search' },
  { tab: 'library', label: 'Của tôi', icon: 'person' },
  { tab: 'settings', label: 'Cài đặt', icon: 'settings' },
];

/**
 * Thanh điều hướng nổi ở đáy (BottomNavBar.kt bên Android): bo tròn, icon to, tên mục bên dưới; mục đang chọn sáng
 * vàng, có quầng sáng mờ phía sau và vệt sáng ở mép dưới, trượt theo khi đổi mục.
 */
export function BottomNavBar() {
  const selected = currentTab.value;
  const lit = TABS.findIndex((item) => item.tab === selected);
  return (
    <nav class="nav-bar" aria-label="Các mục chính" style={{ '--lit': String(Math.max(0, lit)) }}>
      <div class="nav-bar__body">
        <span class="nav-bar__haze" aria-hidden="true" />
        {TABS.slice(1).map((item, i) => (
          <span key={item.tab} class="nav-bar__divider" style={{ left: `${(i + 1) * 25}%` }} aria-hidden="true" />
        ))}
        {TABS.map((item) => {
          const isSelected = item.tab === selected;
          return (
            <button
              key={item.tab}
              type="button"
              class={isSelected ? 'nav-bar__item nav-bar__item--selected' : 'nav-bar__item'}
              aria-current={isSelected ? 'page' : undefined}
              onClick={() => selectTab(item.tab)}
            >
              <Icon name={item.icon} size={26} />
              <span class="nav-bar__label">{item.label}</span>
            </button>
          );
        })}
      </div>
      <span class="nav-bar__glow" aria-hidden="true" />
      <span class="nav-bar__glow-core" aria-hidden="true" />
    </nav>
  );
}

import { computed, effect, signal } from '@preact/signals';
import { APP_TEXT_SIZES, appTextSize, themeMode } from '../data/userData';

// Giao diện sáng / tối và cỡ chữ của cả trang (thẻ "Giao diện", "Cỡ chữ" ở tab Cài đặt), như AppNightMode.kt bên
// Android: đổi là áp dụng ngay, không phải tải lại trang.

const systemDark = window.matchMedia('(prefers-color-scheme: dark)');
const prefersDark = signal(systemDark.matches);

/** Đang dùng giao diện tối: chọn "Tối", hay chọn "Theo máy" mà máy đang để tối. */
export const isDarkTheme = computed(
  () => themeMode.value === 'DARK' || (themeMode.value === 'SYSTEM' && prefersDark.value),
);

/** Màu thanh trạng thái của điện thoại (thẻ meta theme-color) trên trang thường; màn đang phát tự đặt màu riêng. */
export const PAGE_BAR_COLORS = { dark: '#201A15', light: '#FBF6EE' } as const;

let themeColorMeta: HTMLMetaElement | null = null;

/** Tô thanh trạng thái (và thanh địa chỉ của trình duyệt trên điện thoại) bằng [color]. */
export function setStatusBarColor(color: string): void {
  themeColorMeta ??= document.querySelector('meta[name="theme-color"]');
  if (themeColorMeta && themeColorMeta.content !== color) themeColorMeta.content = color;
}

export function startAppearance(): void {
  systemDark.addEventListener('change', (event) => {
    prefersDark.value = event.matches;
  });
  effect(() => {
    const root = document.documentElement;
    root.dataset.theme = isDarkTheme.value ? 'dark' : 'light';
    root.style.setProperty('--text-scale', String(APP_TEXT_SIZES[appTextSize.value]));
  });
}

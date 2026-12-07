import './AppBackdrop.css';

/** Ba gợn nước dưới hoa sen, ngắn dần: [y, từ x, tới x, độ đậm]. */
const RIPPLES: readonly [number, number, number, number][] = [
  [66, 8, 112, 0.85],
  [70, 28, 92, 0.6],
  [74, 44, 76, 0.38],
];

/**
 * Nền sau các màn hình chính (AppBackdrop.kt bên Android), giản dị cho dịu mắt: màu nền trơn, ánh sáng ấm rất nhẹ toả
 * từ giữa mép trên, và một đoá sen nét mảnh trên mặt nước, màu vàng đồng mờ, nằm giữa ngay trên các thanh ở đáy. Nền
 * nằm yên, danh sách cuộn bên trên.
 */
export function AppBackdrop() {
  return (
    <div class="app-backdrop" aria-hidden="true">
      <svg class="app-backdrop__lotus" viewBox="0 0 120 76" focusable="false">
        <defs>
          {RIPPLES.map(([, from, to], i) => (
            <linearGradient key={i} id={`backdrop-ripple-${i}`} gradientUnits="userSpaceOnUse" x1={from} x2={to} y1="0" y2="0">
              <stop offset="0" stop-color="currentColor" stop-opacity="0" />
              <stop offset="0.5" stop-color="currentColor" />
              <stop offset="1" stop-color="currentColor" stop-opacity="0" />
            </linearGradient>
          ))}
        </defs>
        <g fill="none" stroke="currentColor" stroke-width="0.55" stroke-linecap="round" stroke-linejoin="round">
          {/* Cánh giữa, cao nhất. */}
          <path d="M60 62C49 54 45 36 49 24C52 16 56 11 60 8C64 11 68 16 71 24C75 36 71 54 60 62Z" />
          {/* Hai cánh vươn lên hai bên, nét dừng ở chỗ khuất sau cánh giữa. */}
          <path d="M57 62C42 60 32 46 30 20C38 23 44 29 47.6 37M63 62C78 60 88 46 90 20C82 23 76 29 72.4 37" />
          {/* Hai cánh dưới xoè ngang, nét dừng ở chỗ khuất sau hai cánh trên. */}
          <path d="M56 63C38 66 20 58 10 40C20 42 32 46 41.6 53.8M64 63C82 66 100 58 110 40C100 42 88 46 78.4 53.8" />
          {/* Gân giữa các cánh. */}
          <path
            stroke-opacity="0.57"
            stroke-width="0.45"
            d="M60 56C59 44 59 28 60 16M50 57C42 52 36 40 33 27M70 57C78 52 84 40 87 27M47 60C36 58 25 52 16 44M73 60C84 58 95 52 104 44"
          />
          {/* Mặt nước: ba gợn ngắn dần. */}
          {RIPPLES.map(([y, from, to, alpha], i) => (
            <path key={i} stroke={`url(#backdrop-ripple-${i})`} stroke-opacity={alpha} d={`M${from} ${y}H${to}`} />
          ))}
        </g>
      </svg>
    </div>
  );
}

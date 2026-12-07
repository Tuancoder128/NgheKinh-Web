import './Spinner.css';

/** Vòng xoay chờ tải (CircularProgressIndicator bên Android). */
export function Spinner({ size, stroke, color }: { size: number; stroke: number; color: string }) {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  return (
    <svg class="spinner" width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="progressbar" aria-label="Đang tải">
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke={color}
        stroke-width={stroke}
        stroke-linecap="round"
        stroke-dasharray={`${circumference * 0.7} ${circumference}`}
      />
    </svg>
  );
}

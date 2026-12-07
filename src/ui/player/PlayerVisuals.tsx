import { useRef, useState } from 'preact/hooks';
import { formatClock } from '../../domain/text';
import { PLAYER_CREAM, PLAYER_GOLD } from '../../player/palette';
import { BO_DE_PATHS, Icon, type IconName } from '../Icon';
import { Spinner } from '../components/Spinner';
import { useElementSize } from '../hooks';

// Hình vẽ của màn đang phát (như PlayerVisuals.kt bên Android): nền theo màu bài, lá Bồ-đề trong vòng vàng, thanh tua,
// nút điều khiển và thanh công cụ.

/** Lá Bồ-đề mờ trang trí: ô vuông [size] px, góc trên trái ở ([x], [y]), xoay [rotate] độ quanh tâm ô. */
function BackdropLeaf({ x, y, size, rotate, alpha }: { x: number; y: number; size: number; rotate: number; alpha: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${rotate} ${size / 2} ${size / 2}) scale(${size / 24})`}>
      <g style={{ color: 'var(--pl-leaf)' }} opacity={alpha} dangerouslySetInnerHTML={{ __html: BO_DE_PATHS }} />
    </g>
  );
}

/**
 * Nền màn đang phát: màu bài đậm dần từ trên xuống, nắng rọi góc trên, đốm sáng nhoè, vạt sáng và hai sợi chỉ vàng ở đáy,
 * ba lá Bồ-đề mờ ở góc.
 */
export function PlayerBackdrop() {
  const [ref, { width: w, height: h }] = useElementSize<HTMLDivElement>();
  const bokeh: [number, number, number][] = [
    [w * 0.86, h * 0.4, 30],
    [w * 0.95, h * 0.5, 18],
    [w * 0.08, h * 0.6, 24],
    [w * 0.78, h * 0.63, 14],
  ];
  const thread = (drop: number) =>
    `M0 ${h - 48 + drop} C${w * 0.35} ${h - 8 + drop} ${w * 0.62} ${h - 112 + drop} ${w} ${h - 122 + drop}`;
  return (
    <div ref={ref} class="player-backdrop" aria-hidden="true">
      {w > 0 && (
        <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
          <defs>
            <linearGradient id="pb-shade" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" style={{ stopColor: 'var(--pl-top)' }} />
              <stop offset="0.5" style={{ stopColor: 'var(--pl-middle)' }} />
              <stop offset="1" style={{ stopColor: 'var(--pl-bottom)' }} />
            </linearGradient>
            <radialGradient id="pb-sun" gradientUnits="userSpaceOnUse" cx={w * 0.18} cy={0} r={w * 0.95}>
              <stop offset="0" style={{ stopColor: 'var(--pl-light)', stopOpacity: 0.35 }} />
              <stop offset="1" style={{ stopColor: 'var(--pl-light)', stopOpacity: 0 }} />
            </radialGradient>
            <radialGradient id="pb-haze">
              <stop offset="0" style={{ stopColor: 'var(--pl-light)', stopOpacity: 0.19 }} />
              <stop offset="1" style={{ stopColor: 'var(--pl-light)', stopOpacity: 0 }} />
            </radialGradient>
            <linearGradient id="pb-swell" gradientUnits="userSpaceOnUse" x1="0" y1={h - 130} x2="0" y2={h}>
              <stop offset="0" style={{ stopColor: 'var(--pl-light)', stopOpacity: 0.12 }} />
              <stop offset="1" style={{ stopColor: 'var(--pl-light)', stopOpacity: 0 }} />
            </linearGradient>
            <linearGradient id="pb-thread" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={w} y2="0">
              <stop offset="0" stop-color={PLAYER_GOLD} stop-opacity="0" />
              <stop offset="0.45" stop-color={PLAYER_GOLD} stop-opacity="0.45" />
              <stop offset="1" stop-color={PLAYER_GOLD} stop-opacity="0.15" />
            </linearGradient>
          </defs>
          <rect width={w} height={h} fill="url(#pb-shade)" />
          <rect width={w} height={h} fill="url(#pb-sun)" />
          {bokeh.map(([cx, cy, r]) => (
            <circle cx={cx} cy={cy} r={r} fill="url(#pb-haze)" />
          ))}
          <path
            d={`M0 ${h - 60} C${w * 0.35} ${h - 20} ${w * 0.6} ${h - 120} ${w} ${h - 130} L${w} ${h} L0 ${h} Z`}
            fill="url(#pb-swell)"
          />
          <path d={thread(0)} fill="none" stroke="url(#pb-thread)" stroke-width="1.2" />
          <path d={thread(22)} fill="none" stroke="url(#pb-thread)" stroke-width="1.2" opacity="0.6" />
          <BackdropLeaf x={w - 230 + 70} y={-50} size={230} rotate={205} alpha={0.5} />
          <BackdropLeaf x={w - 150 + 60} y={170} size={150} rotate={240} alpha={0.32} />
          <BackdropLeaf x={-72} y={h / 2 - 85 + 30} size={170} rotate={55} alpha={0.4} />
        </svg>
      )}
    </div>
  );
}

/**
 * Lá Bồ-đề thật trong vòng tròn vàng ánh kim: vầng sáng, vòng vàng đậm nhạt quanh vòng, dải lụa mỏng vắt ngang. Cạnh
 * vòng bằng 84% cạnh ngắn của khung; đang phát thì cả khối "thở" nhẹ.
 */
export function LeafArtwork({ breathing }: { breathing: boolean }) {
  const [ref, { width: w, height: h }] = useElementSize<HTMLDivElement>();
  const ring = Math.min(w, h) * 0.84;
  const r = ring / 2;
  const x = w / 2;
  const y = h / 2;
  const edge = `M0 ${y + 0.12 * r} C${x - 0.55 * r} ${y + 0.02 * r} ${x + 0.15 * r} ${y + r} ${w} ${y + 0.55 * r}`;
  const ribbon =
    `${edge} L${w} ${y + 0.66 * r} ` +
    `C${x + 0.15 * r} ${y + 1.12 * r} ${x - 0.55 * r} ${y + 0.18 * r} 0 ${y + 0.27 * r} Z`;
  return (
    <div ref={ref} class={breathing ? 'leaf-art leaf-art--breathing' : 'leaf-art'} aria-hidden="true">
      {ring > 0 && (
        <>
          <span class="leaf-art__glow" style={{ width: `${ring}px`, height: `${ring}px` }} />
          <span class="leaf-art__ring leaf-art__ring--halo" style={{ width: `${ring + 8}px`, height: `${ring + 8}px` }} />
          <span class="leaf-art__ring leaf-art__ring--thin" style={{ width: `${ring + 1.6}px`, height: `${ring + 1.6}px` }} />
          <svg class="leaf-art__silk" width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
            <defs>
              <linearGradient id="la-silk" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={w} y2="0">
                <stop offset="0" stop-color={PLAYER_CREAM} stop-opacity="0" />
                <stop offset="0.4" stop-color={PLAYER_CREAM} stop-opacity="0.1" />
                <stop offset="0.75" stop-color={PLAYER_GOLD} stop-opacity="0.14" />
                <stop offset="1" stop-color={PLAYER_GOLD} stop-opacity="0" />
              </linearGradient>
              <linearGradient id="la-thread" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={w} y2="0">
                <stop offset="0" stop-color={PLAYER_GOLD} stop-opacity="0" />
                <stop offset="0.35" stop-color={PLAYER_GOLD} stop-opacity="0.55" />
                <stop offset="0.7" stop-color={PLAYER_GOLD} stop-opacity="0.7" />
                <stop offset="1" stop-color={PLAYER_GOLD} stop-opacity="0" />
              </linearGradient>
            </defs>
            <path d={ribbon} fill="url(#la-silk)" />
            <path d={edge} fill="none" stroke="url(#la-thread)" stroke-width="1.4" />
          </svg>
          <img
            class="leaf-art__leaf"
            src="./images/la-bo-de.webp"
            alt=""
            draggable={false}
            style={{ width: `${ring * 0.72}px`, height: `${ring * 0.72}px` }}
          />
        </>
      )}
    </div>
  );
}

interface GoldenSeekBarProps {
  positionMs: number;
  durationMs: number;
  onSeekTo: (ms: number) => void;
}

/** Thanh tua màu kem: kéo nút tròn hay chạm vào thanh để tới chỗ cần nghe; dưới thanh là giờ đang nghe và độ dài bài. */
export function GoldenSeekBar({ positionMs, durationMs, onSeekTo }: GoldenSeekBarProps) {
  const [seekFraction, setSeekFraction] = useState<number | null>(null);
  const track = useRef<HTMLDivElement>(null);
  const enabled = durationMs > 0;
  const progress = enabled ? Math.min(1, Math.max(0, positionMs / durationMs)) : 0;
  const value = seekFraction ?? progress;
  const fractionAt = (clientX: number) => {
    const rect = track.current!.getBoundingClientRect();
    return Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
  };
  const onPointerDown = (event: PointerEvent) => {
    if (!enabled) return;
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    setSeekFraction(fractionAt(event.clientX));
  };
  const onPointerMove = (event: PointerEvent) => {
    if (seekFraction == null) return;
    setSeekFraction(fractionAt(event.clientX));
  };
  const onPointerUp = (event: PointerEvent) => {
    if (seekFraction == null) return;
    onSeekTo(fractionAt(event.clientX) * durationMs);
    setSeekFraction(null);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (!enabled) return;
    const steps: Record<string, number> = { ArrowLeft: -10_000, ArrowDown: -10_000, ArrowRight: 10_000, ArrowUp: 10_000 };
    if (event.key in steps) onSeekTo(positionMs + steps[event.key]);
    else if (event.key === 'Home') onSeekTo(0);
    else if (event.key === 'End') onSeekTo(durationMs);
    else return;
    event.preventDefault();
  };
  const shownMs = seekFraction != null ? seekFraction * durationMs : positionMs;
  return (
    <div class="seek">
      <div
        class={enabled ? 'seek__area' : 'seek__area seek__area--disabled'}
        role="slider"
        tabIndex={enabled ? 0 : -1}
        aria-label="Vị trí đang nghe"
        aria-valuemin={0}
        aria-valuemax={Math.round(durationMs / 1000)}
        aria-valuenow={Math.round(shownMs / 1000)}
        aria-valuetext={formatClock(shownMs)}
        aria-disabled={!enabled}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => setSeekFraction(null)}
        onKeyDown={onKeyDown}
      >
        <div ref={track} class="seek__track">
          <div class="seek__fill" style={{ width: `${value * 100}%` }} />
          <div class="seek__thumb" style={{ left: `${value * 100}%` }} />
        </div>
      </div>
      <div class="seek__times">
        <span>{formatClock(shownMs)}</span>
        <span>{enabled ? formatClock(durationMs) : '--:--'}</span>
      </div>
    </div>
  );
}

interface ControlButtonProps {
  icon: IconName;
  label: string;
  iconSize: number;
  onClick: () => void;
  enabled?: boolean;
}

export function PlayerControlButton({ icon, label, iconSize, onClick, enabled = true }: ControlButtonProps) {
  return (
    <button
      type="button"
      class="player-control pressable"
      style={{ width: `${iconSize + 16}px`, height: `${iconSize + 16}px` }}
      onClick={onClick}
      disabled={!enabled}
      aria-label={label}
    >
      <Icon name={icon} size={iconSize} />
    </button>
  );
}

export function PlayPauseButton({ isPlaying, isBuffering, onClick }: { isPlaying: boolean; isBuffering: boolean; onClick: () => void }) {
  return (
    <button type="button" class="play-pause pressable" onClick={onClick} aria-label={isPlaying ? 'Tạm dừng' : 'Phát'}>
      {isBuffering ? (
        <Spinner size={32} stroke={3} color="var(--pl-on-cream)" />
      ) : (
        <Icon name={isPlaying ? 'pause' : 'playArrow'} size={44} />
      )}
    </button>
  );
}

export interface ToolbarAction {
  icon: IconName;
  label: string;
  active: boolean;
  onClick: () => void;
}

/** Thanh công cụ ở đáy: Lặp, Tốc độ, Hẹn giờ, Danh sách; cách nào đang bật thì màu vàng. */
export function PlayerToolbar({ actions }: { actions: ToolbarAction[] }) {
  return (
    <div class="player-toolbar">
      {actions.map((action, index) => (
        <>
          {index > 0 && <span class="player-toolbar__divider" />}
          <button
            type="button"
            class={action.active ? 'player-toolbar__button player-toolbar__button--active pressable' : 'player-toolbar__button pressable'}
            onClick={action.onClick}
          >
            <Icon name={action.icon} size={28} />
            <span class="t-body-medium">{action.label}</span>
          </button>
        </>
      ))}
    </div>
  );
}

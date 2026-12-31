import { useLayoutEffect, useRef } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import { catalogIndex } from '../../data/catalog';
import type { Track } from '../../data/model';
import { chantOf } from '../../data/sutraPairs';
import { formatLength } from '../../domain/text';
import { BO_DE_PATHS, Icon } from '../Icon';
import { PlayingBars } from '../components/Artwork';
import { Sheet, SheetCloseButton, SheetHeader } from '../components/Sheet';
import { useOverlay } from '../hooks';

// Bảng kéo lên của màn đang phát (như PlayerSheets.kt bên Android): nền theo màu bài, hoa sen vàng ở tiêu đề, mỗi lựa
// chọn là một thẻ to, dòng đang chọn sáng vàng.

/** Hoa sen vàng nhỏ ở tiêu đề bảng (GoldenLotus bên Android). */
export function GoldenLotus({ size }: { size: number }) {
  const edge = { stroke: '#6E4210', 'stroke-width': 0.45, 'stroke-linejoin': 'round' } as const;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" class="golden-lotus">
      <defs>
        <linearGradient id="lotus-low" gradientUnits="userSpaceOnUse" x1="0" y1="4" x2="0" y2="20">
          <stop offset="0" stop-color="#E6A23A" />
          <stop offset="1" stop-color="#AE6E1E" />
        </linearGradient>
        <linearGradient id="lotus-side" gradientUnits="userSpaceOnUse" x1="0" y1="4" x2="0" y2="20">
          <stop offset="0" stop-color="#FFD36E" />
          <stop offset="1" stop-color="#D99434" />
        </linearGradient>
        <linearGradient id="lotus-center" gradientUnits="userSpaceOnUse" x1="0" y1="4" x2="0" y2="20">
          <stop offset="0" stop-color="#FFF1C2" />
          <stop offset="1" stop-color="#F0B648" />
        </linearGradient>
      </defs>
      <path
        {...edge}
        fill="url(#lotus-low)"
        d="M11.2 19.8C7 20.6 2.8 18 0.8 13.8C4.4 13.4 8 15 10.8 17.4ZM12.8 19.8C17 20.6 21.2 18 23.2 13.8C19.6 13.4 16 15 13.2 17.4Z"
      />
      <path
        {...edge}
        fill="url(#lotus-side)"
        d="M11.6 19.6C7.6 19.2 4.6 14.8 4.4 8.6C7.6 9.4 10.2 11.8 11.4 15ZM12.4 19.6C16.4 19.2 19.4 14.8 19.6 8.6C16.4 9.4 13.8 11.8 12.6 15Z"
      />
      <path
        {...edge}
        fill="url(#lotus-center)"
        d="M12 3.6C14.9 6.2 15.8 10.2 15.2 13.8C14.8 16.2 13.6 18.3 12 19.6C10.4 18.3 9.2 16.2 8.8 13.8C8.2 10.2 9.1 6.2 12 3.6Z"
      />
    </svg>
  );
}

interface PlayerSheetFrameProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle: string | null;
  /** Dòng phụ là thông tin đang bật (như giờ tắt còn lại): chữ vàng đậm. */
  highlightSubtitle?: boolean;
  children: ComponentChildren;
}

function PlayerSheetFrame({ open, onClose, title, subtitle, highlightSubtitle = false, children }: PlayerSheetFrameProps) {
  return (
    <Sheet open={open} onClose={onClose} label={title} variant="player">
      <div class="player-sheet__decor" aria-hidden="true">
        <span class="player-sheet__glow" />
        <svg class="player-sheet__leaf" viewBox="0 0 24 24" dangerouslySetInnerHTML={{ __html: BO_DE_PATHS }} />
      </div>
      <div class="player-sheet__title">
        <GoldenLotus size={44} />
        <div class="player-sheet__title-text">
          <h2 class="t-headline-small">{title}</h2>
          {subtitle && (
            <p class={highlightSubtitle ? 'player-sheet__subtitle player-sheet__subtitle--highlight' : 'player-sheet__subtitle t-body-large'}>
              {subtitle}
            </p>
          )}
        </div>
        <SheetCloseButton onClick={onClose} bordered />
      </div>
      {children}
    </Sheet>
  );
}

interface SheetCardProps {
  highlighted: boolean;
  onClick: () => void;
  children: ComponentChildren;
  label?: string;
}

function SheetCard({ highlighted, onClick, children, label }: SheetCardProps) {
  return (
    <button
      type="button"
      class={highlighted ? 'player-card player-card--highlighted pressable' : 'player-card pressable'}
      onClick={onClick}
      aria-label={label}
      aria-current={highlighted ? 'true' : undefined}
    >
      {children}
    </button>
  );
}

interface OptionSheetProps {
  /** Mã lớp phủ của bảng (mở, đóng theo lịch sử trình duyệt). */
  overlayId: string;
  title: string;
  subtitle: string | null;
  highlightSubtitle?: boolean;
  /** [chữ, đang chọn] */
  options: [string, boolean][];
  onSelect: (index: number) => void;
}

/** Bảng chọn một cách (lặp lại, tốc độ, hẹn giờ tắt): chạm vào dòng là chọn và đóng bảng. */
export function OptionSheet({ overlayId, title, subtitle, highlightSubtitle, options, onSelect }: OptionSheetProps) {
  const overlay = useOverlay(overlayId);
  return (
    <PlayerSheetFrame open={overlay.open} onClose={overlay.hide} title={title} subtitle={subtitle} highlightSubtitle={highlightSubtitle}>
      <div class="sheet-body player-sheet__list">
        {options.map(([label, selected], index) => (
          <SheetCard
            highlighted={selected}
            onClick={() => {
              onSelect(index);
              overlay.hide();
            }}
          >
            {selected ? (
              <span class="player-card__check" aria-label="Đang chọn">
                <Icon name="check" size={20} />
              </span>
            ) : (
              <span class="player-card__radio" />
            )}
            <span class={selected ? 'player-card__label player-card__label--selected' : 'player-card__label'}>{label}</span>
          </SheetCard>
        ))}
      </div>
    </PlayerSheetFrame>
  );
}

interface QueueSheetProps {
  overlayId: string;
  queue: readonly Track[];
  currentIndex: number;
  isPlaying: boolean;
  onSelect: (index: number) => void;
}

/** Danh sách bài đang phát: số thứ tự, tên, người tụng, độ dài; bài đang phát có nhãn "Đang phát". */
export function QueueSheet({ overlayId, queue, currentIndex, isPlaying, onSelect }: QueueSheetProps) {
  const overlay = useOverlay(overlayId);
  const list = useRef<HTMLDivElement>(null);
  const subtitle = queue.length > 1 ? `${queue.length} bài • Chạm vào bài để nghe` : queue.length === 1 ? '1 bài' : null;

  // Mở bảng thì cuộn tới bài đang phát (chừa một bài phía trên).
  useLayoutEffect(() => {
    if (!overlay.open || !list.current) return;
    const target = list.current.children[Math.max(0, currentIndex - 1)] as HTMLElement | undefined;
    list.current.scrollTop = target ? target.offsetTop - list.current.offsetTop : 0;
  }, [overlay.open]);

  return (
    <PlayerSheetFrame open={overlay.open} onClose={overlay.hide} title="Danh sách bài" subtitle={subtitle}>
      <div ref={list} class="sheet-body player-sheet__list">
        {queue.map((track, index) => {
          const current = index === currentIndex;
          const duration = formatLength(track.durationSec);
          const detail = [track.reciter, duration].filter(Boolean).join('  •  ');
          return (
            <SheetCard
              highlighted={current}
              label={[track.title, track.reciter, duration, current ? 'đang phát' : null].filter(Boolean).join(', ')}
              onClick={() => {
                if (!current) onSelect(index);
                overlay.hide();
              }}
            >
              <span class="player-card__lead">
                {current ? (
                  <PlayingBars isPlaying={isPlaying} height={22} color="var(--player-cream)" />
                ) : (
                  <span class="player-card__number t-title-medium">{index + 1}</span>
                )}
              </span>
              <span class="player-card__text">
                <span class="player-card__title clamp-2">{track.title}</span>
                {detail && (
                  <span class="player-card__detail">
                    {track.reciter && <Icon name="person" size={18} />}
                    {detail}
                  </span>
                )}
              </span>
              {current && (
                <span class="player-card__tag t-label-large">
                  <Icon name="playArrow" size={16} />
                  Đang phát
                </span>
              )}
            </SheetCard>
          );
        })}
      </div>
    </PlayerSheetFrame>
  );
}

/** Thông tin bài kinh: người tụng, chủ đề, độ dài, giới thiệu, lời kinh, nguồn và giấy phép. */
export function InfoSheet({ overlayId, track }: { overlayId: string; track: Track | null }) {
  const overlay = useOverlay(overlayId);
  const index = catalogIndex.value;
  const category = track ? index?.categoryById.get(track.categoryId) : undefined;
  const source = track ? index?.sourceById.get(track.sourceId) : undefined;
  const meta = [track?.reciter, category?.title, formatLength(track?.durationSec)].filter(Boolean).join(' · ');
  const pageUrl = track?.pageUrl ?? source?.url;
  return (
    <Sheet open={overlay.open} onClose={overlay.hide} label={track?.title ?? 'Thông tin bài kinh'}>
      <SheetHeader title={track?.title ?? ''} subtitle={meta || null} onClose={overlay.hide} />
      <div class="sheet-body info-sheet">
        {track?.description && <p class="t-body-medium info-sheet__description">{track.description}</p>}
        <h3 class="t-title-medium">Lời kinh</h3>
        {track?.text?.trim() ? (
          <p class="t-body-large info-sheet__lyrics">{track.text}</p>
        ) : (
          <p class="t-body-medium info-sheet__muted">
            {track && index && chantOf(index, [track])
              ? 'Muốn tụng theo lời, bác bấm “Tụng kinh này” ở dưới tên bài.'
              : 'Chưa có lời kinh cho bài này.'}
          </p>
        )}
        <h3 class="t-title-medium info-sheet__gap">Nguồn</h3>
        <p class="t-body-medium">{source?.name ?? 'Không rõ'}</p>
        <p class="t-body-medium info-sheet__muted">Giấy phép: {source?.license ?? 'chưa ghi rõ'}</p>
        {source?.note && <p class="t-body-medium info-sheet__note">{source.note}</p>}
        <div class="info-sheet__links">
          {pageUrl && (
            <a class="text-button pressable" href={pageUrl} target="_blank" rel="noopener noreferrer">
              Mở trang nguồn
            </a>
          )}
          {source?.licenseUrl && (
            <a class="text-button pressable" href={source.licenseUrl} target="_blank" rel="noopener noreferrer">
              Xem giấy phép
            </a>
          )}
        </div>
      </div>
    </Sheet>
  );
}

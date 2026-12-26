import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { isPhone } from '../../app/install';
import { back, overlays } from '../../app/nav';
import { readingAppearance, saveBeads, savedBeads } from '../../data/userData';
import { BEAD_PHRASES, BEADS_PER_ROUND, beadsLabel, countBead, phraseOf, uncountBead, type BeadPhrase, type Beads } from '../../domain/beads';
import * as player from '../../player/engine';
import { prepareBell, ringBell, suspendBell, unlockBell } from '../../reading/bell';
import { chantingNow, liveReadingTextSize, PracticeTimer, reportChanting } from '../../reading/practice';
import { useBeads } from '../components/BeadsCard';
import { Sheet, SheetHeader } from '../components/Sheet';
import { useLatest, useOverlay } from '../hooks';
import { Icon, TopicIcon } from '../Icon';
import { SwitchRow } from '../reading/ReadingAppearanceSheet';
import { useFullscreenWhileReading, usePageVisible, useWakeLock } from '../reading/readingLifecycle';
import { useControlsClearance } from '../reading/ReadingScreen';
import { CompletionSheet } from './ChantCompletionSheet';
import '../reading/Reading.css';
import './Beads.css';

/** Hai lần chạm cách nhau ít hơn chừng này là tay run chạm đúp: chỉ tính một câu. */
const DOUBLE_TOUCH_MS = 150;
/** Cú click theo sau một lần chạm tới trong chừng này: lần chạm đó đã đếm lúc ngón tay đặt xuống rồi. */
const CLICK_AFTER_TOUCH_MS = 500;

/** Rung một cái ngắn khi đếm một hạt; đủ chuỗi thì rung dài, để không nhìn, không nghe chuông vẫn biết. */
const BEAD_VIBRATION = 20;
const ROUND_VIBRATION = [120, 80, 300];

const canVibrate = isPhone && typeof navigator.vibrate === 'function';

/**
 * Niệm Phật, đếm theo chuỗi hạt (chỉ có ở bản web), cho cả bác mắt kém không đọc được bài dài: niệm một câu thì chạm một
 * cái, chạm đâu trên màn hình cũng tính một hạt. Giữa màn là vòng 108 hạt sáng dần và số hạt thật to; đủ 108 hạt thì có
 * tiếng chuông. Dưới cùng là số chuỗi, số câu hôm nay và ba nút: bớt hạt vừa đếm nhầm, bật tắt chuông, hồi hướng.
 *
 * Như các màn đọc: kín màn hình trên điện thoại, giữ màn hình sáng, và thời gian niệm được tính vào lịch công phu.
 */
export function BeadsScreen({ screenKey, active }: { screenKey: number; active: boolean }) {
  const beads = useBeads(active);
  const phrase = phraseOf(beads);
  const full = beads.bead === BEADS_PER_ROUND;
  const today = beadsLabel(beads);
  const phraseSheet = useOverlay(`beads-phrase-${screenKey}`);
  const completion = useOverlay(`beads-completion-${screenKey}`);
  const actions = useRef<HTMLDivElement>(null);
  useControlsClearance(actions, active);
  const practice = useMemo(() => new PracticeTimer(() => false), []);
  const [counting, setCounting] = useState(false);
  useBeadsLifecycle(screenKey, active, counting, practice);

  const lastCount = useRef(-Infinity);
  /** Đếm một câu; false khi là chạm đúp nên không tính. */
  const count = (): boolean => {
    const now = performance.now();
    if (now - lastCount.current < DOUBLE_TOUCH_MS) return false;
    lastCount.current = now;
    const next = countBead(savedBeads.peek(), new Date());
    saveBeads(next);
    practice.onActivity();
    setCounting(true);
    const round = next.bead === BEADS_PER_ROUND;
    if (canVibrate && next.vibrate) navigator.vibrate(round ? ROUND_VIBRATION : BEAD_VIBRATION);
    if (round && next.bell) ringBell();
    return true;
  };
  const undo = () => saveBeads(uncountBead(savedBeads.peek(), new Date()));
  // Trình duyệt chỉ cho mở tiếng ngay lúc bác vừa chạm xong: lần chạm nào cũng gọi, để tới hạt 108 là chuông kêu được.
  const openBell = () => {
    if (beads.bell) unlockBell();
  };
  useCountKeys(active && overlays.value.length === 0, () => {
    openBell();
    count();
  }, undo);

  // Đếm ngay lúc ngón tay đặt xuống, không chờ nhấc lên: chạm lâu, chạm mà trượt tay thì trình duyệt không báo click.
  const countedBy = useRef<number | null>(null);
  const releasedAt = useRef(-Infinity);
  const onPointerDown = (event: PointerEvent) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (count()) countedBy.current = event.pointerId;
  };
  const onPointerUp = () => {
    releasedAt.current = performance.now();
    openBell();
  };
  const onPointerCancel = (event: PointerEvent) => {
    // Vuốt từ mép màn hình để quay lại, kéo thanh thông báo xuống: không phải bác đếm.
    if (countedBy.current === event.pointerId) undo();
    countedBy.current = null;
  };
  const onClick = () => {
    openBell();
    // Click không có lần chạm nào trước đó là từ bàn phím, trình đọc màn hình.
    if (performance.now() - releasedAt.current > CLICK_AFTER_TOUCH_MS) count();
  };

  const appearance = readingAppearance.value;
  const classes = [
    'reading',
    'beads',
    `reading--${appearance.theme.toLowerCase().replace('_', '-')}`,
    player.currentTrack.value != null && !chantingNow.value ? 'reading--chrome-below' : '',
  ];
  return (
    <div class={classes.filter(Boolean).join(' ')}>
      <header class="reading-header">
        <div class="reading-header__row">
          <button type="button" class="icon-button pressable" onClick={back} aria-label="Quay lại" data-no-fullscreen>
            <Icon name="arrowBack" />
          </button>
          <h1 class="reading-header__title clamp-1">Niệm Phật</h1>
          <button type="button" class="reading-header__contents pressable beads__change" onClick={phraseSheet.show}>
            <Icon name="list" size={22} />
            <span class="t-title-small">Đổi câu</span>
          </button>
        </div>
      </header>
      <button
        type="button"
        class={full ? 'beads__count beads__count--full' : 'beads__count'}
        aria-label={`${phrase.text}. Hạt ${beads.bead} trên ${BEADS_PER_ROUND}. Chạm để đếm một câu`}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onClick={onClick}
        // Giữ phím Enter thì trình duyệt bấm nút liên tục: chỉ tính lần đầu.
        onKeyDown={(event) => {
          if (event.repeat) event.preventDefault();
        }}
      >
        <span class="beads__layout">
          <span class={phrase.parts ? 'beads__phrase beads__phrase--long' : 'beads__phrase'}>
            <PhraseText phrase={phrase} />
          </span>
          <span class="beads__ring">
            <BeadRing bead={beads.bead} />
            <span class="beads__center">
              {/* key: số đổi thì vẽ thẻ mới, để số nảy lên một cái mỗi lần đếm. */}
              <span key={beads.count} class="beads__number">
                {beads.bead}
              </span>
              <span class="t-title-medium beads__label">{full ? 'Đủ một chuỗi' : `trên ${BEADS_PER_ROUND} hạt`}</span>
            </span>
          </span>
          <span class="t-title-medium beads__today">
            {today ? `Hôm nay: ${today}` : 'Niệm một câu thì chạm một cái, chạm đâu cũng được.'}
          </span>
        </span>
      </button>
      {/* Trình đọc màn hình báo khi đủ chuỗi. */}
      <p class="visually-hidden" role="status">
        {full ? `Đủ một chuỗi. Hôm nay được ${beads.rounds} chuỗi.` : ''}
      </p>
      <div class="beads__actions" ref={actions}>
        <button type="button" class="beads__action pressable" onClick={undo} disabled={beads.bead === 0}>
          <Icon name="undo" size={26} />
          <span class="t-title-medium">Bớt 1 hạt</span>
        </button>
        <button
          type="button"
          role="switch"
          aria-checked={beads.bell}
          aria-label={beads.bell ? 'Chuông bật' : 'Chuông tắt'}
          class="beads__action pressable"
          onClick={() => {
            if (!beads.bell) unlockBell();
            saveBeads({ ...beads, bell: !beads.bell });
          }}
        >
          <Icon name={beads.bell ? 'notificationsActive' : 'notificationsOff'} size={26} />
          <span class="t-title-medium">{beads.bell ? 'Chuông bật' : 'Chuông tắt'}</span>
        </button>
        <button type="button" class="beads__action beads__action--main pressable" onClick={completion.show}>
          <TopicIcon iconKey="praying-hands" size={26} />
          <span class="t-title-medium">Hồi hướng</span>
        </button>
      </div>
      <PhraseSheet open={phraseSheet.open} onClose={phraseSheet.hide} beads={beads} />
      <CompletionSheet
        open={completion.open}
        onClose={completion.hide}
        title="Niệm Phật hôm nay"
        subtitle={today ? `Bác niệm được ${today.replace(' · ', ', ')}.` : null}
        textSize={liveReadingTextSize.value}
      />
    </div>
  );
}

const CENTER = 200;
const RADIUS = 184;
/** Hạt đầu và hạt cuối cách hạt chủ (to hơn, ở đỉnh vòng) xa hơn hai hạt thường một chút. */
const HEAD_GAP = 1.6;
const BEAD_POSITIONS = Array.from({ length: BEADS_PER_ROUND }, (_, i) => {
  const angle = ((HEAD_GAP + i) / (BEADS_PER_ROUND - 1 + 2 * HEAD_GAP)) * 2 * Math.PI - Math.PI / 2;
  const at = (offset: number) => Math.round((CENTER + RADIUS * offset) * 10) / 10;
  return { x: at(Math.cos(angle)), y: at(Math.sin(angle)) };
});

/** Vòng 108 hạt, đi theo chiều kim đồng hồ từ hạt chủ ở đỉnh vòng: hạt đã niệm màu vàng, hạt đang dừng to hơn. */
function BeadRing({ bead }: { bead: number }) {
  const current = BEAD_POSITIONS[bead - 1];
  return (
    <svg class="beads__svg" viewBox="0 0 400 400" aria-hidden="true" focusable="false">
      <circle class="beads__head" cx={CENTER} cy={CENTER - RADIUS} r="9" />
      {BEAD_POSITIONS.map(({ x, y }, i) => (
        <circle key={i} class={i < bead ? 'beads__bead beads__bead--done' : 'beads__bead'} cx={x} cy={y} r="4.5" />
      ))}
      {current && <circle class="beads__bead beads__bead--current" cx={current.x} cy={current.y} r="8.5" />}
    </svg>
  );
}

/** Câu niệm. Câu dài thì mỗi cụm một thẻ liền khối, để xuống dòng ở giữa hai cụm chứ không cắt ngang một cụm. */
function PhraseText({ phrase }: { phrase: BeadPhrase }) {
  if (!phrase.parts) return <>{phrase.text}</>;
  const parts = phrase.parts.flatMap((part) => [
    <span key={part} class="beads-part">
      {part}
    </span>,
    ' ',
  ]);
  return <>{parts}</>;
}

/** Bảng "Đổi câu": chọn câu niệm (chọn xong thì đóng bảng), đếm lại từ hạt đầu, và bật tắt rung (điện thoại Android). */
function PhraseSheet({ open, onClose, beads }: { open: boolean; onClose: () => void; beads: Beads }) {
  const chosen = phraseOf(beads);
  return (
    <Sheet open={open} onClose={onClose} label="Đổi câu niệm">
      <SheetHeader title="Bác niệm câu nào?" onClose={onClose} />
      <div class="sheet-body beads-sheet">
        <div class="beads-sheet__phrases" role="radiogroup" aria-label="Câu niệm">
          {BEAD_PHRASES.map((phrase) => {
            const selected = phrase.id === chosen.id;
            return (
              <button
                key={phrase.id}
                type="button"
                role="radio"
                aria-checked={selected}
                class={selected ? 'beads-phrase beads-phrase--selected pressable' : 'beads-phrase pressable'}
                onClick={() => {
                  saveBeads({ ...beads, phrase: phrase.id });
                  onClose();
                }}
              >
                <Icon name={selected ? 'checkCircle' : 'radioButtonUnchecked'} />
                <span class="t-title-large">
                  <PhraseText phrase={phrase} />
                </span>
              </button>
            );
          })}
        </div>
        {beads.bead > 0 && beads.bead < BEADS_PER_ROUND && (
          <button
            type="button"
            class="outlined-button pressable beads-sheet__restart"
            onClick={() => {
              saveBeads({ ...beads, bead: 0 });
              onClose();
            }}
          >
            <Icon name="replay" />
            <span class="t-title-medium">Đếm chuỗi này lại từ đầu</span>
          </button>
        )}
        {canVibrate && (
          <SwitchRow
            title="Rung nhẹ mỗi hạt"
            description="Không nhìn màn hình vẫn biết là đã đếm"
            checked={beads.vibrate}
            onChange={(vibrate) => saveBeads({ ...beads, vibrate })}
          />
        )}
      </div>
    </Sheet>
  );
}

/**
 * Những việc theo lúc màn hiện hay khuất, như useReadingLifecycle của màn đọc: đếm thời gian niệm cho lịch công phu, báo
 * đang niệm để thanh phát nhỏ ẩn đi, giữ màn hình sáng, kín màn hình trên điện thoại, tạo sẵn tiếng chuông.
 */
function useBeadsLifecycle(screenKey: number, active: boolean, counting: boolean, practice: PracticeTimer): void {
  const shown = usePageVisible() && active;
  // Bác vừa nghe bài vừa niệm thì thanh phát nhỏ vẫn để đó, kể cả khi đã bấm dừng: ẩn đi thì không còn chỗ bấm phát tiếp.
  const listening = useRef(false);
  if (player.isPlaying.value) listening.current = true;
  const busy = shown && counting && !listening.current;
  useEffect(() => reportChanting(screenKey, busy), [busy]);
  useWakeLock(shown);
  useFullscreenWhileReading(active);
  useEffect(() => {
    prepareBell();
    return () => {
      practice.stop();
      reportChanting(screenKey, false);
      suspendBell();
    };
  }, []);
  useEffect(() => {
    if (shown) {
      practice.start();
      return;
    }
    practice.stop();
    suspendBell();
  }, [shown]);
}

/**
 * Đếm bằng phím, bút lật trang trình chiếu: mũi tên xuống, sang phải, Page Down, phím cách, Enter là một câu; mũi tên lên,
 * sang trái, Page Up là bớt một hạt. Giữ phím thì chỉ tính một lần.
 */
function useCountKeys(enabled: boolean, onCount: () => void, onUndo: () => void): void {
  const latest = useLatest({ onCount, onUndo });
  useEffect(() => {
    if (!enabled) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      const press = event.key === ' ' || event.key === 'Enter';
      // Phím cách, Enter ở một nút: trình duyệt tự bấm nút đó.
      if (press && event.target instanceof Element && event.target.closest('button')) return;
      const forward = press || ['ArrowDown', 'ArrowRight', 'PageDown'].includes(event.key);
      if (!forward && !['ArrowUp', 'ArrowLeft', 'PageUp'].includes(event.key)) return;
      event.preventDefault();
      if (event.repeat) return;
      if (forward) latest.current.onCount();
      else latest.current.onUndo();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [enabled]);
}

import { computed, signal } from '@preact/signals';
import {
  addPractice,
  MAX_READING_TEXT_SIZE,
  MIN_READING_TEXT_SIZE,
  readingTextSize,
  setReadingTextSize,
} from '../data/userData';
import { isoDate, today } from '../domain/localDate';

/** Đang tụng theo chữ (tự chạy hay đi từng câu): thanh phát nhỏ ẩn đi cho khỏi vướng (ReportChanting bên Android). */
export const chantingNow = signal(false);

const chantingScreens = new Set<number>();

/** Màn hình đọc [screen] báo đang tụng hay thôi; còn màn nào đang tụng thì [chantingNow] còn bật. */
export function reportChanting(screen: number, chanting: boolean): void {
  if (chanting) chantingScreens.add(screen);
  else chantingScreens.delete(screen);
  chantingNow.value = chantingScreens.size > 0;
}

const TICK_MS = 30_000;
const IDLE_LIMIT_MS = 120_000;

/**
 * Đếm thời gian tụng, đọc để ghi vào nhật ký công phu (PracticeTimer.kt bên Android). Chỉ đếm khi màn hình đọc đang hiện
 * trước mặt người dùng, và chữ đang chạy ([running]) hay người dùng vừa cuộn bài trong hai phút vừa qua: màn hình để
 * sáng mà không ai đọc thì không đếm.
 */
export class PracticeTimer {
  private timer: number | undefined;
  private lastActivity = 0;
  /** Lần đếm gần nhất; thời gian từ đó tới lúc rời màn hình vẫn được cộng vào. */
  private lastTick = 0;

  constructor(private readonly running: () => boolean) {}

  /** Người dùng cuộn bài, chạm dòng: đang đọc. */
  onActivity(): void {
    this.lastActivity = performance.now();
  }

  /** Màn hình đọc hiện ra (mở bài, quay lại trang): bắt đầu đếm. */
  start(): void {
    if (this.timer !== undefined) return;
    this.onActivity();
    this.lastTick = performance.now();
    this.timer = window.setInterval(() => this.record(), TICK_MS);
  }

  /** Màn hình đọc khuất (rời bài, tắt màn hình, sang thẻ khác): ghi nốt phần vừa đọc rồi thôi đếm. */
  stop(): void {
    if (this.timer === undefined) return;
    window.clearInterval(this.timer);
    this.timer = undefined;
    this.record();
  }

  private record(): void {
    const now = performance.now();
    const seconds = Math.floor((now - this.lastTick) / 1000);
    this.lastTick = now;
    if (this.running() || now - this.lastActivity < IDLE_LIMIT_MS) addPractice(isoDate(today()), seconds);
  }
}

// Cỡ chữ đọc (ReadingTextSize.kt bên Android): chỉnh là hiện ngay, còn lưu vào máy thì chờ người dùng dừng tay một lúc
// (chụm hai ngón tay làm cỡ chữ đổi liên tục).
const editedTextSize = signal<number | null>(null);
let saveTimer: number | undefined;

/** Cỡ chữ đọc đang dùng (px, như sp bên Android). */
export const liveReadingTextSize = computed(() => editedTextSize.value ?? readingTextSize.value);

export function changeReadingTextSize(size: number): void {
  const clamped = Math.min(MAX_READING_TEXT_SIZE, Math.max(MIN_READING_TEXT_SIZE, size));
  editedTextSize.value = clamped;
  window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => {
    setReadingTextSize(clamped);
    editedTextSize.value = null;
  }, 500);
}

/**
 * Nhịp chữ tự chạy khi tụng, tính bằng số chữ mỗi giây; mỗi nấc nhanh hơn nấc trước chừng một phần ba. [breath] nhân
 * với chỗ nghỉ ở dấu câu, cuối dòng: nhịp chậm thì nghỉ lấy hơi lâu hơn, hợp người lớn tuổi (PaceSpeed bên Android).
 * Nhịp đã lưu không còn trong danh sách thì dùng SLOW.
 */
export const PACE_SPEEDS = {
  /** Chậm rãi, nghỉ lấy hơi lâu hơn ở dấu câu, cuối câu: hợp người lớn tuổi, người mới tụng. */
  SLOW: { wordsPerSecond: 1.4, breath: 1.5, label: 'Chậm' },
  MEDIUM: { wordsPerSecond: 1.9, breath: 1, label: 'Vừa' },
  FAST: { wordsPerSecond: 2.6, breath: 1, label: 'Nhanh' },
  /** Cho người đã thuộc bài: mỗi chữ chưa tới một phần ba giây. */
  VERY_FAST: { wordsPerSecond: 3.5, breath: 1, label: 'Rất nhanh' },
} as const;

export type PaceSpeed = keyof typeof PACE_SPEEDS;

export const PACE_SPEED_ORDER: readonly PaceSpeed[] = ['SLOW', 'MEDIUM', 'FAST', 'VERY_FAST'];

/** Cách chữ tự chạy theo nhịp: nhanh chậm, và có thỉnh chuông ở dấu chuông không. Dùng chung cho bài tụng và văn khấn. */
export interface ChantPace {
  readonly speed: PaceSpeed;
  readonly bell: boolean;
}

export const DEFAULT_PACE: ChantPace = { speed: 'SLOW', bell: true };

export function isPaceSpeed(value: unknown): value is PaceSpeed {
  return typeof value === 'string' && value in PACE_SPEEDS;
}

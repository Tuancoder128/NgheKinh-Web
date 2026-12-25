import { chantReadAlong, measureReading, type MeasuredChant } from '../domain/chantLength';
import { parseChantText } from '../domain/chantText';
import { withTurns } from '../domain/chantTurns';
import type { ReadingLine } from '../domain/readingText';

// Chia dòng lời kinh ở luồng nền (ChantLines.kt, ChantLengths.kt bên Android): Lương Hoàng Sám gần chín mươi nghìn
// chữ, chia dòng ngay trên trang thì trang đứng hình một lúc, nhất là trên điện thoại.

/** Một việc gửi sang luồng nền: chia dòng lời một bài ('lines'), hay chỉ đếm độ dài bài ('measure'). */
export interface ChantJob {
  readonly id: number;
  readonly kind: 'lines' | 'measure';
  /** Lời viết thẳng trong danh mục; null thì đọc file lời ở [url]. */
  readonly text: string | null;
  readonly url: string | null;
  /** Số biến thần chú bác chọn, để đếm độ dài bài. */
  readonly turns: number;
}

/** Kết quả một việc; null khi bài không có lời hay không đọc được file lời. */
export interface ChantJobResult {
  readonly id: number;
  readonly lines?: ReadingLine[] | null;
  readonly measured?: MeasuredChant | null;
}

async function textOf(job: ChantJob): Promise<string | null> {
  if (job.text != null) return job.text;
  if (!job.url) return null;
  const response = await fetch(job.url);
  return response.ok ? response.text() : null;
}

self.onmessage = async (event: MessageEvent<ChantJob>) => {
  const job = event.data;
  let result: ChantJobResult;
  try {
    const text = await textOf(job);
    const lines = text == null ? null : parseChantText(text);
    result =
      job.kind === 'lines'
        ? { id: job.id, lines }
        : { id: job.id, measured: lines ? measureReading(chantReadAlong(withTurns(lines, job.turns))) : null };
  } catch {
    result = job.kind === 'lines' ? { id: job.id, lines: null } : { id: job.id, measured: null };
  }
  self.postMessage(result);
};

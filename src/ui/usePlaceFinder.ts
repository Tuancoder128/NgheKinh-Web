import { useEffect, useRef, useState } from 'preact/hooks';
import { findPlace, PlaceError, type FoundPlace, type PlaceProblem } from '../app/whereAmI';
import { note, noteEnvironment } from './speechShared';

export interface PlaceFinder {
  readonly finding: boolean;
  /** Vì sao lượt vừa rồi chưa tìm được; null khi không có. */
  readonly problem: PlaceProblem | null;
  /** Lượt trước cũng hỏng y như vậy: phải nói khác đi, kẻo màn hình y như cũ, bác tưởng bấm không ăn. */
  readonly again: boolean;
  /** Tìm từ vị trí vừa xin trong lúc bác bấm nút (askPosition). */
  start(position: Promise<GeolocationPosition>, onFound: (place: FoundPlace) => void): void;
  stop(): void;
  clearProblem(): void;
}

/** Máy từ chối có khi chỉ mất vài phần nghìn giây: "Đang tìm…" vẫn hiện chừng này, cho bác thấy là đã bấm trúng. */
const SEEN_MS = 800;

/** Tìm chỗ bác đang đứng (app/whereAmI.ts) trong một bảng. Bảng đóng ([open]) thì thôi tìm. */
export function usePlaceFinder(open: boolean): PlaceFinder {
  const [finding, setFinding] = useState(false);
  const [problem, setProblem] = useState<PlaceProblem | null>(null);
  const [again, setAgain] = useState(false);
  const lastProblem = useRef<PlaceProblem | null>(null);
  const search = useRef<AbortController | null>(null);

  const stop = () => {
    search.current?.abort();
    search.current = null;
    setFinding(false);
  };
  useEffect(() => (open ? stop : undefined), [open]);
  const start = (position: Promise<GeolocationPosition>, onFound: (place: FoundPlace) => void) => {
    stop();
    const current = new AbortController();
    const seenAt = performance.now() + SEEN_MS;
    search.current = current;
    setProblem(null);
    setFinding(true);
    noteEnvironment();
    note('xin vị trí');
    // Bác đã thôi tìm, hay đã bấm tìm lượt khác, thì bỏ kết quả của lượt này.
    const finish = (then: () => void) => {
      if (search.current !== current) return;
      stop();
      then();
    };
    findPlace(position, current.signal).then(
      (place) => {
        note('đã ra chỗ đứng');
        finish(() => onFound(place));
      },
      (reason) => {
        const { problem, detail } = reason instanceof PlaceError ? reason : new PlaceError('service');
        note(`chưa ra chỗ đứng: ${problem} ${detail}`);
        const show = () => {
          setAgain(lastProblem.current === problem);
          lastProblem.current = problem;
          setProblem(problem);
        };
        window.setTimeout(() => finish(show), Math.max(0, seenAt - performance.now()));
      },
    );
  };
  return { finding, problem, again, start, stop, clearProblem: () => setProblem(null) };
}

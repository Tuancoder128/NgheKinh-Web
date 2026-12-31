import { useEffect, useRef, useState } from 'preact/hooks';
import { findPlace, PlaceError, type FoundPlace, type PlaceProblem } from '../app/whereAmI';
import { speechSupported } from './speech';

const INSTEAD = speechSupported ? 'nói hay gõ nơi cúng' : 'gõ nơi cúng';

const MESSAGES: Record<PlaceProblem, string> = {
  denied: `Trình duyệt chưa được phép xem vị trí của máy. Bác cho phép rồi bấm lại, hoặc ${INSTEAD} nhé.`,
  position: `Máy chưa tìm được chỗ bác đang đứng. Bác ra chỗ thoáng rồi bấm lại, hoặc ${INSTEAD} nhé.`,
  // Mất mạng thì phần lớn máy cũng không nghe được giọng nói.
  offline: 'Máy đang mất mạng nên chưa hỏi được tên chỗ này. Bác gõ nơi cúng nhé.',
  service: `Bản đồ đang bận, chưa cho biết tên chỗ này. Lát nữa bác bấm lại, hoặc ${INSTEAD} nhé.`,
  unnamed: `Bản đồ chưa có tên chỗ này. Bác ${INSTEAD} nhé.`,
};

export interface PlaceFinder {
  readonly finding: boolean;
  /** Lời báo vì sao chưa tìm được; null khi không có. */
  readonly error: string | null;
  start(onFound: (place: FoundPlace) => void): void;
  stop(): void;
  clearError(): void;
}

/** Tìm chỗ bác đang đứng (app/whereAmI.ts) trong một bảng. Bảng đóng ([open]) thì thôi tìm. */
export function usePlaceFinder(open: boolean): PlaceFinder {
  const [finding, setFinding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const search = useRef<AbortController | null>(null);

  const stop = () => {
    search.current?.abort();
    search.current = null;
    setFinding(false);
  };
  useEffect(() => (open ? stop : undefined), [open]);
  const start = (onFound: (place: FoundPlace) => void) => {
    stop();
    const current = new AbortController();
    search.current = current;
    setError(null);
    setFinding(true);
    // Bác đã thôi tìm, hay đã bấm tìm lượt khác, thì bỏ kết quả của lượt này.
    const finish = (then: () => void) => {
      if (search.current !== current) return;
      stop();
      then();
    };
    findPlace(current.signal).then(
      (place) => finish(() => onFound(place)),
      (reason) => finish(() => setError(MESSAGES[reason instanceof PlaceError ? reason.problem : 'service'])),
    );
  };
  return { finding, error, start, stop, clearError: () => setError(null) };
}

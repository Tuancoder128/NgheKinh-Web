import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { openBiography } from '../../app/actions';
import { back } from '../../app/nav';
import { catalogIndex, teacherItem, type CatalogIndex, type TeacherItem } from '../../data/catalog';
import type { Biography, Photo, Spotlight } from '../../data/model';
import { endColor, gradient } from '../colors';
import { EmptyState } from '../components/Rows';
import { TeacherContent } from '../components/TeacherContent';
import { BodhiLeaf, Icon } from '../Icon';
import './Spotlight.css';

/**
 * Mỗi vị hiện chừng này thời gian rồi ảnh tự sang vị kế tiếp (bên Android 5 giây; ở đây lâu hơn cho người lớn tuổi kịp
 * đọc tên, ngôi vị, năm sinh năm mất trên ảnh).
 */
const AUTO_ADVANCE_MS = 7_000;

/** Ngừng cuộn chừng này thì coi như ảnh đã dừng hẳn (trình duyệt chưa có sự kiện scrollend). */
const SETTLE_MS = 150;

/** Một trang trượt của chuyên đề: một vị, kèm bài giảng của vị đó (nếu có). */
interface SpotlightPage {
  /** Thứ tự trong chuyên đề: 1, 2, 3… */
  readonly order: number;
  /** Tên trang ngắn trên hàng chọn trang, ví dụ "Đệ nhất" (bỏ nhãn ngôi vị ở cuối "Đệ nhất Pháp chủ"). */
  readonly title: string;
  readonly person: Biography;
  readonly teacher: TeacherItem | null;
}

function spotlightPages(index: CatalogIndex, spotlight: Spotlight): SpotlightPage[] {
  return spotlight.people.map((person, i) => {
    const rank = person.rank.endsWith(spotlight.tenureLabel)
      ? person.rank.slice(0, person.rank.length - spotlight.tenureLabel.length)
      : person.rank;
    const teacher = person.teacherId ? index.teacherById.get(person.teacherId) : undefined;
    return {
      order: i + 1,
      title: rank.trim() || person.rank,
      person,
      teacher: teacher ? teacherItem(index, teacher) : null,
    };
  });
}

/**
 * Chuyên đề dạng trượt trang (SpotlightScreen.kt bên Android): mỗi trang một vị với ảnh chân dung, trên đầu là hàng số
 * thứ tự để chuyển nhanh. Dưới ảnh là tóm tắt, nút đọc tiểu sử và bài giảng của vị đang xem; cuối trang là lời giới thiệu.
 */
export function SpotlightScreen({ id, active }: { id: string; active: boolean }) {
  const index = catalogIndex.value;
  const spotlight = index?.spotlightById.get(id) ?? null;
  const pages = useMemo(() => (index && spotlight ? spotlightPages(index, spotlight) : []), [index, spotlight]);
  return (
    <>
      <header class="top-bar">
        <button type="button" class="icon-button pressable" onClick={back} aria-label="Quay lại">
          <Icon name="arrowBack" />
        </button>
        <h1 class="t-title-large top-bar__title clamp-1">{spotlight?.title}</h1>
      </header>
      {spotlight && pages.length > 0 ? (
        <SpotlightContent spotlight={spotlight} pages={pages} active={active} />
      ) : (
        <EmptyState title="Không tìm thấy chuyên đề này" message="Bác bấm nút quay lại để xem mục khác nhé." />
      )}
    </>
  );
}

interface SpotlightContentProps {
  spotlight: Spotlight;
  pages: readonly SpotlightPage[];
  active: boolean;
}

function SpotlightContent({ spotlight, pages, active }: SpotlightContentProps) {
  const scroller = useRef<HTMLDivElement>(null);
  const pager = useRef<HTMLDivElement>(null);
  // Trang đang tới (hàng số thứ tự sáng theo) và trang ảnh đã dừng hẳn (chữ bên dưới đổi theo, để chữ không nhảy liên
  // tục lúc đang vuốt).
  const [target, setTarget] = useState(0);
  const [settled, setSettled] = useState(0);
  const [atTop, setAtTop] = useState(true);
  const [moving, setMoving] = useState(false);
  const [touching, setTouching] = useState(false);
  // Thôi tự chuyển hẳn: bác đã tự chạm, bấm, dùng phím hay trình đọc màn hình ở phần ảnh; đã đi hết một vòng; hay máy
  // đặt giảm chuyển động. Chuột đang để trên phần ảnh thì chỉ tạm dừng.
  const [stopped, setStopped] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [hovering, setHovering] = useState(false);
  // Đọc ngay trong hẹn giờ: bác vừa chạm thì hẹn giờ sắp tới cũng không chuyển nữa, kể cả khi trang chưa kịp vẽ lại.
  const stoppedRef = useRef(stopped);
  const stop = () => {
    stoppedRef.current = true;
    setStopped(true);
  };
  const settleTimer = useRef<number | undefined>(undefined);
  /** Trang đã dừng, đọc được trong các hàm gọi lại (đổi khổ màn hình) mà không bị giữ giá trị cũ. */
  const settledRef = useRef(0);
  const lastSettled = useRef(0);
  const direction = settled === lastSettled.current ? 0 : settled > lastSettled.current ? 1 : -1;
  useEffect(() => {
    lastSettled.current = settled;
  }, [settled]);

  /** Khoảng cách giữa hai trang liền nhau trên hàng ảnh (bề rộng một trang và khe giữa). */
  const stepOf = (element: HTMLElement): number => {
    const [first, second] = element.children as unknown as HTMLElement[];
    if (!first) return 1;
    return second ? second.offsetLeft - first.offsetLeft : first.offsetWidth;
  };

  /** Trang càng xa giữa càng nhỏ và mờ đi; ảnh hé ở hai bên cho biết còn trang để vuốt. */
  const applyDistances = (element: HTMLElement): number => {
    const position = element.scrollLeft / stepOf(element);
    Array.from(element.children as HTMLCollectionOf<HTMLElement>).forEach((page, i) => {
      const fraction = Math.min(1, Math.abs(position - i));
      page.style.transform = fraction > 0.001 ? `scale(${1 - 0.12 * fraction})` : '';
      page.style.opacity = fraction > 0.001 ? String(1 - 0.45 * fraction) : '';
    });
    return position;
  };

  const clampPage = (page: number) => Math.max(0, Math.min(pages.length - 1, page));

  const settle = () => {
    const element = pager.current;
    if (!element) return;
    window.clearTimeout(settleTimer.current);
    const page = clampPage(Math.round(applyDistances(element)));
    settledRef.current = page;
    setTarget(page);
    setSettled(page);
    setMoving(false);
  };

  const onPagerScroll = () => {
    const element = pager.current;
    if (!element) return;
    setTarget(clampPage(Math.round(applyDistances(element))));
    setMoving(true);
    window.clearTimeout(settleTimer.current);
    settleTimer.current = window.setTimeout(settle, SETTLE_MS);
  };

  // Hàng số thứ tự sáng theo ảnh đang trượt tới (onPagerScroll), không đổi trước khi ảnh thật sự trượt.
  const scrollToPage = (page: number) => {
    const element = pager.current;
    if (!element) return;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    element.scrollTo({ left: page * stepOf(element), behavior: reduceMotion ? 'auto' : 'smooth' });
  };

  // Màn bị ẩn (display: none) thì trình duyệt có thể quên chỗ cuộn ngang: hiện lại thì về đúng vị đang xem. Đổi khổ màn
  // hình (xoay máy) cũng vậy.
  useLayoutEffect(() => {
    const element = pager.current;
    if (!active || !element) return;
    const restore = () => {
      element.scrollLeft = settledRef.current * stepOf(element);
      applyDistances(element);
    };
    restore();
    const observer = new ResizeObserver(restore);
    observer.observe(element);
    return () => observer.disconnect();
  }, [active]);

  // Trình duyệt mới báo cuộn xong bằng scrollend: dừng là đổi chữ ngay, không phải chờ.
  useEffect(() => {
    const element = pager.current;
    if (!element || !('onscrollend' in element)) return;
    element.addEventListener('scrollend', settle);
    return () => element.removeEventListener('scrollend', settle);
  }, []);

  useEffect(() => () => window.clearTimeout(settleTimer.current), []);

  // Cứ 7 giây ảnh tự sang vị kế tiếp, hết vị cuối thì quay về vị đầu rồi thôi (một vòng, không chạy mãi). Đứng yên khi
  // ảnh đang trượt hay đang được chạm, khi chuột để trên ảnh, khi đã cuộn xuống đọc phần bên dưới (để chữ không bị đổi),
  // khi màn này không hiện, và thôi hẳn khi bác đã tự xem (stopped).
  useEffect(() => {
    if (stopped || hovering || !active || !atTop || moving || touching || pages.length < 2) return;
    const timer = window.setTimeout(() => {
      if (stoppedRef.current) return;
      const next = (settled + 1) % pages.length;
      if (next === 0) stop();
      scrollToPage(next);
    }, AUTO_ADVANCE_MS);
    return () => window.clearTimeout(timer);
  }, [stopped, hovering, active, atTop, moving, touching, settled, pages.length]);

  const page = pages[settled] ?? pages[0];
  return (
    <div class="screen-scroll" ref={scroller} onScroll={(event) => setAtTop(event.currentTarget.scrollTop < 1)}>
      <div class="screen-content">
        <div
          class="spotlight-stage"
          style={{ background: gradient(spotlight.colors) }}
          onPointerDown={stop}
          onKeyDown={stop}
          onFocusIn={stop}
          onWheel={stop}
          onPointerEnter={(event) => event.pointerType === 'mouse' && setHovering(true)}
          onPointerLeave={(event) => event.pointerType === 'mouse' && setHovering(false)}
        >
          <BodhiLeaf size={150} class="leaf-watermark" />
          <div class="spotlight-stage__head">
            <p class="t-label-medium spotlight-stage__eyebrow">CHUYÊN ĐỀ · {pages.length} VỊ</p>
            {spotlight.subtitle && <p class="t-body-medium spotlight-stage__subtitle">{spotlight.subtitle}</p>}
          </div>
          <PageTimeline pages={pages} selected={target} accent={endColor(spotlight.colors)} onSelect={scrollToPage} />
          <div
            class="spotlight-pager"
            ref={pager}
            onScroll={onPagerScroll}
            onTouchStart={() => setTouching(true)}
            onTouchEnd={() => setTouching(false)}
            onTouchCancel={() => setTouching(false)}
          >
            {pages.map((item, i) => (
              <PortraitPage
                key={item.person.id}
                page={item}
                tenureLabel={spotlight.tenureLabel}
                settled={i === settled}
                onClick={() => {
                  // Bấm ảnh đang xem thì mở tiểu sử; bấm ảnh hé ở hai bên thì trượt sang vị đó.
                  const element = pager.current;
                  const current = element ? clampPage(Math.round(element.scrollLeft / stepOf(element))) : settled;
                  if (i === current) openBiography(item.person.id);
                  else scrollToPage(i);
                }}
              />
            ))}
          </div>
        </div>
        <PageDetails key={page.person.id} page={page} direction={direction} />
        {spotlight.intro && (
          <section class="spotlight-intro">
            <h2 class="t-title-medium">Giới thiệu</h2>
            <p class="bio-text">{spotlight.intro}</p>
          </section>
        )}
      </div>
    </div>
  );
}

interface PageTimelineProps {
  pages: readonly SpotlightPage[];
  selected: number;
  accent: string;
  onSelect: (page: number) => void;
}

/**
 * Hàng chọn trang trên một đường thời gian: mỗi vị một nút số thứ tự và tên ngắn (Đệ nhất, Đệ nhị…), nối nhau bằng một
 * vạch sáng dần tới vị đang xem. Bấm vào một vị để sang trang của vị đó.
 */
function PageTimeline({ pages, selected, accent, onSelect }: PageTimelineProps) {
  return (
    <div
      class="spotlight-timeline"
      role="tablist"
      aria-label="Các vị trong chuyên đề"
      style={{ '--steps': String(pages.length), '--progress': String(selected) }}
    >
      {pages.map((page, i) => {
        const isSelected = i === selected;
        return (
          <button
            key={page.person.id}
            type="button"
            role="tab"
            aria-selected={isSelected}
            class={isSelected ? 'spotlight-step spotlight-step--selected' : 'spotlight-step'}
            onClick={() => onSelect(i)}
          >
            <span
              class="ordinal-badge spotlight-step__badge t-title-small"
              style={isSelected ? { background: '#fff', color: accent } : { background: accent, color: '#fff' }}
            >
              {page.order}
            </span>
            <span class="t-label-large spotlight-step__title clamp-1">{page.title}</span>
          </button>
        );
      })}
    </div>
  );
}

interface PortraitPageProps {
  page: SpotlightPage;
  tenureLabel: string;
  /** Ảnh đã dừng ở giữa: thu về đúng cỡ, như ảnh vừa hiện ra; chưa dừng thì phóng nhẹ. */
  settled: boolean;
  onClick: () => void;
}

/** Một trang trượt: ảnh chân dung kèm tên, rồi dòng ghi nguồn ảnh. */
function PortraitPage({ page, tenureLabel, settled, onClick }: PortraitPageProps) {
  const person = page.person;
  return (
    <div class={settled ? 'spotlight-page spotlight-page--settled' : 'spotlight-page'}>
      <button
        type="button"
        class="spotlight-portrait"
        onClick={onClick}
        aria-label={`${person.rank}: ${person.name}. ${settled ? 'Bấm để đọc tiểu sử' : 'Bấm để xem vị này'}`}
      >
        {/* Lá Bồ-đề chờ ảnh tải xong, hoặc khi không có mạng. */}
        <BodhiLeaf size={96} class="spotlight-portrait__leaf" />
        {person.photo && <PortraitPhoto photo={person.photo} />}
        <span class="spotlight-portrait__shade" />
        {page.teacher && (
          <span class="t-label-medium listen-badge">
            <Icon name="headphones" size={14} />
            Có bài giảng
          </span>
        )}
        <span class="spotlight-portrait__text">
          <span class="spotlight-portrait__rank">
            <span class="ordinal-badge ordinal-badge--glass t-title-small">{page.order}</span>
            <span class="t-label-large">{person.rank}</span>
          </span>
          <span class="t-title-large clamp-2 spotlight-portrait__name">{person.name}</span>
          <span class="t-body-medium spotlight-portrait__meta">{person.lifespan}</span>
          <span class="t-body-medium spotlight-portrait__meta">
            {tenureLabel}: {person.tenure}
          </span>
        </span>
      </button>
      {/* Giữ chỗ cố định cho dòng ghi nguồn, để các trang luôn cao bằng nhau. */}
      <div class="spotlight-page__credit">{person.photo && <PhotoCredit photo={person.photo} />}</div>
    </div>
  );
}

/** Ảnh chân dung: giữ phần đầu, cắt bớt phía dưới; tải xong thì hiện dần, lỗi thì để lá Bồ-đề. */
function PortraitPhoto({ photo }: { photo: Photo }) {
  const [state, setState] = useState<'loading' | 'loaded' | 'failed'>('loading');
  if (state === 'failed') return null;
  return (
    <img
      class={state === 'loaded' ? 'spotlight-portrait__photo spotlight-portrait__photo--loaded' : 'spotlight-portrait__photo'}
      src={photo.url}
      alt=""
      decoding="async"
      onLoad={() => setState('loaded')}
      onError={() => setState('failed')}
    />
  );
}

/** Ghi nguồn ảnh theo giấy phép (tác giả, giấy phép); bấm để mở trang gốc của ảnh trên Wikimedia Commons. */
export function PhotoCredit({ photo }: { photo: Photo }) {
  return (
    <a class="photo-credit t-label-small" href={photo.sourceUrl} target="_blank" rel="noopener noreferrer" title="Mở trang gốc của ảnh">
      <Icon name="photoCamera" size={14} />
      <span class="clamp-1">
        Ảnh: {photo.author} · {photo.license}
      </span>
    </a>
  );
}

/** Phần dưới ảnh của vị đang xem: tóm tắt, nút đọc tiểu sử, rồi bài giảng của Ngài (nếu có). */
function PageDetails({ page, direction }: { page: SpotlightPage; direction: number }) {
  // Chữ trượt cùng chiều với ảnh: sang vị sau thì chữ vào từ bên phải.
  const motion = direction > 0 ? ' spotlight-details--next' : direction < 0 ? ' spotlight-details--previous' : '';
  return (
    <div class={`spotlight-details${motion}`}>
      <p class="bio-lead">{page.person.summary}</p>
      <button type="button" class="filled-button pressable spotlight-details__bio" onClick={() => openBiography(page.person.id)}>
        <Icon name="menuBook" size={18} />
        Đọc tiểu sử đầy đủ
      </button>
      {page.teacher && (
        <>
          <div class="spotlight-details__teacher">
            <h2 class="t-title-large">Nghe pháp của Ngài</h2>
            <p class="t-body-medium">{page.teacher.teacher.name}</p>
          </div>
          <TeacherContent item={page.teacher} />
        </>
      )}
    </div>
  );
}

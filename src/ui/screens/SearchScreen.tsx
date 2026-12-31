import type { ComponentChildren } from 'preact';
import { flushSync } from 'preact/compat';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import {
  openBeads,
  openBiography,
  openChant,
  openChantSection,
  openPrayer,
  openSpotlight,
  openVideos,
  playAndOpen,
} from '../../app/actions';
import { catalogIndex } from '../../data/catalog';
import type { Track } from '../../data/model';
import { isNotFound, SearchIndex, type SearchLink, type TrackGroup } from '../../domain/search';
import { BeadsCard } from '../components/BeadsCard';
import { ChantCard, PrayerCard } from '../components/Cards';
import { openDayCalendar } from '../components/DayCalendar';
import { openMemorialDays, openRecentMemorial } from '../components/MemorialDays';
import { EmptyState, ListItemCard, SectionHeader, TrackRow } from '../components/Rows';
import { Sheet, SheetHeader } from '../components/Sheet';
import { Spinner } from '../components/Spinner';
import { KeyboardMicButton, SpeechLog } from '../components/Voice';
import { useOverlay } from '../hooks';
import { BodhiLeaf, Icon, TopicIcon } from '../Icon';
import { closeMicrophone, listen, onIphone, openingText, speechSupported, type SpeechRequest } from '../speech';
import './Search.css';

const VOICE_SHEET = 'voice-search';

/** Lời báo khi không nghe được tên bài. */
const SEARCH_BY_VOICE: SpeechRequest = {
  say: 'nói tên bài',
  instead: 'gõ chữ để tìm',
  feature: 'Tìm bằng giọng nói',
  pauseMs: 1_200,
};

interface Listening {
  readonly kind: 'listening';
  readonly text: string;
  /** iPhone: chữ báo micro đang mở, bác chờ một chút hãy nói; null khi đã mở. */
  readonly opening: string | null;
  /** iPhone: micro mở một lúc rồi mà chưa nghe thấy gì. */
  readonly quiet: boolean;
}

type VoiceState =
  | Listening
  | { readonly kind: 'error'; readonly message: string }
  /** iPhone: bác nói bằng micro của bàn phím vào ô chữ trong bảng. */
  | { readonly kind: 'dictating' };

const LISTENING: Listening = { kind: 'listening', text: '', opening: null, quiet: false };

/**
 * Tìm bài kinh nghe, bài tụng, văn khấn, video và chuyên đề (SearchScreen.kt bên Android); gõ không dấu cũng được, hay
 * bấm micro rồi nói tên bài. Ô tìm kiếm trống thì có nút to "Bấm rồi nói tên bài cần tìm", chữ gợi ý tìm nhanh và mọi bài
 * kinh, chia theo chủ đề. Chạm "Tìm" trên bàn phím, chạm chữ gợi ý hay kéo danh sách thì bàn phím tự ẩn.
 *
 * Tìm được cả theo tên bác hay gọi mà danh mục không ghi (searchNames.ts, chỉ có ở bản web): tên khác của bài, một mục
 * nằm giữa bài tụng (mở ra là tới đúng mục), và ngày giỗ, lễ 49 ngày. Nói như nhờ người khác cũng ra bài
 * (searchRequest.ts): "mở kinh Địa Tạng"; "cho tôi nghe kinh Địa Tạng" thì bài kinh nghe hiện trên cùng.
 */
export function SearchScreen() {
  const index = catalogIndex.value;
  const searchIndex = useMemo(() => (index ? new SearchIndex(index) : null), [index]);
  const [query, setQuery] = useState('');
  const results = useMemo(() => searchIndex?.search(query) ?? null, [searchIndex, query]);
  const input = useRef<HTMLInputElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const voiceSheet = useOverlay(VOICE_SHEET);
  const [voice, setVoice] = useState<VoiceState>(LISTENING);
  // iPhone: micro của trang có lúc không nghe được, khi đó mời bác nói bằng micro của bàn phím.
  const [offerKeyboardMic, setOfferKeyboardMic] = useState(false);
  const stopVoice = useRef<(() => void) | null>(null);

  // Đổi từ khoá thì xem kết quả từ đầu.
  useLayoutEffect(() => {
    if (scroller.current) scroller.current.scrollTop = 0;
  }, [query]);

  // Bảng nghe giọng nói đóng (kể cả bằng nút quay lại của điện thoại): thôi nghe. Làm ở phần dọn dẹp, không làm khi thấy
  // bảng đang đóng: hiệu ứng của lần vẽ trước (bảng chưa mở) có khi chạy trễ, sau lúc bác đã bấm micro, thì tắt mất lượt
  // nghe vừa mở mà bảng vẫn hiện "Đang mở micro".
  useEffect(() => {
    if (!voiceSheet.open) return;
    return () => {
      stopVoice.current?.();
      stopVoice.current = null;
    };
  }, [voiceSheet.open]);

  const hideKeyboard = () => input.current?.blur();
  /** Cất bàn phím rồi mới mở, để bàn phím không nằm đè lên màn vừa mở. */
  const thenOpen = (open: () => void) => () => {
    hideKeyboard();
    open();
  };
  const pick = (word: string) => {
    setQuery(word);
    hideKeyboard();
  };
  // Mở bài thì cất bàn phím, để bàn phím không nằm đè lên màn đang phát.
  const play = (tracks: readonly Track[], i: number) => {
    hideKeyboard();
    playAndOpen(tracks, i);
  };
  const openLink = (link: SearchLink) => {
    hideKeyboard();
    switch (link.kind) {
      case 'spotlight':
        openSpotlight(link.id);
        break;
      case 'biography':
        openBiography(link.id);
        break;
      case 'topicVideos':
      case 'highlight':
      case 'playlist':
        openVideos(link.id);
        break;
    }
  };

  const searchSpoken = (text: string) => {
    setQuery(text.trim().replace(/[.,!?;:]+$/u, ''));
    voiceSheet.hide();
  };
  // Nghe bắt đầu ngay trong lúc bấm (trình duyệt điện thoại chỉ cho mở micro khi người dùng vừa chạm).
  const startVoice = () => {
    hideKeyboard();
    stopVoice.current?.();
    const update = (change: Partial<Listening>) =>
      setVoice((old) => ({ ...(old.kind === 'listening' ? old : LISTENING), ...change }));
    setVoice(LISTENING);
    if (!voiceSheet.open) setOfferKeyboardMic(false);
    stopVoice.current = listen(
      {
        onOpening: (slow) => {
          update({ opening: openingText(slow) });
          if (slow) setOfferKeyboardMic(true);
        },
        onListening: () => update({ opening: null }),
        onQuiet: () => {
          update({ quiet: true });
          setOfferKeyboardMic(true);
        },
        onPartial: (text) => update({ text, quiet: false }),
        onFinal: (text) => {
          stopVoice.current = null;
          searchSpoken(text);
        },
        onError: (message) => {
          stopVoice.current = null;
          setVoice({ kind: 'error', message });
          if (onIphone()) setOfferKeyboardMic(true);
        },
      },
      SEARCH_BY_VOICE,
    );
    if (!voiceSheet.open) voiceSheet.show();
  };
  // Micro của trang tắt trước, nhường cho bàn phím. Vẽ ô chữ ngay trong lúc bấm: iPhone chỉ cho trang mở bàn phím khi đó.
  const speakToKeyboard = () => {
    stopVoice.current?.();
    stopVoice.current = null;
    closeMicrophone('nói bằng micro của bàn phím');
    flushSync(() => setVoice({ kind: 'dictating' }));
  };

  if (!results) return null;
  const notFound = isNotFound(results);
  const chants = results.chants.length > 0 && (
    <>
      <SectionHeader title={`Bài tụng (${results.chants.length})`} />
      {results.chants.map((chant) => (
        <ChantCard
          key={chant.id}
          chant={chant}
          onClick={() => {
            hideKeyboard();
            openChant(chant.id);
          }}
        />
      ))}
    </>
  );
  const prayers = results.prayers.length > 0 && (
    <>
      <SectionHeader title={`Văn khấn (${results.prayers.length})`} />
      {results.prayers.map((prayer) => (
        <PrayerCard
          key={prayer.id}
          prayer={prayer}
          onClick={() => {
            hideKeyboard();
            openPrayer(prayer.id);
          }}
        />
      ))}
    </>
  );
  const tracks = results.tracks.length > 0 && (
    <>
      <SectionHeader title={`Bài kinh nghe (${results.tracks.length})`} />
      {results.tracks.map((track, i) => (
        <TrackRow key={track.id} track={track} onClick={() => play(results.tracks, i)} />
      ))}
    </>
  );
  return (
    <>
      <SearchField
        input={input}
        query={query}
        onQueryChange={setQuery}
        onSearch={hideKeyboard}
        onVoice={speechSupported ? startVoice : null}
      />
      <div
        class="screen-scroll"
        ref={scroller}
        onTouchMove={() => {
          if (document.activeElement === input.current) hideKeyboard();
        }}
      >
        <div class="screen-content">
          {results.isShowingAll ? (
            <>
              {speechSupported && (
                <button type="button" class="filled-button pressable search__voice-button" onClick={startVoice}>
                  <Icon name="mic" size={28} />
                  <span class="t-title-medium">Bấm rồi nói tên bài cần tìm</span>
                </button>
              )}
              {searchIndex && searchIndex.suggestions.length > 0 && (
                <Suggestions words={searchIndex.suggestions} onPick={pick} />
              )}
              {results.tracks.length > 0 && (
                <>
                  <SectionHeader title="Tất cả bài kinh" subtitle={`${results.tracks.length} bài, xếp theo chủ đề`} />
                  {results.groups.map((group) => (
                    <TrackGroupView key={group.start} group={group} tracks={results.tracks} onPlay={play} />
                  ))}
                </>
              )}
            </>
          ) : notFound ? (
            <>
              <EmptyState
                title="Không tìm thấy bài phù hợp"
                message="Thử gõ ngắn hơn, chỉ tên bài hay tên thầy; gõ không dấu cũng được, như: dia tang, a di da."
              />
              {searchIndex && searchIndex.suggestions.length > 0 && (
                <>
                  <SectionHeader title="Thử tìm" />
                  <Suggestions words={searchIndex.suggestions} onPick={pick} />
                </>
              )}
            </>
          ) : (
            <>
              {results.tracksFirst && tracks}
              {results.beads && (
                <>
                  <SectionHeader title="Đếm chuỗi hạt" />
                  <BeadsCard
                    onClick={() => {
                      hideKeyboard();
                      openBeads();
                    }}
                  />
                </>
              )}
              {results.calendar && (
                <>
                  <SectionHeader title="Xem lịch" />
                  <ResultCard
                    icon={<Icon name="calendarMonth" size={28} />}
                    title="Lịch âm dương"
                    note="Xem ngày âm của từng ngày, có ghi rằm, mùng 1, ngày vía, ngày giỗ"
                    onClick={thenOpen(openDayCalendar)}
                  />
                </>
              )}
              {results.memorial && (
                <>
                  <SectionHeader title="Ngày giỗ, ngày cúng" />
                  {results.memorial === 'rites' ? (
                    <ResultCard
                      icon={<TopicIcon iconKey="incense" size={30} />}
                      title={'Tính lễ 49\u00a0ngày, 100\u00a0ngày, giỗ\u00a0đầu'}
                      note="Bác ghi ngày mất, Nghe Kinh tính sẵn các ngày cúng và nhắc trước"
                      onClick={thenOpen(openRecentMemorial)}
                    />
                  ) : (
                    <ResultCard
                      icon={<Icon name="calendarMonth" size={28} />}
                      title="Ngày giỗ trong nhà"
                      note="Bác ghi một lần, năm nào Nghe Kinh cũng nhắc"
                      onClick={thenOpen(openMemorialDays)}
                    />
                  )}
                </>
              )}
              {results.sections.length > 0 && (
                <>
                  <SectionHeader title={`Có trong bài tụng (${results.sections.length})`} />
                  {results.sections.map(({ title, note, chant, section }) => (
                    <ResultCard
                      key={`${chant.id}-${section}`}
                      icon={<Icon name="autoStories" size={28} />}
                      title={title}
                      note={[`Trong bài ${chant.title}`, note].filter(Boolean).join(' · ')}
                      onClick={thenOpen(() => openChantSection(chant.id, section))}
                    />
                  ))}
                </>
              )}
              {results.prayersFirst ? [prayers, chants] : [chants, prayers]}
              {results.videos.length > 0 && (
                <>
                  <SectionHeader title={`Video (${results.videos.length})`} />
                  {results.videos.map((link) => (
                    <SearchLinkRow key={`${link.kind}-${link.id}`} link={link} onClick={() => openLink(link)} />
                  ))}
                </>
              )}
              {results.spotlights.length > 0 && (
                <>
                  <SectionHeader title={`Chuyên đề (${results.spotlights.length})`} />
                  {results.spotlights.map((link) => (
                    <SearchLinkRow key={`${link.kind}-${link.id}`} link={link} onClick={() => openLink(link)} />
                  ))}
                </>
              )}
              {!results.tracksFirst && tracks}
            </>
          )}
        </div>
      </div>
      <VoiceSheet
        open={voiceSheet.open}
        state={voice}
        onRetry={startVoice}
        onKeyboardMic={offerKeyboardMic ? speakToKeyboard : null}
        onDictated={searchSpoken}
        onClose={voiceSheet.hide}
      />
    </>
  );
}

interface SearchFieldProps {
  input: { current: HTMLInputElement | null };
  query: string;
  onQueryChange: (text: string) => void;
  onSearch: () => void;
  /** Mở nghe giọng nói; null khi trình duyệt không nghe được giọng nói. */
  onVoice: (() => void) | null;
}

/** Ô tìm kiếm chữ to, cao, bo tròn; bên phải là nút xoá chữ đã gõ và nút micro vàng để nói tên bài. */
function SearchField({ input, query, onQueryChange, onSearch, onVoice }: SearchFieldProps) {
  return (
    <form
      class="search-field"
      role="search"
      onSubmit={(event) => {
        event.preventDefault();
        onSearch();
      }}
    >
      <Icon name="search" size={28} class="search-field__icon" />
      <input
        ref={input}
        class="search-field__input"
        type="search"
        enterKeyHint="search"
        autoComplete="off"
        spellcheck={false}
        value={query}
        placeholder="Tìm bài kinh, video…"
        aria-label="Tìm bài kinh, video"
        onInput={(event) => onQueryChange(event.currentTarget.value)}
      />
      {query && (
        <button
          type="button"
          class="icon-button pressable"
          onClick={() => {
            onQueryChange('');
            // Như bên Android: xoá xong vẫn để con trỏ trong ô, bàn phím không đóng, gõ lại được ngay.
            input.current?.focus();
          }}
          aria-label="Xoá chữ đã gõ"
        >
          <Icon name="clear" size={26} />
        </button>
      )}
      {onVoice && (
        <button type="button" class="icon-button pressable search-field__mic" onClick={onVoice} aria-label="Tìm bằng giọng nói">
          <Icon name="mic" size={28} />
        </button>
      )}
    </form>
  );
}

/** Chữ gợi ý tìm nhanh: nút to, chữ to, hết chỗ thì xuống dòng nên thấy hết, không phải vuốt ngang. */
function Suggestions({ words, onPick }: { words: readonly string[]; onPick: (word: string) => void }) {
  return (
    <div class="search__suggestions">
      {words.map((word) => (
        <button key={word} type="button" class="search__suggestion pressable t-title-medium" onClick={() => onPick(word)}>
          {word}
        </button>
      ))}
    </div>
  );
}

/** Một nhóm bài cùng chủ đề trong danh sách mọi bài kinh, như "Kinh Địa Tạng · 6 bài". */
function TrackGroupView({
  group,
  tracks,
  onPlay,
}: {
  group: TrackGroup;
  tracks: readonly Track[];
  onPlay: (tracks: readonly Track[], index: number) => void;
}) {
  return (
    <>
      <p class="t-title-medium search__group">
        {group.title} · {group.count} bài
      </p>
      {tracks.slice(group.start, group.start + group.count).map((track, i) => (
        <TrackRow key={track.id} track={track} onClick={() => onPlay(tracks, group.start + i)} />
      ))}
    </>
  );
}

interface ResultCardProps {
  icon: ComponentChildren;
  title: string;
  note: string;
  onClick: () => void;
}

/** Một chỗ trong trang hợp với từ khoá mà không phải cả một bài: mục giữa bài tụng, lịch, phần Ngày giỗ trong nhà. */
function ResultCard({ icon, title, note, onClick }: ResultCardProps) {
  return (
    <button type="button" class="reading-card pressable" onClick={onClick}>
      <span class="reading-card__icon">{icon}</span>
      <span class="reading-card__text">
        <span class="t-title-large">{title}</span>
        <span class="t-body-large reading-card__subtitle">{note}</span>
      </span>
      <Icon name="keyboardArrowRight" class="card-arrow" />
    </button>
  );
}

/** Một video, playlist hay chuyên đề trong kết quả: ảnh bên trái, tên chữ to, dòng phụ, mũi tên. */
function SearchLinkRow({ link, onClick }: { link: SearchLink; onClick: () => void }) {
  const round = link.kind === 'spotlight' || link.kind === 'biography';
  return (
    <ListItemCard onClick={onClick} label={link.title}>
      {round ? <RoundPicture url={link.imageUrl} /> : <VideoPicture url={link.imageUrl} />}
      <span class="search-link__text">
        <span class="search-link__title clamp-3">{link.title}</span>
        {link.subtitle && <span class="t-body-large search-link__subtitle clamp-2">{link.subtitle}</span>}
      </span>
      <Icon name="keyboardArrowRight" class="card-arrow" />
    </ListItemCard>
  );
}

function VideoPicture({ url }: { url: string | null }) {
  const [failed, setFailed] = useState(false);
  return (
    <span class="search-link__video">
      {url && !failed && <img src={url} alt="" loading="lazy" decoding="async" onError={() => setFailed(true)} />}
      <Icon name="playCircleFilled" size={32} class="search-link__play" />
    </span>
  );
}

/** Ảnh chân dung tròn; chưa có ảnh (như bìa chuyên đề) hay chưa tải được thì là lá Bồ-đề trên nền vàng nhạt. */
function RoundPicture({ url }: { url: string | null }) {
  const [failed, setFailed] = useState(false);
  return (
    <span class="search-link__round">
      <BodhiLeaf size={30} />
      {url && !failed && <img src={url} alt="" loading="lazy" decoding="async" onError={() => setFailed(true)} />}
    </span>
  );
}

interface VoiceSheetProps {
  open: boolean;
  state: VoiceState;
  onRetry: () => void;
  /** Nói bằng micro của bàn phím; null thì không có nút đó. */
  onKeyboardMic: (() => void) | null;
  /** Bác nói (hay gõ) xong vào ô chữ trong bảng. */
  onDictated: (text: string) => void;
  onClose: () => void;
}

/**
 * Bảng nghe giọng nói: micro nhấp nháy khi đang nghe, chữ nghe được hiện dần; không nghe được thì có nút "Nói lại".
 * iPhone thêm nút "Nói bằng micro của bàn phím" khi micro của trang chậm mở hay không nghe thấy gì (speechIphone.ts).
 */
function VoiceSheet({ open, state, onRetry, onKeyboardMic, onDictated, onClose }: VoiceSheetProps) {
  const opening = state.kind === 'listening' ? state.opening : null;
  const listening = state.kind === 'listening' && !opening;
  return (
    <Sheet open={open} onClose={onClose} label="Tìm bằng giọng nói">
      <SheetHeader title="Tìm bằng giọng nói" onClose={onClose} />
      {state.kind === 'dictating' ? (
        <DictationForm onSearch={onDictated} />
      ) : (
        <div class="sheet-body voice-sheet" aria-live="polite">
          <span class={listening ? 'voice-sheet__mic voice-sheet__mic--listening' : 'voice-sheet__mic'}>
            {opening ? <Spinner size={48} stroke={4} color="currentColor" /> : <Icon name="mic" size={48} />}
          </span>
          {state.kind === 'listening' ? (
            <>
              <p class="t-title-large voice-sheet__prompt">{opening ?? 'Bác nói tên bài kinh hay tên thầy'}</p>
              <p class="t-title-medium voice-sheet__heard">{state.text || (opening ? '' : 'Đang nghe…')}</p>
              {state.quiet && !opening && (
                <p class="t-body-large voice-sheet__heard">
                  Máy chưa nghe thấy gì. Bác nói to hơn chút, hay đưa điện thoại lại gần miệng nhé.
                </p>
              )}
            </>
          ) : (
            <>
              <p class="t-title-medium voice-sheet__error">{state.message}</p>
              <button type="button" class="filled-button pressable voice-sheet__retry" onClick={onRetry}>
                <Icon name="mic" size={26} />
                <span class="t-title-medium">Nói lại</span>
              </button>
            </>
          )}
          {onKeyboardMic && <KeyboardMicButton onClick={onKeyboardMic} />}
          <SpeechLog />
        </div>
      )}
    </Sheet>
  );
}

/** Ô chữ trong bảng nghe, mở kèm bàn phím: bác nói bằng micro của bàn phím iPhone, hay gõ, rồi bấm "Tìm". */
function DictationForm({ onSearch }: { onSearch: (text: string) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [text, setText] = useState('');
  // iPhone tự kéo ô chữ lên trên bàn phím.
  useLayoutEffect(() => input.current?.focus({ preventScroll: !onIphone() }), []);
  return (
    <form
      class="sheet-body voice-sheet"
      onSubmit={(event) => {
        event.preventDefault();
        if (text.trim()) onSearch(text);
      }}
    >
      <p class="t-body-large voice-sheet__error">
        Bác bấm hình micro ở góc dưới bàn phím rồi nói tên bài. Nói xong thì bấm “Tìm”.
      </p>
      <input
        ref={input}
        class="t-title-large voice-sheet__input"
        type="text"
        enterKeyHint="search"
        autoComplete="off"
        spellcheck={false}
        value={text}
        placeholder="Tên bài kinh, tên thầy"
        aria-label="Tên bài kinh hay tên thầy"
        onInput={(event) => setText(event.currentTarget.value)}
      />
      <button type="submit" class="filled-button pressable voice-sheet__search" disabled={!text.trim()}>
        <Icon name="search" size={26} />
        <span class="t-title-large">Tìm</span>
      </button>
    </form>
  );
}

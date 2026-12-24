import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { openBiography, openChant, openPrayer, openSpotlight, openVideos, playAndOpen } from '../../app/actions';
import { catalogIndex } from '../../data/catalog';
import type { Track } from '../../data/model';
import { isNotFound, SearchIndex, type SearchLink, type TrackGroup } from '../../domain/search';
import { ChantCard, PrayerCard } from '../components/Cards';
import { EmptyState, ListItemCard, SectionHeader, TrackRow } from '../components/Rows';
import { Sheet, SheetHeader } from '../components/Sheet';
import { Spinner } from '../components/Spinner';
import { useOverlay } from '../hooks';
import { BodhiLeaf, Icon } from '../Icon';
import { listen, speechSupported, type SpeechRequest } from '../speech';
import './Search.css';

const VOICE_SHEET = 'voice-search';

/** Lời báo khi không nghe được tên bài. iPhone: nghe xong thì tắt micro ngay, vì bác thường mở bài nghe liền sau đó. */
const SEARCH_BY_VOICE: SpeechRequest = {
  say: 'nói tên bài',
  instead: 'gõ chữ để tìm',
  feature: 'Tìm bằng giọng nói',
  keyboard: 'đóng bảng này, chạm vào ô tìm rồi nói bằng hình micro trên bàn phím',
  keepMic: false,
  pauseMs: 1_200,
};

interface Listening {
  readonly kind: 'listening';
  readonly text: string;
  /** iPhone: micro đang mở, bác chờ một chút hãy nói. */
  readonly opening: boolean;
  /** iPhone: micro mở một lúc rồi mà chưa nghe thấy gì. */
  readonly quiet: boolean;
}

type VoiceState = Listening | { readonly kind: 'error'; readonly message: string };

const LISTENING: Listening = { kind: 'listening', text: '', opening: false, quiet: false };

/**
 * Tìm bài kinh nghe, bài tụng, văn khấn, video và chuyên đề (SearchScreen.kt bên Android); gõ không dấu cũng được, hay
 * bấm micro rồi nói tên bài. Ô tìm kiếm trống thì có nút to "Bấm rồi nói tên bài cần tìm", chữ gợi ý tìm nhanh và mọi bài
 * kinh, chia theo chủ đề. Chạm "Tìm" trên bàn phím, chạm chữ gợi ý hay kéo danh sách thì bàn phím tự ẩn.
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
  const stopVoice = useRef<(() => void) | null>(null);

  // Đổi từ khoá thì xem kết quả từ đầu.
  useLayoutEffect(() => {
    if (scroller.current) scroller.current.scrollTop = 0;
  }, [query]);

  // Bảng nghe giọng nói đóng (kể cả bằng nút quay lại của điện thoại): thôi nghe.
  useEffect(() => {
    if (voiceSheet.open) return;
    stopVoice.current?.();
    stopVoice.current = null;
  }, [voiceSheet.open]);

  const hideKeyboard = () => input.current?.blur();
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

  // Nghe bắt đầu ngay trong lúc bấm (trình duyệt điện thoại chỉ cho mở micro khi người dùng vừa chạm).
  const startVoice = () => {
    hideKeyboard();
    stopVoice.current?.();
    const update = (change: Partial<Listening>) =>
      setVoice((old) => ({ ...(old.kind === 'listening' ? old : LISTENING), ...change }));
    setVoice(LISTENING);
    stopVoice.current = listen(
      {
        onOpening: () => update({ opening: true }),
        onListening: () => update({ opening: false }),
        onQuiet: () => update({ quiet: true }),
        onPartial: (text) => update({ text, quiet: false }),
        onFinal: (text) => {
          stopVoice.current = null;
          setQuery(text.trim().replace(/[.,!?;:]+$/u, ''));
          voiceSheet.hide();
        },
        onError: (message) => {
          stopVoice.current = null;
          setVoice({ kind: 'error', message });
        },
      },
      SEARCH_BY_VOICE,
    );
    if (!voiceSheet.open) voiceSheet.show();
  };

  if (!results) return null;
  const notFound = isNotFound(results);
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
              {results.chants.length > 0 && (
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
              )}
              {results.prayers.length > 0 && (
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
              )}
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
              {results.tracks.length > 0 && (
                <>
                  <SectionHeader title={`Bài kinh nghe (${results.tracks.length})`} />
                  {results.tracks.map((track, i) => (
                    <TrackRow key={track.id} track={track} onClick={() => play(results.tracks, i)} />
                  ))}
                </>
              )}
            </>
          )}
        </div>
      </div>
      <VoiceSheet open={voiceSheet.open} state={voice} onRetry={startVoice} onClose={voiceSheet.hide} />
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
  onClose: () => void;
}

/** Bảng nghe giọng nói: micro nhấp nháy khi đang nghe, chữ nghe được hiện dần; không nghe được thì có nút "Nói lại". */
function VoiceSheet({ open, state, onRetry, onClose }: VoiceSheetProps) {
  const opening = state.kind === 'listening' && state.opening;
  const listening = state.kind === 'listening' && !opening;
  return (
    <Sheet open={open} onClose={onClose} label="Tìm bằng giọng nói">
      <SheetHeader title="Tìm bằng giọng nói" onClose={onClose} />
      <div class="voice-sheet" aria-live="polite">
        <span class={listening ? 'voice-sheet__mic voice-sheet__mic--listening' : 'voice-sheet__mic'}>
          {opening ? <Spinner size={48} stroke={4} color="currentColor" /> : <Icon name="mic" size={48} />}
        </span>
        {state.kind === 'listening' ? (
          <>
            <p class="t-title-large voice-sheet__prompt">Bác nói tên bài kinh hay tên thầy</p>
            <p class="t-title-medium voice-sheet__heard">
              {state.text || (opening ? 'Đang mở micro, bác chờ một chút…' : 'Đang nghe…')}
            </p>
            {state.quiet && (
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
      </div>
    </Sheet>
  );
}

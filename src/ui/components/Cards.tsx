import { useRef, useState } from 'preact/hooks';
import { isDarkTheme } from '../../app/appearance';
import {
  playlistDisplayCount,
  youTubeThumbnailUrl,
  type Biography,
  type Chant,
  type Highlight,
  type Prayer,
  type Spotlight,
  type YouTubePlaylist,
} from '../../data/model';
import { chantProgress, chantTurnsOf, progressFraction } from '../../data/userData';
import { approxDurationLabel } from '../../domain/durations';
import { percentLabel } from '../../domain/text';
import { chantMinutesOf } from '../../reading/chantLines';
import { endColor, gradient, startColor } from '../colors';
import { BodhiLeaf, Icon, TopicIcon, TrashIcon } from '../Icon';
import './Cards.css';

const NO_BREAK_SPACE = ' ';

interface ChantCardProps {
  chant: Chant;
  onClick: () => void;
  /** Có thì cuối thẻ là nút thùng rác, thay cho mũi tên: xoá chỗ tụng dở của bài ("Đang tụng dở" ở Của tôi). */
  onRemove?: () => void;
}

/**
 * Thẻ một bài tụng (ChantCard bên Android): tên bài chữ to, rõ cho người lớn tuổi dễ nhìn; người soạn dịch hay lời giới
 * thiệu ngắn ở dòng dưới, kèm thời gian tụng ước tính (khi đã đếm xong số chữ của bài). Bài đang tụng dở thì có thêm
 * phần đã tụng, để biết mở ra là tụng tiếp được. Bài văn cúng (chỉ có ở bản web) có hình nén hương thay hình quyển
 * kinh; Chú Đại Bi thì ghi cả số biến bác chọn. Bấm vào đâu trên thẻ cũng mở bài (trừ nút thùng rác, nếu có).
 */
export function ChantCard({ chant, onClick, onRemove }: ChantCardProps) {
  const minutes = chantMinutesOf(chant.id);
  const turns = chantTurnsOf(chant.id);
  const saved = chantProgress.value.get(chant.id);
  const progress = saved ? progressFraction(saved) : null;
  const card = (
    <button type="button" class="reading-card pressable" onClick={onClick}>
      <span class="reading-card__icon">
        {chant.offering ? <TopicIcon iconKey="incense" size={30} /> : <Icon name="autoStories" size={28} />}
      </span>
      <span class="reading-card__text">
        <span class="t-title-large">{chant.title}</span>
        {chant.subtitle && <span class="t-body-large reading-card__subtitle">{chant.subtitle}</span>}
        {minutes != null && (
          <span class="t-body-medium reading-card__subtitle">
            Tụng {turns > 1 ? `${turns} biến, ` : ''}
            {approxDurationLabel(minutes)}
          </span>
        )}
        {progress != null && (
          <>
            <span class="t-label-large reading-card__progress-label">Đang tụng dở · {percentLabel(progress)}</span>
            <span class="reading-card__progress" aria-hidden="true">
              <span style={{ width: `${progress * 100}%` }} />
            </span>
          </>
        )}
      </span>
      {!onRemove && <Icon name="keyboardArrowRight" class="card-arrow" />}
    </button>
  );
  if (!onRemove) return card;
  return (
    <div class="removable-card">
      {card}
      <button
        type="button"
        class="icon-button pressable removable-card__remove"
        onClick={onRemove}
        aria-label={`Xoá chỗ tụng dở: ${chant.title}`}
      >
        <TrashIcon size={26} />
      </button>
    </div>
  );
}

/**
 * Thẻ một bài văn khấn (PrayerCard bên Android), để nhìn là biết bài nào dùng ở đâu, khi nào: ô icon màu riêng của bài,
 * nơi khấn chữ cùng màu, tên bài; dưới là ý nghĩa bài khấn rồi các dịp khấn.
 */
export function PrayerCard({ prayer, onClick }: { prayer: Prayer; onClick: () => void }) {
  const start = startColor(prayer.colors);
  const end = endColor(prayer.colors);
  // Chữ nơi khấn cùng màu với ô icon: nền tối thì pha sáng cho rõ, nền sáng thì dùng màu đậm.
  const accent = isDarkTheme.value ? `color-mix(in srgb, ${start} 55%, #fff)` : end;
  return (
    <button
      type="button"
      class="prayer-card pressable"
      onClick={onClick}
      style={{ '--prayer-tint': `color-mix(in srgb, ${start} 16%, transparent)`, '--prayer-accent': accent }}
    >
      <span class="prayer-card__head">
        <span class="prayer-card__icon" style={{ background: `linear-gradient(${start}, ${end})` }}>
          <TopicIcon iconKey={prayer.icon} size={34} />
        </span>
        <span class="prayer-card__names">
          {prayer.place && (
            <span class="prayer-card__place">
              <Icon name="place" size={18} />
              <span class="t-title-small">{prayer.place}</span>
            </span>
          )}
          <span class="t-title-large">{prayer.title}</span>
        </span>
        <Icon name="keyboardArrowRight" class="card-arrow" />
      </span>
      {prayer.meaning && <span class="t-body-large prayer-card__meaning">{keepLastWord(prayer.meaning.trimEnd())}</span>}
      {prayer.occasion && (
        <span class="prayer-card__occasion">
          <Icon name="calendarMonth" size={18} />
          <span class="t-body-medium">{keepPhrasesTogether(prayer.occasion)}</span>
        </span>
      )}
    </button>
  );
}

/** "Mùng 1, ngày rằm, ngày lễ" chỉ xuống dòng sau dấu phẩy, không ngắt giữa "ngày" và "rằm". */
function keepPhrasesTogether(text: string): string {
  return text
    .split(', ')
    .map((phrase) => phrase.replaceAll(' ', NO_BREAK_SPACE))
    .join(', ');
}

/** Chữ cuối đi cùng chữ trước nó, để dòng cuối không chỉ còn một chữ lẻ như "lộc.". */
function keepLastWord(text: string): string {
  const index = text.lastIndexOf(' ');
  return index < 0 ? text : text.slice(0, index) + NO_BREAK_SPACE + text.slice(index + 1);
}

/**
 * Thẻ video nổi bật (HighlightCard bên Android), như phim cuộc đời Đức Phật: nhãn nhỏ, tên phim, ảnh video, dòng giới
 * thiệu, và một "nút" trắng ghi cả độ dài phim, như "Xem phim · 26 phút". Cả thẻ bấm được.
 */
export function HighlightCard({ highlight, onClick }: { highlight: Highlight; onClick: () => void }) {
  const accent = endColor(highlight.colors);
  const seconds = highlight.video.durationSec;
  const minutes = seconds != null ? `${Math.floor((seconds + 30) / 60)}${NO_BREAK_SPACE}phút` : null;
  const action = [highlight.action, minutes].filter(Boolean).join(' · ');
  return (
    <button
      type="button"
      class="highlight-card pressable"
      style={{ background: gradient(highlight.colors) }}
      onClick={onClick}
      aria-label={`${highlight.title}. ${action}`}
    >
      <span class="highlight-card__head">
        <span class="highlight-card__names">
          {highlight.label && <span class="t-label-large highlight-card__label">{highlight.label.toUpperCase()}</span>}
          <span class="t-headline-small">{highlight.title}</span>
        </span>
        <VideoThumbnail videoId={highlight.video.id} accent={accent} />
      </span>
      {highlight.subtitle && <span class="t-body-large highlight-card__subtitle">{highlight.subtitle}</span>}
      <span class="highlight-card__action" style={{ color: accent }}>
        <Icon name="playArrow" size={26} />
        <span class="t-title-medium">{action}</span>
      </span>
    </button>
  );
}

/** Ảnh thu nhỏ 16:9 của video, nút phát tròn ở giữa; chưa tải được ảnh (như lúc chưa có mạng) thì chỉ có nút phát. */
function VideoThumbnail({ videoId, accent }: { videoId: string; accent: string }) {
  return (
    <span class="highlight-card__thumb">
      <HiddenOnError src={youTubeThumbnailUrl(videoId)} />
      <span class="highlight-card__thumb-play" style={{ color: accent }}>
        <Icon name="playArrow" size={26} />
      </span>
    </span>
  );
}

/** Ảnh tải từ mạng; không tải được thì ẩn đi, để lộ nền hay chữ thay thế phía sau. */
function HiddenOnError({ src, class: className }: { src: string; class?: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return <img class={className ?? 'net-image'} src={src} alt="" loading="lazy" decoding="async" onError={() => setFailed(true)} />;
}

/**
 * Bìa chuyên đề (SpotlightBanner bên Android), như "Các đời Đức Pháp chủ": nhãn CHUYÊN ĐỀ, tên, ảnh các vị gối lên
 * nhau, "Xem chuyên đề →"; lá Bồ-đề mờ ở góc phải.
 */
export function SpotlightBanner({ spotlight, onClick }: { spotlight: Spotlight; onClick: () => void }) {
  const placeholder = endColor(spotlight.colors);
  return (
    <button type="button" class="spotlight-banner pressable" style={{ background: gradient(spotlight.colors) }} onClick={onClick}>
      <BodhiLeaf size={150} class="spotlight-banner__leaf" />
      <span class="spotlight-banner__eyebrow t-label-large">CHUYÊN ĐỀ</span>
      <span class="t-headline-small spotlight-banner__title">{spotlight.title}</span>
      {spotlight.subtitle && <span class="t-body-medium spotlight-banner__subtitle">{spotlight.subtitle}</span>}
      <span class="spotlight-banner__foot">
        <span class="spotlight-banner__people">
          {spotlight.people.map((person, i) => (
            <PersonAvatar key={person.id} person={person} order={i + 1} placeholder={placeholder} />
          ))}
        </span>
        <span class="t-label-large spotlight-banner__more">
          Xem chuyên đề
          <Icon name="arrowForward" size={18} />
        </span>
      </span>
    </button>
  );
}

/** Ảnh tròn viền trắng của một vị; khi ảnh chưa tải được (như lúc chưa có mạng) thì hiện số thứ tự. */
function PersonAvatar({ person, order, placeholder }: { person: Biography; order: number; placeholder: string }) {
  return (
    <span class="person-avatar" style={{ background: placeholder }}>
      <span class="t-title-small">{order}</span>
      {person.photo && <HiddenOnError src={smallPhoto(person.photo.url)} class="person-avatar__photo" />}
    </span>
  );
}

/**
 * Bản nhỏ của ảnh Wikimedia (đường dẫn ".../500px-Tên.png"): hình tròn 44 px chỉ cần bản rộng 120 px, chừng 40 KB, thay
 * cho bản 500 px nặng tới gần nửa MB, đỡ tốn 4G của bác. Wikimedia chỉ có sẵn một số bề rộng (120, 250, 500…; 160 thì
 * không có). Ảnh ở nơi khác thì giữ nguyên.
 */
function smallPhoto(url: string): string {
  return /^https:\/\/[a-z.]*wikimedia\.org\//.test(url) ? url.replace(/\/\d+px-/, '/120px-') : url;
}

/** Tên kênh YouTube và cách phát, trên hàng playlist của kênh. */
export function YouTubeChannelHeader({ name }: { name: string }) {
  return (
    <div class="channel-header">
      <h2 class="t-title-large">{name}</h2>
      <p class="t-body-medium">Video YouTube · chỉ phát khi đang hiện trên màn hình</p>
    </div>
  );
}

interface PlaylistRowProps {
  playlists: readonly YouTubePlaylist[];
  onOpen: (id: string) => void;
  /** Chỉ hiện sẵn chừng này thẻ đầu, kèm ô "Xem thêm" ở cuối hàng; không có thì hiện hết. */
  limit?: number;
}

/**
 * Hàng thẻ playlist YouTube, cuộn ngang. Có [limit] mà kênh nhiều danh sách hơn thì cuối hàng là ô "Xem thêm N danh
 * sách": bấm vào thì hiện nốt, tiêu điểm tới thẻ đầu tiên vừa hiện (đúng chỗ ô vừa bấm).
 */
export function PlaylistRow({ playlists, onOpen, limit }: PlaylistRowProps) {
  const [expanded, setExpanded] = useState(false);
  const row = useRef<HTMLDivElement>(null);
  const hiddenCount = limit != null && !expanded ? Math.max(0, playlists.length - limit) : 0;
  const shown = hiddenCount > 0 ? playlists.slice(0, limit) : playlists;
  const showMore = () => {
    const first = shown.length;
    setExpanded(true);
    window.setTimeout(() => (row.current?.children[first] as HTMLElement | undefined)?.focus({ preventScroll: true }), 0);
  };
  return (
    <div class="h-scroll" ref={row}>
      {shown.map((playlist) => (
        <PlaylistCard key={playlist.id} playlist={playlist} onClick={() => onOpen(playlist.id)} />
      ))}
      {hiddenCount > 0 && (
        <button type="button" class="playlist-card playlist-card--more" onClick={showMore}>
          <span class="playlist-card__thumb">
            <Icon name="videoLibrary" size={36} />
          </span>
          <span class="t-title-small clamp-2 playlist-card__title">Xem thêm {hiddenCount} danh sách</span>
        </button>
      )}
    </div>
  );
}

/** Thẻ playlist: ảnh 16:9, nút phát ở giữa, nhãn số video ở góc như cách YouTube hiển thị. */
function PlaylistCard({ playlist, onClick }: { playlist: YouTubePlaylist; onClick: () => void }) {
  const count = playlistDisplayCount(playlist);
  return (
    <button type="button" class="playlist-card" onClick={onClick}>
      <span class="playlist-card__thumb">
        {playlist.thumbnailUrl && <HiddenOnError src={playlist.thumbnailUrl} />}
        <Icon name="playCircleFilled" size={44} class="playlist-card__play" />
        <span class="playlist-card__count">
          <Icon name="videoLibrary" size={16} />
          <span class="t-label-large">{count != null ? `${count} video` : 'Tất cả'}</span>
        </span>
      </span>
      <span class="t-title-small clamp-2 playlist-card__title">{playlist.title}</span>
    </button>
  );
}

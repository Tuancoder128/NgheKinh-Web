import type { RefObject } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { back } from '../../app/nav';
import { catalogIndex, type CatalogIndex } from '../../data/catalog';
import { playlistDisplayCount, type YouTubePlaylist } from '../../data/model';
import { isOnline } from '../../data/network';
import { addRecentVideo, recentVideos, videoIdOfRecent } from '../../data/userData';
import { fetchVideoInfo, MAX_EMBED_PLAYLIST, youTubePlaylistUrl, type VideoInfo } from '../../player/youtube';
import { EmptyState } from '../components/Rows';
import { Spinner } from '../components/Spinner';
import { VideoRow } from '../components/VideoRow';
import { YouTubeEmbed, type EmbedControl, type StartedVideo } from '../components/YouTubeEmbed';
import { Icon } from '../Icon';
import './Video.css';

interface FoundVideos {
  /** Tên kênh, hoặc tên vị thầy với playlist tự chọn. */
  readonly ownerName: string;
  readonly playlist: YouTubePlaylist;
}

/**
 * Video theo mã trên địa chỉ: playlist (của kênh, của vị thầy), chủ đề gồm video, video nổi bật; hay "yt:<mã video>" với
 * một video trong "Nghe gần đây".
 */
function findVideos(index: CatalogIndex | null, id: string): FoundVideos | null {
  const videoId = videoIdOfRecent(id);
  if (videoId) {
    const recent = recentVideos.peek()[videoId];
    const title = recent?.title ?? 'Video đã xem';
    return {
      ownerName: recent?.channel ?? '',
      playlist: {
        id,
        title,
        videoCount: null,
        thumbnailUrl: null,
        videos: [{ id: videoId, title, channel: recent?.channel ?? null, durationSec: recent?.durationSec ?? null }],
      },
    };
  }
  return index?.youtubePlaylist(id) ?? null;
}

/**
 * Xem video YouTube (YouTubePlaylistScreen.kt bên Android, bản phát hành): trình phát chính thức của YouTube ở trên,
 * danh sách video bên dưới, bấm để đổi video, hết video thì sang video kế. Playlist tự chọn (của một vị thầy, chủ đề gồm
 * video, video nổi bật) lấy danh sách từ danh mục; playlist của kênh lấy từ trình phát, kèm nút mở trên YouTube.
 */
export function VideoScreen({ id, active }: { id: string; active: boolean }) {
  const index = catalogIndex.value;
  const found = useMemo(() => findVideos(index, id), [index, id]);
  return (
    <>
      <header class="top-bar">
        <button type="button" class="icon-button pressable" onClick={back} aria-label="Quay lại">
          <Icon name="arrowBack" />
        </button>
        <h1 class="t-title-large top-bar__title clamp-1">{found?.playlist.title}</h1>
      </header>
      {!found ? (
        <EmptyState title="Không tìm thấy video này" message="Bác bấm nút quay lại để xem mục khác nhé." />
      ) : found.playlist.videos.length > 0 ? (
        <CuratedVideos found={found} active={active} />
      ) : (
        <ChannelPlaylist found={found} active={active} />
      )}
    </>
  );
}

/** Playlist tự chọn: mở ra là video đầu tự phát; bấm video khác trong danh sách để đổi. */
function CuratedVideos({ found, active }: { found: FoundVideos; active: boolean }) {
  const { ownerName, playlist } = found;
  const videos = playlist.videos;
  const [current, setCurrent] = useState(0);
  const [playing, setPlaying] = useState(false);
  const control = useRef<EmbedControl | null>(null);
  const video = videos[current] ?? videos[0];

  // Video bắt đầu phát thì ghi vào "Nghe gần đây", với tên và kênh có sẵn trong danh mục.
  const onStarted = (started: StartedVideo) => {
    const known = videos.find((item) => item.id === started.id);
    if (known) {
      addRecentVideo({
        id: known.id,
        title: known.title,
        channel: known.channel ?? (ownerName || started.author),
        durationSec: known.durationSec ?? started.durationSec,
      });
    } else if (started.title) {
      addRecentVideo({ id: started.id, title: started.title, channel: started.author ?? ownerName, durationSec: started.durationSec });
    }
  };

  return (
    <div class="video-screen">
      <div class="video-screen__main">
        <YouTubeEmbed
          videoId={video.id}
          active={active}
          control={control}
          onVideoStarted={onStarted}
          // Hết video thì phát tiếp video kế trong danh sách.
          onEnded={() => setCurrent((i) => (i < videos.length - 1 ? i + 1 : i))}
          onPlayingChange={setPlaying}
        />
      </div>
      <div class="screen-scroll video-screen__side">
        <div class="video-screen__info">
          <PlaylistTitle ownerName={ownerName} playlist={playlist} />
          <NoteCard />
        </div>
        {videos.map((item, i) => (
          <VideoRow
            key={item.id}
            video={item}
            isCurrent={i === current}
            isPlaying={playing}
            showUploader
            onClick={() => {
              if (i === current) {
                control.current?.play();
                return;
              }
              setCurrent(i);
              // Đổi video ngay trong lúc bác chạm, không đợi vẽ lại: trình duyệt cho phát có tiếng.
              control.current?.load(item.id);
            }}
          />
        ))}
      </div>
    </div>
  );
}

/**
 * Playlist của một kênh: trình phát chạy cả playlist, hết video thì tự sang video kế. Bên dưới là danh sách video mà
 * trình phát cho biết (tối đa 200 video đầu), bấm để xem video đó. Bản Android phát hành chỉ có trình phát; bản thử
 * nghiệm (debug) có danh sách nhưng phát bằng trình phát riêng, trái điều khoản của YouTube.
 */
function ChannelPlaylist({ found, active }: { found: FoundVideos; active: boolean }) {
  const { ownerName, playlist } = found;
  const [videoIds, setVideoIds] = useState<readonly string[] | null>(null);
  // Lâu quá chưa lấy được danh sách video: hiện nút "Thử lại" (danh sách về muộn vẫn hiện).
  const [slow, setSlow] = useState(false);
  const [current, setCurrent] = useState(0);
  const [playing, setPlaying] = useState(false);
  const control = useRef<EmbedControl | null>(null);
  const list = useRef<HTMLDivElement>(null);
  const onStarted = (started: StartedVideo) => {
    // Chưa biết tên video (mạng chập chờn) thì thôi, không ghi video thiếu tên.
    if (!started.title) return;
    addRecentVideo({ id: started.id, title: started.title, channel: started.author ?? ownerName, durationSec: started.durationSec });
  };
  // Trình phát chỉ cho biết 200 video đầu: playlist dài hơn thì chỉ cách xem phần còn lại.
  const cut =
    videoIds != null &&
    videoIds.length >= MAX_EMBED_PLAYLIST &&
    (playlist.videoCount == null || playlist.videoCount > videoIds.length);
  return (
    <div class="video-screen">
      <div class="video-screen__main">
        <YouTubeEmbed
          playlistId={playlist.id}
          active={active}
          control={control}
          onVideoStarted={onStarted}
          onPlaylist={(ids) => {
            setVideoIds(ids);
            setSlow(false);
          }}
          onPlaylistSlow={() => setSlow(true)}
          onPlaylistIndex={setCurrent}
          onPlayingChange={setPlaying}
        />
      </div>
      <div class="screen-scroll video-screen__side" ref={list}>
        <div class="video-screen__info">
          <PlaylistTitle ownerName={ownerName} playlist={playlist} />
          <NoteCard />
          <a
            class="outlined-button pressable video-screen__youtube"
            href={youTubePlaylistUrl(playlist.id)}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Icon name="link" size={18} />
            Mở trên YouTube
          </a>
        </div>
        {videoIds?.map((videoId, i) => (
          <ChannelVideoRow
            key={`${i}:${videoId}`}
            videoId={videoId}
            position={i + 1}
            scroller={list}
            isCurrent={i === current}
            isPlaying={playing}
            onClick={() => (i === current ? control.current?.play() : control.current?.playAt(i))}
          />
        ))}
        <ListNote
          videoIds={videoIds}
          cut={cut}
          slow={slow}
          onRetry={() => {
            setSlow(false);
            control.current?.retryPlaylist();
            // Nút "Thử lại" biến mất: đưa chỗ đang chọn (bàn phím, trình đọc màn hình) về tên playlist, không rơi về đầu trang.
            list.current?.querySelector<HTMLElement>('.video-screen__title')?.focus({ preventScroll: true });
          }}
        />
      </div>
    </div>
  );
}

/** Một video của playlist kênh: tên hỏi YouTube khi dòng sắp cuộn tới; chưa biết tên thì ghi số thứ tự. */
function ChannelVideoRow({
  videoId,
  position,
  scroller,
  isCurrent,
  isPlaying,
  onClick,
}: {
  videoId: string;
  position: number;
  scroller: RefObject<HTMLElement>;
  isCurrent: boolean;
  isPlaying: boolean;
  onClick: () => void;
}) {
  const row = useRef<HTMLDivElement>(null);
  const info = useVideoInfo(videoId, row, scroller);
  return (
    <div ref={row}>
      <VideoRow
        video={{ id: videoId, title: info?.title ?? `Video thứ ${position}`, channel: null, durationSec: null }}
        isCurrent={isCurrent}
        isPlaying={isPlaying}
        onClick={onClick}
      />
    </div>
  );
}

/** Hỏi tên video không được (mạng chập chờn, YouTube trả lời chậm) thì hỏi lại chừng này lần nữa, cách nhau lâu dần. */
const TITLE_RETRIES = 2;
const TITLE_RETRY_MS = 3_000;

/** Tên video [videoId], hỏi YouTube khi dòng [row] sắp cuộn tới trong khung [scroller]; null khi chưa biết. */
function useVideoInfo(videoId: string, row: RefObject<Element>, scroller: RefObject<Element>): VideoInfo | null {
  const [info, setInfo] = useState<VideoInfo | null>(null);
  const [near, setNear] = useState(false);
  const [tries, setTries] = useState(0);
  const online = isOnline.value;
  useEffect(() => {
    const element = row.current;
    if (near || !element) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setNear(true);
      },
      { root: scroller.current, rootMargin: '600px 0px' },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [near]);
  // Mất mạng lúc đang hỏi thì có mạng lại hỏi tiếp; hỏi không được thì hỏi lại sau ít giây.
  useEffect(() => {
    if (!near || info || !online) return;
    let cancelled = false;
    let retry = 0;
    void fetchVideoInfo(videoId).then((result) => {
      if (cancelled) return;
      if (result) setInfo(result);
      else if (tries < TITLE_RETRIES) retry = window.setTimeout(() => setTries((n) => n + 1), TITLE_RETRY_MS * (tries + 1));
    });
    return () => {
      cancelled = true;
      window.clearTimeout(retry);
    };
  }, [near, online, tries]);
  return info;
}

/**
 * Dòng cuối danh sách video của kênh: đang tải (vòng xoay), lâu quá chưa tải được (nút "Thử lại"), hay chỉ hiện được 200
 * video đầu. Mất mạng thì khung video đã báo, ở đây không nhắc lại.
 */
function ListNote({
  videoIds,
  cut,
  slow,
  onRetry,
}: {
  videoIds: readonly string[] | null;
  cut: boolean;
  slow: boolean;
  onRetry: () => void;
}) {
  if (videoIds == null) {
    if (!isOnline.value) return null;
    if (slow) {
      return (
        <div class="video-screen__note video-screen__note--retry">
          <p class="t-body-large">Chưa tải được danh sách video. Bác bấm "Thử lại" nhé.</p>
          <button type="button" class="filled-button pressable" onClick={onRetry}>
            Thử lại
          </button>
        </div>
      );
    }
    return (
      <p class="t-body-large video-screen__note video-screen__note--loading" role="status">
        <Spinner size={24} stroke={3} color="var(--primary)" />
        Đang tải danh sách video…
      </p>
    );
  }
  if (!cut) return null;
  return (
    <p class="t-body-medium video-screen__note">
      Ở đây hiện {MAX_EMBED_PLAYLIST} video đầu của danh sách. Muốn xem các video khác, bác bấm "Mở trên YouTube" nhé.
    </p>
  );
}

function PlaylistTitle({ ownerName, playlist }: { ownerName: string; playlist: YouTubePlaylist }) {
  const count = playlistDisplayCount(playlist);
  const meta = [ownerName, count != null ? `${count} video` : ''].filter(Boolean).join(' · ');
  return (
    <>
      <h2 class="t-headline-small video-screen__title" tabIndex={-1}>
        {playlist.title}
      </h2>
      {meta && <p class="t-body-medium video-screen__meta">{meta}</p>}
    </>
  );
}

function NoteCard() {
  return (
    <p class="note-card t-body-medium">
      <Icon name="info" size={20} />
      <span>
        Video phát bằng trình phát chính thức của YouTube. Theo quy định của YouTube, video chỉ phát khi đang hiện trên màn
        hình.
      </span>
    </p>
  );
}

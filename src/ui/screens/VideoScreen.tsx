import { useMemo, useRef, useState } from 'preact/hooks';
import { back } from '../../app/nav';
import { catalogIndex, type CatalogIndex } from '../../data/catalog';
import { playlistDisplayCount, type YouTubePlaylist } from '../../data/model';
import { addRecentVideo, recentVideos, videoIdOfRecent } from '../../data/userData';
import { youTubePlaylistUrl } from '../../player/youtube';
import { EmptyState } from '../components/Rows';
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
 * Xem video YouTube (YouTubePlaylistScreen.kt bên Android, bản phát hành): trình phát chính thức của YouTube ở trên.
 * Playlist tự chọn (của một vị thầy, chủ đề gồm video, video nổi bật) có danh sách video bên dưới, bấm để đổi video, hết
 * video thì sang video kế. Playlist của kênh thì trình phát chạy cả playlist, kèm nút mở trên YouTube.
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
            onClick={() => (i === current ? control.current?.play() : setCurrent(i))}
          />
        ))}
      </div>
    </div>
  );
}

/** Playlist của một kênh: trình phát chạy cả playlist; danh sách video xem ngay trong trình phát. */
function ChannelPlaylist({ found, active }: { found: FoundVideos; active: boolean }) {
  const { ownerName, playlist } = found;
  const onStarted = (started: StartedVideo) => {
    // Chưa biết tên video (mạng chập chờn) thì thôi, không ghi video thiếu tên.
    if (!started.title) return;
    addRecentVideo({ id: started.id, title: started.title, channel: started.author ?? ownerName, durationSec: started.durationSec });
  };
  return (
    <div class="video-screen">
      <div class="video-screen__main">
        <YouTubeEmbed playlistId={playlist.id} active={active} onVideoStarted={onStarted} />
      </div>
      <div class="screen-scroll video-screen__side">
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
      </div>
    </div>
  );
}

function PlaylistTitle({ ownerName, playlist }: { ownerName: string; playlist: YouTubePlaylist }) {
  const count = playlistDisplayCount(playlist);
  const meta = [ownerName, count != null ? `${count} video` : ''].filter(Boolean).join(' · ');
  return (
    <>
      <h2 class="t-headline-small video-screen__title">{playlist.title}</h2>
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

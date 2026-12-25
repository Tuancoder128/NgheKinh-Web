// Danh mục kinh, cùng định dạng với app/src/main/assets/catalog.json bên Android (xem data/model/Catalog.kt).
// Lúc đọc, normalizeCatalog điền sẵn giá trị mặc định nên ở đây các danh sách luôn có (có thể rỗng).

export interface Catalog {
  readonly version: number;
  readonly updatedAt: string | null;
  readonly sources: readonly Source[];
  readonly categories: readonly Category[];
  readonly tracks: readonly Track[];
  readonly youtubeChannels: readonly YouTubeChannel[];
  /** Các bậc thầy có bài giảng, hiện ở trang của vị đó trong chuyên đề (Biography.teacherId). */
  readonly teachers: readonly Teacher[];
  /** Chuyên đề đọc có bìa nổi bật ở Trang chủ, ví dụ "Các đời Đức Pháp chủ". */
  readonly spotlights: readonly Spotlight[];
  /** Video nổi bật có thẻ riêng ở Trang chủ, ví dụ phim cuộc đời Đức Phật. */
  readonly highlights: readonly Highlight[];
  /** Bài văn khấn, hiện ở Trang chủ ngay dưới bài tụng. */
  readonly prayers: readonly Prayer[];
  /** Bài tụng có lời để tụng theo. */
  readonly chants: readonly Chant[];
}

/** Bài văn khấn: chỉ có lời để đọc, không có audio. */
export interface Prayer {
  readonly id: string;
  readonly title: string;
  readonly occasion: string | null;
  readonly heading: string | null;
  /** Nơi khấn, ví dụ "Cúng tại nhà": dòng trên cùng của thẻ. */
  readonly place: string | null;
  readonly meaning: string | null;
  readonly icon: string | null;
  readonly colors: readonly string[];
  readonly paragraphs: readonly string[];
}

/**
 * Bài tụng có lời (kinh, danh hiệu Phật, văn cúng). Lời trong [text], hoặc trong file [textAsset] (như
 * "chants/kinh-duoc-su.txt").
 */
export interface Chant {
  readonly id: string;
  readonly title: string;
  readonly subtitle: string | null;
  readonly heading: string | null;
  readonly text: string | null;
  readonly textAsset: string | null;
  readonly sourceId: string | null;
  /** Các bài audio tụng đúng lời này; lời có audio không hiện ở mục Tụng kinh. */
  readonly trackIds: readonly string[];
  /**
   * Văn cúng (nghi thức cúng, bài cầu siêu; chỉ có ở bản web, xem vanCung.json): có mục riêng ở Trang chủ, và là một
   * buổi lễ nên không chia theo số phút tụng mỗi ngày. Mọi chức năng khác như bài tụng.
   */
  readonly offering: boolean;
  /** Lời giới thiệu của người soạn, mỗi phần tử một đoạn: để đọc trước khi tụng, chữ tự chạy bỏ qua. */
  readonly intro: readonly string[];
}

export interface Spotlight {
  readonly id: string;
  readonly title: string;
  readonly subtitle: string | null;
  readonly intro: string | null;
  readonly colors: readonly string[];
  readonly tenureLabel: string;
  readonly people: readonly Biography[];
}

export interface Highlight {
  readonly id: string;
  readonly label: string | null;
  readonly title: string;
  readonly subtitle: string | null;
  /** Chữ trên nút, ví dụ "Xem phim"; sau đó là độ dài video, như "Xem phim · 26 phút". */
  readonly action: string;
  readonly colors: readonly string[];
  readonly video: PlaylistVideo;
}

export interface Biography {
  readonly id: string;
  readonly rank: string;
  readonly name: string;
  readonly lifespan: string;
  readonly tenure: string;
  readonly photo: Photo | null;
  readonly summary: string;
  readonly facts: readonly { readonly label: string; readonly value: string }[];
  readonly sections: readonly { readonly title: string; readonly text: string }[];
  readonly teacherId: string | null;
  readonly references: readonly { readonly title: string; readonly url: string }[];
}

export interface Photo {
  readonly url: string;
  readonly author: string;
  readonly license: string;
  readonly sourceUrl: string;
}

export interface Teacher {
  readonly id: string;
  readonly name: string;
  readonly subtitle: string | null;
  readonly categoryIds: readonly string[];
  readonly youtubeChannelIds: readonly string[];
  readonly playlists: readonly YouTubePlaylist[];
}

export interface YouTubeChannel {
  readonly id: string;
  readonly name: string;
  readonly url: string;
  readonly playlists: readonly YouTubePlaylist[];
}

export interface YouTubePlaylist {
  /** Mã playlist (PL…); "Tất cả video" của kênh dùng playlist tải lên (UU…). */
  readonly id: string;
  readonly title: string;
  readonly videoCount: number | null;
  readonly thumbnailUrl: string | null;
  /** Playlist tự chọn: các video lẻ, phát theo danh sách này. */
  readonly videos: readonly PlaylistVideo[];
}

export interface PlaylistVideo {
  readonly id: string;
  readonly title: string;
  readonly channel: string | null;
  readonly durationSec: number | null;
}

/** Nơi cung cấp audio (chùa, tu viện, thư viện) kèm giấy phép sử dụng. */
export interface Source {
  readonly id: string;
  readonly name: string;
  readonly description: string | null;
  readonly url: string | null;
  readonly license: string | null;
  readonly licenseUrl: string | null;
  readonly note: string | null;
}

export interface Category {
  readonly id: string;
  readonly title: string;
  readonly subtitle: string | null;
  /** Key icon chủ đề, như "lotus", "monk-staff"; không có hay key lạ thì dùng lá Bồ-đề. */
  readonly icon: string | null;
  /** Hai mã màu hex cho nền gradient. */
  readonly colors: readonly string[];
  /** Chủ đề gồm video YouTube tự chọn thay cho bài audio. */
  readonly videos: readonly PlaylistVideo[];
  /** Đứng đầu hàng "Chủ đề" ở Trang chủ, trước cả các chủ đề có bài nghe. */
  readonly pinned: boolean;
}

export interface Track {
  readonly id: string;
  readonly title: string;
  readonly categoryId: string;
  readonly sourceId: string;
  readonly reciter: string | null;
  readonly durationSec: number | null;
  readonly audioUrl: string;
  readonly pageUrl: string | null;
  readonly featured: boolean;
  readonly description: string | null;
  readonly text: string | null;
}

/** Số video hiện trên thẻ playlist: số ghi trong danh mục, hoặc số video tự chọn. */
export function playlistDisplayCount(playlist: YouTubePlaylist): number | null {
  return playlist.videoCount ?? (playlist.videos.length > 0 ? playlist.videos.length : null);
}

/** Ảnh video YouTube (16:9, có sẵn cho mọi video). */
export function youTubeThumbnailUrl(videoId: string): string {
  return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
}

// ---- Đọc JSON: điền giá trị mặc định như kotlinx.serialization bên Android ----

type Raw = Record<string, unknown>;

const str = (value: unknown): string | null => (typeof value === 'string' ? value : null);
const num = (value: unknown): number | null => (typeof value === 'number' && Number.isFinite(value) ? value : null);
const list = <T>(value: unknown, map: (item: Raw) => T): T[] =>
  Array.isArray(value) ? value.filter((item) => item && typeof item === 'object').map((item) => map(item as Raw)) : [];
const strings = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];

const video = (raw: Raw): PlaylistVideo => ({
  id: String(raw.id),
  title: String(raw.title ?? ''),
  channel: str(raw.channel),
  durationSec: num(raw.durationSec),
});

const playlist = (raw: Raw): YouTubePlaylist => ({
  id: String(raw.id),
  title: String(raw.title ?? ''),
  videoCount: num(raw.videoCount),
  thumbnailUrl: str(raw.thumbnailUrl),
  videos: list(raw.videos, video),
});

export function normalizeCatalog(raw: Raw): Catalog {
  return {
    version: num(raw.version) ?? 1,
    updatedAt: str(raw.updatedAt),
    sources: list(raw.sources, (s) => ({
      id: String(s.id),
      name: String(s.name ?? ''),
      description: str(s.description),
      url: str(s.url),
      license: str(s.license),
      licenseUrl: str(s.licenseUrl),
      note: str(s.note),
    })),
    categories: list(raw.categories, (c) => ({
      id: String(c.id),
      title: String(c.title ?? ''),
      subtitle: str(c.subtitle),
      icon: str(c.icon),
      colors: strings(c.colors),
      videos: list(c.videos, video),
      pinned: c.pinned === true,
    })),
    tracks: list(raw.tracks, (t) => ({
      id: String(t.id),
      title: String(t.title ?? ''),
      categoryId: String(t.categoryId ?? ''),
      sourceId: String(t.sourceId ?? ''),
      reciter: str(t.reciter),
      durationSec: num(t.durationSec),
      audioUrl: String(t.audioUrl ?? ''),
      pageUrl: str(t.pageUrl),
      featured: t.featured === true,
      description: str(t.description),
      text: str(t.text),
    })),
    youtubeChannels: list(raw.youtubeChannels, (c) => ({
      id: String(c.id),
      name: String(c.name ?? ''),
      url: String(c.url ?? ''),
      playlists: list(c.playlists, playlist),
    })),
    teachers: list(raw.teachers, (t) => ({
      id: String(t.id),
      name: String(t.name ?? ''),
      subtitle: str(t.subtitle),
      categoryIds: strings(t.categoryIds),
      youtubeChannelIds: strings(t.youtubeChannelIds),
      playlists: list(t.playlists, playlist),
    })),
    spotlights: list(raw.spotlights, (s) => ({
      id: String(s.id),
      title: String(s.title ?? ''),
      subtitle: str(s.subtitle),
      intro: str(s.intro),
      colors: strings(s.colors),
      tenureLabel: str(s.tenureLabel) ?? 'Ngôi vị',
      people: list(s.people, (p) => ({
        id: String(p.id),
        rank: String(p.rank ?? ''),
        name: String(p.name ?? ''),
        lifespan: String(p.lifespan ?? ''),
        tenure: String(p.tenure ?? ''),
        photo:
          p.photo && typeof p.photo === 'object'
            ? {
                url: String((p.photo as Raw).url ?? ''),
                author: String((p.photo as Raw).author ?? ''),
                license: String((p.photo as Raw).license ?? ''),
                sourceUrl: String((p.photo as Raw).sourceUrl ?? ''),
              }
            : null,
        summary: String(p.summary ?? ''),
        facts: list(p.facts, (f) => ({ label: String(f.label ?? ''), value: String(f.value ?? '') })),
        sections: list(p.sections, (f) => ({ title: String(f.title ?? ''), text: String(f.text ?? '') })),
        teacherId: str(p.teacherId),
        references: list(p.references, (f) => ({ title: String(f.title ?? ''), url: String(f.url ?? '') })),
      })),
    })),
    highlights: list(raw.highlights, (h) => ({
      id: String(h.id),
      label: str(h.label),
      title: String(h.title ?? ''),
      subtitle: str(h.subtitle),
      action: str(h.action) ?? 'Xem ngay',
      colors: strings(h.colors),
      video: video((h.video ?? {}) as Raw),
    })),
    prayers: list(raw.prayers, (p) => ({
      id: String(p.id),
      title: String(p.title ?? ''),
      occasion: str(p.occasion),
      heading: str(p.heading),
      place: str(p.place),
      meaning: str(p.meaning),
      icon: str(p.icon),
      colors: strings(p.colors),
      paragraphs: strings(p.paragraphs),
    })),
    chants: list(raw.chants, (c) => ({
      id: String(c.id),
      title: String(c.title ?? ''),
      subtitle: str(c.subtitle),
      heading: str(c.heading),
      text: str(c.text),
      textAsset: str(c.textAsset),
      sourceId: str(c.sourceId),
      trackIds: strings(c.trackIds),
      offering: c.offering === true,
      intro: strings(c.intro),
    })),
  };
}

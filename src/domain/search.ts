import type { CatalogIndex } from '../data/catalog';
import { playlistDisplayCount, youTubeThumbnailUrl, type Chant, type Prayer, type Track } from '../data/model';
import {
  asksFor,
  asksForCalendar,
  CHANT_NAMES,
  MEMORIAL_NAMES,
  otherWordings,
  RITE_NAMES,
  SECTION_NAMES,
} from './searchNames';
import { asRequest } from './searchRequest';
import { foldVietnamese } from './text';

// Tìm kiếm như SearchViewModel.kt bên Android: so cả dấu khi gõ có dấu, rồi bỏ dấu; chữ cuối có thể đang gõ dở.

/** Chữ gợi ý tìm nhanh: tên các bài kinh, chủ đề có trong danh mục. Chữ nào không ra bài thì không hiện. */
const SUGGESTIONS = ['A Di Đà', 'Địa Tạng', 'Dược Sư', 'Pháp Hoa', 'Sám hối', 'Vu Lan', 'Niệm Phật', 'Cầu an'];

/** Loại của một mục video hay chuyên đề trong kết quả tìm: quyết định chạm vào thì mở gì. */
export type SearchLinkKind = 'topicVideos' | 'highlight' | 'playlist' | 'spotlight' | 'biography';

/**
 * Một video, playlist hay chuyên đề hợp với từ khoá.
 *
 * @param subtitle như "Video · ĐĐ. Thích Trí Thanh tụng" hay "Phim nên xem · 26 phút"
 * @param imageUrl ảnh video (16:9) hay ảnh chân dung; null thì hiện lá Bồ-đề
 */
export interface SearchLink {
  readonly kind: SearchLinkKind;
  readonly id: string;
  readonly title: string;
  readonly subtitle: string | null;
  readonly imageUrl: string | null;
}

/** Một nhóm bài liền nhau cùng chủ đề trong danh sách mọi bài kinh; [start] là vị trí bài đầu nhóm. */
export interface TrackGroup {
  readonly title: string;
  readonly start: number;
  readonly count: number;
}

/** Một mục nằm giữa bài tụng, như "Thần chú Vãng Sanh" trong Kinh A Di Đà; [section] là tên mục ở Mục lục. */
export interface ChantSection {
  readonly title: string;
  readonly note?: string;
  readonly chant: Chant;
  readonly section: string;
}

export interface SearchResults {
  /** Bài kinh nghe hợp với từ khoá, bài có nguyên cụm từ khoá trong tên lên đầu; ô tìm kiếm trống thì là mọi bài. */
  readonly tracks: readonly Track[];
  /** Bác nói muốn nghe ("cho tôi nghe kinh…"): [tracks] hiện trên cùng; không thì ở dưới cùng. */
  readonly tracksFirst: boolean;
  /** Ô tìm kiếm trống: [tracks] chia theo chủ đề. */
  readonly groups: readonly TrackGroup[];
  /** Bài tụng hợp với từ khoá; bài mà từ khoá là tên khác của nó (searchNames.ts) lên đầu. */
  readonly chants: readonly Chant[];
  readonly sections: readonly ChantSection[];
  readonly prayers: readonly Prayer[];
  /** Văn khấn hiện trước bài tụng: tên bài khấn có nguyên cụm từ khoá (như "văn khấn"), tên bài tụng thì không. */
  readonly prayersFirst: boolean;
  readonly videos: readonly SearchLink[];
  readonly spotlights: readonly SearchLink[];
  /** Từ khoá là tìm màn niệm Phật đếm chuỗi hạt: hiện thẻ "Niệm Phật" trên cùng. */
  readonly beads: boolean;
  /** Từ khoá là tìm phần Ngày giỗ trong nhà ('days'), hay chỗ tính lễ cho người mới mất ('rites'): có thẻ trên cùng. */
  readonly memorial: 'days' | 'rites' | null;
  /** Từ khoá là tìm lịch âm dương: có thẻ mở lịch trên cùng. */
  readonly calendar: boolean;
  /** true khi ô tìm kiếm trống: hiện toàn bộ bài kinh. */
  readonly isShowingAll: boolean;
}

export function isNotFound(results: SearchResults): boolean {
  return (
    !results.isShowingAll &&
    !results.beads &&
    !results.memorial &&
    !results.calendar &&
    results.tracks.length === 0 &&
    results.chants.length === 0 &&
    results.sections.length === 0 &&
    results.prayers.length === 0 &&
    results.videos.length === 0 &&
    results.spotlights.length === 0
  );
}

/** Những tên bác hay gọi việc niệm Phật đếm chuỗi hạt, bỏ dấu. */
const BEADS_NAMES = ['niem phat', 'dem niem phat', 'chuoi hat', 'trang hat', 'lan hat', 'lan chuoi', 'dem hat', 'dem chuoi', 'hat chuoi'];

/** [text] gọi một trong các tên của màn niệm Phật, kể cả khi mới gõ dở ("niem p") hay gõ thêm chữ sau tên. */
function asksForBeads(text: string): boolean {
  const query = foldVietnamese(text).split(NON_WORD_CHARS).filter(Boolean).join(' ');
  return query.length >= 3 && BEADS_NAMES.some((name) => name.startsWith(query) || query.startsWith(`${name} `));
}

/**
 * Cách so chữ, từ chặt tới lỏng. Tìm thử lần lượt từng cách, lấy cách đầu tiên ra kết quả.
 * - accents: so cả dấu, chỉ khi từ khoá có gõ dấu ("Trí Thanh" không ra "Thánh").
 * - exact: chữ cuối cũng phải khớp nguyên chữ; không có kết quả thì chữ cuối có lẽ đang gõ dở, khớp phần đầu chữ.
 */
interface MatchMode {
  readonly accents: boolean;
  readonly exact: boolean;
}

const MATCH_MODES: readonly MatchMode[] = [
  { accents: true, exact: true },
  { accents: true, exact: false },
  { accents: false, exact: true },
  { accents: false, exact: false },
];
const PLAIN_PREFIX = MATCH_MODES[3];

const DAY_WORDS = ['một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín', 'mười'];
const MOON = /(^|\s)mồng(?=\s|$)/giu;
const MOON_DAY = /(^|\s)(?:mùng|mong|mung)\s+(\p{L}+|\d+)(?=\s|$)/giu;

/** "Mồng một", "mùng một", "mồng 1" (nhiều bác gõ hay nói vậy) thành "mùng 1", như danh mục ghi ngày khấn. */
function withMoonDays(text: string): string {
  const moon = text.normalize('NFC').replace(MOON, '$1mùng');
  return moon.replace(MOON_DAY, (whole, before: string, day: string) => {
    if (/^\d/.test(day)) return `${before}mùng ${day}`;
    const word = day.toLowerCase();
    const number = DAY_WORDS.findIndex((it) => it === word || foldVietnamese(it) === word) + 1;
    return number > 0 ? `${before}mùng ${number}` : whole;
  });
}

const NON_WORD_CHARS = /[^a-z0-9]+/;
const NON_LETTER_CHARS = /[^\p{L}\p{N}]+/u;

/** Chữ của một đoạn để tìm: [plain] đã bỏ dấu, [accented] giữ dấu, viết thường. */
class SearchText {
  private readonly plain: string[];
  private readonly accented: string[];
  private readonly spacedPlain: string;
  private readonly spacedAccented: string;

  constructor(text: string) {
    this.plain = foldVietnamese(text).split(NON_WORD_CHARS).filter(Boolean);
    this.accented = text.toLowerCase().normalize('NFC').split(NON_LETTER_CHARS).filter(Boolean);
    this.spacedPlain = ` ${this.plain.join(' ')} `;
    this.spacedAccented = ` ${this.accented.join(' ')} `;
  }

  get isEmpty(): boolean {
    return this.plain.length === 0;
  }

  /** Có gõ dấu. */
  get hasAccents(): boolean {
    return this.accented.length !== this.plain.length || this.accented.some((word, i) => word !== this.plain[i]);
  }

  words(accents: boolean): string[] {
    return accents ? this.accented : this.plain;
  }

  spaced(accents: boolean): string {
    return accents ? this.spacedAccented : this.spacedPlain;
  }
}

/**
 * Từ khoá, tách thành chữ. Mỗi chữ phải khớp nguyên một chữ của bài, không khớp một mẩu giữa chữ khác. Chữ một ký tự
 * như "a" trong "a di da" không bắt buộc, vì bài giảng về kinh này hay ghi tắt "Kinh Di Đà".
 */
class SearchQuery {
  private readonly text: SearchText;
  readonly modes: readonly MatchMode[];

  constructor(raw: string) {
    this.text = new SearchText(withMoonDays(raw));
    this.modes = MATCH_MODES.filter((mode) => this.text.hasAccents || !mode.accents);
  }

  get isEmpty(): boolean {
    return this.text.isEmpty;
  }

  /** Mọi chữ bắt buộc của từ khoá đều có trong [item], theo cách so [mode]. */
  matchesWords(item: SearchText, mode: MatchMode): boolean {
    const words = this.text.words(mode.accents);
    const last = words[words.length - 1];
    const itemWords = item.words(mode.accents);
    const required = words.filter((word) => word.length > 1);
    return (required.length > 0 ? required : words).every((word) =>
      itemWords.some((it) => it === word || (!mode.exact && word === last && it.startsWith(word))),
    );
  }

  /** [item] có nguyên cụm từ khoá, bắt đầu ở đầu một chữ; exact thì cụm cũng phải hết ở cuối một chữ. */
  inPhrase(item: SearchText, mode: MatchMode): boolean {
    const phrase = ` ${this.text.words(mode.accents).join(' ')}${mode.exact ? ' ' : ''}`;
    return item.spaced(mode.accents).includes(phrase);
  }
}

/**
 * Một mục trong chỉ mục tìm kiếm.
 *
 * @param own chữ của chính mục (tên, người tụng…): mỗi chữ của từ khoá phải có ở đây
 * @param groups tên chủ đề, tên nguồn, tên vị thầy của mục: chỉ khớp khi có nguyên cụm từ khoá
 */
class SearchEntry<T> {
  private readonly title: SearchText;
  private readonly own: SearchText;
  private readonly groups: SearchText[];

  constructor(
    readonly item: T,
    title: string,
    own: readonly (string | null | undefined)[],
    groups: readonly (string | null | undefined)[] = [],
  ) {
    this.title = new SearchText(title);
    this.own = new SearchText(own.filter((text): text is string => !!text).join(' '));
    this.groups = groups.filter((text): text is string => !!text).map((text) => new SearchText(text));
  }

  matches(query: SearchQuery, mode: MatchMode): boolean {
    return query.matchesWords(this.own, mode) || this.groups.some((group) => query.inPhrase(group, mode));
  }

  /** Có nguyên cụm từ khoá, ở chữ của chính mục hay ở tên chủ đề, tên vị thầy. */
  mentions(query: SearchQuery): boolean {
    return [this.own, ...this.groups].some((text) => query.modes.some((mode) => query.inPhrase(text, mode)));
  }

  /** 0 khi tên có nguyên cụm từ khoá (không kể dấu): xếp lên đầu. */
  rank(query: SearchQuery): number {
    return query.inPhrase(this.title, PLAIN_PREFIX) ? 0 : 1;
  }
}

/** Các mục hợp với từ khoá theo cách so [mode]: mục có nguyên cụm từ khoá trong tên lên đầu, còn lại giữ thứ tự. */
function searchIn<T>(entries: readonly SearchEntry<T>[], query: SearchQuery, mode: MatchMode | null): T[] {
  if (!mode) return [];
  return entries
    .filter((entry) => entry.matches(query, mode))
    .map((entry) => ({ item: entry.item, rank: entry.rank(query) }))
    .sort((a, b) => a.rank - b.rank) // sort của JS giữ nguyên thứ tự các mục cùng hạng
    .map((entry) => entry.item);
}

/** Có mục hợp với từ khoá mà tên có nguyên cụm từ khoá. */
function titled(entries: readonly SearchEntry<unknown>[], query: SearchQuery, mode: MatchMode | null): boolean {
  return mode != null && entries.some((entry) => entry.rank(query) === 0 && entry.matches(query, mode));
}

/** Danh mục kèm chữ đã tách sẵn (giữ dấu và bỏ dấu) của từng mục, để gõ "dia tang" cũng ra "Địa Tạng". */
export class SearchIndex {
  private readonly trackEntries: SearchEntry<Track>[];
  private readonly chantEntries: SearchEntry<Chant>[];
  private readonly prayerEntries: SearchEntry<Prayer>[];
  private readonly videoEntries: SearchEntry<SearchLink>[];
  private readonly spotlightEntries: SearchEntry<SearchLink>[];
  /** Mọi bài kinh theo thứ tự danh mục, mỗi lần sang chủ đề mới là một nhóm. */
  readonly groups: readonly TrackGroup[];
  /** Chữ gợi ý tìm nhanh, chỉ gồm chữ tìm ra bài. */
  readonly suggestions: readonly string[];

  constructor(private readonly index: CatalogIndex) {
    const { catalog } = index;
    this.trackEntries = catalog.tracks.map(
      (track) =>
        new SearchEntry(
          track,
          track.title,
          [track.title, track.reciter, track.description],
          [index.categoryById.get(track.categoryId)?.title, index.sourceById.get(track.sourceId)?.name],
        ),
    );
    this.chantEntries = index.standaloneChants.map(
      (chant) =>
        new SearchEntry(
          chant,
          chant.title,
          // Gõ kèm loại bài cũng ra, như "bài cúng cô hồn"; nhiều người gọi văn cúng là văn khấn ("văn khấn phóng sinh").
          [chant.title, chant.heading, chant.subtitle, chant.offering ? 'Bài văn cúng, văn khấn' : null],
          [chant.sourceId ? index.sourceById.get(chant.sourceId)?.name : null],
        ),
    );
    this.prayerEntries = catalog.prayers.map(
      (prayer) =>
        new SearchEntry(prayer, prayer.title, [prayer.title, prayer.heading, prayer.place, prayer.meaning, prayer.occasion]),
    );
    this.videoEntries = videoEntries(index);
    this.spotlightEntries = spotlightEntries(index);

    const groups: TrackGroup[] = [];
    let start = 0;
    catalog.tracks.forEach((track, i) => {
      if (catalog.tracks[i + 1]?.categoryId !== track.categoryId) {
        const title = index.categoryById.get(track.categoryId)?.title ?? 'Bài kinh khác';
        groups.push({ title, start, count: i + 1 - start });
        start = i + 1;
      }
    });
    this.groups = groups;
    this.suggestions = SUGGESTIONS.filter((text) => this.matchMode(new SearchQuery(text)) != null);
  }

  /** Có mục nào hợp với [query] theo cách so chữ [mode] không. */
  private finds(query: SearchQuery, mode: MatchMode): boolean {
    const all: readonly (readonly SearchEntry<unknown>[])[] = [
      this.trackEntries,
      this.chantEntries,
      this.prayerEntries,
      this.videoEntries,
      this.spotlightEntries,
    ];
    return all.some((entries) => entries.some((entry) => entry.matches(query, mode)));
  }

  /** Cách so chữ chặt nhất mà có mục khớp, ở bất cứ mục nào; null khi không cách nào ra kết quả. */
  private matchMode(query: SearchQuery): MatchMode | null {
    return query.modes.find((mode) => this.finds(query, mode)) ?? null;
  }

  /**
   * Từ khoá [text] và cách so chữ ra kết quả. Không ra gì mà được thử tiếp ([retry]) thì thử những cách gõ khác, nhưng
   * chỉ so theo cách chặt nhất: "lễ cưới" không ra bài có chữ "cuối".
   */
  private bestQuery(text: string, retry: boolean): { query: SearchQuery; mode: MatchMode | null } {
    const first = new SearchQuery(text);
    const mode = this.matchMode(first);
    if (mode || !retry) return { query: first, mode };
    for (const wording of otherWordings(text)) {
      const query = new SearchQuery(wording);
      const [strictest] = query.modes;
      if (this.finds(query, strictest)) return { query, mode: strictest };
    }
    return { query: first, mode: null };
  }

  /** Bài tụng có tên khác là [text]. */
  private namedChants(text: string): Chant[] {
    const ids = CHANT_NAMES.flatMap(({ names, chants }) => (asksFor(text, names) ? chants : []));
    return [...new Set(ids)].flatMap((id) => this.index.standaloneChants.find((chant) => chant.id === id) ?? []);
  }

  private sections(text: string): ChantSection[] {
    return SECTION_NAMES.flatMap(({ names, title, note, chant: id, section }) => {
      const chant = this.index.standaloneChants.find((item) => item.id === id);
      return chant && asksFor(text, names) ? [{ title, note, chant, section }] : [];
    });
  }

  /** Cả câu [text], so đúng dấu đã gõ, có ở một mục nào đó, như "Tìm Đạo Sư": không phải câu nhờ mở bài. */
  private isName(text: string): boolean {
    const query = new SearchQuery(text);
    const [strictest] = query.modes;
    return query.modes.some((mode) => mode.accents === strictest.accents && this.finds(query, mode));
  }

  /**
   * Tìm [text]. Câu nói như nhờ người khác ("mở kinh Địa Tạng", "cho tôi nghe…") thì tìm theo tên bài trong câu, trừ
   * khi cả câu đã là tên một bài, hay là hỏi lịch. Bác muốn nghe tiếng thì lấy tên nào ra bài kinh nghe.
   */
  search(text: string): SearchResults {
    const request = asRequest(text);
    if (request && (request.hears || this.knows(request.teacher) || !(asksForCalendar(text) || this.isName(text)))) {
      const found = request.names
        .map((name) => this.find(name, request.teacher))
        .filter((results) => !isNotFound(results));
      const wantsAudio = request.listen || request.teacher != null;
      const best = (wantsAudio && found.find((results) => results.tracks.length > 0)) || found[0];
      if (best) return { ...best, tracksFirst: request.listen && best.tracks.length > 0 };
    }
    return this.find(text);
  }

  /** Trang có bài nghe hay video của vị thầy [name]. */
  private knows(name: string | null): boolean {
    if (name == null) return false;
    const query = new SearchQuery(name);
    return [...this.trackEntries, ...this.videoEntries].some((entry) => entry.mentions(query));
  }

  /**
   * Tìm đúng những chữ [text]. Có [teacher] thì chỉ lấy bài của vị thầy đó: "thầy Trí Thoát" mà ra bài "Giải Thoát" của
   * thầy khác thì sai ý bác.
   */
  private find(text: string, teacher: string | null = null): SearchResults {
    if (new SearchQuery(text).isEmpty) {
      return {
        tracks: this.index.catalog.tracks,
        tracksFirst: false,
        groups: this.groups,
        chants: [],
        sections: [],
        prayers: [],
        prayersFirst: false,
        videos: [],
        spotlights: [],
        beads: false,
        memorial: null,
        calendar: false,
        isShowingAll: true,
      };
    }
    const named = this.namedChants(text);
    const sections = this.sections(text);
    const beads = asksForBeads(text);
    const memorial = asksFor(text, RITE_NAMES) ? 'rites' : asksFor(text, MEMORIAL_NAMES) ? 'days' : null;
    const calendar = asksForCalendar(text);
    const known = named.length + sections.length > 0;
    const { query, mode } = this.bestQuery(text, !known && !beads && !memorial && !calendar);
    const chants = searchIn(this.chantEntries, query, mode).filter((chant) => !named.includes(chant));
    const by = teacher == null ? null : new SearchQuery(teacher);
    const ofTeacher = <T>(entries: readonly SearchEntry<T>[]) =>
      by ? entries.filter((entry) => entry.mentions(by)) : entries;
    return {
      tracks: searchIn(ofTeacher(this.trackEntries), query, mode),
      tracksFirst: false,
      groups: [],
      chants: [...named, ...chants],
      sections,
      prayers: searchIn(this.prayerEntries, query, mode),
      prayersFirst: !known && titled(this.prayerEntries, query, mode) && !titled(this.chantEntries, query, mode),
      videos: searchIn(ofTeacher(this.videoEntries), query, mode),
      spotlights: searchIn(ofTeacher(this.spotlightEntries), query, mode),
      beads,
      memorial,
      calendar,
      isShowingAll: false,
    };
  }
}

/**
 * Chủ đề gồm video, video nổi bật, playlist của các kênh và các vị thầy: khớp theo tên của chính mục. Người tụng, tên
 * từng video chỉ khớp khi có nguyên cụm, vì bỏ dấu thì nhiều chữ trùng nhau.
 */
function videoEntries(index: CatalogIndex): SearchEntry<SearchLink>[] {
  const { catalog } = index;
  const entries: SearchEntry<SearchLink>[] = [];
  for (const category of catalog.categories) {
    if (category.videos.length === 0) continue;
    const channel = category.videos.find((video) => video.channel)?.channel;
    const link: SearchLink = {
      kind: 'topicVideos',
      id: category.id,
      title: category.title,
      subtitle: ['Video', category.subtitle ?? channel].filter(Boolean).join(' · '),
      imageUrl: youTubeThumbnailUrl(category.videos[0].id),
    };
    entries.push(new SearchEntry(link, link.title, [category.title], [category.subtitle, ...category.videos.map((v) => v.title)]));
  }
  for (const highlight of catalog.highlights) {
    const seconds = highlight.video.durationSec;
    const minutes = seconds != null ? `${Math.floor((seconds + 30) / 60)} phút` : null;
    const link: SearchLink = {
      kind: 'highlight',
      id: highlight.id,
      title: highlight.title,
      subtitle: [highlight.label, minutes].filter(Boolean).join(' · ') || null,
      imageUrl: youTubeThumbnailUrl(highlight.video.id),
    };
    entries.push(
      new SearchEntry(link, link.title, [highlight.label, highlight.title, highlight.subtitle], [highlight.video.title]),
    );
  }
  // Tên kênh không dùng để khớp: kênh "Đạo Tràng Pháp Hoa" có cả playlist hành hương, giới luật, không riêng kinh Pháp
  // Hoa. Playlist của một vị thầy thì khớp cả nguyên cụm tên vị đó.
  const playlists = [
    ...catalog.youtubeChannels.flatMap((channel) => channel.playlists.map((playlist) => ({ playlist, owner: channel.name, byTeacher: false }))),
    ...catalog.teachers.flatMap((teacher) => teacher.playlists.map((playlist) => ({ playlist, owner: teacher.name, byTeacher: true }))),
  ];
  const seen = new Set<string>();
  for (const { playlist, owner, byTeacher } of playlists) {
    if (seen.has(playlist.id)) continue;
    seen.add(playlist.id);
    const count = playlistDisplayCount(playlist);
    const link: SearchLink = {
      kind: 'playlist',
      id: playlist.id,
      title: playlist.title,
      subtitle: [count != null ? `${count} video` : null, owner].filter(Boolean).join(' · '),
      imageUrl: playlist.thumbnailUrl ?? (playlist.videos[0] ? youTubeThumbnailUrl(playlist.videos[0].id) : null),
    };
    entries.push(
      new SearchEntry(link, link.title, [playlist.title], [byTeacher ? owner : null, ...playlist.videos.map((v) => v.title)]),
    );
  }
  return entries;
}

/**
 * Chuyên đề (như các đời Đức Pháp chủ) và tiểu sử từng vị. Tiểu sử khớp theo chữ trong tên; thứ bậc ("Đệ nhất Pháp chủ")
 * chỉ khớp khi có nguyên cụm, vì gõ không dấu thì "Hòa" trong "Hòa thượng" thành "hoa".
 */
function spotlightEntries(index: CatalogIndex): SearchEntry<SearchLink>[] {
  const entries: SearchEntry<SearchLink>[] = [];
  for (const spotlight of index.catalog.spotlights) {
    if (spotlight.people.length === 0) continue;
    const link: SearchLink = { kind: 'spotlight', id: spotlight.id, title: spotlight.title, subtitle: spotlight.subtitle, imageUrl: null };
    entries.push(new SearchEntry(link, link.title, [spotlight.title, spotlight.subtitle]));
    for (const person of spotlight.people) {
      const bio: SearchLink = { kind: 'biography', id: person.id, title: person.name, subtitle: person.rank, imageUrl: person.photo?.url ?? null };
      entries.push(new SearchEntry(bio, bio.title, [person.name], [person.rank]));
    }
  }
  return entries;
}

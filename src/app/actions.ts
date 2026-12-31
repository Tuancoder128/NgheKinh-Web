import type { CatalogIndex } from '../data/catalog';
import { showComingSoon, showText, type UserMessage } from '../data/messages';
import type { Category, Track } from '../data/model';
import {
  chantProgress,
  favoriteSet,
  heard,
  lastChant,
  positions,
  recents,
  restoreChantProgress,
  toggleFavorite,
  unhideInstallFab,
} from '../data/userData';
import { listKind, nextTrackId } from '../domain/listening';
import * as player from '../player/engine';
import { playTracks } from '../player/playTracks';
import { unlockBell } from '../reading/bell';
import { FEATURES } from './features';
import { closeOverlayThen, navigate, openOverlay, screens } from './nav';
import { openStoredAudio } from './storedAudio';

/** Phát danh sách [tracks] từ bài [index] rồi mở màn đang phát (onOpenPlayer bên Android). */
export function playAndOpen(tracks: readonly Track[], index: number): void {
  playTracks(tracks, index);
  openOverlay('player');
}

/**
 * Nghe tiếp bài [track] ở chỗ nghe dở rồi mở màn đang phát (hàng "Nghe tiếp chỗ đang dở" ở Trang chủ). Bài đó đang ở
 * thanh phát nhỏ (tạm dừng, hay hiện lại từ lần trước) thì phát tiếp; không thì phát cả chủ đề của bài, từ bài đó, để
 * nghe hết phần này thì sang phần kế (như Kinh Địa Tạng – Phần 1/6 rồi Phần 2/6).
 */
export function continueListening(track: Track, index: CatalogIndex): void {
  if (player.currentTrack.value?.id === track.id) {
    player.play();
    openOverlay('player');
    return;
  }
  const tracks = index.tracksIn(track.categoryId);
  const at = tracks.findIndex((item) => item.id === track.id);
  if (at >= 0) playAndOpen(tracks, at);
  else playAndOpen([track], 0);
}

/** Bài vừa mở bằng nút "Tụng tiếp", "Tụng ngay", chờ màn tụng lấy ra ([takeChantStart]) để cho chữ chạy luôn. */
let chantToStart: string | null = null;

/**
 * Mở bài tụng [id]; [resume] thì tụng tiếp ngay chỗ dở lần trước, không hỏi lại (hàng "Tụng tiếp" ở Trang chủ, "Đang
 * tụng dở" ở Của tôi).
 *
 * [start]: chữ chạy luôn, theo cách bác tụng lần trước (chantMode), không phải bấm thêm "Tự chạy". Chỉ khi bác vừa bấm
 * nút: không ghi vào địa chỉ trang, nên tải lại trang, bấm thông báo nhắc tụng thì chỉ mở tới chỗ dở.
 */
export function openChant(id: string, resume = false, start = resume): void {
  if (!FEATURES.chant) {
    showComingSoon();
    return;
  }
  // Mở tiếng chuông ngay trong lúc bác bấm (trình duyệt đòi vậy), vì lời bài còn phải tải rồi chữ mới chạy.
  if (start) unlockBell();
  chantToStart = start ? id : null;
  navigate({ name: 'chant', id, resume });
}

/** Màn tụng bài [id] vừa mở: có cho chữ chạy luôn không. Hỏi một lần là xong. */
export function takeChantStart(id: string): boolean {
  const start = chantToStart === id;
  chantToStart = null;
  return start;
}

/** Mục vừa chọn ở kết quả tìm kiếm, chờ màn tụng lấy ra ([takeChantSection]) để mở tới đó. */
let sectionToOpen: { readonly id: string; readonly section: string } | null = null;

/**
 * Mở bài tụng [id] ngay ở mục [section] (tên mục đúng như ở Mục lục), như "Thần chú Vãng Sanh" nằm giữa Kinh A Di Đà.
 * Chữ chưa chạy: bác mở từ ô tìm kiếm, có khi chỉ muốn xem.
 */
export function openChantSection(id: string, section: string): void {
  sectionToOpen = { id, section };
  openChant(id);
}

/** Màn tụng bài [id] vừa mở: tới mục nào; null thì mở cả bài như thường. Hỏi một lần là xong. */
export function takeChantSection(id: string): string | null {
  const section = sectionToOpen?.id === id ? sectionToOpen.section : null;
  sectionToOpen = null;
  return section;
}

/** Mở lại trang trong chừng này thời gian sau khi trang bị ẩn giữa lúc đang tụng thì vào thẳng bài đang tụng. */
const REOPEN_WITHIN_MS = 30 * 60 * 1000;

/**
 * Trang vừa bị tắt giữa lúc bác đang tụng (máy tự tắt trang chạy nền, bác lỡ tay vuốt đóng) mà bác mở lại ngay, trong
 * 30 phút: vào thẳng bài đó, đúng chỗ đang tụng, không phải bấm "Tụng tiếp" (chỉ có ở bản web). Chỉ khi mở trang trơn
 * (biểu tượng trên màn hình chính, địa chỉ trang) và trang không đọc lại được các màn đã mở (tải lại trang thì đã về
 * đúng màn rồi). Quá 30 phút thì về Trang chủ như thường, bài vẫn ở hàng "Tụng tiếp".
 */
export function reopenRecentChant(now: number = Date.now()): void {
  const last = lastChant.peek();
  const list = screens.peek();
  if (!last || !FEATURES.chant || list.length !== 1 || list[0]?.route.name !== 'home') return;
  const since = now - Date.parse(last.at);
  if (!(since >= 0 && since <= REOPEN_WITHIN_MS) || !chantProgress.peek().has(last.id)) return;
  navigate({ name: 'chant', id: last.id, resume: true });
  showText('Trang mở lại đúng chỗ bác đang tụng lúc nãy.', true);
}

/** Mở bài văn khấn [id] để đọc. */
export function openPrayer(id: string): void {
  if (FEATURES.prayer) navigate({ name: 'prayer', id });
  else showComingSoon();
}

/** Mở màn niệm Phật, đếm theo chuỗi hạt. */
export function openBeads(): void {
  navigate({ name: 'beads' });
}

/** Mở một chủ đề: chủ đề gồm bài nghe thì mở danh sách bài; chủ đề gồm video thì xem video. */
export function openCategory(category: Category): void {
  if (category.videos.length === 0) navigate({ name: 'category', id: category.id });
  else openVideos(category.id);
}

/**
 * Bài nên nghe tiếp trong chủ đề [categoryId] gồm các bài [tracks] (nút "Nghe tiếp" ở đầu danh sách): số thứ tự của bài;
 * null khi chưa nghe bài nào, hay đã hết bài. Đọc các signal, nên thành phần gọi hàm này tự vẽ lại khi bác nghe thêm.
 */
export function nextTrackIndex(categoryId: string, tracks: readonly Track[]): number | null {
  // Phát hết danh sách không phải là signal, nhưng lúc đó tiếng dừng: isPlaying đổi.
  void player.isPlaying.value;
  const current = player.currentTrack.value?.id ?? null;
  const id = nextTrackId(
    tracks.map((track) => track.id),
    listKind(categoryId),
    {
      current: player.isQueueFinished() ? null : current,
      recents: recents.value,
      positions: positions.value,
      heard: heard.value,
    },
  );
  return id === null ? null : tracks.findIndex((track) => track.id === id);
}

/**
 * Chạm một thẻ ở hàng "Chủ đề" của Trang chủ: mở chủ đề và phát luôn, không phải bấm thêm lần nữa (người dùng nhờ; bên
 * Android thì chỉ mở). Chủ đề gồm video: màn video tự phát. Chủ đề gồm bài nghe: mở danh sách bài và phát ngay trong
 * lúc bác chạm (trình duyệt chỉ cho phát tiếng khi đó): bài nên nghe tiếp ([nextTrackIndex]), không có thì bài đầu.
 */
export function playCategory(category: Category, index: CatalogIndex): void {
  openCategory(category);
  if (category.videos.length > 0) return;
  const tracks = index.tracksIn(category.id);
  playFrom(tracks, nextTrackIndex(category.id, tracks) ?? 0);
}

/** Phát [tracks] từ bài [at]. Bài đó đang ở thanh phát nhỏ thì phát tiếp (đang phát thì vẫn phát, không ngắt quãng). */
function playFrom(tracks: readonly Track[], at: number): void {
  if (!player.isQueueFinished() && tracks[at]?.id === player.currentTrack.value?.id) player.play();
  else playTracks(tracks, at);
}

/** Nút "Nghe tiếp" ở đầu danh sách bài: phát [tracks] từ bài [at] rồi mở màn đang phát. */
export function playNextAndOpen(tracks: readonly Track[], at: number): void {
  playFrom(tracks, at);
  openOverlay('player');
}

/**
 * Nút "Nghe kinh này" ở đầu bài tụng: phát các bài nghe [tracks] của cùng bộ kinh, từ bài nên nghe tiếp, rồi mở màn
 * đang phát. Chỉ phát bộ kinh đó, hết thì dừng, không sang bài khác của chủ đề.
 */
export function listenToSutra(tracks: readonly Track[]): void {
  playNextAndOpen(tracks, nextTrackIndex(tracks[0].categoryId, tracks) ?? 0);
}

/**
 * Nút "Tụng kinh này" ở màn đang phát, ở đầu chủ đề: mở bài tụng [id] của cùng bộ kinh. Tiếng kinh vẫn phát, tới khi
 * bác bấm "Tự chạy" hay "Câu tiếp" thì tạm dừng (readAlong.ts). Vừa từ chính bài đó sang nghe thì chỉ đóng màn đang
 * phát, kẻo hai màn cùng một bài chồng lên nhau, bấm quay lại vẫn thấy bài đó.
 */
export function chantSutra(id: string): void {
  closeOverlayThen('player', () => {
    const top = screens.peek().at(-1)?.route;
    if (top?.name !== 'chant' || top.id !== id) openChant(id);
  });
}

/** Mở chuyên đề [id] (như "Các đời Đức Pháp chủ"). */
export function openSpotlight(id: string): void {
  if (FEATURES.spotlight) navigate({ name: 'spotlight', id });
  else showComingSoon();
}

/** Mở tiểu sử một vị trong chuyên đề. */
export function openBiography(id: string): void {
  if (FEATURES.spotlight) navigate({ name: 'biography', id });
  else showComingSoon();
}

/** Xem video: playlist của kênh hay của một vị thầy, chủ đề gồm video, video nổi bật (YouTubePlaylistKey bên Android). */
export function openVideos(id: string): void {
  if (FEATURES.video) navigate({ name: 'videos', id });
  else showComingSoon();
}

/** Bấm nút trên thông báo (AppViewModel.onMessageAction bên Android). */
export function onMessageAction(message: UserMessage): void {
  switch (message.kind) {
    case 'resumed':
      // "Nghe từ đầu": chỉ khi vẫn đang ở bài đó.
      if (player.currentTrack.value?.id === message.trackId) player.seekTo(0);
      break;
    case 'unfavorited':
      // "Lấy lại" bài vừa bỏ lưu.
      if (!favoriteSet.value.has(message.trackId)) toggleFavorite(message.trackId, false);
      break;
    case 'chantRemoved':
      // "Lấy lại" chỗ tụng dở vừa xoá.
      restoreChantProgress(message.removed);
      break;
    case 'installFabHidden':
      // "Hiện lại" nút nổi thêm vào màn hình chính vừa lỡ tay ẩn.
      unhideInstallFab();
      break;
    case 'storeFull':
      openStoredAudio();
      break;
    case 'text':
      break;
  }
}

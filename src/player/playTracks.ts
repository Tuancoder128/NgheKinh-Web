import type { Track } from '../data/model';
import { showResumed } from '../data/messages';
import { positionOf } from '../data/userData';
import { currentTrack, isBuffering, isPlaying, playQueue } from './engine';

/**
 * Phát danh sách [tracks] từ bài [index] (như PlayTracksUseCase + launchPlay bên Android): bài đó đang phát sẵn thì
 * để yên; bài đang nghe dở (kể cả bài đang dừng ở thanh phát nhỏ, như vừa dừng để tìm bằng giọng nói) thì nghe tiếp chỗ
 * cũ và báo "Nghe tiếp từ…".
 */
export function playTracks(tracks: readonly Track[], index: number): void {
  const track = tracks[index];
  if (!track) return;
  if (currentTrack.value?.id === track.id && (isPlaying.value || isBuffering.value)) return;
  const resumeMs = positionOf(track.id);
  playQueue(tracks, index, resumeMs);
  if (resumeMs > 0) showResumed(resumeMs, track.id);
}

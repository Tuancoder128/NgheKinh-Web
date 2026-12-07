/**
 * Những phần của bản Android đã làm xong ở bản web. Phần chưa xong vẫn hiện thẻ như bên Android, bấm vào thì báo nhẹ
 * "đang được làm" (showComingSoon). Làm xong phần nào thì bật lên ở đây.
 */
export const FEATURES = {
  /** Tụng theo lời (màn tụng, bài tụng dở, lịch công phu): đợt 2. */
  chant: false,
  /** Đọc văn khấn: đợt 2. */
  prayer: false,
  /** Xem video YouTube (chủ đề video, video nổi bật, playlist): đợt 3. */
  video: false,
  /** Trang chuyên đề và tiểu sử các vị: đợt 3. */
  spotlight: false,
} as const;

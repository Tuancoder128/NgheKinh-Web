/**
 * Bài từng nằm ở Văn khấn, nay ở Văn cúng (Kệ phóng sinh, 24/12/2026). Đường dẫn cũ (#/van-khan/<mã bài>, trang xem trước
 * s/van-khan/<mã bài>.html) có thể đã nằm trong tin nhắn của người ta, nên vẫn phải mở đúng bài: src/app/nav.ts,
 * scripts/sharePages.ts.
 */
export const MOVED_PRAYERS: ReadonlySet<string> = new Set(['ke-phong-sinh']);

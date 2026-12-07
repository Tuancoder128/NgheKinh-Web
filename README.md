# Nghe Kinh – bản web

Bản web (PWA) của Nghe Kinh Android: nghe kinh trên trình duyệt điện thoại hay máy tính, thêm được vào màn hình chính
như một biểu tượng riêng, điều khiển được trên màn hình khoá. Danh mục kinh dùng chung với bản Android (dự án
`NgheKinh`, đặt cạnh thư mục này). Quy tắc khi sửa: xem [CLAUDE.md](CLAUDE.md).

## Chạy thử

```bash
npm install
npm run dev      # mở http://localhost:5173
npm run build    # bản build ở dist/
```

Sửa danh mục hay ảnh bên Android thì chép lại sang: `npm run sync-android` (cần thư mục `../NgheKinh`).

## Ba đợt

1. **Đợt 1 (gần xong):** khung trang PWA, Trang chủ, Chủ đề, Tìm kiếm (gõ không dấu, nói bằng giọng), màn Đang phát
   (lặp lại, tốc độ, hẹn giờ tắt, danh sách bài, thông tin bài, màn hình khoá), thanh phát nhỏ, thẻ "Nghe tiếp từ…".
   Làm sớm thêm: Của tôi (phần bài nghe) và Cài đặt (cỡ chữ, giao diện, nguồn nội dung).
2. **Đợt 2:** Tụng theo lời, văn khấn, tiếng chuông, lịch công phu, phần tụng trong Của tôi, phần còn lại của Cài đặt.
3. **Đợt 3:** YouTube, chuyên đề và tiểu sử các thầy, nghe khi không có mạng, sao lưu dữ liệu, file nhắc lịch `.ics`.

Đưa lên mạng: dự định dùng GitHub Pages (chưa bật).

## Đợt 1: đã thử và còn lại

Đã thử trên trình duyệt khổ điện thoại, chạy đúng: Trang chủ, Chủ đề, màn Đang phát và cả năm bảng (đều có nút đỏ
"✕ Đóng", đóng được bằng nút quay lại và Esc), hẹn giờ tắt, thu nhỏ xuống thanh phát nhỏ, nút ✕ tắt bài, thẻ "Nghe tiếp
từ…" và nút "Từ đầu", Của tôi (lưu, bỏ lưu, "Lấy lại"), Tìm kiếm (gõ không dấu, không thấy bài, phần chưa làm).
`npm run build` chạy được; không có nội dung Làng Mai; chữ trên trang không có "app" / "ứng dụng".

Còn lại:

- [ ] Thử trang Cài đặt: giao diện Sáng / Theo máy, đổi cỡ chữ (A− / A+ và năm mức).
- [ ] Xem giao diện sáng ở mọi trang, và khổ màn hình máy tính (trang giữ bề rộng tối đa 640 px ở giữa).
- [ ] Bấm thử nút xoá chữ trong ô tìm kiếm: con trỏ phải ở lại trong ô (mới sửa, chưa bấm thử).
- [ ] Thử bản build (`npm run build && npm run preview`): thêm vào màn hình chính, mở lại khi tắt mạng.
- [ ] Thử trên điện thoại thật: màn hình khoá, tai nghe, nghe khi tắt màn hình.

Khác bản Android, có chủ ý, đến khi làm các đợt sau:

- Chủ đề của các thầy vẫn hiện ở Trang chủ (chưa có trang chuyên đề); chủ đề nghe xếp trước chủ đề video.
- Trang chủ chưa có dòng số phút đã tụng.
- Bài tụng, văn khấn, video, chuyên đề, kênh YouTube: bấm vào thì báo "Phần này đang được làm…".

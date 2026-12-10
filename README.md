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

1. **Đợt 1 (xong, còn thử trên điện thoại thật):** khung trang PWA, Trang chủ, Chủ đề, Tìm kiếm (gõ không dấu, nói bằng giọng), màn Đang phát
   (lặp lại, tốc độ, hẹn giờ tắt, danh sách bài, thông tin bài, màn hình khoá), thanh phát nhỏ, thẻ "Nghe tiếp từ…".
   Làm sớm thêm: Của tôi (phần bài nghe) và Cài đặt (cỡ chữ, giao diện, nguồn nội dung).
2. **Đợt 2:** Tụng theo lời, văn khấn, tiếng chuông, lịch công phu, phần tụng trong Của tôi, phần còn lại của Cài đặt.
3. **Đợt 3:** YouTube, chuyên đề và tiểu sử các thầy, nghe khi không có mạng, sao lưu dữ liệu, file nhắc lịch `.ics`.

## Đưa lên mạng

Trang chạy trên GitHub Pages: https://tuancoder128.github.io/NgheKinh-Web/ . Mỗi lần đẩy code lên nhánh `main`,
`.github/workflows/pages.yml` tự build rồi đưa bản mới lên (xem ở tab Actions của kho). Người đang mở trang sẽ nhận bản
mới ở lần mở sau.

Bật một lần trong kho: Settings → Pages → Build and deployment → Source: **GitHub Actions**. Tài khoản GitHub miễn phí
chỉ bật được Pages cho kho công khai (public).

## Đợt 1: đã thử và còn lại

Đã thử trên trình duyệt, chạy đúng:

- Trang chủ, Chủ đề, màn Đang phát và cả năm bảng (đều có nút đỏ "✕ Đóng", đóng được bằng nút quay lại và Esc), hẹn
  giờ tắt, thu nhỏ xuống thanh phát nhỏ, nút ✕ tắt bài, thẻ "Nghe tiếp từ…" và nút "Từ đầu".
- Của tôi (lưu, bỏ lưu, "Lấy lại", hộp hỏi xoá "Nghe gần đây"); Tìm kiếm (gõ không dấu, không thấy bài, phần chưa làm,
  nút xoá chữ giữ con trỏ trong ô).
- Cài đặt: giao diện Sáng / Tối / Theo máy (máy đổi sáng tối thì trang đổi theo ngay), năm mức cỡ chữ và nút A− / A+.
- Giao diện sáng ở mọi trang; cỡ chữ lớn nhất; khổ điện thoại 375 px và máy tính 1280 px (trang giữ cột giữa 640 px).
- Bản build (`npm run build && npm run preview`): service worker lưu sẵn trang, danh mục, lời kinh, ảnh, phông chữ;
  tắt máy chủ rồi tải lại trang vẫn mở đủ.
- Không có nội dung Làng Mai; chữ trên trang không có "app" / "ứng dụng".

Còn lại:

- [ ] Thử trên điện thoại thật: thêm vào màn hình chính, điều khiển trên màn hình khoá, tai nghe, nghe khi tắt màn
  hình, tìm bằng giọng nói. Mở trang trên GitHub Pages (HTTPS), vì trình duyệt điện thoại chỉ bật service worker và
  micro trên HTTPS; `localhost` thì chỉ máy tính mới mở được.

Ghi chú: ở cỡ chữ lớn nhất, tên bài trên màn Đang phát có thể bị cắt sau 2 dòng (như "Kinh Địa Tạng – Phầ…"), giống
hệt bản Android. Nếu muốn hiện đủ thì nên sửa cả ba bản cùng lúc.

Khác bản Android, có chủ ý, đến khi làm các đợt sau:

- Chủ đề của các thầy vẫn hiện ở Trang chủ (chưa có trang chuyên đề); chủ đề nghe xếp trước chủ đề video.
- Trang chủ chưa có dòng số phút đã tụng.
- Bài tụng, văn khấn, video, chuyên đề, kênh YouTube: bấm vào thì báo "Phần này đang được làm…".

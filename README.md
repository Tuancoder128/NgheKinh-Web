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
2. **Đợt 2 (xong, còn thử trên điện thoại thật):** tụng theo lời (chữ tự chạy theo nhịp hay sang từng câu, mục lục,
   số phút tụng mỗi ngày, tụng tiếp chỗ dở, hồi hướng khi tụng xong), văn khấn, tiếng chuông, lịch công phu, phần tụng
   ở Trang chủ và Của tôi, thẻ "Người tụng, người khấn" trong Cài đặt.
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
- Giao diện sáng ở mọi trang; cỡ chữ lớn nhất; khổ điện thoại 375 px và máy tính 1280 px.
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
- Video, chuyên đề, kênh YouTube: bấm vào thì báo "Phần này đang được làm…".

## Màn hình rộng

Trang trải hết bề ngang ở mọi máy: điện thoại (cả khi xoay ngang), máy tính bảng, máy tính, như bản Android. Đã thử
ở khổ 375, 900, 1000 và 1440 px: Trang chủ, Chủ đề, Tìm kiếm, Của tôi, Cài đặt, màn Đang phát, thanh phát nhỏ, màn
Tụng kinh, màn Văn khấn.

Khác bản Android:

- Ảnh bìa Trang chủ cao 360 px như bên Android, nhưng màn hình rộng thì cao thêm (tối đa 600 px) và dời ảnh lên cho
  thấy trọn mặt Đức Phật; nếu không, ảnh dọc phóng to theo bề ngang chỉ còn thấy tán cây và đỉnh đầu.
- Bảng kéo lên (Mục lục, Tốc độ, Hẹn giờ…) cũng trải hết bề ngang; bên Android, trên máy tính bảng bảng kéo lên chỉ
  rộng tối đa 640 dp. Ô ngày trong lịch công phu thì rộng tối đa 64 px, nằm giữa cột, để lịch không dãn thành thanh dài.
- Hộp hỏi (như hỏi xoá "Nghe gần đây") vẫn là hộp nhỏ ở giữa màn hình, như bên Android.

## Đợt 2: đã thử và còn lại

Đã thử trên trình duyệt (khổ điện thoại, giao diện tối và sáng), chạy đúng:

- Màn Tụng kinh: lời các bộ kinh dài được chia dòng ở luồng nền (`src/reading/chantWorker.ts`), trang không bị đứng;
  Lương Hoàng Sám (5.746 dòng) mở được cả ở bản build theo đường dẫn của GitHub Pages.
- Mục lục: thời gian tụng từng phần, nút "Tụng" / "Tụng tiếp", chọn số phút tụng mỗi ngày; dòng "Hết buổi tụng hôm
  nay" đặt đúng cuối phần, tụng tới đó thì chữ dừng và hiện bảng "Xong buổi tụng hôm nay"; tụng hết bài ngắn thì hiện
  "Tụng xong …".
- Bảng tụng xong: bài kệ hồi hướng, ô "Hồi hướng cho" và bốn gợi ý (thêm, bỏ, lưu lại cho lần sau), lịch công phu.
- Thẻ "Lần trước tụng tới …" với hai nút "Tụng từ đầu" / "Tụng tiếp"; chỗ dở lưu lại đúng dòng sau nhiều lần mở rồi
  quay ra.
- Trang chủ: hàng "Tụng tiếp chỗ đang dở" (mở là tụng tiếp ngay, không hỏi lại), hàng số ngày tụng liên tiếp mở lịch
  công phu tháng này; thẻ bài tụng ghi thời gian tụng và phần đã tụng (cả ở Tìm kiếm, Của tôi).
- Của tôi: "Đang tụng dở" và "Bài tụng đã lưu" (nút "Lưu vào Của tôi" ở đầu bài tụng).
- Cài đặt: thẻ "Người tụng, người khấn" (chạm từng dòng để nói hay gõ, nút "Nói lần lượt từng điều").

Còn lại:

- [ ] Thử trên điện thoại thật: chữ tự chạy khi màn hình bật lâu, tiếng chuông, nói họ tên bằng giọng nói, lịch công
  phu sau vài ngày tụng.

Giống hệt bản Android (nếu muốn khác thì nên sửa cả ba bản cùng lúc):

- Thẻ "Lần trước tụng tới 14%" và hàng "Tụng tiếp" ở Trang chủ tính phần đã tụng theo số dòng, còn đầu màn Tụng kinh
  tính theo số chữ (cùng chỗ đó ghi "Đã tụng 19%").
- Trước khi bấm "Tự chạy" hay "Câu tiếp", buổi tụng hôm nay tính từ dòng đang xem, nên cuộn bài thì dòng "Hết buổi tụng
  hôm nay" dời theo.
- Màn tụng mở là đếm vào lịch công phu, kể cả khi chỉ đọc lướt (chữ chạy, hay có cuộn bài trong hai phút vừa qua).

Khác bản Android:

- Màn Đang phát chưa có lời kinh chạy theo tiếng tụng. Danh mục hiện chưa có bài nghe nào kèm lời, nên chưa thấy khác.
- Hàng chú thích dưới lịch công phu ("Đã tụng · Hôm nay · Chưa tụng") xuống hai hàng khi màn hình hẹp.

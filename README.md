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
3. **Đợt 3 (xong, còn thử trên điện thoại thật):** video YouTube (video nổi bật, chủ đề video, danh sách của hai
   kênh), chuyên đề "Các đời Đức Pháp chủ" và trang tiểu sử, nghe khi không có mạng, sao lưu dữ liệu ra tệp, nhắc tụng
   kinh qua lịch của điện thoại (tệp `.ics`).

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

Hai chỗ khác bản Android lúc làm đợt 1 (chủ đề của các thầy hiện ở Trang chủ; bấm video, chuyên đề thì báo "Phần
này đang được làm…") đã hết từ đợt 3.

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

## Đợt 3: đã thử và còn lại

Đã thử trên trình duyệt (khổ 375, 900, 1280 và 1440 px), chạy đúng:

- Chuyên đề "Các đời Đức Pháp chủ" (thẻ ở Trang chủ): bốn vị, trượt ngang từng vị, ảnh các vị hai bên nhỏ và mờ dần,
  hàng mốc "Đệ nhất… Đệ tứ" đi theo, để yên 5 giây thì tự sang vị kế. Vị có bài giảng (HT. Thích Phổ Tuệ, HT. Thích Trí
  Quảng) có phần "Nghe pháp của Ngài": chủ đề nghe và danh sách video. Chủ đề, kênh của hai Ngài không còn ở Trang chủ,
  như bên Android.
- Trang tiểu sử: thông tin chính, các phần, nguồn tham khảo; nút "Đời trước" / "Đời kế tiếp" thay trang đang xem, nên
  nút quay lại về thẳng trang chuyên đề.
- Video: video nổi bật, chủ đề video, danh sách của hai kênh, danh sách tuyển chọn của các thầy. Phát bằng trình phát
  của YouTube; video phát thì tiếng kinh tạm dừng và ngược lại; rời màn video là video dừng. Video đã xem có trong
  "Nghe gần đây" ở Của tôi. Mất mạng thì báo và có nút "Thử lại".
- Cài đặt → "Nhắc tụng kinh": tạo tệp lịch có nhắc mỗi ngày và ngày rằm, mùng 1, ngày vía trong hai năm, kèm bài kinh
  hợp ngày (bấm là mở bài). Đã soát tệp: đúng chuẩn iCalendar, Tết 2027 và 2028, tháng Năm nhuận 2028 đúng ngày, ngày
  rằm không bị nhắc hai lần.
- Cài đặt → "Nghe khi không có mạng" (bản build): nghe một bài quá nửa phút thì bài được cất; phát lại thì mở từ máy,
  nghe tiếp đúng chỗ và tua được mà không tải lại từ archive.org; nút "Xoá các bài đã cất".
- Cài đặt → "Sao lưu dữ liệu": tạo tệp `nghe-kinh-sao-luu-<ngày>.json`; "Lấy lại từ tệp" hỏi trước khi thay, chọn nhầm
  tệp thì báo, lấy lại xong thì giao diện và các danh sách đổi ngay.

Còn lại:

- [ ] Thử trên điện thoại thật: mở tệp lịch trên iPhone và Android (lịch có nhắc đúng giờ không), nghe bài đã cất khi
  tắt mạng (nhất là trên iPhone), xem video toàn màn hình, sao lưu rồi lấy lại trên máy khác.

Khác bản Android:

- Nhắc tụng kinh: bên Android, Nghe Kinh tự hiện thông báo. Trang web không tự nhắc được khi đã đóng, nên lời nhắc
  được đưa vào lịch của điện thoại bằng tệp `.ics`, và lịch nhắc. Vì thế hai lựa chọn là ô đánh dấu (chọn điều đưa vào
  lịch) chứ không phải công tắc: bỏ chọn không xoá được lời nhắc đã có trong lịch. Ngày rằm, mùng 1, ngày vía có sẵn
  hai năm, hết thì thêm lại (thẻ sẽ nhắc). Lời nhắc hằng ngày không ghi bài đang tụng dở (lịch không biết), mà mở Trang
  chủ, nơi có "Tụng tiếp".
- Nghe khi không có mạng: bên Android cất ngầm phần audio đã phát. Trang web phải tải lại cả bài để cất (tốn thêm 4G
  một lần), chỉ làm khi đã nghe quá nửa phút, và chỉ ở bản build (cần service worker, `public/audio-sw.js`). Có thẻ
  trong Cài đặt để tắt, xem đang cất bao nhiêu và xoá. Tối đa 800 MB như bên Android, máy còn ít chỗ thì ít hơn. Lời
  báo mất mạng nói thêm "nghe lại các bài đã nghe" khi máy đã cất bài.
- Sao lưu: bên Android điện thoại tự sao lưu (tài khoản Google). Trang web có hai nút "Sao lưu ra tệp" và "Lấy lại từ
  tệp". Tệp không gồm bài đã cất và lời nhắc đã thêm vào lịch, vì đó là của riêng từng máy.
- Chuyên đề: nền màu trải hết bề ngang, ảnh mỗi vị rộng tối đa 416 px, nên máy rộng thấy cả các vị hai bên. Hàng mốc
  rộng tối đa 720 px, và sáng lên theo trang đang trượt tới (bên Android đổi ngay khi bấm).
- Video: trình phát YouTube ở chế độ riêng tư (youtube-nocookie.com) và cho xem toàn màn hình. Video đã xem trong "Nghe
  gần đây" phát ngay trong trang (bản Android phát hành thì mở YouTube). Máy nằm ngang và rộng thì trình phát bên trái,
  danh sách bên phải. Ghi chú dưới tên danh sách dùng chữ cỡ vừa.

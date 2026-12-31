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
   kinh qua lịch của điện thoại (tệp `.ics`; sau này có thêm thông báo của chính Nghe Kinh, xem mục "Nhắc tụng kinh đúng
   giờ bằng thông báo").

## Đưa lên mạng

Trang chạy trên GitHub Pages: https://tuancoder128.github.io/NgheKinh-Web/ . Mỗi lần đẩy code lên nhánh `main`,
`.github/workflows/pages.yml` tự build rồi đưa bản mới lên (xem ở tab Actions của kho). Người dùng mở hay quay lại
trang là trang hiện hộp báo to giữa màn hình, bấm "Tải lại" là dùng bản mới (mục "Báo có bản mới").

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
  rộng tối đa 640 dp. Ô ngày trong lịch thì rộng tối đa 80 px (ở cỡ chữ "Vừa"), nằm giữa cột, để lịch không dãn thành
  thanh dài.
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
- Lịch công phu vẽ theo ảnh mẫu của người dùng, có cả ngày âm và xem được các tháng trước (mục "Hai tờ lịch vẽ theo ảnh
  mẫu").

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
- Playlist của kênh (như "Kinh Nhật Tụng", 40 video xem được): dưới trình phát có danh sách video, bấm video nào thì
  trình phát chuyển sang video đó và dòng đó được đánh dấu; tên video tải dần khi cuộn tới. "Tất cả video" (hơn 200
  video) hiện 200 video đầu kèm lời chỉ sang "Mở trên YouTube". Đã thử ở khổ 375, 900 và 1440 px.
- Cài đặt → "Nhắc tụng kinh": tạo tệp lịch có nhắc mỗi ngày và ngày rằm, mùng 1, ngày vía trong hai năm, kèm bài kinh
  hợp ngày (bấm là mở bài). Đã soát tệp: đúng chuẩn iCalendar, Tết 2027 và 2028, tháng Năm nhuận 2028 đúng ngày, ngày
  rằm không bị nhắc hai lần.
- Cài đặt → "Nghe khi không có mạng" (bản build): nghe một bài quá nửa phút thì bài được cất; phát lại thì mở từ máy,
  nghe tiếp đúng chỗ và tua được mà không tải lại từ archive.org; nút "Xoá các bài đã cất". (Từ 26/12/2026 chỉ bài
  tụng tự cất, và xoá được từng bài: mục "Nhẹ máy, dễ nghe tiếp".)
- Cài đặt → "Sao lưu dữ liệu": tạo tệp `nghe-kinh-sao-luu-<ngày>.json`; "Lấy lại từ tệp" hỏi trước khi thay, chọn nhầm
  tệp thì báo, lấy lại xong thì giao diện và các danh sách đổi ngay.

Còn lại:

- [ ] Thử trên điện thoại thật: mở tệp lịch trên iPhone và Android (lịch có nhắc đúng giờ không), nghe bài đã cất khi
  tắt mạng (nhất là trên iPhone), xem video toàn màn hình, sao lưu rồi lấy lại trên máy khác.

Khác bản Android:

- Nhắc tụng kinh: bên Android, Nghe Kinh tự hẹn giờ rồi hiện thông báo. Trang web không tự hẹn giờ được, nên có hai
  cách: thông báo do một máy chủ nhỏ gửi (mục "Nhắc tụng kinh đúng giờ bằng thông báo"), hay lời nhắc đưa vào lịch của
  điện thoại bằng tệp `.ics` cho trình duyệt không nhận được thông báo. Vì có cách thứ hai nên hai lựa chọn là ô đánh
  dấu chứ không phải công tắc: bỏ chọn không xoá được lời nhắc đã có trong lịch. Trong lịch, ngày rằm, mùng 1, ngày vía
  có sẵn hai năm, hết thì thêm lại (thẻ sẽ nhắc); lời nhắc hằng ngày không ghi bài đang tụng dở (lịch không biết), mà mở
  Trang chủ, nơi có "Tụng tiếp".
- Nghe khi không có mạng: bên Android cất ngầm phần audio đã phát, tối đa 800 MB. Trang web phải tải lại cả bài để cất
  (tốn thêm 4G một lần), và chỉ ở bản build (cần service worker, `public/audio-sw.js`). Từ 26/12/2026 trang chỉ tự cất
  bài tụng, bài giảng thì bác bấm "Cất vào máy", tất cả tối đa 400 MB: mục "Nhẹ máy, dễ nghe tiếp".
- Sao lưu: bên Android điện thoại tự sao lưu (tài khoản Google). Trang web có hai nút "Sao lưu ra tệp" và "Lấy lại từ
  tệp". Tệp không gồm bài đã cất, lời nhắc đã thêm vào lịch và thông báo đã bật, vì đó là của riêng từng máy.
- Chuyên đề: nền màu trải hết bề ngang, ảnh mỗi vị rộng tối đa 416 px, nên máy rộng thấy cả các vị hai bên. Hàng mốc
  rộng tối đa 720 px, và sáng lên theo trang đang trượt tới (bên Android đổi ngay khi bấm).
- Video: trình phát YouTube ở chế độ riêng tư (youtube-nocookie.com) và cho xem toàn màn hình. Video đã xem trong "Nghe
  gần đây" phát ngay trong trang (bản Android phát hành thì mở YouTube). Máy nằm ngang và rộng thì trình phát bên trái,
  danh sách bên phải. Ghi chú dưới tên danh sách dùng chữ cỡ vừa.
- Playlist của kênh: bản Android phát hành chỉ có trình phát của YouTube chạy cả playlist, không có danh sách. Bản thử
  nghiệm (debug, cài từ Android Studio) có danh sách mọi video nhưng phát bằng trình phát riêng (NewPipe), trái điều
  khoản của YouTube nên không đưa vào bản phát hành. Bản web vẫn phát bằng trình phát của YouTube và có thêm danh sách
  video do chính trình phát đó cho biết: tối đa 200 video đầu, không ghi độ dài video, tên video hỏi YouTube (oEmbed,
  cách chính thức) khi cuộn tới.

## Thêm ở bản web (bản Android, iOS chưa có)

Gửi cho người thân: nút "Gửi cho người thân" ở đầu màn Tụng kinh và màn Văn khấn, nút hình chia sẻ cạnh tên bài trên
màn Đang phát.

- Trên điện thoại, nút mở bảng chia sẻ của máy để chọn Zalo, Messenger, tin nhắn… Lời gửi đi như "Cùng nghe Kinh Địa
  Tạng – Phần 1/6 (Thầy Thích Thông Lai) trên Nghe Kinh", "Cùng tụng Kinh Dược Sư trên Nghe Kinh", kèm đường dẫn.
- Máy không có bảng chia sẻ (như máy tính chạy Firefox) thì trang chép lời và đường dẫn, rồi báo "Đã chép đường dẫn
  bài này. Bác mở Zalo, dán vào tin nhắn rồi gửi nhé."
- Người nhận bấm đường dẫn là mở đúng bài tụng, bài văn khấn. Bài nghe có đường dẫn mới `#/nghe/<mã bài>`: mở chủ đề
  của bài, trên cùng có thẻ "Bài được gửi cho bác" với nút to "Nghe bài này" (trình duyệt không cho tự phát tiếng khi
  chưa bấm). Mã bài không còn trong danh mục thì báo "Không tìm thấy bài này".

Đã thử trên trình duyệt (khổ 375, 900 và 1440 px; bảng chia sẻ và bộ nhớ chép được thay bằng bản ghi lại để xem lời
gửi): cả ba nút, lời gửi và đường dẫn, cách chép khi không có bảng chia sẻ, mở đường dẫn bài nghe từ đầu, bấm "Nghe
bài này", nút quay lại về Trang chủ, đường dẫn tới bài không có.

Còn lại:

- [ ] Thử trên điện thoại thật: gửi qua Zalo trên iPhone và Android, người nhận mở đường dẫn trong Zalo.

## Dễ dùng cho mọi người (bản web)

Sau lần soát trợ năng (axe-core không báo lỗi nào, nhưng thử bằng bàn phím và trình đọc màn hình thì còn chỗ hỏng):

- **Lớp phủ giữ tiêu điểm:** màn đang phát, bảng kéo lên, hộp hỏi mở ra thì trang phía sau `inert` (không bấm, không
  Tab tới, trình đọc màn hình không đọc); bảng mở chồng trên màn đang phát thì màn đó cũng `inert`. Màn đang phát là một
  hộp thoại (`role="dialog"`), mở ra thì tiêu điểm tới tên bài. Trước đây nhấn Tab ở bảng "Hẹn giờ tắt" là lọt xuống
  Trang chủ đang bị che.
- **Tiêu điểm khi chuyển màn:** mở màn mới (bài tụng, chủ đề, tiểu sử…) thì tiêu điểm tới tên màn (h1); đóng màn hay
  lớp phủ thì tiêu điểm về lại nút đã mở nó (`src/app/nav.ts`). Nút đó không còn (bài vừa nghe rời khỏi "Gợi ý cho
  bác") thì về thanh phát nhỏ. Đổi tab thì tiêu điểm ở lại nút tab.
- **Nhãn đọc màn hình:** dòng bài đọc cả người tụng, độ dài, "đang nghe dở", "đang phát" (trước chỉ đọc tên bài, hai
  bài cùng tên của hai thầy nghe như nhau); nút tim là "Yêu thích: <tên bài>" kèm trạng thái bật / tắt; dòng video,
  danh sách bài đang phát cũng vậy. Hộp hỏi đọc cả tên hộp lẫn lời hỏi.
- **Thêm vào màn hình chính** (thẻ ở Trang chủ trên điện thoại, và ở Cài đặt; "Để sau" thì tạm ẩn, xem đợt D):
  trình duyệt cho trang tự hỏi thì một nút to, iPhone hay trình duyệt chưa cho tự hỏi thì chỉ từng bước. Mở từ biểu
  tượng thì trang kín màn hình, không có thanh địa chỉ; trên iPhone, Safari còn xoá dữ liệu của trang bảy ngày không
  mở, trừ trang đã thêm vào màn hình chính. Đã có biểu tượng thì không hiện. Trang cũng xin trình duyệt giữ dữ liệu
  lâu dài (`navigator.storage.persist`, trừ Firefox vì Firefox hiện hộp hỏi).
- **Mở trong Zalo, Facebook, Messenger…** (người thân gửi đường dẫn, bấm vào là mở ngay trong đó): thẻ trên nói bác
  đang ở đâu và chỉ cách mở bằng trình duyệt, vì ở trong đó không thêm được vào màn hình chính, kinh có thể tắt khi
  tắt màn hình, và bài đã lưu chỉ nằm trong đó.
- **Máy cũ:** trình duyệt quá cũ (không có `Array.prototype.at`, hay không chạy được module) thì màn chờ báo ngay, kèm
  nút "Tải lại trang"; có lỗi lúc mở thì báo sau 4 giây; quá 20 giây chưa mở (mạng yếu) thì báo chậm. Trước đây màn chờ
  "Đang mở kinh sách…" đứng mãi.
- **Nhắc tụng kinh:** chữ dưới nút "Thêm vào lịch" nay là "Đã tạo tệp lịch ngày …. Bác mở tệp đó và bấm thêm vào lịch
  thì điện thoại mới nhắc." (trước ghi "Đã thêm vào lịch" dù trang không biết bác đã mở tệp chưa). Tệp lịch đã soát:
  56 sự kiện (nhắc mỗi ngày và 55 ngày rằm, mùng 1, ngày vía trong hai năm), sự kiện nào cũng có chuông, đúng chuẩn.

Đã thử trên trình duyệt (bản build, khổ 375, 900 và 1440 px, giao diện tối và sáng): Tab quay vòng trong màn đang phát
và trong bảng, Esc đóng bảng và tiêu điểm về nút "Hẹn giờ", thu nhỏ màn đang phát, mở bài tụng rồi quay lại, hộp hỏi
xoá "Nghe gần đây", thẻ thêm vào màn hình chính và nút "Để sau", lời báo ở màn chờ; axe-core không báo lỗi ở Trang chủ,
Tìm kiếm, Của tôi, Cài đặt, màn tụng, màn tụng có bảng Mục lục. Nhận ra Zalo, Facebook, Messenger, Instagram, TikTok
đã soát bằng chuỗi user agent mẫu.

Còn lại:

- [ ] Thử trên điện thoại thật: TalkBack (Android) và VoiceOver (iPhone) đi qua Trang chủ, màn đang phát, bảng kéo lên;
  thẻ thêm vào màn hình chính trên Chrome Android, Samsung Internet, Safari iPhone; mở đường dẫn trong Zalo xem thẻ
  "Bác đang mở Nghe Kinh trong Zalo".
- [ ] Nhắc tụng kinh trên máy thật: chọn "Giờ khác…" cách vài phút, thêm vào lịch, xem điện thoại có kêu đúng giờ không
  (Google Lịch có thể bỏ chuông khi nhập tệp; trên Android có máy không mở được tệp `.ics` bằng Lịch).

Đợt sau (gọn Trang chủ, bớt chuyển động, bớt tốn 4G). Khác bản Android, nếu muốn giống thì nên sửa cả ba bản:

- **Chủ đề có bài nghe đứng trước chủ đề video** ở hàng "Chủ đề" (bên Android giữ thứ tự của danh mục: bốn chủ đề một
  video đứng trước Kinh Địa Tạng). Trang là để nghe kinh: bài nghe phát tiếp khi tắt màn hình, điều khiển được trên màn
  hình khoá; video YouTube thì không.
- **Hàng playlist của kênh ở Trang chủ chỉ hiện 6 danh sách đầu** (theo thứ tự của kênh, toàn về kinh, pháp), cuối hàng
  là ô "Xem thêm 13 danh sách"; bấm vào thì hiện nốt, tiêu điểm tới danh sách đầu tiên vừa hiện. Bên Android hiện cả 19,
  nửa sau là Nhạc Mới, MV Nhạc, English Music, Live Shows, YouTube Short, Karaoke… Trang chuyên đề vẫn hiện hết.
- **Chuyên đề tự trượt chậm hơn và có lúc dừng:** 7 giây một vị (bên Android 5 giây), đi một vòng rồi dừng ở vị đầu
  (bên Android chạy mãi); bác chạm, bấm, dùng phím hay trình đọc màn hình ở phần ảnh thì thôi tự chuyển; chuột để trên
  ảnh thì tạm dừng; máy đặt giảm chuyển động thì không tự chuyển.
- **Ảnh tròn các vị ở Trang chủ** lấy bản rộng 120 px của Wikimedia (chừng 7–38 KB một ảnh) thay cho bản 500 px (tới
  476 KB): cả bốn ảnh từ gần 1 MB còn khoảng 84 KB. Trang chuyên đề vẫn dùng bản 500 px cho ảnh lớn. Wikimedia chỉ có
  sẵn một số bề rộng (120, 250, 500…; 160 thì báo lỗi).

Đã thử trên trình duyệt (bản build, khổ 375 và 1440 px): thứ tự chủ đề, ô "Xem thêm" và tiêu điểm sau khi bấm, bốn ảnh
tròn tải đủ ở 120 px; chuyên đề đi 0 → 1 → 2 → 3 → 0 rồi đứng yên, chạm vào phần ảnh ở giây thứ hai thì đứng yên hẳn;
axe-core không báo lỗi ở Trang chủ (tối, sáng) và trang chuyên đề.

Đợt sửa lặt vặt (chữ, nút cho người lớn tuổi). Khác bản Android, nếu muốn giống thì nên sửa cả ba bản:

- **Hỏi cỡ chữ lần đầu mở trang:** thẻ "Chữ thế này bác đọc có rõ không?" ở Trang chủ, hai nút to "Nhỏ hơn" / "To hơn"
  đổi chữ cả trang ngay, nút "Vừa rồi" để thôi hỏi. Chỉ hỏi người chưa từng chọn cỡ chữ; tự chỉnh chữ ở Cài đặt cũng
  thôi hỏi. Trang chủ mỗi lúc chỉ một thẻ nhắc: đang mở trong Zalo… thì thẻ mở bằng trình duyệt trước, rồi tới hỏi cỡ
  chữ, trả lời xong mới tới thẻ thêm vào màn hình chính (`src/ui/components/TextSizeHint.tsx`, `HintCard.css`). Từ
  31/12/2026 thẻ hỏi cỡ chữ đứng dưới các nút tới nhanh.
- **Hộp hỏi việc khó lấy lại** (xoá "Nghe gần đây", xoá bài đã cất, lấy lại dữ liệu từ tệp): nút "Không" có viền, nút
  đồng ý đỏ son chữ trắng, cả hai cao 52 px, chữ 16 px. Bên Android là hai nút chữ giống hệt nhau.
- **Chữ:** "Gợi ý cho bạn" thành "Gợi ý cho bác"; nút lặp ở màn đang phát ghi "Lặp hết" thay cho "Lặp DS" (chữ viết
  tắt khó đoán).
- **Chữ nhỏ 11–12 px lên 14 px** (31/12/2026 lên tiếp 16 px, mục "Tìm bằng câu nói, đêm giao thừa…") ở chỗ hay đọc:
  tên người tụng ở thanh phát nhỏ, số video trên thẻ playlist, dòng ghi chú kênh YouTube, nhãn "CHUYÊN ĐỀ", "Có bài
  giảng", nguồn bài tụng, giấy phép trong bảng thông tin bài, trang tiểu sử (nhãn thông tin, "Đời trước / Đời kế
  tiếp"), nhãn "Hồi hướng cho", độ dài video. Chữ "Từ đầu" ở thẻ "Nghe tiếp
  từ…" và dòng ghi nguồn ảnh lên 12 px. Nhãn "Nghe tiếp từ 1:02:05" giữ 12 px: 13 px thì bài dài trên một tiếng tràn
  khỏi thẻ (phải nằm một dòng). Tên người tụng ở thanh phát nhỏ vừa khít ở cỡ chữ "Vừa", từ cỡ "To" thì bị cắt "…" (trước
  đây từ cỡ "Rất to").

Đã thử trên trình duyệt (bản build, khổ 375 và 1440 px, tối và sáng): thẻ hỏi cỡ chữ ("To hơn" đổi cả trang lên 1,15,
"Vừa rồi" thì tới thẻ thêm vào màn hình chính; chỉnh chữ ở Cài đặt thì thôi hỏi), hộp hỏi xoá (Esc, "Không xoá" không
xoá gì), "Lặp hết", các chữ đã tăng cỡ không tràn; axe-core không báo lỗi ở Trang chủ có thẻ hỏi cỡ chữ, hộp hỏi xoá,
trang chuyên đề, trang tiểu sử.

Bỏ ba phần cuối tab Cài đặt (23/12/2026), khác bản Android:

- "Nguồn nội dung" (sáu thẻ nguồn: tên nguồn, giấy phép, ghi chú xin phép), cùng nút "Nguồn nội dung & bản quyền" ở cuối
  Trang chủ dẫn tới đó. Nguồn và giấy phép của bài nghe vẫn ở bảng thông tin bài kinh (màn đang phát), nguồn của bài tụng
  ở đầu bài. Ghi chú "chưa xin phép" của bốn bản dịch chỉ còn trong danh mục (`note` trong `catalog.json`), không hiện
  trên trang: việc xin phép vẫn phải làm.
- "Kênh YouTube" (hai thẻ kênh, có đường dẫn "Mở kênh") và "Video tuyển chọn" (số video, tên các kênh). Tên kênh vẫn ở
  Trang chủ, trang tiểu sử, chuyên đề và màn xem video; màn xem video của kênh có nút "Mở trên YouTube".

## Màn đọc không vào toàn màn hình

Người dùng bảo (27/12/2026): bỏ dòng "Kéo từ trên xuống và chạm vào nút quay lại để thoát khỏi chế độ toàn màn hình"
hiện ra mỗi lần mở bài tụng trên Android. Dòng đó là của trình duyệt, không phải của trang: hễ trang xin toàn màn hình
(Fullscreen API) là Chrome hiện, lần đầu còn thêm bảng "Viewing full screen" của máy. Chrome coi đó là cảnh báo an toàn
nên trang không tắt được; Safari trên iPad cũng có dòng như vậy. Vì thế bài tụng, văn khấn, Niệm Phật không xin toàn màn
hình nữa (bỏ `useFullscreenWhileReading` và `data-no-fullscreen`).

Bây giờ trên Android:

- Mở từ biểu tượng trên màn hình chính: không có thanh địa chỉ, trên cùng chỉ còn giờ và pin của máy.
- Mở bằng Chrome: thanh địa chỉ vẫn hiện lúc tụng. Thanh Trang chủ, Tìm kiếm… của trang vẫn ẩn như trước.
- Nút quay lại của máy: bấm một lần là rời bài, trước đây phải bấm hai lần.

Cùng ngày, rời bài đang tụng dở cũng thôi báo "Đã nhớ chỗ bác tụng tới…" (mục D3 của đợt D). Chỗ tụng vẫn được nhớ: hàng
"Tụng tiếp chỗ đang dở" ở Trang chủ, dòng "Đang tụng dở" trên thẻ bài.

Màn hình thấp đi một chút nên sửa thêm ở Niệm Phật: chữ "trên 108 hạt", "Đủ một chuỗi" nhỏ lại theo vòng hạt. Trước đây
ở máy thấp mà cỡ chữ to thì chữ chạm vào hạt.

Đã thử trên bản build:

- Chrome 109 trên máy ảo Android 13, chạm như người dùng, màn hình 393×851 và 360×640 (cỡ chữ to nhất), mở bằng Chrome
  và từ biểu tượng: mở bài tụng, văn khấn, Niệm Phật rồi bấm quay lại. Bản trước hiện đủ dòng của Chrome, bảng của máy
  và lời báo lúc rời bài; bản này không hiện gì.
- Chrome trên máy tính giả Android, Zalo, iPhone, iPhone trong Zalo: rời bài bằng nút ← và nút quay lại của máy, không
  có gì hiện lên, chỗ tụng vẫn được nhớ. Bảng nhắc sau khi lưu bài vẫn như cũ.
- Chữ trong vòng hạt: 27 khổ màn hình, năm cỡ chữ, câu ngắn và câu dài, không chỗ nào chạm hạt, chữ từ 14 px. axe-core
  không báo lỗi ở ba màn đọc.

- [x] Xem lại trên điện thoại Android thật: người dùng thử ngày 27/12/2026, báo hết cả hai thông báo (không nói thử trên
  máy nào).

## Gửi cho người thân qua Facebook, Zalo, tin nhắn

Nút "Gửi cho người thân" (màn đang phát, tụng kinh, văn khấn) mở bảng gửi (`src/ui/components/ShareSheet.tsx`): Facebook
(trang chia sẻ của Facebook, có cả trên máy tính), "Zalo, Messenger, tin nhắn…" (bảng chia sẻ của điện thoại), tin nhắn
điện thoại (soạn sẵn lời và đường dẫn), chép đường dẫn. Đường dẫn gửi đi là trang xem trước của bài
(`s/nghe/<mã>.html`, `s/tung-kinh/<mã>.html`, `s/van-khan/<mã>.html`), tạo lúc build (`scripts/sharePages.ts`): có thẻ
Open Graph (tên bài, lời giới thiệu, ảnh `images/chia-se.jpg` 1200×630) để Facebook, Zalo, Messenger hiện khung xem
trước đúng bài; người nhận bấm vào thì tự chuyển sang `#/…` của bài. Service worker không lưu sẵn và không chặn các
trang này (`globIgnores`, `navigateFallbackDenylist`). Không đổi tên các trang này: đường dẫn đã nằm trong tin nhắn.

Đã thử (bản build, khổ 375 và 1440 px): bảng gửi từ màn đang phát và màn tụng, đường dẫn Facebook và tin nhắn, chép
đường dẫn, mở trang xem trước khi service worker đang chạy (chuyển đúng bài), axe-core không báo lỗi. Máy tính chỉ có
Facebook và chép đường dẫn. Dòng "Zalo, Messenger, tin nhắn…" thử bằng bảng chia sẻ giả lập (trình duyệt trong app
Claude không có): đóng bảng của máy mà chưa chọn thì bảng gửi vẫn mở, gửi xong thì đóng, máy nhận đúng tên bài, lời gửi
kèm và đường dẫn. Trên GitHub Pages, trang xem trước có đủ thẻ Open Graph, ảnh chia-se.jpg tải được. Bảng chia sẻ của
máy không mở được (lỗi khác với khi bác tự đóng bảng) thì trang chép lời và đường dẫn thay, rồi báo. Còn lại:

- [ ] Thử trên điện thoại thật: bấm Facebook (mở Facebook hay trang chia sẻ), bảng chia sẻ (Zalo, Messenger), tin nhắn;
  xem khung xem trước bằng Facebook Sharing Debugger sau khi đưa lên.

## Đợt A: nghe tiếp, bản sao qua Zalo, bài hay nghe (chỉ có ở bản web)

- **Nghe tiếp:** mở lại trang thì thanh phát nhỏ hiện lại bài nghe gần nhất, dừng ở chỗ nghe dở. Audio chưa tải tới
  khi bác bấm phát, cho đỡ tốn dữ liệu. Hàng đợi lưu ở `nk.lastQueue` (của riêng máy, không vào bản sao); bấm ✕ ở thanh
  phát nhỏ thì xoá. Thẻ Hôm nay ở Trang chủ có thêm hàng "Nghe tiếp chỗ đang dở": bài nghe dở gần nhất, người tụng, thời
  gian còn lại. Hàng chỉ hiện khi bác không đang nghe. Bấm vào là nghe tiếp; bài đó không ở thanh phát nhỏ thì phát cả
  chủ đề, từ bài đó, để nghe hết phần này thì sang phần kế. Bên Android không có.
- **Bài hay nghe:** mục mới ở Của tôi, sau "Bài nghe đã lưu": bài đã nghe từ 3 ngày trở lên mà chưa lưu, nhiều ngày
  nhất trước, tối đa 10 bài. Mỗi ngày tính một lần, nghe liền một phút mới tính (`nk.playCounts`, có trong bản sao).
  "Nghe gần đây" bỏ các bài đã có ở "Đang nghe dở" và "Bài hay nghe"; nút xoá danh sách nghe gần đây xoá cả "Bài hay
  nghe".
- **Gửi bản sao cho chính bác:** nút ở thẻ "Sao lưu dữ liệu" (Cài đặt) và ở thẻ nhắc trên Trang chủ. Bảng gửi có ba
  cách: bảng chia sẻ của điện thoại (chọn Zalo rồi "Cloud của tôi"), chép bản sao, lưu ra tệp. Nút "Sao lưu ra tệp" cũ
  nay nằm trong bảng này. Cuối bảng dặn bác đừng gửi bản sao cho người khác; bác đã ghi họ tên, năm sinh hay địa chỉ ở
  phần văn khấn thì dặn thêm là bản sao có cả những điều đó.
- **Bản sao là một đường dẫn** `#/lay-lai/1g<dữ liệu>` (`src/data/backupLink.ts`). Nó có cùng dữ liệu với tệp sao lưu,
  nén gzip, mã base64url, và chỉ giữ chỗ nghe dở, số ngày nghe của 50 bài gần nhất, 50 bài nghe hết gần nhất cho gọn.
  Độ dài đường dẫn, tính bằng mã bài thật trong danh mục:
  - dùng ít (5 bài lưu, 7 ngày công phu): khoảng 1.000 ký tự;
  - dùng vừa (15 bài lưu, 90 ngày công phu): khoảng 2.500 ký tự;
  - dùng nhiều (40 bài lưu, đủ 6 bài tụng, 400 ngày công phu, 50 bài nghe dở): khoảng 5.000 ký tự.

  Dữ liệu nằm sau dấu `#` nên không gửi lên máy chủ. Trình duyệt chưa nén được thì gửi không nén (`1j…`).
- **Lấy lại bằng đường dẫn:** bấm đường dẫn bản sao thì trang hỏi "Lấy lại bản sao của bác?" (nút đỏ). Hộp hỏi ghi bản
  sao ngày nào, có bao nhiêu bài đã lưu, ngày giỗ, bài đang dở, ngày công phu. Trình duyệt đang có dữ liệu thì hộp hỏi
  nói rõ sẽ bị thay.
  - Đang mở trong Zalo, Facebook… thì hộp hỏi chỉ cách mở bằng trình duyệt. Trong lúc hỏi, địa chỉ còn giữ dữ liệu để
    "Mở bằng trình duyệt" mang theo.
  - Đường dẫn bị cắt thiếu thì trang báo.
  - Lấy lại xong, lần sao lưu gần nhất là ngày của bản sao.
- **Thẻ nhắc gửi bản sao** ở Trang chủ: hiện khi bác đã lưu từ 5 bài (nghe và tụng), tụng từ 10 ngày, hay ghi từ 3 người
  trong Ngày giỗ trong nhà (từ 29/12/2026), mà 30 ngày chưa gửi bản sao. Thẻ xếp sau thẻ thêm vào màn hình chính. "Để
  sau" thì 30 ngày sau mới nhắc lại (`nk.backupHint`, của riêng máy).
- **Sửa thêm:**
  - Bảng chia sẻ của máy không mở được thì chép thay (xem phần trên).
  - Lời chỉ thêm vào màn hình chính trên iPhone có thêm "Không thấy nút đó thì bấm nút ••• trước": Safari iOS 26 để
    nút Chia sẻ trong nút •••. Từ 30/12/2026 mỗi đời Safari có các bước riêng (mục "iPhone: chỉ đúng nút của từng
    nơi").
  - Trình duyệt Samsung Internet được chỉ nút ≡ ở góc dưới, rồi "Thêm trang vào", "Màn hình chờ".
  - Thanh phát nhỏ là một vùng có tên "Bài đang phát" cho trình đọc màn hình.

Đã thử trên trình duyệt, ở khổ 375, 900 và 1440 px. Bảng chia sẻ và bộ nhớ chép là bản giả lập, tiếng tắt.

- Nghe tiếp:
  - Mở lại trang thì thanh phát nhỏ hiện đúng bài, chưa tải audio.
  - Bấm "Nghe tiếp" thì phát đúng chỗ dở. Hàng ẩn khi đang nghe.
  - Bấm ✕ rồi mở lại trang thì thanh phát nhỏ không hiện lại. Bấm "Nghe tiếp" thì phát cả chủ đề.
- Bài hay nghe: nghe liền một phút thì tính một ngày nghe. Mục "Bài hay nghe" và "Nghe gần đây" có đúng bài.
- Gửi bản sao:
  - Đóng bảng của máy mà chưa chọn thì bảng gửi vẫn mở.
  - Gửi xong, chép xong thì ghi ngày sao lưu.
  - Bảng chia sẻ báo lỗi thì chép thay.
- Lấy lại:
  - Mở đường dẫn bản sao ở thẻ mới thì lấy lại đúng dữ liệu.
  - Bấm "Không", Esc và nút quay lại đều đóng hộp hỏi.
  - Đường dẫn bị cắt thì trang báo.
- Thẻ nhắc: thẻ hiện đúng thứ tự, bấm "Để sau" thì ẩn.
- Bàn phím: Tab vào được hộp hỏi. Esc đóng bảng, tiêu điểm về lại nút đã mở.
- axe-core 4.14.1 trên bản build: bảng gửi bản sao, hộp hỏi lấy lại không có lỗi.
- Bản axe này báo hai chỗ có từ trước, đợt này không sửa tới (`label-content-name-mismatch`: tên đọc màn hình không
  chứa đúng chữ trên dòng, người dùng điều khiển bằng giọng nói khó gọi tên):
  - hàng công phu ở thẻ Hôm nay (`PracticeRow`);
  - vài dòng bài ở Của tôi (`TrackRow`), như dòng đang nghe dở: trên dòng ghi "Đang nghe dở · 10:00", tên đọc lại là
    "đang nghe dở, tới 10:00".

Còn lại:

- [ ] Thử trên điện thoại thật:
  - gửi bản sao vào "Cloud của tôi" trong Zalo;
  - Zalo có cắt đường dẫn dài tới khoảng 5.000 ký tự không;
  - bấm đường dẫn trong Zalo rồi "Mở bằng trình duyệt", xem trang còn hỏi lấy lại không;
  - lấy lại trên một máy khác.
- [ ] Máy Samsung: xem chữ "Thêm trang vào", "Màn hình chờ" trong Samsung Internet có đúng không.
- [x] iPhone iOS 26: nút Chia sẻ nằm trong nút ••• (theo người đã thử trên máy thật, mục "iPhone: chỉ đúng nút của từng
  nơi").
- [ ] Sửa hai chỗ axe báo ở trên (`PracticeRow`, `TrackRow`).

## Đợt D: lần sau mở lại cho dễ (chỉ có ở bản web)

Đợt này lo cho những lần bác mở trang sau: nhắc thêm Nghe Kinh vào màn hình chính đúng lúc cần, và mở lại là tụng tiếp
được ngay. Chưa làm D4 (iPhone: mang dữ liệu từ Safari sang biểu tượng) và D7 (bảng thêm có ảnh, lối tắt khi nhấn giữ
biểu tượng), xem "Còn lại" bên dưới.

- **D1. Đang mở trong Zalo, Facebook…:** đầu bài tụng, bài văn khấn và bài nghe được gửi có dòng "Bác đang mở trong
  Zalo: …" nói mở ở đây thì thiệt gì (chỗ tụng dở, bài đã lưu chỉ nằm ở đây; kinh có thể tắt khi tắt màn hình), kèm
  nút "Xem cách mở bằng trình duyệt" mở bảng chỉ từng bước (`src/ui/components/InAppNotice.tsx`).
- **D2. Nhắc thêm vào màn hình chính đúng lúc** (`src/app/installNudge.ts`, `src/ui/components/InstallSheet.tsx`),
  chỉ trên điện thoại (Android, iPhone), khi chưa có biểu tượng Nghe Kinh trên màn hình chính:
  - Bảng nhắc mở khi bác vừa lưu một bài ("Để lần sau mở lại bài đã lưu cho nhanh"). Trước 27/12/2026 bảng còn mở khi
    bác rời một bài đang tụng dở; bỏ theo lời người dùng. Trình duyệt cho trang tự hỏi thì có nút to "Thêm vào màn hình
    chính"; không thì chỉ từng bước. Bấm "Lấy lại" sau khi lỡ tay bỏ lưu thì không tính là lưu thêm.
  - Thẻ ở Trang chủ chỉ hiện khi bác đã nghe, tụng hay lưu bài nào đó, hoặc đã mở trang tới lần thứ ba (tải lại trang
    không tính). Đang mở trong Zalo… thì thẻ vẫn hiện ngay như trước.
  - Bảng nhắc và nút "Để sau" ở thẻ dùng chung một lượt: nhắc rồi thì 14 ngày sau mới nhắc lại, nhắc ba lần thì thôi,
    chỉ còn thẻ ở Cài đặt (`nk.installSnooze`). Ai đã bấm "Để sau" ở bản trước thì tính là đã nhắc một lần, vào hôm
    mở bản này.
  - Khác kế hoạch: lần mở trang thứ ba chỉ hiện thẻ ở Trang chủ, không mở bảng, cho đỡ phiền.
- **D3. Lời báo cho yên tâm:**
  - Rời bài đang tụng dở: không báo gì. Trước đó có lời báo "Đã nhớ chỗ bác tụng tới…", người dùng bảo bỏ (27/12/2026).
  - Thêm xong vào màn hình chính: "Đã thêm Nghe Kinh vào màn hình chính. Lần sau bác chạm vào biểu tượng Nghe Kinh là
    mở."
  - Lần đầu mở từ biểu tượng: thẻ "Bác đã mở Nghe Kinh từ màn hình chính" ở Trang chủ nói trang tự nhớ chỗ tụng, chỗ
    nghe; bấm "Đã hiểu" thì thôi.
- **D5. Mở lại đúng chỗ:** trang bị ẩn hay bị tắt giữa lúc đang ở bài tụng (khoá màn hình, sang việc khác, máy tự tắt
  trang chạy nền), rồi trong 30 phút bác mở lại trang (biểu tượng hay địa chỉ trang, không phải đường dẫn tới một bài)
  thì vào thẳng bài đó, đúng câu đang tụng, kèm lời báo "Trang mở lại đúng chỗ bác đang tụng lúc nãy." Quá 30 phút thì
  về Trang chủ như cũ (`reopenRecentChant` trong `src/app/actions.ts`, `nk.lastChant`).
- **D6. Trang chủ theo buổi tụng hôm nay:** đã chọn "Mỗi ngày tụng" thì hàng tụng tiếp ở thẻ Hôm nay ghi "Phần tụng hôm
  nay", tới hết phần nào, khoảng bao lâu; tụng xong buổi thì "Hôm nay bác đã tụng xong", mai tụng tiếp phần nào. Màn
  tụng tính phần lần tới rồi ghi lại (`nk.chantPlan`), Trang chủ không phải đọc cả lời bài.
- **D8. Hỏi chia bài dài theo ngày:** lần đầu mở bài dài từ 90 phút (Kinh Địa Tạng khoảng 5 giờ 50 phút, Lương Hoàng
  Sám khoảng 22 giờ, Kinh Dược Sư khoảng 2 giờ) mà chưa chọn số phút mỗi ngày: thẻ "Bài này dài …. Mỗi ngày bác muốn
  tụng bao lâu?" với bốn nút 15, 30, 45 phút, 1 giờ và nút "Tụng cả bài, không chia". Chọn là đặt "Mỗi ngày tụng" như
  ở Mục lục. Hỏi một lần thôi (`nk.dailyAsked`, có trong bản sao). Từ 25/12/2026 thẻ nằm ở đáy màn hình (xem "Dễ dùng,
  dễ tụng hơn").
- **Sửa thêm:** ở màn đọc, lời báo nổi trên hàng nút "Tự chạy" / "Câu tiếp", không che nút nữa (`--reading-controls`).

Khoá mới của riêng máy, không vào bản sao: `installSnooze`, `visits`, `lastChant`, `chantPlan`, `standaloneWelcome`.

Đã thử trên trình duyệt (giả lập điện thoại Android) ở khổ 375, 900 và 1440 px:

- D1: dòng nhắc ở bài tụng, văn khấn, bài nghe được gửi. Nút mở bảng chỉ cách, không tính là một lần nhắc.
  Esc đóng bảng, tiêu điểm về lại nút.
- D2:
  - đếm lần mở trang (tải lại không tính), thẻ hiện ở lần thứ ba, "Để sau" thì ẩn;
  - bảng nhắc khi lưu bài; "Lấy lại" không mở bảng; nút "Thêm vào màn hình chính" của bảng;
  - người đã bấm "Để sau" ở bản trước thì chưa thấy thẻ, người chưa bấm thì thấy.
- D3: lời báo khi thêm xong; thẻ chào khi mở từ biểu tượng, bấm "Đã hiểu" thì ẩn.
- D5: trang bị tắt giữa bài, mở lại thì vào đúng chỗ.
- D6: hàng "Phần tụng hôm nay", "Hôm nay bác đã tụng xong", sang ngày hôm sau thì về phần mới; không chọn số phút thì
  hàng như cũ.
- D8: thẻ hỏi ở Kinh Địa Tạng, Lương Hoàng Sám; chọn bằng chuột và bàn phím, tiêu điểm về tên bài.
- Bàn phím: Tab vào bảng nhắc, Esc đóng bảng, tiêu điểm về lại nút đã mở.
- axe-core 4.14.1 trên bản build: bảng nhắc, thẻ hỏi, dòng nhắc không có lỗi. Còn các chỗ `label-content-name-mismatch`
  có từ trước: hàng công phu, dòng bài (`TrackRow`), và nút "A−" / "A+" ở đầu màn đọc (tên đọc là "Thu nhỏ chữ",
  "Phóng to chữ").

Còn lại:

- [ ] Thử trên điện thoại thật:
  - Xiaomi, Chrome: bảng nhắc khi lưu bài, nút "Thêm vào màn hình chính", lời báo thêm xong, thẻ chào khi mở từ biểu
    tượng;
  - vuốt đóng hẳn trang giữa bài rồi mở lại từ biểu tượng trong 30 phút, xem có vào đúng chỗ không;
  - bấm đường dẫn bài tụng trong Zalo, xem dòng nhắc có hiện không.
- [ ] D4 (iPhone): tụng dở một bài trong Safari, thêm vào màn hình chính, mở biểu tượng xem còn chỗ tụng dở không. Không
  còn thì làm "Chép bản sao" trước khi thêm, "Dán bản sao" khi mở biểu tượng lần đầu.
- [ ] D7: bảng thêm có ảnh màn hình (cần 2–3 ảnh chụp trên điện thoại), lối tắt "Tụng tiếp", "Nghe tiếp" khi nhấn giữ
  biểu tượng.
- [ ] Sửa tên nút "A−" / "A+" cho khớp chữ trên nút (cùng lúc sửa `PracticeRow`, `TrackRow`).

## Còn lại: đợt B, C

- **Đợt B (nhanh hơn, ít tốn dữ liệu):** lần đầu mở trang, máy tải trước khoảng 860 KB; có thể giảm còn khoảng 0,5 MB.
  - Xong 24/12: biểu tượng trong manifest không còn trong danh sách tải trước (bớt 218 KB).
  - Bài Lương Hoàng Sám (507 KB chữ) chỉ tải khi mở.
  - Xong 26/12: ảnh bìa Trang chủ dùng bản AVIF 138 KB, trước đây 300 KB (mục "Nhẹ máy, dễ nghe tiếp").
  - Tách code các phần ít dùng: video, Cài đặt, chuyên đề, tiểu sử, bảng gửi.
- **Đợt C (thử trên điện thoại thật):**
  - Xiaomi: nút quay lại, gửi qua Zalo/Facebook, nghe khi mất mạng, nhắc tụng bằng thông báo và bằng tệp lịch, TalkBack.
  - iPhone: thêm vào màn hình chính (danh sách ở mục "iPhone: chỉ đúng nút của từng nơi"), VoiceOver.

## Báo có bản mới

Người dùng bảo (24/12/2026, tối): mỗi lần có bản build mới thì hiện hộp báo to giữa màn hình cho người dùng bấm "Tải lại".
Buổi chiều cùng ngày trang tự chuyển sang bản mới, không hỏi; cách đó nay bỏ. Code ở `src/app/update.ts` và
`src/ui/components/UpdateDialog.tsx`:

- Trang mở bằng bản lưu sẵn trong máy (cho nhanh, và mở được khi mất mạng), nên sau mỗi lần đẩy code, lần mở đầu tiên vẫn
  là bản cũ. Trang hỏi máy chủ lúc mở, mỗi lần bác quay lại (cách lần hỏi trước ít nhất một phút), và cứ 5 phút một lần
  trong lúc để mở: tải `index.html?moi` (vài KB), so giờ build ghi ở thẻ `<meta name="nghe-kinh-build">` với bản đang chạy.
- Có bản mới: trang tải sẵn về máy rồi hiện hộp to giữa màn hình "Nghe Kinh có bản mới", nút vàng "Tải lại" cao 68 px hết bề
  ngang hộp, bên dưới là "Để sau". Bấm "Tải lại" thì trang mở lại bằng bản mới, đúng màn, đúng chỗ đang cuộn, rồi báo "Bác
  đang dùng bản mới nhất của Nghe Kinh.". Chưa tải xong thì nút có vòng xoay "Đang tải bản mới…", xong là tự mở lại.
  Tải không được thì báo, nút thành "Thử lại".
- "Để sau", phím Esc, nút quay lại đều đóng hộp. Bản đó không hiện lại nữa, trừ khi bác rời trang hơn 30 phút rồi quay lại,
  hay có bản mới hơn. Bản mới đã nằm sẵn trong máy nên lần mở trang sau là bản mới, không phải bấm gì. Chạm nền tối ngoài
  hộp không đóng, kẻo bác chạm nhầm là mất lời báo.
- Không ngắt ngang: đang nghe, đang tụng (chữ tự chạy), đang ở màn đọc hay màn video, đang mở bảng hay hộp hỏi, đang gõ chữ,
  trang đang ẩn, đang bật nhắc tụng thì chờ xong mới hiện (`busy()`), và hiện sau khi bác rảnh tay 0,8 giây.
- Mất mạng, hay không có bản mới thì không hiện gì. Mỗi bản chỉ mở lại một lần: mở lại mà vẫn ra bản cũ thì không hỏi mãi.
- Xem thử hộp trên điện thoại mà không cần đợi bản mới: mở trang với `?chandoan=banmoi`.

Không hỏi qua service worker (`registration.update()`): trình duyệt vừa khởi động thì Chrome giữ câu hỏi đó chừng 2 giây.

Có khi mở trang là ra bản mới luôn, không có hộp báo: trình duyệt đã tự tải bản đó về máy từ lần mở trước. Máy đang giữ bản
trước tối 24/12/2026 thì lần đầu vẫn theo cách cũ (trang tự chuyển, hay phải mở hai lần); từ bản sau mới có hộp.

Đã thử trên bản build, ba bản khác giờ build, máy chủ giả đổi bản, làm chậm, làm hỏng được (Chrome, khổ 375 px): 15 tình
huống đều đạt.

- Mở trang có bản mới thì hiện hộp, bấm "Tải lại" ra bản mới, đúng màn, đúng chỗ đang cuộn.
- "Để sau", Esc, nút quay lại: đóng, không hiện lại, mở lại trang là bản mới. Rời trang 31 phút, hay có bản mới hơn: hiện lại.
  (Lần thử này lộ một lỗi: rời trang lâu quay lại mà hộp không hiện, vì `shownFor` không phải signal nên `effect` không
  chạy lại; đã sửa.)
- Đang đọc bài kinh, đang gõ ở ô tìm kiếm, đang mở bảng nói, trang đang ẩn: chờ, xong việc mới hiện.
- Tải chậm: nút có vòng xoay, xong tự mở lại; bấm "Để sau" lúc đang chờ thì đóng, không tự mở lại. Tải hỏng: báo, có mạng bấm
  "Thử lại" thì ra bản mới.
- Không có bản mới, mất mạng lúc mở, `?chandoan=banmoi`.

Đang nghe bài kinh, thu nhỏ xuống thanh phát vẫn đang nghe: chờ; bấm tạm dừng thì hiện. Hộp ở 320, 360, 375, 667 (xoay
ngang), 900, 1440 px, cỡ chữ nhỏ nhất, vừa, to nhất, giao diện sáng và tối: luôn giữa màn hình, không tràn; máy nhỏ mà chữ to
nhất thì phần chữ cuộn, hai nút vẫn hiện sẵn ở đáy hộp. Phím Tab đi từ "Tải lại" sang "Để sau", Esc đóng; axe không có lỗi mới.

- [x] iPhone: có bản build mới thì hộp có hiện, bấm "Tải lại" ra đúng bản mới, cuối tab Cài đặt ghi giờ build mới (người dùng
  thử, 24/12/2026).
- [ ] Xiaomi (mở từ biểu tượng, từ trình duyệt): hộp có hiện không, bấm "Tải lại" có ra bản mới không.

Cuối tab Cài đặt ghi ngày giờ build của bản đang chạy ("Phiên bản web 1.0.0 · bản ngày 17/12/2026 19:52", giờ của
máy), để biết điện thoại đã nhận bản mới chưa: so với giờ lượt build xong ở tab Actions của kho. Ngay dưới là dòng
"Developer", ghi tên người làm trang (người dùng nhờ, 31/12/2026).

## Mở bằng Chrome, Safari từ Zalo; thêm vào màn hình chính một chạm

Không trang web nào tự thêm được vào màn hình chính mà không hỏi: trình duyệt luôn hiện hộp "Cài đặt" (hay "Thêm") của
nó, bác bấm một lần. iPhone không cho trang tự hỏi, chỉ có cách làm tay, mỗi nơi một khác (mục "iPhone: chỉ đúng nút của
từng nơi"). Trang làm hết phần còn lại, và không bao giờ bắt bác chờ hay đọc từng bước ở chỗ có thể làm một chạm:

- **Nút vàng "Thêm Nghe Kinh vào màn hình chính" chỉ hiện khi chạm một lần là được** (`installFabShown` trong
  `src/app/installNudge.ts`):
  - Android, Chrome (và trình duyệt nào biết hỏi): nút hiện khi trình duyệt báo `beforeinstallprompt` (`installWay`
    `prompt`). Bấm là hộp "Cài đặt" hiện ngay (`promptInstall` trong `src/app/install.ts`, gọi ngay trong lúc chạm),
    không có bảng nào. Chrome chỉ báo khi bác đã xem trang chừng nửa phút và đã chạm vào trang một lần, tính cả những
    lần mở trước ([web.dev](https://web.dev/articles/install-criteria)), nên lần đầu mở bằng Chrome nút hiện muộn một
    chút. Trước lúc đó không có nút vàng, không có bảng nhắc.
  - Android, trình duyệt khác (của Xiaomi, Samsung Internet, Cốc Cốc, Firefox…): trình duyệt không biết hỏi (không có
    `onbeforeinstallprompt`), hay chờ 40 giây từ lúc mở trang vẫn chưa hỏi, thì nút ghi "Mở bằng Chrome để thêm"
    (`addViaChrome`). Bấm là mở đúng trang đó bằng Chrome (`openInChromeToAdd` trong `src/app/openInBrowser.ts`); sang
    Chrome thì nút vàng thêm được một chạm. Máy không có Chrome thì trình duyệt mở đường dẫn dự phòng
    `s/mo.html?…&khongchrome=1`: trang ghi `nk.noChrome`, 30 ngày không mời mở Chrome nữa.
  - iPhone: nút hiện khi bác đã kéo trang hay mở màn khác (từ 31/12/2026, để không che các nút ở màn đầu tiên); bấm
    thì bảng các bước, đúng nút của trình duyệt đang mở (Apple không cho trang tự thêm).
  - Bác bấm "Huỷ" ở hộp hỏi thì nút ẩn trong lần mở này; thẻ trong Cài đặt còn các bước tự làm.
- **Bảng nhắc** (vừa lưu bài): Android chỉ mở khi trình duyệt đã sẵn sàng, với một nút to;
  chưa sẵn sàng thì không mở và không tính là một lần nhắc.
- **Thẻ trong Cài đặt**: sẵn sàng thì một nút "Thêm vào màn hình chính"; trình duyệt không hỏi được thì "Mở bằng Chrome
  để thêm"; Android mà trình duyệt biết hỏi nhưng chưa sẵn sàng (Chrome lần đầu mở trang) thì vòng xoay "Đang chuẩn bị
  nút thêm…" thay cho các bước, tới 45 giây từ lúc mở trang (`waitingForInstall` trong `src/app/install.ts`), sẵn sàng
  là nút hiện ngay ở đó; chỉ khi hết chờ, hay bác bấm "Huỷ" ở hộp hỏi, hay iPhone, mới hiện các bước tự làm. Các bước
  trên Android ghi cả tên mới của Chrome:
  chọn "Thêm vào màn hình chính" (có máy ghi "Cài đặt…"), rồi bấm "Cài đặt" (hay "Thêm").
- **Bấm đường dẫn trong Zalo, Facebook, Messenger… là tự mở bằng trình duyệt của máy** (`startAutoOpenInBrowser` trong
  `src/app/openInBrowser.ts`, gọi lúc mở trang). Mỗi lần mở trang chỉ tự thử một lần (sessionStorage), và không tự thử
  lại trong 15 giây (localStorage), phòng máy không có Chrome mà Zalo mở đường dẫn dự phòng ngay trong Zalo.
  - Android: mở bằng Chrome (`intent://…;package=com.android.chrome`). Lần tự thử đi qua một khung ẩn, Zalo không hiểu
    thì không hiện trang báo lỗi. Cách nào đã mở được (khung ẩn hay chính trang) thì máy ghi lại (`nk.openBrowserVia`):
    lần sau tự mở bằng đúng cách đó.
  - iPhone: chỉ trong Zalo mới tự mở bằng Safari (`x-safari-https://`, iOS 17 trở lên), tự thử ngay lần đầu. Không được
    thì nhớ 7 ngày (`nk.autoOpenFailedAt`) rồi mới tự thử lại, để Zalo không báo lỗi mỗi lần mở; mở được một lần thì xoá
    dấu đó. Messenger, Facebook, Instagram… thì bác bấm nút (từ 30/12/2026, lý do ở mục "iPhone: chỉ đúng nút của từng
    nơi").
  - Nút "Mở bằng Chrome" ("Mở bằng Safari" trên iPhone) vẫn ở thẻ Trang chủ, dòng nhắc đầu bài tụng, văn khấn, bài
    được gửi, và bảng chỉ cách. Bấm thì hiện "Đang mở Chrome…". Android: khung ẩn trước, 1,5 giây chưa được thì thử
    bằng chính trang (chỉ ở Zalo, Facebook, Messenger, Instagram). Quá 3 giây mà trang vẫn hiện thì bảng chỉ cách mở
    ra với lời "Zalo chưa cho mở thẳng Chrome…", nút thôi hiện. Thử bằng chính trang mà ra trang báo lỗi, bác bấm quay
    lại thì trang biết cách đó không được (`nk.openBrowserPageTry`) và chỉ cách làm tay.
  - Zalo quyết định có cho trang tự mở trình duyệt hay không. Cách chắc chắn nhất để Zalo luôn mở đường dẫn bằng trình
    duyệt là chỗ chọn trong chính Zalo: Cá nhân → Quyền riêng tư (có máy phải bấm hình bánh răng trước) → "Quyền của
    tiện ích" (máy cũ ghi "Tiện ích") → chọn mở link bằng trình duyệt web (theo
    [CafeF, 08/2026](https://cafef.vn/loi-khuyen-danh-cho-tat-ca-nhung-ai-thuong-xuyen-su-dung-ung-dung-zalo-188260801154450678.chn)
    và [Thế Giới Di Động](https://www.thegioididong.com/tin-tuc/cach-mo-link-tren-zalo-bang-chrome-1548614)). Thẻ ở
    Trang chủ khi đang trong Zalo luôn ghi chỗ chọn này, ngay dưới nút "Mở bằng Chrome"; bảng chỉ cách cũng có.
- **Trang chuyển `s/mo.html?d=<màn>`** (`public/s/mo.html`): đường dẫn mở Chrome không mang được phần sau dấu `#`, nên
  màn đang xem đi theo `?d=`. Trang ghi dấu `nk.switchedFromInApp` (sessionStorage), hay `nk.noChrome` khi có
  `khongchrome=1`, rồi chuyển sang `#<màn>`; chỉ nhận địa chỉ màn hình bắt đầu bằng `/`, lạ thì về Trang chủ.
- **Vừa sang trình duyệt** thì chỉ một lời báo, không bật bảng (trừ iPhone, khi bác đang xem dở cách thêm vào màn hình
  chính: mở luôn các bước làm tiếp): "Đã mở Nghe Kinh bằng Chrome." Chrome chưa sẵn sàng thì
  thêm "Lát nữa, ở Trang chủ có nút vàng “Thêm Nghe Kinh vào màn hình chính”: bác chạm vào là thêm." (bài tụng không có
  nút vàng, Trang chủ thì có). Máy đã có biểu tượng rồi (Chrome cho biết qua `getInstalledRelatedApps`, manifest khai
  `related_applications`) thì báo "Nghe Kinh đã có trên màn hình chính…" và thôi nhắc.
- Bản sao (gửi bản sao, lấy lại) không mang các khoá riêng của máy này: `nk.openBrowserVia`, `nk.openBrowserPageTry`,
  `nk.autoOpenBrowserAt`, `nk.autoOpenFailedAt`, `nk.noChrome` (trước đây ba khoá đầu lỡ đi theo bản sao).

Đã thử trên bản build, giả lập điện thoại Android ở khổ 375 px (giả sự kiện `beforeinstallprompt`):

- Chrome chưa sẵn sàng: không có nút vàng, Trang chủ không có thẻ thêm; lưu một bài thì không mở bảng nhắc, không tính
  là một lần nhắc; thẻ trong Cài đặt có vòng xoay "Đang chuẩn bị nút thêm…", không có các bước (19/12: 25 giây vẫn
  chờ; tới giây 51 vẫn chưa sẵn sàng thì ba bước). Chrome báo sẵn sàng lúc đang chờ thì thẻ đổi ngay thành nút "Thêm vào
  màn hình chính" và nút vàng hiện; bấm thật là hộp hỏi mở đúng một lần, không có bảng.
- Chrome sẵn sàng: nút vàng trượt lên ("Lần sau chạm một lần là mở"); bấm (cả bằng phím Enter) là hộp hỏi mở ngay, đúng
  một lần, không có bảng nào. Bấm "Huỷ" ở hộp hỏi thì nút ẩn, không bảng nào mở, thẻ trong Cài đặt lại có các bước.
- Thẻ trong Cài đặt khi sẵn sàng: một nút "Thêm vào màn hình chính", không có các bước; bấm là hộp hỏi mở.
- Lưu một bài khi sẵn sàng: bảng "Để lần sau mở lại bài đã lưu cho nhanh", trên đầu "Đã lưu vào Của tôi.", một nút
  thêm, một nút đỏ "✕ Đóng"; bấm thêm thì hộp hỏi mở, bảng đóng.
- Trang chuyển `s/mo.html?d=/tung-kinh/kinh-a-di-da`: mở đúng bài, lời báo "Đã mở Nghe Kinh bằng Chrome. Lát nữa…",
  không có bảng. `s/mo.html?d=/&khongchrome=1`: về Trang chủ, ghi `nk.noChrome`, không ghi dấu vừa chuyển, không có lời
  báo.
- Bản chạy thử (`npm run dev`), giả trình duyệt Android khác: nút vàng ghi "Mở bằng Chrome để thêm", thẻ trong Cài đặt
  có đúng nút đó, không có các bước (không bấm thử: sẽ gọi Chrome thật).
- Giả đang trong Zalo (sửa tạm trên máy, đã bỏ; bản build không còn): thẻ Trang chủ có nút "Mở bằng Chrome", ngay dưới
  là chỗ chọn trong Zalo, chữ 16 px; khổ 900 px nút vừa chữ, không dãn hết bề ngang.
- Khổ 1440 px: nút vàng rộng 560 px, nằm giữa, không tràn ngang.
- axe-core 4.14.1 trên bản build: nút vàng, bảng nhắc, thẻ trong Cài đặt, thẻ trong Zalo không có lỗi. Trang chủ còn lỗi
  có từ trước ở hàng công phu (`label-content-name-mismatch`, đã ghi ở phần trước).

Còn lại (cần điện thoại thật):

- [ ] Bấm đường dẫn Nghe Kinh trong Zalo trên Android: xem Chrome có tự mở đúng bài không. Không tự mở thì chọn trong
  Zalo mở link bằng trình duyệt web (chỗ chọn ở trên) rồi bấm lại.
- [ ] Trong Facebook, Messenger trên Android: như trên. (iPhone: danh sách ở mục kế.)
- [ ] Chrome mở lần đầu (vừa từ Zalo sang): đếm xem bao lâu thì nút vàng hiện; bấm là hộp "Cài đặt" hiện ngay.
- [ ] Trình duyệt của Xiaomi, Samsung Internet: có nút vàng một chạm không, hay "Mở bằng Chrome để thêm"; bấm thì Chrome
  có mở đúng trang không.
- [ ] Đã thêm rồi mà bấm lại đường dẫn: Chrome có báo "Nghe Kinh đã có trên màn hình chính" không.
- [ ] Xiaomi (POCO): bấm "Cài đặt" mà biểu tượng không hiện thì xem trong Cài đặt của máy → Ứng dụng → Chrome → Quyền
  khác, mục "Lối tắt trên màn hình chính" có bị tắt không.

## iPhone: chỉ đúng nút của từng nơi

Người dùng báo (30/12/2026): bấm đường dẫn trong Zalo, Messenger thì trang mở ở trình duyệt khác, nên lời chỉ thêm vào
màn hình chính trên iPhone không đúng. Thử bản cũ với 31 nơi mở trang (giả tên trình duyệt), thấy ba chỗ sai:

- Mười hai nơi không phải Safari mà trang vẫn chỉ cách của Safari: Facebook đời mới, Threads, WhatsApp, Viber, Telegram,
  LINE, X, Snapchat, WeChat, TikTok (có bản), trang tìm kiếm Google, nơi không rõ tên. Trong đó không thêm được.
- Mọi đời Safari, iPad, Chrome dùng chung ba bước, nói nước đôi. iOS 27 đã đổi nút ••• thành nút ba gạch ở bên kia ô địa
  chỉ, và giấu mục cần tìm sau nút "Xem thêm".
- Trong Messenger, trang tự mở Safari bằng `x-safari-https://`. Messenger đời mới gặp đường dẫn đó thì ra màn hình
  trắng.

Từ nay (`iosPlace` trong `src/app/install.ts` nhận ra nơi đang mở, `src/ui/components/iosSteps.ts` giữ các bước):

| Bác đang mở ở đâu | Trang chỉ gì |
| --- | --- |
| Safari iOS 27 | nút ba gạch bên trái ô địa chỉ → Chia sẻ → Xem thêm → Thêm vào Màn hình chính → Thêm |
| Safari iOS 26 | nút ••• bên phải ô địa chỉ → Chia sẻ → Xem thêm → Thêm vào Màn hình chính → Thêm |
| Safari iOS 18 trở xuống | nút Chia sẻ giữa thanh dưới → Thêm vào Màn hình chính (iOS 17 trở xuống: MH chính) → Thêm |
| Safari trên iPad | nút Chia sẻ góc trên bên phải → (từ iOS 26: Xem thêm →) Thêm vào Màn hình chính → Thêm |
| Chrome | nút Chia sẻ bên phải ô địa chỉ → Thêm vào Màn hình chính → Thêm |
| Edge, Firefox, Opera… | nút Chia sẻ, không thấy thì ≡ hoặc ••• → Thêm vào Màn hình chính → Thêm |
| Trong Zalo | tự thử mở Safari; nút "Mở bằng Safari"; không được thì ••• → Mở bằng Safari |
| Messenger, Facebook, Instagram, Threads | nút "Mở bằng Safari"; không được thì ••• → "… trình duyệt bên ngoài" |
| TikTok, X, Snapchat, WeChat | không nút nào đi được, chỉ luôn ••• → Mở bằng Safari |
| WhatsApp, Viber, Telegram, LINE, Google, nơi lạ | nút "Mở bằng Safari"; không được thì ••• → Mở bằng Safari |

- **Nút "Mở bằng Safari" là một đường dẫn thật** (`safariLink`), vì có nơi chỉ cho đi khi chính bác chạm vào. Mỗi nơi
  chịu một kiểu (`safariWayOut`): Messenger `fb-messenger://extbrowser/?url=`, Instagram `instagram://extbrowser/?url=`,
  Threads `barcelona://extbrowser/?url=`, LINE `openExternalBrowser=1`, còn lại `x-safari-https://`. Quá 3 giây mà trang
  vẫn hiện thì bảng các bước tự mở.
- **Chỉ Zalo mới tự mở** lúc vừa vào trang. Tự thử mà mất cả trang (dấu `nk.openBrowserPageTry` còn đó lúc mở lại) thì
  thôi tự thử hẳn (`nk.openBrowserVia` = `none`), nút vẫn còn.
- **Sang Safari là làm tiếp luôn:** bảng chỉ cách mở Safari đang mở thì địa chỉ trang mang dấu `?them=1` (`markAddress`
  trong `src/app/installNudge.ts`). Bác chọn "Mở bằng Safari" trong trình đơn của Zalo thì địa chỉ đó đi theo, bên
  Safari mở sẵn bảng các bước ("Đã mở bằng Safari. Bác làm tiếp các bước này nhé."). Nút "Mở bằng Safari" trong bảng,
  thẻ thì đi qua `s/mo.html?…&them=1`. Đóng bảng, tải lại trang là hết dấu.
- **Nút "Chép đường dẫn"** ở cuối bảng, cho nơi nào không tìm ra trình đơn. Messenger, Facebook trên iPhone không cho
  dùng `navigator.clipboard`, nên trang chép bằng lệnh cũ `execCommand('copy')` trước.
- Bảng các bước trên iPhone dặn đọc hết rồi hãy làm: bấm nút đầu tiên là bảng của Safari che mất. Messenger cũng có chỗ
  chọn để luôn mở đường dẫn bằng trình duyệt, ghi ở cuối bảng như của Zalo.

Nguồn (đọc ngày 30/12/2026):

- iOS 27:
  [addtohome.com, thử trên iPhone 15 thật, 17/12/2026](https://addtohome.com/blog/add-website-to-iphone-home-screen),
  [hướng dẫn iPhone của Apple](https://support.apple.com/vi-vn/guide/iphone/iphea86e5236/ios). iOS 26:
  [addtohome.com](https://addtohome.com/blog/ios-26-add-to-home-screen-instructions),
  [Viblo, thử trên iPhone thật iOS 17.0 và 26.0.1](https://viblo.asia/p/lam-sao-de-nguoi-dung-iphone-them-web-app-pwa-vao-man-hinh-chinh-nhung-gi-minh-rut-ra-khi-thu-tren-may-that-pPLkNa0ZJRZ).
  iPad: [Apple](https://support.apple.com/vi-vn/guide/ipad/ipadc602b75b/ipados). Chrome:
  [Google](https://support.google.com/chrome/answer/9658361?hl=vi&co=GENIE.Platform%3DiOS).
- Chữ tiếng Việt trên nút lấy từ tệp chữ của iOS 15 tới 27
  ([applelocalization.com](https://applelocalization.com/ios/search?q=Add%20to%20Home%20Screen&l=en&l=vi)).
- Đường dẫn mở Safari: [inapp-debugger, 27/12/2026](https://github.com/shalanah/inapp-debugger) (Messenger màn hình
  trắng; TikTok, X, Snapchat, WeChat chặn),
  [addtohome.com về Instagram](https://addtohome.com/blog/instagram-in-app-browser-open-safari).
- Messenger, Facebook trên iPhone thật (tên trình duyệt, trình đơn •••, lệnh chép): dự án Moodeng, 10/2026,
  [1204](https://github.com/Moodeng-Credit/Moodeng-Credit-Main/pull/1204),
  [1211](https://github.com/Moodeng-Credit/Moodeng-Credit-Main/pull/1211),
  [1220](https://github.com/Moodeng-Credit/Moodeng-Credit-Main/pull/1220).
- Trình đơn ••• của Zalo:
  [QuanTriMang](https://quantrimang.com/cong-nghe/cach-mo-link-tren-zalo-bang-trinh-duyet-199742). Chỗ chọn trong
  Messenger:
  [FPT Shop](https://fptshop.com.vn/tin-tuc/thu-thuat/cach-sua-loi-messenger-khong-mo-duoc-lien-ket-tiktok-180326).

Chưa thấy ai công bố đã thử `x-safari-https://` trong Zalo trên iPhone thật; chữ tiếng Việt trong trình đơn ••• đời mới
của Messenger, Facebook, Instagram cũng chưa kiểm được (bản tiếng Anh là "Open in external browser").

Đã thử trên bản build, Chrome giả iPhone, và WebKit (bộ máy của Safari) cho các đường đi chính:

- 31 nơi trên iPhone, iPad: nhận ra đúng nơi, đúng các bước, không lỗi. 8 nơi trên Android: giống hệt bản trước.
- Zalo: tự thử đúng một lần, không được thì 7 ngày sau mới thử lại, không bật bảng. Messenger: không tự mở; chạm nút là
  đi bằng đường dẫn thật, chạm hai lần liền chỉ tính một, 3 giây không mở ra thì bảng hiện kèm lời báo.
- Dấu `?them=1`: có khi bảng mở, hết khi đóng bảng bằng nút Đóng, nút quay lại, phím Esc hay tải lại trang. Mở bằng địa
  chỉ có dấu thì bảng các bước tự hiện một lần, đúng bài; đường dẫn bản sao vẫn hỏi lấy lại như cũ; mất mạng vẫn mở
  được.
- Chép: chọn đủ địa chỉ, không bật bàn phím, bảng không nhảy; cả hai lệnh đều bị chặn thì hiện địa chỉ để gõ tay.
- Khổ 320 tới 1180 px, năm cỡ chữ, nền sáng và tối: không tràn ngang, chữ nhỏ nhất 14 px (ở cỡ "Vừa"), nút thấp nhất
  48 px, axe không báo lỗi. Bảng của Safari iOS 26, 27 hiện đủ năm bước ở 390 × 690 px, không phải cuộn.

Còn lại (cần iPhone thật):

- [ ] Bấm đường dẫn trong Zalo: Safari có tự mở đúng bài không, Zalo có báo lỗi không. Không tự mở thì bấm "Mở bằng
  Safari", rồi thử ••• → "Mở bằng Safari": bên Safari bảng các bước có hiện sẵn không.
- [ ] Bấm đường dẫn trong Messenger, Facebook: nút "Mở bằng Safari" có mở được không; trong trình đơn ••• dòng đó ghi
  chữ gì.
- [ ] Trong Messenger, Zalo: "Chép đường dẫn" rồi dán vào Safari.
- [ ] Safari iOS 26, 27: làm theo năm bước xem có đúng nút không.

## Nói để điền chữ: chỉ họ tên nghe được, các điều sau nói mãi không ra chữ

Người dùng báo (19/12/2026): ở bảng người tụng, người khấn, nói họ tên thì được, sang năm sinh, nơi ở thì "nói mãi mà
không thấy gì". Nguyên nhân: `listen` trong `src/ui/speech.ts` nghe xong một câu thì báo chữ nhưng không tắt lượt nghe,
trông vào trình duyệt tự tắt. Lượt nghe còn mở thì giữ micro, lượt sau (điều hỏi thứ hai) không nhận được tiếng: màn
đứng ở "Đang nghe… bác nói đi ạ", không báo gì. Sửa (dùng chung cho bảng người khấn và ô tìm kiếm):

- Nghe xong, bác bấm "Dừng nghe", hay đóng bảng là tắt hẳn lượt nghe (`abort`); bắt đầu lượt mới thì tắt hẳn lượt cũ
  còn sót (mỗi lúc chỉ một lượt).
- Chrome trên Android tự tắt micro sau vài giây im lặng (bác còn đọc câu hỏi, còn nghĩ): chưa nghe được chữ nào thì
  trang tự mở lại micro, chờ tới 20 giây kể từ lúc bấm, rồi mới báo "Chưa nghe rõ tiếng bác…".
- Bác nói xong mà 2,5 giây không có chữ mới thì lấy chữ đã nghe được (Safari có khi không bao giờ báo xong câu, micro
  cứ mở).
- Một lượt mở micro mà 10 giây không có tin gì (không chữ, không lỗi, không tắt) thì coi như kẹt, mở lại.
- Chrome trên Android gửi lặp cả câu ("xin", "xin chào", "xin chào bác") thì chỉ lấy phần đầy đủ, không ghép thành chữ
  lặp.

Đã thử trên bản build bằng bộ nghe giả (trình duyệt trong app không có micro thật), khổ điện thoại 375 px:

- Giả lượt nghe không tự tắt sau khi xong câu (như nghi ở Chrome trên Android): bản cũ trên trang thật nghe được họ tên,
  sang bước 2 đứng mãi ở "Đang nghe… bác nói đi ạ" (lượt 2 không nhận được micro vì lượt 1 còn giữ), đúng như người dùng
  gặp. Bản mới: "Nói lần lượt từng điều" nghe đủ họ tên, năm sinh (1955), nơi ở; lượt nào xong cũng được tắt hẳn.
- Micro tự tắt hai lần vì im lặng rồi bác mới nói: trang tự mở lại, không báo lỗi, nhận đúng chữ.
- Chữ hiện dần mà không bao giờ báo xong câu: 2,5 giây sau chữ cuối thì lấy chữ đó để xem lại.
- Im lặng suốt: 20 giây sau mới báo "Chưa nghe rõ tiếng bác. Bác bấm “Nói lại” rồi nói nơi ở nhé."
- Bấm "Dừng nghe": tắt lượt nghe, trở lại như trước khi bấm. Ô tìm kiếm: micro tắt vì im lặng rồi mở lại, nhận "kinh a
  di đà".

Còn lại (cần điện thoại thật):

- [ ] Chrome trên Android (POCO): "Nói lần lượt từng điều", nói đủ họ tên, năm sinh, nơi ở; nói chậm, ngập ngừng.
- [ ] Safari trên iPhone: như trên; xem lần tự mở lại micro (không do bác bấm) có bị Safari chặn không. Bị chặn thì
  trang báo "Chưa nghe rõ…", bác bấm "Nói lại".
- [ ] Bản Android (`SpeechInput.kt`): thử như trên cho chắc. Ở đó mỗi lần nói là mở một bảng nghe mới của Google, không
  có lượt cũ giữ micro, nên chắc không bị lỗi này.

## Nói để điền chữ trên iPhone: năm sinh, nơi ở vẫn không ra chữ; nói xong tự sang điều kế

Người dùng báo (19/12/2026), sau bản sửa ở trên: trên iPhone nói họ tên được, năm sinh và nơi ở vẫn không ra chữ. Người
dùng cũng muốn nói xong họ tên thì hiện ngay và tự sang các điều sau.

Nguyên nhân (nhiều phần chắc): lỗi của Safari trên iOS 27, [WebKit bug 321436](https://bugs.webkit.org/show_bug.cgi?id=321436)
(chưa sửa, 12/2026). Lượt nghe đầu sau khi mở Safari thì chạy; các lượt sau "điếc": có `start`, `audiostart` mà không
ra chữ, không báo lỗi, không tắt. Tải lại trang không hết, chỉ đóng hẳn Safari hay chờ 45–90 giây. Người báo lỗi thử
thấy được: trước mỗi lượt đọc một câu ngắn bằng `speechSynthesis`, đọc xong chừng 0,4 giây mới `start()`
(`continuous = false`), và không cắt ngang lượt nào (`stop`, `abort`) mà để nó tự tắt. Bản trước cắt (`abort`) ngay khi
nghe xong, nên lượt sau "điếc". Thêm nữa, tiếng chuông (`unlockBell` trong `src/reading/bell.ts`) đặt
`navigator.audioSession.type = 'playback'`, kiểu này iPhone không thu micro.

Sửa:

- `src/ui/speech.ts`, chỉ trên iPhone, iPad: trước mỗi lượt nghe máy đọc to câu hỏi ("Bác nói năm sinh của bác.", lời
  `prompt` của `SpeechWording`), đọc xong 0,4 giây mới mở micro. Nghe xong không cắt mà để lượt đó tự tắt (quá 5 giây
  mới cắt); lượt mới chờ lượt cũ tắt hẳn. Bác bấm "Bỏ qua" lúc micro đang mở mà chưa ra chữ thì điều kế nghe tiếp bằng
  chính lượt đó (không đọc lại, không mở lượt mới). Micro tắt mà chưa nghe được gì thì hỏi lại một lần.
- Mọi máy: trước khi nghe trả `audioSession` về `'auto'` và tạm dừng bài đang phát, cho micro khỏi nghe lẫn tiếng kinh
  (không tự phát lại).
- Bảng người tụng, người khấn, "Nói lần lượt từng điều": bác bấm micro một lần. Nói xong điều nào máy ghi luôn, hiện ở
  khung "Đã ghi" và tự hỏi điều kế; hết ba điều thì hiện "Đã ghi xong" với nút "Xong". Năm sinh không đọc ra số thì dừng
  lại cho bác xem, sửa như trước. Lúc máy đang đọc câu hỏi (iPhone) có hình loa và chữ "Máy đang hỏi… bác nghe hết câu
  rồi nói"; lúc nghe có nút "Bỏ qua" (bước cuối là "Xong") và "Dừng nghe". Chạm một dòng để sửa một điều thì vẫn như cũ:
  nói xong hiện chữ để xem lại. Bản Android (`PrayerFieldSheet.kt`) làm giống vậy từ 2026-12-19. Cùng ngày, bản web
  đổi theo Android một chỗ: lần đầu hỏi hết các điều; chạm một ô để nói lại thì nói xong chỉ hỏi tiếp những điều sau
  còn trống (trước đó chạm ô Họ tên thì hỏi lại cả năm sinh, nơi ở).
- Chẩn đoán: mở trang với `?chandoan=giong` (giữ tới khi đóng thẻ) thì bảng nói hiện nhật ký nghe ở dưới: máy, trình
  duyệt, kiểu âm thanh, số giọng đọc tiếng Việt, từng lượt nghe (mở, có tiếng, chữ, lỗi, tự tắt, cắt).

Đã thử trên bản build bằng bộ nghe giả (trình duyệt trong app không có micro thật), khổ điện thoại 375 px:

- Giả lỗi của iPhone (lượt sau "điếc" nếu lượt trước bị cắt, hay không có câu đọc ngay trước): bản đang chạy trên trang
  thật nghe được họ tên, sang năm sinh thì lượt nghe "điếc", đứng mãi ở "Đang nghe…", đúng như người dùng gặp. Bản mới
  đọc câu hỏi trước mỗi lượt, không cắt lượt nào, nghe đủ ba điều. Năm sinh lượt đầu im lặng thì hỏi lại rồi nhận được;
  bấm "Bỏ qua" ở năm sinh thì nơi ở nghe tiếp bằng lượt đang mở.
- Kiểu Android: tự sang điều kế, không đọc câu hỏi; micro tự tắt giữa chừng thì tự mở lại. "Dừng nghe" trở lại như
  trước khi bấm. Năm sinh nói "hôm qua trời mưa" thì dừng lại báo "Chưa nghe ra năm sinh…". Xong thì "Đã ghi xong";
  chạm ô "Năm sinh" nói lại thì xong trở về "Đã ghi xong", không hỏi lại nơi ở đã có. Chạm một dòng thì vẫn xem lại
  trước khi lưu; ô tìm kiếm vẫn nghe được.

Còn lại (cần điện thoại thật):

- [ ] iPhone (Safari, iOS 27): mở trang hai lần cho có bản mới, "Nói lần lượt từng điều", nói đủ ba điều. Không được thì
  mở trang với `?chandoan=giong`, thử lại, chụp nhật ký.
- [ ] iPhone: lần đầu Safari xin phép micro và nhận dạng giọng nói có hiện không, giờ `start()` chạy sau câu đọc chứ
  không ngay lúc chạm.
- [ ] iPhone: có giọng đọc tiếng Việt không (nhật ký ghi "giọng Việt=…"); không có thì máy đọc bằng giọng mặc định.
- [ ] iPhone, mở từ biểu tượng trên màn hình chính: [WebKit bug 225298](https://bugs.webkit.org/show_bug.cgi?id=225298)
  (2021) ghi chỗ đó không có nhận giọng nói; xem còn không.
- [ ] Chrome trên Android (POCO): như trên.

## Nói để điền chữ trên iPhone (đợt 3): không cắt lượt nghe chưa ra chữ

Người dùng thử trên iPhone (Safari, bản ngày 19/12/2026 07:59): bấm micro thì đứng ở "Đang nghe…", nói gì cũng không ra
chữ, kể cả họ tên. Đọc lại [WebKit bug 321436](https://bugs.webkit.org/show_bug.cgi?id=321436) (vẫn chưa sửa, bình luận
cuối 2026-12-03): cách làm được chỉ chạy khi không bao giờ cắt ngang lượt nghe, và chỉ cần cắt một lần là mọi lượt sau
đều "điếc" cho tới khi tắt hẳn Safari (tải lại trang không hết). Bản trước vẫn cắt khi lượt nghe chưa ra chữ: 10 giây
bác chưa nói (hay nói lúc máy còn đang đọc câu hỏi, micro chưa mở), bấm "Dừng nghe", "Bỏ qua", đóng bảng. Các bản cũ hơn
(đợt 1) thì cắt sau mỗi lượt, nên Safari nào đã thử bản cũ mà chưa tắt hẳn thì vẫn "điếc".

Đổi trong `src/ui/speech.ts`, chỉ trên iPhone, iPad (Chrome trên Android giữ như cũ):

- Lượt chưa ra chữ thì không cắt, không mở lượt khác (mở lượt mới khi lượt cũ còn mở thì Safari tự cắt lượt cũ): để
  nó mở; lần nghe sau (bấm "Nói lại", điều kế, ô tìm kiếm) nghe tiếp bằng chính lượt đó, không đọc lại câu hỏi.
- Micro mở 20 giây không ra chữ thì báo: "Máy chưa nghe được tiếng bác. Bác bấm “Nói lại” rồi nói họ tên. Vẫn không được
  thì bác vuốt tắt hẳn Safari rồi mở lại trang này, hoặc gõ chữ: bàn phím iPhone có nút micro để nói." (nói bằng micro
  trên bàn phím là của iPhone, không dính lỗi này).
- Lượt đã ra chữ thì như trước: để tự tắt, quá 5 giây mới cắt. Chờ lượt cũ tự tắt quá 10 giây thì báo như trên, không
  đứng mãi ở "Máy đang hỏi…".
- Vì không cắt, chấm cam báo micro của iPhone có thể còn sáng một lúc sau khi đóng bảng; chữ nghe được lúc đó bị bỏ.

Đã thử trên bản build bằng bộ nghe giả kiểu iPhone (giả cả lượt "điếc": micro mở mà không ra chữ, không tắt), khổ
điện thoại 375 px: nói lần lượt đủ ba điều, mỗi điều đọc câu hỏi trước, không cắt lượt nào; Safari tự tắt lượt im lặng
thì hỏi lại một lần rồi nhận được; lượt năm sinh "điếc" thì 20 giây sau hiện lời báo trên, không cắt, bấm "Nói lại" thì
nghe tiếp bằng chính lượt đó rồi sang nơi ở; bấm "Dừng nghe" lúc chưa nói thì không cắt, bấm micro lại thì nghe tiếp
bằng lượt đó. Kiểu Chrome trên Android vẫn như cũ (lượt 10 giây không ra chữ thì cắt, mở lượt khác).

Còn lại (cần iPhone thật):

- [x] Vuốt tắt hẳn Safari trước (cho hết "điếc" từ các lần thử trước), mở trang với `?chandoan=giong`, đừng mở bài kinh
  nào, vào Cài đặt → Người tụng, người khấn → "Nói lần lượt từng điều", nói đủ ba điều. Người dùng thử trên iPhone
  ngày 2026-12-19 (bản 08:20): nói được.
- [ ] Nghe bài kinh trước rồi mới nói (bug 321436 ghi phát, dừng `<audio>` cũng làm "điếc"): xem còn nói được không.

(Cách làm ở đợt 3 đã thay bằng đợt 4 ngay dưới đây.)

## Nói để điền chữ trên iPhone (đợt 4): một lượt micro cho mọi điều

Người dùng báo (24/12/2026, mở từ biểu tượng trên màn hình chính iPhone): họ tên nghe được, còn năm sinh, nơi ở, pháp danh,
thầy chủ lễ thì đứng mãi ở "Đang nghe…", nói gì cũng không ra chữ.

Nguyên nhân, nay đã rõ vì WebKit đã tìm ra và sửa ([WebKit bug 326069](https://bugs.webkit.org/show_bug.cgi?id=326069),
[PR 84786](https://github.com/WebKit/WebKit/pull/84786); cùng một lỗi với
[bug 321436](https://bugs.webkit.org/show_bug.cgi?id=321436)): từ iOS 27, một lượt nghe tắt đi mà trang không còn gì giữ âm
thanh thì iPhone tắt bộ thu, nhưng Safari vẫn tưởng bộ thu đang chạy. Lượt sau báo đã mở, chấm cam sáng, mà chỉ thu được im
lặng. Các bản iOS đã phát hành tới 24/12/2026 chưa có bản sửa đó. Bản web trước mở mỗi điều một lượt micro, nên chỉ điều đầu
nghe được; lượt đã "điếc" thì lại để mở và dùng lại mãi (đợt 3). Câu máy đọc trước mỗi lượt cũng không cứu được, mà còn làm
lượt đang mở tắt theo.

Đổi (`src/ui/speechIphone.ts`; Chrome trên Android vẫn như cũ, ở `src/ui/speech.ts`; phần chung ở `src/ui/speechShared.ts`):

- **Một lượt micro cho mọi điều** (`continuous = true`): nghe xong họ tên thì micro để nguyên, năm sinh, nơi ở nghe tiếp bằng
  chính lượt đó, mỗi điều chỉ lấy chữ nói sau khi hỏi (`Mark`). Đóng bảng, bấm "Dừng nghe" thì 30 giây sau mới tắt, phòng khi
  bác nói tiếp pháp danh, thầy chủ lễ. Vì thế chấm cam của iPhone còn sáng một lúc; chữ nghe được lúc đó bị bỏ.
- **Giữ âm thanh của trang**: từ lúc bấm micro tới 8 giây sau khi micro tắt, trang phát lặp một đoạn im lặng
  (`holdAudio`, `AudioContext`). Còn nó thì iPhone không tắt bộ thu, lượt sau không "điếc".
- **Tự chữa khi vẫn "điếc"** (bị từ trước, hay do trang khác): 10 giây không ra chữ thì nhắc "Máy chưa nghe thấy gì…" và hiện
  nút "Nói bằng micro của bàn phím"; 21 giây thì tắt, chờ 5 giây, mở lại một lần (iPhone chỉ dựng lại bộ thu khi lượt "điếc"
  đã mở hơn 20 giây). Mở lại vẫn không ra chữ thì báo, có nút "Nói lại" và nút micro của bàn phím.
- **"Nói bằng micro của bàn phím"**: mở ô chữ và bàn phím, bác bấm hình micro ở góc dưới bàn phím rồi nói. Micro này của iPhone,
  không dính lỗi trên. Năm sinh nói bằng chữ cũng được ("một chín năm mươi").
- **Không đọc câu hỏi bằng giọng máy nữa**: lúc micro đang mở thì hiện vòng xoay "Đang mở micro, bác chờ một chút…".
- Micro tắt trước khi trang phát tiếng (mở bài kinh, tiếng chuông), khi rời trang, sang màn khác, hay bấm gõ chữ: micro còn mở
  thì iPhone phát tiếng rất nhỏ.
- Mọi máy: đọc năm sinh hiểu thêm kiểu nói hai nửa, "một chín năm mươi", "mười chín bốn mươi hai", "hai không mười lăm"
  (`src/domain/birthYear.ts`; trước đây chỉ hiểu "một chín năm lăm", "một nghìn chín trăm năm mươi"). Mới nói "một chín" thì
  chưa đủ, không lưu nhầm thành 1919.
- Nhật ký nghe bật được từ biểu tượng trên màn hình chính (không có thanh địa chỉ để thêm `?chandoan=giong`): chạm năm lần liền
  vào dòng "Phiên bản web" cuối tab Cài đặt. Cuối bảng nói có nút "Chép nhật ký" để dán gửi.

Đã thử trên bản build bằng bộ nghe giả bắt chước đúng lỗi của iOS 27 (lượt tắt mà không có `AudioContext` đang chạy thì các
lượt sau "điếc"; lượt "điếc" mở hơn 20 giây rồi tắt thì 4 giây sau mới khỏi):

- Bản đang chạy trên trang thật: họ tên nghe được, sang năm sinh thì đứng ở "Đang nghe…", đúng như ảnh người dùng gửi.
- Bản mới: họ tên, năm sinh, nơi ở bằng một lượt micro; pháp danh, thầy chủ lễ mở từ Cài đặt (nghe tiếp lượt cũ, và mở lượt mới
  sau khi lượt cũ đã tắt) đều nghe được. Câu nói lúc chưa hỏi thì bỏ.
- 20 kịch bản: Safari chốt từng câu, không bao giờ chốt, một đoạn dài dần, chữ thay sau mỗi lần ngừng, câu sau gồm cả câu
  trước, chốt lặp hai lần, chốt trễ 4 giây, chốt thì đổi chữ thành số; nói ngập ngừng; "Bỏ qua"; "Dừng nghe" rồi nói tiếp; năm
  sinh nói sai; lượt nghe tự tắt; chưa cho phép micro; mất mạng; ẩn trang; "điếc" lúc mở (chừng 27 giây sau nghe lại được), "điếc"
  mãi (báo sau 48 giây).
- Tự chạy, tiếng chuông: micro tắt trước, chuông kêu, nói lại vẫn nghe được. Ô tìm kiếm nghe được, đóng bảng thì micro tắt.
- Kiểu Chrome trên Android: 9 kịch bản như trên, vẫn mỗi điều một lượt.
- 32 cách nói năm sinh.
- Bảng nói ở 7 khổ, cỡ chữ (320 tới 1440 px, chữ vừa tới to nhất, sáng và tối), mọi trạng thái (chưa nói, đang mở micro, đang
  nghe, chưa nghe thấy gì, báo lỗi, nói bằng micro bàn phím, xem lại): không tràn chữ, nút đủ to, axe không có lỗi mới.

Còn lại (cần iPhone thật):

- [x] Nói đủ năm điều (họ tên, năm sinh, nơi ở, pháp danh, thầy chủ lễ): người dùng thử trên iPhone, báo đã nhận được
  (24/12/2026). Sau này hỏng lại thì bật nhật ký (chạm năm lần vào dòng "Phiên bản web"), thử lại, "Chép nhật ký" gửi lại.
- [ ] iOS có bản sửa bug 326069 rồi thì thử lại: một lượt micro vẫn dùng được, chỉ phần giữ âm thanh, tự chữa là thừa.

(Cách tắt micro, giữ âm thanh ở đợt 4 đã đổi ở đợt 5 ngay dưới đây.)

## Nói để điền chữ trên iPhone (đợt 5): tìm bằng giọng nói

Người dùng báo (25/12/2026, iPhone): bấm micro ở tab Tìm kiếm rồi nói mà không ra chữ, giống bảng người tụng, người khấn hôm
trước.

Có hai nguyên nhân. Một là lỗi của trang, máy nào cũng gặp: vừa sang tab Tìm kiếm mà bấm micro liền, thì hiệu ứng "bảng đang
đóng thì thôi nghe" của lần vẽ đầu chạy trễ, tắt mất lượt nghe vừa mở; bảng vẫn hiện "Đang mở micro…" mãi. Hai là lỗi iOS ở
đợt 4: ô tìm kiếm khi đó tắt micro ngay sau khi nghe xong (vì bác thường mở bài nghe liền). Đọc lại mã nguồn WebKit của các
bản đã phát hành thì rõ hơn đợt 4:

- Micro tắt rồi Safari vẫn để bộ thu chạy. Trang không còn giữ âm thanh thì iPhone dừng bộ thu đó, Safari không biết.
- Safari dò bộ thu 20 giây một lần, đếm lại mỗi khi micro mở hay tắt; hai lần liền không thấy tiếng mới bỏ nó. Riêng micro mở
  được hơn 20 giây rồi mới tắt thì nó dò 2 giây một lần.
- Tìm bằng giọng nói chỉ mở micro vài giây, nên sau đó "điếc" chừng 40 giây: tìm lại, hay sang Cài đặt nói, đều mở được mà
  không nghe thấy gì. Tải lại trang cũng không hết.

Đổi (`src/ui/speechIphone.ts`, đầu tệp ghi rõ cách làm):

- Bảng tìm chỉ thôi nghe khi bảng thật sự đóng (`SearchScreen.tsx`, làm ở phần dọn dẹp của hiệu ứng). Chạm micro hai lần liền
  thì lần sau không đóng mất bảng vừa mở nữa (`Sheet.tsx`, bảng nào cũng vậy).
- **Ô tìm kiếm dùng chung lượt micro với bảng người khấn**: tìm xong để micro mở 30 giây, tìm lại hay sang Cài đặt nói thì nghe
  tiếp bằng chính lượt đó. Tới lúc tắt thì Safari dò 2 giây một lần, vài giây sau là có bộ thu mới, nên không phải giữ âm thanh
  lâu như đợt 4. Chấm cam của iPhone vì thế còn sáng tới 30 giây sau khi tìm.
- **Trang nhớ bộ thu đang tốt hay hỏng** (`CaptureUnit`, giữ cả khi tải lại trang). Bấm micro lúc nó còn hỏng (vừa mở bài kinh,
  vừa rời trang quay lại) thì trang chờ nó khỏi rồi mới mời nói: "Micro đang mở lại, bác chờ chừng nửa phút, hay bấm nút dưới
  đây để nói ngay."
- **Bảng tìm có "Nói bằng micro của bàn phím"** như bảng người khấn, hiện khi phải chờ lâu, khi 10 giây chưa nghe thấy gì, hay
  khi báo lỗi. Bấm vào là có ô chữ và bàn phím ngay trong bảng, nói xong bấm "Tìm".
- **Tiếng kinh to như thường sau khi nói**: sắp phát bài, video hay tiếng chuông thì tắt micro, thôi giữ âm thanh và đặt
  `navigator.audioSession.type = 'playback'` (`yieldToSound()`). Trước đây có lúc còn ở kiểu đang thu, tiếng rất nhỏ.
- Chạm lại đúng bài đang dừng ở thanh phát nhỏ (bấm micro là bài tự dừng) thì phát tiếp. Trước đây mở màn đang phát mà không
  ra tiếng (`playTracks.ts`, mọi máy).
- Bảng tìm cuộn được: trước đây điện thoại xoay ngang, chữ to nhất thì mất nút "Nói lại". Nhật ký nghe hiện cả ở bảng tìm.

Đã thử trên bản build bằng iPhone giả (đồng hồ ảo; bộ thu, lịch dò, kiểu âm thanh theo mã nguồn WebKit):

- Bản trước: vừa sang tab Tìm kiếm bấm micro liền thì đứng ở "Đang mở micro…"; tìm lần đầu được; tìm lại sau 12 giây thì lượt đầu "điếc", hơn 30 giây mới ra chữ; sau 20 tới 38 giây thì báo lỗi;
  Cài đặt nói xong 15 giây sang tìm cũng "điếc"; tìm xong mở bài thì tiếng ở kiểu đang thu.
- Bản mới: 42 tình huống đều nghe được, phần lớn chờ dưới 1 giây. Vừa sang tab đã bấm micro; chạm micro hai lần liền. Tìm lại sau 5 tới 400 giây; tìm sáu lần liền; Cài đặt rồi tìm;
  tìm rồi nói đủ năm điều; năm điều cách nhau 40 giây; "Bỏ qua", "Dừng nghe", năm sinh nghe nhầm; đóng bảng giữa chừng; lượt
  nghe tự hết; mất mạng; chưa cho dùng micro; im lặng 12 giây rồi mới nói.
- Chỗ còn phải chờ: vừa mở bài kinh rồi quay lại tìm (chừng 17 tới 22 giây), vừa tải lại trang hay ẩn trang (chừng 29 giây). Lúc
  đó có lời báo và nút nói bằng bàn phím. "Điếc" mãi thì 53 giây báo lỗi.
- Giả iPhone đã sửa lỗi: vẫn nghe được. Giả đoạn im lặng không giữ được bộ thu: vẫn nghe được, trừ khi lượt nghe tự hết
  giữa chừng. Kiểu Chrome trên Android: 15 tình huống đạt.
- Bảng tìm, bảng người khấn ở mọi trạng thái, 320 tới 740 px, dọc và ngang, chữ vừa và to nhất, sáng và tối: nút nào cũng bấm
  được, axe không báo lỗi.

Trên iPhone thật:

- [x] Bấm micro ở tab Tìm kiếm rồi nói: người dùng thử tối 25/12/2026, báo đã nhận được.
- [ ] Tìm bằng giọng nói hai lần cách nhau chừng 15 giây, rồi lần nữa sau một phút.
- [ ] Nói ở Cài đặt rồi sang tìm; tìm rồi sang Cài đặt nói.
- [ ] Tìm xong mở bài kinh, bật "Tự chạy" có chuông: tiếng có to như thường không. Quay lại tìm nữa có được không.

## Video tự phát khi mở (chủ đề gồm video, playlist YouTube)

Người dùng báo: mở chủ đề gồm video hay playlist YouTube thì phải bấm ▶ mới phát. Code vẫn gọi tự phát, nhưng trình
duyệt trên điện thoại chặn khung YouTube tự phát có tiếng: Safari trên iPhone chặn với khung xem chưa được chạm lần nào,
Chrome chặn khi trang chưa được bấm lần nào (mở thẳng từ đường dẫn gửi qua Zalo, Facebook).

Lần đầu sửa (9318b76): bị chặn thì phát không tiếng, dưới khung video có nút vàng "Bấm vào đây để bật tiếng". Người dùng
không muốn vậy: "không chặn nút bật tiếng, auto có tiếng luôn". Nay sửa lại, trong `src/ui/components/YouTubeEmbed.tsx`:

- Không bao giờ phát không tiếng, không còn nút bật tiếng. Trước khi phát luôn bật tiếng (YouTube nhớ trạng thái tắt
  tiếng, kể cả từ lần sửa trước).
- Cả trang dùng chung một trình phát YouTube (`VideoHost`, đầu `<main class="screens">` trong `ScreenStack.tsx`), đặt
  đè lên khung giữ chỗ `.video-player` của màn video đang mở; rời màn video thì ẩn và tạm dừng, một lúc không mở video
  nào thì bỏ cho nhẹ máy (iPhone 30 phút; trình duyệt khác 2 phút, từ 26/12/2026). Lý do: Safari trên iPhone cho khung
  xem đã được chạm ▶ một lần tự phát có tiếng các video sau (video kế, chủ đề khác, playlist khác); trước đây mỗi màn tạo
  khung xem mới nên lần nào cũng bị chặn.
- Mở màn video, bấm một video trong danh sách: trình phát nhận lệnh ngay trong lúc bác chạm (layout effect,
  `control.load`, `control.playAt`), không đợi vẽ xong, để trình duyệt thấy video phát do bác chạm.
- Vẫn bị chặn (iPhone khi trình phát chưa kịp dựng sẵn, xem mục sau; Chrome khi mở thẳng đường dẫn, chưa bấm gì): video
  đứng ở nút ▶ của YouTube, dưới khung hiện lời nhắc "Bác chạm vào nút ▶ ở giữa khung video để xem có tiếng nhé." Chạm
  chỗ trống nào trong màn video (cả lời nhắc) cũng thử phát có tiếng; chạm dòng video, nút thì để nút đó làm việc của
  nó.
- Quay lại một màn video đã xem (màn video khác từng che) thì để sẵn đúng video, đúng giây đang xem, không tự phát lại.
- Bàn phím, trình đọc màn hình: khung xem đứng trước các màn trong `<main>`, nên phím Tab tới video ngay trước nút quay
  lại, trước danh sách video.

Đã thử trên bản build (khổ 375×812 và 1024×700). Trình duyệt trong app không chặn tự phát:

- Chạm chủ đề "Kinh Từ Bi Sám Hối" ở Trang chủ: tự phát có tiếng, khung xem nằm đúng khung video. Quay lại: ẩn, tạm dừng.
  Mở "Sám Hương Linh", rồi "Kinh Từ Tâm": vẫn đúng một khung xem cũ, video mới tự phát có tiếng; tắt tiếng sẵn trước
  khi mở thì vẫn phát có tiếng.
- Playlist kênh "Kinh Nhật Tụng": tự phát có tiếng, hiện 40 video; bấm video thứ ba thì phát video đó.
- Chủ đề nhiều video ("Khai thị, thuyết giảng"): bấm video thứ tư thì phát video đó; tua tới cuối thì video kế tự phát có
  tiếng. Khổ 1024×700: khung xem khớp khung video, bo góc 16 px.
- Giả lúc bị chặn (dừng, tắt tiếng rồi gửi sự kiện `onAutoplayBlocked` giả từ khung xem): hiện lời nhắc; chạm lời nhắc thì
  phát có tiếng, lời nhắc mất.
- Phím Tab: khung xem → Quay lại → các video. axe không báo lỗi (màn video, có lời nhắc, Trang chủ).

Còn lại (cần điện thoại thật):

- [ ] iPhone (Safari): quay lại, mở chủ đề khác: video tự phát có tiếng, không phải chạm nữa. Hết video thì video kế tự
  phát có tiếng.
- [ ] Chrome trên Android: chạm chủ đề để mở thì tự phát có tiếng; mở thẳng đường dẫn `#/video/<mã>` thì hiện lời nhắc,
  chạm vào màn video thì phát có tiếng.

## Chạm thẻ "Chủ đề" là phát luôn

Người dùng nhờ (25/12/2026): bấm vào các phần trong "Chủ đề" ở Trang chủ thì tự chạy, không phải bấm thêm lần nữa. Trước
đó có hai chỗ phải bấm thêm: Kinh Địa Tạng chỉ mở danh sách bài, còn phải bấm "Phát tất cả"; và trên iPhone, video đầu
tiên phải chạm ▶.

- **Kinh Địa Tạng** (`playCategory` trong `src/app/actions.ts`): mở danh sách bài và phát ngay ở thanh phát nhỏ. Bài của
  chủ đề đang ở thanh phát nhỏ thì phát tiếp bài đó; không có thì phát bài nghe dở gần nhất, đúng chỗ dở; chưa nghe dở
  bài nào, hay đã nghe hết cả sáu phần, thì phát từ bài đầu.
- **Video trên iPhone** (`PREPARE_AT_HOME` trong `src/ui/components/YouTubeEmbed.tsx`): Trang chủ hiện ra 1 giây thì
  dựng sẵn trình phát của YouTube, chưa nạp video nào. Safari chỉ cho khung YouTube tự phát có tiếng khi lệnh phát tới
  khung trong vòng 1 giây từ lúc bác chạm (`processPostMessage` trong
  [mã nguồn WebKit](https://github.com/WebKit/WebKit/blob/main/Source/WebCore/page/LocalDOMWindow.cpp)). Trước đây chạm
  rồi mới dựng trình phát, lệnh phát tới sau 1,1 tới 1,4 giây nên bị chặn.
- Đổi lại, trên iPhone trang tải sẵn chừng 1,2 MB của YouTube ở lần đầu mở Trang chủ (các lần sau phần lớn đã có trong
  máy). Không đợi cuộn tới gần hàng thẻ mới dựng: lần đầu dựng mất chừng 4 giây, mà vuốt một hai cái đã tới nơi. Trình
  duyệt khác không cần nên không dựng sẵn.
- Chạm quá sớm, hay mạng quá chậm, trình phát chưa dựng xong: vẫn hiện lời nhắc chạm ▶ như trước.
- Các thẻ "Nghe audio" ở trang chuyên đề, tiểu sử vẫn chỉ mở danh sách bài.

Đã thử trên bản build:

- Chrome, để nguyên cách chặn tự phát của trình duyệt: cả năm chủ đề chạm một lần là phát có tiếng. Kinh Địa Tạng: nghe
  lần đầu, đang nghe dở, tạm dừng sau vài giây, mở lại trang, đã nghe hết, đang nghe bài khác, đang nghe mà chạm lại
  (không ngắt quãng), mất mạng rồi có mạng lại, bàn phím.
- WebKit (bộ máy của Safari) giả iPhone: lệnh phát tới khung YouTube sau chừng 10 tới 40 mili giây; mọi lệnh nạp, phát
  video đều còn trong cú chạm, kể cả khi YouTube trả lời chậm 3 giây. Bản WebKit này không chặn tiếng như iPhone thật,
  nên còn phải thử trên máy thật.

- [ ] iPhone: mở Trang chủ, kéo xuống "Chủ đề", chạm một chủ đề video: tự phát có tiếng, không phải chạm ▶.

## Hàng "Chủ đề" tự chạy, chủ đề đang tới lượt to hơn

Người dùng nhờ (26/12/2026). Bên Android hàng này đứng yên.

- **Mỗi 5 giây sang một chủ đề**, lần lượt từ trái sang phải, hết hàng thì về lại chủ đề đầu. Chủ đề đang tới lượt to gấp
  chừng 1,2 lần các chủ đề còn lại và nằm trọn trong màn hình. Chiều cao hàng không đổi, phần dưới trang đứng yên.
- **Chạm thẻ nào, to hay nhỏ, cũng mở ngay chủ đề đó** và phát luôn như trước. Chạm đúng lúc hàng vừa chạy (trong 0,45
  giây) thì mở thẻ nằm dưới ngón tay lúc chưa chạy, kẻo bác nhắm thẻ này lại ra thẻ kia.
- **Đứng yên khi bác đang dùng:** chạm hay vuốt hàng này thì nghỉ 10 giây rồi mới chạy tiếp từ chủ đề đang to; vuốt tới
  đâu thì chủ đề ở đó to lên. Đang chỉ chuột vào hàng, hay đi phím Tab tới thẻ nào, thì thẻ đó to lên và hàng không chạy.
- **Chỉ chạy khi bác đang nhìn thấy:** khuất màn hình, có bảng che lên, chuyển sang trang khác thì dừng, đỡ tốn pin. Máy
  đặt "giảm chuyển động" thì không tự chạy.

Cách làm: `src/ui/components/TopicRow.tsx`. Thẻ nào cũng vẽ theo cỡ to rồi thu còn 84% bằng `transform`, lề âm bù phần
thu, nên chữ không xuống dòng lại giữa chừng và bề ngang cả hàng không đổi.

Đã thử:

- Chrome thật trên máy tính, giả điện thoại: thứ tự 1, 2, 3, 4, 5 rồi về 1, cách nhau chừng 5 giây; vuốt ngang, vuốt dọc
  qua hàng (trang vẫn cuộn), chạm thẻ nhỏ, chạm giữa lúc đang chạy; chuột, phím Tab, máy đặt giảm chuyển động; khuất màn
  hình, bảng che lên, trang ẩn.
- Để nguyên cách chặn tự phát của trình duyệt: chạm chủ đề video nào cũng phát có tiếng như trước.
- 320 tới 1440 px và điện thoại xoay ngang, bốn cỡ chữ, nền tối và nền sáng: không tràn, thẻ cao bằng nhau, chữ từ 14 px.
  axe-core không báo lỗi.

- [ ] iPhone và Android: mở Trang chủ, kéo tới "Chủ đề" rồi để yên, xem hàng có chạy êm không; vuốt thử, rồi chạm một thẻ
  nhỏ xem có mở đúng chủ đề và phát có tiếng không.

## Danh sách video của playlist kênh lúc hiện lúc không

Người dùng báo (19/12): ở "Pháp Quang - Sen Hồng", danh sách video lúc tải được, lúc không, dù Wi-Fi vẫn khoẻ; danh sách
bài pháp của các Đức Pháp chủ cũng vậy.

Nguyên nhân (thử trên trang thật và bản build):

- Từ lần dùng chung một trình phát (77e4532), mở playlist kế tiếp thì trang nạp playlist mới vào khung xem đang có
  (`loadPlaylist` theo mã playlist). YouTube làm sai việc này: phát và báo danh sách video của lần nạp trước, dù báo mã
  playlist mới. Mở "Kinh Nhật Tụng" rồi "Tứ Diệu Đế" thì "Tứ Diệu Đế" hiện 40 video của "Kinh Nhật Tụng"; mở tiếp "Nhân
  Quả" thì hiện 15 video của "Tứ Diệu Đế". Trình phát mới dựng kèm playlist thì luôn đúng.
- Trước đó nữa: 10 giây mà trình phát chưa cho biết danh sách (mạng chậm lúc đầu) thì trang ghi "Playlist này chưa có
  video." và không hỏi lại.
- Hỏi tên từng video (oEmbed) không được thì không hỏi lại: dòng chỉ ghi "Video thứ 3".

Đã sửa (`src/ui/components/YouTubeEmbed.tsx`, `src/ui/screens/VideoScreen.tsx`):

- Lấy danh sách video của playlist bằng một trình phát ẩn dựng mới kèm playlist ấy (nằm dưới khung xem, không thấy,
  không chạm được, phím Tab không tới); có danh sách (chừng nửa giây) là bỏ. Trình phát chung nạp danh sách mã video
  (`loadPlaylist(['…', '…'])`), không nạp theo mã playlist, nên luôn đúng; vẫn là khung xem cũ nên trên iPhone đã chạm ▶
  một lần thì các playlist sau vẫn tự phát có tiếng. Danh sách đã lấy giữ 6 tiếng: mở lại playlist thì hiện ngay.
- Trong lúc lấy: khung video có vòng xoay, cuối danh sách ghi "Đang tải danh sách video…" có vòng xoay. Quá 15 giây chưa
  có thì ghi "Chưa tải được danh sách video. Bác bấm "Thử lại" nhé." kèm nút "Thử lại" (vẫn chờ tiếp, danh sách về muộn
  vẫn hiện); bấm thì lấy lại bằng trình phát ẩn mới, chỗ đang chọn chuyển về tên playlist. Mất mạng rồi có mạng lại thì
  tự lấy lại. Bỏ dòng "Playlist này chưa có video."
- Hỏi tên video không được thì hỏi lại hai lần nữa, sau 3 giây rồi 6 giây.

Đã thử trên bản build (khổ 375×812, 1024×700):

- Mở lần lượt "Kinh Nhật Tụng", "Tứ Diệu Đế", "Nhân Quả", lại "Kinh Nhật Tụng", rồi một playlist của Đức Pháp chủ Thích
  Trí Quảng: lần nào cũng đúng danh sách (40, 15, 50, 40, 73 video, đúng video đầu như trình phát mới dựng), video đầu tự
  phát có tiếng, vẫn một khung xem. Danh sách hiện sau chừng nửa giây; mở lại playlist đã mở thì hiện ngay.
- Bấm video thứ ba, mở playlist khác đè lên rồi quay lại: để sẵn đúng video thứ ba, đúng giây đang xem. Hết video thì
  tự sang video kế, có tiếng, dòng "đang phát" chuyển theo.
- Chủ đề nhiều video ("Khai thị, thuyết giảng") xen với playlist kênh: vẫn như cũ, quay lại thì để sẵn đúng chỗ.
- Giả trình phát ẩn không trả danh sách: 15 giây thì hiện nút "Thử lại"; bấm (cả bằng phím Enter) thì danh sách hiện, chỗ
  đang chọn ở tên playlist.
- Giả hỏi tên video hỏng: các dòng ghi "Video thứ …", 3 giây sau có tên.
- Phím Tab: khung xem → Quay lại → Mở trên YouTube → các video. axe không báo lỗi (đang tải, nút "Thử lại", có danh
  sách).

Còn lại (cần điện thoại thật):

- [ ] Android, iPhone: mở liên tiếp vài playlist của "Pháp Quang - Sen Hồng" và của các Đức Pháp chủ, xem danh sách hiện
  đúng, không phải chờ.
- [ ] iPhone: đã chạm ▶ ở playlist đầu thì playlist sau tự phát có tiếng.

## Lời chào ở Trang chủ chữ to hơn

Người dùng báo (19/12) chữ phần ngày, lời chào ("Chào buổi tối") và câu "Nghe kinh mỗi ngày, tâm thêm an lạc" bé quá.
Nay ở cỡ chữ "Vừa": ngày 14 → 18 px, lời chào 28 → 36 px, câu nhắc 14 → 18 px (`HomeScreen.tsx`, `Home.css`). Chọn
chữ to hơn thì to theo, nhưng chỉ tới mức mỗi phần vẫn vừa một dòng và không đè lên tượng Phật: ngày, câu nhắc tối đa
20 px, lời chào tối đa 42 px; màn hình hẹp (320 px) thì nhỏ lại cho vừa, vẫn to hơn trước. Khung ảnh cao thêm theo cỡ chữ.

Đã thử ở khổ 320, 375, 412 và 1024 px, cỡ chữ từ "Nhỏ" tới to nhất: mỗi phần một dòng (cả "Chào buổi chiều", lời chào
dài nhất; chữ Georgia trên iPhone rộng hơn, đã chừa chỗ), chữ nằm trên vầng sáng, không đè lên tượng. axe không báo lỗi.

## Nút ▶ lệch trong thẻ "Tụng tiếp chỗ đang dở"

Ảnh chụp của người dùng (19/12): ở thẻ "Tụng tiếp chỗ đang dở" (và "Nghe tiếp chỗ đang dở") trên Trang chủ, nút ▶ lệch
lên góc trên bên trái của vòng tròn tiến độ. Nguyên nhân: luật `.progress-play svg { position: absolute; inset: 0 }`
(`Home.css`) áp cho mọi svg trong ô, cả nút ▶ (cũng là svg). Chrome mới tình cờ vẫn căn giữa được (căn phần tử
`absolute` theo `align-items` của ô), Safari hay trình duyệt cũ hơn thì đặt nút ▶ ở góc trên bên trái. Nay chỉ vòng tròn
(`.progress-play__ring`) nằm đè kín ô, nút ▶ căn giữa theo flex như mọi trình duyệt đều hiểu.

Đã thử trên bản build: tâm nút ▶ trùng tâm vòng tròn ở cỡ chữ "Vừa" và to nhất, vòng tròn nằm giữa hàng; gắn lại luật cũ
kiểu trình duyệt cũ thì nút ▶ lệch lên như ảnh. Phím Tab tới thẻ, có viền; axe không báo lỗi.

- [ ] iPhone, Android: nút ▶ nằm giữa vòng tròn.

## Thanh điều hướng sát đáy trên iPhone (mở từ biểu tượng trên màn hình chính)

Ảnh chụp iPhone (19/12): mở Nghe Kinh từ biểu tượng trên màn hình chính, thanh điều hướng nổi cách đáy chừng 59 điểm
(bằng chiều cao thanh trạng thái), dưới nó là một dải trống.

Nguyên nhân: lỗi của iPhone với trang thêm vào màn hình chính có thanh trạng thái trong suốt (`black-translucent` cùng
`viewport-fit=cover`). Mở thẳng đứng thì trang, hay các lớp `position: fixed`, thấp hơn màn hình đúng bằng chiều cao
thanh trạng thái. Mỗi bản iOS hỏng một kiểu; Apple chưa sửa (WebKit bug 301994 được mở lại, xác nhận trên iOS 27).

Đã sửa, cả ba cách cùng lúc:

- `theme.css`: mở từ màn hình chính (`display-mode: standalone`) thì gốc trang cao `100vh` thay cho `100%`: iPhone nới
  trang ra hết màn hình (lúc mở, thanh điều hướng có thể dời xuống sau chưa tới một giây). Trong thẻ trình duyệt vẫn
  `100%`: ở đó `100vh` có thể cao hơn phần nhìn thấy.
- `src/app/viewportGap.ts`: chỉ trên iPhone mở từ màn hình chính (`navigator.standalone`). Có bản iOS báo trang đủ cao
  (`innerHeight`) mà lớp fixed dừng sớm: đo chỗ một lớp fixed thật sự dừng, thấp hơn bao nhiêu thì đặt `--vp-gap`, các
  lớp kín màn hình (khung trang, bảng kéo lên, hộp hỏi, màn đang phát, báo lỗi danh mục) kéo dài xuống chừng đó. Đo lại
  khi xoay máy, đổi cỡ, mở lại trang.
- `index.html`: thanh trạng thái `black` (đen, không trong suốt) thay cho `black-translucent`. Các báo cáo trên iOS 26
  cho thấy cách này hết dải trống, nhưng iPhone chỉ đọc dòng này lúc thêm vào màn hình chính: chỉ biểu tượng thêm mới
  (hay xoá đi thêm lại) mới có. Trên đầu trang khi đó là thanh trạng thái đen; giao diện Tối gần như cùng màu nền.

Đã thử trên bản build, trình duyệt khổ điện thoại 375×812 (như Chrome Android): thanh điều hướng vẫn sát đáy, trang
không đổi gì (không phải màn hình chính nên không đo, không có luật `100vh`). Giả lập lệch 59 px (`--vp-gap`): khung
trang dài tới 871 px, thanh điều hướng dời xuống đúng 59 px; đo bằng lớp fixed với `innerHeight` giả lớn hơn 59 px thì
ra đúng 59. Bản build có luật `@media (display-mode: standalone)`.

Còn lại (cần điện thoại thật):

- [ ] iPhone: mở lại Nghe Kinh từ biểu tượng hai lần để nhận bản mới, xem thanh điều hướng đã sát đáy chưa, ở Trang
  chủ, Tìm kiếm, Của tôi, Cài đặt và màn chủ đề.
- [ ] iPhone: nếu vẫn còn dải trống thì xoá biểu tượng, mở trang bằng Safari, thêm lại vào màn hình chính (để có thanh
  trạng thái đen), rồi xem lại.
- [ ] Android (Chrome và biểu tượng trên màn hình chính): thanh điều hướng sát đáy.

Nguồn: [LivingSparks10: dải trống khi mở thẳng đứng, sửa bằng 100vh](https://github.com/LivingSparks10/ios-pwa-status-bar-gap),
[FamilyHub PR #3](https://github.com/AliakseiKondrat/FamilyHub/pull/3) và
[PR #4](https://github.com/AliakseiKondrat/FamilyHub/pull/4) (iOS 26: thanh trạng thái `black`; đo lớp fixed),
[Red Eye Automation: dải chết dưới thanh điều hướng](https://redeyeautomations.com/notes/ios-pwa-dead-band),
[WebKit bug 301994](https://bugs.webkit.org/show_bug.cgi?id=301994),
[WebKit bug 254868](https://bugs.webkit.org/show_bug.cgi?id=254868).

## Câu nhắc giữ sự tôn kính ở Trang chủ

Người dùng nhờ (21/12): đổi câu "Nghe kinh mỗi ngày, tâm thêm an lạc" dưới lời chào thành "Xin hoan hỷ giữ sự tôn kính,
hạn chế chạm tay vào hình tượng Đức Phật.", màu nổi bật, và câu này không được che, cắt ngang hay đè lên hình Đức Phật.
Sau đó người dùng nhờ đổi màu chữ cho cùng màu lời chào, rồi đổi câu thành "Xin hoan hỷ giữ sự tôn kính, tuyệt đối không
chạm tay vào hình tượng Đức Phật.". Bản Android, iOS vẫn là câu cũ.

**Từ 25/12/2026 câu nằm trên một dòng, chạy liên tục từ phải qua trái** (người dùng nhờ):

- Dưới 1000 px dòng chữ chạy từ mép này tới mép kia màn hình; từ 1000 px thì chạy trong phần bên trái vầng hào quang.
  Chữ mờ dần ở hai mép.
- Hai câu giống nhau nối đuôi, cùng dời sang trái đúng bề ngang một câu rồi lặp lại, nên không thấy chỗ nối; trình đọc
  màn hình chỉ đọc một câu. Mỗi vòng 15 giây ở mọi cỡ chữ (chừng 50 px mỗi giây trên điện thoại).
- Máy đặt "Giảm chuyển động" (iPhone), "Xoá ảnh động" (Android) hay tắt hiệu ứng hoạt hình (Windows): câu đứng yên,
  xuống dòng cho đủ chữ, ảnh bìa y như trước 25/12. Các ý và số đo về xuống dòng ở dưới nay chỉ còn đúng cho trường hợp
  này.
- Chữ còn một dòng nên trên điện thoại khung ảnh thấp lại, chừng 405 px ở cỡ chữ "Vừa" (từ 31/12/2026 chừng 397 px,
  vì thu lề trên của chữ).

Đã đo ở 16 khổ từ 320 tới 1920 px, cả năm cỡ chữ: luôn một dòng, chữ cách vầng hào quang ít nhất 13 px (dưới 1000 px, ở
trên) hay 20 px (từ 1000 px, bên trái); hình đầu vòng và cuối vòng giống hệt nhau; trang không cuộn ngang. Chạy đúng cả
trong WebKit (iPhone, iPad). axe không báo lỗi.

Bản xuống dòng (trước 25/12/2026):

- Cùng màu với lời chào "Chào buổi …" (trắng); bản đầu màu vàng như vầng hào quang (`#ffd36b`), người dùng nhờ đổi.
  Chữ đậm, viền tối cho rõ trên ảnh (`HomeScreen.tsx`, `Home.css`).
- Câu dài nên trên điện thoại xuống hai dòng, chia đều. Mục "Lời chào ở Trang chủ chữ to hơn" ở trên viết về câu cũ: nay
  chỉ ngày và lời chào vừa một dòng.
- Dưới 1000 px (điện thoại, máy tính bảng): chữ xuống dòng tới đâu thì khung ảnh cao thêm tới đó, ảnh bám đáy khung nên
  dời xuống theo. Chữ luôn kết thúc trên chỗ vầng hào quang bắt đầu sáng (hàng 370 của ảnh; đỉnh đầu tượng ở khoảng hàng
  420) 12 px. Khung ảnh trên điện thoại cao chừng 430 px thay cho 360 px; phần trên cùng tối như tán cây, mép trên của ảnh
  mờ dần vào đó. Lớp tối mờ sau chữ hết ngay dưới dòng chữ cuối.
- Từ 1000 px: chữ nằm bên trái tượng như cũ; câu nhắc xuống dòng trong phần bên trái vầng hào quang.
- Đổi ảnh thì đo lại hàng vầng hào quang bắt đầu sáng và tỉ lệ ảnh (ghi chú trong `Home.css`).

Đã thử ở khổ 320, 360, 375, 393, 412, 430, 600, 768, 900, 999, 1000, 1024, 1100, 1280 và 1440 px, cỡ chữ từ "Nhỏ" tới
to nhất, nền tối (nền sáng ở 375 px). Đo bằng điểm ảnh: không dòng chữ nào nằm trên vầng hào quang hay tượng; trên điện
thoại vầng hào quang bắt đầu dưới chữ 11–13 px, từ 1000 px vầng hào quang cách chữ về bên phải ít nhất 30 px. axe không
báo lỗi. Sau khi đổi sang màu lời chào chỉ màu chữ khác đi: cỡ, độ đậm và chỗ xuống dòng giữ nguyên.

Đổi sang "tuyệt đối không chạm tay" (dài hơn câu trước): ở 320–430 px câu xuống ba dòng, khung ảnh cao hơn chính ảnh
(ảnh rộng 320 px chỉ cao 440 px). Khi đó `object-fit: cover` phóng ảnh theo bề cao và vầng hào quang lấn lên chữ (320 px,
chữ to nhất: lấn 24 px). Đã sửa: dưới 1000 px ảnh luôn rộng bằng khung, cao đúng tỉ lệ, bám đáy khung; phần khung trên
mép ảnh là nền tối. Đo lại ở 15 khổ trên, cả năm cỡ chữ: chữ luôn kết thúc trên chỗ vầng hào quang bắt đầu sáng; ở
768–999 px dưới dòng chữ chỉ có vài đốm sáng trên thân cây (câu cũ cũng vậy), không phải vầng hào quang.

- [ ] Điện thoại thật (Android, iPhone): câu nhắc nằm trên vầng hào quang, không đè lên tượng.

## Biểu tượng lá bồ đề xanh

Người dùng nhờ (24/12): đổi biểu tượng sang ảnh lá bồ đề xanh gân vàng trong vòng tròn vàng, nền trắng (ảnh gốc
`design/icon-source.webp`, 1254 × 1254 px, ngoài vòng vàng là nền trong). Trước đó, từ 21/12, là ảnh lá bồ đề trên nền
xanh rêu (còn trong lịch sử git). Bản Android, iOS giữ biểu tượng lá vàng cũ.

- `npm run icons` (`scripts/make-icons.mjs`) làm lại cả bảy tệp trong `public/icons`. `icon-192`, `icon-512`,
  `favicon-48`: vòng vàng gần chạm mép, ngoài vòng để trong, nên nằm trên nền tối vẫn là hình tròn viền vàng.
  `apple-touch-icon` (180 px): nền trắng kín ô, iPhone tự bo góc. `maskable-192`, `maskable-512`: nền trắng kín ô, vòng
  vàng nằm gọn trong vùng chắc chắn còn thấy khi Android cắt tròn hay bo góc (đường kính 80%).
- Vòng vàng trong ảnh gốc hơi bầu ngang (rộng 1190, cao 1153 px): giữ như ảnh.
- Địa chỉ biểu tượng trong manifest và `index.html` có dấu `?v=…`, tính từ nội dung các tệp (`npm run icons` ghi vào
  `design/icon-version.json`). Từ Chrome 144, máy đã thêm Nghe Kinh vào màn hình chính chỉ xét biểu tượng khi địa chỉ
  trong manifest đổi ([Chrome](https://developer.chrome.com/blog/improvements-to-web-app-updates)). Lần đổi 21/12 giữ
  nguyên địa chỉ, nên những máy đó có thể chưa hề nhận biểu tượng nền xanh rêu.
- Bốn biểu tượng trong manifest chỉ dùng lúc thêm vào màn hình chính, khi đó trình duyệt tự tải, nên không còn lưu sẵn
  (`includeManifestIcons: false`). Chỉ lưu sẵn `favicon-48` và `icon-192` (thông báo nhắc tụng). Lần đầu mở trang tải
  khoảng 860 KB, trước là 1.080 KB.
- `npm run sync-android` không chép biểu tượng từ Android, để khỏi đè mất biểu tượng này.
- Máy đã thêm Nghe Kinh vào màn hình chính từ trước (không đổi thì biểu tượng cũ vẫn dùng như thường):
  - Android: bác mở Nghe Kinh từ biểu tượng, Chrome hỏi có nhận biểu tượng mới không ("Review … icon updates"), bấm "OK"
    (nút kia là gỡ Nghe Kinh). Chrome đổi khi trang đã đóng, máy đang sạc và có Wi-Fi, thường trong một, hai ngày
    ([web.dev](https://web.dev/articles/manifest-updates)).
  - iPhone không tự đổi: xoá biểu tượng cũ rồi thêm lại bằng Safari. Những gì đã lưu trong biểu tượng cũ có thể mất theo,
    nên trước khi xoá thì Cài đặt → "Gửi bản sao cho chính bác" → "Lưu ra tệp", thêm lại xong thì "Lấy lại từ tệp" và bật
    lại nhắc tụng.
  - Chrome trên máy tính: nút ba chấm trong cửa sổ Nghe Kinh có mục xem lại bản cập nhật ("Review app update").
- Đã thử bằng Chrome 159 trên máy tính với bản build: máy đang giữ bản cũ mở trang là tự ra bản mới và biểu tượng mới;
  manifest không lỗi, bốn biểu tượng tải được, Chrome báo đủ điều kiện thêm vào màn hình chính; mất mạng thì trang, biểu
  tượng trên thẻ trình duyệt và trong thông báo vẫn có.

- [ ] Điện thoại thật: thêm vào màn hình chính trên Android và iPhone, xem biểu tượng mới; máy Android đã thêm từ trước
  thì xem Chrome có hỏi nhận biểu tượng mới không.

## Chặn phóng to

Người dùng nhờ (22/12): chặn phóng to ở bản web. Bác lỡ chụm hai ngón hay chạm hai lần là trang phóng to, lệch đi, khó
thu lại. Muốn chữ to hơn thì đã có cỡ chữ của trang (Cài đặt, thẻ hỏi cỡ chữ ở Trang chủ); ở màn đọc, chụm, mở hai
ngón vẫn đổi cỡ chữ như cũ.

- `index.html`: viewport `minimum-scale=1, maximum-scale=1, user-scalable=no`. Chrome, Samsung Internet, trình duyệt
  trong Zalo, Facebook trên Android làm theo. Safari trên iPhone bỏ qua `user-scalable=no` từ iOS 10, nhưng
  `maximum-scale=1` vẫn giúp khỏi tự phóng to khi chạm vào ô nhập chữ.
- `theme.css`: `touch-action: pan-x pan-y` ở `html`: chạm chỉ để cuộn, chụm hay chạm hai lần không phóng to. Safari hiểu
  từ iOS 13; đây là cách chặn chính trên iPhone.
- `src/app/noZoom.ts`: chặn cử chỉ chụm của Safari (`gesturestart`, `gesturechange`: iPhone, iPad, bàn di chuột trên
  Mac), Ctrl (Mac: ⌘) + lăn chuột (cả chụm trên bàn di chuột ở Chrome, Edge), Ctrl + "+" / "−". Ctrl + 0 vẫn để, cho
  trang đã lỡ phóng to từ trước về cỡ thường.
- Trang không chặn được: phóng to trong trình đơn của trình duyệt, tuỳ chọn trợ năng "phóng to mọi trang" của trình
  duyệt, kính lúp hay phóng to của máy.
- axe-core báo `meta-viewport` (chặn phóng to trái với WCAG 1.4.4): chủ ý, theo ý người dùng.

Đã thử trên trình duyệt máy tính, cả khổ điện thoại giả 375 px:

- Viewport và touch-action đúng.
- Bị chặn: Ctrl + lăn chuột, Ctrl + "=" / "+" / "−" (cả bàn phím số), ⌘ + "=", `gesturestart`, `gesturechange`.
- Vẫn như cũ: lăn chuột thường, Shift + lăn chuột, Ctrl + 0, Ctrl + C, phím Tab.
- Màn đọc Kinh A Di Đà: chụm, mở hai ngón (sự kiện chạm giả) vẫn đổi cỡ chữ, 30,8 → 43,1 px.
- Giao diện ở 375 px không đổi.
- axe-core 4.14.1 trên bản build (1024 và 375 px, Trang chủ, màn tụng): chỉ thêm `meta-viewport`; các chỗ
  `label-content-name-mismatch` có từ trước.

Trình duyệt trên máy tính không chụm hai ngón thật được, nên chưa thử phóng to thật.

- [ ] Điện thoại thật, Xiaomi (Chrome, trong Zalo) và iPhone (Safari, mở từ biểu tượng):
  - chụm hai ngón, chạm hai lần ở Trang chủ, danh sách bài, Cài đặt: trang không phóng to;
  - chạm vào ô tìm kiếm: iPhone không tự phóng to;
  - ở màn đọc, chụm, mở hai ngón vẫn đổi cỡ chữ;
  - bấm "Câu tiếp" thật nhanh hai lần: sang đúng hai câu, không phóng to.

## Tụng kinh lên trên Chủ đề, thêm phần Văn cúng

Người dùng nhờ (24/12/2026): ở Trang chủ, đưa "Tụng kinh" lên trên "Chủ đề", và ngay dưới "Chủ đề" thêm phần "Văn cúng"
với các bài của Thiền Tôn Phật Quang, có đủ chức năng như phần Tụng kinh. Sau đó nhờ chuyển "Văn cúng" xuống dưới "Văn
khấn", rồi thêm Kệ phóng sinh vào "Văn cúng", và tối cùng ngày nhờ chuyển "Gợi ý cho bác" xuống dưới cùng. Thứ tự nay là:
thẻ Hôm nay, Tụng kinh, Chủ đề, Văn khấn, Văn cúng, rồi video, chuyên đề, kênh YouTube, cuối cùng là Gợi ý cho bác. Bản
Android, iOS chưa có.

Ba bài. Hai bài đầu, lời do người dùng chép từ trang của chùa rồi dán vào (nhờ ba bài, nhưng đường dẫn thứ nhất và thứ ba
là cùng một trang); bài thứ ba người dùng đưa lời, chưa rõ nguồn:

- [Nghi thức cúng thí thực](https://thientonphatquang.com/phap-bao/nghi-thuc-cung-thi-thuc): bảy phần, có dấu chuông.
- [Cầu siêu cho hương linh chết nước](https://thientonphatquang.com/phap-bao/cau-sieu-cho-huong-linh-chet-nuoc): lời
  nguyện và bài sám; sách không ghi dấu chuông nên trang tự thỉnh như các bài khác.
- Kệ phóng sinh: 48 câu, giữ nguyên lời; câu cuối "(10 lần)" thì trang đếm đủ mười lần. Từ 31/12/2026 bài này và bài
  cầu siêu có thêm một câu thưa ngày và nơi cúng (xem "Văn cúng đọc nơi đang cúng").

Cách làm:

- Tên bài, nguồn, lời giới thiệu ở `src/data/vanCung.json`; lời bài ở `public/data/van-cung/*.txt`, cùng cách viết với
  `public/data/chants/`. Không ghi vào `catalog.json` hay `chants/`: `npm run sync-android` chép đè, xoá hai chỗ đó.
  `loadCatalog()` ghép ba bài vào danh mục (`offering: true`), nên chúng là bài tụng thật sự: chữ tự chạy, từng câu,
  chuông, "(21 lần)", mục lục, tụng tiếp chỗ dở, lưu vào Của tôi, gửi cho người thân (trang xem trước), tìm kiếm (gõ "văn
  cúng", "cô hồn", "chết nước", "thả cá"; "văn khấn phóng sinh" cũng ra), nhắc tụng, mở khi không có mạng, hồi hướng,
  lịch công phu.
- Khác bài tụng một chỗ: không chia theo "Mỗi ngày tụng" (Mục lục không có phần đó, chữ không tự dừng giữa chừng), vì một
  buổi lễ thì cúng cho trọn.
- "Hôm nay là ngày…… tháng…… năm…… tại nhà linh chùa…… (hoặc) tại tư gia……": trang điền ngày âm lịch hôm nay và nơi
  cúng (`src/domain/chantFill.ts`). Lúc đầu là nơi ở trong "Người tụng, người khấn"; từ 31/12/2026 là nơi bác đang cúng.
- Bài cầu siêu có sáu đoạn lời của người soạn, không phải lời tụng: gấp trong nút "Lời giới thiệu của người soạn" ở đầu bài
  (`intro`), chữ tự chạy bỏ qua.
- Tên phần có ghi chú trong ngoặc cũng viết hoa chữ đầu cho dễ đọc ở Mục lục: "Phục Nguyện 1 (tùy chọn)"; Kinh Địa Tạng
  có một phần đổi theo: "Sám Phổ Hiền (nghĩa)".

Chỗ khác với bản người dùng dán vào:

- Sửa lỗi phông chữ của trang gốc: "Quán Thế Am" thành "Quán Thế Âm" (ba chỗ), "Am dương hai ngã" thành "Âm dương hai
  ngã"; bỏ dấu "_" thừa ở "Chứng minh và phục nguyện".
- Phục nguyện 1 thêm lại hai câu có trên trang của chùa mà bản dán vào thiếu: "Nay con phụng hiến thức ăn này…" và "Nam Mô
  Cam Lồ Vương Bồ Tát (3 lần)" (giống hệt Phục nguyện 2, 3).
- Lời dặn đầu bài tách thành hai câu, mỗi câu trong ngoặc; "Hoặc" đứng một mình giữa các bài kệ ghi thành "(Hoặc)": như
  thế thì không tụng thành lời. Các bài kệ và ba bài phục nguyện là để
  chọn một; chữ tự chạy thì đi qua hết như trong sách, muốn bài nào thì bấm Mục lục hay chạm vào câu.
- Bài cầu siêu thêm hai tiêu đề "Lời nguyện", "Bài sám" để có mục lục.

Đã so từng chữ hai bài đầu với trang của chùa: chỉ khác những chỗ trên. Đã thử trên bản build (Trang chủ ở 320 px chữ to nhất, 375,
900, 1440 px; màn tụng ở 375 px; lời giới thiệu ở cả bốn khổ và bốn nền đọc): thứ tự các phần, mở bài, điền ngày và nơi ở,
mục lục, tự chạy, từng câu, chỗ dở, bảng tụng xong, tìm kiếm, gửi, Của tôi, mở lại khi mất mạng, phím cách ở nút lời giới
thiệu; Kinh Dược Sư vẫn chia theo ngày như cũ. axe chỉ báo `meta-viewport`.

Kệ phóng sinh có nửa ngày (24/12/2026) nằm ở "Văn khấn": địa chỉ `#/van-khan/ke-phong-sinh` và đường dẫn đã gửi đi
`s/van-khan/ke-phong-sinh.html` vẫn mở đúng bài (`src/domain/moved.ts`). Đã thử ở 320 px chữ to nhất, 375, 900, 1440 px:
thẻ ở Trang chủ, từng câu, tự chạy, đếm mười lần, bảng tụng xong, tụng tiếp, lưu, gửi, hai địa chỉ cũ, mất mạng, axe.

- [ ] Xin phép chùa: trang của chùa ghi © 2026 Thiền Tôn Phật Quang, không ghi cho dùng lại.
- [ ] Điện thoại thật: tụng thử một bài văn cúng, đọc thử Kệ phóng sinh.

## Chú Đại Bi trong phần Tụng kinh

Người dùng nhờ (25/12/2026): thêm Chú Đại Bi theo tệp PDF người dùng đưa, có đủ chức năng như các bài khác trong phần
Tụng kinh. Lời lấy trọn "Nghi thức trì chú Đại Bi" (trang 16 tới 32 của tệp) trong sách "Nghi thức trì chú Đại Bi, chú
Dược Sư và niệm Phật A Di Đà", TT. Thích Nhật Từ biên soạn, NXB Hồng Đức, 2014. Hai nghi thức còn lại trong sách (chú
Dược Sư, niệm Phật A Di Đà) chưa đưa vào. Bản Android, iOS chưa có.

Thẻ "Chú Đại Bi" nằm cuối phần Tụng kinh ở Trang chủ: 15 mục, tụng cả bài khoảng 40 phút ở nhịp Chậm. Chỉ muốn tụng thần
chú thì bấm Mục lục, chọn "6. Thần Chú Đại Bi" (một biến khoảng 7 phút). Tụng nhiều biến: xem mục ngay dưới.

Cách làm:

- Tên bài ở `src/data/tungKinh.json`, lời bài ở `public/data/tung-kinh/chu-dai-bi.txt`, cùng cách viết với
  `public/data/chants/`. Không ghi vào `catalog.json` hay `chants/`: `npm run sync-android` chép đè, xoá hai chỗ đó.
- `loadCatalog()` ghép bài vào sau sáu bài chép từ Android; `scripts/sharePages.ts` tạo trang xem trước. Không ghi
  `offering` nên đây là bài tụng kinh như mọi bài khác, màn tụng không phải viết thêm gì: chữ tự chạy, từng câu, chuông,
  "(3 lần)", "(7 lần)", mục lục, "Mỗi ngày tụng", tụng tiếp chỗ dở, phần tụng hôm nay, hồi hướng, lịch công phu, lưu vào
  Của tôi, gửi cho người thân, tìm kiếm, nhắc tụng, mở khi không có mạng.

Khác với sách chỉ ở cách trình bày, lời giữ nguyên:

- Lời dặn của mục 1 và mục 3 có hai câu thì mỗi câu một ngoặc, như thế thì không bị tụng thành lời.
- Câu nguyện dài ở mục 1 xuống dòng ở dấu ":" và ";" cho dễ theo; bỏ dấu "-" ở đầu dòng.
- "(3 xá) OOO" của mục 13 đưa lên cuối câu ngay trên: dấu chuông đứng một mình một dòng thì chuông không kêu.
- Trong thần chú, sách in "phạt xà da đế, ma ha phạt xa da đế"; bài chú này trong Kinh Dược Sư của trang ghi cả hai chỗ
  là "xà". Có lẽ sách in thiếu dấu, nhưng trang vẫn giữ đúng theo sách.

Đã so từng chữ với tệp PDF: chỉ khác bốn dấu câu ở lời dặn của mục 1 và mục 3. Đã thử trên bản build (Trang chủ, đầu
bài, mục lục, thần chú ở 320 px chữ to nhất, 375, 900, 1440 px; nền tối, nền sáng, bốn nền đọc): tự chạy từ đầu tới hết
(đủ mọi câu, đủ số lần, đủ 58 tiếng chuông trong sách và một tiếng mở đầu), từng câu, chỗ dở, địa chỉ của thông báo nhắc
tụng, buổi 15 phút tự dừng, bảng tụng xong, lưu, gửi, trang xem trước, tìm kiếm có dấu và không dấu, mất mạng, chỉ dùng
bàn phím. Các bài cũ và văn cúng vẫn như trước.

Thấy thêm khi thử, có từ trước ở mọi bài tụng (đã sửa trong ngày, xem "Dễ dùng, dễ tụng hơn"):

- Nền sáng có hai chỗ độ tương phản thấp hơn mức axe cần (4,5): "đang tụng" trong Mục lục (4,37), "Hồi hướng cho" ở bảng
  tụng xong (4,18).
- Chữ đọc để ở nấc to nhất (44): câu đang tụng vừa có "(3 lần)" vừa có ba hình chuông thì cuối câu thò ra ngoài mép phải
  (điện thoại rộng 390 px thò 24 px), vì `.rl-tail` không cho xuống hàng. Từ cỡ 36 trở xuống thì vừa; máy 320 px, hay để
  chữ cả trang to nhất, thì bị sớm hơn.

- [ ] Xin phép Chùa Giác Ngộ (chung với Kinh A Di Đà): sách có bản quyền, chưa xin phép.
- [ ] Điện thoại thật: tụng thử Chú Đại Bi.

## Chọn tụng 1, 3, 7 hay 21 biến Chú Đại Bi

Người dùng nhờ (25/12/2026). Dưới bài chú, sách dặn "Tùy theo thời gian cho phép, tụng 7, 21, 49 hoặc 108 biến", nhưng
trang chỉ viết thần chú một lần: tụng nhiều biến thì bác phải tự đếm, tự cuộn lại đầu bài chú. Bản Android, iOS chưa có.

- **Chọn số biến ở ba chỗ:** thẻ hỏi lúc mở bài lần đầu ("Bác tụng mấy biến Chú Đại Bi?"), đầu Mục lục, và ngay dưới tiêu
  đề "6. Thần Chú Đại Bi" trong bài. Nút nào cũng ghi thời gian tụng cả bài theo nhịp đang chọn. Trang nhớ số biến cho lần
  sau (`nk.chantTurns`, có trong bản sao).
- **Lời thần chú viết đủ số biến**, đầu mỗi biến có dòng "Biến 3/7"; hàng chữ ở trên cùng cũng ghi biến đang tụng. Tự
  chạy, từng câu hay tự cuộn mà tụng đều được. Câu "Nam-Mô Đại Bi hội thượng Phật, Bồ tát (3 lần)" chỉ niệm trước biến
  đầu. Hết mỗi biến có một tiếng chuông như trong sách.
- **Đổi giữa chừng được:** chữ đang chạy thì chạy tiếp đúng câu đang tụng. Vừa tụng xong biến cuối mà chọn thêm thì tụng
  tiếp biến kế. Đang ở biến 15/21 mà bấm nhầm "3 biến" rồi bấm lại "21 biến" thì vẫn về biến 15.
- **Nhớ đang tụng dở ở biến nào:** thẻ Hôm nay ở Trang chủ, thẻ hỏi tụng tiếp ghi "Biến 5/7 · 6. Thần Chú Đại Bi".
- Thẻ bài ghi "Tụng 7 biến, khoảng 1 giờ 10 phút". Cả bài ở nhịp Chậm: 1 biến khoảng 35 tới 40 phút (tắt hay bật chuông),
  3 biến 50 phút, 7 biến 1 giờ 10 phút, 21 biến 2 giờ 40 phút.
- Bài này không còn chia theo "Mỗi ngày tụng": buổi tụng dài ngắn là theo số biến, không để chữ dừng giữa chừng.

Cách làm:

- `src/domain/chantTurns.ts` tìm đoạn thần chú nhờ lời dặn "tụng … biến" của sách ngay dưới đoạn đó, rồi viết lại đủ số
  biến (`withTurns`). Bài khác có lời dặn như vậy thì tự có phần chọn số biến; hiện chỉ có Chú Đại Bi. Tệp lời bài vẫn chỉ
  viết một biến như sách. Muốn thêm 49, 108 biến thì thêm vào `TURN_CHOICES`.
- Đổi số biến thì số dòng, số chữ của bài đổi theo: `changeTurns` (`ChantScreen.tsx`) tính lại chỗ đang tụng, chỗ dở đã
  nhớ, chỗ "Quay lại chỗ cũ"; `moveWords` (`readAlong.ts`) để chữ đang chạy chạy tiếp. Độ dài ghi trên thẻ bài đếm lại ở
  luồng nền (`chantLines.ts`).

Đã thử:

- Tính riêng phần chia lời: 1, 3, 7, 21, 49, 108 biến đều giống nhau từng chữ; đổi qua lại giữa 1, 3, 7, 21 biến ở mọi chữ
  của bài đều về đúng chữ đang tụng.
- Trên bản build, cho chữ tự chạy từ đầu tới hết với 1, 3, 21 biến (đồng hồ chạy nhanh): đủ mọi câu, đúng thứ tự, chuông
  59, 61, 79 tiếng, rồi hiện bảng tụng xong.
- 27 tình huống: thẻ hỏi, từng câu, đổi số biến lúc đang chạy và lúc đếm 3-2-1, chạm vào câu, Mục lục, "Quay lại chỗ cũ",
  rời bài rồi tụng tiếp, chỗ dở lưu từ bản trước, thẻ bài ở Trang chủ và Của tôi.
- 320 tới 1440 px và điện thoại xoay ngang, chữ "Vừa" và "To nhất": nút không tràn, không chật, axe không báo lỗi. Bốn nền
  đọc đều rõ. Chín bài tụng, văn cúng khác và ba bài văn khấn so từng dòng với bản trước: y như cũ.

- [ ] Điện thoại thật: chọn 3 biến, bấm "Tự chạy", xem có sang "Biến 2/3" và có tiếng chuông cuối mỗi biến không.

## Bỏ mục 10-D "Sám Phát Nguyện" khỏi Kinh A Di Đà

Người dùng nhờ (25/12/2026). Mục này có 42 câu, trùng cả bài "Phát nguyện" ghi tên Thiền sư Thích Nhất Hạnh trên
thivien.net, chỉ có 11 câu khác một chữ (như "Bụt" thành "Phật"), nên trái quy tắc không có nội dung Làng Mai. Lệnh kiểm
tra cũ chỉ dò tên nên không thấy.

- Lời bài chỉ bớt đúng mục này (tiêu đề và 42 câu); phần chánh kinh và bốn bài sám còn lại giữ nguyên. Tên các mục để
  theo sách, nên Mục lục đi từ 10-C sang 10-E.
- Tệp bên Android vẫn còn mục này, nên `scripts/sync-from-android.mjs` bỏ lại ở mỗi lần chép (`REMOVED_PARTS`). Lời kinh
  có tên Làng Mai hay chữ "Bụt" thì lệnh chép báo lỗi, không ghi tệp nào.
- Lệnh kiểm tra trong CLAUDE.md nay dò cả thư mục `public/data` và thêm chữ "Bụt".
- Bác nào đang tụng dở bài này thì trang tìm lại chỗ dở theo phần đã tụng (cách có sẵn khi lời kinh đổi số dòng), nên
  lần mở tới có thể lệch: lùi nhiều nhất 30 câu, khoảng 3 phút ở nhịp Chậm; đã qua mục này thì vượt nhiều nhất 9 câu.

Đã thử trên bản build: lời bài, mục lục không còn mục này; chữ tự chạy đi thẳng từ 10-C sang 10-E tới hết bài; tìm kiếm
vẫn ra bài; máy đang dùng bản cũ, đã lưu sẵn lời cũ thì nhận lời mới, mất mạng cũng vậy; chỗ dở và "Phần tụng hôm nay"
ghi từ bản cũ ở năm chỗ trong bài vẫn mở được; các bài khác không đổi. Lệnh chép: chạy thật thì chỉ tệp lời kinh này
đổi; trên bản chép thử mà đổi tên mục, bỏ mất mục sau, hay thêm tên Làng Mai thì đều báo lỗi và không ghi gì.

- [ ] Điện thoại thật: mở Kinh A Di Đà đang tụng dở từ bản cũ.

## Nút thùng rác ở "Đang tụng dở"

Người dùng nhờ (25/12/2026): danh sách "Đang tụng dở" ở tab Của tôi có thêm hình thùng rác, bấm vào thì xoá phần đang
tụng dở của bài đó. Bản Android, iOS chưa có.

- Nút nằm cuối thẻ, thay cho mũi tên, rộng 48 px. Chạm chỗ khác trên thẻ thì vẫn tụng tiếp như trước. Thẻ bài tụng ở
  Trang chủ, Tìm kiếm, "Bài tụng đã lưu" và mục "Đang nghe dở" giữ nguyên.
- Bấm là xoá ngay, không hỏi lại. Cuối màn hình báo "Đã xoá chỗ tụng dở của bài …" kèm nút "Lấy lại" trong 10 giây:
  lấy lại đúng câu, đúng thứ tự cũ. Xoá liền mấy bài thì "Lấy lại" là của bài vừa xoá.
- Chỉ xoá chỗ tụng dở; bài đã lưu, lịch công phu, số phút tụng mỗi ngày còn nguyên. Dòng "Tụng tiếp" ở Trang chủ và
  lời nhắc tụng chuyển sang bài dở kế tiếp.
- Vừa xoá xong thì danh sách không nhận chạm trong 0,7 giây (`SETTLE_MS` trong `LibraryScreen.tsx`), vẫn cuộn được.
  Lúc thử mới thấy: bài dưới dồn lên đúng chỗ ngón tay, nên chạm hai lần liền là xoá luôn bài kế, hay đổi tim của bài
  nghe ở dưới.
- Hình thùng rác đỏ là hình người dùng đưa cùng ngày (`src/assets/vectors/trash.svg`, vẽ bằng `TrashIcon` trong
  `Icon.tsx`), thay cho hình viền một màu. Cả ba nút xoá có hình thùng rác đều dùng: nút này, "Xoá danh sách nghe gần
  đây" ở tab Của tôi, "Xoá các bài đã cất" ở Cài đặt. Cỡ hình, cỡ nút và cách xoá giữ nguyên.

Đã thử trên bản build (320 px chữ to nhất, 390, 900, 1440 px; nền tối, nền sáng): xoá, lấy lại, xoá liền hai bài, xoá
hết rồi lấy lại từ màn trống, mở lại trang, tụng xong rồi xoá, chạm hai lần cách nhau 120 tới 400 mili giây, vuốt ngay
sau khi xoá, chỉ dùng bàn phím. Nút không đè lên chữ; thẻ bài tụng ở chỗ khác y như trước. Đổi sang thùng rác đỏ xong
thử lại cả ba nút (320 px chữ to nhất, 390, 1440 px): đủ màu trên nền tối và nền sáng, bấm vào xoá đúng như trước.

Thấy thêm khi thử, có từ trước: ở nền sáng, nhãn "Đang tụng dở" trên thẻ có độ tương phản 4,26, thấp hơn mức axe cần
(4,5). Đã sửa trong ngày (xem "Dễ dùng, dễ tụng hơn").

- [ ] Điện thoại thật: xoá một bài đang tụng dở rồi bấm "Lấy lại".

## Bỏ hai chủ đề video Chú Đại Bi, Chú Dược Sư

Ngày 25/12/2026 người dùng nhờ thêm hai chủ đề này ở đầu hàng "Chủ đề" (commit 4137480), rồi trong ngày bảo bỏ, vì
video có quảng cáo của YouTube. Hàng "Chủ đề" trở lại như trước. Bài tụng Chú Đại Bi trong phần Tụng kinh vẫn còn.

- Mở 31 lượt thì 6 lượt có quảng cáo chạy trước, phải bấm "Bỏ qua" hoặc chờ hết; trang không tắt được. Bốn chủ đề
  video còn lại không có chỗ quảng cáo nào; video của hai kênh thì chưa xem.
- Muốn thêm video YouTube thì xem trước mã nguồn trang youtube.com/watch của video đó: có `AD_PLACEMENT_KIND_` là có
  đặt quảng cáo.
- Lúc quảng cáo chạy, trình phát báo trạng thái -1 chứ không phải 1 (đang phát), nên bài kinh đang nghe không tự dừng,
  hai tiếng chồng lên nhau. Chưa sửa.

## Dễ dùng, dễ tụng hơn

Người dùng nhờ (25/12/2026) dùng thử cả trang, tìm chỗ khó dùng, khó tụng rồi sửa luôn. Bản Android, iOS chưa có.

Màn tụng, văn khấn:

- **Bấm "Tụng tiếp" là tụng luôn.** Trước đây bấm xong chữ đứng yên, bác còn phải tìm nút "Tự chạy". Nay chữ chạy theo
  cách bác tụng lần trước (tự chạy hay từng câu, `nk.chantMode`, có trong bản sao), ở Trang chủ, Của tôi, thẻ hỏi và Mục
  lục. Chưa dùng nút nào lần nào thì chỉ mở tới chỗ dở. Chữ vừa tự chạy mà bác bấm "Dừng" trong 10 giây thì lần sau thôi.
  Tải lại trang hay mở từ thông báo nhắc tụng thì chỉ tới chỗ dở, không tự chạy.
- **Thẻ hỏi nằm ở đáy màn hình, mỗi lúc một câu:** tụng tiếp hay tụng từ đầu, mỗi ngày tụng bao lâu, họ tên. Trước đây
  các thẻ này chèn vào đầu bài, đẩy lời kinh xuống dưới. Chưa trả lời thì chưa hiện "Tự chạy", "Câu tiếp"; cuộn xuống là
  hai nút hiện lại.
- **Nút "Mục lục" ghi rõ chữ**, thay cho hình danh sách. Dòng "Đã tụng 42% · còn 25 phút" có hai hàng nên không bị cắt.
- **"Quay lại chỗ cũ" hiện 15 giây** (trước đây 6 giây), có cả khi bấm nhầm "Tụng từ đầu" hay chọn nhầm phần ở Mục lục.
- Cuộn lên đầu bài rồi thoát thì chỗ dở vẫn còn (trước đây mất, dù đã tụng mấy tiếng).
- Bấm "Dừng" rồi "Câu tiếp" thì sang câu kế (trước đây chỉ sáng lại câu vừa tụng, như nút hỏng).
- Chữ đọc to nhất: câu có "(3 lần)" và ba hình chuông thì xuống hàng, không thò ra ngoài mép. Điện thoại xoay ngang thì
  phần đầu gom một hàng, còn nhiều chỗ cho lời kinh.
- Mở đường dẫn tới bài tụng, văn khấn không có thì báo "Không tìm thấy bài này" kèm nút quay lại, thay cho màn trắng.

Trang chủ, tìm kiếm, nghe:

- **Ba nút tới nhanh** "Nghe kinh", "Văn khấn", "Văn cúng" ngay trên phần Tụng kinh. Trang chủ dài hơn năm màn hình điện
  thoại (chữ to nhất thì tới mười màn), bác không cuộn hết thì không biết có các mục đó. Thứ tự các mục giữ nguyên. Từ
  26/12/2026 có thêm nút "Niệm Phật" và nút "Ngày giỗ trong nhà", thành năm nút. Màn hình rộng thì cả năm nút một hàng;
  hẹp hơn thì nút ngày giỗ trải hết hàng cuối. Điện thoại hẹp mà chữ to thì bốn nút kia cùng đưa hình lên trên chữ.
- Thẻ Hôm nay: bài nên tụng hôm nay mà bác đang tụng dở thì hiện hàng "Tụng tiếp" kèm chỗ đang dở. Trước đây chỉ có nút
  "Tụng ngay", không biết là đã tụng tới đâu.
- Thanh phát nhỏ: tên bài dài hiện hai hàng (lấy chỗ của tên người tụng), trước đây chỉ thấy mấy chữ đầu.
- Tìm "mồng một", "mùng một", "mồng 1" ra bài khấn mùng 1 (trước đây không ra). Tìm "văn khấn" thì văn khấn đứng trên.
  Tìm theo tên bác hay gọi thì xem "Tìm theo tên bác hay gọi, ngày vía Quan Âm, lễ 49 ngày, giữ lại ngày giỗ".
- Văn khấn Gia tiên: "Nam mô a di Đà Phật" thành "Nam mô A Di Đà Phật" (ba chỗ). Tệp bên Android vẫn còn, nên
  `scripts/sync-from-android.mjs` sửa lại ở mỗi lần chép (`CATALOG_FIXES`).
- Nền sáng: bốn chỗ chữ nhạt đã đậm hơn (nhãn "Đang tụng dở", "Tụng tiếp chỗ đang dở", mục đang tụng trong Mục lục, "Hồi
  hướng cho"). Bìa chuyên đề trên máy hẹp không còn cắt chữ "Xem chuyên đề".

Đã thử trên bản build, từ 320 tới 1440 px và điện thoại xoay ngang, chữ "Vừa" và "To nhất", nền tối và nền sáng: mọi bài
tụng, ba bài văn cúng, văn khấn, đủ các thẻ hỏi ở cả hai cách xem, tụng tiếp từ bốn chỗ, tụng hết bài, hết buổi hôm nay,
quay lại chỗ cũ. axe-core không báo lỗi ở bốn tab, màn tụng, văn khấn, Mục lục, bảng tụng xong.

Còn để đó, cần người dùng quyết: mời bật nhắc tụng ngay ở bảng tụng xong; lưu bài văn khấn vào Của tôi; thêm Kinh Phổ
Môn (cần người dùng đưa lời). Bát Nhã Tâm Kinh thì có sẵn trong Kinh Dược Sư, Kinh A Di Đà, nay tìm là ra đúng mục. Chọn
số biến khi tụng Chú Đại Bi đã làm, xem mục riêng ở trên.

- [ ] Điện thoại thật, Xiaomi và iPhone: bấm "Tụng tiếp" ở Trang chủ thì chữ tự chạy, có tiếng chuông; ba nút tới nhanh.

## Niệm Phật, đếm theo chuỗi 108 hạt

Người dùng nhờ (26/12/2026), cho cả bác mắt kém không đọc được bài dài. Bản Android, iOS chưa có.

- **Chạm đâu cũng đếm:** cả phần giữa màn hình là một nút. Niệm một câu thì chạm một cái: số hạt hiện thật to, vòng 108
  hạt sáng dần. Đủ 108 hạt thì có một tiếng chuông và chữ "Đủ một chuỗi"; câu sau là hạt đầu của chuỗi mới.
- **Mở ở đâu:** nút "Niệm Phật" trong nhóm nút tới nhanh ở Trang chủ, thẻ "Niệm Phật" cuối phần Tụng kinh, hay tìm "niệm
  phật", "chuỗi hạt", "tràng hạt". Địa chỉ là `#/niem-phat`.
- **Nhớ trong ngày:** hôm nay được mấy chuỗi, mấy câu (`nk.beads`, có trong bản sao). Sang ngày mới thì đếm lại từ đầu;
  đang niệm mà qua nửa đêm thì chuỗi dở vẫn đếm tiếp.
- **Tay run, chạm lỡ:** hai lần chạm cách nhau chưa tới 0,15 giây chỉ tính một; chạm lâu hay trượt tay vẫn tính; vuốt
  mép màn hình để quay lại thì không tính. Đếm nhầm thì bấm "Bớt 1 hạt". Máy yếu mở tiếng chuông mất hơn nửa giây thì lần
  chạm đầu cũng chỉ tính một; trước đây tính thành hai.
- **"Đổi câu":** năm câu niệm để chọn, đếm chuỗi này lại từ đầu, và bật tắt "Rung nhẹ mỗi hạt" (chỉ có trên điện thoại
  Android, vì iPhone không cho trang web rung). Câu "A Di Đà Phật" đã bỏ theo lời người dùng, còn "Nam mô A Di Đà Phật";
  máy nào đang chọn câu cũ thì tự chuyển sang câu này, số hạt, số chuỗi giữ nguyên.
- **Câu niệm Đức Quán Thế Âm** là câu đầy đủ "Nam mô Đại Từ Đại Bi Cứu Khổ Cứu Nạn Quảng Đại Linh Cảm Quán Thế Âm Bồ Tát"
  (người dùng nhờ đổi, 26/12/2026; trước là "Nam mô Quán Thế Âm Bồ Tát"). Máy đang chọn câu này thì tự có câu mới, số hạt
  giữ nguyên. Câu dài nên chữ nhỏ lại một chút cho hiện trọn trên màn hình, và chỉ xuống hàng ở giữa hai cụm.
- **"Hồi hướng"** mở bảng như khi tụng xong một bài, ghi số chuỗi, số câu hôm nay. Thời gian niệm tính vào lịch công
  phu.
- Như màn đọc: giữ màn hình sáng. Vừa nghe bài vừa niệm được: thanh phát nhỏ nằm dưới hàng nút, dừng rồi phát tiếp ngay
  tại đó. Bàn phím, bút lật trang cũng đếm được (mũi tên xuống, phím cách, Enter).

Cách làm: `src/domain/beads.ts` giữ cách đếm và các câu niệm, `src/ui/screens/BeadsScreen.tsx` là màn niệm. Đếm ngay lúc
ngón tay đặt xuống (`pointerdown`), không chờ `click`: chạm lâu hay trượt tay thì trình duyệt không báo click.

Đã thử trên bản build, bằng trình duyệt trên máy tính giả lần chạm của điện thoại:

- 20 tình huống: chạm một cái, chạm đúp, hai ngón, chạm lâu, vuốt mép, bàn phím, trình đọc màn hình, đủ chuỗi, tắt
  chuông, bớt hạt, đổi câu, đang chọn câu đã bỏ, đếm lại, hồi hướng, hôm sau mở lại, dữ liệu hỏng, lịch công phu, tìm kiếm.
- Rung đúng lúc, tắt rung thì thôi; niệm lúc đang phát bài; niệm lúc qua nửa đêm.
- Chạm thật (Chrome) khi máy mở tiếng chuông chậm 0,3 tới 1,5 giây: chạm một cái hay chạm đúp đều tính một.
- 320 tới 1440 px và điện thoại xoay ngang, bốn cỡ chữ, nền tối và nền sáng: không tràn, không chật. axe-core không báo
  lỗi.

- [x] Niệm đủ một chuỗi trên điện thoại thật: người dùng thử ngày 26/12/2026, báo đếm đúng, chuông đúng (không nói thử
  trên máy nào).
- [ ] Xiaomi và iPhone: chạm nhanh có đếm đủ không; máy Android có rung nhẹ mỗi hạt không.

## Rằm, mùng 1 mời đọc văn khấn; ngày giỗ trong nhà

Người dùng nhờ (26/12/2026). Trước đây ngày rằm, mùng 1 thẻ Hôm nay chỉ mời tụng kinh, muốn khấn phải tự tìm bài ở dưới.
Bản Android, iOS chưa có.

- **Rằm, mùng 1:** thẻ Hôm nay có thêm hai nút "Cúng tại nhà" (Văn khấn Gia tiên) và "Lễ tại chùa" (Văn khấn Tam Bảo),
  bấm là mở bài khấn.
- **Ghi ngày giỗ một lần, dùng cho mọi năm:** nút "Ngày giỗ trong nhà" ở Trang chủ, chung nhóm với "Nghe kinh", "Niệm
  Phật", "Văn khấn", "Văn cúng" (người dùng nhờ đưa vào đây, 26/12/2026; trước đó là thẻ ở cuối phần Văn khấn), và ở Cài
  đặt. Đã ghi rồi thì nút hiện luôn giỗ sắp tới: "Giỗ ông nội · còn 3 ngày". Bác chọn giỗ của ai (tám nút có sẵn, hay gõ
  tên), rồi chọn ngày. Chọn xong thấy ngay "Lần tới: Chủ Nhật, 11/4/2027 · còn 106 ngày".
- **Tên người in đậm, nổi hẳn lên** (người dùng nhờ, 31/12/2026) ở nút "Ngày giỗ trong nhà", thẻ Hôm nay và danh sách:
  tên có màu, to hơn chữ "Giỗ", chữ "và" ở hai bên. Giỗ chung thì nổi chữ "các cụ", "trong nhà".
- **Danh sách ở Cài đặt thu lại còn một dòng** (người dùng nhờ, 31/12/2026, cho trang Cài đặt ngắn): "Xem danh sách 7
  người", kèm ngày giỗ gần nhất. Chạm thì cả danh sách mở ra ở dưới, chạm nữa thì thu lại. Bảng mở từ Trang chủ vẫn hiện
  đủ ngay. Đang thu lại mà ghi thêm người thì lưu xong hiện bảng các ngày giỗ, để bác thấy người vừa ghi, và lời mời
  chọn ngày giỗ chung.
- **Lịch có cả ngày dương và ngày âm** (người dùng nhờ, 26/12/2026) ngay trong bảng ghi: số to là ngày dương, số nhỏ ở
  dưới là ngày âm, mùng 1 ghi cả tháng ("1/11"). Nhớ ngày âm thì chọn ở hai ô ngày, tháng, lịch mở tới lần giỗ sắp tới và
  tô ngày đó. Chỉ biết ngày dương thì chạm vào ngày đó trên lịch, hai ô tự đổi theo. Nhớ ngày mất của nhiều năm trước thì
  đổi tháng, năm ở đầu lịch (từ năm 1900) rồi chạm vào ngày: 15/3/2010 là 30 tháng Giêng.
- **Không nhớ ngày giỗ thì chỉ lưu tên** (người dùng nhờ, 26/12/2026: nhiều cụ không ai còn nhớ ngày): ngay dưới câu
  "Giỗ ngày nào?" có ô đánh dấu "Không nhớ ngày giỗ". Đánh dấu thì hai ô ngày, tháng và tờ lịch ẩn đi, nút thành "Lưu
  tên", chỉ cần tên là lưu được. Trong danh sách, người chỉ có tên đứng sau các ngày giỗ, ghi "Chưa nhớ ngày giỗ". Nhớ
  ra thì bác chạm vào tên, bỏ dấu, chọn ngày. Quên chọn ngày mà bấm "Lưu" thì lời nhắc chỉ luôn ô này. Muốn được nhắc thì
  chọn ngày giỗ chung, ngay dưới.
- **Người mới mất** thì có ô "Mới mất, chưa tới giỗ đầu": bác ghi ngày mất, trang tính lễ 49 ngày, 100 ngày và giỗ đầu
  (xem mục ngay sau mục này).
- **Giỗ chung cho những người chưa nhớ ngày** (người dùng chọn, 26/12/2026): dưới tên những người đó có nút "Chọn ngày
  giỗ chung", chọn một lần cho mọi năm. Có sẵn rằm tháng Giêng, rằm tháng Bảy, rằm tháng Chạp, 27/7 dương lịch (cho nhà
  có liệt sĩ), hay "Ngày khác" theo âm lịch; dòng nào cũng ghi lần tới là hôm nào.
  - Nhắc như mọi ngày giỗ: "Còn 7 ngày nữa là giỗ chung các cụ". Mới có một người thì gọi tên người đó; có người không
    phải bậc ông bà, cha mẹ (như "Chú Ba") thì gọi "giỗ chung trong nhà".
  - Đúng ngày, Văn khấn Gia tiên đọc đủ tên: "là ngày giỗ chung của cụ Nguyễn Văn An và cụ bà Trần Thị Mận".
  - Nhớ ra ngày của ai thì người đó có ngày riêng, không còn trong giỗ chung.
  - Nhiều nhà vẫn cúng như vậy: một ngày âm cố định, hay cúng chung vào đầu hoặc cuối năm
    ([Sứ Vạn Niên](https://suvannien.com/khong-nho-ro-ngay-mat-ong-ba-co-cung-duoc-khong-cach-xu-ly)); có nơi lấy ngày 27/7
    làm giỗ chung cho liệt sĩ không rõ ngày mất
    ([Báo Nghệ An](https://baonghean.vn/ngay-gio-chung-o-nhung-ngoi-lang-co-hang-tram-liet-si-10345867.html)). Mỗi nhà một
    khác, nên trang không nói ngày nào mới đúng, chỉ mời chọn ngày nhà mình vẫn cúng.
- **Nói để ghi** (người dùng nhờ, 26/12/2026): nút to "Bấm rồi nói ngày giỗ" ở đầu bảng ghi. Bác bấm một lần rồi nói một
  câu: "Giỗ ông nội ngày mười lăm tháng ba". Thiếu điều nào thì trang hỏi tiếp đúng điều đó ("Giỗ ông nội ngày nào ạ?")
  và nghe luôn, bác không phải bấm lại. Nói từng điều, hay nói ngày trước tên sau cũng được. Không nhớ ngày thì nói "không
  nhớ", hay bấm "Không nhớ ngày".
  - Nói xong thì trang hiện lại tên, ngày và lần giỗ tới; bác bấm "Đúng rồi, lưu" mới lưu, vì nghe nhầm một ngày là năm
    nào cũng nhắc sai. Bấm "Nói lại" thì chỉ cần nói chỗ sai.
  - Hiểu "rằm", "mùng", "tháng Giêng", "tháng Chạp", và ngày dương lịch nói cả năm ("15 tháng 3 năm 2010 dương lịch").
    Nói cả năm mà không nói âm hay dương thì trang hỏi lại. Ngày dương mà thiếu năm thì chưa đổi sang ngày âm được, trang
    nhờ bác nói cả năm.
- **Nhắc ở Trang chủ** từ 7 ngày trước, ngay trong thẻ Hôm nay: "Còn 3 ngày nữa là ngày giỗ". Đúng ngày thì bấm vào là
  mở Văn khấn Gia tiên, đã điền sẵn "là ngày giỗ của ông nội và bà nội".
- **Nhắc bằng thông báo:** đang bật nhắc tụng mỗi ngày thì trước 7 ngày, 3 ngày, 1 ngày và đúng ngày giỗ, dòng trên cùng
  của lời nhắc đổi thành "Còn 7 ngày nữa là giỗ ông nội", "Mai là giỗ ông nội" (người dùng chọn bốn lần nhắc này, để không
  ai quên; bản đầu chưa có lần 7 ngày). Máy chủ không biết ngày giỗ nên chỉ nhắc rằm, mùng 1 thì chưa đủ: bảng ngày giỗ có
  sẵn nút "Bật nhắc mỗi ngày".
- **Một hôm phải nhắc mấy giỗ** thì nhắc đủ: giỗ gần nhất ở dòng trên cùng, các giỗ kia ở phần dưới, như "Mai là giỗ bà
  ngoại (Thứ Ba, 17/8)". Sửa 29/12/2026: giỗ hôm nay mà trùng rằm, mùng 1, ngày vía thì phần dưới bỏ sót các giỗ kia. Nay
  phần đó ghi riêng trong tệp lời nhắc (`others`), `push-sw.js` nối vào sau tên ngày rằm.
- **Giờ nhắc:** cả bốn lần đều vào giờ nhắc tụng bác chọn. Để 7 giờ tối thì hôm giỗ cũng tối mới báo; muốn được nhắc từ
  sáng thì chọn giờ buổi sáng.
- **Ghi rồi mà máy chưa tự nhắc được** (chưa bật thông báo, hay bỏ "Nhắc mỗi ngày") thì thẻ ngày giỗ trong Cài đặt ghi rõ
  còn phải làm gì. Dòng "Nhắc mỗi ngày" cũng ghi có cả ngày giỗ sắp tới, để bác không bỏ nhầm.
- **Nhắc bằng lịch của điện thoại:** tệp "Thêm vào lịch" có cả ngày giỗ trong hai năm tới: trước 7, 3, 1 ngày mỗi hôm một
  sự kiện vào giờ bác chọn, và một sự kiện 6 giờ sáng ngày giỗ. Không gộp thành nhiều lời nhắc của một sự kiện, vì có lịch
  (như Outlook) chỉ giữ lời nhắc đầu tiên. Đổi ngày giỗ, hay lịch thêm từ bản trước chưa có lần 7 ngày, thì Cài đặt nhắc
  bác thêm lại vào lịch.
- **Cách tính:** giỗ tính ở tháng thường, tháng nhuận không nhắc. Giỗ ngày 30 mà tháng đó chỉ có 29 ngày thì nhắc ngày
  29. Chạm một ngày trong tháng nhuận thì bảng ghi rõ điều này.
- **Ngày trước năm 1976:** lịch tính theo giờ Hà Nội cho mọi năm, còn lịch in hồi đó có tháng lệch một ngày: miền Bắc
  đổi cách tính từ 1/1/1968
  ([Quyết định 121/CP](https://thuvienphapluat.vn/van-ban/Linh-vuc-khac/Quyet-dinh-121-CP-tinh-lich-quan-ly-lich-cua-Nha-nuoc-18212.aspx?tab=3)),
  miền Nam dùng giờ sớm hơn một tiếng tới 13/6/1975
  ([báo Tiền Phong](https://tienphong.vn/xa-hoi/8102/Truoc-nam-1975-Viet-Nam-su-dung-2-mui-gio.html)). Chạm một ngày trước
  năm 1976 thì bảng nhắc bác chọn theo ngày nhà mình vẫn cúng.
- **Riêng tư:** tên người đã khuất và ngày giỗ chỉ nằm trong máy (`nk.memorialDays`, `nk.undatedMemorials`,
  `nk.sharedMemorialDay`, có trong bản sao), không gửi lên máy chủ nhắc tụng. Riêng lúc bác nói thì tiếng nói đi qua bộ
  nhận giọng nói của trình duyệt (Chrome là của Google, Safari là của Apple), như ở ô tìm kiếm và bảng người khấn; trang
  không giữ lại tiếng.

Cách làm:

- `src/domain/memorialDays.ts` tính ngày và viết lời; `src/ui/components/MemorialDays.tsx` là nút và các bảng. Những ngày
  nhắc nằm một chỗ (`MEMORIAL_NOTICE_DAYS`), dùng cho cả thông báo và tệp lịch; ngay dưới là câu viết ra cho các bảng, thẻ
  (`MEMORIAL_SCHEDULE`).
- Câu gọi tên giỗ chia thành từng khúc ở `memorialTitleParts`, khúc nào cho biết giỗ của ai thì có dấu `who`;
  `MemorialTitle` (`src/ui/components/MemorialParts.tsx`) tô đậm các khúc đó. `memorialTitle` là chính các khúc ấy nối
  lại, cho thông báo, tệp lịch. Tên ngắn như "ông ngoại" thì không ngắt dòng ở giữa.
- Lịch là `src/ui/components/LunarCalendar.tsx` (dùng chung với lịch công phu, lịch xem hằng ngày), các ngày trong tháng
  ở `src/domain/lunarMonth.ts`, dùng chung cách tính ngày âm với phần còn lại của trang. Ngày giỗ vẫn lưu theo âm lịch
  như trước. Lịch lúc nào cũng cao sáu hàng: bấm mũi tên liền mấy lần thì nút đứng yên, không chạm nhầm một ngày.
- Nút "Lưu ngày giỗ" nằm sẵn ở đáy bảng, vì bảng có lịch dài hơn màn hình điện thoại. Từ 720 px thì giỗ của ai ở bên
  trái, lịch ở bên phải.
- Người chỉ có tên để ở khoá riêng (`undatedMemorials` trong `src/data/userData.ts`), không chung với `memorialDays`: mọi
  chỗ nhắc giỗ chỉ gặp người đã có ngày, và thẻ trình duyệt còn chạy bản trước vẫn đọc đúng các ngày giỗ.
- Giỗ chung: ngày đã chọn ở `sharedMemorialDay`, âm lịch hay dương lịch (`solar`), bảng chọn ở
  `src/ui/components/SharedMemorial.tsx`. Mọi chỗ nhắc giỗ đọc `remindedMemorials` (`src/data/userData.ts`): ngày giỗ của
  từng người, thêm giỗ chung khi đã chọn ngày và còn người chưa nhớ ngày.
- Nút chọn ngày giỗ chung chỉ có ở danh sách, không có trong bảng ghi tên: chọn ngày ngay lúc đang ghi thì bác dễ tưởng
  xong rồi, quên bấm "Lưu tên".
- Đánh dấu "Không nhớ ngày giỗ" xong thì bảng chừa lại chỗ của phần vừa ẩn, để ô đánh dấu đứng yên: bác chạm hai lần liền
  cũng không trúng nhầm một nút tên ở trên. Ô đánh dấu là `src/ui/components/CheckRow.tsx`, dùng chung với Cài đặt.
- Nói để ghi: `src/domain/spokenMemorial.ts` hiểu câu nói, `src/ui/components/MemorialVoice.tsx` hỏi và nghe. Phần nghe
  dùng chung với bảng người khấn (`src/ui/useListening.ts`, `Listening` trong `Voice.tsx`), nên trên iPhone cũng chỉ có
  một lượt micro và có nút "Nói bằng micro của bàn phím" (xem "đợt 4", "đợt 5" ở trên). Nói tới đâu ghi vào bảng tới đó:
  bấm "Dừng nghe" thì chọn tiếp bằng tay từ chỗ ấy.
- Lúc nói thì bảng vẫn cao như cũ, và cú chạm tới ngay sau khi một phần vừa hiện ra thì bỏ qua (`useIgnoreDoubleTap` trong
  `src/ui/hooks.ts`): bác chạm đúp cũng không trúng nút khác. Trước đây chạm đúp nút "Ngày giỗ trong nhà" thì lần chạm sau
  rơi vào một nút trong bảng vừa mở. Mọi hộp hỏi lại trong trang cũng vậy (`ConfirmDialog.tsx`): trước đây chạm đúp nút
  "Xoá ngày giỗ này" thì hộp hỏi vừa hiện đã đóng.
- `nhac-tung.json` (tệp trang để sẵn cho `public/push-sw.js`) có thêm phần `memorials`: lời nhắc của từng ngày, viết sẵn
  cho 400 ngày. `push-sw.js` vẫn đọc được tệp của bản trước. Máy chủ `push-server/` không đổi.
- Bảng ghi mở chồng lên bảng danh sách. Phím Esc trước đây đóng cả hai bảng cùng lúc, nay chỉ đóng bảng trên cùng
  (`Sheet.tsx`, `ConfirmDialog.tsx`).

Đã thử:

- Tính ngày, chạy riêng: Tết, giỗ Tổ, Trung thu; năm có tháng nhuận (2025, 2028); ngày 30 của tháng thiếu; 24.000 lần
  chọn ngẫu nhiên.
- Lịch: 1.548 tháng từ 1900 tới 2028 đủ ngày, đúng thứ, ngày âm nối liền nhau; đúng với những ngày đã biết (mùng 1 Tết
  mười năm, tháng nhuận 2020, 2023, 2025). Chạm 1.500 ngày bất kỳ thì lần giỗ tới đúng ngày âm đó.
- Những ngày nhắc: so với một cách tính viết riêng trên 67.000 ngày chọn ngẫu nhiên, không thiếu, không thừa. Ba mươi ngày
  liền, mỗi ngày một tín hiệu, thì báo đúng bốn ngày; ba giỗ sát nhau thì đủ mười hai lần nhắc.
- Chrome thật trên máy tính (hồ sơ tạm, máy chủ giả): ghi ngày giỗ, chạm "Bật thông báo nhắc tụng", đóng hẳn trang rồi gửi
  tín hiệu. Giỗ còn 7, 3, 1 ngày và đúng ngày thì thông báo ghi đúng; còn 8, 5, 2 ngày thì nhắc tụng như thường. Máy chủ
  chỉ nhận giờ nhắc, múi giờ và địa chỉ nhận thông báo.
- Lời nhắc, chạy đúng tệp `push-sw.js`: trước 7 ngày, 3 ngày, 1 ngày, sáng và tối ngày giỗ, giỗ trùng ngày rằm, chưa ghi
  tên, tệp của bản trước, không có tệp. Tệp lịch: đủ ngày, đúng giờ báo, phần nhắc tụng y như cũ.
- Nhắc sót giỗ kế (sửa 29/12/2026): 260 nhà ghép ngẫu nhiên, 10.084 lời nhắc, chạy đúng hai tệp `push-sw.js` trước và sau
  khi sửa. Trước sót 234 lần, sau không sót lần nào; mọi lời nhắc khác giống từng chữ, kể cả khi tệp lời nhắc hay service
  worker còn của bản trước. Trong Chrome, giỗ rằm tháng Bảy và giỗ hôm sau: sáng, tối đều báo đủ.
- Trên bản build, 40 tình huống: hai nút rằm, mùng 1; báo từ 7 ngày trước; ghi, sửa, xoá; ghi thiếu; gõ tên dài; hai
  người cùng ngày giỗ; đóng giữa chừng; qua nửa đêm; dữ liệu hỏng; bấm vào thông báo; chọn ngày trên lịch, đổi tháng,
  năm, tháng nhuận, đi bằng phím mũi tên. Mười tình huống là của ô "Không nhớ ngày giỗ": chỉ lưu tên, tải lại vẫn còn;
  nhớ ra thì thêm ngày; đã có ngày mà đánh dấu thì hết nhắc; không lọt vào thông báo, tệp lịch; bản sao mang đủ.
- Chạm thật và phím thật trên ô "Không nhớ ngày giỗ" (Chrome, bốn cỡ màn hình): một lần, hai lần liền, phím cách, Enter;
  ô không lệch chút nào, tên đang gõ còn nguyên.
- Nói để ghi, hiểu câu nói: 230 câu, đủ cách nói ngày, tên có chữ dễ lẫn (họ Đỗ, tên Dương, bà Rằm, chú Ba), câu máy hay
  nghe nhầm. Phần đọc số tách ra dùng chung với năm sinh: 266.000 câu năm sinh vẫn hiểu y như trước.
- Nói để ghi, trên bản build bằng bộ nghe giả (máy tính không có micro): 34 tình huống kiểu iPhone, 33 kiểu Chrome trên
  Android. Nói một câu, nói từng điều, thiếu ngày, thiếu tháng, không nhớ ngày; ngày dương, ngày không có trong lịch; máy
  chưa hiểu, mất mạng, chưa cho dùng micro; dừng giữa chừng, đóng bảng, ẩn trang; ghi liền ba người; sửa người đã ghi; nói
  bằng micro của bàn phím. Ô tìm kiếm và bảng người khấn vẫn nghe như trước, bảng người khấn trông không đổi.
- Nói để ghi, chạm thật (Chrome, bốn cỡ màn hình): chạm đúp từng nút, dùng bàn phím, bấm "Đóng" lúc đang nghe thì micro tắt.
- Giỗ chung, chạy riêng: nhà nào không có người thiếu ngày thì lời nhắc, tệp lịch giống hệt bản trước từng chữ (60 nhà
  ghép ngẫu nhiên); 27/7 đúng ngày khi tính từ 4.400 hôm khác nhau.
- Giỗ chung, trên bản build, 19 tình huống: bốn ngày có sẵn, ngày khác, chưa chọn mà bấm lưu, sửa, bỏ; một người, nhiều
  người; trùng ngày giỗ khác; Trang chủ trước 7 ngày, hôm trước, đúng ngày; lời trong văn khấn; nhớ ra ngày của người
  cuối; tệp lịch; bản sao; dữ liệu hỏng.
- Giỗ chung, chạm thật (Chrome, năm cỡ màn hình): chạm đúp từng nút, dùng bàn phím. Chạm đúp nút "Xoá ngày giỗ này", sáu
  cỡ màn hình, ba cỡ chữ: hộp hỏi còn nguyên.
- Giỗ chung, thông báo lúc trang đã đóng (Chrome, máy chủ giả): còn 7, 3, 1 ngày và đúng ngày thì báo đúng; còn 5 ngày,
  hay chưa chọn ngày, thì nhắc tụng như thường.
- 280 tới 1440 px và điện thoại xoay ngang, bốn cỡ chữ, nền tối và nền sáng, mọi bước của phần nói và của giỗ chung.
  axe-core không báo lỗi.
- Tên in đậm, danh sách thu gọn (31/12/2026): 60.000 cách ghép người, giỗ chung và các lễ, câu gọi tên giống bản trước
  từng chữ. Trên bản build (Chrome): giỗ còn xa, còn 3 ngày, đúng ngày; mở, thu danh sách, chạm đúp, dùng bàn phím; thêm
  người lúc danh sách đang thu và đang mở; sửa, xoá hết; chưa ghi ai; người chưa nhớ ngày; 320 tới 1440 px; axe-core nền
  tối và nền sáng. Nhà có bảy người thì thẻ ở Cài đặt cao 441 px, trước là 1.511 px.

- [ ] Điện thoại thật: mở bảng "Thêm ngày giỗ", chạm một ngày trên lịch, bấm mũi tên đổi tháng, chọn năm khác; xem chữ có
  rõ, ô có dễ chạm không.
- [ ] Điện thoại thật: ở bảng "Thêm ngày giỗ", gõ một tên, chạm ô "Không nhớ ngày giỗ" rồi "Lưu tên"; đóng trang, mở lại
  xem tên còn trong danh sách không.
- [ ] Điện thoại thật: có một tên chưa nhớ ngày rồi thì bấm "Chọn ngày giỗ chung", chọn một ngày, "Lưu ngày giỗ chung";
  xem nút "Ngày giỗ trong nhà" ở Trang chủ có hiện giỗ đó không.
- [ ] iPhone thật (Safari): bấm "Bấm rồi nói ngày giỗ", nói "Giỗ ông nội ngày mười lăm tháng ba", xem có hiện đúng không.
  Rồi thử chỉ nói "bà nội", xem trang có hỏi tiếp ngày và nghe luôn không. Không ra chữ thì mở trang với `?chandoan=giong`.
- [ ] Android thật (Chrome): như trên.
- [ ] Điện thoại thật: ghi một ngày giỗ vào ngày mai, xem thẻ Hôm nay và thông báo tới giờ nhắc có báo "Mai là giỗ…"
  không.
- [ ] Điện thoại thật, đang bật nhắc mỗi ngày: ghi một ngày giỗ đúng 7 ngày nữa, tới giờ nhắc xem có báo "Còn 7 ngày nữa
  là giỗ…" không.
- [ ] Lịch của iPhone, Android: bấm "Thêm vào lịch" khi đã ghi ngày giỗ, xem trong lịch có đủ bốn hôm không: còn 7 ngày, còn
  3 ngày, mai là giỗ, và ngày giỗ.

## Tìm theo tên bác hay gọi, ngày vía Quan Âm, lễ 49 ngày, giữ lại ngày giỗ

Bốn việc người dùng duyệt (29/12/2026) sau lần xem lại cả trang. Bản Android, iOS chưa có.

Tìm theo tên bác hay gọi:

- **Vì sao:** ô tìm kiếm chỉ dò chữ trong tên bài. Gõ thử 54 chữ bác hay tìm thì 25 chữ không ra gì: "Quán Thế Âm" không
  ra Chú Đại Bi; "thần chú vãng sanh" cũng không, dù chú này nằm trong Kinh A Di Đà.
- **Tên khác của bài** thì ra đúng bài đó, đứng đầu: "Quán Thế Âm", "Phật Bà" ra Chú Đại Bi và Kinh Cứu Khổ; "Thất Phật
  Dược Sư" ra Danh hiệu Phật Dược Sư; "cúng chúng sinh" ra Nghi thức cúng thí thực.
- **Mục nằm giữa một bài** hiện ở nhóm "Có trong bài tụng": Thần chú Vãng Sanh, Bát Nhã Tâm Kinh, Mười hai lời nguyện
  Quán Thế Âm… Chạm vào là mở bài ngay ở mục đó, chữ đứng yên. Đang tụng dở bài đó ở chỗ khác thì chỗ dở vẫn còn, thẻ
  hỏi tụng tiếp vẫn hiện.
- **Ngày giỗ:** "giỗ", "đám giỗ" ra phần Ngày giỗ trong nhà; "49 ngày", "giỗ đầu", "mới mất" ra chỗ tính lễ (ở dưới).
- "Sanh" với "sinh" coi như một. "Kinh cầu siêu", "lễ Vu Lan" không ra gì thì trang tự tìm "cầu siêu", "Vu Lan".
- **Vẫn không ra** vì trang chưa có lời: Phổ Môn, Kim Cang, ông Táo, nhập trạch, khai trương… Còn "Chú Lăng Nghiêm" thì
  chỉ có câu tâm chú trong Kinh Cứu Khổ, thẻ ghi rõ như vậy.

Ngày vía Quan Âm, lễ Phật thành đạo:

- **19/2, 19/6, 19/9 âm lịch** là vía Đức Bồ Tát Quán Thế Âm
  ([Báo Pháp luật Việt Nam](https://baophapluat.vn/y-nghia-cua-ngay-via-duc-bo-tat-quan-the-am.html)): thẻ Hôm nay mời
  tụng Chú Đại Bi, có nút "Tụng ngay".
- **Mùng 8 tháng Chạp** là lễ Phật thành đạo
  ([Báo Đại biểu Nhân dân](https://daibieunhandan.vn/hoc-vien-phat-giao-viet-nam-to-chuc-le-kinh-mung-duc-phat-thanh-dao-nam-2026-10404946.html)):
  mời tụng cầu an, như Lễ Phật Đản. Bốn ngày sắp tới là 15/1, 26/3, 22/7 và 18/10/2027.
- Thông báo và tệp lịch cũng có các ngày này. Ai đã "Thêm vào lịch" từ trước thì phải bấm lại một lần mới có.
- **Máy chủ nhắc tụng chưa được đưa lên lại:** ai bỏ "Nhắc mỗi ngày", chỉ để nhắc ngày rằm, mùng 1, ngày vía, thì bốn
  ngày này chưa có thông báo (Trang chủ vẫn báo). Ai để nhắc mỗi ngày thì có ngay.

Người mới mất, lễ 49 ngày, 100 ngày và giỗ đầu:

- **Bác ghi ngày mất, trang tính sẵn ba lễ:** ở bảng "Thêm ngày giỗ" đánh dấu ô "Mới mất, chưa tới giỗ đầu", rồi chọn
  ngày mất trên lịch, ở hai ô ngày tháng âm lịch, hay nói: "Ông nội mất ngày hai mươi tháng mười". Mất ngày 28/11/2026
  thì lễ 49 ngày là Thứ Sáu, 15/1/2027, lễ 100 ngày là Chủ Nhật, 7/3/2027, giỗ đầu là Thứ Tư, 17/11/2027.
- **Cách tính:** ngày mất là ngày thứ nhất, theo cách phổ biến
  ([49 ngày](https://www.thegioididong.com/hoi-dap/van-khan-49-ngay-1604089),
  [100 ngày](https://www.thegioididong.com/hoi-dap/van-khan-100-ngay-1604092)); giỗ đầu là lần đầu ngày mất âm lịch trở
  lại. Mỗi nhà, mỗi vùng cúng một khác, nên nút "Đổi ngày cúng" dời được từng lễ sớm hay muộn, và trang không nói ngày
  nào mới đúng. Dời giỗ đầu thì giỗ các năm sau theo ngày đã dời.
- **Nhắc như ngày giỗ:** trước 7 ngày, 3 ngày, 1 ngày và đúng ngày, ở Trang chủ, thông báo và tệp lịch: "Mai là lễ 49
  ngày của ông nội". Qua giỗ đầu thì thành một ngày giỗ như của mọi người.
- **Lễ 49 ngày, 100 ngày không mời đọc Văn khấn Gia tiên**, vì bài đó khấn ngày giỗ; trang chưa có lời khấn riêng cho
  hai lễ này. Giỗ đầu thì có mời, lời khấn đọc "là ngày giỗ đầu của ông nội".

Giữ lại ngày giỗ:

- **Thẻ nhắc gửi bản sao** ở Trang chủ nay hiện cả khi bác đã ghi từ ba người trong Ngày giỗ trong nhà, với tên "Giữ lại
  những ngày giỗ bác đã ghi". Trước chỉ đếm bài đã lưu và ngày công phu, nên bác ghi tám ngày giỗ mà không ai nhắc.
- **Hộp "Lấy lại bản sao của bác?"** kể cả ngày giỗ có trong bản sao, và nói rõ ngày giỗ đang có trên máy sẽ bị thay.
  Trước đây bản sao chỉ có ngày giỗ thì hộp ghi "chưa có bài nào được lưu", bác dễ tưởng bản sao trống mà bỏ.

Cách làm:

- Các tên để tìm ở `src/domain/searchNames.ts`, `search.ts` dùng tới. Không ra gì mới thử bỏ chữ đầu, đổi "sanh",
  "sinh"; khi đó phải khớp nguyên chữ, đúng dấu, và không tìm bằng một chữ lẻ, kẻo "cúng xe" ra bài có chữ "xem".
- `openChantSection` (`src/app/actions.ts`) mở bài tới đúng mục.
- Người mới mất vẫn là một dòng của `nk.memorialDays`, có thêm `died` (ngày mất, dương lịch) và `moved` (dời mấy ngày):
  thẻ trình duyệt còn chạy bản trước vẫn đọc được như một ngày giỗ. Ba lễ không lưu mà tính ra (`ritesOf` trong
  `src/domain/memorialDays.ts`), nối vào `remindedMemorials`, nên chỗ nào nhắc giỗ là có luôn. Phần hiện ba lễ ở
  `src/ui/components/MemorialRites.tsx`.

Đã thử:

- Tìm kiếm, so bản trước với bản này: 272 chữ, gõ có dấu và không dấu. Chữ nào trước đây ra thì nay vẫn ra. Trong 54 chữ
  ở trên còn 16 chữ không ra: bài trang chưa có, hay tên chức năng ("hẹn giờ").
- Ngày vía: 6.935 ngày liền, chỉ thêm đúng 76 ngày vía mới, các ngày khác giống từng chữ.
- Nhà không có người mới mất: 90 nhà ghép ngẫu nhiên, lời nhắc và tệp lịch giống bản trước từng chữ, trừ ngày vía mới.
- Người mới mất: 1.500 ngày mất chọn ngẫu nhiên, có 41 ngày trong tháng nhuận, 29 ngày là ngày 30. Đúng ba lễ, đúng
  4.799 hôm có nhắc, không thiếu, không thừa. 108 bản ghi hỏng không làm trang lỗi.
- Trên bản build (Chrome, 320 px chữ to nhất, 390 px, 1440 px, nền tối và nền sáng, có cả bàn phím): tìm rồi mở tới mục;
  ghi bằng lịch, bằng hai ô, bằng giọng nói (bộ nghe giả); dời lễ, sửa, xoá; Trang chủ trước lễ 7 ngày, 1 ngày, đúng
  ngày, giỗ đầu và sau đó; bốn ngày vía; gửi và lấy lại bản sao; tệp lịch. axe-core không báo lỗi.
- Thông báo lúc trang đã đóng (Chrome, máy chủ giả): lễ 49 ngày, giỗ đầu, vía Quan Âm đều ghi đúng.

- [ ] Điện thoại thật: gõ hay nói "thần chú vãng sanh" ở ô tìm kiếm, chạm thẻ, xem có mở đúng mục không.
- [ ] Điện thoại thật: đánh dấu "Mới mất, chưa tới giỗ đầu", chọn hay nói ngày mất, xem ba lễ hiện ra có dễ đọc không.
- [ ] Đưa `push-server` lên lại khi người dùng bảo, để ai chỉ nhắc ngày rằm, ngày vía cũng được nhắc bốn ngày mới.

## Hai tờ lịch vẽ theo ảnh mẫu

Người dùng đưa ảnh một tờ lịch (26/12/2026), nhờ làm lịch ghi ngày giỗ và lịch công phu (mở từ dòng "ngày tụng liên tiếp"
ở Trang chủ, và nằm trong bảng tụng xong) giống như vậy. Trước đó hai lịch vẽ khác nhau.

- **Theo ảnh mẫu:** giấy màu kem, thanh thứ màu nâu, số to là ngày dương, số nhỏ là ngày âm, Chủ nhật, mùng 1 và rằm chữ
  vàng, hoa sen và sóng ở đáy; tháng, năm chọn ngay ở đầu lịch. Giao diện tối hay sáng thì tờ lịch vẫn một màu.
- **Khác ảnh mẫu, cho bác mắt kém đọc được:** chữ vàng đậm hơn trong ảnh; số trong ô vàng màu nâu đậm chứ không trắng, vì
  chữ trắng trên màu vàng đó chỉ tương phản 2,1 lần, chuẩn cho chữ to là 3. Hôm nay là ô màu đào có viền vàng.
- **Lịch công phu:** ô vàng là ngày đã tụng. Trước chỉ xem được tháng này; nay lùi lại được các tháng trước, tới đầu năm
  đầu tiên có ghi (và luôn xem được cả năm ngoái), dưới lịch ghi số ngày, số giờ đã tụng của tháng đang xem. Các tháng
  sau thì chưa mở được. Trang nhớ 400 ngày tụng gần nhất, như trước.
- **Lịch ghi ngày giỗ:** ô vàng là ngày đang chọn, còn lại dùng như trước.

Cách làm: `src/ui/components/LunarCalendar.tsx` vẽ tờ lịch, hoa sen và sóng ở `LunarCalendarArt.tsx`;
`PracticeCalendar.tsx` thêm chú thích và thẻ ghi số ngày. Cỡ chữ bên trong tính theo bề ngang tờ lịch, nên lịch nằm ở
bảng rộng hay hẹp đều vừa. Lịch âm dương xem hằng ngày (mục dưới) cũng dùng tờ lịch này.

Đã thử trên bản build: đổi tháng, năm bằng mũi tên và ô chọn, tháng đầu và tháng cuối, sang năm mới, chưa tụng ngày nào,
nhiều năm; đi bằng phím mũi tên, trình đọc màn hình. 120 cảnh từ 320 tới 1440 px và điện thoại xoay ngang, bốn cỡ chữ:
không tràn, chữ từ 14 px, ô chạm của lịch ngày giỗ từ 38 × 46 px. axe-core không báo lỗi ở nền tối, nền sáng.

- [ ] Điện thoại thật: chạm dòng "ngày tụng liên tiếp" ở Trang chủ, bấm mũi tên lùi vài tháng, chọn tháng, năm; xem số có
  rõ không, có đúng với lịch treo tường ở nhà không.

## Văn khấn Giao thừa, lịch âm dương xem hằng ngày

Hai việc người dùng nhờ (29/12/2026). Bản Android, iOS chưa có.

Văn khấn Giao thừa (`#/van-khan/giao-thua`):

- **Lời người dùng đưa.** Người dùng gọi là văn khấn ông Công ông Táo, nhưng lời là bài cúng giao thừa ngoài trời ("Nay
  là phút giao thừa năm… chuyển sang năm…"), nên trang ghi đúng tên bài, kẻo bác đọc nhầm vào ngày 23 tháng Chạp. Bài
  cúng ông Công ông Táo thì trang chưa có.
- **Năm nào đọc cũng đúng năm đó:** tên hai năm ("Bính Ngọ chuyển sang năm Đinh Mùi") và ba vị quan của mỗi năm (Hành
  khiển, Hành binh, Phán quan) tự đổi, mười hai năm một vòng. Năm Ngọ, năm Mùi theo lời người dùng đưa; mười năm kia
  theo bảng đăng trên
  [Thể thao & Văn hóa](https://thethaovanhoa.vn/cung-giao-thua-tet-binh-than-2016-khac-gi-moi-nam-20160206231432089.htm),
  [VietNamNet](https://infonet.vietnamnet.vn/vuong-hieu-12-vi-hanh-khien-va-phan-quan-theo-tung-con-giap-129230.html),
  [Znews](https://znews.vn/le-tru-tich-va-chuyen-ban-giao-cu-moi-trong-dem-giao-thua-post1395624.html); có nơi chép khác
  vài tên. Sang tháng Giêng thì bài vẫn là giao thừa vừa qua, vì bác khấn lúc sang canh thì máy đã ghi mùng 1.
- **Sửa một chữ trong lời được đưa:** "Quan cũ về triều để khuyết lưu phúc lưu ân" thành "về triều đế khuyết, lưu phúc
  lưu ân" (đế khuyết là cung vua), như [VOH](https://voh.com.vn/thuong-thuc/van-khan-giao-thua-511672.html) và
  [Báo Hà Tĩnh](https://baohatinh.vn/van-khan-giao-thua-tet-at-ty-nam-2025-day-du-chuan-xac-va-ngan-gon-nhat-post281860.html)
  đăng.
- **Năm sinh** có chỗ trống riêng trong bài này: chạm vào để ghi hay nói, chưa ghi thì bài nhắc "tự nói năm sinh". Các
  bài khác vẫn đọc năm sinh ngay sau tên.
- Từ 31/12/2026, đêm giao thừa thì thẻ Hôm nay ở Trang chủ có nút mở thẳng bài này (mục ngay dưới).

Lịch âm dương:

- **Vì sao:** Trang chủ chỉ ghi ngày âm của hôm nay. Bác muốn biết một ngày khác là ngày âm nào thì chưa có chỗ xem.
- **Mở từ dòng ngày âm** ở thẻ Hôm nay, nay có chữ "Xem lịch", hay gõ "lịch âm", "xem lịch" ở ô tìm kiếm. Trang chủ
  không thêm nút mới.
- **Chạm một ngày** thì thẻ ở dưới ghi ngày đó là ngày âm nào, năm gì, còn mấy ngày nữa hay đã qua mấy ngày, có lễ gì,
  giỗ ai. Nút "Về hôm nay" đưa lịch về tháng này. Lần nào mở lịch cũng là hôm nay.
- **Dấu trên lịch:** chấm tròn ở góc phải là rằm, mùng 1, ngày vía; hình thoi ở góc trái là ngày giỗ nhà mình. Khác cả
  hình lẫn chỗ, nên bác khó phân biệt màu vẫn nhận ra. Danh sách "Trong tháng…" ở dưới ghi tên từng ngày.
- **Xem được từ tháng 1/1900 tới tháng 12/2050**, vì từ năm 2054 cách tính ngày âm có ngày sai. Trước năm 1976 thì thẻ
  nhắc lịch in hồi đó có tháng lệch một ngày, như ở bảng ghi ngày giỗ.
- **Tháng đã qua hơn một năm thì không ghi ngày giỗ:** trang không biết các cụ mất năm nào, kẻo lịch năm 1975 lại có giỗ
  của người khi đó còn sống.

Cách làm:

- `src/data/vanKhan.json` giữ văn khấn chỉ có ở bản web, `withWebOnly` (`src/data/catalog.ts`) ghép vào sau các bài chép
  từ Android. `src/domain/newYearEve.ts` cho biết đang là giao thừa năm nào, các vị quan là ai;
  `src/domain/prayerFill.ts` điền vào bài.
- `src/ui/components/DayCalendar.tsx` là bảng lịch, dùng lại tờ lịch ở mục trên, thêm `badges` để đánh dấu ngày.
  `src/domain/dayEvents.ts` cho biết trong tháng có những ngày nào, lấy từ `specialDays.ts` và `remindedMemorials`.
- Điện thoại thấp thì chọn ngày xong bảng tự kéo thẻ lên cho bác thấy, và bỏ qua cú chạm tới ngay sau đó, kẻo bác chạm
  đúp lại trúng ngày khác.

Đã thử:

- Lời khấn so với lời người dùng đưa: 424 chữ, chỉ khác chữ "đế". Các ngày quanh giao thừa từ 2026 tới 2033 đều ra đúng
  năm. Lời các bài khấn, bài tụng cũ sau khi điền tên, ngày: 8.261 dòng, 12 trường hợp, giống bản trước từng chữ.
- Lịch: 55.152 ngày từ 1900 tới 2050 nối nhau, không sót ngày nào; mùng 1 Tết của mười năm đúng ngày; ngày giỗ trên lịch
  khớp với phần nhắc giỗ trong 60 tháng.
- Tìm kiếm, so bản trước với bản này: 272 chữ, gõ có dấu và không dấu, chữ nào trước đây ra thì nay vẫn ra. Trong 54 chữ
  hay tìm (mục trên) còn 14 chữ không ra.
- Trên bản build (Chrome, từ 320 px chữ to nhất tới 1440 px, nền tối và nền sáng): đổi tháng, chạm đúp, bàn phím, nút
  quay lại, tháng nhuận, hai đầu lịch; mở bài khấn, chữ tự chạy, ghi năm sinh, gửi cho người thân, mở từ đường dẫn. Ép
  trình duyệt chậm 6 lần thì không rơi cú chạm nào. axe-core không báo lỗi.

- [ ] Điện thoại thật: chạm dòng ngày âm ở Trang chủ, chạm vài ngày, đổi vài tháng; xem dấu có dễ thấy không, ngày có
  đúng với lịch treo tường ở nhà không.
- [ ] Điện thoại thật: mở Văn khấn Giao thừa, chạm chỗ năm sinh rồi nói, xem bài có điền đúng không.

## Tìm bằng câu nói, đêm giao thừa, màn đầu tiên, chữ to hơn, nối bài tụng với bài nghe

Năm việc người dùng duyệt (31/12/2026) sau lần xem lại cả trang. Bản Android, iOS chưa có.

Tìm bằng câu nói (`src/domain/searchRequest.ts`, `src/domain/search.ts`):

- **Vì sao:** bấm micro thì bác hay nói như nhờ người khác: "mở kinh Địa Tạng", "cho tôi nghe kinh Dược Sư với". Danh
  mục không có những chữ nhờ đó. Thử 187 câu như vậy thì 122 câu không ra bài nào.
- **Trang bỏ các chữ nhờ rồi tìm theo tên bài còn lại:** còn 17 câu không ra, phần lớn vì trang không có bài đó ("ông
  Táo", "lễ cưới", "ngày tốt"). Cả câu đã là tên một bài, hay hỏi lịch ("xem lịch"), thì tìm nguyên câu như cũ.
- **Có chữ "nghe" thì bài kinh nghe đứng trên bài tụng;** "mở", "tìm" thì bài tụng vẫn đứng trước. Nói tên thầy, như
  "nghe thầy Trí Quảng giảng", thì ra các bài của thầy đó.

Đêm giao thừa (`newYearNight` trong `src/domain/newYearEve.ts`, `PrayersToday` trong `src/ui/screens/HomeToday.tsx`):

- Ngày cuối tháng Chạp (sắp tới là 5/2/2027), thẻ Hôm nay ghi "Đêm nay giao thừa, mai là mùng 1 Tết", có nút "Văn khấn
  Giao thừa" mở thẳng bài. Trước đây thẻ chỉ ghi "Mai là mùng 1 tháng Giêng", bác phải tự đi tìm.
- Nút còn tới 4 giờ sáng mùng 1, vì bác khấn lúc sang canh thì máy đã ghi mùng 1.

Màn đầu tiên của Trang chủ:

- **Vì sao:** người mới mở trang chỉ thấy ảnh, ngày âm và "0 ngày tụng liên tiếp". Trên máy 360 x 664, hàng nút tới
  nhanh đầu tiên nằm ở 983 px mà màn hình chỉ thấy tới 588 px; trên iPhone, nút vàng che từ 488 px.
- **Các nút tới nhanh lên gần đầu trang:** câu hỏi cỡ chữ xuống dưới các nút; hàng công phu chỉ hiện khi bác đã tụng ít
  nhất một ngày; trên điện thoại thu các khoảng hở quanh ảnh và thẻ. Hàng nút đầu nay ở 526 px: máy 360 x 664 thấy trọn
  hai nút, từ 384 x 730 thấy bốn nút.
- **Khung ảnh Đức Phật giữ nguyên chiều cao,** thẻ nằm sát dưới chân ảnh. Bớt chiều cao thêm nữa thì mất tay Đức Phật.
  Chữ vẫn cách vầng hào quang ít nhất 13 px như trước.
- **iPhone: nút vàng chờ bác kéo trang (24 px) hay mở màn khác mới hiện** (`watchFirstMove` trong
  `src/app/installNudge.ts`), rồi ở lại. Android giữ như cũ, vì lần đầu mở trang thì trình duyệt cũng chừng nửa phút sau
  mới sẵn sàng.

Chữ phụ 16 px:

- Ngày âm, thời lượng, tên người tụng, lời giải thích, chữ trên nút từ 14 px lên 16 px ở cỡ "Vừa" (`theme.css`:
  title-small, body-medium, label-large, các nút), theo lời khuyên chữ ít nhất 12 point cho người lớn tuổi
  ([NN/g](https://www.nngroup.com/articles/usability-seniors-improvements/)). Trước đây 71% chữ trong Cài đặt, 38% ở Của
  tôi, 30% ở Trang chủ nhỏ hơn 16 px; nay không còn. Nút chọn trong Cài đặt cao 48 px thay cho 40 px.
- Số và đơn vị nằm chung một dòng: "46 phút" không còn ngắt thành "46" rồi "phút" (dấu cách không ngắt trong
  `formatLength`, `approxDurationLabel`).
- Còn nhỏ hơn 16 px: dòng ghi nguồn ảnh (12 px), số trên tờ lịch (từ 14 px), và vài nhãn phải nằm một dòng trên máy hẹp
  (thanh điều hướng, hàng nút dưới cùng màn đang phát, thẻ "Nghe tiếp từ…": 14–15 px ở máy 320 px).

Nối bài tụng với bài nghe (`src/data/sutraPairs.ts`):

- Kinh Địa Tạng, Kinh A Di Đà, Kinh Dược Sư có cả lời để tụng lẫn bài để nghe, mà trước đây muốn đổi qua lại thì phải ra
  ngoài tìm. Nay đầu bài tụng có nút "Nghe kinh này", màn đang phát và đầu chủ đề Kinh Địa Tạng có nút "Tụng kinh này".
- **"Nghe kinh này":** chữ đang chạy thì dừng, phát tiếp phần đang nghe dở, hết bộ kinh thì thôi, không sang bài khác
  của chủ đề.
- **"Tụng kinh này":** tiếng kinh vẫn phát tới khi bác bấm "Tự chạy" hay "Câu tiếp". Vừa từ bài đó sang nghe thì về lại
  đúng bài, không mở thêm màn.
- Lời dịch của bài tụng có khi khác lời đọc, nên trang không hứa là chữ chạy khớp tiếng.

Đã thử trên bản build, bằng trình duyệt trên máy tính giả làm điện thoại:

- 33 màn và bảng, chín khổ và cỡ chữ từ 320 tới 1440 px, so với bản trước. Thẻ "Nghe tiếp từ…", thẻ hỏi cỡ chữ, bảng gửi
  trước đây bị cắt chữ ở vài khổ thì nay hết. Chật hơn trước có hai chỗ: dòng "Đã tụng…" ở đầu màn đọc (máy 320 px, hay
  360 px chọn chữ to, thì tên phần đang tụng bị cắt bớt), và thanh phát nhỏ (máy 412 px thì tên bài dài lấy cả hai hàng,
  không còn chỗ ghi người tụng, như các máy hẹp hơn từ trước).
- Các đường qua lại giữa bài tụng và bài nghe, nút quay lại, tiêu điểm; giao thừa ở bảy thời điểm từ 4/2 tới 6/2/2027;
  kéo trang bằng ngón tay cho nút vàng hiện; 39 nơi mở trang vẫn chỉ đúng các bước như bản trước.
- Trong WebKit (bộ máy của Safari): lệnh phát nằm ngay trong cú chạm, đúng điều Safari đòi để phát có tiếng.
- Tìm kiếm: 407 tên trong danh mục, mỗi tên gõ sáu kiểu, chỉ 8 trong 2.442 lần ra khác bản trước: tên hai vị thầy nay có
  thêm các bài giảng của thầy, xếp dưới tiểu sử.
- axe-core không báo lỗi ở mười màn, nền tối và nền sáng, và ở màn đang phát, hai bảng của nó.

- [ ] iPhone: mở Trang chủ chưa thấy nút vàng, kéo trang thì hiện; ở Kinh A Di Đà bấm "Nghe kinh này" là có tiếng ngay.
- [ ] Điện thoại thật: bấm micro ở Tìm kiếm, nói "mở kinh Địa Tạng", rồi "cho tôi nghe kinh Dược Sư".
- [ ] Đêm 5/2/2027: thẻ Hôm nay có nút "Văn khấn Giao thừa", qua nửa đêm vẫn còn.

## Văn cúng đọc nơi đang cúng

Người dùng nhờ (31/12/2026): ba bài văn cúng phải đọc nơi đang cúng lúc đó, không lấy nơi ở trong Cài đặt; vào bài thì
hỏi, cho bác nói hoặc chọn trên bản đồ. Bản Android, iOS chưa có.

Vì sao: Nghi thức cúng thí thực đọc nơi ở trong Cài đặt, mà có khi bác cúng ở chùa hay ngoài bờ sông. Bài cầu siêu và Kệ
phóng sinh thì không có câu nào đọc nơi cúng.

- **Mở bài là hỏi "Bác đang cúng ở đâu?"** (`PlaceCard` trong `src/ui/screens/ChantScreen.tsx`): nói hay gõ, "Lấy chỗ
  bác đang đứng", "Như lần trước: …", "Tại nhà" (đọc "tại tư gia" và nơi ở), "Để sau". Lần nào mở cũng hỏi, trừ khi tụng
  tiếp chỗ dở. Hỏi trước câu "Tụng tiếp", vì bấm "Tụng từ đầu" là chữ chạy tới câu thưa ngay.
- **Hỏi bằng thẻ ở đáy màn hình, không tự mở bảng nói:** bảng mở khi bác chưa chạm gì thì Chrome không tính là một bước,
  bấm quay lại là ra khỏi bài.
- **Đổi nơi cúng:** nút "Nơi cúng: … Đổi" ở đầu bài, hay chạm vào tên nơi đó trong bài.
- **Không đụng tới nơi ở trong Cài đặt.** Nơi cúng gần nhất nằm ở `nk.offeringPlace` (của riêng máy, không vào bản sao),
  chỉ để gợi ý, không tự điền vào bài. Bác trả lời một lần thì dùng trong 6 giờ, kể cả qua nửa đêm; để trang mở lâu hơn
  thì hỏi lại.
- **Bác nói cả câu cũng hiểu** (`src/domain/offeringPlace.ts`): "tôi đang ở bờ sông Hàn ạ" thành "bờ sông Hàn"; "ở nhà",
  "tư gia" là nhà bác. Cúng thí thực ở chùa thì đọc "tại nhà linh chùa Phật Quang" như trong sách.
- **Hai bài không có chỗ đọc nơi cúng thì trang thêm một câu,** kèm ghi chú trong ngoặc (không đọc thành lời) là câu này
  do Nghe Kinh thêm vào:
  - Cầu siêu, đầu phần Lời nguyện: "Hôm nay là ngày…… tháng…… năm…… tại…… chúng con phát nguyện tụng bài sám cầu siêu
    cho các hương linh chết nước."
  - Kệ phóng sinh, sau ba câu "Nam Mô": "Hôm nay là ngày…… tháng…… năm…… tại…… chúng con phát nguyện phóng sinh."
- **Điền lại giữa chừng thì chữ đứng yên ở câu đang tụng** (`sameWordAs` trong `src/domain/readingText.ts`). Trước đây
  câu dài ra hay ngắn lại là chữ nhảy sang câu khác, Lương Hoàng Sám cũng bị khi đổi họ tên.

### Nút "Lấy chỗ bác đang đứng"

Người dùng chọn cách này (31/12/2026), đồng ý gửi toạ độ của bác tới máy chủ OpenStreetMap. Không dùng Google Maps vì
cần khoá API và tài khoản có thanh toán ([Google](https://developers.google.com/maps/get-started)).

- **Có ở đâu:** thẻ hỏi đầu bài, và bảng nói mở từ nút "Đổi" hay từ tên nơi cúng trong bài. Chỉ ba bài văn cúng có.
- **Bấm vào thì:** trình duyệt hỏi bác có cho xem vị trí không; trang hỏi bản đồ chỗ đó là phường, xã nào, rồi hiện tên,
  như "phường An Hải, Đà Nẵng", để bác xem lại. Bác sửa, hay gõ thêm tên chùa, bờ sông; bấm "Đúng rồi, lưu" mới vào bài.
- **Gửi đi những gì:** chỉ toạ độ, làm tròn còn khoảng 11 mét, vào lúc bác bấm. Trang không lưu toạ độ, chỉ nhớ tên nơi
  cúng như khi nói hay gõ.
- **Hỏi thế nào** (`src/app/whereAmI.ts`): hỏi ranh giới phường, xã trước (zoom 12). Bãi biển nằm ngoài ranh giới đó,
  chỉ ra tên tỉnh, nên hỏi thêm lượt nữa theo con đường gần nhất (zoom 17). Mức khác thì không chắc: zoom 14 ở Chùa
  Hương mất tên xã, zoom 17 ở Cầu Rồng ra cùng lúc hai phường.
- **Ghi tên thế nào** (`src/domain/mapPlace.ts`): tìm theo chữ đầu của tên ("Phường", "Xã", "Đặc khu", "Tỉnh"), vì
  OpenStreetMap để phường, tỉnh mỗi nơi ở một ô khác nhau. Ở nước ngoài thì ghi thành phố và nước.
- **Không tìm được** thì bảng nói vì sao (chưa cho phép, máy không biết vị trí, mất mạng, bản đồ bận, chỗ không có tên),
  các nút nói, gõ vẫn ở đó. Máy chặn sẵn thì hiện các bước bật lại, xem "Trên iPhone" ở dưới.
- Thẻ hỏi có thêm một nút nên xếp gọn lại: màn thấp bỏ dòng giải thích, máy xoay ngang thì hai nút một hàng.

Máy chủ này dùng chung, chạy nhờ quyên góp. Phải giữ đúng
[quy định của họ](https://operations.osmfoundation.org/policies/nominatim/):

- **Cả trang cộng lại không quá 1 lượt hỏi mỗi giây.** Chỉ hỏi khi bác bấm; mỗi máy hai lượt cách nhau hơn một giây; vẫn
  đứng đó thì dùng lại tên vừa tìm; họ từ chối thì không hỏi dồn. Trang đông người dùng hơn thì phải dựng máy chủ trung
  gian có nhớ đệm, hay đổi sang dịch vụ khác.
- **Ghi nguồn** "© OpenStreetMap" ngay dưới tên tìm được.
- **Tắt được ngay khi họ yêu cầu:** sửa `public/data/ban-do.json` thành `{ "reverse": null }` rồi commit, push. Trang
  đọc lại tệp này mỗi lần bác bấm, và service worker không lưu sẵn nó (`globIgnores`), nên trang vừa đăng xong là mọi
  máy theo, không phải chờ bác tải bản mới. Đổi sang máy chủ khác cùng kiểu Nominatim cũng ở tệp này.

**Trên iPhone.** Người dùng báo hai lần là nút này không chạy trên iPhone, mở từ biểu tượng trên màn hình chính
(31/12/2026). Lần đầu bảng chỉ báo "chưa được phép xem vị trí". Lần sau đã bật quyền cho Safari mà bấm vào "không có
hiện tượng gì". Có bốn chỗ hỏng, hai chỗ đầu sửa ở lần đầu, hai chỗ sau ở lần sau:

- **Xin vị trí muộn.** Trang chờ đọc `ban-do.json` xong mới xin, lúc đó đã ra khỏi cú chạm. Safari trên iPhone chỉ hỏi
  bác khi trang xin ngay trong cú chạm, không thì từ chối luôn. Apple không ghi điều này; hai dự án khác gặp và sửa đúng
  như vậy: [workincafe](https://github.com/gibouu/workincafe/pull/105),
  [hushh](https://github.com/hushh-labs/hushh-research/pull/11926). Nay `askPosition()` chạy ngay khi bác bấm, rồi mới
  đọc `ban-do.json`. Bản đồ đang tắt thì máy vẫn hỏi bác, nhưng không gửi gì đi.
- **Bật quyền rồi bấm lại vẫn hỏng.** Safari nhớ lời từ chối tới khi đóng trang
  ([mã nguồn WebKit](https://github.com/WebKit/WebKit/blob/main/Source/WebCore/Modules/geolocation/Geolocation.cpp)); đo
  bằng WebKit thì đúng vậy, còn Chrome thì không. Nay bị từ chối là trang mở sẵn một khung ẩn (`public/vi-tri.html`),
  lần bấm sau xin ở khung đó, máy hỏi lại từ đầu.
- **Chỉ thiếu một công tắc.** Trang mở từ biểu tượng có công tắc riêng, không theo dòng "Trang web Safari": Dịch vụ định
  vị → Dịch vụ hệ thống → "In-App Web Browsing" (có từ [iOS 18.2](https://x.com/mysk_co/status/1882420224370344297)).
  Một dự án khác gặp đúng cảnh này trên iPhone thật: công tắc đó tắt thì biểu tượng bị chặn, còn Safari vẫn xem được
  ([RouteMaker](https://github.com/Macrophage87/RouteMaker/pull/611)). Nay trang chỉ thêm bước này. Trước các bước là
  nút **"Mở bài này bằng Safari"**: bác chạm một cái là sang Safari, đúng bài đang mở, bấm "Lấy chỗ bác đang đứng" ở đó.
- **Bấm lại mà màn hình y như cũ.** Máy từ chối trong vài phần nghìn giây, bảng hiện lại đúng những chữ vừa rồi, trông
  như nút không ăn. Nay "Đang tìm…" hiện ít nhất 0,8 giây, rồi đầu bảng ghi "Vừa thử lại mà iPhone vẫn chặn." Lỗi khác
  lặp lại (mất mạng, bản đồ bận) thì cũng ghi "Vừa thử lại mà vẫn chưa được."

Nút sang Safari dùng đường dẫn `x-safari-https://…` (`leaveForSafariLink` trong `src/app/openInBrowser.ts`). Apple không
ghi cách này, nhưng có dự án đã dùng được trên iPhone thật ([Cove](https://github.com/dwaipayan-g-6158/Cove/pull/26)).
iOS 16 trở xuống không hiểu đường dẫn đó nên không có nút. Quá 3 giây mà Safari chưa mở ra thì trang nhắc bác nói hay
gõ. Đừng khuyên bác xoá biểu tượng rồi thêm lại: ngày giỗ, chỗ đang tụng nằm trong đó, xoá là mất.

Bị từ chối thì trang phân biệt như sau (`src/ui/placeHelp.ts` giữ lời chỉ):

- Sau hơn một giây, lần đầu: bác vừa bấm không cho. Nhắc bấm lại rồi chọn "Cho phép".
- Chưa tới một giây, hay iPhone từ chối lần nữa, hay cả phút không ai trả lời: máy chặn. Hiện các bước bật lại:

| Bác đang mở ở đâu | Trang chỉ gì |
| --- | --- |
| iPhone: Safari | Cài đặt → Quyền riêng tư & Bảo mật → Dịch vụ định vị → Trang web Safari |
| iPhone: biểu tượng màn hình chính | nút "Mở bài này bằng Safari"; hay như trên, rồi Dịch vụ hệ thống → Duyệt web |
| iPhone: Chrome, Zalo, Messenger… | như Safari, nhưng bấm dòng mang tên nơi đó |
| Android: Chrome, biểu tượng màn hình chính | Chrome → ⋮ → Cài đặt → Cài đặt trang web → Vị trí → Không được phép |
| Trong Zalo, Facebook… trên Android | mở trang bằng Chrome |
| Trình duyệt khác | vào phần cài đặt của trình duyệt |

Máy không để tiếng Việt thì tên các mục hiện bằng tiếng Anh. Nguồn (đọc 31/12/2026):
[Apple](https://support.apple.com/vi-vn/102647),
[dòng "Trang web Safari"](https://quantrimang.com/cong-nghe/ngan-yeu-cau-truy-cap-vi-tri-safari-185381),
[bật như vậy thì hết, ở một trang khác](https://github.com/Remote-Falcon/remote-falcon-issue-tracker/issues/230),
["Dịch vụ hệ thống" ở cuối danh sách](https://support.apple.com/vi-vn/guide/iphone/iph3dd5f9be/ios),
[Chrome trên Android](https://support.google.com/chrome/answer/142065?hl=vi&co=GENIE.Platform%3DAndroid).
Chưa thấy nơi nào ghi tên tiếng Việt của "In-App Web Browsing", nên trang chỉ ghi "dòng có chữ “Duyệt web”".

Còn hỏng nữa thì xem nhật ký: chạm năm lần vào dòng "Phiên bản web" cuối tab Cài đặt, bấm lại nút này, rồi bấm "Chép
nhật ký" ở cuối bảng. Nhật ký ghi đời máy, lời từ chối của trình duyệt và số mili giây; không ghi toạ độ, tên chỗ. Có
người báo iOS 26.0.1 ([diễn đàn Apple](https://developer.apple.com/forums/thread/804381), mới đọc được đoạn trích) và
iOS 26.6.2 ([RouteMaker](https://github.com/Macrophage87/RouteMaker/pull/598)) chặn vị trí ở trang mở từ biểu tượng, mở
bằng Safari thì được. Ở iOS 27.3, một người thử trên iPhone thật thì mở từ biểu tượng vẫn lấy được vị trí
([WebKit](https://bugs.webkit.org/show_bug.cgi?id=333241)).

Đã thử trên bản build, bằng trình duyệt trên máy tính giả làm điện thoại (micro giả):

- Đủ các đường: nói, gõ, không nghe được, "Tại nhà" khi có và chưa có nơi ở, "Như lần trước", "Để sau", xoá, tụng tiếp,
  tụng từ đầu, đổi nơi khi chữ đang chạy, qua nửa đêm, để trang mở qua đêm, nút quay lại, bàn phím.
- Mười khổ màn hình từ 320 tới 1440 px, cả màn ngang, năm cỡ chữ, tên nơi dài gần 150 chữ cái; axe-core nền tối và nền
  sáng.
- WebKit (bộ máy của Safari): 16 phép thử, cả khi máy không nghe được giọng nói.
- Bảy bài tụng khác so từng dòng với bản trước, Văn khấn, Cài đặt, đổi số biến Chú Đại Bi: y như cũ.
- Nút "Lấy chỗ bác đang đứng", với vị trí và bản đồ giả: tìm được, bãi biển, nước ngoài, giữa biển, chưa cho phép, máy
  không biết vị trí, vị trí gần đúng, mất mạng, máy chủ tắt, từ chối, treo, "Thôi tìm", đóng bảng giữa chừng; tắt rồi
  bật máy chủ khi trang đang mở. Thẻ hỏi phải cuộn ở ít khổ màn hình hơn bản trước.
- Xin vị trí ngay trong cú chạm, ở cả hai nút; bị chặn, bật quyền rồi bấm lại là ra, không tải lại trang (WebKit và
  Chrome); bác bấm không cho rồi bấm lại; lời chỉ ở chín nơi mở trang trên iPhone, iPad, ba nơi trên Android, và khi
  iPhone để tiếng Anh; khung ẩn khi có service worker, khi nâng cấp từ bản trước, khi chạm thông báo nhắc tụng.
- Giả làm iPhone mở từ biểu tượng (WebKit): bị chặn lần đầu, bấm lại, chạm nút sang Safari mà Safari mở ra hay không mở
  ra, iOS 16; 320 tới 820 px, màn ngang, cỡ chữ lớn nhất, axe-core nền tối và nền sáng. Máy tính không thử được Safari
  thật có mở ra không, và công tắc của iPhone.
- Hỏi thật 26 chỗ công cộng: 23 chỗ ra đủ tên. Phố Hiến thiếu tên tỉnh, giữa vịnh Hạ Long chỉ ra "Vân Đồn", giữa Biển
  Đông không có tên. Có lượt máy chủ treo hơn 12 giây mà hỏi lại thì trả lời trong 1 giây, nên trang chờ 7 giây rồi hỏi
  lại một lần.

- [ ] Điện thoại thật: mở Kệ phóng sinh, bấm "Nói hay gõ nơi cúng", nói nơi đang đứng, xem câu thưa đọc đúng.
- [ ] iPhone thật, mở từ biểu tượng: bấm "Lấy chỗ bác đang đứng" thì máy có hỏi không; bấm "Cho phép", xem tên phường có
  đúng không. Bị chặn thì bấm "Mở bài này bằng Safari": Safari có mở đúng bài không, bấm lại ở đó có ra tên phường
  không.
- [ ] iPhone thật để tiếng Việt: Cài đặt → Quyền riêng tư & Bảo mật → Dịch vụ định vị → Dịch vụ hệ thống, xem dòng
  "In-App Web Browsing" ghi tiếng Việt thế nào. Bật lên rồi bấm lại ở trang mở từ biểu tượng: có ra tên phường không.
- [ ] Android thật, và khi mở trang trong Zalo: bấm "Lấy chỗ bác đang đứng", xem tên phường có đúng không.
- [ ] Người dùng xem lại lời hai câu thêm vào; muốn đổi hay bỏ thì sửa ở `public/data/van-cung/`.
- [ ] Văn khấn: đổi họ tên giữa chừng thì chữ vẫn lùi một câu (có từ trước, `PrayerScreen.tsx` chưa dùng `sameWordAs`).

## Nhẹ máy, dễ nghe tiếp

Người dùng nhờ (26/12/2026) tìm chỗ còn làm cho dễ dùng hơn và đỡ tốn bộ nhớ máy. Đo thì cả trang chỉ chiếm chừng 2 MB.
Chỗ nặng là bài nghe: bài nào nghe quá nửa phút trang cũng cất cả bài vào máy, tới 800 MB, mà 319 trong 331 bài là bài
giảng, trung bình 28 MB, thường chỉ nghe một lần. Bản Android, iOS chưa có những phần dưới đây.

Cất bài nghe (`src/player/audioCache.ts`, `src/app/storedAudio.ts`, `src/ui/components/StoredAudio.tsx`):

- **Bài tụng** (12 bài, cả thảy 396 MB) vẫn tự cất khi nghe quá nửa phút; 60 ngày không nghe thì tự xoá. Tắt được trong
  Cài đặt; máy đang bật tiết kiệm dữ liệu thì không tự cất.
- **Bài giảng** không tự cất nữa. Muốn giữ bài nào thì mở bài đó, bấm "Cất vào máy" ở dưới tên bài: nút ghi "Đang cất
  40%", xong thì ghi "Có sẵn trong máy". Bài đó ở lại tới khi bác xoá. Cất mấy bài một lúc thì bài sau chờ tới lượt.
- **Tối đa 400 MB** (trước đây 800 MB). Đầy thì bài tụng trang tự cất, lâu không nghe nhất, nhường chỗ. Bài bác bấm cất
  đã chiếm hết chỗ thì báo, kèm nút mở danh sách để chọn bài xoá bớt. Mức này đặt thấp sẵn vì trình duyệt chỉ cho trang
  biết hạn mức, tính theo cả bộ nhớ, chứ không cho biết máy còn trống bao nhiêu.
- **Dấu "Có sẵn trong máy"** ở mọi danh sách bài. Mất mạng thì thẻ báo ghi nghe được mấy bài, có nút "Xem bài nghe được".
- **Xoá từng bài:** Cài đặt → "Nghe khi không có mạng" → "Xem, xoá từng bài".
- Bài giảng đã cất theo cách cũ thì tự xoá ở lần đầu mở bản này, có báo một lần. Có mạng thì vẫn nghe như thường.
- **Đang mất mạng thì chưa xoá** bài nào còn nghe được, cả bài giảng cũ lẫn bài tụng 60 ngày không nghe: để tới lần mở
  trang có mạng (sửa 29/12/2026; trước đó mở lúc mất mạng cũng xoá, bác hết bài để nghe mà chưa tải lại được).

Danh sách bài nghe (`src/domain/listening.ts`, `src/ui/screens/CategoryScreen.tsx`):

- **Nút "Nghe tiếp"** ở đầu danh sách, ghi sẵn tên bài: đang nghe dở thì đúng bài đó, đúng chỗ dở; nghe hết rồi thì bài
  kế, bỏ qua bài giảng đã nghe. "Phát từ bài đầu" là nút phụ. Chưa nghe bài nào thì vẫn là "Phát tất cả".
- **Dấu "Đã nghe"** ở bài giảng, "Đang nghe dở · 12:34" ở bài đang dở; đầu danh sách ghi đã nghe mấy bài. Nghe tới 20
  giây cuối là tính đã nghe. Danh sách này ghi ở `nk.heard`, có trong bản sao; máy đã dùng từ trước thì suy ra từ số
  ngày nghe từng bài. Xoá "Nghe gần đây" thì các dấu này vẫn còn.
- **Chọn năm giảng** ở "Pháp thoại Chùa Huê Nghiêm" (204 bài, gần 30 màn hình điện thoại): bấm một năm thì chỉ còn các
  bài năm đó. Chỉ hiện khi bài nào trong danh sách cũng ghi năm.

Mở trang nhẹ hơn:

- **Ảnh Đức Phật ở Trang chủ** có thêm bản AVIF 138 KB, nhìn như bản WebP 300 KB. Máy đời cũ không mở được AVIF (iPhone
  trước iOS 16) thì vẫn dùng bản WebP. `scripts/sync-from-android.mjs` tạo lại bản AVIF mỗi lần chép ảnh.
- **Trình phát YouTube** nằm chờ tốn chừng 57 MB RAM, gần bằng cả trang. Trước đây 30 phút không xem mới bỏ; nay 2 phút,
  và vào màn tụng kinh, văn khấn hay niệm Phật thì bỏ ngay. Lần sau mở video thì dựng lại, vẫn tự phát có tiếng, chậm hơn
  chừng nửa giây. **iPhone giữ như cũ** (dựng sẵn ở Trang chủ, 30 phút): Safari cần trình phát có sẵn mới cho tự phát có
  tiếng.

Màn đang phát: thêm nút "Cất vào máy" thì điện thoại xoay ngang không đủ chỗ, nên xoay ngang nay chia hai cột (trái: lá,
tên bài; phải: thanh tua, các nút). Máy nhỏ mà chọn chữ to nhất thì cuộn được, trước đây hàng nút dưới cùng bị cắt.

Đã thử trên bản build, bằng trình duyệt trên máy tính:

- 30 tình huống: tự cất bài tụng, không tự cất bài giảng, bấm cất, chờ tới lượt, thôi giữa chừng, đứt mạng, hết chỗ, xoá
  từng bài, xoá bài đang phát, 60 ngày không nghe, máy đang có sẵn bài giảng cũ, mất mạng, nghe tiếp, đã nghe, chọn năm.
- Cất thật một bài giảng từ archive.org (3,3 MB) rồi phát lại từ máy, tua tới tua lui: không hỏi lại archive.org.
- Mở trang lúc mất mạng, máy chủ cũng tắt (29/12/2026): bài giảng cũ, bài tụng lâu không nghe còn đủ, chạm là nghe được;
  bài trình duyệt đã xoá thì ra khỏi danh sách. Lần mở sau có mạng mới dọn, có báo. Máy đang dùng bản trước, lên bản này
  rồi mở lần đầu lúc mất mạng cũng vậy. Mở lúc có mạng thì dọn giống hệt bản trước.
- 32 phép thử cách chọn bài nghe tiếp và năm giảng, trên cả danh mục.
- Video, bằng Chrome 159 giả điện thoại Android, để nguyên cách chặn tự phát: bốn chủ đề video chạm một lần là phát có
  tiếng, kể cả khi trình phát vừa bị bỏ vì niệm Phật, tụng kinh hay để không lâu. Giả làm Safari thì trình phát được giữ
  nguyên.
- 320 tới 1440 px, xoay ngang, chữ "Vừa" tới "To nhất", nền tối và nền sáng. axe-core không báo lỗi ở bảy trạng thái
  mới, cả hai nền.

- [ ] Xiaomi và iPhone: mở một bài giảng, bấm "Cất vào máy", chờ xong rồi tắt mạng, mở lại bài đó từ "Xem bài nghe được":
  nghe được, tua được.
- [ ] Xiaomi: xem một video ở "Chủ đề", vào tụng kinh, quay lại mở chủ đề khác: video vẫn tự phát có tiếng.

## Nhắc tụng kinh đúng giờ bằng thông báo

Cài đặt → "Nhắc tụng kinh" → **"Bật thông báo nhắc tụng"**: tới giờ, điện thoại hiện thông báo của Nghe Kinh, kể cả khi
đã đóng trang. Chạm vào là mở đúng bài, tụng tiếp ngay chỗ dở. Bật rồi thì thẻ có nút "Gửi thử" và "Tắt nhắc"; đổi giờ,
đổi ngày thì tự lưu, kể cả khi đổi xong là khoá máy hay đóng trang ngay.

**Lời nhắc** thân thiện, gọi tên người tụng (người dùng yêu cầu 24/12/2026; bản Android vẫn là "Đến giờ tụng kinh"):

> **Bác An ơi, đến giờ tụng kinh rồi ạ**
> Mời bác tụng tiếp Kinh Dược Sư nhé, bác đã tụng được 25% rồi. Chúc bác buổi tối an lạc.

- **Tên** lấy ở thẻ "Người tụng, người khấn": chữ cuối của họ tên ("Nguyễn Văn An" thì gọi "bác An"), ghi mấy người thì gọi
  người đầu; chưa có họ tên thì gọi bằng pháp danh; chưa có cả hai thì "Bác ơi, đến giờ tụng kinh rồi ạ" (`callName` trong
  `src/domain/text.ts`).
- **Ngày rằm, mùng 1, ngày vía:** phần dưới bắt đầu bằng tên ngày, rồi bài hợp ngày: "Hôm nay vía Đức Phật A Di Đà (17 tháng
  Mười Một âm lịch). Mời bác tụng Kinh A Di Đà nhé." Chưa tụng bài nào thì "Mời bác chạm vào đây để tụng kinh, niệm Phật
  nhé." Từ 29/12/2026 có thêm vía Đức Quán Thế Âm và lễ Phật thành đạo, máy chủ chưa đưa lên lại (xem "Tìm theo tên bác
  hay gọi, ngày vía Quan Âm, lễ 49 ngày, giữ lại ngày giỗ").
- **Trước ngày giỗ 7, 3, 1 ngày và đúng ngày giỗ:** dòng trên cùng báo ngày giỗ, như "Mai là giỗ ông nội" (xem "Rằm,
  mùng 1 mời đọc văn khấn; ngày giỗ trong nhà").
- **Dòng "from Nghe Kinh" trên iPhone** do iOS tự thêm vào thông báo của mọi trang đưa ra màn hình chính, trang không bỏ
  được: hàm `showNotification` trong
  [mã nguồn WebKit](https://github.com/WebKit/WebKit/blob/main/Source/WebKit/webpushd/WebPushDaemon.mm) lúc nào cũng ghi
  "from" kèm tên của biểu tượng.

**Vì sao cần máy chủ:** không trình duyệt nào cho trang tự hẹn giờ báo khi đã đóng (Chrome từng thử "Notification
Triggers" rồi bỏ), và GitHub Pages chỉ phát tệp, không chạy được gì theo giờ. Nên có một máy chủ nhỏ trong `push-server/`,
chạy trên Cloudflare Workers (gói miễn phí): mỗi phút xem máy nào tới giờ thì gửi một tín hiệu qua dịch vụ thông báo của
trình duyệt (Google, Apple, Mozilla). Không dùng Firebase, vì phần chạy theo giờ của Firebase (Cloud Functions) cần gói
Blaze, phải gắn tài khoản thanh toán; còn Chrome trên Android thì thông báo vốn đã đi qua dịch vụ gửi của Firebase (FCM).

**Máy chủ giữ gì:** địa chỉ nhận thông báo do trình duyệt cấp, giờ nhắc, cách nhắc (mỗi ngày, ngày rằm), múi giờ. Không có
tên, không có bài đang tụng: tín hiệu gửi đi trống không, điện thoại tự ghi lời nhắc từ dữ liệu trong máy
(`public/push-sw.js` đọc kho `nk-nhac-tung` do `src/app/pushReminder.ts` ghi, có tên để gọi bác, bài đang tụng dở, các ngày
rằm, ngày vía, ngày giỗ trong nhà sắp tới). Nhật ký trên Cloudflare chỉ ghi mỗi lượt gửi
được bao nhiêu máy và lỗi gì, không ghi từng lần gọi, vì dòng đó có cả địa chỉ mạng (IP) của bác (`invocation_logs` trong
`push-server/wrangler.jsonc`).

**Nơi nào bật được:**

| Nơi mở trang | Thẻ hiện gì |
| --- | --- |
| Android (Chrome, Samsung Internet, Cốc Cốc, Firefox…) | Nút bật |
| iPhone, iPad, mở từ biểu tượng trên màn hình chính (iOS 16.4 trở lên) | Nút bật |
| iPhone, iPad, mở bằng Safari | Lời chỉ thêm vào màn hình chính trước, nút "Xem cách thêm" |
| Trong Zalo, Facebook… | Nút mở bằng trình duyệt |
| Đã chặn thông báo của trang | Cách cho phép lại |
| Máy tính | Nút bật; trình duyệt phải đang mở thì mới báo |
| Trình duyệt không nhận được thông báo, hay trang chưa có máy chủ | Chỉ có "Thêm vào lịch" như trước |

### Cài máy chủ (một lần)

1. Mở tài khoản miễn phí ở https://dash.cloudflare.com/sign-up, rồi bấm đường dẫn xác nhận trong email Cloudflare gửi.
2. Chạy `npm --prefix push-server install` (máy mới), rồi `npm --prefix push-server run setup`. Trình duyệt mở một trang có
   sẵn mã: bấm cho phép, trong 5 phút (muốn dùng trình duyệt khác thì mở đường dẫn lệnh in ra rồi gõ mã). Lệnh hỏi tên địa
   chỉ (`workers.dev subdomain`) thì gõ một tên không dấu, như `nghekinh`; chạy ở nơi không hỏi được thì Cloudflare lấy
   luôn tên máy chủ. Địa chỉ mới phải chờ Cloudflare cấp chứng chỉ, có khi hơn mười phút: lệnh báo chưa mở được thì chờ rồi
   chạy lại.
3. Lệnh tạo kho dữ liệu, đưa máy chủ lên, tạo khoá ký thông báo, rồi ghi địa chỉ máy chủ và khoá công khai vào
   `src/app/pushConfig.ts`, mã kho dữ liệu vào `push-server/wrangler.jsonc`. Commit hai tệp đó; đẩy lên thì trang mới có
   nút bật. Khoá riêng chỉ nằm trong mục bí mật của Cloudflare. Phiên đăng nhập nằm trong `push-server/.cloudflare` (không
   vào git).

Chạy lại `setup` lúc nào cũng được: bước nào xong rồi thì bỏ qua. Sửa máy chủ rồi thì `npm --prefix push-server run
deploy`; xem nhật ký thì `run logs`. Xoá khoá hay cài lại ở tài khoản khác thì máy đang bật tự xin địa chỉ mới ở lần mở
trang sau, nhưng tới lúc đó không nhận được lời nhắc.

### Quản lý máy chủ

Máy chủ nằm trong tài khoản Cloudflare đã cài nó; ai vào được tài khoản đó là quản lý được, nên bật xác minh hai bước. Xem
và chỉnh ở https://dash.cloudflare.com :

| Việc | Ở đâu |
| --- | --- |
| Xem máy chủ có chạy, có lỗi không | [Workers & Pages](https://dash.cloudflare.com/?to=/:account/workers-and-pages) → `nghe-kinh-nhac-tung` → Metrics |
| Xem từng lượt gửi | [Workers & Pages](https://dash.cloudflare.com/?to=/:account/workers-and-pages) → `nghe-kinh-nhac-tung` → Observability. Lượt nào có máy tới giờ thì có một dòng: "Tới giờ 3 máy: đã gửi 3, máy đã gỡ 0…". Cloudflare giữ nhiều nhất 7 ngày |
| Xem những máy đang bật | [D1 SQL database](https://dash.cloudflare.com/?to=/:account/workers/d1/) → `nghe-kinh-nhac-tung` → Tables → `reminders`. Mỗi dòng là một máy, không có tên |
| Xem đã dùng bao nhiêu phần miễn phí | [Limits](https://dash.cloudflare.com/?to=/:account/limits-usage) |
| Xem có gói nào phải trả tiền không | [Billing](https://dash.cloudflare.com/?to=/:account/billing) → Subscriptions |
| Bật xác minh hai bước | My Profile → Authentication → Add ở dòng Mobile App Authentication; cất mã dự phòng (backup codes) |
| Tạm ngừng nhắc mọi máy | [Workers & Pages](https://dash.cloudflare.com/?to=/:account/workers-and-pages) → `nghe-kinh-nhac-tung` → Settings → Triggers → dấu ⋯ cạnh Cron Trigger → Delete. Có khi 15 phút sau mới ngừng. Thẻ trên máy người dùng vẫn ghi "Đang bật" |

Từ máy tính này, ở thư mục của trang:

```bash
npm --prefix push-server run logs      # xem máy chủ đang làm gì ngay lúc này (Ctrl + C để thôi)
npm --prefix push-server run deploy    # đưa bản mới lên, hay nhắc tiếp sau khi tạm ngừng
node push-server/wrangler.mjs logout   # bỏ quyền của máy tính này vào Cloudflare
# Bao nhiêu máy đang bật, theo giờ nhắc:
node push-server/wrangler.mjs d1 execute nghe-kinh-nhac-tung --remote --command "SELECT minute / 60 AS gio, minute % 60 AS phut, COUNT(*) AS so_may FROM reminders GROUP BY minute ORDER BY minute"
```

- **Đổi lời nhắc:** lời nằm ở `public/push-sw.js` của trang, không ở máy chủ. Sửa rồi đẩy trang lên là được, không phải đưa
  máy chủ lên lại; máy nào mở trang lần sau thì có lời mới. Máy chủ không gửi được lời tự soạn cho mọi người.
- **Bỏ hẳn:** để trống `PUSH_SERVER`, `PUSH_KEY` trong `src/app/pushConfig.ts` rồi đẩy trang lên (thẻ chỉ còn "Thêm vào
  lịch"), sau đó `node push-server/wrangler.mjs delete` và `node push-server/wrangler.mjs d1 delete nghe-kinh-nhac-tung`.
  Xoá rồi thì không lấy lại được danh sách máy.
- **Tiền:** gói miễn phí không cần gắn thẻ. Quá mức (100.000 lượt gọi, 100.000 dòng ghi vào kho dữ liệu mỗi ngày) thì
  Cloudflare ngừng phục vụ tới 7 giờ sáng hôm sau, không tính tiền. Máy chủ tự chạy mỗi phút một lượt, 1.440 lượt mỗi
  ngày, chừng 1,4% mức đó; ngày cài và thử (23/12/2026) ghi 127 dòng.

### Không thấy thông báo thì xem

1. **Trang có phải bản mới không:** thẻ "Nhắc tụng kinh" phải ghi "Đang bật" và có nút "Gửi thử". Chỉ có "Thêm vào lịch" là
   bản cũ (tải lại trang), hoặc trình duyệt không nhận được thông báo.
2. **Bấm "Gửi thử" có thấy gì không.** Không thấy thì máy đang tắt thông báo, trang không biết được điều đó:
   - Windows: Cài đặt → Hệ thống → Thông báo (công tắc trên cùng, rồi tới trình duyệt).
   - Android: Cài đặt → Thông báo → trình duyệt, hay Nghe Kinh nếu mở từ biểu tượng; Xiaomi thì xem thêm tiết kiệm pin.
   - iPhone: Cài đặt → Thông báo → Nghe Kinh; chế độ Tập trung (Không làm phiền) thì thông báo tới mà không kêu.
3. **Trang báo "Chưa gửi thử được":** dịch vụ thông báo từ chối máy chủ, máy của bác không sai gì. Nhật ký có dòng "Dịch vụ
   thông báo từ chối: …, mã 400", kèm lý do nếu là Apple (nghĩa của từng lý do ở tài liệu của Apple, "Sending web push
   notifications in web apps and browsers").
4. **"Gửi thử" có mà tới giờ không có:** xem máy chủ có đang giữ đúng giờ của máy đó không (lệnh đếm ở trên), và nhật ký có
   dòng "Tới giờ…" lúc đó không. Chọn đúng phút đang chỉ trên đồng hồ thì phải tới hôm sau mới nhắc.

### Giới hạn

- Máy chủ chạy vào khoảng giây thứ 15 của mỗi phút, nên lời nhắc tới sau giờ đã chọn chừng ấy.
- Gói miễn phí: mỗi phút gửi được 45 máy. Nhiều hơn 45 người cùng chọn 7 giờ tối thì người sau nhận muộn thêm một phút
  cho mỗi 45 người. Trễ quá một tiếng (máy chủ nghỉ, hay hơn 2.700 máy cùng một giờ) thì bỏ lần đó.
- Điện thoại tắt hay mất mạng lúc tới giờ: có mạng lại trong 3 tiếng thì vẫn hiện, muộn hơn thì thôi.
- Mạng nào chặn `workers.dev` thì không bật được (thẻ báo "Chưa bật được…" và vẫn có "Thêm vào lịch"). Khi đó gắn một tên
  miền riêng cho máy chủ, sửa `PUSH_SERVER`.

### Đã thử

- Máy chủ chạy trên máy này (`npm --prefix push-server run dev`) với dịch vụ thông báo giả: gửi đúng phút, không gửi hai
  lần, đúng giờ ở nơi có giờ mùa hè, đúng ngày rằm, ngày vía, Tết 2027; máy đã gỡ thì xoá, lỗi tạm thời thì gửi lại; 100
  máy cùng giờ thì đi 45, 45, 10; trang khác và địa chỉ lạ thì từ chối.
- Thông báo thật qua Google tới Chrome trên máy tính (hồ sơ riêng), trang đã đóng hẳn: tới sau nửa giây, đúng tên ngày,
  đúng bài đang tụng dở.
- Thẻ trong Cài đặt: bật, từ chối, chặn, đổi giờ, bỏ chọn hết, mất mạng rồi có lại, gửi thử, tắt; chỉ dùng bàn phím (Tab,
  Enter, phím cách); 320 px chữ to nhất, 375, 900, 1440 px; nền tối, sáng. axe-core trên cả trang Cài đặt chỉ báo
  `meta-viewport`, là chủ ý (mục "Chặn phóng to").
- Lệnh `setup` với Cloudflare giả: lần đầu, lỗi giữa chừng rồi chạy lại, chạy lại khi đã xong.
- Máy chủ thật trên Cloudflare (cài 23/12/2026), với bản build trên máy này mở ở đúng địa chỉ của trang (Chrome trên máy
  tính): bật, "Gửi thử" (0,6 giây), tắt; đổi giờ rồi đóng trang ngay thì máy chủ vẫn nhận giờ mới; hẹn 11:04 rồi đóng hẳn
  trang thì thông báo hiện lúc 11:04:15. Trang khác, trang chạy thử trên máy và địa chỉ lạ thì máy chủ thật từ chối.
- Trang thật trên GitHub Pages (Chrome trên máy tính, hồ sơ riêng): bật mất 5 giây, "Gửi thử" tới sau 0,7 giây, chọn 11:33
  rồi đóng trang ngay thì thông báo hiện lúc 11:33:15, tắt được.
- iPhone thật (23/12/2026): bật được từ biểu tượng, nhưng bản đầu của máy chủ gửi kèm dòng `Topic` nên Apple từ chối mọi
  tín hiệu (mã 400), máy không hiện gì. Bỏ dòng đó thì Apple nhận ngay, cùng một máy, không phải bật lại, và thông báo gửi
  thử lúc 11:59 hiện trên máy.
- Điện thoại Android thật (23/12/2026): bật lúc 12:22, hẹn 12:24, tới giờ thông báo hiện trên máy.
- Lời nhắc gọi tên (24/12/2026, bản build, Chrome trên máy tính): chưa ghi tên, chỉ có pháp danh, ghi họ tên trong Cài đặt,
  sửa tên rồi đóng trang ngay, tệp của bản cũ chưa có tên; 27 kiểu ghi tên (chữ thường, chữ hoa, mấy người, có ngoặc, có
  số), ngày rằm, ngày vía, bốn buổi trong ngày.

### Còn lại

- [ ] Android: đã báo đúng giờ; còn chạm vào thông báo xem có mở đúng bài không, và để qua một đêm xem hôm sau có báo không
  (Xiaomi hay tắt Chrome chạy ngầm). Không báo thì xem Cài đặt máy → Chrome → Thông báo, và tiết kiệm pin của Chrome (chọn
  "Không hạn chế").
- [ ] iPhone: thông báo gửi thử đã hiện; còn thử hẹn giờ rồi đóng web, khoá màn hình, và chạm vào thông báo xem có mở đúng
  bài không.
- [ ] Lời nhắc gọi tên trên cả hai điện thoại: mở Nghe Kinh một lần cho máy nhận bản mới, ghi họ tên trong Cài đặt, bấm
  "Gửi thử".

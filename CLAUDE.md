# Nghe Kinh Web – quy tắc dự án

Bản web (PWA) của Nghe Kinh Android (`../NgheKinh`). Giao diện, chữ và cách dùng làm theo bản Android; danh mục kinh
dùng chung, chép sang bằng `npm run sync-android` (trừ Chú Đại Bi, văn cúng, kệ phóng sinh: chỉ có ở bản web). Việc đã
xong và còn lại: xem README.md.

Từ 24/12/2026 chỉ làm tiếp bản web (người dùng bảo): việc mới chỉ làm ở kho này, không sửa, không đẩy code hay gợi ý chép
sang bản Android, iOS, trừ khi người dùng nhờ đích danh bản đó.

## Tuyệt đối không có nội dung Làng Mai

Trang **không bao giờ** được chứa nội dung của Làng Mai / Plum Village, dưới bất kỳ hình thức nào:

- Không có audio, lời kinh, hình ảnh hay pháp thoại của Làng Mai, của Thiền sư Thích Nhất Hạnh, hoặc của các tu viện,
  trung tâm thuộc truyền thống Làng Mai ở bất cứ đâu.
- Không có link tới langmai.org, plumvillage.org, kênh YouTube hay ứng dụng của Làng Mai.
- Không đề xuất thêm Làng Mai, kể cả theo cách xin phép hay chỉ để link. Khi tìm nguồn kinh mới, bỏ qua mọi kết quả
  liên quan đến Làng Mai.
- `scripts/sync-from-android.mjs` từ chối chép danh mục, lời kinh có nội dung Làng Mai. Lần chép nào lệnh này cũng bỏ
  mục 10-D "Sám Phát Nguyện" khỏi Kinh A Di Đà (`REMOVED_PARTS`; người dùng bảo bỏ, 25/12/2026), vì tệp bên Android
  vẫn còn: mục này trùng cả bài "Phát nguyện" ghi tên Thiền sư Thích Nhất Hạnh. Đừng đưa trở lại.
- Sách của chùa khác vẫn có thể in bài của Làng Mai mà không ghi tên (cuốn K23 của Chùa Giác Ngộ cũng có bài trên). Thêm
  lời kinh mới thì xem nguồn từng bài sám, bài nguyện, đừng chỉ chạy lệnh dưới đây.

Kiểm tra (kết quả phải rỗng):

```bash
rg -i "làng mai|lang mai|langmai|plum ?village|nhất hạnh|nhat hanh|\bbụt\b" public/data src
```

## Không viết test

Không thêm file test (`*.test.*`, `*.spec.*`, `__tests__/`) hay thư viện test. Có thì xoá. Kiểm tra bằng
`npm run build` (chạy cả `tsc`) và thử trên trình duyệt.

## Chữ trên trang

- Người nghe phần lớn là người lớn tuổi: lời ấm áp, cụ thể, gọi là "bác"; chữ to, nút to.
- **Không bao giờ** dùng chữ "app" hay "ứng dụng" trong chữ hiện trên trang (tiêu đề, thông báo, nhãn đọc màn hình,
  manifest). Nói "trang", "Nghe Kinh", hoặc nói thẳng việc cần làm.
- Không chép nguyên câu bên Android có chữ "ứng dụng" (ví dụ "Chữ trong cả ứng dụng đổi ngay khi bấm.").
- Ảnh bìa Trang chủ (`HomeHero`, `Home.css`) có hai bản: AVIF cho máy đời mới, WebP cho máy đời cũ; đổi ảnh thì đổi cả
  hai (`npm run sync-android` tạo cả hai). Chữ trên ảnh (ngày, lời chào, câu nhắc giữ sự tôn kính) không bao giờ được
  che, cắt ngang hay đè lên hình Đức Phật, kể cả vầng hào quang. Dưới 1000 px khung cao thêm theo chữ, ảnh bám đáy khung
  và luôn rộng bằng khung, cao đúng tỉ lệ (đừng dùng `object-fit: cover` ở đó: khung cao hơn ảnh thì cover phóng ảnh theo
  bề cao, vầng hào quang lấn lên chữ); từ 1000 px chữ nằm bên trái tượng. Câu nhắc nằm trên một dòng, chạy liên tục từ
  phải qua trái (người dùng nhờ); máy đặt giảm chuyển động (`prefers-reduced-motion`) thì đứng yên, xuống dòng cho đủ
  chữ. Đổi chữ hay ảnh thì đo lại ở 320–1440 px, mọi cỡ chữ, cả hai cách hiện. Trên điện thoại thẻ Hôm nay nằm sát dưới
  chân ảnh: đừng thu khung ảnh thấp lại hay cho thẻ lấn lên ảnh, kẻo mất tay Đức Phật.

## Bảng kéo lên

Mọi bảng kéo lên đều có nút đỏ "✕ Đóng" (`SheetHeader` / `SheetCloseButton` trong `src/ui/components/Sheet.tsx`), kể
cả khi mẫu thiết kế vẽ khác. Bảng đóng được bằng nút Đóng, chạm nền mờ, kéo xuống, phím Esc và nút quay lại.

## Trình đọc màn hình, bàn phím

- Lớp phủ mới (bảng, hộp hỏi, màn phủ cả trang) phải mở bằng `useOverlay` / `openOverlay`: có lớp phủ thì `.screens`,
  `.bottom-chrome` thành `inert`, lớp bị che cũng `inert` (`useIsTopOverlay`), và đóng lớp phủ thì tiêu điểm về lại nút
  đã mở nó (`openers` trong `src/app/nav.ts`). Đừng tự trả tiêu điểm trong lớp phủ nữa. Bảng mở chồng lên bảng khác thì
  Esc, nút quay lại chỉ đóng bảng trên cùng; muốn thay bảng đang mở bằng bảng khác thì gọi `replaceOverlay`. Nút mở
  bảng mà bảng đóng xong thì không còn nữa (như "Chọn ngày giỗ chung"): trao tiêu điểm cho khung quanh nút rồi mới mở.
- Bác tay run hay chạm đúp: bảng, hộp hỏi, phần vừa hiện ra thì bỏ qua cú chạm trong nửa giây đầu (`useIgnoreDoubleTap`
  trong `src/ui/hooks.ts`; `ConfirmDialog` có sẵn). Bài thử tự động bấm thì cũng phải chờ hết nửa giây đó.
- Màn mới mở thì tiêu điểm tới thẻ `h1` của màn (`ScreenStack.tsx`): màn mới phải có một `h1` là tên màn. Nút bấm
  xong thì biến mất (thẻ hỏi, nút nổi) thì gọi `focusCurrentTitle()` (`src/app/focusTitle.ts`).
- Màn đọc (bài tụng, văn khấn, Niệm Phật) không bao giờ xin toàn màn hình (`requestFullscreen`), kể cả trên Android:
  lần nào vào Chrome cũng hiện dòng "Kéo từ trên xuống… để thoát khỏi chế độ toàn màn hình", trang không tắt được (người
  dùng bảo bỏ, 27/12/2026). Rời bài đang tụng dở cũng không hiện gì: không lời báo, không bảng nhắc.
- Nút chỉ có icon phải có `aria-label`; nút bật / tắt giữ tên cố định và dùng `aria-pressed`. Dòng trong danh sách có
  `aria-label` riêng thì phải đọc đủ như mắt thấy (tên, người tụng, độ dài, trạng thái), không chỉ tên.
- Hộp hỏi việc khó lấy lại (xoá, thay dữ liệu) thì truyền `destructive` cho `ConfirmDialog`: nút đồng ý đỏ son.
- Thẻ nhắc ở Trang chủ (`HintCard.css`: mở bằng trình duyệt, hỏi cỡ chữ, chào lần đầu mở từ biểu tượng, thêm vào màn
  hình chính, nhắc gửi bản sao) mỗi lúc chỉ hiện một thẻ; thẻ mới thì xếp vào thứ tự đó trong `HomeScreen.tsx`, đừng
  chồng thêm. Câu hỏi cỡ chữ đứng dưới các nút tới nhanh (`HomeJump`), và hàng công phu chỉ hiện khi bác đã tụng
  (`hasPractised`; người dùng duyệt, 31/12/2026): người mới mở trang trên máy nhỏ (360 x 664) phải thấy trọn hai nút
  đầu. Thêm gì ở trên các nút đó thì đo lại màn đầu tiên.
- Nhắc thêm vào màn hình chính (`src/app/installNudge.ts`): bảng nhắc chỉ mở khi bác vừa lưu bài (Android: chỉ khi trình
  duyệt đã sẵn sàng hỏi); bảng nhắc và "Để sau" ở thẻ Trang chủ dùng chung một lượt
  (`installNudgeDue`: 14 ngày mới nhắc lại, nhiều nhất 3 lần). Chỗ nhắc mới cũng phải qua `installNudgeDue`, đừng nhắc
  ngoài lượt đó.
- Chữ bác phải đọc (tên, nhãn, ghi chú, chữ trên nút) tối thiểu 16 px ở cỡ chữ "Vừa" (người dùng duyệt, 31/12/2026;
  trước đó 14 px); 12 px chỉ cho dòng ghi nguồn, giấy phép ảnh. Nhãn bắt buộc nằm một dòng (thanh điều hướng, hàng nút
  dưới cùng màn đang phát, thẻ "Nghe tiếp từ…") thì co theo bề ngang màn hình, nhỏ nhất 14 px; tờ lịch có cỡ riêng. Số
  và đơn vị ("46 phút") nối bằng `NO_BREAK_SPACE` (`src/domain/text.ts`), kẻo bị ngắt làm hai dòng.
- Thử bằng bàn phím (Tab, Esc) và axe-core trên bản build trước khi xong việc.

## Cách làm

- Vite + TypeScript + Preact + `@preact/signals`; PWA bằng `vite-plugin-pwa` (generateSW, tự đăng ký `sw.js` khi build).
- Điều hướng bằng hash (`#/`, `#/tim-kiem`, `#/cua-toi`, `#/cai-dat`, `#/chu-de/<id>`, `#/van-khan/<id>`,
  `#/tung-kinh/<id>`, `#/chuyen-de/<id>`, `#/tieu-su/<id>`, `#/video/<id>`, `#/niem-phat`; video đã xem là
  `#/video/yt:<mã video>`; bài nghe người thân gửi là `#/nghe/<mã bài>`; thông báo nhắc tụng mở
  `#/tung-kinh/<id>/tiep`, tụng tiếp ngay chỗ dở).
  Đường dẫn bản sao `#/lay-lai/<dữ liệu>` không phải một màn:
  `src/app/restoreLink.ts` lấy dữ liệu ra khỏi địa chỉ trước `startNavigation()` rồi hỏi lấy lại.
  Mỗi màn và mỗi lớp phủ (màn đang phát, bảng kéo lên, hộp hỏi) là một mục lịch sử, nên nút quay lại của điện thoại
  đóng đúng lớp trên cùng (`src/app/nav.ts`, `useOverlay`). `replace(route)` thay màn đang xem mà không thêm mục lịch
  sử (nút "Đời trước" / "Đời kế tiếp" ở trang tiểu sử).
- Mở trang trơn (`#/`, như từ biểu tượng) trong 30 phút sau khi trang bị ẩn giữa lúc đang ở bài tụng thì vào thẳng bài
  đó, đúng chỗ (`reopenRecentChant` trong `src/app/actions.ts`, gọi trong `main.tsx`).
- Thẻ báo ở đáy trang (`Snackbar`) nổi trên hàng nút "Tự chạy" / "Câu tiếp" của màn đọc nhờ biến `--reading-controls`
  (đo trong `ReadingScreen.tsx`): màn đọc mới dùng `ReadingScreen` thì có sẵn, đừng tự đẩy thẻ báo lên.
- Bấm nút "Tụng…" (Trang chủ, Của tôi, thẻ hỏi, Mục lục) là chữ chạy luôn theo cách bác tụng lần trước (`chantMode`,
  `runAsLastTime` trong `ChantScreen.tsx`), không bắt bấm thêm "Tự chạy". Tải lại trang, mở từ thông báo thì chỉ tới chỗ
  dở: không có cú chạm nào để mở tiếng chuông. Nhảy sang chỗ khác trong bài thì gọi `rememberPlace()` trước, để có nút
  "Quay lại chỗ cũ".
- Câu phải hỏi trước khi tụng (tụng tiếp chỗ dở, mỗi ngày tụng bao lâu, họ tên) đưa vào `question` của `ReadingScreen`,
  lớp `.ask-card`: nằm ở đáy màn hình, mỗi lúc một câu. Đừng chèn thẻ vào đầu bài: lời kinh bị đẩy xuống dưới.
- Thanh điều hướng sát đáy trên iPhone mở từ biểu tượng trên màn hình chính: gốc trang cao `100vh` trong
  `@media (display-mode: standalone)` (`theme.css`), thanh trạng thái `black` (`index.html`), và
  `src/app/viewportGap.ts` đo khoảng các lớp fixed dừng sớm (`--vp-gap`). Lớp phủ kín màn hình mới
  (`position: fixed; inset: 0`) thì thêm `bottom: calc(-1 * var(--vp-gap, 0px));` như `.app`, `.sheet-layer`. Đừng bỏ
  ba chỗ đó: bỏ thì iPhone để trống một dải dưới thanh điều hướng.
- Trình phát: một thẻ `<audio>` cho cả trang (`src/player/engine.ts`), điều khiển trên màn hình khoá qua Media Session
  (`src/player/mediaSession.ts`). Bài đã cất để nghe khi không có mạng (`src/player/audioCache.ts`) mở bằng địa chỉ
  `audio-offline/<mã bài>` cùng trang; `public/audio-sw.js` (sw.js nạp vào) trả bài từ Cache Storage, kể cả từng đoạn
  khi tua. Chỉ có ở bản build: thử bằng `npm run preview`. Trang chỉ tự cất bài tụng; bài giảng (28 MB một bài, thường
  nghe một lần) chỉ cất khi bác bấm "Cất vào máy", tất cả tối đa 400 MB: người dùng đã chọn vậy cho nhẹ máy, đừng quay
  lại kiểu bài nào cũng cất. Dọn bài đã cất (`tidyAudioCache`) thì đừng xoá lúc mất mạng: bác hết bài để nghe mà chưa tải
  lại được. Danh mục có thêm chủ đề gồm bài tụng thì thêm mã vào `CHANTED` trong
  `src/domain/listening.ts`, không thì trang coi là bài giảng.
- Video YouTube: trình phát chính thức của YouTube (IFrame API, `youtube-nocookie.com`), `src/player/youtube.ts` và
  `src/ui/components/YouTubeEmbed.tsx`. Mở ra là tự phát có tiếng; không bao giờ phát không tiếng hay hiện nút bật tiếng
  (người dùng không muốn). Cả trang dùng chung một trình phát (`VideoHost`, đầu `<main class="screens">`), đặt đè lên
  khung giữ chỗ `.video-player` của màn video: đừng tạo trình phát riêng cho từng màn (Safari trên iPhone chỉ cho khung
  xem đã được chạm ▶ tự phát có tiếng). Trên Safari, trình phát được dựng sẵn từ Trang chủ (`PREPARE_AT_HOME`), để lệnh
  phát tới khung xem trong vòng 1 giây từ lúc bác chạm thẻ thì mới được phát có tiếng: đừng bỏ, đừng chèn việc phải chờ
  vào giữa cú chạm và lệnh phát. Trình phát nằm chờ tốn chừng 57 MB RAM nên trình duyệt khác thì bỏ sau 2 phút để không,
  hay ngay khi vào màn đọc; Safari thì giữ 30 phút, kể cả lúc tụng, đừng bỏ sớm hơn. Trình duyệt chặn (sự kiện
  `onAutoplayBlocked`) thì nhắc chạm ▶. Trình duyệt trong app (Electron) không chặn tự phát: thử bằng cách dừng video rồi
  gửi sự kiện `onAutoplayBlocked` giả (`MessageEvent` có `source` là khung xem của YouTube), hay bằng Chrome thật chạy
  ẩn với hồ sơ tạm (chạm qua DevTools Protocol). Playlist của kênh: đừng nạp theo mã playlist vào trình phát chung
  (YouTube phát và báo nhầm danh sách của lần nạp trước); lấy mã các video bằng trình phát ẩn dựng mới
  (`fetchPlaylist`) rồi nạp danh sách mã video.
- Chạm thẻ ở hàng "Chủ đề" của Trang chủ là phát luôn, không phải bấm thêm (người dùng nhờ): `playCategory` trong
  `src/app/actions.ts`. Chủ đề gồm bài nghe thì mở danh sách bài và phát tiếp chỗ nghe dở.
- Hàng "Chủ đề" tự chạy (`src/ui/components/TopicRow.tsx`, người dùng nhờ, 26/12/2026): 5 giây một chủ đề, từ trái sang
  phải, chủ đề đang tới lượt to hơn các chủ đề còn lại. Giữ các lúc đứng yên: bác vừa chạm, vuốt, đang chỉ chuột, đi
  phím Tab, hàng khuất màn hình, có bảng che, máy đặt giảm chuyển động. Chạm thẻ thì mở ngay trong cú chạm (không hẹn
  giờ, không `await`), kẻo iPhone không cho video phát có tiếng.
- Nút "Gửi cho người thân" (màn Đang phát, Tụng kinh, Văn khấn; chỉ có ở bản web): `src/app/share.ts` mở bảng gửi
  (`ShareSheet.tsx`): Facebook (`sharer.php`), bảng chia sẻ của điện thoại, tin nhắn (`sms:`), chép đường dẫn. Đường
  dẫn gửi đi là trang xem trước của bài (`s/nghe/<mã>.html`, `s/tung-kinh/<mã>.html`, `s/van-khan/<mã>.html`), tạo
  lúc build (`scripts/sharePages.ts`, có thẻ Open Graph và ảnh `public/images/chia-se.jpg`), rồi tự chuyển sang
  `#/…`. Trang đặt ở chỗ khác GitHub Pages thì sửa `SITE_URL` trong `scripts/sharePages.ts`. Đường dẫn đã gửi đi nằm
  trong tin nhắn của người ta: không đổi địa chỉ (hash) của các màn, tên tệp trang xem trước hay mã bài trong danh
  mục; nếu đổi thì vẫn phải mở được địa chỉ cũ. Service worker không được lưu sẵn hay chặn thư mục `s/` (`globIgnores`,
  `navigateFallbackDenylist` trong `vite.config.ts`). Cũng bảng gửi đó gửi bản sao cho chính người dùng
  (`shareBackup`, `kind: 'backup'`): không có Facebook, tin nhắn.
- Thêm vào màn hình chính (chỉ có ở bản web): nút thêm chỉ hiện khi chạm một lần là làm được: trình duyệt đã báo
  `beforeinstallprompt` (`installWay` `prompt`, `canAskToInstall()`) thì gọi `promptInstall()` ngay trong lúc chạm
  (trình duyệt chỉ cho mở hộp hỏi ngay sau lần chạm); trình duyệt Android không hỏi được thì `addViaChrome`: mở bằng
  Chrome để thêm (`openInChromeToAdd`); iPhone thì chỉ từng bước (Apple không cho trang tự thêm), và nút vàng chờ bác
  kéo trang hay mở màn khác (`lookedAround`), kẻo che các nút ở màn đầu tiên. Ở Android đừng bắt chờ
  (vòng xoay) hay chỉ từng bước ở nút vàng, bảng nhắc: chưa sẵn sàng thì không hiện; các bước tự làm chỉ còn ở thẻ
  trong Cài đặt, và chỉ là đường cuối: trình duyệt Android biết hỏi mà chưa sẵn sàng thì thẻ có vòng xoay "Đang chuẩn
  bị nút thêm…" (`waitingForInstall`, tới 45 giây từ lúc mở trang), sẵn sàng là có nút; hết chờ hay bác bấm "Huỷ" mới
  hiện các bước. Trong Zalo, Facebook… trang tự mở bằng Chrome (Android, `intent://`, qua khung ẩn) hay Safari (iPhone,
  chỉ trong Zalo, `x-safari-https://`; không được thì 7 ngày sau mới tự thử lại, `nk.autoOpenFailedAt`) lúc vừa mở
  (`startAutoOpenInBrowser` trong `src/app/openInBrowser.ts`, gọi trong `main.tsx` trước `startRestoreLink`), và có nút
  "Mở bằng Chrome"/"Mở bằng Safari". Android: không tự thử bằng chính trang (`location.href = intent://…`) ở nơi chưa
  biết là được: nơi không hiểu đường dẫn đó hiện trang báo lỗi. Cả hai đi qua trang chuyển `public/s/mo.html?d=<màn>`,
  trang này ghi dấu `nk.switchedFromInApp` (lời báo "Đã mở Nghe Kinh bằng Chrome", `src/app/installNudge.ts`), hay
  `nk.noChrome` khi có `khongchrome=1` (máy không có Chrome, `src/app/install.ts`). Đổi tên trang hay khoá đó thì sửa
  cả hai bên.
- iPhone (README, mục "iPhone: chỉ đúng nút của từng nơi"): mỗi đời Safari, mỗi trình duyệt để nút một chỗ, còn trong
  Zalo, Messenger… thì không thêm được, nên lời chỉ phải theo đúng nơi bác đang mở, đừng gộp lại thành lời chung chung.
  Các bước nằm hết ở `src/ui/components/iosSteps.ts`: có iOS mới, hay Zalo, Messenger đổi trình đơn thì sửa ở đó. Nơi
  nào đi được bằng đường dẫn nào thì ở `safariWayOut` (`src/app/openInBrowser.ts`); đừng tự mở Safari ở ngoài Zalo
  (Messenger ra màn hình trắng). Dấu `them=1` (đang xem dở cách thêm, sang Safari thì mở luôn các bước) phải khớp giữa
  `mo.html`, `openInBrowser.ts` và `installNudge.ts`.
- Nhắc tụng kinh đúng giờ (README, mục cùng tên): máy chủ `push-server/` (Cloudflare Workers + D1, có `package.json` riêng,
  không nằm trong lần build của trang) mỗi phút gửi một tín hiệu trống tới máy tới giờ; `public/push-sw.js` (sw.js nạp vào)
  ghi lời nhắc từ `nhac-tung.json` trong Cache Storage `nk-nhac-tung` do `src/app/pushReminder.ts` để sẵn. Đổi dạng tệp đó
  thì sửa cả hai bên, và `push-sw.js` vẫn phải đọc được tệp cũ. Bài đang tụng, tên của bác, tên người đã
  khuất, ngày giỗ không bao giờ gửi lên máy chủ. Phần `memorials` của tệp đó là lời nhắc ngày giỗ viết sẵn cho từng ngày;
  một hôm nhắc mấy giỗ thì `others` là riêng phần các giỗ sau, để hôm giỗ trùng rằm vẫn nhắc đủ.
  Lời nhắc thân thiện, gọi tên người tụng ("Bác An ơi, đến giờ tụng kinh rồi ạ"), cố ý khác bản Android: đừng đổi về "Đến
  giờ tụng kinh". Dòng "from Nghe Kinh" trên iPhone do iOS tự thêm, trang không bỏ được.
  Lần nào nhận tín hiệu cũng phải hiện thông báo (Safari, Chrome thu quyền của trang nhận mà im lặng). Hỏi quyền thông báo
  chỉ trong lúc bác bấm nút, đừng tự hỏi khi mở trang. `PUSH_SERVER` trống (`src/app/pushConfig.ts`) hay trình duyệt không
  nhận được thông báo thì thẻ chỉ có "Thêm vào lịch". Trang cũ còn mở trong máy người dùng vẫn gọi máy chủ kiểu cũ: đổi
  `/nhac`, `/nhac/tat`, `/nhac/thu` thì phải nhận được cả kiểu cũ. Nhật ký trên Cloudflare không được ghi từng lần gọi
  (`invocation_logs: false` trong `wrangler.jsonc`: dòng đó có IP của bác), và đừng ghi địa chỉ nhận thông báo vào nhật
  ký. Tín hiệu gửi đi không được có dòng `Topic`: Apple từ chối, iPhone không nhận được gì, còn Google vẫn nhận. Sửa cách gửi
  thì phải thử với iPhone thật. Máy chủ dùng chung `src/domain/specialDays.ts` với trang: sửa cách tính ngày rằm, ngày
  vía thì phải đưa cả máy chủ lên lại. Vía Đức Quán Thế Âm (19/2, 19/6, 19/9 âm lịch), lễ Phật thành đạo (mùng 8 tháng
  Chạp) thêm 29/12/2026, máy chủ chưa đưa lên lại; đổi danh sách ngày vía thì sửa cả `SPECIAL_DAYS` ở
  `SettingsScreen.tsx`.
- Bản mới: mỗi lần có bản build mới thì hiện hộp báo to giữa màn hình, bác bấm "Tải lại" (người dùng bảo, tối 24/12/2026,
  thay cách tự chuyển làm buổi chiều; README, mục "Báo có bản mới"). `src/app/update.ts` hỏi máy chủ bằng `index.html?moi`
  (thẻ `nghe-kinh-build`), tải sẵn về máy, mở hộp `UpdateDialog.tsx`. Đừng bao giờ hiện hộp lúc bác đang nghe, đang tụng, đang
  làm dở: phần mới có việc dở mà mở lại trang là mất (ghi âm, tải tệp, biểu mẫu đang gõ…) thì thêm vào `busy()`, và mọi thứ
  `busy()`, `due()` đọc phải là signal, không thì hộp không hiện lại. Đừng hỏi bằng `registration.update()`: lúc trình duyệt
  vừa khởi động nó chậm chừng 2 giây. Thử: `npm run preview`, mở trang hai lần, build lại, mở lại trang là phải hiện hộp;
  chỉ xem hộp thì mở `?chandoan=banmoi`.
- Nói để điền chữ (ô tìm kiếm, bảng người tụng, người khấn, bảng ghi ngày giỗ): `src/ui/speech.ts` (Chrome: mỗi điều một
  lượt nghe) và `src/ui/speechIphone.ts`; chỗ mới cần nghe thì dùng `src/ui/useListening.ts`. iOS 27 có lỗi (WebKit bug
  326069; cách làm ghi ở đầu `speechIphone.ts`, README mục "đợt 4", "đợt 5"): lượt nghe tắt sau vài giây thì chừng 40
  giây sau các lượt khác "điếc", mở mà chỉ thu được im lặng. Vì vậy trên iPhone đừng bỏ, ở chỗ nào dùng micro cũng vậy:
  một lượt micro dùng chung, nghe xong để mở thêm 30 giây (`park()`), đừng tắt ngay; phát lặp đoạn im lặng lúc micro mở
  (`holdAudio()`, không đóng `AudioContext` đó); nhớ bộ thu tốt hay hỏng để chờ trước khi mời nói (`CaptureUnit`,
  `readiness()`); nút "Nói bằng micro của bàn phím". Đừng đọc câu hỏi bằng `speechSynthesis` (làm lượt đang mở tắt
  theo). Phần mới có phát tiếng ngoài trình phát chung thì gọi `yieldToSound()` trước, như `unlockBell()`,
  `YouTubeEmbed`: micro còn mở, hay kiểu âm thanh còn là đang thu, thì iPhone phát tiếng rất nhỏ; lúc nghe thì
  `navigator.audioSession.type` phải là `'auto'` (`prepareAudio()`). Chẩn đoán: mở trang với `?chandoan=giong`, hay chạm
  năm lần liền vào dòng "Phiên bản web" cuối tab Cài đặt (mở từ biểu tượng không có thanh địa chỉ), thì bảng nói hiện
  nhật ký nghe, có nút "Chép nhật ký".
- Signals: hàm vừa đọc vừa ghi cùng một signal mà có thể bị gọi trong `effect()` thì đọc bằng `.peek()` (hoặc gọi trong
  `untracked`), nếu không sẽ lỗi "Cycle detected".
- Phần của đợt sau bật/tắt bằng `FEATURES` trong `src/app/features.ts`; đang tắt thì bấm vào báo "Phần này đang được
  làm, bác chờ ít hôm nữa nhé."
- Trang trải hết bề ngang ở mọi máy, không giữ cột giữa như trên điện thoại, kể cả bảng kéo lên (người dùng chọn thế;
  bên Android bảng kéo lên trên máy tính bảng chỉ rộng tối đa 640 dp). Làm phần mới thì thử cả khổ máy tính bảng, máy
  tính (900, 1440 px): ảnh có bị cắt mất chỗ chính không, nút, ô lịch có dãn ra quá không.
- Tab Cài đặt cố ý không có các phần "Nguồn nội dung", "Kênh YouTube", "Video tuyển chọn" như bên Android (người dùng
  bảo bỏ, 23/12/2026): chép thêm phần mới từ bản Android thì đừng đưa ba phần này về. Danh sách ngày giỗ ở đây thu gọn
  sẵn (`MemorialList folded`), và dòng "Developer" dưới dòng phiên bản, đều do người dùng nhờ (31/12/2026): đừng mở sẵn
  danh sách, đừng bỏ dòng đó.
- Trang chủ cố ý khác bản Android (người dùng bảo, 24/12/2026): "Tụng kinh" đứng trên "Chủ đề"; dưới "Chủ đề" là "Văn
  khấn", rồi "Văn cúng" (có Kệ phóng sinh); "Gợi ý cho bác" ở dưới cùng. Trên "Tụng kinh" có năm nút (`HomeJump`): ba
  nút tới các mục ở xa, một nút mở màn niệm Phật, một nút "Ngày giỗ trong nhà" (người dùng nhờ để chung nhóm này,
  26/12/2026: đừng đưa về phần Văn khấn).
- Niệm Phật (chỉ có ở bản web, `src/domain/beads.ts`, `BeadsScreen.tsx`): cả phần giữa màn là một nút, đếm lúc
  `pointerdown`, còn `click` chỉ để mở tiếng chuông và nhận bàn phím, trình đọc màn hình. Đừng đổi sang đếm bằng
  `click`: tay run chạm lâu, trượt tay là mất hạt. Đừng đặt thêm nút trong vùng đó, và đừng thêm tiếng mõ (người dùng
  không muốn). Câu "A Di Đà Phật" (không có "Nam mô") đã bỏ theo lời người dùng: đừng thêm lại. Câu niệm Đức Quán Thế
  Âm là câu đầy đủ "Nam mô Đại Từ Đại Bi Cứu Khổ Cứu Nạn Quảng Đại Linh Cảm Quán Thế Âm Bồ Tát" (người dùng chọn): đừng
  rút ngắn. Câu dài thì ghi theo cụm (`parts`), để xuống hàng ở giữa hai cụm.
- Ngày giỗ trong nhà (chỉ có ở bản web, `src/domain/memorialDays.ts`): lưu ngày, tháng âm lịch (`nk.memorialDays`), ngày
  dương tính lại mỗi năm. Tháng nhuận không tính, ngày 30 của tháng thiếu là ngày 29. Tên viết giữa câu thì qua
  `memorialNames` ("giỗ ông nội", "giỗ cụ Lê Văn An"). Ngày rằm, mùng 1, ngày vía vẫn ở `specialDays.ts`, dùng chung với
  máy chủ: đừng đưa ngày giỗ vào đó. Nhắc trước 7 ngày, 3 ngày, 1 ngày và đúng ngày giỗ (người dùng chọn, 26/12/2026:
  `MEMORIAL_NOTICE_DAYS`, câu viết ra ở `MEMORIAL_SCHEDULE` ngay dưới). Trong tệp lịch, mỗi lần nhắc là một sự kiện riêng:
  đừng gộp thành nhiều `VALARM` của một sự kiện, có lịch chỉ giữ cái đầu. Bác không nhớ ngày thì đánh dấu một ô, chỉ lưu
  tên (người dùng nhờ, 26/12/2026): để ở khoá riêng `nk.undatedMemorials`, đừng gộp vào `memorialDays`, vì những chỗ nhắc
  giỗ đều coi ai trong đó cũng có ngày. Nói để ghi (`MemorialVoice.tsx`, hiểu câu nói ở `src/domain/spokenMemorial.ts`;
  người dùng nhờ, 26/12/2026) thì luôn hiện lại cho bác xem rồi mới lưu: đừng tự lưu, nghe nhầm một ngày là năm nào cũng
  nhắc sai.
- Người mới mất (`MemorialRites.tsx`; người dùng duyệt, 29/12/2026) vẫn nằm trong `nk.memorialDays`, có thêm `died`
  (ngày mất, dương lịch) và `moved` (nhà mình dời từng lễ mấy ngày). Lễ 49 ngày, 100 ngày, giỗ đầu thì tính ra
  (`ritesOf`), không lưu; `remindedMemorials` đã gồm cả ba. Tính ngày mất là ngày thứ nhất, nhưng mỗi nhà cúng một khác:
  đừng bỏ nút "Đổi ngày cúng", đừng ghi cách nào mới đúng. Lễ 49 ngày, 100 ngày thì đừng mời đọc Văn khấn Gia tiên, vì
  bài đó khấn ngày giỗ: hỏi `hasAnniversary` trước.
- Giỗ chung (`SharedMemorial.tsx`; người dùng chọn, 26/12/2026): người chưa nhớ ngày được nhắc vào một ngày chung mỗi
  năm, `nk.sharedMemorialDay`, âm lịch hay dương lịch (`solar`, như 27/7). Chỗ nào nhắc giỗ thì đọc `remindedMemorials`,
  đừng đọc thẳng `memorialDays` kẻo sót giỗ chung; gọi tên giỗ bằng `memorialTitle`, lời trong văn khấn bằng
  `memorialInPrayer`. Mỗi nhà cúng một ngày khác nhau: đừng ghi ngày nào là đúng lệ, đừng tự chọn sẵn cho bác. Đừng đưa
  nút chọn ngày chung vào bảng ghi tên: bác dễ tưởng xong rồi, quên lưu tên.
- Ở Trang chủ và trong danh sách ngày giỗ, tên người đã khuất phải in đậm, nổi bật (người dùng nhờ, 31/12/2026): dùng
  `MemorialTitle`, `DeceasedName` (`MemorialParts.tsx`), đừng ghi thẳng chữ của `memorialTitle`.
- Lịch âm dương (`src/ui/components/LunarCalendar.tsx`) dùng chung cho bảng ghi ngày giỗ, lịch công phu và lịch xem hằng
  ngày, vẽ theo ảnh mẫu người dùng đưa (26/12/2026): giấy kem, thanh thứ nâu, hoa sen, số to là ngày dương, số nhỏ là
  ngày âm; giữ màu riêng ở cả hai giao diện. Chữ vàng đậm hơn ảnh và số màu nâu trong ô vàng là chủ ý, cho đủ tương
  phản: đừng đổi sang chữ trắng. Cỡ chữ tính theo bề ngang tờ lịch (`cqw`), nhỏ nhất 14 px. Lịch luôn cao sáu hàng và
  dòng "Âm lịch: …" luôn chừa đủ chỗ cho tháng dài nhất, để mũi tên đứng yên dưới ngón tay khi bấm liền. Bảng ghi ngày
  giỗ giữ hai ô "Ngày âm lịch", "Tháng âm lịch" ở trên tờ lịch, vì nhiều nhà nhớ giỗ theo ngày âm.
- Lịch xem hằng ngày (`DayCalendar.tsx`, `src/domain/dayEvents.ts`; người dùng nhờ, 29/12/2026) mở từ dòng ngày âm ở thẻ
  Hôm nay và từ ô tìm kiếm: đừng thêm nút riêng ở Trang chủ. Chấm tròn là ngày lễ, hình thoi là ngày giỗ: giữ khác cả
  hình, cho bác khó phân biệt màu. Lịch dừng ở năm 2050 (`LAST_MONTH`) vì từ năm 2054 `lunar.ts` có ngày sai. Chỗ nào
  cho xem ngày trước năm 1976 thì phải nhắc lịch in hồi đó có tháng lệch một ngày (`SAME_CALENDAR_SINCE`). Tháng đã qua
  hơn một năm thì không ghi ngày giỗ, vì trang không biết các cụ mất năm nào.
- Tìm theo tên bác hay gọi (người dùng duyệt, 29/12/2026): các tên ở `src/domain/searchNames.ts`, không ghi vào danh
  mục. Chỉ ghi tên của chính bài, chính mục, hay vị được niệm trong bài; bài trang chưa có thì đừng ghi. Tên mục
  (`section`) phải giống hệt tên ở Mục lục: sai một chữ thì thẻ chỉ mở ra đầu bài, nên đổi lời bài thì xem lại. Mở tới
  mục (`openChantSection`) không được ghi đè chỗ bác đang tụng dở.
- Tìm bằng câu nói (người dùng duyệt, 31/12/2026): "mở…", "cho tôi nghe…" thì `src/domain/searchRequest.ts` bỏ chữ nhờ
  rồi mới tìm, có chữ "nghe" thì bài kinh nghe lên trước. Thêm chữ nhờ thì thử lại những tên bài có chính chữ đó ("hộ
  niệm", "phát nguyện", "cầu an cho…"): cả câu đã là tên bài, tên mục thì phải tìm nguyên câu.
- Nút "Nghe kinh này", "Tụng kinh này" nối bài tụng với bài nghe cùng bộ kinh theo `src/data/sutraPairs.ts`. Đừng dùng
  `trackIds` của bài tụng trong `catalog.json` cho việc đó: bài có `trackIds` là lời chạy theo đúng một bài audio, không
  hiện ở mục Tụng kinh. Thêm bài nghe của một bộ kinh đã có lời tụng thì ghi vào `sutraPairs.ts`.
- Bài tụng kinh chỉ có ở bản web (Chú Đại Bi): tên bài ở `src/data/tungKinh.json`, lời bài ở
  `public/data/tung-kinh/*.txt` (cách viết như `public/data/chants/`), không ghi vào `catalog.json` hay `chants/` (lý do
  như văn cúng, ngay dưới). `withWebOnly` (`src/data/catalog.ts`) ghép vào sau các bài chép từ Android. Không ghi
  `offering` thì là bài tụng kinh như mọi bài khác, chia theo "Mỗi ngày tụng" được. Lời dặn có hai câu thì mỗi câu một
  ngoặc, kẻo bị tụng thành lời; dấu chuông "O" để ở cuối câu có tụng, đứng một mình một dòng thì chuông không kêu.
- Thần chú tụng nhiều biến (`src/domain/chantTurns.ts`): tệp lời chỉ viết một biến; ngay dưới có lời dặn "(… tụng 7, 21 …
  biến)" thì màn tụng cho chọn 1, 3, 7, 21 biến (`nk.chantTurns`) và tự viết lại đủ số biến. Đừng sửa lời dặn đó, đừng
  chép thần chú nhiều lần vào tệp. Bài như vậy không chia theo "Mỗi ngày tụng". Số dòng của bài đổi theo số biến: đổi ở
  màn tụng thì qua `changeTurns`, kẻo lạc chỗ đang tụng, chỗ dở đã nhớ.
- Văn cúng (chỉ có ở bản web): tên bài, nguồn, lời giới thiệu ở `src/data/vanCung.json`, lời bài ở
  `public/data/van-cung/*.txt` (cách viết như `public/data/chants/`). Đừng ghi vào `catalog.json` hay `chants/`:
  `npm run sync-android` chép đè. Chúng là bài tụng (`Chant`, `offering: true`), mở ở `#/tung-kinh/<id>`, nên chức năng
  mới của màn tụng thì có luôn; chỉ không chia theo "Mỗi ngày tụng". Lời không tụng (lời giới thiệu) để ở `intro`; câu chỉ
  dẫn, chữ "Hoặc" thì viết cả dòng trong ngoặc. Thêm bài thì xem lại cách chia dòng, và chỉ dùng lời người dùng đưa hay
  nguồn cho phép.
- Văn cúng đọc nơi đang cúng (người dùng nhờ, 31/12/2026): mỗi lần mở bài đều hỏi "Bác đang cúng ở đâu?" (`PlaceCard`).
  Đừng lấy nơi ở trong Cài đặt, trừ khi bác chọn "Tại nhà"; nơi lần trước (`nk.offeringPlace`) chỉ để gợi ý, không tự
  điền. Bài nào có "tại……" thì được hỏi, nên thêm bài văn cúng thì cần một câu như vậy; ở bài cầu siêu và Kệ phóng sinh,
  câu đó do trang thêm, có ghi chú trong ngoặc.
- Nút "Lấy chỗ bác đang đứng" ở văn cúng (`src/app/whereAmI.ts`) gửi toạ độ của bác tới Nominatim của OpenStreetMap;
  người dùng đã đồng ý, chỉ cho ba bài văn cúng (31/12/2026). Phải giữ quy định của họ (link và cách làm ở README): chỉ
  hỏi khi bác bấm, không tự hỏi, không gợi ý theo từng chữ gõ, không hỏi dồn, ghi nguồn cạnh tên, không lưu toạ độ. Họ
  yêu cầu ngừng thì tắt ở `public/data/ban-do.json`; tệp này phải nằm ngoài phần lưu sẵn (`globIgnores`).
- iPhone: xin vị trí (`askPosition`) phải nằm ngay trong cú chạm, đừng `await` gì trước đó, kẻo Safari từ chối mà không
  hỏi bác. Safari nhớ lời từ chối tới khi đóng trang, nên lần sau xin ở khung ẩn `public/vi-tri.html`; tệp này phải
  được lưu sẵn, kẻo service worker đưa cả trang vào khung. Lời chỉ cách bật quyền ở `src/ui/placeHelp.ts`. Trang mở từ
  biểu tượng có công tắc vị trí riêng trong Dịch vụ hệ thống, bật cho Safari thôi chưa đủ: bị chặn thì mời "Mở bài này
  bằng Safari" trước, các bước bật để sau. Đừng khuyên bác xoá biểu tượng rồi thêm lại: mất hết ngày giỗ, chỗ đang tụng.
- Bấm một nút lần nữa mà vẫn hỏng thì màn hình phải khác lần trước (`again` ở `usePlaceFinder.ts`): y như cũ thì bác
  tưởng nút không ăn (người dùng báo đúng như vậy, 31/12/2026).
- Lời điền vào chỗ trống đổi giữa chừng thì số chữ của bài đổi theo: chỗ đang tụng phải tính lại bằng `sameWordAs`
  (`src/domain/readingText.ts`), như màn tụng đang làm, kẻo chữ nhảy sang câu khác.
- Văn khấn chỉ có ở bản web (Văn khấn Giao thừa) ở `src/data/vanKhan.json`, viết như `prayers` trong `catalog.json`,
  không ghi thẳng vào đó (lý do như văn cúng, ngay trên). Trong Văn khấn Giao thừa, tên hai năm và các vị quan của năm
  lấy từ `src/domain/newYearEve.ts`: đừng viết sẵn một năm vào lời. Người dùng đưa lời này với tên "văn khấn ông Công
  ông Táo", nhưng đây là bài cúng giao thừa; bài cúng ông Công ông Táo (23 tháng Chạp) trang chưa có, nên gõ "ông Táo"
  thì đừng cho ra bài này. Đêm giao thừa thẻ Hôm nay có nút mở thẳng bài này (`newYearNight`), còn tới 4 giờ sáng mùng
  1; đừng ghi giao thừa vào `specialDays.ts`, vì máy chủ nhắc dùng chung tệp đó.
- Kệ phóng sinh từng nằm ở "Văn khấn": địa chỉ và đường dẫn đã gửi đi kiểu cũ vẫn phải mở được, nhờ `src/domain/moved.ts`
  (`nav.ts`, `scripts/sharePages.ts` dùng). Chuyển bài từ Văn khấn sang phần khác thì ghi mã bài vào đó.
- Màu và cỡ chữ: `src/styles/theme.css` (tối là mặc định, `[data-theme='light']`), cỡ chữ đổi bằng `--text-scale`.
- Không cho phóng to cả trang (người dùng muốn thế): viewport `maximum-scale=1, user-scalable=no` (`index.html`),
  `touch-action: pan-x pan-y` ở `html` (`theme.css`; cách chặn chính trên iPhone, vì Safari bỏ qua user-scalable=no) và
  `src/app/noZoom.ts` (cử chỉ chụm của Safari, Ctrl + lăn chuột, Ctrl + "+" / "−"; Ctrl + 0 vẫn để). Đừng bỏ. Phần tử
  mới chỉ được đặt touch-action hẹp hơn (`pan-y`, `none`), không đặt `manipulation` hay `pinch-zoom`. axe báo
  `meta-viewport` là chủ ý. Chữ to hơn thì dùng `--text-scale`; ở màn đọc chụm hai ngón vẫn đổi cỡ chữ
  (`usePinchToResize`, nghe sự kiện chạm).
- Biểu tượng trên màn hình chính (`public/icons`) là của riêng bản web, khác bản Android: lá bồ đề xanh trong vòng tròn
  vàng, nền trắng, làm từ `design/icon-source.webp` bằng `npm run icons` (`scripts/make-icons.mjs`). Đừng sửa tay các tệp
  PNG; đổi ảnh gốc thì đo lại tâm, bán kính vòng tròn (`RING`). Bản maskable giữ vòng tròn trong vùng an toàn (đường kính
  80%). `npm run sync-android` không chép biểu tượng nữa. Lệnh đó cũng ghi `design/icon-version.json`; `vite.config.ts`
  gắn dấu này vào địa chỉ biểu tượng (`iconUrl`, `?v=…`). Đừng bỏ: Chrome từ bản 144 coi biểu tượng cùng địa chỉ là chưa
  đổi, máy đã thêm vào màn hình chính sẽ giữ mãi biểu tượng cũ.
- Lưu của người dùng (bài đã lưu, nghe gần đây, chỗ nghe dở, chỗ tụng dở, lịch công phu, hồi hướng, người tụng, cài
  đặt) ở `localStorage` (`src/data/userData.ts`). Sao lưu ra tệp lấy mọi khoá `nk.*` trừ những khoá của riêng máy (xem
  `SKIPPED` trong `src/data/backup.ts`, như `lastQueue`, `backupHint`): thêm khoá mới là bộ nhớ đệm hay của riêng máy
  thì thêm vào đó. Đường dẫn bản sao (`src/data/backupLink.ts`) mang cùng dữ liệu, nén gzip sau dấu `#`; nó nằm trong
  tin nhắn của người dùng, nên đổi cách mã thì vẫn phải đọc được kiểu cũ (số phiên bản ở đầu dữ liệu). Thêm loại dữ liệu
  bác tự ghi (như ngày giỗ) thì kể cả nó trong hộp hỏi lấy lại (`contentsOf` ở `RestoreLinkDialog.tsx`), kẻo hộp báo bản
  sao trống.
- Lời bài tụng chia dòng ở luồng nền (`src/reading/chantWorker.ts`, gọi qua `src/reading/chantLines.ts`); trình duyệt
  không chạy được luồng nền thì chia ngay trên trang. Số chữ, số phút của từng bài đếm một lần rồi lưu
  (`nk.chantLengths`), đếm lại mỗi lần build mới.

## Lệnh

```bash
npm install
npm run dev            # http://localhost:5173 (mở được cả từ điện thoại cùng mạng Wi-Fi)
npm run build          # tsc + vite build ra dist/
npm run preview        # xem bản build, có service worker
npm run sync-android   # chép danh mục, lời kinh, ảnh, icon vector từ ../NgheKinh (hoặc: npm run sync-android -- <đường dẫn>)
npm run icons          # làm lại biểu tượng trên màn hình chính (public/icons) từ design/icon-source.webp

# Máy chủ nhắc tụng (push-server/); lệnh wrangler luôn chạy qua push-server/wrangler.mjs để không ghi gì ra ngoài dự án
npm --prefix push-server run setup      # cài lần đầu, người dùng tự chạy (đăng nhập Cloudflare); chạy lại được
npm --prefix push-server run dev        # chạy thử ở http://localhost:8787 (cần push-server/.dev.vars, không vào git)
npm --prefix push-server run typecheck
npm --prefix push-server run deploy     # đưa máy chủ lên: chỉ khi được bảo (lệ tự push ở mục Git không gồm việc này)
```

Thử trên trình duyệt có khung bị ẩn thì trang không được vẽ lại: `requestAnimationFrame` không chạy (bảng, thẻ báo
trượt lên chậm hay đứng giữa chừng) và sự kiện máy đổi sáng / tối chỉ đến khi trang được vẽ lại (chụp màn hình là vẽ
lại). Đó không phải lỗi của trang: xem trạng thái trong DOM thay vì tin ảnh chụp.

## Git

- Kho cá nhân https://github.com/Tuancoder128/NgheKinh-Web, chỉ dùng nhánh `main` (không tạo nhánh khác).
- Tên và email đặt bằng `git config --local` (tài khoản Tuancoder128, email noreply của GitHub); không sửa cấu hình git
  toàn máy. Máy ở công ty có Avast chặn TLS nên đặt thêm `git config --local http.sslBackend schannel`.
- Code xong, kiểm tra đạt (`npm run build` chạy được, đã thử trên trình duyệt những gì vừa sửa) thì tự commit và push,
  không cần hỏi lại (người dùng dặn 23/12/2026, nhắc lại 24/12/2026). Việc còn dở hay kiểm tra chưa đạt thì không đẩy
  lên: nói rõ rồi hỏi. Chỗ nào chưa thử được (điện thoại thật) thì ghi trong lời báo. Lời commit viết tiếng Việt.
- Mỗi lần đẩy lên `main` là trang trên GitHub Pages (https://tuancoder128.github.io/NgheKinh-Web/) được cập nhật,
  ai cũng xem được: đẩy lên là đưa cho người dùng, nên `npm run build` phải chạy được trước khi push.
- Không đổi chế độ công khai / riêng tư của kho hay cài đặt Pages khi chưa được đồng ý.

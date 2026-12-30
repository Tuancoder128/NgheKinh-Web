import { browserName, inAppBrowser, isIpad, safariVersion } from '../../app/install';
import type { InstallStep } from './InstallCard';

// Các bước thêm Nghe Kinh vào màn hình chính trên iPhone, iPad (chỉ có ở bản web). Apple không cho trang tự thêm, nên
// lời chỉ phải đúng với chỗ bác đang mở: mỗi đời Safari để nút một nơi, trình duyệt khác một nơi, còn trong Zalo,
// Messenger… thì phải ra Safari trước. Chữ trong “…” là chữ trên iPhone tiếng Việt, hình ở mỗi bước giống hình trên
// nút. Tra ngày 30/12/2026 (nguồn trong README, mục "iPhone: chỉ đúng nút của từng nơi"). Có iOS mới, hay Zalo,
// Messenger đổi trình đơn thì sửa ở đây.

const SHARE_BUTTON = 'nút Chia sẻ (ô vuông có mũi tên lên)';
const CONFIRM: InstallStep = ['check', 'Bấm “Thêm” ở góc trên bên phải.'];
/** iOS 17 trở xuống ghi tắt. iPad khai như máy Mac, không có số đời iOS, nên Safari thì đọc số của Safari. */
const oldIos = safariVersion > 0 ? safariVersion < 18 : / OS (?:\d|1[0-7])_/.test(navigator.userAgent);
const HOME_ITEM = oldIos ? '“Thêm vào MH chính”' : '“Thêm vào Màn hình chính”';

/** Các bước ở trình duyệt thật: Safari theo từng đời, Chrome, trình duyệt khác. */
export function iosAddSteps(): readonly InstallStep[] {
  return browserName === 'Safari' ? safariSteps() : otherBrowserSteps();
}

function safariSteps(): readonly InstallStep[] {
  const add: InstallStep = [
    'addBox',
    `Kéo xuống, bấm ${HOME_ITEM}.`,
    'Không thấy thì kéo xuống cuối, bấm “Sửa tác vụ”, rồi bấm dấu cộng cạnh dòng đó.',
  ];
  const share: InstallStep = [
    'iosShare',
    `Bấm ${SHARE_BUTTON} ở ${isIpad ? 'góc trên bên phải' : 'giữa thanh dưới cùng'}.`,
  ];
  if (safariVersion < 26) return [share, add, CONFIRM];
  // Từ iOS 26, bảng chia sẻ chỉ hiện vài mục, mục cần tìm nằm sau nút này.
  const more: InstallStep =
    safariVersion === 26
      ? ['expandCircleDown', 'Bấm “Xem thêm”, nút tròn có mũi tên xuống.', 'Có máy ghi “Thêm”, nút tròn có ba chấm.']
      : ['expandCircleDown', 'Bấm “Xem thêm”, nút tròn có mũi tên xuống.'];
  if (isIpad) return [share, more, add, CONFIRM];
  // Kiểu thanh có sẵn của máy giấu nút Chia sẻ trong nút này. Bác nào đã đổi kiểu thanh thì nút Chia sẻ nằm sẵn ở dưới;
  // trang không biết được máy đang để kiểu nào.
  const hasShare = `Máy nào thấy sẵn ${SHARE_BUTTON} thì bấm nút đó, rồi làm từ bước 3.`;
  const menu: InstallStep =
    safariVersion === 26
      ? ['moreHoriz', 'Bấm nút ba chấm ••• ở cuối màn hình, bên phải ô địa chỉ.', hasShare]
      : ['notes', 'Bấm nút ba gạch ở cuối màn hình, bên trái ô địa chỉ.', hasShare];
  return [menu, ['iosShare', 'Bấm “Chia sẻ”.'], more, add, CONFIRM];
}

function otherBrowserSteps(): readonly InstallStep[] {
  return [
    browserName === 'Chrome'
      ? ['iosShare', `Bấm ${SHARE_BUTTON} ở bên phải ô địa chỉ.`]
      : [
          'iosShare',
          `Bấm ${SHARE_BUTTON}.`,
          'Không thấy thì bấm nút ≡ hoặc ••• của trình duyệt, rồi chọn “Chia sẻ”.',
        ],
    [
      'addBox',
      `Kéo xuống, bấm ${HOME_ITEM}.`,
      'Chưa thấy thì bấm “Xem thêm” trước. Vẫn không có thì bác mở trang này bằng Safari rồi làm lại.',
    ],
    CONFIRM,
  ];
}

/** Các bước mở trang bằng Safari khi đang ở trong Zalo, Messenger…: trong đó không có mục thêm vào màn hình chính. */
export function iosLeaveSteps(): readonly InstallStep[] {
  const continued: InstallStep = [
    'explore',
    'Trang mở ra bằng Safari, kèm các bước để bác làm tiếp.',
    'Không thấy thì bác về Trang chủ, bấm nút vàng “Thêm Nghe Kinh vào màn hình chính”.',
  ];
  // Nói rõ nút của ai, ở đâu: góc trên bên phải của bảng này là nút "Đóng".
  const dots = `Bấm nút ba chấm ••• của ${inAppBrowser}, ở góc trên cùng bên phải màn hình.`;
  switch (inAppBrowser) {
    case 'Zalo':
      return [
        ['moreHoriz', dots],
        ['openInBrowser', 'Chọn “Mở bằng Safari”.', 'Có máy ghi “Mở bằng trình duyệt”.'],
        continued,
      ];
    case 'Messenger':
    case 'Facebook':
    case 'Instagram':
    case 'Threads':
      return [
        ['moreHoriz', dots, 'Không thấy thì bác tìm nút đó ở góc dưới.'],
        [
          'openInBrowser',
          'Chọn dòng có chữ “trình duyệt bên ngoài”.',
          'Có máy ghi “Mở trong trình duyệt” hay “Mở bằng Safari”.',
        ],
        continued,
      ];
    default:
      return [
        [
          'moreHoriz',
          `Bấm nút ba chấm •••${inAppBrowser ? ` của ${inAppBrowser}` : ''}, ở góc trên cùng hay góc dưới màn hình.`,
          'Thấy hình la bàn của Safari thì bấm luôn hình đó.',
        ],
        ['openInBrowser', 'Chọn “Mở bằng Safari” hay “Mở bằng trình duyệt”.'],
        continued,
      ];
  }
}

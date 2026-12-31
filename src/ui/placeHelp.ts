import { browserName, inAppBrowser, isAndroid, isIos, isIpad, launchedStandalone } from '../app/install';
import type { PlaceProblem } from '../app/whereAmI';
import type { InstallStep } from './components/InstallCard';
import { speechSupported } from './speech';

// Chưa tìm được chỗ bác đang đứng thì nói vì sao, và bác làm gì tiếp. Chữ trong “…” là chữ bác thấy trên máy: máy để
// tiếng Việt thì chữ tiếng Việt, máy để tiếng khác thì chữ tiếng Anh. Nguồn ở README, mục "Nút "Lấy chỗ bác đang
// đứng"". iOS, Chrome đổi tên mục thì sửa ở đây.

const inVietnamese = navigator.language.toLowerCase().startsWith('vi');
const word = (vietnamese: string, english: string) => `“${inVietnamese ? vietnamese : english}”`;

/** Chữ trên nút đồng ý, ở câu máy hỏi có cho xem vị trí không. */
export const ALLOW = word('Cho phép', 'Allow');

/** Làm gì khi không lấy được chỗ đứng. */
export const INSTEAD = speechSupported ? 'nói hay gõ nơi cúng' : 'gõ nơi cúng';

/** Lời báo vì sao chưa tìm được. Bị chặn mà máy có [ALLOW_PLACE_GUIDE] thì hiện các bước đó, không hiện lời này. */
export const PLACE_MESSAGES: Record<PlaceProblem, string> = {
  refused: `Máy chưa được xem vị trí. Bác bấm lại rồi chọn ${ALLOW}, hoặc ${INSTEAD} nhé.`,
  blocked:
    inAppBrowser == null
      ? 'Trình duyệt đang chặn, chưa cho Nghe Kinh xem vị trí. Bác vào phần cài đặt của trình duyệt, cho trang này ' +
        `xem “Vị trí” rồi bấm lại, hoặc ${INSTEAD} nhé.`
      : `Mở trong ${inAppBrowser || 'đây'} thì Nghe Kinh chưa xem được vị trí. Bác mở trang này bằng Chrome, hoặc ` +
        `${INSTEAD} nhé.`,
  position: `Máy chưa tìm được chỗ bác đang đứng. Bác ra chỗ thoáng rồi bấm lại, hoặc ${INSTEAD} nhé.`,
  // Mất mạng thì phần lớn máy cũng không nghe được giọng nói.
  offline: 'Máy đang mất mạng nên chưa hỏi được tên chỗ này. Bác gõ nơi cúng nhé.',
  service: `Bản đồ đang bận, chưa cho biết tên chỗ này. Lát nữa bác bấm lại, hoặc ${INSTEAD} nhé.`,
  unnamed: `Bản đồ chưa có tên chỗ này. Bác ${INSTEAD} nhé.`,
};

const PRESS_AGAIN = 'Quay lại đây, bấm “Lấy chỗ bác đang đứng”.';

const device = isIpad ? 'iPad' : 'iPhone';
/** iPhone, mở từ biểu tượng trên màn hình chính: máy có công tắc riêng, cho phép ở Safari thôi thì chưa đủ. */
const fromIcon = isIos && launchedStandalone.peek();

/** iPhone, iPad: quyền xem vị trí nằm trong cài đặt của máy, mỗi nơi mở trang một dòng riêng. */
function iosSteps(): readonly InstallStep[] {
  const locationServices = word('Dịch vụ định vị', 'Location Services');
  const name = inAppBrowser || browserName;
  const row =
    name === 'Safari'
      ? word('Trang web Safari', 'Safari Websites')
      : name
        ? `“${name}”`
        : 'tên nơi bác đang mở trang này';
  // Công tắc này có từ iOS 18.2. Máy ghi đủ là "Duyệt web trong ứng dụng" (In-App Web Browsing).
  const iconSwitch: InstallStep = [
    'settings',
    `Kéo xuống cuối, bấm ${word('Dịch vụ hệ thống', 'System Services')}, gạt dòng có chữ ` +
      `${word('Duyệt web', 'Web Browsing')} cho xanh.`,
    'Mở từ biểu tượng thì máy theo dòng này. Không có dòng đó thì bác bỏ qua.',
  ];
  return [
    [
      'settings',
      `Mở ${word('Cài đặt', 'Settings')} của ${device}, bấm ` +
        `${word('Quyền riêng tư & Bảo mật', 'Privacy & Security')}, rồi ${locationServices}.`,
    ],
    ['myLocation', `Gạt nút ${locationServices} ở trên cùng cho xanh.`],
    // Máy ghi đủ là "Khi dùng ứng dụng"; chữ sau không được hiện trên trang (CLAUDE.md).
    [
      'explore',
      `Kéo xuống, bấm ${row}, chọn ${word('Khi dùng…', 'While Using…')}${fromIcon ? ', rồi quay lại' : ''}.`,
    ],
    ...(fromIcon ? [iconSwitch] : []),
    [
      'check',
      `${PRESS_AGAIN} Máy hỏi thì bấm ${ALLOW}.`,
      'Vẫn chưa được thì bác đóng hẳn Nghe Kinh, mở lại rồi bấm lần nữa.',
    ],
  ];
}

/** Chrome trên Android, kể cả khi mở từ biểu tượng trên màn hình chính: quyền của từng trang nằm trong Chrome. */
const chromeSteps: readonly InstallStep[] = [
  ['moreVert', `Mở Chrome, bấm nút ⋮ ở góc trên bên phải, chọn ${word('Cài đặt', 'Settings')}.`],
  ['settings', `Bấm ${word('Cài đặt trang web', 'Site settings')}, rồi ${word('Vị trí', 'Location')}.`],
  [
    'myLocation',
    `Ở phần ${word('Không được phép', 'Not allowed')}, bấm nút ⋮ cạnh dòng “${location.hostname}”, chọn ${ALLOW}.`,
  ],
  ['check', PRESS_AGAIN],
];

export interface AllowPlaceGuide {
  /** Vì sao chưa được. */
  readonly intro: string;
  /** Bấm lại mà máy vẫn chặn. */
  readonly again: string;
  readonly steps: readonly InstallStep[];
}

/** Máy chặn sẵn, không hỏi bác: các bước bật lại quyền xem vị trí. Null ở nơi chưa biết chắc các bước. */
export const ALLOW_PLACE_GUIDE: AllowPlaceGuide | null = isIos
  ? {
      intro: fromIcon
        ? `${device} đang chặn trang mở từ biểu tượng, chưa cho xem vị trí.`
        : `${device} đang chặn, chưa cho Nghe Kinh xem vị trí.`,
      again: `Vừa thử lại mà ${device} vẫn chặn.`,
      steps: iosSteps(),
    }
  : isAndroid && browserName === 'Chrome'
    ? {
        intro: 'Máy đang chặn, chưa cho Nghe Kinh xem vị trí.',
        again: 'Vừa thử lại mà máy vẫn chặn.',
        steps: chromeSteps,
      }
    : null;

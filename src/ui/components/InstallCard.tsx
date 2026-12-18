import { useId } from 'preact/hooks';
import {
  addViaChrome,
  canAskToInstall,
  inAppBrowser,
  installWay,
  isIos,
  isSamsungInternet,
  launchedStandalone,
  promptInstall,
  type InstallWay,
  waitingForInstall,
} from '../../app/install';
import { installCardDue } from '../../app/installNudge';
import { openInChromeToAdd } from '../../app/openInBrowser';
import { showText } from '../../data/messages';
import { markStandaloneWelcomed, snoozeInstallHint, standaloneWelcomed } from '../../data/userData';
import { Icon, type IconName } from '../Icon';
import { OpenInBrowserButton, showsOpenInBrowser } from './InAppNotice';
import { Spinner } from './Spinner';
import './HintCard.css';

/** Một bước bác tự làm trên máy: icon của nút cần bấm, rồi lời chỉ. */
export type InstallStep = readonly [IconName, string];
type Step = InstallStep;

const BENEFIT = 'Lần sau bác chạm vào biểu tượng là mở, kín cả màn hình, không phải tìm lại đường dẫn.';

const STEPS: Partial<Record<InstallWay, readonly Step[]>> = {
  ios: [
    // Safari trên iOS 26 để nút Chia sẻ trong nút ••• ở cạnh ô địa chỉ.
    [
      'iosShare',
      'Bấm nút Chia sẻ (ô vuông có mũi tên chỉ lên), ở thanh dưới cùng hoặc trên cùng. Không thấy nút đó thì bấm nút ' +
        '••• trước.',
    ],
    ['addToHomeScreen', 'Kéo xuống, chọn “Thêm vào MH chính” (hay “Thêm vào Màn hình chính”).'],
    ['check', 'Bấm “Thêm” ở góc trên bên phải.'],
  ],
  android: [
    ['moreVert', 'Bấm nút ⋮ ở góc trên bên phải của trình duyệt.'],
    // Chrome mới có máy ghi mục này là "Cài đặt …" (chữ sau không được hiện trên trang, xem CLAUDE.md); hộp hỏi sau đó
    // có nút "Cài đặt".
    ['addToHomeScreen', 'Chọn “Thêm vào màn hình chính” (có máy ghi “Cài đặt…”).'],
    ['check', 'Bấm “Cài đặt” (hay “Thêm”).'],
  ],
  inApp: isIos
    ? [
        ['moreHoriz', 'Bấm nút ba chấm ••• ở góc trên hay góc dưới.'],
        ['openInBrowser', 'Chọn “Mở bằng trình duyệt” (hay “Mở bằng Safari”).'],
      ]
    : [
        ['moreVert', 'Bấm nút ba chấm ⋮ ở góc trên bên phải.'],
        ['openInBrowser', 'Chọn “Mở bằng trình duyệt” (hay “Mở bằng Chrome”).'],
      ],
};

/**
 * Trong Zalo có chỗ chọn cách mở đường dẫn: chọn trình duyệt một lần là từ đó mọi đường dẫn trong Zalo, kể cả của Nghe
 * Kinh, mở thẳng bằng trình duyệt của máy (Chrome, iPhone: Safari). Zalo bản 2026 để ở Cá nhân → Quyền riêng tư → phần
 * "Quyền của tiện ích" (CafeF, 01/08/2026); bản cũ ở Cá nhân → Cài đặt → Quyền riêng tư → "Tiện ích" → "Mở bằng trình
 * duyệt web" (Thế Giới Di Động, 2023). Zalo đổi trình đơn thì sửa lời này.
 */
export const ZALO_SETTING_TIP =
  'Để từ nay Zalo luôn mở đường dẫn bằng trình duyệt: trong Zalo bấm Cá nhân → Quyền riêng tư (có máy phải bấm hình ' +
  'bánh răng trước), kéo xuống phần “Quyền của tiện ích” (máy cũ ghi “Tiện ích”), rồi chọn mở link bằng trình duyệt web.';

/** Trình duyệt Samsung Internet: trình đơn ≡ ở góc dưới, mục "Thêm trang vào" rồi "Màn hình chờ". */
const SAMSUNG_STEPS: readonly Step[] = [
  ['menu', 'Bấm nút ≡ ở góc dưới bên phải của trình duyệt.'],
  ['addToHomeScreen', 'Chọn “Thêm trang vào”, rồi chọn “Màn hình chờ”.'],
  ['check', 'Bấm “Thêm”.'],
];

/** Tên, lời giải thích và các bước tự làm của thẻ (hay bảng) thêm vào màn hình chính, theo cách thêm trên máy [way]. */
export function installCopy(way: InstallWay): { title: string; text: string; steps: readonly Step[] } {
  const title =
    way !== 'inApp'
      ? 'Thêm Nghe Kinh vào màn hình chính'
      : inAppBrowser
        ? `Bác đang mở Nghe Kinh trong ${inAppBrowser}`
        : 'Bác nên mở Nghe Kinh bằng trình duyệt';
  const text =
    way === 'inApp'
      ? 'Mở ở đây thì không thêm được biểu tượng ra màn hình chính, kinh có thể tắt khi tắt màn hình, và bài đã lưu, chỗ ' +
        'tụng dở chỉ nằm ở đây. Bác mở bằng trình duyệt nhé:'
      : way === 'ios'
        ? `${BENEFIT} Bài đã lưu, chỗ tụng dở cũng được giữ kỹ hơn: Safari xoá dữ liệu của trang nào bảy ngày không mở.`
        : BENEFIT;
  const steps = way === 'android' && isSamsungInternet ? SAMSUNG_STEPS : (STEPS[way] ?? []);
  return { title, text, steps };
}

/** Các bước bác tự làm trên máy, đánh số, mỗi bước có hình nút cần bấm. */
export function InstallSteps({ steps }: { steps: readonly Step[] }) {
  if (steps.length === 0) return null;
  return (
    <ol class="hint-card__steps">
      {steps.map(([icon, step], index) => (
        <li key={step} class="hint-card__step">
          <span class="hint-card__number" aria-hidden="true">
            {index + 1}
          </span>
          <Icon name={icon} size={24} class="hint-card__step-icon" />
          <span class="t-body-large">{step}</span>
        </li>
      ))}
    </ol>
  );
}

/**
 * Thẻ thêm vào màn hình chính có hiện ở [place] không (Trang chủ xếp các thẻ nhắc theo thứ tự, mỗi lúc một thẻ). Ở
 * Trang chủ chỉ khi đang mở trong Zalo, Facebook…, theo lượt nhắc của src/app/installNudge.ts: ở trình duyệt thật đã có
 * nút nổi (InstallFab).
 */
export function showsInstallCard(place: 'home' | 'settings'): boolean {
  const way = installWay.value;
  if (way === 'installed' || way === 'none') return false;
  return place === 'settings' || installCardDue();
}

/**
 * Thẻ thêm Nghe Kinh vào màn hình chính (chỉ có ở bản web): ở Cài đặt; và ở Trang chủ khi đang mở bên trong Zalo,
 * Facebook… (nút "Mở bằng Chrome", Zalo kèm chỗ chọn để luôn mở bằng trình duyệt; bấm "Để sau" thì 14 ngày sau mới nhắc
 * lại, ba lần thì thôi). Trình duyệt đã sẵn sàng thì một nút to: bấm là hộp hỏi "Cài đặt" của trình duyệt hiện ngay.
 * Trình duyệt Android không hiện được hộp hỏi thì nút mở bằng Chrome để thêm. Android mà trình duyệt chưa sẵn sàng
 * (Chrome lần đầu mở trang, chừng nửa phút đầu) thì vòng xoay "Đang chuẩn bị…", sẵn sàng là có nút. iPhone (Apple không
 * cho trang tự thêm), hay Android chờ hết cỡ (waitingForInstall) mà trình duyệt vẫn không cho, thì các bước tự làm. Đã
 * có biểu tượng, hay đang ở máy tính mà trình duyệt không cho thêm, thì không hiện.
 */
export function InstallCard({ place }: { place: 'home' | 'settings' }) {
  const id = useId();
  const way = installWay.value;
  if (!showsInstallCard(place)) return null;
  const home = place === 'home';
  const { title, text, steps } = installCopy(way);
  // Một nút là hiện hộp hỏi "Cài đặt" của trình duyệt; trình duyệt không hiện được thì nút mở bằng Chrome để thêm.
  const ask = canAskToInstall();
  const viaChrome = way === 'android' && addViaChrome.value;
  // Android, trình duyệt sắp sẵn sàng: chờ nút thêm, không bắt bác làm tay.
  const waiting = way === 'android' && !viaChrome && waitingForInstall.value;
  return (
    <section
      class={home ? 'hint-card hint-card--home' : 'settings-card hint-card'}
      aria-labelledby={`${id}-title`}
    >
      <div class="hint-card__head">
        <span class="hint-card__badge" aria-hidden="true">
          <Icon name={way === 'inApp' ? 'openInBrowser' : 'addToHomeScreen'} size={26} />
        </span>
        <h2 id={`${id}-title`} class={home ? 't-title-large' : 't-title-medium'}>
          {title}
        </h2>
      </div>
      <p class="t-body-large hint-card__text">{text}</p>
      {/* Có nút "Mở bằng Chrome" thì không kèm các bước làm tay (Zalo chặn nút thì bảng chỉ cách mở ra, có các bước). */}
      {!ask && !viaChrome && !waiting && !showsOpenInBrowser() && <InstallSteps steps={steps} />}
      {waiting && (
        <p class="t-body-large hint-card__waiting" role="status">
          <span class="hint-card__waiting-spinner" aria-hidden="true">
            <Spinner size={24} stroke={3} color="currentColor" />
          </span>
          <span>Đang chuẩn bị nút thêm. Bác chờ chút (có khi chừng nửa phút), nút sẽ hiện ngay ở đây.</span>
        </p>
      )}
      {(ask || viaChrome || way === 'inApp' || home) && (
        <div class="hint-card__actions">
          {/* Đang ở trong Zalo, Facebook…: chạm một lần là mở bằng Chrome (iPhone: Safari). */}
          <OpenInBrowserButton />
          {ask && (
            // Gọi ngay trong lúc chạm: trình duyệt chỉ cho mở hộp hỏi ngay sau lần chạm.
            <button type="button" class="filled-button pressable hint-card__add" onClick={() => void promptInstall()}>
              <span class="hint-card__add-icon" aria-hidden="true">
                <Icon name="addToHomeScreen" size={20} />
              </span>
              <span>Thêm vào màn hình chính</span>
            </button>
          )}
          {viaChrome && (
            <button type="button" class="filled-button pressable hint-card__add" onClick={openInChromeToAdd}>
              <span class="hint-card__add-icon" aria-hidden="true">
                <Icon name="openInBrowser" size={20} />
              </span>
              <span>Mở bằng Chrome để thêm</span>
            </button>
          )}
          {/* Chọn một lần trong Zalo là từ đó mọi đường dẫn mở bằng trình duyệt: cách chắc chắn nhất, nên luôn hiện. */}
          {way === 'inApp' && inAppBrowser === 'Zalo' && <p class="t-body-large hint-card__tip">{ZALO_SETTING_TIP}</p>}
          {home && (
            <button
              type="button"
              class="text-button pressable"
              onClick={() => {
                snoozeInstallHint();
                showText('Khi cần, bác vào Cài đặt để xem lại cách thêm Nghe Kinh vào màn hình chính.', true);
              }}
            >
              Để sau
            </button>
          )}
        </div>
      )}
    </section>
  );
}

/** Thẻ chào có hiện ở Trang chủ không: lần đầu bác mở Nghe Kinh từ biểu tượng trên màn hình chính. */
export function showsInstalledWelcome(): boolean {
  return launchedStandalone.value && !standaloneWelcomed.value;
}

/**
 * Thẻ chào ở Trang chủ, lần đầu bác mở Nghe Kinh từ biểu tượng trên màn hình chính (chỉ có ở bản web): cho bác biết từ
 * nay mở bằng cách nào, và trang tự nhớ chỗ đang tụng, đang nghe. Không nói bài đã lưu bên trình duyệt có sẵn ở đây:
 * trên iPhone, mở từ biểu tượng có thể là một kho riêng.
 */
export function InstalledWelcome() {
  const id = useId();
  return (
    <section class="hint-card hint-card--home" aria-labelledby={`${id}-title`}>
      <div class="hint-card__head">
        <span class="hint-card__badge" aria-hidden="true">
          <Icon name="checkCircle" size={26} />
        </span>
        <h2 id={`${id}-title`} class="t-title-large">
          Bác đã mở Nghe Kinh từ màn hình chính
        </h2>
      </div>
      <p class="t-body-large hint-card__text">
        Từ nay bác chạm vào biểu tượng Nghe Kinh là mở, kín cả màn hình. Trang tự nhớ chỗ bác đang tụng, đang nghe: lần
        sau bấm “Tụng tiếp” hay “Nghe tiếp” ở Trang chủ là tiếp tục.
      </p>
      <div class="hint-card__actions">
        <button type="button" class="filled-button pressable hint-card__done" onClick={markStandaloneWelcomed}>
          Đã hiểu
        </button>
      </div>
    </section>
  );
}

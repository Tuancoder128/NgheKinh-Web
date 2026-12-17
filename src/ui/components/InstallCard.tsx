import { useId } from 'preact/hooks';
import {
  inAppBrowser,
  installWay,
  isPhone,
  isSamsungInternet,
  promptInstall,
  type InstallWay,
} from '../../app/install';
import { showText } from '../../data/messages';
import { dismissInstallHint, installHintDismissed } from '../../data/userData';
import { Icon, type IconName } from '../Icon';
import './HintCard.css';

/** Một bước bác tự làm trên máy: icon của nút cần bấm, rồi lời chỉ. */
type Step = readonly [IconName, string];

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
    ['addToHomeScreen', 'Chọn “Thêm vào màn hình chính”.'],
    ['check', 'Bấm “Thêm”.'],
  ],
  inApp: [
    ['moreVert', 'Bấm nút có ba chấm (⋮ hoặc •••) ở góc trên.'],
    ['openInBrowser', 'Chọn mở bằng trình duyệt (Chrome hoặc Safari).'],
  ],
};

/** Trình duyệt Samsung Internet: trình đơn ≡ ở góc dưới, mục "Thêm trang vào" rồi "Màn hình chờ". */
const SAMSUNG_STEPS: readonly Step[] = [
  ['menu', 'Bấm nút ≡ ở góc dưới bên phải của trình duyệt.'],
  ['addToHomeScreen', 'Chọn “Thêm trang vào”, rồi chọn “Màn hình chờ”.'],
  ['check', 'Bấm “Thêm”.'],
];

/** Thẻ thêm vào màn hình chính có hiện ở [place] không (Trang chủ xếp các thẻ nhắc theo thứ tự, mỗi lúc một thẻ). */
export function showsInstallCard(place: 'home' | 'settings'): boolean {
  const way = installWay.value;
  if (way === 'installed' || way === 'none') return false;
  return place === 'settings' || (isPhone && !installHintDismissed.value);
}

/**
 * Thẻ thêm Nghe Kinh vào màn hình chính (chỉ có ở bản web): ở Trang chủ trên điện thoại, tới khi bác bấm "Để sau", và ở
 * Cài đặt. Trình duyệt cho trang tự hỏi thì một nút to; iPhone hay trình duyệt chưa cho tự hỏi thì chỉ từng bước. Đang
 * mở bên trong Zalo, Facebook… thì chỉ cách mở bằng trình duyệt trước. Đã có biểu tượng, hay đang ở máy tính mà trình
 * duyệt không cho thêm, thì không hiện.
 */
export function InstallCard({ place }: { place: 'home' | 'settings' }) {
  const id = useId();
  const way = installWay.value;
  if (!showsInstallCard(place)) return null;
  const home = place === 'home';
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
      {steps.length > 0 && (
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
      )}
      {(way === 'prompt' || home) && (
        <div class="hint-card__actions">
          {way === 'prompt' && (
            <button type="button" class="filled-button pressable hint-card__add" onClick={() => void promptInstall()}>
              <Icon name="addToHomeScreen" size={20} />
              <span>Thêm vào màn hình chính</span>
            </button>
          )}
          {home && (
            <button
              type="button"
              class="text-button pressable"
              onClick={() => {
                dismissInstallHint();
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

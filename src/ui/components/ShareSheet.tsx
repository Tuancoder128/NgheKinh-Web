import type { ComponentChildren } from 'preact';
import { isPhone } from '../../app/install';
import {
  canShareWithDevice,
  copyShare,
  facebookShareUrl,
  SHARE_SHEET,
  shareRequest,
  shareWithDevice,
  smsUrl,
  type ShareRequest,
} from '../../app/share';
import { downloadBackup } from '../../data/backup';
import { showText } from '../../data/messages';
import { prayerProfile } from '../../data/userData';
import { useOverlay } from '../hooks';
import { Icon, type IconName } from '../Icon';
import { Sheet, SheetHeader } from './Sheet';
import './ShareSheet.css';

/**
 * Bảng "Gửi cho người thân" (chỉ có ở bản web), mở từ nút gửi ở màn đang phát, màn tụng kinh, màn văn khấn. Trên đầu
 * là lời gửi kèm, để bác biết người nhận sẽ thấy gì; dưới là các cách gửi, mỗi cách một hàng to có hình dễ nhận ra:
 * - Facebook: trang chia sẻ của Facebook (đăng lên trang mình, hay gửi cho bạn bè); có cả trên máy tính;
 * - Zalo, Messenger, tin nhắn…: bảng chia sẻ của điện thoại (điện thoại, máy tính bảng có bảng đó);
 * - Tin nhắn điện thoại: soạn sẵn tin nhắn có lời và đường dẫn (điện thoại, máy tính bảng);
 * - Chép đường dẫn: dán vào đâu cũng được.
 *
 * Cũng bảng này gửi bản sao những gì bác đã lưu cho chính bác ([BackupOptions]).
 */
export function ShareSheet() {
  const overlay = useOverlay(SHARE_SHEET);
  const request = shareRequest.value;
  const backup = request?.kind === 'backup';
  const title = backup ? 'Gửi bản sao cho chính bác' : 'Gửi cho người thân';
  return (
    <Sheet open={overlay.open && request != null} onClose={overlay.hide} label={title}>
      <SheetHeader title={title} subtitle={request && !backup ? `“${request.text}”` : null} onClose={overlay.hide} />
      {request &&
        (backup ? (
          <BackupOptions request={request} onDone={overlay.hide} />
        ) : (
          <ItemOptions request={request} onDone={overlay.hide} />
        ))}
    </Sheet>
  );
}

interface OptionsProps {
  readonly request: ShareRequest;
  /** Gửi xong (hay đã chép, đã lưu tệp): đóng bảng. */
  readonly onDone: () => void;
}

/** Các cách gửi một bài cho người thân. */
function ItemOptions({ request, onDone }: OptionsProps) {
  return (
    <div class="sheet-body share-sheet">
      <ShareOption
        href={facebookShareUrl(request)}
        newTab
        badge={
          <span class="share-option__badge share-option__badge--facebook" aria-hidden="true">
            f
          </span>
        }
        title="Facebook"
        detail="Đăng lên trang của bác, hay gửi cho bạn bè trên Facebook"
        onClick={onDone}
      />
      {isPhone && canShareWithDevice() && (
        <ShareOption
          badge={<IconBadge icon="share" tone="primary" />}
          title="Zalo, Messenger, tin nhắn…"
          detail="Chọn trong bảng chia sẻ của điện thoại"
          onClick={async () => {
            if (await shareWithDevice(request)) onDone();
          }}
        />
      )}
      {isPhone && (
        <ShareOption
          href={smsUrl(request)}
          badge={<IconBadge icon="sms" tone="secondary" />}
          title="Tin nhắn điện thoại"
          detail="Soạn sẵn tin nhắn có lời và đường dẫn"
          onClick={onDone}
        />
      )}
      <ShareOption
        badge={<IconBadge icon="link" tone="tertiary" />}
        title="Chép đường dẫn"
        detail="Rồi dán vào Zalo, Messenger hay bất cứ đâu"
        onClick={() => {
          void copyShare(request);
          onDone();
        }}
      />
    </div>
  );
}

/**
 * Gửi bản sao cho chính bác (chỉ có ở bản web): lời chỉ gửi vào đâu, rồi các cách gửi: bảng chia sẻ của điện thoại
 * (chọn Zalo rồi "Cloud của tôi"), chép bản sao, lưu ra tệp; cuối cùng là lời dặn đừng gửi cho người khác.
 */
function BackupOptions({ request, onDone }: OptionsProps) {
  const profile = prayerProfile.value;
  const personal = [profile.name, profile.birthYear, profile.address].some((field) => field.trim() !== '');
  return (
    <div class="sheet-body share-sheet">
      <p class="t-body-large share-sheet__intro">
        Bác gửi bản sao vào Zalo của chính mình (mục “Cloud của tôi”), hay vào email của bác. Đổi máy hay lỡ xoá mất,
        bác bấm vào bản sao là lấy lại được các bài đã lưu, ngày giỗ, chỗ nghe dở, chỗ tụng dở và lịch công phu.
      </p>
      {isPhone && canShareWithDevice() && (
        <ShareOption
          badge={<IconBadge icon="share" tone="primary" />}
          title="Gửi vào Zalo, email…"
          detail="Trong Zalo, bác chọn “Cloud của tôi”"
          onClick={async () => {
            if (await shareWithDevice(request)) onDone();
          }}
        />
      )}
      <ShareOption
        badge={<IconBadge icon="link" tone="tertiary" />}
        title="Chép bản sao"
        detail="Rồi dán vào “Cloud của tôi” trong Zalo, hay vào email của bác"
        onClick={() => {
          void copyShare(request);
          onDone();
        }}
      />
      <ShareOption
        badge={<IconBadge icon="download" tone="secondary" />}
        title="Lưu ra tệp"
        detail="Tệp nằm trong mục Tải xuống của máy"
        onClick={() => {
          downloadBackup();
          showText(
            'Đã tạo tệp sao lưu. Tệp thường nằm trong mục Tải xuống của máy, tên bắt đầu bằng "nghe-kinh-sao-luu".',
            true,
          );
          onDone();
        }}
      />
      <p class="t-body-medium share-sheet__note">
        <Icon name="info" size={18} />
        <span>
          Bản sao chỉ để bác dùng, đừng gửi cho người khác
          {personal ? ': trong đó có cả họ tên, năm sinh, địa chỉ bác ghi ở phần văn khấn.' : '.'}
        </span>
      </p>
    </div>
  );
}

function IconBadge({ icon, tone }: { icon: IconName; tone: 'primary' | 'secondary' | 'tertiary' }) {
  return (
    <span class={`share-option__badge share-option__badge--${tone}`} aria-hidden="true">
      <Icon name={icon} size={26} />
    </span>
  );
}

interface ShareOptionProps {
  badge: ComponentChildren;
  title: string;
  detail: string;
  onClick: () => void;
  /** Có thì là đường dẫn (Facebook, tin nhắn), không thì là nút. */
  href?: string;
  /** Mở đường dẫn ở thẻ mới (Facebook), trang Nghe Kinh vẫn mở nguyên. */
  newTab?: boolean;
}

/** Một cách gửi: hàng to, hình tròn màu, tên đậm và một dòng giải thích. */
function ShareOption({ badge, title, detail, onClick, href, newTab = false }: ShareOptionProps) {
  const content = (
    <>
      {badge}
      <span class="share-option__text">
        <span class="share-option__title">{title}</span>
        <span class="t-body-medium share-option__detail">{detail}</span>
      </span>
    </>
  );
  if (href) {
    return (
      <a
        class="share-option pressable"
        href={href}
        target={newTab ? '_blank' : undefined}
        rel={newTab ? 'noopener noreferrer' : undefined}
        onClick={onClick}
      >
        {content}
      </a>
    );
  }
  return (
    <button type="button" class="share-option pressable" onClick={onClick}>
      {content}
    </button>
  );
}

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
} from '../../app/share';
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
 */
export function ShareSheet() {
  const overlay = useOverlay(SHARE_SHEET);
  const request = shareRequest.value;
  return (
    <Sheet open={overlay.open && request != null} onClose={overlay.hide} label="Gửi cho người thân">
      <SheetHeader title="Gửi cho người thân" subtitle={request ? `“${request.text}”` : null} onClose={overlay.hide} />
      {request && (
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
            onClick={overlay.hide}
          />
          {isPhone && canShareWithDevice() && (
            <ShareOption
              badge={<IconBadge icon="share" tone="primary" />}
              title="Zalo, Messenger, tin nhắn…"
              detail="Chọn trong bảng chia sẻ của điện thoại"
              onClick={async () => {
                if (await shareWithDevice(request)) overlay.hide();
              }}
            />
          )}
          {isPhone && (
            <ShareOption
              href={smsUrl(request)}
              badge={<IconBadge icon="sms" tone="secondary" />}
              title="Tin nhắn điện thoại"
              detail="Soạn sẵn tin nhắn có lời và đường dẫn"
              onClick={overlay.hide}
            />
          )}
          <ShareOption
            badge={<IconBadge icon="link" tone="tertiary" />}
            title="Chép đường dẫn"
            detail="Rồi dán vào Zalo, Messenger hay bất cứ đâu"
            onClick={() => {
              void copyShare(request);
              overlay.hide();
            }}
          />
        </div>
      )}
    </Sheet>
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

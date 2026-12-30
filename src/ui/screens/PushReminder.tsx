import { useLayoutEffect, useRef } from 'preact/hooks';
import { inAppBrowser, isAndroid, isIos, launchedStandalone } from '../../app/install';
import { openInstallHelp } from '../../app/installNudge';
import {
  DEVICE,
  disablePushReminder,
  enablePushReminder,
  pushBusy,
  pushOutdated,
  pushTested,
  pushWay,
  reminderTimeLabel,
  sendTestReminder,
} from '../../app/pushReminder';
import { calendarExport, forgetCalendarExport, pushRegistration, reminderSettings } from '../../data/userData';
import { OpenInBrowserButton, OpenStepsButton, showsOpenInBrowser } from '../components/InAppNotice';
import { Icon } from '../Icon';

/**
 * Phần báo đúng giờ trong thẻ "Nhắc tụng kinh" (công tắc nhắc bên Android): nút bật; bật rồi thì lời báo đang nhắc lúc
 * nào, nút "Gửi thử", "Tắt nhắc". iPhone mở bằng Safari, đang mở trong Zalo, hay thông báo bị chặn thì chỉ bác cách mở.
 * Trình duyệt không báo được thì không hiện gì: thẻ chỉ có nút thêm vào lịch.
 */
export function PushReminder() {
  const way = pushWay.value;
  const on = pushRegistration.value !== null;
  const busy = pushBusy.value;
  const box = useRef<HTMLDivElement>(null);
  const refocus = useRef(false);
  // Bật, tắt xong thì nút vừa bấm nhường chỗ cho nút khác: đưa tiêu điểm bàn phím sang nút đó, không rơi về đầu trang.
  useLayoutEffect(() => {
    if (!refocus.current || busy) return;
    refocus.current = false;
    if (!box.current?.contains(document.activeElement)) box.current?.querySelector('button')?.focus();
  });
  const tap = (work: () => Promise<void>) => (event: MouseEvent) => {
    refocus.current = document.activeElement === event.currentTarget;
    void work();
  };

  if (way === 'none') return null;
  if (way === 'ios') {
    return (
      <div class="push-reminder">
        <p class="push-reminder__note t-body-large">
          <Icon name="addToHomeScreen" size={24} />
          <span>
            Trên iPhone, iPad, bác thêm Nghe Kinh vào màn hình chính trước, mở lại từ biểu tượng đó, rồi vào đây bật
            thông báo nhắc tụng.
          </span>
        </p>
        <button type="button" class="filled-button pressable" onClick={() => openInstallHelp()}>
          Xem cách thêm
        </button>
      </div>
    );
  }
  if (way === 'inApp') {
    return (
      <div class="push-reminder">
        <p class="push-reminder__note t-body-large">
          <Icon name="openInBrowser" size={24} />
          <span>
            {inAppBrowser ? `Mở trong ${inAppBrowser}` : 'Mở ở đây'} thì không bật được thông báo nhắc tụng. Bác mở Nghe
            Kinh bằng trình duyệt rồi vào lại mục này nhé.
          </span>
        </p>
        <OpenInBrowserButton />
        {/* iPhone có nơi không cho nút nào sang Safari (TikTok…): xem cách làm tay. */}
        {isIos && !showsOpenInBrowser() && <OpenStepsButton />}
      </div>
    );
  }
  if (way === 'blocked') {
    return (
      <div class="push-reminder">
        <p class="settings__note t-body-large">
          <Icon name="notificationsOff" size={24} />
          <span>Thông báo của Nghe Kinh đang bị chặn nên chưa nhắc được. {unblockHint()}</span>
        </p>
      </div>
    );
  }
  if (!on) {
    return (
      <div class="push-reminder" ref={box}>
        <button
          type="button"
          class="filled-button pressable push-reminder__enable"
          aria-disabled={busy}
          onClick={tap(enablePushReminder)}
        >
          <Icon name="notificationsActive" size={22} />
          <span>{busy ? 'Đang bật…' : 'Bật thông báo nhắc tụng'}</span>
        </button>
        <p class="t-body-medium settings__muted">
          Nghe Kinh chỉ gửi đi giờ nhắc và địa chỉ nhận thông báo của máy này, không gửi tên bác hay bài bác tụng.
          {DEVICE === 'máy tính' && ' Trên máy tính, trình duyệt phải đang mở thì mới báo được.'}
        </p>
      </div>
    );
  }
  const time = reminderTimeLabel(reminderSettings.value);
  return (
    <div class="push-reminder" ref={box}>
      <p class="push-reminder__note push-reminder__note--on t-body-large">
        <Icon name={time ? 'notificationsActive' : 'notificationsNone'} size={24} />
        <span>
          {time
            ? `Đang bật. Bác sẽ thấy thông báo trên ${DEVICE} lúc ${time}.`
            : 'Đang bật, nhưng bác chưa chọn ngày nào để nhắc. Bác đánh dấu một mục ở trên nhé.'}
        </span>
      </p>
      {pushOutdated.value && (
        <p class="settings__note t-body-medium" role="status">
          <Icon name="info" size={18} />
          <span>Cách nhắc bác vừa đổi chưa lưu được vì mất mạng. Có mạng lại là Nghe Kinh tự lưu.</span>
        </p>
      )}
      <div class="settings__actions">
        <button type="button" class="outlined-button pressable" aria-disabled={busy} onClick={tap(sendTestReminder)}>
          Gửi thử
        </button>
        <button type="button" class="text-button pressable" aria-disabled={busy} onClick={tap(disablePushReminder)}>
          Tắt nhắc
        </button>
      </div>
      {pushTested.value && (
        <p class="settings__note t-body-medium">
          <Icon name="info" size={18} />
          <span>
            Chưa thấy thông báo? Bác mở Cài đặt của {DEVICE}, vào phần Thông báo, xem{' '}
            {isIos || launchedStandalone.value ? 'Nghe Kinh' : 'trình duyệt này'} đã được bật chưa.
          </span>
        </p>
      )}
      {calendarExport.value && (
        <>
          <p class="settings__note t-body-medium">
            <Icon name="info" size={18} />
            <span>
              Trước đây bác đã thêm lời nhắc vào lịch của {DEVICE}. Bác xoá lời nhắc đó trong lịch (chọn xoá mọi lần lặp
              lại), kẻo bị nhắc hai lần.
            </span>
          </p>
          <button type="button" class="text-button pressable" onClick={forgetCalendarExport}>
            Đã xoá trong lịch
          </button>
        </>
      )}
    </div>
  );
}

/** Cách cho phép lại thông báo của Nghe Kinh, theo loại máy. */
function unblockHint(): string {
  if (isIos) return 'Bác mở Cài đặt của iPhone, chọn Thông báo, tìm Nghe Kinh rồi bật “Cho phép thông báo”.';
  if (isAndroid && launchedStandalone.value) {
    return 'Bác giữ ngón tay trên biểu tượng Nghe Kinh ở màn hình chính, bấm chữ ⓘ, chọn Thông báo rồi bật lên.';
  }
  return 'Bác bấm hình ở bên trái địa chỉ trang (trên cùng màn hình), chọn Quyền, bật Thông báo rồi quay lại đây.';
}

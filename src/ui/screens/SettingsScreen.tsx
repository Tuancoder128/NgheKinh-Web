import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { shareBackup } from '../../app/share';
import { readBackup, restoreBackup, type Backup } from '../../data/backup';
import { addRemindersToCalendar, CALENDAR_FILE_NAME } from '../../data/reminders';
import { cachedAudio, canPlayOffline, clearAudioCache, MAX_CACHE_BYTES, savesData } from '../../player/audioCache';
import { catalogIndex } from '../../data/catalog';
import type { Source, YouTubeChannel } from '../../data/model';
import {
  APP_TEXT_SIZE_LABELS,
  APP_TEXT_SIZES,
  appTextSize,
  calendarExport,
  dismissTextSizeHint,
  keepListenedAudio,
  lastBackupAt,
  prayerProfile,
  pushRegistration,
  reminderSettings,
  setAppTextSize,
  setKeepListenedAudio,
  setReminderSettings,
  setThemeMode,
  themeMode,
  updatePrayerProfile,
  type AppTextSize,
  type CalendarExport,
  type ThemeMode,
} from '../../data/userData';
import { showText } from '../../data/messages';
import { isoDayLabel, timeLabel } from '../../domain/dates';
import { DEVICE, pushWay } from '../../app/pushReminder';
import { isoDate, parseIsoDate, plusDays, today } from '../../domain/localDate';
import type { ReminderSettings } from '../../domain/reminderCalendar';
import {
  OPTIONAL_PERSON_FIELDS,
  PERSON_FIELDS,
  PrayerFieldSheet,
  profileField,
  profileFieldTitle,
  withProfileField,
  type FieldRequest,
  type ProfileBlank,
} from '../reading/PrayerFieldSheet';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { InstallCard } from '../components/InstallCard';
import { useOverlay } from '../hooks';
import { Icon } from '../Icon';
import { PushReminder } from './PushReminder';
import './Settings.css';

const TEXT_SIZES = Object.keys(APP_TEXT_SIZES) as AppTextSize[];

const THEME_MODES: readonly [ThemeMode, string][] = [
  ['SYSTEM', 'Theo máy'],
  ['LIGHT', 'Sáng'],
  ['DARK', 'Tối'],
];

/** Các giờ nhắc hay dùng: sáng sớm, trưa và buổi tối (như bên Android). */
const REMINDER_TIMES: readonly (readonly [number, number])[] = [
  [5, 0],
  [6, 0],
  [12, 0],
  [19, 0],
  [20, 0],
  [21, 0],
];

/**
 * Tab Cài đặt (SourcesScreen.kt bên Android): cỡ chữ đầu tiên, để người lớn tuổi mở ra là thấy ngay chỗ chỉnh chữ; giao
 * diện sáng / tối; thêm vào màn hình chính (chỉ có ở bản web, khi chưa thêm); nhắc tụng kinh (bằng thông báo, hay lịch
 * của điện thoại); người tụng, người khấn (họ tên, năm sinh, nơi ở điền
 * sẵn vào văn khấn); sao lưu dữ liệu; danh mục kinh; nguồn nội dung và bản quyền.
 */
export function SettingsScreen() {
  const index = catalogIndex.value;
  if (!index) return null;
  const { catalog } = index;
  const curated = [
    ...catalog.teachers.flatMap((teacher) => {
      const videos = teacher.playlists.flatMap((playlist) => playlist.videos);
      if (videos.length === 0) return [];
      const channels = [...new Set(videos.map((video) => video.channel).filter((name): name is string => !!name))];
      return [{ name: teacher.name, videoCount: videos.length, channels }];
    }),
    ...catalog.highlights.flatMap((highlight) =>
      highlight.video.channel ? [{ name: highlight.title, videoCount: 1, channels: [highlight.video.channel] }] : [],
    ),
  ];
  const updated = catalog.updatedAt ? parseIsoDate(catalog.updatedAt) : null;
  return (
    <div class="screen-scroll">
      <div class="screen-content settings">
        <TextSizeCard />
        <SettingsCard title="Giao diện">
          <div class="settings__chips">
            {THEME_MODES.map(([mode, label]) => {
              const selected = themeMode.value === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  class={selected ? 'filter-chip filter-chip--selected pressable' : 'filter-chip pressable'}
                  aria-pressed={selected}
                  onClick={() => setThemeMode(mode)}
                >
                  {selected && <Icon name="check" size={18} />}
                  {label}
                </button>
              );
            })}
          </div>
        </SettingsCard>
        <InstallCard place="settings" />
        <ReminderCard />
        <PrayerProfileCard />
        <OfflineAudioCard />
        <BackupCard />
        <SettingsCard title="Danh mục kinh">
          <p class="t-body-medium">
            {catalog.tracks.length} bài · {catalog.categories.length} chủ đề
          </p>
          {catalog.updatedAt && (
            <p class="t-body-medium settings__muted">
              Cập nhật ngày {updated ? `${pad(updated.day)}/${pad(updated.month)}/${updated.year}` : catalog.updatedAt}
            </p>
          )}
        </SettingsCard>
        <h2 class="t-title-large settings__heading">Nguồn nội dung</h2>
        <p class="t-body-medium settings__muted">
          Audio thuộc quyền của các chùa, tu viện và người tụng. Bài nào cũng phát thẳng từ nơi lưu trữ gốc, ghi rõ nguồn
          và không thu phí.
        </p>
        {catalog.sources.map((source) => {
          const [lyrics, chants] = partition(
            catalog.chants.filter((chant) => chant.sourceId === source.id),
            (chant) => chant.trackIds.length > 0,
          );
          return (
            <SourceCard
              key={source.id}
              source={source}
              trackCount={catalog.tracks.filter((track) => track.sourceId === source.id).length}
              chantCount={chants.length}
              lyricsTrackCount={lyrics.reduce((sum, chant) => sum + chant.trackIds.length, 0)}
            />
          );
        })}
        {catalog.youtubeChannels.length > 0 && (
          <>
            <h2 class="t-title-large settings__heading">Kênh YouTube</h2>
            {catalog.youtubeChannels.map((channel) => (
              <ChannelCard key={channel.id} channel={channel} />
            ))}
          </>
        )}
        {curated.length > 0 && (
          <>
            <h2 class="t-title-large settings__heading">Video tuyển chọn</h2>
            {curated.map((item) => (
              <div key={item.name} class="settings-card">
                <p class="t-title-medium">{item.name}</p>
                <p class="t-label-large settings__count">
                  {item.videoCount} video từ {item.channels.length} kênh YouTube
                </p>
                <p class="t-body-medium settings__muted settings__gap">
                  Phát bằng trình phát chính thức của YouTube, chỉ phát khi đang hiện trên màn hình. Bản quyền video thuộc
                  các kênh: {item.channels.join(', ')}.
                </p>
              </div>
            ))}
          </>
        )}
        <p class="t-body-medium settings__muted settings__heading">
          Phiên bản web {__APP_VERSION__}
          {buildLabel() && ` · bản ngày ${buildLabel()}`}
        </p>
      </div>
    </div>
  );
}

const pad = (value: number) => String(value).padStart(2, '0');

/**
 * Lúc build bản trang đang chạy, như "17/12/2026 19:36" (giờ của máy): nhìn là biết điện thoại đã nhận bản mới đưa lên
 * GitHub Pages chưa (số phiên bản thì bản nào cũng như nhau).
 */
function buildLabel(): string {
  const date = new Date(__BUILD_ID__);
  if (Number.isNaN(date.getTime())) return '';
  const day = `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
  return `${day} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function partition<T>(items: readonly T[], test: (item: T) => boolean): [T[], T[]] {
  const yes: T[] = [];
  const no: T[] = [];
  for (const item of items) (test(item) ? yes : no).push(item);
  return [yes, no];
}

function SettingsCard({ title, children }: { title: string; children: ComponentChildren }) {
  return (
    <section class="settings-card">
      <h2 class="t-title-medium settings-card__title">{title}</h2>
      {children}
    </section>
  );
}

/**
 * Người tụng, người khấn: họ tên, năm sinh, nơi ở (cùng pháp danh, thầy chủ lễ không bắt buộc) điền sẵn vào văn khấn và
 * các chỗ trống trong lời kinh. Chạm vào một dòng để nói (hay gõ) điều đó, hay bấm "Nói lần lượt" để được hỏi từng điều
 * như ở văn khấn; chưa có thì trong bài là ô vàng nhắc tự đọc.
 */
function PrayerProfileCard() {
  const profile = prayerProfile.value;
  const sheet = useOverlay('settings-prayer-field');
  const [request, setRequest] = useState<FieldRequest | null>(null);
  const open = (start: ProfileBlank, guided: boolean) => {
    // Pháp danh, thầy chủ lễ: bảng một bước; họ tên, năm sinh, nơi ở: bảng ba bước.
    setRequest({ id: Date.now(), fields: PERSON_FIELDS.includes(start) ? PERSON_FIELDS : [start], start, guided });
    sheet.show();
  };
  return (
    <SettingsCard title="Người tụng, người khấn">
      <p class="t-body-medium settings__muted">
        Họ tên, năm sinh, nơi ở lưu ở đây sẽ có sẵn trong các bài văn khấn và bài sám. Chưa lưu thì trong bài là chỗ tô
        vàng để bác tự đọc.
      </p>
      {[...PERSON_FIELDS, ...OPTIONAL_PERSON_FIELDS].map((field) => {
        const value = profileField(profile, field);
        const optional = OPTIONAL_PERSON_FIELDS.includes(field);
        return (
          <button key={field} type="button" class="profile-row pressable" onClick={() => open(field, false)}>
            <span class="profile-row__text">
              <span class="t-body-large">
                {profileFieldTitle(field)}
                {optional ? ' (không bắt buộc)' : ''}
              </span>
              <span class={value ? 't-title-medium' : 't-title-medium settings__muted'}>{value || 'Chưa có'}</span>
            </span>
            <span class="t-label-large profile-row__action">{value ? 'Sửa' : 'Thêm'}</span>
          </button>
        );
      })}
      <button type="button" class="outlined-button pressable profile-card__guided" onClick={() => open(PERSON_FIELDS[0], true)}>
        <Icon name="mic" size={18} />
        <span>Nói lần lượt từng điều</span>
      </button>
      <PrayerFieldSheet
        open={sheet.open}
        request={request}
        value={(field) => profileField(prayerProfile.value, field)}
        onSave={(field, value) => updatePrayerProfile((old) => withProfileField(old, field, value))}
        onClose={sheet.hide}
      />
    </SettingsCard>
  );
}

/**
 * Nhắc tụng kinh (ReminderCard bên Android). Bác chọn ngày, giờ nhắc rồi bật thông báo: tới giờ máy báo, kể cả khi đã
 * đóng trang (PushReminder). Chưa bật, hay trình duyệt không báo được, thì có nút "Thêm vào lịch": trang tạo một tệp
 * lịch, mở tệp đó là lời nhắc vào lịch của điện thoại. Hai lựa chọn là ô đánh dấu (chọn những ngày được nhắc) chứ không
 * phải công tắc bật, tắt như bên Android: với lịch, bỏ chọn không xoá được lời nhắc đã có trong đó.
 */
function ReminderCard() {
  const settings = reminderSettings.value;
  const exported = calendarExport.value;
  const [customOpen, setCustomOpen] = useState(false);
  const timeInput = useRef<HTMLInputElement>(null);
  const wantPicker = useRef(false);
  const preset = REMINDER_TIMES.some(([hour, minute]) => hour === settings.hour && minute === settings.minute);
  const enabled = settings.daily || settings.specialDays;
  const byPush = pushWay.value !== 'none';
  const pushOn = byPush && pushRegistration.value !== null;
  const change = (next: Partial<ReminderSettings>) => setReminderSettings({ ...reminderSettings.peek(), ...next });
  // Bấm "Giờ khác…" lúc ô chọn giờ chưa hiện: hiện ô rồi mở luôn bảng chọn giờ, ngay trong lần bấm đó (trình duyệt chỉ
  // cho mở bảng chọn khi bác vừa bấm).
  useLayoutEffect(() => {
    if (!wantPicker.current || !timeInput.current) return;
    wantPicker.current = false;
    openTimePicker(timeInput.current);
  });
  const add = () => {
    addRemindersToCalendar(settings);
    showText('Đã tạo tệp lịch. Bác mở tệp vừa tải về để thêm lời nhắc vào lịch, cách làm ghi ngay dưới nút.', true);
  };
  return (
    <SettingsCard title="Nhắc tụng kinh">
      <p class="t-body-medium settings__muted">
        {byPush
          ? `Tới giờ, ${DEVICE} báo bác tụng kinh, kể cả khi Nghe Kinh đang đóng. Bác chọn ngày, giờ rồi bật thông báo.`
          : 'Trình duyệt này không tự nhắc được khi đã đóng trang. Bác chọn cách nhắc rồi bấm "Thêm vào lịch": lịch của ' +
            `${DEVICE} sẽ nhắc đúng giờ, không cần mở Nghe Kinh.`}
      </p>
      <CheckRow
        title="Nhắc mỗi ngày"
        description={
          byPush ? 'Tới giờ thì nhắc tụng kinh, kèm bài đang tụng dở.' : 'Tới giờ thì lịch nhắc tụng kinh, niệm Phật.'
        }
        checked={settings.daily}
        onChange={(daily) => change({ daily })}
      />
      <CheckRow
        title="Nhắc ngày rằm, mùng 1, ngày vía"
        description="Vía Bồ Tát Địa Tạng (30/7), vía Phật Dược Sư (30/9), vía Phật A Di Đà (17/11 âm lịch), kèm bài kinh hợp ngày."
        checked={settings.specialDays}
        onChange={(specialDays) => change({ specialDays })}
      />
      {enabled && (
        <>
          <p class="t-title-small settings__gap">Giờ nhắc: {timeLabel(settings.hour, settings.minute)}</p>
          <div class="settings__chips settings__gap">
            {REMINDER_TIMES.map(([hour, minute]) => {
              const selected = settings.hour === hour && settings.minute === minute;
              return (
                <button
                  key={`${hour}:${minute}`}
                  type="button"
                  class={selected ? 'filter-chip filter-chip--selected pressable' : 'filter-chip pressable'}
                  aria-pressed={selected}
                  onClick={() => {
                    setCustomOpen(false);
                    change({ hour, minute });
                  }}
                >
                  {selected && <Icon name="check" size={18} />}
                  {timeLabel(hour, minute)}
                </button>
              );
            })}
            <button
              type="button"
              class={!preset ? 'filter-chip filter-chip--selected pressable' : 'filter-chip pressable'}
              aria-pressed={!preset}
              onClick={() => {
                if (timeInput.current) {
                  openTimePicker(timeInput.current);
                  return;
                }
                wantPicker.current = true;
                setCustomOpen(true);
              }}
            >
              {!preset && <Icon name="check" size={18} />}
              Giờ khác…
            </button>
          </div>
          {(customOpen || !preset) && (
            <label class="settings__time">
              <span class="t-body-large">Chọn giờ:</span>
              <input
                ref={timeInput}
                type="time"
                value={`${pad(settings.hour)}:${pad(settings.minute)}`}
                onInput={(event) => {
                  const [hour, minute] = event.currentTarget.value.split(':').map(Number);
                  if (Number.isInteger(hour) && Number.isInteger(minute)) change({ hour, minute });
                }}
              />
            </label>
          )}
        </>
      )}
      {(enabled || pushOn) && <PushReminder />}
      {enabled && !pushOn && (
        <>
          {byPush && <p class="t-title-small settings__or">Hoặc nhắc bằng lịch của {DEVICE}:</p>}
          <button
            type="button"
            class={byPush ? 'outlined-button pressable settings__gap' : 'filled-button pressable settings__add'}
            onClick={add}
          >
            <Icon name="calendarMonth" size={18} />
            <span>Thêm vào lịch</span>
          </button>
        </>
      )}
      {exported && !pushOn && <CalendarStatus settings={settings} exported={exported} />}
    </SettingsCard>
  );
}

function openTimePicker(input: HTMLInputElement): void {
  input.focus();
  try {
    input.showPicker();
  } catch {
    // Trình duyệt không tự mở được bảng chọn giờ: ô giờ đã hiện, bác chạm vào đó.
  }
}

/** Một lựa chọn có ô đánh dấu: chạm cả dòng để chọn, bỏ chọn. */
function CheckRow({
  title,
  description,
  checked,
  onChange,
}: {
  title: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      class={checked ? 'check-row check-row--on pressable' : 'check-row pressable'}
      onClick={() => onChange(!checked)}
    >
      <span class="check-row__box" aria-hidden="true">
        {checked && <Icon name="check" size={20} />}
      </span>
      <span class="check-row__text">
        <span class="t-body-large">{title}</span>
        <span class="t-body-medium settings__muted">{description}</span>
      </span>
    </button>
  );
}

/** Đã thêm vào lịch lúc nào, còn đúng với cách nhắc đang chọn không, và cách mở tệp lịch trên máy này. */
function CalendarStatus({ settings, exported }: { settings: ReminderSettings; exported: CalendarExport }) {
  const changed =
    exported.settings.daily !== settings.daily ||
    exported.settings.specialDays !== settings.specialDays ||
    exported.settings.hour !== settings.hour ||
    exported.settings.minute !== settings.minute;
  const until = exported.until ? parseIsoDate(exported.until) : null;
  // Lời nhắc ngày rằm, mùng 1 trong lịch còn chưa tới một tháng (hay đã hết): nhắc bác thêm tiếp.
  const endingSoon = until !== null && isoDate(until) < isoDate(plusDays(today(), 30));
  const status = changed
    ? 'Bác vừa đổi cách nhắc. Bấm "Thêm vào lịch" lần nữa, rồi xoá lời nhắc cũ trong lịch kẻo bị nhắc hai lần.'
    : endingSoon && until
      ? `Lời nhắc ngày rằm, mùng 1 trong lịch chỉ có tới ngày ${pad(until.day)}/${pad(until.month)}/${until.year}. Bác bấm "Thêm vào lịch" để thêm tiếp nhé.`
      : // Trang chỉ tạo được tệp, không biết bác đã mở tệp và thêm vào lịch chưa: nói đúng việc đã làm, và nhắc việc còn
        // lại, kẻo bác tưởng đã có nhắc mà lịch chưa có gì.
        `Đã tạo tệp lịch ngày ${isoDayLabel(exported.at)}. Bác mở tệp đó và bấm thêm vào lịch thì điện thoại mới ` +
        'nhắc.' +
        (until ? ` Ngày rằm, mùng 1, ngày vía có tới tháng ${until.month}/${until.year}.` : '');
  return (
    <>
      <p class={changed || endingSoon ? 'settings__note t-body-medium' : 't-body-medium settings__status'}>
        {(changed || endingSoon) && <Icon name="info" size={18} />}
        <span>{status}</span>
      </p>
      <p class="t-body-medium settings__muted settings__gap">{openCalendarHint()}</p>
      <p class="t-body-medium settings__muted settings__gap">
        Muốn đổi giờ hay thôi nhắc: xoá lời nhắc cũ trong lịch (chọn xoá mọi lần lặp lại), rồi thêm lại nếu cần.
      </p>
    </>
  );
}

/** Cách mở tệp lịch vừa tải về, theo loại máy. */
function openCalendarHint(): string {
  const agent = navigator.userAgent;
  if (/iPad|iPhone|iPod/.test(agent) || (/Macintosh/.test(agent) && navigator.maxTouchPoints > 1)) {
    return `Trên iPhone, iPad: Safari hỏi thì bấm "Tải về", rồi mở tệp ${CALENDAR_FILE_NAME} vừa tải và bấm "Thêm tất cả".`;
  }
  if (/Android/.test(agent)) {
    return `Trên điện thoại Android: bấm "Mở" ở thông báo tải xong (hay tìm tệp ${CALENDAR_FILE_NAME} trong mục Tải xuống), rồi chọn Lịch để thêm.`;
  }
  return `Trên máy tính: mở tệp ${CALENDAR_FILE_NAME} vừa tải về bằng lịch của máy (như Outlook, Lịch), hoặc nhập vào Google Lịch (Cài đặt › Nhập và xuất).`;
}

/**
 * Nghe khi không có mạng. Bên Android không có thẻ này: ExoPlayer tự cất phần audio đã phát. Trên web trang phải tải
 * lại cả bài để cất, tốn thêm 4G, nên có ô để tắt, cho biết đang cất bao nhiêu và nút xoá cho đỡ chật máy.
 */
function OfflineAudioCard() {
  const entries = cachedAudio.value;
  const keep = keepListenedAudio.value;
  const confirm = useOverlay('settings-clear-audio');
  const count = Object.keys(entries).length;
  const bytes = Object.values(entries).reduce((sum, entry) => sum + entry.bytes, 0);
  const size = megabytes(bytes);
  return (
    <SettingsCard title="Nghe khi không có mạng">
      <p class="t-body-medium settings__muted">
        Bài nào bác nghe quá nửa phút thì được cất vào máy, lần sau nghe lại không cần mạng. Lần cất đầu tốn thêm dung
        lượng mạng bằng cỡ bài đó. Cất tối đa {megabytes(MAX_CACHE_BYTES)} MB, đầy thì bài lâu không nghe nhất được xoá
        bớt.
      </p>
      <CheckRow
        title="Cất bài đã nghe vào máy"
        description="Bỏ chọn nếu bác dùng 4G mà gói cước ít dung lượng."
        checked={keep}
        onChange={setKeepListenedAudio}
      />
      <p class="t-title-small settings__gap">{count > 0 ? `Đang cất ${count} bài, chừng ${size} MB.` : 'Chưa cất bài nào.'}</p>
      {keep && !canPlayOffline() && (
        <p class="t-body-medium settings__muted settings__gap">
          Trang cần được mở một lần khi có mạng rồi mới cất bài được. Bác tải lại trang là xong.
        </p>
      )}
      {keep && savesData() && (
        <p class="t-body-medium settings__muted settings__gap">
          Điện thoại đang bật tiết kiệm dữ liệu nên trang không cất bài.
        </p>
      )}
      {count > 0 && (
        <div class="settings__actions">
          <button type="button" class="outlined-button pressable" onClick={confirm.show}>
            <Icon name="deleteOutline" size={18} />
            <span>Xoá các bài đã cất</span>
          </button>
        </div>
      )}
      <ConfirmDialog
        open={confirm.open}
        title="Xoá các bài đã cất?"
        confirmLabel="Xoá"
        destructive
        dismissLabel="Không xoá"
        onDismiss={confirm.hide}
        onConfirm={() => {
          confirm.hide();
          void clearAudioCache();
        }}
      >
        {count} bài đã cất (chừng {size} MB) sẽ được xoá khỏi máy. Khi có mạng bác vẫn nghe được các bài đó như thường.
      </ConfirmDialog>
    </SettingsCard>
  );
}

/** Số MB, làm tròn (chưa tới 1 MB thì ghi 1). */
const megabytes = (bytes: number) => Math.max(1, Math.round(bytes / (1024 * 1024)));

/**
 * Sao lưu ra tệp, lấy lại từ tệp. Bên Android điện thoại tự sao lưu vào tài khoản Google; bản web giữ mọi thứ trong
 * trình duyệt, xoá dữ liệu trình duyệt hay đổi máy là mất, nên có hai nút này.
 */
function BackupCard() {
  const confirm = useOverlay('settings-restore');
  const input = useRef<HTMLInputElement>(null);
  const [backup, setBackup] = useState<Backup | null>(null);
  const [wrongFile, setWrongFile] = useState(false);
  const last = isoDayLabel(lastBackupAt.value);
  const send = () => {
    setWrongFile(false);
    void shareBackup();
  };
  const pick = async (event: Event) => {
    const field = event.currentTarget as HTMLInputElement;
    const file = field.files?.[0];
    // Xoá lựa chọn để chọn lại đúng tệp đó vẫn đọc lại.
    field.value = '';
    if (!file) return;
    const read = await readBackup(file);
    setWrongFile(read === null);
    if (!read) return;
    setBackup(read);
    confirm.show();
  };
  const backupDate = backup ? isoDayLabel(backup.createdAt) : null;
  return (
    <SettingsCard title="Sao lưu dữ liệu">
      <p class="t-body-medium settings__muted">
        Bài đã lưu, chỗ nghe dở, chỗ tụng dở, lịch công phu, người tụng và cài đặt đều nằm trong trình duyệt này. Xoá
        dữ liệu trình duyệt hay đổi điện thoại là mất. Bác thỉnh thoảng gửi một bản sao cho chính mình (vào Zalo, mục
        “Cloud của tôi”, hay email của bác); sang máy mới, bác bấm vào bản sao là lấy lại được. Bản sao lưu ra tệp thì
        lấy lại bằng nút “Lấy lại từ tệp”.
      </p>
      <p class="t-title-small settings__gap">{last ? `Lần sao lưu gần nhất: ngày ${last}` : 'Chưa sao lưu lần nào.'}</p>
      <div class="settings__actions">
        <button type="button" class="filled-button pressable" onClick={send}>
          <Icon name="cloudUpload" size={18} />
          <span>Gửi bản sao cho chính bác</span>
        </button>
        <button type="button" class="outlined-button pressable" onClick={() => input.current?.click()}>
          <Icon name="settingsBackupRestore" size={18} />
          <span>Lấy lại từ tệp</span>
        </button>
      </div>
      <input ref={input} type="file" accept="application/json,.json" hidden onChange={pick} />
      {wrongFile && (
        <p class="settings__note t-body-medium" role="alert">
          <Icon name="info" size={18} />
          <span>
            Tệp này không phải tệp sao lưu của Nghe Kinh. Bác chọn tệp có tên bắt đầu bằng "nghe-kinh-sao-luu" nhé.
          </span>
        </p>
      )}
      <ConfirmDialog
        open={confirm.open && backup !== null}
        title="Lấy lại dữ liệu từ tệp?"
        confirmLabel="Lấy lại"
        destructive
        dismissLabel="Không"
        onDismiss={confirm.hide}
        onConfirm={() => {
          confirm.hide();
          if (!backup) return;
          restoreBackup(backup);
          showText('Đã lấy lại dữ liệu từ tệp sao lưu.');
        }}
      >
        Bài đã lưu, chỗ nghe dở, chỗ tụng dở, lịch công phu, người tụng và cài đặt đang có trên trình duyệt này sẽ được
        thay bằng dữ liệu trong tệp{backupDate ? ` (sao lưu ngày ${backupDate})` : ''}.
      </ConfirmDialog>
    </SettingsCard>
  );
}

/**
 * Thẻ "Cỡ chữ": nền vàng, viền đậm, chữ "Aa" to, để người lớn tuổi nhận ra ngay chỗ chỉnh chữ. Hai nút to "Nhỏ hơn",
 * "To hơn" đổi từng nấc; hàng chữ "A" to dần bên trên cho thấy đang ở nấc nào, chạm vào một chữ để chọn thẳng nấc đó.
 */
function TextSizeCard() {
  const size = appTextSize.value;
  const position = TEXT_SIZES.indexOf(size);
  // Bác đã tự tìm tới đây chỉnh chữ: thẻ hỏi cỡ chữ ở Trang chủ (TextSizeHint) không cần hiện nữa.
  const choose = (level: AppTextSize) => {
    setAppTextSize(level);
    dismissTextSizeHint();
  };
  const step = (delta: number) => {
    const next = TEXT_SIZES[position + delta];
    if (next) choose(next);
  };
  return (
    <section class="text-size-card">
      <div class="text-size-card__head">
        <span class="text-size-card__badge" aria-hidden="true">
          Aa
        </span>
        <div>
          <h2 class="t-headline-small">Cỡ chữ</h2>
          <p class="t-title-medium">
            Đang chọn: <strong>{APP_TEXT_SIZE_LABELS[size]}</strong>
          </p>
        </div>
      </div>
      <div class="text-size-card__levels" role="radiogroup" aria-label="Cỡ chữ">
        {TEXT_SIZES.map((level, i) => {
          const selected = level === size;
          return (
            <button
              key={level}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={`Cỡ chữ ${APP_TEXT_SIZE_LABELS[level]}`}
              class={selected ? 'text-size-level text-size-level--selected' : 'text-size-level'}
              style={{ fontSize: `${16 + 5 * i}px` }}
              onClick={() => choose(level)}
            >
              A
            </button>
          );
        })}
      </div>
      <div class="text-size-card__steps">
        <button
          type="button"
          class="text-size-step pressable"
          disabled={position <= 0}
          onClick={() => step(-1)}
        >
          <span class="text-size-step__symbol" style={{ fontSize: '22px' }}>
            A−
          </span>
          <span class="t-title-medium">Nhỏ hơn</span>
        </button>
        <button
          type="button"
          class="text-size-step text-size-step--filled pressable"
          disabled={position >= TEXT_SIZES.length - 1}
          onClick={() => step(1)}
        >
          <span class="text-size-step__symbol" style={{ fontSize: '30px' }}>
            A+
          </span>
          <span class="t-title-medium">To hơn</span>
        </button>
      </div>
      <p class="t-body-large">Chữ ở mọi trang đổi ngay khi bấm.</p>
    </section>
  );
}

function SourceCard({
  source,
  trackCount,
  chantCount,
  lyricsTrackCount,
}: {
  source: Source;
  trackCount: number;
  chantCount: number;
  lyricsTrackCount: number;
}) {
  // Nguồn chỉ có lời (bản dịch kinh) thì không ghi "0 bài".
  const count = [
    trackCount > 0 || chantCount + lyricsTrackCount === 0 ? `${trackCount} bài` : null,
    chantCount > 0 ? `${chantCount} bài tụng` : null,
    lyricsTrackCount > 0 ? `lời cho ${lyricsTrackCount} bài` : null,
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <section class="settings-card">
      <h3 class="t-title-medium">{source.name}</h3>
      <p class="t-label-large settings__count">{count}</p>
      {source.description && <p class="t-body-medium settings__muted settings__gap">{source.description}</p>}
      <p class={source.license ? 'settings__license t-body-medium' : 'settings__license settings__license--missing t-body-medium'}>
        <Icon name="copyright" size={18} />
        {source.license ?? 'Chưa ghi giấy phép'}
      </p>
      {source.note && (
        <p class="settings__note t-body-medium">
          <Icon name="info" size={18} />
          {source.note}
        </p>
      )}
      {(source.url || source.licenseUrl) && (
        <div class="settings__links">
          {source.url && (
            <a class="text-button pressable" href={source.url} target="_blank" rel="noopener noreferrer">
              <Icon name="link" size={18} />
              Trang nguồn
            </a>
          )}
          {source.licenseUrl && (
            <a class="text-button pressable" href={source.licenseUrl} target="_blank" rel="noopener noreferrer">
              Xem giấy phép
            </a>
          )}
        </div>
      )}
    </section>
  );
}

function ChannelCard({ channel }: { channel: YouTubeChannel }) {
  return (
    <section class="settings-card">
      <h3 class="t-title-medium">{channel.name}</h3>
      <p class="t-label-large settings__count">{channel.playlists.length} playlist</p>
      <p class="t-body-medium settings__muted settings__gap">
        Phát bằng trình phát chính thức của YouTube, chỉ phát khi đang hiện trên màn hình. Bản quyền video thuộc chủ kênh.
      </p>
      <div class="settings__links">
        <a class="text-button pressable" href={channel.url} target="_blank" rel="noopener noreferrer">
          <Icon name="link" size={18} />
          Mở kênh
        </a>
      </div>
    </section>
  );
}

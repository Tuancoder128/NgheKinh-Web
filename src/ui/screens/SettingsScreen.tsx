import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { catalogIndex } from '../../data/catalog';
import type { Source, YouTubeChannel } from '../../data/model';
import {
  APP_TEXT_SIZES,
  appTextSize,
  prayerProfile,
  setAppTextSize,
  setThemeMode,
  themeMode,
  updatePrayerProfile,
  type AppTextSize,
  type ThemeMode,
} from '../../data/userData';
import { parseIsoDate } from '../../domain/localDate';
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
import { useOverlay } from '../hooks';
import { Icon } from '../Icon';
import './Settings.css';

const TEXT_SIZES = Object.keys(APP_TEXT_SIZES) as AppTextSize[];

const TEXT_SIZE_LABELS: Record<AppTextSize, string> = {
  SMALL: 'Nhỏ',
  NORMAL: 'Vừa',
  LARGE: 'To',
  LARGER: 'Rất to',
  LARGEST: 'To nhất',
};

const THEME_MODES: readonly [ThemeMode, string][] = [
  ['SYSTEM', 'Theo máy'],
  ['LIGHT', 'Sáng'],
  ['DARK', 'Tối'],
];

/**
 * Tab Cài đặt (SourcesScreen.kt bên Android): cỡ chữ đầu tiên, để người lớn tuổi mở ra là thấy ngay chỗ chỉnh chữ; giao
 * diện sáng / tối; người tụng, người khấn (họ tên, năm sinh, nơi ở điền sẵn vào văn khấn); danh mục kinh; nguồn nội
 * dung và bản quyền. Nhắc tụng kinh sẽ có ở đợt sau.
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
        <PrayerProfileCard />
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
        <p class="t-body-medium settings__muted settings__heading">Phiên bản web {__APP_VERSION__}</p>
      </div>
    </div>
  );
}

const pad = (value: number) => String(value).padStart(2, '0');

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
 * Thẻ "Cỡ chữ": nền vàng, viền đậm, chữ "Aa" to, để người lớn tuổi nhận ra ngay chỗ chỉnh chữ. Hai nút to "Nhỏ hơn",
 * "To hơn" đổi từng nấc; hàng chữ "A" to dần bên trên cho thấy đang ở nấc nào, chạm vào một chữ để chọn thẳng nấc đó.
 */
function TextSizeCard() {
  const size = appTextSize.value;
  const position = TEXT_SIZES.indexOf(size);
  const step = (delta: number) => {
    const next = TEXT_SIZES[position + delta];
    if (next) setAppTextSize(next);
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
            Đang chọn: <strong>{TEXT_SIZE_LABELS[size]}</strong>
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
              aria-label={`Cỡ chữ ${TEXT_SIZE_LABELS[level]}`}
              class={selected ? 'text-size-level text-size-level--selected' : 'text-size-level'}
              style={{ fontSize: `${16 + 5 * i}px` }}
              onClick={() => setAppTextSize(level)}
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

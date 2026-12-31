import type { ComponentChildren } from 'preact';
import {
  openBeads,
  openChant,
  openPrayer,
  openSpotlight,
  openVideos,
  playAndOpen,
  playCategory,
} from '../../app/actions';
import { FEATURES } from '../../app/features';
import { installWay } from '../../app/install';
import { catalogIndex, categoryCount, type CatalogIndex } from '../../data/catalog';
import type { Category } from '../../data/model';
import { heard, positions, recents } from '../../data/userData';
import { greeting, todayLabel } from '../../domain/dates';
import { today } from '../../domain/localDate';
import { ChantCard, HighlightCard, PlaylistRow, PrayerCard, SpotlightBanner, YouTubeChannelHeader } from '../components/Cards';
import { BackupHint, shouldRemindBackup } from '../components/BackupHint';
import { BeadsCard } from '../components/BeadsCard';
import { InstallCard, InstalledWelcome, showsInstallCard, showsInstalledWelcome } from '../components/InstallCard';
import { MemorialButton } from '../components/MemorialDays';
import { SectionHeader, TrackRow } from '../components/Rows';
import { shouldAskTextSize, TextSizeHint } from '../components/TextSizeHint';
import { TopicRow } from '../components/TopicRow';
import { useNow } from '../hooks';
import { Icon, TopicIcon } from '../Icon';
import { TodayPanel } from './HomeToday';
import './Home.css';

/**
 * Trang chủ (HomeScreen.kt bên Android): việc của hôm nay và kho kinh để chọn, từ trên xuống:
 * 1. Hôm nay: ảnh bìa và lời chào; thẻ "Hôm nay" có ngày âm lịch, bài nên tụng, bài đang tụng dở, công phu, và ba điều
 *    chỉ có ở bản web: văn khấn ngày rằm, mùng 1, đêm giao thừa, ngày giỗ sắp tới, bài đang nghe dở. Rồi một thẻ nhắc
 *    (chỉ có ở bản web), mỗi lúc một thẻ cho đỡ rối: đang mở trong Zalo, Facebook… thì chỉ cách mở bằng trình duyệt;
 *    lần đầu mở thì hỏi cỡ chữ; lần đầu mở từ biểu tượng thì thẻ chào; rồi tới nhắc gửi bản sao những bài đã lưu. Ở
 *    trình duyệt thật trên điện thoại, nút thêm Nghe Kinh vào màn hình chính nổi ngay trên thanh điều hướng
 *    (InstallFab), không phải một thẻ ở đây. Cuối phần này là các nút tới nhanh: niệm Phật, ngày giỗ trong nhà, và các
 *    mục bên dưới (HomeJump). Riêng câu hỏi cỡ chữ đứng dưới các nút đó (31/12/2026): đứng trên thì đẩy các nút xuống
 *    gần một màn hình, người mới mở trang không biết có gì để chọn.
 * 2. Tụng kinh: các bài tụng theo lời, rồi niệm Phật đếm chuỗi hạt (chỉ có ở bản web); đứng trên hàng chủ đề (bên
 *    Android thì ở dưới).
 * 3. Chủ đề nghe kinh: hàng thẻ tự chạy, thẻ đang tới lượt phóng to (TopicRow), chạm thẻ nào là phát luôn.
 * 4. Văn khấn, rồi văn cúng (chỉ có ở bản web, mở ra tụng như một bài tụng kinh).
 * 5. Nghe và xem: video nổi bật, chuyên đề, kênh YouTube.
 * 6. Gợi ý cho bác: những bài chưa nghe, ở dưới cùng (người dùng bảo, 24/12/2026).
 * Các bài đang nghe dở khác, bài đã lưu, bài nghe gần đây nằm ở tab Của tôi, không lặp lại ở đây.
 */
export function HomeScreen() {
  const index = catalogIndex.value;
  if (!index) return null;
  const { catalog } = index;
  // Bài đã nghe, đang nghe dở nằm ở tab Của tôi: không gợi ý lại ở "Gợi ý cho bác" (bên Android ghi "cho bạn"; trên
  // trang, chữ nào cũng gọi là "bác").
  const listened = new Set([...recents.value, ...heard.value]);
  const saved = positions.value;
  const featured = catalog.tracks.filter((track) => track.featured && !listened.has(track.id) && !saved.has(track.id));
  const spotlights = catalog.spotlights.filter((spotlight) => spotlight.people.length > 0);
  const channels = homeChannels(index);
  const sutras = index.standaloneChants.filter((chant) => !chant.offering);
  const offerings = index.standaloneChants.filter((chant) => chant.offering);
  // Mỗi lúc một thẻ nhắc: đang mở trong Zalo, Facebook… (tới lượt nhắc) thì chỉ cách mở bằng trình duyệt trước; không
  // thì hỏi cỡ chữ (lần đầu mở); trả lời xong mới tới thẻ chào (lần đầu mở từ biểu tượng), rồi tới nhắc gửi bản sao.
  const inAppFirst = installWay.value === 'inApp' && showsInstallCard('home');
  const askTextSize = !inAppFirst && shouldAskTextSize();
  const welcome = !askTextSize && showsInstalledWelcome();
  const install = !askTextSize && !welcome && showsInstallCard('home');
  const remindBackup = !askTextSize && !welcome && !install && shouldRemindBackup();
  return (
    <div class="screen-scroll">
      <div class="screen-content">
        <HomeHero />
        <TodayPanel index={index} />
        {welcome ? <InstalledWelcome /> : install ? <InstallCard place="home" /> : remindBackup && <BackupHint />}
        <HomeJump hasPrayers={catalog.prayers.length > 0} hasOfferings={offerings.length > 0} />
        {askTextSize && <TextSizeHint />}
        {sutras.length > 0 && (
          <>
            <SectionHeader title="Tụng kinh" />
            {sutras.map((chant) => (
              <ChantCard key={chant.id} chant={chant} onClick={() => openChant(chant.id)} />
            ))}
            <BeadsCard />
          </>
        )}
        <SectionHeader id={SECTION_LISTEN} title="Chủ đề" />
        <TopicRow
          topics={homeCategories(index).map((category) => ({ category, count: categoryCount(index, category) }))}
          onOpen={(category) => playCategory(category, index)}
        />
        {catalog.prayers.length > 0 && (
          <>
            <SectionHeader id={SECTION_PRAYERS} title="Văn khấn" subtitle="Chọn bài theo nơi lễ, bấm vào để đọc" />
            {catalog.prayers.map((prayer) => (
              <PrayerCard key={prayer.id} prayer={prayer} onClick={() => openPrayer(prayer.id)} />
            ))}
          </>
        )}
        {offerings.length > 0 && (
          <>
            <SectionHeader
              id={SECTION_OFFERINGS}
              title="Văn cúng"
              subtitle="Nghi thức cúng, cầu siêu, phóng sinh, bấm vào để tụng"
            />
            {offerings.map((chant) => (
              <ChantCard key={chant.id} chant={chant} onClick={() => openChant(chant.id)} />
            ))}
          </>
        )}
        {catalog.highlights.map((highlight) => (
          <HighlightCard key={highlight.id} highlight={highlight} onClick={() => openVideos(highlight.id)} />
        ))}
        {spotlights.map((spotlight) => (
          <SpotlightBanner key={spotlight.id} spotlight={spotlight} onClick={() => openSpotlight(spotlight.id)} />
        ))}
        {channels.map((channel) => (
          <div key={channel.id}>
            <YouTubeChannelHeader name={channel.name} />
            <PlaylistRow playlists={channel.playlists} onOpen={openVideos} limit={HOME_PLAYLISTS} />
          </div>
        ))}
        {featured.length > 0 && (
          <>
            <SectionHeader title="Gợi ý cho bác" />
            {featured.map((track, i) => (
              <TrackRow key={track.id} track={track} onClick={() => playAndOpen(featured, i)} />
            ))}
          </>
        )}
      </div>
    </div>
  );
}

const SECTION_LISTEN = 'home-nghe-kinh';
const SECTION_PRAYERS = 'home-van-khan';
const SECTION_OFFERINGS = 'home-van-cung';

/**
 * Các nút tới nhanh (chỉ có ở bản web). "Nghe kinh", "Văn khấn", "Văn cúng" cuộn tới mục đó: Trang chủ dài hơn năm màn
 * hình điện thoại (chữ to nhất thì tới mười màn), bác không cuộn hết thì không biết có các mục này. "Niệm Phật" thì mở
 * luôn màn đếm chuỗi hạt; "Ngày giỗ trong nhà" mở bảng ghi, xem ngày giỗ (người dùng bảo để ở đây, 26/12/2026; trước đó là
 * một thẻ ở cuối phần Văn khấn). "Tụng kinh" ở ngay dưới nên không cần nút. Về lại đầu trang thì bấm tab Trang chủ.
 */
function HomeJump({ hasPrayers, hasOfferings }: { hasPrayers: boolean; hasOfferings: boolean }) {
  return (
    <nav class="home-jump" aria-label="Tới nhanh">
      <JumpButton section={SECTION_LISTEN} icon={<Icon name="headphones" size={28} />} label="Nghe kinh" />
      <button type="button" class="home-jump__button pressable" onClick={openBeads}>
        <TopicIcon iconKey="prayer-beads" size={28} />
        <span class="t-title-medium">Niệm Phật</span>
      </button>
      {hasPrayers && (
        <JumpButton section={SECTION_PRAYERS} icon={<TopicIcon iconKey="praying-hands" size={28} />} label="Văn khấn" />
      )}
      {hasOfferings && (
        <JumpButton section={SECTION_OFFERINGS} icon={<TopicIcon iconKey="incense" size={28} />} label="Văn cúng" />
      )}
      <MemorialButton />
    </nav>
  );
}

function JumpButton({ section, icon, label }: { section: string; icon: ComponentChildren; label: string }) {
  const onClick = () => {
    const title = document.getElementById(section);
    if (!title) return;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    title.closest('.section-header')?.scrollIntoView({ block: 'start', behavior: reduceMotion ? 'auto' : 'smooth' });
    // Trình đọc màn hình đọc tên mục, phím Tab đi tiếp từ mục đó.
    title.tabIndex = -1;
    title.focus({ preventScroll: true });
  };
  return (
    <button type="button" class="home-jump__button pressable" onClick={onClick}>
      {icon}
      <span class="t-title-medium">{label}</span>
    </button>
  );
}

/**
 * Số playlist của một kênh hiện sẵn ở Trang chủ, theo thứ tự của kênh (các danh sách về kinh, pháp đứng đầu); còn lại
 * nằm sau ô "Xem thêm" (khác bản Android, hiện hết). Kênh có tới 19 danh sách, nửa sau là nhạc, MV, Live Shows, Shorts…
 * lạc với trang nghe kinh, và trình đọc màn hình phải đọc qua từng cái.
 */
const HOME_PLAYLISTS = 6;

/** Mục và kênh của các vị có trang trong chuyên đề nằm ở trang chuyên đề, không lặp lại ở Trang chủ. */
function spotlightTeachers(index: CatalogIndex) {
  const ids = new Set(index.catalog.spotlights.flatMap((spotlight) => spotlight.people.map((person) => person.teacherId)));
  return index.catalog.teachers.filter((teacher) => ids.has(teacher.id));
}

/**
 * Chủ đề ở hàng "Chủ đề". Chưa có trang chuyên đề thì chủ đề của các vị vẫn hiện ở đây, để không mất bài.
 *
 * Chủ đề có bài nghe đứng trước chủ đề video (khác bản Android, giữ đúng thứ tự của danh mục): trang là để nghe kinh, và
 * bài nghe phát tiếp được khi tắt màn hình, điều khiển được trên màn hình khoá, còn video YouTube thì không. Người lớn
 * tuổi chạm thẻ đầu tiên là nghe được ngay.
 */
function homeCategories(index: CatalogIndex): Category[] {
  const hidden = FEATURES.spotlight ? new Set(spotlightTeachers(index).flatMap((teacher) => teacher.categoryIds)) : new Set();
  const categories = index.catalog.categories.filter((category) => !hidden.has(category.id));
  return [...categories.filter((c) => c.videos.length === 0), ...categories.filter((c) => c.videos.length > 0)];
}

function homeChannels(index: CatalogIndex) {
  const hidden = FEATURES.spotlight
    ? new Set(spotlightTeachers(index).flatMap((teacher) => teacher.youtubeChannelIds))
    : new Set<string>();
  return index.catalog.youtubeChannels.filter((channel) => !hidden.has(channel.id));
}

const RESPECT_REMINDER = 'Xin hoan hỷ giữ sự tôn kính, tuyệt đối không chạm tay vào hình tượng Đức Phật.';

/**
 * Ảnh bìa đầu Trang chủ: Đức Phật thiền định dưới cội Bồ-đề, kèm ngày hôm nay, lời chào và câu nhắc giữ sự tôn kính
 * (một dòng chạy ngang). Chữ nằm trên phần tán cây tối (có thêm lớp tối mờ cho dễ đọc), không bao giờ che hay đè lên
 * hình Đức Phật: chữ nhiều dòng tới đâu thì ảnh dời xuống tới đó (Home.css). Phần cuối ảnh mờ dần tới trong suốt, để
 * ảnh hoà vào nền phía sau.
 */
function HomeHero() {
  const now = new Date(useNow(60_000, true));
  return (
    <div class="home-hero">
      {/* Bản AVIF nhẹ hơn một nửa; máy đời cũ không mở được AVIF thì tự lấy bản WebP (vite.config.ts). */}
      <picture class="home-hero__picture">
        <source type="image/avif" srcset="./images/duc-phat-bo-de.avif" />
        <img
          class="home-hero__image"
          src="./images/duc-phat-bo-de.webp"
          alt="Đức Phật thiền định dưới cội Bồ-đề"
          decoding="async"
          fetchpriority="high"
        />
      </picture>
      <div class="home-hero__shade" />
      <div class="home-hero__text">
        <p class="t-title-medium home-hero__date">{todayLabel(today(now))}</p>
        <h1 class="t-display-small home-hero__greeting">{greeting(now)}</h1>
        {/* Hai câu giống nhau nối đuôi để dòng chữ chạy liền mạch (Home.css); trình đọc màn hình chỉ đọc một câu. */}
        <p class="t-body-large home-hero__tagline">
          <span>{RESPECT_REMINDER}</span>
          <span aria-hidden="true">{RESPECT_REMINDER}</span>
        </p>
      </div>
      <div class="home-hero__room" />
    </div>
  );
}


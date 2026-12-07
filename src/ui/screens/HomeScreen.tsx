import { playAndOpen } from '../../app/actions';
import { FEATURES } from '../../app/features';
import { navigate, selectTab } from '../../app/nav';
import { catalogIndex, type CatalogIndex } from '../../data/catalog';
import { showComingSoon } from '../../data/messages';
import type { Category } from '../../data/model';
import { positions, recents } from '../../data/userData';
import { greeting, lunarShortLabel, todayLabel } from '../../domain/dates';
import { today } from '../../domain/localDate';
import { nextMoonDayLabel, specialDayOf, suggestedChantId } from '../../domain/specialDays';
import { ChantCard, HighlightCard, PlaylistRow, PrayerCard, SpotlightBanner, YouTubeChannelHeader } from '../components/Cards';
import { CategoryCard, SectionHeader, TrackRow } from '../components/Rows';
import { useNow } from '../hooks';
import { Icon } from '../Icon';
import './Home.css';

/**
 * Trang chủ (HomeScreen.kt bên Android): việc của hôm nay và kho kinh để chọn, từ trên xuống:
 * 1. Hôm nay: ảnh bìa và lời chào; thẻ "Hôm nay" có ngày âm lịch và bài nên tụng.
 * 2. Chủ đề nghe kinh: hàng thẻ cuộn ngang.
 * 3. Đọc và tụng theo lời: bài tụng, văn khấn.
 * 4. Nghe và xem: video nổi bật, gợi ý, chuyên đề, kênh YouTube.
 * Bài đang nghe dở, bài đã lưu, bài nghe gần đây nằm ở tab Của tôi, không lặp lại ở đây.
 */
export function HomeScreen() {
  const index = catalogIndex.value;
  if (!index) return null;
  const { catalog } = index;
  // Bài đã nghe, đang nghe dở nằm ở tab Của tôi: không gợi ý lại ở "Gợi ý cho bạn".
  const listened = new Set(recents.value);
  const saved = positions.value;
  const featured = catalog.tracks.filter((track) => track.featured && !listened.has(track.id) && !saved.has(track.id));
  const spotlights = catalog.spotlights.filter((spotlight) => spotlight.people.length > 0);
  const channels = homeChannels(index);
  return (
    <div class="screen-scroll">
      <div class="screen-content">
        <HomeHero />
        <TodayPanel index={index} />
        <SectionHeader title="Chủ đề" />
        <div class="h-scroll home__categories">
          {homeCategories(index).map((category) => (
            <CategoryCard
              key={category.id}
              category={category}
              trackCount={category.videos.length > 0 ? category.videos.length : index.tracksIn(category.id).length}
              onClick={() => openCategory(category)}
            />
          ))}
        </div>
        {index.standaloneChants.length > 0 && (
          <>
            <SectionHeader title="Tụng kinh" />
            {index.standaloneChants.map((chant) => (
              <ChantCard key={chant.id} chant={chant} onClick={showComingSoon} />
            ))}
          </>
        )}
        {catalog.prayers.length > 0 && (
          <>
            <SectionHeader title="Văn khấn" subtitle="Chọn bài theo nơi lễ, bấm vào để đọc" />
            {catalog.prayers.map((prayer) => (
              <PrayerCard key={prayer.id} prayer={prayer} onClick={showComingSoon} />
            ))}
          </>
        )}
        {catalog.highlights.map((highlight) => (
          <HighlightCard key={highlight.id} highlight={highlight} onClick={showComingSoon} />
        ))}
        {featured.length > 0 && (
          <>
            <SectionHeader title="Gợi ý cho bạn" />
            {featured.map((track, i) => (
              <TrackRow key={track.id} track={track} onClick={() => playAndOpen(featured, i)} />
            ))}
          </>
        )}
        {spotlights.map((spotlight) => (
          <SpotlightBanner key={spotlight.id} spotlight={spotlight} onClick={showComingSoon} />
        ))}
        {channels.map((channel) => (
          <div key={channel.id}>
            <YouTubeChannelHeader name={channel.name} />
            <PlaylistRow playlists={channel.playlists} onOpen={showComingSoon} />
          </div>
        ))}
        <button type="button" class="text-button pressable home__sources" onClick={() => selectTab('settings')}>
          Nguồn nội dung &amp; bản quyền ({catalog.sources.length} nguồn)
        </button>
      </div>
    </div>
  );
}

/** Mục và kênh của các vị có trang trong chuyên đề nằm ở trang chuyên đề, không lặp lại ở Trang chủ. */
function spotlightTeachers(index: CatalogIndex) {
  const ids = new Set(index.catalog.spotlights.flatMap((spotlight) => spotlight.people.map((person) => person.teacherId)));
  return index.catalog.teachers.filter((teacher) => ids.has(teacher.id));
}

/**
 * Chủ đề ở hàng "Chủ đề". Chưa có trang chuyên đề thì chủ đề của các vị vẫn hiện ở đây, để không mất bài; chưa xem được
 * video thì chủ đề có bài nghe đứng trước.
 */
function homeCategories(index: CatalogIndex): Category[] {
  const hidden = FEATURES.spotlight ? new Set(spotlightTeachers(index).flatMap((teacher) => teacher.categoryIds)) : new Set();
  const categories = index.catalog.categories.filter((category) => !hidden.has(category.id));
  if (FEATURES.video) return categories;
  return [...categories.filter((c) => c.videos.length === 0), ...categories.filter((c) => c.videos.length > 0)];
}

function homeChannels(index: CatalogIndex) {
  const hidden = FEATURES.spotlight
    ? new Set(spotlightTeachers(index).flatMap((teacher) => teacher.youtubeChannelIds))
    : new Set<string>();
  return index.catalog.youtubeChannels.filter((channel) => !hidden.has(channel.id));
}

/** Chủ đề gồm bài nghe thì mở danh sách bài; chủ đề gồm video thì xem video (chưa có ở bản web). */
function openCategory(category: Category): void {
  if (category.videos.length === 0) navigate({ name: 'category', id: category.id });
  else showComingSoon();
}

/**
 * Ảnh bìa đầu Trang chủ: Đức Phật thiền định dưới cội Bồ-đề, kèm ngày hôm nay và lời chào. Chữ trắng nằm trên phần tán
 * cây tối (có thêm lớp tối mờ cho dễ đọc); phần cuối ảnh mờ dần tới trong suốt, để ảnh hoà vào nền phía sau.
 */
function HomeHero() {
  const now = new Date(useNow(60_000, true));
  return (
    <div class="home-hero">
      <img
        class="home-hero__image"
        src="./images/duc-phat-bo-de.webp"
        alt="Đức Phật thiền định dưới cội Bồ-đề"
        decoding="async"
        fetchpriority="high"
      />
      <div class="home-hero__shade" />
      <div class="home-hero__text">
        <p class="t-label-large home-hero__date">{todayLabel(today(now))}</p>
        <h1 class="t-headline-medium home-hero__greeting">{greeting(now)}</h1>
        <p class="t-body-medium home-hero__tagline">Nghe kinh mỗi ngày, tâm thêm an lạc</p>
      </div>
    </div>
  );
}

/** Thẻ "Hôm nay": ngày âm lịch, ngày rằm / mùng 1 sắp tới hay ngày lễ hôm nay, và bài nên tụng hôm nay. */
function TodayPanel({ index }: { index: CatalogIndex }) {
  const date = today(new Date(useNow(60_000, true)));
  const special = specialDayOf(date);
  const chant = special ? index.standaloneChants.find((item) => item.id === suggestedChantId(special)) : undefined;
  return (
    <section class="today-panel">
      <p class="today-panel__lunar">
        <Icon name="calendarMonth" size={20} />
        <span class="t-title-small">{lunarShortLabel(date)}</span>
      </p>
      <h2 class="t-title-large today-panel__title">{special?.title ?? nextMoonDayLabel(date)}</h2>
      {special && chant && (
        <>
          <p class="t-body-large today-panel__suggestion">
            Nên tụng {chant.title}, {special.reason}.
          </p>
          <button type="button" class="filled-button pressable today-panel__chant" onClick={showComingSoon}>
            <Icon name="playArrow" size={18} />
            <span class="t-title-medium">Tụng ngay</span>
          </button>
        </>
      )}
    </section>
  );
}

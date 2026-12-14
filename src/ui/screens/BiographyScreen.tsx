import { useMemo } from 'preact/hooks';
import { back, replace } from '../../app/nav';
import { catalogIndex, teacherItem } from '../../data/catalog';
import type { Biography } from '../../data/model';
import { gradient } from '../colors';
import { EmptyState } from '../components/Rows';
import { TeacherContent } from '../components/TeacherContent';
import { BodhiLeaf, Icon } from '../Icon';
import './Spotlight.css';

/**
 * Tiểu sử một vị (BiographyScreen.kt bên Android), sắp theo thứ tự dễ đọc: tóm tắt, thông tin chính, các đoạn ngắn có
 * tiêu đề, bài giảng có trong Nghe Kinh (nếu có), nguồn tham khảo, rồi nút sang vị trước hoặc vị sau.
 */
export function BiographyScreen({ id }: { id: string }) {
  const index = catalogIndex.value;
  const found = index?.biography(id) ?? null;
  const teacher = useMemo(() => {
    const teacherId = found?.person.teacherId;
    const value = index && teacherId ? index.teacherById.get(teacherId) : undefined;
    return index && value ? teacherItem(index, value) : null;
  }, [index, found?.person]);
  return (
    <>
      <header class="top-bar">
        <button type="button" class="icon-button pressable" onClick={back} aria-label="Quay lại">
          <Icon name="arrowBack" />
        </button>
        <h1 class="t-title-large top-bar__title clamp-1">{found?.person.rank}</h1>
      </header>
      {!found ? (
        <EmptyState title="Không tìm thấy tiểu sử này" message="Bác bấm nút quay lại để xem mục khác nhé." />
      ) : (
        <div class="screen-scroll">
          <div class="screen-content">
            <header class="bio-header" style={{ background: gradient(found.spotlight.colors) }}>
              <BodhiLeaf size={150} class="leaf-watermark" />
              <p class="bio-header__rank">
                <span class="ordinal-badge ordinal-badge--glass bio-header__badge t-title-small">{found.index + 1}</span>
                <span class="t-label-large">{found.person.rank}</span>
              </p>
              <h2 class="t-headline-small bio-header__name">{found.person.name}</h2>
              <p class="t-body-medium bio-header__meta">{found.person.lifespan}</p>
              <p class="t-body-medium bio-header__meta">
                {found.spotlight.tenureLabel}: {found.person.tenure}
              </p>
            </header>
            <p class="bio-lead bio-summary">{found.person.summary}</p>
            {found.person.facts.length > 0 && (
              <section class="bio-facts">
                <h2 class="t-title-medium">Thông tin chính</h2>
                <dl>
                  {found.person.facts.map((fact) => (
                    <div key={fact.label} class="bio-fact">
                      <dt class="t-label-medium">{fact.label}</dt>
                      <dd class="t-body-large">{fact.value}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}
            {found.person.sections.map((section) => (
              <section key={section.title} class="bio-section">
                <h2 class="t-title-large">{section.title}</h2>
                {section.text.split('\n\n').map((paragraph, i) => (
                  <p key={i} class="bio-text">
                    {paragraph.trim()}
                  </p>
                ))}
              </section>
            ))}
            {teacher && (
              <section class="bio-teacher">
                <h2 class="t-title-large">Nghe pháp của Ngài</h2>
                <TeacherContent item={teacher} />
              </section>
            )}
            {found.person.references.length > 0 && (
              <section class="bio-references">
                <h2 class="t-title-medium">Nguồn tham khảo</h2>
                <p class="t-body-small bio-references__note">
                  Tiểu sử được tóm lược từ các nguồn dưới đây. Bấm để mở bài gốc.
                </p>
                {found.person.references.map((reference) => (
                  <a
                    key={reference.url}
                    class="bio-reference pressable"
                    href={reference.url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Icon name="link" size={18} />
                    <span class="t-body-medium">{reference.title}</span>
                  </a>
                ))}
              </section>
            )}
            <NeighborLinks
              previous={found.spotlight.people[found.index - 1] ?? null}
              next={found.spotlight.people[found.index + 1] ?? null}
            />
          </div>
        </div>
      )}
    </>
  );
}

/**
 * Nút sang vị đời trước và đời kế tiếp, để đọc nối tiếp mà không phải quay lại danh sách. Trang mới thay cho trang đang
 * xem, nên nút quay lại về thẳng màn chuyên đề.
 */
function NeighborLinks({ previous, next }: { previous: Biography | null; next: Biography | null }) {
  if (!previous && !next) return null;
  return (
    <nav class="bio-neighbors" aria-label="Đọc tiếp">
      {previous ? <NeighborCard label="Đời trước" person={previous} alignEnd={false} /> : <span />}
      {next ? <NeighborCard label="Đời kế tiếp" person={next} alignEnd /> : <span />}
    </nav>
  );
}

function NeighborCard({ label, person, alignEnd }: { label: string; person: Biography; alignEnd: boolean }) {
  return (
    <button
      type="button"
      class={alignEnd ? 'bio-neighbor bio-neighbor--next pressable' : 'bio-neighbor pressable'}
      onClick={() => replace({ name: 'biography', id: person.id })}
    >
      <span class="t-label-medium bio-neighbor__label">
        {!alignEnd && <Icon name="arrowBack" size={16} />}
        {label}
        {alignEnd && <Icon name="arrowForward" size={16} />}
      </span>
      <span class="t-title-small">{person.rank}</span>
      <span class="t-body-small bio-neighbor__name">{person.name}</span>
    </button>
  );
}

import { useId, useMemo, useRef, useState } from 'preact/hooks';
import { focusCurrentTitle } from '../../app/focusTitle';
import { back } from '../../app/nav';
import { sharePrayer } from '../../app/share';
import { catalogIndex } from '../../data/catalog';
import type { Prayer } from '../../data/model';
import {
  chantMode,
  chantPace,
  prayerProfile,
  remindedMemorials,
  setChantMode,
  setChantPace,
  updatePrayerProfile,
  type PrayerProfile,
} from '../../data/userData';
import { withDefaultBells } from '../../domain/chantText';
import { lunarDateLabel } from '../../domain/dates';
import { today, type LocalDate } from '../../domain/localDate';
import { FAMILY_PRAYER_ID, memorialInPrayer, nearestMemorials, type Memorial } from '../../domain/memorialDays';
import { newYearEveOf } from '../../domain/newYearEve';
import { fillPrayerBlanks, isEditableBlank, type PrayerFill } from '../../domain/prayerFill';
import { ReadAlongText, readingLine, spokenWords, type ReadingLine } from '../../domain/readingText';
import { unlockBell } from '../../reading/bell';
import { PracticeTimer } from '../../reading/practice';
import { ReadAlongSession, readAlongState, type LineRange } from '../../reading/readAlong';
import { InAppNotice } from '../components/InAppNotice';
import { NotFoundScreen } from '../components/NotFoundScreen';
import { useOverlay } from '../hooks';
import { Icon } from '../Icon';
import {
  isProfileBlank,
  PERSON_FIELDS,
  PrayerFieldSheet,
  profileField,
  withProfileField,
  type FieldRequest,
  type ProfileBlank,
} from '../reading/PrayerFieldSheet';
import { useReadingLifecycle } from '../reading/readingLifecycle';
import { ReadingScreen } from '../reading/ReadingScreen';
import { speechSupported } from '../speech';
import './Prayer.css';

/**
 * Một điều cầu nguyện, chọn bằng nút ở văn khấn có chỗ "nguyện được …".
 *
 * @param label tên ngắn trên nút, như "Tài lộc"; cũng là chữ lưu lại cho lần sau
 * @param phrase câu cầu đọc trong bài, ngay sau "nguyện được"
 */
interface PrayerWish {
  readonly label: string;
  readonly phrase: string;
}

/**
 * Các điều cầu nguyện hay dùng, theo thứ tự đọc trong bài. Câu cầu theo tinh thần nhà Phật: cầu an cho cả thân lẫn
 * tâm, làm ăn chân chính và biết sẻ chia, đem tài sức giúp đời, tiêu trừ nghiệp chướng, tăng trưởng phước huệ.
 */
const PRAYER_WISHES: readonly PrayerWish[] = [
  { label: 'Bình an', phrase: 'gia đạo bình an, thân tâm an lạc' },
  { label: 'Sức khỏe', phrase: 'sức khỏe dồi dào, bách bệnh tiêu trừ' },
  { label: 'Tài lộc', phrase: 'làm ăn chân chính, tài lộc đủ đầy, biết sẻ chia giúp người' },
  { label: 'Công danh', phrase: 'công danh thuận lợi, sự nghiệp vững bền, đem tài sức giúp đời' },
  { label: 'Giải hạn', phrase: 'tiêu tai giải hạn, nghiệp chướng tiêu trừ' },
  { label: 'Học hành', phrase: 'trí tuệ sáng suốt, học hành tấn tới' },
  { label: 'Tu tập', phrase: 'vững tâm tu tập, phước huệ tăng trưởng' },
];

const DEFAULT_WISHES: readonly string[] = [PRAYER_WISHES[0].label];

/**
 * Bài khấn đã chia dòng, đã điền ngày âm lịch, tên, nơi ở… (xem fillPrayerBlanks), kèm các chữ cần đọc để chữ tự
 * chạy; dòng ghi chú như "(3 lạy)" không đọc. Văn khấn không ghi chỗ thỉnh chuông, nên khi tự chạy thì thỉnh như bài
 * tụng không có dấu chuông: sau mỗi câu "Nam mô…" và ba tiếng cuối bài.
 */
class PrayerContent {
  readonly reading: ReadAlongText;
  /** Các chỗ trống bài có (tên, nơi ở, điều cầu nguyện…). */
  readonly blanks: ReadonlySet<string>;
  /** Dòng có điều cầu nguyện ("nguyện được …"): các nút chọn hiện ngay dưới; null khi không có. */
  readonly wishLine: number | null;
  /** Bài còn ô vàng (chỗ tự nói), để nhắc chạm vào đó cho trang nhớ. */
  readonly hasPrompts: boolean;

  constructor(
    readonly prayer: Prayer,
    fill: PrayerFill,
  ) {
    const filled = withDefaultBells(prayer.paragraphs.map((paragraph) => fillPrayerBlanks(toLine(paragraph), fill)));
    // Ghi chú trong ngoặc sau câu niệm, như "(3 lạy)", cũng không đọc.
    this.reading = new ReadAlongText(filled, (line) =>
      line.kind === 'NOTE' ? [] : spokenWords(line.kind === 'INVOCATION' ? line.text.split('(')[0] : line.text),
    );
    const blanks = new Set<string>();
    let wishLine: number | null = null;
    let hasPrompts = false;
    filled.forEach((line, index) => {
      for (const mark of line.marks) {
        blanks.add(mark.key);
        if (mark.key === 'WISH' && wishLine == null) wishLine = index;
        if (mark.prompt) hasPrompts = true;
      }
    });
    this.blanks = blanks;
    this.wishLine = wishLine;
    this.hasPrompts = hasPrompts;
  }
}

/**
 * Đọc một bài văn khấn với chữ to (PrayerScreen.kt bên Android). Bấm "Tự chạy" để chữ tự chạy theo nhịp, có thỉnh
 * chuông như bài tụng, hoặc "Câu tiếp" (hay phím mũi tên, phím cách) để tự sang từng câu.
 *
 * Người khấn không phải điền gì: trang điền sẵn ngày âm lịch hôm nay; họ tên, nơi ở đã ghi thì điền vào, chưa ghi thì
 * là ô vàng nhắc tự nói ("tự xưng họ tên mình"); có năm sinh thì đọc ngay sau tên. Chạm vào ô đó (hay bấm "Bắt đầu
 * nói" ở thẻ hỏi lúc mới mở bài) để nói cho trang nhớ: bảng nói hỏi lần lượt họ tên, năm sinh, nơi ở. Điều cầu nguyện
 * chọn bằng nút ngay dưới câu "nguyện được …", mặc định là bình an.
 */
export function PrayerScreen({ id, screenKey, active }: { id: string; screenKey: number; active: boolean }) {
  const prayer = catalogIndex.value?.prayerById.get(id) ?? null;
  const profile = prayerProfile.value;
  const memorials = remindedMemorials.value;
  // Điền lại bài mỗi khi người dùng ghi tên, nơi ở, chọn điều cầu nguyện.
  const content = useMemo(
    () => (prayer ? new PrayerContent(prayer, toFill(prayer, profile, memorials, today())) : null),
    [prayer, profile, memorials],
  );
  const contentRef = useRef(content);
  contentRef.current = content;
  const session = useMemo(() => new ReadAlongSession(() => contentRef.current?.reading ?? null), []);
  const practice = useMemo(
    () =>
      new PracticeTimer(() => {
        const follow = session.state.peek();
        return follow.pacing || follow.stepping;
      }),
    [],
  );
  // Các dòng đang thấy trên màn hình, để bấm tự chạy là chạy từ chỗ người đọc đang xem.
  const visibleLines = useRef<LineRange | null>(null);
  // Đang ở đầu bài: chưa cuộn qua dòng đầu.
  const [atTop, setAtTop] = useState(true);
  const pace = chantPace.value;
  useReadingLifecycle({ screenKey, active, session, practice, pace: () => chantPace.peek() });

  const fieldSheet = useOverlay(`prayer-field-${screenKey}`);
  const [request, setRequest] = useState<FieldRequest | null>(null);
  const openFields = (start: ProfileBlank, guided: boolean) => {
    // Họ tên, năm sinh, nơi ở cùng một bảng, có hàng ô các bước; nơi đến lễ một mình.
    setRequest({ id: Date.now(), fields: PERSON_FIELDS.includes(start) ? PERSON_FIELDS : [start], start, guided });
    fieldSheet.show();
  };

  const askName = content != null && content.blanks.has('NAME') && profile.name === '' && !profile.askDismissed;
  const { pacing, stepping, cursor } = session.state.value;
  const notStarted = !pacing && !stepping && cursor === 0;
  const wishLine = content?.wishLine ?? null;
  // Các nút chọn điều cầu nguyện ngay dưới câu "nguyện được …". Giữ nguyên hàm, để chữ chạy thì các khối dòng khác
  // không phải vẽ lại.
  const belowLine = useMemo(
    () => (wishLine == null ? null : (index: number) => (index === wishLine ? <WishChoices /> : null)),
    [wishLine],
  );

  if (!prayer && catalogIndex.value) return <NotFoundScreen />;
  return (
    <>
      <ReadingScreen
        screenKey={screenKey}
        active={active}
        title={prayer?.title ?? ''}
        lines={content ? content.reading.lines : null}
        readAlong={readAlongState(content?.reading ?? null, session.state.value)}
        verb="đọc"
        pace={pace}
        onBack={back}
        onTogglePace={() => {
          unlockBell();
          if (session.state.peek().pacing) {
            session.stop();
          } else {
            setChantMode('PACE');
            session.startPacing(visibleLines.current, () => chantPace.peek());
          }
        }}
        onPaceChange={(changed) => {
          unlockBell();
          setChantPace(changed);
        }}
        onStep={() => {
          unlockBell();
          setChantMode('STEP');
          session.step(visibleLines.current, chantPace.peek());
          practice.onActivity();
        }}
        onStepBack={() => {
          session.stepBack();
          practice.onActivity();
        }}
        onUndoJump={() => session.undoJump()}
        onSelectLine={(line) => session.selectLine(line)}
        onVisibleLinesChange={(range) => {
          practice.onActivity();
          visibleLines.current = range;
          setAtTop(range.first === 0);
        }}
        header={
          content && (
            <>
              <PrayerHeader prayer={content.prayer} showPromptHint={content.hasPrompts && !askName} />
              <InAppNotice why="những gì bác lưu chỉ nằm ở đây, và không thêm được Nghe Kinh ra màn hình chính." />
            </>
          )
        }
        // Hỏi họ tên lúc mới mở bài, chưa khấn; cuộn xuống là nhường chỗ cho các nút "Tự chạy", "Câu tiếp".
        question={
          askName && atTop && notStarted ? (
            <AskNameCard
              onSpeak={() => openFields(PERSON_FIELDS[0], true)}
              onLater={() => {
                updatePrayerProfile((old) => ({ ...old, askDismissed: true }));
                focusCurrentTitle();
              }}
            />
          ) : null
        }
        questionOnly
        belowLine={belowLine}
        onMarkClick={(key) => {
          if (isEditableBlank(key) && isProfileBlank(key)) openFields(key, false);
        }}
      />
      <PrayerFieldSheet
        open={fieldSheet.open}
        request={request}
        value={(field) => profileField(prayerProfile.value, field)}
        onSave={(field, value) => updatePrayerProfile((old) => withProfileField(old, field, value))}
        onClose={fieldSheet.hide}
      />
    </>
  );
}

/**
 * Tên bài, nơi khấn, ý nghĩa bài, và chỗ thỉnh chuông; cách dùng hai nút "Tự chạy", "Câu tiếp" chỉ ghi tới khi bác đã
 * dùng. [showPromptHint] thì nhắc chạm vào ô vàng để trang nhớ.
 */
function PrayerHeader({ prayer, showPromptHint }: { prayer: Prayer; showPromptHint: boolean }) {
  const place = prayer.place ?? prayer.occasion;
  // Giữ nguyên trong lần mở này: vừa bấm "Tự chạy" mà lời dặn biến mất thì chữ nhảy lên.
  const [showHowTo] = useState(() => chantMode.peek() == null);
  return (
    <div class="prayer-header">
      <h2 class="prayer-header__heading">{prayer.heading ?? prayer.title}</h2>
      {place && <p class="t-title-medium prayer-header__place">{place}</p>}
      {prayer.meaning && <p class="t-body-large">{prayer.meaning}</p>}
      <button type="button" class="tonal-button prayer-header__share pressable" onClick={() => sharePrayer(prayer)}>
        <Icon name="share" size={18} />
        <span class="t-label-large">Gửi người thân</span>
      </button>
      {showHowTo && (
        <p class="t-body-large prayer-header__hint">
          Bấm “Tự chạy” để chữ tự chạy theo nhịp, hoặc “Câu tiếp” để tự sang từng câu.
        </p>
      )}
      <p class="t-body-medium prayer-header__hint">
        Chuông tự thỉnh sau mỗi câu “Nam mô…” và ba tiếng cuối bài.
      </p>
      {showPromptHint && (
        <p class="t-body-large prayer-header__hint prayer-header__prompt-hint">
          Đến chỗ tô vàng, bác tự đọc tên, năm sinh hay nơi ở của mình. Muốn lần sau có sẵn thì chạm vào chỗ đó rồi
          nói.
        </p>
      )}
      <hr class="prayer-header__divider" />
    </div>
  );
}

/**
 * Thẻ hỏi thông tin người khấn lúc mới mở bài, khi bài có chỗ xưng tên mà trang chưa có tên; nằm ở đáy màn hình, chỗ các
 * nút cho chữ chạy (trước ở đầu bài, máy nhỏ thì hai nút của thẻ bị "Tự chạy", "Câu tiếp" che). "Bắt đầu nói" mở bảng
 * hỏi lần lượt họ tên, năm sinh, nơi ở; "Để sau" thì thẻ không hiện nữa (ở mọi bài), ô vàng trong bài vẫn chạm vào để
 * nói được.
 *
 * @param where loại bài đang đọc, như "bài khấn", "bài tụng"
 */
export function AskNameCard({
  onSpeak,
  onLater,
  where = 'bài khấn',
}: {
  onSpeak: () => void;
  onLater: () => void;
  where?: string;
}) {
  const id = useId();
  return (
    <section class="ask-card" aria-labelledby={`${id}-title`}>
      <p id={`${id}-title`} class="t-title-medium">
        Bác {speechSupported ? 'nói' : 'ghi'} họ tên, năm sinh, nơi ở một lần nhé
      </p>
      <p class="t-body-large ask-card__text">Từ nay những điều này có sẵn trong {where}, bác chỉ việc đọc theo.</p>
      <div class="ask-card__actions">
        <button type="button" class="outlined-button pressable" onClick={onLater}>
          <span class="t-title-medium">Để sau</span>
        </button>
        <button type="button" class="filled-button pressable" onClick={onSpeak}>
          <Icon name={speechSupported ? 'mic' : 'keyboard'} />
          <span class="t-title-medium">{speechSupported ? 'Bắt đầu nói' : 'Bắt đầu ghi'}</span>
        </button>
      </div>
    </section>
  );
}

/**
 * Các nút chọn điều cầu nguyện, ngay dưới câu "nguyện được …": chạm để chọn hay bỏ, câu cầu của điều đó hiện ngay
 * trong bài; trang nhớ cho lần sau.
 */
function WishChoices() {
  const saved = prayerProfile.value.wishes;
  const selected = saved.length > 0 ? saved : DEFAULT_WISHES;
  return (
    <div class="wish-choices">
      <p class="t-title-small wish-choices__title">Cầu nguyện điều gì? Chạm để chọn, câu cầu hiện ngay trong bài:</p>
      <div class="wish-choices__chips">
        {PRAYER_WISHES.map((wish) => {
          const isSelected = selected.includes(wish.label);
          return (
            <button
              key={wish.label}
              type="button"
              aria-pressed={isSelected}
              class={
                isSelected
                  ? 'filter-chip filter-chip--selected wish-chip pressable'
                  : 'filter-chip wish-chip pressable'
              }
              onClick={() => toggleWish(wish.label)}
            >
              {isSelected && <Icon name="check" size={18} />}
              <span class="t-title-medium">{wish.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Chọn hay bỏ một điều cầu nguyện; bỏ hết thì lại là bình an. Giữ theo thứ tự các nút, để lời khấn đọc xuôi: "nguyện
 * được bình an, sức khỏe, tài lộc".
 */
function toggleWish(wish: string): void {
  updatePrayerProfile((profile) => {
    const current = profile.wishes.length > 0 ? profile.wishes : DEFAULT_WISHES;
    const chosen = current.includes(wish) ? current.filter((item) => item !== wish) : [...current, wish];
    return { ...profile, wishes: PRAYER_WISHES.map((item) => item.label).filter((label) => chosen.includes(label)) };
  });
}

/**
 * Thông tin điền vào văn khấn ngày [date]: ngày âm lịch, tên, năm sinh, nơi ở, nơi đến lễ, và câu cầu của các điều cầu
 * nguyện đang chọn (theo thứ tự các nút; chưa chọn gì thì cầu bình an). Văn khấn Gia tiên đọc đúng ngày giỗ thì xưng cả
 * giỗ của ai; Văn khấn Giao thừa thì năm nào tự đổi theo năm đó.
 */
function toFill(prayer: Prayer, profile: PrayerProfile, memorials: readonly Memorial[], date: LocalDate): PrayerFill {
  const memorial = prayer.id === FAMILY_PRAYER_ID ? nearestMemorials(memorials, date, 0) : null;
  const chosen = PRAYER_WISHES.filter((wish) => profile.wishes.includes(wish.label));
  return {
    date: lunarDateLabel(date),
    name: profile.name,
    address: profile.address,
    wishes: (chosen.length > 0 ? chosen : PRAYER_WISHES.slice(0, 1)).map((wish) => wish.phrase).join(', '),
    shrine: profile.shrine,
    birthYear: profile.birthYear,
    memorial: memorial ? memorialInPrayer(memorial.memorials) : '',
    newYearEve: newYearEveOf(date),
  };
}

/** "Nam mô…" là câu niệm, "(…)" là ghi chú, "– …" hoặc "- …" là một ý liệt kê. */
function toLine(source: string): ReadingLine {
  const paragraph = source.normalize('NFC');
  if (paragraph.slice(0, 6).toLocaleLowerCase('vi') === 'nam mô') return readingLine(paragraph, 'INVOCATION');
  if (paragraph.startsWith('(') && paragraph.endsWith(')')) return readingLine(paragraph, 'NOTE');
  if (paragraph.startsWith('– ') || paragraph.startsWith('- ')) {
    return readingLine(paragraph.slice(2).trim(), 'LIST_ITEM');
  }
  return readingLine(paragraph, 'BODY');
}

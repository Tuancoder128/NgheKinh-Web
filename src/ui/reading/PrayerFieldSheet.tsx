import { flushSync } from 'preact/compat';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { canLeaveForSafari, leaveForSafariLink, watchLeaving } from '../../app/openInBrowser';
import { askPosition, canFindPlace, type FoundPlace } from '../../app/whereAmI';
import { MAX_PRAYER_FIELD_LENGTH, type PrayerProfile } from '../../data/userData';
import { parseBirthYear } from '../../domain/birthYear';
import { tidyPlace } from '../../domain/offeringPlace';
import type { PrayerBlank } from '../../domain/prayerFill';
import { InstallSteps } from '../components/InstallCard';
import { Sheet, SheetCloseButton } from '../components/Sheet';
import { Spinner } from '../components/Spinner';
import { KeyboardMicButton, Listening, SpeechLog } from '../components/Voice';
import { Icon } from '../Icon';
import { ALLOW, ALLOW_PLACE_GUIDE, INSTEAD, PLACE_MESSAGES, type AllowPlaceGuide } from '../placeHelp';
import { closeMicrophone, NO_VOICE_MESSAGE, onIphone, speechSupported, type SpeechRequest } from '../speech';
import { useListening } from '../useListening';
import { usePlaceFinder } from '../usePlaceFinder';
import './PrayerFieldSheet.css';

/** Các điều về người tụng, người khấn mà người dùng nói (hay gõ) cho trang nhớ. */
export type ProfileBlank = Exclude<PrayerBlank, 'DATE' | 'WISH' | 'PLACE'>;

/** Các điều hỏi ở bảng này: về người tụng, người khấn, và nơi đang cúng (văn cúng), chỉ cho lần cúng đó. */
export type FieldKey = ProfileBlank | 'PLACE';

/** Các điều về người khấn, hỏi lần lượt theo thứ tự này: họ tên, năm sinh, nơi ở. */
export const PERSON_FIELDS: readonly ProfileBlank[] = ['NAME', 'BIRTH_YEAR', 'ADDRESS'];

/** Các điều không bắt buộc về người tụng, chỉ đọc trong bài sám: pháp danh, pháp hiệu thầy chủ lễ. */
export const OPTIONAL_PERSON_FIELDS: readonly ProfileBlank[] = ['DHARMA_NAME', 'MASTER'];

export function isProfileBlank(key: string): key is ProfileBlank {
  return ['NAME', 'BIRTH_YEAR', 'ADDRESS', 'DHARMA_NAME', 'MASTER', 'SHRINE'].includes(key);
}

interface FieldInfo {
  /** Tên ngắn, như "Họ tên": trên hàng ô các bước và ở thẻ người tụng trong Cài đặt. */
  readonly title: string;
  /** Viết thường để ghép vào câu: "Bấm rồi nói họ tên", "Máy nghe được năm sinh:". */
  readonly spokenName: string;
  /** Câu hỏi chia ba đoạn: trước, điều đang hỏi (chữ đậm), sau. */
  readonly question: readonly [string, string, string];
  readonly example: string;
  /** Điều này đọc ở đâu trong bài khấn, bài sám, để người tụng biết vì sao cần nói. */
  readonly note: string;
}

const FIELDS: Record<FieldKey, FieldInfo> = {
  NAME: {
    title: 'Họ tên',
    spokenName: 'họ tên',
    question: ['Bác nói ', 'họ và tên', ' của bác'],
    example: 'Ví dụ: Nguyễn Văn An',
    note: 'Đọc ở chỗ xưng tên: “Tín chủ con là…”, “Đệ tử chúng con tên…”.',
  },
  BIRTH_YEAR: {
    title: 'Năm sinh',
    spokenName: 'năm sinh',
    question: ['Bác nói ', 'năm sinh', ' của bác'],
    example: 'Ví dụ: 1955, hay nói “năm lăm”',
    note: 'Không bắt buộc. Bài khấn đọc “…sinh năm 1955”, bài sám đọc tuổi.',
  },
  ADDRESS: {
    title: 'Nơi ở',
    spokenName: 'nơi ở',
    question: ['Bác nói ', 'nơi ở', ' của bác'],
    example: 'Ví dụ: thôn Đông, xã Yên Phú, Hà Nội',
    note: 'Đọc ở chỗ “Ngụ tại…”, “hiện trú…”, “tại tư gia…”.',
  },
  DHARMA_NAME: {
    title: 'Pháp danh',
    spokenName: 'pháp danh',
    question: ['Bác nói ', 'pháp danh', ' của bác'],
    example: 'Ví dụ: Diệu Hiền',
    note: 'Không bắt buộc, cho ai đã quy y. Bài sám đọc “…Pháp danh (pháp danh)…”.',
  },
  MASTER: {
    title: 'Thầy chủ lễ',
    spokenName: 'pháp hiệu thầy chủ lễ',
    question: ['Bác nói ', 'pháp hiệu thầy chủ lễ', ''],
    example: 'Ví dụ: Thích Minh Tâm',
    note: 'Không bắt buộc, khi lễ sám có thầy chủ trì. Bài sám đọc “…Tỳ kheo (pháp hiệu)…”.',
  },
  SHRINE: {
    title: 'Nơi đến lễ',
    spokenName: 'nơi đến lễ',
    question: ['Bác nói tên ', 'Điện, Phủ, Đền', ' bác đến lễ'],
    example: 'Ví dụ: Phủ Tây Hồ',
    note: 'Không nói thì trong bài đọc là “Điện, Phủ này”.',
  },
  PLACE: {
    title: 'Nơi đang cúng',
    spokenName: 'nơi cúng',
    question: ['Bác đang cúng ', 'ở đâu', '?'],
    example: 'Ví dụ: bờ sông Hàn, phường An Hải, Đà Nẵng',
    note: 'Chỉ dùng cho lần cúng này, không đổi nơi ở trong Cài đặt.',
  },
};

export function profileFieldTitle(field: ProfileBlank): string {
  return FIELDS[field].title;
}

/** Giá trị đang ghi ở ô [field] của người tụng, người khấn. */
export function profileField(profile: PrayerProfile, field: ProfileBlank): string {
  switch (field) {
    case 'NAME':
      return profile.name;
    case 'BIRTH_YEAR':
      return profile.birthYear;
    case 'ADDRESS':
      return profile.address;
    case 'DHARMA_NAME':
      return profile.dharmaName;
    case 'MASTER':
      return profile.master;
    case 'SHRINE':
      return profile.shrine;
  }
}

/** Ghi [value] vào ô [field] của người tụng, người khấn. */
export function withProfileField(profile: PrayerProfile, field: ProfileBlank, value: string): PrayerProfile {
  switch (field) {
    case 'NAME':
      return { ...profile, name: value };
    case 'BIRTH_YEAR':
      return { ...profile, birthYear: value };
    case 'ADDRESS':
      return { ...profile, address: value };
    case 'DHARMA_NAME':
      return { ...profile, dharmaName: value };
    case 'MASTER':
      return { ...profile, master: value };
    case 'SHRINE':
      return { ...profile, shrine: value };
  }
}

const BIRTH_YEAR_NOT_HEARD =
  'Chưa nghe ra năm sinh. Bác bấm “Nói lại” rồi nói, ví dụ “một nghìn chín trăm năm mươi lăm”, hay gõ số.';
const BIRTH_YEAR_INVALID = 'Năm sinh là 4 chữ số, ví dụ 1955.';
const BIRTH_YEAR_DIGITS = 4;

/** iPhone: bác ngưng nói chừng này thì coi như nói xong; nơi ở dài, hay ngập ngừng thì chờ lâu hơn. */
const ANSWER_PAUSE_MS = 1_500;
const ADDRESS_PAUSE_MS = 2_200;

/** Lần mở bảng: điều hỏi trước tiên, và có hỏi lần lượt các điều sau không. */
export interface FieldRequest<Key extends FieldKey = ProfileBlank> {
  /** Đổi mỗi lần mở bảng, để bảng bắt đầu lại từ đầu. */
  readonly id: number;
  /** Các điều cần hỏi, theo thứ tự ([PERSON_FIELDS], hay chỉ nơi đến lễ). */
  readonly fields: readonly Key[];
  readonly start: Key;
  /** Hỏi lần lượt từ [start] tới hết, có nút "Bỏ qua"; false thì lưu xong điều [start] là đóng bảng. */
  readonly guided: boolean;
  /** Vị trí của máy, xin ngay lúc bác bấm nút (askPosition): mở bảng là tìm luôn chỗ bác đang đứng (nơi cúng). */
  readonly position?: Promise<GeolocationPosition>;
}

/**
 * Bảng nói (hay gõ) thông tin người khấn, làm cho người cao tuổi (PrayerFieldSheet.kt bên Android): mỗi lần chỉ hỏi một
 * điều, ghi rõ "Bước 1 trên 3" và câu hỏi to "Bác nói **họ và tên** của bác", có ví dụ và chỗ điều đó sẽ đọc trong
 * bài khấn. Hàng ô "1 Họ tên · 2 Năm sinh · 3 Nơi ở" ở trên cho biết đang nói điều nào, điều nào đã có. Bấm nút micro
 * thật to rồi nói.
 *
 * Hỏi lần lượt (như bản Android): bấm micro một lần là nói liền một mạch. Nói xong điều nào là lưu luôn, hiện ngay ở
 * danh sách "Đã ghi" dưới hàng ô, và tự sang điều kế, micro vẫn nghe; hết thì hiện "Đã ghi xong". Lần đầu hỏi hết các
 * điều, kể cả điều đã có. Chỗ nào sai thì chạm vào ô ở trên để nói lại: nói xong chỉ hỏi tiếp những điều sau còn trống.
 * Năm sinh chưa nghe ra thì dừng lại cho bác xem chữ máy nghe được, nói lại hay gõ. Hỏi một điều thì như cũ: nói xong
 * hiện chữ máy nghe được để xem lại, đúng thì lưu.
 */
export function PrayerFieldSheet<Key extends FieldKey>({
  open,
  request,
  value,
  onSave,
  onClose,
}: {
  open: boolean;
  /** Lần mở gần nhất; vẫn giữ lúc bảng đang đóng dần. */
  request: FieldRequest<Key> | null;
  /** Điều đã lưu; rỗng khi chưa có. */
  value: (field: Key) => string;
  /** Lưu một điều (rỗng là xoá). */
  onSave: (field: Key, value: string) => void;
  onClose: () => void;
}) {
  const label = !request || request.fields.length > 1 ? 'Thông tin người khấn' : FIELDS[request.start].title;
  return (
    <Sheet open={open} onClose={onClose} label={label}>
      {request && (
        <FieldSheetContent
          key={request.id}
          open={open}
          request={request}
          value={value}
          onSave={onSave}
          onClose={onClose}
        />
      )}
    </Sheet>
  );
}

function FieldSheetContent<Key extends FieldKey>({
  open,
  request,
  value,
  onSave,
  onClose,
}: {
  open: boolean;
  request: FieldRequest<Key>;
  value: (field: Key) => string;
  onSave: (field: Key, value: string) => void;
  onClose: () => void;
}) {
  const { fields, guided } = request;
  const [current, setCurrent] = useState(request.start);
  // Chữ đang xem lại trước khi lưu (máy vừa nghe được, hay đang gõ); null khi chưa nói, chưa gõ.
  const [pending, setPending] = useState<string | null>(null);
  // Chữ máy nghe được ở điều đang hỏi; null khi đang gõ chữ.
  const [heard, setHeard] = useState<string | null>(null);
  // Chỗ bác đang đứng, máy vừa tìm được; null khi bác nói hay gõ.
  const [found, setFound] = useState<FoundPlace | null>(null);
  // Lời báo chưa lưu được, như năm sinh chưa nghe ra.
  const [error, setError] = useState<string | null>(null);
  // Lời báo khi không nghe được giọng nói (chưa nghe rõ, micro chưa được phép, mất mạng…) ở [voiceError].
  const { state: listening, error: voiceError, offerKeyboardMic, start, stop, clearError } = useListening(open);
  const finder = usePlaceFinder(open);
  // iPhone: đang nói bằng micro của bàn phím.
  const [dictating, setDictating] = useState(false);
  // Hỏi lần lượt đã hết: hiện "Đã ghi xong".
  const [done, setDone] = useState(false);
  // Hỏi lần lượt từ đầu: hỏi hết các điều, kể cả điều đã có. Bác chạm một ô để nói lại (hay đã hỏi hết) thì chỉ hỏi
  // tiếp những điều sau còn trống. Như bản Android.
  const walkAll = useRef(guided);
  const currentYear = new Date().getFullYear();
  const index = fields.indexOf(current);
  const next = guided ? (fields[index + 1] ?? null) : null;
  const info = FIELDS[current];

  const goTo = (field: Key) => {
    stop();
    setCurrent(field);
    setPending(null);
    setHeard(null);
    setFound(null);
    setError(null);
    clearError();
    setDone(false);
  };
  // Xong điều đang hỏi: sang điều kế, hay đóng bảng khi đã hết.
  const finishStep = () => (next ? goTo(next) : onClose());

  // Hiện chữ máy nghe được ở điều [field] để xem lại, đúng thì bấm lưu.
  const review = (field: Key, spoken: string) => {
    setHeard(spoken.trim());
    setFound(null);
    setDictating(false);
    if (field === 'BIRTH_YEAR') {
      const year = parseBirthYear(spoken, currentYear);
      setPending(year == null ? '' : String(year));
      setError(year == null ? BIRTH_YEAR_NOT_HEARD : null);
    } else {
      setPending(tidy(spoken, field));
      setError(null);
    }
  };

  // Hỏi lần lượt: sang điều kế sau [field] và nghe luôn; hết điều (hay các điều sau đã có, khi bác chỉ nói lại một điều)
  // thì hiện "Đã ghi xong".
  const advanceFrom = (field: Key) => {
    const following = fields[fields.indexOf(field) + 1];
    if (following && (walkAll.current || value(following) === '')) {
      goTo(following);
      listenTo(following);
    } else {
      walkAll.current = false;
      goTo(field);
      setDone(true);
    }
  };

  // Hỏi lần lượt: nghe được thì lưu luôn và sang điều kế. Năm sinh chưa nghe ra thì dừng lại cho bác xem lại.
  const accept = (field: Key, spoken: string) => {
    if (field === 'BIRTH_YEAR') {
      const year = parseBirthYear(spoken, currentYear);
      if (year == null) {
        review(field, spoken);
        return;
      }
      onSave(field, String(year));
    } else {
      const text = tidy(spoken, field);
      if (!text) {
        review(field, spoken);
        return;
      }
      onSave(field, text);
    }
    advanceFrom(field);
  };

  // Nghe điều [field]: hỏi lần lượt thì nghe xong là lưu và sang điều kế (bác nói liền một mạch), hỏi một điều thì hiện
  // chữ máy nghe được để xem lại.
  const listenTo = (field: Key) => {
    finder.clearProblem();
    start(requestFor(field), (spoken) => (guided ? accept(field, spoken) : review(field, spoken)));
  };

  // Tìm chỗ bác đang đứng: ra tên phường, xã thì hiện để bác xem lại, đúng thì lưu.
  const findHere = (position: Promise<GeolocationPosition>) => {
    clearError();
    finder.start(position, (place) => {
      setPending(place.name);
      setFound(place);
      setHeard(null);
      setDictating(false);
    });
  };
  // Trước khi vẽ, để bảng mở ra là đã "Đang tìm…".
  useLayoutEffect(() => {
    if (request.position) findHere(request.position);
  }, []);

  // Nút micro: nghe bắt đầu ngay trong lúc bấm (trình duyệt điện thoại chỉ cho mở micro khi người dùng vừa chạm).
  const startListening = () => listenTo(current);
  // Chạm một ô: nói lại điều đó; nói xong chỉ hỏi tiếp những điều sau còn trống.
  const pick = (field: Key) => {
    walkAll.current = false;
    goTo(field);
  };

  // Mở ô chữ để gõ, hay để nói bằng micro của bàn phím iPhone ([dictate]). Micro của trang tắt trước, nhường cho bàn phím.
  // Vẽ ô chữ ngay trong lúc bấm: iPhone chỉ cho trang mở bàn phím khi đó.
  const openEditor = (dictate: boolean) => {
    stop();
    closeMicrophone('gõ chữ');
    flushSync(() => {
      setPending(dictate ? '' : value(current));
      setDictating(dictate);
      setHeard(null);
      setFound(null);
      setError(null);
      clearError();
      finder.clearProblem();
    });
  };
  const speakToKeyboard = offerKeyboardMic ? () => openEditor(true) : null;

  // Đang nghe mà bấm "Bỏ qua": thôi điều này, sang điều kế và nghe luôn.
  const skipWhileListening = () => {
    stop();
    advanceFrom(current);
  };

  const confirm = () => {
    const text = (pending ?? '').trim();
    if (current === 'BIRTH_YEAR') {
      const year = parseBirthYear(text, currentYear);
      if (year == null) {
        setError(BIRTH_YEAR_INVALID);
      } else {
        onSave(current, String(year));
        finishStep();
      }
    } else if (text) {
      onSave(current, dictating ? tidy(text, current) : text.slice(0, MAX_PRAYER_FIELD_LENGTH));
      finishStep();
    }
  };

  const guide = finder.problem === 'blocked' ? ALLOW_PLACE_GUIDE : null;
  const placeError =
    finder.problem && !guide
      ? `${finder.again ? 'Vừa thử lại mà vẫn chưa được. ' : ''}${PLACE_MESSAGES[finder.problem]}`
      : null;
  const [before, part, after] = info.question;
  return (
    <div class="sheet-body field-sheet">
      {fields.length > 1 && (
        <>
          <h2 class="t-headline-small field-sheet__title">Thông tin người khấn</h2>
          <p class="t-body-large field-sheet__muted">
            {!speechSupported
              ? 'Máy hỏi lần lượt từng điều. Bác gõ đúng điều đang hỏi.'
              : guided
                ? 'Máy hỏi lần lượt từng điều. Bác bấm micro một lần rồi nói: nói xong điều nào, máy ghi lại và tự hỏi điều kế.'
                : 'Máy hỏi lần lượt từng điều. Bác bấm micro rồi nói đúng điều đang hỏi.'}
          </p>
          <StepRow fields={fields} current={current} done={(field) => value(field) !== ''} onSelect={pick} />
          {guided && <SavedValues fields={fields} hide={done ? null : current} value={value} />}
          {!done && (
            <p class="t-title-medium field-sheet__step">
              Bước {index + 1} trên {fields.length}
            </p>
          )}
        </>
      )}
      {done ? (
        <DoneView onClose={onClose} />
      ) : (
        <>
          <p class="t-headline-small field-sheet__question">
            {before}
            <strong>{part}</strong>
            {after}
          </p>
          {/* Đang tìm, đã ra chỗ bác đứng, hay đang chỉ cách bật quyền, thì khỏi cần ví dụ: màn nhỏ đỡ phải cuộn. */}
          {!finder.finding && !found && !guide && (
            <>
              <p class="t-body-large field-sheet__muted">{info.example}</p>
              <p class="t-body-medium field-sheet__muted">{info.note}</p>
              {/* Trình duyệt không nghe được giọng nói: chỉ gõ chữ được. */}
              {!speechSupported && <p class="t-body-large field-sheet__error">{NO_VOICE_MESSAGE}</p>}
            </>
          )}
        </>
      )}
      {!done && (
        <div class="field-sheet__actions">
          {finder.finding ? (
            <FindingPlace onStop={finder.stop} />
          ) : listening != null ? (
            <Listening
              state={listening}
              prompt={`Đang nghe… bác nói ${info.spokenName} đi ạ`}
              onKeyboardMic={speakToKeyboard}
            >
              {guided && (
                <button type="button" class="outlined-button pressable" onClick={skipWhileListening}>
                  <span class="t-title-medium">{next ? 'Bỏ qua' : 'Xong'}</span>
                </button>
              )}
              <button type="button" class="outlined-button pressable" onClick={stop}>
                <span class="t-title-medium">Dừng nghe</span>
              </button>
            </Listening>
          ) : pending == null ? (
            <StepActions
              info={info}
              saved={value(current)}
              voiceError={voiceError}
              placeError={placeError}
              guide={guide}
              stillBlocked={finder.again}
              canListen={speechSupported}
              skipLabel={!guided ? null : next ? 'Bỏ qua' : 'Xong'}
              onListen={startListening}
              onFindPlace={current === 'PLACE' && canFindPlace ? () => findHere(askPosition()) : null}
              onType={() => openEditor(false)}
              onKeyboardMic={speakToKeyboard}
              onSkip={finishStep}
              onClear={() => {
                onSave(current, '');
                if (!guided) onClose();
              }}
            />
          ) : (
            <FieldEditor
              key={`${current}-${dictating}`}
              field={current}
              info={info}
              text={pending}
              dictating={dictating}
              heard={heard}
              found={found}
              error={error}
              voiceError={voiceError}
              confirmLabel={confirmLabel((heard ?? found) != null && error == null, next ? index + 2 : null)}
              canListen={speechSupported}
              onTextChange={(changed) => {
                setPending(
                  current === 'BIRTH_YEAR' && !dictating
                    ? changed.replace(/\D/g, '').slice(0, BIRTH_YEAR_DIGITS)
                    : changed.replace(/[\r\n]+/g, ' ').slice(0, MAX_PRAYER_FIELD_LENGTH),
                );
                setError(null);
                clearError();
              }}
              onConfirm={confirm}
              onListen={startListening}
              onKeyboardMic={speakToKeyboard}
            />
          )}
        </div>
      )}
      <div class="field-sheet__close">
        <SheetCloseButton onClick={onClose} />
      </div>
      <SpeechLog />
    </div>
  );
}

/**
 * Các điều đã ghi (hỏi lần lượt): nói xong điều nào là hiện ngay ở đây, trong lúc máy hỏi điều kế. [hide] là điều đang
 * hỏi (đã có thì hiện ở chỗ "Đã lưu"), null khi đã hỏi hết.
 */
function SavedValues<Key extends FieldKey>({
  fields,
  hide,
  value,
}: {
  fields: readonly Key[];
  hide: Key | null;
  value: (field: Key) => string;
}) {
  const shown = fields.filter((field) => field !== hide && value(field) !== '');
  if (shown.length === 0) return null;
  return (
    <div class="field-saved">
      <p class="t-label-large field-saved__label">Đã ghi</p>
      <dl class="field-saved__list">
        {shown.map((field) => (
          <div key={field} class="field-saved__row">
            <dt class="t-body-large">{FIELDS[field].title}:</dt>
            <dd class="t-title-medium field-saved__value">{value(field)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** Hỏi lần lượt đã hết: các điều đã ghi hiện ở trên; bấm "Xong" là đóng bảng. */
function DoneView({ onClose }: { onClose: () => void }) {
  return (
    <div class="field-sheet__done" role="status">
      <p class="t-headline-small field-sheet__question">
        <Icon name="checkCircle" size={32} class="field-sheet__done-icon" />
        Đã ghi xong
      </p>
      <p class="t-body-large field-sheet__muted">Chỗ nào chưa đúng, bác chạm vào ô ở trên để nói lại.</p>
      <button type="button" class="filled-button pressable field-sheet__confirm" onClick={onClose}>
        <span class="t-title-large">Xong</span>
      </button>
    </div>
  );
}

/**
 * Hàng ô các điều cần nói, theo thứ tự: "1 Họ tên", "2 Năm sinh", "3 Nơi ở". Điều đang hỏi tô màu, viền đậm; điều đã
 * có thì có dấu ✓. Chạm vào một ô để nói điều đó.
 */
function StepRow<Key extends FieldKey>({
  fields,
  current,
  done,
  onSelect,
}: {
  fields: readonly Key[];
  current: Key;
  done: (field: Key) => boolean;
  onSelect: (field: Key) => void;
}) {
  return (
    <div class="field-steps" role="tablist" aria-label="Các điều cần nói">
      {fields.map((field, index) => {
        const isCurrent = field === current;
        return (
          <button
            key={field}
            type="button"
            role="tab"
            aria-selected={isCurrent}
            class={isCurrent ? 'field-step field-step--current pressable' : 'field-step pressable'}
            onClick={() => onSelect(field)}
          >
            <span class="field-step__number">
              <span class="t-title-medium">{index + 1}</span>
              {done(field) && <Icon name="checkCircle" size={18} class="field-step__done" label="đã có" />}
            </span>
            <span class="t-label-large field-step__title">{FIELDS[field].title}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Đang tìm chỗ bác đang đứng. Lần đầu trình duyệt hỏi có cho xem vị trí không, nên dặn trước, và nói rõ gửi đi đâu. */
function FindingPlace({ onStop }: { onStop: () => void }) {
  return (
    <div class="field-listening" aria-live="polite">
      <span class="field-listening__mic field-listening__mic--opening">
        <Spinner size={44} stroke={4} color="currentColor" />
      </span>
      <p class="t-title-large field-listening__heard">Đang tìm chỗ bác đang đứng…</p>
      <p class="t-body-large">Máy có hỏi thì bác bấm {ALLOW} nhé.</p>
      <p class="t-body-large field-sheet__muted">
        Vị trí chỉ gửi tới bản đồ OpenStreetMap để hỏi tên phường, xã. Nghe Kinh không lưu lại.
      </p>
      <div class="field-sheet__row">
        <button type="button" class="outlined-button pressable" onClick={onStop}>
          <span class="t-title-medium">Thôi tìm</span>
        </button>
      </div>
    </div>
  );
}

/**
 * Các nút khi chưa nói: điều đã lưu (nếu có), nút micro thật to, "Lấy chỗ bác đang đứng" (nơi cúng), "Gõ chữ", "Bỏ qua"
 * (khi hỏi lần lượt) và xoá điều đã lưu. Trình duyệt không nghe được giọng nói thì nút to là "Gõ chữ".
 */
function StepActions({
  info,
  saved,
  voiceError,
  placeError,
  guide,
  stillBlocked,
  canListen,
  skipLabel,
  onListen,
  onFindPlace,
  onType,
  onKeyboardMic,
  onSkip,
  onClear,
}: {
  info: FieldInfo;
  saved: string;
  voiceError: string | null;
  /** Lời báo vì sao chưa tìm được chỗ bác đang đứng. */
  placeError: string | null;
  /** Máy chặn sẵn, không cho xem vị trí: các bước bật lại, thay cho lời báo. */
  guide: AllowPlaceGuide | null;
  /** Bác vừa bấm lại mà máy vẫn chặn. */
  stillBlocked: boolean;
  canListen: boolean;
  /** Chữ trên nút bỏ qua điều này; null thì không có nút đó. */
  skipLabel: string | null;
  onListen: () => void;
  /** Tìm chỗ bác đang đứng; null thì không có nút đó. */
  onFindPlace: (() => void) | null;
  onType: () => void;
  /** Nói bằng micro của bàn phím; null thì không có nút đó. */
  onKeyboardMic: (() => void) | null;
  onSkip: () => void;
  onClear: () => void;
}) {
  return (
    <>
      {saved && (
        <div class="field-sheet__saved">
          <p class="t-body-large field-sheet__muted">Đã lưu:</p>
          <p class="t-title-large field-sheet__saved-value">{saved}</p>
        </div>
      )}
      {(voiceError ?? placeError) && <p class="t-body-large field-sheet__error">{voiceError ?? placeError}</p>}
      {guide && <BlockedPlace guide={guide} again={stillBlocked} />}
      {/* Nút thật to, cả bề ngang: người cao tuổi nói dễ hơn gõ chữ. */}
      <button
        type="button"
        class="filled-button pressable field-sheet__big"
        onClick={canListen ? onListen : onType}
      >
        <Icon name={canListen ? 'mic' : 'keyboard'} size={32} />
        <span class="t-title-large">
          {canListen ? (voiceError ? 'Nói lại' : `Bấm rồi nói ${info.spokenName}`) : `Gõ ${info.spokenName}`}
        </span>
      </button>
      {onKeyboardMic && <KeyboardMicButton onClick={onKeyboardMic} />}
      {onFindPlace && (
        <button type="button" class="outlined-button pressable field-sheet__wide" onClick={onFindPlace}>
          <Icon name="myLocation" />
          <span class="t-title-medium">Lấy chỗ bác đang đứng</span>
        </button>
      )}
      <div class="field-sheet__row">
        {canListen && (
          <button type="button" class="outlined-button pressable" onClick={onType}>
            <Icon name="keyboard" />
            <span class="t-title-medium">Gõ chữ</span>
          </button>
        )}
        {skipLabel && (
          <button type="button" class="outlined-button pressable" onClick={onSkip}>
            <span class="t-title-medium">{skipLabel}</span>
          </button>
        )}
      </div>
      {saved && (
        <button type="button" class="text-button pressable field-sheet__wide field-sheet__clear" onClick={onClear}>
          <span class="t-title-medium">Xoá {info.spokenName} đã lưu</span>
        </button>
      )}
    </>
  );
}

/**
 * Máy chặn, chưa cho xem vị trí: vì sao, và các bước bật lại. Trang mở từ biểu tượng trên iPhone thì mời mở bài này
 * bằng Safari trước, chạm một cái là xong; các bước gấp lại ở dưới, bật một lần thì từ đó bấm ngay ở đây cũng được.
 */
function BlockedPlace({ guide, again }: { guide: AllowPlaceGuide; again: boolean }) {
  const why = again ? <strong class="field-sheet__again">{guide.again}</strong> : guide.intro;
  if (!canLeaveForSafari) {
    return (
      <div class="field-sheet__guide">
        <p class="t-body-large">{why} Bác bật lại như sau:</p>
        <InstallSteps steps={guide.steps} />
      </div>
    );
  }
  return (
    <div class="field-sheet__guide">
      <p class="t-body-large">{why} Bác mở bài này bằng Safari, rồi bấm “Lấy chỗ bác đang đứng” ở đó.</p>
      <LeaveForSafari />
      <details class="field-sheet__how">
        <summary class="field-sheet__how-title pressable">
          <Icon name="settings" />
          <span class="t-title-medium">Cách bật để bấm ở đây cũng được</span>
          <Icon name="keyboardArrowDown" class="field-sheet__how-arrow" />
        </summary>
        <InstallSteps steps={guide.steps} />
      </details>
    </div>
  );
}

/** Nút mở bài này bằng Safari: một đường dẫn thật, trình duyệt tự đi. Safari chưa mở ra thì báo ngay dưới nút. */
function LeaveForSafari() {
  const [stuck, setStuck] = useState(false);
  return (
    <>
      <a
        class="tonal-button pressable field-sheet__wide field-sheet__safari"
        href={leaveForSafariLink()}
        onClick={() => {
          setStuck(false);
          watchLeaving(() => setStuck(true));
        }}
      >
        <Icon name="explore" />
        <span class="t-title-medium">Mở bài này bằng Safari</span>
      </a>
      {stuck && (
        <p class="t-body-large field-sheet__error" role="status">
          Safari chưa mở ra. Bác {INSTEAD} nhé.
        </p>
      )}
    </>
  );
}

/**
 * Ô chữ để gõ, hay để nói bằng micro của bàn phím iPhone ([dictating]), hay xem lại chữ máy vừa nghe được ([heard]) hay
 * tên chỗ máy vừa tìm được ([found]), kèm nút lưu to và nút nói lại.
 */
function FieldEditor({
  field,
  info,
  text,
  dictating,
  heard,
  found,
  error,
  voiceError,
  confirmLabel,
  canListen,
  onTextChange,
  onConfirm,
  onListen,
  onKeyboardMic,
}: {
  field: FieldKey;
  info: FieldInfo;
  text: string;
  dictating: boolean;
  heard: string | null;
  found: FoundPlace | null;
  /** Lời báo chưa lưu được, như năm sinh chưa nghe ra. */
  error: string | null;
  /** Lời báo khi bấm nói lại mà không nghe được. */
  voiceError: string | null;
  confirmLabel: string;
  canListen: boolean;
  onTextChange: (text: string) => void;
  onConfirm: () => void;
  onListen: () => void;
  /** Nói bằng micro của bàn phím; null thì không có nút đó. */
  onKeyboardMic: (() => void) | null;
}) {
  const input = useRef<HTMLTextAreaElement>(null);
  // Bấm "Gõ chữ" thì bàn phím hiện ngay; vừa nói xong, vừa tìm được chỗ đứng thì chỉ hiện chữ để xem lại. iPhone tự
  // kéo ô chữ lên trên bàn phím.
  useLayoutEffect(() => {
    if (heard == null && !found) input.current?.focus({ preventScroll: !onIphone() });
  }, []);
  // Bàn phím số của iPhone không có hình micro.
  const digitsOnly = field === 'BIRTH_YEAR' && !dictating;
  const rows = text.length > 56 ? 3 : text.length > 28 ? 2 : 1;
  return (
    <>
      {heard != null && (
        <p class="t-body-large field-sheet__heard">
          {/* Năm sinh chưa nghe ra: hiện nguyên lời máy nghe được, để biết vì sao. */}
          {error != null ? `Máy nghe được: “${heard}”` : `Máy nghe được ${info.spokenName}:`}
        </p>
      )}
      {found && <p class="t-body-large field-sheet__heard">Chỗ bác đang đứng là:</p>}
      {dictating && (
        <p class="t-body-large field-sheet__heard">
          Bác bấm hình micro ở góc dưới bàn phím rồi nói {info.spokenName}. Nói xong thì bấm “{confirmLabel}”.
        </p>
      )}
      <label class="field-input">
        <span class="t-label-large field-input__label">{info.title}</span>
        <textarea
          ref={input}
          class="field-input__box t-title-large"
          rows={rows}
          value={text}
          placeholder={info.example}
          inputMode={digitsOnly ? 'numeric' : 'text'}
          enterkeyhint="done"
          autoCapitalize={field === 'BIRTH_YEAR' ? 'off' : isAddress(field) ? 'sentences' : 'words'}
          autoComplete="off"
          spellcheck={false}
          onInput={(event) => onTextChange((event.currentTarget as HTMLTextAreaElement).value)}
          onKeyDown={(event) => {
            if (event.key !== 'Enter' || event.isComposing) return;
            event.preventDefault();
            onConfirm();
          }}
        />
      </label>
      {found && (
        <p class="t-body-large field-sheet__muted">
          {found.rough && 'Máy chỉ biết gần đúng, bác xem lại tên phường, xã giúp nhé. '}
          Bác gõ thêm tên chùa, bờ sông vào cũng được. Theo bản đồ{' '}
          <a
            class="map-credit"
            href="https://www.openstreetmap.org/copyright"
            target="_blank"
            rel="noopener noreferrer"
          >
            © OpenStreetMap
          </a>
          .
        </p>
      )}
      {error && <p class="t-body-large field-sheet__error">{error}</p>}
      {voiceError && <p class="t-body-large field-sheet__error">{voiceError}</p>}
      <button
        type="button"
        class="filled-button pressable field-sheet__confirm"
        disabled={!text.trim()}
        onClick={onConfirm}
      >
        <span class="t-title-large">{confirmLabel}</span>
      </button>
      {canListen && (
        <button type="button" class="outlined-button pressable field-sheet__wide" onClick={onListen}>
          <Icon name="mic" />
          <span class="t-title-medium">{heard != null ? 'Nói lại' : found ? 'Nói nơi cúng' : 'Nói thay vì gõ'}</span>
        </button>
      )}
      {voiceError && !dictating && onKeyboardMic && <KeyboardMicButton onClick={onKeyboardMic} />}
    </>
  );
}

/**
 * Chữ trên nút lưu: "Đúng rồi, sang bước 2" khi xem lại chữ máy nghe được, tìm được ([reviewing]), "Lưu, sang bước 2"
 * khi gõ; điều cuối thì "Đúng rồi, lưu" hay "Lưu".
 */
function confirmLabel(reviewing: boolean, nextStep: number | null): string {
  if (reviewing && nextStep != null) return `Đúng rồi, sang bước ${nextStep}`;
  if (reviewing) return 'Đúng rồi, lưu';
  if (nextStep != null) return `Lưu, sang bước ${nextStep}`;
  return 'Lưu';
}

/** Nơi ở, nơi cúng: nói dài hơn tên người, và chỉ viết hoa tên riêng. */
function isAddress(field: FieldKey): boolean {
  return field === 'ADDRESS' || field === 'PLACE';
}

/** Chữ máy nghe được cho gọn: bỏ dấu câu ở cuối, khoảng trắng thừa; họ tên, nơi đến lễ viết hoa chữ đầu mỗi từ. */
function tidy(spoken: string, field: FieldKey): string {
  if (field === 'PLACE') return tidyPlace(spoken).slice(0, MAX_PRAYER_FIELD_LENGTH);
  const words = spoken
    .trim()
    .replace(/[.,!?;:]+$/u, '')
    .split(/\s+/u)
    .filter((word) => word !== '');
  const capitalize = (word: string) => word.charAt(0).toLocaleUpperCase('vi') + word.slice(1);
  const joined = field === 'ADDRESS' ? words.join(' ') : words.map(capitalize).join(' ');
  return capitalize(joined).slice(0, MAX_PRAYER_FIELD_LENGTH);
}

/** Lời báo khi không nghe được điều [field]. */
function requestFor(field: FieldKey): SpeechRequest {
  return {
    say: `nói ${FIELDS[field].spokenName}`,
    instead: 'gõ chữ',
    feature: 'Nghe giọng nói',
    pauseMs: isAddress(field) ? ADDRESS_PAUSE_MS : ANSWER_PAUSE_MS,
  };
}

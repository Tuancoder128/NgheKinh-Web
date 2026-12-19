import { useEffect, useRef, useState } from 'preact/hooks';
import { MAX_PRAYER_FIELD_LENGTH, type PrayerProfile } from '../../data/userData';
import { parseBirthYear } from '../../domain/birthYear';
import type { PrayerBlank } from '../../domain/prayerFill';
import { Sheet, SheetCloseButton } from '../components/Sheet';
import { Icon } from '../Icon';
import { listen, NO_VOICE_MESSAGE, speechDebug, speechLog, speechSupported, type SpeechWording } from '../speech';
import './PrayerFieldSheet.css';

/** Các điều về người tụng, người khấn mà người dùng nói (hay gõ) cho trang nhớ. */
export type ProfileBlank = Exclude<PrayerBlank, 'DATE' | 'WISH'>;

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

const FIELDS: Record<ProfileBlank, FieldInfo> = {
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
    note: 'Đọc ở chỗ “Ngụ tại…”, “hiện trú…”.',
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

/** Lần mở bảng: điều hỏi trước tiên, và có hỏi lần lượt các điều sau không. */
export interface FieldRequest {
  /** Đổi mỗi lần mở bảng, để bảng bắt đầu lại từ đầu. */
  readonly id: number;
  /** Các điều cần hỏi, theo thứ tự ([PERSON_FIELDS], hay chỉ nơi đến lễ). */
  readonly fields: readonly ProfileBlank[];
  readonly start: ProfileBlank;
  /** Hỏi lần lượt từ [start] tới hết, có nút "Bỏ qua"; false thì lưu xong điều [start] là đóng bảng. */
  readonly guided: boolean;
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
export function PrayerFieldSheet({
  open,
  request,
  value,
  onSave,
  onClose,
}: {
  open: boolean;
  /** Lần mở gần nhất; vẫn giữ lúc bảng đang đóng dần. */
  request: FieldRequest | null;
  /** Điều đã lưu; rỗng khi chưa có. */
  value: (field: ProfileBlank) => string;
  /** Lưu một điều (rỗng là xoá). */
  onSave: (field: ProfileBlank, value: string) => void;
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

function FieldSheetContent({
  open,
  request,
  value,
  onSave,
  onClose,
}: {
  open: boolean;
  request: FieldRequest;
  value: (field: ProfileBlank) => string;
  onSave: (field: ProfileBlank, value: string) => void;
  onClose: () => void;
}) {
  const { fields, guided } = request;
  const [current, setCurrent] = useState(request.start);
  // Chữ đang xem lại trước khi lưu (máy vừa nghe được, hay đang gõ); null khi chưa nói, chưa gõ.
  const [pending, setPending] = useState<string | null>(null);
  // Chữ máy nghe được ở điều đang hỏi; null khi đang gõ chữ.
  const [heard, setHeard] = useState<string | null>(null);
  // Lời báo chưa lưu được, như năm sinh chưa nghe ra.
  const [error, setError] = useState<string | null>(null);
  // Lời báo khi không nghe được giọng nói (chưa nghe rõ, micro chưa được phép, mất mạng…).
  const [voiceError, setVoiceError] = useState<string | null>(null);
  // Đang nghe: chữ nghe được tới lúc này; null khi không nghe.
  const [listening, setListening] = useState<string | null>(null);
  // iPhone: máy đang đọc câu hỏi, chưa mở micro.
  const [asking, setAsking] = useState(false);
  // Hỏi lần lượt đã hết: hiện "Đã ghi xong".
  const [done, setDone] = useState(false);
  const stopListening = useRef<(() => void) | null>(null);
  // Hỏi lần lượt từ đầu: hỏi hết các điều, kể cả điều đã có. Bác chạm một ô để nói lại (hay đã hỏi hết) thì chỉ hỏi
  // tiếp những điều sau còn trống. Như bản Android.
  const walkAll = useRef(guided);
  const currentYear = new Date().getFullYear();
  const index = fields.indexOf(current);
  const next = guided ? (fields[index + 1] ?? null) : null;
  const info = FIELDS[current];

  const stop = () => {
    stopListening.current?.();
    stopListening.current = null;
    setListening(null);
    setAsking(false);
  };
  // Đóng bảng hay rời trang thì thôi nghe.
  useEffect(() => {
    if (!open) stop();
  }, [open]);
  useEffect(() => () => stopListening.current?.(), []);

  const goTo = (field: ProfileBlank) => {
    stop();
    setCurrent(field);
    setPending(null);
    setHeard(null);
    setError(null);
    setVoiceError(null);
    setDone(false);
  };
  // Xong điều đang hỏi: sang điều kế, hay đóng bảng khi đã hết.
  const finishStep = () => (next ? goTo(next) : onClose());

  // Hiện chữ máy nghe được ở điều [field] để xem lại, đúng thì bấm lưu.
  const review = (field: ProfileBlank, spoken: string) => {
    setHeard(spoken.trim());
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
  const advanceFrom = (field: ProfileBlank) => {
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
  const accept = (field: ProfileBlank, spoken: string) => {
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
  const listenTo = (field: ProfileBlank) => {
    stop();
    setVoiceError(null);
    setListening('');
    stopListening.current = listen(
      {
        onAsking: () => setAsking(true),
        onListening: () => setAsking(false),
        onPartial: (text) => setListening(text),
        onFinal: (spoken) => {
          stopListening.current = null;
          setListening(null);
          setAsking(false);
          if (guided) accept(field, spoken);
          else review(field, spoken);
        },
        onError: (message) => {
          stopListening.current = null;
          setListening(null);
          setAsking(false);
          setVoiceError(message);
        },
      },
      wordingFor(field),
    );
  };

  // Nút micro: nghe bắt đầu ngay trong lúc bấm (trình duyệt điện thoại chỉ cho mở micro khi người dùng vừa chạm).
  const startListening = () => listenTo(current);
  // Chạm một ô: nói lại điều đó; nói xong chỉ hỏi tiếp những điều sau còn trống.
  const pick = (field: ProfileBlank) => {
    walkAll.current = false;
    goTo(field);
  };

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
      onSave(current, text.slice(0, MAX_PRAYER_FIELD_LENGTH));
      finishStep();
    }
  };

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
          <p class="t-body-large field-sheet__muted">{info.example}</p>
          <p class="t-body-medium field-sheet__muted">{info.note}</p>
          {/* Trình duyệt không nghe được giọng nói: chỉ gõ chữ được. */}
          {!speechSupported && <p class="t-body-large field-sheet__error">{NO_VOICE_MESSAGE}</p>}
        </>
      )}
      {!done && (
        <div class="field-sheet__actions">
          {listening != null ? (
            <Listening
              text={listening}
              asking={asking}
              spokenName={info.spokenName}
              skipLabel={!guided ? null : next ? 'Bỏ qua' : 'Xong'}
              onSkip={skipWhileListening}
              onStop={stop}
            />
          ) : pending == null ? (
            <StepActions
              info={info}
              saved={value(current)}
              voiceError={voiceError}
              canListen={speechSupported}
              skipLabel={!guided ? null : next ? 'Bỏ qua' : 'Xong'}
              onListen={startListening}
              onType={() => {
                setPending(value(current));
                setHeard(null);
                setError(null);
                setVoiceError(null);
              }}
              onSkip={finishStep}
              onClear={() => {
                onSave(current, '');
                if (!guided) onClose();
              }}
            />
          ) : (
            <FieldEditor
              key={current}
              field={current}
              info={info}
              text={pending}
              heard={heard}
              error={error}
              voiceError={voiceError}
              confirmLabel={confirmLabel(heard != null && error == null, next ? index + 2 : null)}
              canListen={speechSupported}
              onTextChange={(changed) => {
                setPending(
                  current === 'BIRTH_YEAR'
                    ? changed.replace(/\D/g, '').slice(0, BIRTH_YEAR_DIGITS)
                    : changed.replace(/[\r\n]+/g, ' ').slice(0, MAX_PRAYER_FIELD_LENGTH),
                );
                setError(null);
                setVoiceError(null);
              }}
              onConfirm={confirm}
              onListen={startListening}
            />
          )}
        </div>
      )}
      <div class="field-sheet__close">
        <SheetCloseButton onClick={onClose} />
      </div>
      {/* Mở trang với ?chandoan=giong: nhật ký nghe giọng nói, để chụp gửi khi micro không nghe. */}
      {speechDebug && <pre class="speech-log">{speechLog.value.join('\n') || 'Chưa nghe lần nào.'}</pre>}
    </div>
  );
}

/**
 * Các điều đã ghi (hỏi lần lượt): nói xong điều nào là hiện ngay ở đây, trong lúc máy hỏi điều kế. [hide] là điều đang
 * hỏi (đã có thì hiện ở chỗ "Đã lưu"), null khi đã hỏi hết.
 */
function SavedValues({
  fields,
  hide,
  value,
}: {
  fields: readonly ProfileBlank[];
  hide: ProfileBlank | null;
  value: (field: ProfileBlank) => string;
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
function StepRow({
  fields,
  current,
  done,
  onSelect,
}: {
  fields: readonly ProfileBlank[];
  current: ProfileBlank;
  done: (field: ProfileBlank) => boolean;
  onSelect: (field: ProfileBlank) => void;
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

/**
 * Đang nghe: micro nhấp nháy, chữ nghe được hiện dần; nút "Dừng nghe" để thôi, và "Bỏ qua" (hỏi lần lượt) để sang điều
 * kế. iPhone đọc câu hỏi trước khi mở micro ([asking]): hiện cái loa, nhắc bác nghe hết câu rồi hãy nói.
 */
function Listening({
  text,
  asking,
  spokenName,
  skipLabel,
  onSkip,
  onStop,
}: {
  text: string;
  asking: boolean;
  spokenName: string;
  /** Chữ trên nút bỏ qua điều này; null thì không có nút đó. */
  skipLabel: string | null;
  onSkip: () => void;
  onStop: () => void;
}) {
  return (
    <div class="field-listening" aria-live="polite">
      <span class={asking ? 'field-listening__mic field-listening__mic--asking' : 'field-listening__mic'}>
        <Icon name={asking ? 'volumeUp' : 'mic'} size={44} />
      </span>
      <p class="t-title-large field-listening__heard">
        {text || (asking ? 'Máy đang hỏi… bác nghe hết câu rồi nói' : `Đang nghe… bác nói ${spokenName} đi ạ`)}
      </p>
      <div class="field-sheet__row">
        {skipLabel && (
          <button type="button" class="outlined-button pressable" onClick={onSkip}>
            <span class="t-title-medium">{skipLabel}</span>
          </button>
        )}
        <button type="button" class="outlined-button pressable" onClick={onStop}>
          <span class="t-title-medium">Dừng nghe</span>
        </button>
      </div>
    </div>
  );
}

/**
 * Các nút khi chưa nói: điều đã lưu (nếu có), nút micro thật to, "Gõ chữ", "Bỏ qua" (khi hỏi lần lượt) và xoá điều đã
 * lưu. Trình duyệt không nghe được giọng nói thì nút to là "Gõ chữ".
 */
function StepActions({
  info,
  saved,
  voiceError,
  canListen,
  skipLabel,
  onListen,
  onType,
  onSkip,
  onClear,
}: {
  info: FieldInfo;
  saved: string;
  voiceError: string | null;
  canListen: boolean;
  /** Chữ trên nút bỏ qua điều này; null thì không có nút đó. */
  skipLabel: string | null;
  onListen: () => void;
  onType: () => void;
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
      {voiceError && <p class="t-body-large field-sheet__error">{voiceError}</p>}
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

/** Ô chữ để gõ, hay xem lại chữ máy vừa nghe được ([heard]), kèm nút lưu to và nút nói lại. */
function FieldEditor({
  field,
  info,
  text,
  heard,
  error,
  voiceError,
  confirmLabel,
  canListen,
  onTextChange,
  onConfirm,
  onListen,
}: {
  field: ProfileBlank;
  info: FieldInfo;
  text: string;
  heard: string | null;
  /** Lời báo chưa lưu được, như năm sinh chưa nghe ra. */
  error: string | null;
  /** Lời báo khi bấm nói lại mà không nghe được. */
  voiceError: string | null;
  confirmLabel: string;
  canListen: boolean;
  onTextChange: (text: string) => void;
  onConfirm: () => void;
  onListen: () => void;
}) {
  const input = useRef<HTMLTextAreaElement>(null);
  // Bấm "Gõ chữ" thì bàn phím hiện ngay; vừa nói xong thì chỉ hiện chữ để xem lại.
  useEffect(() => {
    if (heard == null) input.current?.focus({ preventScroll: true });
  }, []);
  const rows = text.length > 56 ? 3 : text.length > 28 ? 2 : 1;
  return (
    <>
      {heard != null && (
        <p class="t-body-large field-sheet__heard">
          {/* Năm sinh chưa nghe ra: hiện nguyên lời máy nghe được, để biết vì sao. */}
          {error != null ? `Máy nghe được: “${heard}”` : `Máy nghe được ${info.spokenName}:`}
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
          inputMode={field === 'BIRTH_YEAR' ? 'numeric' : 'text'}
          enterkeyhint="done"
          autoCapitalize={field === 'BIRTH_YEAR' ? 'off' : field === 'ADDRESS' ? 'sentences' : 'words'}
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
          <span class="t-title-medium">{heard != null ? 'Nói lại' : 'Nói thay vì gõ'}</span>
        </button>
      )}
    </>
  );
}

/**
 * Chữ trên nút lưu: "Đúng rồi, sang bước 2" khi xem lại chữ máy nghe được, "Lưu, sang bước 2" khi gõ; điều cuối thì
 * "Đúng rồi, lưu" hay "Lưu".
 */
function confirmLabel(heard: boolean, nextStep: number | null): string {
  if (heard && nextStep != null) return `Đúng rồi, sang bước ${nextStep}`;
  if (heard) return 'Đúng rồi, lưu';
  if (nextStep != null) return `Lưu, sang bước ${nextStep}`;
  return 'Lưu';
}

/** Chữ máy nghe được cho gọn: bỏ dấu câu ở cuối, khoảng trắng thừa; họ tên, nơi đến lễ viết hoa chữ đầu mỗi từ. */
function tidy(spoken: string, field: ProfileBlank): string {
  const words = spoken
    .trim()
    .replace(/[.,!?;:]+$/u, '')
    .split(/\s+/u)
    .filter((word) => word !== '');
  const capitalize = (word: string) => word.charAt(0).toLocaleUpperCase('vi') + word.slice(1);
  const joined = field === 'ADDRESS' ? words.join(' ') : words.map(capitalize).join(' ');
  return capitalize(joined).slice(0, MAX_PRAYER_FIELD_LENGTH);
}

/** Lời báo khi không nghe được, và câu hỏi máy đọc to trên iPhone ("Bác nói năm sinh của bác."), theo điều đang hỏi. */
function wordingFor(field: ProfileBlank): SpeechWording {
  const info = FIELDS[field];
  return {
    say: `nói ${info.spokenName}`,
    instead: 'gõ chữ',
    feature: 'Nghe giọng nói',
    prompt: `${info.question.join('')}.`,
  };
}

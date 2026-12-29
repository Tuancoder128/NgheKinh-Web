import type { ComponentChildren } from 'preact';
import { flushSync } from 'preact/compat';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { lunarDayLabel, lunarMonthName, shortDateLabel } from '../../domain/dates';
import { today } from '../../domain/localDate';
import type { CalendarDay } from '../../domain/lunarMonth';
import { memorialNames } from '../../domain/memorialDays';
import {
  nextQuestion,
  parseSpokenMemorial,
  withSolarDay,
  withSpoken,
  type MemorialDraft,
  type MemorialQuestion,
  type SpokenMemorial,
} from '../../domain/spokenMemorial';
import { capitalized } from '../../domain/text';
import { Icon } from '../Icon';
import { closeMicrophone, onIphone, type SpeechRequest } from '../speech';
import { useListening } from '../useListening';
import { KeyboardMicButton, Listening, SpeechLog } from './Voice';
import './MemorialVoice.css';

/** Đang nói tới đâu. */
export type VoiceStage =
  /** Đang hỏi: đang nghe, hay vừa không nghe được. */
  | { readonly kind: 'ask'; readonly question: MemorialQuestion }
  /** Nghe được [spoken] mà chưa hiểu, hay ngày vừa nói chưa dùng được: [hint] là cách nói lại. */
  | { readonly kind: 'unclear'; readonly question: MemorialQuestion; readonly spoken: string; readonly hint: string }
  /** Bác nói cả năm mà không nói âm lịch hay dương lịch: hỏi lại cho chắc. */
  | { readonly kind: 'calendar'; readonly solar: CalendarDay }
  /** Đủ rồi, bác xem lại trước khi lưu. */
  | { readonly kind: 'review' };

/** Ví dụ câu trả lời, ngay dưới câu hỏi. Người mới mất thì câu đầu là [RECENT_EXAMPLE]. */
const RECENT_EXAMPLE = 'Ví dụ: “Ông nội mất ngày hai mươi tháng mười”.';
const EXAMPLES: Record<MemorialQuestion, string> = {
  all: 'Ví dụ: “Giỗ ông nội ngày mười lăm tháng ba”.',
  name: 'Ví dụ: “ông nội”, “cụ Nguyễn Văn An”.',
  date: 'Ngày âm lịch, ví dụ: “mười lăm tháng ba”.',
  day: 'Ví dụ: “mười lăm”, “mùng năm”, “ngày rằm”.',
  month: 'Ví dụ: “tháng ba”, “tháng Chạp”.',
};

/** Việc cần nói, trong lời báo khi máy không nghe được. */
const SAY: Record<MemorialQuestion, string> = {
  all: 'nói giỗ của ai, ngày nào',
  name: 'nói giỗ của ai',
  date: 'nói ngày giỗ',
  day: 'nói ngày giỗ',
  month: 'nói tháng giỗ',
};
const RECENT_SAY: Record<MemorialQuestion, string> = {
  all: 'nói cúng cho ai, mất ngày nào',
  name: 'nói cúng cho ai',
  date: 'nói ngày mất',
  day: 'nói ngày mất',
  month: 'nói tháng mất',
};

/** iPhone: bác ngưng chừng này thì coi như nói xong. Nói cả câu thì hay ngập ngừng ở giữa, nên chờ lâu hơn. */
const ANSWER_PAUSE_MS = 1_500;
const SENTENCE_PAUSE_MS = 2_200;

/**
 * Nói để ghi ngày giỗ (người dùng nhờ, 26/12/2026): nút to ở đầu bảng ghi, bác bấm một lần rồi nói một câu "Giỗ ông nội
 * ngày mười lăm tháng ba". Nói thiếu điều nào thì trang hỏi tiếp đúng điều đó, micro vẫn nghe. Đủ rồi thì hiện lại cho
 * bác xem, đúng mới lưu: nghe nhầm một ngày là năm nào cũng nhắc sai.
 *
 * Trong lúc nói, phần chọn bằng tay ẩn đi cho đỡ rối. Nói tới đâu ghi vào bảng tới đó, nên bác thôi nói lúc nào thì chọn
 * tiếp bằng tay từ chỗ ấy.
 */
export function MemorialVoice({
  open,
  draft,
  recent,
  stage,
  onStage,
  onHear,
  children,
}: {
  /** Bảng ghi đang mở; đóng lại thì thôi nghe. */
  open: boolean;
  /** Những điều đang có ở bảng ghi. */
  draft: MemorialDraft;
  /** Đang ghi người mới mất: hỏi ngày mất, không hỏi ngày giỗ. */
  recent: boolean;
  /** null là không nói, chỉ hiện nút mời nói. */
  stage: VoiceStage | null;
  onStage: (stage: VoiceStage | null) => void;
  /** Ghi vào bảng những điều vừa nghe được. */
  onHear: (draft: MemorialDraft) => void;
  /** Ngày giỗ và lần giỗ sắp tới, để bác xem lại trước khi lưu. */
  children: ComponentChildren;
}) {
  const { state, error, offerKeyboardMic, start, stop, clearError } = useListening(open);
  /** iPhone: đang nói bằng micro của bàn phím, chữ hiện ở ô gõ. */
  const [typing, setTyping] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const question = stage?.kind === 'ask' || stage?.kind === 'unclear' ? stage.question : null;

  // Nút vừa bấm biến mất thì tiêu điểm ở lại phần này, không về đầu trang.
  const view = [stage?.kind, question, state !== null, typing].join();
  const seen = useRef(view);
  useLayoutEffect(() => {
    if (seen.current !== view && document.activeElement === document.body) box.current?.focus({ preventScroll: true });
    seen.current = view;
  }, [view]);

  /** Hỏi [question] rồi nghe luôn; [from] là những điều đã có lúc hỏi. */
  const ask = (question: MemorialQuestion, from: MemorialDraft) => {
    setTyping(false);
    onStage({ kind: 'ask', question });
    start(requestFor(question, recent), (spoken) => hear(spoken, question, from, false));
  };
  // Micro của trang tắt trước, nhường cho bàn phím. Vẽ ô chữ ngay trong lúc bấm: iPhone chỉ cho mở bàn phím khi đó.
  const type = (question: MemorialQuestion) => {
    stop();
    clearError();
    closeMicrophone('nói bằng micro của bàn phím');
    flushSync(() => {
      setTyping(true);
      onStage({ kind: 'ask', question });
    });
  };
  const again = (question: MemorialQuestion) => (typing ? type(question) : ask(question, draft));

  /** Thiếu điều nào thì hỏi tiếp điều đó, đủ rồi thì cho bác xem lại. */
  const proceed = (next: MemorialDraft, byTyping: boolean) => {
    const following = nextQuestion(next);
    if (following === null) onStage({ kind: 'review' });
    else if (byTyping) type(following);
    else ask(following, next);
  };
  const hear = (spoken: string, question: MemorialQuestion, from: MemorialDraft, byTyping: boolean) => {
    const heard = parseSpokenMemorial(spoken, question, today());
    const next = withSpoken(from, heard);
    onHear(next);
    const following = nextQuestion(next);
    const hint = hintFor(heard, following !== null && sameDraft(next, from));
    if (hint !== null) {
      onStage({ kind: 'unclear', question: following ?? question, spoken: spoken.trim(), hint });
    } else if (heard.date?.kind === 'lunar' && heard.date.orSolar) {
      onStage({ kind: 'calendar', solar: heard.date.orSolar });
    } else {
      proceed(next, byTyping);
    }
  };
  /** Thôi nói, về phần chọn bằng tay; những điều đã nói vẫn còn đó. */
  const leave = () => {
    stop();
    clearError();
    setTyping(false);
    onStage(null);
  };
  const forget = () => {
    stop();
    onHear({ ...draft, undated: true });
    onStage({ kind: 'review' });
  };

  const forgetButton = (question === 'date' || question === 'day' || question === 'month') && (
    <SideButton label="Không nhớ ngày" onClick={forget} />
  );
  const keyboardMic = offerKeyboardMic && question ? () => type(question) : null;
  const example = (question: MemorialQuestion) => (recent && question === 'all' ? RECENT_EXAMPLE : EXAMPLES[question]);

  return (
    <div class={stage ? 'memorial-voice' : 'memorial-voice memorial-voice--invite'} ref={box} tabIndex={-1}>
      {stage === null && (
        <>
          <BigMicButton
            label={recent ? 'Bấm rồi nói ngày mất' : 'Bấm rồi nói ngày giỗ'}
            onClick={() => ask(firstQuestion(draft), draft)}
          />
          <p class="t-body-large field-sheet__muted">{example('all')}</p>
        </>
      )}
      {question && (
        <>
          <Question parts={questionParts(question, draft, recent)} />
          <p class="t-body-large field-sheet__muted">{example(question)}</p>
        </>
      )}
      {stage?.kind === 'unclear' && (
        <div role="alert">
          <p class="t-title-medium">Máy nghe được: “{stage.spoken}”.</p>
          <p class="t-body-large field-sheet__error">{stage.hint}</p>
        </div>
      )}
      {question &&
        (state ? (
          <Listening state={state} prompt="Đang nghe… bác nói đi ạ" onKeyboardMic={keyboardMic}>
            {forgetButton}
            <SideButton label="Dừng nghe" onClick={leave} />
          </Listening>
        ) : typing && stage?.kind === 'ask' ? (
          <KeyboardAnswer key={question} onAnswer={(text) => hear(text, question, draft, true)}>
            {forgetButton}
            <SideButton label="Chọn bằng tay" onClick={leave} />
          </KeyboardAnswer>
        ) : (
          <>
            {error && (
              <p class="t-body-large field-sheet__error" role="alert">
                {error}
              </p>
            )}
            <BigMicButton label="Nói lại" onClick={() => again(question)} />
            {keyboardMic && !typing && <KeyboardMicButton onClick={keyboardMic} />}
            <div class="field-sheet__row">
              {forgetButton}
              <SideButton label="Chọn bằng tay" onClick={leave} />
            </div>
          </>
        ))}
      {stage?.kind === 'calendar' && (
        <>
          <Question parts={[`Ngày ${shortDateLabel(stage.solar.date)} là `, 'ngày âm hay ngày dương', ' ạ?']} />
          <p class="t-body-large field-sheet__muted">Giấy tờ thường ghi ngày dương lịch.</p>
          <ChoiceButton label="Ngày âm lịch" onClick={() => proceed(draft, typing)} />
          <ChoiceButton
            label="Ngày dương lịch"
            onClick={() => {
              const next = withSolarDay(draft, stage.solar);
              onHear(next);
              proceed(next, typing);
            }}
          />
        </>
      )}
      {stage?.kind === 'review' && (
        <>
          <div role="status">
            <p class="t-body-large field-sheet__muted">Bác xem đúng chưa nhé:</p>
            <p class="t-headline-small memorial-voice__name">
              {draft.undated || recent ? draft.name : `Giỗ ${memorialNames([draft])}`}
            </p>
            {draft.picked && !draft.undated && !recent && (
              <p class="t-body-large">Ngày {shortDateLabel(draft.picked.date)} dương lịch là:</p>
            )}
          </div>
          {children}
          <button type="submit" class="filled-button pressable field-sheet__confirm">
            <span class="t-title-large">Đúng rồi, lưu</span>
          </button>
          <div class="field-sheet__row">
            <SideButton label="Nói lại" onClick={() => again('all')} />
            <SideButton label="Sửa bằng tay" onClick={leave} />
          </div>
        </>
      )}
      <SpeechLog />
    </div>
  );
}

function BigMicButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" class="filled-button pressable field-sheet__big" onClick={onClick}>
      <Icon name="mic" size={32} />
      <span class="t-title-large">{label}</span>
    </button>
  );
}

function SideButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" class="outlined-button pressable" onClick={onClick}>
      <span class="t-title-medium">{label}</span>
    </button>
  );
}

function ChoiceButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" class="outlined-button pressable field-sheet__confirm" onClick={onClick}>
      <span class="t-title-large">{label}</span>
    </button>
  );
}

/** Ô chữ để nói bằng micro của bàn phím iPhone; [children] là hàng nút ở dưới. */
function KeyboardAnswer({ onAnswer, children }: { onAnswer: (text: string) => void; children: ComponentChildren }) {
  const [text, setText] = useState('');
  const input = useRef<HTMLTextAreaElement>(null);
  // Mở bàn phím luôn. iPhone tự kéo ô chữ lên trên bàn phím.
  useLayoutEffect(() => input.current?.focus({ preventScroll: !onIphone() }), []);
  const answer = () => {
    if (text.trim()) onAnswer(text);
    else input.current?.focus();
  };
  return (
    <>
      <label class="field-input">
        <span class="t-body-large">
          Bác bấm hình micro ở góc dưới bàn phím rồi nói. Nói xong thì bấm “Xong”.
        </span>
        <textarea
          ref={input}
          class="field-input__box t-title-large"
          rows={2}
          value={text}
          enterkeyhint="done"
          autoComplete="off"
          spellcheck={false}
          onInput={(event) => setText(event.currentTarget.value.replace(/[\r\n]+/g, ' '))}
          onKeyDown={(event) => {
            if (event.key !== 'Enter' || event.isComposing) return;
            event.preventDefault();
            answer();
          }}
        />
      </label>
      <button type="button" class="filled-button pressable field-sheet__confirm" onClick={answer}>
        <span class="t-title-large">Xong</span>
      </button>
      <div class="field-sheet__row">{children}</div>
    </>
  );
}

/** Câu hỏi chia ba đoạn: trước, điều đang hỏi (chữ đậm), sau. */
type QuestionParts = readonly [string, string, string];

function Question({ parts: [before, part, after] }: { parts: QuestionParts }) {
  return (
    <p class="t-headline-small field-sheet__question" role="status">
      {before}
      <strong>{part}</strong>
      {after}
    </p>
  );
}

/** Câu hỏi nhắc lại điều đã có: "Giỗ ông nội ngày nào ạ?", để bác thấy ngay nếu máy nghe nhầm tên. */
function questionParts(question: MemorialQuestion, draft: MemorialDraft, recent: boolean): QuestionParts {
  const { day, month } = draft;
  const whose = recent ? `${draft.name} mất` : `Giỗ ${memorialNames([draft])}`;
  switch (question) {
    case 'all':
      return recent ? ['Cúng ', 'cho ai, mất ngày nào', ' ạ?'] : ['Giỗ ', 'của ai, ngày nào', ' ạ?'];
    case 'name':
      if (recent) return ['Cúng ', 'cho ai', ' ạ?'];
      return day > 0 && month > 0 && !draft.undated
        ? [`${capitalized(lunarDayLabel(day, month))} là giỗ `, 'của ai', ' ạ?']
        : ['Giỗ ', 'của ai', ' ạ?'];
    case 'date':
      return [`${whose} `, 'ngày nào', ' ạ?'];
    case 'day':
      return [`${whose} `, 'ngày mấy', ` tháng ${lunarMonthName(month)} ạ?`];
    case 'month':
      return [`${whose} ${day <= 10 ? 'mùng' : 'ngày'} ${day} `, 'tháng mấy', ' ạ?'];
  }
}

/** Bác vừa bấm nút mời nói: đã chọn sẵn điều nào bằng tay thì chỉ hỏi điều còn thiếu. */
function firstQuestion(draft: MemorialDraft): MemorialQuestion {
  if (draft.undated && !draft.name) return 'name';
  // Người chưa có ngày giỗ mà bác bấm nói: nhớ ra ngày rồi.
  return nextQuestion({ ...draft, undated: false }) ?? 'all';
}

/** Cách nói lại khi điều vừa nghe chưa dùng được; null khi đã hiểu. [nothingNew]: câu vừa nói không thêm được gì. */
function hintFor({ name, date, forgotten }: SpokenMemorial, nothingNew: boolean): string | null {
  if (date?.kind === 'needsYear') {
    return 'Ngày dương lịch thì bác nói cả năm, ví dụ: “15 tháng 3 năm 2010 dương lịch”.';
  }
  if (date?.kind === 'noSuchDay') {
    return 'Lịch không có ngày này. Ngày dương lịch thì bác nói cả năm, ví dụ: “31 tháng 3 năm 2010”.';
  }
  return nothingNew || (!name && !date && !forgotten) ? 'Máy chưa hiểu, bác nói lại như ví dụ ở trên nhé.' : null;
}

function sameDraft(a: MemorialDraft, b: MemorialDraft): boolean {
  return a.name === b.name && a.day === b.day && a.month === b.month && a.undated === b.undated;
}

function requestFor(question: MemorialQuestion, recent: boolean): SpeechRequest {
  return {
    say: (recent ? RECENT_SAY : SAY)[question],
    instead: 'chọn bằng tay',
    feature: 'Nghe giọng nói',
    pauseMs: question === 'all' ? SENTENCE_PAUSE_MS : ANSWER_PAUSE_MS,
  };
}

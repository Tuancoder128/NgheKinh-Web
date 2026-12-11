// Tiếng chuông khi chữ tự chạy theo nhịp (ChantSounds.kt, ChantSoundSynthesis.kt bên Android): tự tạo bằng tính toán,
// không dùng file ghi âm, nên không vướng bản quyền. Phát bằng Web Audio để mỗi lần thỉnh là kêu ngay, không trễ nhịp.

const SAMPLE_RATE = 44_100;

/** Độ dài tiếng chuông (giây). */
const BELL_SECONDS = 8;

/** Hai tần số của một hoạ âm chuông lệch nhau chừng này, tạo tiếng ngân lên xuống khoảng một lần mỗi giây. */
const BEAT = 0.0025;

const BELL_VOLUME = 0.9;

let samples: Float32Array | null = null;
let context: AudioContext | null = null;
let buffer: AudioBuffer | null = null;
let suspendTimer: number | undefined;

/**
 * Tiếng chuông như chuông bát (chuông gia trì): các hoạ âm không chẵn bội của chuông đồng, hoạ âm cao tắt nhanh hơn,
 * âm gốc ngân lâu. Mỗi hoạ âm gồm hai tần số rất gần nhau để tiếng chuông ngân "u… u…" như chuông thật. Thêm tiếng
 * vang như trong chánh điện.
 */
function synthesize(): Float32Array {
  const base = 392;
  // Tỉ lệ tần số so với âm gốc, độ to và thời gian tắt (giây) của từng hoạ âm.
  const partials: readonly [number, number, number][] = [
    [1, 1, 4.5],
    [2.71, 0.5, 2.6],
    [5.12, 0.25, 1.2],
    [8.35, 0.12, 0.5],
  ];
  const random = seededRandom(11);
  const length = Math.round(SAMPLE_RATE * BELL_SECONDS);
  const dry = new Float64Array(length);
  for (let i = 0; i < length; i++) {
    const t = i / SAMPLE_RATE;
    let value = 0;
    for (const [ratio, amplitude, decay] of partials) {
      const frequency = base * ratio;
      const ring = Math.sin(2 * Math.PI * frequency * t) + Math.sin(2 * Math.PI * frequency * (1 + BEAT) * t + 0.7);
      value += (amplitude * Math.exp(-t / decay) * ring) / 2;
    }
    value += 0.2 * Math.exp(-t / 0.004) * (random() * 2 - 1);
    dry[i] = value * Math.min(1, t / 0.002);
  }
  const hall = hallReverb(dry, 0.86);
  const mixed = new Float64Array(length);
  let peak = 0;
  for (let i = 0; i < length; i++) {
    const t = i / SAMPLE_RATE;
    const value = (dry[i] + 0.35 * hall[i]) * Math.max(0, Math.min(1, BELL_SECONDS - t));
    mixed[i] = value;
    peak = Math.max(peak, Math.abs(value));
  }
  // Chuẩn hoá cho tiếng to nhất bằng 0,85 mức to nhất, rồi nhân âm lượng chuông.
  const scale = (0.85 * BELL_VOLUME) / (peak || 1);
  const result = new Float32Array(length);
  for (let i = 0; i < length; i++) result[i] = mixed[i] * scale;
  return result;
}

/**
 * Tiếng vang trong một gian phòng lớn (cách làm của Schroeder): bốn vòng lặp tiếng có độ trễ khác nhau chạy song
 * song, mỗi vòng lọc bớt âm cao như tường gỗ, rồi qua hai bộ làm nhoè để tiếng vang liền, không lộp độp.
 *
 * @param feedback phần tiếng còn lại sau mỗi vòng lặp: càng gần 1 thì tiếng vang càng lâu tắt
 */
function hallReverb(input: Float64Array, feedback: number): Float64Array {
  const length = input.length;
  const combs = new Float64Array(length);
  for (const [delay, spread] of [
    [0.0297, 0],
    [0.0371, 0.02],
    [0.0411, 0.04],
    [0.0437, 0.06],
  ]) {
    const ring = new Float64Array(Math.round(delay * SAMPLE_RATE));
    let index = 0;
    let damped = 0;
    for (let i = 0; i < length; i++) {
      const out = ring[index];
      damped = out * 0.7 + damped * 0.3;
      ring[index] = input[i] + damped * (feedback - spread);
      index = (index + 1) % ring.length;
      combs[i] += out / 4;
    }
  }
  let signal = combs;
  for (const delay of [0.005, 0.0017]) {
    const source = signal;
    const ring = new Float64Array(Math.round(delay * SAMPLE_RATE));
    let index = 0;
    signal = new Float64Array(length);
    for (let i = 0; i < length; i++) {
      const buffered = ring[index];
      const out = -0.7 * source[i] + buffered;
      ring[index] = source[i] + 0.7 * out;
      index = (index + 1) % ring.length;
      signal[i] = out;
    }
  }
  return signal;
}

/** Số ngẫu nhiên từ 0 tới 1, lần nào cũng ra cùng một dãy (tiếng chuông lần nào tạo cũng như nhau). */
function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Tạo sẵn tiếng chuông lúc trang rảnh, khi mở bài đọc, để bấm "Tự chạy" là có tiếng ngay. */
export function prepareBell(): void {
  if (samples) return;
  const run = () => {
    samples ??= synthesize();
  };
  if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(run, { timeout: 3000 });
  else setTimeout(run, 300);
}

/**
 * Mở tiếng cho trang: trình duyệt chỉ cho phát tiếng sau khi người dùng bấm, nên gọi ngay trong lúc bấm "Tự chạy",
 * "Câu tiếp". Trên iPhone, xin phát như nghe nhạc để chuông vẫn kêu khi máy đang gạt im lặng.
 */
export function unlockBell(): void {
  window.clearTimeout(suspendTimer);
  try {
    const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
    if (session && session.type !== 'playback') session.type = 'playback';
  } catch {
    // Trình duyệt không cho đổi: chuông vẫn kêu khi máy không gạt im lặng.
  }
  if (!context) {
    const Context =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Context) return;
    try {
      context = new Context();
    } catch {
      return;
    }
  }
  if (context.state !== 'running') void context.resume().catch(() => {});
}

/** Một tiếng chuông, ngân khoảng tám giây; mấy tiếng liền nhau thì cùng ngân. */
export function ringBell(): void {
  const audio = context;
  if (!audio) return;
  window.clearTimeout(suspendTimer);
  if (audio.state !== 'running') void audio.resume().catch(() => {});
  if (!buffer) {
    samples ??= synthesize();
    buffer = audio.createBuffer(1, samples.length, SAMPLE_RATE);
    buffer.getChannelData(0).set(samples);
  }
  const source = audio.createBufferSource();
  source.buffer = buffer;
  source.connect(audio.destination);
  source.start();
}

/**
 * Rời màn hình đọc: chờ tiếng chuông cuối ngân hết rồi tạm ngắt tiếng của trang (đỡ tốn pin); bấm "Tự chạy" lần sau
 * thì mở lại.
 */
export function suspendBell(): void {
  window.clearTimeout(suspendTimer);
  suspendTimer = window.setTimeout(() => {
    if (context?.state === 'running') void context.suspend().catch(() => {});
  }, (BELL_SECONDS + 1) * 1000);
}

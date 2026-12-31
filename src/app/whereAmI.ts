import { mapPlace, type MapAddress, type MapPlace } from '../domain/mapPlace';
import { isIos } from './install';

// Nút "Lấy chỗ bác đang đứng" ở văn cúng: xin vị trí của máy, rồi hỏi Nominatim của OpenStreetMap chỗ đó là phường, xã
// nào. Người dùng đồng ý gửi toạ độ tới máy chủ này (31/12/2026); trang không lưu toạ độ.
//
// Nominatim là máy chủ dùng chung, chạy nhờ quyên góp, nên phải giữ đúng quy định của họ
// (https://operations.osmfoundation.org/policies/nominatim/): mọi người dùng trang cộng lại không quá một lượt hỏi mỗi
// giây; chỉ hỏi khi bác bấm, không hỏi lại chỗ vừa hỏi; ghi nguồn cạnh tên tìm được; tắt được ngay khi họ yêu cầu.

/**
 * Địa chỉ máy chủ: {"reverse": "https://…"}; null là tạm tắt. Hỏi lại mỗi lần bác bấm, và không lưu sẵn trong máy
 * (globIgnores ở vite.config.ts): sửa tệp rồi đưa lên là mọi máy theo ngay, không phải chờ bác tải bản mới.
 */
const SERVICE_FILE = './data/ban-do.json';

/** Vì sao chưa tìm được. */
export type PlaceProblem =
  /** Máy hỏi, mà bác chưa cho xem vị trí. */
  | 'refused'
  /** Máy chặn sẵn, hay không hỏi bác: phải bật trong cài đặt của máy. */
  | 'blocked'
  /** Máy không biết mình đang ở đâu. */
  | 'position'
  | 'offline'
  /** Máy chủ bản đồ đang tắt, bận hay không trả lời. */
  | 'service'
  /** Bản đồ không có tên chỗ này, như giữa biển. */
  | 'unnamed';

export class PlaceError extends Error {
  /** [detail] là lời của trình duyệt, cho nhật ký chẩn đoán. */
  constructor(
    readonly problem: PlaceProblem,
    readonly detail = '',
  ) {
    super(problem);
  }
}

export interface FoundPlace {
  /** Đọc được ngay sau chữ "tại", như "phường An Hải, Đà Nẵng". */
  readonly name: string;
  /** Máy chỉ biết vị trí gần đúng: có khi lệch sang phường bên cạnh, nhắc bác xem lại. */
  readonly rough: boolean;
}

export const canFindPlace = 'geolocation' in navigator;

const ROUGH_M = 1_000;

/**
 * Tìm tên phường, xã chỗ bác đang đứng, từ vị trí vừa xin ([askPosition]); không được thì báo [PlaceError]. Bác bấm
 * "Thôi tìm" ([signal]) thì không hỏi thêm lượt nào.
 */
export async function findPlace(position: Promise<GeolocationPosition>, signal: AbortSignal): Promise<FoundPlace> {
  try {
    const [service, { coords }] = await Promise.all([serviceAddress(), position]);
    return { name: await placeName(service, coords, signal), rough: coords.accuracy > ROUGH_M };
  } catch (error) {
    throw error instanceof PlaceError ? error : new PlaceError(navigator.onLine ? 'service' : 'offline');
  }
}

async function serviceAddress(): Promise<string> {
  const settings = (await readJson(SERVICE_FILE, 'no-store')) as { reverse?: unknown } | null;
  if (typeof settings?.reverse !== 'string') throw new PlaceError('service');
  return settings.reverse;
}

// ---- Vị trí của máy ----

/** Mở trong Zalo, Messenger có khi không ai hỏi bác, cũng không trả lời: chờ tới chừng này thì thôi. */
const ANSWER_TIMEOUT_MS = 60_000;
/** Bác đọc câu hỏi rồi mới bấm thì không nhanh tới mức này: máy tự từ chối, không hỏi. */
const TOO_QUICK_MS = 1_000;
const PERMISSION_DENIED = 1;

/** iPhone vừa từ chối một lần. Từ chối nữa thì chỉ cách bật: có khi máy không hỏi bác mà vẫn chần chừ hơn một giây. */
let refusedBefore = false;

/**
 * Xin vị trí của máy. Phải gọi ngay trong lúc bác bấm nút, không chờ gì trước đó: chờ rồi mới gọi thì Safari trên
 * iPhone không hỏi bác, mà từ chối luôn.
 */
export function askPosition(): Promise<GeolocationPosition> {
  const position = navigator.onLine ? currentPosition() : Promise.reject(new PlaceError('offline'));
  // Hỏng ngay, trước khi findPlace kịp nhận, thì cũng không thành lỗi không ai bắt.
  position.catch(() => {});
  return position;
}

async function currentPosition(): Promise<GeolocationPosition> {
  const askedAt = performance.now();
  let timer = 0;
  const unanswered = new Promise<never>((_, reject) => {
    timer = window.setTimeout(() => reject(new Error('không ai trả lời')), ANSWER_TIMEOUT_MS);
  });
  try {
    const position = await Promise.race([readPosition(true, 12_000).catch(tryRoughly), unanswered]);
    refusedBefore = false;
    return position;
  } catch (error) {
    const { code, message } = error as { code?: number; message?: string };
    const waited = performance.now() - askedAt;
    const detail = `mã ${code} "${message}" sau ${Math.round(waited)} ms${inFrame ? ', ở khung' : ''}`;
    // Có quyền thì máy trả lời đúng hạn, dù không ra chỗ. Chờ hết giờ mà không có mã nào là câu hỏi chưa tới được bác.
    const silent = code === undefined;
    if (!silent && code !== PERMISSION_DENIED) throw new PlaceError('position', detail);
    const blocked = silent || waited < TOO_QUICK_MS || refusedBefore;
    if (isIos) {
      refusedBefore = true;
      openNewFrame();
    }
    throw new PlaceError(blocked ? 'blocked' : 'refused', detail);
  } finally {
    window.clearTimeout(timer);
  }
}

/** Trong nhà, máy không bắt được vệ tinh: lấy theo Wi-Fi, trạm điện thoại, cũng đủ biết phường. */
function tryRoughly(error: GeolocationPositionError): Promise<GeolocationPosition> {
  if (error.code === PERMISSION_DENIED) throw error;
  return readPosition(false, 8_000);
}

function readPosition(enableHighAccuracy: boolean, timeout: number): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    const source = inFrame ?? navigator.geolocation;
    source.getCurrentPosition(resolve, reject, { enableHighAccuracy, timeout, maximumAge: 60_000 });
  });
}

/** Trang trống cho khung ẩn. Phải là tệp có thật: địa chỉ khác thì service worker đưa cả Nghe Kinh vào khung. */
const FRAME_PAGE = './vi-tri.html';
let frame: HTMLIFrameElement | null = null;
let inFrame: Geolocation | null = null;

/**
 * iPhone, vừa bị từ chối: mở sẵn một khung ẩn để lần bấm sau xin ở đó. Safari nhớ lời từ chối tới khi đóng trang, bác
 * bật quyền rồi bấm lại vẫn bị từ chối; khung mới thì được hỏi lại từ đầu. Chrome trên Android không nhớ như vậy.
 */
function openNewFrame(): void {
  frame?.remove();
  inFrame = null;
  const opened = document.createElement('iframe');
  opened.hidden = true;
  opened.src = FRAME_PAGE;
  opened.addEventListener('load', () => {
    inFrame = opened.contentDocument?.defaultView?.navigator.geolocation ?? null;
  });
  document.body.append(opened);
  frame = opened;
}

// ---- Tên của chỗ đó ----

/** Phường, xã có ranh giới bao quanh chỗ này. Hỏi theo con đường thì không chắc: đường giáp ranh thuộc cả hai bên. */
const WARD_ZOOM = 12;
/** Con đường gần nhất, khi chỗ này nằm ngoài mọi phường, xã, như bãi biển. */
const ROAD_ZOOM = 17;

/** Cách chỗ vừa hỏi chưa tới chừng này (tính bằng độ, khoảng 50 mét) thì dùng lại tên vừa tìm. */
const SAME_SPOT_DEG = 0.0005;
let lastFound: { lat: number; lon: number; name: string } | null = null;

async function placeName(service: string, coords: GeolocationCoordinates, signal: AbortSignal): Promise<string> {
  const { latitude: lat, longitude: lon } = coords;
  const isSame = (last: number, here: number) => Math.abs(last - here) < SAME_SPOT_DEG;
  if (lastFound && isSame(lastFound.lat, lat) && isSame(lastFound.lon, lon)) return lastFound.name;

  const lookUp = (zoom: number) => askMap(`${service}?${queryFor(lat, lon, zoom)}`, signal);
  const area = await lookUp(WARD_ZOOM);
  const place = area?.precise ? area : ((await lookUp(ROAD_ZOOM)) ?? area);
  if (!place) throw new PlaceError('unnamed');
  lastFound = { lat, lon, name: place.name };
  return place.name;
}

const queryFor = (lat: number, lon: number, zoom: number) =>
  new URLSearchParams({
    format: 'jsonv2',
    // Bốn số lẻ là khoảng 11 mét, đủ để biết phường: không gửi đi chính xác hơn mức cần.
    lat: lat.toFixed(4),
    lon: lon.toFixed(4),
    zoom: String(zoom),
    addressdetails: '1',
    'accept-language': 'vi',
  });

/** Hai lượt hỏi của một máy cách nhau hơn một giây. */
const TURN_MS = 1_100;
let nextTurnAt = 0;

/** Hỏi một lượt. Thỉnh thoảng máy chủ treo mà hỏi lại thì trả lời ngay, nên không chờ lâu, và hỏi lại một lần. */
async function askMap(url: string, signal: AbortSignal): Promise<MapPlace | null> {
  for (let attempt = 1; ; attempt++) {
    const wait = nextTurnAt - performance.now();
    if (wait > 0) await new Promise((resolve) => window.setTimeout(resolve, wait));
    if (signal.aborted) throw new Error('bác đã thôi tìm');
    nextTurnAt = performance.now() + TURN_MS;
    try {
      return mapPlace(addressIn(await readJson(url)));
    } catch (error) {
      // Máy chủ từ chối, như khi quá tải: đừng hỏi dồn.
      if (error instanceof PlaceError || attempt === 2) throw error;
    }
  }
}

function addressIn(answer: unknown): MapAddress {
  const raw = (answer as { address?: Record<string, unknown> } | null)?.address ?? {};
  const address: Record<string, string> = {};
  for (const [key, name] of Object.entries(raw)) {
    if (typeof name === 'string') address[key] = name.normalize('NFC');
  }
  return address;
}

const REPLY_TIMEOUT_MS = 7_000;

async function readJson(url: string, cache: RequestCache = 'default'): Promise<unknown> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), REPLY_TIMEOUT_MS);
  try {
    const response = await fetch(url, { cache, credentials: 'omit', signal: controller.signal });
    if (!response.ok) throw new PlaceError('service');
    return await response.json();
  } finally {
    window.clearTimeout(timer);
  }
}

import { mapPlace, type MapAddress, type MapPlace } from '../domain/mapPlace';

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
  /** Bác, hay trình duyệt, không cho xem vị trí. */
  | 'denied'
  /** Máy không biết mình đang ở đâu. */
  | 'position'
  | 'offline'
  /** Máy chủ bản đồ đang tắt, bận hay không trả lời. */
  | 'service'
  /** Bản đồ không có tên chỗ này, như giữa biển. */
  | 'unnamed';

export class PlaceError extends Error {
  constructor(readonly problem: PlaceProblem) {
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
 * Tìm tên phường, xã chỗ bác đang đứng; không được thì báo [PlaceError]. Bác bấm "Thôi tìm" ([signal]) thì không hỏi
 * thêm lượt nào.
 */
export async function findPlace(signal: AbortSignal): Promise<FoundPlace> {
  if (!navigator.onLine) throw new PlaceError('offline');
  try {
    // Máy chủ đang tắt thì khỏi xin bác cho xem vị trí.
    const service = await serviceAddress();
    const { coords } = await currentPosition();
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
const PERMISSION_DENIED = 1;

async function currentPosition(): Promise<GeolocationPosition> {
  let timer = 0;
  const unanswered = new Promise<never>((_, reject) => {
    timer = window.setTimeout(() => reject(new Error('không ai trả lời')), ANSWER_TIMEOUT_MS);
  });
  try {
    return await Promise.race([readPosition(true, 12_000).catch(tryRoughly), unanswered]);
  } catch (error) {
    throw new PlaceError((error as { code?: unknown }).code === PERMISSION_DENIED ? 'denied' : 'position');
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
    navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy, timeout, maximumAge: 60_000 });
  });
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

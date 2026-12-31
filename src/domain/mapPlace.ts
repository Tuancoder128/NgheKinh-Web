// Tên nơi bác đang đứng, lấy từ địa chỉ OpenStreetMap trả về (app/whereAmI.ts), để đọc sau chữ "tại" trong văn cúng.

/**
 * Các phần của một địa chỉ, xếp từ nhỏ tới lớn. Với Việt Nam thì tên ô không đáng tin: phường có nơi nằm ở "suburb", có
 * nơi ở "city", tỉnh Tuyên Quang nằm ở ô tên là "yes". Nên tìm theo chữ đầu của tên.
 */
export type MapAddress = Readonly<Record<string, string>>;

export interface MapPlace {
  /** Như "phường An Hải, Đà Nẵng", "xã Hương Sơn, Hà Nội", "San Jose, Hoa Kỳ". */
  readonly name: string;
  /** Đã biết phường, xã. Bãi biển, mặt nước nằm ngoài ranh giới phường nên có khi chỉ ra tên tỉnh. */
  readonly precise: boolean;
}

const WARD = /^(?:phường|xã|thị trấn|đặc khu)(?=\s)/iu;
const PROVINCE = /^(?:tỉnh|thành phố)\s+/iu;

/** Các ô ghi tên thành phố, thị trấn: có ô trước thì không dùng ô sau. */
const TOWN_KEYS = ['city', 'town', 'municipality', 'village', 'district', 'county', 'state'] as const;

/** Tên nơi để đọc trong bài; null khi địa chỉ không có tên nào dùng được. */
export function mapPlace(address: MapAddress): MapPlace | null {
  const town = TOWN_KEYS.map((key) => address[key]).find((name) => name);
  if (address.country_code !== 'vn') return placeOf([town, address.country], true);
  const names = Object.values(address);
  const ward = names.find((name) => WARD.test(name));
  const province = names.filter((name) => PROVINCE.test(name)).pop() ?? address.state ?? address.city;
  return placeOf([ward ?? town, province], ward != null);
}

/** Ghép tên nơi nhỏ rồi tới nơi lớn; hai tên trùng nhau, như chỉ biết tên tỉnh, thì ghi một lần. */
function placeOf(parts: readonly (string | undefined)[], precise: boolean): MapPlace | null {
  const names = parts.flatMap((part) => (part ? [spoken(part)] : []));
  const name = [...new Set(names)].join(', ');
  return name ? { name, precise } : null;
}

/** "Phường An Hải" thành "phường An Hải"; tỉnh, thành phố chỉ ghi tên, trừ Hồ Chí Minh, kẻo thành tên người. */
function spoken(name: string): string {
  if (/hồ chí minh$/iu.test(name)) return 'thành phố Hồ Chí Minh';
  return name.replace(PROVINCE, '').replace(WARD, (type) => type.toLocaleLowerCase('vi'));
}

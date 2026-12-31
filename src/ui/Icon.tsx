import { useId } from 'preact/hooks';
import arrowBack from '@material-design-icons/svg/round/arrow_back.svg?raw';
import arrowForward from '@material-design-icons/svg/round/arrow_forward.svg?raw';
import autoStories from '@material-design-icons/svg/round/auto_stories.svg?raw';
import calendarMonth from '@material-design-icons/svg/round/calendar_month.svg?raw';
import check from '@material-design-icons/svg/round/check.svg?raw';
import checkCircle from '@material-design-icons/svg/round/check_circle.svg?raw';
import clear from '@material-design-icons/svg/round/clear.svg?raw';
import copyright from '@material-design-icons/svg/round/copyright.svg?raw';
import close from '@material-design-icons/svg/round/close.svg?raw';
import download from '@material-design-icons/svg/round/download.svg?raw';
import downloadDone from '@material-design-icons/svg/round/download_done.svg?raw';
import favorite from '@material-design-icons/svg/round/favorite.svg?raw';
import favoriteBorder from '@material-design-icons/svg/round/favorite_border.svg?raw';
import formatListBulleted from '@material-design-icons/svg/round/format_list_bulleted.svg?raw';
import forward10 from '@material-design-icons/svg/round/forward_10.svg?raw';
import headphones from '@material-design-icons/svg/round/headphones.svg?raw';
import home from '@material-design-icons/svg/round/home.svg?raw';
import info from '@material-design-icons/svg/round/info.svg?raw';
import keyboardArrowDown from '@material-design-icons/svg/round/keyboard_arrow_down.svg?raw';
import keyboardArrowRight from '@material-design-icons/svg/round/keyboard_arrow_right.svg?raw';
import link from '@material-design-icons/svg/round/link.svg?raw';
import menuBook from '@material-design-icons/svg/round/menu_book.svg?raw';
import mic from '@material-design-icons/svg/round/mic.svg?raw';
import myLocation from '@material-design-icons/svg/round/my_location.svg?raw';
import openInNew from '@material-design-icons/svg/round/open_in_new.svg?raw';
import pause from '@material-design-icons/svg/round/pause.svg?raw';
import person from '@material-design-icons/svg/round/person.svg?raw';
import photoCamera from '@material-design-icons/svg/round/photo_camera.svg?raw';
import place from '@material-design-icons/svg/round/place.svg?raw';
import playArrow from '@material-design-icons/svg/round/play_arrow.svg?raw';
import playCircleFilled from '@material-design-icons/svg/round/play_circle_filled.svg?raw';
import radioButtonUnchecked from '@material-design-icons/svg/round/radio_button_unchecked.svg?raw';
import repeat from '@material-design-icons/svg/round/repeat.svg?raw';
import repeatOne from '@material-design-icons/svg/round/repeat_one.svg?raw';
import replay from '@material-design-icons/svg/round/replay.svg?raw';
import replay10 from '@material-design-icons/svg/round/replay_10.svg?raw';
import schedule from '@material-design-icons/svg/round/schedule.svg?raw';
import search from '@material-design-icons/svg/round/search.svg?raw';
import settingsBackupRestore from '@material-design-icons/svg/round/settings_backup_restore.svg?raw';
import share from '@material-design-icons/svg/round/share.svg?raw';
import settings from '@material-design-icons/svg/round/settings.svg?raw';
import skipNext from '@material-design-icons/svg/round/skip_next.svg?raw';
import skipPrevious from '@material-design-icons/svg/round/skip_previous.svg?raw';
import speed from '@material-design-icons/svg/round/speed.svg?raw';
import timer from '@material-design-icons/svg/round/timer.svg?raw';
import volumeUp from '@material-design-icons/svg/round/volume_up.svg?raw';
import videoLibrary from '@material-design-icons/svg/round/video_library.svg?raw';
import wifi from '@material-design-icons/svg/round/wifi.svg?raw';
import wifiOff from '@material-design-icons/svg/round/wifi_off.svg?raw';
import arrowDownward from '@material-design-icons/svg/round/arrow_downward.svg?raw';
import arrowUpward from '@material-design-icons/svg/round/arrow_upward.svg?raw';
import keyboard from '@material-design-icons/svg/round/keyboard.svg?raw';
import list from '@material-design-icons/svg/round/list.svg?raw';
import notificationsActive from '@material-design-icons/svg/round/notifications_active.svg?raw';
import notificationsNone from '@material-design-icons/svg/round/notifications_none.svg?raw';
import notificationsOff from '@material-design-icons/svg/round/notifications_off.svg?raw';
import stop from '@material-design-icons/svg/round/stop.svg?raw';
import undo from '@material-design-icons/svg/round/undo.svg?raw';
import add from '@material-design-icons/svg/round/add.svg?raw';
import addToHomeScreen from '@material-design-icons/svg/round/add_to_home_screen.svg?raw';
import iosShare from '@material-design-icons/svg/round/ios_share.svg?raw';
import moreHoriz from '@material-design-icons/svg/round/more_horiz.svg?raw';
import moreVert from '@material-design-icons/svg/round/more_vert.svg?raw';
import openInBrowser from '@material-design-icons/svg/round/open_in_browser.svg?raw';
import sms from '@material-design-icons/svg/round/sms.svg?raw';
import menu from '@material-design-icons/svg/round/menu.svg?raw';
import cloudUpload from '@material-design-icons/svg/round/cloud_upload.svg?raw';
import infoOutlined from '@material-design-icons/svg/outlined/info.svg?raw';
import notes from '@material-design-icons/svg/round/notes.svg?raw';
import addBox from '@material-design-icons/svg/outlined/add_box.svg?raw';
import expandCircleDown from '@material-design-icons/svg/outlined/expand_circle_down.svg?raw';
import explore from '@material-design-icons/svg/outlined/explore.svg?raw';
import dharmaWheel from '../assets/vectors/dharma-wheel.svg?raw';
import incense from '../assets/vectors/incense.svg?raw';
import lotus from '../assets/vectors/lotus.svg?raw';
import lovingHeart from '../assets/vectors/loving-heart.svg?raw';
import monkStaff from '../assets/vectors/monk-staff.svg?raw';
import pagoda from '../assets/vectors/pagoda.svg?raw';
import prayerBeads from '../assets/vectors/prayer-beads.svg?raw';
import prayingHands from '../assets/vectors/praying-hands.svg?raw';
import rose from '../assets/vectors/rose.svg?raw';
import sutra from '../assets/vectors/sutra.svg?raw';
import threeRealms from '../assets/vectors/three-realms.svg?raw';
import trash from '../assets/vectors/trash.svg?raw';
import woodenFish from '../assets/vectors/wooden-fish.svg?raw';
import boDe from '../assets/vectors/bo-de.svg?raw';
import './Icon.css';

/** Phần bên trong thẻ <svg> của file icon (các đường vẽ), để tô bằng màu chữ (currentColor). */
const inner = (svg: string) => svg.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');

const MATERIAL = {
  add,
  addBox,
  addToHomeScreen,
  arrowBack,
  arrowDownward,
  arrowForward,
  arrowUpward,
  autoStories,
  calendarMonth,
  check,
  checkCircle,
  clear,
  close,
  cloudUpload,
  copyright,
  download,
  downloadDone,
  expandCircleDown,
  explore,
  favorite,
  favoriteBorder,
  formatListBulleted,
  forward10,
  headphones,
  home,
  info,
  infoOutlined,
  iosShare,
  keyboard,
  keyboardArrowDown,
  keyboardArrowRight,
  link,
  list,
  menu,
  menuBook,
  mic,
  moreHoriz,
  moreVert,
  myLocation,
  notes,
  notificationsActive,
  notificationsNone,
  notificationsOff,
  openInBrowser,
  openInNew,
  pause,
  person,
  photoCamera,
  place,
  playArrow,
  playCircleFilled,
  radioButtonUnchecked,
  repeat,
  repeatOne,
  replay,
  replay10,
  schedule,
  search,
  settings,
  settingsBackupRestore,
  share,
  skipNext,
  skipPrevious,
  sms,
  speed,
  stop,
  timer,
  undo,
  videoLibrary,
  volumeUp,
  wifi,
  wifiOff,
};

export type IconName = keyof typeof MATERIAL;

const MATERIAL_PATHS = Object.fromEntries(
  Object.entries(MATERIAL).map(([name, svg]) => [name, inner(svg)]),
) as Record<IconName, string>;

interface IconProps {
  name: IconName;
  /** Cạnh icon (px). */
  size?: number;
  class?: string;
  /** Có thì đọc cho người dùng trình đọc màn hình; không thì icon chỉ để trang trí. */
  label?: string;
}

/** Icon Material bo tròn (như Icons.Rounded bên Android), tô bằng màu chữ. */
export function Icon({ name, size = 24, class: className, label }: IconProps) {
  return (
    <svg
      class={className ? `icon ${className}` : 'icon'}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : 'true'}
      focusable="false"
      dangerouslySetInnerHTML={{ __html: MATERIAL_PATHS[name] }}
    />
  );
}

const TRASH_PATHS = inner(trash);

/**
 * Thùng rác đỏ ở các nút xoá (hình người dùng đưa, 25/12/2026): giữ màu của hình, không tô bằng màu chữ như Icon. Mỗi
 * hình một mã gradient: trùng mã thì hình nào cũng lấy gradient của hình đầu tiên, hình đó bị ẩn là các hình kia mất
 * màu.
 */
export function TrashIcon({ size }: { size: number }) {
  const id = useId();
  return (
    <svg
      class="icon"
      width={size}
      height={size}
      viewBox="0 0 128 128"
      aria-hidden="true"
      focusable="false"
      dangerouslySetInnerHTML={{ __html: TRASH_PATHS.replaceAll('redbin', id) }}
    />
  );
}

/**
 * Icon chủ đề, cùng bộ key với "icon" trong danh mục (xem categoryIconRes bên Android); chuỗi hạt chỉ có ở bản web (màn
 * niệm Phật).
 */
const TOPIC_PATHS: Record<string, string> = {
  'prayer-beads': inner(prayerBeads),
  'praying-hands': inner(prayingHands),
  incense: inner(incense),
  'loving-heart': inner(lovingHeart),
  rose: inner(rose),
  'monk-staff': inner(monkStaff),
  'wooden-fish': inner(woodenFish),
  lotus: inner(lotus),
  sutra: inner(sutra),
  'dharma-wheel': inner(dharmaWheel),
  pagoda: inner(pagoda),
  'three-realms': inner(threeRealms),
};

/** Lá Bồ-đề vẽ bằng đường (ảnh bìa trên màn hình khoá, lá mờ trang trí ở màn đang phát). */
export const BO_DE_PATHS = inner(boDe);

interface TopicIconProps {
  /** Key icon chủ đề; không có hay key lạ thì là lá Bồ-đề có vân. */
  iconKey: string | null | undefined;
  size: number;
  class?: string;
  style?: Record<string, string | number>;
}

/** Icon của chủ đề hay bài văn khấn, tô một màu (màu chữ). */
export function TopicIcon({ iconKey, size, class: className, style }: TopicIconProps) {
  const paths = iconKey ? TOPIC_PATHS[iconKey] : undefined;
  if (!paths) return <BodhiLeaf size={size} class={className} style={style} />;
  return (
    <svg
      class={className ? `icon ${className}` : 'icon'}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      style={style}
      aria-hidden="true"
      focusable="false"
      dangerouslySetInnerHTML={{ __html: paths }}
    />
  );
}

interface BodhiLeafProps {
  /** Cạnh ô vuông chứa lá (px); lá cao hết ô, rộng theo tỉ lệ của lá. */
  size: number;
  class?: string;
  style?: Record<string, string | number>;
}

/**
 * Lá Bồ-đề có vân (ảnh ic_la_bo_de bên Android) làm mặt nạ một màu, tô bằng màu chữ. Dùng bản thu nhỏ gần cỡ cần vẽ
 * nhất, để gân lá không nhoè thành chấm khi thu nhỏ quá nhiều.
 */
export function BodhiLeaf({ size, class: className, style }: BodhiLeafProps) {
  return (
    <span
      class={className ? `bodhi-leaf ${className}` : 'bodhi-leaf'}
      style={{ width: `${size}px`, height: `${size}px`, ...leafMaskStyle(size), ...style }}
      aria-hidden="true"
    />
  );
}

/**
 * Mặt nạ lá Bồ-đề cho ô cao [size] px. Đặt thẳng trên thẻ (không qua file CSS) để đường dẫn ảnh tính từ trang, đúng
 * cả khi trang nằm ở thư mục con.
 */
export function leafMaskStyle(size: number): Record<string, string> {
  const image = size * (window.devicePixelRatio || 1) <= 100 ? 'la-bo-de-mask-96.webp' : 'la-bo-de-mask-384.webp';
  const url = `url('./images/${image}')`;
  return { maskImage: url, WebkitMaskImage: url };
}

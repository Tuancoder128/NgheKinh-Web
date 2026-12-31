/**
 * Thời gian ước tính, nói tròn cho dễ nghe: "khoảng 7 phút", "khoảng 25 phút", "khoảng 1 giờ 40 phút",
 * "khoảng 17 giờ". Dưới 10 phút tính từng phút, dưới 1 giờ tròn 5 phút, dưới 10 giờ tròn 10 phút, từ 10 giờ
 * trở lên chỉ tính giờ. Số luôn đi cùng chữ sau nó, không ngắt làm hai hàng.
 */
export function approxDurationLabel(minutes: number): string {
  if (minutes < 1) return 'dưới 1\u00a0phút';
  if (minutes < 10) return `khoảng ${Math.round(minutes)}\u00a0phút`;
  if (minutes < 57.5) return `khoảng ${Math.round(minutes / 5) * 5}\u00a0phút`;
  if (minutes >= 9.5 * 60) return `khoảng ${Math.round(minutes / 60)}\u00a0giờ`;
  const rounded = Math.round(minutes / 10) * 10;
  const hours = Math.floor(rounded / 60);
  const rest = rounded % 60;
  return rest === 0 ? `khoảng ${hours}\u00a0giờ` : `khoảng ${hours}\u00a0giờ ${rest}\u00a0phút`;
}

/** Thời gian đã tụng: "40 phút", "6 giờ 40 phút", "2 giờ"; chưa tới một phút là "dưới 1 phút". */
export function practiceDurationLabel(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  if (minutes < 1) return 'dưới 1 phút';
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} phút`;
  if (rest === 0) return `${hours} giờ`;
  return `${hours} giờ ${rest} phút`;
}

/** Tải một tệp do trang tạo ra về máy (thường vào mục Tải xuống), như tệp sao lưu, tệp lịch nhắc tụng kinh. */
export function saveFile(name: string, content: string, type: string): void {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  // Để trình duyệt kịp đọc tệp rồi mới bỏ.
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

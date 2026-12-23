-- Mỗi máy đã bật nhắc tụng kinh là một dòng. Không có tên, bài tụng hay gì khác của bác: chỉ có địa chỉ nhận thông báo
-- do trình duyệt cấp, giờ nhắc và múi giờ. Chạy lại tệp này không mất gì.
CREATE TABLE IF NOT EXISTS reminders (
  endpoint TEXT PRIMARY KEY,
  daily INTEGER NOT NULL,
  special_days INTEGER NOT NULL,
  -- Giờ nhắc: phút trong ngày theo giờ của máy (19:00 là 1140).
  minute INTEGER NOT NULL,
  time_zone TEXT NOT NULL,
  -- Lần nhắc kế tiếp, và lần gửi thử gần nhất: số phút tính từ 1970 (giờ quốc tế).
  next_at INTEGER,
  tries INTEGER NOT NULL DEFAULT 0,
  tested_at INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS reminders_next_at ON reminders (next_at);

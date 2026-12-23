// Máy chủ nhắc tụng kinh (push-server/). Lệnh cài máy chủ (npm run setup trong push-server/) tự ghi hai dòng dưới; cả hai
// đều công khai được. Để trống thì trang chỉ nhắc bằng lịch của điện thoại, như trước khi có máy chủ.

/** Địa chỉ máy chủ, không có dấu / ở cuối. */
export const PUSH_SERVER: string = 'https://nghe-kinh-nhac-tung.nghe-kinh-nhac-tung.workers.dev';

/** Khoá công khai VAPID của máy chủ: trình duyệt chỉ nhận thông báo ký bằng khoá riêng đi cặp với khoá này. */
export const PUSH_KEY: string = 'BMK4WX7c0bPuFErTHU_mhXfSmEd3YxWb6VKoQqLZ5LwPY4U3GegIZksbvqmbHAc-N4QySEWlWUTZ2U4QFCUdg3w';

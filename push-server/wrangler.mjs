// Chạy wrangler (công cụ dòng lệnh của Cloudflare) mà mọi thứ nó ghi ra, kể cả phiên đăng nhập, đều nằm trong
// push-server/.cloudflare (không vào git), không đụng tới cấu hình chung của máy.
import { spawn } from 'node:child_process';
import path from 'node:path';

const root = import.meta.dirname;

const env = {
  ...process.env,
  XDG_CONFIG_HOME: path.join(root, '.cloudflare'),
  WRANGLER_SEND_METRICS: 'false',
  WRANGLER_HIDE_BANNER: 'true',
};

/**
 * Chạy một lệnh wrangler, trả về mã kết thúc và chữ lệnh in ra. [show]: lệnh hiện thẳng ra cửa sổ, bác gõ trả lời được,
 * và không trả về chữ. [input]: gửi vào lệnh thay cho gõ tay (khoá riêng không nằm trên dòng lệnh, không ghi ra tệp).
 */
export function wrangler(args, { show = false, input = '', extraEnv = {} } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [path.join(root, 'node_modules/wrangler/bin/wrangler.js'), ...args], {
      cwd: root,
      env: { ...env, ...extraEnv },
      stdio: show ? 'inherit' : 'pipe',
    });
    let out = '';
    let err = '';
    child.stdout?.setEncoding('utf8').on('data', (text) => (out += text));
    child.stderr?.setEncoding('utf8').on('data', (text) => (err += text));
    child.stdin?.end(input);
    child.on('error', reject);
    child.on('close', (code) => resolve({ code: code ?? 1, out, err }));
  });
}

if (process.argv[1] === import.meta.filename) {
  process.exitCode = (await wrangler(process.argv.slice(2), { show: true })).code;
}

// Cài máy chủ nhắc tụng kinh lên Cloudflare (gói miễn phí). Chạy: npm run setup. Cần một tài khoản Cloudflare đã xác
// nhận email. Chạy lại lúc nào cũng được: bước nào xong rồi thì bỏ qua, máy chủ thì đưa bản mới nhất lên.
//
// Các bước: đăng nhập (trình duyệt mở ra, bấm cho phép) → tạo kho dữ liệu → đưa máy chủ lên → tạo khoá ký thông báo →
// ghi địa chỉ máy chủ và khoá công khai vào src/app/pushConfig.ts của trang.
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { webcrypto } from 'node:crypto';
import { setTimeout as wait } from 'node:timers/promises';
import { wrangler } from './wrangler.mjs';

const root = import.meta.dirname;
const NAME = 'nghe-kinh-nhac-tung';
const SECRET = 'VAPID_PRIVATE_KEY';
const configFile = path.join(root, 'wrangler.jsonc');
const pageConfigFile = path.join(root, '../src/app/pushConfig.ts');

/** Chỉ xin đúng những quyền cần: xem tài khoản, đưa máy chủ lên, xem nhật ký, kho dữ liệu. */
const SCOPES = ['account:read', 'user:read', 'workers:write', 'workers_scripts:write', 'workers_tail:read', 'd1:write'];

const say = (text) => console.log(`\n▶ ${text}`);

class SetupError extends Error {}

/** Chạy một lệnh, hỏng thì dừng cả việc cài và in ra lời của Cloudflare. */
async function run(what, args, options) {
  const result = await wrangler(args, options);
  if (result.code !== 0) throw new SetupError(`${what} chưa được.\n${(result.err + result.out).trim()}`);
  return result.out;
}

/** Thay phần khớp [pattern] trong tệp; giữ nguyên phần còn lại. */
function replaceIn(file, pattern, text) {
  const before = readFileSync(file, 'utf8');
  if (!pattern.test(before)) throw new SetupError(`Không tìm thấy chỗ cần ghi trong ${file}.`);
  writeFileSync(file, before.replace(pattern, () => text));
}

async function signIn() {
  if ((await wrangler(['whoami', '--json'])).code === 0) return;
  say(
    'Đăng nhập Cloudflare. Trình duyệt sẽ mở một trang có sẵn mã, bạn có 5 phút:\n' +
      '  - đăng nhập (nếu được hỏi), xem mã trên trang có giống mã hiện ở dưới không, rồi bấm cho phép (Allow);\n' +
      '  - muốn dùng trình duyệt khác thì mở đường dẫn ở dưới trong trình duyệt đó rồi gõ mã.\n',
  );
  // Đăng nhập bằng mã (--device), không theo cách thường: cách thường phải làm trọn trong đúng tab vừa mở, đăng nhập giữa
  // chừng hay đổi trình duyệt là lỗi "No CSRF value available in the session cookie".
  await run('Đăng nhập', ['login', '--device', '--scopes', ...SCOPES], { show: true });
}

async function findDatabase() {
  const list = JSON.parse(await run('Xem kho dữ liệu', ['d1', 'list', '--json']));
  return list.find((database) => database.name === NAME)?.uuid;
}

async function prepareDatabase() {
  let id = await findDatabase();
  if (!id) {
    say('Tạo kho dữ liệu.');
    await run('Tạo kho dữ liệu', ['d1', 'create', NAME, '--location', 'apac']);
    id = await findDatabase();
    if (!id) throw new SetupError('Đã tạo kho dữ liệu mà không thấy mã của nó. Bạn chạy lại lệnh này nhé.');
  }
  replaceIn(configFile, /"database_id": "[^"]*"/, `"database_id": "${id}"`);
  await run('Chuẩn bị kho dữ liệu', ['d1', 'execute', NAME, '--remote', '--yes', '--file', 'schema.sql']);
}

/** Đưa máy chủ lên, trả về địa chỉ của nó. */
async function deploy() {
  say(
    'Đưa máy chủ lên. Lần đầu, máy có thể hỏi bằng tiếng Anh:\n' +
      '  - "register a workers.dev subdomain now?"  → gõ y rồi Enter\n' +
      '  - "What would you like your workers.dev subdomain to be?"  → gõ một tên không dấu, như nghekinh, rồi Enter\n' +
      '    (báo unavailable là tên đã có người dùng: gõ tên khác, như nghekinh-tuan)\n' +
      '  - "Ok to proceed?"  → gõ y rồi Enter\n',
  );
  const report = path.join(root, '.cloudflare/deploy.ndjson');
  rmSync(report, { force: true });
  await run('Đưa máy chủ lên', ['deploy'], { show: true, extraEnv: { WRANGLER_OUTPUT_FILE_PATH: report } });
  const entries = existsSync(report)
    ? readFileSync(report, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line))
    : [];
  const targets = entries.findLast((entry) => entry.type === 'deploy')?.targets ?? [];
  const url = targets.find((target) => target.startsWith('https://') && target.includes('.workers.dev'));
  if (!url) throw new SetupError('Đã đưa máy chủ lên mà không thấy địa chỉ của nó. Bạn chạy lại lệnh này nhé.');
  return url.replace(/\/$/, '');
}

/** Tạo khoá ký thông báo nếu chưa có. Khoá riêng đi thẳng vào mục bí mật của Cloudflare, không in ra, không ghi ra tệp. */
async function prepareKey() {
  const secrets = JSON.parse(await run('Xem khoá', ['secret', 'list', '--format', 'json']));
  if (secrets.some((secret) => secret.name === SECRET)) return null;
  say('Tạo khoá ký thông báo.');
  const pair = await webcrypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const { kty, crv, x, y, d } = await webcrypto.subtle.exportKey('jwk', pair.privateKey);
  await run('Lưu khoá', ['secret', 'put', SECRET], { input: JSON.stringify({ kty, crv, x, y, d }) });
  return Buffer.from(await webcrypto.subtle.exportKey('raw', pair.publicKey)).toString('base64url');
}

/** Hỏi máy chủ khoá công khai, cũng là để biết máy chủ đã chạy. Địa chỉ mới phải chờ Cloudflare cấp chứng chỉ mấy phút. */
async function askPublicKey(url) {
  for (const deadline = Date.now() + 15 * 60_000; Date.now() < deadline; await wait(5000)) {
    const key = await fetch(`${url}/khoa`, { signal: AbortSignal.timeout(10_000) }).then(
      (response) => (response.ok ? response.text() : ''),
      () => '',
    );
    if (/^[\w-]{87}$/.test(key)) return key;
  }
  return null;
}

try {
  await signIn();
  await prepareDatabase();
  const url = await deploy();
  const newKey = await prepareKey();
  say('Chờ máy chủ chạy (lần đầu có khi hơn mười phút).');
  const key = await askPublicKey(url);
  if (!key || (newKey && key !== newKey)) {
    throw new SetupError(`Máy chủ đã lên nhưng chưa mở được ${url}. Bạn chờ ít phút rồi chạy lại lệnh này nhé.`);
  }
  replaceIn(pageConfigFile, /PUSH_SERVER: string = '[^']*'/, `PUSH_SERVER: string = '${url}'`);
  replaceIn(pageConfigFile, /PUSH_KEY: string = '[^']*'/, `PUSH_KEY: string = '${key}'`);
  say(`Xong. Máy chủ nhắc tụng: ${url}\n  Bạn quay lại Claude, nhắn: xong rồi.\n`);
} catch (error) {
  console.error(`\n✖ ${error instanceof SetupError ? error.message : error.stack}`);
  console.error('\nBạn chép phần chữ này gửi lại cho Claude để xem giúp.\n');
  process.exitCode = 1;
}

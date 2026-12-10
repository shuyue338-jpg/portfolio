import { access, mkdir, readFile, readdir, rename, unlink, writeFile } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import { createInterface } from 'node:readline';
import { resolve } from 'node:path';
import { FILES } from '../src/file-catalog.js';
import { packageFile, createManifest, decryptFile } from '../src/file-crypto.js';
import { parseNetdiskLink } from '../src/netdisk.js';

async function prompt() {
  if (!process.stdin.isTTY) throw new Error('请在终端运行，或使用 --generate / --password-file <本地密码文件>。');
  process.stdout.write('请输入新下载密码（12–128 个字符，不会显示）：');
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  rl._writeToOutput = () => {};
  return new Promise(resolve => rl.question('', value => { rl.close(); process.stdout.write('\n'); resolve(value); }));
}
const args = process.argv.slice(2);
let password;
if (args.includes('--generate')) {
  password = randomBytes(24).toString('base64url');
} else if (args.includes('--password-file')) {
  password = (await readFile(args[args.indexOf('--password-file') + 1], 'utf8')).replace(/\r?\n$/, '');
} else password = await prompt();
const packages = [];
for (const [id, file] of Object.entries(FILES)) {
  const path = resolve('private/files', file.key);
  try { await access(path); } catch { if (id !== 'peopleos-source') throw new Error(`缺少原文件：private/files/${file.key}`); continue; }
  const original = await readFile(path);
  if (file.kind === 'netdisk') parseNetdiskLink(original);
  const item = await packageFile(original, password, id);
  const verified = await decryptFile(item.bytes, password, id);
  if (!Buffer.from(verified.bytes).equals(original)) throw new Error('加密校验失败。');
  packages.push(item);
}
await mkdir('public/encrypted', { recursive: true });
for (const item of packages) await writeFile(resolve('public', item.path), item.bytes);
await writeFile('public/data/downloads.json.tmp', JSON.stringify(createManifest(packages), null, 2) + '\n');
await rename('public/data/downloads.json.tmp', 'public/data/downloads.json');
const keep = new Set(packages.map(item => item.path.split('/').pop()));
for (const name of await readdir('public/encrypted')) if (/^(resume|peopleos-pitch|peopleos-source)-[a-f0-9]{16}\.pfe$/.test(name) && !keep.has(name)) await unlink(resolve('public/encrypted', name));
await mkdir('private', { recursive: true });
await writeFile('private/download-password.txt', password + '\n', { mode: 0o600 });
console.log(`Encrypted and verified ${packages.length} original files. Password was not printed or published. Read private/download-password.txt locally.`);

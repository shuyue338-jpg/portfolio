import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { pbkdf2Sync, createDecipheriv } from 'node:crypto';
import { encryptFile, decryptFile, readEnvelope, packageFile, createManifest, ITERATIONS } from '../src/file-crypto.js';
import { publicationFiles, publicationZip, savePublication } from '../src/publish-package.js';
import { parseNetdiskLink } from '../src/netdisk.js';
const password = 'a-strong-test-password-2026';
const original = new TextEncoder().encode('%PDF-1.7\nprivate test resume contents\n');

test('AES-GCM round trip recovers exact bytes and binds filename and content type', async () => {
  const encrypted = await encryptFile(original, password, 'resume');
  assert.notDeepEqual(encrypted, original);
  const result = await decryptFile(encrypted, password, 'resume');
  assert.deepEqual(result.bytes, original);
  assert.equal(result.metadata.name, '叶舒玥-简历.pdf');
  assert.equal(result.metadata.type, 'application/pdf');
  const envelope = readEnvelope(encrypted);
  const cipher = createDecipheriv('aes-256-gcm', pbkdf2Sync(password, envelope.salt, ITERATIONS, 32, 'sha256'), envelope.iv);
  cipher.setAAD(envelope.header);
  cipher.setAuthTag(envelope.ciphertext.subarray(-16));
  assert.deepEqual(Buffer.concat([cipher.update(envelope.ciphertext.subarray(0, -16)), cipher.final()]), Buffer.from(original));
});
test('incorrect passwords, damaged ciphertext, altered metadata and swapped file IDs fail closed', async () => {
  const encrypted = await encryptFile(original, password, 'resume');
  await assert.rejects(decryptFile(encrypted, 'incorrect-password', 'resume'), /密码不正确/);
  const corrupt = encrypted.slice(); corrupt[corrupt.length - 1] ^= 1;
  await assert.rejects(decryptFile(corrupt, password, 'resume'), /密码不正确/);
  const modified = encrypted.slice();
  const ivOffset = Buffer.from(modified).indexOf(Buffer.from('"iv":"')) + 6;
  modified[ivOffset] = modified[ivOffset] === 65 ? 66 : 65;
  await assert.rejects(decryptFile(modified, password, 'resume'));
  await assert.rejects(decryptFile(encrypted, password, 'peopleos-pitch'), /不一致/);
});
test('each encryption gets a new salt, IV and content address; rekeying does not revoke saved old copies', async () => {
  const first = await packageFile(original, password, 'resume');
  const second = await packageFile(original, password, 'resume');
  assert.notEqual(first.path, second.path);
  assert.notDeepEqual(readEnvelope(first.bytes).salt, readEnvelope(second.bytes).salt);
  assert.notDeepEqual(readEnvelope(first.bytes).iv, readEnvelope(second.bytes).iv);
  const changed = await packageFile(original, 'another-strong-password', 'resume');
  await assert.rejects(decryptFile(changed.bytes, password, 'resume'));
  assert.deepEqual((await decryptFile(first.bytes, password, 'resume')).bytes, original);
});
test('malformed headers, unknown schemes, excessive KDF parameters and weak encryption passwords are rejected', async () => {
  await assert.rejects(encryptFile(original, 'short', 'resume'), /12/);
  await assert.rejects(encryptFile(original, password, '../../other'));
  await assert.rejects(encryptFile(original, password, '__proto__'));
  await assert.rejects(encryptFile(original, password, 'toString'));
  assert.throws(() => readEnvelope(original));
  const encrypted = await encryptFile(original, password, 'resume');
  const badLength = encrypted.slice(); new DataView(badLength.buffer).setUint32(8, 0xffffffff);
  assert.throws(() => readEnvelope(badLength));
  const badIterations = Buffer.from(encrypted);
  const offset = badIterations.indexOf(Buffer.from('600000'));
  badIterations.write('999999', offset);
  assert.throws(() => readEnvelope(badIterations), /不支持/);
});
test('publication exports only ciphertext and manifest, with missing entries marked unavailable', async () => {
  const item = await packageFile(original, password, 'resume');
  const manifest = createManifest([item]);
  assert.ok(manifest.files.resume.available);
  assert.equal(manifest.files['peopleos-source'].available, false);
  assert.ok(!manifest.files['peopleos-source'].path);
  assert.ok(!JSON.stringify(manifest).includes(password));
  const files = publicationFiles([item]);
  assert.equal(files.length, 2);
  assert.ok(files.every(file => !/\.(pdf|zip)$/.test(file.path)));
  const archive = Buffer.from(await publicationZip(files).arrayBuffer());
  assert.equal(archive.readUInt32LE(), 0x04034b50);
  assert.ok(archive.includes(Buffer.from('public/data/downloads.json')));
  assert.ok(!archive.includes(Buffer.from(password)));
  assert.throws(() => publicationZip([{ path: '../secret.pdf', bytes: original }]));
});
test('published real encrypted materials recover exact originals when local author credentials exist', async t => {
  let secret;
  try { secret = (await readFile('private/download-password.txt', 'utf8')).replace(/\r?\n$/, ''); } catch { t.skip('Author-only files are not committed to CI'); return; }
  const manifest = JSON.parse(await readFile('public/data/downloads.json', 'utf8'));
  for (const [id, entry] of Object.entries(manifest.files)) {
    if (!entry.available) continue;
    const result = await decryptFile(await readFile(`public/${entry.path}`), secret, id);
    assert.deepEqual(Buffer.from(result.bytes), await readFile(`private/files/${entry.key}`));
  }
});

test('netdisk destination and extraction code are available only after successful decryption', async () => {
  const data = new TextEncoder().encode(JSON.stringify({ version: 1, url: 'https://pan.baidu.com/s/test_shared_id', accessCode: 'A1b2' }));
  const encrypted = await encryptFile(data, password, 'peopleos-source');
  assert.ok(!Buffer.from(encrypted).includes(Buffer.from('test_shared_id')));
  assert.ok(!Buffer.from(encrypted).includes(Buffer.from('A1b2')));
  await assert.rejects(decryptFile(encrypted, 'incorrect-password', 'peopleos-source'));
  const result = await decryptFile(encrypted, password, 'peopleos-source');
  const netdisk = parseNetdiskLink(result.bytes);
  assert.equal(netdisk.url, 'https://pan.baidu.com/s/test_shared_id?pwd=A1b2');
  assert.equal(netdisk.accessCode, 'A1b2');
  for (const url of ['javascript:alert(1)', 'http://pan.baidu.com/s/test', 'https://pan.baidu.com.evil.test/s/test', 'https://name:secret@pan.baidu.com/s/test', 'https://example.com/file']) {
    assert.throws(() => parseNetdiskLink(new TextEncoder().encode(JSON.stringify({ version: 1, url, accessCode: 'A1b2' }))));
  }
});

test('directory export removes stale managed ciphertext, preserves other files and rejects the wrong project', async () => {
  class Directory {
    children = new Map();
    async getDirectoryHandle(name, options) {
      if (!this.children.has(name) && options?.create) this.children.set(name, new Directory());
      const child = this.children.get(name);
      if (!(child instanceof Directory)) throw new Error('missing directory');
      return child;
    }
    async getFileHandle(name, options) {
      if (!this.children.has(name) && !options?.create) throw new Error('missing file');
      return { getFile: async () => new Blob([this.children.get(name)]), createWritable: async () => ({ write: async bytes => this.children.set(name, bytes), close: async () => {} }) };
    }
    async *entries() { for (const [name, value] of this.children) yield [name, { kind: value instanceof Directory ? 'directory' : 'file' }]; }
    async removeEntry(name) { this.children.delete(name); }
  }
  const root = new Directory();
  const publicDirectory = new Directory();
  const encrypted = new Directory();
  root.children.set('package.json', JSON.stringify({ name: 'spatial-design-portfolio' }));
  root.children.set('public', publicDirectory);
  publicDirectory.children.set('encrypted', encrypted);
  publicDirectory.children.set('data', new Directory());
  encrypted.children.set('resume-0000000000000000.pfe', new Uint8Array([1]));
  encrypted.children.set('keep-this.txt', 'untouched');
  const item = await packageFile(original, password, 'resume');
  await savePublication(root, publicationFiles([item]));
  assert.ok(!encrypted.children.has('resume-0000000000000000.pfe'));
  assert.ok(encrypted.children.has(item.path.split('/').pop()));
  assert.equal(encrypted.children.get('keep-this.txt'), 'untouched');
  root.children.set('package.json', JSON.stringify({ name: 'another-project' }));
  await assert.rejects(savePublication(root, publicationFiles([item])), /请选择/);
});

import { FILES } from './file-catalog.js';
const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8', { fatal: true });
const MAGIC = encoder.encode('PFVAULT1');
export const ITERATIONS = 600000;
export const MAX_FILE_SIZE = 95 * 1024 * 1024;
const b64 = bytes => btoa(String.fromCharCode(...bytes));
const from64 = value => Uint8Array.from(atob(value), c => c.charCodeAt(0));
function requireCrypto() {
  if (!globalThis.crypto?.subtle) throw new Error('请通过 HTTPS 或本机 localhost 打开网站，以使用安全解密功能。');
}
async function deriveKey(password, salt, usage) {
  const material = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: ITERATIONS, hash: 'SHA-256' }, material, { name: 'AES-GCM', length: 256 }, false, [usage]);
}
export function readEnvelope(input) {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  if (bytes.byteLength < 28 || bytes.byteLength > MAX_FILE_SIZE + 16412 || !MAGIC.every((byte, index) => bytes[index] === byte)) throw new Error('加密文件格式无效或文件不完整。');
  const length = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(8);
  if (length < 1 || length > 16384 || 12 + length + 16 > bytes.byteLength) throw new Error('加密文件头无效。');
  let metadata;
  try { metadata = JSON.parse(decoder.decode(bytes.subarray(12, 12 + length))); } catch { throw new Error('加密文件头无效。'); }
  if (metadata.version !== 1 || metadata.algorithm !== 'AES-256-GCM' || metadata.kdf !== 'PBKDF2-SHA256' || metadata.iterations !== ITERATIONS || typeof metadata.id !== 'string' || !Object.hasOwn(FILES, metadata.id) || metadata.type !== FILES[metadata.id].type || metadata.name !== FILES[metadata.id].name) throw new Error('不支持的加密文件格式。');
  let salt, iv;
  try { salt = from64(metadata.salt); iv = from64(metadata.iv); } catch { throw new Error('加密参数无效。'); }
  if (salt.length !== 16 || iv.length !== 12) throw new Error('加密参数无效。');
  return { metadata, salt, iv, header: bytes.subarray(0, 12 + length), ciphertext: bytes.subarray(12 + length) };
}
export async function encryptFile(input, password, id) {
  requireCrypto();
  const file = Object.hasOwn(FILES, id) ? FILES[id] : null;
  if (!file) throw new Error('未知的文件类别。');
  if (typeof password !== 'string' || password.length < 12 || password.length > 128 || !password.trim()) throw new Error('密码需要 12–128 个字符，建议使用随机密码。');
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  if (!bytes.byteLength || bytes.byteLength > MAX_FILE_SIZE) throw new Error('原文件需要大于 0 且不超过 95 MB。');
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const metadata = { version: 1, algorithm: 'AES-256-GCM', kdf: 'PBKDF2-SHA256', iterations: ITERATIONS, salt: b64(salt), iv: b64(iv), id, name: file.name, type: file.type };
  const json = encoder.encode(JSON.stringify(metadata));
  const header = new Uint8Array(12 + json.length);
  header.set(MAGIC);
  new DataView(header.buffer).setUint32(8, json.length);
  header.set(json, 12);
  const key = await deriveKey(password, salt, 'encrypt');
  const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: header, tagLength: 128 }, key, bytes);
  const result = new Uint8Array(header.length + encrypted.byteLength);
  result.set(header);
  result.set(new Uint8Array(encrypted), header.length);
  return result;
}
export async function decryptFile(input, password, expectedId) {
  requireCrypto();
  const envelope = readEnvelope(input);
  if (expectedId && envelope.metadata.id !== expectedId) throw new Error('所选文件与加密材料不一致。');
  if (typeof password !== 'string' || !password || password.length > 128) throw new Error('请输入正确的下载密码。');
  const key = await deriveKey(password, envelope.salt, 'decrypt');
  try {
    const bytes = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: envelope.iv, additionalData: envelope.header, tagLength: 128 }, key, envelope.ciphertext);
    return { bytes: new Uint8Array(bytes), metadata: envelope.metadata };
  } catch { throw new Error('密码不正确，或加密文件已损坏。'); }
}
export async function packageFile(input, password, id) {
  const bytes = await encryptFile(input, password, id);
  const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(value => value.toString(16).padStart(2, '0')).join('');
  const path = `encrypted/${id}-${hash.slice(0, 16)}.pfe`;
  return { path, bytes, entry: { ...FILES[id], available: true, path, encryptedSize: bytes.byteLength } };
}
export function createManifest(packages) {
  return { version: 1, updatedAt: new Date().toISOString(), files: Object.fromEntries(Object.entries(FILES).map(([id, file]) => [id, packages.find(item => item.entry.key === file.key)?.entry || { ...file, available: false }])) };
}

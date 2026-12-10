import { createManifest } from './file-crypto.js';
const encoder = new TextEncoder();
export function publicationFiles(packages) {
  return [...packages.map(item => ({ path: `public/${item.path}`, bytes: item.bytes })), { path: 'public/data/downloads.json', bytes: encoder.encode(JSON.stringify(createManifest(packages), null, 2) + '\n') }];
}
// ZIP store method: ciphertext is incompressible, so no compression library is needed.
const crcTable = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let i = 0; i < 8; i++) c = (c & 1) ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = crcTable[(crc ^ byte) & 255] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}
export function publicationZip(files) {
  const chunks = [], directory = [];
  let offset = 0, directorySize = 0;
  for (const file of files) {
    if (!/^public\/(encrypted\/[a-z0-9-]+-[a-f0-9]{16}\.pfe|data\/downloads\.json)$/.test(file.path)) throw new Error('发布文件路径无效。');
    const name = encoder.encode(file.path);
    const crc = crc32(file.bytes);
    const local = new Uint8Array(30 + name.length);
    const l = new DataView(local.buffer);
    l.setUint32(0, 0x04034b50, true); l.setUint16(4, 20, true); l.setUint16(6, 0x800, true); l.setUint16(12, 0x21, true);
    l.setUint32(14, crc, true); l.setUint32(18, file.bytes.length, true); l.setUint32(22, file.bytes.length, true); l.setUint16(26, name.length, true); local.set(name, 30);
    const central = new Uint8Array(46 + name.length);
    const c = new DataView(central.buffer);
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x800, true); c.setUint16(14, 0x21, true);
    c.setUint32(16, crc, true); c.setUint32(20, file.bytes.length, true); c.setUint32(24, file.bytes.length, true); c.setUint16(28, name.length, true); c.setUint32(42, offset, true); central.set(name, 46);
    chunks.push(local, file.bytes); directory.push(central); offset += local.length + file.bytes.length; directorySize += central.length;
  }
  const end = new Uint8Array(22);
  const e = new DataView(end.buffer);
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, directorySize, true); e.setUint32(16, offset, true);
  return new Blob([...chunks, ...directory, end], { type: 'application/zip' });
}
export async function savePublication(root, files) {
  const packageFile = await root.getFileHandle('package.json');
  const project = JSON.parse(await (await packageFile.getFile()).text());
  if (project.name !== 'spatial-design-portfolio') throw new Error('请选择当前作品集项目的根目录。');
  const publicDirectory = await root.getDirectoryHandle('public');
  const encrypted = await publicDirectory.getDirectoryHandle('encrypted', { create: true });
  const data = await publicDirectory.getDirectoryHandle('data');
  const current = new Set();
  for (const file of files) {
    const directory = file.path.startsWith('public/encrypted/') ? encrypted : data;
    const name = file.path.split('/').pop();
    const handle = await directory.getFileHandle(name, { create: true });
    const writable = await handle.createWritable();
    await writable.write(file.bytes); await writable.close();
    if (directory === encrypted) current.add(name);
  }
  for await (const [name, handle] of encrypted.entries()) {
    if (handle.kind === 'file' && /^(resume|peopleos-pitch|peopleos-source)-[a-f0-9]{16}\.pfe$/.test(name) && !current.has(name)) await encrypted.removeEntry(name);
  }
}

import './style.css';
import './grid.css';
import { FILES } from './file-catalog.js';
import { packageFile, MAX_FILE_SIZE } from './file-crypto.js';
import { loadDownloadManifest } from './downloads.js';
import { publicationFiles, publicationZip, savePublication } from './publish-package.js';
import { parseNetdiskLink } from './netdisk.js';

const message = document.querySelector('#admin-message');
const fields = document.querySelector('#encryption-fields');
const result = document.querySelector('#publication-result');
const exportLink = document.querySelector('#download-publication');
const inputs = new Map();
let files = [], archiveURL;
const notify = text => { message.textContent = text; };
for (const [id, file] of Object.entries(FILES)) {
  const row = document.createElement('div'); row.className = 'admin-file';
  const label = document.createElement('label'); label.htmlFor = `source-${id}`; label.textContent = file.title;
  const input = document.createElement('input'); input.type = 'file'; input.id = `source-${id}`; input.accept = file.type === 'application/pdf' ? '.pdf' : file.kind === 'netdisk' ? '.json' : '.zip';
  input.required = id !== 'peopleos-source';
  const note = document.createElement('p'); note.textContent = file.kind === 'netdisk' ? '请选择 private/files/peopleos-source.link.json，网盘地址与提取码会一起加密。' : '请选择原版 PDF。';
  row.append(label, input, note); document.querySelector('#file-list').append(row); inputs.set(id, input);
}
try {
  const manifest = await loadDownloadManifest();
  for (const [id, entry] of Object.entries(manifest.files)) if (entry.available && inputs.has(id)) inputs.get(id).required = true;
} catch { notify('请选择原版简历、路演 PDF 和本地保存的网盘入口文件。'); }
document.querySelector('#encryption-form').addEventListener('submit', async event => {
  event.preventDefault();
  const password = document.querySelector('#new-password').value;
  if (password !== document.querySelector('#confirm-password').value) return notify('两次输入的密码不一致。');
  fields.disabled = true; result.hidden = true; files = [];
  try {
    const packages = [];
    for (const [id, input] of inputs) {
      const file = input.files[0];
      if (!file) { if (input.required) throw new Error(`请选择${FILES[id].title}的原文件。`); continue; }
      const extension = FILES[id].type === 'application/pdf' ? '.pdf' : FILES[id].kind === 'netdisk' ? '.json' : '.zip';
      if (!file.name.toLowerCase().endsWith(extension) || file.size < 1 || file.size > MAX_FILE_SIZE) throw new Error(`${FILES[id].title}应为不超过 95 MB 的 ${extension} 文件。`);
      notify(`正在加密${FILES[id].title}…`);
      const bytes = await file.arrayBuffer();
      if (FILES[id].kind === 'netdisk') parseNetdiskLink(new Uint8Array(bytes));
      packages.push(await packageFile(bytes, password, id));
    }
    files = publicationFiles(packages);
    if (archiveURL) URL.revokeObjectURL(archiveURL);
    archiveURL = URL.createObjectURL(publicationZip(files));
    exportLink.href = archiveURL;
    result.hidden = false;
    document.querySelector('#save-publication').hidden = !('showDirectoryPicker' in window);
    document.querySelector('#new-password').value = ''; document.querySelector('#confirm-password').value = '';
    notify('加密完成。请先保存新密码，再写入项目或下载发布包；重新发布后新密码才会生效。');
  } catch (error) { notify(error.message); }
  finally { fields.disabled = false; }
});
document.querySelector('#save-publication').addEventListener('click', async () => {
  try {
    const directory = await window.showDirectoryPicker({ mode: 'readwrite' });
    await savePublication(directory, files);
    notify('已写入项目并清理旧密文。现在重新构建、发布网站，新密码就会用于新版本。');
  } catch (error) { if (error.name !== 'AbortError') notify(error.message); }
});
addEventListener('pagehide', () => { if (archiveURL) URL.revokeObjectURL(archiveURL); });

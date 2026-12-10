import { FILES } from './file-catalog.js';
import { decryptFile, MAX_FILE_SIZE } from './file-crypto.js';
import { parseNetdiskLink } from './netdisk.js';
const base = import.meta.env.BASE_URL;
const esc = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export function downloadButton(fileId, label, { mode = 'download', page, className = 'text-link' } = {}) {
  return `<button type="button" class="${className}" data-private-file="${esc(fileId)}" data-file-label="${esc(FILES[fileId]?.title || label)}" data-file-mode="${mode}" ${page ? `data-file-page="${Number(page)}"` : ''}>${esc(label)}</button>`;
}
export async function loadDownloadManifest() {
  const response = await fetch(`${base}data/downloads.json`, { cache: 'no-store' });
  if (!response.ok) throw new Error('下载材料暂时不可用，请稍后重试。');
  const manifest = await response.json();
  if (manifest.version !== 1 || !manifest.files) throw new Error('下载目录格式无效。');
  return manifest;
}
export function mountDownloadDialog() {
  const dialog = document.createElement('dialog');
  dialog.className = 'content-dialog download-dialog';
  dialog.setAttribute('aria-labelledby', 'download-dialog-title');
  dialog.innerHTML = `<button class="dialog-close" type="button" aria-label="关闭密码窗口">×</button><h2 id="download-dialog-title">输入下载密码</h2><p class="download-file-title"></p><form><label class="sr-only" for="download-password">下载密码</label><input id="download-password" type="password" autocomplete="off" maxlength="128" required /><button class="glass-button" type="submit">解密并继续</button><p class="form-message" role="status" aria-live="polite"></p><a class="verified-download" hidden>继续下载</a></form>`;
  document.body.append(dialog);
  const form = dialog.querySelector('form');
  const input = dialog.querySelector('input');
  const message = dialog.querySelector('.form-message');
  const submit = form.querySelector('button');
  const link = dialog.querySelector('.verified-download');
  const urls = new Set();
  let trigger, entry, controller;
  let generation = 0;
  document.addEventListener('click', async event => {
    const button = event.target.closest('[data-private-file]');
    if (!button) return;
    event.preventDefault();
    trigger = button;
    const attempt = ++generation;
    controller?.abort();
    input.value = '';
    input.disabled = true;
    submit.disabled = true;
    entry = null;
    link.hidden = true;
    link.removeAttribute('href');
    message.textContent = '正在读取下载信息…';
    dialog.querySelector('.download-file-title').textContent = button.dataset.fileLabel;
    dialog.showModal();
    try {
      const manifest = await loadDownloadManifest();
      if (attempt !== generation || !dialog.open) return;
      entry = manifest.files[button.dataset.privateFile];
      if (!entry?.available) throw new Error(button.dataset.privateFile === 'peopleos-source' ? '项目文件暂未接入。原文件保存在网盘中，请联系作者获取。' : '该文件尚未提供，请联系网站作者。');
      if (!/^encrypted\/[a-z0-9-]+-[a-f0-9]{16}\.pfe$/.test(entry.path)) throw new Error('加密文件地址无效。');
      input.disabled = false;
      submit.disabled = false;
      message.textContent = '密码仅用于本机解密，不会发送到网站。';
      input.focus();
    } catch (error) { if (attempt === generation && dialog.open) message.textContent = error.message; }
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!entry) return;
    const attempt = generation;
    const target = trigger;
    const currentEntry = entry;
    const password = input.value;
    input.value = '';
    input.disabled = true;
    submit.disabled = true;
    controller = new AbortController();
    message.textContent = '正在读取加密文件…';
    try {
      const response = await fetch(`${base}${currentEntry.path}`, { signal: controller.signal });
      if (!response.ok) throw new Error('无法读取加密文件，请稍后重试。');
      if (Number(response.headers.get('Content-Length')) > MAX_FILE_SIZE + 16412) throw new Error('加密文件过大，请联系网站作者。');
      const chunks = [];
      let received = 0;
      const reader = response.body.getReader();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        received += value.byteLength;
        if (received > MAX_FILE_SIZE + 16412) { await reader.cancel(); throw new Error('加密文件过大，请联系网站作者。'); }
        chunks.push(value);
      }
      const encrypted = new Uint8Array(received);
      let offset = 0;
      for (const chunk of chunks) { encrypted.set(chunk, offset); offset += chunk.byteLength; }
      if (attempt !== generation || !dialog.open) return;
      message.textContent = '正在本机解密…';
      const result = await decryptFile(encrypted, password, target.dataset.privateFile);
      if (attempt !== generation || !dialog.open) return;
      if (result.metadata.type === 'application/vnd.portfolio.netdisk+json') {
        const netdisk = parseNetdiskLink(result.bytes);
        link.href = netdisk.url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.referrerPolicy = 'no-referrer';
        link.removeAttribute('download');
        link.textContent = '打开百度网盘';
        link.hidden = false;
        message.textContent = `密码正确。提取码：${netdisk.accessCode}。若未自动打开，请点击下方链接。`;
        link.click();
        link.focus();
        return;
      }
      const objectURL = URL.createObjectURL(new Blob([result.bytes], { type: result.metadata.type }));
      urls.add(objectURL);
      if (urls.size > 5) { const oldest = urls.values().next().value; URL.revokeObjectURL(oldest); urls.delete(oldest); }
      link.href = objectURL + (target.dataset.filePage ? `#page=${Number(target.dataset.filePage)}` : '');
      link.rel = 'noopener noreferrer';
      const view = target.dataset.fileMode === 'view' && result.metadata.type === 'application/pdf';
      link.target = view ? '_blank' : '_self';
      if (view) link.removeAttribute('download');
      else link.download = result.metadata.name;
      link.textContent = view ? '打开 PDF' : '开始下载';
      link.hidden = false;
      message.textContent = '解密成功。';
      if (!view) link.click();
      link.focus();
    } catch (error) {
      if (attempt === generation && dialog.open) { message.textContent = error.message; input.disabled = false; input.focus(); }
    } finally { if (attempt === generation) submit.disabled = false; }
  });
  dialog.querySelector('.dialog-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => { generation++; controller?.abort(); input.value = ''; link.removeAttribute('href'); trigger?.focus(); });
  addEventListener('pagehide', () => { for (const url of urls) URL.revokeObjectURL(url); urls.clear(); });
}

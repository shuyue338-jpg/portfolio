import { createServer } from 'node:http';
import { readFile, readdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { resolve, extname } from 'node:path';
import { readEnvelope } from '../src/file-crypto.js';

const prefix = '/portfolio-test/';
const root = resolve('dist');
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.pdf': 'application/pdf', '.mp4': 'video/mp4', '.webp': 'image/webp', '.png': 'image/png', '.glb': 'model/gltf-binary', '.pfe': 'application/octet-stream' };
const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (!url.pathname.startsWith(prefix)) { res.writeHead(404).end(); return; }
  const file = resolve(root, decodeURIComponent(url.pathname.slice(prefix.length)) || 'index.html');
  if (!file.startsWith(`${root}/`) && !file.startsWith(`${root}\\`)) { res.writeHead(403).end(); return; }
  try { const content = await readFile(file); res.writeHead(200, { 'Content-Type': mime[extname(file)] || 'application/octet-stream' }).end(content); }
  catch { res.writeHead(404).end(); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const origin = `http://127.0.0.1:${server.address().port}`;
try {
  const projectsResponse = await fetch(`${origin}${prefix}data/projects.json`);
  assert.equal(projectsResponse.status, 200);
  const { profile, projects } = await projectsResponse.json();
  const casePages = projects.filter(project => project.detailReady).map(project => `project.html?id=${encodeURIComponent(project.id)}`);
  for (const path of ['', 'works.html', 'beyond.html', 'cv.html', 'admin.html', ...casePages]) {
    const url = `${origin}${prefix}${path}`;
    const response = await fetch(url);
    assert.equal(response.status, 200);
    const html = await response.text();
    const assets = [...html.matchAll(/(?:src|href)="(\.\/assets\/[^\"]+)"/g)];
    assert.ok(assets.length >= 2, 'HTML 应加载构建后的 CSS 和 JS');
    for (const [, relative] of assets) {
      const assetURL = new URL(relative, url);
      assert.ok(assetURL.pathname.startsWith(prefix), '资源必须保留项目子路径');
      assert.equal((await fetch(assetURL)).status, 200);
    }
  }
  for (const path of ['data/projects.json', 'data/explorations.json', 'data/resume.json', 'data/downloads.json']) {
    const response = await fetch(`${origin}${prefix}${path}`);
    assert.equal(response.status, 200);
    await response.json();
  }
  assert.equal(profile.cv, null, '简历不得暴露公开直链');
  assert.ok(projects.every(project => !project.resources.download && !project.resources.document), '材料不得通过公开地址绕过密码');
  const files = await readdir(root, { recursive: true });
  assert.ok(!files.some(file => /\.(pdf|zip)$/i.test(file)), '私有文档不得出现在发布目录中');
  assert.ok(!files.some(file => /admin-login|worker-secrets|\.dev\.vars/.test(file)), '管理凭据不得出现在发布目录中');
  const manifest = await (await fetch(`${origin}${prefix}data/downloads.json`)).json();
  const activePaths = new Set();
  for (const [id, entry] of Object.entries(manifest.files)) {
    if (!entry.available) { assert.ok(!entry.path); continue; }
    assert.match(entry.path, /^encrypted\/[a-z0-9-]+-[a-f0-9]{16}\.pfe$/);
    activePaths.add(entry.path);
    const response = await fetch(`${origin}${prefix}${entry.path}`);
    assert.equal(response.status, 200);
    const envelope = readEnvelope(await response.arrayBuffer());
    assert.equal(envelope.metadata.id, id);
  }
  for (const path of files.filter(file => file.endsWith('.pfe'))) assert.ok(activePaths.has(path.replaceAll('\\', '/')), '不得发布未被目录引用的旧密文');
  for (const path of files.filter(file => /\.(js|html)$/.test(file))) {
    const text = await readFile(resolve(root, path), 'utf8');
    assert.ok(!/downloads-api|VITE_DOWNLOAD_API_URL|cloudflarestorage|api\/downloads\/authorize/.test(text), '静态版不得依赖旧云端验证接口');
  }
  const publicData = await readFile(resolve(root, 'data/projects.json'), 'utf8');
  assert.ok(!publicData.includes('pan.baidu.com') && !publicData.includes('accessCode'), '旧网盘直链和提取码必须从公开数据撤下');
  for (const path of ['assets/profile/resume.pdf', 'assets/projects/human-ai-ethics/documents/peopleos-pitch.pdf']) {
    assert.equal((await fetch(`${origin}${prefix}${path}`)).status, 404, '旧公开文件路径必须失效');
  }
  for (const project of projects) {
    for (const section of project.caseStudy || []) {
      if (!section.diagram) continue;
      const response = await fetch(new URL(section.diagram.src, `${origin}${prefix}`));
      assert.equal(response.status, 200, '流程图必须能在子路径下访问');
      const svg = await response.text();
      assert.match(svg, /^<svg\s/);
      assert.ok(svg.includes('<title') && svg.includes('<desc'), '流程图需提供可访问说明');
    }
    if (project.resources.demo?.startsWith('games/')) {
      const demoURL = new URL(project.resources.demo, `${origin}${prefix}`);
      assert.ok(demoURL.pathname.startsWith(prefix), '游戏入口需保留项目子路径');
      const demoResponse = await fetch(demoURL);
      assert.equal(demoResponse.status, 200);
      const html = await demoResponse.text();
      for (const [, relative] of html.matchAll(/(?:src|href|poster)="([^"#]+)"/g)) {
        const resourceURL = new URL(relative, demoURL);
        assert.ok(resourceURL.pathname.startsWith(prefix), `游戏资源需保留项目子路径：${relative}`);
        assert.equal((await fetch(resourceURL)).status, 200, `游戏资源不可访问：${relative}`);
      }
      const gameFiles = files.filter(file => file.replaceAll('\\', '/').startsWith('games/breath-game/'));
      assert.ok(!gameFiles.some(file => /firmware|\.pio|backups|\.bat$/.test(file)), '只发布游戏运行资源');
    }
    if (project.resources.document && !/^https?:/.test(project.resources.document)) {
      const response = await fetch(new URL(project.resources.document, `${origin}${prefix}`));
      assert.equal(response.status, 200);
      assert.equal(response.headers.get('content-type'), 'application/pdf');
      assert.equal(Buffer.from(await response.arrayBuffer()).subarray(0, 5).toString(), '%PDF-');
    }
    for (const image of project.artwork || []) {
      const response = await fetch(new URL(image.src, `${origin}${prefix}`));
      assert.equal(response.status, 200);
      assert.equal(response.headers.get('content-type'), 'image/webp');
      assert.equal(Buffer.from(await response.arrayBuffer()).subarray(8, 12).toString(), 'WEBP');
    }
    if (!project.resources.video?.endsWith('.mp4')) continue;
    const videoResponse = await fetch(new URL(project.resources.video, `${origin}${prefix}`));
    assert.equal(videoResponse.status, 200);
    assert.equal(videoResponse.headers.get('content-type'), 'video/mp4');
    const videoBytes = Buffer.from(await videoResponse.arrayBuffer());
    assert.equal(videoBytes.subarray(4, 8).toString(), 'ftyp', '演示资源必须为实际 MP4');
    const posterResponse = await fetch(new URL(project.videoInfo.poster, `${origin}${prefix}`));
    assert.equal(posterResponse.status, 200);
    assert.equal(posterResponse.headers.get('content-type'), 'image/webp');
    const posterBytes = Buffer.from(await posterResponse.arrayBuffer());
    assert.equal(posterBytes.subarray(8, 12).toString(), 'WEBP');
  }
  const explorations = await (await fetch(`${origin}${prefix}data/explorations.json`)).json();
  for (const item of explorations.items.filter(item => item.model)) {
    const modelURL = new URL(item.model, `${origin}${prefix}`);
    assert.ok(modelURL.pathname.startsWith(prefix), '模型需保留项目子路径');
    const modelResponse = await fetch(modelURL);
    assert.equal(modelResponse.status, 200);
    assert.equal(modelResponse.headers.get('content-type'), 'model/gltf-binary');
    const bytes = Buffer.from(await modelResponse.arrayBuffer());
    assert.equal(bytes.subarray(0, 4).toString(), 'glTF');
    assert.equal(bytes.readUInt32LE(8), bytes.length);
    const preview = await fetch(new URL(item.image, `${origin}${prefix}`));
    assert.equal(preview.status, 200);
    assert.equal(preview.headers.get('content-type'), 'image/png');
  }
  if (profile.cv) {
    const pdfResponse = await fetch(new URL(profile.cv, `${origin}${prefix}`));
    assert.equal(pdfResponse.status, 200);
    assert.equal(pdfResponse.headers.get('content-type'), 'application/pdf');
    assert.equal(Buffer.from(await pdfResponse.arrayBuffer()).subarray(0, 5).toString(), '%PDF-', '下载文件必须为实际 PDF');
  }
  console.log('Build verified over HTTP at a repository subpath: all pages, JS, CSS, JSON, model preview and GLB.');
} finally { await new Promise(resolve => server.close(resolve)); }

import { readFile, access } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { FILES } from '../src/file-catalog.js';
import { readEnvelope } from '../src/file-crypto.js';

const root = process.cwd();
const { projects, profile } = JSON.parse(await readFile('public/data/projects.json', 'utf8'));
const explorations = JSON.parse(await readFile('public/data/explorations.json', 'utf8'));
const resume = JSON.parse(await readFile('public/data/resume.json', 'utf8'));
const downloads = JSON.parse(await readFile('public/data/downloads.json', 'utf8'));
assert.equal(downloads.version, 1);
for (const [id, file] of Object.entries(FILES)) {
  const entry = downloads.files[id];
  assert.ok(entry && entry.type === file.type && entry.name === file.name);
  if (!entry.available) continue;
  assert.match(entry.path, /^encrypted\/[a-z0-9-]+-[a-f0-9]{16}\.pfe$/);
  const envelope = readEnvelope(await readFile(resolve('public', entry.path)));
  assert.equal(envelope.metadata.id, id);
}
assert.ok(resume.name && resume.email && resume.position, 'CV 基本信息不能为空');
for (const section of ['education', 'internships', 'projects']) {
  assert.ok(resume[section].length, `CV 缺少 ${section}`);
  for (const entry of resume[section]) {
    assert.ok(entry.organization && entry.period && entry.role && entry.details.length);
    if (entry.projectId) assert.ok(projects.some(project => project.id === entry.projectId && project.detailReady), 'CV 项目入口必须可用');
  }
}
assert.equal(projects.length, 4, '第一阶段保留四个项目索引');
assert.equal(new Set(projects.map(p => p.id)).size, projects.length, '项目地址不能重复');
async function checkResource(value) {
  if (value === null) return;
  assert.equal(typeof value, 'string');
  assert.ok(value.trim(), '缺失资源必须使用 null');
  if (/^https?:\/\//i.test(value)) {
    const url = new URL(value);
    assert.ok(!['example.com', 'example.org'].includes(url.hostname), '禁止示例链接');
  } else {
    assert.ok(!value.startsWith('/') && !value.includes('..') && !value.includes(':'), '本地素材必须相对于 public');
    await access(resolve(root, 'public', value));
  }
}
for (const p of projects) {
  assert.ok(p.title && p.category && p.id);
  assert.match(p.id, /^[a-z0-9-]+$/);
  for (const value of [p.cover, ...p.screenshots, ...p.processImages, ...Object.values(p.resources)]) await checkResource(value);
  if (p.videoInfo?.poster) await checkResource(p.videoInfo.poster);
  for (const section of p.caseStudy || []) {
    if (section.cards) assert.ok(section.cards.every(card => card.title?.trim() && card.body?.trim()), '洞察卡片需包含标题与说明');
    if (section.diagram) {
      await checkResource(section.diagram.src);
      assert.ok(section.diagram.title && section.diagram.alt && section.diagram.width > 0 && section.diagram.height > 0, '流程图需提供说明与尺寸');
    }
    if (section.systemFlow) {
      assert.ok(section.systemFlow.length >= 2, '系统链路至少包含两个节点');
      assert.ok(section.systemFlow.every(step => step.title?.trim() && step.body?.trim()), '系统节点需包含名称与说明');
    }
    if (section.comparison) {
      assert.ok(section.comparison.columns.length >= 2);
      assert.ok(section.comparison.rows.every(row => row.length === section.comparison.columns.length), '对比表列数需一致');
    }
    if (section.source) {
      assert.ok((p.resources.document || p.protectedFiles?.document) && section.source.page >= 1 && section.source.page <= p.documentInfo.pages, '来源页码必须对应实际文档');
    }
  }
  if (p.artwork) {
    const ids = new Set(p.artwork.map(item => item.id));
    assert.equal(ids.size, p.artwork.length, '视觉稿 ID 不得重复');
    for (const image of p.artwork) {
      await checkResource(image.src);
      assert.ok(image.alt && image.title && image.width > 0 && image.height > 0, '视觉稿需提供说明与尺寸');
    }
    for (const section of p.caseStudy) {
      for (const id of [...(section.imageIds || []), ...(section.endingIds || []), ...(section.boardId ? [section.boardId] : [])]) {
        assert.ok(ids.has(id), `详情页引用了不存在的视觉稿：${id}`);
      }
    }
  }
  if (p.detailReady) assert.ok(p.caseStudy.length >= 4);
  for (const id of Object.values(p.protectedFiles || {})) assert.ok(FILES[id], '受保护文件必须在加密文件目录中注册');
}
assert.ok(FILES[profile.cvFileId], '简历必须通过受保护的文件入口下载');
await checkResource(profile.cv);
for (const item of explorations.items) {
  assert.ok(explorations.categories.includes(item.category));
  await checkResource(item.image);
  await checkResource(item.video);
  if (item.demo) await checkResource(item.demo);
  if (item.model) {
    await checkResource(item.model);
    const model = await readFile(resolve(root, 'public', item.model));
    assert.equal(model.subarray(0, 4).toString(), 'glTF', '模型必须为有效 GLB');
    assert.equal(model.readUInt32LE(4), 2);
    assert.equal(model.readUInt32LE(8), model.length);
    assert.ok(item.image && item.modelAlt, '模型需提供真实预览图与描述');
    if (item.previewAnimation) {
      const json = JSON.parse(model.subarray(20, 20 + model.readUInt32LE(12)).toString());
      assert.ok(json.animations?.some(animation => animation.name === item.previewAnimation), '悬浮预览动画必须存在于实际模型');
    }
  }
}
console.log('Content verified: project indices, case studies, resource paths and exploration categories.');

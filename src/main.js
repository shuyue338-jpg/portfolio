import './style.css';
import { mountEdgeNavigation } from './edge-navigation.js';
import { renderCV } from './cv.js';
import { downloadButton, mountDownloadDialog } from './downloads.js';
import { modelMarkup, mountModelViewer } from './model-viewer.js';
import { modelPreviewMarkup, mountModelPreviews } from './model-preview.js';
import { researchMapMarkup, mountResearchMaps } from './research-map.js';
import { mountFirmwareFlowcharts } from './firmware-flowchart.js';
import './firmware-lab.css';
import { mountStageTouch } from './stage-touch.js';
import './grid.css';

const base = import.meta.env.BASE_URL;
const app = document.querySelector('#app');
const esc = (value = '') => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const asset = value => {
  if (!value) return null;
  try {
    const url = new URL(value, new URL(base, location.href));
    return ['http:', 'https:'].includes(url.protocol) ? url.href : null;
  } catch { return null; }
};
const projectURL = project => `${base}project.html?id=${encodeURIComponent(project.id)}`;
let data, explorations, active = 0;
let lastFocus;
let disposeDialogMedia = () => {};
let disposeExplorationPreviews = () => {};
let disposeStageTouch = () => {};
const modules = [
  { id: 'works', title: 'Selected Works', description: '精选项目' },
  { id: 'beyond', title: 'BEYOND THE SELECTED', description: '其他创作与设计探索' },
  { id: 'cv', title: 'CV', description: '个人简历' },
];

function home() {
  document.title = 'Design Portfolio';
  app.innerHTML = `<main id="main" class="landing"><div class="landing-content"><h1>${esc(data.profile.welcome)}</h1><p class="landing-intro">${esc(data.profile.siteIntroduction)}</p><nav class="landing-nav" aria-label="主导航">${modules.map(module => `<a href="${base}${module.id}.html"><span>${module.title}</span><small>${module.description}</small></a>`).join('')}</nav></div></main>`;
}

function cv(resume) {
  document.title = 'CV — Design Portfolio';
  app.innerHTML = renderCV({ resume, fileId: data.profile.cvFileId, base });
}
const footer = () => `<footer class="site-footer"><div><a href="${base}" class="footer-title">A little curiosity.<br>A lot of possibilities.</a><p>交互 · 人本 AI · 工业设计</p></div><div class="footer-meta"><a href="#top">回到顶部 ↑</a></div></footer>`;
function placeholder(label, file, extra = '') {
  return `<div class="asset-placeholder ${extra}"><div class="placeholder-center"><span class="placeholder-cross" aria-hidden="true">+</span><span>${esc(label)}</span><small>真实项目素材待补充</small></div></div>`;
}
function media(project, index, label, file) {
  const path = index === 0 ? project.cover : project.screenshots[index - 1];
  const artwork = project.artwork?.find(item => item.src === path);
  return asset(path) ? `<img class="${artwork?.fit === 'contain' ? 'media-contain' : ''}" src="${esc(asset(path))}" alt="${esc(artwork?.alt || `${project.title} · ${label}`)}" ${artwork ? `width="${artwork.width}" height="${artwork.height}"` : ''} ${index ? 'loading="lazy"' : 'fetchpriority="high"'} decoding="async" />` : placeholder(label, file);
}
function stageContent(project) {
  return `<div class="stage-art" aria-label="${esc(project.title)}的素材展示区"><div class="stage-visual"><div class="art-orbit" aria-hidden="true"></div><div class="floating-media media-back">${media(project, 2, '交互细节 / DETAIL', 'detail.webp')}</div><div class="floating-media media-main">${media(project, 0, '项目主视觉 / COVER', 'cover.webp')}</div><div class="floating-media media-front">${media(project, 1, '体验画面 / EXPERIENCE', 'screen-01.webp')}</div></div><div class="stage-caption"><p>${esc(project.englishTitle)}</p></div><div class="glass-info"><span class="tiny-label">${esc(project.category)}</span><h3>${esc(project.title)}</h3>${project.subtitle ? `<p class="project-subtitle">${esc(project.subtitle)}</p>` : ''}<div class="tags">${project.tags.map(tag => `<span>${esc(tag)}</span>`).join('')}</div><p class="project-summary">${esc(project.summary)}</p>${project.detailReady ? `<a class="project-link" href="${projectURL(project)}">VIEW PROJECT <span aria-hidden="true">↗</span></a>` : `<button class="project-link" data-action="pending" data-id="${project.id}">项目预览 <span class="pending-label">详情第二阶段补充</span></button>`}</div>${!project.cover || project.screenshots.length < 2 ? '<span class="stage-footnote">素材待补充</span>' : ''}</div>`;
}
function works() {
  document.title = 'Selected Works — Design Portfolio';
  app.innerHTML = `<main id="main" class="works-page"><h1 class="sr-only">Selected Works</h1><div class="project-stage" tabindex="0" role="region" aria-roledescription="轮播" aria-label="精选项目，使用左右方向键或纵向滚动切换"><div id="stage-content">${stageContent(data.projects[0])}</div><div class="stage-controls"><div class="project-indices" aria-label="选择项目">${data.projects.map((p, i) => `<button data-index="${i}" aria-label="项目 ${p.number}：${esc(p.title)}" aria-pressed="${i === 0}"><span>${p.number}</span><span class="index-line"></span></button>`).join('')}</div><div class="stage-arrows"><span id="project-count" aria-live="polite">01 <span>/ 04</span></span><button data-direction="-1" aria-label="上一个项目">←</button><button data-direction="1" aria-label="下一个项目">→</button></div></div></div></main>${dialogMarkup()}`;
  bindShared();
  document.querySelectorAll('[data-index]').forEach(button => button.addEventListener('click', () => selectProject(Number(button.dataset.index))));
  document.querySelectorAll('[data-direction]').forEach(button => button.addEventListener('click', () => selectProject(active + Number(button.dataset.direction))));
  const stage = document.querySelector('.project-stage');
  disposeStageTouch = mountStageTouch(stage.querySelector('.stage-art'));
  stage.addEventListener('keydown', event => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') { event.preventDefault(); selectProject(active + (event.key === 'ArrowRight' ? 1 : -1)); }
  });
  let wheelTotal = 0, lastWheel = 0, lockedUntil = 0;
  stage.addEventListener('wheel', event => {
    if (event.ctrlKey || matchMedia('(max-width: 760px)').matches || Math.abs(event.deltaY) < Math.abs(event.deltaX)) return;
    const now = performance.now();
    const direction = Math.sign(event.deltaY);
    // At either edge, allow the page to continue scrolling normally.
    if ((active === 0 && direction < 0) || (active === data.projects.length - 1 && direction > 0)) return;
    event.preventDefault();
    if (now < lockedUntil) return;
    if (now - lastWheel > 180) wheelTotal = 0;
    lastWheel = now;
    wheelTotal += event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? stage.clientHeight : 1);
    if (Math.abs(wheelTotal) > 100) { selectProject(active + direction); lockedUntil = now + 750; wheelTotal = 0; }
  }, { passive: false });

}
function beyond() {
  document.title = 'BEYOND THE SELECTED — Design Portfolio';
  app.innerHTML = `<div id="top"><main id="main"><section class="explorations beyond-page" id="explorations" aria-labelledby="exploration-title"><div class="exploration-heading"><div><h2 id="exploration-title">BEYOND<br><span class="serif-word">THE SELECTED.</span></h2></div><p>不止一种媒介，不止一种答案。<br>一些观察、尝试，与尚在生长的想法。</p></div><div class="filters" role="group" aria-label="筛选创作类别">${explorations.categories.map((c, i) => `<button data-filter="${esc(c)}" aria-pressed="${i === 0}">${esc(c)}</button>`).join('')}</div><div id="exploration-grid" class="exploration-grid"></div></section></main>${footer()}</div>${dialogMarkup()}`;
  renderExplorations('全部');
  bindShared();
  document.querySelectorAll('[data-filter]').forEach(button => button.addEventListener('click', () => {
    document.querySelectorAll('[data-filter]').forEach(b => b.setAttribute('aria-pressed', String(b === button)));
    renderExplorations(button.dataset.filter);
  }));
}
function selectProject(index) {
  active = (index + data.projects.length) % data.projects.length;
  const project = data.projects[active];
  const content = document.querySelector('#stage-content');
  disposeStageTouch();
  content.innerHTML = stageContent(project);
  document.querySelector('.project-stage').dataset.theme = project.theme;
  disposeStageTouch = mountStageTouch(content.querySelector('.stage-art'));
  document.querySelectorAll('[data-index]').forEach((b, i) => b.setAttribute('aria-pressed', String(i === active)));
  document.querySelector('#project-count').innerHTML = `${project.number} <span>/ 04</span><span class="sr-only"> ${esc(project.title)}</span>`;
}
function explorationVisual(item) {
  if (item.previewAnimation && asset(item.model)) return modelPreviewMarkup(item, asset(item.model), asset(item.image));
  if (asset(item.image)) return `<img src="${esc(asset(item.image))}" alt="${esc(item.imageAlt || item.title)}" loading="lazy" decoding="async" />`;
  return `<div class="exploration-placeholder"><span>${esc(item.kind)}</span></div>`;
}
function renderExplorations(category) {
  disposeExplorationPreviews();
  const all = category === '全部';
  const items = explorations.items.filter(item => all || item.category === category);
  const hasMedia = item => [item.image, item.model, item.video].some(asset);
  const works = items.filter(hasMedia);
  const pending = items.filter(item => !hasMedia(item));
  const gallery = document.querySelector('#exploration-grid');
  gallery.innerHTML = works.map(item => `
    <button class="exploration-item ${esc(item.size)} exploration-${esc(item.id)}" data-exploration="${esc(item.id)}" aria-label="查看${esc(item.title)}">
      <div class="exploration-image">${explorationVisual(item)}</div>
      <div class="exploration-info"><h3>${esc(item.title)}</h3><span>${esc(item.category)}</span></div>
    </button>
  `).join('');
  if (pending.length) {
    gallery.insertAdjacentHTML('beforeend', `
      <details class="exploration-pending"${works.length ? '' : ' open'}>
        <summary>待补充作品</summary>
        <ul>${pending.map(item => `<li><button data-exploration="${esc(item.id)}">${esc(item.title)}</button></li>`).join('')}</ul>
      </details>
    `);
  }
  disposeExplorationPreviews = mountModelPreviews(gallery);
  gallery.querySelectorAll('[data-exploration]').forEach(button => button.addEventListener('click', () => {
    const item = explorations.items.find(i => i.id === button.dataset.exploration);
    const modelURL = asset(item.model);
    const imageURL = asset(item.image);
    const demoURL = asset(item.demo);
    const demoLink = demoURL ? `<a class="exploration-demo" href="${esc(demoURL)}" target="_blank" rel="noopener noreferrer">体验在线 Demo <span aria-hidden="true">↗</span></a>` : '';
    const visual = modelURL ? modelMarkup(item, modelURL, imageURL) : imageURL ? `<img class="lightbox-image" src="${esc(imageURL)}" alt="${esc(item.imageAlt || item.title)}" />` : placeholder('作品大图待补充', `${item.id}/cover.webp`);
    openDialog(`<h2>${esc(item.title)}</h2>${demoLink}${visual}<p>${esc(item.description)}</p>${item.details?.length ? `<dl class="exploration-details">${item.details.map(detail => `<div><dt>${esc(detail.label)}</dt><dd>${esc(detail.value)}</dd></div>`).join('')}</dl>` : ''}${item.note ? `<p class="muted">${esc(item.note)}</p>` : ''}${asset(item.video) ? `<video controls playsinline preload="metadata" src="${esc(asset(item.video))}">你的浏览器不支持视频播放。</video>` : !item.image && !modelURL ? `<p class="muted">${['AIGC', '视频'].includes(item.category) ? '相关视频待补充。' : '当前为布局占位，不代表真实作品。'}</p>` : ''}`, false, Boolean(modelURL));
    if (modelURL) disposeDialogMedia = mountModelViewer(document.querySelector('#dialog-body'));
  }));
}
function resourceLinks(project) {
  if (project.resourceMode === 'case-study') {
    const files = project.protectedFiles || {};
    return `<a class="resource" href="#project-video"><span>观看演示</span><small>已有游戏录屏 · 无声</small></a><a class="resource" href="#process"><span>了解设计过程</span><small>从白板探索到双轮体验</small></a><div class="resource resource-document"><span>项目资料</span><small>已有版本 · 浏览器本机解密</small><div class="resource-document-actions">${files.document ? downloadButton(files.document, `路演材料 · ${project.documentInfo.pages} 页`) : ''}${files.download ? downloadButton(files.download, '项目文件') : ''}</div></div>`;
  }
  if (project.resourceMode === 'experience') {
    const demo = asset(project.resources.demo);
    return `${project.resources.video ? '<a class="resource" href="#project-video"><span>观看演示</span><small>实体产品展示</small></a>' : ''}${demo ? `<a class="resource" href="${esc(demo)}" target="_blank" rel="noopener noreferrer"><span>试玩游戏</span><small>网页交互原型 ↗</small></a>` : ''}<a class="resource" href="#background"><span>阅读设计过程</span><small>问题、方案与迭代</small></a>`;
  }
  const resources = [['demo', '在线体验', 'Demo'], ['document', '设计说明', 'PDF'], ['download', '项目文件', 'Download']];
  return resources.map(([key, label, type]) => {
    const privateFile = project.protectedFiles?.[key];
    if (privateFile && key === 'document') {
      const info = project.documentInfo;
      return `<div class="resource resource-document"><span>${esc(info?.title || label)}</span><small>PDF${info?.pages ? ` · ${esc(info.pages)} 页` : ''}</small><div class="resource-document-actions">${downloadButton(privateFile, '下载')}</div></div>`;
    }
    if (privateFile) return `<div class="resource"><span>${label}</span><small>${type}</small><div class="resource-document-actions">${downloadButton(privateFile, '下载')}</div></div>`;
    const url = asset(project.resources[key]);
    if (!url) return `<div class="resource resource-pending"><span>${label}</span><small>${type} · 待补充</small></div>`;
    const localDownload = ['download', 'document'].includes(key) && new URL(url).origin === location.origin;
    if (key === 'document' && project.documentInfo) {
      const info = project.documentInfo;
      return `<div class="resource resource-document"><span>${esc(info.title)}</span><small>PDF · ${esc(info.pages)} 页</small><div class="resource-document-actions"><a href="${esc(url)}" download="${esc(info.fileName)}" aria-label="下载${esc(info.title)} PDF">下载</a></div></div>`;
    }
    const info = key === 'download' ? project.downloadInfo : null;
    return `<a class="resource" href="${esc(url)}" ${localDownload ? 'download' : 'target="_blank" rel="noopener noreferrer"'}><span>${label}</span><small>${info ? `${esc(info.fileName)} · ${esc(info.provider)}` : type}</small>${info?.accessCode ? `<small class="resource-access-code">提取码：${esc(info.accessCode)}</small>` : ''}</a>`;
  }).join('');
}
function projectCover(project) {
  const url = asset(project.resources.video);
  if (!url || !/\.mp4$/i.test(new URL(url).pathname)) return `<figure class="case-cover ${project.cover ? 'has-artwork' : ''}">${media(project, 0, '项目封面', 'cover.webp')}<figcaption>${project.cover ? `${esc(project.title)} · 项目封面` : '封面素材预留位置 · 非真实项目画面'}</figcaption></figure>`;
  const info = project.videoInfo || {};
  const poster = asset(project.cover || info.poster);
  return `<figure id="project-video" class="case-cover has-artwork cover-player"><div class="cover-player-media"><video playsinline preload="none" data-video-src="${esc(url)}" ${poster ? `poster="${esc(poster)}"` : ''} ${info.width && info.height ? `width="${Number(info.width)}" height="${Number(info.height)}"` : ''} aria-label="${esc(info.title || `${project.title}演示视频`)}"></video><button type="button" class="cover-play" data-action="play-cover-video" aria-label="播放${esc(project.title)}演示视频"><span class="cover-play-icon" aria-hidden="true">▶</span><span>播放演示视频</span></button></div><figcaption><span>${esc(info.description || '项目演示视频')}</span><a href="${esc(url)}" target="_blank" rel="noopener noreferrer">单独打开视频</a></figcaption><p class="cover-play-status" role="status" hidden></p></figure>`;
}
function bindCoverVideo() {
  const player = document.querySelector('.cover-player');
  if (!player) return;
  const video = player.querySelector('video');
  const button = player.querySelector('.cover-play');
  const status = player.querySelector('.cover-play-status');
  button.addEventListener('click', async () => {
    button.hidden = true;
    status.hidden = true;
    video.controls = true;
    if (!video.getAttribute('src')) video.src = video.dataset.videoSrc;
    video.focus();
    try { await video.play(); }
    catch {
      status.textContent = '暂时无法开始播放，请使用播放器控件重试，或单独打开视频。';
      status.hidden = false;
    }
  });
  video.addEventListener('error', () => {
    status.textContent = '视频暂时无法加载，请检查网络后重试，或单独打开视频。';
    status.hidden = false;
  });
}
function bindCaseNavigation() {
  const links = [...document.querySelectorAll('.case-toc a[href^="#"]')];
  const entries = links.map(link => ({ link, section: document.getElementById(link.hash.slice(1)) })).filter(entry => entry.section);
  if (!entries.length) return;
  let scheduled = false;
  const update = () => {
    scheduled = false;
    const readingLine = Math.min(160, innerHeight * 0.25);
    let current = entries[0];
    for (const entry of entries) {
      if (entry.section.getBoundingClientRect().top <= readingLine) current = entry;
      else break;
    }
    for (const entry of entries) {
      if (entry === current) entry.link.setAttribute('aria-current', 'location');
      else entry.link.removeAttribute('aria-current');
    }
  };
  const schedule = () => {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(update);
  };
  addEventListener('scroll', schedule, { passive: true });
  addEventListener('resize', schedule, { passive: true });
  addEventListener('hashchange', schedule);
  addEventListener('pageshow', schedule);
  const observer = new ResizeObserver(schedule);
  entries.forEach(entry => observer.observe(entry.section));
  schedule();
}
function projectGallery(project, ids) {
  const images = ids.map(id => project.artwork?.find(item => item.id === id)).filter(Boolean);
  return `<div class="project-gallery${images.length === 1 ? ' project-gallery-single' : ''}">${images.map(item => `<figure><button class="project-image-button" data-action="project-image" data-project="${project.id}" data-image="${item.id}" aria-label="放大查看${esc(item.title)}"><img src="${esc(asset(item.src))}" alt="${esc(item.alt)}" width="${item.width}" height="${item.height}" loading="lazy" decoding="async" /><span class="image-zoom-hint">放大查看</span></button><figcaption>${esc(item.title)}</figcaption></figure>`).join('')}</div>`;
}
function caseSection(project, section) {
  const points = section.points?.length ? `<dl class="case-points">${section.points.map(point => `<div><dt>${esc(point.title)}</dt><dd>${esc(point.body)}</dd></div>`).join('')}</dl>` : '';
  const cards = section.cards?.length ? `<ul class="case-insight-cards">${section.cards.map(card => `<li><h3>${esc(card.title)}</h3><p>${esc(card.body)}</p></li>`).join('')}</ul>` : '';
  let visuals = '';
  if (section.imageIds?.length) visuals += `${section.galleryTitle ? `<h3 class="gallery-heading">${esc(section.galleryTitle)}</h3>` : ''}${projectGallery(project, section.imageIds)}`;
  else if (section.id === 'process' && !section.points) visuals += `<div class="process-pair">${project.processImages.length ? project.processImages.map((path, n) => `<img src="${esc(asset(path) || '')}" loading="lazy" alt="设计过程 ${n + 1}" />`).join('') : placeholder('研究与流程', 'process-01.webp') + placeholder('原型与迭代', 'process-02.webp')}</div>`;
  if (section.endingIds?.length) visuals += `<details class="project-disclosure"><summary>查看分支结局 <span>含剧透</span></summary>${projectGallery(project, section.endingIds)}</details>`;
  else if (section.id === 'outcome') visuals += `<div class="outcome-image">${media(project, 1, '最终体验画面', 'screen-01.webp')}</div>`;
  if (section.boardId) visuals += `<details class="project-disclosure project-board"><summary>查看完整项目展板</summary>${projectGallery(project, [section.boardId])}</details>`;
  const comparison = section.comparison ? `<div class="comparison-scroll" tabindex="0" role="region" aria-label="${esc(section.comparison.caption)}，可横向滚动"><table class="case-comparison"><caption>${esc(section.comparison.caption)}</caption><thead><tr>${section.comparison.columns.map(column => `<th scope="col">${esc(column)}</th>`).join('')}</tr></thead><tbody>${section.comparison.rows.map(row => `<tr><th scope="row">${esc(row[0])}</th>${row.slice(1).map(cell => `<td>${esc(cell)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : '';
  const flow = section.flow?.length ? `<h3 class="gallery-heading">核心操作流程</h3><ol class="case-flow">${section.flow.map(step => `<li><span>${esc(step.title)}</span><small>${esc(step.channel)}</small></li>`).join('')}</ol>` : '';
  const systemFlow = section.systemFlow?.length ? `<figure class="case-system" aria-labelledby="${section.id}-system-title"><figcaption id="${section.id}-system-title">从动作到反馈的系统链路</figcaption><ol>${section.systemFlow.map((step, index) => `<li><span class="system-step-number" aria-hidden="true">${String(index + 1).padStart(2, '0')}</span><strong>${esc(step.title)}</strong><span>${esc(step.body)}</span></li>`).join('')}</ol></figure>` : '';
  const researchMap = section.researchMap ? researchMapMarkup(section.id, section.researchMap, esc) : '';
  const quote = section.quote ? `<blockquote class="case-insight">${esc(section.quote)}</blockquote>` : '';
  const diagram = section.diagram ? `<figure class="case-flowchart"${section.diagram.animation === 'firmware' ? ' data-animated-firmware' : ''}><figcaption><span>${esc(section.diagram.title)}</span><a href="${esc(asset(section.diagram.src))}" target="_blank" rel="noopener noreferrer">查看静态原图 ↗</a></figcaption><div class="flowchart-scroll" tabindex="0" role="region" aria-label="${esc(section.diagram.title)}，窄屏可横向滚动"><img src="${esc(asset(section.diagram.src))}" alt="${esc(section.diagram.alt)}" width="${Number(section.diagram.width)}" height="${Number(section.diagram.height)}" loading="lazy" /></div></figure>` : '';
  const documentURL = asset(project.resources.document);
  const source = section.source ? (project.protectedFiles?.document ? `<p class="case-source">${downloadButton(project.protectedFiles.document, section.source.label, { mode: 'view', page: section.source.page, className: 'case-source-button' })}</p>` : documentURL ? `<p class="case-source"><a href="${esc(documentURL)}#page=${Number(section.source.page)}" target="_blank" rel="noopener noreferrer">${esc(section.source.label)}</a></p>` : '') : '';
  return `<section id="${section.id}" class="case-section"><h2>${esc(section.title)}</h2><p>${esc(section.body || section.prompt)}</p>${cards}${comparison}${quote}${flow}${systemFlow}${researchMap}${points}${visuals}${diagram}${source}</section>`;
}
function detail() {
  const id = new URLSearchParams(location.search).get('id') || 'human-ai-ethics';
  const project = data.projects.find(p => p.id === id && p.detailReady);
  if (!project) { app.innerHTML = `<main id="main" class="not-found"><h1>项目尚未开放</h1><p>其余项目详情将在第二阶段补充。</p><a href="${base}works.html">返回作品首页</a></main>${dialogMarkup()}`; bindShared(); return; }
  document.title = `${project.title} — Design Portfolio`;
  const hasResources = Object.values(project.resources).some(Boolean) || Object.values(project.protectedFiles || {}).some(Boolean);
  const resources = hasResources ? `<div class="resource-bar" aria-label="项目体验与资料">${resourceLinks(project)}</div>` : '';
  app.innerHTML = `<div id="top">
    <main id="main" class="case-main">
      <a class="back-link" href="${base}works.html">← ALL WORKS</a>
      <aside class="case-toc-rail"><nav class="case-toc" aria-label="项目目录">
        <span class="tiny-label">项目目录</span>
        <a href="#overview"><span>00</span> 项目概览</a>
        ${project.caseStudy.map((section, index) => `<a href="#${section.id}"><span>0${index + 1}</span> ${esc(section.label)}</a>`).join('')}
        ${hasResources ? `<a href="#experience"><span>${String(project.caseStudy.length + 1).padStart(2, '0')}</span> 体验与资料</a>` : ''}
      </nav></aside>
      <section id="overview" class="case-hero">
        <h1>${esc(project.title)}</h1>
        ${project.subtitle ? `<p class="case-project-kind">${esc(project.subtitle)}</p>` : ''}
        <p class="case-subtitle">${esc(project.englishTitle)}</p>
        <p class="case-summary">${esc(project.summary)}</p>
        <div class="case-meta">
          <div><span>项目时间</span><strong>${esc(project.time || '待补充')}</strong></div>
          <div><span>项目类型</span><strong>${esc(project.category)}</strong></div>
          <div><span>我的角色</span><strong>${esc(project.role || '待补充')}</strong></div>
        </div>
        ${project.statusNote ? `<p class="case-status-note">${esc(project.statusNote)}</p>` : ''}
        ${resources}
      </section>
      ${projectCover(project)}
      <div class="case-body">
        <div class="case-sections">
          ${project.caseStudy.map(section => caseSection(project, section)).join('')}
          ${hasResources ? `<section id="experience" class="case-section">
            <h2>亲自体验，了解更多。</h2>
            <p>${esc(project.experienceNote || '点击上方封面可观看项目演示，通过下方入口获取项目文件；未提供的资源已标注待补充。')}</p>
            ${resources}
          </section>` : ''}
        </div>
      </div>
      <a href="${base}works.html" class="case-return">返回精选项目 <span aria-hidden="true">↗</span></a>
    </main>${footer()}
  </div>${dialogMarkup()}`;
  bindShared();
  bindCoverVideo();
  bindCaseNavigation();
  mountResearchMaps(app);
  mountFirmwareFlowcharts(app);
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'instant' });
}
function dialogMarkup() { return `<dialog class="content-dialog" aria-labelledby="dialog-title"><button class="dialog-close" aria-label="关闭弹窗">×</button><div id="dialog-body"></div></dialog>`; }
function openDialog(html, image = false, model = false) {
  disposeDialogMedia();
  disposeDialogMedia = () => {};
  lastFocus = document.activeElement;
  const dialog = document.querySelector('dialog.content-dialog');
  dialog.classList.toggle('artwork-dialog', image);
  dialog.classList.toggle('model-dialog', model);
  document.querySelector('#dialog-body').innerHTML = html;
  const heading = document.querySelector('#dialog-body h2');
  if (heading) heading.id = 'dialog-title';
  dialog.showModal();
}
function bindShared() {
  const dialog = document.querySelector('dialog.content-dialog');
  dialog.querySelector('.dialog-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => { if (event.target === dialog) { const rect = dialog.getBoundingClientRect(); if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close(); } });
  dialog.addEventListener('close', () => { disposeDialogMedia(); disposeDialogMedia = () => {}; dialog.querySelectorAll('video').forEach(video => video.pause()); lastFocus?.focus(); });
  app.addEventListener('click', event => {
    const button = event.target.closest('[data-action]');
    if (!button) return;
    if (button.dataset.action === 'project-image') {
      const project = data.projects.find(item => item.id === button.dataset.project);
      const artwork = project?.artwork?.find(item => item.id === button.dataset.image);
      if (!artwork || !asset(artwork.src)) return;
      openDialog(`<h2>${esc(artwork.title)}</h2><a class="text-link" href="${esc(asset(artwork.src))}" target="_blank" rel="noopener noreferrer">查看原尺寸图片</a><img class="project-full-image" src="${esc(asset(artwork.src))}" alt="${esc(artwork.alt)}" width="${artwork.width}" height="${artwork.height}" decoding="async" />`, true);
    }
    if (button.dataset.action === 'pending') {
      const project = data.projects.find(p => p.id === button.dataset.id);
      openDialog(`<h2>${esc(project.title)}</h2><p>${esc(project.summary)}</p><div class="dialog-note">详情将在第二阶段补充。当前仅展示项目索引，尚未提供项目画面及体验链接。</div>`);
    }
  });
}
async function init() {
  try {
    const response = await fetch(`${base}data/projects.json`);
    if (!response.ok) throw new Error('Content unavailable');
    data = await response.json();
    if (location.pathname.endsWith('project.html')) detail();
    else if (location.pathname.endsWith('works.html')) works();
    else if (location.pathname.endsWith('beyond.html')) {
      const explorationResponse = await fetch(`${base}data/explorations.json`);
      if (!explorationResponse.ok) throw new Error('Explorations unavailable');
      explorations = await explorationResponse.json();
      beyond();
    }
    else if (location.pathname.endsWith('cv.html')) {
      const resumeResponse = await fetch(`${base}data/resume.json`);
      if (!resumeResponse.ok) throw new Error('Resume unavailable');
      cv(await resumeResponse.json());
    }
    else home();
  } catch (error) {
    console.error(error);
    app.innerHTML = `<main class="not-found"><h1>内容暂时未能加载</h1><p>请检查网络后刷新页面。</p><button onclick="location.reload()">重新加载</button></main>`;
  }
  const page = location.pathname.split('/').pop();
  const current = page === 'project.html' ? 'works' : page.replace(/\.html$/, '');
  if (modules.some(module => module.id === current)) {
    mountEdgeNavigation({ container: app, base, modules, current });
  }
  mountDownloadDialog();
}
init();

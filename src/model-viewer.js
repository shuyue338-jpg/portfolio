const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let component;
export function loadModelViewer() {
  component ??= import('@google/model-viewer').catch(error => { component = null; throw error; });
  return component;
}

export function modelMarkup(item, url, poster) {
  return `<div class="model-exploration" data-model-url="${esc(url)}"><div class="model-stage" aria-busy="true"><img class="model-fallback" src="${esc(poster)}" alt="${esc(item.modelAlt || item.title)}" /><model-viewer alt="${esc(item.modelAlt || item.title)}" camera-controls touch-action="none" interaction-prompt="none" environment-image="neutral" tone-mapping="neutral" shadow-intensity="0.55" shadow-softness="1" exposure="0.9" camera-orbit="35deg 65deg 110%" min-camera-orbit="auto 0deg 40%" max-camera-orbit="auto 180deg 250%" loading="eager" reveal="auto" tabindex="0" aria-describedby="model-help" hidden></model-viewer><p class="model-status" role="status">正在加载三维模型…</p></div><div class="model-toolbar"><p id="model-help">拖动旋转 · 滚轮或双指缩放 · 方向键调整视角</p><div><button type="button" data-model-reset disabled>重置视角</button><button type="button" data-model-fullscreen disabled>全屏查看</button></div></div></div>`;
}

export function mountModelViewer(container) {
  const host = container.querySelector('.model-exploration');
  if (!host) return () => {};
  const stage = host.querySelector('.model-stage');
  const viewer = host.querySelector('model-viewer');
  const fallback = host.querySelector('.model-fallback');
  const status = host.querySelector('.model-status');
  const reset = host.querySelector('[data-model-reset]');
  const fullscreen = host.querySelector('[data-model-fullscreen]');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const events = new AbortController();
  let disposed = false;
  const fail = () => {
    if (disposed) return;
    stage.setAttribute('aria-busy', 'false');
    viewer.hidden = true;
    fallback.hidden = false;
    reset.disabled = true;
    fullscreen.disabled = true;
    status.hidden = false;
    status.textContent = '三维模型暂时无法显示，已保留原始预览图。请使用支持 WebGL 的浏览器并刷新重试。';
  };
  viewer.addEventListener('load', () => {
    if (disposed) return;
    stage.setAttribute('aria-busy', 'false');
    fallback.hidden = true;
    status.hidden = true;
    reset.disabled = false;
    fullscreen.disabled = !host.requestFullscreen || !document.fullscreenEnabled;
  }, { signal: events.signal });
  viewer.addEventListener('error', fail, { signal: events.signal });
  reset.addEventListener('click', async () => {
    viewer.cameraOrbit = '35deg 65deg 110%';
    viewer.cameraTarget = 'auto auto auto';
    viewer.fieldOfView = 'auto';
    await viewer.updateFraming();
    if (disposed) return;
    if (reducedMotion) viewer.jumpCameraToGoal();
  }, { signal: events.signal });
  fullscreen.addEventListener('click', async () => {
    try {
      if (document.fullscreenElement === host) await document.exitFullscreen();
      else await host.requestFullscreen();
    } catch {
      status.hidden = false;
      status.textContent = '当前浏览器无法进入全屏，可继续在此旋转和缩放模型。';
    }
  }, { signal: events.signal });
  document.addEventListener('fullscreenchange', () => {
    fullscreen.textContent = document.fullscreenElement === host ? '退出全屏' : '全屏查看';
  }, { signal: events.signal });
  loadModelViewer().then(() => {
    if (disposed || !host.isConnected) return;
    viewer.hidden = false;
    viewer.src = host.dataset.modelUrl;
  }).catch(fail);
  return () => {
    disposed = true;
    events.abort();
    if (document.fullscreenElement === host) document.exitFullscreen().catch(() => {});
    viewer.removeAttribute('src');
    viewer.remove();
  };
}

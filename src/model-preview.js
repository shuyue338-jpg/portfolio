import { loadModelViewer } from './model-viewer.js';
import { advanceLid } from './lid-motion.js';
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function modelPreviewMarkup(item, url, poster) {
  return `<div class="model-card-preview" data-preview-src="${esc(url)}"><img class="model-card-fallback" src="${esc(poster)}" alt="" loading="lazy" hidden /><model-viewer aria-hidden="true" tabindex="-1" interaction-prompt="none" environment-image="neutral" tone-mapping="neutral" exposure="0.9" shadow-intensity="0.55" shadow-softness="1" camera-orbit="35deg 65deg 0.23m" camera-target="0m 0.045m 0m" field-of-view="30deg" animation-name="${esc(item.previewAnimation)}" animation-crossfade-duration="0" loading="eager" reveal="auto"></model-viewer><span class="model-preview-status">正在加载模型…</span></div>`;
}

export function mountModelPreviews(container) {
  const disposers = [];
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      observer.unobserve(entry.target);
      entry.target.dispatchEvent(new Event('load-preview'));
    }
  }, { rootMargin: '160px' });
  container.querySelectorAll('.model-card-preview').forEach(host => {
    const card = host.closest('[data-exploration]');
    const viewer = host.querySelector('model-viewer');
    const fallback = host.querySelector('.model-card-fallback');
    const status = host.querySelector('.model-preview-status');
    const events = new AbortController();
    let disposed = false, loaded = false, hovering = false, focused = false, progress = 0, velocity = 0, target = 0, frame = 0, lastTime = 0;
    const pose = value => { progress = value; viewer.currentTime = Math.max(0, Math.min(value, 1)) * 0.85 * (viewer.duration || 1); };
    const tick = now => {
      const seconds = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;
      const state = advanceLid({ position: progress, velocity }, target, seconds);
      velocity = state.velocity;
      pose(state.position);
      if (Math.abs(target - progress) < 0.0003 && Math.abs(velocity) < 0.002) {
        pose(target);
        velocity = 0;
        frame = 0;
      } else frame = requestAnimationFrame(tick);
    };
    const animate = () => {
      if (!loaded || disposed) return;
      target = hovering || focused ? 1 : 0;
      if (reducedMotion.matches) {
        cancelAnimationFrame(frame);
        frame = 0;
        velocity = 0;
        pose(target);
        return;
      }
      if (frame || (progress === target && velocity === 0)) return;
      lastTime = performance.now();
      frame = requestAnimationFrame(tick);
    };
    card.addEventListener('pointerenter', event => { if (event.pointerType !== 'touch' && finePointer.matches) { hovering = true; animate(); } }, { signal: events.signal });
    card.addEventListener('pointerleave', () => { hovering = false; animate(); }, { signal: events.signal });
    card.addEventListener('focusin', () => { focused = true; animate(); }, { signal: events.signal });
    card.addEventListener('focusout', event => { if (!card.contains(event.relatedTarget)) { focused = false; animate(); } }, { signal: events.signal });
    reducedMotion.addEventListener('change', animate, { signal: events.signal });
    viewer.addEventListener('load', () => {
      if (disposed) return;
      loaded = true;
      viewer.pause();
      pose(0);
      status.hidden = true;
      hovering = finePointer.matches && card.matches(':hover');
      animate();
    }, { signal: events.signal });
    const fail = () => {
      if (disposed) return;
      loaded = false;
      cancelAnimationFrame(frame);
      viewer.hidden = true;
      fallback.hidden = false;
      status.hidden = true;
    };
    viewer.addEventListener('error', fail, { signal: events.signal });
    host.addEventListener('load-preview', () => {
      loadModelViewer().then(() => { if (!disposed && host.isConnected) viewer.src = host.dataset.previewSrc; }).catch(fail);
    }, { once: true, signal: events.signal });
    observer.observe(host);
    disposers.push(() => { disposed = true; cancelAnimationFrame(frame); events.abort(); viewer.removeAttribute('src'); viewer.remove(); });
  });
  return () => { observer.disconnect(); disposers.forEach(dispose => dispose()); };
}

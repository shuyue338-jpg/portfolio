export function mountEdgeNavigation({ container, base, modules, current }) {
  const root = document.createElement('div');
  root.className = 'edge-navigation';
  root.innerHTML = `<button class="edge-nav-toggle" aria-label="打开页面导航" aria-controls="edge-nav-panel" aria-expanded="false"><svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M4 5h12M4 10h12M4 15h12" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg></button><div class="edge-nav-panel" id="edge-nav-panel" inert><div class="edge-nav-heading"><a href="${base}" class="edge-nav-home">返回首页</a><button class="edge-nav-close" aria-label="收起导航">×</button></div><nav aria-label="页面导航">${modules.map(module => `<a href="${base}${module.id}.html" ${module.id === current ? 'aria-current="page"' : ''}><span>${module.title}</span><small>${module.description}</small></a>`).join('')}</nav></div>`;
  container.prepend(root);

  const toggle = root.querySelector('.edge-nav-toggle');
  const panel = root.querySelector('.edge-nav-panel');
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
  let open = false;
  let hovering = false;
  let closeTimer;

  function setOpen(value) {
    clearTimeout(closeTimer);
    open = value;
    root.classList.toggle('is-open', value);
    toggle.setAttribute('aria-expanded', String(value));
    toggle.setAttribute('aria-label', value ? '收起页面导航' : '打开页面导航');
    panel.inert = !value;
  }
  function close() {
    // Move focus out before making the panel inert; close after focusin fires.
    if (panel.contains(document.activeElement)) toggle.focus({ preventScroll: true });
    setOpen(false);
  }

  root.addEventListener('pointerenter', event => {
    if (!finePointer.matches || event.pointerType === 'touch') return;
    hovering = true;
    setOpen(true);
  });
  root.addEventListener('pointerleave', () => {
    hovering = false;
    closeTimer = setTimeout(() => {
      if (!root.contains(document.activeElement)) setOpen(false);
    }, 180);
  });
  toggle.addEventListener('click', () => open ? close() : setOpen(true));
  root.querySelector('.edge-nav-close').addEventListener('click', close);
  root.addEventListener('focusin', event => {
    if (event.target.matches(':focus-visible') || panel.contains(event.target)) setOpen(true);
  });
  root.addEventListener('focusout', () => {
    queueMicrotask(() => {
      if (!root.contains(document.activeElement) && !hovering) setOpen(false);
    });
  });
  document.addEventListener('keydown', event => {
    if (open && event.key === 'Escape' && !document.querySelector('dialog[open]')) {
      event.preventDefault();
      close();
    }
  });
  document.addEventListener('pointerdown', event => {
    if (open && !root.contains(event.target)) close();
  });
}

// The portfolio buttons use the game's existing keyboard adapter, including
// its hardware ownership checks and keyboard source label in saved sessions.
(function () {
  const buttons = [...document.querySelectorAll('[data-demo-key]')];
  const active = new Map();
  function key(button, type) {
    const value = button.dataset.demoKey;
    document.dispatchEvent(new KeyboardEvent(type, { key: value, code: 'Digit' + value, bubbles: true, cancelable: true }));
  }
  function release(button) {
    if (!active.has(button)) return;
    active.delete(button);
    button.setAttribute('aria-pressed', 'false');
    key(button, 'keyup');
  }
  function releaseAll() { buttons.forEach(release); }
  buttons.forEach(button => {
    button.setAttribute('aria-pressed', 'false');
    button.addEventListener('pointerdown', event => {
      if (event.button !== 0 || active.has(button)) return;
      event.preventDefault();
      releaseAll();
      button.setPointerCapture(event.pointerId);
      active.set(button, event.pointerId);
      button.setAttribute('aria-pressed', 'true');
      key(button, 'keydown');
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(type => button.addEventListener(type, () => release(button)));
    button.addEventListener('keydown', event => {
      if (![' ', 'Enter'].includes(event.key)) return;
      event.preventDefault();
      if (event.repeat || active.has(button)) return;
      releaseAll(); active.set(button, null);
      button.setAttribute('aria-pressed', 'true'); key(button, 'keydown');
    });
    button.addEventListener('keyup', event => { if ([' ', 'Enter'].includes(event.key)) { event.preventDefault(); release(button); } });
    button.addEventListener('blur', () => release(button));
    button.addEventListener('contextmenu', event => event.preventDefault());
  });
  window.addEventListener('blur', releaseAll);
  window.addEventListener('pagehide', releaseAll);
  document.addEventListener('visibilitychange', () => { if (document.hidden) releaseAll(); });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') document.querySelector('.portfolio-nav details').open = false;
  });
})();

/* Additive compatibility layer. The original input.js and document event contract stay intact. */
(function () {
  "use strict";
  let current = null, confirmed = false;
  const sources = new Set();
  const heldKeys = new Map();
  let keyboardEpoch = 0;
  function clearHeldKeys() { heldKeys.clear(); keyboardEpoch += 1; }
  function sourceOf(action) {
    if (action.source) return action.source;
    return document.documentElement.dataset.inputAction === action.id ? "keyboard" : "hardware";
  }
  function observe(event) {
    const action = event.detail && event.detail.action;
    if (!action || !["mouth", "resist", "blow"].includes(action.id)) return;
    const source = sourceOf(action);
    if (event.type !== "actioninputend" && source !== "keyboard") clearHeldKeys();
    sources.add(source);
    if (Object.isExtensible(action) && !action.source) action.source = source;
    if (event.type === "actioninputend" || !action.active) {
      current = null; confirmed = false; return;
    }
    if (event.type === "actioninputstart" || !current || current.id !== action.id) confirmed = false;
    current = Object.assign({}, action);
    // Keyboard/older adapters may already emit hold. Let their synchronous hold win.
    if (!confirmed && Number(action.continuousSec) >= 0.6) {
      const sample = current;
      queueMicrotask(function () {
        if (confirmed || current !== sample) return;
        confirmed = true;
        document.dispatchEvent(new CustomEvent("actioninputhold", { detail: { action: sample, snapshot: { active: sample } } }));
      });
    }
    const card = document.querySelector('.calibration-action[data-calibration-name="' + action.id + '"][data-locked="false"][data-tried="false"]');
    if (card) card.style.setProperty("--input-progress", Math.min(1, Number(action.continuousSec) / 0.6));
  }
  ["actioninputstart", "actioninputtick", "actioninputend"].forEach(function (name) { document.addEventListener(name, observe, true); });
  document.addEventListener("actioninputhold", function () { confirmed = true; }, true);
  document.addEventListener("app:navigate", function () { sources.clear(); clearHeldKeys(); });

  // Keep using the original adapter's events and clock. Releasing an overriding
  // action should reveal a key that is still physically held, as it does in a game.
  const keyboard = window.ActionInput;
  if (keyboard) {
    const actions = new Map();
    const releases = new WeakMap();
    keyboard.ACTIONS.forEach(function (action) {
      action.codes.forEach(function (code) { actions.set(code, action.id); });
      actions.set(String(action.index + 1), action.id);
    });
    function keyOf(event) {
      const id = actions.get(event.code) || actions.get(event.key);
      return id ? { id: id, code: event.code || event.key, key: event.key, location: event.location } : null;
    }
    window.addEventListener("keydown", function (event) {
      const key = keyOf(event);
      if (!event.isTrusted || event.repeat || !key) return;
      heldKeys.delete(key.code);
      heldKeys.set(key.code, key);
    }, true);
    window.addEventListener("keyup", function (event) {
      const key = keyOf(event);
      if (!event.isTrusted || !key) return;
      const wasHeld = heldKeys.delete(key.code);
      const active = keyboard.snapshot().active;
      if (!wasHeld || !active || active.id !== key.id) return;
      releases.set(event, keyboardEpoch);
    }, true);
    window.addEventListener("keyup", function (event) {
      if (!releases.has(event)) return;
      const epoch = releases.get(event);
      // The original document handler first releases its active channel. A
      // matching alias still held keeps that channel active and needs no restart.
      queueMicrotask(function () {
        if (epoch !== keyboardEpoch || document.hidden || keyboard.snapshot().active) return;
        const remaining = Array.from(heldKeys.values()).pop();
        if (!remaining) return;
        document.dispatchEvent(new KeyboardEvent("keydown", {
          code: remaining.code, key: remaining.key, location: remaining.location,
          bubbles: true, cancelable: true, repeat: false,
        }));
      });
    });
    window.addEventListener("blur", clearHeldKeys, true);
    document.addEventListener("visibilitychange", function () { if (document.hidden) clearHeldKeys(); }, true);
    const releaseAll = keyboard.releaseAll;
    keyboard.releaseAll = function () { clearHeldKeys(); return releaseAll.apply(this, arguments); };
  }
  window.InputCompatibility = {
    version: 1,
    snapshot: function () { return current && Object.assign({}, current); },
    source: function () {
      if (sources.size === 1) return Array.from(sources)[0];
      return sources.size === 2 && sources.has("hardware") && sources.has("keyboard") ? "mixed" : "unknown";
    },
  };
})();

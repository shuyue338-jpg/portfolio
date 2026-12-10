(function () {
  "use strict";
  const images = new Map();
  const fonts = new Map();
  const LIMIT_MS = 4000;

  function image(url) {
    if (!images.has(url)) {
      const element = new Image();
      const entry = { element: element, done: false, ok: false };
      entry.promise = new Promise(function (resolve) {
        function finish(ok) { entry.done = true; entry.ok = ok; resolve(ok); }
        element.onload = function () {
          if (element.decode) element.decode().then(function () { finish(true); }, function () { finish(element.naturalWidth > 0); });
          else finish(true);
        };
        element.onerror = function () { finish(false); };
        element.src = url;
      });
      images.set(url, entry);
    }
    return images.get(url);
  }

  function font(name) {
    if (!fonts.has(name)) {
      const entry = { done: false, ok: false };
      entry.promise = document.fonts.load('16px "' + name + '"').then(function () {
        entry.done = true; entry.ok = true; return true;
      }, function () { entry.done = true; return false; });
      fonts.set(name, entry);
    }
    return fonts.get(name);
  }

  function gather(root, urls) {
    if (!root) return;
    root.querySelectorAll("img[src],video[poster]").forEach(function (element) {
      const url = element.getAttribute(element.tagName === "VIDEO" ? "poster" : "src");
      if (url) urls.add(url);
    });
  }

  function plan(screenId, context, root) {
    const urls = new Set();
    const families = screenId === "c1" ? ["GG-DingDing", "GG-QiHei"] : ["GG-YueHei", "GG-LangQian", "GG-QiHei", "GG-ABeeZee", "LevelRounded"];
    const chapter = /^c3-([123])$/.exec(screenId);
    const play = /^c3-([123])-([135])$/.exec(screenId);
    if (screenId === "c1") urls.add("assets/video/开屏图动画-封面.webp");
    if (/^c2(?:-|$)/.test(screenId)) {
      urls.add("assets/video/主界面底图动画-封面.webp");
      if (screenId !== "c2-3") urls.add("assets/主角-小海豚 定稿.webp");
    }
    if (/^p[123]$/.test(screenId)) urls.add("assets/video/家长端底图动画-封面.webp");
    if (screenId === "c2") [1, 2, 3].forEach(function (id) { urls.add("assets/海域" + id + "预览.webp"); });
    if (chapter) {
      const sea = Number(chapter[1]);
      urls.add("assets/video/海域" + sea + "底图动画-封面.webp");
      [1, 2, 3].forEach(function (level) { urls.add("assets/levels/level-" + String((sea - 1) * 3 + level).padStart(2, "0") + "/environment/background-loop.webp"); });
    }
    if (play) {
      const id = (Number(play[1]) - 1) * 3 + (Number(play[2]) + 1) / 2;
      const config = window.LEVEL_VISUAL_CONFIGS[id];
      const background = config.asset + "background-loop.webp";
      // The common markup starts with level 1; set the actual background before
      // preparing it, so another chapter never flashes level 1's picture.
      if (root) root.querySelectorAll(".ocean__background").forEach(function (element) { element.src = background; });
      urls.add(background);
      urls.add(config.asset+'background-join.webp');
      urls.add('assets/encounters/pearl.webp');
      urls.add("assets/hero/states/dolphin-01-ready.webp");
      const accents = { 1: ["seaweed-blue", "seaweed-mint"], 2: ["coral-lilac", "coral-purple"], 3: ["coral-lilac", "coral-purple"], 4: ["seaweed-blue", "seaweed-mint"], 5: ["seaweed-blue", "seaweed-mint"], 6: ["coral-lilac", "coral-purple"] };
      (accents[id] || []).forEach(function (name) { urls.add(config.asset + name + ".webp"); });
      if (window.EncounterScenes) {
        const first = config.rounds.flat().findIndex(function (token) { return token[0] !== "M"; });
        const preview = document.createElement("div");
        window.EncounterScenes.decorate(preview, { levelId: id, stepIndex: first });
        gather(preview, urls);
      }
    }
    gather(root, urls);
    return Array.from(urls).map(image).concat(families.map(font));
  }

  function prepare(screenId, context, root) {
    const entries = plan(screenId, context || {}, root);
    const ready = entries.every(function (entry) { return entry.done || entry.expired; });
    function result(timedOut) {
      return { state: timedOut || entries.some(function (entry) { return !entry.ok; }) ? "degraded" : "ready", timedOut: Boolean(timedOut) };
    }
    const promise = ready ? Promise.resolve(result(false)) : new Promise(function (resolve) {
      let finished = false;
      function finish(timedOut) {
        if (finished) return;
        finished = true;
        window.clearTimeout(timer);
        // A preflight and its following navigation share one timeout budget.
        // Late downloads still update the cache, but never impose a second wait.
        if (timedOut) entries.forEach(function (entry) { if (!entry.done) entry.expired = true; });
        resolve(result(timedOut));
      }
      const timer = window.setTimeout(function () { finish(true); }, LIMIT_MS);
      Promise.all(entries.map(function (entry) { return entry.promise; })).then(function () { finish(false); });
    });
    return { ready: ready, promise: promise };
  }

  window.ScreenResources = { prepare: prepare };
})();

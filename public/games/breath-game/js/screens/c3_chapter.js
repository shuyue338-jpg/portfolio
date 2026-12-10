(function () {
  "use strict";

  let leaving = false;
  let leaveTimer = null;

  function teardown() {
    document.removeEventListener("click", onLevelClick, false);
    window.clearTimeout(leaveTimer);
    leaveTimer = null;
    leaving = false;
  }

  function mount() {
    teardown();
    const root = document.querySelector("#screen-root > .scr-c3:not(.screen-ghost)");
    if (!root) return;
    document.addEventListener("click", onLevelClick, false);
    window.SeaUI.bindRingFocus(root);
  }

  function leave(ring, seaIndex, levelIndex) {
    if (leaving) return;
    const scr = ring.closest(".scr-c3");
    if (!scr) {
      window.App.startLevel(seaIndex, levelIndex);
      return;
    }
    leaving = true;
    ring.classList.add("is-focus");
    scr.classList.add("is-leaving");

    /* 读 CSS 里的时长，而不是写死 240。
       prefers-reduced-motion 会把它压到 1ms，JS 的定时器跟着一起变短。 */
    let ms = parseFloat(
      window.getComputedStyle(scr).getPropertyValue("--c3-focus-dur"),
    );
    if (!(ms > 0)) ms = 240;

    leaveTimer = window.setTimeout(function () {
      leaveTimer = null;
      if (scr.isConnected && window.App.getScreen() === window.SeaUI.seaScreenId(seaIndex) && !window.App.getCurrentOverlay()) {
        window.App.startLevel(seaIndex, levelIndex);
      }
      /* 校准关闭后直接回到可交互的圆环，不保留退场态或移除点击监听。 */
      scr.classList.remove("is-leaving");
      ring.classList.remove("is-focus");
      leaving = false;
    }, ms);
  }

  function onLevelClick(event) {
    const ring =
      event.target.closest && event.target.closest(".c3-ring[data-c3-level]");
    if (!ring || ring.disabled || ring.closest(".screen-ghost") || window.App.getCurrentOverlay()) return;
    const seaIndex = Number(ring.dataset.c3Sea);
    const levelIndex = Number(ring.dataset.c3Level);
    if (
      !Number.isInteger(seaIndex) ||
      seaIndex < 0 ||
      seaIndex >= window.CONFIG.PLAYABLE_SEAS
    ) {
      return;
    }
    if (
      !Number.isInteger(levelIndex) ||
      levelIndex < 0 ||
      levelIndex >= window.App.LEVELS.length
    ) {
      return;
    }
    if (!window.App.isLevelUnlocked(seaIndex, levelIndex)) return;
    leave(ring, seaIndex, levelIndex);
  }

  const chapterScreen = {
    render() {
      const App = window.App;
      const context = App.getScreenContext();
      const seaIndex = Number.isInteger(context.seaIndex)
        ? context.seaIndex
        : App.getSelectedSea();
      const sea = App.SEAS[seaIndex];
      const seaCode = window.SeaUI.seaCode(seaIndex);

      const ringClasses = [
        "c3-ring--center",
        "c3-ring--left",
        "c3-ring--right",
      ];
      const indexClasses = [
        "c3-index--center",
        "c3-index--left",
        "c3-index--right",
      ];

      const levelRings = App.LEVELS.map(function (_, levelIndex) {
        const unlocked = App.isLevelUnlocked(seaIndex, levelIndex);
        const cleared = App.isLevelCleared(seaIndex, levelIndex);
        const number = String(levelIndex + 1).padStart(2, "0");
        const preview = window.SeaUI.levelPreview(seaIndex, levelIndex);
        const levelConfig = (window.GameLevelConfigs || []).find(function (item) { return item.sea === seaIndex && item.level === levelIndex; });
        const levelTitle = levelConfig ? levelConfig.title : "第 " + (levelIndex + 1) + " 关";
        const state = !unlocked ? "locked" : cleared ? "done" : "current";
        return `
          <button
            class="ring-slot c3-ring ${ringClasses[levelIndex]}"
            type="button"
            data-state="${state}"
            data-c3-sea="${seaIndex}"
            data-c3-level="${levelIndex}"
            aria-disabled="${!unlocked}"
            aria-label="第 ${levelIndex + 1} 关 · ${App.escapeHtml(levelTitle)}${!unlocked ? '，未解锁' : cleared ? '，已完成' : ''}"
          >
            <span class="ring-float">
              <span class="ring-preview c3-ring-preview" aria-hidden="true" style="--chapter-preview-position:${preview.position};--chapter-preview-zoom:${preview.zoom}"><img src="${preview.src}" alt="" draggable="false"></span>
              <span class="ring-bubble" aria-hidden="true"></span>
              <span class="ring-index c3-index ${indexClasses[levelIndex]}">${number}</span>
              <span class="chapter-caption"><strong>${App.escapeHtml(levelTitle)}</strong></span>
              ${!unlocked ? '<span class="ring-state" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg></span>' : cleared ? '<span class="ring-state" aria-hidden="true">✓</span>' : ''}
            </span>
          </button>
        `;
      }).join("");

      /* DOM 已经写进 #screen-root 之后再挂监听，所以走 rAF，
         不能直接在这里 addEventListener（那时候节点还没进文档） */
      window.requestAnimationFrame(mount);

      /* 整个海域的选择页、游玩页、结算浮窗共用这一套底图。
         后续单关底图统一在 js/ui/sea.js 里接入。 */
      const bg = window.SeaUI.background(seaIndex);

      return `
        <article class="scr scr-c3" data-screen="${seaCode}" aria-label="${seaCode} ${App.escapeHtml(sea.name)} · 章内三关">
          <h1 class="visually-hidden">${seaCode} ${App.escapeHtml(sea.name)} · 章内三关</h1>
          ${bg}
          ${levelRings}
          <button
            class="figma-back app-back"
            type="button"
            data-nav="c2"
            aria-label="返回 C2 主界面"
          >
            ${Icons.back}
          </button>
        </article>
      `;
    },
  };

  for (let seaIndex = 0; seaIndex < window.CONFIG.PLAYABLE_SEAS; seaIndex += 1) {
    window.Screens[window.SeaUI.seaScreenId(seaIndex)] = chapterScreen;
  }
})();

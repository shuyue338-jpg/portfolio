(function () {
  "use strict";

  // Training and visual pages share the definitions in levels/configs.js.
  const LEVELS = window.GameLevelConfigs;
  const ACTION = {
    M: { id: "mouth", code: "1" },
    R: { id: "resist", code: "2" },
    B: { id: "blow", code: "3" },
  };
  let activeRunner = null;

  function compileSteps(config) {
    const rows = [];
    config.rounds.forEach(function (round, roundIndex) {
      round.forEach(function (token, roundActionIndex) {
        const symbol = token.slice(0, 1);
        const definition = ACTION[symbol];
        rows.push({
          action: definition.id,
          code: definition.code,
          hold: Number(token.slice(1)),
          round: roundIndex,
          roundLast: roundActionIndex === round.length - 1,
          feedback:
            roundActionIndex === round.length - 1
              ? config.feedback[roundIndex] || 0
              : 0,
          blank:
            roundActionIndex === round.length - 1
              ? config.blank[roundIndex] || 0
              : 0,
        });
      });
    });
    return rows;
  }

  function teardownRunner() {
    if (!activeRunner) return;
    activeRunner.teardown();
    activeRunner = null;
  }

  function mountEmbeddedRunner(root, visualLevelId) {
    teardownRunner();
    const finishButton = root.querySelector(".level-finish-trigger");
    const stage = root.querySelector(".level-stage");
    stage.classList.add("level-01-frame");

    const level = window.Level01Factory.mount(root.querySelector(".level-stage"), visualLevelId, {
      embedded: true,
      onComplete: function () {
        if (finishButton) finishButton.click();
      },
      onExit: function () {
        const context = window.App.getScreenContext();
        const seaIndex = Number.isInteger(context.seaIndex) ? context.seaIndex : Math.floor((visualLevelId - 1) / 3);
        window.App.setSelectedSea(seaIndex);
        window.App.navigate(window.SeaUI.seaScreenId(seaIndex), { seaIndex: seaIndex });
      },
    });
    window.LevelRunner = {
      root: root,
      probe: level.probe,
      pause: level.pause,
      resume: level.resume,
      setPaused: level.setPaused,
      getMetrics: level.getMetrics,
      teardown: level.teardown,
    };
    activeRunner = { teardown: level.teardown };
  }

  function makeLevelScreen(config) {
    const steps = compileSteps(config);
    const sea = window.App.SEAS[config.sea];
    const screenId = window.SeaUI.playScreenId(config.sea, config.level);
    const screenCode = window.SeaUI.playCode(config.sea, config.level);
    const resultCode = window.SeaUI.resultCode(config.sea, config.level);

    const isFirstLevel = config.sea === 0 && config.level === 0;
    const visualLevelId = config.id;

    return {
      render() {
        window.requestAnimationFrame(function () {
          if (window.App.getScreen() !== screenId) return;
          const root = document.querySelector("#screen-root > .scr-level:not(.screen-ghost)");
          if (root && root.dataset.screen === screenCode) {
            window.App.whenScreenReady(root, function () {
              if (window.App.getScreen() !== screenId) return;
              mountEmbeddedRunner(root, visualLevelId);
            });
          }
        });
        return `
          <article
            class="scr scr-sea-play scr-level${isFirstLevel ? " scr-level-first" : ""} scr-level--visual"
            data-screen="${screenCode}"
            data-sea="${config.sea + 1}"
            data-level="${config.level + 1}"
            data-level-state="waiting"
            data-level-action="${steps[0].action}"
            aria-label="${screenCode} ${window.App.escapeHtml(sea.name)} · ${window.App.escapeHtml(config.title)}"
          >
            ${window.Level01Markup()}
            <button
              class="level-finish-trigger"
              type="button"
              data-action="complete-run"
              data-result-code="${resultCode}"
              hidden
            ></button>
          </article>
        `;
      },
      steps: steps,
      config: config,
      screenId: screenId,
    };
  }

  LEVELS.forEach(function (config) {
    window.Screens[window.SeaUI.playScreenId(config.sea, config.level)] =
      makeLevelScreen(config);
  });
})();

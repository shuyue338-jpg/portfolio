(function () {
  "use strict";

  function mount(root, LEVEL_ID, options) {
    options = options || {};
  const LEVEL = window.LEVEL_VISUAL_CONFIGS[LEVEL_ID];
  const ASSET = LEVEL.asset;
  const ROUNDS = LEVEL.rounds;
  const FEEDBACK = LEVEL.feedback;
  const BLANK = LEVEL.blank;
  const CRUISE_DISTANCES = LEVEL.cruise;
  const mission = LEVEL.mission;
  const ACTION = {
    M: { id: "mouth", visual: "steady", speed: 30, label: "抿嘴前进" },
    R: { id: "resist", visual: "focus", speed: 16, label: "抗阻寻路" },
    B: { id: "blow", visual: "sustain", speed: 36, label: "吹气开路" },
  };

  const embedded = Boolean(options.embedded);
  if (embedded) root.dataset.embedded = "true";
  const ring = root.querySelector("#action-ring-value");
  const journeyFill = root.querySelector("#journey-fill");
  const journeyDot = root.querySelector("#journey-dot");
  const journeyPercent = root.querySelector("#journey-percent");
  const heroWrap = root.querySelector("#hero-wrap");
  const blowStream = root.querySelector("#blow-stream");
  const encountersRoot = root.querySelector("#encounters");
  const actionDemo = root.querySelector("#action-demo");
  const heroVideos = Array.from(root.querySelectorAll(".hero-state"));
  const heroFallback = root.querySelector("#hero-fallback");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const timers = new Set();
  const steps = [];
  const encounterElements = new Map();
  let goalElement = null;

  let index = 0;
  let completed = 0;
  let pearls = 0;
  let busy = false;
  let paused = false;
  let pauseReason = "";
  let pausedAt = 0;
  let pausedMs = 0;
  let disposed = false;
  let ending = false;
  let finished = false;
  let pausedAnimations = [];
  const mountedAt = performance.now();
  const actualActions = { mouth: { seconds: 0, count: 0 }, resist: { seconds: 0, count: 0 }, blow: { seconds: 0, count: 0 } };
  const stepInputChannels = new Set();
  const inputSources = new Set();
  let hasStarted = false;
  let awaitingPress = true;
  let pendingAction = null;
  const eventLog = [];
  let stepBest = 0;
  let stepStrength = 1;
  let inputOffsetSec = 0;
  let travel = 0;
  let displayTravel = 0;
  let motionFrame = 0;
  let crossing = null;
  let drift = null;
  let liveInput = null;
  let heroVelocityY = 0;
  let heroY = 0;
  let heroTilt = 0;
  let restY = 0;
  let idleTime = 0;
  let designUnit = 1;
  let backgroundSpan = 1470;
  let activeVisual = "ready";
  let lastTrail = 0;

  let stateChangedAt = performance.now();
  let shownIndex = -1;

  const vaultSteps = [];
  let audioContext = null;
  let music = null;

  let cruiseIndex = 0;

  ROUNDS.forEach(function (round, roundIndex) {
    round.forEach(function (token, actionIndex) {
      steps.push({
        action: ACTION[token[0]].id,
        hold: Number(token.slice(1)),
        cruiseDistance: token[0] === "M" ? CRUISE_DISTANCES[cruiseIndex++] : 0,
        round: roundIndex,
        roundLast: actionIndex === round.length - 1,
        feedback: actionIndex === round.length - 1 ? FEEDBACK[roundIndex] : 0,
        blank: actionIndex === round.length - 1 ? BLANK[roundIndex] : 0,
      });
    });
  });

  function later(callback, delay) {
    const timer = { callback: callback, remaining: delay, due: 0, id: null };
    timers.add(timer);
    if (!paused) armTimer(timer);
    return timer;
  }

  function armTimer(timer) {
    timer.due = performance.now() + timer.remaining;
    timer.id = window.setTimeout(function () {
      timers.delete(timer);
      if (!disposed) timer.callback();
    }, timer.remaining);
  }

  function getMetrics() {
    const targetActions = { mouth: { seconds: 0, count: 0 }, resist: { seconds: 0, count: 0 }, blow: { seconds: 0, count: 0 } };
    steps.forEach(function (step) { targetActions[step.action].seconds += step.hold; targetActions[step.action].count += 1; });
    const round = function (value) { return Math.round(value * 100) / 100; };
    const actual = {};
    Object.keys(actualActions).forEach(function (key) { actual[key] = { seconds: round(actualActions[key].seconds), count: actualActions[key].count }; });
    return {
      actualActions: actual, targetActions: targetActions,
      activeSeconds: round(Object.values(actualActions).reduce(function (sum, value) { return sum + value.seconds; }, 0)),
      elapsedSeconds: round((performance.now() - mountedAt) / 1000),
      pausedSeconds: round((pausedMs + (paused ? performance.now() - pausedAt : 0)) / 1000),
      completedSteps: completed, plannedSeconds: steps.reduce(function (sum, step) { return sum + step.hold; }, 0),
      inputSources: Array.from(inputSources),
      pearls: pearls,
    };
  }

  function setPaused(value, reason) {
    if (disposed || finished || paused === Boolean(value)) return;
    paused = Boolean(value);
    if (crossing) crossing.lastTime = performance.now();
    root.dataset.paused = String(paused);
    const panel = root.querySelector("#level-pause-panel");
    if (paused) {
      pauseReason = reason || "user";
      pausedAt = performance.now();
      pendingAction = null;
      liveInput = null;
      if (steps[index]) steps[index].cruiseEntry = null;
      timers.forEach(function (timer) { window.clearTimeout(timer.id); timer.remaining = Math.max(0, timer.due - pausedAt); });
      heroVideos.forEach(function (video) { video.pause(); });
      pausedAnimations = root.getAnimations({ subtree: true }).filter(function (animation) { return animation.playState === "running"; });
      pausedAnimations.forEach(function (animation) { animation.pause(); });
      // External rest/device overlays own their own UI; explicit user pauses use the resume panel.
      panel.hidden = pauseReason !== "user";
    } else {
      pausedMs += performance.now() - pausedAt;
      pausedAt = 0;
      pauseReason = "";
      panel.hidden = true;
      stateChangedAt = performance.now();
      awaitingPress = true;
      pendingAction = null;
      timers.forEach(armTimer);
      pausedAnimations.forEach(function (animation) { if (animation.playState === "paused") animation.play(); });
      pausedAnimations = [];
      if (!busy && !ending) { root.dataset.state = "waiting"; setHeroVisual("waiting"); }
      else setHeroVisual(activeVisual);
    }
  }

  function buildEnvironment() {
    // Decorative plants share the obstacle world coordinates.
    const layout = [
      { name: "seaweed-blue", x: -60, y: 50, w: 175 },
      { name: "coral-lilac", x: 330, y: 88, w: 130, back: true },
      { name: "seaweed-mint", x: 720, y: 42, w: 185 },
      { name: "coral-purple", x: 1200, y: 92, w: 145, back: true },
      { name: "seaweed-aqua", x: 1800, y: 45, w: 175 },
      { name: "seaweed-blue", x: 2400, y: 52, w: 165, back: true },
      { name: "coral-lilac", x: 3000, y: 88, w: 130, back: true },
      { name: "seaweed-mint", x: 3700, y: 42, w: 190 },
      { name: "seaweed-aqua", x: 4400, y: 45, w: 170 },
      { name: "coral-purple", x: 5100, y: 92, w: 145, back: true },
      { name: "seaweed-blue", x: 5900, y: 52, w: 170, back: true },
      { name: "seaweed-mint", x: 6700, y: 42, w: 185 },
    ];

    const back = root.querySelector("#back-flora");
    const front = root.querySelector("#front-flora");
    layout.forEach(function (plant, plantIndex) {
      // The background already carries each area's landscape. Keep only sparse,
      // rooted foreground plants that belong to that area's story.
      const accents = {
        "grass-rescue": [0, 2, 5, 7, 10, 11],
        "coral-passage": [1, 3, 6, 9],
        "shell-maze": [1, 9],
        "narrow-current": [0, 7],
        "jelly-rescue": [0, 5, 11],
        "tidal-confluence": [1, 6, 9],
        "crystal-mine": [], "stone-exchange": [], "crystal-sanctum": []
      };
      const selected = accents[LEVEL.storyTheme];
      if (selected && !selected.includes(plantIndex)) return;
      if (LEVEL.skipSeaweed && plant.name.startsWith("seaweed")) return;
      const item = document.createElement("div");
      item.className = "flora";
      item.dataset.plant = plant.name;
      if (plant.name.startsWith("seaweed")) {
        item.classList.add("flora--seaweed");
        item.style.setProperty("--sway", (4.8 + (plantIndex % 4) * 0.55).toFixed(2) + "s");
        item.style.setProperty("--delay", (-plantIndex * 0.63).toFixed(2) + "s");
      }
      let sceneryX = plant.x;
      while (steps.some(function (step) { return step.encounterX !== undefined && (Math.abs(step.encounterX - sceneryX) < 430 || Math.abs(step.encounterX + 360 - sceneryX) < 330); })) {
        sceneryX += 520;
      }
      item.style.setProperty("--x", String(sceneryX));
      item.style.setProperty("--y", String(plant.y));
      item.style.setProperty("--w", String(plant.w * (LEVEL_ID >= 4 ? .65 : LEVEL_ID === 1 ? .8 : .85)));
      item.innerHTML = `<img src="${ASSET}${plant.name}.webp" alt="">`;
      (plant.back ? back : front).appendChild(item);
    });
    const bubbles = root.querySelector("#ambient-bubbles");
    for (let i = 0; i < 19; i += 1) {
      const bubble = document.createElement("i");
      const size = 7 + (i % 5) * 5;
      bubble.style.cssText = `left:${(i * 37) % 97}%;width:calc(${size} * var(--du));height:calc(${size} * var(--du));--duration:${9 + (i % 7) * 1.7}s;--delay:${-(i % 11) * 1.9}s`;
      bubbles.appendChild(bubble);
    }
    const stream = root.querySelector("#blow-stream");
    for (let i = 0; i < 13; i += 1) {
      const bubble = document.createElement("i");
      const size = 8 + (i % 4) * 6;
      bubble.style.cssText = `left:${(i % 4) * 5}%;top:${25 + (i * 17) % 65}%;width:calc(${size} * var(--du));height:calc(${size} * var(--du));animation-delay:${-i * 0.11}s`;
      stream.appendChild(bubble);
    }
  }

  function buildEncounters() {
    let plannedTravel = 0;
    steps.forEach(function (step, stepIndex) {
      step.startTravel = plannedTravel;
      step.resolved = false;
      if (step.action === "mouth") plannedTravel += step.cruiseDistance;
      if (step.action !== "mouth") {
        step.scene = window.EncounterScenes && window.EncounterScenes.describe ? window.EncounterScenes.describe({ levelId: LEVEL_ID, round: step.round, stepIndex: stepIndex, action: step.action }) : { passage: step.action === "resist" ? "over" : "through" };
        const interaction = interactionPoint(step);
        // The preceding mouth action carries the player all the way to this target.
        // Do not reserve another automatic forward burst after that action ends.
        step.encounterX = step.startTravel + heroNose().x + interaction.gap - interaction.x;
        plannedTravel = step.encounterX + encounterBounds(step).right - heroWrap.offsetLeft / designUnit + 360;
      }
      step.endTravel = plannedTravel;
      if (step.action === "mouth") return;
      const encounter = document.createElement("div");
      encounter.className = "encounter encounter--" + step.action;
      encounter.dataset.step = String(stepIndex);
      encounter.style.setProperty("--encounter-x", String(step.encounterX));
      if (window.EncounterScenes) window.EncounterScenes.decorate(encounter, { levelId: LEVEL_ID, round: step.round, stepIndex: stepIndex, action: step.action, asset: ASSET });
      encountersRoot.appendChild(encounter);
      if(window.LevelTerrain) window.LevelTerrain.place(root,encounter,step.scene);
      encounterElements.set(stepIndex, encounter);
    });
  }

  function buildGoal() {
    if (!mission) return;
    let finalIndex = steps.length - 1;
    while (finalIndex > 0 && steps[finalIndex].action === "mouth") finalIndex -= 1;
    goalElement = document.createElement("div");
    goalElement.className = "level-goal";
    goalElement.dataset.finalStep = String(finalIndex);
    goalElement.style.setProperty("--goal-x", String(steps[steps.length - 1].endTravel + 780));
    goalElement.dataset.kind = mission.kind;
    goalElement.innerHTML = '<div class="discovery-glow"></div><img src="' + mission.image + '" alt="">';
    encountersRoot.appendChild(goalElement);
  }

  function updateEncounters() {
    const upcoming = steps.map(function (step, stepIndex) {
      return step.action !== "mouth" && !step.resolved && stepIndex >= index ? stepIndex : -1;
    }).filter(function (stepIndex) { return stepIndex >= 0; });
    const clearing = steps[index] && steps[index].action !== "mouth" && steps[index].resolved && root.dataset.state === "resolved";
    const target = clearing ? index : upcoming[0];
    const next = clearing ? upcoming[0] : upcoming[1];
    if (goalElement) {
      const finalIndex = Number(goalElement.dataset.finalStep);
      const goalX = Number(goalElement.style.getPropertyValue("--goal-x")) - displayTravel;
      const goalAvailable = !mission.rewardLevel || index >= finalIndex;
      goalElement.classList.toggle("is-near", goalAvailable && goalX > -260 && goalX < 1850);
      goalElement.classList.toggle("is-found", ending || finished);
    }
    encounterElements.forEach(function (encounter, stepIndex) {
      const step = steps[stepIndex];
      const screenX = step.encounterX - displayTravel;
      const nextIsVisible = stepIndex === next;
      const near = (step.resolved || stepIndex === target || nextIsVisible) && screenX > -520 && screenX < 1900;
      encounter.classList.toggle("is-near", near);
      encounter.classList.toggle("is-target", stepIndex === target);
      encounter.classList.toggle("is-next", stepIndex === next);
      encounter.classList.toggle("is-resolved", step.resolved);
      encounter.classList.toggle("is-current", stepIndex === index);
    });
  }

  function canSatisfy(action, requirement) {
    if (!action) return false;
    if (action.id === requirement) return true;
    if (requirement === "mouth" && action.id === "resist") return true;
    return Array.isArray(action.satisfies) && action.satisfies.includes(requirement);
  }

  function actionMeta(step) {
    return ACTION[Object.keys(ACTION).find(function (key) { return ACTION[key].id === step.action; })];
  }

  function actionVisual(step) {
    const passage = step.scene && step.scene.passage;
    return passage === "over" ? "focus" : passage === "under" ? "sustain" : actionMeta(step).visual;
  }

  function setHeroVisual(name, restart) {
    activeVisual = name;
    root.dataset.visual = name;
    const target=heroVideos.find(video=>video.dataset.visual===name);
    if(!target)return;
    target.preload='auto';
    if(restart&&target.readyState>=1){try{target.currentTime=0;}catch(_){}}
    presentHeroFrame(target);
    if(!paused)target.play().catch(function(){});
  }

  function presentHeroFrame(video){
    if(disposed||video.dataset.visual!==activeVisual||video.readyState<2)return;
    heroVideos.forEach(function(other){const selected=other===video;other.classList.toggle('is-active',selected);if(!selected)other.pause();});
    heroFallback.hidden=true;
    if(!paused)video.play().catch(function(){});
  }
  // A cold pose keeps the previous swimming animation visible until its first
  // decoded frame arrives. Preloading must never reset the visible video.
  heroVideos.forEach(function(video){
    ['loadeddata','canplay','playing'].forEach(function(event){video.addEventListener(event,function(){presentHeroFrame(video);});});
    video.addEventListener('pause',function(){if(!disposed&&!paused&&video.dataset.visual===activeVisual)video.play().catch(function(){});});
    video.addEventListener('ended',function(){if(!disposed&&!paused&&video.dataset.visual===activeVisual){video.currentTime=0;video.play().catch(function(){});}});
  });

  function setProgress(value, resolved) {
    const global = Math.min(1, (resolved ? completed : completed + value) / steps.length);
    const percent = Math.round(global * 100);
    journeyFill.style.width = `${global * 100}%`;
    journeyDot.style.left = `${global * 100}%`;
    if (journeyPercent) journeyPercent.textContent = `${percent}%`;
    ring.style.strokeDashoffset = String(333 * (1 - value));
    root.style.setProperty("--action-progress", String(value));
    const encounter = encounterElements.get(index);
    if (encounter) {
      encounter.style.setProperty("--action-progress", String(value));
      if (window.EncounterScenes) window.EncounterScenes.progress(encounter, value);
    }
  }

  function refreshGeometry() {
    designUnit = Math.min(root.clientWidth / 1600, root.clientHeight / 900) || 1;
    backgroundSpan = Math.max(1, root.clientWidth / designUnit * 2);
    root.style.setProperty("--du", designUnit + "px");
    root.style.setProperty("--background-width", root.clientWidth + "px");
    root.style.setProperty("--background-span", backgroundSpan.toFixed(3));
    if(window.LevelTerrain) encounterElements.forEach(function(el,i){window.LevelTerrain.place(root,el,steps[i].scene);});
    if (blowStream) blowStream.style.top = "calc((" + (heroNose().y - 80).toFixed(2) + " + var(--hero-y,0)) * var(--du))";
    if (crossing) measureCrossing(crossing);
    if (steps[index] && Number.isFinite(steps[index].poseStartY)) steps[index].poseEndY = steps[index].action === "mouth" ? nextDockHeight(index) : dockHeight(steps[index], index);
  }

  function setTravel(value) {
    if (Number.isFinite(value)) travel = Math.max(travel, value);
  }

  function spawnTrail() {
    if (reducedMotion || root.dataset.action === "blow") return;
    const bubble = document.createElement("i");
    const size = 7 + Math.random() * 13;
    bubble.style.cssText = `left:${24 + Math.random() * 10}%;top:${48 + Math.random() * 25}%;width:calc(${size} * var(--du));height:calc(${size} * var(--du))`;
    root.querySelector("#hero-trail").appendChild(bubble);
    window.setTimeout(function () { bubble.remove(); }, 1500);
  }

  function softChime() {
    const volume = window.AudioBus ? window.AudioBus.getVolume() : 0.35;
    if (volume <= 0 || disposed || paused) return;
    try {
      audioContext = audioContext || new (window.AudioContext || window.webkitAudioContext)();
      if (audioContext.state === "suspended") audioContext.resume().catch(function () {});
      [523.25, 659.25, 783.99].forEach(function (frequency, i) {
        const oscillator = audioContext.createOscillator();
        const gain = audioContext.createGain();
        oscillator.type = "sine";
        oscillator.frequency.value = frequency;
        gain.gain.setValueAtTime(0, audioContext.currentTime + i * 0.09);
        gain.gain.linearRampToValueAtTime(0.12 * volume, audioContext.currentTime + i * 0.09 + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + i * 0.09 + 0.65);
        oscillator.connect(gain).connect(audioContext.destination);
        oscillator.start(audioContext.currentTime + i * 0.09);
        oscillator.stop(audioContext.currentTime + i * 0.09 + 0.7);
      });
    } catch (_) {}
  }

  function paintStep(entry) {
    const step = steps[index];
    const special = step.action !== "mouth";
    busy = false;
    awaitingPress = true;
    stepBest = 0;
    liveInput = null;
    step.poseProgress = 0;
    step.cruiseEntry = entry || null;
    step.cruiseStart = 0;
    step.resumePose = null;
    step.holdY = null;
    step.poseStartY = heroY;
    step.poseEndY = special ? dockHeight(step, index) : nextDockHeight(index);
    stepInputChannels.clear();
    stepStrength = 1;
    restY = heroY;
    root.dataset.action = step.action;
    root.dataset.state = "waiting";
    root.dataset.step = String(index + 1);
    root.dataset.completed = String(completed);
    actionDemo.dataset.demo = step.action;
    const meta = actionMeta(step);
    root.querySelector("#action-label").textContent = meta.label;
    setHeroVisual(hasStarted ? "steady" : "ready");
    setProgress(0);
    updateEncounters();
  }

  function completeLevel() {
    if (finished || disposed) return;
    finished = true;
    busy = true;
    root.dataset.state = "complete";
    root.dataset.completed = String(steps.length);
    completed = steps.length;
    setProgress(0);
    setHeroVisual("complete");
    const totalSeconds = steps.reduce(function (sum, step) { return sum + step.hold; }, 0);
    root.querySelector("#complete-level-name").textContent = LEVEL.title;
    root.querySelector("#complete-training-time").textContent = steps.length + " 段 · 有效训练 " + String(Math.floor(totalSeconds / 60)).padStart(2, "0") + ":" + String(totalSeconds % 60).padStart(2, "0");

    if (options.onComplete) {
      options.onComplete(getMetrics());
    } else {
      root.querySelector("#complete-panel").hidden = false;
      /* 面板里那条循环动画原来靠 autoplay 常驻下载；改成显示时才取。 */
      const panelHero = root.querySelector(".complete-hero");
      if (panelHero) {
        panelHero.preload = "auto";
        panelHero.play().catch(function () {});
      }
    }
    softChime();
  }

  function showNextStep(entry) {
    if (ending || finished || disposed) return;
    if (shownIndex === index) return;
    shownIndex = index;
    index += 1;
    if (index >= steps.length) completeLevel();
    else paintStep(entry);
  }

  function moveDuringFeedback(duration, distance) {
    drift = { start: travel, distance: distance === undefined ? 90 : distance, elapsed: 0, duration: Math.max(1, duration) };
  }

  function continueAfterEffects(step, entry, recoveryElapsed) {
    const recoveryConsumed = step.action !== "mouth" && Number.isFinite(recoveryElapsed)
      && recoveryElapsed >= (step.feedback + step.blank) * 1000;
    // Short handoffs keep swimming; reserve the full animation for an actual
    // feedback interval or the destination, where it can play without a flash.
    const celebrate = index === steps.length - 1 || Boolean(step.feedback && !recoveryConsumed);
    setHeroVisual(celebrate ? "complete" : "steady", celebrate);
    if (index === steps.length - 1) {
      ending = true;
      root.dataset.state = "discovery";
      root.querySelector("#mission-discovery").hidden = false;
      root.querySelector("#discovery-title").textContent = mission ? mission.discovery : "发现新的海底世界！";
      if (goalElement) {
        goalElement.classList.add("is-found", "is-near");
        if(window.EncounterScenes.collectReward)window.EncounterScenes.collectReward(root,goalElement);
      }
      if (step.action !== "mouth") moveDuringFeedback(reducedMotion ? 1 : 1600, 120);
      later(completeLevel, reducedMotion ? 1700 : 2600);
      return;
    }
    if (recoveryConsumed) {
      showNextStep(entry);
      return;
    }
    if (step.feedback) {
      root.dataset.state = "feedback";
      later(function () {
        if (step.blank) { root.dataset.state = "blank"; later(showNextStep, step.blank * 1000); }
        else showNextStep();
      }, step.feedback * 1000);
    } else if (step.blank) {
      root.dataset.state = "blank";
      later(showNextStep, step.blank * 1000);
    } else {
      showNextStep(entry);
    }
  }

  function encounterBounds(step) {
    const bounds = step.scene && step.scene.bounds;
    return bounds || { left: 0, right: 440, top: 0, bottom: 380 };
  }

  function heroNose() {
    return { x: (heroWrap.offsetLeft + heroWrap.offsetWidth * .94) / designUnit,
      y: (heroWrap.offsetTop + heroWrap.offsetHeight * .52) / designUnit };
  }

  function interactionPoint(step) {
    return step.scene && step.scene.interaction || { x: encounterBounds(step).left, y: 30, gap: 44 };
  }

  function dockHeight(step, stepIndex) {
    const interaction = interactionPoint(step), nose = heroNose();
    const encounter = encounterElements.get(stepIndex);
    const encounterTop = encounter ? encounter.offsetTop / designUnit : root.clientHeight / designUnit - 500;
    const targetY = encounterTop + interaction.y - nose.y;
    const minY = 100 - (heroWrap.offsetTop + heroWrap.offsetHeight * .11) / designUnit;
    const maxY = root.clientHeight / designUnit - 105 - (heroWrap.offsetTop + heroWrap.offsetHeight * .91) / designUnit;
    return Math.max(minY, Math.min(maxY, targetY));
  }

  function nextDockHeight(fromIndex) {
    for (let next = fromIndex + 1; next < steps.length; next += 1) {
      if (steps[next].action !== "mouth") return dockHeight(steps[next], next);
    }
    return 0;
  }

  function measureCrossing(motion) {
    const encounter = encounterElements.get(motion.stepIndex);
    const heroLeft = heroWrap.offsetLeft / designUnit;
    const heroRight = heroNose().x;
    const bounds = encounterBounds(motion.step);
    const encounterTop = encounter ? encounter.offsetTop / designUnit : root.clientHeight / designUnit - 500;
    const obstacleTop = encounterTop + bounds.top;
    const obstacleBottom = encounterTop + bounds.bottom;
    const heroTop = (heroWrap.offsetTop + heroWrap.offsetHeight * .11) / designUnit;
    const heroBottom = (heroWrap.offsetTop + heroWrap.offsetHeight * .91) / designUnit;
    motion.passage = motion.step.scene && motion.step.scene.passage || (motion.step.action === "resist" ? "over" : "through");
    motion.target = Math.max(travel, motion.step.encounterX + bounds.right - heroLeft + 360);
    motion.distance = Math.max(1, motion.target - motion.start);
    motion.safeY = motion.passage === "over" ? Math.min(-65, obstacleTop - heroBottom - 58) : motion.passage === "under" ? Math.max(55, obstacleBottom + 58 - heroTop) : 0;
    const topLimit = 100 - heroTop, bottomLimit = root.clientHeight / designUnit - heroBottom - 115;
    motion.endY = nextDockHeight(motion.stepIndex);
    motion.exitY = motion.passage === "over" ? Math.min(motion.safeY, motion.endY) : motion.passage === "under" ? Math.max(motion.safeY, motion.endY) : motion.endY;
    motion.peakY = motion.passage === "over" ? Math.max(topLimit, Math.min(motion.safeY, motion.endY) - 110) : motion.passage === "under" ? Math.min(bottomLimit, Math.max(motion.safeY, motion.endY) + 110) : 0;
    motion.clearDistance = Math.max(1, motion.distance - 305);
    motion.takeoffTravel = Math.min(12, Math.max(0, motion.step.encounterX + bounds.left - motion.start - heroRight - 16));
  }

  function actionPose(step, ratio) {
    ratio = Math.max(0, Math.min(1, ratio));
    // Resistance is a stationary effort. Only accepted completion starts the
    // separate traversal; visual prediction must never initiate a takeoff.
    if (step.action === "resist") return Number.isFinite(step.holdY) ? step.holdY : step.poseStartY;
    if (step.action === "mouth") {
      const curved = ratio * ratio * (3 - 2 * ratio);
      return step.poseStartY + (step.poseEndY - step.poseStartY) * curved;
    }
    const motion = { step: step, stepIndex: index, start: displayTravel };
    measureCrossing(motion);
    if (motion.passage === "through") return step.poseStartY - (reducedMotion ? 0 : 12 * Math.sin(Math.PI * ratio));
    // Blowing retains its existing continuous environmental response.
    const effort = Math.max(0, (ratio - .32) / .68);
    const lift = effort * effort * (2 - effort);
    return step.poseStartY + (motion.safeY - step.poseStartY) * lift;
  }

  function liveRatio(now, step, dt) {
    // Input timestamps may repeat (the original keyboard emits 50ms ticks but
    // rounds continuousSec to 100ms). Advance one presentation clock instead
    // of restarting an extrapolation at every packet. Only onTick counts dose.
    const age = liveInput ? Math.max(0, now - liveInput.time) : Infinity;
    const horizon = 360;
    const seconds = (step.poseProgress || 0) * step.hold;
    const estimate = stepBest * step.hold + Math.min(horizon, age) / 1000;
    const correction = Math.max(-.25, Math.min(.25, (estimate - seconds) / .3));
    const freshness = age <= horizon ? 1 : Math.max(0, 1 - (age - horizon) / 120);
    const next = seconds + dt / 1000 * (1 + correction) * freshness;
    const ceiling = Math.min(step.hold, stepBest * step.hold + horizon / 1000);
    step.poseProgress = Math.max(step.poseProgress || 0, Math.min(ceiling, next) / step.hold);
    return step.poseProgress;
  }

  function cruisePose(step, ratio) {
    // Ease only the short edges of a swim. A rounded final input packet can
    // then finish the last fraction of a pixel without a visible camera jump.
    const edge = Math.min(.06, .18 / step.hold);
    const start = step.cruiseStart || 0, area = 1 - edge + edge * start / 2;
    if (ratio < edge) return (start * ratio + (1 - start) * ratio * ratio / (2 * edge)) / area;
    if (ratio > 1 - edge) return 1 - (1 - ratio) * (1 - ratio) / (2 * edge * area);
    return (ratio - edge * (1 - start) / 2) / area;
  }

  function actionTangent(step, ratio) {
    // Aim along the path, not the noisy difference between two rendered frames.
    const a = Math.max(0, ratio - .0001), b = Math.min(1, ratio + .0001);
    const span = (b - a) * step.hold * 1000 || 1;
    return {
      y: (actionPose(step, b) - actionPose(step, a)) / span,
      x: step.action === "mouth" ? step.cruiseDistance * (cruisePose(step, b) - cruisePose(step, a)) / span : 0
    };
  }

  // Monotone cubic segments share their tangent at every join. Unlike a row of
  // separate smooth tweens, the middle waypoints never impose a fresh stop.
  function track(points, at, firstSlope, lastSlope) {
    const slopes = points.slice(1).map(function (p, i) { return (p[1] - points[i][1]) / (p[0] - points[i][0]); });
    const tangent = points.map(function (_, i) {
      if (i === 0) return Number.isFinite(firstSlope) ? Math.sign(slopes[0]) * Math.min(Math.abs(firstSlope), Math.abs(slopes[0]) * 3) : 0;
      if (i === points.length - 1) return Number.isFinite(lastSlope) ? Math.sign(slopes[i - 1]) * Math.min(Math.abs(lastSlope), Math.abs(slopes[i - 1]) * 3) : 0;
      return slopes[i - 1] * slopes[i] > 0 ? 2 / (1 / slopes[i - 1] + 1 / slopes[i]) : 0;
    });
    if (at <= points[0][0]) return points[0][1];
    for (let i = 0; i < points.length - 1; i += 1) {
      const a = points[i], b = points[i + 1];
      if (at > b[0]) continue;
      const span = b[0] - a[0], t = (at - a[0]) / span, t2 = t * t, t3 = t2 * t;
      return (2 * t3 - 3 * t2 + 1) * a[1] + (t3 - 2 * t2 + t) * span * tangent[i] + (-2 * t3 + 3 * t2) * b[1] + (t3 - t2) * span * tangent[i + 1];
    }
    return points[points.length - 1][1];
  }

  function startVault(step) {
    drift = null;
    liveInput = null;
    crossing = { step: step, stepIndex: index, start: displayTravel, elapsed: 0, lastTime: performance.now(), startY: heroY, startVelocityY: heroVelocityY };
    measureCrossing(crossing);
    crossing.duration = Math.max(2500, crossing.distance * 3, (Math.abs(crossing.endY - crossing.exitY) / 520 * 1500 + 250) / .36);
    // Resistance begins its complete takeoff here, after the dose is accepted.
    // Gain clearance in front of the obstacle before translating past it.
    crossing.entry = crossing.passage !== "through" && Math.abs(crossing.safeY - heroY) > 18 ? .24 : 0;
    if (crossing.entry) crossing.duration = Math.max(crossing.duration, Math.abs(crossing.safeY - heroY) / 650 * 1500 / crossing.entry);
    // Recovery begins when the held action succeeds. Play the passage during
    // that window; do not append the same recovery as a second stationary wait.
    // Training input remains locked for the whole passage, including recovery.
    crossing.duration = Math.max(crossing.duration, (step.feedback + step.blank) * 1000);
    const next = steps[index + 1];
    // A direct swim follows the same forward speed, instead of braking to zero
    // and then accelerating again. Recovery has finished before this handoff.
    crossing.exitSpeed = next && next.action === "mouth"
      ? next.cruiseDistance / (next.hold * 1000 * (1 - Math.min(.06, .18 / next.hold) / 2)) : 0;
    root.classList.add("is-vaulting");
    vaultSteps.push(index + 1);
    // Save the body-flip celebration until the dolphin is clear of the obstacle.
    setHeroVisual(crossing.passage === "over" ? "focus" : crossing.passage === "under" ? "sustain" : "steady");
  }

  function startMotionLoop() {
    let previous = performance.now();
    let lastSceneryPaint = -Infinity;
    function smooth(value) {
      value = Math.max(0, Math.min(1, value));
      return value * value * value * (value * (value * 6 - 15) + 10);
    }
    function frame(now) {
      if (disposed) return;
      const dt = Math.max(0, Math.min(80, now - previous));
      previous = now;
      if (!paused) {
        const previousY = heroY, previousTravel = displayTravel;
        idleTime += dt;
        let movingPose = false;
        let tangent = null;
        if (crossing) {
          const motion = crossing;
          // Start at accepted completion, not at the preceding RAF timestamp.
          // Pausing resets this clock, so recovery never includes paused time.
          motion.elapsed += Math.max(0, Math.min(80, now - motion.lastTime));
          motion.lastTime = now;
          const phase = Math.max(0, Math.min(1, motion.elapsed / motion.duration));
          const worldPoints = [[0, 0]];
          if (motion.entry) worldPoints.push([motion.entry, motion.takeoffTravel]);
          worldPoints.push([.64, motion.clearDistance], [1, motion.distance]);
          setTravel(motion.start + track(worldPoints, phase, undefined, motion.exitSpeed * motion.duration));
          displayTravel = travel;
          if (motion.passage === "through") {
            heroY = motion.startY + (motion.endY - motion.startY) * smooth(phase) - (reducedMotion ? 0 : 45) * Math.pow(Math.sin(Math.PI * phase), 2);
          } else {
            const posePoints = [[0, motion.startY]];
            if (motion.entry) posePoints.push([motion.entry, motion.safeY]);
            posePoints.push([motion.entry ? .39 : .27, motion.peakY], [.64, motion.exitY], [1, motion.endY]);
            heroY = track(posePoints, phase, motion.startVelocityY * motion.duration);
          }
          movingPose = true;
          if (phase >= 1) {
            const remainingFrame = Math.max(0, motion.elapsed - motion.duration);
            displayTravel = motion.target;
            crossing = null;
            heroY = motion.endY;
            restY = heroY;
            idleTime = 0;
            root.classList.remove("is-vaulting");
            continueAfterEffects(motion.step, motion.exitSpeed ? { time: now, speed: motion.exitSpeed } : null, motion.elapsed);
            if (motion.exitSpeed) {
              acceptPendingInput();
              const next = steps[index];
              if (!busy && next.action === "mouth" && root.dataset.state === "active") {
                // A crossing may end between RAF timestamps. Render the rest
                // of this frame as the held swim, without crediting its dose.
                const ratio = liveRatio(now, next, remainingFrame);
                displayTravel = Math.max(displayTravel, next.startTravel + next.cruiseDistance * cruisePose(next, ratio));
                heroY = actionPose(next, ratio);
                restY = heroY;
                tangent = actionTangent(next, ratio);
              }
            }
          }
        } else if (drift) {
          drift.elapsed += dt;
          setTravel(drift.start + drift.distance * smooth(drift.elapsed / drift.duration));
          displayTravel = travel;
          if (drift.elapsed >= drift.duration) drift = null;
        } else if (!busy && root.dataset.state === "active" && steps[index]) {
          const step = steps[index], ratio = liveRatio(now, step, dt);
          if (step.action === "mouth") displayTravel = Math.max(displayTravel, step.startTravel + step.cruiseDistance * cruisePose(step, ratio));
          heroY = actionPose(step, ratio);
          if (step.resumePose) {
            const blend = Math.min(1, Math.max(0, (now - step.resumePose.time) / 240));
            heroY += step.resumePose.offset * (1 - smooth(blend));
            if (blend >= 1) step.resumePose = null;
          }
          tangent = actionTangent(step, ratio);
          restY = heroY;
          movingPose = true;
        } else {
          const idleY = restY + (reducedMotion ? 0 : Math.sin(idleTime / 850) * 3);
          heroY += (idleY - heroY) * (1 - Math.exp(-dt / 180));
        }
        const verticalSpeed = tangent ? tangent.y : dt ? (heroY - previousY) / dt : 0;
        heroVelocityY = verticalSpeed;
        const horizontalSpeed = tangent ? tangent.x : dt ? Math.max(0, displayTravel - previousTravel) / dt : 0;
        const targetTilt = reducedMotion ? 0 : movingPose ? Math.max(-32, Math.min(32, Math.atan2(verticalSpeed, horizontalSpeed + .25) * 180 / Math.PI)) : Math.sin(idleTime / 900) * 1.2;
        heroTilt += (targetTilt - heroTilt) * (1 - Math.exp(-dt / 65));
        root.style.setProperty("--travel", displayTravel.toFixed(3));
        root.style.setProperty("--background-travel", (displayTravel % backgroundSpan).toFixed(3));
        root.style.setProperty("--hero-y", heroY.toFixed(3));
        root.style.setProperty("--hero-tilt", heroTilt.toFixed(3));
        if (now - lastSceneryPaint > 90) { updateEncounters(); lastSceneryPaint = now; }
      }
      motionFrame = window.requestAnimationFrame(frame);
    }
    motionFrame = window.requestAnimationFrame(frame);
  }

  function resolveStep(action) {
    if (busy) return;
    busy = true;
    completed += 1;
    stepBest = 0;
    const step = steps[index];
    step.resolved = true;
    const resolvedEncounter = encounterElements.get(index);
    if (resolvedEncounter && window.EncounterScenes) {
      if (window.EncounterScenes.resolve(resolvedEncounter) === "pearl") pearls += 1;
    }
    root.dataset.state = "resolved";
    root.dataset.completed = String(completed);
    // Distance has already accumulated from accepted input; no strength-based position reset.
    setProgress(1, true);
    setHeroVisual(actionVisual(step));
    softChime();
    if (step.action !== "mouth") startVault(step);
    else {
      // The last live sample reaches the next subject as part of this swim.
      // There is no catch-up camera tween or separate vertical docking phase.
      displayTravel = step.endTravel;
      heroY = step.poseEndY;
      restY = heroY;
      liveInput = null;
      continueAfterEffects(step);
    }
  }

  function beginAction(action, offsetSec) {
    eventLog.push({ type: "begin", id: action.id, state: root.dataset.state, busy: busy, sec: action.continuousSec });
    const continuing = !awaitingPress && root.dataset.state === "active";
    const requestedOffset = continuing ? -stepBest * steps[index].hold : Number(offsetSec);
    inputOffsetSec = requestedOffset || 0;
    awaitingPress = false;
    hasStarted = true;
    root.dataset.state = "active";
    const now = performance.now(), step = steps[index];
    if (step.action === "mouth" && !step.poseProgress && !stepBest) {
      // Only an input arriving at the handoff inherits the exit speed.
      // A later press starts from rest and never creates automatic cruising.
      step.cruiseStart = step.cruiseEntry && now - step.cruiseEntry.time <= 100 ? 1 : 0;
    }
    step.cruiseEntry = null;
    liveInput = { stepIndex: index, time: now };
    if (step.action === "resist") {
      step.holdY = heroY;
      step.resumePose = null;
    } else {
      step.resumePose = { time: now, offset: heroY - actionPose(step, step.poseProgress || 0) };
    }
    if (actualActions[action.id] && !stepInputChannels.has(action.id)) {
      actualActions[action.id].count += 1;
      stepInputChannels.add(action.id);
    }
    inputSources.add(action.source || "unspecified");
    setHeroVisual(actionVisual(steps[index]));
  }

  function onStart(event) {
    eventLog.push({ type: "start", id: event.detail.action.id, state: root.dataset.state, busy: busy, sec: event.detail.action.continuousSec });
    if (paused || ending || finished || disposed) return;
    if (busy) {
      if (event.detail.action.active) pendingAction = Object.assign({}, event.detail.action);
      return;
    }
    if (!canSatisfy(event.detail.action, steps[index].action)) return;
    beginAction(event.detail.action, 0);
  }

  function onTick(event) {
    eventLog.push({ type: "tick", id: event.detail.action.id, state: root.dataset.state, busy: busy, sec: event.detail.action.continuousSec });
    if (eventLog.length > 120) eventLog.splice(0, eventLog.length - 80);
    if (paused || ending || finished || disposed) return;
    const action = event.detail.action;
    if (busy) {
      if (action.active) pendingAction = Object.assign({}, action);
      return;
    }
    if (!canSatisfy(action, steps[index].action)) return;
    if (awaitingPress) {
      if (!action.active) return;
      // A key held during the previous passage/rest starts here, with that
      // earlier hold time discounted. No release/re-press is required.
      beginAction(action, action.continuousSec);
    }
    if (!action.active || awaitingPress) return;
    root.dataset.state = "active";
    let elapsed = Math.max(0, action.continuousSec - inputOffsetSec);
    if (elapsed + 0.001 < stepBest * steps[index].hold) {
      inputOffsetSec = action.continuousSec - stepBest * steps[index].hold;
      elapsed = Math.max(0, action.continuousSec - inputOffsetSec);
    }
    // Subtracting a carried continuousSec baseline can leave 6 seconds as
    // 5.999999999999999. Do not require another hardware sample at that edge.
    const ratio = elapsed + 0.000001 >= steps[index].hold ? 1 : Math.min(1, elapsed / steps[index].hold);
    const sampleTime = performance.now();
    liveInput = { stepIndex: index, time: sampleTime };
    if (ratio >= stepBest) {
      const gainedRatio = ratio - stepBest;
      const acceptedSeconds = gainedRatio * steps[index].hold;
      if (actualActions[action.id]) actualActions[action.id].seconds += acceptedSeconds;
      stepBest = ratio;
      stepStrength = Math.max(0, Math.min(1, Number(action.strength) || 0));
      const step = steps[index];
      // Work beside the target, then traverse it only after its full training dose.
      const fullDistance = step.action === "mouth" ? step.cruiseDistance : 0;
      if (fullDistance) setTravel(step.startTravel + ratio * fullDistance);
      setProgress(ratio);
    }
    if (performance.now() - lastTrail > 170) {
      spawnTrail();
      lastTrail = performance.now();
    }
    if (ratio >= 1) resolveStep(action);
  }

  function onEnd(event) {
    eventLog.push({ type: "end", id: event.detail.action.id, state: root.dataset.state, busy: busy, sec: event.detail.action.continuousSec });
    if (paused || ending || finished || disposed) return;
    if (busy) {
      if (pendingAction && pendingAction.id === event.detail.action.id) pendingAction = null;
      const active = event.detail.snapshot && event.detail.snapshot.active;
      if (active && active.active) pendingAction = Object.assign({}, active);
      return;
    }
    if (!canSatisfy(event.detail.action, steps[index].action)) return;
    const replacement = event.detail.snapshot && event.detail.snapshot.active;
    if (replacement && replacement.active && canSatisfy(replacement, steps[index].action)) {
      inputOffsetSec = -stepBest * steps[index].hold;
      awaitingPress = false;
      return;
    }
    root.dataset.state = "waiting";
    liveInput = null;
    steps[index].cruiseEntry = null;
    restY = heroY;
    idleTime = 0;
    awaitingPress = true;
    setHeroVisual("waiting");
    setProgress(stepBest);
  }

  function bindControls() {
    document.addEventListener("actioninputstart", onStart);
    document.addEventListener("actioninputtick", onTick);
    document.addEventListener("actioninputend", onEnd);
    root.querySelector("#back-button").addEventListener("click", function () {
      if (options.onExit) options.onExit();
    });
    root.querySelector("#resume-button").addEventListener("click", function () { setPaused(false); });

  }

  function acceptPendingInput() {
    if (!paused && !ending && !finished && root.dataset.state === "waiting" && pendingAction) {
      const action = pendingAction;
      pendingAction = null;
      if (action.active && canSatisfy(action, steps[index].action)) {
        // Exclude time held during the crossing/rest from the next action.
        beginAction(action, Number(action.continuousSec) || 0);
        onTick({ detail: { action: action } });
      }
    }
  }

  document.title = "第" + LEVEL_ID + "关 · " + LEVEL.title;
  root.querySelector(".hud__level strong").textContent = LEVEL.title;
  root.querySelector(".hud__eyebrow").textContent = LEVEL.sea + " · 0" + LEVEL_ID;
  root.querySelectorAll(".ocean__background").forEach(function (image) { image.src = ASSET + "background-loop.webp"; });
  {
    const track=root.querySelector('.ocean__track');
    for(let tile=0;tile<=4;tile++){
      const join=document.createElement('img');join.className='ocean__seam';join.alt='';join.src=ASSET+'background-join.webp';join.style.setProperty('--seam-tile',String(tile-.5));track.appendChild(join);
    }
  }
  root.dataset.level = String(LEVEL_ID);

  const stateObserver = new MutationObserver(function () {
    stateChangedAt = performance.now();
    acceptPendingInput();
  });
  stateObserver.observe(root, { attributes: true, attributeFilter: ["data-state"] });
  refreshGeometry();
  buildEncounters();
  buildGoal();
  buildEnvironment();
  setTravel(0);
  startMotionLoop();
  const resizeObserver = new ResizeObserver(function () { if (!disposed) refreshGeometry(); });
  resizeObserver.observe(root);
  bindControls();
  paintStep();
  setHeroVisual("ready", true);
  root.focus({ preventScroll: true });
  const initialInput = window.ActionInput.snapshot().active;
  if (initialInput) {
    document.dispatchEvent(new CustomEvent("actioninputtick", { detail: { action: initialInput } }));
  }

  /* 六个角色状态合计约 6 MB。全部 preload=auto 会在进关卡时一起抢带宽，
     把关卡本身和海域底图挤在后面。这里只保留待机态立即下载，其余按
     最可能用到的顺序逐个预热，一次只占一条连接。 */
  function warmHeroStates() {
    if (reducedMotion) return;
    const order = ["focus", "sustain", "steady", "waiting", "complete"];
    let cursor = 0;
    function next() {
      if (disposed || cursor >= order.length) return;
      const name = order[cursor];
      cursor += 1;
      const video = heroVideos.find(function (item) { return item.dataset.visual === name; });
      if (!video) { next(); return; }
      if(video.readyState>=2||video.dataset.visual===activeVisual){window.setTimeout(next,120);return;}
      let done = false;
      const finish = function () {
        if (done) return;
        done = true;
        video.removeEventListener("loadeddata", finish);
        video.removeEventListener("canplaythrough", finish);
        video.removeEventListener("error", finish);
        presentHeroFrame(video);
        window.setTimeout(next, 120);
      };
      video.preload = "auto";
      video.addEventListener("loadeddata", finish);
      video.addEventListener("canplaythrough", finish);
      video.addEventListener("error", finish);
      // Changing preload starts the dormant resource without aborting a play()
      // request that may have arrived during the same state transition.
      window.setTimeout(finish, 20000);
    }
    window.setTimeout(next, 1200);
  }

  const api = {
    pause: function (reason) { setPaused(true, reason); },
    resume: function () { setPaused(false); },
    setPaused: setPaused,
    getMetrics: getMetrics,
    probe: function () {
      return {
        level: LEVEL_ID,
        step: index + 1,
        total: steps.length,
        completed: completed,
        action: root.dataset.action,
        state: root.dataset.state,
        progress: (completed + stepBest) / steps.length,
        travel: travel,
        displayTravel: displayTravel,
        heroY: heroY,
        heroTilt: heroTilt,
        crossing: Boolean(crossing),
        approaching: false,
        passage: steps[index] && steps[index].scene ? steps[index].scene.passage : null,
        sceneKind: steps[index] && steps[index].scene ? steps[index].scene.kind : null,
        interaction: steps[index] && steps[index].scene ? interactionPoint(steps[index]) : null,
        approachY: restY,
        dockY: steps[index] && steps[index].action !== "mouth" ? dockHeight(steps[index], index) : null,
        landingY: crossing ? crossing.endY : nextDockHeight(index),
        crossingTarget: crossing ? crossing.target : null,
        backgroundTravel: Number(root.style.getPropertyValue("--background-travel") || 0),
        started: hasStarted,
        heroVisual: activeVisual,
        paused: paused,
        pauseReason: pauseReason,
        metrics: getMetrics(),
        strength: stepStrength,
        awaitingPress: awaitingPress,
        busy: busy,
        inputOffsetSec: inputOffsetSec,
        stateAgeMs: Math.round(performance.now() - stateChangedAt),
        eventLog: eventLog.slice(-12),
        vaulting: Boolean(crossing),
        vaultSteps: vaultSteps.slice(),
        encounterCount: encounterElements.size,
      };
    },
    teardown: function () {
      disposed = true;
      stateObserver.disconnect();
      resizeObserver.disconnect();
      document.removeEventListener("actioninputstart", onStart);
      document.removeEventListener("actioninputtick", onTick);
      document.removeEventListener("actioninputend", onEnd);
      timers.forEach(function (timer) { window.clearTimeout(timer.id); });
      timers.clear();
      if (motionFrame) window.cancelAnimationFrame(motionFrame);
      crossing = null;
      liveInput = null;
      drift = null;
      heroVideos.forEach(function (video) { video.pause(); });
      pausedAnimations.forEach(function (animation) { animation.cancel(); });
      if (audioContext) audioContext.close().catch(function () {});
      if (music) music.pause();
      if (window.Level01 === api) window.Level01 = null;
    },
  };
  window.Level01 = api;
  warmHeroStates();
  return api;
  }

  window.Level01Factory = { mount: mount };
})();

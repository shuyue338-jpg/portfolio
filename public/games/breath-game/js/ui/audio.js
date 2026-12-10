(function () {
  "use strict";

  var TRACKS = {
    c2: "assets/audio/bgm_c2.ogg",
    seas1: "assets/audio/bgm_seas1.ogg",
    seas2: "assets/audio/bgm_seas2.ogg",
    seas3: "assets/audio/bgm_seas3.ogg",
  };
  var SCREEN_TRACKS = {
    c1: "c2",
    c2: "c2",
    "c2-1": "c2",
    "c2-2": "c2",
    "c2-3": "c2",
    "c2-4": "c2",
    p1: "c2",
    p2: "c2",
    p3: "c2",
  };
  var SEA_TRACKS = ["seas1", "seas2", "seas3"];
  var DEFAULT_VOLUME = 0.35;
  var FADE_MS = 700;
  /* 新曲最多等这么久。等不到就保留旧曲，不做"先淡出再等"的静音切换。 */
  var SWITCH_TIMEOUT_MS = 9000;
  var VOLUME_KEY = "oral-motor-game-bgm-volume-v1";
  var slots = Array.from(
    document.querySelectorAll(".bgm-layer audio[data-slot]"),
  );

  var currentTrack = null;
  var activeSlot = null;
  var pendingSlot = null;
  var /* 有歌该响却响不起来 */ wantPlaying = false;
  var fadeToken = 0;
  var switchToken = 0;
  var volume = readVolume();

  function clampVolume(value) {
    var number = Number(value);
    if (!Number.isFinite(number)) return DEFAULT_VOLUME;
    return Math.min(1, Math.max(0, number));
  }

  function readVolume() {
    try {
      return clampVolume(
        window.localStorage.getItem(VOLUME_KEY) || DEFAULT_VOLUME,
      );
    } catch (error) {
      return DEFAULT_VOLUME;
    }
  }

  function configure(slot, track) {
    if (slot.dataset.track === track && slot.getAttribute("src")) return;
    slot.dataset.track = track;
    slot.preload = "auto";
    slot.src = TRACKS[track];
    slot.load();
  }

  function otherSlot(slot) {
    if (slots.length < 2) return slots[0] || null;
    return slots[(slots.indexOf(slot) + 1) % slots.length];
  }

  function gestureAllowsPlayback() {
    var activation = window.navigator.userActivation;
    /* 没有该 API 的浏览器一律按"可以试"处理，失败会自己退回来等下一次手势。 */
    return !activation || activation.hasBeenActive;
  }

  function start(slot) {
    if (!slot) return null;
    var playing;
    try {
      playing = slot.play();
    } catch (error) {
      wantPlaying = true;
      return null;
    }
    if (playing && playing.catch) {
      playing.catch(function () {
        /* 自动播放被拦：标记待播，下一次点击或按键会把它接上。 */
        wantPlaying = true;
      });
    }
    return playing;
  }

  /* 只要"应该有歌在响"而实际没响，任何一次点击 / 按键 / 触摸都再试一次。
     这条监听常驻，不 once —— 换曲、切前后台、手机息屏都可能再拦一次。 */
  function onGesture() {
    if (!wantPlaying) return;
    /* 正在等下载的那一首也一并重试：手势是把它接上的唯一机会。 */
    if (pendingSlot && pendingSlot.paused) start(pendingSlot);
    if (activeSlot && activeSlot.paused) {
      activeSlot.volume = volume;
      start(activeSlot);
    }
  }

  ["pointerdown", "keydown", "touchend", "click"].forEach(function (type) {
    document.addEventListener(type, onGesture, { passive: true, capture: true });
  });

  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "visible") onGesture();
  });

  function fadeOut(slot, token) {
    if (!slot) return;
    var from = slot.volume;
    var startedAt = window.performance.now();
    function step(now) {
      if (token !== fadeToken) return;
      var progress = Math.min(1, Math.max(0, (now - startedAt) / FADE_MS));
      slot.volume = from * (1 - progress);
      if (progress < 1) {
        window.requestAnimationFrame(step);
        return;
      }
      slot.pause();
      slot.volume = 0;
    }
    window.requestAnimationFrame(step);
  }

  function fadeIn(slot, token) {
    slot.volume = 0;
    var startedAt = window.performance.now();
    function step(now) {
      if (token !== fadeToken) return;
      var progress = Math.min(1, Math.max(0, (now - startedAt) / FADE_MS));
      slot.volume = volume * progress;
      if (progress < 1) window.requestAnimationFrame(step);
    }
    window.requestAnimationFrame(step);
  }

  function trackFor(screenId, seaIndex) {
    var track = SCREEN_TRACKS[screenId];
    /* C3-1~C3-3 与对应游玩页按当前海域取曲；结算浮窗不另切歌。 */
    if (!track && (screenId === "c3" || screenId.indexOf("c3-") === 0)) {
      var index = Number(seaIndex);
      if (!Number.isInteger(index) || index < 0 || index >= SEA_TRACKS.length) {
        index = window.App ? window.App.getSelectedSea() : 0;
      }
      track = SEA_TRACKS[index] || SEA_TRACKS[0];
    }
    return track;
  }

  function enter(screenId, seaIndex) {
    var track = trackFor(screenId, seaIndex);
    if (!track) return;

    /* 同一首还在下载：别再开一条新槽，只补一次播放尝试。 */
    if (pendingSlot && pendingSlot.dataset.track === track) {
      wantPlaying = true;
      if (pendingSlot.paused && gestureAllowsPlayback()) {
        pendingSlot.volume = activeSlot ? 0 : volume;
        start(pendingSlot);
      }
      return;
    }

    if (track === currentTrack && activeSlot) {
      /* 同一个家族内部换页不重播；上一次被自动播放拦下的，这里补播。 */
      if (activeSlot.paused) {
        wantPlaying = true;
        if (!gestureAllowsPlayback()) return;
        activeSlot.volume = volume;
        start(activeSlot);
      }
      return;
    }

    var oldSlot = activeSlot;
    /* 上一首还在下载但已经开始出声时，它也算"旧曲"，新曲从 0 淡入，
       不会出现两首同时以满音量叠着响。 */
    if (!oldSlot && pendingSlot && pendingSlot.currentTime > 0) {
      oldSlot = pendingSlot;
    }
    /* 选一条没在响也没在等的槽：慢网下第一首还在下载时又换曲，
       如果复用同一条 audio，等于把下载掐了重来，永远等不到出声。 */
    var nextSlot = slots.find(function (slot) {
      return slot !== activeSlot && slot !== pendingSlot;
    }) || pendingSlot || oldSlot || slots[0];
    if (!nextSlot) return;

    wantPlaying = true;
    fadeToken += 1;
    switchToken += 1;
    var switchId = switchToken;
    var token = fadeToken;

    configure(nextSlot, track);
    try {
      nextSlot.currentTime = 0;
    } catch (error) {
      /* 还没拿到元数据时 currentTime 可能不可写，忽略。 */
    }
    nextSlot.volume = oldSlot && oldSlot !== nextSlot ? 0 : volume;

    /* 只有新曲真的出声了才认这次切换：慢网下 1 MB 的 ogg 可能要下几十秒，
       这期间旧曲继续响，不会出现"进了海域反而没声音"。 */
    function settle() {
      if (switchId !== switchToken) return;
      window.clearTimeout(timer);
      pendingSlot = null;
      activeSlot = nextSlot;
      currentTrack = track;
      /* 被这次切换越过去的槽如果也在响，直接掐掉，避免两首叠在一起。 */
      slots.forEach(function (slot) {
        if (slot !== nextSlot && slot !== oldSlot && !slot.paused) {
          slot.volume = 0;
          slot.pause();
        }
      });
      fadeIn(nextSlot, token);
      fadeOut(oldSlot, token);
    }

    var timer = window.setTimeout(function () {
      if (switchId !== switchToken) return;
      /* 到点还没开声：把旧曲音量还回去，并保留 playing 监听，
         等它真正缓冲够了再接上，不做"淡出后一直等"的静音切换。 */
      if (oldSlot) oldSlot.volume = volume;
    }, SWITCH_TIMEOUT_MS);

    pendingSlot = nextSlot;
    nextSlot.addEventListener("playing", settle, { once: true });
    if (!gestureAllowsPlayback()) return;
    start(nextSlot);
  }

  /* 提前把某首曲子拉进内存。切曲时命中缓存，海域那首不用再等下载。 */
  function preload(track) {
    if (!track || !TRACKS[track]) return;
    if (activeSlot && activeSlot.dataset.track === track) return;
    var slot = activeSlot ? otherSlot(activeSlot) : slots[0];
    if (!slot) return;
    if (slot.dataset.track === track && slot.getAttribute("src")) return;
    configure(slot, track);
  }

  function stop() {
    wantPlaying = false;
    pendingSlot = null;
    fadeToken += 1;
    if (activeSlot) activeSlot.pause();
    currentTrack = null;
  }

  function unlock() {
    wantPlaying = true;
    if (!activeSlot || !activeSlot.paused) return;
    activeSlot.volume = volume;
    start(activeSlot);
  }

  function setVolume(value) {
    volume = clampVolume(value);
    if (activeSlot) activeSlot.volume = volume;
    try {
      window.localStorage.setItem(VOLUME_KEY, String(volume));
    } catch (error) {
      // 存储不可用时，本次会话仍然保留音量。
    }
  }

  function probe() {
    return {
      track: currentTrack,
      currentTime: activeSlot ? activeSlot.currentTime : 0,
      paused: activeSlot ? activeSlot.paused : true,
      volume: volume,
      activeSlot: activeSlot ? activeSlot.dataset.slot : null,
      slots: slots.map(function (slot) {
        return {
          slot: slot.dataset.slot,
          track: slot.dataset.track || null,
          currentTime: slot.currentTime,
          paused: slot.paused,
          readyState: slot.readyState,
          volume: slot.volume,
        };
      }),
    };
  }

  window.AudioBus = {
    enter: enter,
    preload: preload,
    stop: stop,
    unlock: unlock,
    setVolume: setVolume,
    getVolume: function () {
      return volume;
    },
    probe: probe,
  };
})();

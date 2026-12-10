(function () {
  "use strict";

  /* C3 海域内部的编号与底图只有这一份：
     C3-1 / C3-2 / C3-3       海域选关页
     C3-x-1 / C3-x-3 / C3-x-5 三关游玩页
     C3-x-2 / C3-x-4 / C3-x-6 对应结算浮窗 */
  function seaScreenId(seaIndex) {
    return "c3-" + (seaIndex + 1);
  }

  function playScreenId(seaIndex, levelIndex) {
    return seaScreenId(seaIndex) + "-" + (levelIndex * 2 + 1);
  }

  function resultOverlayId(seaIndex, levelIndex) {
    return seaScreenId(seaIndex) + "-" + (levelIndex * 2 + 2);
  }

  function upper(id) {
    return id.toUpperCase();
  }

  /* 三个海域各共用一条循环底图。以后某一关有独立底图时，
     只在这里按 seaIndex + levelIndex 增加分支，不改页面与路由。 */
  function background(seaIndex) {
    const autoplay = window.matchMedia("(prefers-reduced-motion: reduce)")
      .matches
      ? ""
      : "autoplay";
    const seaNumber = seaIndex + 1;
    return `<video
      class="scene-bg c3-bg"
      src="assets/video/海域${seaNumber}底图动画.mp4"
      poster="assets/video/海域${seaNumber}底图动画-封面.webp"
      preload="auto"
      muted
      loop
      playsinline
      ${autoplay}
    ></video>`;
  }

  const boundRingRoots = new WeakSet();

  function bindRingFocus(root) {
    if (!root || boundRingRoots.has(root)) return;
    const rings = Array.from(root.querySelectorAll(".c3-ring"));
    if (!rings.length) return;
    boundRingRoots.add(root);
    let activeIndex = -1;
    let keyboardFocus = false;

    function focusRing(nextIndex, lockDisplacedRing) {
      if (nextIndex === activeIndex) return;
      const displacedRole = rings[nextIndex].dataset.ringRole;
      const leftIndex = (nextIndex + rings.length - 1) % rings.length;
      rings.forEach(function (ring, ringIndex) {
        ring.dataset.ringRole =
          ringIndex === nextIndex
            ? "center"
            : ringIndex === leftIndex
              ? "left"
              : "right";
      });
      activeIndex = nextIndex;

      if (lockDisplacedRing) {
        /* 换位后滑进鼠标原位置的环先不响应；必须先离开再重新进入，
           避免从它上面滑向中央时连续触发换位。 */
        rings.forEach(function (ring, ringIndex) {
          if (
            ringIndex !== nextIndex &&
            ring.dataset.ringRole === displacedRole
          ) {
            ring.dataset.ringSuppressed = "true";
          }
        });
      }
    }

    rings.forEach(function (ring, ringIndex) {
      ring.addEventListener("mouseenter", function () {
        if (keyboardFocus || ring.dataset.ringSuppressed === "true") return;
        focusRing(ringIndex, true);
      });
      ring.addEventListener("mousemove", function (event) {
        if (keyboardFocus && (event.movementX || event.movementY)) {
          keyboardFocus = false;
          focusRing(ringIndex, true);
        }
      });
      ring.addEventListener("mouseleave", function () {
        delete ring.dataset.ringSuppressed;
      });
      ring.addEventListener("focus", function () {
        keyboardFocus = true;
        rings.forEach(function (item) { delete item.dataset.ringSuppressed; });
        focusRing(ringIndex, false);
      });
      ring.addEventListener("keydown", function (event) {
        let target;
        if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
          const role = event.key === "ArrowLeft" ? "left" : "right";
          target = rings.find(function (item) { return item.dataset.ringRole === role; });
        } else if (event.key === "Home") target = rings[0];
        else if (event.key === "End") target = rings[rings.length - 1];
        if (target) {
          event.preventDefault();
          target.focus({ preventScroll: true });
        }
      });
    });
    focusRing(0, false);
  }

  /* Crop the actual level map around its main landform, away from the swimming lane. */
  const chapterCrops = [
    [12, 100, 2.3], [85, 95, 2.6], [10, 60, 2.6],
    [15, 100, 1.5], [15, 100, 1.5], [90, 89, 1.7],
    [10, 100, 2], [47, 50, 1.5], [100, 60, 1.7]
  ];

  function levelPreview(seaIndex, levelIndex) {
    const index = seaIndex * 3 + levelIndex;
    const crop = chapterCrops[index];
    return {
      src: "assets/levels/level-" + String(index + 1).padStart(2, "0") + "/environment/background-loop.webp",
      position: crop[0] + "% " + crop[1] + "%",
      zoom: crop[2]
    };
  }

  window.SeaUI = {
    seaScreenId: seaScreenId,
    playScreenId: playScreenId,
    resultOverlayId: resultOverlayId,
    seaCode: function (seaIndex) {
      return upper(seaScreenId(seaIndex));
    },
    playCode: function (seaIndex, levelIndex) {
      return upper(playScreenId(seaIndex, levelIndex));
    },
    resultCode: function (seaIndex, levelIndex) {
      return upper(resultOverlayId(seaIndex, levelIndex));
    },
    background: background,
    bindRingFocus: bindRingFocus,
    levelPreview: levelPreview,
  };
})();

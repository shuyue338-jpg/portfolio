// 本地存档与成长系统
(function () {
  "use strict";
  const STORAGE_KEY = "oral-motor-game-profiles-v1";
  const LEGACY_KEY = "oral-motor-game-skeleton-progress-v1";
  const SLOT_IDS = ["A", "B", "C"];
  const LEVEL_THRESHOLDS = [0, 200, 500, 900, 1400, 2000, 2800, 3800, 5000, 6500];
  const SOURCES = ["hardware", "keyboard", "mixed", "demo", "legacy", "unknown"];
  let saveStatus = { ok: true, code: "ready", message: "存档保存在当前浏览器" };
  let preserveUnreadableSave = false;
  let persistedDocument = null;
  let persistedRaw = null;
  const dirtyProfiles = new Set();
  const deletedProfiles = new Set();
  let demoDefaultStatus = { code: "pending", profileId: null };
  let freshResetStatus = { code: "not-requested" };

  function localDate(date) {
    return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0") + "-" + String(date.getDate()).padStart(2, "0");
  }
  function sourceOf(session) {
    if (String(session.id || "").startsWith("all-clear-review-")) return "demo";
    return SOURCES.includes(session.source) ? session.source : "legacy";
  }
  function positive(value) { return Math.max(0, Number(value) || 0); }
  function isRecord(value) { return value !== null && typeof value === "object" && !Array.isArray(value); }

  function emptyData(id) {
    return {
      selectedSea: 0,
      cleared: [[false, false, false], [false, false, false], [false, false, false]],
      xp: 0,
      pearls: 0,
      plays: {},
      sessions: [],
      totalCompletions: 0,
      sourceCounts: { hardware: 0, keyboard: 0, mixed: 0, demo: 0, legacy: 0, unknown: 0 },
      claimedAchievements: [],
      claimedRewards: {},
      introSeen: false,
      unlockedSkins: [],
    };
  }

  function makeProfile(id) {
    const now = new Date().toISOString();
    return { id: id, name: "存档 0" + (SLOT_IDS.indexOf(id) + 1), createdAt: now, updatedAt: now, data: emptyData(id) };
  }

  function normalizeProfile(profile, id) {
    const base = makeProfile(id);
    const source = profile && typeof profile === "object" ? profile : {};
    const data = source.data && typeof source.data === "object" ? source.data : source;
    Object.assign(base, source, { id: id });
    base.name = typeof source.name === "string" ? source.name : base.name;
    base.createdAt = source.createdAt || base.createdAt;
    base.updatedAt = source.updatedAt || base.updatedAt;
    if (source.kind === "demo") base.kind = "demo";
    base.data = Object.assign(emptyData(id), data);
    base.data.cleared = [0, 1, 2].map(sea => [0, 1, 2].map(level => Boolean(data.cleared && data.cleared[sea] && data.cleared[sea][level])));
    base.data.xp = Math.max(0, Number(data.xp) || 0);
    base.data.pearls = Math.max(0, Math.floor(Number(data.pearls) || 0));
    base.data.plays = data.plays && typeof data.plays === "object" ? data.plays : {};
    base.data.sessions = Array.isArray(data.sessions) ? data.sessions.map(session => Object.assign({}, session, { source: sourceOf(session) })) : [];
    const played = Object.values(base.data.plays).reduce((sum, play) => sum + positive(play.completions), 0);
    base.data.totalCompletions = Math.max(positive(data.totalCompletions), played, base.data.sessions.length);
    const counts = {};
    SOURCES.forEach(sourceName => {
      const retained = base.data.sessions.filter(session => session.source === sourceName).length;
      counts[sourceName] = Math.max(retained, positive(data.sourceCounts && data.sourceCounts[sourceName]));
    });
    const knownCount = Object.values(counts).reduce((sum, value) => sum + value, 0);
    counts.legacy += Math.max(0, base.data.totalCompletions - knownCount);
    base.data.sourceCounts = counts;
    base.data.claimedAchievements = Array.isArray(data.claimedAchievements) ? data.claimedAchievements.slice() : [];
    base.data.claimedRewards = data.claimedRewards && typeof data.claimedRewards === "object" ? data.claimedRewards : {};
    base.data.introSeen = Boolean(data.introSeen);
    base.data.unlockedSkins = Array.isArray(data.unlockedSkins) ? data.unlockedSkins.slice() : [];
    return base;
  }

  function load() {
    let sawExistingData = false;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      sawExistingData = raw !== null;
      if (raw !== null) {
        const saved = JSON.parse(raw);
        if (!isRecord(saved) || !isRecord(saved.profiles) || Object.keys(saved.profiles).some(id => !SLOT_IDS.includes(id))) {
          throw new Error("Unrecognized saved profile format");
        }
        const profiles = {};
        SLOT_IDS.forEach(id => {
          const profile = saved.profiles[id];
          if (profile == null) return;
          if (!isRecord(profile) || ("data" in profile && !isRecord(profile.data))) throw new Error("Unrecognized saved profile");
          profiles[id] = normalizeProfile(profile, id);
        });
        persistedDocument = saved;
        persistedRaw = raw;
        return { activeId: profiles[saved.activeId] ? saved.activeId : SLOT_IDS.find(id => profiles[id]), profiles: profiles, allClearReviewVersion: Number(saved.allClearReviewVersion) || 0 };
      }
      const legacyRaw = localStorage.getItem(LEGACY_KEY);
      sawExistingData = legacyRaw !== null;
      if (legacyRaw === null) return { activeId: null, profiles: {}, allClearReviewVersion: 0 };
      const legacy = JSON.parse(legacyRaw);
      if (!isRecord(legacy)) throw new Error("Unrecognized legacy save format");
      const profile = makeProfile("A");
      if (legacy) {
        profile.data.selectedSea = Number(legacy.selectedSea) || 0;
        profile.data.cleared = legacy.cleared || profile.data.cleared;
        Object.keys(legacy).forEach(key => {
          if (!["selectedSea", "cleared"].includes(key)) profile.data[key] = legacy[key];
        });
      }
      return { activeId: "A", profiles: { A: normalizeProfile(profile, "A") }, allClearReviewVersion: 0 };
    } catch (error) {
      // A failed read cannot establish that the browser has no old save.
      preserveUnreadableSave = true;
      saveStatus = { ok: false, code: sawExistingData ? "unreadable" : "unavailable", message: sawExistingData ? "原有存档暂时无法读取，已保留原数据；本次操作不会覆盖它。" : "浏览器存储不可用，本次进度可能无法保存。" };
      return { activeId: null, profiles: {}, allClearReviewVersion: 0 };
    }
  }

  function consumeFreshReset() {
    const marker = "#reset-game=20261129-fresh";
    if (!window.location || window.location.hash !== marker) return;
    let consumed = false;
    try {
      window.history.replaceState(window.history.state, "", window.location.href.split("#")[0]);
      consumed = window.location.hash !== marker;
    } catch (_) {}
    if (!consumed) {
      try {
        const onceKey = STORAGE_KEY + "-fresh-reset-20261129";
        if (window.sessionStorage.getItem(onceKey) === "consumed") {
          freshResetStatus = { code: "already-consumed" };
          return;
        }
        window.sessionStorage.setItem(onceKey, "consumed");
        if (window.sessionStorage.getItem(onceKey) !== "consumed") throw new Error("Reset marker not saved");
      } catch (_) {
        preserveUnreadableSave = true;
        freshResetStatus = { code: "failed", reason: "one-shot-unavailable" };
        saveStatus = { ok: false, code: "reset-failed", message: "存储不可用，未能完成初始化。" };
        return;
      }
    }
    const previous = new Map();
    let attemptedWrite = false;
    try {
      const keys = [STORAGE_KEY, LEGACY_KEY, "oral-motor-game-bgm-volume-v1"];
      const backupPattern = /^oral-motor-game-profiles-v1-before-demo-dedup-v1(?:-\d+)?$/;
      for (let index = 0; index < localStorage.length; index += 1) {
        const key = localStorage.key(index);
        if (backupPattern.test(key)) keys.push(key);
      }
      keys.forEach(key => previous.set(key, localStorage.getItem(key)));
      const profile = makeProfile("A");
      fillDemo(profile);
      const raw = JSON.stringify({ activeId: "A", profiles: { A: profile }, allClearReviewVersion: 0 });
      attemptedWrite = true;
      localStorage.setItem(STORAGE_KEY, raw);
      keys.filter(key => key !== STORAGE_KEY).forEach(key => localStorage.removeItem(key));
      if (localStorage.getItem(STORAGE_KEY) !== raw || keys.some(key => key !== STORAGE_KEY && localStorage.getItem(key) !== null)) {
        throw new Error("Fresh reset could not be verified");
      }
      freshResetStatus = { code: "reset", removedKeys: keys.filter(key => key !== STORAGE_KEY && previous.get(key) !== null) };
    } catch (_) {
      let restored = true;
      if (attemptedWrite) previous.forEach((value, key) => {
        try { if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, value); }
        catch (_) { restored = false; }
      });
      if (attemptedWrite) previous.forEach((value, key) => {
        try { if (localStorage.getItem(key) !== value) restored = false; }
        catch (_) { restored = false; }
      });
      preserveUnreadableSave = true;
      freshResetStatus = { code: "failed", reason: "storage-unavailable", restored: restored };
      saveStatus = { ok: false, code: "reset-failed", message: "存储不可用，未能完成初始化。" };
    }
  }

  consumeFreshReset();
  let state = load();
  function persist(profileChanged = true) {
    if (profileChanged) {
      state.profiles[state.activeId].updatedAt = new Date().toISOString();
      dirtyProfiles.add(state.activeId);
    }
    if (preserveUnreadableSave) return false;
    try {
      // Leave every untouched slot exactly as read, including older record fields.
      const profiles = Object.assign({}, persistedDocument && persistedDocument.profiles);
      deletedProfiles.forEach(id => { delete profiles[id]; });
      SLOT_IDS.forEach(id => {
        if (state.profiles[id] && (!profiles[id] || dirtyProfiles.has(id))) profiles[id] = state.profiles[id];
      });
      const saved = Object.assign({}, persistedDocument, state, { profiles: profiles });
      const raw = JSON.stringify(saved);
      localStorage.setItem(STORAGE_KEY, raw);
      persistedDocument = saved;
      persistedRaw = raw;
      dirtyProfiles.clear();
      deletedProfiles.clear();
      saveStatus = { ok: true, code: "saved", message: "已保存在当前浏览器" };
    } catch (_) {
      saveStatus = { ok: false, code: "write-failed", message: "本次进度尚未保存，请在历史记录中导出备份后再关闭页面。" };
    }
    if (typeof window.dispatchEvent === "function" && typeof CustomEvent === "function") {
      window.dispatchEvent(new CustomEvent("save:status", { detail: Object.assign({}, saveStatus) }));
    }
    return saveStatus.ok;
  }
  /* Only a new or explicitly reset demo receives sample records. */
  function fillDemo(profile) {
    profile.name = "海域演示";
    profile.kind = "demo";
    const data = profile.data;
    const now = new Date();
    const currentWeekday = (now.getDay() + 6) % 7;
    data.cleared = [[true, true, true], [true, true, true], [true, true, true]];
    data.xp = 1170;
    data.plays = {};
    data.sessions = [];
    data.introSeen = true;
    for (let index = 0; index < 9; index += 1) {
      const id = index + 1;
      const seaIndex = Math.floor(index / 3);
      const levelIndex = index % 3;
      const daysAgo = Math.round((8 - index) * currentWeekday / 8);
      const completedAt = new Date(now);
      completedAt.setDate(now.getDate() - daysAgo);
      const date = localDate(completedAt);
      const mouthCount = 4 + index % 4;
      const resistCount = 3 + index % 3;
      const blowCount = 2 + index % 2;
      const actions = {
        mouth: { count: mouthCount, seconds: mouthCount * 5 },
        resist: { count: resistCount, seconds: resistCount * 6 },
        blow: { count: blowCount, seconds: blowCount * 4 },
      };
      const durationSec = actions.mouth.seconds + actions.resist.seconds + actions.blow.seconds;
      data.plays[id] = { completions: 1, bestStars: 3, firstClear: true, lastPlayedAt: completedAt.toISOString(), lastXp: 130 };
      data.sessions.push({
        id: "all-clear-review-" + id,
        date: date,
        weekday: "周" + "日一二三四五六"[completedAt.getDay()],
        completedAt: completedAt.toISOString(),
        seaIndex: seaIndex,
        levelIndex: levelIndex,
        sea: window.LEVEL_VISUAL_CONFIGS[id].sea,
        level: window.LEVEL_VISUAL_CONFIGS[id].title,
        stars: 3,
        xp: 130,
        durationSec: durationSec,
        elapsedSec: durationSec + 20,
        source: "demo",
        status: "已完成",
        actions: actions,
      });
    }
    data.totalCompletions = 9;
    data.sourceCounts.demo = 9;
  }

  function isReviewSession(session) {
    return /^all-clear-review-[1-9]$/.test(String(session && session.id || ""));
  }
  function isLegacyDemo(profile) {
    if (!profile || profile.name !== "全解锁供查阅") return false;
    const data = profile.data;
    const hasSample = data.sessions.some(session => {
      if (!isReviewSession(session)) return false;
      const level = Number(session.id.slice("all-clear-review-".length));
      return Number(session.seaIndex) === Math.floor((level - 1) / 3) && Number(session.levelIndex) === (level - 1) % 3 && Number(session.xp) === 130;
    });
    const oldCompleted = state.allClearReviewVersion >= 1 && data.cleared.flat().every(Boolean) &&
      Array.from({ length: 9 }, (_, index) => data.plays[index + 1]).every(play => play && play.completions >= 1);
    return hasSample || oldCompleted;
  }
  function isDemo(profile) { return !!profile && (profile.kind === "demo" || isLegacyDemo(profile)); }
  function stableValue(value) {
    if (Array.isArray(value)) return value.map(stableValue);
    if (!isRecord(value)) return value;
    const ordered = Object.create(null);
    Object.keys(value).sort().forEach(key => { ordered[key] = stableValue(value[key]); });
    return ordered;
  }
  function sameRecord(left, right) { return JSON.stringify(stableValue(left)) === JSON.stringify(stableValue(right)); }
  function backupDemoMigration() {
    if (localStorage.getItem(STORAGE_KEY) !== persistedRaw) {
      preserveUnreadableSave = true;
      throw new Error("Save changed before demo migration");
    }
    const prefix = STORAGE_KEY + "-before-demo-dedup-v1";
    for (let index = 0; index < 100; index += 1) {
      const key = prefix + (index ? "-" + index : "");
      const previous = localStorage.getItem(key);
      if (previous === persistedRaw) return key;
      if (previous !== null) continue;
      localStorage.setItem(key, persistedRaw);
      if (localStorage.getItem(key) !== persistedRaw) throw new Error("Demo backup could not be verified");
      return key;
    }
    throw new Error("Demo backup slots unavailable");
  }
  function mergeDemo(target, donor, detail) {
    const data = target.data, extra = donor.data;
    const rewardXp = { 3: 40, 6: 50, 9: 60 };
    const achievementXp = { "first-run": 50, "sea-1-complete": 150, "sea-2-complete": 200, "sea-3-complete": 300,
      "three-stars": 30, "ten-runs": 100, "all-nine": 500, "first-resist": 30, "first-blow": 30, "three-runs": 50,
      "five-runs": 80, "repeat-three": 80, "sea-1-stars": 100, "sea-2-stars": 150, "sea-3-stars": 200,
      "xp-500": 50, "xp-1000": 100, "skin-coral": 0, "skin-cyan": 0 };
    let addedXp = 0, addedRecords = 0;
    const audit = { slot: donor.id, importedRecords: [], conflictingIds: [], skippedSamples: 0, duplicateRecords: 0,
      importedRewards: [], importedAchievements: [], creditedXp: 0, uncreditedXp: 0 };
    extra.sessions.forEach(session => {
      // Both generations started with the same nine samples. Do not refill samples
      // already aged out of the retained profile's history.
      if (isReviewSession(session)) { audit.skippedSamples += 1; return; }
      const matches = data.sessions.filter(existing => existing.id === session.id || existing.migratedFrom && existing.migratedFrom.id === session.id);
      if (matches.some(existing => {
        if (!existing.migratedFrom) return sameRecord(existing, session);
        const original = Object.assign({}, existing, { id: existing.migratedFrom.id });
        delete original.migratedFrom;
        return sameRecord(original, session);
      })) { audit.duplicateRecords += 1; return; }
      const record = JSON.parse(JSON.stringify(session));
      if (!record.id || matches.length) {
        const oldId = record.id || "record";
        let suffix = 1;
        do { record.id = "demo-merge-" + donor.id + "-" + oldId + "-" + suffix++; }
        while (data.sessions.some(existing => existing.id === record.id));
        record.migratedFrom = { slot: donor.id, id: session.id || null };
        audit.conflictingIds.push({ original: session.id || null, retainedAs: record.id });
      }
      data.sessions.push(record);
      audit.importedRecords.push(record.id);
      addedRecords += 1;
      addedXp += positive(record.xp);
      data.sourceCounts[sourceOf(record)] += 1;
      const sea = Number(record.seaIndex), level = Number(record.levelIndex);
      if (Number.isInteger(sea) && sea >= 0 && sea < 3 && Number.isInteger(level) && level >= 0 && level < 3) {
        const key = playKey(sea, level), previous = data.plays[key] || { completions: 0, bestStars: 0 };
        previous.completions = positive(previous.completions) + 1;
        previous.bestStars = Math.max(positive(previous.bestStars), positive(record.stars));
        previous.firstClear = true;
        if (!previous.lastPlayedAt || String(record.completedAt || "") > previous.lastPlayedAt) {
          previous.lastPlayedAt = record.completedAt || previous.lastPlayedAt;
          previous.lastXp = positive(record.xp);
        }
        data.plays[key] = previous;
      }
    });
    Object.keys(extra.claimedRewards).forEach(id => {
      if (!extra.claimedRewards[id] || Object.prototype.hasOwnProperty.call(data.claimedRewards, id) && data.claimedRewards[id]) return;
      Object.defineProperty(data.claimedRewards, id, { value: extra.claimedRewards[id], enumerable: true, configurable: true, writable: true });
      addedXp += positive(rewardXp[id]);
      audit.importedRewards.push(id);
    });
    extra.claimedAchievements.forEach(id => {
      if (data.claimedAchievements.includes(id)) return;
      data.claimedAchievements.push(id);
      addedXp += positive(achievementXp[id]);
      audit.importedAchievements.push(id);
    });
    extra.unlockedSkins.forEach(id => { if (!data.unlockedSkins.includes(id)) data.unlockedSkins.push(id); });
    Object.keys(extra.plays).forEach(key => {
      const donorPlay = extra.plays[key];
      const retainedPlay = data.plays[key];
      if (!retainedPlay) { data.plays[key] = JSON.parse(JSON.stringify(donorPlay)); return; }
      retainedPlay.completions = Math.max(positive(retainedPlay.completions), positive(donorPlay.completions));
      retainedPlay.bestStars = Math.max(positive(retainedPlay.bestStars), positive(donorPlay.bestStars));
      if (String(donorPlay.lastPlayedAt || "") > String(retainedPlay.lastPlayedAt || "")) {
        retainedPlay.lastPlayedAt = donorPlay.lastPlayedAt;
        retainedPlay.lastXp = donorPlay.lastXp;
      }
    });
    SOURCES.forEach(sourceName => { data.sourceCounts[sourceName] = Math.max(data.sourceCounts[sourceName], extra.sourceCounts[sourceName]); });
    // The last 100 records do not describe all historical completions. Retain
    // each saved aggregate as a lower bound; never sum unidentifiable history.
    data.totalCompletions = Math.max(data.totalCompletions + addedRecords, extra.totalCompletions,
      Object.values(data.plays).reduce((sum, play) => sum + positive(play.completions), 0),
      Object.values(data.sourceCounts).reduce((sum, count) => sum + positive(count), 0));
    audit.preservedAggregateXp = Math.max(0, extra.xp - data.xp - addedXp);
    data.xp = Math.max(data.xp + addedXp, extra.xp);
    audit.creditedXp = addedXp;
    const knownTrainingXp = extra.sessions.filter(session => !isReviewSession(session)).reduce((sum, session) => sum + positive(session.xp), 0);
    const knownClaimXp = Object.keys(extra.claimedRewards).reduce((sum, id) => sum + (extra.claimedRewards[id] ? positive(rewardXp[id]) : 0), 0) +
      extra.claimedAchievements.reduce((sum, id) => sum + positive(achievementXp[id]), 0);
    audit.unattributedXp = Math.max(0, extra.xp - 1170 - knownTrainingXp - knownClaimXp);
    audit.uncreditedXp = Math.max(0, audit.unattributedXp - audit.preservedAggregateXp);
    audit.originalTotals = { xp: extra.xp, totalCompletions: extra.totalCompletions, sourceCounts: extra.sourceCounts, plays: extra.plays };
    detail.merged.push(audit);
  }
  function migrateDemoDuplicates() {
    const candidates = SLOT_IDS.filter(id => isDemo(state.profiles[id]));
    if (!candidates.length || (candidates.length === 1 && state.profiles[candidates[0]].kind === "demo")) return false;
    const retainedId = candidates[0], removedIds = candidates.slice(1);
    const before = state;
    const next = JSON.parse(JSON.stringify(state));
    const retained = next.profiles[retainedId];
    const detail = { version: 1, retainedId: retainedId, removedIds: removedIds, backupKey: null, merged: [] };
    retained.kind = "demo";
    removedIds.forEach(id => { mergeDemo(retained, next.profiles[id], detail); delete next.profiles[id]; });
    if (removedIds.length) {
      const timeOf = session => Date.parse(session.completedAt || session.date || "");
      const dated = retained.data.sessions.map((session, index) => ({ session: session, time: timeOf(session), index: index }))
        .filter(item => Number.isFinite(item.time)).sort((left, right) => left.time - right.time || left.index - right.index);
      let index = 0;
      retained.data.sessions = retained.data.sessions.map(session => Number.isFinite(timeOf(session)) ? dated[index++].session : session);
    }
    next.activeId = retainedId;
    try {
      detail.backupKey = backupDemoMigration();
      if (localStorage.getItem(STORAGE_KEY) !== persistedRaw) {
        preserveUnreadableSave = true;
        throw new Error("Save changed during demo backup");
      }
    } catch (_) {
      saveStatus = { ok: false, code: "migration-backup-failed", message: "原有存档已保留，本次操作未合并档位。" };
      demoDefaultStatus = { code: "migration-failed", profileId: null };
      return true;
    }
    next.demoDedupMigrations = (Array.isArray(persistedDocument.demoDedupMigrations) ? persistedDocument.demoDedupMigrations : []).concat(detail);
    state = next;
    dirtyProfiles.add(retainedId);
    removedIds.forEach(id => deletedProfiles.add(id));
    if (!persist(false)) {
      state = before;
      dirtyProfiles.clear();
      deletedProfiles.clear();
      demoDefaultStatus = { code: "migration-failed", profileId: null };
      return true;
    }
    demoDefaultStatus = { code: removedIds.length ? "deduplicated" : "legacy-adopted", profileId: retainedId, backupKey: detail.backupKey };
    return true;
  }

  function selectDefaultDemo() {
    if (!preserveUnreadableSave && migrateDemoDuplicates()) return;
    const existingId = SLOT_IDS.find(id => state.profiles[id] && state.profiles[id].kind === "demo");
    if (existingId) {
      state.activeId = existingId;
      demoDefaultStatus = { code: "existing", profileId: existingId };
      return;
    }
    const emptyId = SLOT_IDS.find(id => !state.profiles[id]);
    if (!emptyId) {
      demoDefaultStatus = { code: "slots-full", profileId: null };
      return;
    }
    const profile = makeProfile(emptyId);
    fillDemo(profile);
    state.profiles[emptyId] = profile;
    state.activeId = emptyId;
    const saved = persist();
    demoDefaultStatus = { code: saved ? "created" : "memory-only", profileId: emptyId };
  }

  function active() { return state.profiles[state.activeId]; }
  function update(mutator) {
    const profile = active();
    if (typeof mutator === "function") mutator(profile.data, profile);
    persist();
    return profile;
  }
  function levelFromXp(xp) {
    let level = 1;
    LEVEL_THRESHOLDS.forEach((threshold, index) => { if (xp >= threshold) level = index + 1; });
    const floor = LEVEL_THRESHOLDS[level - 1] || 0;
    const next = LEVEL_THRESHOLDS[level] || null;
    return { level: level, floor: floor, next: next, progress: next ? (xp - floor) / (next - floor) : 1 };
  }
  function playKey(seaIndex, levelIndex) { return seaIndex * 3 + levelIndex + 1; }
  function recordCompletion(input) {
    const seaIndex = input.seaIndex;
    const levelIndex = input.levelIndex;
    const stars = Math.max(1, Math.min(3, Number(input.stars) || 3));
    const key = playKey(seaIndex, levelIndex);
    const source = active().kind === "demo" ? "demo" : (SOURCES.includes(input.source) ? input.source : "unknown");
    const completedAt = new Date();
    const config = window.LEVEL_VISUAL_CONFIGS && window.LEVEL_VISUAL_CONFIGS[key];
    const available = config ? config.encounterSequence.filter(entry => entry.endsWith(":common-clam")).length : 0;
    const pearls = Math.min(available, Math.max(0, Math.floor(Number(input.pearls) || 0)));
    update(data => {
      const previous = data.plays[key] || { completions: 0, bestStars: 0, firstClear: false };
      const firstClear = previous.completions === 0;
      const base = firstClear ? 100 : 30;
      const gained = base + stars * 10 + pearls * 5;
      data.xp += gained;
      data.pearls += pearls;
      data.totalCompletions += 1;
      data.sourceCounts[source] += 1;
      data.plays[key] = {
        completions: previous.completions + 1,
        bestStars: Math.max(previous.bestStars, stars),
        firstClear: true,
        lastPlayedAt: new Date().toISOString(),
        lastXp: gained,
      };
      data.sessions.push({
        id: "run-" + Date.now() + "-" + key,
        date: localDate(completedAt),
        completedAt: completedAt.toISOString(),
        seaIndex: seaIndex,
        levelIndex: levelIndex,
        sea: input.sea,
        level: input.level,
        stars: stars,
        xp: gained,
        pearls: pearls,
        durationSec: positive(input.durationSec),
        elapsedSec: input.elapsedSec != null && Number.isFinite(Number(input.elapsedSec)) ? positive(input.elapsedSec) : null,
        source: source,
        status: "已完成",
        actions: input.actions,
      });
      data.sessions = data.sessions.slice(-100);
    });
    return active().data.plays[key];
  }
  function claimAchievement(id, xp) {
    let claimed = false;
    update(data => {
      if (!data.claimedAchievements.includes(id)) {
        data.claimedAchievements.push(id);
        if (id === "skin-coral" || id === "skin-cyan") data.unlockedSkins.push(id);
        data.xp += Math.max(0, Number(xp) || 0);
        claimed = true;
      }
    });
    return claimed;
  }
  function claimReward(levelId, xp) {
    const id = Number(levelId);
    const rewardXp = { 3: 40, 6: 50, 9: 60 }[id];
    const current = active().data;
    if (!rewardXp || !current.plays[id] || !(current.plays[id].completions > 0) || current.claimedRewards[id]) return false;
    let claimed = false;
    update(data => {
      if (!data.claimedRewards[id]) {
        data.claimedRewards[id] = true;
        // Keep the legacy (levelId, xp) API; each sea's reward has a fixed value.
        data.xp += rewardXp;
        claimed = true;
      }
    });
    return claimed;
  }

  selectDefaultDemo();

  window.SaveStore = {
    getActive: active,
    getSaveStatus: function () { return Object.assign({}, saveStatus); },
    getDemoDefaultStatus: function () { return Object.assign({}, demoDefaultStatus); },
    getFreshResetStatus: function () { return Object.assign({}, freshResetStatus); },
    getResetStatus: function () { return Object.assign({}, freshResetStatus); },
    localDate: localDate,
    getProfiles: function () { return SLOT_IDS.map(id => state.profiles[id] || null); },
    updateActive: update,
    switchTo: function (id) {
      if (!state.profiles[id]) return false;
      state.activeId = id;
      persist(false);
      return true;
    },
    create: function (id) {
      if (!SLOT_IDS.includes(id) || state.profiles[id]) return false;
      state.profiles[id] = makeProfile(id);
      state.activeId = id;
      persist();
      return true;
    },
    createDemo: function (id) {
      if (!SLOT_IDS.includes(id) || state.profiles[id] || SLOT_IDS.some(slot => state.profiles[slot] && state.profiles[slot].kind === "demo")) return false;
      const profile = makeProfile(id);
      fillDemo(profile);
      state.profiles[id] = profile;
      state.activeId = id;
      persist();
      return true;
    },
    resetActive: function () {
      const id = state.activeId;
      const wasDemo = state.profiles[id].kind === "demo";
      const name = state.profiles[id].name;
      state.profiles[id] = makeProfile(id);
      if (wasDemo) { fillDemo(state.profiles[id]); state.profiles[id].name = name; }
      persist();
    },
    recordCompletion: recordCompletion,
    claimAchievement: claimAchievement,
    claimReward: claimReward,
    levelFromXp: levelFromXp,
    playKey: playKey,
  };
})();

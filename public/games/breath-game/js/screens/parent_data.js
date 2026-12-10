/* 家长端按当前档位和本地日历分组，明细保留原输入来源。 */
(function () {
  "use strict";
  const ACTION_DEFS = [
    { key: "mouth", name: "抿嘴" },
    { key: "resist", name: "抿嘴抗阻" },
    { key: "blow", name: "吹气" },
  ];
  const SOURCE_LABELS = { hardware: "设备输入", keyboard: "键盘试用", mixed: "设备＋键盘", demo: "演示数据", legacy: "旧版记录", unknown: "来源未记录" };
  let page = 0;
  let lastProfileId = null;
  const PAGE_SIZE = 5;
  function localDate(date) { return window.SaveStore.localDate(date); }
  function dayDate(text) { return new Date(text + "T12:00:00"); }
  function currentDate() { return localDate(new Date()); }
  function checkProfile() {
    const id = window.SaveStore.getActive().id;
    if (id !== lastProfileId) { page = 0; lastProfileId = id; }
  }
  function normalizeSession(session) {
    const completed = session.completedAt ? new Date(session.completedAt) : new Date(NaN);
    const date = Number.isFinite(completed.getTime()) ? localDate(completed) : session.date;
    const source = SOURCE_LABELS[session.source] ? session.source : (String(session.id || "").startsWith("all-clear-review-") ? "demo" : "legacy");
    const actions = {};
    ACTION_DEFS.forEach(action => {
      const value = session.actions && session.actions[action.key];
      actions[action.key] = { count: Math.max(0, Number(value && value.count) || 0), seconds: Math.max(0, Number(value && value.seconds) || 0) };
    });
    const effectiveSec = session.actions ? ACTION_DEFS.reduce((sum, action) => sum + actions[action.key].seconds, 0) : Math.max(0, Number(session.durationSec) || 0);
    return Object.assign({}, session, {
      date: date,
      weekday: Number.isFinite(dayDate(date).getTime()) ? "周" + "日一二三四五六"[dayDate(date).getDay()] : "日期未知",
      source: source,
      sourceLabel: SOURCE_LABELS[source],
      actions: actions,
      effectiveSec: effectiveSec,
      elapsedSec: session.elapsedSec != null && Number.isFinite(Number(session.elapsedSec)) ? Math.max(0, Number(session.elapsedSec)) : null,
    });
  }
  function allSessions() { return window.SaveStore.getActive().data.sessions.map(normalizeSession); }
  function sessions() {
    checkProfile();
    return allSessions();
  }
  function mondayOf(dateText) {
    const date = dayDate(dateText);
    date.setDate(date.getDate() - (date.getDay() + 6) % 7);
    return localDate(date);
  }
  function weekEnd(weekStart) {
    const date = dayDate(weekStart);
    date.setDate(date.getDate() + 6);
    return localDate(date);
  }
  function recentWeeks() {
    const start = dayDate(mondayOf(currentDate()));
    return [3, 2, 1, 0].map(offset => {
      const date = new Date(start);
      date.setDate(date.getDate() - offset * 7);
      return localDate(date);
    });
  }
  function summarizeWeek(weekStart) {
    const weekSessions = sessions().filter(session => mondayOf(session.date) === weekStart);
    const actions = {};
    ACTION_DEFS.forEach(action => { actions[action.key] = { count: 0, seconds: 0 }; });
    const days = Array.from({ length: 7 }, (_, index) => ({ day: index, seconds: 0, sessionCount: 0 }));
    weekSessions.forEach(session => {
      const day = (dayDate(session.date).getDay() + 6) % 7;
      days[day].seconds += session.effectiveSec;
      days[day].sessionCount += 1;
      ACTION_DEFS.forEach(action => {
        actions[action.key].count += session.actions[action.key].count;
        actions[action.key].seconds += session.actions[action.key].seconds;
      });
    });
    return {
      sessions: weekSessions,
      sessionCount: weekSessions.length,
      activeDays: days.filter(day => day.sessionCount > 0).length,
      totalSeconds: weekSessions.reduce((total, session) => total + session.effectiveSec, 0),
      elapsedSeconds: weekSessions.reduce((total, session) => total + (session.elapsedSec || 0), 0),
      elapsedCount: weekSessions.filter(session => session.elapsedSec != null).length,
      hardwareCount: weekSessions.filter(session => session.source === "hardware").length,
      actions: actions,
      days: days,
    };
  }
  function recent(count) { const rows = sessions().slice().reverse(); return rows.slice(0, count == null ? rows.length : count); }
  function history() {
    const rows = recent();
    const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
    page = Math.max(0, Math.min(page, pages - 1));
    return { rows: rows.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE), total: rows.length, page: page, pages: pages };
  }
  function levelNumber(session) { return session && Number.isInteger(session.levelIndex) ? session.levelIndex + 1 : session.level; }
  function formatClock(totalSeconds) {
    if (totalSeconds == null) return "未记录";
    const value = Math.max(0, Math.round(Number(totalSeconds) || 0));
    return Math.floor(value / 60) + ":" + String(value % 60).padStart(2, "0");
  }
  function formatShortDate(date) { return String(date || "").slice(5).replace("-", "."); }
  function profileLabel() { return window.SaveStore.getActive().name; }
  function download(format) {
    const profile = window.SaveStore.getActive();
    const rows = allSessions();
    let body;
    let mime;
    if (format === "csv") {
      const cell = value => {
        let text = value == null ? "" : String(value);
        if (/^[=+@\-\t\r]/.test(text)) text = "'" + text;
        return '"' + text.replaceAll('"', '""') + '"';
      };
      const table = [["本地日期", "完成时间", "海域", "关卡", "来源", "有效动作秒数", "经过秒数", "抿嘴段数", "抿嘴秒数", "抗阻段数", "抗阻秒数", "吹气段数", "吹气秒数"]];
      rows.forEach(row => table.push([row.date, row.completedAt, row.sea, row.level, row.sourceLabel, row.effectiveSec, row.elapsedSec, ...ACTION_DEFS.flatMap(action => [row.actions[action.key].count, row.actions[action.key].seconds])]));
      body = "\uFEFF" + table.map(row => row.map(cell).join(",")).join("\r\n");
      mime = "text/csv;charset=utf-8";
    } else {
      body = JSON.stringify({ schema: "oral-motor-profile-export-v1", exportedAt: new Date().toISOString(), note: "profile保留原始档位；records为按本地日期整理的记录。source=demo为演示数据，effectiveSec为有效动作秒数，elapsedSec为经过秒数，null表示未记录。", profile: profile, records: rows }, null, 2);
      mime = "application/json;charset=utf-8";
    }
    const url = URL.createObjectURL(new Blob([body], { type: mime }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "唇游深海-" + profile.id + "-" + currentDate() + "." + (format === "csv" ? "csv" : "json");
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    const status = document.querySelector(".pq-export-status");
    if (status) status.textContent = "已导出当前档位的 " + rows.length + " 条记录。";
  }
  function bind() {
    const root = document.querySelector(".parent-quality");
    if (!root) return;
    root.querySelectorAll("[data-parent-page]").forEach(button => button.addEventListener("click", () => {
      page += Number(button.dataset.parentPage);
      window.App.navigate("p2");
    }));
    root.querySelectorAll("[data-parent-export]").forEach(button => button.addEventListener("click", () => download(button.dataset.parentExport)));
  }
  window.ParentDemoData = {
    get isDemo() { return window.SaveStore.getActive().kind === "demo"; },
    get currentWeek() { return mondayOf(currentDate()); },
    get weekStarts() { return recentWeeks(); },
    get sessions() { return sessions(); },
    get allSessions() { return allSessions(); },
    dayNames: ["一", "二", "三", "四", "五", "六", "日"],
    actionDefs: ACTION_DEFS,
    sourceLabels: SOURCE_LABELS,
    summarizeWeek: summarizeWeek,
    recent: recent,
    history: history,
    levelNumber: levelNumber,
    formatClock: formatClock,
    formatShortDate: formatShortDate,
    weekEnd: weekEnd,
    currentDate: currentDate,
    profileLabel: profileLabel,
    bind: bind,
  };
})();

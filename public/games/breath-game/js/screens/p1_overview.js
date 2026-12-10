/* 原版四分区概览；统计来自当前档位。 */
window.Screens.p1 = {
  render() {
    const data = window.ParentDemoData;
    const esc = window.App.escapeHtml;
    const week = data.summarizeWeek(data.currentWeek);
    const latest = data.recent(1)[0];
    const saveStatus = window.SaveStore.getSaveStatus();
    const totalSeconds = Math.round(week.totalSeconds);
    const dailyMax = Math.max(20 * 60, ...week.days.map(day => day.seconds));
    const actionMax = Math.max(80, ...data.actionDefs.map(action => week.actions[action.key].seconds));
    const actionCount = data.actionDefs.reduce((sum, action) => sum + week.actions[action.key].count, 0);
    const minutes = seconds => Number((seconds / 60).toFixed(1));
    const dayBars = week.days.map(day => `
      <div class="p-day" aria-label="周${data.dayNames[day.day]}，有效动作 ${data.formatClock(day.seconds)}，完成 ${day.sessionCount} 关">
        <span class="p-day__value">${minutes(day.seconds)}</span>
        <span class="p-day__track" aria-hidden="true"><span class="p-day__bar" style="--bar-height:${day.seconds / dailyMax * 100}%"></span></span>
        <span class="p-day__name">${data.dayNames[day.day]}</span>
      </div>`).join("");
    const actionRows = data.actionDefs.map(action => {
      const value = week.actions[action.key];
      return `<div class="p-action"><span class="p-action__name">${action.name}</span><span class="p-action__metric">${value.count}<small>段</small><i>·</i>${Math.round(value.seconds)}<small>秒</small></span><span class="p-action__track" aria-hidden="true"><span class="p-action__bar" style="--bar-width:${value.seconds / actionMax * 100}%"></span></span></div>`;
    }).join("");
    const recent = latest ? `
      <h2>${esc(data.formatShortDate(latest.date))} · ${latest.weekday}</h2>
      <p class="p-recent__level">${esc(latest.sea || "海域")}<span>第 ${esc(data.levelNumber(latest))} 关</span></p>
      <div class="p-recent__time"><span>有效动作时长</span><strong>${data.formatClock(latest.effectiveSec)}</strong></div>
      <p class="p-recent__status pq-recent-source"><span>${latest.sourceLabel}</span><span>用时 ${data.formatClock(latest.elapsedSec)}</span></p>` : `
      <h2>最近一次</h2><p class="pq-empty">暂无记录</p>`;
    window.requestAnimationFrame(data.bind);
    return `
      <article class="scr scr-p1 parent-quality" aria-label="家长端 · 本周概览">
        <h1 class="visually-hidden">本周概览</h1>
        <p class="p-title" aria-hidden="true">本周概览</p>
        <nav class="p-tabs" aria-label="家长端页面"><span class="p-tab is-current" aria-current="page">本周概览</span><button type="button" class="p-tab" data-nav="p2">历史记录</button></nav>
        <section class="panel-p1-a p-panel p-week" aria-labelledby="p-week-title">
          <div class="p-panel__head"><h2 id="p-week-title">本周训练</h2><span class="p-demo">${esc(data.profileLabel())}</span></div>
          <p class="p-week__range">${data.formatShortDate(data.currentWeek)} — ${data.formatShortDate(data.weekEnd(data.currentWeek))}</p>
          <div class="p-week__stats">
            <div class="p-stat"><p class="p-stat__value">${week.sessionCount}<span>关</span></p><p class="p-stat__label">完成训练</p></div>
            <div class="p-stat"><p class="p-stat__value">${Math.floor(totalSeconds / 60)}<span>分</span>${String(totalSeconds % 60).padStart(2, "0")}<span>秒</span></p><p class="p-stat__label">有效动作时长</p></div>
          </div>
          <div class="p-chart-head"><h3>每日动作时长</h3><span>分钟</span></div>
          <div class="p-week-chart" role="img" aria-label="本周每天的有效动作时长">${dayBars}</div>
        </section>
        <section class="panel-p1-b p-panel p-actions" aria-labelledby="p-actions-title"><div class="p-panel__head"><h2 id="p-actions-title">本周动作累计</h2><span class="p-panel__unit">${Math.round(actionMax)} 秒</span></div><div class="p-action-list">${actionRows}</div></section>
        <section class="panel-p1-c p-panel p-recent" aria-label="最近一次完成记录">${recent}</section>
        <section class="panel-p1-d p-panel p-summary" aria-labelledby="p-summary-title">
          <h2 id="p-summary-title">本周记录</h2>
          <div class="p-summary__row"><span>训练天数</span><strong>${week.activeDays} 天</strong></div>
          <div class="p-summary__row"><span>设备输入</span><strong>${week.hardwareCount} 关</strong></div>
          <div class="p-summary__row"><span>动作完成</span><strong>${actionCount} 段</strong></div>
        </section>
        <span class="panel-label panel-label--p1-l1">三个动作</span><span class="panel-label panel-label--p1-l2">最近一次</span><span class="panel-label panel-label--p1-l3">小结</span>
        ${saveStatus.ok ? "" : `<p class="pq-save-warning" role="status">${esc(saveStatus.message)}</p>`}
        <button type="button" class="figma-back app-back" data-nav="c1" aria-label="返回开屏">${window.Icons.back}</button>
      </article>`;
  },
};

/* 原版上下分区：四周趋势、全部保留记录分页与导出。 */
window.Screens.p2 = {
  render() {
    const data = window.ParentDemoData;
    const esc = window.App.escapeHtml;
    const history = data.history();
    const weeks = data.weekStarts.map(start => ({ start: start, summary: data.summarizeWeek(start) }));
    const weeklyMax = Math.max(60, ...weeks.map(week => week.summary.totalSeconds));
    const saveStatus = window.SaveStore.getSaveStatus();
    const trend = weeks.map((week, index) => `
      <div class="p-trend__week${index === weeks.length - 1 ? " is-current" : ""}" aria-label="${data.formatShortDate(week.start)} 起，有效动作 ${data.formatClock(week.summary.totalSeconds)}，训练 ${week.summary.activeDays} 天">
        <span class="p-trend__value">${Number((week.summary.totalSeconds / 60).toFixed(1))}</span><span class="p-trend__track" aria-hidden="true"><span class="p-trend__bar" style="--bar-height:${week.summary.totalSeconds / weeklyMax * 100}%"></span></span><span class="p-trend__date">${data.formatShortDate(week.start)} 起</span><span class="p-trend__count">${week.summary.activeDays} 天${index === weeks.length - 1 ? " · 本周" : ""}</span>
      </div>`).join("");
    const rows = history.rows.map(session => `
      <tr><td>${esc(data.formatShortDate(session.date))} · ${session.weekday}</td><td>${esc(session.sea || "海域")} · 第 ${esc(data.levelNumber(session))} 关</td><td>${session.sourceLabel}</td><td>${data.formatClock(session.effectiveSec)}</td><td>${data.formatClock(session.elapsedSec)}</td>${data.actionDefs.map(action => `<td>${session.actions[action.key].count}<span class="pq-table-separator">/</span>${Math.round(session.actions[action.key].seconds)}</td>`).join("")}</tr>`).join("");
    window.requestAnimationFrame(data.bind);
    return `
      <article class="scr scr-p1 scr-p2 parent-quality" aria-label="家长端 · 历史记录">
        <h1 class="visually-hidden">历史记录</h1>
        <p class="p-title" aria-hidden="true">历史记录</p>
        <nav class="p-tabs" aria-label="家长端页面"><button type="button" class="p-tab" data-nav="p1">本周概览</button><span class="p-tab is-current" aria-current="page">历史记录</span></nav>
        <section class="panel-p2-a p-panel p-trend" aria-labelledby="p-trend-title"><div class="p-panel__head"><h2 id="p-trend-title">近四周</h2><span class="p-demo">${esc(data.profileLabel())}</span><span class="p-panel__unit">有效动作时长 / 分钟</span></div><div class="p-trend__chart" role="img" aria-label="近四周训练天数与有效动作时长">${trend}</div></section>
        <section class="panel-p2-b p-panel p-history" aria-label="单次记录">
          <table><caption class="visually-hidden">每条完成记录的有效动作时长、经过时间、来源，以及三项动作的段数和秒数</caption><colgroup><col class="pq-col-date"><col class="pq-col-level"><col class="pq-col-source"><col class="pq-col-time"><col class="pq-col-time"><col><col><col></colgroup><thead><tr><th scope="col">日期</th><th scope="col">关卡</th><th scope="col">来源</th><th scope="col">有效动作</th><th scope="col">经过时间</th><th scope="col">抿嘴<small>段 / 秒</small></th><th scope="col">抗阻<small>段 / 秒</small></th><th scope="col">吹气<small>段 / 秒</small></th></tr></thead><tbody>${rows || '<tr><td colspan="8" class="pq-table-empty">暂无记录</td></tr>'}</tbody></table>
        </section>
        <div class="pq-history-tools"><div class="pq-export"><button type="button" data-parent-export="csv">导出表格</button><button type="button" data-parent-export="json">备份档位</button></div><div class="pq-pagination" aria-label="记录分页"><span>${history.total} 条</span><button type="button" data-parent-page="-1" ${history.page === 0 ? "disabled" : ""} aria-label="上一页记录">上一页</button><span>${history.page + 1} / ${history.pages}</span><button type="button" data-parent-page="1" ${history.page >= history.pages - 1 ? "disabled" : ""} aria-label="下一页记录">下一页</button></div></div>
        <span class="panel-label panel-label--p2-l1">训练趋势</span><span class="panel-label panel-label--p2-l2">单次记录</span>
        <p class="pq-export-status visually-hidden" role="status"></p>
        ${saveStatus.ok ? "" : `<p class="pq-save-warning" role="status">${esc(saveStatus.message)}</p>`}
        <button type="button" class="figma-back app-back" data-nav="c1" aria-label="返回开屏">${window.Icons.back}</button>
      </article>`;
  },
};

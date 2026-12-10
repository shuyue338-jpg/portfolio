const nodes = [
  ['A','terminal',490,30,180,42,'开发板上电','START','程序从上电开始。点击「启动循环」观察命令处理、传感采集与数据输出。'],
  ['B','process',490,95,410,48,'初始化外设','FSR · I²C · HX711 · UART','初始化串口、单路 FSR、I²C 和 HX711，为后续持续采集做好准备。'],
  ['C','process',490,157,210,40,'持续循环','LOOP','每轮都处理串口命令并采集传感器。输出完成或未到输出时间，都会返回这里。'],
  ['D','decision',490,225,220,76,'收到串口命令？','','点击 t / s / j / d 发送模拟命令。命令在下一次经过该节点时接收并执行一次，随后继续采集。'],
  ['E','process',160,330,220,66,'拉力重新去皮','t · 采集 8 次','清空原拉力零点，重新采集 8 次。演示中以当前拉力模拟输入建立零点，再输出相对零点的差值。'],
  ['F','process',420,330,220,66,'重试差压连接','s · 重置连接状态','重置差压连接状态。下次进入差压采集时，重新展示探测、发起测量、等待转换和读取结果。'],
  ['G','process',680,330,220,66,'切换输出模式','j / d','j 选择 JSON 输出，d 选择简洁输出。模式在之后的循环中保持，直到收到新的切换命令。'],
  ['H','process',490,430,220,44,'采集传感器','SAMPLE','按照 FSR → HX711 → 差压的顺序采集。拖动下方输入，可以改变下一次采集的模拟数据。'],
  ['I','process',195,520,270,60,'FSR 接触采集','约 2 ms / 次 · 8 次取平均','电控程序约每 2 ms 读取一次 FSR，8 次取平均。演示将接触输入滑杆值作为采集结果，便于观察数据变化。'],
  ['J','process',490,520,270,60,'HX711 拉力采集','满量程检查 · 去皮差值','读取拉力并检查满量程，计算相对去皮零点的差值。可以先发送 t 去皮，再拖动拉力输入，观察差值变化。'],
  ['K','process',785,520,270,60,'I²C 差压采集','探测 → 测量 → 转换 → 读取','探测 0x00，发起测量，等待转换，再读取结果。滑杆用于演示差压数据变化，不连接真实传感器。'],
  ['L','decision',490,620,220,76,'到达输出时间？','','关闭「到达输出时间」时，流程返回持续循环，不输出数据；打开后继续判断输出模式。'],
  ['M','decision',490,716,220,76,'当前输出模式？','','简洁模式进入 N，JSON 模式进入 O。模式只改变输出方式和间隔，不改变三路传感器的采集顺序。'],
  ['N','process',230,815,270,60,'简洁读数','1 秒 / 行','将三路采集结果组合为一行简洁读数，便于人工观察。原程序的输出间隔为 1 秒。'],
  ['O','process',750,815,270,60,'JSON 数据','50 ms / 条','将采集结果作为 JSON 数据输出，供程序接收。原程序按 50 ms 间隔输出，本演示已放慢速度。'],
];
const edges = [
  ['A','B','M490 51V71'],['B','C','M490 119V137'],['C','D','M490 177V187'],
  ['D','E','M380 225H160V297','t',160,270],['D','F','M490 263V280H420V297','s',438,277],
  ['D','G','M600 225H680V297','j / d',680,270],['D','H','M600 225H890V430H600','无命令',890,385],
  ['E','H','M160 363V388H490V408'],['F','H','M420 363V388H490V408'],['G','H','M680 363V388H490V408'],
  ['H','I','M490 452V465H195V490'],['I','J','M330 520H355'],['J','K','M625 520H650'],
  ['K','L','M785 550V570H490V582'],['L','C','M380 620H30V157H385','否 · 继续采集',135,606],
  ['L','M','M490 658V678','是',515,675],['M','N','M380 716H230V785','简洁',230,766],
  ['M','O','M600 716H750V785','JSON',750,766],['N','C','M230 845V880H950V157H595'],
  ['O','C','M750 845V880H950V157H595','输出后返回循环',820,902],
];
const byId = Object.fromEntries(nodes.map(n => [n[0], n]));
export const firmwareLabEdges = edges.map(([a,b])=>[a,b]);

function mapMarkup(prefix) {
  return `<svg class="lab-map" viewBox="0 0 980 920" role="group" aria-label="可点击的电控流程图">
    <defs><marker id="${prefix}-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M1 1L9 5L1 9" class="lab-arrow"/></marker></defs>
    <g class="lab-edges">${edges.map(([from,to,d,label,x,y])=>`<g data-edge="${from}-${to}"><path d="${d}" marker-end="url(#${prefix}-arrow)"/>${label?`<text x="${x}" y="${y}">${label}</text>`:''}</g>`).join('')}</g>
    ${nodes.map(([id,type,x,y,w,h,title,kicker])=>`<g class="lab-node ${type}" data-node="${id}" role="button" tabindex="0" aria-label="查看节点：${title}">
      ${type==='decision'?`<polygon points="${x},${y-h/2} ${x+w/2},${y} ${x},${y+h/2} ${x-w/2},${y}"/>`:`<rect x="${x-w/2}" y="${y-h/2}" width="${w}" height="${h}" rx="${type==='terminal'?21:12}"/>`}
      <text class="lab-node-title" x="${x}" y="${y+(type==='decision'?6:-3)}">${title}</text>${kicker&&type!=='terminal'?`<text class="lab-node-sub" x="${x}" y="${y+17}">${kicker}</text>`:''}
    </g>`).join('')}</svg>`;
}

export function firmwareLabMarkup(prefix) {
  return `<div class="firmware-lab" data-lab-prefix="${prefix}">
    <header class="lab-header"><div><span class="lab-eyebrow">CONTROL LOGIC / 电控逻辑</span><h3>让信号走一遍。</h3><p>点节点看逻辑，发命令看分支，拖动输入看输出。</p></div><span class="lab-simulation"><i></i> 交互模拟</span></header>
    <div class="lab-transport"><button class="lab-primary" type="button" data-lab-play>▶ 启动循环</button><button type="button" data-lab-step>单步 →</button><button type="button" data-lab-reset>重置</button><label class="lab-time"><input type="checkbox" data-lab-due checked>到达输出时间</label><button class="lab-expand" type="button" data-lab-expand>放大画布 ↗</button></div>
    <div class="lab-now"><span class="lab-dot"></span><strong data-lab-current>开发板上电</strong><span data-lab-mode>简洁模式 · 1 秒 / 行</span><span data-lab-round>循环 00</span></div>
    <div class="lab-map-wrap"><div class="lab-canvas">${mapMarkup(prefix)}<aside class="lab-map-note" data-lab-map-note aria-hidden="true" hidden><strong></strong><p></p></aside></div></div>
    <div class="lab-console-grid">
      <section class="lab-inspector"><div class="lab-panel-heading"><span>节点解读</span><button type="button" data-lab-follow>跟随运行 ↗</button></div><span class="lab-node-index" data-lab-inspect-id>NODE A</span><h4 data-lab-inspect-title>开发板上电</h4><p data-lab-inspect-body>${byId.A[8]}</p></section>
      <section class="lab-command"><div class="lab-panel-heading"><span>发送一条命令</span><span data-lab-queue>待处理 0</span></div><div class="lab-command-buttons">${[['t','拉力去皮'],['s','重试差压'],['j','JSON'],['d','简洁读数']].map(([key,label])=>`<button type="button" data-lab-command="${key}"><kbd>${key}</kbd><span>${label}</span></button>`).join('')}</div><p class="lab-feedback" data-lab-feedback role="status">命令会在下次经过判断节点时接收。</p></section>
    </div>
    <section class="lab-inputs"><div class="lab-panel-heading"><span>拖动模拟输入</span><span>先采集，再进入输出</span></div><div class="lab-sensor-grid">
      <label class="lab-sensor"><span><b>FSR</b> 接触 <output data-value="fsr">1200</output></span><input type="range" aria-label="模拟 FSR 接触输入" data-sensor="fsr" min="0" max="4095" step="1" value="1200"><small>0–4095 ADC</small></label>
      <label class="lab-sensor"><span><b>HX711</b> 拉力 <output data-value="tension">3200</output></span><input type="range" aria-label="模拟 HX711 拉力输入" data-sensor="tension" min="0" max="10000" step="10" value="3200"><small>原始计数 · 去皮零点 <span data-lab-zero>0</span></small></label>
      <label class="lab-sensor"><span><b>I²C</b> 差压 <output data-value="pressure">18</output></span><input type="range" aria-label="模拟差压输入" data-sensor="pressure" min="-100" max="100" step="1" value="18"><small>相对数值 · <span data-lab-pressure-status>等待采集</span></small></label>
    </div></section>
    <section class="lab-terminal"><div class="lab-panel-heading"><span><i></i> SERIAL OUTPUT</span><button type="button" data-lab-clear>清空输出</button></div><pre data-lab-log tabindex="0" aria-label="模拟串口输出">等待启动循环…</pre></section>
    <p class="lab-footnote">程序逻辑与模拟数据演示，已放慢播放；不连接真实设备。</p>
    <dialog class="firmware-map-dialog" aria-label="放大电控流程图"><div class="lab-modal-bar"><span>点击任意节点查看说明</span><button type="button" data-lab-close aria-label="关闭放大画布">关闭 ×</button></div>${mapMarkup(`${prefix}-large`)}<p class="lab-modal-explanation" data-lab-modal-explanation>选择节点查看对应的程序逻辑。</p></dialog>
  </div>`;
}

export function mountFirmwareLab(lab, { initialFirmwareState, advanceFirmwareFlow, simulatedFirmwareReadings }) {
  const $ = selector => lab.querySelector(selector);
  const dock = document.createElement('div');
  dock.className = 'lab-dock';
  $('.lab-transport').before(dock);
  dock.append($('.lab-transport'), $('.lab-command'), $('.lab-now'));
  $('.lab-console-grid').append($('.lab-inputs'));
  let state = initialFirmwareState(), queued = [], zero = 0, round = 0, incoming = null;
  let requested = false, inView = false, timer = null, selected = null, readings = {fsr1:0,tension:0,pressure:0};
  const visited = new Set(), log = [];
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const inputs = () => Object.fromEntries([...lab.querySelectorAll('[data-sensor]')].map(input => [input.dataset.sensor, Number(input.value)]));
  function write(line) { log.push(line); if(log.length>8) log.shift(); $('[data-lab-log]').textContent=log.join('\n'); $('[data-lab-log]').scrollTop=$('[data-lab-log]').scrollHeight; }
  function paint() {
    lab.querySelectorAll('[data-node]').forEach(el=>{el.classList.toggle('is-current',el.dataset.node===state.node); el.classList.toggle('is-selected',el.dataset.node===selected); el.classList.toggle('is-visited',visited.has(el.dataset.node)); el.setAttribute('aria-pressed',String(el.dataset.node===(selected||state.node)));});
    lab.querySelectorAll('[data-edge]').forEach(el=>el.classList.toggle('is-current',el.dataset.edge===incoming));
    $('[data-lab-current]').textContent=byId[state.node][6];
    $('[data-lab-mode]').textContent=state.mode==='json'?'JSON 模式 · 50 ms / 条':'简洁模式 · 1 秒 / 行';
    $('[data-lab-round]').textContent=`循环 ${String(round).padStart(2,'0')}`;
    $('[data-lab-queue]').textContent=`待处理 ${queued.length}`;
    const inspecting=selected||state.node, node=byId[inspecting];
    $('[data-lab-inspect-id]').textContent=`NODE ${inspecting}${selected?' / 手动查看':' / 跟随运行'}`;
    $('[data-lab-inspect-title]').textContent=node[6]; $('[data-lab-inspect-body]').textContent=node[8];
    $('[data-lab-modal-explanation]').textContent=`${node[6]}：${node[8]}`;
    const note=$('[data-lab-map-note]'); note.hidden=!selected;
    if(selected) {
      note.querySelector('strong').textContent=node[6]; note.querySelector('p').textContent=node[8];
      note.style.left=`clamp(130px, ${node[2]/9.8}%, calc(100% - 130px))`;
      note.style.top=`${node[3]/9.2}%`;
      note.style.transform=node[3]>620?'translate(-50%, calc(-100% - 32px))':'translate(-50%, 24px)';
    }
    $('[data-lab-play]').textContent=requested?'Ⅱ 暂停':'▶ 启动循环'; $('[data-lab-play]').setAttribute('aria-pressed',String(requested));
    $('[data-lab-zero]').textContent=String(zero);
  }
  function tick() {
    const from=state.node, command=from==='D'?(queued.shift()||'none'):'none';
    state=advanceFirmwareFlow(state,{command,outputDue:$('[data-lab-due]').checked});
    incoming=`${from}-${state.node}`; visited.add(from);
    if(state.node==='C') round++;
    if(from==='D'&&command!=='none') {write(`> ${command}  已接收`); $('[data-lab-feedback]').textContent=`命令 ${command} 已进入处理分支。`;}
    if(state.node==='E') {zero=inputs().tension; write(`✓ 拉力去皮完成 · 新零点 ${zero}（模拟）`);}
    if(state.node==='F') {$('[data-lab-pressure-status]').textContent='等待重新探测'; write('↻ 差压连接状态已重置');}
    if(from==='G') write(`✓ 已切换为 ${state.mode==='json'?'JSON':'简洁'} 模式`);
    const sampled=simulatedFirmwareReadings(inputs(),zero);
    if(state.node==='I') readings.fsr1=sampled.fsr1;
    if(state.node==='J') readings.tension=sampled.tension;
    if(state.node==='K') {readings.pressure=sampled.pressure; $('[data-lab-pressure-status]').textContent='读取完成（模拟）';}
    if(state.node==='N') write(`FSR ${readings.fsr1}  |  拉力 Δ${readings.tension}  |  差压 ${readings.pressure}`);
    if(state.node==='O') write(JSON.stringify({type:'sample',...readings}));
    if(from==='L'&&state.node==='C') write('· 未到输出时间，继续采集');
    paint();
  }
  function sync() {
    clearInterval(timer); timer=null;
    const playing=requested&&inView&&!document.hidden;
    lab.dataset.playing=String(playing);
    if(playing) timer=setInterval(tick,650);
    paint();
  }
  lab.addEventListener('click', event=>{
    const node=event.target.closest('[data-node]');
    if(node) {selected=selected===node.dataset.node?null:node.dataset.node; paint(); return;}
    const command=event.target.closest('[data-lab-command]');
    if(command) {
      if(queued.length>=8) {$('[data-lab-feedback]').textContent='队列已有 8 条命令，请先运行循环。';return;}
      queued.push(command.dataset.labCommand); $('[data-lab-feedback]').textContent=`${command.dataset.labCommand} 已加入队列，等待命令节点接收。`;
      write(`> ${command.dataset.labCommand}  等待接收`); paint(); return;
    }
    if(event.target.closest('[data-lab-play]')) {requested=!requested; sync();}
    if(event.target.closest('[data-lab-step]')) {requested=false; sync(); tick();}
    if(event.target.closest('[data-lab-follow]')) {selected=null;paint();}
    if(event.target.closest('[data-lab-clear]')) {log.length=0;$('[data-lab-log]').textContent='输出已清空。';}
    if(event.target.closest('[data-lab-reset]')) {
      requested=false;state=initialFirmwareState();queued=[];zero=0;round=0;incoming=null;selected=null;visited.clear();log.length=0;readings={fsr1:0,tension:0,pressure:0};
      $('[data-lab-log]').textContent='等待启动循环…';$('[data-lab-feedback]').textContent='命令会在下次经过判断节点时接收。';$('[data-lab-pressure-status]').textContent='等待采集';sync();
    }
    if(event.target.closest('[data-lab-expand]')) {requested=false;sync();$('dialog').showModal();}
    if(event.target.closest('[data-lab-close]')) $('dialog').close();
  });
  lab.addEventListener('keydown',event=>{const node=event.target.closest('[data-node]');if(node&&['Enter',' '].includes(event.key)){event.preventDefault();selected=node.dataset.node;paint();}});
  lab.querySelectorAll('[data-sensor]').forEach(input=>input.addEventListener('input',()=>{$(`[data-value="${input.dataset.sensor}"]`).textContent=input.value;}));
  new IntersectionObserver(([entry])=>{inView=entry.isIntersecting;sync();}).observe(lab);
  document.addEventListener('visibilitychange',sync);
  window.addEventListener('pagehide',()=>{clearInterval(timer);lab.dataset.playing='false';});
  window.addEventListener('pageshow',sync);
  motion.addEventListener('change',()=>{if(motion.matches){requested=false;sync();}});
  paint();
}

import { writeFile } from 'node:fs/promises';

// User-supplied controller flow. Coordinates keep branch and return paths
// outside sensor nodes; the SVG stays sharp when opened at full size.
const nodes = [
  ['A', 'terminal', 580, 45, 260, 60, ['开发板上电']],
  ['B', 'process', 580, 150, 560, 80, ['初始化串口、单路 FSR、', 'I²C 和 HX711']],
  ['C', 'process', 580, 270, 300, 60, ['进入持续循环']],
  ['D', 'decision', 580, 395, 320, 110, ['收到串口命令？']],
  ['E', 'process', 145, 585, 260, 110, ['清空拉力零点，', '重新采集 8 次']],
  ['F', 'process', 435, 585, 260, 110, ['重置差压', '连接状态']],
  ['G', 'process', 725, 585, 260, 110, ['选择 JSON /', '简洁模式']],
  ['H', 'process', 580, 750, 400, 70, ['采集传感器']],
  ['I', 'process', 580, 885, 560, 90, ['FSR：每隔约 2 ms 读取，', '8 次取平均']],
  ['J', 'process', 580, 1020, 560, 90, ['HX711：读取拉力；', '检查满量程并计算去皮差值']],
  ['K', 'process', 580, 1155, 660, 90, ['差压：探测 0x00 → 发起测量', '→ 等待转换 → 读取结果']],
  ['L', 'decision', 580, 1295, 320, 110, ['到达输出时间？']],
  ['M', 'decision', 580, 1455, 320, 110, ['当前输出模式？']],
  ['N', 'process', 345, 1610, 390, 100, ['每 1 秒输出', '一行简洁读数']],
  ['O', 'process', 815, 1610, 390, 100, ['每 50 ms 输出', '一条 JSON 数据']],
];
const edges = [
  ['A', 'B', 'M580 75V110'],
  ['B', 'C', 'M580 190V240'],
  ['C', 'D', 'M580 300V340'],
  ['D', 'E', 'M420 395H145V530', 't：重新去皮', 245, 375],
  ['D', 'F', 'M580 450V490H435V530', 's：重试差压', 430, 476],
  ['D', 'G', 'M740 395H875V490H725V530', 'j / d：切换输出', 820, 375],
  ['D', 'H', 'M740 395H1015V750H780', '无命令', 1015, 515],
  ['E', 'H', 'M145 640V680H580V715'],
  ['F', 'H', 'M435 640V680H580V715'],
  ['G', 'H', 'M725 640V680H580V715'],
  ['H', 'I', 'M580 785V840'],
  ['I', 'J', 'M580 930V975'],
  ['J', 'K', 'M580 1065V1110'],
  ['K', 'L', 'M580 1200V1240'],
  ['L', 'C', 'M420 1295H5V270H430', '否 · 继续循环', 205, 1275],
  ['L', 'M', 'M580 1350V1400', '是', 610, 1380],
  ['M', 'N', 'M420 1455H345V1560', '默认', 345, 1520],
  ['M', 'O', 'M740 1455H815V1560', '输入 j 后', 815, 1520],
  ['N', 'C', 'M345 1660V1710H1110V270H730'],
  ['O', 'C', 'M815 1660V1710H1110V270H730', '输出后返回循环', 945, 1740],
];
const esc = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const ids = new Set(nodes.map(node => node[0]));
for (const [from, to] of edges) {
  if (!ids.has(from) || !ids.has(to)) throw new Error(`Unknown flow edge: ${from} → ${to}`);
}
const paths = edges.map(([from, to, d, label, x, y]) => `<g data-from="${from}" data-to="${to}"><path d="${d}"/>${label ? `<text class="edge-label" x="${x}" y="${y}">${esc(label)}</text>` : ''}</g>`).join('\n');
const shapes = nodes.map(([id, type, x, y, width, height, lines]) => {
  const shape = type === 'decision'
    ? `<polygon points="${x},${y-height/2} ${x+width/2},${y} ${x},${y+height/2} ${x-width/2},${y}"/>`
    : `<rect x="${x-width/2}" y="${y-height/2}" width="${width}" height="${height}" rx="${type === 'terminal' ? height/2 : 12}"/>`;
  return `<g id="node-${id}" class="node ${type}">${shape}<text x="${x}" y="${y-(lines.length-1)*15+8}">${lines.map((line, index) => `<tspan x="${x}" dy="${index ? 30 : 0}">${esc(line)}</tspan>`).join('')}</text></g>`;
}).join('\n');
const svg = `<svg xmlns="http://www.w3.org/2000/svg" class="firmware-flow-svg" width="1160" height="1770" viewBox="0 0 1160 1770" role="img" aria-labelledby="firmware-svg-title firmware-svg-desc">
<title id="firmware-svg-title">开发板电控程序流程图</title>
<desc id="firmware-svg-desc">上电初始化后持续循环：处理 t 去皮、s 差压重试、j 或 d 输出切换命令，或无命令直接采集；依次采集 FSR、HX711 与差压。未到输出时间则返回循环，到时按简洁或 JSON 模式输出，再返回循环。</desc>
<style>
.firmware-flow-svg { background:#133438; color:#e0ebd7; font-family:system-ui,'Microsoft YaHei',sans-serif; }
.firmware-flow-svg .node rect,.firmware-flow-svg .node polygon { fill:#204448; stroke:#809f91; stroke-width:2; }
.firmware-flow-svg .terminal rect { fill:#334f44; stroke:#c9dda8; }
.firmware-flow-svg .decision polygon { fill:#2c4640; stroke:#c9dda8; }
.firmware-flow-svg text { fill:#e0ebd7; text-anchor:middle; font-size:24px; }
.firmware-flow-svg path { fill:none; stroke:#99b4a4; stroke-width:2.3; stroke-linejoin:round; marker-end:url(#firmware-arrow); }
.firmware-flow-svg .edge-label { font-size:21px; fill:#d2e6b4; paint-order:stroke; stroke:#133438; stroke-width:9px; stroke-linejoin:round; }
</style>
<defs><marker id="firmware-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M1 1L9 5L1 9" fill="none" stroke="#99b4a4" stroke-width="1.6" style="marker-end:none"/></marker></defs>
${paths}
${shapes}
</svg>\n`;
await writeFile('public/assets/projects/multimodal-play/firmware-flowchart.svg', svg);
console.log(`Firmware flowchart generated: ${nodes.length} nodes, ${edges.length} edges.`);

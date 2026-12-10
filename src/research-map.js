import './research-map.css';
import { placeWithinBoard, stepResearchForces } from './research-forces.js';

const links = [
  ['input', 'case'], ['input', 'output'], ['case', 'judge'], ['output', 'judge'],
  ['judge', 'baseline'], ['baseline', 'next-steps'],
];
const wideLayout = {
  input: [.10, .48], case: [.32, .23], output: [.32, .74],
  judge: [.55, .48], baseline: [.77, .34], 'next-steps': [.88, .75],
};
const narrowLayout = {
  input: [.50, .12], case: [.23, .32], output: [.77, .32],
  judge: [.50, .52], baseline: [.35, .72], 'next-steps': [.70, .88],
};
const arrowMoves = { ArrowLeft: [-14, 0], ArrowRight: [14, 0], ArrowUp: [0, -14], ArrowDown: [0, 14] };

export function researchMapMarkup(id, nodes, escape) {
  const titleId = `${id}-map-title`;
  const detailId = `${id}-map-detail`;
  const helpId = `${id}-map-help`;
  const bubbles = Object.entries(nodes).map(([key, step]) => `<button type="button" class="research-map-node" data-node="${escape(key)}" aria-pressed="${key === 'input'}" aria-controls="${detailId}">
    <strong>${escape(step.title)}</strong>
    <span>${escape(step.summary)}</span>
  </button>`).join('');
  const edges = links.map(([, target]) => `<span class="research-map-edge${target === 'next-steps' ? ' is-planned' : ''}"></span>`).join('');
  const details = Object.entries(nodes).map(([key, step]) => `<div data-node-detail="${escape(key)}"${key === 'input' ? '' : ' hidden'}>
    <h4>${escape(step.title)}</h4>
    <p>${escape(step.body)}</p>
    ${step.link ? `<a href="#${escape(key)}">${escape(step.link)} <span aria-hidden="true">↘</span></a>` : ''}
  </div>`).join('');

  return `<section class="research-map" aria-labelledby="${titleId}">
    <div class="research-map-header">
      <h3 id="${titleId}">实验流程</h3>
      <p id="${helpId}">拖动一个气泡，观察相连节点如何移动。点按查看说明。<span class="sr-only">聚焦气泡后可用方向键移动。</span></p>
      <button class="research-map-reset" type="button">复位布局</button>
    </div>
    <div class="research-map-board" role="group" aria-label="实验步骤" aria-describedby="${helpId}">
      <div aria-hidden="true">${edges}</div>
      ${bubbles}
    </div>
    <div class="research-map-detail" id="${detailId}" aria-live="polite" aria-atomic="true">${details}</div>
  </section>`;
}

export function mountResearchMaps(root) {
  for (const map of root.querySelectorAll('.research-map')) mountResearchMap(map);
}

function mountResearchMap(map) {
  const board = map.querySelector('.research-map-board');
  const nodes = new Map([...board.querySelectorAll('[data-node]')].map(button => [button.dataset.node, { button }]));
  const particles = [...nodes.values()];
  const details = map.querySelectorAll('[data-node-detail]');
  const edges = [...board.querySelectorAll('.research-map-edge')].map((element, index) => ({
    element, from: nodes.get(links[index][0]), to: nodes.get(links[index][1]),
  }));
  const bounds = { width: 0, height: 0 };
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let selected = nodes.get('input');
  let drag;
  let frame = 0;
  let framesRemaining = 0;
  let ignorePointerClick = false;

  function paint() {
    for (const node of particles) {
      node.button.style.left = `${node.x}px`;
      node.button.style.top = `${node.y}px`;
    }
    for (const { element, from, to } of edges) {
      const dx = to.x - from.x;
      const dy = to.y - from.y;
      const distance = Math.hypot(dx, dy);
      const start = from.radius + 3;
      const length = distance - start - to.radius - 5;
      element.hidden = length < 7;
      if (element.hidden) continue;
      element.style.left = `${from.x + dx / distance * start}px`;
      element.style.top = `${from.y + dy / distance * start}px`;
      element.style.width = `${length}px`;
      element.style.transform = `rotate(${Math.atan2(dy, dx)}rad)`;
    }
  }

  function simulate() {
    const fixed = drag?.moved ? drag.node : null;
    return stepResearchForces(particles, edges, bounds, fixed);
  }

  function animate() {
    frame = 0;
    const movement = simulate();
    paint();
    if (--framesRemaining > 0 && movement > .15) frame = requestAnimationFrame(animate);
  }

  function wake() {
    if (reduceMotion.matches) {
      cancelAnimationFrame(frame);
      frame = 0;
      for (let index = 0; index < 64 && simulate() > .15; index++) { /* settle before drawing */ }
      paint();
      return;
    }
    framesRemaining = 72;
    if (!frame) frame = requestAnimationFrame(animate);
  }

  function moveNode(node, x, y) {
    placeWithinBoard(node, x, y, bounds);
    node.anchorX = node.x;
    node.anchorY = node.y;
    node.vx = node.vy = 0;
    node.placement = [node.x / bounds.width, node.y / bounds.height];
    paint();
    wake();
  }

  function layout() {
    const width = board.clientWidth;
    const height = board.clientHeight;
    if (!width || !height) return;
    cancelAnimationFrame(frame);
    frame = 0;
    bounds.width = width;
    bounds.height = height;
    const defaults = width < 560 ? narrowLayout : wideLayout;
    for (const [key, node] of nodes) {
      node.radius = node.button.offsetWidth / 2;
      const [x, y] = defaults[key];
      placeWithinBoard(node, x * width, y * height, bounds);
      node.homeX = node.x;
      node.homeY = node.y;
      if (node.placement) placeWithinBoard(node, node.placement[0] * width, node.placement[1] * height, bounds);
      node.anchorX = node.x;
      node.anchorY = node.y;
      node.vx = node.vy = 0;
    }
    for (const link of edges) {
      const { from, to } = link;
      link.restLength = Math.hypot(to.homeX - from.homeX, to.homeY - from.homeY);
    }
    paint();
    board.dataset.ready = 'true';
  }

  function selectNode(node) {
    selected.button.setAttribute('aria-pressed', 'false');
    selected = node;
    selected.button.setAttribute('aria-pressed', 'true');
    for (const detail of details) detail.hidden = detail.dataset.nodeDetail !== selected.button.dataset.node;
    for (const { element, from, to } of edges) element.classList.toggle('is-connected', from === selected || to === selected);
  }

  const nodeFor = event => nodes.get(event.target.closest('[data-node]')?.dataset.node);

  board.addEventListener('pointerdown', event => {
    const node = nodeFor(event);
    if (!node || !event.isPrimary || event.button !== 0 || drag) return;
    ignorePointerClick = false;
    drag = { node, id: event.pointerId, startX: event.clientX, startY: event.clientY, x: node.x, y: node.y, moved: false };
    node.button.setPointerCapture(event.pointerId);
  });

  board.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (!drag.moved && Math.hypot(dx, dy) < 5) return;
    drag.moved = true;
    drag.node.button.classList.add('is-dragging');
    moveNode(drag.node, drag.x + dx, drag.y + dy);
  });

  function finishDrag(event) {
    if (drag?.id !== event.pointerId) return;
    ignorePointerClick = drag.moved;
    drag.node.button.classList.remove('is-dragging');
    drag = null;
    if (ignorePointerClick) wake();
  }

  for (const eventName of ['pointerup', 'pointercancel', 'lostpointercapture']) board.addEventListener(eventName, finishDrag);
  board.addEventListener('click', event => {
    const node = nodeFor(event);
    if (node && (event.detail === 0 || !ignorePointerClick) && node !== selected) selectNode(node);
  });
  board.addEventListener('keydown', event => {
    const node = nodeFor(event);
    const direction = arrowMoves[event.key];
    if (!node || !direction) return;
    event.preventDefault();
    moveNode(node, node.x + direction[0], node.y + direction[1]);
  });
  map.querySelector('.research-map-reset').addEventListener('click', () => {
    for (const node of nodes.values()) node.placement = null;
    layout();
  });

  layout();
  selectNode(selected);
  new ResizeObserver(layout).observe(board);
}

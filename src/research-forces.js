export function placeWithinBoard(node, x, y, { width, height }) {
  const inset = node.radius + 5;
  node.x = Math.max(inset, Math.min(width - inset, x));
  node.y = Math.max(inset, Math.min(height - inset, y));
}

function applyPairForce(from, to, x, y) {
  from.vx += x;
  from.vy += y;
  to.vx -= x;
  to.vy -= y;
}

export function stepResearchForces(nodes, links, bounds, fixed) {
  for (const node of nodes) {
    // A gentle pull toward the readable layout keeps the experiment sequence legible.
    node.vx += (node.anchorX - node.x) * .035;
    node.vy += (node.anchorY - node.y) * .035;
  }

  for (const { from, to, restLength } of links) {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const distance = Math.hypot(dx, dy);
    if (distance < 1) continue;
    const pull = (distance - restLength) * .046 / distance;
    applyPairForce(from, to, dx * pull, dy * pull);
  }

  for (const [index, from] of nodes.entries()) {
    for (let next = index + 1; next < nodes.length; next++) {
      const to = nodes[next];
      const dx = to.x - from.x;
      const dy = to.y - from.y;
      const distance = Math.hypot(dx, dy);
      const clearance = from.radius + to.radius + 15;
      const range = clearance + 36;
      if (distance >= range) continue;
      const push = (range - distance) * .008 + Math.max(clearance - distance, 0) * .25;
      if (distance < 1) applyPairForce(from, to, -push, 0);
      else applyPairForce(from, to, -dx * push / distance, -dy * push / distance);
    }
  }

  let movement = 0;
  for (const node of nodes) {
    if (node === fixed) {
      node.vx = node.vy = 0;
      continue;
    }
    node.vx *= .72;
    node.vy *= .72;
    const speed = Math.hypot(node.vx, node.vy);
    const scale = speed > 16 ? 16 / speed : 1;
    const previousX = node.x;
    const previousY = node.y;
    const x = previousX + node.vx * scale;
    const y = previousY + node.vy * scale;
    placeWithinBoard(node, x, y, bounds);
    movement = Math.max(movement, Math.abs(node.x - previousX), Math.abs(node.y - previousY));
    if (node.x !== x) node.vx = 0;
    if (node.y !== y) node.vy = 0;
  }
  return movement;
}

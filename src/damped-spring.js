// Exact critically damped integration keeps velocity continuous as targets change.
export function advanceDampedSpring(state, target, seconds, frequency) {
  const delta = state.position - target;
  const damping = Math.exp(-frequency * seconds);
  const step = (state.velocity + frequency * delta) * seconds;
  return {
    position: target + (delta + step) * damping,
    velocity: (state.velocity - frequency * step) * damping,
  };
}

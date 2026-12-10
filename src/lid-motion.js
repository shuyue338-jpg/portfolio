import { advanceDampedSpring } from './damped-spring.js';

export function advanceLid(state, target, seconds) {
  const omega = target > state.position ? 7.5 : 9;
  return advanceDampedSpring(state, target, seconds, omega);
}

import { firmwareLabMarkup, mountFirmwareLab } from './firmware-lab.js';

export const initialFirmwareState = () => ({ node: 'A', mode: 'simple', command: 'none' });

export function advanceFirmwareFlow(state, { command = 'none', outputDue = true } = {}) {
  const next = { ...state };
  const straight = { A: 'B', B: 'C', C: 'D', E: 'H', F: 'H', H: 'I', I: 'J', J: 'K', K: 'L', N: 'C', O: 'C' };
  if (state.node === 'D') {
    next.command = command;
    next.node = ({ t: 'E', s: 'F', j: 'G', d: 'G' })[command] || 'H';
  } else if (state.node === 'G') {
    next.mode = state.command === 'j' ? 'json' : 'simple'; next.node = 'H';
  } else if (state.node === 'L') next.node = outputDue ? 'M' : 'C';
  else if (state.node === 'M') next.node = state.mode === 'json' ? 'O' : 'N';
  else next.node = straight[state.node] || 'A';
  return next;
}

export function simulatedFirmwareReadings(inputs, zero = 0) {
  return { fsr1: Math.round(Number(inputs.fsr)), tension: Math.round(Number(inputs.tension) - zero), pressure: Number(inputs.pressure) };
}

export function mountFirmwareFlowcharts(root) {
  root.querySelectorAll('[data-animated-firmware]').forEach((figure, index) => {
    const fallback = figure.querySelector('.flowchart-scroll');
    const host = document.createElement('div');
    host.innerHTML = firmwareLabMarkup('firmware-' + index);
    const lab = host.firstElementChild;
    fallback.replaceWith(lab);
    mountFirmwareLab(lab, { initialFirmwareState, advanceFirmwareFlow, simulatedFirmwareReadings });
  });
}

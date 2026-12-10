import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { initialFirmwareState, advanceFirmwareFlow, simulatedFirmwareReadings } from '../src/firmware-flowchart.js';
import { firmwareLabEdges } from '../src/firmware-lab.js';

const svg = readFileSync(new URL('../public/assets/projects/multimodal-play/firmware-flowchart.svg', import.meta.url), 'utf8');
function run(options, count = 18) {
  let state = initialFirmwareState();
  const states = [state];
  for (let i = 0; i < count; i++) {
    const next = advanceFirmwareFlow(state, options);
    assert.ok(svg.includes(`data-from="${state.node}" data-to="${next.node}"`), `Missing chart edge ${state.node} → ${next.node}`);
    assert.ok(firmwareLabEdges.some(([from,to])=>from===state.node&&to===next.node), `Missing interactive edge ${state.node} → ${next.node}`);
    states.push(next); state = next;
  }
  return states;
}
test('command branches use the matching sensor path and preserve all chart edges', () => {
  for (const [command, branch] of [['none','H'], ['t','E'], ['s','F'], ['j','G'], ['d','G']]) {
    const states = run({ command });
    assert.equal(states[4].node, branch);
    assert.ok(states.some(s => s.node === 'I'));
    assert.ok(states.some(s => s.node === 'J'));
    assert.ok(states.some(s => s.node === 'K'));
    assert.ok(states.some(s => s.node === (command === 'j' ? 'O' : 'N')));
  }
});
test('simulated tare uses a zero offset and preserves subsequent force changes', () => {
  const input={fsr:1200,tension:3200,pressure:18};
  assert.equal(simulatedFirmwareReadings(input,3200).tension,0);
  assert.deepEqual(simulatedFirmwareReadings({...input,tension:4500},3200),{fsr1:1200,tension:1300,pressure:18});
});
test('an output time that has not arrived returns to C without emitting', () => {
  const states = run({ command: 'j', outputDue: false }, 28);
  assert.ok(states.some((s,i) => s.node === 'L' && states[i+1]?.node === 'C'));
  assert.ok(!states.some(s => ['M','N','O'].includes(s.node)));
});
test('the accepted command is latched and output mode survives the next loop', () => {
  let state = {node:'D', mode:'simple', command:'none'};
  state = advanceFirmwareFlow(state, {command:'j'});
  state = advanceFirmwareFlow(state, {command:'d'});
  assert.equal(state.mode, 'json');
  state = advanceFirmwareFlow({...state,node:'D'}, {command:'none'});
  assert.equal(state.mode, 'json');
  state = advanceFirmwareFlow({...state,node:'M'});
  assert.equal(state.node, 'O');
  state = advanceFirmwareFlow({...state,node:'D'}, {command:'d'});
  state = advanceFirmwareFlow(state);
  assert.equal(state.mode, 'simple');
});

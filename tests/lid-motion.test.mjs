import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { advanceLid } from '../src/lid-motion.js';

function move(state, target, duration, fps = 60) {
  let previous = state.position;
  for (let i = 0; i < Math.round(duration * fps); i++) {
    state = advanceLid(state, target, 1 / fps);
    assert.ok(state.position >= -1e-8 && state.position <= 1 + 1e-8, 'Lid stays within its travel');
    if (target === 1) assert.ok(state.position >= previous - 1e-8, 'Opening does not bounce');
    else assert.ok(state.position <= previous + 1e-8, 'Closing does not bounce');
    previous = state.position;
  }
  return state;
}

test('lid lifts gently, settles without a bounce and returns fully closed', () => {
  const start = { position: 0, velocity: 0 };
  assert.ok(move(start, 1, 0.1).position < 0.2, 'No sudden jump on hover');
  const opened = move(start, 1, 1.6);
  assert.ok(opened.position > 0.999 && opened.velocity < 0.002);
  const closed = move({ position: 1, velocity: 0 }, 0, 1.6);
  assert.ok(closed.position < 0.001 && Math.abs(closed.velocity) < 0.002);
});

test('hover reversal retains velocity rather than restarting from rest', () => {
  const opening = move({ position: 0, velocity: 0 }, 1, 0.2);
  const reversing = advanceLid(opening, 0, 0.000001);
  assert.ok(Math.abs(reversing.position - opening.position) < 0.00001);
  assert.ok(Math.abs(reversing.velocity - opening.velocity) < 0.001);
  let state = opening;
  for (let frame = 0; frame < 120; frame++) state = advanceLid(state, 0, 1 / 60);
  assert.ok(state.position < 0.001);
});

test('motion follows the same timing at 30, 60 and 120 fps', () => {
  const values = [30, 60, 120].map(fps => move({ position: 0, velocity: 0 }, 1, 0.8, fps).position);
  assert.ok(Math.max(...values) - Math.min(...values) < 1e-9);
});

test('published materials recover the original orange and green in the correct color space', async () => {
  const bytes = await readFile(new URL('../public/assets/explorations/pumpkin/pumpkin.glb', import.meta.url));
  const jsonLength = bytes.readUInt32LE(12);
  const model = JSON.parse(bytes.subarray(20, 20 + jsonLength).toString());
  const expected = [[240, 130, 40], [75, 146, 70]];
  const toSRGB = value => value <= 0.0031308 ? 12.92 * value : 1.055 * value ** (1 / 2.4) - 0.055;
  model.meshes.forEach((mesh, index) => {
    const primitive = mesh.primitives[0];
    const accessor = model.accessors[primitive.attributes.COLOR_0];
    const view = model.bufferViews[accessor.bufferView];
    const offset = 28 + jsonLength + (view.byteOffset || 0) + (accessor.byteOffset || 0);
    const material = model.materials[primitive.material].pbrMetallicRoughness;
    for (let channel = 0; channel < 3; channel++) {
      const linear = bytes[offset + channel] / 255 * material.baseColorFactor[channel];
      assert.equal(Math.round(toSRGB(linear) * 255), expected[index][channel]);
    }
    assert.equal(material.metallicFactor, 0);
    assert.ok(material.roughnessFactor >= 0.8);
  });
});

import { readFile, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const path = 'public/assets/explorations/pumpkin/pumpkin.glb';
const source = await readFile(path);
const jsonLength = source.readUInt32LE(12);
const model = JSON.parse(source.subarray(20, 20 + jsonLength).toString());
if (model.animations?.some(animation => animation.name === 'LidOpen')) {
  console.log('Pumpkin lid animation already prepared.');
} else {
  const lid = model.nodes.findIndex(node => node.name === 'Green whole lid and reinforced stem');
  assert.ok(lid >= 0, 'Original removable lid node is required');
  const offset = 20 + jsonLength;
  const binary = source.subarray(offset + 8, offset + 8 + source.readUInt32LE(offset));
  const times = Buffer.from(new Float32Array([0, 1]).buffer);
  // The source lid uses Z-up millimeters, beneath the web display transform.
  const positions = Buffer.from(new Float32Array([0, 0, 0, 0, 0, 26]).buffer);
  const append = (bytes, byteOffset, type, min, max) => {
    const bufferView = model.bufferViews.length;
    model.bufferViews.push({ buffer: 0, byteOffset, byteLength: bytes.length });
    const accessor = model.accessors.length;
    model.accessors.push({ bufferView, componentType: 5126, count: 2, type, ...(min ? { min, max } : {}) });
    return accessor;
  };
  const input = append(times, binary.length, 'SCALAR', [0], [1]);
  const output = append(positions, binary.length + times.length, 'VEC3');
  model.animations = [...(model.animations || []), { name: 'LidOpen', samplers: [{ input, output, interpolation: 'LINEAR' }], channels: [{ sampler: 0, target: { node: lid, path: 'translation' } }] }];
  const content = Buffer.concat([binary, times, positions]);
  model.buffers[0].byteLength = content.length;
  const raw = Buffer.from(JSON.stringify(model));
  const json = Buffer.alloc(Math.ceil(raw.length / 4) * 4, 0x20);
  raw.copy(json);
  const result = Buffer.alloc(28 + json.length + content.length);
  result.write('glTF'); result.writeUInt32LE(2, 4); result.writeUInt32LE(result.length, 8);
  result.writeUInt32LE(json.length, 12); result.writeUInt32LE(0x4e4f534a, 16); json.copy(result, 20);
  result.writeUInt32LE(content.length, 20 + json.length); result.writeUInt32LE(0x004e4942, 24 + json.length); content.copy(result, 28 + json.length);
  await writeFile(path, result);
  console.log('Added removable-lid lift animation; source geometry and colors unchanged.');
}

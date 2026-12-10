import { readFile, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const path = 'public/assets/explorations/pumpkin/pumpkin.glb';
const source = await readFile(path);
const jsonLength = source.readUInt32LE(12);
const model = JSON.parse(source.subarray(20, 20 + jsonLength).toString());
const offset = 20 + jsonLength;
const binary = source.subarray(offset + 8, offset + 8 + source.readUInt32LE(offset));
const toLinear = value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
model.materials = model.meshes.map((mesh, material) => {
  const accessor = model.accessors[mesh.primitives[0].attributes.COLOR_0];
  assert.equal(accessor.componentType, 5121);
  assert.equal(accessor.type, 'VEC4');
  assert.deepEqual(accessor.min, accessor.max, 'This adjustment expects the supplied uniform vertex colors');
  const view = model.bufferViews[accessor.bufferView];
  const colorOffset = (view.byteOffset || 0) + (accessor.byteOffset || 0);
  const rgb = [...binary.subarray(colorOffset, colorOffset + 3)].map(value => value / 255);
  // Original vertex colors were written as sRGB values. glTF treats them as linear.
  // A per-material multiplier corrects that mismatch without changing vertex data.
  const baseColorFactor = [...rgb.map(value => value ? toLinear(value) / value : 1), 1];
  mesh.primitives.forEach(primitive => { primitive.material = material; });
  return { name: `${mesh.name} · sRGB correction`, pbrMetallicRoughness: { baseColorFactor, metallicFactor: 0, roughnessFactor: 0.88 } };
});
const raw = Buffer.from(JSON.stringify(model));
const json = Buffer.alloc(Math.ceil(raw.length / 4) * 4, 0x20);
raw.copy(json);
const result = Buffer.alloc(28 + json.length + binary.length);
result.write('glTF'); result.writeUInt32LE(2, 4); result.writeUInt32LE(result.length, 8);
result.writeUInt32LE(json.length, 12); result.writeUInt32LE(0x4e4f534a, 16); json.copy(result, 20);
result.writeUInt32LE(binary.length, 20 + json.length); result.writeUInt32LE(0x004e4942, 24 + json.length); binary.copy(result, 28 + json.length);
await writeFile(path, result);
console.log('Corrected pumpkin sRGB vertex-color interpretation with matte non-metallic materials.');

/* Sculpted characters. The files in models/ are made by tools/models/*.py: a skin that
 * bends with its bones, in one draw call, lit by the same material as the castle. */
import * as THREE from "three";
import { solid } from "./kit.js";
import { unpack } from "./unpack.js";
import { lay } from "./hide.js";

const ready = new Map();

export function read(buffer) {
  const f = unpack(buffer);
  const { points, low, size } = f.info;
  const pos = Float32Array.from(f.position, (v, i) => low[i % 3] + (v / 65535) * size[i % 3]);
  const col = Float32Array.from(f.colour, (v) => (v / 255) ** 2);
  const kind = Float32Array.from(f.kind, (k) => (k & 15) + (k >> 5) * 0.05); // the fraction says what covers it, js/hide.js
  const g = new THREE.BufferGeometry();
  const put = (name, a, k, whole = false) => g.setAttribute(name, new THREE.BufferAttribute(a, k, whole));
  g.setIndex(new THREE.BufferAttribute(f.index, 1));
  put("position", pos, 3);
  // Four bytes to a step, as graphics chips like it.
  const four = new Int8Array(points * 4);
  for (let i = 0; i < points; i++) four.set(f.normal.subarray(i * 3, i * 3 + 3), i * 4);
  g.setAttribute("normal", new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(four, 4), 3, 0, true));
  put("color", col, 3);
  put("kind", kind, 1);
  put("skinIndex", f.bone, 4);
  put("skinWeight", f.weight, 4, true);
  const wrist = f.info.bones.find(([id]) => id === "tipR" || id === "f0R");
  if (f.info.spine) g.setAttribute("uv", new THREE.BufferAttribute(lay(g, { ...f.info, wrist: wrist.slice(2) }), 2));
  return { geometry: g, info: f.info, tinted: f.kind.map((k) => k & 16) };
}

export async function loadModels(names) {
  await Promise.all(
    names.map(async (name) => {
      const r = await fetch(`models/${name}.bin.txt`);
      if (!r.ok) throw new Error(`models/${name}.bin.txt: ${r.status}`);
      ready.set(name, read(await r.arrayBuffer()));
    })
  );
}

// The same shape, with its white fur dyed.
function dyed({ geometry, tinted }, tint) {
  if (!tint) return geometry;
  const g = new THREE.BufferGeometry().copy(geometry);
  const c = new THREE.Color(tint);
  const a = g.attributes.color;
  tinted.forEach((on, i) => on && a.setXYZ(i, a.getX(i) * c.r, a.getY(i) * c.g, a.getZ(i) * c.b));
  return g;
}

// One that never moves needs no bones.
export function still(name, tint) {
  const m = ready.get(name);
  const mesh = new THREE.Mesh(dyed(m, tint || m.info.base), solid);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/* A new body on its own bones: { mesh, bones: { name: Bone }, hang(bone, thing) }.
 * Every bone rests without turning, so rotations are simply added to zero. */
export function figure(name, tint = null) {
  const { info } = ready.get(name);
  const geometry = dyed(ready.get(name), tint);
  const list = info.bones.map(([id, , ...at]) => {
    const b = new THREE.Bone();
    b.name = id;
    b.userData.at = new THREE.Vector3(...at);
    return b;
  });
  const mesh = new THREE.SkinnedMesh(geometry, solid);
  info.bones.forEach(([, up], i) => {
    const b = list[i];
    b.position.copy(b.userData.at);
    if (up < 0) mesh.add(b);
    else {
      b.position.sub(list[up].userData.at);
      list[up].add(b);
    }
  });
  mesh.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(list), new THREE.Matrix4());
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false; // its limbs move; it is nearly always in view
  const bones = Object.fromEntries(list.map((b) => [b.name, b]));
  // Things to wear are drawn where they belong on the resting body, then follow one bone.
  const hang = (bone, thing) => {
    thing.position.sub(bones[bone].userData.at);
    bones[bone].add(thing);
    return thing;
  };
  return { mesh, bones, hang, info };
}

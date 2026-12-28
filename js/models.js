/* Sculpted characters. The files in models/ are made by tools/models/*.py: a skin that
 * bends with its bones, in one draw call, lit by the same material as the castle. */
import * as THREE from "three";
import { solid } from "./kit.js";

const ready = new Map();

export function read(buffer) {
  const n = new Uint32Array(buffer, 0, 1)[0];
  const info = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, n)));
  let at = 4 + n;
  const take = (Type, count) => {
    const a = new Type(buffer, at, count);
    at += a.byteLength;
    return a;
  };
  const { points, corners, low, size } = info;
  const pos = Float32Array.from(take(Uint16Array, points * 3), (v, i) => low[i % 3] + (v / 65535) * size[i % 3]);
  const index = take(Uint16Array, corners);
  const nor = take(Int8Array, points * 3);
  const col = Float32Array.from(take(Uint8Array, points * 3), (v) => (v / 255) ** 2);
  const kind = Float32Array.from(take(Uint8Array, points));
  const g = new THREE.BufferGeometry();
  const put = (name, a, k, whole = false) => g.setAttribute(name, new THREE.BufferAttribute(a, k, whole));
  g.setIndex(new THREE.BufferAttribute(index, 1));
  put("position", pos, 3);
  // Four bytes to a step, as graphics chips like it.
  const four = new Int8Array(points * 4);
  for (let i = 0; i < points; i++) four.set(nor.subarray(i * 3, i * 3 + 3), i * 4);
  g.setAttribute("normal", new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(four, 4), 3, 0, true));
  put("color", col, 3);
  put("kind", kind, 1);
  put("skinIndex", take(Uint8Array, points * 4), 4);
  put("skinWeight", take(Uint8Array, points * 4), 4, true);
  return { geometry: g, info };
}

export async function loadModels(names) {
  await Promise.all(
    names.map(async (name) => {
      const r = await fetch(`models/${name}.bin`);
      if (!r.ok) throw new Error(`models/${name}.bin: ${r.status}`);
      ready.set(name, read(await r.arrayBuffer()));
    })
  );
}

/* A new body on its own bones: { mesh, bones: { name: Bone }, hang(bone, thing) }.
 * Every bone rests without turning, so rotations are simply added to zero. */
export function figure(name) {
  const { geometry, info } = ready.get(name);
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

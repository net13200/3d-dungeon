/* Renderer, camera, input, animation clock and automatic quality. Rooms are
 * "views": { scene, targets, area?, frame(), tick(dt, t), tapFloor?(x, z), dragFrom?(target) }. */
import * as THREE from "three";
import { reflections, setLamps, setLite, setMoon, clock } from "./surface.js";

const PITCH = (56 * Math.PI) / 180;
const FOV = 34;
export const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
export const canvas = document.getElementById("stage");

export const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.info.autoReset = true;
// Keeps bright colours their own hue instead of washing them out.
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.08;
let env = reflections(renderer);
export const camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 160);
const forward = new THREE.Vector3();
// Most rooms share one angle; a view may ask for a steeper one (the chessboard).
function tilt(pitch = PITCH) {
  camera.rotation.set(-pitch, 0, 0);
  camera.updateMatrixWorld();
  forward.set(0, 0, -1).applyEuler(camera.rotation);
}
tilt();

let view = null;
let time = 0;
let insets = { top: 72, right: 8, bottom: 8, left: 8 };
const goal = new THREE.Vector3();
let landed = false; // false: jump to the goal instead of gliding

export const size = () => ({ w: window.innerWidth, h: window.innerHeight });
export const landscape = () => window.innerWidth > window.innerHeight * 1.15;
export const viewNow = () => view;

// ---------- Quality ----------
const LEVELS = [
  { ratio: 2, shadow: 2048 },
  { ratio: 1.5, shadow: 1024 },
  { ratio: 1.25, shadow: 1024, lite: true },
  { ratio: 1, shadow: 0, lite: true },
];
let quality = 0;
const frames = [];
function applyQuality() {
  const q = LEVELS[quality];
  setLite(!!q.lite);
  if (view) {
    view.scene.environment = q.lite ? null : env;
    view.scene.environmentIntensity = view.mirror ?? 0.75;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, q.ratio));
  renderer.shadowMap.enabled = q.shadow > 0;
  view?.scene.traverse((o) => {
    // Without reflections the sky light does their share.
    if (o.isHemisphereLight) o.intensity = (o.base ||= o.intensity) * (q.lite ? 1.7 : 1);
    if (o.isDirectionalLight) {
      o.castShadow = q.shadow > 0;
      if (q.shadow && o.shadow.mapSize.x !== q.shadow) {
        o.shadow.mapSize.set(q.shadow, q.shadow);
        o.shadow.map?.dispose();
        o.shadow.map = null;
      }
    }
  });
  resize();
}
let auto = true;
export const holdQuality = (q = 0) => {
  auto = false;
  quality = q;
  applyQuality();
}; // for tests and screenshots
function watch(ms) {
  if (!auto) return;
  if (ms > 250) return; // a pause, not a slow frame
  frames.push(ms);
  if (frames.length < 90) return;
  const mid = frames.slice().sort((a, b) => a - b)[45];
  frames.length = 0;
  if (mid > 24 && quality < LEVELS.length - 1) {
    quality++;
    applyQuality();
  }
}
let extra = [0, 0]; // what a reflection in water added
export const stats = () => ({ quality, calls: renderer.info.render.calls + extra[0], triangles: renderer.info.render.triangles + extra[1] });

// ---------- Camera ----------
const P = new THREE.Vector3();
const inv = new THREE.Quaternion();
/* Where the camera must be so that all points fit inside the part of the screen
 * that is free of buttons. The angle is fixed. */
function fit(points) {
  const { w, h } = size();
  const tan = Math.tan((FOV * Math.PI) / 360);
  const aspect = w / h;
  const L = (insets.left / w) * 2 - 1;
  const R = 1 - (insets.right / w) * 2;
  const B = (insets.bottom / h) * 2 - 1;
  const T = 1 - (insets.top / h) * 2;
  inv.copy(camera.quaternion).invert();
  const pts = points.map((p) => p.clone().applyQuaternion(inv));
  const at = (d) => {
    const c = new THREE.Vector3();
    pts.forEach((p) => c.add(p));
    c.multiplyScalar(1 / pts.length);
    let b;
    for (let i = 0; i < 12; i++) {
      b = [Infinity, -Infinity, Infinity, -Infinity];
      for (const p of pts) {
        const z = Math.max(0.1, d - (p.z - c.z));
        const x = (p.x - c.x) / (z * tan * aspect);
        const y = (p.y - c.y) / (z * tan);
        b = [Math.min(b[0], x), Math.max(b[1], x), Math.min(b[2], y), Math.max(b[3], y)];
      }
      c.x += ((b[0] + b[1]) / 2 - (L + R) / 2) * d * tan * aspect;
      c.y += ((b[2] + b[3]) / 2 - (B + T) / 2) * d * tan;
    }
    return { c, ok: b[1] - b[0] <= R - L && b[3] - b[2] <= T - B };
  };
  let lo = 4;
  let hi = 140;
  for (let i = 0; i < 22; i++) {
    const mid = (lo + hi) / 2;
    if (at(mid).ok) hi = mid;
    else lo = mid;
  }
  const { c } = at(hi);
  return c.add(P.set(0, 0, hi)).applyQuaternion(camera.quaternion);
}
export function aim(jump = false) {
  const f = view?.frame?.();
  if (!f) return;
  if (f.points) goal.copy(fit(f.points));
  else goal.copy(f.at).addScaledVector(forward, -f.distance);
  if (jump || reduced.matches) landed = false;
}
export function setInsets(i) {
  insets = i;
  aim();
}

function resize() {
  const { w, h } = size();
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener("resize", () => {
  resize();
  view?.layout?.();
  aim(true);
});

// ---------- Clock: tweens stop with the game when the tab is hidden ----------
const tweens = new Set();
export function tween(dur, fn, owner = view) {
  return new Promise((resolve) => tweens.add({ t: 0, dur: Math.max(0.001, dur), fn, resolve, owner }));
}
export const wait = (s) => tween(s, () => {});
export const ease = (k) => (k < 0.5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2);

let last = 0;
let running = false;
function frame(now) {
  if (!running) return;
  requestAnimationFrame(frame);
  const ms = now - last;
  last = now;
  watch(ms);
  step(Math.min(0.05, ms / 1000));
}
// Every torch of a view lights the stones round it. In twos where there are many.
const spot = new THREE.Vector3();
function lamps(t) {
  if (view.lamps) return view.lamps;
  const fire = view.torchPower ?? 1; // every room burns differently
  const list = (view.torches || []).map((f, i) => {
    f.getWorldPosition(spot);
    return { x: spot.x, y: spot.y + 0.7, z: spot.z + 0.7, power: (2.6 + Math.sin(t * 5.3 + i * 2) * 0.18 + Math.sin(t * 9 + i) * 0.12) * fire };
  });
  if (list.length <= 6) return list;
  return list.filter((_, i) => i % 2 === 0).map((a, i) => ({ x: (a.x + list[i * 2 + 1].x) / 2, y: a.y, z: (a.z + list[i * 2 + 1].z) / 2, power: a.power }));
}
function step(dt) {
  time += dt;
  for (const w of [...tweens]) {
    w.t += dt;
    const k = Math.min(1, w.t / w.dur);
    if (w.owner === view) w.fn(k);
    if (k >= 1) {
      tweens.delete(w);
      w.resolve();
    }
  }
  if (!view) return;
  view.tick(dt, time);
  clock(time);
  setLamps(lamps(time), view.torchPower);
  if (view.follows) aim();
  if (view.pilot) view.pilot(camera, dt, time);
  else if (!landed) {
    camera.position.copy(goal);
    landed = true;
  } else camera.position.lerp(goal, 1 - Math.exp(-dt * 3.2));
  setMoon(view.moon, view.litArea);
  if (lost) return;
  extra = [0, 0];
  if (view.reflect) {
    camera.updateMatrixWorld();
    const { render } = renderer.info;
    if (view.reflect(renderer, camera, !LEVELS[quality].lite)) extra = [render.calls, render.triangles];
  }
  renderer.render(view.scene, camera);
}
export function run(on) {
  if (on === running) return;
  running = on;
  if (on) {
    last = performance.now();
    requestAnimationFrame(frame);
  }
}

export function show(v) {
  const old = view;
  view = v;
  tilt(v.pitch);
  camera.up.set(0, 1, 0);
  v.layout?.();
  applyQuality();
  aim(true);
  focus = -1;
  if (old && old !== v) dispose(old);
}
function dispose(v) {
  v.leave?.();
  v.scene.background?.dispose?.();
  v.scene.traverse((o) => {
    o.geometry?.dispose();
    if (o.isInstancedMesh) o.dispose();
    if (o.material?.map && !o.isSprite && !o.shared) {
      o.material.map.dispose();
      o.material.dispose();
    }
    if (o.isDirectionalLight) o.shadow.dispose?.();
  });
}

// ---------- Lost graphics context: the game state lives outside the GPU ----------
let lost = false;
canvas.addEventListener("webglcontextlost", (e) => {
  e.preventDefault();
  lost = true;
});
canvas.addEventListener("webglcontextrestored", () => {
  lost = false;
  env = reflections(renderer); // it lived on the graphics chip
  applyQuality();
});

// ---------- Touch, mouse and keyboard ----------
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const bounds = new THREE.Box3();
const V = new THREE.Vector3();

function cast(x, y) {
  const { w, h } = size();
  ray.setFromCamera(ndc.set((x / w) * 2 - 1, 1 - (y / h) * 2), camera);
}
export function screenOf(p) {
  const { w, h } = size();
  V.copy(p).project(camera);
  return { x: ((V.x + 1) / 2) * w, y: ((1 - V.y) / 2) * h };
}
const live = () => (view?.targets || []).filter((t) => !t.off?.());
// A target is a box { id, pos, size }. A near miss still counts.
export function pick(x, y, reach = 34) {
  cast(x, y);
  let best = null;
  for (const t of live()) {
    bounds.setFromCenterAndSize(t.pos, t.size);
    const hit = ray.ray.intersectBox(bounds, V);
    if (hit) {
      const d = hit.distanceTo(ray.ray.origin) - (t.over || 0);
      if (!best || d < best.d) best = { t, d };
    }
  }
  if (best) return best.t;
  for (const t of live()) {
    const s = screenOf(t.pos);
    const d = Math.hypot(s.x - x, s.y - y);
    if (d < reach && (!best || d < best.d)) best = { t, d };
  }
  return best?.t || null;
}
export function floorAt(x, y, height = 0) {
  cast(x, y);
  floor.constant = -height;
  return ray.ray.intersectPlane(floor, new THREE.Vector3());
}

let grab = null;
// Flying: where the finger is, from −1 to 1 each way.
function steer(e, on) {
  const { w, h } = size();
  view.steer(on ? (e.clientX / w) * 2 - 1 : 0, on ? 1 - (e.clientY / h) * 2 : 0);
}
canvas.addEventListener("pointerdown", (e) => {
  if (view?.steer) {
    canvas.setPointerCapture?.(e.pointerId);
    steer(e, true);
  }
  if (!view || grab || view.busy) return;
  canvas.setPointerCapture?.(e.pointerId);
  focus = -1;
  grab = { id: e.pointerId, x: e.clientX, y: e.clientY, t: pick(e.clientX, e.clientY), drag: null, moved: false };
});
canvas.addEventListener("pointermove", (e) => {
  if (view?.steer && e.buttons) steer(e, true);
  if (!grab || e.pointerId !== grab.id) return;
  if (!grab.moved && Math.hypot(e.clientX - grab.x, e.clientY - grab.y) > 12) {
    grab.moved = true;
    if (grab.t && !view.busy) grab.drag = view.dragFrom?.(grab.t) || null;
  }
  grab.drag?.move(floorAt(e.clientX, e.clientY, 1.2));
});
const release = (e, cancelled) => {
  if (view?.steer) steer(e, false);
  if (!grab || e.pointerId !== grab.id) return;
  const g = grab;
  grab = null;
  if (g.drag) return g.drag.drop(cancelled ? null : pick(e.clientX, e.clientY, 60), floorAt(e.clientX, e.clientY, 1.2));
  if (cancelled || !view || view.busy) return;
  // A finger that slid a little on something that cannot be dragged is still a tap.
  if (g.t) return g.t.tap();
  const f = floorAt(e.clientX, e.clientY);
  if (f) view.tapFloor?.(f.x, f.z);
};
canvas.addEventListener("pointerup", (e) => release(e, false));
canvas.addEventListener("pointercancel", (e) => release(e, true));

// Arrow keys move a ring between the things that can be used, Enter uses one.
let focus = -1;
export const focused = () => (focus >= 0 ? live()[focus] : null);
window.addEventListener("keydown", (e) => {
  if (!view || e.target !== document.body) return;
  const way = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
  if (view.steer && way) return view.steer(way[0] * 0.8, way[1] * 0.8);
  const list = live();
  const dir = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (dir && list.length) {
    e.preventDefault();
    if (focus < 0 || !list[focus]) focus = 0;
    else {
      const a = screenOf(list[focus].pos);
      let best = null;
      list.forEach((t, i) => {
        const s = screenOf(t.pos);
        const along = (s.x - a.x) * dir[0] + (s.y - a.y) * dir[1];
        const side = Math.abs((s.x - a.x) * dir[1]) + Math.abs((s.y - a.y) * dir[0]);
        if (i !== focus && along > 4 && (!best || along + side * 2 < best.d)) best = { i, d: along + side * 2 };
      });
      if (best) focus = best.i;
    }
  } else if ((e.key === "Enter" || e.key === " ") && list[focus] && !view.busy) {
    e.preventDefault();
    list[focus].tap();
  }
});

window.addEventListener("keyup", (e) => view?.steer && /^Arrow/.test(e.key) && view.steer(0, 0));

// Light shared by every room: a warm key light that throws the shadows, and cool
// light from above. Torches and reflections do the rest.
export function lights(scene, { reach = 12, at = [0, 0, 0] } = {}) {
  scene.add(new THREE.HemisphereLight("#b9b0ff", "#5a3a50", 0.95));
  const sun = new THREE.DirectionalLight("#ffe6c6", 2.4);
  sun.position.set(at[0] - 7, 16, at[2] + 7);
  sun.target.position.set(...at);
  Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 45 });
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);
}

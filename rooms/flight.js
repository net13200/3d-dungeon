/* The flight over the kingdom. The world is one tile that repeats in all
 * directions, so there is no edge; the ground pushes the dragon up, so it can
 * never crash. Nothing to win: stars ring when he flies through them. */
import * as THREE from "three";
import { GreatDragon } from "../js/dragon.js";
import { Hero, Hatchling } from "../js/actors.js";
import { reduced } from "../js/engine.js";
import { KIND } from "../js/surface.js";
import { fadeDown, mesh, glowing, part, halo, cube as box, cyl, cone, ico, star } from "../js/kit.js";
import { rng } from "../js/rng.js";
import { sfx } from "../js/audio.js";

const PI = Math.PI;
const T = 170; // side of the world tile
const SKY = "#c3dff0"; // the mist far away
const LOW = 9;
const wrap = (v) => ((((v + T / 2) % T) + T) % T) - T / 2;

// Everything high enough to matter: { x, z, r, h }
const PEAKS = [];

function kingdom() {
  const r = rng(77);
  const g = [];
  const lights = [];
  // Meadows in several greens. The colours meet where the tile repeats.
  const grass = part(new THREE.PlaneGeometry(T, T, 36, 36), "#ffffff", [0, 0, 0], [-PI / 2, 0, 0]);
  const [gp, gc, ink] = [grass.attributes.position, grass.attributes.color, new THREE.Color()];
  const w = (PI * 2) / T;
  for (let i = 0; i < gp.count; i++) {
    const [x, z] = [gp.getX(i), gp.getZ(i)];
    const k = Math.sin(x * w * 3 + Math.sin(z * w * 2) * 1.6) * Math.cos(z * w * 4 + Math.sin(x * w * 2)) * 0.5 + 0.5;
    ink.set("#5fae5e").lerp(new THREE.Color("#a5cf6c"), k).toArray(gc.array, i * 3);
  }
  g.push(grass);
  const near = (x, z, d) => PEAKS.some((p) => Math.hypot(wrap(x - p.x), wrap(z - p.z)) < p.r + d);
  // Lakes lie flat, so they may cross nothing but grass.
  const lakes = [[-48, 34, 17], [44, -50, 14], [58, 48, 11]];
  lakes.forEach(([x, z, k]) => {
    g.push(part(cyl(k + 1.6, k + 1.6, 0.1, 18), "#f0dca0", [x, 0.06, z], [0, 0, 0], [1.15, 1, 0.9]), part(cyl(k, k, 0.12, 18), "#4f9fdc", [x, 0.12, z], [0, 0, 0], [1.15, 1, 0.9], KIND.water));
    g.push(part(cone(1.1, 2.2, 3), "#ffffff", [x + 3, 1.7, z], [0, 0.6, 0], [1, 1, 0.2]), part(box(2.4, 0.5, 1), "#c26a3f", [x + 3, 0.4, z], [0, 0.6, 0]));
  });
  // Mountains with snow.
  [[-50, -46, 15, 24], [-34, -56, 11, 17], [-62, -30, 10, 15], [20, 62, 12, 18], [34, 70, 9, 13]].forEach(([x, z, k, h], i) => {
    PEAKS.push({ x, z, r: k, h });
    g.push(part(cone(k, h, 7), ["#8f86b8", "#9a90c2"][i % 2], [x, h / 2, z], [0, i, 0]), part(cone(k * 0.36, h * 0.36, 7), "#ffffff", [x, h * 0.83, z], [0, i, 0]));
  });
  // The castle, awake: banners and light in every window.
  const [cx, cz] = [0, -20];
  PEAKS.push({ x: cx, z: cz, r: 13, h: 15 });
  g.push(part(cyl(13, 16, 3, 12), "#6fae66", [cx, 1.5, cz]), part(box(12, 5, 10), "#b9a8dc", [cx, 5.2, cz]));
  [[-6, -5], [6, -5], [-6, 5], [6, 5]].forEach(([x, z], i) => {
    g.push(part(cyl(1.9, 2.1, 9, 10), "#cbbcea", [cx + x, 7, cz + z]), part(cone(2.6, 4, 10), ["#e8744f", "#5b9cf0", "#ffc93c", "#d066c8"][i], [cx + x, 13.4, cz + z]), part(box(1.8, 0.8, 0.1), "#ffc93c", [cx + x + 0.9, 16, cz + z]));
    lights.push(part(box(0.8, 1.2, 0.2), "#ffe9a0", [cx + x, 8, cz + z + 1.95]));
  });
  g.push(part(cyl(2.6, 2.8, 12, 12), "#d8cbf2", [cx, 9, cz - 1]), part(cone(3.4, 5, 12), "#8a6be0", [cx, 17.4, cz - 1]), part(cyl(1.4, 1.4, 0.3, 12), "#7a4b2e", [cx, 4.6, cz + 5], [PI / 2, 0, 0], [1, 1, 1.5]));
  [-3, 3].forEach((x) => lights.push(part(box(0.9, 1.3, 0.2), "#ffe9a0", [cx + x, 5.8, cz + 5.02])));
  // A road, fields and three villages.
  for (let z = -4; z < T / 2 - 1; z += 4) g.push(part(box(3, 0.1, 4.2), "#e8d3a0", [Math.sin(z * 0.08) * 5, 0.08, z]));
  [[24, 14], [-20, 44], [62, 2]].forEach(([x, z], v) => {
    for (let i = 0; i < 4; i++) g.push(part(box(7, 0.08, 5), ["#e6d06a", "#a4d468", "#d8a85a", "#8fcf7a"][(i + v) % 4], [x - 10 + (i % 2) * 7.4, 0.07, z + 7 + (i >> 1) * 5.4]));
    for (let i = 0; i < 6; i++) {
      const [hx, hz] = [x + (i % 3) * 5 - 4 + r.next() * 2, z - (i >> 1) * 2.6 + r.next()];
      const a = r.next() * 0.8 - 0.4;
      g.push(part(box(2.6, 2, 2.2), ["#fff0d6", "#ffe0c8", "#e8f0ff"][i % 3], [hx, 1, hz], [0, a, 0]), part(cone(2.2, 1.7, 4), ["#d8573f", "#5b78c8", "#c2603a"][(i + v) % 3], [hx, 2.8, hz], [0, a + PI / 4, 0]));
      lights.push(part(box(0.5, 0.6, 0.1), "#ffe9a0", [hx + Math.sin(a) * 1.12, 1.1, hz + Math.cos(a) * 1.12], [0, a, 0]));
    }
  });
  // Woods.
  for (let i = 0; i < 230; i++) {
    const x = (r.next() - 0.5) * T;
    const z = (r.next() - 0.5) * T;
    const wet = lakes.some(([a, b, k]) => Math.hypot((x - a) / 1.15, (z - b) / 0.9) < k + 3);
    if (wet || near(x, z, 2) || Math.abs(x) < 8 || (Math.abs(x - 20) < 15 && Math.abs(z - 16) < 12) || (Math.abs(x + 23) < 14 && Math.abs(z - 46) < 13) || (Math.abs(x - 58) < 15 && Math.abs(z - 4) < 13)) continue;
    const s = 0.8 + r.next() * 0.9;
    if (i % 3) g.push(...[0, 1].map((j) => fadeDown(part(new THREE.ConeGeometry((1.6 - j * 0.5) * s, 2.9 * s, 8), i % 2 ? "#3f9a5c" : "#338a58", [x, (2 + j * 1.5) * s, z]), 0.55)));
    else g.push(part(cyl(0.25 * s, 0.35 * s, 1.6 * s, 4), "#8a5a34", [x, 0.8 * s, z]), fadeDown(part(new THREE.IcosahedronGeometry(1.5 * s, 1), ["#58b060", "#f0a0b8", "#7cc45a"][i % 9 === 0 ? 1 : i % 2 ? 0 : 2], [x, 2.5 * s, z], [0, 0, 0], 1, KIND.soft), 0.55));
  }
  return { land: mesh(g, { cast: false, receive: false }).geometry, lights: glowing(lights).geometry };
}
const ground = (x, z) => {
  let h = 0;
  for (const p of PEAKS) {
    const d = Math.hypot(wrap(x - p.x), wrap(z - p.z));
    const k = Math.max(0, Math.min(1, 1 - (d - p.r) / 26));
    h = Math.max(h, p.h * k * k * (3 - 2 * k));
  }
  return h;
};

// Deep blue above, warm mist at the horizon. It hangs still behind everything.
function sky() {
  const c = document.createElement("canvas");
  c.width = 8;
  c.height = 256;
  const g = c.getContext("2d");
  const d = g.createLinearGradient(0, 0, 0, 256);
  d.addColorStop(0, "#5fa8ea");
  d.addColorStop(0.3, "#a5d3f5");
  d.addColorStop(0.5, "#fbe8cf");
  d.addColorStop(1, "#cfe6ef");
  g.fillStyle = d;
  g.fillRect(0, 0, 8, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class Flight {
  constructor() {
    this.scene = new THREE.Scene();
    this.scene.background = sky();
    this.mirror = 0.45;
    this.scene.fog = new THREE.Fog(SKY, 45, 150);
    this.targets = [];
    this.busy = false;
    this.scene.add(new THREE.HemisphereLight("#dcecff", "#8fae7a", 1.5));
    const sun = new THREE.DirectionalLight("#ffe2b0", 2.9);
    sun.position.set(-20, 40, 25);
    this.scene.add(sun);
    PEAKS.length = 0;
    const { land, lights } = kingdom();
    const solid = mesh(land, { cast: false, receive: false }).material;
    const bright = glowing([part(box(1, 1, 1), "#fff")]).material;
    this.tiles = [];
    for (let i = -1; i <= 1; i++)
      for (let k = -1; k <= 1; k++) {
        const g = new THREE.Group();
        g.add(new THREE.Mesh(land, solid), new THREE.Mesh(lights, bright));
        g.position.set(i * T, 0, k * T);
        this.tiles.push(g);
        this.scene.add(g);
      }
    // Clouds and stars hang in the air and wrap round him.
    const r = rng(5);
    const puff = mesh([[0, 0, 0, 3], [2.6, -0.4, 0.4, 2.2], [-2.7, -0.3, 0.2, 2.3], [0.8, 0.9, -0.5, 2]].map(([x, y, z, s]) => part(ico(s, 1), "#ffffff", [x, y, z], [0, 0, 0], [1.2, 0.62, 1]))).geometry;
    const put = (geo, mat, n, low, high) => {
      const m = new THREE.InstancedMesh(geo, mat, n);
      m.frustumCulled = false;
      m.spots = Array.from({ length: n }, () => ({ x: (r.next() - 0.5) * T, y: low + r.next() * (high - low), z: (r.next() - 0.5) * T, off: 0 }));
      m.spots.forEach((p) => (p.y += ground(p.x, p.z)));
      this.scene.add(m);
      return m;
    };
    this.clouds = put(puff, new THREE.MeshLambertMaterial({ color: "#ffffff", emissive: "#9fb8d8", emissiveIntensity: 0.5 }), 26, 25, 34);
    this.stars = put(part(star(1.3), "#ffe25a"), bright, 30, 10, 17);
    this.dragon = new GreatDragon();
    this.dragon.up = 1;
    this.dragon.flying = true;
    this.craft = new THREE.Group();
    this.craft.add(this.dragon.group);
    this.hero = new Hero();
    this.pal = new Hatchling();
    this.hero.sitting = true;
    this.hero.group.position.set(0, 1.72, 0.3);
    this.pal.group.position.set(0, 1.98, -0.72);
    for (const a of [this.hero, this.pal]) this.dragon.body.add(a.group);
    this.hero.light.removeFromParent();
    this.scene.add(this.craft);
    this.sparkle = halo("#fff2a0", 6, 0);
    this.scene.add(this.sparkle);
    // His shadow on the land below: it shows how high he is.
    this.shade = new THREE.Mesh(new THREE.CircleGeometry(4.6, 24).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: "#1f4a3a", transparent: true, opacity: 0.22, depthWrite: false }));
    this.shade.scale.z = 0.7;
    this.scene.add(this.shade);
    this.yaw = PI; // towards the castle
    this.want = { x: 0, y: 0 };
    this.now = { x: 0, y: 0 };
    this.pos = new THREE.Vector3(0, LOW + 6, 62);
    this.craft.position.copy(this.pos);
    this.eye = null;
    this.calm = reduced.matches;
    this.met = 0;
  }
  // x: −1 left … 1 right, y: 1 up … −1 down
  steer(x, y) {
    this.want.x = Math.max(-1, Math.min(1, x * 1.4));
    this.want.y = Math.max(-1, Math.min(1, y * 1.3));
  }
  frame() {
    return null;
  }
  tick(dt, t) {
    const { pos, now, want, calm } = this;
    const lag = 1 - Math.exp(-dt * (calm ? 1.2 : 2.2));
    now.x += (want.x - now.x) * lag;
    now.y += (want.y - now.y) * lag;
    this.yaw -= now.x * dt * (calm ? 0.38 : 0.85);
    const v = calm ? 6 : 12.5;
    pos.x = wrap(pos.x + Math.sin(this.yaw) * v * dt);
    pos.z = wrap(pos.z + Math.cos(this.yaw) * v * dt);
    // Look a little ahead, so the climb over a mountain is soft.
    const ahead = Math.max(ground(pos.x, pos.z), ground(pos.x + Math.sin(this.yaw) * 10, pos.z + Math.cos(this.yaw) * 10));
    const low = ahead + LOW;
    this.height = Math.max(0, Math.min(16, (this.height ?? 5) + now.y * dt * (calm ? 2.5 : 6)));
    const y = low + this.height;
    pos.y += (y - pos.y) * (1 - Math.exp(-dt * 1.6));
    pos.y = Math.max(pos.y, ground(pos.x, pos.z) + 3.5);
    this.craft.position.copy(pos);
    this.craft.position.y += Math.sin(t * 1.7) * (calm ? 0.05 : 0.25);
    this.craft.rotation.set(-now.y * 0.25, this.yaw, now.x * (calm ? 0.08 : 0.42), "YXZ");
    this.shade.position.set(pos.x + 4, 0.3, pos.z - 5);
    this.shade.visible = ground(pos.x + 4, pos.z - 5) < 0.6;
    this.dragon.tick(dt, calm ? t * 0.6 : t, now.x);
    this.hero.tick(dt, t);
    this.pal.tick(dt, t);
    this.hang(this.clouds, t, false);
    this.hang(this.stars, t, true);
    this.sparkle.material.opacity = Math.max(0, this.sparkle.material.opacity - dt * 1.5);
  }
  hang(m, t, ring) {
    const o = (this.dummy ||= new THREE.Object3D());
    m.spots.forEach((p, i) => {
      const x = this.pos.x + wrap(p.x - this.pos.x + (ring ? 0 : t * 0.5));
      const z = this.pos.z + wrap(p.z - this.pos.z);
      const y = p.y + (ring ? Math.sin(t * 1.5 + i) * 0.4 : 0);
      o.position.set(x, y, z);
      o.rotation.y = ring ? t * 1.2 + i : i;
      o.scale.setScalar(ring && p.off > t ? 0.001 : ring ? 1 : 1 + (i % 4) * 0.25);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      if (ring && p.off <= t && Math.hypot(x - this.pos.x, (y - this.pos.y) * 0.7, z - this.pos.z) < 4.6) {
        p.off = t + 25;
        this.met++;
        sfx.fuse();
        this.hero.play();
        this.pal.play("happy");
        this.sparkle.position.set(x, y, z);
        this.sparkle.material.opacity = 0.9;
      }
    });
    m.instanceMatrix.needsUpdate = true;
  }
  // Behind and above the dragon; always level, so nobody gets dizzy.
  pilot(camera) {
    const wide = window.innerWidth > window.innerHeight;
    const back = wide ? 15 : 27;
    const at = new THREE.Vector3(this.pos.x - Math.sin(this.yaw) * back, this.pos.y + (wide ? 7.5 : 13), this.pos.z - Math.cos(this.yaw) * back);
    const look = new THREE.Vector3(this.pos.x + Math.sin(this.yaw) * 9, this.pos.y - (wide ? 0.6 : 1.5), this.pos.z + Math.cos(this.yaw) * 9);
    camera.position.copy(at);
    camera.lookAt(look);
  }
}

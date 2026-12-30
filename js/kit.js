/* Low-poly building kit, in the style of SugiGames/trailer/props.js: shapes are
 * coloured per vertex and merged, so a whole room is only a few draw calls. */
import * as THREE from "three";
import { lit, KIND } from "./surface.js";
import { FLOOR } from "./floors.js";
import { mergeGeometries } from "../vendor/three/BufferGeometryUtils.js";

export const solid = lit({ vertexColors: true });
export const glow = new THREE.MeshBasicMaterial({ vertexColors: true });
const PI = Math.PI;
const E = new THREE.Euler();
const Q = new THREE.Quaternion();
const M = new THREE.Matrix4();

// What a colour is made of, unless a part says otherwise.
const MADE_OF = new Map([
  ..."#ffc93c #ffd35c #ffd257 #ffc52e #ffe07a #ffb21f #ffdf80 #e0a63c #e8a52c #ffc96b #c9c3dc #7d7893 #68637f #59546e #5a4a66 #d9cff2 #5a4f74 #a9c3e8 #e39a4f #fff1c4".split(" ").map((c) => [c, KIND.metal]),
  ..."#e0382f #2f78e8 #2f9e4f #ffd02e #a04fe0 #d8443c #3f7fe0 #3fa45a #f2c230".split(" ").map((c) => [c, KIND.paint]),
  ..."#a5673a #935a31 #8a5a34 #7a4b2e #b06c3c #9a5b32 #8a6a34 #a8693c #6b4630 #6d5562 #624c5a #7a5a2c".split(" ").map((c) => [c, KIND.wood]),
]);

export function part(geo, color, p = [0, 0, 0], r = [0, 0, 0], s = 1, kind = null) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  for (const k of Object.keys(g.attributes)) if (k !== "position" && k !== "normal") g.deleteAttribute(k);
  const sc = Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s);
  g.applyMatrix4(M.compose(new THREE.Vector3(...p), Q.setFromEuler(E.set(...r)), sc));
  if (geo.userData.flat || !g.attributes.normal) g.computeVertexNormals();
  const c = new THREE.Color(color);
  const n = g.attributes.position.count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  g.setAttribute("color", new THREE.BufferAttribute(a, 3));
  return made(g, kind ?? MADE_OF.get(color) ?? KIND.clay);
}
// Says what a finished part is made of.
export const made = (g, kind) => g.setAttribute("kind", new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(kind), 1));
export const stone = (l) => l.flat(9).map((g) => (g.attributes.kind.getX(0) === KIND.clay ? made(g, KIND.stone) : g));
export const soft = (l) => l.flat(9).map((g) => (g.attributes.kind.getX(0) === KIND.metal ? g : made(g, KIND.soft)));
export const merge = (l) => mergeGeometries(l.flat(9));

const flat = (g) => ((g.userData.flat = true), g);
/* A box with round edges; the normals run on over the edge, so light catches it.
 * n: 1 for small things, 2 for what is seen from near. */
export function rounded(w, h, d, r, n = 1) {
  const k = 2 * n + 1;
  const g = new THREE.BoxGeometry(1, 1, 1, k, k, k).toNonIndexed();
  const p = g.attributes.position;
  const m = g.attributes.normal;
  const v = new THREE.Vector3();
  const o = new THREE.Vector3();
  const half = [w / 2 - r, h / 2 - r, d / 2 - r];
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    o.copy(v).normalize();
    p.setXYZ(i, Math.sign(v.x) * half[0] + o.x * r, Math.sign(v.y) * half[1] + o.y * r, Math.sign(v.z) * half[2] + o.z * r);
    // Nearly flat in the middle of a face, round at the edge.
    const e = [v.x, v.y, v.z].map((c) => (Math.abs(c) > 0.499 ? Math.sign(c) : Math.abs(c) > 0.5 / k + 0.01 ? c * 1.2 : c * 0.12));
    o.set(...e).normalize();
    m.setXYZ(i, o.x, o.y, o.z);
  }
  g.deleteAttribute("uv");
  return g;
}
export const cube = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const box = (w, h, d) => {
  const m = Math.min(w, h, d);
  return m < 0.06 ? cube(w, h, d) : rounded(w, h, d, Math.min(0.07, m * 0.22));
};
export const block = (w, h, d, c = 0.08) => rounded(w, h, d, Math.min(c * 1.25, Math.min(w, h, d) * 0.45), 2);

// A turned shape. rows: [radius, y, normal out, normal up], from the bottom to the top.
export function turned(rows, n = 20) {
  const pos = [];
  const nor = [];
  for (let k = 0; k < rows.length - 1; k++) {
    const [a, b] = [rows[k], rows[k + 1]];
    for (let i = 0; i < n; i++) {
      const put = (q, j) => {
        const t = (j / n) * PI * 2;
        pos.push(Math.sin(t) * q[0], q[1], Math.cos(t) * q[0]);
        const l = Math.hypot(q[2], q[3]) || 1;
        nor.push((Math.sin(t) * q[2]) / l, q[3] / l, (Math.cos(t) * q[2]) / l);
      };
      if (a[0] > 1e-4) put(a, i), put(a, i + 1), put(b, i + 1);
      if (b[0] > 1e-4) put(a, i), put(b, i + 1), put(b, i);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  return g;
}
// Up to six sides they are cut like a stone, above that round and with soft rims.
export function cyl(a, b, h, n = 10) {
  if (n <= 6) return flat(new THREE.CylinderGeometry(a, b, h, n));
  const c = Math.min(0.05, h * 0.25, Math.max(0.01, Math.min(a, b) * 0.3));
  const up = (b - a) / h;
  const y = h / 2;
  return turned([[0, -y, 0, -1], [Math.max(0, b - c), -y, 0, -1], [b, -y + c, 1, up], [a, y - c, 1, up], [Math.max(0, a - c), y, 0, 1], [0, y, 0, 1]], Math.min(36, Math.round(n * 1.8)));
}
export function cone(r, h, n = 7) {
  if (n <= 5) return flat(new THREE.ConeGeometry(r, h, n));
  const y = h / 2;
  const up = r / h;
  return turned([[0, -y, 0, -1], [r * 0.92, -y, 0, -1], [r, -y + h * 0.04, 1, up * 0.6], [r * 0.12, y - h * 0.1, 1, up], [0, y, 0.5, 1]], Math.min(30, Math.round(n * 1.8)));
}
export const ico = (r, d = 1) => new THREE.IcosahedronGeometry(r, d === 0 ? 0 : r < 0.12 ? 2 : d + 2);
export const tor = (R, r, a = 6, b = 24, arc = PI * 2) => new THREE.TorusGeometry(R, r, Math.max(8, a), Math.round(b * 1.4), arc);

// A stone's front only: flat in the middle, falling away at the edges. Faces +z.
function slab(w, h, edge, deep, tilt = [0, 0]) {
  const pos = [];
  const nor = [];
  const [x, y] = [w / 2, h / 2];
  const I = [[-x + edge, -y + edge], [x - edge, -y + edge], [x - edge, y - edge], [-x + edge, y - edge]];
  const O = [[-x, -y], [x, -y], [x, y], [-x, y]];
  const put = (q, z, nx, ny) => {
    pos.push(q[0], q[1], z);
    const l = Math.hypot(nx, ny, 1);
    nor.push(nx / l, ny / l, 1 / l);
  };
  const inner = (i) => put(I[i], 0, tilt[0], tilt[1]);
  const outer = (i) => put(O[i], -deep, Math.sign(O[i][0]) * 1.1, Math.sign(O[i][1]) * 1.1);
  [0, 1, 2, 0, 2, 3].forEach(inner);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    outer(i), outer(j), inner(j), outer(i), inner(j), inner(i);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  return g;
}
export function star(r, inner = 0.48, depth = 0.16) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i * PI) / 5 + PI / 2;
    const k = i % 2 ? r * inner : r;
    s[i ? "lineTo" : "moveTo"](Math.cos(a) * k, Math.sin(a) * k);
  }
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 1 }).translate(0, 0, -depth / 2);
}

export function mesh(parts, { cast = true, receive = true, material = solid } = {}) {
  const m = new THREE.Mesh(Array.isArray(parts) ? merge(parts) : parts, material);
  m.castShadow = cast && material === solid;
  m.receiveShadow = receive && material === solid;
  return m;
}
export const glowing = (parts) => mesh(parts, { material: glow });

// A soft halo: the cheap version of bloom.
let haloTexture = null;
export function halo(color, size, opacity = 0.55) {
  if (!haloTexture) {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const g = c.getContext("2d");
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, "rgba(255,255,255,1)");
    grd.addColorStop(0.35, "rgba(255,255,255,.35)");
    grd.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
    haloTexture = new THREE.CanvasTexture(c);
  }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  s.scale.setScalar(size);
  return s;
}

// A plane with a canvas on it. draw(ctx, w, h) can be called again at any time.
export function sign(w, h, px, draw, { transparent = false } = {}) {
  const c = document.createElement("canvas");
  c.width = px;
  c.height = Math.round((px * h) / w);
  const ctx = c.getContext("2d");
  ctx.direction = "ltr"; // numbers and exercises always run left to right
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent, toneMapped: false }));
  m.renderOrder = 1; // over the beams of light, so it can always be read
  m.redraw = (fn) => {
    ctx.clearRect(0, 0, c.width, c.height);
    fn(ctx, c.width, c.height);
    tex.needsUpdate = true;
  };
  m.redraw(draw);
  return m;
}
// A stone with a picture on its face (towards +z). One draw call, lit like the rest.
const blocks = new Map();
export function tile(w, h, d, draw, px = 128) {
  const id = [w, h, d].join();
  if (!blocks.has(id)) {
    const g = part(rounded(w, h, d, Math.min(w, h, d) * 0.3, 2), "#ffffff");
    g.deleteAttribute("color");
    g.deleteAttribute("kind");
    const p = g.attributes.position;
    const uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) uv.set([p.getX(i) / w + 0.5, p.getY(i) / h + 0.5], i * 2);
    g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    blocks.set(id, g);
  }
  const c = document.createElement("canvas");
  c.width = Math.round(w >= h ? px : (px * w) / h);
  c.height = Math.round(w >= h ? (px * h) / w : px);
  const ctx = c.getContext("2d");
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const m = new THREE.Mesh(blocks.get(id), lit({ map: tex }, KIND.glaze));
  m.redraw = (fn) => {
    ctx.clearRect(0, 0, c.width, c.height);
    fn(ctx, c.width, c.height);
    tex.needsUpdate = true;
  };
  m.drop = () => {
    m.removeFromParent();
    tex.dispose();
    m.material.dispose();
  };
  m.redraw(draw);
  return m;
}
// One centred line that always fits. Hebrew runs right to left, numbers never do.
export function label(c, s, x, y, size, color, { max = Infinity, rtl = false } = {}) {
  c.direction = rtl ? "rtl" : "ltr";
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillStyle = color;
  c.font = `800 ${Math.round(size)}px ${FONT}`;
  const w = c.measureText(s).width;
  if (w > max) c.font = `800 ${Math.floor((size * max) / w)}px ${FONT}`;
  c.fillText(s, x, y);
  c.direction = "ltr";
}
// A stone face: a letter, a number or a short word.
export const face = (s, { bg = "#e9e0f7", ink = "#3a2e5c", edge = null, size = 0.68 } = {}) => (c, w, h) => {
  c.fillStyle = edge || bg;
  c.fillRect(0, 0, w, h);
  if (edge) {
    // A raised rim round a plate that is a little hollow.
    const k = Math.min(w, h) * 0.12;
    c.fillStyle = "#00000030";
    c.beginPath();
    c.roundRect(k * 0.82, k * 0.82, w - k * 1.64, h - k * 1.64, k * 0.9);
    c.fill();
    c.fillStyle = bg;
    c.beginPath();
    c.roundRect(k, k * 1.12, w - k * 2, h - k * 2.12, k * 0.7);
    c.fill();
    c.fillStyle = "#ffffff38";
    c.fillRect(k * 1.4, h - k * 1.35, w - k * 2.8, k * 0.22);
  }
  label(c, s, w / 2, h * 0.53, h * size, ink, { max: w * 0.82, rtl: /[א-ת]/.test(s) });
};
export const FONT = '"Noto Sans Hebrew", "Arial Hebrew", sans-serif';
export function plate(ctx, w, h, bg, edge, r = 0.18) {
  const k = Math.min(w, h);
  ctx.beginPath();
  ctx.roundRect(k * 0.04, k * 0.04, w - k * 0.08, h - k * 0.08, k * r);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.lineWidth = k * 0.05;
  ctx.strokeStyle = edge;
  ctx.stroke();
}

// ---------- Rooms ----------
export const hash = (x, y) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5;
  return s - Math.floor(s);
};
const shade = (c, k) => "#" + new THREE.Color(c).multiplyScalar(k).getHexString();

/* Flagstones clipped to a shape: inside(x, z) decides. Some lie across two places.
 * dim(x, z): 1 in the open, less where little light comes, such as along a wall. */
export function floorTiles(w, d, size, color, inside = () => true, dim = () => 1) {
  const l = [];
  const [cols, rows] = [Math.ceil(w / size), Math.ceil(d / size)];
  const at = (i, k) => [-w / 2 + size / 2 + i * size, -d / 2 + size / 2 + k * size];
  const used = new Set();
  const id = (i, k) => i * 1000 + k;
  const free = (i, k) => i < cols && k < rows && !used.has(id(i, k)) && inside(...at(i, k));
  for (let i = 0; i < cols; i++)
    for (let k = 0; k < rows; k++) {
      if (!free(i, k)) continue;
      const [x, z] = at(i, k);
      const q = hash(x, z);
      let [a, b] = [1, 1];
      if (q < 0.2 && free(i + 1, k)) a = 2;
      else if (q > 0.82 && free(i, k + 1)) b = 2;
      for (let m = 0; m < a; m++) for (let n = 0; n < b; n++) used.add(id(i + m, k + n));
      const [cx, cz] = [x + ((a - 1) * size) / 2, z + ((b - 1) * size) / 2];
      l.push(part(slab(a * size - 0.03, b * size - 0.03, 0.09, 0.05, [(hash(z, x) - 0.5) * 0.05, (q - 0.5) * 0.05]), shade(color, 0.9 + hash(z, x) * 0.24), [cx, hash(z, x) * 0.02, cz], [-PI / 2, 0, 0], 1, KIND.stone));
      l.push(part(new THREE.PlaneGeometry(a * size, b * size), shade(color, 0.32), [cx, -0.045, cz], [-PI / 2, 0, 0], 1, KIND.stone));
    }
  for (const g of l) {
    const p = g.attributes.position;
    const c = g.attributes.color;
    for (let i = 0; i < p.count; i++) {
      const k = dim(p.getX(i), p.getZ(i));
      c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k);
    }
  }
  return l;
}
/* The floor of one of the six rooms (js/floors.js), a sheet of w by d round z = at. back:
 * z of the wall, calm: half the width that stays quiet, gap: [from, to], a canyon across. */
export function roomFloor(id, { w = 40, d = 34, at = 0, back = -8.6, calm = 4.6, gap = null } = {}) {
  const [far, near] = [at - d / 2, at + d / 2];
  const color = new THREE.Color(THEMES[id].floor);
  const ease = (a, b, v) => ((v = Math.min(1, Math.max(0, (v - a) / (b - a)))), v * v * (3 - 2 * v));
  return (gap ? [[far, gap[0]], [gap[1], near]] : [[far, near]]).map(([a, b]) => {
    const g = part(new THREE.PlaneGeometry(w, b - a, 24, Math.max(4, Math.round((b - a) * 0.8))), "#fff", [0, 0.012, (a + b) / 2], [-PI / 2, 0, 0]);
    const [p, c, k] = [g.attributes.position, g.attributes.color, g.attributes.kind];
    for (let i = 0; i < p.count; i++) {
      const [x, z] = [Math.abs(p.getX(i)), p.getZ(i)];
      // Dark along the wall and out to the sides, and a little darker in front, where nothing happens.
      const light = Math.min(1, 0.55 + Math.max(0, z - back) * 0.16) * (1 - 0.45 * ease(5, 16, x)) * (1 - 0.22 * ease(3.5, 9, z));
      c.setXYZ(i, color.r * light, color.g * light, color.b * light);
      const wet = gap ? 1 - ease(0.2, 1.8, Math.min(Math.abs(z - gap[0]), Math.abs(z - gap[1]))) : 0;
      k.setX(i, FLOOR[id] + 0.4 * Math.max(ease(calm, calm + 4, x), 1 - ease(back + 0.8, back + 3.4, z), ease(6, 10, z) * 0.5, wet * 0.8));
    }
    return g;
  });
}
// A soot mark on the floor, w wide.
let soot = null;
export function scorch(w, d) {
  if (!soot) {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const g = c.getContext("2d");
    for (let i = 0; i < 26; i++) {
      const [a, r] = [hash(i, 1) * PI * 2, hash(i, 2) * 15];
      const [x, y] = [32 + Math.cos(a) * r, 32 + Math.sin(a) * r];
      const f = g.createRadialGradient(x, y, 0, x, y, 9 + hash(i, 3) * 7);
      f.addColorStop(0, "rgba(255,255,255,.22)");
      f.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = f;
      g.fillRect(0, 0, 64, 64);
    }
    soot = new THREE.MeshBasicMaterial({ color: "#170b0e", transparent: true, opacity: 0.72, depthWrite: false });
    soot.alphaMap = new THREE.CanvasTexture(c);
    g.globalCompositeOperation = "destination-over";
    g.fillStyle = "#000";
    g.fillRect(0, 0, 64, 64);
  }
  return new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-PI / 2).translate(0, 0.025, 0), soot);
}
// A wall of cut stones along x, facing +z. It gets darker towards the top.
export function wall(w, h, color, seed = 0) {
  const l = [part(cube(w, h, 0.3), shade(color, 0.36), [0, h / 2, -0.2], [0, 0, 0], 1, KIND.stone)];
  for (let r = 0; r < h / 0.8; r++) {
    if (r * 0.8 + 0.8 > h + 0.01) break;
    const high = Math.max(0.2, 1 - Math.max(0, r * 0.8 - 4) * 0.1);
    for (let x = -w / 2 - (r % 2 ? 0.8 : 0) - hash(r, seed) * 0.3; x < w / 2; ) {
      const wide = 1.25 + hash(x + seed, r) * 0.8;
      const [lo, hi] = [Math.max(-w / 2, x), Math.min(w / 2, x + wide)];
      x += wide;
      if (hi - lo < 0.2) continue;
      const k = hash(lo + seed, r);
      l.push(part(slab(hi - lo - 0.05, 0.75, 0.1, 0.1, [(k - 0.5) * 0.12, (hash(r, lo) - 0.5) * 0.12]), shade(color, (0.86 + k * 0.32) * high), [(lo + hi) / 2, r * 0.8 + 0.4, 0.06 + k * 0.06], [0, 0, 0], 1, KIND.stone));
    }
  }
  return l;
}
export function torch() {
  const g = new THREE.Group();
  g.add(mesh([part(cyl(0.09, 0.05, 0.7, 6), "#6b4630", [0, 0, 0.12], [0.25, 0, 0]), part(cyl(0.17, 0.1, 0.18, 7), "#3b3450", [0, 0.36, 0.2])], { cast: false }));
  const drop = (r, h, low, high) => {
    const g = part(turned([[0, 0, 0, -1], [r * 0.7, h * 0.07, 1, 0], [r, h * 0.24, 1, 0], [r * 0.72, h * 0.5, 1, 0], [r * 0.28, h * 0.8, 1, 0], [0, h, 0, 1]], 10), "#ffffff");
    const [p, c, k] = [g.attributes.position, g.attributes.color, new THREE.Color()];
    for (let i = 0; i < p.count; i++) k.set(low).lerp(new THREE.Color(high), Math.min(1, p.getY(i) / h)).toArray(c.array, i * 3);
    return g;
  };
  const flame = glowing([drop(0.19, 0.72, "#ffb13b", "#ff5a1e"), drop(0.115, 0.42, "#fffbe0", "#ffd35c").translate(0, 0.03, 0.09)]);
  flame.position.set(0, 0.42, 0.2);
  const h = halo("#ff9a45", 3.2, 0.5);
  h.position.set(0, 0.7, 0.35);
  g.add(flame, h);
  const seed = Math.random() * 9;
  g.lit = (on) => (flame.visible = h.visible = on);
  g.tick = (t) => {
    const k = 1 + Math.sin(t * 9 + seed) * 0.08 + Math.sin(t * 5.3 + seed * 2) * 0.07;
    flame.scale.set(1.04 - (k - 1) * 0.6, k, 1);
    flame.rotation.z = Math.sin(t * 3.7 + seed) * 0.09;
    h.material.opacity = 0.42 * k;
  };
  return g;
}
// A six-sided shaft with a cut point.
const shard = (h) => turned([[0.13, 0 - h / 2, 1, 0], [0.17, h * 0.18, 1, 0], [0, h / 2, 0, 1]], 6);
/* Specks that float in the light. place: the box they live in, [x, y, z, w, h, d].
 * One draw call; they drift by turning a little. */
export function motes(n, [x, y, z, w, h, d], color, size = 0.16) {
  halo(color, 1); // makes the soft dot
  const p = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) p.set([x + (hash(i, 1) - 0.5) * w, y + hash(i, 2) * h, z + (hash(i, 3) - 0.5) * d], i * 3);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(p.slice(), 3));
  const m = new THREE.Points(g, new THREE.PointsMaterial({ map: haloTexture, color, size, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
  m.shared = true; // its picture is used by others too
  m.frustumCulled = false;
  m.tick = (t) => {
    const a = g.attributes.position;
    for (let i = 0; i < n; i++) a.setXYZ(i, p[i * 3] + Math.sin(t * 0.3 + i * 1.7) * 0.6, p[i * 3 + 1] + Math.sin(t * 0.45 + i * 2.3) * 0.3, p[i * 3 + 2] + Math.cos(t * 0.26 + i) * 0.5);
    a.needsUpdate = true;
    m.material.opacity = 0.65 + Math.sin(t * 1.3) * 0.2;
  };
  return m;
}
// Colours that get darker the lower they are: r from the top (1) to the foot.
export function fadeDown(g, foot = 0.6) {
  g.computeBoundingBox();
  const { min, max } = g.boundingBox;
  const [p, c] = [g.attributes.position, g.attributes.color];
  for (let i = 0; i < p.count; i++) {
    const k = foot + ((1 - foot) * (p.getY(i) - min.y)) / (max.y - min.y || 1);
    c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k);
  }
  return g;
}
export function crystal(color) {
  const l = [];
  [[0, 0, 1.1, 0], [0.3, 0.1, 0.7, -0.4], [-0.28, 0.12, 0.6, 0.45], [0.05, 0.3, 0.45, 0.2]].forEach(([x, z, h, r]) =>
    l.push(part(flat(shard(h)), shade(color, 0.8 + h * 0.25), [x, h / 2, z], [0, 0, r], 1, KIND.gem))
  );
  return l;
}
export function plant() {
  const l = [part(cyl(0.34, 0.24, 0.42, 8), "#b8683f", [0, 0.21, 0])];
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9;
    l.push(part(cone(0.13, 0.85 + (i % 3) * 0.18, 4), i % 2 ? "#4fb36a" : "#3a9458", [Math.cos(a) * 0.18, 0.75, Math.sin(a) * 0.18], [Math.sin(a) * 0.45, 0, -Math.cos(a) * 0.45]));
  }
  l.push(part(ico(0.13, 0), "#ff8fb0", [0.2, 1.2, 0.12]), part(ico(0.11, 0), "#ffd35c", [-0.2, 1.1, 0.16]));
  return l;
}
export const scaleShape = () => {
  const s = new THREE.Shape();
  s.moveTo(0, -0.5).quadraticCurveTo(0.5, -0.1, 0.42, 0.28).quadraticCurveTo(0.2, 0.5, 0, 0.44).quadraticCurveTo(-0.2, 0.5, -0.42, 0.28).quadraticCurveTo(-0.5, -0.1, 0, -0.5);
  return new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 1, curveSegments: 6 });
};
/* What stands and hangs along the back wall: pillars, and tall windows with the
 * moon behind them. Returns the parts, and the panes that shine. */
export function dressing(color, back, { pillars = [5.9, 11.8], windows = [0, 8.85] } = {}) {
  const both = (l) => l.flatMap((x) => (x ? [-x, x] : [0]));
  const pale = shade(color, 1.35);
  const l = both(pillars).flatMap((x) => [
    part(block(1.35, 0.6, 0.9, 0.1), pale, [x, 0.3, back + 0.35], [0, 0, 0], 1, KIND.stone),
    part(cyl(0.44, 0.5, 5, 10), shade(color, 1.15), [x, 3, back + 0.35], [0, 0, 0], 1, KIND.stone),
    part(block(1.3, 0.45, 0.9, 0.1), pale, [x, 5.6, back + 0.35], [0, 0, 0], 1, KIND.stone),
    part(cyl(0.55, 0.55, 0.16, 10), "#ffc93c", [x, 5.28, back + 0.35]),
  ]);
  const panes = [];
  const [w, h, y] = [1.5, 2.1, 5.1];
  for (const x of both(windows)) {
    for (const s of [-1, 1]) l.push(part(block(0.32, h + 0.2, 0.5, 0.07), pale, [x + s * (w / 2 + 0.1), y + h / 2, back + 0.15], [0, 0, 0], 1, KIND.stone));
    for (let i = 0; i < 5; i++) {
      const a = ((i + 0.5) / 5) * PI;
      l.push(part(block(0.36, 0.62, 0.5, 0.07), pale, [x + Math.cos(a) * (w / 2 + 0.1), y + h + Math.sin(a) * (w / 2 + 0.1), back + 0.15], [0, 0, a], 1, KIND.stone));
    }
    l.push(part(block(w + 0.9, 0.3, 0.7, 0.07), pale, [x, y - 0.1, back + 0.2], [0, 0, 0], 1, KIND.stone));
    for (const [bw, bh, by] of [[0.07, h + w / 2, y + h / 2 + w / 4], [w, 0.07, y + h * 0.5], [w, 0.07, y + h]]) l.push(part(cube(bw, bh, 0.08), "#4a4160", [x, by, back + 0.2]));
    const s = new THREE.Shape().moveTo(-w / 2, 0).lineTo(w / 2, 0).lineTo(w / 2, h).absarc(0, h, w / 2, 0, PI, false).lineTo(-w / 2, 0);
    panes.push(fadeDown(part(new THREE.ShapeGeometry(s, 8), "#a9d0ff", [x, y, back + 0.12]), 0.55));
  }
  return { stones: l, panes, beams: both(windows).map((x) => [x, y, w, h]) };
}
// Moonlight falling into the room from windows: [x, y, w, h] each. It ends close to
// the wall, so it never lies over the stones he has to read.
export function moonlight(list, back, reach = 3) {
  const pos = [];
  const col = [];
  for (const [x, y, w, h] of list) {
    const put = (px, py, pz, k) => (pos.push(px, py, pz), col.push(0.42 * k, 0.55 * k, 0.9 * k));
    for (const [d, k] of [[0, 0.3], [0.35, 0.22], [-0.35, 0.22]]) {
      const [a, b] = [x - w / 2 + d, x + w / 2 + d];
      const [f, g] = [a + 0.7, b + 1.5];
      put(a, y + h * 0.8, back + 0.3, k), put(f, 0.1, back + reach, 0), put(b, y + h * 0.8, back + 0.3, k);
      put(b, y + h * 0.8, back + 0.3, k), put(f, 0.1, back + reach, 0), put(g, 0.1, back + reach, 0);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  return new THREE.Mesh(g, beam);
}
const beam = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.26, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
// Cut stone round doors and windows is a little lighter than the wall.
export const pale = (wall) => shade(wall, 1.3);
export const THEMES = {
  // fire: how strong its torches are.
  vault: { fire: 1, bg: "#1a1430", floor: "#6d5a86", wall: "#7b6590", rug: "#b0506a" },
  stairs: { fire: 0.5, bg: "#16203c", floor: "#8296bb", wall: "#5f77a3", rug: "#4f6fc0" },
  crystals: { fire: 0.75, bg: "#1c1238", floor: "#6b5c94", wall: "#5e4a8c", rug: "#8a4fb8" },
  forge: { fire: 1.7, bg: "#2a1626", floor: "#93604f", wall: "#7d5560", rug: "#c2603a" },
  bridge: { fire: 0.7, bg: "#101c2e", floor: "#6a8480", wall: "#456a70", rug: "#3f8a66" },
  statues: { fire: 0.85, bg: "#1b1a30", floor: "#857d90", wall: "#77739a", rug: "#6a639c" },
};
export const CHAMBER_COLORS = { door: "#e39a4f", twist: "#a9c3e8", treasure: "#ffd257" };
// A woven rug with a golden border.
export function rug(w, d, color) {
  const px = 72;
  const c = document.createElement("canvas");
  c.width = Math.round(w * px);
  c.height = Math.round(d * px);
  const g = c.getContext("2d");
  const [W, H] = [c.width, c.height];
  g.fillStyle = shade(color, 0.42);
  g.fillRect(0, 0, W, H);
  const frame = (k, line, style) => {
    g.strokeStyle = style;
    g.lineWidth = line;
    g.strokeRect(k, k, W - 2 * k, H - 2 * k);
  };
  g.fillStyle = shade(color, 0.6);
  g.fillRect(px * 0.55, px * 0.55, W - px * 1.1, H - px * 1.1);
  frame(px * 0.13, px * 0.07, "#c99a45");
  frame(px * 0.55, px * 0.06, "#c99a45");
  const gem = (x, y, r, style) => {
    g.fillStyle = style;
    g.beginPath();
    g.moveTo(x, y - r);
    g.lineTo(x + r, y);
    g.lineTo(x, y + r);
    g.lineTo(x - r, y);
    g.fill();
  };
  const row = (n, at) => Array.from({ length: n }, (_, i) => at((i + 0.5) / n));
  const [nx, ny] = [Math.round(w * 1.6), Math.round(d * 1.6)];
  for (const y of [px * 0.34, H - px * 0.34]) row(nx, (k) => gem(k * W, y, px * 0.1, "#e0b562"));
  for (const x of [px * 0.34, W - px * 0.34]) row(ny, (k) => gem(x, k * H, px * 0.1, "#e0b562"));
  // The weave.
  g.globalAlpha = 0.07;
  g.fillStyle = "#000000";
  for (let y = 0; y < H; y += 4) g.fillRect(0, y, W, 2);
  g.fillStyle = "#ffffff";
  for (let x = 0; x < W; x += 5) g.fillRect(x, 0, 1, H);
  g.globalAlpha = 1;
  // Old and loved: a little faded where he always sits,
  const pale = g.createRadialGradient(0, 0, 0, 0, 0, 1);
  [[0, 0.15], [0.45, 0.1], [1, 0]].forEach(([at, a]) => pale.addColorStop(at, `rgba(235, 215, 195, ${a})`));
  g.save();
  g.translate(W / 2, H / 2);
  g.scale(W * 0.46, H * 0.46);
  g.fillStyle = pale;
  g.fillRect(-1, -1, 2, 2);
  g.restore();
  // and one corner has come undone: a ragged bite, with loose threads across it.
  const bite = Math.min(0.55, d * 0.1) * px;
  const rag = (i) => 0.55 + 0.45 * hash(i, Math.round(w * 10));
  g.globalCompositeOperation = "destination-out";
  g.beginPath();
  g.moveTo(W + 2, H + 2);
  g.lineTo(W + 2, H - bite * 1.15);
  for (let i = 0; i <= 12; i++) {
    const k = i / 12;
    const r = bite * (0.5 + 0.3 * Math.abs(k - 0.5)) * rag(i);
    g.lineTo(W - bite * 1.5 * k - r * (1 - k) * 0.6, H - bite * 1.1 * (1 - k) - r * k * 0.5);
  }
  g.lineTo(W - bite * 1.5, H + 2);
  g.fill();
  g.globalCompositeOperation = "source-over";
  g.lineWidth = 2.2;
  for (let i = 0; i < 13; i++) {
    const k = i / 12;
    const [x, y] = [W - bite * 1.5 * k - bite * 0.3 * (1 - k), H - bite * 1.1 * (1 - k) - bite * 0.2 * k];
    g.strokeStyle = [shade(color, 0.75), "#c99a45", shade(color, 0.5)][i % 3];
    g.beginPath();
    g.moveTo(x - 5, y - 5);
    g.quadraticCurveTo(x + bite * 0.25 * rag(i + 20), y + bite * 0.1, Math.min(W - 1, x + bite * 0.45 * rag(i + 40)), Math.min(H - 1, y + bite * 0.5 * rag(i + 60)));
    g.stroke();
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), lit({ map, alphaTest: 0.5, roughness: 0.95, envMapIntensity: 0.4 }, KIND.clay));
  m.rotation.x = -PI / 2;
  m.receiveShadow = true;
  return m;
}

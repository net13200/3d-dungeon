/* Low-poly building kit, in the style of SugiGames/trailer/props.js: shapes are
 * coloured per vertex and merged, so a whole room is only a few draw calls. */
import * as THREE from "three";
import { mergeGeometries } from "../vendor/three/BufferGeometryUtils.js";

export const solid = new THREE.MeshLambertMaterial({ vertexColors: true });
export const glow = new THREE.MeshBasicMaterial({ vertexColors: true });
const PI = Math.PI;
const E = new THREE.Euler();
const Q = new THREE.Quaternion();
const M = new THREE.Matrix4();

export function part(geo, color, p = [0, 0, 0], r = [0, 0, 0], s = 1) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  for (const k of Object.keys(g.attributes)) if (k !== "position") g.deleteAttribute(k);
  const sc = Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s);
  g.applyMatrix4(M.compose(new THREE.Vector3(...p), Q.setFromEuler(E.set(...r)), sc));
  g.computeVertexNormals();
  const c = new THREE.Color(color);
  const n = g.attributes.position.count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  g.setAttribute("color", new THREE.BufferAttribute(a, 3));
  return g;
}
export const merge = (l) => mergeGeometries(l.flat(9));
export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const cyl = (a, b, h, n = 10) => new THREE.CylinderGeometry(a, b, h, n);
export const cone = (r, h, n = 7) => new THREE.ConeGeometry(r, h, n);
export const ico = (r, d = 1) => new THREE.IcosahedronGeometry(r, d);
export const tor = (R, r, a = 6, b = 24, arc = PI * 2) => new THREE.TorusGeometry(R, r, a, b, arc);

// A box with cut edges: softer than a plain box, few triangles.
export function block(w, h, d, c = 0.08) {
  const s = new THREE.Shape();
  const x = w / 2 - c;
  const y = h / 2 - c;
  s.moveTo(-x, -y).lineTo(x, -y).lineTo(x, y).lineTo(-x, y).closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * c, bevelEnabled: true, bevelThickness: c, bevelSize: c, bevelSegments: 1, steps: 1 });
  return g.translate(0, 0, -(d / 2 - c));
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
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false }));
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
  m.redraw = (fn) => {
    ctx.clearRect(0, 0, c.width, c.height);
    fn(ctx, c.width, c.height);
    tex.needsUpdate = true;
  };
  m.redraw(draw);
  return m;
}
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
const hash = (x, y) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5;
  return s - Math.floor(s);
};
const shade = (c, k) => "#" + new THREE.Color(c).multiplyScalar(k).getHexString();

// Stone tiles clipped to a shape: inside(x, z) decides.
export function floorTiles(w, d, size, color, inside = () => true) {
  const l = [];
  for (let x = -w / 2 + size / 2; x < w / 2; x += size)
    for (let z = -d / 2 + size / 2; z < d / 2; z += size) {
      if (!inside(x, z)) continue;
      const k = 0.88 + hash(x, z) * 0.22;
      l.push(part(new THREE.PlaneGeometry(size * 0.975, size * 0.975), shade(color, k), [x, hash(z, x) * 0.03, z], [-PI / 2, 0, 0]));
    }
  return l;
}
// A brick wall along x, facing +z.
export function wall(w, h, color, seed = 0) {
  const l = [part(box(w, h, 0.4), shade(color, 0.72), [0, h / 2, -0.25])];
  for (let r = 0; r < h / 0.8; r++)
    for (let i = -1; i <= w / 1.6; i++) {
      const x = -w / 2 + i * 1.6 + (r % 2 ? 0.8 : 0) + 0.8;
      const lo = Math.max(-w / 2, x - 0.75);
      const hi = Math.min(w / 2, x + 0.75);
      if (hi - lo < 0.2 || r * 0.8 + 0.8 > h + 0.01) continue;
      l.push(part(box(hi - lo, 0.72, 0.2), shade(color, 0.85 + hash(i + seed, r) * 0.3), [(lo + hi) / 2, r * 0.8 + 0.4, 0]));
    }
  return l;
}
export function torch() {
  const g = new THREE.Group();
  g.add(mesh([part(cyl(0.09, 0.05, 0.7, 6), "#6b4630", [0, 0, 0.12], [0.25, 0, 0]), part(cyl(0.17, 0.1, 0.18, 7), "#3b3450", [0, 0.36, 0.2])], { cast: false }));
  const flame = glowing([part(cone(0.17, 0.5, 6), "#ff8a2e", [0, 0.25, 0]), part(cone(0.1, 0.32, 5), "#ffe07a", [0, 0.2, 0.06])]);
  flame.position.set(0, 0.42, 0.2);
  const h = halo("#ff9a45", 2.6, 0.5);
  h.position.set(0, 0.7, 0.35);
  g.add(flame, h);
  const seed = Math.random() * 9;
  g.lit = (on) => (flame.visible = h.visible = on);
  g.tick = (t) => {
    const k = 1 + Math.sin(t * 9 + seed) * 0.08 + Math.sin(t * 5.3 + seed * 2) * 0.07;
    flame.scale.set(1, k, 1);
    h.material.opacity = 0.42 * k;
  };
  return g;
}
export function crystal(color) {
  const l = [];
  [[0, 0, 1.1, 0], [0.3, 0.1, 0.7, -0.4], [-0.28, 0.12, 0.6, 0.45], [0.05, 0.3, 0.45, 0.2]].forEach(([x, z, h, r]) =>
    l.push(part(cyl(0.02, 0.16, h, 5), shade(color, 0.8 + h * 0.25), [x, h / 2, z], [0, 0, r]))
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
export const CHAMBER_COLORS = { door: "#e39a4f", twist: "#a9c3e8", treasure: "#ffd257" };

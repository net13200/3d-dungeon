/* Things that grow from a rule and a seed: hills, rocks, trees, grass, ivy, veins in
 * a wall, towers. The same seed always gives the same shape, and nothing is
 * downloaded. Everything comes back as a part for kit.js: merge it with the rest. */
import * as THREE from "three";
import { KIND } from "./surface.js";
import { noise, seeded, clamp, dice } from "./noise.js";

const PI = Math.PI;
const TAU = PI * 2;
// ---------- A sheet of triangles ----------
export class Sheet {
  constructor(kind = KIND.clay) {
    Object.assign(this, { kind, pos: [], nor: [], col: [], made: [] });
    this.ink = new Map();
  }
  color(c) {
    if (typeof c !== "string") return c;
    if (!this.ink.has(c)) this.ink.set(c, new THREE.Color(c).toArray());
    return this.ink.get(c);
  }
  // p, n: three points and their normals (or one for all); c: a colour, or one for each
  tri(p, n, c, kind = this.kind) {
    for (let i = 0; i < 3; i++) {
      this.pos.push(...p[i]);
      this.nor.push(...(Array.isArray(n[0]) ? n[i] : n));
      this.col.push(...this.color(Array.isArray(c) && typeof c[0] !== "number" ? c[i] : c));
      this.made.push(Array.isArray(kind) ? kind[i] : kind);
    }
  }
  quad(a, b, c, d, n, k, kind) {
    const each = Array.isArray(n[0]);
    const tone = Array.isArray(k) && typeof k[0] !== "number";
    this.tri([a, b, c], each ? [n[0], n[1], n[2]] : n, tone ? [k[0], k[1], k[2]] : k, kind);
    this.tri([a, c, d], each ? [n[0], n[2], n[3]] : n, tone ? [k[0], k[2], k[3]] : k, kind);
  }
  // A bent tube: path of points, a radius for each.
  tube(path, radii, c, n = 5, kind) {
    const P = path.map((p) => new THREE.Vector3(...p));
    const rings = P.map((p, i) => {
      const t = P[Math.min(P.length - 1, i + 1)].clone().sub(P[Math.max(0, i - 1)]).normalize();
      const u = new THREE.Vector3(Math.abs(t.x) > 0.9 ? 0 : 1, 0, Math.abs(t.x) > 0.9 ? 1 : 0).cross(t).normalize();
      const v = t.clone().cross(u);
      return Array.from({ length: n + 1 }, (_, j) => {
        const d = u.clone().multiplyScalar(Math.cos((j / n) * TAU)).addScaledVector(v, Math.sin((j / n) * TAU));
        return [p.clone().addScaledVector(d, radii[i]).toArray(), d.toArray()];
      });
    });
    for (let i = 0; i < rings.length - 1; i++)
      for (let j = 0; j < n; j++) {
        const [a, b, e, f] = [rings[i][j], rings[i][j + 1], rings[i + 1][j + 1], rings[i + 1][j]];
        this.quad(a[0], b[0], e[0], f[0], [a[1], b[1], e[1], f[1]], c, kind);
      }
  }
  done() {
    const g = new THREE.BufferGeometry();
    const set = (k, l, n) => g.setAttribute(k, new THREE.Float32BufferAttribute(l, n));
    set("position", this.pos, 3), set("normal", this.nor, 3), set("color", this.col, 3), set("kind", this.made, 1);
    return g;
  }
}
const tone = (c, k) => new THREE.Color(c).multiplyScalar(k).toArray();
const unit = (x, y, z) => {
  const l = Math.hypot(x, y, z) || 1;
  return [x / l, y / l, z / l];
};

// ---------- Lumps: rocks, leaves, clouds ----------
const balls = new Map();
/* A ball pushed in and out by noise. rough: how much, fine: how small the bumps are.
 * The hollows are darker and the top lighter, which reads as leaves or as worn stone. */
export function lump(r, color, { seed = 0, at = [0, 0, 0], squash = 0.9, rough = 0.3, fine = 1.7, detail = 2, cut = false, foot = 0.5, deep = 0.35, kind = KIND.soft } = {}) {
  if (!balls.has(detail)) balls.set(detail, new THREE.IcosahedronGeometry(1, detail));
  const src = balls.get(detail).attributes.position;
  const n = src.count;
  const [pos, nor, col] = [new Float32Array(n * 3), new Float32Array(n * 3), new Float32Array(n * 3)];
  const ink = new THREE.Color(color);
  const far = (x, y, z) => noise(x * fine + seed * 3.7, y * fine, z * fine + seed) - 0.5;
  const out = (x, y, z) => {
    const k = r * (1 + rough * 2 * far(x, y, z));
    return [x * k, y * k * squash, z * k];
  };
  const [a, b, d, u, w] = [0, 0, 0, 0, 0].map(() => new THREE.Vector3());
  for (let i = 0; i < n; i++) {
    a.fromBufferAttribute(src, i);
    const p = out(a.x, a.y, a.z);
    pos.set([p[0] + at[0], p[1] + at[1], p[2] + at[2]], i * 3);
    if (!cut) {
      u.set(Math.abs(a.y) > 0.9 ? 1 : 0, Math.abs(a.y) > 0.9 ? 0 : 1, 0).cross(a).normalize();
      w.copy(a).cross(u);
      const step = (v) => (b.copy(a).addScaledVector(v, 0.12).normalize(), new THREE.Vector3(...out(b.x, b.y, b.z)).sub(d.set(...p)));
      const e = step(u).cross(step(w)).normalize();
      nor.set([e.x, e.y, e.z], i * 3);
    }
    const k = (foot + (1 - foot) * (a.y * 0.5 + 0.5)) * (1 + deep * 2 * far(a.x, a.y, a.z));
    col.set([ink.r * k, ink.g * k, ink.b * k], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  if (cut) g.computeVertexNormals();
  else g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.setAttribute("kind", new THREE.BufferAttribute(new Float32Array(n).fill(kind), 1));
  return g;
}
export const rock = (r, color, seed, at = [0, 0, 0]) => lump(r, color, { seed, at, squash: 0.68, rough: 0.42, fine: 1.2, detail: 1, cut: true, foot: 0.6, deep: 0.2, kind: KIND.stone });

// ---------- Plants ----------
/* The leaves of one tree: a few clumps, each a ball pushed in and out, with small
 * sprays of leaves that stand out and break up the edge. What lies inside another clump is
 * left out. Light at the top and outside, dark inside and below, as in a real crown.
 * balls: [x, y, z, r]; mid: the middle of the crown and how far it reaches, [x, y, z, r]. */
function crown(balls, mid, color, seed, { detail = 1, sprays = 6, squash = 0.86, both = false, kind = KIND.soft } = {}) {
  if (!balls_.has(detail)) balls_.set(detail, new THREE.IcosahedronGeometry(1, detail).attributes.position);
  const src = balls_.get(detail);
  const s = new Sheet(kind);
  const q = seeded(seed + 900);
  const [mx, my, mz, mr] = mid;
  const ink = new THREE.Color(color).toArray();
  const out = (x, y, z, i) => {
    const [bx, by, bz, r] = balls[i];
    const k = r * (0.84 + 0.42 * noise(x * 2.1 + seed * 3.7 + i * 5, y * 2.1, z * 2.1 + seed));
    return [bx + x * k, by + y * k * squash, bz + z * k];
  };
  const shine = (p, k = 1) => {
    const [x, y, z] = [p[0] - mx, p[1] - my, p[2] - mz];
    const v = clamp((0.42 + 0.5 * clamp(Math.hypot(x, y, z) / mr) + 0.3 * clamp(y / mr, -1, 1)) * (0.82 + 0.36 * noise(p[0] * 3 + seed, p[1] * 3, p[2] * 3)), 0.25, 1.25) * k;
    // Sunlit leaves are a little yellower, the shaded ones a little bluer.
    return [ink[0] * v * (0.84 + 0.2 * v), ink[1] * v, ink[2] * v * (1.14 - 0.2 * v)];
  };
  const normal = (p, d) => unit(d[0] * 0.62 + ((p[0] - mx) / mr) * 0.55, d[1] * 0.62 + ((p[1] - my) / mr) * 0.55 + 0.08, d[2] * 0.62 + ((p[2] - mz) / mr) * 0.55);
  const inside = (p, i) => balls.some(([x, y, z, r], k) => k !== i && Math.hypot(p[0] - x, (p[1] - y) / squash, p[2] - z) < r * 0.86);
  balls.forEach((_, i) => {
    for (let k = 0; k < src.count; k += 3) {
      const d = [0, 1, 2].map((e) => [src.getX(k + e), src.getY(k + e), src.getZ(k + e)]);
      const p = d.map((v) => out(...v, i));
      // Seen from the air, nobody looks at a crown from below.
      if (!both && d[0][1] + d[1][1] + d[2][1] < -1.7) continue;
      if (p.every((v) => inside(v, i))) continue;
      s.tri(p, p.map((v, e) => normal(v, d[e])), p.map((v) => shine(v)));
    }
    for (let k = 0; k < sprays; k++) {
      const [a, h] = [q(0, TAU), q(-0.35, 0.95)];
      const f = Math.sqrt(1 - h * h);
      const d = [Math.sin(a) * f, h, Math.cos(a) * f];
      const o = out(...d, i);
      if (inside(o, i)) continue;
      // It grows sideways and up, away from the clump.
      const g = unit(d[0] + Math.cos(a) * q(-1.4, 1.4), d[1] * 0.3 + q(-0.25, 0.3), d[2] - Math.sin(a) * q(-1, 1));
      const side = unit(g[1] * d[2] - g[2] * d[1], g[2] * d[0] - g[0] * d[2], g[0] * d[1] - g[1] * d[0]);
      const [l, w] = [balls[i][3] * q(0.24, 0.38), balls[i][3] * q(0.13, 0.2)];
      const at = (along, across, up) => o.map((v, e) => v + g[e] * along + side[e] * across + d[e] * up);
      const n = normal(o, d);
      const [A, B, C, D] = [at(-l * 0.5, 0, -0.03), at(l * 0.25, w, 0.05), at(l, 0, 0.02), at(l * 0.25, -w, 0.05)];
      const c = shine(o, 1.12);
      s.quad(A, D, C, B, n, c);
      if (both) s.quad(A, B, C, D, n, c);
    }
  });
  return s.done();
}
const balls_ = new Map();
/* A tree, about 3 tall. sort: "oak", wide and round on strong limbs; "birch", slim, with a
 * white trunk; "poplar", a tall flame. near: seen from close by, so with more leaves. */
export function tree(color, seed, { near = true, bark = "#6b4630", sort = "oak", kind = KIND.soft } = {}) {
  const q = seeded(seed);
  const s = new Sheet(KIND.wood);
  const n = near ? 7 : 5;
  const lean = [q(-0.2, 0.2), q(-0.2, 0.2)];
  const on = (y) => [lean[0] * (y / 1.6) ** 1.6, y, lean[1] * (y / 1.6) ** 1.6];
  const turn = q(0, TAU);
  const look = { detail: near ? 2 : 1, sprays: near ? 14 : 4, both: near, kind };
  if (sort === "birch") {
    // White bark with dark bands.
    for (let i = 0; i < 4; i++) s.tube([on(i * 0.42), on(i * 0.42 + 0.42)], [0.12 - i * 0.018, 0.102 - i * 0.018], i % 2 ? "#e9e2d8" : "#cfc6bd", n), s.tube([on(i * 0.42 + 0.3), on(i * 0.42 + 0.35)], [0.115 - i * 0.018, 0.113 - i * 0.018], "#4a413e", n);
    const balls = [[0, 1.5, 0.52], [1, 2.05, 0.62], [2, 2.7, 0.5]].map(([i, y, r]) => [lean[0] + Math.sin(turn + i * 2.6) * 0.17, y, lean[1] + Math.cos(turn + i * 2.6) * 0.17, r]);
    return [s.done(), crown(balls, [lean[0], 2.2, lean[1], 1], color, seed, { ...look, squash: 1.12, sprays: look.sprays + 1 })];
  }
  if (sort === "poplar") {
    s.tube([[0, 0, 0], [0, 0.3, 0], [0, 1, 0]], [0.24, 0.14, 0.12], bark, n);
    const balls = [[1.1, 0.5], [2, 0.56], [3, 0.4]].map(([y, r], i) => [Math.sin(turn + i * 2.4) * 0.08, y, Math.cos(turn + i * 2.4) * 0.08, r]);
    return [s.done(), crown(balls, [0, 2.2, 0, 1.4], color, seed, { ...look, squash: 1.5, sprays: look.sprays + 1 })];
  }
  // The foot spreads into roots, and limbs leave the trunk low.
  s.tube([[0, -0.05, 0], on(0.2), on(0.65), on(1.5)], [0.36, 0.2, 0.15, 0.1], bark, n);
  if (near) for (let i = 0; i < 4; i++) {
    const a = turn + i * 1.7;
    s.tube([[Math.sin(a) * 0.12, 0.2, Math.cos(a) * 0.12], [Math.sin(a) * 0.48, -0.04, Math.cos(a) * 0.48]], [0.1, 0.03], bark, 4);
  }
  const boughs = near ? 5 : 3;
  const balls = [[on(1.6)[0], 2.4, on(1.6)[2], 0.82]];
  for (let i = 0; i < boughs; i++) {
    const a = turn + (i / boughs) * TAU + q(-0.3, 0.3);
    const far = q(0.62, 0.84) * (near ? 1 : 0.9);
    const tip = [lean[0] + Math.sin(a) * far, q(1.62, 2.12), lean[1] + Math.cos(a) * far];
    if (near || i % 2) s.tube([on(0.8), [tip[0] * 0.6, 1.3, tip[2] * 0.6], tip], [0.09, 0.065, 0.03], bark, near ? 4 : 3);
    balls.push([...tip, q(0.54, 0.7) * (near ? 1 : 1.12)]);
  }
  return [s.done(), crown(balls, [lean[0], 2.05, lean[1], 1.25], color, seed, look)];
}
/* A spruce: a slim pyramid. Its branches grow in whorls, hang down and end in points; the
 * young needles at the tips are the lightest, and it is dark between one whorl and the next. */
export function fir(color, seed, { skirts = 5, points = 8, near = true, kind = KIND.soft } = {}) {
  const q = seeded(seed);
  const s = new Sheet(kind);
  s.tube([[0, -0.05, 0], [0, 0.25, 0], [0, 1, 0]], [0.27, 0.17, 0.14], "#6b4630", 5, KIND.wood);
  const [dark, mid, light] = [tone(color, 0.36), tone(color, 0.78), tone(color, 1.3)];
  const wide = q(1.12, 1.36);
  const bend = [q(-0.05, 0.05), q(-0.05, 0.05)];
  for (let k = 0; k < skirts; k++) {
    const u = k / skirts;
    const r = wide * (1 - u) ** 0.85 + 0.12;
    const y = 0.72 + u * 3;
    const h = 1.15 - u * 0.25;
    const turn = q(0, TAU);
    const top = [bend[0] * u, y + h, bend[1] * u];
    for (let i = 0; i < points; i++) {
      // One branch: a ridge that falls to its tip, with a slope to each side.
      const a = turn + ((i + q(-0.2, 0.2)) / points) * TAU;
      const half = (PI / points) * 1.3;
      const far = r * q(0.84, 1.14);
      const at = (b, f, yy) => [bend[0] * u + Math.sin(b) * f, yy, bend[1] * u + Math.cos(b) * f];
      const tip = at(a, far, y - 0.1 * (1 - u) + q(-0.05, 0.05));
      const ridge = at(a, far * 0.5, y + h * 0.4);
      const [l, m] = [at(a - half, far * 0.62, y + h * 0.1), at(a + half, far * 0.62, y + h * 0.1)];
      const n = (b, up) => unit(Math.sin(b), up, Math.cos(b));
      if (!near) {
        s.tri([top, l, tip], [n(a - half, 0.6), n(a - half, 0.6), n(a, 0.7)], [mid, dark, light]);
        s.tri([top, tip, m], [n(a + half, 0.6), n(a, 0.7), n(a + half, 0.6)], [mid, light, dark]);
        continue;
      }
      s.tri([top, l, ridge], [n(a - half, 0.6), n(a - half, 0.6), n(a, 0.8)], [mid, dark, mid]);
      s.tri([l, tip, ridge], [n(a - half, 0.6), n(a, 0.7), n(a, 0.8)], [dark, light, mid]);
      s.tri([tip, m, ridge], [n(a, 0.7), n(a + half, 0.6), n(a, 0.8)], [light, dark, mid]);
      s.tri([m, top, ridge], [n(a + half, 0.6), n(a + half, 0.6), n(a, 0.8)], [dark, mid, mid]);
    }
  }
  return s.done();
}
// Tufts of grass: spots [x, y, z, size]. Every blade is one bent triangle, seen from both sides.
export function grass(spots, colors = ["#4f9a68", "#6fb866"], seed = 1, blades = 6) {
  const q = seeded(seed);
  const s = new Sheet(KIND.soft);
  for (const [x, y, z, k] of spots)
    for (let i = 0; i < blades; i++) {
      const a = q(0, TAU);
      const [bx, bz] = [x + Math.cos(a) * 0.14 * k, z + Math.sin(a) * 0.14 * k];
      const h = q(0.28, 0.6) * k;
      const w = 0.075 * k;
      const c = colors[Math.floor(q(0, colors.length))];
      const tip = [bx + Math.cos(a) * h * 0.5, y + h, bz + Math.sin(a) * h * 0.5];
      const [l, r] = [[bx - w, y, bz], [bx + w, y, bz]];
      const tones = [tone(c, 0.5), tone(c, 0.5), tone(c, 1.25)];
      s.tri([l, r, tip], unit(Math.cos(a) * 0.3, 1, 0.5), tones);
      s.tri([r, l, tip], unit(Math.cos(a) * 0.3, 1, 0.5), tones);
    }
  return s.done();
}
// Flowers: spots [x, y, z, size, colour]. Five petals that look up.
export function flowers(spots, seed = 2) {
  const q = seeded(seed);
  const s = new Sheet(KIND.soft);
  for (const [x, y, z, k, c] of spots) {
    const h = q(0.3, 0.55) * k;
    const [dx, dz] = [q(-0.1, 0.1), q(-0.05, 0.12)];
    s.tri([[x - 0.02, y, z], [x + 0.02, y, z], [x + dx, y + h, z + dz]], [0, 1, 0.3], "#4d9466");
    const r = 0.17 * k;
    const o = [x + dx, y + h, z + dz];
    const turn = q(0, TAU);
    const at = (a, far, up) => [o[0] + Math.cos(a) * far, o[1] + up, o[2] - Math.sin(a) * far];
    for (let i = 0; i < 5; i++) {
      const a = turn + (i / 5) * TAU;
      s.quad(o, at(a - 0.5, r * 0.75, 0.05), at(a, r * 1.15, 0.03), at(a + 0.5, r * 0.75, 0.05), [0, 1, 0.2], [tone(c, 0.75), c, tone(c, 1.15), c]);
    }
    for (let i = 0; i < 5; i++) s.tri([[o[0], o[1] + 0.07, o[2]], at((i / 5) * TAU, r * 0.32, 0.05), at(((i + 1) / 5) * TAU, r * 0.32, 0.05)], [0, 1, 0], "#ffd35c");
  }
  return s.done();
}

// ---------- What grows over a wall ----------
/* Lines that wander over a wall and fork. from: [x, y, angle, length] each; angle 0 goes
 * right, PI / 2 up. ok(x, y): where they may go. Returns lists of [x, y, angle, 1 … 0]. */
export function wander(from, { seed = 1, step = 0.24, bend = 0.45, fork = 0.13, pull = 0, ok = () => true } = {}) {
  const q = seeded(seed);
  const all = [];
  const go = (x, y, a, n, deep) => {
    const line = [];
    for (let i = 0; i < n; i++) {
      line.push([x, y, a, 1 - i / n]);
      a += q(-bend, bend) - Math.cos(a) * pull * 0.1;
      x += Math.cos(a) * step;
      y += Math.sin(a) * step;
      if (!ok(x, y)) break;
      if (deep < 2 && i > 1 && q() < fork) go(x, y, a + (q() < 0.5 ? -0.8 : 0.8), Math.round((n - i) * 0.6), deep + 1);
    }
    if (line.length > 1) all.push(line);
  };
  for (const [x, y, a, long] of from) go(x, y, a, Math.round(long / step), 0);
  return all;
}
// Ivy along such lines, on a wall that faces +z at z = 0.
export function ivy(lines, { colors = ["#3f8a5c", "#57a868", "#357a58"], size = 0.2, stem = "#4a3b34", seed = 3, thick = 0.85, blossom = null } = {}) {
  const q = seeded(seed);
  const s = new Sheet(KIND.soft);
  for (const line of lines) {
    for (let i = 0; i < line.length - 1; i++) {
      const [[x, y, a, k], [u, v, b, m]] = [line[i], line[i + 1]];
      const [w, e] = [0.012 + 0.03 * k, 0.012 + 0.03 * m];
      const side = (px, py, an, r) => [px - Math.sin(an) * r, py + Math.cos(an) * r, 0.05];
      s.quad(side(x, y, a, -w), side(u, v, b, -e), side(u, v, b, e), side(x, y, a, w), [0, 0.3, 1], stem, KIND.wood);
      for (const k2 of [-1, 1]) {
        if (q() > thick) continue;
        const r = size * q(0.7, 1.25) * (0.55 + 0.45 * k);
        const t = a + k2 * q(0.7, 1.5);
        const c = blossom && q() < 0.09 ? blossom : colors[Math.floor(q(0, colors.length))];
        // A leaf: a kite folded along its middle, standing off the wall.
        const [dx, dy] = [Math.cos(t), Math.sin(t)];
        const lift = q(0.1, 0.24);
        const p = (along, across, z) => [x + dx * along - dy * across, y + dy * along + dx * across, z];
        const [o, tip, l, rr] = [p(0.02, 0, 0.05), p(r * 1.35, 0, lift * 0.6 + 0.03), p(r * 0.55, r * 0.52, lift), p(r * 0.55, -r * 0.52, lift)];
        const mid = p(r * 0.6, 0, lift * 0.55 + 0.02);
        const L = unit(dy * 0.45, 0.35 - dx * 0.45, 1);
        const R = unit(-dy * 0.45, 0.35 + dx * 0.45, 1);
        const [d, g] = [tone(c, 0.62), tone(c, 1.18)];
        s.tri([o, mid, l], L, [d, c, g]), s.tri([mid, tip, l], L, [c, g, g]);
        s.tri([o, rr, mid], R, [d, g, c]), s.tri([mid, rr, tip], R, [c, g, g]);
      }
    }
  }
  return s.done();
}
// A seam in the stone along such lines: gold, or something that glows.
export function seam(lines, color, { wide = 0.07, kind = KIND.metal, z = 0.13 } = {}) {
  const s = new Sheet(kind);
  const [c, d] = [tone(color, 1), tone(color, 0.55)];
  for (const line of lines)
    for (let i = 0; i < line.length - 1; i++) {
      const [[x, y, a, k], [u, v, b, m]] = [line[i], line[i + 1]];
      const p = (px, py, an, r, h) => [px - Math.sin(an) * r, py + Math.cos(an) * r, z + h];
      const [w, e] = [wide * (0.25 + k) * (0.7 + 0.6 * dice(i, 3, 5)), wide * (0.25 + m) * (0.7 + 0.6 * dice(i + 1, 3, 5))];
      // Two faces that meet in a ridge.
      s.quad(p(x, y, a, -w, 0), p(u, v, b, -e, 0), p(u, v, b, 0, 0.05), p(x, y, a, 0, 0.05), [0, -0.5, 0.85], [d, d, c, c]);
      s.quad(p(x, y, a, 0, 0.05), p(u, v, b, 0, 0.05), p(u, v, b, e, 0), p(x, y, a, w, 0), [0, 0.5, 0.85], [c, c, d, d]);
    }
  return s.done();
}

// ---------- Towers ----------
// A turned shape with flat colours per row: rows [radius, y, colour], smooth round, cut upwards.
export function lathe(s, rows, n, kind, turn = 0) {
  for (let k = 0; k < rows.length - 1; k++) {
    const [a, b] = [rows[k], rows[k + 1]];
    const [dy, dr] = [b[1] - a[1], a[0] - b[0]];
    if (!dy && !dr) continue;
    for (let i = 0; i < n; i++) {
      const at = (q, j) => [Math.sin((j / n) * TAU + turn) * q[0], q[1], Math.cos((j / n) * TAU + turn) * q[0]];
      const no = (j) => unit(Math.sin((j / n) * TAU + turn) * dy, dr, Math.cos((j / n) * TAU + turn) * dy);
      const [n0, n1] = [no(i), no(i + 1)];
      if (a[0] > 1e-3) s.tri([at(a, i), at(a, i + 1), at(b, i + 1)], [n0, n1, n1], [a[2], a[2], b[2]], kind);
      if (b[0] > 1e-3) s.tri([at(a, i), at(b, i + 1), at(b, i)], [n0, n1, n0], [a[2], b[2], b[2]], kind);
    }
  }
}
/* A castle tower on y = 0: a wide foot, a course of stone, a gallery on brackets with
 * battlements, and a roof of tiles that swings out at the eaves. panes: windows that
 * shine go there. look: angles of the windows. */
export function tower(r, h, { wall = "#7466a4", trim = "#8a7cba", roof = "#8a5fd0", gold = "#ffc93c", n = 16, look = [0], panes = null, glass = "#ffd98a", flag = null, rows = 5 } = {}) {
  const s = new Sheet(KIND.stone);
  const [lo, hi, t] = [tone(wall, 0.6), tone(wall, 1.05), tone(trim, 1)];
  lathe(s, [[r * 1.22, 0, lo], [r * 1.12, h * 0.08, lo], [r * 1.02, h * 0.16, wall], [r, h * 0.55, hi], [r * 1.08, h * 0.56, t], [r * 1.08, h * 0.6, t], [r * 0.99, h * 0.61, hi], [r * 0.97, h * 0.86, hi], [r * 1.22, h * 0.94, t], [r * 1.24, h, t], [r * 0.9, h, t]], n, KIND.stone);
  // Brackets under the gallery, teeth on it.
  const cube = (a, far, y, w, high, d, c, kind = KIND.stone) => {
    const [sn, cs] = [Math.sin(a), Math.cos(a)];
    const p = (x, yy, z) => [sn * (far + z) + cs * x, y + yy, cs * (far + z) - sn * x];
    const nn = (x, yy, z) => [sn * z + cs * x, yy, cs * z - sn * x];
    const [x, z] = [w / 2, d / 2];
    s.quad(p(-x, 0, z), p(x, 0, z), p(x, high, z), p(-x, high, z), nn(0, 0, 1), c, kind);
    s.quad(p(x, 0, z), p(x, 0, -z), p(x, high, -z), p(x, high, z), nn(1, 0, 0), c, kind);
    s.quad(p(-x, 0, -z), p(-x, 0, z), p(-x, high, z), p(-x, high, -z), nn(-1, 0, 0), c, kind);
    s.quad(p(-x, high, z), p(x, high, z), p(x, high, -z), p(-x, high, -z), nn(0, 1, 0), c, kind);
  };
  const teeth = Math.round(n * 0.75);
  for (let i = 0; i < teeth; i++) cube((i / teeth) * TAU, r * 1.16, h, (r * 3.4) / teeth, r * 0.24, r * 0.2, trim);
  // The roof: each row of tiles laps over the one below.
  const tall = r * 2.5;
  const line = [];
  const rim = (k) => r * (1.14 * (1 - k) ** 1.25 + 0.06 * (1 - k)) + 0.02;
  for (let i = 0; i < rows; i++) {
    const [a, b] = [i / rows, (i + 1) / rows];
    const base = h + r * 0.2;
    line.push([rim(a) * 1.05, base + a * tall - 0.03 * r, tone(roof, 0.62)], [rim(a) * 1.02, base + a * tall + 0.05 * r, tone(roof, 1.12)], [rim(b), base + b * tall, tone(roof, 0.82)]);
  }
  const y = h + r * 0.2 + tall;
  lathe(s, [[0, h + r * 0.18, tone(roof, 0.4)], ...line], n, KIND.clay);
  lathe(s, [[0.04 * r, y - 0.1 * r, gold], [0.1 * r, y, gold], [0.13 * r, y + 0.1 * r, gold], [0.03 * r, y + 0.22 * r, gold], [0.03 * r, y + (flag ? 1.1 : 0.4) * r, gold], [0, y + (flag ? 1.12 : 0.46) * r, gold]], 6, KIND.metal);
  if (flag) {
    const wave = (k) => Math.sin(k * 5) * 0.12 * r * k;
    for (let i = 0; i < 4; i++) {
      const [a, b] = [i / 4, (i + 1) / 4];
      const p = (k, top) => [k * 1.25 * r, y + (top ? 1.08 - k * 0.12 : 0.55 + k * 0.14) * r, wave(k)];
      s.quad(p(a, 0), p(b, 0), p(b, 1), p(a, 1), [0, 0.2, 1], tone(flag, 1 - (i % 2) * 0.18), KIND.soft);
      s.quad(p(b, 0), p(a, 0), p(a, 1), p(b, 1), [0, 0.2, -1], tone(flag, 1 - (i % 2) * 0.18), KIND.soft);
    }
  }
  // Windows with a round top, a frame and a sill.
  const shine = panes && new Sheet();
  for (const a of look) {
    const [w, high, base] = [r * 0.2, r * 0.42, h * 0.68];
    const p = (x, yy, z) => [Math.sin(a) * z + Math.cos(a) * x, yy, Math.cos(a) * z - Math.sin(a) * x];
    const arch = (k, z) => [p(-w * k, base - w * (k - 1), z), p(w * k, base - w * (k - 1), z), ...Array.from({ length: 7 }, (_, i) => p(Math.cos((i / 6) * PI) * w * k, base + high + Math.sin((i / 6) * PI) * w * k, z))];
    const fan = (sheet, l, c, kind) => { for (let i = 1; i < l.length - 1; i++) sheet.tri([l[0], l[i], l[i + 1]], [Math.sin(a), 0, Math.cos(a)], c, kind); };
    fan(s, arch(1.5, r * 1.015), trim, KIND.stone);
    fan(shine || s, arch(1, r * 1.035), glass, KIND.clay);
    cube(a, r * 1.02, base - w * 0.9, w * 3.4, w * 0.45, w, trim);
  }
  if (shine) panes.push(shine.done());
  return s.done();
}

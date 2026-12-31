/* What people have built in the kingdom, put together the way it really is: cottages with
 * a stone foot, a timber frame with plaster between the posts, steep roofs and a chimney of
 * stone; and a tower mill with a turning cap, a tail pole and sails of cloth on a lattice;
 * and a fishing boat of planks that lap over each other.
 * Like js/grow.js: the same seed gives the same thing, and everything is a part to merge. */
import * as THREE from "three";
import { KIND } from "./surface.js";
import { Sheet, lathe } from "./grow.js";
import { seeded } from "./noise.js";
import { HUB } from "../rooms/land.js";

const PI = Math.PI;
const tone = (c, k) => new THREE.Color(c).multiplyScalar(k).toArray();
const blend = (a, b, k) => new THREE.Color(a).lerp(new THREE.Color(b), k).toArray();
const V = (p) => new THREE.Vector3(...p);
const TILES = KIND.tiles + 0.4; // laid side by side, not only in rows
const STRAW = KIND.leaf + 0.4;
const LYING = KIND.wood + 0.4; // planks laid along, not upright

// A plain block, without the face it stands on. top, foot: colours.
function block(s, [x, y, z], [w, h, d], c, kind, foot = c) {
  const [a, b] = [w / 2, d / 2];
  const p = (i, j, k) => [x + i * a, y + j * h, z + k * b];
  const up = [foot, foot, c, c];
  s.quad(p(-1, 0, 1), p(1, 0, 1), p(1, 1, 1), p(-1, 1, 1), [0, 0, 1], up, kind);
  s.quad(p(1, 0, -1), p(-1, 0, -1), p(-1, 1, -1), p(1, 1, -1), [0, 0, -1], up, kind);
  s.quad(p(1, 0, 1), p(1, 0, -1), p(1, 1, -1), p(1, 1, 1), [1, 0, 0], up, kind);
  s.quad(p(-1, 0, -1), p(-1, 0, 1), p(-1, 1, 1), p(-1, 1, -1), [-1, 0, 0], up, kind);
  s.quad(p(-1, 1, 1), p(1, 1, 1), p(1, 1, -1), p(-1, 1, -1), [0, 1, 0], c, kind);
}
// A beam from a to b, w wide, that stands out by d from a wall that faces n.
function beam(s, a, b, n, w, d, c, kind = KIND.wood) {
  const [A, B, N] = [V(a), V(b), V(n)];
  const r = B.clone().sub(A).normalize().cross(N).multiplyScalar(w / 2);
  const p = (q, k, out) => q.clone().addScaledVector(r, k).addScaledVector(N, out ? d : 0).toArray();
  if (d < 0.055) return void s.quad(p(A, -1, 1), p(A, 1, 1), p(B, 1, 1), p(B, -1, 1), n, c, kind); // its sides would be thinner than a pixel, and flicker
  const side = r.clone().normalize();
  s.quad(p(A, -1, 1), p(A, 1, 1), p(B, 1, 1), p(B, -1, 1), n, c, kind);
  s.quad(p(A, 1, 1), p(A, 1, 0), p(B, 1, 0), p(B, 1, 1), side.toArray(), c, kind);
  s.quad(p(A, -1, 0), p(A, -1, 1), p(B, -1, 1), p(B, -1, 0), side.negate().toArray(), c, kind);
}

/* A cottage on y = 0, its door to +z. w, d: its size; floors: 1 or 2 (the upper one stands
 * out over a lower one of stone); thatch: straw in place of tiles. lights: panes that shine go there. */
export function cottage({ w = 3, d = 2.3, floors = 1, thatch = false, wall = "#fff0d6", roof = "#d8573f", shutter = "#5f8f7a", seed = 1, lights = null } = {}) {
  const q = seeded(seed + 500);
  const s = new Sheet(KIND.clay);
  const flip = q() < 0.5 ? -1 : 1; // door left or right
  const oak = ["#86603f", "#93694a", "#7c5a44"][Math.floor(q(0, 3))];
  const stone = ["#a59a92", "#998f98", "#b0a18e"][Math.floor(q(0, 3))];
  const low = floors > 1 ? 1.3 : 0; // where the timber begins
  const out = floors > 1 ? 0.15 : 0; // how far the upper floor stands out
  const h = floors > 1 ? 2.4 : 1.55;
  const base = low || 0.24;

  // ---------- Walls ----------
  block(s, [0, -0.7, 0], [w + 0.12, 0.7 + base, d + 0.12], tone(stone, 1), KIND.stone, tone(stone, 0.7));
  const [W, D] = [w / 2 + out, d / 2 + out];
  const dirt = blend(wall, "#8a6a48", 0.45);
  const skirt = base + 0.3;
  for (const [y0, y1, c0, c1] of [[base, skirt, floors > 1 ? tone(wall, 0.85) : dirt, wall], [skirt, h, wall, wall]]) {
    const k = [c0, c0, c1, c1].map((c) => (typeof c === "string" ? tone(c, 1) : c));
    s.quad([-W, y0, D], [W, y0, D], [W, y1, D], [-W, y1, D], [0, 0, 1], k);
    s.quad([W, y0, -D], [-W, y0, -D], [-W, y1, -D], [W, y1, -D], [0, 0, -1], k);
    s.quad([W, y0, D], [W, y0, -D], [W, y1, -D], [W, y1, D], [1, 0, 0], k);
    s.quad([-W, y0, -D], [-W, y0, D], [-W, y1, D], [-W, y1, -D], [-1, 0, 0], k);
  }
  const steep = 1.12; // some 48 degrees, so rain and snow slide off
  const rise = D * steep;
  for (const k of [-1, 1]) {
    const t = [[k * W, h, k * D], [k * W, h, -k * D], [k * W, h + rise, 0]];
    s.tri(t, [k, 0, 0], wall);
  }
  if (floors > 1) for (const k of [-1, 1]) for (let i = 0; i < 6; i++) block(s, [-w / 2 + 0.2 + (i * (w - 0.4)) / 5, base - 0.13, k * (d / 2 + 0.1)], [0.1, 0.12, 0.22], tone(oak, 0.8), KIND.wood);

  // ---------- The frame: sill, posts, plate, and braces that keep it from leaning ----------
  const door = flip * w * 0.2;
  const [t, o] = [0.11, 0.04];
  const y0 = base + 0.05;
  for (const k of [-1, 1]) {
    const f = (x, y) => [x, y, k * D];
    const n = [0, 0, k];
    beam(s, f(-W, y0), f(W, y0), n, t, o, oak);
    beam(s, f(-W, h - 0.06), f(W, h - 0.06), n, t, o, oak);
    for (const x of [-1, -0.36, 0.36, 1]) beam(s, f(x * (W - 0.05), y0), f(x * (W - 0.05), h), n, t, o, oak);
    for (const x of [-1, 1]) beam(s, f(x * (W - 0.1), h - 0.62), f(x * W * 0.62, h - 0.08), n, t * 0.8, o * 0.9, oak);
    if (k < 0) beam(s, f(-W, (y0 + h) / 2), f(W, (y0 + h) / 2), n, t * 0.8, o * 0.9, oak);
    // The gable: a cross beam, a post up to the ridge, and two struts.
    const g = (z, y) => [k * W, y, z];
    const m = [k, 0, 0];
    beam(s, g(-D, y0), g(D, y0), m, t, o, oak);
    beam(s, g(-D, h), g(D, h), m, t * 1.2, o * 1.2, oak);
    for (const z of [-1, 0, 1]) beam(s, g(z * (D - 0.05), y0), g(z * (D - 0.05), h), m, t, o, oak);
    beam(s, g(0, h), g(0, h + rise * 0.92), m, t, o, oak);
    for (const z of [-1, 1]) {
      beam(s, g(z * D * 0.62, h), g(z * D * 0.12, h + rise * 0.6), m, t * 0.8, o * 0.9, oak);
      beam(s, g(z * (D - 0.1), h - 0.62), g(z * D * 0.5, h - 0.05), m, t * 0.8, o * 0.9, oak);
    }
  }

  // ---------- Door and windows ----------
  const zf = floors > 1 ? d / 2 + 0.06 : D;
  const [dw, dh] = [0.6, 1.08];
  block(s, [door, -0.4, zf + 0.2], [dw + 0.35, 0.5, 0.4], tone(stone, 1.15), KIND.stone);
  s.quad([door - dw / 2, 0.1, zf + 0.025], [door + dw / 2, 0.1, zf + 0.025], [door + dw / 2, dh, zf + 0.025], [door - dw / 2, dh, zf + 0.025], [0, 0, 1], ["#7a4b2e", "#5f6f4a", "#6b3f3a"][Math.floor(q(0, 3))], KIND.wood);
  for (const k of [-1, 1]) beam(s, [door + (k * (dw + 0.1)) / 2, 0.1, zf], [door + (k * (dw + 0.1)) / 2, dh, zf], [0, 0, 1], 0.1, 0.07, oak);
  beam(s, [door - dw / 2 - 0.14, dh + 0.05, zf], [door + dw / 2 + 0.14, dh + 0.05, zf], [0, 0, 1], 0.14, 0.09, oak);
  const panes = lights ? new Sheet() : s;
  const pane = (x, y, z, k = 1) => {
    // k: 1 looks to the front, 2 to the right, −2 to the left
    const n = k === 1 ? [0, 0, 1] : [Math.sign(k), 0, 0];
    const p = (u, v, e) => (k === 1 ? [x + u, y + v, z + e] : [x + Math.sign(k) * e, y + v, z - Math.sign(k) * u]);
    const [a, b] = [0.23, 0.27];
    panes.quad(p(-a, -b, 0.03), p(a, -b, 0.03), p(a, b, 0.03), p(-a, b, 0.03), n, "#ffe9a0", KIND.clay);
    beam(s, p(0, -b, 0), p(0, b, 0), n, 0.05, 0.045, oak), beam(s, p(-a, 0.03, 0), p(a, 0.03, 0), n, 0.05, 0.045, oak);
    beam(s, p(-a - 0.05, b, 0), p(a + 0.05, b, 0), n, 0.08, 0.06, oak);
    beam(s, p(-a - 0.1, -b - 0.03, 0), p(a + 0.1, -b - 0.03, 0), n, 0.09, 0.12, tone(oak, 1.3));
    // Shutters, folded back against the wall.
    for (const m of [-1, 1]) beam(s, p(m * (a + 0.14), -b, 0), p(m * (a + 0.14), b, 0), n, 0.22, 0.05, shutter);
  };
  const y = low ? 0.78 : 0.95;
  pane(-door * 1.05, y, zf);
  if (low) pane(-W * 0.55, low + 0.6, D), pane(W * 0.55, low + 0.6, D), pane(W, low + 0.58, D * 0.5, 2), pane(-W, low + 0.58, -D * 0.5, -2);
  else pane(W, y, D * 0.5, 2), pane(-W, y, D * 0.5, -2);

  // ---------- The roof: heavy, so its ridge has sunk a little in the middle ----------
  const deep = thatch ? 0.24 : 0.1;
  const [eave, side] = [thatch ? 0.3 : 0.24, thatch ? 0.2 : 0.24];
  const c = thatch ? "#c79a4e" : roof;
  const kind = thatch ? STRAW : TILES;
  const [E, L] = [D + eave, W + side];
  const N = 4;
  const sag = (x) => -0.075 * (1 - (x / L) ** 2) * (thatch ? 0.8 : 1);
  const n1 = V([0, 1, steep]).normalize();
  const moss = q() < 0.5 ? 0.35 : 0.12;
  const at = (x, k, up) => [x, h - eave * steep + sag(x) * (0.3 + 0.7 * k) + k * E * steep + (up ? deep * 1.35 : 0), E * (1 - k)];
  for (const f of [1, -1]) {
    const m = (p) => [p[0], p[1], p[2] * f];
    const n = [0, n1.y, n1.z * f];
    const face = (a, b, e, g, nn, k, kk) => (f > 0 ? s.quad(m(a), m(b), m(e), m(g), nn, k, kk) : s.quad(m(b), m(a), m(g), m(e), nn, Array.isArray(k) && Array.isArray(k[0]) ? [k[1], k[0], k[3], k[2]] : k, kk));
    for (let i = 0; i < N; i++) {
      const [x0, x1] = [-L + (i * 2 * L) / N, -L + ((i + 1) * 2 * L) / N];
      const foot = (j) => blend(tone2(c, 0.74), "#5d7a3c", moss * ((seed * 7 + j * 5 + (f > 0 ? 0 : 3)) % 4 > 1 ? 1 : 0.2));
      const top = (j) => tone(c, 0.98 + 0.1 * ((j * 3 + seed) % 2));
      face(at(x0, 0, 1), at(x1, 0, 1), at(x1, 1, 1), at(x0, 1, 1), n, [foot(i), foot(i + 1), top(i + 1), top(i)], kind);
      face(at(x0, 0), at(x1, 0), at(x1, 0, 1), at(x0, 0, 1), [0, -0.3, f], tone(c, thatch ? 0.62 : 0.5), thatch ? kind : KIND.wood);
    }
    face(at(L, 0), at(-L, 0), at(-L, 1), at(L, 1), [0, -n1.y, -n1.z * f], tone(oak, 0.55), KIND.wood);
    // The boards at the gables that cover the edge of the roof.
    for (const k of [-1, 1]) {
      const [a, b, e, g] = [at(k * L, 0), at(k * L, 0, 1), at(k * L, 1, 1), at(k * L, 1)].map(m);
      const edge = thatch ? tone(c, 0.7) : tone(oak, 1.25);
      if (k * f > 0) s.quad(b, a, g, e, [k, 0, 0], edge, thatch ? kind : KIND.wood);
      else s.quad(a, b, e, g, [k, 0, 0], edge, thatch ? kind : KIND.wood);
    }
    // Ridge: half-round tiles, or a second coat of straw with a cut edge.
    const [rw, rh] = thatch ? [0.36, 0.1] : [0.13, 0.07];
    for (let i = 0; i < N; i++) {
      const [x0, x1] = [-L + (i * 2 * L) / N, -L + ((i + 1) * 2 * L) / N];
      const p = (x, z, u) => { const t0 = at(x, 1, 1); return [x, t0[1] - z * steep + u, z]; };
      const cc = thatch ? tone(c, 0.82) : tone(c, i % 2 ? 0.8 : 0.9);
      face(p(x0, rw, rh), p(x1, rw, rh), p(x1, 0, rh), p(x0, 0, rh), n, cc, thatch ? kind : KIND.clay);
      face(p(x0, rw, 0), p(x1, rw, 0), p(x1, rw, rh), p(x0, rw, rh), [0, 0, f], tone(c, 0.55), KIND.clay);
    }
  }

  // ---------- The chimney: a stack of stone at one end, narrower above the fire ----------
  const cx = -flip * (W + 0.14);
  const peak = h + rise + 0.34;
  const grey = blend(stone, "#c9a98c", 0.45);
  block(s, [cx, -0.6, 0], [0.5, 0.6 + h * 0.62, 1.05], grey, KIND.stone, tone(stone, 0.65));
  block(s, [cx, h * 0.62, 0], [0.44, 0.16, 0.8], tone(stone, 1.1), KIND.stone);
  block(s, [cx, h * 0.62 + 0.16, 0], [0.4, peak - h * 0.62 - 0.16, 0.52], blend(tone2(stone, 0.8), "#a98468", 0.4), KIND.stone, grey);
  block(s, [cx, peak, 0], [0.52, 0.1, 0.64], tone(stone, 1.12), KIND.stone);
  for (const z of [-0.13, 0.13]) block(s, [cx, peak + 0.1, z], [0.15, 0.24, 0.15], tone("#b8653f", 0.8), KIND.clay, tone("#b8653f", 1));

  if (lights) lights.push(panes.done());
  return { part: s.done(), w: W * 2 + 0.4, d: D * 2 + 0.4, h, tip: rise };
}
const tone2 = (c, k) => "#" + new THREE.Color(c).multiplyScalar(k).getHexString();

/* A haystack: round, on its pole, with a slope the rain runs off. */
export function haystack(r = 0.9) {
  const s = new Sheet(KIND.leaf);
  const [a, b, c] = [tone("#b98a3c", 0.7), tone("#d9ae5a", 1), tone("#e8c676", 1)];
  lathe(s, [[r * 0.82, -0.2, a], [r, r * 0.55, b], [r * 0.86, r * 1.05, b], [r * 0.4, r * 1.65, c], [0.05, r * 1.95, c]], 9, KIND.leaf);
  lathe(s, [[0.05, r * 1.85, tone("#6b4630", 1)], [0.03, r * 2.3, tone("#6b4630", 1)], [0, r * 2.31, tone("#6b4630", 1)]], 4, KIND.wood);
  return s.done();
}

// ---------- The mill ----------
/* The tower: a stone foot, white walls that lean in, a gallery to reach the sails from, and
 * a cap like an upturned boat. The tail pole at its back turns it into the wind. */
export function mill({ lights = null } = {}) {
  const s = new Sheet(KIND.clay);
  const [white, stone, oak] = ["#fff0d6", "#a59a92", "#6a4428"];
  const n = 16;
  lathe(s, [[1.72, -0.6, tone(stone, 0.6)], [1.62, 0.3, tone(stone, 0.8)], [1.5, 1.3, tone(stone, 1.05)]], n, KIND.stone);
  lathe(s, [[1.46, 1.3, tone(white, 0.72)], [1.4, 1.75, tone(white, 0.96)], [1.1, 4.1, tone(white, 1)], [0.98, 5, tone(white, 0.93)]], n, KIND.clay);
  lathe(s, [[1, 4.92, tone(oak, 0.7)], [1.12, 4.95, tone(oak, 1)], [1.12, 5.12, tone(oak, 1)], [0.9, 5.14, tone(oak, 0.7)]], n, KIND.wood);
  // The gallery: boards on struts, posts and a rail.
  const G = 10;
  const spot = (a, r, y) => [Math.sin(a) * r, y, Math.cos(a) * r];
  lathe(s, [[1.4, 1.34, tone(oak, 0.5)], [2.12, 1.34, tone(oak, 0.6)], [2.14, 1.44, tone(oak, 1.1)], [1.38, 1.46, tone("#9a7048", 1)]], G * 2, KIND.wood);
  for (let i = 0; i < G; i++) {
    const [a, b] = [(i / G) * PI * 2, ((i + 1) / G) * PI * 2];
    s.tube([spot(a, 1.55, 0.55), spot(a, 2, 1.36)], [0.055, 0.055], oak, 3, KIND.wood);
    s.tube([spot(a, 2.06, 1.42), spot(a, 2.06, 1.95)], [0.04, 0.04], oak, 3, KIND.wood);
    s.tube([spot(a, 2.06, 1.94), spot(b, 2.06, 1.94)], [0.04, 0.04], tone(oak, 1.25), 3, KIND.wood);
  }
  // Doors below and on the gallery, and small windows, one above the other.
  const panes = lights ? new Sheet() : s;
  const opening = (a, y, w, h, r0, r1, lit) => {
    // On a wall that leans in: r0 its radius at the foot of the opening, r1 at the top.
    const p = (x, v, e) => { const r = r0 + (r1 - r0) * (v / h) + e; return [Math.sin(a) * r + Math.cos(a) * x, y + v, Math.cos(a) * r - Math.sin(a) * x]; };
    const nn = [Math.sin(a), 0, Math.cos(a)];
    (lit ? panes : s).quad(p(-w / 2, 0, 0.05), p(w / 2, 0, 0.05), p(w / 2, h, 0.05), p(-w / 2, h, 0.05), nn, lit ? "#ffe9a0" : "#5f6f4a", lit ? KIND.clay : KIND.wood);
    for (const k of [-1, 1]) beam(s, p((k * w) / 2, 0, -0.02), p((k * w) / 2, h, -0.02), nn, 0.09, lit ? 0.08 : 0.12, oak);
    beam(s, p(-w / 2 - 0.08, h, -0.02), p(w / 2 + 0.08, h, -0.02), nn, 0.1, lit ? 0.09 : 0.13, oak);
    if (lit) beam(s, p(-w / 2 - 0.1, 0, -0.02), p(w / 2 + 0.1, 0, -0.02), nn, 0.09, 0.12, stone, KIND.stone), beam(s, p(0, 0, 0), p(0, h, 0), nn, 0.05, 0.06, oak);
  };
  opening(0.5, 0, 0.66, 1.12, 1.66, 1.53, false);
  opening(-0.42, 1.46, 0.5, 0.95, 1.43, 1.31, false);
  for (const [a, y] of [[0.55, 2.5], [-0.35, 3.5], [1.9, 3], [-1.9, 2.4], [PI, 3.6]]) opening(a, y, 0.36, 0.48, 1.4 - (y - 1.75) * 0.128, 1.4 - (y + 0.48 - 1.75) * 0.128, true);

  // The cap: ribs from front to back, each a pointed arch.
  const [long, K, J] = [1.42, 7, 5];
  const rib = (i) => {
    const u = (i / K) * 2 - 1; // back … front
    const w = 1.16 * (1 - Math.abs(u) ** 3 * 0.42);
    const top = 1.3 * (1 - u * u * 0.2) + (u > 0 ? 0.06 * u : 0);
    return Array.from({ length: J * 2 + 1 }, (_, j) => {
      const v = j / J - 1; // −1 … 1 across
      return [w * Math.sin((v * PI) / 2) * (1 - 0.05 * (1 - Math.abs(v))), 5.1 + top * (1 - Math.abs(v) ** 1.7), u * long];
    });
  };
  const ribs = Array.from({ length: K + 1 }, (_, i) => rib(i));
  const normal = (i, j) => {
    const [a, b] = [ribs[i][Math.max(0, j - 1)], ribs[i][Math.min(J * 2, j + 1)]];
    const [e, f] = [ribs[Math.max(0, i - 1)][j], ribs[Math.min(K, i + 1)][j]];
    return V(f).sub(V(e)).cross(V(b).sub(V(a))).normalize().toArray();
  };
  const red = "#a8482f";
  for (let i = 0; i < K; i++)
    for (let j = 0; j < J * 2; j++) {
      const c = (jj) => tone(red, 0.68 + 0.42 * (1 - Math.abs(jj / J - 1)));
      s.quad(ribs[i][j], ribs[i + 1][j], ribs[i + 1][j + 1], ribs[i][j + 1], [normal(i, j), normal(i + 1, j), normal(i + 1, j + 1), normal(i, j + 1)], [c(j), c(j), c(j + 1), c(j + 1)], KIND.tiles);
    }
  // Boards close its front and back.
  for (const [i, k] of [[0, -1], [K, 1]])
    for (let j = 0; j < J * 2; j++) {
      const [a, b, o] = [ribs[i][j], ribs[i][j + 1], [0, 5.1, k * long]];
      s.tri(k > 0 ? [o, b, a] : [o, a, b], [0, 0, k], tone("#8a5f3c", k > 0 ? 1.1 : 0.8), KIND.wood);
    }
  for (let i = 0; i < K; i++) s.quad(ribs[i][0], ribs[i][J * 2], ribs[i + 1][J * 2], ribs[i + 1][0], [0, -1, 0], tone(oak, 0.5), KIND.wood);
  // The shaft, the pole at the back with its two braces, and the winch at its end.
  const shaft = Math.tan(HUB.lean);
  s.tube([[0, HUB.y - shaft * 0.7, HUB.z - 0.7], [0, HUB.y, HUB.z]], [0.13, 0.11], tone(oak, 0.8), 6, KIND.wood);
  s.tube([[0, 5.3, -1.2], [0, 0.55, -3.7]], [0.09, 0.07], oak, 5, KIND.wood);
  for (const k of [-1, 1]) {
    s.tube([[k * 1.05, 5.12, -0.5], [0, 1.5, -3.2]], [0.05, 0.05], oak, 3, KIND.wood);
    s.tube([[0, 0.75, -3.6], [k * 0.45, -0.3, -3.85]], [0.05, 0.05], oak, 3, KIND.wood);
  }
  if (lights) lights.push(panes.done());
  return s.done();
}
/* The four sails, turning about z: a stock, bars across it, and cloth that covers most of
 * the lattice but leaves the tip open. Each is twisted, steeper near the middle. */
export function sails() {
  const s = new Sheet(KIND.wood);
  const oak = "#6a4428";
  const [from, to, wide] = [0.7, 3.35, 0.78];
  const twist = (y) => Math.tan(0.36 - 0.26 * ((y - from) / (to - from)));
  for (let i = 0; i < 4; i++) {
    const [sn, cs] = [Math.sin((i * PI) / 2), Math.cos((i * PI) / 2)];
    const r = ([x, y, z]) => [x * cs - y * sn, x * sn + y * cs, z];
    const at = (x, y, z = 0) => r([x, y, z - x * twist(y)]);
    const flat = (a, b, c, d, n, k, kind) => (s.quad(a, b, c, d, r(n), k, kind), s.quad(b, a, d, c, r(n.map((v) => -v)), k, kind));
    const w = 0.065;
    s.tube([r([0, 0, 0]), r([0, 3.5, 0])], [0.1, 0.055], oak, 4, KIND.wood);
    // Bars, the lath along the edge, and a narrow board in front of the stock.
    const bars = 8;
    for (let j = 0; j <= bars; j++) {
      const y = from + ((to - from) * j) / bars;
      flat(at(0, y - w / 2), at(wide, y - w / 2), at(wide, y + w / 2), at(0, y + w / 2), [0.2, 0, 1], tone(oak, 1.15));
    }
    for (const x of [wide * 0.5, wide]) flat(at(x - w / 2, from), at(x + w / 2, from), at(x + w / 2, to), at(x - w / 2, to), [0.2, 0, 1], tone(oak, 1.1));
    flat(at(-0.17, from), at(-0.03, from), at(-0.03, to), at(-0.17, to), [-0.2, 0, 1], tone("#8a5f3c", 1));
    // Cloth: it bellies out between stock and lath, and its end is tied to a point.
    const rows = 5;
    const edge = [1, 1, 1, 1, 0.72, 0.3];
    const c = ["#d9cbb0", "#fff6e4", "#efe2c8"];
    for (let j = 0; j < rows; j++) {
      const [a, b] = [from + 0.04 + j * 0.44, from + 0.04 + (j + 1) * 0.44];
      const belly = (u, y, k) => at(wide * u * edge[k], y, 0.035 + Math.sin(u * PI) * 0.09);
      for (const [u, v, m] of [[0.04, 0.5, 0], [0.5, 1, 1]])
        flat(belly(u, a, j), belly(v, a, j), belly(v, b, j + 1), belly(u, b, j + 1), m ? [0.35, 0, 0.94] : [-0.05, 0, 1], [c[m], c[m + 1], c[m + 1], c[m]].map((k) => tone(k, 1)), KIND.clay);
    }
  }
  lathe2(s);
  return s.done();
}
// The iron cross where the stocks meet.
function lathe2(s) {
  const t = new Sheet(KIND.metal);
  lathe(t, [[0.2, -0.16, tone("#5a5260", 1)], [0.2, 0.12, tone("#5a5260", 1)], [0.1, 0.2, tone("#6a6270", 1)], [0, 0.21, tone("#6a6270", 1)]], 8, KIND.metal);
  // From standing up to lying along z.
  const turn = (l) => l.flatMap((_, i) => (i % 3 ? [] : [l[i], -l[i + 2], l[i + 1]]));
  s.pos.push(...turn(t.pos)), s.nor.push(...turn(t.nor)), s.col.push(...t.col), s.made.push(...t.made);
}

// ---------- The boat ----------
/* A small fishing boat, its bow to +z and the water at y = 0. The hull is clinker built: each
 * plank laps over the one below it. Ribs, floor boards and seats are inside, a rudder hangs on the
 * stern, and a lug sail, tanned red-brown, hangs from a slanted yard. */
export function boat({ strake = "#3f7fb5", cloth = "#a84a2c" } = {}) {
  const s = new Sheet(LYING);
  const oak = "#a9713f";
  // Wind the corners so that the face looks the way n points; soft: a normal for each corner.
  const face = (l, n, c, kind, soft = null) => {
    const m = V(l[1]).sub(V(l[0])).cross(V(l[2]).sub(V(l[0])));
    if (m.lengthSq() < 1e-10) m.copy(V(l[2]).sub(V(l[0])).cross(V(l[3]).sub(V(l[0]))));
    const i = m.dot(V(n)) < 0 ? [3, 2, 1, 0] : [0, 1, 2, 3];
    const flat = m.multiplyScalar(m.dot(V(n)) < 0 ? -1 : 1).normalize().toArray();
    const each = Array.isArray(c) && typeof c[0] !== "number" ? i.map((k) => c[k]) : c;
    s.quad(...i.map((k) => l[k]), soft ? i.map((k) => soft[k]) : flat, each, kind);
  };

  // u: 0 stern … 1 bow, v: 0 keel … 1 the top edge, which rises towards both ends.
  const beamAt = (u) => 0.7 * (u > 0.42 ? 1 - ((u - 0.42) / 0.58) ** 2.5 : 1 - 0.36 * ((0.42 - u) / 0.42) ** 2);
  const top = (u) => 0.44 + 1.25 * Math.max(0, u - 0.4) ** 2 + Math.max(0, 0.4 - u) ** 2;
  const keel = (u) => -0.32 + 0.3 * u ** 9;
  const at = (u, v, out = 0) => {
    const a = (v * PI) / 2;
    const y = keel(u) + (top(u) - keel(u)) * (1 - Math.cos(a));
    return [beamAt(u) * Math.sin(a) ** 0.85 + out, y, -1.65 + 3.2 * u + 0.32 * u ** 7 * v];
  };
  const side = (p, k) => [p[0] * k, p[1], p[2]];
  const N = 10;
  const planks = 5; // what lies deeper is never seen
  for (const k of [-1, 1])
    for (let i = 0; i < N; i++) {
      const [u, w] = [i / N, (i + 1) / N];
      // At both ends the planks run into the stem and the stern board, so they no longer stand out there.
      const lap = (q) => 0.022 * Math.min(1, (1 - q) * 5, q * 10);
      for (let j = 0; j < planks; j++) {
        const [a, b] = [0.5 + (0.5 * j) / planks, 0.5 + (0.5 * (j + 1)) / planks];
        const last = j === planks - 1;
        const c = last ? strake : oak;
        const [low, high] = [tone(c, 1.4 - (j % 2) * 0.25), tone(c, 0.12)]; // dark where the next plank throws its shade
        const m = a + (b - a) * 0.45;
        const e = [at(u, a, lap(u)), at(w, a, lap(w)), at(w, m, lap(w) * 0.55), at(u, m, lap(u) * 0.55), at(u, b), at(w, b)].map((p) => side(p, k));
        face([e[0], e[1], e[2], e[3]], [k, 0.02, 0], low, LYING);
        face([e[3], e[2], e[5], e[4]], [k, 0.02, 0], last ? low : [low, low, high, high], LYING);
        face([at(u, a), at(w, a), at(w, a, lap(w)), at(u, a, lap(u))].map((p) => side(p, k)), [0, -1, 0], tone(oak, 0.35), LYING);
      }
      // Inside: the same curve, a hand narrower, and boards to stand on just above the water.
      const inn = (q, v) => { const p = at(q, v); return [Math.max(0, p[0] - 0.06) * k, p[1], p[2]]; };
      for (const [a, b] of [[0.45, 0.72], [0.72, 1]]) face([inn(u, a), inn(w, a), inn(w, b), inn(u, b)], [-k, 0.2, 0], [0.45, 0.45, 0.85, 0.85].map((m, x) => tone(oak, a > 0.5 ? m + [0.2, 0.2, 0, 0][x] : m * 0.8)), LYING);
      const deck = (q) => { const v = (Math.acos(1 - (0.14 - keel(q)) / (top(q) - keel(q))) * 2) / PI; const p = at(q, v); return [p[0] * k, 0.14, p[2]]; };
      const mid = (q) => [0, 0.14, at(q, 0.6)[2]];
      face([mid(u), mid(w), deck(w), deck(u)], [0, 1, 0], tone("#8a5f3c", i % 2 ? 0.8 : 0.7), LYING);
      if (i % 2) face([inn(u, 0.55), inn(u + 0.03, 0.55), inn(u + 0.03, 0.97), inn(u, 0.97)].map((p) => [p[0] - k * 0.035, p[1], p[2]]), [-k, 0.2, 0], tone(oak, 0.95), LYING); // a rib
    }
  // The rail, the stem that all planks end in, and the board that closes the stern.
  for (const k of [-1, 1]) s.tube(Array.from({ length: N + 1 }, (_, i) => side(at(i / N, 1, 0.01), k)), Array(N + 1).fill(0.05), tone(oak, 1.35), 4, LYING);
  s.tube([[0, -0.34, 1.2], [0, -0.12, 1.55], ...[0.45, 0.75, 1].map((v) => at(1, v)), [0, top(1) + 0.16, 1.9]], [0.06, 0.07, 0.07, 0.07, 0.07, 0.06], tone(oak, 0.75), 4, KIND.wood);
  const stern = [0.3, 0.55, 0.78, 1].map((v) => at(0, v));
  for (let j = 0; j < 3; j++) for (const z of [-1, 1]) {
    const [p, q] = [stern[j], stern[j + 1]];
    const c = j === 2 && z < 0 ? strake : tone(oak, z < 0 ? 0.85 : 0.65);
    face([[-p[0], p[1], p[2] + z * 0.02], [p[0], p[1], p[2] + z * 0.02], [q[0], q[1], q[2] + z * 0.02], [-q[0], q[1], q[2] + z * 0.02]], [0, 0, z], c, LYING);
  }
  for (const k of [-1, 1]) s.tube([0.5, 0.65, 0.8, 1].map((v) => side(at(0, v), k)), Array(4).fill(0.035), tone(oak, 0.9), 4, KIND.wood); // covers the ends of the planks
  s.tube([side(at(0, 1), -1), at(0, 1)], [0.045, 0.045], tone(oak, 1.35), 4, LYING);
  // Seats, two oars laid across them, the rudder and its tiller.
  for (const u of [0.14, 0.42, 0.66]) {
    const y = top(u) - 0.17;
    block(s, [0, y, at(u, 1)[2]], [beamAt(u) * 2 - 0.1, 0.05, 0.27], tone(oak, 1.25), LYING, tone(oak, 0.7));
  }
  for (const k of [-1, 1]) {
    const y = 0.36;
    s.tube([[k * 0.3, y, 0.95], [k * 0.4, y, -0.95]], [0.03, 0.03], "#d8b27a", 4, LYING);
    face([[k * 0.4 - 0.075, y + 0.03, -0.9], [k * 0.4 + 0.075, y + 0.03, -0.9], [k * 0.41 + 0.085, y + 0.03, -1.42], [k * 0.41 - 0.085, y + 0.03, -1.42]], [0, 1, 0], "#d8b27a", LYING);
  }
  for (const k of [-1, 1]) face([[k * 0.03, -0.35, -1.69], [k * 0.03, -0.35, -1.98], [k * 0.03, 0.3, -1.88], [k * 0.03, 0.68, -1.69]], [k, 0, 0], tone(oak, 0.7), KIND.wood);
  face([[-0.03, -0.35, -1.98], [0.03, -0.35, -1.98], [0.03, 0.3, -1.88], [-0.03, 0.3, -1.88]], [0, 0, -1], tone(oak, 0.6), KIND.wood);
  face([[-0.03, 0.3, -1.88], [0.03, 0.3, -1.88], [0.03, 0.68, -1.69], [-0.03, 0.68, -1.69]], [0, 1, -1], tone(oak, 0.9), KIND.wood);
  s.tube([[0, 0.66, -1.78], [0.1, 0.72, -1.1]], [0.035, 0.025], tone(oak, 1.2), 4, LYING);

  // The mast, a little ahead of the middle, and the sail, let out to one side.
  const foot = at(0.66, 1)[2];
  s.tube([[0, 0.14, foot], [0, 1.6, foot], [0, 2.95, foot]], [0.065, 0.06, 0.035], tone(oak, 1.1), 6, KIND.wood);
  const out = 0.5;
  // a: how far behind the mast, e: how far the wind pushes it out
  const sail = (a, y, e = 0) => [Math.sin(out) * a + Math.cos(out) * (e + 0.07), y, foot - Math.cos(out) * a + Math.sin(out) * e];
  const [tack, front, peak, clew] = [[-0.1, 0.86], [-0.45, 2.2], [1.15, 3.3], [1.75, 0.98]];
  const M = 7;
  const mix = (p, q, k) => p + (q - p) * k;
  const cl = (u, v) => {
    const g = (i) => mix(mix(tack[i], clew[i], u), mix(front[i], peak[i], u), v);
    return sail(g(0), g(1) - Math.sin(u * PI) * 0.12 * (1 - v), 0.34 * Math.sin(PI * Math.max(0, u) ** 0.75) * (1 - v * 0.75) * Math.min(1, 0.45 + v * 2));
  };
  const nn = (u, v) => V(cl(u + 0.02, v)).sub(V(cl(u - 0.02, v))).cross(V(cl(u, v + 0.02)).sub(V(cl(u, v - 0.02)))).normalize();
  for (let i = 0; i < M; i++)
    for (let j = 0; j < M; j++) {
      const l = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a, b]) => [a / M, b / M]);
      const c = l.map(([u, v]) => tone(cloth, (i % 2 ? 0.96 : 1.08) * (0.86 + 0.2 * v) * (j === 1 ? 0.88 : 1))); // cloths sewn side by side, and the band where it is reefed
      for (const k of [-1, 1]) {
        const n = l.map(([u, v]) => nn(u, v).multiplyScalar(k).toArray());
        face(l.map(([u, v]) => cl(u, v)), n[0], c, KIND.clay, n);
      }
    }
  const spar = (k) => sail(mix(front[0], peak[0], k), mix(front[1], peak[1], k) + 0.02);
  s.tube([spar(-0.05), spar(0.5), spar(1.05)], [0.035, 0.05, 0.03], tone(oak, 1.2), 5, LYING);
  const rope = "#e8d8b0";
  s.tube([cl(1, 0), [0.35, 0.66, -1.6]], [0.02, 0.02], rope, 3, KIND.clay);
  s.tube([cl(0, 0), [0, 0.4, foot + 0.12]], [0.02, 0.02], rope, 3, KIND.clay);
  return s.done();
}

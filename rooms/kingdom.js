/* The land under the flight: one tile of T by T that fits itself on every side, so
 * there is no edge. Here it gets its mesh, trees, houses and castle; land.js says how
 * high the ground is. */
import * as THREE from "three";
import { KIND } from "../js/surface.js";
import { mesh, merge, glowing, part, cube as box, cyl, cone } from "../js/kit.js";
import { clamp, smooth, seeded } from "../js/noise.js";
import { T, MOUNTAINS, CASTLE, LAKES, VILLAGES, MILLS, roadX, riverZ, dist, soft, land } from "./land.js";
import { Sheet, rock, tree, fir, tower } from "../js/grow.js";
import { shade } from "./shade.js";

const PI = Math.PI;
let made = null; // built once, then kept
export function kingdom() {
  if (made) return made;
  const N = 80; // squares along the tile
  const cell = T / N;
  const S = 4; // pieces along the tile: what is out of sight is not drawn
  const pieces = Array.from({ length: S * S }, () => []);
  const at = (v) => clamp(Math.floor((v / T + 0.5) * S), 0, S - 1);
  const piece = (x, z) => at(z) * S + at(x);
  const put = (x, z, ...l) => pieces[piece(x, z)].push(...l.flat(9));
  const lights = [];
  const tall = []; // what throws a shadow
  const leafy = (l) => l.flat(9).map((g) => { const k = g.attributes.kind; for (let i = 0; i < k.count; i++) if (k.getX(i) === KIND.soft) k.setX(i, KIND.leaf); return g; });
  const q = seeded(77);

  // ---------- The ground ----------
  const ink = (c) => new THREE.Color(c);
  // Rock, snow, sand, the lane and the finer patches are drawn in js/outdoors.js.
  const [GRASS, LIGHT, FOREST, EARTH] = ["#5fa84e", "#9cc65a", "#3f8148", "#a5875a"].map(ink);
  const woods = (x, z) => soft(x, z, 11, 9);
  const P = [];
  for (let k = 0; k <= N; k++)
    for (let i = 0; i <= N; i++) {
      const [x, z] = [-T / 2 + i * cell, -T / 2 + k * cell];
      const y = land(x, z);
      const e = 0.7;
      const n = new THREE.Vector3(land(x - e, z) - land(x + e, z), 2 * e, land(x, z - e) - land(x, z + e)).normalize();
      const c = GRASS.clone().lerp(LIGHT, clamp(soft(x, z, 7, 1) * 1.5 - 0.25)).lerp(FOREST, smooth(0.5, 0.68, woods(x, z)) * 0.7);
      c.multiplyScalar(0.94 + 0.12 * soft(x, z, 60, 6));
      const high = Math.max(...MOUNTAINS.map((p) => clamp(1.25 - dist(x, z, p.x, p.z) / p.r)));
      const bare = high > 0 ? smooth(4, 7.5, y + (soft(x, z, 40, 8) - 0.5) * 3) : 0;
      // Feet have worn the grass between the houses.
      const home = Math.max(...VILLAGES.map(([a, b]) => smooth(11, 4, Math.hypot(x - a - 2, (z - b + 2) * 1.35))));
      c.lerp(EARTH, Math.max(bare * 0.5, home * (0.45 + 0.5 * soft(x, z, 50, 12))));
      P.push({ p: [x, y, z], n: n.toArray(), c: c.toArray(), bare });
    }
  // How high the mesh itself lies: on a sharp ridge that is a little below land(x, z).
  const lies = (x, z) => {
    const [u, w] = [(x / T + 0.5) * N, (z / T + 0.5) * N];
    const [i, k] = [clamp(Math.floor(u), 0, N - 1), clamp(Math.floor(w), 0, N - 1)];
    const h = (a, b) => P[(k + b) * (N + 1) + i + a].p[1];
    const [f, g] = [u - i, w - k];
    return (h(0, 0) * (1 - f) + h(1, 0) * f) * (1 - g) + (h(0, 1) * (1 - f) + h(1, 1) * f) * g;
  };
  const sheets = pieces.map(() => new Sheet());
  for (let k = 0; k < N; k++)
    for (let i = 0; i < N; i++) {
      const [a, b, c, d] = [P[k * (N + 1) + i], P[(k + 1) * (N + 1) + i], P[(k + 1) * (N + 1) + i + 1], P[k * (N + 1) + i + 1]];
      const s = sheets[piece((a.p[0] + c.p[0]) / 2, (a.p[2] + c.p[2]) / 2)];
      // Cut each square along the shorter way, so ridges stay sharp.
      const cut = Math.abs(a.p[1] - c.p[1]) < Math.abs(b.p[1] - d.p[1]) ? [[a, b, c], [a, c, d]] : [[a, b, d], [b, c, d]];
      for (const t of cut) s.tri(t.map((v) => v.p), t.map((v) => v.n), t.map((v) => v.c), t.map((v) => KIND.land + v.bare * 0.4));
    }
  sheets.forEach((s, i) => pieces[i].push(s.done()));

  // ---------- Water ----------
  const water = pieces.map(() => new Sheet(KIND.water));
  // Cut like the land under it, and each corner knows how deep it is there: so the foam finds the bank.
  for (let k = 0; k < N; k++)
    for (let i = 0; i < N; i++) {
      const [a, b, c, d] = [P[k * (N + 1) + i], P[(k + 1) * (N + 1) + i], P[(k + 1) * (N + 1) + i + 1], P[k * (N + 1) + i + 1]];
      if (Math.min(a.p[1], b.p[1], c.p[1], d.p[1]) > 0.05) continue;
      const s = water[piece((a.p[0] + c.p[0]) / 2, (a.p[2] + c.p[2]) / 2)];
      const deep = (v) => KIND.water + clamp((0.5 - v.p[1]) / 1.8) * 0.4;
      const cut = Math.abs(a.p[1] - c.p[1]) < Math.abs(b.p[1] - d.p[1]) ? [[a, b, c], [a, c, d]] : [[a, b, d], [b, c, d]];
      for (const t of cut) if (t.some((v) => v.p[1] < 0.05)) s.tri(t.map((v) => [v.p[0], 0, v.p[2]]), [0, 1, 0], "#4fa6e0", t.map(deep));
    }
  water.forEach((s, i) => s.pos.length && pieces[i].push(s.done()));
  for (const [x, z] of LAKES) put(x + 3, z, part(cone(1.1, 2.2, 3), "#ffffff", [x + 3, 1.7, z], [0, 0.6, 0], [1, 1, 0.2]), part(box(2.4, 0.5, 1), "#c26a3f", [x + 3, 0.2, z], [0, 0.6, 0]));

  // ---------- The road, and a bridge of stone where it meets the river ----------
  const over = riverZ(roadX(34));
  const deck = (z) => 1.75 * smooth(6.5, 0, Math.abs(z - over)) ** 0.8;
  const road = pieces.map(() => new Sheet(KIND.stone));
  const way = (z, side) => {
    const x = roadX(z) + side * (1.35 + 0.25 * soft(0, z, 60, 3));
    return [x, Math.max(land(roadX(z), z), 0.9) + 0.1 + deck(z), z];
  };
  for (let i = 0; i < 13; i++) {
    const [z, e] = [over - 6.5 + i, over - 5.5 + i];
    const c = ["#d8c9c4", "#cbbcbc"][i % 2];
    road[piece(roadX(z), z)].quad(way(z, -1), way(e, -1), way(e, 1), way(z, 1), [0, 1, 0], c);
  }
  road.forEach((s, i) => s.pos.length && pieces[i].push(s.done()));
  const span = new Sheet(KIND.stone);
  for (const k of [-1, 1])
    for (let i = 0; i < 12; i++) {
      const [z, e] = [over - 6 + i, over - 5 + i];
      const side = (v, far, y) => [roadX(v) + k * far, y, v];
      const top = (v) => way(v, 1)[1] + 0.55;
      const foot = (v) => Math.min(top(v) - 0.7, Math.sqrt(Math.max(0, 1 - ((v - over) / 3.2) ** 2)) * 2.1 - 0.3);
      const out = [side(z, 1.95, foot(z)), side(e, 1.95, foot(e)), side(e, 1.95, top(e)), side(z, 1.95, top(z))];
      const inn = [side(z, 1.55, top(z) - 0.7), side(e, 1.55, top(e) - 0.7), side(e, 1.55, top(e)), side(z, 1.55, top(z))];
      const c = ["#b9aed0", "#a99dc4"][i % 2];
      if (k > 0) span.quad(out[1], out[0], out[3], out[2], [1, 0, 0], c), span.quad(...inn, [-1, 0, 0], c), span.quad(inn[3], inn[2], out[2], out[3], [0, 1, 0], "#d4cbe4");
      else span.quad(...out, [-1, 0, 0], c), span.quad(inn[1], inn[0], inn[3], inn[2], [1, 0, 0], c), span.quad(out[3], out[2], inn[2], inn[3], [0, 1, 0], "#d4cbe4");
    }
  put(roadX(over), over, span.done());

  // ---------- The castle, awake: banners, and light in every window ----------
  const { x: cx, z: cz } = CASTLE;
  const stone = { wall: "#cbbcea", trim: "#e2d8f6", glass: "#ffe9a0", panes: lights };
  const keep = (x, z, r, h, roof, flag, look = [0], y = 2.9) => {
    const from = lights.length;
    const t = tower(r, h, { ...stone, roof, flag, look }).translate(cx + x, y, cz + z);
    lights.slice(from).forEach((g) => g.translate(cx + x, y, cz + z));
    put(cx, cz, t);
    tall.push({ x: cx + x, z: cz + z, r: r * 1.12, h: h + y - 2.9, tip: r * 2.7 });
  };
  [[-7, -5], [7, -5], [-7, 5.5], [7, 5.5]].forEach(([x, z], i) => keep(x, z, 1.9, 8.6, ["#e8744f", "#5b9cf0", "#f2b53a", "#d066c8"][i], "#ffc93c", [0, x > 0 ? 1.3 : -1.3]));
  keep(0, -2.5, 2.9, 13, "#8a6be0", "#ff7a9a", [-0.6, 0, 0.6]);
  keep(-3.4, 0.5, 1.2, 9.6, "#5b9cf0", null, [0]);
  keep(3.5, -0.4, 1.3, 11, "#e8744f", null, [0]);
  const wallAt = (x, z, w, turn) => {
    const l = [part(box(w, 4.4, 1.2), "#b9a8dc", [0, 2.1, 0], [0, 0, 0], 1, KIND.stone), part(box(w, 0.35, 1.5), "#d8cbf2", [0, 4.2, 0], [0, 0, 0], 1, KIND.stone)];
    for (let i = 0; i < w / 1.1 - 1; i++) l.push(part(box(0.6, 0.6, 1.4), "#d8cbf2", [-w / 2 + 0.9 + i * 1.1, 4.65, 0], [0, 0, 0], 1, KIND.stone));
    put(cx, cz, l.map((g) => g.rotateY(turn).translate(cx + x, 2.9, cz + z)));
    tall.push({ x: cx + x, z: cz + z, w, d: 1.2, turn, h: 4.4 });
  };
  wallAt(0, 5.5, 12, 0), wallAt(0, -5, 12, 0), wallAt(-7, 0, 9, PI / 2), wallAt(7, 0, 9, PI / 2);
  put(cx, cz, part(box(9, 4, 6), "#c4b5e6", [cx, 5, cz], [0, 0, 0], 1, KIND.stone), part(cyl(1.5, 1.5, 0.3, 12), "#e2d8f6", [cx, 5, cz + 6.15], [PI / 2, 0, 0], [1, 1, 1.35], KIND.stone), part(box(3, 1.9, 0.3), "#e2d8f6", [cx, 3.9, cz + 6.15], [0, 0, 0], 1, KIND.stone));
  put(cx, cz, part(cyl(1.1, 1.1, 0.3, 12), "#7a4b2e", [cx, 5, cz + 6.25], [PI / 2, 0, 0], [1, 1, 1.3]), part(box(2.2, 2, 0.3), "#7a4b2e", [cx, 3.9, cz + 6.25]));
  for (const x of [-3.4, 3.4]) {
    lights.push(part(box(0.7, 1, 0.1), "#ffe9a0", [cx + x, 5.2, cz + 6.12]));
    put(cx, cz, part(box(0.9, 2.2, 0.08), "#e0587a", [cx + x * 0.62, 5.6, cz + 6.16]));
  }

  // ---------- Villages: gabled houses with a chimney, striped fields, a mill ----------
  const house = (x, z, turn, wall, roof) => {
    const [w, d, h] = [2.7, 2.2, 1.8];
    const s = new Sheet(KIND.clay);
    const g = 0.28;
    const [a, b, c, e] = [[-w / 2 - g, h - 0.15, d / 2 + g], [w / 2 + g, h - 0.15, d / 2 + g], [w / 2 + g, h + 1.4, 0], [-w / 2 - g, h + 1.4, 0]];
    const back = (p) => [p[0], p[1], -p[2]];
    const dark = new THREE.Color(roof).multiplyScalar(0.72).toArray();
    s.quad(a, b, c, e, [0, 0.62, 0.78], [dark, dark, roof, roof], KIND.tiles);
    s.quad(back(b), back(a), e, c, [0, 0.62, -0.78], [dark, dark, roof, roof], KIND.tiles);
    for (const k of [-1, 1]) {
      const t = [[k * (w / 2), h - 0.02, d / 2], [k * (w / 2), h - 0.02, -d / 2], [k * (w / 2), h + 1.3, 0]];
      s.tri(k > 0 ? t : [t[1], t[0], t[2]], [k, 0, 0], wall);
    }
    const l = [part(box(w, h + 0.6, d), wall, [0, h / 2 - 0.3, 0]), part(box(0.42, 1.2, 0.42), "#b08a7a", [w * 0.28, h + 1.05, -0.4]), part(box(0.62, 1.05, 0.08), "#8a5a34", [-0.5, 0.52, d / 2 + 0.03]), s.done()];
    const y = land(x, z);
    tall.push({ x, z, w: w + 0.5, d: d + 0.5, turn, h, tip: 1.4 });
    put(x, z, l.map((m) => m.rotateY(turn).translate(x, y, z)));
    lights.push(part(box(0.5, 0.55, 0.08), "#ffe9a0", [0.6, 1, d / 2 + 0.05]).rotateY(turn).translate(x, y, z));
  };
  VILLAGES.forEach(([x, z], v) => {
    for (let i = 0; i < 7; i++) house(x + (i % 4) * 4.4 - 5 + q(0, 1.2) + (i > 3 ? 2 : 0), z - (i > 3 ? 4.6 : 0) + q(-0.8, 0.8), q(-0.45, 0.45), ["#fff0d6", "#ffe0c8", "#e8f0ff"][i % 3], ["#d8573f", "#5b78c8", "#c2703a"][(i + v) % 3]);
    for (let i = 0; i < 4; i++) {
      const [fx, fz] = [x - 10 + (i % 2) * 7.6, z + 7 + (i >> 1) * 5.6];
      const c = ["#e6d06a", "#a4d468", "#d8a85a", "#8fcf7a"][(i + v) % 4];
      const s = new Sheet(KIND.leaf);
      const dark = new THREE.Color(c).multiplyScalar(0.72).toArray();
      const spot = (px, pz, up) => [fx + px, land(fx + px, fz + pz) + up, fz + pz];
      // Furrows: a ridge of crop and a dark row, again and again.
      for (let j = 0; j < 7; j++) {
        const [l, r] = [-3.5 + j, -2.5 + j];
        s.quad(spot(l, 2.5, 0.12), spot(l + 0.5, 2.5, 0.5), spot(l + 0.5, -2.5, 0.5), spot(l, -2.5, 0.12), [-0.5, 0.85, 0], [dark, c, c, dark]);
        s.quad(spot(l + 0.5, 2.5, 0.5), spot(r, 2.5, 0.12), spot(r, -2.5, 0.12), spot(l + 0.5, -2.5, 0.5), [0.5, 0.85, 0], [c, dark, dark, c]);
      }
      put(fx, fz, s.done());
    }
  });
  for (const [x, z, turn] of MILLS) {
    put(x, z, [part(cyl(1, 1.5, 5.4, 7), "#fff0d6", [0, 2.6, 0]), part(cone(1.35, 1.6, 10), "#d8573f", [0, 6, 0], [0, 0, 0], 1, KIND.tiles), part(cyl(0.12, 0.12, 1.2, 6), "#7a4b2e", [0, 5.4, 1], [PI / 2, 0, 0])].map((g) => g.rotateY(turn).translate(x, land(x, z), z)));
    tall.push({ x, z, r: 1.3, h: 5.4, tip: 1.5 });
  }

  // ---------- Woods, single trees and rocks ----------
  const free = (x, z) => {
    if (VILLAGES.some(([a, b]) => Math.abs(x - a) < 14 && z - b > -9 && z - b < 17) || MILLS.some(([a, b]) => Math.hypot(x - a, z - b) < 4)) return false;
    return Math.abs(x - roadX(z)) > 3.6 || z < -40;
  };
  let left = 300;
  for (let i = 0; i < 2600 && left > 0; i++) {
    const [x, z] = [q(-T / 2, T / 2), q(-T / 2, T / 2)];
    const y = lies(x, z);
    const k = woods(x, z);
    if (q() > smooth(0.42, 0.66, k) + 0.05 || !free(x, z) || y < 0.8 || y > 7.5 || dist(x, z, CASTLE.x, CASTLE.z) < 15) continue;
    left--;
    const s = q(0.75, 1.35);
    const hill = y > 4 || soft(x, z, 6, 4) > 0.48;
    const l = hill ? [fir(["#3f9a5c", "#338a58", "#4aa566"][i % 3], i, { skirts: 3, points: 6 })] : tree(["#58b060", "#7cc45a", "#4fa565", "#f0a0b8"][i % 13 === 0 ? 3 : i % 3], i, { near: false });
    put(x, z, leafy(l).map((g) => g.scale(s, s, s).translate(x, y - 0.1, z)));
    tall.push({ x, z, r: (hill ? 1 : 1.25) * s, h: 3.4 * s, crown: hill ? "fir" : "round" });
  }
  for (let i = 0; i < 90; i++) {
    const p = MOUNTAINS[i % 5];
    const a = q(0, PI * 2);
    const [x, z] = i % 3 ? [p.x + Math.sin(a) * p.r * q(0.75, 1.15), p.z + Math.cos(a) * p.r * q(0.75, 1.15)] : [q(-80, 80), 0];
    const zz = i % 3 ? z : riverZ(x) + (i % 2 ? 1 : -1) * q(3.4, 5);
    if (Math.abs(x) > 83 || Math.abs(zz) > 83 || !free(x, zz) || lies(x, zz) > 7) continue;
    const r = q(0.4, 1.2);
    tall.push({ x, z: zz, r: r * 0.95, h: r * 0.7 });
    put(x, zz, rock(r, i % 3 ? "#9a90c2" : "#b5abc8", i, [x, lies(x, zz) + r * 0.1, zz]));
  }

  // The sails of a mill, turning about z.
  const cloth = [part(cyl(0.22, 0.22, 0.4, 8), "#7a4b2e", [0, 0, 0], [PI / 2, 0, 0])];
  for (let i = 0; i < 4; i++) cloth.push(part(box(0.1, 3.4, 0.1), "#7a4b2e", [0, 1.7, 0]).rotateZ((i * PI) / 2), part(box(0.75, 2.6, 0.05), "#fff6e4", [0.4, 2, 0]).rotateZ((i * PI) / 2));
  // Where each piece has water, so nobody draws a reflection that is not in sight.
  const pools = water.map((s) => (s.pos.length ? new THREE.Box3().setFromArray(s.pos.flat()) : null));
  return (made = { pools, shadows: shade(tall, lies), over: [roadX(over), over], fields: pieces.map((l) => merge(l)), lights: glowing(lights).geometry, sails: merge(cloth) });
}

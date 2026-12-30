/* What time has done to the walls: every room has its own growth, grown from a seed.
 * It keeps to the wall and its foot, so the floor he reads and plays on stays calm. */
import * as THREE from "three";
import { KIND } from "../js/surface.js";
import { part, crystal, cyl, glowing } from "../js/kit.js";
import { wander, ivy, seam, rock, lump, grass, flowers } from "../js/grow.js";
import { seeded, clamp } from "../js/noise.js";

const PI = Math.PI;
// Where lines start on both sides, away from the middle: from the top down, or from the foot up.
const starts = (q, w, h, n, down) =>
  Array.from({ length: n }, (_, i) => {
    const x = (i % 2 ? 1 : -1) * (2.4 + (Math.floor(i / 2) * (w / 2 - 2.6)) / Math.ceil(n / 2) + q(0, 1.1));
    return down ? [x, h - q(0, 0.6), -PI / 2 + q(-0.4, 0.4), q(2.5, 6)] : [x, 0.1, PI / 2 + q(-0.5, 0.5), q(2, 5)];
  });
const pebbles = (q, w, color, n) => Array.from({ length: n }, (_, i) => {
  const r = q(0.14, 0.42);
  return rock(r, color, i + 40, [(i % 2 ? 1 : -1) * q(4.6, w / 2), r * 0.3, q(0.35, 1)]);
});
const mushrooms = (q, w, n, colors) => Array.from({ length: n }, (_, i) => {
  const [x, z, h] = [(i % 2 ? 1 : -1) * q(4.8, w / 2), q(0.4, 1.1), q(0.3, 0.8)];
  return [part(cyl(0.07, 0.11, h, 7), "#fff3d0", [x, h / 2, z]), lump(h * 0.45, colors[i % colors.length], { seed: i, at: [x, h, z], squash: 0.6, rough: 0.08, detail: 1, foot: 0.6 })];
});

/* id: the room; w, h: its wall; back: z of the wall. Returns parts, and a mesh of
 * what shines (or null). */
export function growth(id, { w = 26, h = 7.4, back = 0 } = {}) {
  const q = seeded({ vault: 11, stairs: 12, crystals: 13, forge: 14, bridge: 15, statues: 16, lair: 17 }[id]);
  // Nothing shines out from behind a door.
  const doors = { forge: [-2.7, 1.4], crystals: [2.9, 1, 2] }[id] || [];
  const ok = (x, y) => !(y < 4.6 && doors.some((d) => Math.abs(x - d) < 2.4)) && Math.abs(x) < w / 2 && Math.abs(x) > 1.9 && y > 0.1 && y < h + 0.2;
  const lines = (n, down, o = {}) => wander(starts(q, w, h, n, down), { seed: n + h, ok, ...o });
  let l = [];
  let shine = [];
  if (id === "bridge") {
    l = [ivy(lines(22, true), { size: 0.36, blossom: "#ff9ab8" }), ivy(lines(10, false), { size: 0.32, seed: 8 }), ...mushrooms(q, w, 12, ["#ff8fa8", "#ffb46a", "#c79bff"])];
    const tufts = Array.from({ length: 70 }, (_, i) => [(i % 2 ? 1 : -1) * q(4.2, w / 2), 0, q(0.3, 1), q(0.7, 1.2)]);
    l.push(grass(tufts), flowers(tufts.filter((_, i) => i % 6 === 0).map(([x, y, z], i) => [x + 0.2, y, z + 0.2, 1.1, ["#ffe08a", "#ffb3d0"][i % 2]])));
  } else if (id === "stairs") {
    l = [ivy(lines(18, true), { colors: ["#4a8f8a", "#5fa9a0", "#3d7a80"], blossom: "#cfe6ff", size: 0.32, stem: "#3a4460" }), ...pebbles(q, w, "#7f93b8", 14)];
  } else if (id === "crystals") {
    const seams = lines(10, false, { bend: 0.7, fork: 0.2 });
    shine = [seam(seams, "#a866e8", { wide: 0.055 })];
    seams.forEach((line, i) => line.forEach(([x, y], j) => {
      if ((j * 5 + i) % 7) return;
      const s = q(0.28, 0.7);
      const c = ["#d58bff", "#ff9bd0", "#7ab8ff"][(i + j) % 3];
      l.push(...crystal(c).map((g) => g.scale(s, s, s).rotateZ(q(-0.7, 0.7)).rotateX(1.05).translate(x, y, 0.08)));
    }));
    l.push(...pebbles(q, w, "#7a68ac", 14));
    // Small ones grow out of the floor along the wall.
    for (let i = 0; i < 9; i++) {
      const [x, z, s] = [(i % 2 ? 1 : -1) * q(4.4, w / 2 - 1), q(0.4, 1.3), q(0.3, 0.6)];
      l.push(...crystal(["#d58bff", "#7ab8ff", "#ff9bd0"][i % 3]).map((g) => g.scale(s, s, s).rotateY(q(0, 3)).translate(x, 0, z)));
    }
  } else if (id === "vault") {
    l = [seam(lines(16, false, { bend: 0.75, fork: 0.22 }), "#ffc93c", { wide: 0.075 }), seam(lines(8, true, { bend: 0.75, fork: 0.2 }), "#ffc93c", { wide: 0.06 }), ...pebbles(q, w, "#8a7aa0", 10)];
    for (let i = 0; i < 26; i++) l.push(part(cyl(0.17, 0.17, 0.05, 6), i % 3 ? "#ffc93c" : "#ffe07a", [(i % 2 ? 1 : -1) * q(4.7, w / 2), 0.06, q(0.4, 1.5)], [q(-0.25, 0.25), 0, q(-0.25, 0.25)], 1, KIND.metal));
  } else if (id === "forge") {
    const seams = lines(16, false, { bend: 0.75, fork: 0.24 });
    l = [seam(seams, "#4a2a38", { wide: 0.12, kind: KIND.stone, z: -0.02 }), ...pebbles(q, w, "#6e4c50", 20)];
    shine = [seam(seams, "#ff8a3a", { wide: 0.055, z: 0.16 })];
  } else if (id === "statues") {
    l = [ivy(lines(18, true), { colors: ["#7d8f86", "#93a596", "#6c7d7c"], blossom: "#fff3e0", size: 0.3, stem: "#55506a" }), ...pebbles(q, w, "#a7a2c2", 22)];
  } else {
    // The den of the great dragon: ivy, and gold in the stone.
    l = [ivy(lines(12, true), { size: 0.34, colors: ["#4a8a72", "#5da583", "#3f7568"], blossom: "#ffb3d0" }), seam(lines(8, false, { bend: 0.7, fork: 0.2 }), "#ffc93c", { wide: 0.07 })];
  }
  // Far up the wall is dark, there it must not stand out.
  for (const g of [...l.flat(9), ...shine]) {
    const [p, c] = [g.attributes.position, g.attributes.color];
    for (let i = 0; i < p.count; i++) {
      const k = clamp(1 - Math.max(0, p.getY(i) - 4) * 0.09, 0.3) * clamp(1.15 - Math.abs(p.getX(i)) * 0.03, 0.6);
      c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k);
    }
    g.translate(0, 0, back + (g.attributes.kind.getX(0) === KIND.metal ? 0 : 0.14));
  }
  return { parts: l.flat(9), shine: shine.length ? glowing(shine) : null };
}

/* A dragon's hoard: heaps of coins with cups and gems in them. at: [x, z, r, height]. */
export function hoard(at, seed = 5) {
  const q = seeded(seed);
  const l = [];
  for (const [x, z, r, h] of at) {
    l.push(lump(r, "#e0a02c", { seed: x, at: [x, -r * 0.1, z], squash: h / r, rough: 0.14, fine: 3, detail: 2, foot: 0.5, deep: 0.3, kind: KIND.metal }));
    const coins = Math.round(26 * r);
    for (let i = 0; i < coins; i++) {
      const a = q(0, PI * 2);
      const k = Math.sqrt(q(0, 1.35));
      const y = Math.max(0.05, h * Math.sqrt(Math.max(0, 1 - k * k)) - r * 0.06);
      const tip = k < 1 ? 0.75 * k : 0.1;
      l.push(part(new THREE.CylinderGeometry(0.17, 0.17, 0.05, 8), i % 3 ? "#ffc93c" : "#ffe07a", [x + Math.sin(a) * r * k, y, z + Math.cos(a) * r * k], [Math.cos(a) * tip + q(-0.3, 0.3), 0, -Math.sin(a) * tip + q(-0.3, 0.3)], 1, KIND.metal));
    }
    for (let i = 0; i < 4; i++) {
      const a = q(0, PI * 2);
      l.push(part(new THREE.OctahedronGeometry(0.19), ["#ff6f91", "#7ab8ff", "#8be08b", "#d58bff"][i], [x + Math.sin(a) * r * 0.55, h * 0.86, z + Math.cos(a) * r * 0.55], [q(0, 1), q(0, 2), 0], [1, 1.3, 1], KIND.gem));
    }
  }
  return l;
}

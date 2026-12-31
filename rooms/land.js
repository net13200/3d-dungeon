/* How high the land under the flight is, and where things lie on it. land(x, z) is the
 * one truth: the mesh, the trees, the houses and the dragon's shadow all ask it. */
import { clamp, smooth, noise } from "../js/noise.js";

const PI = Math.PI;
export const T = 170; // side of the tile
export const wrap = (v) => ((((v + T / 2) % T) + T) % T) - T / 2;
const W = (PI * 2) / T;
const mix = (a, b, k) => a + (b - a) * k;

// { x, z, r, h }
export const MOUNTAINS = [[-50, -46, 17, 25], [-33, -58, 13, 18], [-64, -30, 12, 16], [22, 64, 13, 18], [36, 70, 11, 14]].map(([x, z, r, h]) => ({ x, z, r, h }));
export const CASTLE = { x: 0, z: -20, r: 13, h: 20 };
const PEAKS = [...MOUNTAINS, CASTLE];
export const LAKES = [[-48, 34, 17], [44, -50, 14], [58, 48, 11]];
export const VILLAGES = [[24, 14], [-20, 44], [62, 2]];
export const MILLS = [[34, 24, -0.5], [-34, 52, 0.4]];
// The road winds, but runs straight up to the castle gate (x = 0). js/outdoors.js paints it by the same rule.
export const roadX = (z) => Math.sin(z * 0.08) * 5 * smooth(-10, 16, z);
export const riverZ = (x) => 34 + 5 * Math.sin(x * W) + 1.6 * Math.sin(x * W * 3 + 1);
export const dist = (x, z, a, b) => Math.hypot(wrap(x - a), wrap(z - b));
// Smooth noise that repeats with the tile; steps: how many bumps across it.
export const soft = (x, z, steps, y = 0) => noise((x / T) * steps, y, (z / T) * steps, steps);

const flatness = (x, z) => {
  let k = 1;
  for (const [a, b] of VILLAGES) k = Math.min(k, smooth(12, 24, dist(x, z, a - 2, b + 3)));
  if (z > -16 && z < T / 2) k = Math.min(k, smooth(3, 11, Math.abs(x - roadX(z))));
  return Math.min(k, smooth(15, 26, dist(x, z, CASTLE.x, CASTLE.z)));
};
// Below 0 there is water.
export function land(x, z) {
  [x, z] = [wrap(x), wrap(z)];
  let h = 0.9 + flatness(x, z) * (soft(x, z, 9) ** 2 * 6 + soft(x, z, 24, 5) * 0.7);
  h = Math.max(h, mix(h, 3, smooth(20, 12.5, dist(x, z, CASTLE.x, CASTLE.z) + (soft(x, z, 30, 2) - 0.5) * 3 * flatness(x, z))));
  for (const p of MOUNTAINS) {
    const d = dist(x, z, p.x, p.z) / p.r;
    if (d > 1.5) continue;
    // Ridges run down from the top.
    const ridge = 1 - Math.abs(soft(x, z, 26, 3) * 2 - 1);
    const k = clamp(1 - d * (0.72 + 0.42 * (1 - ridge)));
    h = Math.max(h, h + p.h * k ** 1.25 * (0.82 + 0.32 * ridge + 0.14 * (soft(x, z, 60, 4) - 0.5)));
  }
  for (const [a, b, r] of LAKES) h = mix(-1.6, h, smooth(-1.5, 5, Math.hypot(wrap(x - a) / 1.15, wrap(z - b) / 0.9) - r + (soft(x, z, 20, 7) - 0.5) * 7));
  return mix(-1.3, h, smooth(1.2, 4.6, Math.abs(wrap(z - riverZ(x)))));
}
// How high the dragon must stay: the mountains, with gentle slopes far around them.
export function ground(x, z) {
  let h = 0;
  for (const p of PEAKS) {
    const k = clamp(1 - (dist(x, z, p.x, p.z) - p.r) / 26);
    h = Math.max(h, p.h * k * k * (3 - 2 * k));
  }
  return h;
}

// Where a mill's sails turn: how high, how far in front, and how far the shaft leans back so they clear the tower.
export const HUB = { y: 5.55, z: 1.62, lean: 0.14 };
export const SAILS = MILLS.map(([x, z, turn]) => [x + Math.sin(turn) * HUB.z, land(x, z) + HUB.y, z + Math.cos(turn) * HUB.z, turn]);

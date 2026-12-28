// Smooth random numbers that are the same every time: what hills, leaves and ivy grow from.
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = (a, b, v) => ((v = clamp((v - a) / (b - a))), v * v * (3 - 2 * v));
const mix = (a, b, k) => a + (b - a) * k;

export function dice(i, j, k) {
  let n = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 1440662683);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
// 0 … 1. per: it repeats after so many steps in x and z.
export function noise(x, y, z, per = 0) {
  const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  const f = (v) => v * v * (3 - 2 * v);
  const [u, v, w] = [f(x - i), f(y - j), f(z - k)];
  const m = per ? (a) => ((a % per) + per) % per : (a) => a;
  const [i0, i1, k0, k1] = [m(i), m(i + 1), m(k), m(k + 1)];
  const row = (jj, kk) => mix(dice(i0, jj, kk), dice(i1, jj, kk), u);
  return mix(mix(row(j, k0), row(j + 1, k0), v), mix(row(j, k1), row(j + 1, k1), v), w);
}
// A list of random numbers that belongs to one thing.
export const seeded = (seed) => {
  let i = 0;
  return (a = 0, b = 1) => a + (b - a) * dice(seed, ++i, 77);
};

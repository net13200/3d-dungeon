// Tap-to-move pathfinding on a small grid. Pure: no 3D here.
const STEP = 0.5;
const key = (x, z) => x + "," + z;

// area: { inside(x, z), blocks: [{ x, z, r }] }
export function free(area, x, z) {
  return area.inside(x, z) && area.blocks.every((b) => Math.hypot(x - b.x, z - b.z) >= b.r);
}

function clear(area, a, b) {
  const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.15);
  for (let i = 1; i <= n; i++) if (!free(area, a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n)) return false;
  return true;
}

// The nearest free grid point, so a tap on a wall or a pillar still works.
function snap(area, p) {
  let best = null;
  const cx = Math.round(p.x / STEP);
  const cz = Math.round(p.z / STEP);
  for (let r = 0; r <= 120; r++) {
    for (let i = -r; i <= r; i++)
      for (let j = -r; j <= r; j++) {
        if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
        const x = (cx + i) * STEP;
        const z = (cz + j) * STEP;
        const d = Math.hypot(x - p.x, z - p.z);
        if ((!best || d < best.d) && free(area, x, z)) best = { x, z, d };
      }
    if (best && r > 1) break;
  }
  return best;
}

export function findPath(area, from, to) {
  const goalFree = free(area, to.x, to.z);
  const goal = goalFree ? { x: to.x, z: to.z } : snap(area, to);
  if (!goal) return [];
  if (clear(area, from, goal)) return [goal];
  const s = snap(area, from);
  const g = snap(area, goal);
  if (!s || !g) return [];
  const G = { x: Math.round(g.x / STEP), z: Math.round(g.z / STEP) };
  const S = { x: Math.round(s.x / STEP), z: Math.round(s.z / STEP) };
  const h = (n) => Math.hypot(n.x - G.x, n.z - G.z);
  const open = [{ ...S, g: 0, f: h(S), prev: null }];
  const best = new Map([[key(S.x, S.z), 0]]);
  let end = null;
  while (open.length) {
    let k = 0;
    for (let i = 1; i < open.length; i++) if (open[i].f < open[k].f) k = i;
    const n = open.splice(k, 1)[0];
    if (n.x === G.x && n.z === G.z) {
      end = n;
      break;
    }
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
        if (!i && !j) continue;
        const x = n.x + i;
        const z = n.z + j;
        if (!free(area, x * STEP, z * STEP)) continue;
        if (i && j && !(free(area, n.x * STEP, z * STEP) && free(area, x * STEP, n.z * STEP))) continue;
        const cost = n.g + Math.hypot(i, j);
        if (cost >= (best.get(key(x, z)) ?? Infinity) - 1e-9) continue;
        best.set(key(x, z), cost);
        const m = { x, z, g: cost, prev: n };
        m.f = cost + h(m);
        open.push(m);
      }
  }
  if (!end) return [];
  const pts = [goal];
  for (let n = end; n; n = n.prev) pts.unshift({ x: n.x * STEP, z: n.z * STEP });
  // Pull the string tight.
  const out = [];
  let at = from;
  let i = 0;
  while (i < pts.length) {
    let j = pts.length - 1;
    while (j > i && !clear(area, at, pts[j])) j--;
    out.push(pts[j]);
    at = pts[j];
    i = j + 1;
  }
  return out;
}

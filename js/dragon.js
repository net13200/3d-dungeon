/* The great dragon: round, violet and friendly, a grown-up Nitzotz. It sleeps
 * curled up, wakes with a yawn, and carries the two friends over the kingdom.
 * It faces +z. */
import * as THREE from "three";
import { part, mesh, halo, cyl, cone, ico, tor } from "./kit.js";

const PI = Math.PI;
const SKIN = "#7d5fe0";
const DEEP = "#6247c4";
const BELLY = "#ffd9a0";
const WARM = "#ff9f5c";

function wing(s) {
  const pts = [[0, 0], [2.4, 1.1], [4.6, 0.7], [4, -0.7], [2.9, -0.5], [2.1, -1.4], [1.3, -0.8], [0, -1.3]];
  const pos = [];
  for (let i = 1; i < pts.length - 1; i++)
    for (const [a, b, c] of [[0, i, i + 1], [0, i + 1, i]]) for (const k of [a, b, c]) pos.push(s * pts[k][0], Math.sin(pts[k][0] * 0.7) * 0.25, pts[k][1]);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  const bone = (x, z, len, a) => part(cyl(0.06, 0.13, len, 5), DEEP, [s * x, 0.16, z], [0, -s * a, PI / 2]);
  return mesh([part(g, "#ffb36b"), bone(1.2, 0.6, 2.7, 0.43), bone(3.4, 0.95, 2.4, -0.18)]);
}

export class GreatDragon {
  constructor() {
    this.group = new THREE.Group();
    this.body = new THREE.Group();
    this.group.add(this.body);
    const spikes = [0, 1, 2, 3].map((i) => part(cone(0.2, 0.5, 4), WARM, [0, 1.62 - Math.abs(i - 1) * 0.14, 0.9 - i * 0.75], [-0.35, 0, 0]));
    this.body.add(
      mesh([
        part(ico(1.3, 2), SKIN, [0, 0.75, 0], [0, 0, 0], [1, 0.82, 1.45]),
        part(ico(1.2, 2), BELLY, [0, 0.52, 0.18], [0, 0, 0], [0.88, 0.7, 1.4]),
        ...spikes,
        ...[-1, 1].flatMap((s) => [part(ico(0.48, 1), DEEP, [s * 1.02, 0.2, 1], [0, 0, 0], [0.8, 0.7, 1.3]), part(ico(0.55, 1), DEEP, [s * 1.02, 0.24, -0.9], [0, 0, 0], [0.85, 0.8, 1.3])]),
      ])
    );
    // Tail and neck are chains, so they can curl.
    const chain = (at, list, tip) => {
      let parent = this.body;
      const out = [];
      list.forEach(([len, r], i) => {
        const g = new THREE.Group();
        g.position.set(...(i ? [0, 0, list[i - 1][0]] : at));
        g.add(mesh([part(ico(r, 1), SKIN, [0, 0, len * 0.5], [0, 0, 0], [1, 1, (len / r) * 0.85])]));
        parent.add(g);
        out.push((parent = g));
      });
      parent.add(tip);
      tip.position.z = list.at(-1)[0];
      return out;
    };
    this.tail = chain([0, 0.6, -1.5], [[1, 0.62], [0.95, 0.46], [0.9, 0.33], [0.8, 0.22]], mesh([part(cone(0.42, 0.8, 4), WARM, [0, 0, 0.35], [PI / 2, 0, 0], [1, 1, 0.45])]));
    this.head = new THREE.Group();
    this.neck = chain([0, 1.1, 1.35], [[0.75, 0.62], [0.7, 0.52]], this.head);
    this.head.add(
      mesh([
        part(ico(0.85, 2), SKIN, [0, 0.12, 0.45], [0, 0, 0], [1.05, 0.9, 1]),
        part(ico(0.56, 2), "#9d85f2", [0, -0.08, 1.15], [0, 0, 0], [1.1, 0.72, 1]),
        ...[-1, 1].flatMap((s) => [
          part(ico(0.06, 1), "#3d2b73", [s * 0.2, 0.18, 1.62]),
          part(cone(0.16, 0.75, 6), BELLY, [s * 0.42, 0.95, 0.05], [-0.5, 0, -s * 0.3]),
          part(cone(0.2, 0.55, 4), DEEP, [s * 0.95, 0.35, 0], [0, 0, -s * 1.1]),
          part(ico(0.13, 1), "#ff9db0", [s * 0.66, -0.08, 0.98]),
        ]),
        part(cone(0.16, 0.42, 4), WARM, [0, 0.95, 0.3], [-0.4, 0, 0]),
      ])
    );
    this.jaw = mesh([part(ico(0.46, 2), "#9d85f2", [0, -0.1, 0.4], [0, 0, 0], [1.05, 0.35, 1.1]), part(ico(0.3, 1), "#ff8fa8", [0, 0.04, 0.42], [0, 0, 0], [1, 0.3, 1.1])]);
    this.jaw.position.set(0, -0.28, 0.7);
    this.head.add(this.jaw);
    const eye = (s) => [part(ico(0.25, 2), "#ffffff", [s * 0.42, 0.38, 1.02]), part(ico(0.16, 2), "#2c1f55", [s * 0.42, 0.4, 1.19]), part(ico(0.055, 1), "#ffffff", [s * 0.37, 0.47, 1.33])];
    const lid = (s) => part(tor(0.17, 0.04, 4, 10, PI), "#3d2b73", [s * 0.42, 0.42, 1.2], [-0.3, 0, PI]);
    this.open = mesh([eye(-1), eye(1)], { cast: false });
    this.shut = mesh([lid(-1), lid(1)], { cast: false });
    this.head.add(this.open, this.shut);
    this.wings = [-1, 1].map((s) => {
      const w = wing(s);
      w.position.set(s * 0.75, 1.35, 0.35);
      this.body.add(w);
      return w;
    });
    this.up = 0; // 0 asleep, 1 awake
    this.yawn = 0;
    this.stir = 0;
    this.flying = false;
  }
  tick(dt, t, turn = 0) {
    const u = this.up;
    const f = this.flying;
    const breath = Math.sin(t * (f ? 2 : 1.3));
    this.body.scale.set(1 + breath * 0.015, 1 + breath * 0.02, 1);
    this.body.position.y = f ? 0 : 0.1 + u * 0.35;
    this.stir = Math.max(0, this.stir - dt * 0.5);
    const wag = Math.sin(t * 9) * this.stir * 0.3;
    // Asleep the neck and tail curl round to the front; awake the head is high.
    this.neck.forEach((n, i) => {
      n.rotation.y = (1 - u) * 0.72 - turn * 0.25;
      n.rotation.x = f ? -0.12 : (1 - u) * (i ? 0.12 : 0.42) - u * 0.6;
    });
    this.head.rotation.set((f ? 0.2 : (1 - u) * -0.5 + u * 1.05) - this.yawn * 0.5, (1 - u) * 0.35 - turn * 0.2, (1 - u) * -0.12 + wag * 0.4);
    this.jaw.rotation.x = this.yawn * 0.75 + (u ? 0.06 : 0);
    this.tail.forEach((n, i) => {
      n.rotation.y = i ? (1 - u) * -0.75 + Math.sin(t * 1.8 - i * 0.8) * (f ? 0.14 : 0.1 * u) + wag + turn * 0.16 : PI - (1 - u) * 0.5;
      n.rotation.x = f ? 0 : i ? -0.05 : 0.12;
    });
    const flap = f ? Math.sin(t * 3.4) * 0.42 + 0.12 : 0;
    this.wings.forEach((w, i) => {
      const s = i ? 1 : -1;
      w.rotation.set(0, f ? 0 : s * (1.25 - u * 0.55), s * (f ? flap : 0.15 + u * 0.35 + breath * 0.02));
      w.scale.setScalar(f ? 1.12 : 0.62 + u * 0.2);
    });
    this.open.visible = u > 0.5 && this.yawn < 0.4 && t % 4.3 > 0.14;
    this.shut.visible = !this.open.visible;
  }
}

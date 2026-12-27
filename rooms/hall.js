// The entrance hall of a room: its three chamber doors, first one on the right.
import * as THREE from "three";
import { Walk } from "./walk.js";
import { lights } from "../js/engine.js";
import { mesh, glowing, part, halo, box, block, cyl, ico, tor, floorTiles, wall, torch, plant, CHAMBER_COLORS } from "../js/kit.js";
import { CHAMBERS } from "../js/config.js";

const PI = Math.PI;

// A round vault door on a hinge. swing(k): 0 shut, 1 open.
export function vaultDoor(color, r = 1.5) {
  const g = new THREE.Group();
  const l = [part(tor(r + 0.18, 0.24, 6, 28), "#5d5088", [0, 0, 0.05])];
  for (let i = 0; i < 12; i++) l.push(part(ico(0.1, 0), "#d9cff2", [Math.cos((i * PI) / 6) * (r + 0.18), Math.sin((i * PI) / 6) * (r + 0.18), 0.28]));
  g.add(mesh(l));
  const inside = glowing([part(new THREE.CircleGeometry(r, 28), "#ffe9a8", [0, 0, -0.12])]);
  inside.visible = false;
  g.add(inside);
  const hinge = new THREE.Group();
  hinge.position.x = -r;
  const d = [part(cyl(r, r, 0.3, 28), color, [r, 0, 0.05], [PI / 2, 0, 0]), part(tor(r * 0.8, 0.07, 5, 28), "#fff1c4", [r, 0, 0.2]), part(tor(r * 0.42, 0.09, 6, 20), "#7a5a2c", [r, 0, 0.34])];
  for (let i = 0; i < 3; i++) d.push(part(cyl(0.06, 0.06, r * 1.05, 6), "#7a5a2c", [r, 0, 0.34], [0, 0, (i * PI) / 3]));
  d.push(part(ico(0.17, 1), "#ffd35c", [r, 0, 0.4]));
  hinge.add(mesh(d));
  g.add(hinge);
  const h = halo("#ffdf8a", r * 4.4, 0.6);
  h.position.z = 0.6;
  h.visible = false;
  g.add(h);
  g.halo = h;
  g.swing = (k) => {
    hinge.rotation.y = -k * 1.9;
    inside.visible = k > 0.02;
    h.visible = k > 0.02;
    h.material.opacity = 0.6 * k;
  };
  return g;
}

export class Hall extends Walk {
  // state(ch) → { open, won }; on: { chamber(ch), locked() }
  constructor({ state, on, golden, from = null }) {
    super({ area: { inside: (x, z) => Math.abs(x) < 5 && z > -2.9 && z < 3.2, blocks: [] }, golden, background: "#1a1430" });
    lights(this.scene, { reach: 9 });
    const s = [...floorTiles(24, 21.6, 1.2, "#8a7455").map((g) => g.translate(0, 0, 6))];
    s.push(...wall(26, 9.6, "#7b6590", 3).map((g) => g.translate(0, 0, -4.2)));
    // Heaps of gold in the corners.
    for (let i = 0; i < 46; i++) {
      const k = i % 2 ? 1 : -1;
      const a = i * 2.4;
      const q = Math.sqrt(i / 46);
      s.push(part(cyl(0.2, 0.2, 0.07, 9), i % 3 ? "#ffc93c" : "#ffe07a", [k * 5.6 + Math.cos(a) * q * 0.75, 0.08 + (1 - q) * 0.8, -2.7 + Math.sin(a) * q * 0.75], [Math.sin(a) * 0.5, 0, Math.cos(a) * 0.5]));
    }
    s.push(part(box(2, 0.05, 6.4), "#8f3f58", [0, 0.04, 0.9]), part(box(1.6, 0.05, 6), "#b0506a", [0, 0.06, 0.9]));
    this.doors = {};
    this.next = null;
    CHAMBERS.forEach((ch, i) => {
      const x = 3.75 - i * 3.75;
      const st = state(ch);
      const d = vaultDoor(st.open ? CHAMBER_COLORS[ch] : "#6f668c", 1.4);
      d.position.set(x, 2, -3.5);
      d.rotation.x = -0.5; // leaning back, so it looks round from above
      d.swing(st.won ? 0.75 : 0);
      this.scene.add(d);
      this.doors[ch] = d;
      for (let k = 0; k <= i; k++) s.push(part(ico(0.17, 0), st.open ? CHAMBER_COLORS[ch] : "#6f668c", [x + (k - i / 2) * 0.45, 4.3, -3.8]));
      if (!this.next && st.open && !st.won) {
        this.next = d;
        d.halo.visible = true;
        d.halo.material.color.set(CHAMBER_COLORS[ch]);
      }
      if (from === ch) this.hero.place(x, -2, 0);
      this.targets.push({
        id: ch,
        pos: new THREE.Vector3(x, 2.2, -3.4),
        size: new THREE.Vector3(3.2, 4, 1.6),
        tap: () => this.walk(x, -2.4, () => ((this.hero.face = PI), st.open ? on.chamber(ch) : on.locked())),
      });
    });
    this.torches = [-1.9, 1.9].map((x) => {
      const t = torch();
      t.position.set(x, 3.4, -4);
      this.scene.add(t);
      return t;
    });
    if (state("twist").won) [-5.4, 5.4].forEach((x) => s.push(...plant().map((g) => g.translate(x, 0, 2.4))));
    this.scene.add(mesh(s, { cast: false }));
    if (!from) this.hero.place(0, 2.4, PI);
    this.pal.place(this.hero.pos.x - 1.1, Math.min(2.8, this.hero.pos.z + 0.8), 0);
  }
  frame() {
    const pts = [];
    for (const x of [-5.6, 5.6]) pts.push(new THREE.Vector3(x, 4.6, -4), new THREE.Vector3(x, 0, 3.2));
    return { points: pts };
  }
  live(dt, t) {
    this.torches.forEach((f) => f.tick(t));
    if (this.next) this.next.halo.material.opacity = 0.4 + Math.sin(t * 2.5) * 0.18;
  }
}

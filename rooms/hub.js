// The round hall: six doors and the great gate. Every solved room wakes part of it.
import * as THREE from "three";
import { Walk } from "./walk.js";
import { Mouse } from "../js/actors.js";
import { lights } from "../js/engine.js";
import { mesh, glowing, part, merge, halo, box, block, cyl, cone, ico, tor, star, floorTiles, wall, torch, plant, crystal, scaleShape } from "../js/kit.js";
import { ROOMS } from "../js/config.js";

const PI = Math.PI;
const R = 8;
const ANGLES = [-35, 35, -71, 71, -108, 108].map((d) => (d * PI) / 180);
export const COLORS = { vault: "#ffc93c", stairs: "#7ab8ff", crystals: "#d58bff", forge: "#ff8a5c", bridge: "#c9f26b", statues: "#e8e2f4" };

// The picture above each door says what is behind it, without words.
export function emblem(id, c) {
  switch (id) {
    case "vault":
      return [part(cyl(0.42, 0.42, 0.14, 14), c, [0, 0, 0], [PI / 2, 0, 0]), part(star(0.24), "#fff3c0", [0, 0, 0.08])];
    case "stairs":
      return [0, 1, 2].map((i) => part(box(0.28, 0.2 + i * 0.22, 0.2), c, [-0.28 + i * 0.28, -0.3 + i * 0.11, 0]));
    case "crystals":
      return crystal(c).map((g) => g.scale(0.8, 0.8, 0.8).translate(0, -0.4, 0));
    case "forge":
      return [part(box(0.5, 0.18, 0.24), c, [0, 0.1, 0]), part(cone(0.12, 0.3, 4), c, [-0.36, 0.12, 0], [0, 0, PI / 2]), part(box(0.2, 0.24, 0.2), c, [0, -0.1, 0]), part(box(0.44, 0.12, 0.24), c, [0, -0.28, 0])];
    case "bridge":
      return [part(ico(0.2, 1), c, [0, -0.05, 0]), part(ico(0.13, 1), "#5b4a7a", [0, 0.2, 0]), part(ico(0.16, 1), "#ffffff", [-0.24, 0.16, 0], [0, 0, 0.6], [1.3, 0.6, 0.4]), part(ico(0.16, 1), "#ffffff", [0.24, 0.16, 0], [0, 0, -0.6], [1.3, 0.6, 0.4])];
    default: // a chess tower
      return [part(cyl(0.17, 0.27, 0.56, 8), c, [0, -0.08, 0]), part(cyl(0.27, 0.22, 0.16, 8), c, [0, 0.26, 0]), ...[-0.16, 0, 0.16].map((x) => part(box(0.1, 0.12, 0.1), c, [x, 0.39, 0.12]))];
  }
}

function door(id, awake) {
  const g = new THREE.Group();
  const stone = awake ? "#a79ac4" : "#7d739c";
  const wood = awake ? "#a5673a" : "#6d5562";
  const l = [part(block(0.55, 3, 0.7), stone, [-1.3, 1.5, 0]), part(block(0.55, 3, 0.7), stone, [1.3, 1.5, 0])];
  for (let i = 0; i < 7; i++) {
    const a = ((i + 0.5) / 7) * PI;
    l.push(part(block(0.66, 0.56, 0.72), stone, [Math.cos(a) * 1.3, 3 + Math.sin(a) * 1.05, 0], [0, 0, a]));
  }
  l.push(part(cyl(1.08, 1.08, 0.2, 16), wood, [0, 2.95, -0.1], [PI / 2, 0, 0], [1, 1, 0.85]));
  for (let i = 0; i < 4; i++) l.push(part(box(0.5, 3, 0.2), i % 2 ? wood : awake ? "#935a31" : "#624c5a", [-0.78 + i * 0.52, 1.5, -0.08]));
  l.push(part(box(2.1, 0.14, 0.26), "#4a4160", [0, 0.8, -0.06]), part(box(2.1, 0.14, 0.26), "#4a4160", [0, 2.3, -0.06]), part(ico(0.11, 1), "#ffd35c", [0.7, 1.5, 0.12]));
  l.push(part(cyl(0.72, 0.72, 0.16, 16), awake ? "#4d3f78" : "#4a4268", [0, 4.35, 0.1], [PI / 2, 0, 0]));
  g.add(mesh(l));
  const e = mesh(emblem(id, awake ? COLORS[id] : "#8d86a8"), { cast: false });
  e.position.set(0, 4.35, 0.3);
  g.add(e);
  g.emblem = e;
  if (awake) {
    const h = halo(COLORS[id], 3.4, 0.45);
    h.position.set(0, 4.3, 0.5);
    g.add(h);
  }
  return g;
}

export class Hub extends Walk {
  // on: { room(id), asleep(), gate() }; done: ids of rooms whose scale is earned
  constructor({ on, done, awake = false, from = null }) {
    const blocks = [{ x: 0, z: 0, r: 1.9 }];
    super({ area: { inside: (x, z) => Math.hypot(x, z) < R - 0.9 && z < 6.4, blocks } });
    this.follows = true;
    lights(this.scene, { reach: 11 });

    const s = [...floorTiles(20, 20, 1.25, "#7a6ca8", (x, z) => Math.hypot(x, z) < R + 0.6)];
    s.push(part(cyl(R + 1.2, R + 0.6, 1.4, 40), "#3a305e", [0, -0.75, 0]));
    for (let i = -8; i <= 8; i++) {
      const a = (i * 15 * PI) / 180;
      const w = merge(wall(2.5, 5.6, i % 2 ? "#6a5c98" : "#64568f", i * 7));
      s.push(w.applyMatrix4(new THREE.Matrix4().makeRotationY(-a).setPosition(Math.sin(a) * (R + 0.75), 0, -Math.cos(a) * (R + 0.75))));
    }
    // The low heart of the hall, with the castle's big crystal.
    s.push(part(cyl(1.5, 1.7, 0.35, 12), "#9a8cc6", [0, 0.18, 0]), part(cyl(1.15, 1.25, 0.3, 12), "#b3a6da", [0, 0.48, 0]));
    // A patch of light for every ring on the floor, like a compass.
    for (let i = 0; i < 16; i++) s.push(part(box(0.18, 0.05, 1), i % 2 ? "#a897da" : "#ffcf87", [Math.sin((i * PI) / 8) * 3.3, 0.03, Math.cos((i * PI) / 8) * 3.3], [0, (i * PI) / 8, 0]));

    this.torches = [];
    this.doors = [];
    ROOMS.forEach((room, i) => {
      const a = ANGLES[i];
      const spot = (r, side = 0) => [Math.sin(a) * r + Math.cos(a) * side, -Math.cos(a) * r + Math.sin(a) * side];
      const d = door(room.id, true);
      const [x, z] = spot(R - (i > 1 ? 0.55 : 0.05));
      d.position.set(x, 0, z);
      d.scale.setScalar(1.25);
      d.rotation.y = -a * 0.5; // turned towards the camera, so the side doors are seen from the front
      this.scene.add(d);
      this.doors.push(d);
      const [fx, fz] = spot(R - 1.5);
      const [tx, tz] = spot(R - (i > 1 ? 0.75 : 0.3));
      this.targets.push({
        id: room.id,
        pos: new THREE.Vector3(tx, 2.7, tz),
        size: new THREE.Vector3(3.4, 5.4, 2.4),
        tap: () =>
          this.walk(fx, fz, () => {
            this.hero.face = Math.atan2(x - fx, z - fz);
            on.room(room.id);
          }),
      });
      const solved = done.includes(room.id);
      for (const side of [-2.3, 2.3]) {
        const f = torch();
        const [px, pz] = spot(R + 0.35, side);
        f.position.set(px, 2.5, pz);
        f.rotation.y = -a;
        f.lit(true);
        this.scene.add(f);
        this.torches.push(f);
        if (solved) {
          const [qx, qz] = spot(R - 0.45, side * 1.05);
          s.push(...plant().map((g) => g.translate(qx, 0, qz)));
          blocks.push({ x: qx, z: qz, r: 0.6 });
        }
      }
      if (solved) {
        // A bright carpet runs from the woken door to the middle.
        for (let k = 0; k < 4; k++) {
          const [cx, cz] = spot(R - 1.4 - k * 0.95);
          s.push(part(box(1.3, 0.05, 0.8), k % 2 ? "#ffb94a" : "#e8744f", [cx, 0.05, cz], [0, -a, 0]));
        }
      }
      if (from === room.id) this.hero.place(fx, fz, -a);
    });
    if (!from) this.hero.place(0.6, 4.2, PI);
    this.pal.place(this.hero.pos.x - 1.2, this.hero.pos.z + 0.6, 0);

    // The gate of the great dragon, with room for six scales.
    const stone = "#8f82b8";
    const g = [part(block(1, 4.6, 1), stone, [-2, 2.3, 0]), part(block(1, 4.6, 1), stone, [2, 2.3, 0]), part(block(5.2, 0.9, 1.1), "#a99cd0", [0, 4.9, 0])];
    // With all six scales it stands open, and warm light comes out.
    const open = done.length === ROOMS.length;
    if (open) {
      for (const k of [-1, 1]) for (let i = 0; i < 3; i++) g.push(part(box(0.12, 4.4, 0.5), i % 2 ? "#54407f" : "#5f4a8e", [k * 1.45, 2.2, 0.2 + i * 0.5]));
      const l = glowing([part(new THREE.PlaneGeometry(3, 4.4), awake ? "#bfe8ff" : "#ffdf9a", [0, 2.2, -R - 0.15])]);
      const h = halo(awake ? "#bfe8ff" : "#ffd98a", 9, 0.6);
      h.position.set(0, 2.6, -R + 0.8);
      this.scene.add(l, h);
    } else for (let i = 0; i < 6; i++) g.push(part(box(0.5, 4.4, 0.3), i % 2 ? "#54407f" : "#5f4a8e", [-1.25 + i * 0.5, 2.2, -0.1]));
    g.push(part(tor(0.85, 0.09, 6, 24), "#ffc96b", [0, 2.5, 0.1]), part(cone(0.25, 0.8, 5), stone, [-1.9, 5.7, 0], [0, 0, 0.25]), part(cone(0.25, 0.8, 5), stone, [1.9, 5.7, 0], [0, 0, -0.25]));
    s.push(...g.map((k) => k.translate(0, 0, -R - 0.1)));
    ROOMS.forEach((room, i) => {
      const lit = done.includes(room.id);
      const a = PI / 2 - (i * PI) / 3;
      const m = lit ? glowing([part(scaleShape(), COLORS[room.id])]) : mesh([part(scaleShape(), "#3a2c5e")], { cast: false });
      m.scale.setScalar(0.62);
      m.position.set(Math.cos(a) * 0.85, 2.5 + Math.sin(a) * 0.85, -R + 0.12);
      this.scene.add(m);
      if (lit) {
        const h = halo(COLORS[room.id], 1.6, 0.6);
        h.position.copy(m.position).setZ(-R + 0.4);
        this.scene.add(h);
      }
    });
    this.targets.push({ id: "gate", pos: new THREE.Vector3(0, 2.4, -R + 0.2), size: new THREE.Vector3(3.6, 4.8, 1.6), tap: () => this.walk(0, -R + 1.6, () => ((this.hero.face = PI), on.gate())) });
    this.scene.add(mesh(s, { cast: false }));

    const count = done.length;
    this.heart = (count ? glowing : mesh)([crystal(count ? "#ffe3a0" : "#8a7cc0")]);
    this.heart.position.y = 0.6;
    this.heart.scale.setScalar(1.5);
    this.scene.add(this.heart);
    this.glowHeart = halo("#ffd98a", 3 + count, count ? 0.6 : 0.12);
    this.glowHeart.position.y = 1.4;
    this.scene.add(this.glowHeart);

    this.friends = done.map((id, i) => {
      const m = new Mouse(COLORS[id]);
      m.place(-3 + i, 3);
      this.scene.add(m.group);
      return m;
    });
    // Always on the open ring, so a straight walk never crosses the middle.
    this.spots = [[-4, 4], [-5, 2.4], [-5.4, 0.4], [-4.6, -2]].map(([x, z]) => ({ x, z }));
  }
  frame() {
    const p = this.hero.pos;
    // All six doors are always in the picture, down to the feet of the nearest ones.
    const z = Math.max(p.z + 1.6, 4);
    const v = (x, y, z) => new THREE.Vector3(x, y, z);
    return { points: [v(-4, 5, -R + 1), v(4, 5, -R + 1), v(-R - 0.6, 3, 1.5), v(R + 0.6, 3, 1.5), v(-5, 0, z), v(5, 0, z)] };
  }
  live(dt, t) {
    this.torches.forEach((f) => f.tick(t));
    this.doors.forEach((d, i) => (d.emblem.rotation.y = Math.sin(t * 1.4 + i) * 0.5));
    this.heart.rotation.y = t * 0.2;
    let at = 0;
    for (const f of this.friends) f.tick(dt, t, this.spots.slice(at % 2));
  }
}

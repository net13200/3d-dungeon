// The round hall: six doors and the great gate. Every solved room wakes part of it.
import * as THREE from "three";
import { Walk } from "./walk.js";
import { Mouse } from "../js/actors.js";
import { lights } from "../js/engine.js";
import { KIND } from "../js/surface.js";
import { hash, motes, mesh, glow, glowing, part, merge, halo, box, block, cyl, cone, ico, tor, star, floorTiles, wall, torch, plant, crystal, scaleShape } from "../js/kit.js";
import { lump, rock, tree, fir, grass, flowers, wander, ivy, tower } from "../js/grow.js";
import { seeded, noise } from "../js/noise.js";
import { ROOMS } from "../js/config.js";
import { FLOOR } from "../js/floors.js";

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

/* The castle garden at night, all round the hall: a dark hill, steps and a path
 * from the open side, trees, lanterns, and the castle's roofs behind. It fades
 * into the background, so nothing ends at an edge. */
function garden() {
  const Y = -1.35;
  const l = [];
  const night = new THREE.Color("#1b1533");
  const ring = part(new THREE.RingGeometry(0.1, 48, 56, 22).rotateX(-PI / 2), "#ffffff", [0, Y, 0], [0, 0, 0], 1, FLOOR.garden);
  const [p, c, k] = [ring.attributes.position, ring.attributes.color, new THREE.Color()];
  const fade = (x, z) => Math.min(1, Math.max(0, (Math.hypot(x, z * 0.8) - 13) / 20));
  for (let i = 0; i < p.count; i++) {
    const [x, z] = [p.getX(i), p.getZ(i)];
    p.setY(i, Y + Math.max(0, Math.hypot(x, z) - 14) * 0.015 * (Math.sin(x * 0.31) + Math.cos(z * 0.27)));
    k.set("#2f6a5c").lerp(new THREE.Color("#3f7a54"), hash(Math.round(x), Math.round(z))).lerp(night, fade(x, z)).toArray(c.array, i * 3);
  }
  l.push(ring);
  const dark = (list, x, z) =>
    list.map((q) => {
      const a = q.attributes.color;
      const f = fade(x, z);
      for (let i = 0; i < a.count; i++) k.fromBufferAttribute(a, i).multiplyScalar(0.85).lerp(night, f).toArray(a.array, i * 3);
      return q.translate(x, Y, z);
    });
  // Broad steps and a winding path of flat stones.
  for (let i = 0; i < 4; i++) l.push(part(block(6.4 + i * 0.7, 0.36, 1.1, 0.08), ["#8a7cb8", "#7c6eaa"][i % 2], [0, -0.22 - i * 0.32, R + 0.9 + i * 0.75], [0, 0, 0], 1, KIND.stone));
  for (let i = 0; i < 26; i++) {
    const [x, z] = [Math.sin(i * 0.26) * 2.4 + (i % 2 ? 0.95 : -0.75) + (hash(i, 6) - 0.5) * 0.4, R + 4.3 + i * 0.75];
    l.push(...dark([lump(0.85 + hash(i, 4) * 0.35, "#8f86b0", { seed: i, squash: 0.16, rough: 0.3, fine: 1.1, detail: 1, cut: true, foot: 0.7, deep: 0.1, kind: KIND.stone })], x, z));
  }
  // Trees, bushes, grass and flowers, never in front of a door.
  const open = (x, z) => !(z > 7 && Math.abs(x) < 5.4) && !(z < -7 && Math.abs(x) < 13 && z > -19);
  for (let i = 0; i < 74; i++) {
    const a = hash(i, 11) * PI * 2;
    const r = 11.6 + hash(i, 12) * 17;
    const [x, z] = [Math.sin(a) * r, Math.cos(a) * r];
    if (!open(x, z)) continue;
    const size = 0.75 + hash(i, 13) * 0.6;
    l.push(...dark([part(new THREE.CircleGeometry(1.25 * size, 12), "#265850", [0.25, 0.09, 0.1], [-PI / 2, 0, 0])], x, z));
    const kind = hash(i, 14);
    const near = r < 19;
    if (kind < 0.45) l.push(...dark(tree(["#4f9a68", "#5aa570", "#c987b0"][i % 7 === 0 ? 2 : i % 2], i, { near, sort: i % 7 && i % 4 === 1 ? "birch" : i % 9 === 4 ? "poplar" : "oak" }).map((q) => q.scale(size, size, size)), x, z));
    else if (kind < 0.62) l.push(...dark([fir("#3f8f68", i).scale(size, size, size)], x, z));
    else {
      l.push(...dark([[0, 0.4, 0, 0.72], [0.62, 0.3, 0.2, 0.5], [-0.55, 0.32, 0.1, 0.55]].map(([bx, by, bz, br], j) => lump(br, "#4d9466", { seed: i * 3 + j, at: [bx, by, bz], detail: near ? 2 : 1, rough: 0.22, fine: 2.4, foot: 0.45 })), x, z));
      l.push(...dark([flowers([0, 1, 2, 3, 4].map((j) => [Math.cos(j * 2.1) * 0.6, 0.45, 0.2 + Math.sin(j * 2.1) * 0.4, 1.1, ["#ffb3d0", "#ffe08a", "#cdb8ff"][i % 3]]), i)], x, z));
    }
  }
  const q = seeded(21);
  const tufts = [];
  const blooms = [];
  for (let i = 0; i < 900; i++) {
    const [a, r] = [q(0, PI * 2), q(10.2, 24)];
    const [x, z] = [Math.sin(a) * r, Math.cos(a) * r];
    if (!(open(x, z) || (z > 9 && Math.abs(x) > 4)) || noise(x * 0.3, 1, z * 0.3) < 0.5) continue;
    if (i % 5) tufts.push([x, Y, z, q(0.8, 1.35)]);
    else blooms.push([x, Y, z, q(1, 1.4), ["#ffb3d0", "#ffe08a", "#cdb8ff", "#ffffff"][Math.floor(noise(x * 0.2, 7, z * 0.2) * 4)]]);
  }
  const shaded = (g) => {
    const [at, c] = [g.attributes.position, g.attributes.color];
    for (let i = 0; i < at.count; i++) k.fromBufferAttribute(c, i).multiplyScalar(1.05).lerp(night, fade(at.getX(i), at.getZ(i))).toArray(c.array, i * 3);
    return g;
  };
  l.push(shaded(grass(tufts, ["#4f9a68", "#63ad6c", "#3f8a60"], 5, 5)), shaded(flowers(blooms, 6)));
  for (let i = 0; i < 26; i++) {
    const [a, r] = [q(0, PI * 2), q(10.4, 22)];
    const [x, z] = [Math.sin(a) * r, Math.cos(a) * r];
    if (open(x, z)) l.push(...dark([rock(q(0.3, 0.75), "#8f86b0", i, [0, 0.1, 0])], x, z));
  }
  // The castle behind the hall: walls, towers, and light in the windows.
  const shine = [];
  const keep = (x, z, r, h, roof, look = [0], flag = null) => {
    const from = shine.length;
    l.push(tower(r, h, { roof, look, flag, panes: shine }).translate(x, Y, z));
    shine.slice(from).forEach((g) => g.translate(x, Y, z));
  };
  l.push(part(block(21, 5.6, 3, 0.12), "#5f5290", [0, Y + 2.8, -13.6], [0, 0, 0], 1, KIND.stone), part(block(21.2, 0.4, 3.3, 0.08), "#7a6cab", [0, Y + 5.3, -13.6], [0, 0, 0], 1, KIND.stone));
  for (let i = -8; i <= 8; i++) l.push(part(box(0.7, 0.7, 0.7), "#7a6cab", [i * 1.2, Y + 5.9, -12.4], [0, 0, 0], 1, KIND.stone));
  keep(-10.6, -12.4, 1.7, 7.4, "#b0506a", [-0.3, 0.6], "#ffc93c");
  keep(10.6, -12.4, 1.7, 7.4, "#4f6fc0", [-0.6, 0.3], "#ffc93c");
  keep(-4.6, -16.6, 1.9, 8.8, "#4f6fc0", [-0.35, 0.35]);
  keep(4.6, -16.6, 1.9, 8.8, "#b0506a", [-0.35, 0.35]);
  keep(0, -19, 2.4, 10.4, "#8a5fd0", [-0.45, 0, 0.45], "#ff9ab8");
  // Merlons along the hall's own wall.
  for (let i = -16; i <= 16; i++) {
    const a = (i * 7.5 * PI) / 180;
    if (Math.abs(i) < 3) continue;
    l.push(part(box(0.62, 0.6, 0.62), "#8577b4", [Math.sin(a) * (R + 0.8), 5.85, -Math.cos(a) * (R + 0.8)], [0, -a, 0], 1, KIND.stone));
  }
  // Ivy hangs over the wall between the doors, and up the outside.
  for (const [deg, seed] of [[-17, 1], [17, 2], [-53, 3], [53, 4], [-89, 5], [89, 6]]) {
    const a = (deg * PI) / 180;
    const lines = wander([[-0.7, 5.7, -1.5, 3.6], [0.1, 5.8, -1.7, 2.6], [0.8, 5.7, -1.4, 3.2]], { seed, bend: 0.4, ok: (x, y) => Math.abs(x) < 1.25 && y > 1.2 && y < 6 });
    l.push(ivy(lines, { seed, size: 0.27, blossom: deg % 2 ? "#ffb3d0" : null }).translate(0, 0, 0.18).applyMatrix4(new THREE.Matrix4().makeRotationY(-a).setPosition(Math.sin(a) * (R + 0.75), 0, -Math.cos(a) * (R + 0.75))));
  }
  return { land: merge(l), shine: glowing(shine).geometry };
}
let grown = null; // grown once, then kept: he comes back here often

export class Hub extends Walk {
  // on: { room(id), asleep(), gate() }; done: ids of rooms whose scale is earned
  constructor({ on, done, awake = false, from = null }) {
    const blocks = [{ x: 0, z: 0, r: 1.9 }];
    super({ area: { inside: (x, z) => Math.hypot(x, z) < R - 0.9 && z < 6.4, blocks } });
    this.follows = true;
    lights(this.scene, { reach: 11 });

    const s = [...floorTiles(20, 20, 1.25, "#7a6ca8", (x, z) => Math.hypot(x, z) < R + 0.6)];
    s.push(part(cyl(R + 1.2, R + 1.5, 1.4, 40), "#5a4c84", [0, -0.75, 0], [0, 0, 0], 1, KIND.stone));
    for (let i = -8; i <= 8; i++) {
      const a = (i * 15 * PI) / 180;
      const w = merge(wall(2.5, 5.6, i % 2 ? "#6a5c98" : "#64568f", i * 7));
      s.push(w.applyMatrix4(new THREE.Matrix4().makeRotationY(-a).setPosition(Math.sin(a) * (R + 0.75), 0, -Math.cos(a) * (R + 0.75))));
    }
    grown ||= garden();
    this.scene.add(mesh(grown.land, { cast: false }), new THREE.Mesh(grown.shine, glow));
    // The low heart of the hall, with the castle's big crystal.
    s.push(part(cyl(1.5, 1.7, 0.35, 12), "#9a8cc6", [0, 0.18, 0]), part(cyl(1.15, 1.25, 0.3, 12), "#b3a6da", [0, 0.48, 0]));
    // A patch of light for every ring on the floor, like a compass.
    for (let i = 0; i < 16; i++) s.push(part(box(0.18, 0.05, 1), i % 2 ? "#a897da" : "#ffcf87", [Math.sin((i * PI) / 8) * 3.3, 0.03, Math.cos((i * PI) / 8) * 3.3], [0, (i * PI) / 8, 0]));

    // Lanterns by the steps, and lit windows in the towers.
    const bright = [];
    for (const x of [-4.5, 4.5]) for (const z of [R + 2.2, R + 8]) {
      s.push(part(cyl(0.08, 0.12, 2, 8), "#4a4160", [x, -0.35, z]), part(cone(0.3, 0.3, 8), "#4a4160", [x, 1.12, z]));
      bright.push(part(ico(0.2), "#ffdf9a", [x, 0.8, z]));
      const h = halo("#ffb860", 4.2, 0.5);
      h.position.set(x, 0.8, z + 0.3);
      this.scene.add(h);
    }
    this.scene.add(glowing(bright));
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
    this.glowHeart = halo("#ffd98a", 3 + count * 0.5, count ? 0.35 : 0.12);
    this.glowHeart.position.y = 1.4;
    this.scene.add(this.glowHeart);

    this.flies = motes(46, [0, -0.6, 2, 34, 2.6, 34], "#d8f26b", 0.42);
    this.scene.add(this.flies);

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
    this.flies.tick(t);
    this.heart.rotation.y = t * 0.2;
    let at = 0;
    for (const f of this.friends) f.tick(dt, t, this.spots.slice(at % 2));
  }
}

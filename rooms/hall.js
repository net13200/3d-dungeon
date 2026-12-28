// The entrance hall of a room: three doors, and a sign that tells which one opens.
import * as THREE from "three";
import { Walk } from "./walk.js";
import { lights, landscape, tween, ease } from "../js/engine.js";
import { dressing, moonlight, motes, rug, THEMES, crystal, cone, mesh, glowing, part, halo, block, cyl, ico, tor, floorTiles, wall, torch, plant, star, sign, plate, FONT, CHAMBER_COLORS } from "../js/kit.js";
import { growth } from "./growth.js";
import { CHAMBERS } from "../js/config.js";

const PI = Math.PI;

const DOOR_COLORS = { red: "#e0382f", blue: "#2f78e8", green: "#2f9e4f", yellow: "#ffd02e", purple: "#a04fe0" };

// The picture on a door, about r in size.
function picture(name, r) {
  const cream = "#fffbe8";
  const cut = (draw) => {
    const s = new THREE.Shape();
    draw(s);
    return [part(new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: false, curveSegments: 8 }), cream, [0, 0, 0], [0, 0, 0], r)];
  };
  if (name === "star") return [part(star(r * 1.05, 0.45, 0.1), cream)];
  if (name === "moon") return cut((s) => s.absarc(0, 0, 0.95, PI * 0.3, PI * 1.7, false).absarc(0.42, 0, 0.78, PI * 1.62, PI * 0.38, true));
  if (name === "heart") return cut((s) => s.moveTo(0, -0.9).bezierCurveTo(-1.5, 0.15, -0.85, 1.15, 0, 0.45).bezierCurveTo(0.85, 1.15, 1.5, 0.15, 0, -0.9));
  if (name === "crown") return cut((s) => s.moveTo(-0.8, -0.65).lineTo(0.8, -0.65).lineTo(0.95, 0.6).lineTo(0.45, 0.05).lineTo(0, 0.85).lineTo(-0.45, 0.05).lineTo(-0.95, 0.6).closePath());
  return [...cut((s) => s.moveTo(-0.95, 0).quadraticCurveTo(-0.3, 0.8, 0.45, 0.1).lineTo(0.98, 0.55).lineTo(0.98, -0.55).lineTo(0.45, -0.1).quadraticCurveTo(-0.3, -0.8, -0.95, 0)), part(ico(0.1 * r, 1), "#3a2e5c", [-0.55 * r, 0.14 * r, 0.12])];
}

const CORNERS = {
  vault: (k) =>
    Array.from({ length: 23 }, (_, j) => {
      const i = j * 2 + (k > 0 ? 1 : 0);
      const a = i * 2.4;
      const q = Math.sqrt(i / 46);
      return part(cyl(0.2, 0.2, 0.07, 9), i % 3 ? "#ffc93c" : "#ffe07a", [Math.cos(a) * q * 0.75, 0.08 + (1 - q) * 0.8, Math.sin(a) * q * 0.75], [Math.sin(a) * 0.5, 0, Math.cos(a) * 0.5]);
    }),
  stairs: (k) => [0, 1, 2].map((i) => part(block(0.6, 0.45 * (i + 1), 0.9, 0.05), ["#a9c8ff", "#7ab8ff", "#5f93e6"][i], [k * (i - 1) * -0.62, 0.225 * (i + 1), 0])),
  crystals: (k) => ["#d58bff", "#ff9bd0", "#7ab8ff"].flatMap((c, i) => crystal(c).map((g) => g.scale(1.3 - i * 0.3, 1.3 - i * 0.3, 1.3 - i * 0.3).translate((i - 1) * 0.6 * k, 0, (i % 2) * 0.5))),
  forge: () => [...[0, 1, 2].map((i) => part(block(0.8, 0.3, 0.4, 0.05), i === 2 ? "#ffb04a" : "#c98a5c", [i === 2 ? 0 : (i - 0.5) * 0.9, i === 2 ? 0.45 : 0.15, 0])), part(ico(0.16, 1), "#ff7a3c", [0.5, 0.15, 0.6])],
  bridge: (k) => [[0, 0, 0.9], [0.6, 0.4, 0.6], [-0.55, 0.3, 0.5]].flatMap(([x, z, h]) => [part(cyl(0.1, 0.14, h, 6), "#fff3d0", [x * k, h / 2, z]), part(ico(0.36, 1), "#ff8fa8", [x * k, h, z], [0, 0, 0], [1, 0.6, 1])]),
  statues: (k) => [[0, 0, "#fffaf0"], [k * -0.7, 0.5, "#8a6fd0"]].flatMap(([x, z, c]) => [part(cyl(0.3, 0.38, 0.18, 12), c, [x, 0.09, z]), part(cone(0.26, 0.7, 10), c, [x, 0.45, z]), part(ico(0.24, 2), c, [x, 0.92, z])]),
};
const corner = (id, k) => CORNERS[id](k);

// A round vault door on a hinge. swing(k): 0 shut, 1 open.
export function vaultDoor(color, r = 1.5, pic = null) {
  const g = new THREE.Group();
  const l = [part(tor(r + 0.18, 0.24, 6, 28), "#5d5088", [0, 0, 0.05])];
  for (let i = 0; i < 12; i++) l.push(part(ico(0.1, 0), "#d9cff2", [Math.cos((i * PI) / 6) * (r + 0.18), Math.sin((i * PI) / 6) * (r + 0.18), 0.28]));
  g.add(mesh(l));
  const inside = glowing([part(new THREE.CircleGeometry(r, 28), "#ffe9a8", [0, 0, -0.12])]);
  inside.visible = false;
  g.add(inside);
  const hinge = new THREE.Group();
  hinge.position.x = -r;
  const d = [part(cyl(r, r, 0.3, 28), color, [r, 0, 0.05], [PI / 2, 0, 0]), part(tor(r * 0.86, 0.07, 5, 28), "#fff1c4", [r, 0, 0.2])];
  if (pic) d.push(...picture(pic, r * 0.62).map((q) => q.translate(r, 0, 0.26)));
  else {
    d.push(part(tor(r * 0.42, 0.09, 6, 20), "#7a5a2c", [r, 0, 0.34]));
    for (let i = 0; i < 3; i++) d.push(part(cyl(0.06, 0.06, r * 1.05, 6), "#7a5a2c", [r, 0, 0.34], [0, 0, (i * PI) / 3]));
    d.push(part(ico(0.17, 1), "#ffd35c", [r, 0, 0.4]));
  }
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
  /* won(ch) → finished before. free: the parent opened every chamber, so the doors
   * are the three chambers and there is no sign. on: { chamber(ch), door(i) } */
  constructor({ id = "vault", won, free, on }) {
    const theme = THEMES[id];
    super({ area: { inside: (x, z) => Math.abs(x) < 5 && z > -2.9 && z < 3.2, blocks: [] }, background: theme.bg });
    this.free = free;
    lights(this.scene, { reach: 9 });
    const s = [...floorTiles(50.4, 21.6, 1.2, theme.floor, () => true, (x, z) => Math.min(1, 0.6 + Math.max(0, z + 10.2) * 0.16) * (1 - 0.4 * Math.min(1, Math.max(0, (Math.abs(x) - 5) / 9)))).map((g) => g.translate(0, 0, 6))];
    s.push(...wall(50, 20, theme.wall, 3).map((g) => g.translate(0, 0, -4.2)));
    // Something from the room itself lies in the corners.
    for (const k of [-1, 1]) s.push(...corner(id, k).map((g) => g.translate(k * 5.6, 0, -2.7)));
    const carpet = rug(2.6, 6.4, theme.rug);
    carpet.position.set(0, 0.05, 0.9);
    this.scene.add(carpet);
    // Portrait shows only the middle; the pillars and windows stand beside it.
    const { stones, panes, beams } = dressing(theme.wall, -4.2, { pillars: [6.3], windows: [9.4] });
    const { parts, shine } = growth(id, { w: 24, back: -4.2 });
    s.push(...stones, ...parts);
    if (shine) this.scene.add(shine);
    this.scene.add(glowing(panes), moonlight(beams, -4.2));
    this.motes = motes(26, [0, 0.8, 0, 14, 4, 7], "#ffe2a8", 0.18);
    this.scene.add(this.motes);
    // One gem for every chamber he has finished. They say nothing about the doors.
    CHAMBERS.forEach((ch, i) => s.push(part(ico(0.24, 0), won(ch) ? CHAMBER_COLORS[ch] : "#574b78", [0.7 - i * 0.7, 4.75, -3.8])));
    if (won("twist")) [-5.4, 5.4].forEach((x) => s.push(...plant().map((g) => g.translate(x, 0, 2.4))));
    this.torches = [-1.9, 1.9].map((x) => {
      const t = torch();
      t.position.set(x, 3.4, -4);
      this.scene.add(t);
      return t;
    });
    this.scene.add(mesh(s, { cast: false }));
    this.board = sign(9.6, 3.9, 960, () => {}, { transparent: true });
    this.board.rotation.x = -0.5;
    this.board.visible = !free;
    this.scene.add(this.board);
    this.ring = glowing([part(tor(1.75, 0.09, 6, 36), "#fff0a0")]);
    this.ring.rotation.x = -0.5;
    this.ring.visible = false;
    this.scene.add(this.ring);
    [0, 1, 2].forEach((i) => {
      const x = this.x(i);
      this.targets.push({
        id: "door" + i,
        pos: new THREE.Vector3(x, 2.2, -3.4),
        size: new THREE.Vector3(3.2, 4, 1.6),
        tap: () => this.walk(x, -2.4, () => ((this.hero.face = PI), free ? on.chamber(CHAMBERS[i]) : on.door(i))),
      });
    });
    this.doors = [];
    if (free) this.hang(CHAMBERS.map((ch) => vaultDoor(CHAMBER_COLORS[ch], 1.4)));
    this.hero.place(0, 2.4, PI);
    this.pal.place(-1.1, 2.8, 0);
  }
  x(i) {
    return 3.75 - i * 3.75;
  }
  hang(doors) {
    for (const d of this.doors) {
      this.scene.remove(d);
      d.traverse((o) => !o.isSprite && o.geometry?.dispose());
    }
    this.doors = doors;
    doors.forEach((d, i) => {
      d.position.set(this.x(i), 2, -3.5);
      d.rotation.x = -0.5; // leaning back, so it looks round from above
      d.swing(0);
      this.scene.add(d);
    });
  }
  // Puts up a riddle from puzzles/sign.js.
  riddle(p) {
    this.ring.visible = false;
    this.hang(p.doors.map((d) => vaultDoor(DOOR_COLORS[d.color], 1.4, d.pic)));
    this.board.redraw((c, w, h) => {
      plate(c, w, h, "#fff3d6", "#a8703c", 0.1);
      c.direction = "rtl";
      c.textAlign = "center";
      c.textBaseline = "middle";
      let size = h * 0.235;
      const font = (k) => (c.font = `800 ${Math.round(k)}px ${FONT}`);
      font(size);
      size *= Math.min(1, (w * 0.88) / Math.max(...p.lines.map((l) => c.measureText(l).width)));
      p.lines.forEach((l, i) => {
        font(i ? size : Math.min(size, h * 0.17));
        c.fillStyle = i ? "#3a2e5c" : "#a0522d";
        c.fillText(l, w / 2, h * (0.21 + i * 0.29));
      });
      c.direction = "ltr";
    });
  }
  open(i) {
    return tween(0.9, (k) => this.doors[i].swing(ease(k) * 0.85), this);
  }
  // The wrong door only opens a crack, sneezes and shuts.
  refuse(i) {
    return tween(1, (k) => this.doors[i].swing(Math.sin(k * PI) * 0.12), this);
  }
  show(i) {
    this.ring.position.set(this.x(i), 2, -3.05);
    this.ring.visible = true;
  }
  layout() {
    if (landscape()) this.board.position.set(-11.4, 2.6, -2.6);
    else this.board.position.set(0, 8.5, -2.9);
  }
  frame() {
    const v = (x, y, z) => new THREE.Vector3(x, y, z);
    const p = [v(-5.6, 4.6, -4), v(5.6, 4.6, -4), v(-5.4, 0, 3.2), v(5.4, 0, 3.2)];
    if (!this.free) p.push(...(landscape() ? [v(-16.3, 4.4, -3.4), v(-16.3, 0.8, -2)] : [v(-4.9, 10.3, -3.8), v(4.9, 10.3, -3.8)]));
    return { points: p };
  }
  live(dt, t) {
    this.torches.forEach((f) => f.tick(t));
    this.motes.tick(t);
    if (this.ring.visible) this.ring.scale.setScalar(1 + Math.sin(t * 4) * 0.04);
  }
}

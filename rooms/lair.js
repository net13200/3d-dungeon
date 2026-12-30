/* Behind the great gate: the sleeping dragon and six bells, one for each room.
 * A bell rings when one short puzzle of its room is solved. */
import * as THREE from "three";
import { Walk } from "./walk.js";
import { emblem, COLORS } from "./hub.js";
import { GreatDragon } from "../js/dragon.js";
import { lights, tween, ease, landscape } from "../js/engine.js";
import { dressing, moonlight, motes, mesh, glowing, part, halo, cyl, ico, floorTiles, wall, torch } from "../js/kit.js";
import { growth, hoard } from "./growth.js";
import { rock } from "../js/grow.js";
import { ROOMS } from "../js/config.js";
import { sfx } from "../js/audio.js";

const PI = Math.PI;
const TALL = [[3.6, -0.6], [-3.6, -0.6], [3.9, 2.1], [-3.9, 2.1], [1.7, 4.2], [-1.7, 4.2]];
const WIDE = [[5.4, -1.6], [-5.4, -1.6], [5.1, 1.1], [-5.1, 1.1], [1.9, 1.5], [-1.9, 1.5]];

export class Lair extends Walk {
  // on: { bell(id), dragon() }; rung: ids of the bells that rang; from: the bell he comes back to
  constructor({ on, rung, awake, from = null }) {
    const blocks = [...TALL.map(([x, z]) => ({ x, z, r: 0.75 })), { x: 0, z: -3.8, r: 2.6 }];
    super({ area: { inside: (x, z) => Math.abs(x) < 6.6 && z > -1.6 && z < 6.6, blocks }, background: "#1c1436" });
    lights(this.scene, { reach: 11, at: [0, 0, 0] });
    this.moon = [0, 6.6, -7.8, 1];
    this.litArea = [0, 0.5, 7, 7];
    const s = [...floorTiles(36, 26, 1.35, "#75659e", () => true, (x, z) => (1 - 0.45 * Math.min(1, Math.max(0, (Math.abs(x) - 5.5) / 9))) * Math.min(1, 0.6 + Math.max(0, z + 9.4) * 0.14)).map((g) => g.translate(0, 0, 1)), ...wall(36, 11.2, "#64538f", 9).map((g) => g.translate(0, 0, -8.4))];
    s.push(part(cyl(4.3, 4.6, 0.3, 28), "#8b7cba", [0, 0.1, -3.8], [0, 0, 0], [1, 1, 0.72]), part(cyl(3.9, 4.1, 0.2, 28), "#b0506a", [0, 0.24, -3.8], [0, 0, 0], [1, 1, 0.72]));
    // Moonlight, ivy and gold on the wall; stones round his bed, and his hoard behind it.
    const { stones, panes, beams } = dressing("#64538f", -8.4, { pillars: [6, 12.4], windows: [0, 9.2] });
    s.push(...stones, ...growth("lair", { w: 26, back: -8.4 }).parts);
    this.scene.add(glowing(panes), moonlight(beams, -8.4, 4));
    for (let i = 0; i < 30; i++) {
      const a = (i / 30) * PI * 2;
      if (Math.cos(a) > 0.35) continue; // open towards the child
      const r = 0.42 + ((i * 7) % 5) * 0.09;
      s.push(rock(r, ["#8b7cba", "#7a6cab", "#9a8cc6"][i % 3], i, [Math.sin(a) * 4.75, r * 0.3, -3.8 + Math.cos(a) * 3.45]));
    }
    s.push(...hoard([[-5.2, -5.2, 1.5, 1.1], [5.2, -5.3, 1.6, 1.25], [-3.6, -7.2, 1.3, 1.2], [3.5, -7.2, 1.4, 1.35], [-7.6, -3.4, 1.2, 0.7], [7.7, -3.2, 1.2, 0.75]]));
    this.bells = ROOMS.map((room, i) => {
      const lit = rung.includes(room.id);
      const stand = mesh([part(cyl(0.55, 0.72, 0.9, 10), "#9a8cc6", [0, 0.45, 0]), part(cyl(0.66, 0.6, 0.14, 10), "#b9abe0", [0, 0.96, 0])]);
      const g = new THREE.Group();
      g.position.y = 1.05;
      stand.add(g);
      const c = lit ? COLORS[room.id] : "#8d86a8";
      g.add(mesh([part(cyl(0.12, 0.42, 0.62, 12), c, [0, 0.42, 0]), part(cyl(0.42, 0.52, 0.14, 12), c, [0, 0.08, 0]), part(ico(0.13, 1), "#ffe07a", [0, 0.8, 0])]));
      const e = mesh(emblem(room.id, lit ? COLORS[room.id] : "#d8d0ee"), { cast: false });
      e.position.y = 1.5;
      e.rotation.x = -0.5;
      g.add(e);
      g.emblem = e;
      if (lit) {
        const h = halo(COLORS[room.id], 2.8, 0.6);
        h.position.y = 0.8;
        g.add(h);
      }
      this.scene.add(stand);
      g.stand = stand;
      if (!lit) {
        const tap = () => {
          const { x, z } = stand.position;
          this.walk(x * 0.62, z + (Math.abs(x) < 2 ? 1.2 : 0.9), () => ((this.hero.face = Math.atan2(x * 0.38, -0.9)), on.bell(room.id)));
        };
        this.targets.push({ id: "bell-" + room.id, bell: i, pos: new THREE.Vector3(), size: new THREE.Vector3(1.9, 2.6, 1.9), tap });
      }
      return g;
    });
    this.scene.add(mesh(s, { cast: false }));
    this.torches = [-3.4, 3.4].map((x) => {
      const t = torch();
      t.position.set(x, 3.8, -8.2);
      this.scene.add(t);
      return t;
    });
    this.motes = motes(34, [0, 0.8, -2, 16, 5, 12], "#ffe2a8", 0.2);
    this.scene.add(this.motes);
    this.dragon = new GreatDragon();
    this.dragon.group.position.set(-0.5, 0.32, -4.7);
    this.dragon.group.scale.setScalar(1.12);
    this.dragon.up = awake ? 1 : 0;
    this.scene.add(this.dragon.group);
    this.targets.push({ id: "dragon", pos: new THREE.Vector3(0, 1.6, -3.4), size: new THREE.Vector3(5, 3.4, 4.4), tap: () => this.walk(0, -1, () => ((this.hero.face = PI), on.dragon())) });
    this.blocks = blocks;
    this.layout();
    const at = from ? this.spots[ROOMS.findIndex((r) => r.id === from)] : null;
    this.hero.place(at ? at[0] * 0.62 : 0, at ? at[1] + 1 : landscape() ? 3.2 : 5.6, PI);
    this.pal.place(this.hero.pos.x - 0.9, this.hero.pos.z + 0.6, PI);
  }
  // Upright the bells stand down the room, lying down they stand beside the dragon.
  layout() {
    this.spots = landscape() ? WIDE : TALL;
    this.spots.forEach(([x, z], i) => {
      this.bells[i].stand.position.set(x, 0, z);
      Object.assign(this.blocks[i], { x, z });
    });
    this.targets.forEach((t) => t.bell !== undefined && t.pos.set(this.spots[t.bell][0], 1.4, this.spots[t.bell][1]));
  }
  ring(id) {
    sfx.bell();
    this.dragon.stir = 1;
    const g = this.bells[ROOMS.findIndex((r) => r.id === id)];
    return tween(1.6, (k) => (g.rotation.z = Math.sin(k * PI * 6) * 0.3 * (1 - k)), this);
  }
  async wake() {
    sfx.yawn();
    await tween(2.4, (k) => (this.dragon.up = ease(k)), this);
    sfx.yawn();
    await tween(2.2, (k) => (this.dragon.yawn = Math.sin(k * PI)), this);
    this.hero.play();
    this.pal.play("happy");
  }
  frame() {
    const v = (x, y, z) => new THREE.Vector3(x, y, z);
    return { points: landscape() ? [v(-6, 3.6, -4.4), v(6, 3.6, -4.4), v(-5, 0, 3), v(5, 0, 3)] : [v(-4.7, 4.6, -5), v(4.7, 4.6, -5), v(-4.7, 0, 6.2), v(4.7, 0, 6.2)] };
  }
  live(dt, t) {
    this.torches.forEach((f) => f.tick(t));
    this.motes.tick(t);
    this.dragon.tick(dt, t);
    this.bells.forEach((b, i) => (b.emblem.rotation.y = Math.sin(t * 1.4 + i) * 0.5));
  }
}

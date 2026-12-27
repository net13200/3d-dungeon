// A place the explorer walks around in: tap the floor or a door.
import * as THREE from "three";
import { Hero, Hatchling } from "../js/actors.js";
import { findPath } from "../js/path.js";
import { focused, lights, floorAt } from "../js/engine.js";
import { mesh, glowing, part, tor, cyl, halo } from "../js/kit.js";
import { sfx } from "../js/audio.js";

export class Walk {
  constructor({ area, golden, background = "#1b1533" }) {
    this.area = area;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(background);
    this.targets = [];
    this.busy = false;
    this.then = null;
    this.hero = new Hero(golden);
    this.pal = new Hatchling();
    this.scene.add(this.hero.group, this.pal.group);
    this.mark = glowing([part(tor(0.42, 0.045, 5, 24), "#ffe08a", [0, 0, 0], [Math.PI / 2, 0, 0])]);
    this.mark.visible = false;
    this.scene.add(this.mark);
    this.focusRing = glowing([part(tor(1, 0.06, 5, 28), "#ffffff", [0, 0, 0], [Math.PI / 2, 0, 0])]);
    this.focusRing.visible = false;
    this.scene.add(this.focusRing);
    this.steps = 0;
  }
  walk(x, z, then = null) {
    this.hero.path = findPath(this.area, this.hero.pos, { x, z });
    this.then = then;
    const end = this.hero.path.at(-1) || { x, z };
    this.mark.position.set(end.x, 0.06, end.z);
    this.mark.visible = !then;
    if (!this.hero.path.length) this.arrive();
  }
  arrive() {
    this.mark.visible = false;
    const f = this.then;
    this.then = null;
    f?.();
  }
  tapFloor(x, z) {
    sfx.tap();
    this.walk(x, z);
  }
  tick(dt, t) {
    const was = this.hero.path.length;
    this.hero.tick(dt, t);
    if (was && !this.hero.path.length) this.arrive();
    if (this.hero.moving && (this.steps += dt) > 0.3) {
      this.steps = 0;
      sfx.step();
    }
    // The hatchling hurries after him and sometimes trips over its own feet.
    const p = this.pal;
    const h = this.hero;
    const d = Math.hypot(h.pos.x - p.pos.x, h.pos.z - p.pos.z);
    if (d > 2.1) {
      const k = 1.25 / d;
      p.path = findPath(this.area, p.pos, { x: h.pos.x + (p.pos.x - h.pos.x) * k, z: h.pos.z + (p.pos.z - h.pos.z) * k });
      if (!p.act && Math.random() < dt * 0.12) p.play("tumble");
    } else if (!p.moving) p.face = Math.atan2(h.pos.x - p.pos.x, h.pos.z - p.pos.z);
    p.tick(dt, t);
    if (this.mark.visible) this.mark.scale.setScalar(1 + Math.sin(t * 6) * 0.08);
    showFocus(this.focusRing);
    this.live?.(dt, t);
  }
}

export function showFocus(ring) {
  const f = focused();
  ring.visible = !!f;
  if (f) {
    ring.position.set(f.pos.x, f.pos.y + f.size.y / 2 + 0.05, f.pos.z);
    ring.scale.setScalar(Math.max(f.size.x, f.size.z) / 2);
  }
}

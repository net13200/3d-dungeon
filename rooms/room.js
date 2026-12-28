/* What every puzzle room shares: the back door with its three gems, the explorer
 * and the hatchling, the pointing ring, the three stages of help and the way out.
 * A room adds: build(), layout(), frame(), load(p), riddle(), howTo(), look(info),
 * firstStep(), demo() and calls miss(kind, info) and win(). */
import * as THREE from "three";
import { growth } from "./growth.js";
import { Hero, Hatchling } from "../js/actors.js";
import { tween, wait, ease, lights, reduced, landscape } from "../js/engine.js";
import { dressing, moonlight, motes, rug, mesh, glowing, part, ico, tor, torch, floorTiles, wall, THEMES, CHAMBER_COLORS } from "../js/kit.js";
import { vaultDoor } from "./hall.js";
import { showFocus } from "./walk.js";
import { lit, KIND } from "../js/surface.js";
import { sfx } from "../js/audio.js";

export const PI = Math.PI;
export const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
export const FACING = -0.98; // turns a plate towards the camera

export class Room {
  constructor({ id, ch, session, speak, met, on }) {
    Object.assign(this, { id, ch, session, speak, met, on });
    this.scene = new THREE.Scene();
    this.theme = THEMES[id];
    this.scene.background = new THREE.Color(this.theme.bg);
    this.targets = [];
    this.busy = false;
    this.gone = false;
    lights(this.scene, { reach: 13, at: [0, 0, 1] });
    this.torches = [];
    this.ring = this.add(glowing([part(tor(1, 0.07, 6, 36), "#fff0a0", [0, 0, 0], [PI / 2, 0, 0])]));
    this.ring.visible = false;
    // A wide circle needs a thinner line.
    this.ringShapes = [this.ring.geometry, part(tor(1, 0.022, 6, 48), "#fff0a0", [0, 0, 0], [PI / 2, 0, 0])];
    this.focusRing = this.add(glowing([part(tor(1, 0.05, 5, 28), "#ffffff", [0, 0, 0], [PI / 2, 0, 0])]));
    this.dust = this.add(new THREE.InstancedMesh(part(ico(0.09, 0), "#ffffff"), new THREE.MeshBasicMaterial({ color: "#ffe3a0", transparent: true, opacity: 0.85 }), 24));
    this.dust.frustumCulled = false;
    this.dust.visible = false;
    this.hero = new Hero();
    this.pal = new Hatchling();
    this.add(this.hero.group);
    this.add(this.pal.group);
    this.door = this.add(vaultDoor(CHAMBER_COLORS[ch] || "#ffd257", 1.5));
    this.gems = [0, 1, 2].map((k) => {
      const m = mesh([part(ico(0.24, 0), "#ffffff")], { cast: false, material: lit({ color: "#584a7c", roughness: 0.2 }, KIND.gem) });
      this.door.add(m);
      m.position.set((1 - k) * 0.65, 2.15, 0.2);
      m.visible = !session.single;
      return m;
    });
    this.build();
  }
  get wide() {
    return landscape();
  }
  add(o) {
    this.scene.add(o);
    return o;
  }
  // Floor and back wall in the room's colours. back: z of the wall.
  hall({ w = 40, d = 34, back = -8.6, inside, extra = [], pillars, windows } = {}) {
    const { stones, panes, beams } = dressing(this.theme.wall, back, { pillars, windows });
    // Darker along the wall and out to the sides, so the middle draws the eye.
    const dim = (x, z) => Math.min(1, 0.55 + Math.max(0, z - back) * 0.16) * (1 - 0.45 * Math.min(1, Math.max(0, (Math.abs(x) - 6) / 10)));
    const g = [...floorTiles(w, d, 1.35, this.theme.floor, inside, dim), ...wall(w, 11.2, this.theme.wall, 5).map((q) => q.translate(0, 0, back)), ...stones, ...extra];
    const { parts, shine } = growth(this.id, { w: Math.min(w, 26), back });
    this.add(mesh([...g, ...parts], { cast: false }));
    if (shine) this.add(shine);
    if (panes.length) this.add(glowing(panes));
    if (beams.length) this.add(moonlight(beams, back));
    this.motes = this.add(motes(34, [0, 0.8, -3, 20, 5, 10], "#ffe2a8", 0.2));
  }
  /* The rug under the stones to choose from; it frames where he plays. One canvas,
   * drawn again when its size changes. */
  carpet(x, z, w, d) {
    const id = [w, d].join();
    if (this.rugSize !== id) {
      this.rugSize = id;
      this.rug?.geometry.dispose();
      this.rug?.material.map.dispose();
      this.rug?.material.dispose();
      this.rug?.removeFromParent();
      this.rug = this.add(rug(w, d, this.theme.rug));
    }
    this.rug.position.set(x, 0.05, z);
  }
  torch(x, y, z) {
    const t = torch();
    t.position.set(x, y, z);
    this.torches.push(this.add(t));
    return t;
  }
  // { id, size: [x, y, z], at() → position, tap, off, drag, onto }
  target(o) {
    const t = { pos: v3(0, 0, 0), ...o, size: v3(...o.size) };
    t.put = () => t.pos.copy(o.at());
    t.put();
    this.targets.push(t);
    return t;
  }
  untarget(test) {
    this.targets = this.targets.filter((t) => !test(t));
  }
  place() {
    this.targets.forEach((t) => t.put());
  }

  // ---------- A puzzle ----------
  start() {
    this.load(this.session.cur.puzzle);
    this.showGems();
    this.ask(true);
  }
  next(p) {
    this.ring.visible = false;
    this.load(p);
    this.showGems();
  }
  showGems(all = false) {
    this.gems.forEach((g, k) => {
      const on = all || k < this.session.index;
      g.material.color.set(on ? "#ffe27a" : "#584a7c");
      g.material.emissive.set(on ? "#c98a1e" : "#000000");
    });
  }
  // The riddle, and the first time also how to play it, pointing at each thing.
  async ask(first = false) {
    const p = this.p;
    const mine = () => !this.gone && this.p === p && !this.busy;
    if (!(await this.speak(...this.riddle())) || !mine()) return;
    const { name, list } = this.howTo();
    if (first && this.met[name]) return;
    if (!first && this.session.index > 0) return;
    for (const [say, at, r] of list) {
      if (!mine()) return;
      if (at) this.point(at, r, 60);
      const heard = await this.speak(say);
      this.ring.visible = false;
      if (!heard) return;
    }
    this.met[name] = true;
  }
  replay() {
    if (!this.busy) this.ask();
  }
  hint() {
    if (this.busy) return;
    this.busy = true;
    this.help(this.session.hint(), null);
  }
  async miss(kind, info = {}) {
    this.busy = true;
    sfx.boing();
    this.pal.play("tumble");
    await this.help(this.session.miss(kind), { kind, ...info });
  }
  // 1 where to look, 2 the first step, 3 the whole solution and a similar riddle.
  async help(stage, info) {
    if (stage >= 3) return this.showAll();
    if (stage === 2) {
      await this.firstStep(info);
      if (!this.gone && !this.over) this.busy = false;
      return;
    }
    this.busy = false;
    this.look(info);
  }
  async showAll() {
    await this.speak("showHow");
    if (this.gone) return;
    this.load(this.p);
    this.busy = true;
    await wait(0.7);
    if (this.gone) return;
    await this.demo();
    if (this.gone) return;
    sfx.right();
    await wait(1.2);
    if (this.gone) return;
    const next = this.session.shown();
    await this.speak("yourTurn");
    if (this.gone) return;
    this.next(next);
    await wait(0.6);
    this.busy = false;
    this.ask();
  }
  // say: what to say instead of a word of praise; it may be a function that returns a promise.
  async win(say = null) {
    this.busy = true;
    this.over = true;
    const result = this.session.solved();
    sfx.right();
    this.hero.play();
    this.pal.play("happy");
    this.ring.visible = false;
    this.showGems(result.done);
    if (typeof say === "function") await say();
    else await this.speak(...(say || ["praise" + Math.floor(Math.random() * 4)]));
    this.over = false;
    if (this.gone) return;
    if (!result.done) {
      await wait(0.3);
      this.next(this.session.deal());
      await wait(0.7);
      this.busy = false;
      return this.ask(true);
    }
    this.leaving = true;
    this.on.camera();
    await wait(reduced.matches ? 0.2 : 1.1);
    sfx.open();
    this.speak("doorOpens");
    await tween(1.5, (k) => this.door.swing(ease(k)), this);
    const d = this.door.position;
    this.hero.pos.y = 0;
    this.hero.place(d.x - 1.2, d.z + 4, PI);
    this.pal.place(d.x + 1.2, d.z + 4.2, PI);
    this.hero.path = [{ x: d.x, z: d.z + 0.8 }];
    this.pal.path = [{ x: d.x + 0.5, z: d.z + 1.4 }];
    this.hero.play();
    this.pal.play("happy");
    await wait(1.3);
    if (!this.gone) this.on.done(result);
  }
  leaveFrame() {
    return { at: this.door.position.clone().setY(1.6), distance: 13 };
  }

  // ---------- Little movements ----------
  point(pos, r = 1.6, secs = 5) {
    this.ring.position.set(pos.x, pos.y + 0.35, pos.z);
    this.ring.size = r;
    this.ring.geometry = this.ringShapes[r > 2.5 ? 1 : 0];
    this.ring.visible = true;
    this.ringLeft = secs;
    this.pal.play("point");
    this.pal.face = Math.atan2(pos.x - this.pal.pos.x, pos.z - this.pal.pos.z);
  }
  // Moves anything to a place, in an arc. A newer flight replaces an older one.
  fly(o, to, { dur = 0.4, arc = 0.8, scale = null, delay = 0 } = {}) {
    const id = (o.flight = (o.flight || 0) + 1);
    const from = o.position.clone();
    const s0 = o.scale.x;
    const all = dur + delay;
    return tween(all, (k) => {
      if (o.flight !== id) return;
      const e = ease(Math.max(0, k * all - delay) / dur);
      o.position.lerpVectors(from, to, e);
      o.position.y += Math.sin(e * PI) * arc;
      if (scale !== null) o.scale.setScalar(s0 + (scale - s0) * e);
    }, this);
  }
  wobble(o, size = 0.3) {
    const s = o.scale.x;
    return tween(0.6, (k) => o.scale.set(s * (1 + Math.sin(k * 20) * size * (1 - k)), s * (1 - Math.sin(k * 20) * size * (1 - k)), s), this);
  }
  puff(at, n = 16) {
    if (reduced.matches) return;
    const o = new THREE.Object3D();
    const dir = Array.from({ length: n }, () => v3(Math.random() - 0.5, Math.random() * 0.9, Math.random() - 0.5).normalize().multiplyScalar(1 + Math.random()));
    const from = at.clone();
    this.dust.count = n;
    this.dust.visible = true;
    const id = (this.puffId = (this.puffId || 0) + 1);
    tween(0.6, (k) => {
      if (this.puffId !== id) return;
      dir.forEach((d, i) => {
        o.position.copy(from).addScaledVector(d, k * 1.3);
        o.scale.setScalar(1.6 * (1 - k) + 0.01);
        o.updateMatrix();
        this.dust.setMatrixAt(i, o.matrix);
      });
      this.dust.instanceMatrix.needsUpdate = true;
      if (k === 1) this.dust.visible = false;
    }, this);
  }
  // Drag: the thing follows the finger; dropping it on a fitting place is a tap, else it goes home.
  dragFrom(t) {
    if (!t.drag) return null;
    const o = t.drag();
    if (!o) return null;
    const home = o.position.clone();
    o.flight = (o.flight || 0) + 1;
    sfx.lift();
    return {
      move: (at) => at && o.position.set(at.x, at.y + 0.6, at.z),
      drop: (over, at) => {
        if ((over && over !== t && t.onto?.(over, at)) || (!over && at && t.onto?.(null, at))) {
          t.tap(over);
        } else this.fly(o, home, { dur: 0.3, arc: 0.2 });
      },
    };
  }
  leave() {
    this.gone = true;
  }
  tick(dt, t) {
    this.motes?.tick(t);
    this.torches.forEach((f) => f.tick(t));
    this.hero.tick(dt, t);
    this.pal.tick(dt, t);
    if (this.ring.visible) {
      this.ring.scale.setScalar(this.ring.size * (1 + Math.sin(t * 4) * 0.05));
      if ((this.ringLeft -= dt) < 0) this.ring.visible = false;
    }
    showFocus(this.focusRing);
    this.live?.(dt, t);
  }
}

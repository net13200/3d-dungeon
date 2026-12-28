// The Firefly Bridge: letters raise stone slabs over the canyon. Rules in puzzles/bridge.js.
import * as THREE from "three";
import { Room, v3, PI, FACING } from "./room.js";
import { Keys, KEY } from "./keys.js";
import { Round } from "../puzzles/bridge.js";
import { ALEPHBET, CATEGORIES, find, letterName, nounOf, base } from "../puzzles/spells.js";
import { mesh, glowing, part, box, cyl, cone, ico, halo, tile, face, sign, plate, label } from "../js/kit.js";
import { tween, wait } from "../js/engine.js";
import { say, num } from "../js/phrases.js";
import { sfx } from "../js/audio.js";
import { thing } from "../js/things.js";

const HIDDEN = { bg: "#35586a", ink: "#8fc4c8", edge: "#8fc4c8" };
const OPEN = { bg: "#e8f6c8", ink: "#2f4d2a", edge: "#a9d65c" };
const GAVE = { bg: "#ffe9a8", ink: "#6e4a12", edge: "#ffc93c" };

export class Bridge extends Room {
  build() {
    // The canyon runs from left to right behind the stones, with a cliff on both sides.
    const cliff = (s) => [part(box(14, 2.4, 5.4), "#4c7a68", [s * 11.85, -1.2, 0]), part(box(14, 0.3, 5.4), "#7fc08a", [s * 11.85, 0.05, 0]), ...[0, 1, 2].map((i) => part(cone(0.35, 1.3, 6), "#3f8a66", [s * (6.4 + i * 0.9), 0.8, -1.8 + (i % 2) * 0.8]))];
    const g = [...cliff(-1), ...cliff(1)].map((q) => q.translate(0, 0, -3.4));
    const water = part(box(12, 0.1, 5.4), "#1f4a66", [0, -2.2, -3.4]);
    const mush = [[-10.6, 0.4], [10.6, 1.4], [10.2, -8]].flatMap(([x, z]) => [part(cyl(0.12, 0.16, 0.5, 6), "#fff3d0", [x, 0.25, z]), part(ico(0.38, 1), "#ff8fa8", [x, 0.6, z], [0, 0, 0], [1, 0.6, 1])]);
    this.hall({ back: -9.4, inside: (x, z) => z > -0.7 || z < -6.1, extra: [...g, water, ...mush] });
    this.torch(5.2, 3, -9.2);
    this.board = this.add(sign(4, 1.7, 420, () => {}, { transparent: true }));
    this.board.rotation.x = -0.75;
    this.flies = [];
    this.slabs = [];
  }
  layout() {
    const w = this.wide;
    this.shift = 0;
    this.door.position.set(w ? 0 : -2.7, 1.95, -8.9);
    this.board.position.set(w ? -7.3 : 2.2, w ? 0.9 : 1.9, w ? -3.6 : -7.6);
    this.keys?.layout();
    if (this.p) {
      this.slabs.forEach((s, i) => s.position.copy(this.slabAt(i)));
      this.flies.forEach((f, i) => (f.home = this.flyAt(i)));
      this.wait();
    }
    this.place();
  }
  frame() {
    if (this.leaving) return this.leaveFrame();
    return { points: this.wide ? [v3(-9.3, 1.9, -5.2), v3(9.3, 1.9, -5.2), v3(-9, 0.4, 3.1), v3(9, 0.4, 3.1)] : [v3(-4.8, 3.2, -8.8), v3(4.8, 3.2, -8.8), v3(-4.8, 0.4, 7.9), v3(4.8, 0.4, 7.9)] };
  }
  wait() {
    this.hero.pos.y = 0.2;
    this.hero.place(this.shift + 4.35, -3.9, -PI / 2);
    this.hero.pos.y = 0.2;
    this.pal.place(this.shift + 4.4, -5.4, -1);
    this.pal.pos.y = 0;
  }
  slabAt(i) {
    const n = this.slabs.length;
    const w = Math.min(1.34, 7.5 / n);
    const up = this.round.shown(this.p.w[i]) || this.p.w[i] === " ";
    return v3(this.shift + ((n - 1) / 2 - i) * w, up ? 0.25 : -0.55, -2.9);
  }
  flyAt(i) {
    const n = this.p.flies;
    return v3(this.shift + (i - (n - 1) / 2) * (7.6 / Math.max(6, n)), 1.9 + (i % 2) * 0.5, -5.2);
  }

  load(p) {
    this.p = p;
    this.x = find(p.w);
    const cur = this.session.cur;
    this.round = new Round(p, cur?.puzzle === p ? cur.guessed || [] : []);
    this.slabs.forEach((s) => s.drop());
    const n = p.w.length;
    const w = Math.min(1.34, 7.5 / n);
    this.slabs = [...p.w].map((c) => {
      if (c === " ") return this.add(new Plank(w));
      const s = this.add(tile(w * 0.94, 1.4, 0.4, face("", HIDDEN)));
      s.rotation.x = FACING;
      return s;
    });
    this.slabs.forEach((s, i) => {
      s.position.copy(this.slabAt(i));
      this.paintSlab(i);
    });
    this.flies.forEach((f) => f.g.removeFromParent());
    this.flies = Array.from({ length: p.flies }, (_, i) => {
      const g = this.add(new THREE.Group());
      const body = glowing([part(ico(0.16, 1), "#f4ff9a")]);
      const wings = mesh([part(ico(0.13, 1), "#eaf6ff", [-0.16, 0.12, 0], [0, 0, 0.6], [1.3, 0.35, 0.8]), part(ico(0.13, 1), "#eaf6ff", [0.16, 0.12, 0], [0, 0, -0.6], [1.3, 0.35, 0.8]), part(ico(0.1, 1), "#4a4160", [0, 0.02, 0.16])], { cast: false });
      const h = halo("#d8f26b", 1.9, 0.75);
      g.add(body, wings, h);
      const f = { g, body, wings, h, home: this.flyAt(i), sleep: 0, awake: true, seed: i * 1.7 };
      g.position.copy(f.home);
      return f;
    });
    this.tire(true);
    this.keys?.drop();
    this.keys = new Keys(this, ALEPHBET, { cols: () => (this.wide ? 11 : 6), at: () => ({ x: 0, z: this.wide ? 0.4 : 1.6 }), tap: (i) => this.pick(i) });
    this.round.guessed.forEach((c) => this.paintKey(c));
    const cat = p.clue && CATEGORIES[this.x.c];
    this.board.redraw((c, W, H) => {
      plate(c, W, H, "#fff6df", "#5f93a0", 0.2);
      label(c, cat ? cat.icon : "🤫", W * 0.72, H * 0.54, H * 0.62, "#2f4d2a", { max: W * 0.4 });
      label(c, String(p.w.replace(" ", "").length), W * 0.28, H * 0.53, H * 0.66, "#2f4d2a");
    });
    this.wait();
  }
  paintSlab(i, colors = OPEN) {
    const c = this.p.w[i];
    if (c !== " " && this.round.shown(c)) this.slabs[i].redraw(face(c, colors));
  }
  paintKey(c) {
    const i = this.keys.labels.indexOf(c);
    const hit = this.round.letters.includes(c);
    this.keys.paint(i, hit ? { bg: "#bfe89a", edge: "#6fb04a" } : { bg: "#77708e", ink: "#4a4462", edge: "#6a6382" });
    this.keys.tiles[i].off = true;
    this.keys.tiles[i].position.y = 0.15;
  }
  // The right number of fireflies is awake; the others doze on the cliff's edge.
  tire(now = false) {
    this.flies.forEach((f, i) => {
      const awake = i < this.round.left;
      if (f.awake && !awake) f.sleep = now ? 1 : 0.001;
      f.awake = awake;
      f.h.material.opacity = awake ? 0.75 : 0.08;
    });
  }

  riddle() {
    const p = this.p;
    const n = num(p.w.replace(" ", "").length);
    const cat = CATEGORIES[this.x.c];
    return [...(p.clue ? ["brClue", say("cat." + this.x.c, cat.say + ".", `${cat.icon} ${cat.say}.`)] : ["brNoClue"]), ...(p.kind === "spell" ? ["brWords"] : []), n, "brLetters"];
  }
  howTo() {
    return { name: "brHow", list: [["brHow", this.keys.middle, 4], ["brFlies", this.flyAt(this.p.flies - 1).setY(0.6), 1.2]] };
  }

  save() {
    if (this.session.cur) this.session.cur.guessed = this.round.guessed.slice();
  }
  async pick(i, gift = false) {
    if (this.round.won || this.round.lost) return;
    const c = ALEPHBET[i];
    const r = this.round.guess(c);
    if (r.again) return;
    this.save();
    this.paintKey(c);
    if (r.hit) {
      sfx.drop();
      this.slabs.forEach((s, k) => {
        if (base(this.p.w[k]) !== c) return;
        this.paintSlab(k, gift ? GAVE : OPEN);
        this.fly(s, this.slabAt(k), { dur: 0.4, arc: 0.3 });
        this.puff(this.slabAt(k), 8);
      });
      this.speak(say("l." + c, letterName(c) + ".", c));
      if (this.round.won) return this.cross();
      return;
    }
    sfx.yawn();
    this.session.note(r.mix);
    // More than half of them asleep: solved, but not easily.
    if (this.round.misses > this.p.flies / 2 && this.session.cur) this.session.cur.misses = 1;
    this.tire();
    if (this.round.lost) return this.lose();
    this.speak(say("l." + c, letterName(c) + ".", c));
  }
  spell() {
    return [say("w." + this.p.w, this.x.n + "."), say("sp." + this.p.w, [...this.p.w.replace(" ", "")].map((c) => letterName(c)).join(", ") + ".", [...this.p.w].join(" ") + ".")];
  }
  async cross() {
    this.busy = true;
    await wait(0.5);
    if (this.gone) return;
    this.win(async () => {
      const o = this.add(thing(nounOf(this.p.w), this.x.color));
      o.position.set(this.shift - 4.4, 0.25, -4.5);
      o.scale.setScalar(0.1);
      this.fly(o, o.position.clone(), { dur: 0.6, arc: 1.5, scale: 1.15 });
      this.hero.path = [{ x: this.shift - 3.9, z: -2.9 }];
      this.hero.path.unshift({ x: this.shift + 3.6, z: -2.9 });
      this.pal.path = [{ x: this.shift + 3.7, z: -3.4 }, { x: this.shift - 3, z: -3.4 }];
      this.pal.pos.y = 0.2;
      await this.speak("praise" + Math.floor(Math.random() * 4), "brIs", ...this.spell());
      await wait(0.3);
      o.removeFromParent();
    });
  }
  // Everybody asleep: the word is shown, then they quietly wake up for a new word.
  async lose(silent = false) {
    this.busy = true;
    await wait(0.6);
    if (this.gone) return;
    this.reveal();
    if (!silent) await this.speak("brLost", "brWas", ...this.spell());
    else await this.speak("brWas", ...this.spell());
    if (this.gone) return;
    this.flies.forEach((f) => ((f.awake = true), (f.sleep = 0), (f.h.material.opacity = 0.75)));
    await wait(0.8);
    if (this.gone) return;
    const next = this.session.shown();
    await this.speak("brNew");
    if (this.gone) return;
    this.next(next);
    this.busy = false;
    this.ask();
  }
  reveal() {
    this.round.guessed.push(...this.round.letters);
    this.slabs.forEach((s, k) => {
      this.paintSlab(k, GAVE);
      this.fly(s, this.slabAt(k), { dur: 0.5, delay: k * 0.1, arc: 0.3 });
    });
  }

  // ---------- Help ----------
  look() {
    this.point(this.slabAt(0), 1.2);
    this.speak(...this.riddle(), "brThink");
  }
  async firstStep() {
    const c = this.round.next();
    await this.speak("brGift", say("l." + c, letterName(c) + ".", c));
    if (!this.gone) await this.pick(ALEPHBET.indexOf(c), true);
  }
  async showAll() {
    await this.lose(true);
  }
  live(dt, t) {
    this.flies.forEach((f) => {
      if (!f.awake && f.sleep < 1) f.sleep = Math.min(1, f.sleep + dt * 0.8);
      const s = f.sleep;
      f.g.position.set(f.home.x + Math.sin(t * 1.3 + f.seed) * 0.25 * (1 - s), (f.home.y + Math.sin(t * 2.1 + f.seed) * 0.22) * (1 - s) + 0.35 * s, f.home.z - s * 1.1);
      f.body.scale.setScalar(1 - s * 0.35);
      f.g.rotation.z = s * 0.5;
      f.wings.scale.y = s < 1 ? 1 + Math.sin(t * 40 + f.seed) * 0.6 : 0.4;
    });
  }
  solution() {
    return this.round.letters.filter((c) => !this.round.guessed.includes(c)).map((c) => "key" + ALEPHBET.indexOf(c));
  }
  wrong() {
    return ["key" + ALEPHBET.findIndex((c) => !this.round.letters.includes(c) && !this.round.guessed.includes(c))];
  }
}
// Between two words lies a narrow plank, not one more stone: an empty stone looks like a letter.
class Plank extends THREE.Group {
  constructor(w) {
    super();
    this.add(mesh([-0.26, 0, 0.26].map((z) => part(box(w, 0.1, 0.2), "#a5673a", [0, 0, z]))));
  }
  drop() {
    this.removeFromParent();
  }
}

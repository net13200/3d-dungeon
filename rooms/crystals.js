// The Root Crystals: word tablets, letters and a hidden key. Rules in puzzles/crystals.js.
import * as THREE from "three";
import { Room, v3, PI, FACING } from "./room.js";
import { Keys } from "./keys.js";
import { rootAt, strip, lettersIn, PLACES } from "../puzzles/crystals.js";
import { mesh, glowing, part, box, block, cyl, cone, ico, tor, halo, tile, face, sign, plate, label, crystal, plant, FONT } from "../js/kit.js";
import { tween, wait } from "../js/engine.js";
import { say } from "../js/phrases.js";
import { sfx } from "../js/audio.js";
import { thing } from "../js/things.js";

const STONE = { bg: "#e9dcff", ink: "#40246e", edge: "#b08ce0" };
const LIT = { bg: "#fff3c4", ink: "#40246e", edge: "#ffc93c" };
const DARK = { bg: "#3a2a66", ink: "#c9b2f5", edge: "#7a5cc0" };
const RED = "#e0338a";
const HUE = { red: "#d8443c", blue: "#3f7fe0", green: "#3fa45a", yellow: "#f2c230" };

/* A word drawn letter by letter, so that the root letters can shine.
 * at: which letters (0 = the first) belong to the root. */
export function wordFace(word, colors, at = []) {
  const parts = word.match(/[א-ת][\u0591-\u05C7]*/g);
  return (c, w, h) => {
    face("", colors)(c, w, h);
    c.textAlign = "right";
    c.textBaseline = "middle";
    c.direction = "rtl";
    let size = h * 0.56;
    const font = () => (c.font = `800 ${Math.round(size)}px ${FONT}`);
    font();
    const wide = () => parts.reduce((s, p) => s + c.measureText(strip(p)).width, 0);
    if (wide() > w * 0.8) {
      size *= (w * 0.8) / wide();
      font();
    }
    let x = w / 2 + wide() / 2;
    parts.forEach((p, i) => {
      c.fillStyle = at.includes(i) ? RED : colors.ink;
      c.fillText(p, x, h * 0.52);
      x -= c.measureText(strip(p)).width;
    });
    c.direction = "ltr";
  };
}

// The hiding places as furniture, about 2 wide. Each stands on y = 0.
const FURNITURE = {
  chest: (c) => [part(box(1.6, 0.7, 1), c, [0, 0.35, 0]), part(cyl(0.5, 0.5, 1.6, 10), c, [0, 0.7, 0], [0, 0, PI / 2]), part(box(1.64, 0.12, 1.04), "#ffd35c", [0, 0.7, 0]), part(box(0.26, 0.32, 0.12), "#ffd35c", [0, 0.66, 0.52])],
  barrel: (c) => [part(cyl(0.6, 0.52, 1.2, 12), c, [0, 0.6, 0]), part(tor(0.6, 0.06, 5, 18), "#5a4a66", [0, 0.9, 0], [PI / 2, 0, 0]), part(tor(0.57, 0.06, 5, 18), "#5a4a66", [0, 0.3, 0], [PI / 2, 0, 0]), part(cyl(0.5, 0.5, 0.04, 12), "#3a2a4a", [0, 1.21, 0])],
  pot: (c) => [part(ico(0.7, 2), c, [0, 0.6, 0], [0, 0, 0], [1.1, 0.82, 1.1]), part(cyl(0.6, 0.6, 0.08, 16), "#3a2a4a", [0, 1.02, 0]), part(tor(0.63, 0.08, 5, 18), c, [0, 1.04, 0], [PI / 2, 0, 0]), ...[-1, 1].map((s) => part(tor(0.2, 0.06, 5, 10), c, [s * 0.85, 0.8, 0]))],
  chair: (c) => [part(box(1, 0.16, 1), c, [0, 0.75, 0]), part(box(1, 1.1, 0.14), c, [0, 1.35, -0.45]), ...[-1, 1].flatMap((s) => [-1, 1].map((k) => part(box(0.13, 0.75, 0.13), "#8a5a34", [s * 0.4, 0.37, k * 0.4])))],
  table: (c) => [part(box(1.9, 0.16, 1.2), c, [0, 0.9, 0]), ...[-1, 1].flatMap((s) => [-1, 1].map((k) => part(box(0.15, 0.9, 0.15), "#8a5a34", [s * 0.8, 0.45, k * 0.45])))],
  bed: (c) => [part(box(1.3, 0.35, 1.9), "#8a5a34", [0, 0.35, 0]), part(box(1.24, 0.25, 1.4), c, [0, 0.62, 0.22]), part(box(1.1, 0.25, 0.45), "#ffffff", [0, 0.65, -0.65]), part(box(1.4, 0.95, 0.14), "#8a5a34", [0, 0.55, -0.98])],
  rug: (c) => [part(box(2, 0.08, 1.4), c, [0, 0.06, 0]), part(box(1.6, 0.1, 1), "#fff3d0", [0, 0.07, 0]), part(box(1.2, 0.12, 0.65), c, [0, 0.08, 0])],
  plant: (c) => [part(cyl(0.55, 0.4, 0.7, 10), c, [0, 0.35, 0]), ...Array.from({ length: 8 }, (_, i) => part(cone(0.2, 1.1 + (i % 3) * 0.2, 4), i % 2 ? "#4fb36a" : "#3a9458", [Math.cos(i * 0.8) * 0.28, 1.15, Math.sin(i * 0.8) * 0.28], [Math.sin(i * 0.8) * 0.45, 0, -Math.cos(i * 0.8) * 0.45]))],
  cupboard: (c) => [part(box(1.4, 1.9, 0.7), c, [0, 0.95, 0]), part(box(0.06, 1.6, 0.05), "#3a2a4a", [0, 0.95, 0.36]), ...[-1, 1].map((s) => part(ico(0.08, 1), "#ffd35c", [s * 0.16, 1, 0.38])), part(box(1.5, 0.14, 0.8), "#8a5a34", [0, 1.92, 0])],
};

export class Crystals extends Room {
  build() {
    const g = [[-6.3, -8, 1.7], [6.2, -6, 2.2], [-10.8, 0.4, 1.3], [10.9, -0.6, 1.5], [9.6, -5, 1.2], [-9.4, -5.4, 1.6]].flatMap(([x, z, s], i) => crystal(["#d58bff", "#7ab8ff", "#ff9bd0"][i % 3]).map((q) => q.scale(s, s, s).translate(x, 0, z)));
    this.hall({ back: -9.4, extra: g });
    this.torch(5.4, 3, -9.2);
    this.big = this.add(mesh(crystal("#9a7ae0")));
    this.big.scale.setScalar(2.1);
    this.shine = this.add(halo("#e2a8ff", 6.5, 0.12));
    this.board = this.add(sign(8.8, 3, 900, () => {}, { transparent: true }));
    this.board.rotation.x = -0.6;
    this.roots = [];
    this.tablets = [];
    this.spots = [];
  }
  get key() {
    return this.ch === "treasure";
  }
  layout() {
    const w = this.wide;
    this.cx = w ? -5.2 : 0;
    this.door.position.set(this.key ? (w ? 2 : 0) : w ? 1 : 2.9, 1.95, w ? -7.8 : -8.9);
    this.big.position.set(this.cx, 0, -6.2);
    this.shine.position.set(this.cx, 1.6, -6);
    this.big.visible = this.shine.visible = !this.key;
    this.board.visible = this.key;
    if (!this.key && !this.keys) w ? this.carpet(0, 0.9, 19, 4.4) : this.carpet(0, 2.9, 9.7, 6.4);
    this.board.position.set(w ? -6.3 : 0, w ? 1.5 : 2.6, w ? -2.6 : -5.6);
    this.board.scale.setScalar(w ? 1.08 : 1);
    this.keys?.layout();
    this.picked?.forEach((k, i) => k && this.keys?.tiles[k.key].position.copy(this.rootSpot(i)).add(v3(0, 0.5, 0.2)));
    this.keys?.tiles.forEach((t) => t.gone && (t.position.y = -2));
    this.roots.forEach((t, i) => t.position.copy(this.rootSpot(i)));
    this.tablets.forEach((t) => {
      if (t.gone) return;
      if (t.used && t.branch === undefined) return t.position.copy(this.rootSpot(1).add(v3(0, 1.4, 0.6)));
      t.position.copy(t.used ? this.branch(t.branch) : this.tabletAt(t.home));
    });
    this.spots.forEach((g, i) => g.position.copy(this.spotAt(i)));
    if (this.key) {
      this.hero.place(w ? 5 : 0, w ? -4.6 : -2.6, 0.2);
      this.pal.place(w ? 5.9 : 0.9, w ? -4 : -1.8, -0.4);
    } else {
      this.hero.place(this.cx + (w ? 3.6 : 3.2), w ? -4.4 : -6.2, -1);
      this.pal.place(this.cx - 3.2, w ? -4.6 : -6.2, 0.7);
    }
    this.place();
  }
  frame() {
    if (this.leaving) return this.leaveFrame();
    if (this.key) {
      const rows = Math.ceil((this.p?.spots.length || 6) / 2);
      return { points: this.wide ? [v3(-11, 3, -4.4), v3(-11, 0, -2), v3(9, 1.8, -5), v3(9.2, 0, -3.4 + rows * 2.5)] : [v3(-4.7, 3.9, -6.6), v3(4.7, 3.9, -6.6), v3(-4.5, 0, -0.2 + rows * 2.5), v3(4.5, 0, -0.2 + rows * 2.5)] };
    }
    return { points: this.wide ? [v3(-9.4, 2, -4.6), v3(9.4, 2, -4.6), v3(-9.2, 0.4, 2.9), v3(9.2, 0.4, 2.9)] : [v3(-4.8, 3.4, -7.6), v3(4.8, 3.4, -7.6), v3(-4.8, 0.3, 8), v3(4.8, 0.3, 8)] };
  }
  // The crystal's three letters, right to left, and the three words around them.
  rootSpot(i) {
    return v3(this.cx + (1 - i) * 1.7, 0.6, this.wide ? -2.9 : -3.9);
  }
  branch(i) {
    return this.wide ? v3(4.2 + (1 - i) * 3.3, 0.5, -2.9) : v3((1 - i) * 3.1, 0.5, -1.7);
  }
  tabletAt(i) {
    const row = Math.floor(i / 2);
    if (this.wide) return v3((1.5 - (i % 4)) * 4.6, 0.45, -0.1 + Math.floor(i / 4) * 2);
    return v3((i % 2 ? -1 : 1) * 2.35, 0.45, 0.9 + row * 2);
  }
  spotAt(i) {
    const row = Math.floor(i / 2);
    const side = i % 2 ? -1 : 1;
    return this.wide ? v3(5 + side * 2.7, 0, -3.6 + row * 2.5) : v3(side * 2.7, 0, -1.2 + row * 2.6);
  }

  load(p) {
    this.p = p;
    this.keys?.drop();
    this.keys = null;
    [...this.roots, ...this.tablets].forEach((t) => t.drop());
    this.spots.forEach((g) => (g.removeFromParent(), g.geometry.dispose()));
    this.roots = [];
    this.tablets = [];
    this.spots = [];
    this.targets = [];
    this.found = 0;
    this.picked = [];
    if (p.kind === "key") return this.furnish();
    this.stage = p.kind === "family" ? "words" : "root";
    this.roots = [0, 1, 2].map((i) => {
      const t = this.add(tile(1.5, 1.6, 0.4, p.kind === "family" ? face(p.root[i], LIT) : face("?", DARK)));
      t.rotation.x = FACING;
      t.position.copy(this.rootSpot(i));
      if (p.kind === "root") this.target({ id: "root" + i, size: [1.6, 1, 1.7], at: () => this.rootSpot(i), off: () => this.stage !== "root" || !this.picked[i], tap: () => this.unpick(i) });
      return t;
    });
    this.glow(0.12);
    if (p.kind === "family") this.lay(p.tablets);
    else {
      this.words = p.words.map((w, i) => {
        const t = this.tablet(w, 2.95);
        t.branch = i;
        t.used = true;
        t.position.copy(this.branch(i));
        return t;
      });
      const onto = (over, at) => (over ? /^root/.test(over.id) : at && at.z < (this.wide ? -1.2 : 0));
      this.keys = new Keys(this, p.letters, { at: () => ({ x: 0, z: this.wide ? -0.1 : 1.6 }), tap: (i) => this.letter(i), drag: true, onto, colors: STONE });
    }
    this.layout();
    this.on.camera();
  }
  show(w) {
    return this.p.bare ? strip(w) : w;
  }
  tablet(w, wide) {
    const t = this.add(tile(wide, 1.55, 0.35, wordFace(this.show(w), STONE), 256));
    t.rotation.x = FACING;
    t.w = w;
    this.tablets.push(t);
    return t;
  }
  lay(words) {
    const base = this.tablets.length;
    words.forEach((w, i) => {
      const t = this.tablet(w, 4.2);
      t.home = i;
      t.position.copy(this.tabletAt(i)).setY(5);
      this.fly(t, this.tabletAt(i), { dur: 0.5, delay: i * 0.05, arc: 0 });
      this.target({ id: "tablet" + i, size: [4.3, 0.8, 1.95], at: () => this.tabletAt(i), off: () => t.used, tap: () => this.bring(t), drag: () => t, onto: (over, at) => !over && at && at.z < (this.wide ? -1.2 : -0.4) });
    });
    // Tablets on the crystal come first in the list; their own places do not move.
    this.tabletAt0 = base;
  }
  glow(o) {
    this.shine.material.opacity = o;
  }

  riddle() {
    if (this.p.kind === "key") return ["crKey"];
    if (this.p.kind === "family") return ["crFamily"];
    return this.stage === "root" ? ["crRoot"] : ["crMore"];
  }
  howTo() {
    if (this.p.kind === "key") return { name: "crKey", list: [] };
    if (this.p.kind === "family") return { name: "crHowFamily", list: [["crHowFamily", this.rootSpot(1), 2.4]] };
    return { name: "crHowRoot", list: [["crHowRoot", this.keys ? this.keys.middle : this.rootSpot(1), 3.4]] };
  }

  // ---------- Words ----------
  async bring(t) {
    if (this.busy) return;
    const p = this.p;
    const fits = p.kind === "family" ? p.words.includes(t.w) : t.w === p.extra;
    this.busy = true;
    t.used = true;
    sfx.lift();
    const to = p.kind === "family" ? this.branch(this.found) : this.rootSpot(1).add(v3(0, 1.4, 0.6));
    await this.fly(t, fits ? to : this.rootSpot(1).add(v3(0, 0.8, 1.4)), { dur: 0.45, arc: 1, scale: fits && p.kind === "family" ? 0.72 : 1 });
    if (this.gone || this.p !== p) return;
    if (!fits) {
      await this.wobble(t, 0.12);
      if (this.gone) return;
      t.used = false;
      this.fly(t, this.tabletAt(t.home), { dur: 0.4, arc: 0.6, scale: 1 });
      const near = [...p.root].filter((c) => lettersIn(t.w).includes(c)).length === 2;
      return this.miss(near ? "near" : "far", { word: t.w });
    }
    this.light(t);
    if (p.kind === "root") return this.win([say("word." + t.w, t.w + "."), "praise" + Math.floor(Math.random() * 4)]);
    t.branch = this.found++;
    if (this.found === 3) return this.win([...p.words.map((w) => say("word." + w, w + ",")), "praise" + Math.floor(Math.random() * 4)]);
    this.busy = false;
    this.speak(say("word." + t.w, t.w + "."));
  }
  // The root letters shine inside the word.
  light(t) {
    sfx.fuse();
    t.redraw(wordFace(this.show(t.w), LIT, rootAt(t.w, this.p.root)));
    this.puff(t.position.clone(), 10);
    this.glow(0.2 + this.found * 0.18);
    this.big.scale.setScalar(2.1 + this.found * 0.12);
  }

  // ---------- Letters ----------
  letter(i) {
    if (this.busy) return;
    const at = [0, 1, 2].find((k) => !this.picked[k]);
    const t = this.keys.tiles[i];
    if (at === undefined || t.off) return;
    sfx.drop();
    t.off = true;
    this.picked[at] = { c: this.p.letters[i], key: i };
    this.fly(t, this.rootSpot(at).add(v3(0, 0.5, 0.2)), { dur: 0.3, arc: 0.7 });
    if (this.picked.filter(Boolean).length === 3) this.tryRoot();
  }
  unpick(i) {
    if (!this.picked[i] || this.busy) return;
    sfx.lift();
    this.home(i);
  }
  home(i) {
    const { key } = this.picked[i];
    const t = this.keys.tiles[key];
    t.off = false;
    this.picked[i] = null;
    this.fly(t, this.keys.spot(key), { dur: 0.35, arc: 0.6 });
  }
  async tryRoot() {
    const p = this.p;
    this.busy = true;
    await wait(0.6);
    if (this.gone || this.p !== p) return;
    const bad = [0, 1, 2].filter((i) => !p.root.includes(this.picked[i].c));
    if (bad.length) {
      bad.forEach((i) => this.wobble(this.keys.tiles[this.picked[i].key], 0.25));
      await wait(0.6);
      if (this.gone) return;
      bad.forEach((i) => this.home(i));
      return this.miss("extra", {});
    }
    await this.openRoot();
    if (this.gone) return;
    if (!p.tablets) return this.win([...p.words.map((w) => say("word." + w, w + ",")), "praise" + Math.floor(Math.random() * 4)]);
    if (this.showing) return;
    this.busy = false;
    this.speak("crMore");
  }
  // The root lights up in all three words; then more tablets may come.
  async openRoot() {
    this.stage = "more";
    this.keys.drop();
    this.keys = null;
    this.roots.forEach((t, i) => t.redraw(face(this.p.root[i], LIT)));
    this.found = 3;
    this.words.forEach((t) => this.light(t));
    if (this.p.tablets) this.lay(this.p.tablets);
    await wait(0.8);
  }

  // ---------- The key ----------
  furnish() {
    const p = this.p;
    this.board.redraw((c, w, h) => {
      plate(c, w, h, "#fff3d6", "#a8703c", 0.1);
      const size = Math.min(...p.lines.map((l) => {
        c.font = `800 ${h * 0.28}px ${FONT}`;
        return Math.min(1, (w * 0.88) / c.measureText(l).width);
      }));
      p.lines.forEach((l, i) => label(c, l, w / 2, h * (0.32 + i * 0.36), h * 0.28 * size, "#3a2e5c", { rtl: true }));
    });
    this.spots = p.spots.map(({ kind, color }, i) => {
      const g = this.add(mesh(FURNITURE[kind](HUE[color])));
      g.scale.setScalar(kind === "bed" ? 0.95 : 1.12);
      g.position.copy(this.spotAt(i));
      this.target({ id: "spot" + i, size: [3, 1.6, 2.2], at: () => this.spotAt(i).setY(0.6), off: () => g.empty, tap: () => this.search(i) });
      return g;
    });
    this.layout();
    this.on.camera();
  }
  async search(i, show = false) {
    if (this.busy && !show) return;
    this.busy = true;
    const g = this.spots[i];
    const at = this.spotAt(i);
    const right = i === this.p.answer;
    // He walks down the middle and turns to the hiding place.
    const mid = this.wide ? 5 : 0;
    const side = Math.sign(at.x - mid);
    this.hero.path = [{ x: mid, z: this.hero.pos.z }, { x: mid, z: at.z }, { x: mid + side * 0.7, z: at.z }];
    const far = Math.abs(this.hero.pos.z - at.z) + 1;
    await wait(Math.min(1.6, far / 5.2));
    if (this.gone) return;
    this.hero.face = side * (PI / 2);
    sfx.crack();
    const o = this.add(thing(right ? "מפתח" : "צפרדע"));
    o.position.copy(at).setY(0.4);
    o.scale.setScalar(0.3);
    this.fly(g, at.clone().add(v3(side * 0.4, 0.2, -0.5)), { dur: 0.4, arc: 0.7 });
    await this.fly(o, at.clone().add(v3(-side * 0.7, 0.3, 0.9)), { dur: 0.6, arc: 1.8, scale: right ? 1.1 : 0.75 });
    if (this.gone) return;
    if (right) {
      this.puff(o.position, 16);
      const spin = tween(1.6, (k) => (o.rotation.y = k * PI * 4), this);
      if (show) return spin;
      return this.win(async () => {
        await this.speak("crFound", "praise" + Math.floor(Math.random() * 4));
        o.removeFromParent();
      });
    }
    g.empty = true;
    this.speak("crFrog");
    sfx.sneeze();
    await tween(1.6, (k) => {
      o.position.y = 0.3 + Math.abs(Math.sin(k * PI * 4)) * 0.7;
      o.position.x -= side * 0.012;
    }, this);
    if (this.gone) return;
    o.removeFromParent();
    this.fly(g, at, { dur: 0.3, arc: 0.1 });
    this.miss("place", {});
  }

  // ---------- Help ----------
  look(info) {
    if (this.p.kind === "key") {
      this.point(this.board.position.clone().setY(0.4), 1.6);
      return this.speak("crThink");
    }
    if (this.stage === "root") {
      this.point(this.branch(1), 1.9);
      return this.speak(info ? "crExtra" : "crLookRoot");
    }
    this.point(this.rootSpot(1), 2.2);
    if (info?.word) return this.speak("crNotHere", say("word." + info.word, info.word + "."));
    this.speak("crLookFamily");
  }
  async firstStep() {
    const p = this.p;
    if (p.kind === "key") return void (await this.speak("signTogether", say("key", p.say)));
    // When one is missing, giving it would be the whole solution: two wrong ones go away instead.
    if (this.stage === "root") {
      if ([0, 1, 2].filter((i) => this.picked[i] && p.root.includes(this.picked[i].c)).length === 2) {
        await this.speak("crLookRoot");
        return this.clear(this.keys.tiles.filter((t, i) => !t.off && !p.root.includes(p.letters[i])));
      }
      await this.speak("crOneTogether");
      if (this.gone) return;
      [0, 1, 2].forEach((i) => this.picked[i] && !p.root.includes(this.picked[i].c) && this.home(i));
      const c = [...p.root].find((x) => !this.picked.some((k) => k?.c === x));
      this.busy = false;
      if (c) this.letter(p.letters.indexOf(c));
      return void (await wait(0.4));
    }
    if (p.kind === "root" || this.found === 2) {
      const right = p.kind === "root" ? [p.extra] : p.words;
      this.point(this.rootSpot(1), 2.2);
      await this.speak("crLookFamily");
      return this.clear(this.tablets.filter((t) => !t.used && !right.includes(t.w)));
    }
    await this.speak("crOneTogether");
    if (this.gone) return;
    const t = this.tablets.find((x) => !x.used && p.words.includes(x.w));
    this.busy = false;
    await this.bring(t);
  }
  // Sinks two of these stones into the floor, but always leaves a wrong one to think about.
  clear(list) {
    if (this.gone) return;
    list.slice(0, Math.min(2, list.length - 1)).forEach((t) => {
      t.off = t.used = t.gone = true;
      this.fly(t, t.position.clone().setY(-2), { arc: 0 });
    });
  }
  async demo() {
    const p = this.p;
    if (p.kind === "key") {
      await this.speak(say("key", p.say));
      if (this.gone) return;
      this.speak("signHere");
      return this.search(p.answer, true);
    }
    if (p.kind === "root") {
      this.showing = true;
      for (const c of p.root) {
        this.busy = false;
        this.picked.length < 2 || this.picked.filter(Boolean).length < 2 ? this.letter(p.letters.indexOf(c)) : null;
        await wait(0.5);
        if (this.gone) return;
      }
      this.busy = true;
      await this.openRoot();
      this.showing = false;
      if (this.gone) return;
      await this.speak(...p.words.map((w) => say("word." + w, w + ",")));
      if (this.gone || !p.tablets) return;
      await this.present(this.tablets.find((t) => t.w === p.extra), this.rootSpot(1).add(v3(0, 1.4, 0.6)), 1);
      return;
    }
    for (const w of p.words) {
      const t = this.tablets.find((x) => x.w === w);
      await this.present(t, this.branch(this.found), 0.72);
      if (this.gone) return;
      this.found++;
    }
  }
  async present(t, to, scale) {
    t.used = true;
    await this.fly(t, to, { dur: 0.6, arc: 1, scale });
    if (this.gone) return;
    this.light(t);
    await this.speak(say("word." + t.w, t.w + "."));
  }
  live(dt, t) {
    this.big.rotation.y = Math.sin(t * 0.4) * 0.2;
  }
  solution() {
    const p = this.p;
    if (p.kind === "key") return ["spot" + p.answer];
    if (this.stage === "root") return [...p.root].filter((c) => !this.picked.some((k) => k?.c === c)).map((c) => "key" + p.letters.indexOf(c));
    const list = p.kind === "family" ? p.words : [p.extra];
    return this.tablets.filter((t) => !t.used && list.includes(t.w)).map((t) => "tablet" + t.home);
  }
  wrong() {
    const p = this.p;
    if (p.kind === "key") return ["spot" + this.spots.findIndex((g, i) => i !== p.answer && !g.empty)];
    if (this.stage === "root") {
      const bad = p.letters.findIndex((c, i) => !p.root.includes(c) && !this.keys.tiles[i].off);
      const good = this.solution();
      return [...good.slice(0, good.length - 1), "key" + bad];
    }
    const list = p.kind === "family" ? p.words : [p.extra];
    return ["tablet" + this.tablets.find((t) => !t.used && !list.includes(t.w)).home];
  }
}

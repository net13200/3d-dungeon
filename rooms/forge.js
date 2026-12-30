// The Spell Forge: letter stones, an anvil and a hammer. Rules in puzzles/forge.js.
import * as THREE from "three";
import { Room, v3, PI, FACING } from "./room.js";
import { Keys } from "./keys.js";
import { check, find, letterName } from "../puzzles/forge.js";
import { ALEPHBET, FINALS, nounOf } from "../puzzles/spells.js";
import { mesh, glowing, part, box, block, cyl, cone, ico, tor, halo, tile, face, scorch } from "../js/kit.js";
import { tween, wait, ease } from "../js/engine.js";
import { say } from "../js/phrases.js";
import { sfx } from "../js/audio.js";
import { thing } from "../js/things.js";

const SLOT = { bg: "#4a3142", ink: "#ffdfc0", edge: "#a86a4a" };
const HOT = { bg: "#ffd9a0", ink: "#6e2f12", edge: "#ff8a3c" };
const BAD = { bg: "#ffb3a6", ink: "#7a1f1a", edge: "#e0483a" };
const letters = (w) => [...w.replace(" ", "")].map((c) => letterName(c)).join(", ");

export class Forge extends Room {
  build() {
    const hearth = [part(box(3.2, 3.4, 1.4), "#6e4a50", [0, 1.7, 0]), part(box(2, 1.6, 0.3), "#2a1420", [0, 1.2, 0.65]), part(cyl(0.9, 1.3, 2.6, 6), "#5e3d46", [0, 4.6, 0])].map((g) => g.translate(-6.2, 0, -8));
    const cauldron = [part(ico(0.85, 2), "#3d3550", [0, 0.75, 0], [0, 0, 0], [1, 0.85, 1]), part(tor(0.72, 0.1, 6, 20), "#5a4f74", [0, 1.32, 0], [PI / 2, 0, 0]), part(cyl(0.68, 0.68, 0.06, 18), "#8df0a0", [0, 1.3, 0])].map((g) => g.translate(5.9, 0, -6.6));
    this.hall({ back: -9.4, extra: [...hearth, ...cauldron] });
    const fire = this.add(glowing([part(cone(0.5, 1, 6), "#ff8a2e", [-6.2, 0.95, -7.1]), part(cone(0.3, 0.7, 5), "#ffe07a", [-6.2, 0.8, -6.95])]));
    this.fire = fire;
    const h = this.add(halo("#ff9a45", 6, 0.5));
    h.position.set(-6.2, 1.4, -6.6);
    this.torch(-1.2, 3, -9.2);
    this.torch(5.2, 3, -9.2);
    this.anvil = this.add(new THREE.Group());
    this.anvil.add(scorch(6.4, 4.6));
    this.anvil.add(mesh([part(block(2.2, 0.5, 1.1, 0.08), "#7d7893", [0, 1.15, 0]), part(cone(0.4, 1, 5), "#7d7893", [-1.5, 1.2, 0], [0, 0, PI / 2]), part(box(0.9, 0.6, 0.7), "#68637f", [0, 0.7, 0]), part(block(1.7, 0.4, 1, 0.06), "#59546e", [0, 0.22, 0])]));
    this.hammer = new THREE.Group();
    this.hammer.add(mesh([part(cyl(0.11, 0.13, 1.7, 7), "#a5673a", [0, 0, 0], [0, 0, PI / 2]), part(block(0.6, 1, 0.65, 0.06), "#c9c3dc", [-0.85, 0, 0]), part(box(0.64, 0.14, 0.69), "#ffc93c", [-0.85, 0, 0])]));
    this.hammer.position.set(0.95, 2.1, 0.2);
    this.anvil.add(this.hammer);
    this.glow = halo("#ffb04a", 4.4, 0);
    this.glow.position.y = 1.8;
    this.anvil.add(this.glow);
    this.shelf = [];
    this.slots = [];
  }
  layout() {
    const w = this.wide;
    this.door.position.set(w ? 1.4 : -2.7, 1.95, w ? -7.6 : -8.9);
    this.anvil.position.set(w ? -7.6 : 2, 0, w ? -2.9 : -6);
    const { x, z } = this.anvil.position;
    this.hero.place(w ? x - 1.6 : x + 2.3, w ? z - 2 : z - 0.4, w ? 0.5 : -0.9);
    this.pal.place(w ? x + 1.4 : x - 2.6, w ? z - 2 : z + 0.5, w ? -0.4 : 0.6);
    this.keys?.layout();
    this.slots.forEach((s, i) => s.position.copy(this.slotAt(i)));
    this.shelf.forEach((o, i) => o.position.copy(this.shelfAt(i)));
    this.place();
  }
  frame() {
    if (this.leaving) return this.leaveFrame();
    const z = (this.keys?.rows || 3) * 1.8;
    return { points: this.wide ? [v3(-9.4, 2.2, -3.6), v3(9, 2.2, -3.6), v3(-9.2, 0.4, -1 + z), v3(9, 0.4, -1 + z)] : [v3(-4.7, 3.7, -8.2), v3(4.7, 3.7, -8.2), v3(-4.8, 0.4, 0.5 + z), v3(4.8, 0.4, 0.5 + z)] };
  }
  shelfAt(i) {
    return this.wide ? v3(5.6 + i * 2, 0, -5.4) : v3(-4.1 + i * 1.7, 0, -5.2);
  }
  // Where letter i of the typed row lies: right to left, a second word in its own row.
  slotAt(i) {
    const row = this.row(i);
    const w = Math.min(1.36, 9.3 / Math.max(5, row.n));
    // Lying down there is room for two words side by side.
    if (this.wide) return v3(this.p.slots ? 1.7 + ((this.cells().length - 1) / 2 - i) * 1.3 : 8.6 - i * 1.3, 0.5, -2.7);
    const right = this.p.slots ? ((row.n - 1) / 2) * w : 4.65 - w / 2;
    return v3(right - row.k * w, 0.5, -2.7 + (this.two ? row.r * 1.75 - 0.9 : 0));
  }
  row(i) {
    const cells = this.cells();
    const space = cells.indexOf(" ");
    if (space < 0) return { r: 0, k: i, n: this.p.slots ? cells.length : 7 };
    return i < space ? { r: 0, k: i, n: this.p.slots ? space : 7 } : { r: 1, k: i - space - 1, n: this.p.slots ? cells.length - space - 1 : 7 };
  }
  cells() {
    return this.typed;
  }

  load(p) {
    this.p = p;
    this.two = p.w.includes(" ");
    this.x = find(p.w);
    // Limited stones: every letter has its slot. All letters: the row grows as he writes.
    this.typed = p.slots ? [...p.w].map((c) => (c === " " ? " " : null)) : [];
    this.keys?.drop();
    const labels = p.stones || [...ALEPHBET, ...FINALS, ...(this.two ? ["␣"] : [])];
    const onto = (over, at) => (over ? /^(slot|strike)/.test(over.id) : at && at.z < -0.6);
    this.keys = new Keys(this, labels, { cols: () => (this.wide ? 10 : 6), at: () => ({ x: 0, z: this.wide ? -0.2 : 1 }), tap: (i) => this.type(i), drag: true, onto, pitch: labels.length > 24 ? 1.65 : 1.56 });
    if (!this.hammerTarget) this.hammerTarget = this.target({ id: "strike", size: [3.4, 2.4, 2.2], at: () => this.anvil.position.clone().setY(1.2), tap: () => this.strike() });
    this.draw();
    this.on.camera();
  }
  text() {
    return this.typed.filter((c) => c !== null).map((c) => c.ch || c).join("");
  }
  draw(bad = -1) {
    this.slots.forEach((s) => s.drop());
    this.untarget((t) => /^slot/.test(t.id));
    this.slots = [];
    // Nobody says how many letters there are, so no empty place may follow the last
    // letter: it would look like one is missing. Only the start of a word is marked.
    const starts = !this.typed.length || this.typed.at(-1) === " ";
    const show = this.p.slots || !starts ? this.typed : [...this.typed, null];
    show.forEach((c, i) => {
      if (c === " ") return this.slots.push(new Blank());
      const keep = this.typed;
      this.typed = show; // the free slot counts for its row
      const t = this.add(tile(1.28, 1.34, 0.3, face(c ? c.ch : "", c ? (i === bad ? BAD : HOT) : SLOT)));
      t.rotation.x = FACING;
      t.position.copy(this.slotAt(i));
      this.typed = keep;
      this.slots.push(t);
      if (c) this.target({ id: "slot" + i, size: [1.36, 0.8, 1.7], at: () => this.slotAt(i), tap: () => this.back(i) });
    });
    const full = this.p.slots ? this.typed.every((c) => c) : this.typed.length > 1;
    this.full = full;
  }

  riddle() {
    // A caption would give the spelling away, so it shows the thing's picture.
    const w = say("w." + this.p.w, this.x.n + ".", this.x.e);
    const again = say("w." + this.p.w, this.x.n + ".", "");
    return this.two ? ["foSpell", w, again] : ["foWrite", w, say("s." + this.p.w, this.x.say, ""), again];
  }
  howTo() {
    const list = [["foHow", this.keys.middle, 3.6], ["foStrike", this.anvil.position, 1.9]];
    if (this.two && !this.p.slots) list.splice(1, 0, ["foSpace", this.keys.spot(27), 1]);
    return { name: this.two && !this.p.slots ? "foSpace" : "foHow", list };
  }

  type(i) {
    const label = this.keys.labels[i];
    const ch = label === "␣" ? " " : label;
    const limited = !!this.p.stones;
    let at = this.p.slots ? this.typed.indexOf(null) : this.typed.length;
    const full = at < 0 || (!this.p.slots && ch !== " " && this.row(at).k > 6);
    const t = this.keys.tiles[i];
    t.position.copy(this.keys.spot(i)); // it may have been dragged here
    if (full || (ch === " " && (!this.typed.length || this.typed.includes(" ")))) return sfx.tap();
    sfx.drop();
    this.typed[at] = ch === " " ? " " : { ch, key: i };
    if (limited) {
      t.off = true;
      t.visible = false;
    }
    this.draw();
    if (ch !== " ") {
      const s = this.slots[at];
      const to = s.position.clone();
      s.position.copy(this.keys.spot(i));
      this.fly(s, to, { dur: 0.28, arc: 0.8 });
    }
  }
  back(i) {
    const c = this.typed[i];
    if (!c) return;
    sfx.lift();
    if (this.p.stones) {
      const t = this.keys.tiles[c.key];
      t.off = false;
      t.visible = true;
    }
    if (this.p.slots) this.typed[i] = null;
    else this.typed.splice(i, 1);
    if (this.typed.at(-1) === " " && !this.p.slots && i === this.typed.length) this.typed.pop();
    this.draw();
  }
  clear() {
    this.typed.forEach((c, i) => c && c !== " " && this.p.slots && this.back(i));
    if (!this.p.slots) this.typed = [];
    this.draw();
  }
  async strike() {
    if (this.busy) return;
    const typed = this.p.slots ? this.typed.map((c) => (c === " " ? " " : c ? c.ch : "")).join("") : this.text();
    if (!typed.trim()) {
      this.pal.play("tumble");
      return this.speak("foEmpty");
    }
    this.busy = true;
    await this.swing();
    if (this.gone) return;
    const wrong = check(this.p, typed);
    if (!wrong) return this.win(() => this.made());
    if (wrong.at !== null) {
      // Letter places skip the space between two words.
      const at = wrong.at + (wrong.word ? 1 : 0);
      this.draw(at);
    }
    this.miss(wrong.kind, wrong);
  }
  async swing() {
    await tween(0.4, (k) => (this.hammer.rotation.z = -Math.sin(Math.min(1, k * 1.5) * PI * 0.5) * 1.1 + (k > 0.66 ? (k - 0.66) * 3.3 : 0)), this);
    this.hammer.rotation.z = 0;
    sfx.crack();
    this.puff(this.anvil.position.clone().setY(1.6), 18);
  }
  // The word becomes the thing itself and stays in the room.
  async made() {
    const o = this.add(thing(nounOf(this.p.w), this.x.color));
    const top = this.anvil.position.clone().setY(1.5);
    o.position.copy(top);
    o.scale.setScalar(0.1);
    tween(0.9, (k) => (this.glow.material.opacity = Math.sin(k * PI) * 0.9), this);
    this.fly(o, top.clone().add(v3(0, 0.5, 0.6)), { dur: 0.7, arc: 1.2, scale: 1.7 });
    tween(2.6, (k) => (o.rotation.y = Math.sin(k * PI * 2) * 0.7), this);
    this.hero.play();
    this.pal.play("happy");
    await this.speak("praise" + Math.floor(Math.random() * 4), say("w." + this.p.w, this.x.n + ":"), say("sp." + this.p.w, letters(this.p.w) + ".", [...this.p.w].join(" ") + "."));
    if (this.gone) return;
    if (this.shelf.length > 2) this.shelf.shift().removeFromParent();
    this.shelf.push(o);
    this.shelf.forEach((s, i) => this.fly(s, this.shelfAt(i), { dur: 0.6, arc: s === o ? 1.5 : 0.2, scale: 0.85 }));
    await wait(0.5);
  }

  // ---------- Help ----------
  look(info) {
    if (!info) {
      this.point(this.keys.middle, 3.6);
      return this.speak("foListen", this.riddle()[1]);
    }
    this.speak("almost", { missing: "foMissing", extra: "foExtra", final: "foFinal" }[info.kind] || (info.rule === "sound" ? "foSound" : "foOther"));
  }
  // The rule is explained as in Spelling-bee, and the right letter goes in.
  async firstStep(info) {
    const w = say("w." + this.p.w, this.x.n, this.x.e);
    const L = (c, end = "") => say("l." + c, letterName(c) + end, `${c}׳${end}`);
    const word = [...this.p.w];
    if (info?.at != null) {
      const { got, want, rule } = info;
      const at = info.at + (info.word ? 1 : 0);
      if (rule === "middle") await this.speak("foMiddle", L(want, "."));
      else if (rule === "end") await this.speak("foEnd", L(want, "."));
      else if (rule === "sound") await this.speak(L(got), "foLike", L(want, ","), "foBut", w, "foWe", L(want, "."));
      else await this.speak("foWe", L(want, "."));
      if (this.gone) return;
      this.fix(at, want);
      return;
    }
    await this.speak("startTogether");
    if (this.gone) return;
    this.clear();
    const n = Math.min(2, word.length - 1);
    for (let k = 0; k < n; k++) {
      this.type(this.keyOf(word[k]));
      this.speak(L(word[k], "."));
      await wait(0.8);
      if (this.gone) return;
    }
  }
  keyOf(ch) {
    const l = ch === " " ? "␣" : ch;
    return this.keys.labels.findIndex((x, i) => x === l && !this.keys.tiles[i].off);
  }
  fix(at, want) {
    const old = this.typed[at];
    if (this.p.stones) {
      // The right stone may be lying in a later slot.
      let k = this.keyOf(want);
      if (k < 0) {
        const j = this.typed.findIndex((c, i) => i !== at && c && c.ch === want && this.p.w[i] !== want);
        if (j >= 0) this.back(j);
        k = this.keyOf(want);
      }
      if (old) this.back(at);
      if (k < 0) return;
      this.keys.tiles[k].off = true;
      this.keys.tiles[k].visible = false;
      this.typed[at] = { ch: want, key: k };
    } else this.typed[at] = { ch: want, key: this.keyOf(want) };
    sfx.drop();
    this.draw();
  }
  async demo() {
    for (const c of this.p.w) {
      if (this.gone) return;
      if (c === " ") {
        if (!this.p.slots) this.type(this.keyOf(" "));
        await wait(0.3);
        continue;
      }
      this.type(this.keyOf(c));
      await this.speak(say("l." + c, letterName(c) + "."  , c));
    }
    await this.swing();
    if (!this.gone) await this.speak(say("w." + this.p.w, this.x.n + "."));
  }
  live(dt, t) {
    this.fire.scale.y = 1 + Math.sin(t * 9) * 0.06;
    if (!this.busy) this.glow.material.opacity = this.full ? 0.3 + Math.sin(t * 3) * 0.12 : 0;
  }
  solution() {
    this.clear();
    const used = new Set();
    const ids = [...this.p.w].filter((c) => c !== " " || !this.p.slots).map((c) => {
      const l = c === " " ? "␣" : c;
      const i = this.keys.labels.findIndex((x, k) => x === l && (!this.p.stones || !used.has(k)));
      used.add(i);
      return "key" + i;
    });
    return [...ids, "strike"];
  }
  wrong() {
    this.clear();
    return ["key" + this.keys.labels.findIndex((l) => l !== this.p.w[0] && l !== "␣"), "strike"];
  }
}
// Stands in the row where the space between two words is.
class Blank extends THREE.Object3D {
  drop() {}
}

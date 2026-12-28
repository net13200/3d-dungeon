// The Vanishing Stairs: number stones become steps. Rules in puzzles/stairs.js.
import { Room, v3, PI, FACING } from "./room.js";
import { check } from "../puzzles/stairs.js";
import { mesh, part, box, cyl, cone, ico, tile, face, sign, plate, label } from "../js/kit.js";
import { tween, wait, ease } from "../js/engine.js";
import { num } from "../js/phrases.js";
import { sfx } from "../js/audio.js";

const STEP = { bg: "#cfe0ff", ink: "#24406e", edge: "#7fa6e6" };
const GAP = { bg: "#2d3f69", ink: "#8fb4f5", edge: "#5f86c8" };
const DONE = { bg: "#ffe9a8", ink: "#6e4a12", edge: "#ffc93c" };
const STONE = { bg: "#e6e0f4", ink: "#3a2e5c", edge: "#a99cd0" };

export class Stairs extends Room {
  build() {
    const pillars = [-1, 1].flatMap((s) => [part(cyl(0.7, 0.85, 7, 8), "#6b84b4", [s * 6.6, 3.5, -7]), part(cone(0.9, 1.4, 8), "#4d6296", [s * 6.6, 7.6, -7])]);
    const clouds = [[-11.4, 0.2, 2.5], [11, 0.2, -0.4], [-9.6, 0.2, -3]].flatMap(([x, y, z]) => [0, 1, 2].map((i) => part(ico(0.55 - i * 0.12, 1), "#dfeaff", [x + i * 0.55 - 0.4, y + 0.3, z], [0, 0, 0], [1.2, 0.7, 1])));
    this.hall({ back: -9.4, extra: [...pillars, ...clouds], pillars: [] });
    this.torch(-1.6, 3, -9.2);
    this.torch(5.4, 3, -9.2);
    this.board = this.add(sign(5.2, 1.7, 480, () => {}, { transparent: true }));
    this.board.rotation.x = -0.75;
    this.steps = [];
    this.stones = [];
  }
  layout() {
    const w = this.wide;
    this.door.position.set(w ? 1 : 2.6, 1.95, -8.9);
    this.board.position.set(w ? -5.8 : -2.3, 2.6, w ? -5 : -7.2);
    if (this.p) {
      this.steps.forEach((s, i) => s.position.copy(this.stepAt(i)));
      this.stones.forEach((s, i) => !s.used && s.position.copy(this.stoneAt(i)));
      this.standOn(this.stage, true);
    }
    w ? this.carpet(0, 2, 17.2, 2.9) : this.carpet(0, 4.5, 9.3, 5.5);
    this.place();
  }
  frame() {
    if (this.leaving) return this.leaveFrame();
    return { points: this.wide ? [v3(-8.2, 3, -5.2), v3(8.2, 3.2, -5), v3(-8.2, 0, 3.2), v3(8.2, 0, 3.2)] : [v3(-4.8, 3.8, -8.4), v3(4.8, 3.8, -8.4), v3(-4.7, 0, 7), v3(4.7, 0, 7)] };
  }
  // He climbs from the left to the right, as numbers are read.
  stepAt(i) {
    const n = this.steps.length;
    const flat = this.p.kind === "hundred";
    const x = (i - (n - 1) / 2) * (flat ? 2.4 : this.wide ? 2.7 : 1.86);
    if (this.wide) return flat ? v3(x + 2, 0.6, -1.4) : v3(x, 0.5 + i * 0.32, -1 - i * 0.45);
    return flat ? v3(x, 0.6, -2.4) : v3(x, 0.5 + i * 0.5, -0.6 - i * 0.75);
  }
  stoneAt(i) {
    const cols = this.wide ? 6 : 3;
    const row = Math.floor(i / cols);
    const inRow = Math.min(cols, this.p.stones.length - row * cols);
    const x = ((i % cols) - (inRow - 1) / 2) * 2.7;
    return this.wide ? v3(x, 0.6, 2) : v3(x, 0.6, 3.2 + row * 2.6);
  }

  load(p) {
    this.p = p;
    this.told = p.told;
    [...this.steps, ...this.stones].forEach((s) => s.drop());
    const hundred = p.kind === "hundred";
    const cells = hundred ? [...p.seq, ...p.answer.map(() => null)] : p.seq.map((n, i) => (p.gaps.includes(i) ? null : n));
    this.open = cells.map((n, i) => (n === null ? i : -1)).filter((i) => i >= 0);
    this.placed = [];
    this.steps = cells.map((n, i) => {
      const t = this.add(tile(hundred ? 2.1 : 1.72, 1.5, 0.55, n === null ? face("?", GAP) : face(String(n), STEP)));
      t.rotation.x = FACING;
      t.castShadow = true;
      return t;
    });
    this.steps.forEach((t, i) => t.position.copy(this.stepAt(i)));
    this.stones = p.stones.map((n, i) => {
      const t = this.add(tile(2, 1.7, 0.5, face(String(n), STONE)));
      t.rotation.x = FACING;
      t.position.copy(this.stoneAt(i)).setY(6);
      t.n = n;
      this.fly(t, this.stoneAt(i), { dur: 0.5, delay: i * 0.05, arc: 0 });
      return t;
    });
    this.targets = [];
    this.stones.forEach((s, i) =>
      this.target({ id: "stone" + i, size: [2.3, 1.2, 2.2], at: () => this.stoneAt(i), off: () => s.used, tap: () => this.put(i), drag: () => s, onto: (over, at) => (over ? /^gap/.test(over.id) && this.choose(over.i) : at.z < (this.wide ? 0.6 : 1.6)) })
    );
    this.steps.forEach((s, i) => cells[i] === null && this.target({ id: "gap" + i, i, size: hundred || this.wide ? [2.3, 1.4, 2.2] : [1.84, 1.4, 1.9], at: () => this.stepAt(i), off: () => !this.open.includes(i), tap: () => this.choose(i) && this.mark() }));
    this.active = this.open[0];
    this.mark();
    this.drawBoard();
    this.stage = 0;
    this.standOn(this.ready(), true);
  }
  choose(i) {
    sfx.tap();
    this.active = i;
    return true;
  }
  mark() {
    this.open.forEach((i) => this.steps[i].redraw(face("?", { ...GAP, edge: i === this.active && this.open.length > 1 ? "#ffe27a" : GAP.edge })));
  }
  drawBoard() {
    const { p } = this;
    const shown = this.placed.map(String);
    const line = p.kind === "hundred" ? [...p.seq.map(String), ...shown, ...p.answer.slice(shown.length).map(() => "?")].join(" + ") + " = 100" : this.told ? `${p.step > 0 ? "+" : "−"} ${Math.abs(p.step)}` : "?  ?  ?";
    this.board.visible = p.kind === "hundred" || this.told;
    this.board.redraw((c, w, h) => {
      plate(c, w, h, "#fff6df", "#7fa6e6", 0.2);
      label(c, line, w / 2, h * 0.53, h * 0.6, "#24406e", { max: w * 0.88 });
    });
  }
  // The highest step he can reach: just before the first gap.
  ready() {
    return this.p.kind === "hundred" ? -1 : this.open.length ? this.open[0] - 1 : this.steps.length - 1;
  }
  standOn(i, now = false) {
    this.stage = i;
    const flat = this.p.kind === "hundred";
    const to = flat ? this.stepAt(0).add(v3(-0.4, 0, -2.4)).setY(0) : this.stepAt(Math.max(0, i)).add(v3(0, 0.55, -0.75));
    this.hero.path = [];
    this.hero.face = flat ? 0.3 : PI / 2 - 0.3;
    this.pal.place(flat ? to.x + 1.6 : this.stepAt(0).x - (this.wide ? 1.9 : 0.3), flat ? to.z : this.wide ? -0.6 : 1.35, 0.5);
    if (now) return this.hero.pos.copy(to);
    return this.fly(this.hero.group, to, { dur: 0.45, arc: 0.9 });
  }
  async climb() {
    const to = this.ready();
    while (this.stage < to && !this.gone) {
      await this.standOn(this.stage + 1);
      sfx.step();
    }
  }

  riddle() {
    const p = this.p;
    if (p.kind === "hundred") return p.seq.length ? [num(p.seq[0], "."), p.answer.length > 1 ? "stHundredTwo" : "stHundred"] : ["stHundredTwo"];
    const seq = p.seq.map((n, i) => (p.gaps.includes(i) ? { key: "gap", text: "…", show: "?" } : num(n, ",")));
    return [...seq, ...(this.told ? ["stDownBy", num(Math.abs(p.step), ".")] : []), { last: "stLast", middle: "stMiddle", two: "stTwo" }[p.kind]];
  }
  howTo() {
    return { name: "stHow", list: [["stHow", this.stoneAt(1).lerp(this.stoneAt(this.p.stones.length - 1).setX(this.stoneAt(1).x), 0.5).setX(0), 3.4]] };
  }

  async put(i) {
    const s = this.stones[i];
    if (s.used || this.busy) return;
    const p = this.p;
    const gap = this.active;
    const wrong = check(p, s.n, gap, this.placed);
    s.used = true;
    this.busy = true;
    const at = this.stepAt(gap).add(v3(0, 0.35, 0.2));
    await this.fly(s, at, { dur: 0.45, arc: 1.4, scale: 0.8 });
    if (this.gone || this.p !== p) return;
    if (wrong) return this.jelly(s, i, wrong);
    sfx.drop();
    s.visible = false;
    this.steps[gap].redraw(face(String(s.n), DONE));
    this.puff(at, 10);
    this.placed.push(s.n);
    this.open = this.open.filter((g) => g !== gap);
    this.active = this.open[0];
    this.mark();
    this.drawBoard();
    await this.climb();
    if (this.gone || this.p !== p) return;
    if (!this.open.length) return this.win(this.finale());
    this.busy = this.showing || false;
  }
  finale() {
    const p = this.p;
    const words = p.kind === "hundred" ? [num(100, "!")] : [];
    return ["praise" + Math.floor(Math.random() * 4), ...words];
  }
  // The wrong stone turns to jelly: he bounces on it and lands softly where he was.
  async jelly(s, i, wrong) {
    s.redraw(face(String(s.n), { bg: "#a8f0c0", ink: "#1f6b45", edge: "#5fd08c" }));
    this.wobble(s, 0.4);
    if (this.p.kind !== "hundred") {
      const back = this.hero.pos.clone();
      const over = this.stepAt(this.active).add(v3(0, 0.9, -0.5));
      await tween(0.7, (k) => {
        this.hero.pos.lerpVectors(back, over, Math.sin(k * PI) * 0.7);
        this.hero.pos.y += Math.abs(Math.sin(k * PI * 2)) * 0.8;
      }, this);
      this.hero.pos.copy(back);
    } else await wait(0.6);
    if (this.gone) return;
    s.used = false;
    s.redraw(face(String(s.n), STONE));
    await this.fly(s, this.stoneAt(i), { dur: 0.4, arc: 1, scale: 1 });
    if (this.gone) return;
    if (this.p.kind === "hundred" && this.placed.length) this.takeBack();
    this.miss(wrong.kind, wrong);
  }
  // On the landing both stones are chosen again.
  takeBack() {
    const p = this.p;
    this.stones.forEach((s, i) => {
      if (!s.used) return;
      s.used = false;
      s.visible = true;
      this.fly(s, this.stoneAt(i), { arc: 1, scale: 1 });
    });
    this.placed = [];
    this.open = p.answer.map((_, i) => p.seq.length + i);
    this.active = this.open[0];
    this.mark();
    this.drawBoard();
  }

  // ---------- Help ----------
  pair() {
    // Two neighbouring steps that are both there.
    const known = (i) => !this.p.gaps.includes(i);
    const i = this.p.seq.findIndex((_, k) => k && known(k) && known(k - 1));
    return i;
  }
  look(info) {
    if (this.p.kind === "hundred") {
      this.point(this.stepAt(0), 1.6);
      return this.speak(info?.kind === "tens" ? "stTens" : "stUnits");
    }
    this.point(this.stepAt(this.pair()).lerp(this.stepAt(this.pair() - 1), 0.5), 1.9);
    this.speak(info?.kind === "direction" ? "stDirection" : info?.kind === "order" ? "stOrder" : "stLook");
  }
  async firstStep() {
    const p = this.p;
    if (p.kind === "hundred") {
      if (p.answer.length > 1) {
        await this.speak("startTogether");
        if (!this.gone) await this.demoPut(p.answer[0]);
        return;
      }
      const a = p.seq[0];
      const up = (10 - (a % 10)) % 10;
      this.point(this.stepAt(0), 1.6);
      if (up) await this.speak(num(a), "stPlus", num(up), "stIs", num(a + up, "."));
      else await this.speak("stUnits");
      return;
    }
    this.told = true;
    this.drawBoard();
    const i = this.pair();
    this.point(this.stepAt(i), 1.4);
    await this.speak(num(p.seq[i - 1]), p.step < 0 ? "stMinus" : "stPlus", num(Math.abs(p.step)), "stIs", num(p.seq[i], "."));
  }
  async demoPut(n) {
    this.showing = true;
    this.busy = false;
    await this.put(this.stones.findIndex((s) => !s.used && s.n === n));
    this.showing = false;
  }
  async demo() {
    const p = this.p;
    const steps = p.kind === "hundred" ? p.answer : p.gaps.map((g) => p.seq[g]);
    for (let k = 0; k < steps.length; k++) {
      const n = steps[k];
      if (p.kind === "hundred") {
        const so = p.seq.concat(p.answer.slice(0, k)).reduce((a, b) => a + b, 0);
        await (so ? this.speak(num(so), "stPlus", num(n), "stIs", num(so + n, ".")) : this.speak("stFrom", num(n, ".")));
      } else {
        const g = p.gaps[k];
        this.point(this.stepAt(g ? g - 1 : 0), 1.4);
        await this.speak(num(p.seq[g - 1]), p.step < 0 ? "stMinus" : "stPlus", num(Math.abs(p.step)), "stIs", num(n, "."));
      }
      if (this.gone) return;
      await this.lay(n);
      if (this.gone) return;
    }
  }
  // Puts a stone down without winning.
  async lay(n) {
    const s = this.stones.find((x) => !x.used && x.n === n);
    const gap = this.active;
    s.used = true;
    await this.fly(s, this.stepAt(gap).add(v3(0, 0.35, 0.2)), { dur: 0.6, arc: 1.4, scale: 0.8 });
    if (this.gone) return;
    sfx.drop();
    s.visible = false;
    this.steps[gap].redraw(face(String(n), DONE));
    this.placed.push(n);
    this.open = this.open.filter((g) => g !== gap);
    this.active = this.open[0];
    this.drawBoard();
    await this.climb();
  }
  // For the tests: what to tap, from here, to solve it.
  solution() {
    const want = this.p.kind === "hundred" ? this.p.answer.filter((n) => !this.placed.includes(n)) : this.open.slice().sort((a, b) => a - b).map((g) => this.p.seq[g]);
    return want.map((n) => "stone" + this.stones.findIndex((s) => s.n === n));
  }
  wrong() {
    const bad = this.stones.findIndex((s) => !this.p.answer.includes(s.n));
    return this.p.kind === "hundred" && this.p.answer.length > 1 && !this.placed.length ? [this.solution()[0], "stone" + bad] : ["stone" + bad];
  }
}

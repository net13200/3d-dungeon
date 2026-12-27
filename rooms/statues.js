// The Statue Hall: a chessboard floor with friendly stone statues. Rules in puzzles/statues.js.
import * as THREE from "three";
import { Room, v3, PI } from "./room.js";
import { Play, sqOf } from "../puzzles/statues.js";
import { mesh, glowing, part, merge, box, block, cyl, cone, ico, tor, tile, sign, label, halo } from "../js/kit.js";
import { tween, wait, ease } from "../js/engine.js";
import { say } from "../js/phrases.js";
import { sfx } from "../js/audio.js";

const S = 1.16; // one square
const LIGHT = { a: "#fffaf0", b: "#d9c9a0", face: "#5a4630" };
const DARK = { a: "#6a4fa8", b: "#4a3580", face: "#f0e4ff" };
const eyes = (x, y, z, c, s = 0.045) => [-1, 1].map((k) => part(ico(s, 1), c, [k * x, y, z]));

/* Six shapes that differ from above as well: ball, horse, slit hat, square tower,
 * spiked crown, cross. Every statue has a small sleepy face. */
const SHAPES = {
  p: ({ a, b, face }) => [part(cyl(0.3, 0.36, 0.16, 12), b, [0, 0.08, 0]), part(cone(0.26, 0.5, 10), a, [0, 0.36, 0]), part(ico(0.23, 2), a, [0, 0.66, 0]), ...eyes(0.08, 0.7, 0.2, face, 0.035)],
  n: ({ a, b, face }) => [
    part(cyl(0.38, 0.44, 0.18, 12), b, [0, 0.09, 0]),
    part(block(0.34, 0.8, 0.42, 0.06), a, [0, 0.52, -0.1], [0.25, 0, 0]),
    part(block(0.32, 0.36, 0.78, 0.06), a, [0, 0.98, 0.18], [0.35, 0, 0]),
    part(box(0.12, 0.66, 0.16), b, [0, 0.8, -0.36], [0.25, 0, 0]),
    ...[-1, 1].map((k) => part(cone(0.09, 0.26, 4), a, [k * 0.11, 1.28, -0.1])),
    ...[-1, 1].map((k) => part(ico(0.05, 1), face, [k * 0.17, 1.08, 0.16])),
  ],
  b: ({ a, b, face }) => [part(cyl(0.36, 0.42, 0.18, 12), b, [0, 0.09, 0]), part(cyl(0.16, 0.3, 0.6, 10), a, [0, 0.46, 0]), part(ico(0.29, 2), a, [0, 0.98, 0], [0, 0, 0], [0.95, 1.4, 0.95]), part(box(0.1, 0.36, 0.4), b, [0.1, 1.18, 0.05], [0, 0, -0.6]), part(ico(0.09, 1), b, [0, 1.42, 0]), ...eyes(0.09, 0.92, 0.27, face)],
  r: ({ a, b, face }) => [part(cyl(0.4, 0.44, 0.18, 12), b, [0, 0.09, 0]), part(cyl(0.28, 0.34, 0.72, 12), a, [0, 0.52, 0]), part(box(0.76, 0.2, 0.76), a, [0, 0.96, 0]), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => part(box(0.24, 0.2, 0.24), a, [x * 0.26, 1.15, z * 0.26])), part(box(0.34, 0.04, 0.34), b, [0, 1.08, 0]), ...eyes(0.1, 0.72, 0.29, face)],
  q: ({ a, b, face }) => [part(cyl(0.42, 0.47, 0.18, 14), b, [0, 0.09, 0]), part(cyl(0.2, 0.36, 0.8, 12), a, [0, 0.58, 0]), part(cyl(0.38, 0.22, 0.3, 12), a, [0, 1.1, 0]), ...Array.from({ length: 7 }, (_, i) => part(ico(0.09, 1), "#ffc93c", [Math.cos((i * PI * 2) / 7) * 0.36, 1.32, Math.sin((i * PI * 2) / 7) * 0.36])), part(ico(0.14, 1), "#ffc93c", [0, 1.34, 0]), ...eyes(0.1, 0.94, 0.25, face)],
  k: ({ a, b, face }) => [part(cyl(0.43, 0.48, 0.2, 14), b, [0, 0.1, 0]), part(cyl(0.26, 0.38, 0.86, 12), a, [0, 0.62, 0]), part(cyl(0.36, 0.28, 0.24, 12), a, [0, 1.14, 0]), part(cyl(0.3, 0.3, 0.06, 12), b, [0, 1.28, 0]), part(box(0.16, 0.12, 0.62), "#ffc93c", [0, 1.38, 0]), part(box(0.56, 0.12, 0.16), "#ffc93c", [0, 1.38, -0.08]), ...eyes(0.11, 0.92, 0.32, face)],
};
const models = new Map();
const model = (type, white) => {
  const k = type + white;
  if (!models.has(k)) models.set(k, merge(SHAPES[type](white ? LIGHT : DARK)));
  return models.get(k);
};

export class Statues extends Room {
  get pitch() {
    return (72 * PI) / 180;
  }
  build() {
    const W = 4 * S;
    const g = [part(box(W * 2 + 1, 0.3, W * 2 + 1), "#5f5684", [0, -0.02, 0])];
    for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) g.push(part(box(S * 0.98, 0.12, S * 0.98), (r + f) % 2 ? "#8c7fb4" : "#e9e0f2", [(f - 3.5) * S, 0.12, (r - 3.5) * S]));
    this.hall({ back: -9.4, extra: [-1, 1].flatMap((s) => [part(cyl(0.6, 0.75, 6, 8), "#8d89b4", [s * 7, 3, -8]), part(box(1.8, 0.5, 1.6), "#a5a0c8", [s * 7, 6.1, -8])]) });
    this.boardMesh = this.add(mesh(g, { cast: false }));
    // Letters and numbers on the rim, as the hints name squares.
    this.rim = this.add(sign(8 * S + 1, 8 * S + 1, 900, () => {}, { transparent: true }));
    this.rim.rotation.x = -PI / 2;
    this.dots = this.add(new THREE.InstancedMesh(part(cyl(0.2, 0.2, 0.05, 14), "#ffffff"), new THREE.MeshBasicMaterial({ color: "#ffc93c" }), 30));
    this.dots.frustumCulled = false;
    this.dots.count = 0;
    this.pick = this.add(glowing([part(tor(0.5, 0.06, 5, 26), "#ffe27a", [0, 0, 0], [PI / 2, 0, 0])]));
    this.pick.visible = false;
    this.goal = this.add(glowing([part(tor(0.5, 0.06, 5, 26), "#7dffb0", [0, 0, 0], [PI / 2, 0, 0])]));
    this.goal.visible = false;
    this.group = this.add(new THREE.Group());
    this.group.position.y = 0.18;
    const arrow = (draw) => (c, w, h) => {
      c.fillStyle = "#fff6df";
      c.fillRect(0, 0, w, h);
      c.strokeStyle = c.fillStyle = "#5b4a94";
      c.lineWidth = w * 0.09;
      c.lineCap = "round";
      draw(c, w, h);
    };
    const back = (c, w, h) => {
      c.beginPath();
      c.arc(w * 0.52, h * 0.58, w * 0.22, PI * 1.05, PI * 0.45);
      c.stroke();
      c.beginPath();
      c.moveTo(w * 0.14, h * 0.5);
      c.lineTo(w * 0.32, h * 0.3);
      c.lineTo(w * 0.44, h * 0.56);
      c.fill();
    };
    const again = (c, w, h) => {
      c.beginPath();
      c.arc(w * 0.5, h * 0.5, w * 0.24, -PI * 0.25, PI * 1.35);
      c.stroke();
      c.beginPath();
      c.moveTo(w * 0.24, h * 0.16);
      c.lineTo(w * 0.52, h * 0.22);
      c.lineTo(w * 0.32, h * 0.44);
      c.fill();
    };
    this.undoStone = this.add(tile(1.9, 1.6, 0.4, arrow(back)));
    this.againStone = this.add(tile(1.9, 1.6, 0.4, arrow(again)));
    for (const s of [this.undoStone, this.againStone]) s.rotation.x = -1.25;
    this.statues = new Map();
    this.makeTargets();
  }
  makeTargets() {
    this.targets = [];
    for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
      const sq = r * 16 + f;
      this.target({ id: "sq" + sq, size: [S, 0.3, S], at: () => this.at(sq), tap: () => this.tapSq(sq), drag: () => (this.play?.mine(sq) ? this.statues.get(sq) : null), onto: (over) => over && /^sq/.test(over.id) && this.dropOn(sq, Number(over.id.slice(2))) });
    }
    this.target({ id: "undo", size: [2.1, 0.8, 1.8], at: () => this.undoStone.position, tap: () => this.undo() });
    this.target({ id: "again", size: [2.1, 0.8, 1.8], at: () => this.againStone.position, tap: () => this.again() });
  }
  layout() {
    const w = this.wide;
    this.door.position.set(w ? -7.6 : 2.7, 1.8, w ? -7.4 : -8.9);
    this.undoStone.position.set(w ? 7.2 : 2.2, 0.5, w ? 0.4 : 6.5);
    this.againStone.position.set(w ? 7.2 : -2.2, 0.5, w ? 2.9 : 6.5);
    this.hero.place(w ? -6.9 : -2.4, w ? 1.6 : -6.4, 0.4);
    this.pal.place(w ? -7.2 : -0.6, w ? 3.4 : -6.3, 0.2);
    this.place();
  }
  frame() {
    if (this.leaving) return this.leaveFrame();
    const W = 4 * S + 0.5;
    return { points: this.wide ? [v3(-W, 0.8, -W), v3(W, 0.8, -W), v3(-W, 0, W), v3(8.2, 0, W), v3(-7.8, 0, 2)] : [v3(-W, 1.2, -7.2), v3(W, 1.2, -7.2), v3(-W, 0, 7.4), v3(W, 0, 7.4)] };
  }
  // He always looks from his own side.
  at(sq) {
    const k = this.play && !this.play.white ? -1 : 1;
    return v3(((sq & 7) - 3.5) * S * k, 0.25, ((sq >> 4) - 3.5) * S * k);
  }

  load(p) {
    this.p = p;
    this.play = new Play(p.id);
    this.setPieces();
    this.select(null);
    this.goal.visible = false;
    this.dotsFor([]);
    this.place();
    this.rim.position.y = 0.2;
    this.rim.redraw((c, w) => {
      const m = w / (8 * S + 1);
      for (let i = 0; i < 8; i++) {
        const f = this.play.white ? i : 7 - i;
        label(c, "abcdefgh"[f], m * (0.5 + (i + 0.5) * S), w - m * 0.24, m * 0.42, "#ffffff");
        label(c, String(this.play.white ? 8 - i : i + 1), m * 0.24, m * (0.5 + (i + 0.5) * S), m * 0.42, "#ffffff");
      }
    });
  }
  setPieces() {
    this.group.clear();
    this.statues.clear();
    for (const { sq, type, white } of this.play.pieces()) {
      const m = new THREE.Mesh(model(type, white), STATUE);
      m.castShadow = true;
      m.scale.setScalar(1.06);
      m.position.copy(this.at(sq)).setY(0);
      m.rotation.y = white === this.play.white ? PI : 0;
      if (type === "n") m.rotation.y += white === this.play.white ? -0.9 : 0.9;
      else m.rotation.y = 0;
      this.group.add(m);
      this.statues.set(sq, m);
    }
  }
  riddle() {
    const p = this.play.p;
    return [this.play.white ? "suWhite" : "suBlack", say("chess." + p.id, p.he.prompt)];
  }
  howTo() {
    return { name: "suHow", list: [["suHow", v3(0, 0, 0), 2], ["suUndo", this.undoStone.position, 1.4]] };
  }

  select(sq) {
    this.sel = sq;
    this.pick.visible = sq !== null;
    if (sq === null) return this.dotsFor([]);
    this.pick.position.copy(this.at(sq)).setY(0.24);
    this.dotsFor(this.play.targets(sq));
  }
  dotsFor(list) {
    const o = new THREE.Object3D();
    list.forEach((sq, i) => {
      o.position.copy(this.at(sq)).setY(0.24);
      // Under a statue that can be taken the mark is wide enough to be seen.
      o.scale.setScalar(this.statues.has(sq) ? 2.6 : 1);
      o.scale.y = 1;
      o.updateMatrix();
      this.dots.setMatrixAt(i, o.matrix);
    });
    this.dots.count = list.length;
    this.dots.instanceMatrix.needsUpdate = true;
  }
  tapSq(sq) {
    if (this.busy) return;
    if (this.play.mine(sq) && sq !== this.sel) {
      sfx.lift();
      const m = this.statues.get(sq);
      this.fly(m, this.at(sq).setY(0), { dur: 0.25, arc: 0.35 });
      return this.select(sq);
    }
    if (this.sel === null || sq === this.sel) return this.select(null);
    if (!this.play.targets(this.sel).includes(sq)) return sfx.tap(), this.select(null);
    this.move(this.sel, sq);
  }
  // Dragging a statue: the drop chooses the square, then the tap below plays it.
  dropOn(from, to) {
    if (!this.play.targets(from).includes(to)) return false;
    this.sel = from;
    queueMicrotask(() => this.move(from, to));
    // The tap that follows a drop must not deselect.
    this.dropped = true;
    return true;
  }
  async move(from, to) {
    if (this.busy) return;
    this.busy = true;
    const play = this.play;
    this.select(null);
    this.goal.visible = false;
    const r = play.play(from, to);
    await this.slide(from, to);
    if (this.gone || this.play !== play) return;
    if (r === "solved") return this.win(() => this.bow());
    if (r.wrong) {
      this.pal.play("tumble");
      await this.speak({ stalemate: "suStale", check: "suCheck", slow: "suSlow", move: "suNot" }[r.wrong]);
      if (this.gone) return;
      play.undo();
      this.setPieces();
      return this.miss(r.wrong);
    }
    await wait(0.4);
    if (this.gone) return;
    play.make(r.reply);
    await this.slide(sqOf(r.reply, 0), sqOf(r.reply, 1));
    if (this.gone) return;
    if (play.p.goal === "moves" && play.moves.length >= play.p.solution.length) return this.win(() => this.bow());
    this.busy = false;
    this.speak("suGood");
  }
  // One statue slides; then the hall is set from the real board (castling, promotion, en passant).
  async slide(from, to) {
    const m = this.statues.get(from);
    const taken = this.statues.get(to);
    sfx.slide();
    if (taken) this.fly(taken, taken.position.clone().setY(-1.6), { dur: 0.4, arc: 0 });
    if (m) await this.fly(m, this.at(to).setY(0), { dur: 0.5, arc: 0.3 });
    if (!this.gone) this.setPieces();
  }
  undo() {
    if (this.busy) return;
    sfx.tap();
    if (this.play.moves.length < 2) return;
    this.play.undo();
    this.play.undo();
    this.setPieces();
    this.select(null);
  }
  again() {
    if (this.busy) return;
    sfx.tap();
    this.load(this.p);
  }
  async bow() {
    tween(2.2, (k) => {
      for (const m of this.statues.values()) m.rotation.x = Math.sin(Math.min(1, k * 1.6) * PI) * 0.45;
    }, this);
    await this.speak("praise" + Math.floor(Math.random() * 4), "suBow");
    for (const m of this.statues.values()) m.rotation.x = 0;
  }

  // ---------- Help: the riddle's own hint, then the first move, then all of it ----------
  look() {
    const p = this.play.p;
    this.pal.play("point");
    this.speak("suIdea", say("chessHint." + p.id, p.he.hint));
  }
  async firstStep() {
    const best = this.play.best();
    if (!best) return;
    const [from, to] = [sqOf(best, 0), sqOf(best, 1)];
    this.select(from);
    this.goal.position.copy(this.at(to)).setY(0.27);
    this.goal.visible = true;
    await this.speak("suStart");
  }
  async demo() {
    const play = this.play;
    for (let k = 0; k < 9; k++) {
      const u = play.best();
      if (!u || this.gone) return;
      const [from, to] = [sqOf(u, 0), sqOf(u, 1)];
      this.select(from);
      this.goal.position.copy(this.at(to)).setY(0.27);
      this.goal.visible = true;
      await wait(0.9);
      if (this.gone) return;
      this.select(null);
      const r = play.play(from, to);
      await this.slide(from, to);
      this.goal.visible = false;
      if (r === "solved" || !r.reply || this.gone) return;
      await wait(0.6);
      play.make(r.reply);
      await this.slide(sqOf(r.reply, 0), sqOf(r.reply, 1));
      await wait(0.4);
    }
  }
  solution() {
    const u = this.play.best();
    return ["sq" + sqOf(u, 0), "sq" + sqOf(u, 1)];
  }
  wrong() {
    const best = this.play.best();
    const all = this.play.p.accept || [];
    for (const { sq } of this.play.pieces())
      if (this.play.mine(sq))
        for (const to of this.play.targets(sq)) {
          const t = new Play(this.p.id);
          const r = t.play(sq, to);
          if (r?.wrong && !all.length) return ["sq" + sq, "sq" + to];
          if (r?.wrong) return ["sq" + sq, "sq" + to];
        }
    return ["sq" + best];
  }
}
const STATUE = new THREE.MeshLambertMaterial({ vertexColors: true });

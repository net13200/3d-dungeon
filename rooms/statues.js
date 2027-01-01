// The Statue Hall: a chessboard floor with friendly stone statues. Rules in puzzles/statues.js.
import * as THREE from "three";
import { Room, v3, PI } from "./room.js";
import { Play, sqOf, text } from "../puzzles/statues.js";
import { mesh, glowing, part, box, cyl, tor, tile, sign, label } from "../js/kit.js";
import { tween, wait, ease } from "../js/engine.js";
import { drawPiece } from "../js/pieces.js";
import { say } from "../js/phrases.js";
import { sfx } from "../js/audio.js";

const S = 1.16; // one square
const PITCH = (72 * PI) / 180; // the camera's angle here

// Every kind of statue is one picture, leaning back so that it faces the camera.
const looks = new Map();
function look(type, white) {
  const id = type + white;
  if (!looks.has(id)) {
    const c = document.createElement("canvas");
    c.width = c.height = 192;
    drawPiece(c.getContext("2d"), 192, type, white);
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    looks.set(id, new THREE.MeshBasicMaterial({ map, transparent: true, alphaTest: 0.05, toneMapped: false }));
  }
  return looks.get(id);
}
const SIZE = 1.34;
const CARD = new THREE.PlaneGeometry(SIZE, SIZE).rotateX(-PITCH).translate(0, 0.32, -0.02);

export class Statues extends Room {
  get pitch() {
    return PITCH;
  }
  build() {
    const W = 4 * S;
    const g = [part(box(W * 2 + 1, 0.3, W * 2 + 1), "#5f5684", [0, -0.02, 0])];
    for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) g.push(part(box(S * 0.98, 0.12, S * 0.98), (r + f) % 2 ? "#8c7fb4" : "#e9e0f2", [(f - 3.5) * S, 0.12, (r - 3.5) * S]));
    this.hall({ pillars: [], back: -9.4, extra: [-1, 1].flatMap((s) => [part(cyl(0.6, 0.75, 6, 8), "#8d89b4", [s * 7, 3, -8]), part(box(1.8, 0.5, 1.6), "#a5a0c8", [s * 7, 6.1, -8])]) });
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
    this.door.position.set(w ? -7.6 : 2.7, 1.95, w ? -7.4 : -8.9);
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
      const m = new THREE.Mesh(CARD, look(type, white));
      m.castShadow = true;
      m.position.copy(this.at(sq)).setY(0);
      this.group.add(m);
      this.statues.set(sq, m);
    }
  }
  riddle() {
    const p = this.play.p;
    return [this.play.white ? "suWhite" : "suBlack", say("chess." + p.id, text(p.id).prompt)];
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
  look(info) {
    if (info) return this.speak("suRetry");
    const p = this.play.p;
    this.pal.play("point");
    this.speak("suIdea", say("chessHint." + p.id, text(p.id).hint));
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
    return this.taps(sqOf(u, 0), sqOf(u, 1));
  }
  wrong() {
    for (const { sq } of this.play.pieces())
      if (this.play.mine(sq))
        for (const to of this.play.targets(sq)) {
          const t = new Play(this.p.id);
          const r = t.play(sq, to);
          if (r?.wrong) return this.taps(sq, to);
        }
    return [];
  }
  // A statue that a hint has already picked up needs no first tap.
  taps(from, to) {
    return (this.sel === from ? [to] : [from, to]).map((sq) => "sq" + sq);
  }
}

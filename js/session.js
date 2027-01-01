/* One chamber's play: which puzzle is next, what a miss or a hint does, and what
 * is remembered. Used by every room; knows nothing about 3D. */
import * as store from "./store.js";
import { record } from "./match.js";
import * as hints from "./hints.js";
import { newSeed } from "./rng.js";
import { PUZZLES_PER_CHAMBER } from "./config.js";

const seen = new Set(); // puzzles already met in this sitting
// A word used in one room of this sitting is not used in another: it would give itself away.
const usedBy = new Map();
const free = (p, id) => !p.uses || (usedBy.get(p.uses) || id) === id;

export class Session {
  // generate(ch, level, seed, index) → a puzzle with a `key`
  constructor(roomId, ch, generate) {
    this.id = roomId;
    this.ch = ch;
    this.generate = generate;
    const cur = this.cur;
    if (cur && cur.ch === ch) this.meet(cur.puzzle);
    else this.deal();
  }
  get room() {
    return store.state.rooms[this.id];
  }
  get cur() {
    return this.room.current;
  }
  set cur(c) {
    this.room.current = c;
  }
  get index() {
    return this.room.solved[this.ch];
  }
  meet(p) {
    seen.add(p.key);
    if (p.uses) usedBy.set(p.uses, this.id);
  }
  // A new puzzle: a missed one from an earlier day once per round, else a fresh one.
  deal(similarTo = null) {
    const room = this.room;
    const lv = store.levelOf(this.id, this.ch);
    const fits = (p) => (room.fixed[this.ch] ? p.lv === lv : p.lv <= lv);
    let puzzle = null;
    if (!similarTo && this.index === 1) {
      const i = room.due.findIndex((d) => d.puzzle.ch === this.ch && d.session < store.state.session && fits(d.puzzle) && !seen.has(d.puzzle.key) && free(d.puzzle, this.id));
      if (i >= 0) puzzle = room.due.splice(i, 1)[0].puzzle;
    }
    for (let i = 0; !puzzle; i++) {
      const p = this.generate(this.ch, lv, newSeed(), this.index);
      if ((!seen.has(p.key) && free(p, this.id) && (!similarTo || p.kind === similarTo.kind)) || i > 300) puzzle = p;
    }
    this.meet(puzzle);
    this.cur = { ch: this.ch, puzzle, misses: 0, help: 0, kinds: [] };
    store.save();
    return puzzle;
  }
  /* What to show: 1 look here, 2 first step, 3 whole solution. A hint moves one stage on. A miss only
   * explains the mistake, so guessing is no way around the wait; the third shows the solution. */
  miss(kind) {
    this.cur.misses++;
    if (!this.cur.kinds.includes(kind)) this.cur.kinds.push(kind);
    store.save();
    return this.cur.misses >= 3 ? 3 : 1;
  }
  // A mistake worth remembering that is not a miss.
  note(kind) {
    if (kind && !this.cur.kinds.includes(kind)) this.cur.kinds.push(kind);
  }
  hint() {
    this.cur.help = Math.min(3, this.cur.help + 1);
    store.save();
    return this.cur.help;
  }
  finish(shown) {
    const { puzzle, misses, help, kinds } = this.cur;
    const first = !shown && misses === 0 && help < 2;
    if (!shown && !help) hints.sooner();
    const room = this.room;
    // At a level the parent chose, nothing is learned about the level he would play by himself.
    if (!room.fixed[this.ch]) room.match = record(room.match, { first, shown });
    store.log({ r: this.id, ch: this.ch, lv: puzzle.lv, k: puzzle.key, first, shown, kinds });
    room.due = room.due.filter((d) => d.puzzle.key !== puzzle.key);
    if (!first) room.due.push({ puzzle, session: store.state.session });
    if (room.due.length > 30) room.due.shift();
  }
  // The whole solution was shown: a similar new puzzle takes its place.
  shown() {
    const old = this.cur.puzzle;
    this.finish(true);
    return this.deal(old);
  }
  // Returns { done, scale, item }: chamber finished, scale just earned, cosmetic just earned.
  solved() {
    const had = store.hasScale(this.id);
    this.finish(false);
    const room = this.room;
    room.solved[this.ch]++;
    this.cur = null;
    const out = { done: false, scale: false, item: false };
    if (room.solved[this.ch] >= PUZZLES_PER_CHAMBER) {
      room.solved[this.ch] = 0;
      room.wins[this.ch]++;
      out.done = true;
      out.scale = !had && store.hasScale(this.id);
      const item = this.id + "-treasure";
      if (this.ch === "treasure" && !store.state.items.includes(item)) {
        store.state.items.push(item);
        out.item = true;
      }
    }
    store.save();
    return out;
  }
}

// One puzzle at a bell of the great dragon. It is matched and logged like the others.
export class Single extends Session {
  get single() {
    return true;
  }
  get cur() {
    return store.state.finale.cur[this.id] || null;
  }
  set cur(c) {
    store.state.finale.cur[this.id] = c;
  }
  get index() {
    return 0;
  }
  solved() {
    this.finish(false);
    this.cur = null;
    const { bells } = store.state.finale;
    if (!bells.includes(this.id)) bells.push(this.id);
    store.save();
    return { done: true, scale: false, item: false };
  }
}

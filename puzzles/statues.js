/* The Statue Hall: Sugi Chess riddles, with its engine and riddle file unchanged
 * (puzzles/chess/). Only Explorer riddles and five gentle Master ones, as the
 * design says; never Beginner or Jōmon Sugi. */
import "./chess/engine.js";
import "./chess/puzzles.js";
import { TEXT } from "./chesstext.js";
import { rng } from "../js/rng.js";
import { MAX_LEVEL } from "../js/config.js";

const E = globalThis.SugiChess;
export const ALL = globalThis.SugiPuzzles.PUZZLES;
export const CATS = globalThis.SugiPuzzles.CATEGORIES;
export const riddle = (id) => ALL.find((p) => p.id === id);
export const text = (id) => ({ title: TEXT[id][0], prompt: TEXT[id][1], hint: TEXT[id][2] });

const ids = (s) => s.split(" ");
export const POOLS = {
  door: ids("doublecheck queenfork pinqueen hiddenrook rookskewer opposition square kingfirst pawnfirst"),
  twist: ids("legal opera boden anastasia battery waiting stafford quietknight bishopdoor knightaside kingapproach"),
  treasure: ids("anastasia3 rookking3 nostalemate3 queenbox breakthrough"),
};
// The lists are short, so a level chooses which part of a pool comes up.
export const LEVELS = {
  door: [
    { ids: ids("doublecheck queenfork rookskewer pinqueen hiddenrook"), d: "מזלגות, ריתוקים ושח כפול", ex: "מזלג מלכה" },
    { ids: POOLS.door, d: "כל חידות הטקטיקה והסיומים", ex: "ריבוע הפיון" },
    { ids: ids("hiddenrook pinqueen opposition square kingfirst pawnfirst"), d: "בעיקר סיומים עם מלך ופיון", ex: "אופוזיציה" },
    { ids: ids("opposition square kingfirst pawnfirst hiddenrook"), d: "סיומים שבהם רק מהלך אחד נכון", ex: "המלך הולך קודם" },
  ],
  twist: [
    { ids: ids("battery kingapproach opera anastasia waiting"), d: "מט בשניים, רובו עם שח", ex: "צריחים בטור" },
    { ids: ids("battery kingapproach opera anastasia waiting legal bishopdoor knightaside"), d: "מט בשניים", ex: "מהלך המתנה" },
    { ids: POOLS.twist, d: "כל חידות המט בשניים, גם בשחור", ex: "המט של בודן" },
    { ids: ids("legal boden stafford quietknight bishopdoor knightaside waiting"), d: "מהלכים שקטים והקרבות", ex: "פרש שקט" },
  ],
  treasure: [
    { ids: ids("anastasia3 rookking3 queenbox"), d: "מט בשלושה, מעט כלים", ex: "אנסטסיה בשלושה" },
    { ids: ids("anastasia3 rookking3 queenbox nostalemate3"), d: "מט בשלושה", ex: "הקופסה של המלכה" },
    { ids: POOLS.treasure, d: "מט בשלושה ופריצת פיונים", ex: "פריצת פיונים" },
    { ids: ids("rookking3 queenbox nostalemate3 breakthrough"), d: "מהלכים שקטים, בלי שח בהתחלה", ex: "לדחוק בלי פט" },
  ],
};
export const MISTAKES = { move: "מהלך אחר", stalemate: "פט במקום מט", check: "שח שאינו מט", slow: "המט לא מגיע בזמן" };

export function generate(ch, lv, seed) {
  lv = Math.max(1, Math.min(MAX_LEVEL, lv));
  const id = rng(seed).pick(LEVELS[ch][lv - 1].ids);
  return { ch, lv, kind: "chess", id, key: "chess:" + id };
}

/* One riddle being played. The rules follow Chess/app.js (puzzleMove): in "moves"
 * riddles the listed line counts; in mate riddles any mate in time counts. */
export class Play {
  constructor(id) {
    this.p = riddle(id);
    this.chess = new E.Chess(this.p.fen);
    this.white = this.chess.turn === E.WHITE;
    this.moves = [];
    this.off = false; // left the listed line with a move that is accepted too
  }
  // [{ sq, type: "p n b r q k", white }]
  pieces() {
    const out = [];
    for (let s = 0; s < 128; s++) if (!(s & 0x88) && this.chess.board[s]) out.push({ sq: s, type: E.PIECE_CHARS[E.typeOf(this.chess.board[s])], white: E.colorOf(this.chess.board[s]) === E.WHITE });
    return out;
  }
  mine(sq) {
    const p = this.chess.board[sq];
    return !!p && E.colorOf(p) === this.chess.turn;
  }
  targets(sq) {
    return [...new Set(this.chess.legalMoves().filter((m) => m.from === sq).map((m) => m.to))];
  }
  get onLine() {
    return this.moves.every((u, i) => u === this.p.solution[i]);
  }
  get left() {
    return this.p.mateIn - Math.ceil(this.moves.length / 2);
  }
  // The next right move, for hints and the solution.
  best() {
    if (this.onLine && this.p.solution[this.moves.length]) return this.p.solution[this.moves.length];
    const m = this.p.goal === "mate" ? E.mateMoves(this.chess, this.left)[0] : null;
    return m ? E.uciOf(m) : null;
  }
  make(uci) {
    this.chess.make(this.chess.moveFromUci(uci));
    this.moves.push(uci);
  }
  undo() {
    this.chess.unmake();
    this.moves.pop();
  }
  /* Plays his move. "solved", { reply } or { wrong: kind }. A wrong move stays on
   * the board, so it can be seen, until undo() is called. */
  play(from, to) {
    const m = this.chess.legalMoves().filter((x) => x.from === from && x.to === to).map(E.uciOf);
    if (!m.length) return null;
    const step = this.moves.length;
    const expected = this.p.solution[step];
    const uci = m.find((u) => u === expected) || m.find((u) => /q$/.test(u)) || m[0];
    const line = this.onLine;
    this.make(uci);
    if (this.p.goal === "moves") {
      if (step === 0 && uci !== expected && (this.p.accept || []).includes(uci)) return "solved";
      if (uci !== expected) return { wrong: "move" };
      return this.moves.length >= this.p.solution.length ? "solved" : { reply: this.p.solution[this.moves.length] };
    }
    if (this.chess.isCheckmate()) return "solved";
    if (this.chess.status().reason === "stalemate") return { wrong: "stalemate" };
    const left = this.left;
    const main = line && uci === expected && this.p.solution[this.moves.length];
    if (left >= 1 && (main || (left <= 2 && E.forcesMate(this.chess, left)))) {
      const reply = main && this.chess.moveFromUci(main) ? main : E.uciOf(E.bestDefence(this.chess, left));
      return { reply };
    }
    return { wrong: this.chess.inCheck() ? "check" : "slow" };
  }
}
export const sqOf = (uci, k) => E.parseSq(uci.slice(k * 2, k * 2 + 2));

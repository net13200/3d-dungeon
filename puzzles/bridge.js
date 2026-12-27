/* The Firefly Bridge: guess the letters of a hidden word.
 *   { ch, lv, kind, w, flies, clue, open, uses, key }
 *   flies  how many wrong letters until all fireflies sleep
 *   clue   false: the category is not said
 *   open   letters that are open from the start */
import { rng } from "../js/rng.js";
import { MAX_LEVEL } from "../js/config.js";
import { WORDS, SPELLS, nounOf, base, soundsAlike } from "./spells.js";

export const LEVELS = {
  door: [
    { flies: 8, open: true, d: "8 גחליליות, ואות אחת כבר גלויה", ex: "מפתח" },
    { flies: 8, d: "8 גחליליות, כמו באיש תלוי", ex: "חלון" },
    { flies: 7, d: "7 גחליליות", ex: "ארמון" },
    { flies: 6, d: "6 גחליליות", ex: "טלפון" },
  ],
  twist: [
    { flies: 7, d: "7 גחליליות", ex: "שעון" },
    { flies: 6, d: "6 גחליליות", ex: "סרגל" },
    { flies: 5, d: "5 גחליליות", ex: "ארנב" },
    { flies: 4, d: "4 גחליליות", ex: "מטוס" },
  ],
  treasure: [
    { flies: 6, spell: true, clue: true, d: "שתי מילים, 6 גחליליות, עם רמז", ex: "כובע אדום" },
    { flies: 6, d: "6 גחליליות, בלי רמז", ex: "קשת" },
    { flies: 6, spell: true, d: "שתי מילים, 6 גחליליות, בלי רמז", ex: "חתול לבן" },
    { flies: 5, spell: true, d: "שתי מילים, 5 גחליליות, בלי רמז", ex: "שולחן ירוק" },
  ],
};
export const MISTAKES = {};
export const mistakeText = (k) => (k.includes(">") ? `${k[0]} במקום ${k[2]}` : k);

export function generate(ch, lv, seed) {
  lv = Math.max(1, Math.min(MAX_LEVEL, lv));
  const L = LEVELS[ch][lv - 1];
  const r = rng(seed);
  const list = L.spell ? SPELLS.filter((x) => x.w.length <= 10) : WORDS;
  const { w } = r.pick(list);
  const letters = lettersOf(w);
  return { ch, lv, kind: L.spell ? "spell" : "word", w, flies: L.flies, clue: ch !== "treasure" || !!L.clue, open: L.open ? [r.pick(letters)] : [], uses: "w:" + nounOf(w), key: "bridge:" + w };
}
// The different letters to guess. מ also opens ם.
export const lettersOf = (w) => [...new Set([...w.replace(" ", "")].map(base))];

export class Round {
  constructor(p, guessed = []) {
    this.p = p;
    this.letters = lettersOf(p.w);
    this.guessed = [...new Set([...p.open, ...guessed])];
  }
  get misses() {
    return this.guessed.filter((c) => !this.letters.includes(c)).length;
  }
  get left() {
    return Math.max(0, this.p.flies - this.misses);
  }
  get won() {
    return this.letters.every((c) => this.guessed.includes(c));
  }
  get lost() {
    return !this.won && this.left === 0;
  }
  shown(ch) {
    return this.guessed.includes(base(ch));
  }
  // { hit, again, mix }: mix "ט>ת" when a same-sounding letter was meant
  guess(c) {
    if (this.guessed.includes(c)) return { again: true };
    this.guessed.push(c);
    if (this.letters.includes(c)) return { hit: true };
    const rival = this.letters.find((l) => soundsAlike(c, l) && !this.guessed.includes(l));
    return { hit: false, mix: rival ? `${c}>${rival}` : null };
  }
  next() {
    return this.letters.find((c) => !this.guessed.includes(c)) || null;
  }
}

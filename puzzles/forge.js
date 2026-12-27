/* The Spell Forge: he hears a word and writes it with letter stones.
 *   { ch, lv, kind: "word" | "spell", w, stones, slots, uses, key }
 *   stones  a limited set, or null: all 27 letters are there
 *   slots   true: the anvil shows how many letters */
import { rng } from "../js/rng.js";
import { MAX_LEVEL } from "../js/config.js";
import { WORDS, SPELLS, find, nounOf, base, FINALS, SOUND_ALIKE, LOOK_ALIKE, soundsAlike, letterName } from "./spells.js";

export const LEVELS = {
  door: [
    { min: 3, max: 4, traps: 2, d: "מילים של 3–4 אותיות, מעט אותיות מבלבלות", ex: "פרח" },
    { min: 3, max: 7, traps: 4, d: "כל המילים, עם אותיות שנשמעות אותו דבר", ex: "כובע" },
    { min: 4, max: 7, traps: 7, d: "הרבה אותיות מבלבלות ואותיות סופיות", ex: "טבעת" },
    { min: 5, max: 7, traps: 9, d: "מילים ארוכות והרבה אותיות מבלבלות", ex: "אוטובוס" },
  ],
  twist: [
    { min: 3, max: 4, d: "כל אותיות האלף־בית, מילים קצרות", ex: "ענן" },
    { min: 3, max: 5, d: "כל האותיות, בלי לדעת כמה אותיות במילה", ex: "שולחן" },
    { min: 4, max: 7, d: "כל האותיות, גם מילים ארוכות", ex: "צפרדע" },
    { min: 5, max: 7, d: "כל האותיות, רק מילים ארוכות", ex: "עגבנייה" },
  ],
  treasure: [
    { min: 3, max: 4, traps: 2, d: "לחש של שתי מילים, מעט אותיות", ex: "כובע אדום" },
    { min: 3, max: 5, traps: 5, d: "לחש של שתי מילים, עם אותיות מבלבלות", ex: "מחברת כחולה" },
    { min: 3, max: 5, d: "לחש של שתי מילים, כל האותיות", ex: "שעון צהוב" },
    { min: 5, max: 7, d: "לחש עם מילים ארוכות, כל האותיות", ex: "אוטובוס סגול" },
  ],
};
export const MISTAKES = { final: "אות סופית", missing: "חסרה אות", extra: "אות מיותרת", letter: "אות אחרת" };

const shuffle = (r, l) => l.map((x) => [r.next(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
const other = (ch) => (FINALS.includes(ch) ? base(ch) : { כ: "ך", מ: "ם", נ: "ן", פ: "ף", צ: "ץ" }[ch]);

export function generate(ch, lv, seed) {
  lv = Math.max(1, Math.min(MAX_LEVEL, lv));
  const L = LEVELS[ch][lv - 1];
  const r = rng(seed);
  const list = (ch === "treasure" ? SPELLS : WORDS).filter((x) => nounOf(x.w).length >= L.min && nounOf(x.w).length <= L.max);
  const { w } = r.pick(list);
  let stones = null;
  if (L.traps) {
    const own = [...w.replace(" ", "")];
    const strong = shuffle(r, [...new Set(own.flatMap((c) => [...(SOUND_ALIKE[base(c)] || []), other(c)]))].filter((c) => c && !own.includes(c)));
    const weak = shuffle(r, [...new Set(own.flatMap((c) => LOOK_ALIKE[c] || []))].filter((c) => !own.includes(c) && !strong.includes(c)));
    const rest = shuffle(r, [..."אבגדהוחטילמנסעפקרשת"].filter((c) => !own.includes(c) && !strong.includes(c) && !weak.includes(c)));
    stones = shuffle(r, [...own, ...[...strong, ...weak, ...rest].slice(0, L.traps)]);
  }
  return { ch, lv, kind: ch === "treasure" ? "spell" : "word", w, stones, slots: !!L.traps, uses: "w:" + nounOf(w), key: "forge:" + w };
}

/* Compares what he wrote with the word, as Spelling-bee does. null = right.
 *   { kind, at, got, want, rule }  rule: "middle" | "end" | "sound" | null */
export function check(p, typed) {
  if (typed === p.w) return null;
  const A = typed.split(" ");
  const B = p.w.split(" ");
  let from = 0;
  for (let i = 0; i < B.length; i++) {
    const a = [...(A[i] || "")];
    const b = [...B[i]];
    if (a.join("") !== B[i]) {
      if (a.length !== b.length) return { kind: a.length < b.length ? "missing" : "extra", at: null, word: i, rule: null };
      const k = b.findIndex((c, j) => a[j] !== c);
      const [got, want] = [a[k], b[k]];
      if (base(got) === base(want)) return { kind: "final", at: from + k, word: i, got, want, rule: want === base(want) ? "middle" : "end" };
      return { kind: `${got}>${want}`, at: from + k, word: i, got, want, rule: soundsAlike(base(got), base(want)) ? "sound" : null };
    }
    from += b.length;
  }
  return { kind: "letter", at: null, word: 0, rule: null };
}
// "ט instead of ת", for the parents' area
export const mistakeText = (k) => MISTAKES[k] || (k.includes(">") ? `${k[0]} במקום ${k[2]}` : k);
export { find, letterName };

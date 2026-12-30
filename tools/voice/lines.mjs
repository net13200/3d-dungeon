/* Every Hebrew line the game can say, so that each has a clip: node tools/voice/lines.mjs > lines.json
 * { key: the words as the game looks them up, say: what the voice reads, pack, after: silence after it, in seconds } */
import { pathToFileURL } from "node:url";
import { PHRASES } from "../../js/phrases.js";
import { words } from "../../js/numbers.js";
import { keyOf } from "../../js/voice.js";
import { PUZZLES } from "../../puzzles/index.js";
import { generate as sign } from "../../puzzles/sign.js";
import { WORDS, SPELLS, CATEGORIES, LETTERS, letterName } from "../../puzzles/spells.js";
import { FAMILIES } from "../../puzzles/families.js";
import { TEXT } from "../../puzzles/chesstext.js";
import { spoken } from "./say.mjs";

export const PACKS = ["main", "m", "f", "words", "crystals", "chess"];
const TRIES = 4000; // puzzles tried for the sentences that are put together at random

export function lines() {
  const out = new Map();
  const add = (pack, text, after = 0.12) => {
    const key = keyOf(text);
    if (!key) throw new Error("empty line in " + pack);
    if (!out.has(key)) out.set(key, { key, say: spoken(text), pack, after });
  };
  const sentence = (t) => (/[.!?]$/.test(t) ? 0.22 : 0.06);

  for (const p of Object.values(PHRASES)) {
    if (typeof p.t === "string") add("main", p.t, sentence(p.t));
    else for (const g of ["m", "f"]) add(p.t.m === p.t.f ? "main" : g, p.t[g], sentence(p.t[g]));
  }
  add("main", "…", 0.5); // the missing number of a row
  // "Each step is smaller by five": the short word is said together with its number.
  const by = new Set();
  for (const ch of ["door", "twist", "treasure"])
    for (let lv = 1; lv <= 4; lv++) for (let s = 0; s < 800; s++) by.add(Math.abs(PUZZLES.stairs.generate(ch, lv, s).step || 0));
  by.delete(0);
  for (const n of [...by].sort((a, b) => a - b)) add("main", `${PHRASES.stDownBy.t} ${words(n)}.`, 0.22);

  // Numbers up to 999: the hundreds and the rest are two clips, played as one.
  for (let n = 0; n < 100; n++) add("main", words(n) + ".");
  for (let h = 100; h < 1000; h += 100) add("main", words(h) + ".", 0.02);
  for (let n = 1; n < 100; n++) if (n < 20 || n % 10 === 0) add("main", words(100 + n).slice(words(100).length + 1) + ".");

  for (let lv = 1; lv <= 4; lv++)
    for (let s = 0; s < TRIES; s++) {
      for (const x of sign(lv, s).say.match(/[^.:]+[.:]/g)) add("main", x.trim(), 0.25);
      for (const x of PUZZLES.crystals.generate("treasure", lv, s).say.match(/[^.]+\./g)) add("crystals", x.trim(), 0.25);
    }
  for (const f of FAMILIES) for (const w of [...f.words, ...f.near]) add("crystals", w + ".", 0.2);

  for (const c of Object.keys(LETTERS)) add("words", letterName(c) + ".", 0.15);
  for (const w of [...WORDS, ...SPELLS]) add("words", w.n + ".", 0.3);
  for (const w of WORDS) add("words", w.say, 0.3);
  for (const c of Object.values(CATEGORIES)) add("words", c.say + ".", 0.3);

  for (const [, prompt, hint] of Object.values(TEXT)) add("chess", prompt, 0.2), add("chess", hint, 0.2);
  return [...out.values()];
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) console.log(JSON.stringify(lines(), null, 1));

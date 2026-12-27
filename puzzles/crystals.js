/* The Root Crystals: word families, roots and a hidden key. Pure logic.
 *   door      { kind: "family", root, words, tablets }  bring the root's three words
 *   twist     { kind: "root", root, words, letters, extra, tablets }  find the three shared letters,
 *             then (from level 2) one more word of the family
 *   treasure  { kind: "key", spots, answer, lines, say }  two written sentences tell where the key is */
import { rng } from "../js/rng.js";
import { MAX_LEVEL } from "../js/config.js";
import { FAMILIES } from "./families.js";
import { base, ALEPHBET } from "./words.js";

export const LEVELS = {
  door: [
    { others: 3, near: 0, d: "3 מילים מהמשפחה בין 6 לוחות", ex: "כתב: מכתב" },
    { others: 5, near: 1, d: "3 מילים מהמשפחה בין 8 לוחות", ex: "ספר: ספרייה" },
    { others: 5, near: 3, d: "מילים דומות שחולקות שתי אותיות", ex: "למד: ילד?" },
    { others: 5, near: 3, bare: true, d: "מילים דומות, בלי ניקוד", ex: "רחץ: רחוק?" },
  ],
  twist: [
    { letters: 6, d: "מוצאים את שלוש האותיות המשותפות", ex: "רוקד, ריקוד, רקדן" },
    { letters: 8, more: true, d: "מוצאים את השורש, ואז עוד מילה מהמשפחה", ex: "שומר, שמירה, משמרת" },
    { letters: 10, more: true, d: "יותר אותיות לבחירה", ex: "הולך, הליכה, הלך" },
    { letters: 12, more: true, bare: true, d: "הרבה אותיות, מילים בלי ניקוד", ex: "תבשיל, בישול, מבשל" },
  ],
  treasure: [
    { spots: 4, plain: true, d: "רמז פשוט, 4 מחבואים", ex: "המפתח לא בתיבה." },
    { spots: 6, d: "שני משפטים, 6 מחבואים", ex: "הוא מתחת לכיסא הכחול." },
    { spots: 6, both: true, d: "צריך לחבר בין שני המשפטים", ex: "הוא מתחת למשהו. הוא לא בצד ימין." },
    { spots: 8, both: true, not: true, d: "8 מחבואים, רמזים עם ״לא״", ex: "הוא לא בתוך משהו." },
  ],
};
export const MISTAKES = {
  near: "מילה דומה ממשפחה אחרת",
  far: "מילה ממשפחה אחרת",
  extra: "אות שאינה בשורש",
  kind: "החפץ הנכון בצבע אחר",
  place: "מקום אחר בחדר",
};

export const strip = (s) => s.replace(/[\u0591-\u05C7]/g, "");
export const lettersIn = (s) => [...strip(s)].map(base);
export const family = (root) => FAMILIES.find((f) => f.root === root);
// Do the word's letters hold the root, in order? Returns their places, or null.
export function rootAt(word, root) {
  const l = lettersIn(word);
  const out = [];
  let i = 0;
  // From the back for the last letters, so מלמדת marks למד and not the first מ.
  for (const c of root) {
    i = l.indexOf(c, i);
    if (i < 0) return null;
    out.push(i++);
  }
  return out;
}
const holdsAll = (word, root) => [...root].every((c) => lettersIn(word).includes(c));
export const shared = (words) => {
  const sets = words.map(lettersIn);
  return [...new Set(sets[0])].filter((c) => sets.every((s) => s.includes(c)));
};
const shuffle = (r, l) => l.map((x) => [r.next(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);

export function generate(ch, lv, seed) {
  lv = Math.max(1, Math.min(MAX_LEVEL, lv));
  const L = LEVELS[ch][lv - 1];
  const r = rng(seed);
  const p = ch === "door" ? families(L, r) : ch === "twist" ? roots(L, r) : hideKey(L, r);
  return { ch, lv, bare: !!L.bare, ...p };
}

function families(L, r) {
  const f = r.pick(FAMILIES);
  const words = shuffle(r, f.words).slice(0, 3);
  const near = shuffle(r, f.near).slice(0, L.near);
  const far = others(f, r, words.concat(near)).slice(0, L.others - near.length);
  return { kind: "family", root: f.root, words, tablets: shuffle(r, [...words, ...near, ...far]), key: "fam:" + f.root };
}
// Words of other families, one from each, never with all three letters of this root.
function others(f, r, taken) {
  const out = [];
  for (const o of shuffle(r, FAMILIES.filter((x) => x !== f))) {
    const w = shuffle(r, o.words).find((x) => !holdsAll(x, f.root) && !taken.includes(x));
    if (w) out.push(w);
  }
  return out;
}

export function triples(f) {
  const w = f.words;
  const out = [];
  for (let i = 0; i < w.length; i++) {
    const t = w.filter((_, k) => k !== i);
    if (shared(t).length === 3) out.push([t, w[i]]);
  }
  return out;
}
function roots(L, r) {
  const f = r.pick(FAMILIES);
  const [words, extra] = r.pick(triples(f));
  // First the other letters he sees in the words, then any others.
  const seenLetters = shuffle(r, [...new Set(words.flatMap(lettersIn))].filter((c) => !f.root.includes(c)));
  const rest = shuffle(r, ALEPHBET.filter((c) => !f.root.includes(c) && !seenLetters.includes(c)));
  const letters = shuffle(r, [...f.root, ...[...seenLetters, ...rest].slice(0, L.letters - 3)]);
  return { kind: "root", root: f.root, words, letters, extra: L.more ? extra : null, tablets: L.more ? shuffle(r, [extra, ...f.near]) : null, key: "root:" + f.root };
}

// ---------- The hidden key ----------
/* Hiding places: where = the kind of place; [bare, niqqud] of "in the box" and "the blue box". */
export const PLACES = {
  chest: { where: "in", at: ["בתיבה", "בַּתֵּבָה"], f: 1 },
  barrel: { where: "in", at: ["בחבית", "בֶּחָבִית"], f: 1 },
  pot: { where: "in", at: ["בסיר", "בַּסִּיר"] },
  chair: { where: "under", at: ["מתחת לכיסא", "מִתַּחַת לַכִּסֵּא"] },
  table: { where: "under", at: ["מתחת לשולחן", "מִתַּחַת לַשֻּׁלְחָן"] },
  bed: { where: "under", at: ["מתחת למיטה", "מִתַּחַת לַמִּטָּה"], f: 1 },
  rug: { where: "under", at: ["מתחת לשטיח", "מִתַּחַת לַשָּׁטִיחַ"] },
  plant: { where: "behind", at: ["מאחורי העציץ", "מֵאֲחוֹרֵי הָעָצִיץ"] },
  cupboard: { where: "behind", at: ["מאחורי הארון", "מֵאֲחוֹרֵי הָאָרוֹן"] },
};
export const HUES = {
  red: [["אדום", "אָדֹם"], ["האדום", "הָאָדֹם"], ["האדומה", "הָאֲדֻמָּה"]],
  blue: [["כחול", "כָּחֹל"], ["הכחול", "הַכָּחֹל"], ["הכחולה", "הַכְּחֻלָּה"]],
  green: [["ירוק", "יָרֹק"], ["הירוק", "הַיָּרֹק"], ["הירוקה", "הַיְרֻקָּה"]],
  yellow: [["צהוב", "צָהֹב"], ["הצהוב", "הַצָּהֹב"], ["הצהובה", "הַצְּהֻבָּה"]],
};
const WHERE = { in: ["בתוך משהו", "בְּתוֹךְ מַשֶּׁהוּ"], under: ["מתחת למשהו", "מִתַּחַת לְמַשֶּׁהוּ"], behind: ["מאחורי משהו", "מֵאֲחוֹרֵי מַשֶּׁהוּ"] };
const SIDES = { r: ["בצד ימין", "בְּצַד יָמִין"], l: ["בצד שמאל", "בְּצַד שְׂמֹאל"] };

export function clues(spots) {
  const out = [];
  const add = (type, bare, say, fits) => out.push({ type, bare, say, set: spots.map((s, i) => !!fits(s, i)) });
  for (const k of new Set(spots.map((s) => s.kind))) {
    const P = PLACES[k];
    add("notKind", `לא ${P.at[0]}`, `לֹא ${P.at[1]}`, (s) => s.kind !== k);
    const twin = spots.filter((s) => s.kind === k);
    if (twin.length === 1) add("exact", P.at[0], P.at[1], (s) => s.kind === k);
    else {
      add("kind", P.at[0], P.at[1], (s) => s.kind === k);
      for (const t of twin) add("exact", `${P.at[0]} ${HUES[t.color][P.f ? 2 : 1][0]}`, `${P.at[1]} ${HUES[t.color][P.f ? 2 : 1][1]}`, (s) => s === t);
    }
  }
  for (const w of new Set(spots.map((s) => PLACES[s.kind].where))) {
    add("where", WHERE[w][0], WHERE[w][1], (s) => PLACES[s.kind].where === w);
    add("notWhere", `לא ${WHERE[w][0]}`, `לֹא ${WHERE[w][1]}`, (s) => PLACES[s.kind].where !== w);
  }
  for (const c of new Set(spots.map((s) => s.color))) {
    add("where", `ליד משהו ${HUES[c][0][0]}`, `לְיַד מַשֶּׁהוּ ${HUES[c][0][1]}`, (s) => s.color === c);
    add("notWhere", `לא ליד משהו ${HUES[c][0][0]}`, `לֹא לְיַד מַשֶּׁהוּ ${HUES[c][0][1]}`, (s) => s.color !== c);
  }
  for (const d of ["r", "l"]) {
    add("where", SIDES[d][0], SIDES[d][1], (s) => s.side === d);
    add("notWhere", `לא ${SIDES[d][0]}`, `לֹא ${SIDES[d][1]}`, (s) => s.side !== d);
  }
  return out;
}

function hideKey(L, r) {
  for (;;) {
    const kinds = shuffle(r, Object.keys(PLACES)).slice(0, L.plain ? L.spots - 1 : L.spots - 2);
    const colors = Object.keys(HUES);
    const spots = Array.from({ length: L.spots }, (_, i) => ({ kind: kinds[i % kinds.length], color: r.pick(colors), side: i % 2 ? "l" : "r" }));
    if (new Set(spots.map((s) => s.kind + s.color)).size < spots.length) continue;
    // The order in the room: even places are on the right, odd ones on the left.
    const order = shuffle(r, spots.map(({ kind, color }) => ({ kind, color })));
    order.forEach((s, i) => (s.side = i % 2 ? "l" : "r"));
    const answer = r.int(0, L.spots - 1);
    const list = clues(order).filter((c) => c.set[answer]);
    const one = (c) => c.set.filter(Boolean).length === 1;
    const pool = [];
    for (const a of list)
      for (const b of list) {
        if (a === b || a.set.filter((x, i) => x && b.set[i]).length !== 1) continue;
        if (L.both) {
          if (one(a) || one(b) || a.type === "notKind" || b.type === "notKind") continue;
          if (L.not ? a.type !== "notWhere" : a.type === "notWhere" && b.type === "notWhere") continue;
          pool.push([a, b]);
        } else if (a.type === "notKind" && b.type === "exact" && (L.plain || order.filter((s) => s.kind === order[answer].kind).length > 1)) pool.push([a, b]);
      }
    if (!pool.length) continue;
    const [a, b] = r.pick(pool);
    return {
      kind: "key",
      spots: order,
      answer,
      sets: [a.set, b.set],
      lines: [`המפתח ${a.bare}.`, `הוא ${b.bare}.`],
      say: `הַמַּפְתֵּחַ ${a.say}. הוּא ${b.say}.`,
      key: `key:${order.map((s) => s.kind + s.color).join()}:${answer}:${a.bare}:${b.bare}`,
    };
  }
}

/* The sign in a room's hall: two sentences that tell which of three doors opens.
 * Pure logic. Doors are { color, pic }, counted from the right, as he reads.
 * Colours and pictures may repeat, and neither sentence is enough alone. */
import { rng } from "../js/rng.js";
import { MAX_LEVEL } from "../js/config.js";

// [without niqqud, with niqqud, with "the" and without, with "the" and with]
export const COLORS = {
  red: ["אדומה", "אֲדֻמָּה", "האדומה", "הָאֲדֻמָּה"],
  blue: ["כחולה", "כְּחֻלָּה", "הכחולה", "הַכְּחֻלָּה"],
  green: ["ירוקה", "יְרֻקָּה", "הירוקה", "הַיְרֻקָּה"],
  yellow: ["צהובה", "צְהֻבָּה", "הצהובה", "הַצְּהֻבָּה"],
  purple: ["סגולה", "סְגֻלָּה", "הסגולה", "הַסְּגֻלָּה"],
};
export const PICS = {
  star: ["כוכב", "כּוֹכָב", "הכוכב", "הַכּוֹכָב"],
  moon: ["ירח", "יָרֵחַ", "הירח", "הַיָּרֵחַ"],
  heart: ["לב", "לֵב", "הלב", "הַלֵּב"],
  crown: ["כתר", "כֶּתֶר", "הכתר", "הַכֶּתֶר"],
  fish: ["דג", "דָּג", "הדג", "הַדָּג"],
};
const PLACES = [
  ["בצד ימין", "בְּצַד יָמִין"],
  ["באמצע", "בָּאֶמְצַע"],
  ["בצד שמאל", "בְּצַד שְׂמֹאל"],
];
export const HEAD = ["הדלת הנכונה:", "הַדֶּלֶת הַנְּכוֹנָה:"];

// Every sentence that can be said: { type, text, say, fits(doors, i) }.
function sentences(doors) {
  const out = [];
  const add = (type, text, say, fits, place = false) => out.push({ type, text, say, place, set: doors.map((_, i) => fits(i)) });
  const count = (k, v) => doors.filter((d) => d[k] === v).length;
  for (const c of new Set(doors.map((d) => d.color))) {
    const [b, n, hb, hn] = COLORS[c];
    add("is", `היא ${b}.`, `הִיא ${n}.`, (i) => doors[i].color === c);
    add("not", `היא לא ${b}.`, `הִיא לֹא ${n}.`, (i) => doors[i].color !== c);
    if (count("color", c) === 1) {
      const at = doors.findIndex((d) => d.color === c);
      add("think", `היא ליד הדלת ${hb}.`, `הִיא לְיַד הַדֶּלֶת ${hn}.`, (i) => Math.abs(i - at) === 1);
    }
  }
  for (const p of new Set(doors.map((d) => d.pic))) {
    const [b, n, hb, hn] = PICS[p];
    add("is", `יש עליה ${b}.`, `יֵשׁ עָלֶיהָ ${n}.`, (i) => doors[i].pic === p);
    add("not", `אין עליה ${b}.`, `אֵין עָלֶיהָ ${n}.`, (i) => doors[i].pic !== p);
    if (count("pic", p) === 1) {
      const at = doors.findIndex((d) => d.pic === p);
      add("think", `היא ליד הדלת עם ${hb}.`, `הִיא לְיַד הַדֶּלֶת עִם ${hn}.`, (i) => Math.abs(i - at) === 1);
    }
  }
  PLACES.forEach(([b, n], k) => add("not", `היא לא ${b}.`, `הִיא לֹא ${n}.`, (i) => i !== k, true));
  add("think", "הצבע שלה על שתי דלתות.", "הַצֶּבַע שֶׁלָּהּ עַל שְׁתֵּי דְּלָתוֹת.", (i) => count("color", doors[i].color) === 2);
  add("think", "הציור שלה על שתי דלתות.", "הַצִּיּוּר שֶׁלָּהּ עַל שְׁתֵּי דְּלָתוֹת.", (i) => count("pic", doors[i].pic) === 2);
  return out;
}

/* Levels: 1 plain sentences with niqqud; from 2 on without niqqud.
 * 2 has a "not"; 3 has a sentence that compares doors; 4 has two of them. */
const RULES = [
  { niqqud: true, ok: (a, b) => a === "is" || b === "is" },
  { ok: (a, b) => a !== "think" && b !== "think" && (a === "not" || b === "not") },
  { ok: (a, b) => (a === "think") !== (b === "think") },
  { ok: (a, b) => a === "think" && b === "think" },
];

export function generate(lv, seed) {
  lv = Math.max(1, Math.min(MAX_LEVEL, lv));
  const R = RULES[lv - 1];
  const r = rng(seed);
  for (;;) {
    const colors = [r.pick(Object.keys(COLORS)), r.pick(Object.keys(COLORS))];
    const pics = [r.pick(Object.keys(PICS)), r.pick(Object.keys(PICS))];
    const doors = [0, 1, 2].map(() => ({ color: r.pick(colors), pic: r.pick(pics) }));
    if (new Set(doors.map((d) => d.color + d.pic)).size < 3) continue; // no twins
    const answer = r.int(0, 2);
    const list = sentences(doors).filter((s) => s.set[answer] && s.set.filter(Boolean).length === 2);
    const pairs = [];
    for (const a of list) for (const b of list) if (a !== b && !(a.place && b.place) && R.ok(a.type, b.type) && a.set.filter((x, i) => x && b.set[i]).length === 1) pairs.push([a, b]);
    if (!pairs.length) continue;
    const pair = r.pick(pairs);
    return {
      lv,
      doors,
      answer,
      lines: [HEAD, ...pair.map((s) => [s.text, s.say])].map(([b, n]) => (R.niqqud ? n : b)),
      say: [HEAD[1], ...pair.map((s) => s.say)].join(" "),
      sets: pair.map((s) => s.set),
      key: JSON.stringify([doors, answer, pair.map((s) => s.text)]),
    };
  }
}

/* The Vanishing Stairs: pure puzzle logic.
 *
 *   { ch, lv, kind, seq, gaps, step, told, stones, answer, key }
 *   kind "last"    the gap is the last step, and the jump is announced (told)
 *        "middle"  the gap is inside, and he has to find the jump himself
 *        "two"     two gaps in one staircase
 *        "hundred" stones on a landing must make exactly 100; seq is what lies there already
 *
 * seq runs in the direction he climbs: the first number is the lowest step.
 * Counting back in jumps of 2, 5 and 10 from odd starts, and friends of 100,
 * are the top levels of Math-kids. */
import { rng } from "../js/rng.js";
import { MAX_LEVEL } from "../js/config.js";

export const LEVELS = {
  door: [
    { steps: [2, 5, 10], max: 60, d: "ספירה אחורה בקפיצות של 2, 5 ו־10", ex: "35, 30, 25, ?" },
    { steps: [2, 5, 10], max: 100, odd: true, d: "ספירה אחורה, גם ממספר אי־זוגי", ex: "47, 45, 43, ?" },
    { steps: [2, 5, 10], max: 130, odd: true, cross: true, d: "ספירה אחורה שעוברת עשרת או מאה", ex: "104, 102, 100, ?" },
    { steps: [3, 4, 5, 10], max: 150, odd: true, cross: true, d: "ספירה אחורה, גם בקפיצות של 3 ו־4", ex: "105, 101, 97, ?" },
  ],
  twist: [
    { steps: [2, 5, 10], max: 60, d: "מספר חסר באמצע, קפיצות של 2, 5 ו־10", ex: "40, 35, ?, 25" },
    { steps: [3, 4, 5, 10], max: 100, odd: true, d: "מספר חסר באמצע, וצריך לגלות את הקפיצה", ex: "47, 42, ?, 32" },
    { steps: [3, 4, 6, 7], max: 100, odd: true, up: true, d: "קפיצות של 3, 4, 6 ו־7, גם קדימה", ex: "61, 54, ?, 40" },
    { steps: [6, 7, 8, 9], max: 150, odd: true, up: true, d: "קפיצות של 6 עד 9", ex: "95, 87, ?, 71" },
  ],
  treasure: [
    { steps: [2, 5, 10], max: 60, tens: true, d: "שני מספרים חסרים; חברים של 100 בעשרות", ex: "30 + ? = 100" },
    { steps: [3, 4, 5, 10], max: 100, odd: true, d: "שני מספרים חסרים; חברים של 100", ex: "37 + ? = 100" },
    { steps: [3, 4, 6, 7], max: 100, odd: true, up: true, pair: true, d: "שני חסרים צמודים; למצוא זוג של 100", ex: "? + ? = 100" },
    { steps: [6, 7, 8, 9], max: 150, odd: true, up: true, pair: true, three: true, d: "קפיצות של 6 עד 9; שתי אבנים שמשלימות ל־100", ex: "28 + ? + ? = 100" },
  ],
};
export const MISTAKES = {
  near: "טעות של אחד או שניים בספירה",
  direction: "ספירה בכיוון ההפוך",
  jump: "קפיצה בגודל לא נכון",
  tens: "השלמה ל־100: עשרת אחת יותר מדי או פחות מדי",
  order: "המספר הנכון במדרגה הלא נכונה",
  other: "מספר אחר",
};

const shuffle = (r, l) => {
  for (let i = l.length - 1; i > 0; i--) {
    const j = r.int(0, i);
    [l[i], l[j]] = [l[j], l[i]];
  }
  return l;
};

export function generate(ch, lv, seed, index = 0) {
  lv = Math.max(1, Math.min(MAX_LEVEL, lv));
  const L = LEVELS[ch][lv - 1];
  const r = rng(seed);
  const p = ch === "treasure" && index % 2 ? hundred(L, r) : stairs(ch, lv, L, r);
  return { ch, lv, ...p, key: `${p.kind}:${p.seq.map((n, i) => (p.gaps.includes(i) ? "?" : n)).join(",")}${p.kind === "hundred" ? ":" + p.stones.slice().sort((a, b) => a - b) : ""}` };
}

function stairs(ch, lv, L, r) {
  for (;;) {
    const step = r.pick(L.steps);
    const n = ch === "door" ? (step === 10 ? 4 : r.int(4, 5)) : 5;
    const low = r.int(0, L.max - step * (n - 1));
    if (!L.odd && low % step) continue;
    if (L.odd && low % step === 0 && r.next() < 0.75) continue;
    if (step === 10 && low < 1) continue;
    const down = !(L.up && r.next() < 0.35);
    let seq = Array.from({ length: n }, (_, i) => low + i * step);
    if (down) seq.reverse();
    if (ch === "door" && L.cross) {
      const a = seq.at(-1);
      const b = seq.at(-2);
      if (Math.floor(a / 10) === Math.floor(b / 10)) continue;
    }
    let gaps;
    if (ch === "door") gaps = [n - 1];
    else if (ch === "twist") gaps = [r.int(1, n - 2)];
    else gaps = L.pair ? r.pick([[1, 2], [2, 3]]) : r.pick([[1, 3], [2, 4], [1, 4]]);
    // The jump must be visible somewhere, except on the hardest levels, where it is shared out.
    const answer = gaps.map((g) => seq[g]);
    const d = down ? -step : step;
    const wrong = [];
    for (const g of gaps) wrong.push(seq[g] - d * 0 + 1, seq[g] - 1, seq[g] + 10, seq[g] - 10, seq[g] + (d > 0 ? 2 : -2), seq[g] - d * 2);
    const stones = pickStones(r, answer, wrong, ch === "treasure" ? 6 : lv > 2 ? 6 : 5, seq);
    if (!stones) continue;
    return { kind: ch === "door" ? "last" : ch === "twist" ? "middle" : "two", seq, gaps, step: d, told: ch === "door", stones, answer };
  }
}
function pickStones(r, answer, wrong, n, seq) {
  const list = shuffle(r, [...new Set(wrong)].filter((x) => x >= 0 && !answer.includes(x) && !seq.includes(x)));
  if (list.length < n - answer.length) return null;
  return shuffle(r, [...answer, ...list.slice(0, n - answer.length)]);
}

function hundred(L, r) {
  for (;;) {
    const two = !!L.pair;
    const given = L.three || !two ? (L.tens ? r.int(1, 9) * 10 : r.int(L.three ? 11 : 12, L.three ? 45 : 88)) : null;
    if (given && !L.tens && given % 10 === 0) continue;
    const left = 100 - (given || 0);
    const first = two ? r.int(11, left - 11) : left;
    if (two && (first % 10 === 0 || (left - first) % 10 === 0 || first * 2 === left)) continue;
    const answer = two ? [first, left - first] : [left];
    const wrong = answer.flatMap((a) => (L.tens ? [a + 10, a - 10, a + 20, a - 20, a + 30, a - 30] : [a + 10, a - 10, a + 1, a - 1, a + 2, a - 2]));
    const stones = pickStones(r, answer, wrong, 6, []);
    if (!stones || stones.some((s) => s < 1)) continue;
    // Exactly one way to make 100.
    if (two && pairs(stones, left) !== 1) continue;
    return { kind: "hundred", seq: given ? [given] : [], gaps: [], step: 0, told: false, stones, answer };
  }
}
export const pairs = (stones, sum) => stones.reduce((n, a, i) => n + stones.slice(i + 1).filter((b) => a + b === sum).length, 0);

/* What is wrong with this stone here? null = right.
 * placed: for "hundred" the stones lying there already. */
export function check(p, stone, gap, placed = []) {
  if (p.kind === "hundred") {
    const sum = p.seq.concat(placed, stone).reduce((a, b) => a + b, 0);
    const last = placed.length + 1 === p.answer.length;
    if (!last ? sum < 100 : sum === 100) return null;
    return { kind: Math.abs(sum - 100) % 10 === 0 ? "tens" : Math.abs(sum - 100) <= 2 ? "near" : "other", sum };
  }
  const want = p.seq[gap];
  if (stone === want) return null;
  if (p.answer.includes(stone)) return { kind: "order" };
  const off = Math.abs(stone - want);
  if (stone === want - 2 * p.step) return { kind: "direction" };
  return { kind: off <= 2 ? "near" : off === 10 ? "jump" : "other" };
}

/* The Dragon's Vault: pure puzzle logic, no browser and no 3D.
 *
 * Places are counted from the ones, as in Math-kids2: 0 = coins (1),
 * 1 = bars (10), 2 = chests (100).
 *
 * A puzzle is plain data, so it can be saved:
 *   { kind, lv, ch, nums, answer, key }
 *   kind "sub"   a − b = ?      nums [a, b]; b goes on the dragon's scale
 *        "add"   a + b (+ c) = ? nums [a, b, (c)]; b and c wait on the scale
 *        "taken" a − ? = c      nums [a, c]; how many did the dragon take
 *        "added" a + ? = c      nums [a, c]; how many were added
 *        "start" ? − b = c      nums [b, c]; how many were there at first
 *
 * The column method (addColumns / subColumns) and the kinds of mistakes follow
 * Math-kids2/js/gen.js; addition here also takes three numbers. */
import { rng } from "../js/rng.js";
import { MAX_LEVEL } from "../js/config.js";

export const VALUE = [1, 10, 100];
export const digits = (n) => [n % 10, Math.floor(n / 10) % 10, Math.floor(n / 100) % 10];
export const total = (pile) => pile.reduce((s, n, i) => s + n * VALUE[i], 0);
export const isAddition = (p) => p.kind === "add" || p.kind === "start";
// The two numbers of the subtraction behind a puzzle: [top, what is taken away].
const subPair = (p) => (p.kind === "added" ? [p.nums[1], p.nums[0]] : p.nums);

// ---------- The column method ----------
export function addColumns(nums) {
  const D = nums.map(digits);
  const carry = [0];
  const res = [];
  const steps = [];
  for (let i = 0; i < 3; i++) {
    const s = D.reduce((x, d) => x + d[i], 0) + carry[i];
    const c = Math.floor(s / 10);
    steps.push({ type: "pour", col: i });
    for (let k = 0; k < c; k++) steps.push({ type: "fuse", col: i });
    steps.push({ type: "dial", col: i, digit: s % 10 });
    res.push(s % 10);
    carry.push(c);
  }
  return { D, carry, res, steps, value: nums.reduce((x, y) => x + y, 0) };
}

export function subColumns(a, b) {
  const A = digits(a);
  const B = digits(b);
  const cur = A.slice();
  const lent = [0, 0, 0];
  const got = [0, 0, 0];
  const res = [];
  const steps = [];
  let zero = false;
  for (let i = 0; i < 3; i++) {
    if (cur[i] < B[i]) {
      let j = i + 1;
      while (cur[j] === 0) j++;
      if (j > i + 1) zero = true;
      for (let k = j; k > i; k--) {
        steps.push({ type: "break", col: k, zero: k > i + 1 });
        cur[k]--;
        cur[k - 1] += 10;
        lent[k]++;
        got[k - 1]++;
      }
    }
    for (let k = 0; k < B[i]; k++) steps.push({ type: "pay", col: i });
    steps.push({ type: "dial", col: i, digit: cur[i] - B[i] });
    res.push(cur[i] - B[i]);
  }
  return { A, B, cur, lent, got, res, steps, zero, value: a - b };
}

export const columns = (p) => (isAddition(p) ? addColumns(p.nums) : subColumns(...subPair(p)));

// ---------- Levels ----------
/* Four levels in every chamber. A new child starts at level 2, which is the
 * top level of Math-kids2; level 1 is only a smaller version of the same thing
 * and still borrows through zero. `labels` = the platforms show how many. */
export const LEVELS = {
  door: [
    { labels: true, a: [2, 4], b: [12, 99], d: "מחסרים מספר דו־ספרתי, המרה דרך אפס", ex: "203 − 48" },
    { labels: true, a: [3, 5], b: [101, 399], d: "חיסור תלת־ספרתי, המרה דרך אפס", ex: "302 − 147" },
    { labels: false, a: [6, 9], b: [120, 789], d: "מספרים גדולים, בלי מונים על הבמות", ex: "805 − 367" },
    { labels: false, a: [6, 9], b: [166, 799], hard: true, d: "המרות קשות (6–9 בכל טור), בלי מונים על הבמות", ex: "904 − 578" },
  ],
  twist: [
    { labels: true, a: [2, 4], b: [12, 99], sum: [200, 499], d: "מאות שלמות פחות דו־ספרתי; חיבור עם שתי המרות", ex: "300 − 64" },
    { labels: true, a: [3, 6], b: [101, 499], sum: [400, 799], d: "אפס בשני מקומות; חיבור עם שתי המרות", ex: "500 − 268" },
    { labels: false, a: [6, 9], b: [201, 799], sum: [700, 999], d: "מספרים גדולים, בלי מונים על הבמות", ex: "900 − 357" },
    { labels: false, a: [7, 9], b: [266, 799], hard: true, sum: [700, 999], three: true, d: "חיבור של שלושה מספרים; חיסורים קשים", ex: "186 + 247 + 389" },
  ],
  treasure: [
    { labels: true, a: [2, 4], b: [12, 99], kinds: ["taken"], d: "כמה לקחו? (מספר דו־ספרתי)", ex: "203 − ? = 155" },
    { labels: true, a: [3, 5], b: [101, 399], kinds: ["taken"], d: "כמה לקחו?", ex: "302 − ? = 155" },
    { labels: false, a: [4, 9], b: [120, 789], sum: [400, 899], kinds: ["taken", "start"], d: "כמה לקחו? כמה היו בהתחלה?", ex: "? − 147 = 155" },
    { labels: false, a: [6, 9], b: [166, 799], hard: true, sum: [700, 999], kinds: ["taken", "start", "added"], d: "כל הסיפורים, מספרים קשים", ex: "367 + ? = 805" },
  ],
};
export const level = (ch, lv) => LEVELS[ch][lv - 1];

const make = (kind, ch, lv, nums, answer) => ({ kind, ch, lv, nums, answer, key: `${kind}:${nums.join(",")}` });

// Subtraction that goes through a zero. double: zeros in the ones and the tens.
function subNumbers(r, L, double) {
  for (;;) {
    const a = r.int(...L.a) * 100 + (double ? 0 : r.int(1, 8));
    const b = r.int(...L.b);
    const [b0, b1] = digits(b);
    if (b >= a || b0 === 0) continue;
    if (L.hard && (b0 < 6 || b1 < 6)) continue;
    // At least two chests' worth of thinking left: no answers like 3.
    if (a - b < 12 || !subColumns(a, b).zero) continue;
    return [a, b];
  }
}

// Addition with a carry from the ones and from the tens.
function addNumbers(r, L, n) {
  for (;;) {
    const nums = Array.from({ length: n }, () => r.int(101, n === 3 ? 499 : 799));
    const c = addColumns(nums);
    if (c.value < L.sum[0] || c.value > L.sum[1]) continue;
    if (!c.carry[1] || !c.carry[2] || c.carry[3]) continue;
    if (n === 3 && c.carry[1] < 2 && c.carry[2] < 2) continue;
    return nums;
  }
}

/* A puzzle for a chamber and level. The same seed always gives the same puzzle.
 * `index` (the puzzle's place in the chamber) makes the kinds take turns. */
export function generate(ch, lv, seed, index = 0) {
  lv = Math.max(1, Math.min(MAX_LEVEL, lv));
  const L = level(ch, lv);
  const r = rng(seed);
  if (ch === "door") {
    const [a, b] = subNumbers(r, L, false);
    return make("sub", ch, lv, [a, b], a - b);
  }
  if (ch === "twist") {
    if (index % 2 === 0) {
      const [a, b] = subNumbers(r, L, true);
      return make("sub", ch, lv, [a, b], a - b);
    }
    const nums = addNumbers(r, L, L.three ? 3 : 2);
    return make("add", ch, lv, nums, nums.reduce((x, y) => x + y, 0));
  }
  const kind = L.kinds[index % L.kinds.length];
  if (kind === "start") {
    const nums = addNumbers(r, L, 2);
    return make("start", ch, lv, nums, nums[0] + nums[1]);
  }
  const [a, b] = subNumbers(r, L, false);
  // The child sees the two totals and finds the missing part, b.
  return kind === "taken" ? make("taken", ch, lv, [a, a - b], b) : make("added", ch, lv, [a - b, a], b);
}

// ---------- The treasure on the table ----------
/* Moves only ever exchange or carry treasure, so nothing can be lost and no
 * position is a dead end. */
export class Table {
  constructor(p) {
    this.p = p;
    this.adding = isAddition(p);
    // In "start" the pile that is left lies on the platforms, the dragon holds the rest.
    const order = p.kind === "start" ? [p.nums[1], p.nums[0]] : p.nums;
    this.floor = digits(this.adding ? order[0] : subPair(p)[0]);
    this.scale = this.adding ? digits(order[1]) : [0, 0, 0];
    this.queue = this.adding ? order.slice(2) : [];
    this.broken = [0, 0, 0];
    this.fused = [0, 0, 0];
  }
  // How much the dragon asks for (null: that is the riddle, or there is no asking).
  get price() {
    return this.p.kind === "sub" ? this.p.nums[1] : null;
  }
  get paid() {
    return !this.adding && this.price !== null && total(this.scale) === this.price;
  }
  canBreak(i) {
    return i > 0 && this.floor[i] > 0;
  }
  break(i) {
    if (!this.canBreak(i)) return false;
    this.floor[i]--;
    this.floor[i - 1] += 10;
    if (this.fused[i - 1]) this.fused[i - 1]--;
    else this.broken[i]++;
    return true;
  }
  canFuse(i) {
    return i < 2 && this.floor[i] >= 10;
  }
  fuse(i) {
    if (!this.canFuse(i)) return false;
    this.floor[i] -= 10;
    this.floor[i + 1]++;
    if (this.broken[i + 1]) this.broken[i + 1]--;
    else this.fused[i]++;
    return true;
  }
  // Platform → scale, one piece. Returns "ok", "empty" or "tooMuch".
  pay(i) {
    if (this.adding) return "empty";
    if (!this.floor[i]) return "empty";
    if (this.price !== null && total(this.scale) + VALUE[i] > this.price) return "tooMuch";
    this.floor[i]--;
    this.scale[i]++;
    return "ok";
  }
  // Scale → platform. One piece when paying; the whole pile when adding.
  take(i) {
    const n = this.adding ? this.scale[i] : Math.min(1, this.scale[i]);
    if (!n) return 0;
    this.scale[i] -= n;
    this.floor[i] += n;
    return n;
  }
  // The third number of an addition comes once the second has been poured.
  nextLoad() {
    if (!this.queue.length || total(this.scale)) return false;
    this.scale = digits(this.queue.shift());
    return true;
  }
  // Put everything back the way it was.
  reset() {
    Object.assign(this, new Table(this.p));
  }
}

// ---------- Checking the dial ----------
/* null when right, else { col, kind } for the first wrong column from the ones.
 * kind: "noBorrow" (small from big), "reduce" (borrowed, did not lower the
 * neighbour), "zero" (forgot to borrow through the zero), "carry", "wholes"
 * (dialled one of the numbers in the riddle), "calc". */
export function check(p, dial) {
  const c = columns(p);
  const got = total(dial);
  if (got === p.answer) return null;
  const want = digits(p.answer);
  const col = want.findIndex((d, i) => d !== dial[i]);
  if (p.nums.includes(got)) return { col, kind: "wholes" };
  const g = dial[col];
  let kind = "calc";
  if (isAddition(p)) {
    if (c.carry[col] && g === c.D.reduce((s, d) => s + d[col], 0) % 10) kind = "carry";
  } else {
    if (c.got[col] && c.A[col] < c.B[col] && g === c.B[col] - c.A[col]) kind = "noBorrow";
    else if (c.lent[col] && g === (c.cur[col] + 1 - c.B[col]) % 10) kind = col === 1 && c.got[1] ? "zero" : "reduce";
  }
  return { col, kind };
}

export const MISTAKES = {
  noBorrow: "חיסר את הקטן מהגדול במקום להמיר",
  zero: "שכח להמיר דרך האפס",
  reduce: "המיר אבל לא הוריד אחד מהספרה שמשמאל",
  carry: "שכח את ההמרה בחיבור",
  wholes: "כתב מספר מהחידה במקום את החלק החסר",
  calc: "טעות חישוב או ספירה בטור",
};

// The worked solution as moves on a fresh table.
export const solution = (p) => columns(p).steps;

/* The next sensible move from any position, for hints:
 * { type: "break" | "pay" | "take" | "pour" | "next" | "fuse", col } or null when only the dial is left.
 * zero: this break is on the way through an empty platform. */
export function nextMove(t) {
  if (t.adding) {
    for (let i = 0; i < 3; i++) if (t.scale[i]) return { type: "pour", col: i };
    if (t.queue.length) return { type: "next", col: 0 };
    for (let i = 0; i < 2; i++) if (t.floor[i] >= 10) return { type: "fuse", col: i };
    return null;
  }
  const B = digits(subPair(t.p)[1]);
  for (let i = 0; i < 3; i++) {
    if (t.scale[i] > B[i]) return { type: "take", col: i };
    const need = B[i] - t.scale[i];
    if (!need) continue;
    if (t.floor[i] >= need) return { type: "pay", col: i };
    for (let k = i + 1; k < 3; k++) if (t.floor[k]) return { type: "break", col: k, zero: k > i + 1 };
    // Everything big is already on the scale: bring one back.
    for (let k = i + 1; k < 3; k++) if (t.scale[k]) return { type: "take", col: k };
  }
  for (let i = 0; i < 2; i++) if (t.floor[i] >= 10) return { type: "fuse", col: i };
  return null;
}
export function apply(t, m) {
  if (m.type === "break") return t.break(m.col);
  if (m.type === "fuse") return t.fuse(m.col);
  if (m.type === "pay") return t.pay(m.col) === "ok";
  if (m.type === "next") return t.nextLoad();
  return t.take(m.col) > 0;
}

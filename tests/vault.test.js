import test from "node:test";
import assert from "node:assert/strict";
import { generate, Table, solution, check, digits, total, columns, subColumns, isAddition, nextMove, apply, LEVELS, MISTAKES } from "../puzzles/vault.js";
import { rng } from "../js/rng.js";
import { words } from "../js/numbers.js";

const SEEDS = 1000;
const each = (fn) => {
  for (const ch of ["door", "twist", "treasure"])
    for (let lv = 1; lv <= 4; lv++) for (let seed = 0; seed < SEEDS; seed++) fn(generate(ch, lv, seed, seed % 6), ch, lv, seed);
};
const pair = (p) => (p.kind === "added" ? [p.nums[1], p.nums[0]] : p.nums);

test("every puzzle is solvable with the treasure moves and has one answer", () => {
  each((p) => {
    const t = new Table(p);
    const all = () => total(t.floor) + total(t.scale) + t.queue.reduce((a, b) => a + b, 0);
    const start = all();
    const dial = [0, 0, 0];
    for (const s of solution(p)) {
      if (s.type === "break") assert.ok(t.break(s.col), p.key);
      if (s.type === "fuse") assert.ok(t.fuse(s.col), p.key);
      if (s.type === "pay") assert.equal(t.pay(s.col), "ok", p.key);
      if (s.type === "pour") {
        // The solution pours every load of a column before counting it.
        t.take(s.col);
        for (const [i, n] of t.queue.entries()) {
          const d = digits(n)[s.col];
          t.floor[s.col] += d;
          t.queue[i] -= d * 10 ** s.col;
        }
      }
      if (s.type === "dial") {
        dial[s.col] = s.digit;
        assert.equal(t.floor[s.col] % 10, s.digit, p.key);
      }
      assert.equal(all(), start, "no treasure is lost: " + p.key);
    }
    assert.equal(check(p, dial), null);
    assert.equal(total(dial), p.answer);
    const [a, b] = pair(p);
    const want = isAddition(p) ? p.nums.reduce((x, y) => x + y) : a - b;
    assert.equal(p.answer, want);
  });
  // Exactly one dial setting opens the door.
  for (let s = 0; s < 40; s++) {
    const p = generate("twist", 2, s, s);
    let n = 0;
    for (let v = 0; v < 1000; v++) if (!check(p, digits(v))) n++;
    assert.equal(n, 1);
  }
});

test("numbers stay inside three platforms and what fits on them", () => {
  each((p) => {
    for (const n of [...p.nums, p.answer]) assert.ok(n >= 1 && n <= 999, p.key);
    assert.ok(p.answer >= 12);
    p.nums.forEach((n) => assert.ok(words(n).length));
  });
});

test("the door chamber always borrows through a zero, with no bars to start", () => {
  for (let lv = 1; lv <= 4; lv++)
    for (let seed = 0; seed < SEEDS; seed++) {
      const p = generate("door", lv, seed);
      assert.equal(p.kind, "sub");
      assert.equal(new Table(p).floor[1], 0);
      assert.ok(subColumns(...p.nums).zero, p.key);
      if (lv === 4) assert.ok(digits(p.nums[1]).slice(0, 2).every((d) => d >= 6));
    }
});

test("the twist has zeros in two places, or two carries", () => {
  each((p, ch, lv) => {
    if (ch !== "twist") return;
    if (p.kind === "sub") {
      assert.equal(p.nums[0] % 100, 0);
      assert.ok(subColumns(...p.nums).zero);
    } else {
      const c = columns(p);
      assert.ok(c.carry[1] && c.carry[2] && !c.carry[3], p.key);
      assert.equal(p.nums.length, lv === 4 ? 3 : 2);
    }
  });
});

test("examples from the design document", () => {
  const door = { kind: "sub", nums: [302, 147], answer: 155 };
  assert.deepEqual(solution(door).filter((s) => s.type === "break").map((s) => s.col), [2, 1]);
  assert.equal(columns({ kind: "sub", nums: [500, 268] }).value, 232);
  assert.equal(columns({ kind: "add", nums: [347, 285] }).value, 632);
  assert.equal(columns({ kind: "taken", nums: [302, 155] }).value, 147);
  assert.equal(columns({ kind: "added", nums: [155, 302] }).value, 147);
});

test("mistakes are recognised", () => {
  const p = { kind: "sub", nums: [302, 147], answer: 155 };
  const kind = (q, n) => check(q, digits(n))?.kind;
  assert.equal(kind(p, 245), "noBorrow"); // 7 − 2
  assert.equal(kind(p, 165), "zero"); // the ten that went to the coins still counted
  assert.equal(kind(p, 255), "reduce");
  assert.equal(kind(p, 147), "wholes");
  assert.equal(kind(p, 154), "calc");
  const q = { kind: "add", nums: [347, 285], answer: 632 };
  assert.equal(kind(q, 622), "carry");
  assert.equal(kind(q, 532), "carry");
  for (const v of [245, 165, 255, 147, 154]) assert.ok(MISTAKES[kind(p, v)]);
});

test("breaking and fusing undo each other, and the scale never takes too much", () => {
  const t = new Table({ kind: "sub", nums: [302, 147], answer: 155 });
  assert.equal(t.break(1), false);
  assert.ok(t.break(2) && t.break(1));
  assert.deepEqual(t.floor, [12, 9, 2]);
  assert.ok(t.fuse(0) && t.fuse(1));
  assert.deepEqual([t.floor, t.broken, t.fused], [[2, 0, 3], [0, 0, 0], [0, 0, 0]]);
  assert.equal(t.pay(2), "ok");
  assert.equal(t.pay(2), "tooMuch");
  assert.equal(t.take(2), 1);
});

test("same seed, same puzzle; many different puzzles at every level", () => {
  assert.deepEqual(generate("door", 2, 7), generate("door", 2, 7));
  for (const ch of Object.keys(LEVELS))
    for (let lv = 1; lv <= 4; lv++) {
      const keys = new Set(Array.from({ length: 300 }, (_, s) => generate(ch, lv, s, s).key));
      assert.ok(keys.size > 80, `${ch} ${lv}: ${keys.size}`);
    }
});

test("hints lead from any position to the answer", () => {
  for (const ch of ["door", "twist", "treasure"])
    for (let lv = 1; lv <= 4; lv++)
      for (let seed = 0; seed < 250; seed++) {
        const p = generate(ch, lv, seed, seed % 6);
        const t = new Table(p);
        const r = rng(seed + 99);
        for (let i = 0; i < 25; i++) [() => t.break(r.int(1, 2)), () => t.pay(r.int(0, 2)), () => t.take(r.int(0, 2)), () => t.fuse(r.int(0, 1))][r.int(0, 3)]();
        let n = 0;
        for (let m = nextMove(t); m; m = nextMove(t)) {
          assert.ok(apply(t, m), `${p.key} ${JSON.stringify(m)}`);
          assert.ok(++n < 200, "hints go in circles: " + p.key);
        }
        assert.equal(total(t.floor), p.answer, p.key);
      }
});

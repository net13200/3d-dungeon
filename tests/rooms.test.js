import test from "node:test";
import assert from "node:assert/strict";
import * as stairs from "../puzzles/stairs.js";
import * as forge from "../puzzles/forge.js";
import * as bridge from "../puzzles/bridge.js";
import * as crystals from "../puzzles/crystals.js";
import * as statues from "../puzzles/statues.js";
import { FAMILIES } from "../puzzles/families.js";
import { WORDS, SPELLS, CATEGORIES, base } from "../puzzles/spells.js";
import { PUZZLES } from "../puzzles/index.js";

const CH = ["door", "twist", "treasure"];
const N = 1000;
const each = (gen, fn) => {
  for (const ch of CH) for (let lv = 1; lv <= 4; lv++) for (let s = 0; s < N; s++) fn(gen(ch, lv, s, s % 3), ch, lv, s);
};
const NIQQUD = /[\u05B0-\u05BC]/;

test("every room: four levels a chamber, the same seed gives the same puzzle, enough variety", () => {
  for (const [id, m] of Object.entries(PUZZLES))
    for (const ch of CH) {
      assert.equal(m.LEVELS[ch].length, 4);
      m.LEVELS[ch].forEach((l) => assert.ok(l.d && l.ex, id));
      for (let lv = 1; lv <= 4; lv++) {
        const keys = new Set();
        for (let s = 0; s < 200; s++) {
          const p = m.generate(ch, lv, s, 0);
          assert.deepEqual(m.generate(ch, lv, s, 0), p);
          assert.equal(p.lv, lv);
          assert.equal(p.ch, ch);
          assert.deepEqual(JSON.parse(JSON.stringify(p)), p, "can be saved");
          keys.add(p.key);
        }
        assert.ok(keys.size >= 3, `${id} ${ch} ${lv}: ${keys.size}`);
      }
    }
});

test("stairs: even jumps, the right stones are there, exactly one answer", () => {
  each(stairs.generate, (p, ch, lv) => {
    assert.equal(new Set(p.stones).size, p.stones.length, p.key);
    assert.ok(p.answer.every((a) => p.stones.includes(a)));
    if (p.kind === "hundred") {
      const left = 100 - p.seq.reduce((a, b) => a + b, 0);
      if (p.answer.length === 1) assert.deepEqual(p.stones.filter((x) => x === left), p.answer);
      else assert.equal(stairs.pairs(p.stones, left), 1, p.key);
      return;
    }
    p.seq.forEach((n, i) => i && assert.equal(n - p.seq[i - 1], p.step));
    assert.ok(p.seq.every((n) => n >= 0 && n <= 150));
    assert.ok(p.seq.length - p.gaps.length >= 3, "enough steps to see the jump");
    if (ch === "door") assert.ok(p.step < 0 && p.told && p.gaps[0] === p.seq.length - 1);
    else assert.ok(!p.told);
    for (const g of p.gaps) assert.deepEqual(p.stones.filter((s) => !stairs.check(p, s, g)), [p.seq[g]]);
  });
});

test("words: 28 from levels 3 and 4, all with niqqud and a category", () => {
  assert.equal(WORDS.length, 28);
  for (const x of WORDS) {
    assert.match(x.n, NIQQUD, x.w);
    assert.ok(CATEGORIES[x.c] && x.say && x.e);
  }
  for (const x of SPELLS) assert.equal(x.w.split(" ").length, 2);
});

test("forge: the stones can write the word, with traps beside them", () => {
  each(forge.generate, (p, ch, lv) => {
    const L = forge.LEVELS[ch][lv - 1];
    assert.ok(forge.find(p.w), p.w);
    if (p.stones) {
      const pile = p.stones.slice();
      for (const c of p.w.replace(" ", "")) {
        const i = pile.indexOf(c);
        assert.ok(i >= 0, p.w);
        pile.splice(i, 1);
      }
      assert.equal(pile.length, L.traps, p.w);
      assert.ok(p.stones.length <= 24);
    }
    assert.equal(ch === "treasure", p.w.includes(" "));
    assert.equal(forge.check(p, p.w), null);
  });
  const p = { w: "טבעת" };
  assert.deepEqual([forge.check(p, "תבעת").kind, forge.check(p, "תבעת").rule], ["ת>ט", "sound"]);
  assert.equal(forge.check(p, "טבע").kind, "missing");
  assert.equal(forge.check({ w: "ענן" }, "עננ").rule, "end");
  assert.equal(forge.check({ w: "כובע אדום" }, "כובע אדומ").word, 1);
  assert.equal(forge.mistakeText("ת>ט"), "ת במקום ט");
});

test("bridge: finals open with their letter, fireflies run out exactly in time", () => {
  each(bridge.generate, (p) => {
    const r = new bridge.Round(p);
    assert.ok(!r.won && !r.lost);
    while (r.next()) assert.ok(r.guess(r.next()).hit);
    assert.ok(r.won && [...p.w.replace(" ", "")].every((c) => r.shown(c)));
    const bad = new bridge.Round(p);
    const wrong = [..."אבגדהוזחטיכלמנסעפצקרשת"].filter((c) => !bad.letters.includes(c));
    assert.ok(wrong.length >= p.flies);
    wrong.slice(0, p.flies).forEach((c, i) => {
      assert.ok(!bad.lost, "awake until the last");
      bad.guess(c);
      assert.equal(bad.left, p.flies - i - 1);
    });
    assert.ok(bad.lost);
  });
  const r = new bridge.Round({ w: "ענן", flies: 8, open: [] });
  r.guess("נ");
  assert.ok(r.shown("ן") && !r.won);
});

test("families: the root is in every word, and never whole in a distractor", () => {
  assert.ok(FAMILIES.length >= 20 && FAMILIES.filter((f) => !f.src).length >= 13);
  assert.equal(new Set(FAMILIES.map((f) => f.root)).size, FAMILIES.length);
  for (const f of FAMILIES) {
    assert.ok(f.words.length >= 4 && f.near.length === 3, f.root);
    for (const w of [...f.words, ...f.near]) assert.match(w, NIQQUD);
    for (const w of f.words) assert.ok(crystals.rootAt(w, f.root), w);
    for (const w of f.near) {
      const n = [...f.root].filter((c) => crystals.lettersIn(w).includes(c)).length;
      assert.equal(n, 2, `${w} and ${f.root} share two letters`);
    }
    assert.ok(crystals.triples(f).length, `${f.root}: three words that share only the root`);
  }
});

test("crystals: one solution in every chamber", () => {
  const texts = new Set();
  each(crystals.generate, (p, ch) => {
    if (ch === "door") {
      const fits = p.tablets.filter((w) => [...p.root].every((c) => crystals.lettersIn(w).includes(c)));
      assert.deepEqual(fits.sort(), p.words.slice().sort(), p.key);
      assert.equal(new Set(p.tablets).size, p.tablets.length);
    } else if (ch === "twist") {
      assert.deepEqual(crystals.shared(p.words).sort(), [...p.root].sort());
      assert.ok([...p.root].every((c) => p.letters.includes(c)));
      assert.equal(new Set(p.letters).size, p.letters.length);
      if (p.tablets) assert.deepEqual(p.tablets.filter((w) => crystals.rootAt(w, p.root)), [p.extra]);
    } else {
      assert.deepEqual(p.spots.map((_, i) => i).filter((i) => p.sets[0][i] && p.sets[1][i]), [p.answer], p.key);
      if (p.lv > 2) assert.ok(p.sets.every((s) => s.filter(Boolean).length > 1), "both sentences are needed");
      assert.doesNotMatch(p.lines.join(""), NIQQUD);
      assert.match(p.say, NIQQUD);
      p.lines.forEach((l) => texts.add(l));
    }
  });
  assert.ok(texts.size >= 25, `${texts.size} different sentences`);
});

test("statues: every riddle has the right tier and is solved by its own line", () => {
  const all = Object.values(statues.POOLS).flat();
  assert.equal(all.length, 25);
  for (const [ch, list] of Object.entries(statues.POOLS))
    for (const id of list) {
      const p = statues.riddle(id);
      assert.ok(p && p.he.prompt && p.he.hint, id);
      const tier = statues.CATS.find((c) => c.id === p.cat).tier;
      assert.equal(tier, ch === "treasure" ? 3 : 2, id);
      const g = new statues.Play(id);
      for (let k = 0; ; k++) {
        const u = g.best();
        const r = g.play(statues.sqOf(u, 0), statues.sqOf(u, 1));
        if (r === "solved") break;
        assert.ok(r.reply && k < 5, id);
        g.make(r.reply);
        if (p.goal === "moves" && g.moves.length >= p.solution.length) break;
      }
      for (const u of p.accept || []) assert.equal(new statues.Play(id).play(statues.sqOf(u, 0), statues.sqOf(u, 1)), "solved");
    }
  for (const ch of CH) for (const l of statues.LEVELS[ch]) assert.ok(l.ids.length >= 3 && l.ids.every((i) => statues.POOLS[ch].includes(i)));
});

test("statues: a wrong move is seen as wrong and can be taken back", () => {
  const g = new statues.Play("waiting");
  const before = JSON.stringify(g.pieces());
  assert.ok(g.play(statues.sqOf("b1b8", 0), statues.sqOf("b1b8", 1)).wrong);
  g.undo();
  assert.equal(JSON.stringify(g.pieces()), before);
  assert.equal(g.targets(statues.sqOf("b1", 0)).length, 14);
});

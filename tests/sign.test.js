import test from "node:test";
import assert from "node:assert/strict";
import { generate } from "../puzzles/sign.js";

test("the sign points at exactly one door, and only both sentences together do", () => {
  for (let lv = 1; lv <= 4; lv++) {
    const keys = new Set();
    const answers = [0, 0, 0];
    for (let seed = 0; seed < 1000; seed++) {
      const s = generate(lv, seed);
      const [a, b] = s.sets;
      assert.equal(a.filter(Boolean).length, 2, s.key);
      assert.equal(b.filter(Boolean).length, 2, s.key);
      assert.deepEqual([0, 1, 2].filter((i) => a[i] && b[i]), [s.answer], s.key);
      assert.equal(new Set(s.doors.map((d) => d.color + d.pic)).size, 3);
      const marks = /[\u05B0-\u05BC]/.test(s.lines.join(""));
      assert.equal(marks, lv === 1, "niqqud only at level 1");
      assert.match(s.say, /[\u05B0-\u05BC]/);
      assert.ok(s.lines.filter((l) => /צד|אמצע/.test(l)).length < 2, "two sentences about places are too easy");
      keys.add(s.key);
      answers[s.answer]++;
    }
    assert.ok(keys.size > 150, `level ${lv}: ${keys.size} different signs`);
    assert.ok(Math.min(...answers) > 200, `level ${lv}: a favourite door ${answers}`);
  }
});

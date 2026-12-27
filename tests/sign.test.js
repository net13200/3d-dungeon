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

// Reads the sentences as a person would, without the generator's own bookkeeping.
test("read in plain Hebrew, every sign fits its door and no other", () => {
  const C = { אדומה: "red", כחולה: "blue", ירוקה: "green", צהובה: "yellow", סגולה: "purple" };
  const P = { כוכב: "star", ירח: "moon", לב: "heart", כתר: "crown", דג: "fish" };
  const fits = (text, doors, i) => {
    const t = text.replace(/\.$/, "");
    const near = (k, v) => doors.some((d, j) => d[k] === v && Math.abs(i - j) === 1);
    let m;
    if ((m = t.match(/^הצבע שלה על שתי דלתות$/))) return doors.filter((d) => d.color === doors[i].color).length === 2;
    if ((m = t.match(/^הציור שלה על שתי דלתות$/))) return doors.filter((d) => d.pic === doors[i].pic).length === 2;
    if ((m = t.match(/^היא ליד הדלת עם ה(.+)$/))) return near("pic", P[m[1]]);
    if ((m = t.match(/^היא ליד הדלת ה(.+)$/))) return near("color", C[m[1]]);
    if ((m = t.match(/^(יש|אין) עליה (.+)$/))) return (doors[i].pic === P[m[2]]) === (m[1] === "יש");
    if ((m = t.match(/^היא לא (בצד ימין|באמצע|בצד שמאל)$/))) return i !== ["בצד ימין", "באמצע", "בצד שמאל"].indexOf(m[1]);
    if ((m = t.match(/^היא (לא )?(.+)$/)) && C[m[2]]) return (doors[i].color === C[m[2]]) === !m[1];
    throw new Error("unknown sentence: " + t);
  };
  for (let lv = 2; lv <= 4; lv++)
    for (let seed = 0; seed < 1500; seed++) {
      const s = generate(lv, seed);
      const both = [0, 1, 2].filter((i) => s.lines.slice(1).every((l) => fits(l, s.doors, i)));
      assert.deepEqual(both, [s.answer], s.lines.join(" ") + JSON.stringify(s.doors));
    }
});

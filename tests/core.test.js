import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { newMatch, playLevel, record, setLevel } from "../js/match.js";
import { findPath, free } from "../js/path.js";
import { blank, repair, state, importData, exportData, hasScale } from "../js/store.js";
import { GAME_NAME } from "../js/config.js";

const run = (m, list) => list.reduce((x, c) => record(x, { first: c === "1", shown: c === "S" }), m);

test("level goes up after five first tries in a row, and stops at the top", () => {
  assert.equal(run(newMatch(2), [..."1111"]).level, 2);
  assert.equal(run(newMatch(2), [..."11111"]).level, 3);
  assert.equal(run(newMatch(2), [..."1111011111"]).level, 3);
  assert.equal(run(newMatch(4), [..."1111111111"]).level, 4);
});

test("two full solutions in a row give one easier puzzle, then back up", () => {
  let m = run(newMatch(3), [..."SS"]);
  assert.equal(playLevel(m), 2);
  assert.equal(m.level, 3);
  m = run(m, ["0"]);
  assert.equal(playLevel(m), 3);
  assert.equal(playLevel(run(newMatch(1), [..."SS"])), 1);
  assert.equal(playLevel(run(newMatch(3), [..."S0S"])), 3);
});

test("a level that stays too hard goes down; a parent's fixed level never moves", () => {
  assert.equal(run(newMatch(3), [..."0100100101"]).level, 2);
  assert.equal(run(newMatch(3), [..."0110110101"]).level, 3);
  const fixed = { ...newMatch(3), auto: false };
  assert.equal(run(fixed, [..."11111111"]).level, 3);
  assert.equal(playLevel(run(fixed, [..."SSSS"])), 3);
  assert.equal(setLevel(fixed, 9).level, 4);
  assert.equal(setLevel(fixed, 1).auto, false);
});

test("matching settles near 60–80% first tries for children of different skill", () => {
  let seed = 1;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  // Chance of a first try falls as the level passes the child's skill.
  for (const skill of [1.8, 2.5, 3.2]) {
    let m = newMatch(2);
    let ok = 0;
    for (let i = 0; i < 4000; i++) {
      const pr = 1 / (1 + Math.exp((playLevel(m) - skill) * 1.6 - 0.8));
      const first = rand() < pr;
      ok += first;
      m = record(m, { first, shown: !first && rand() < 0.3 });
    }
    const rate = ok / 4000;
    assert.ok(rate > 0.5 && rate < 0.85, `skill ${skill}: ${rate}`);
  }
});

test("paths go around things and end where they should", () => {
  const area = { inside: (x, z) => Math.hypot(x, z) < 10, blocks: [{ x: 0, z: 0, r: 2.5 }] };
  const path = findPath(area, { x: 0, z: 6 }, { x: 0, z: -6 });
  assert.deepEqual(path.at(-1), { x: 0, z: -6 });
  let at = { x: 0, z: 6 };
  for (const p of path) {
    for (let i = 0; i <= 20; i++) assert.ok(free(area, at.x + ((p.x - at.x) * i) / 20, at.z + ((p.z - at.z) * i) / 20));
    at = p;
  }
  const out = findPath(area, { x: 0, z: 6 }, { x: 30, z: 0 }).at(-1);
  assert.ok(free(area, out.x, out.z) && out.x > 8);
  assert.ok(findPath(area, { x: 0, z: 6 }, { x: 0, z: 0 }).length);
});

test("saves are repaired, exported and imported", () => {
  assert.throws(() => repair({ hello: 1 }));
  assert.throws(() => importData("not json"));
  const s = blank();
  s.child = { name: "x".repeat(50), gender: "?" };
  s.rooms.vault.wins.door = 1;
  delete s.rooms.stairs;
  delete s.settings.music;
  importData(JSON.stringify(s));
  assert.equal(state.child.name.length, 20);
  assert.equal(state.settings.music, true);
  assert.ok(state.rooms.stairs.match.level);
  assert.equal(hasScale("vault"), false);
  assert.equal(state.sign.level, 2);
  assert.equal(JSON.parse(exportData()).rooms.vault.wins.door, 1);
});

test("the offline list holds every file the game needs, and the title is the same everywhere", () => {
  const sw = readFileSync("sw.js", "utf8");
  const shell = [...sw.matchAll(/^\s+"([^"]+)",$/gm)].map((m) => m[1]).filter((f) => f !== "./");
  shell.forEach((f) => assert.ok(existsSync(f), "missing file " + f));
  for (const dir of ["js", "puzzles", "rooms", "css", "fonts", "models"]) for (const f of readdirSync(dir, { recursive: true }).filter((f) => /\.\w+$/.test(f))) assert.ok(shell.includes(`${dir}/${f}`), `not cached: ${dir}/${f}`);
  assert.ok(readFileSync("index.html", "utf8").includes(`<title>${GAME_NAME}</title>`));
  assert.equal(JSON.parse(readFileSync("manifest.webmanifest", "utf8")).name, GAME_NAME);
});

test("the download bar counts every file, by about its real size", async () => {
  const { measure } = await import("../tools/sizes.mjs");
  const listed = new Map([...readFileSync("js/load.js", "utf8").matchAll(/^\s+\["([^"]+)", (\d+), (\d+)\],$/gm)].map(([, f, a]) => [f, +a]));
  const real = measure();
  assert.deepEqual([...listed.keys()].sort(), real.map((x) => x[0]), "run node tools/sizes.mjs");
  for (const [f, size] of real) assert.ok(Math.abs(listed.get(f) - size) < 2000 + size * 0.1, `${f}: run node tools/sizes.mjs`);
});

test("the sculpted models are whole: every point follows real bones, and they are light", async () => {
  const { unpack } = await import("../js/unpack.js");
  for (const name of readdirSync("models")) {
    const b = readFileSync("models/" + name);
    const m = unpack(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
    const { points, corners, bones } = m.info;
    assert.equal(m.end, b.length, name);
    assert.ok(corners / 3 < 22000, name + ": triangles");
    assert.ok(m.index.every((i) => i < points), name);
    assert.ok(m.bone.every((i, k) => i < bones.length || m.weight[k] === 0), name);
    for (let i = 0; i < points; i++) assert.equal(m.weight.subarray(i * 4, i * 4 + 4).reduce((a, w) => a + w), 255, name);
    bones.forEach(([, up], i) => assert.ok(up < i, name));
  }
});

test("the review file is up to date, and every spoken phrase has niqqud in both genders", async () => {
  const { review } = await import("../tools/review.mjs");
  assert.equal(readFileSync("CONTENT-REVIEW.md", "utf8"), review(), "run node tools/review.mjs");
  const { PHRASES, piece } = await import("../js/phrases.js");
  for (const k of Object.keys(PHRASES)) for (const g of ["m", "f"]) assert.match(piece(k, g).text, /[\u05B0-\u05BC]/, k);
  // Every phrase the code asks for exists.
  const code = ["js/app.js", "rooms/vault.js"].map((f) => readFileSync(f, "utf8")).join("\n");
  for (const [, k] of code.matchAll(/speak\("(\w+)"[,)]/g)) assert.ok(PHRASES[k], k);
});

test("the device's voice, if it has to speak, gets the spelling that is said right", async () => {
  const { forVoice } = await import("../js/speech.js");
  assert.equal(forVoice("וְעַכְשָׁו תּוֹרְךָ"), "ועכשיו תּוֹרְךָ");
  assert.equal(forVoice("הֶחָתוּל"), "החתול");
  assert.equal(forVoice("הָרָץ, לַפָּרָשׁ"), "הָרָץ, לַפָּרָשׁ");
  assert.equal(forVoice("חֵית, תָּו, וָו."), "חֵית, תָּב, וָב.");
  assert.equal(forVoice("מִשְׂחָק"), "מִשְׂחָק");
});

test("every line of the game has a recorded clip", async () => {
  const { lines } = await import("../tools/voice/lines.mjs");
  const { find } = await import("../js/voice.js");
  const { words } = await import("../js/numbers.js");
  const { letterName, WORDS, SPELLS } = await import("../puzzles/spells.js");
  const { PUZZLES } = await import("../puzzles/index.js");
  const { generate } = await import("../puzzles/sign.js");
  const { packs, clips } = JSON.parse(readFileSync("voice/clips.json", "utf8"));
  assert.deepEqual(Object.keys(clips).sort(), lines().map((x) => x.key).sort(), "run tools/voice/build.py");
  const ends = {};
  for (const [p, at, size] of Object.values(clips)) {
    assert.ok(size > 1500, "too short");
    ends[p] = Math.max(ends[p] || 0, at + size);
  }
  assert.deepEqual(readdirSync("voice").sort(), ["clips.json", ...Object.values(packs)].sort());
  for (const [p, f] of Object.entries(packs)) assert.equal(readFileSync("voice/" + f).length, ends[p], f);
  const has = (t) => assert.ok(find(clips, t), t);
  // What is put together while playing.
  for (let n = 0; n < 1000; n++) has(words(n) + ".");
  assert.deepEqual(find(clips, words(325)), ["שְׁלוֹשׁ מֵאוֹת", "עֶשְׂרִים וְחָמֵשׁ"]);
  for (const { w } of [...WORDS, ...SPELLS]) has([...w.replace(" ", "")].map(letterName).join(", ") + ".");
  for (let lv = 1; lv <= 4; lv++) for (let s = 5000; s < 7000; s++) has(generate(lv, s).say), has(PUZZLES.crystals.generate("treasure", lv, s).say);
  assert.equal(find(clips, "מִלָּה שֶׁאֵינֶנָּה"), null);
});

test("nothing is spoken without niqqud", async () => {
  const { WORDS, CATEGORIES, SPELLS } = await import("../puzzles/spells.js");
  const { TEXT } = await import("../puzzles/chesstext.js");
  const { POOLS } = await import("../puzzles/statues.js");
  assert.deepEqual(Object.keys(TEXT).sort(), Object.values(POOLS).flat().sort());
  const all = [...WORDS.map((x) => x.say), ...SPELLS.map((x) => x.n), ...Object.values(CATEGORIES).map((c) => c.say), ...Object.values(TEXT).flatMap((t) => t.slice(1))];
  for (const t of all) {
    for (const w of t.match(/[א-ת\u05B0-\u05C7]+/g)) if (w.replace(/[^א-ת]/g, "").length > 1) assert.match(w, /[\u05B0-\u05BB\u05BC]/, `${w} in ${t}`);
    assert.doesNotMatch(t.replace(/[^א-ת ]/g, ""), /רגלי/);
  }
});

test("a level the parent chooses holds for that chamber alone, also from an old save", async () => {
  const { repair, blank, state, fixLevel, levelOf } = await import("../js/store.js");
  const { Session } = await import("../js/session.js");
  const old = blank();
  delete old.rooms.vault.fixed;
  old.rooms.vault.match = { ...old.rooms.vault.match, level: 3, auto: false };
  assert.deepEqual(repair(old).rooms.vault.fixed, { door: 3, twist: 3, treasure: 3 });
  fixLevel("stairs", "door", 4);
  assert.deepEqual([levelOf("stairs", "door"), levelOf("stairs", "twist")], [4, 2]);
  let n = 0;
  const make = (ch, lv) => ({ ch, lv, kind: "x", key: "t" + n++ });
  for (let i = 0; i < 12; i++) {
    const s = new Session("stairs", "door", make);
    assert.equal(s.cur.puzzle.lv, 4);
    s.cur.misses = 1;
    s.solved();
  }
  assert.equal(state.rooms.stairs.match.level, 2);
  assert.equal(state.rooms.stairs.match.recent.length, 0);
});

test("the land under the flight fits itself on every side, and the dragon stays above it", async () => {
  const { land, ground, T, SAILS } = await import("../rooms/land.js");
  for (let i = 0; i < 3000; i++) {
    const [x, z] = [((i * 0.618) % 1) * T - T / 2, ((i * 0.7549) % 1) * T - T / 2];
    assert.ok(Math.abs(land(x, z) - land(x + T, z - T)) < 1e-6, `edge at ${x}, ${z}`);
    assert.ok(land(x, z) < ground(x, z) + 9, `too high at ${x}, ${z}`);
  }
  assert.ok(ground(0, -22.5) + 9 > 27.5, "he flies over the castle's flag");
  for (const [x, , z] of SAILS) assert.ok(land(x, z) > 0.5, "a mill stands on dry land");
});

test("the next hint takes a few minutes, riddles solved alone bring it closer, and misses are no way around it", async () => {
  const hints = await import("../js/hints.js");
  const { state, repair, blank } = await import("../js/store.js");
  const { HINT_WAIT, HINT_SOONER } = await import("../js/config.js");
  const { Session } = await import("../js/session.js");
  const { PHRASES } = await import("../js/phrases.js");
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1000, `${a} is not about ${b}`);
  assert.equal(hints.left(), 0, "the first hint is ready at once");
  hints.used();
  near(hints.left(), HINT_WAIT);
  for (let m = 1; m <= Math.ceil(HINT_WAIT / 60000); m++) assert.ok(PHRASES["hintIn" + m], `a line for ${m} minutes`);
  let n = 0;
  const s = new Session("forge", "twist", (ch, lv) => ({ ch, lv, kind: "x", key: "h" + n++ }));
  assert.deepEqual([s.miss("a"), s.miss("a"), s.miss("a")], [1, 1, 3]);
  s.shown();
  near(hints.left(), HINT_WAIT); // the solution was shown: nothing earned
  s.solved();
  near(hints.left(), HINT_WAIT - HINT_SOONER);
  s.deal();
  assert.equal(s.hint(), 1);
  s.solved();
  near(hints.left(), HINT_WAIT - HINT_SOONER); // with a hint
  state.hintAt = Date.now() + 1e9; // a changed clock
  assert.equal(hints.left(), HINT_WAIT);
  assert.equal(repair({ ...blank(), hintAt: "x" }).hintAt, 0);
  state.hintAt = 0;
});

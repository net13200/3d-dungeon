/* Browser test with real touches: node tests/e2e.mjs [chromium|webkit] [WxH] [1|2|<room>|dragon|turn]
 * Part 1: first visit, playing, three misses, reload, lost graphics.
 * Part 2: offline, two chambers, the scale, the parents' area.
 * A room's name (stairs, crystals, forge, bridge, statues): its three chambers;
 * stairs-door is only one of them.
 * dragon: the gate, the bells, waking up and the flight.
 * voice: the recorded voice really plays, also offline; without it captions appear.
 * turn: turning the phone in the middle of every kind of riddle.
 * LEVEL=4 in front plays a room at that level (normally 2).
 * Needs Playwright (with that browser) and nothing else; serves the folder itself.
 * Screenshots go to tests/shots/. */
import { createRequire } from "node:module";
import { createServer } from "node:http";
import { readFile, mkdir } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import assert from "node:assert/strict";

const require = createRequire(import.meta.url);
let pw;
try {
  pw = require("playwright");
} catch (_) {
  pw = createRequire("/opt/node-tools/node_modules/")("playwright");
}
const [engineName = "chromium", dims = "390x844", partNo = "1"] = process.argv.slice(2);
const [width, height] = dims.split("x").map(Number);
const root = new URL("..", import.meta.url).pathname;
const shots = join(root, "tests/shots");
await mkdir(shots, { recursive: true });

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json" };
const server = createServer(async (q, r) => {
  try {
    const p = normalize(decodeURIComponent(new URL(q.url, "http://x").pathname)).replace(/\/$/, "/index.html");
    const body = await readFile(join(root, p));
    r.writeHead(200, { "content-type": TYPES[extname(p)] || "application/octet-stream" }).end(body);
  } catch (_) {
    r.writeHead(404).end();
  }
});
await new Promise((ok) => server.listen(0, ok));
const url = `http://localhost:${server.address().port}/?debug&fast`;

const browser = await pw[engineName].launch(engineName === "chromium" ? { args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] } : {});
const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: true, reducedMotion: "reduce", locale: "he-IL" });
const page = await ctx.newPage();
const errors = [];
const outside = [];
const unsaid = []; // lines without a recorded clip
page.on("console", (m) => /^no clip/.test(m.text()) && unsaid.push(m.text()));
page.on("pageerror", (e) => errors.push(String(e.stack || e)));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
page.on("request", (q) => !/^(http:\/\/localhost|data:|blob:)/.test(q.url()) && outside.push(q.url()));

const shot = (n) => page.screenshot({ path: join(shots, `${engineName}-${dims}-${n}.png`) });
const G = (f, a) => page.evaluate(f, a);
const ready = () => page.waitForFunction(() => document.documentElement.dataset.ready === "1", null, { timeout: 15000 });
const until = (f, a, t = 30000) => page.waitForFunction(f, a, { timeout: t });
// The middle of a thing on the screen, checked to be the thing a finger would hit there.
const spot = (id) =>
  G((id) => {
    const e = dungeon.engine;
    const t = e.viewNow().targets.find((x) => x.id === id);
    const s = e.screenOf(t.pos);
    return { ...s, hit: e.pick(s.x, s.y)?.id };
  }, id);
async function tap(id) {
  const s = await spot(id);
  assert.equal(s.hit, id, `a tap on ${id} lands on ${s.hit}`);
  assert.ok(s.x > 0 && s.x < width && s.y > 0 && s.y < height, `${id} is on the screen`);
  await page.touchscreen.tap(s.x, s.y);
  await page.waitForTimeout(60);
}
const vault = () => G(() => {
  const v = dungeon.engine.viewNow();
  return { puzzle: v.p, floor: v.table.floor, scale: v.table.scale, dial: v.dial, busy: v.busy, index: v.session.index, help: v.session.cur?.help };
});
const answer = () => G(() => ({ i: dungeon.sign().answer, key: dungeon.sign().key }));
const free = () => until(() => dungeon.engine.viewNow().p && !dungeon.engine.viewNow().busy, null, 60000);
async function dial(n) {
  const want = [n % 10, Math.floor(n / 10) % 10, Math.floor(n / 100)];
  for (let i = 0; i < 3; i++) {
    const now = (await vault()).dial[i];
    const up = (want[i] - now + 10) % 10;
    for (let k = 0; k < Math.min(up, 10 - up); k++) await tap((up <= 5 ? "up" : "down") + i);
  }
  assert.deepEqual((await vault()).dial, want);
}

const ROOM_NAMES = ["stairs", "crystals", "forge", "bridge", "statues"];
const key = () => G(() => dungeon.engine.viewNow().p.key);
async function enter() {
  await page.goto(url);
  await ready();
  await G((lv) => {
    dungeon.store.state.child = { name: "נועם", gender: "m" };
    dungeon.store.state.met.hub = true;
    if (lv) for (const r of Object.values(dungeon.store.state.rooms)) r.match.level = lv;
    dungeon.store.save();
  }, Number(process.env.LEVEL || 0));
  await voiceKept(); // a reload cuts off a download, which WebKit reports as an error
  await page.reload();
  await ready();
  await page.waitForSelector("#splash", { state: "detached", timeout: 15000 });
  await page.click("#play");
}
// Ready for a tap, with everything at rest.
async function settle() {
  await free();
  await page.waitForTimeout(700);
  await free();
}
// Taps what the room itself says is right, one thing after the other.
async function solve() {
  await settle();
  const at = await key();
  for (let n = 0; n < 60; n++) {
    const id = await G((at) => {
      const v = dungeon.engine.viewNow();
      if (v.p?.key !== at || v.over || v.leaving) return "";
      return v.busy ? null : (v.plan?.length ? v.plan : (v.plan = v.solution())).shift();
    }, at);
    if (id === "") return;
    if (id) await tap(id);
    await page.waitForTimeout(id ? 350 : 200);
  }
  throw new Error("not solved");
}
async function solveTurned() {
  const old = await key();
  const count = () => G(() => dungeon.engine.viewNow().session?.index);
  const before = await count(); // goes up at once; the new riddle comes a moment later
  for (let n = 0; n < 60 && (await key()) === old && !(await G(() => dungeon.engine.viewNow().over)); n++) {
    const id = await G(() => (dungeon.engine.viewNow().busy ? null : dungeon.engine.viewNow().solution()));
    if (id?.length) for (const k of id) {
      await until(() => !dungeon.engine.viewNow().busy || dungeon.engine.viewNow().over);
      if (await G(() => dungeon.engine.viewNow().over)) return;
      const s = await spot(k);
      await page.touchscreen.tap(s.x, s.y);
      await page.waitForTimeout(350);
    }
    await page.waitForTimeout(200);
  }
  assert.ok((await count()) !== before || (await key()) !== old || (await G(() => dungeon.engine.viewNow().over)), "solved after turning");
}
// All six packs of the voice are on the device.
async function voiceKept() {
  for (let i = 0; i < 120; i++) {
    if ((await G(async () => (await (await caches.open("dragon-dungeon-voice")).keys()).length)) === 6) return;
    await page.waitForTimeout(500);
  }
  throw new Error("the voice did not arrive");
}
const tooSmall = () =>
  G(() => {
    const e = dungeon.engine;
    return e.viewNow().targets.filter((t) => !t.off?.()).map((t) => {
      const c = [-1, 1].map((k) => e.screenOf(t.pos.clone().setX(t.pos.x + (k * t.size.x) / 2)));
      const d = [-1, 1].map((k) => e.screenOf(t.pos.clone().setZ(t.pos.z + (k * t.size.z) / 2).setY(t.pos.y - (k * t.size.y) / 2)));
      return [t.id, Math.round(Math.hypot(c[1].x - c[0].x, c[1].y - c[0].y)), Math.round(Math.hypot(d[1].x - d[0].x, d[1].y - d[0].y))];
    }).filter(([, a, b]) => Math.min(a, b) < 56);
  });
const [roomId, chamberName] = partNo.split("-");
const steps = [];
const step = (n) => (steps.push(n), console.log(`  ${engineName} ${dims}: ${n}`));
try {
  if (partNo === "voice") {
  const real = url + "&aloud";
  const said = () => G(() => dungeon.audio.spoken.map((x) => x.join(": ")));
  await page.goto(real);
  await ready();
  await page.locator("#splash").click({ timeout: 3000 }).catch(() => {});
  await page.waitForSelector("#splash", { state: "detached" });
  await page.fill("#name", "נועם");
  await page.click("#setup .btn");
  await page.waitForTimeout(300);
  await page.click("#play");
  const from = Date.now();
  await page.waitForTimeout(1500);
  assert.ok(await page.locator("#caption").isHidden(), "no captions while the voice speaks");
  await until(() => dungeon.audio.spoken.length === 1, null, 40000);
  assert.ok(Date.now() - from > 6000, "the introduction takes its time");
  await until(() => dungeon.audio.spoken.length === 2, null, 20000);
  let s = await said();
  assert.ok(s.every((x) => x.startsWith("clip: ")) && !s.join().includes("נועם"), s.join("; "));
  step("the voice speaks, and leaves out the name");

  // A new sentence stops the old one, and only the new one is heard to the end.
  const cut = await G(async () => {
    const p = (text) => dungeon.audio.say([{ text }]);
    const a = p("בַּכַּסֶּפֶת יֵשׁ שְׁלוֹשׁ מֵאוֹת עֶשְׂרִים וְחָמֵשׁ.");
    await new Promise((r) => setTimeout(r, 700));
    return Promise.all([a, p("נָכוֹן!")]);
  });
  assert.deepEqual(cut, [false, true]);
  step("a new line stops the old one");

  await voiceKept();
  await G(() => navigator.serviceWorker.ready.then(() => true));
  await page.waitForTimeout(1500);
  if (engineName === "chromium") {
    await ctx.setOffline(true);
    await page.reload();
    await ready();
    await page.waitForSelector("#splash", { state: "detached", timeout: 15000 });
    await page.click("#play");
    await until(() => dungeon.audio.spoken.length === 1, null, 40000);
    assert.match((await said())[0], /^clip: /);
    await ctx.setOffline(false);
    step("it speaks offline too");
  }
  // With neither clips nor a voice in the device, the captions appear.
  await G(async () => {
    for (const k of await caches.keys()) await caches.delete(k);
    for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister();
  });
  await page.addInitScript(() => {
    const real = window.fetch;
    window.fetch = (u, ...a) => (String(u).endsWith(".pack") ? Promise.reject(new Error("no network")) : real(u, ...a));
  });
  await page.goto(url);
  await ready();
  await page.waitForSelector("#splash", { state: "detached", timeout: 15000 });
  await page.click("#play");
  await page.waitForFunction(() => !document.querySelector("#caption").hidden, null, { timeout: 15000 });
  assert.ok((await said()).every((x) => x.startsWith(": ")));
  await shot("voice-captions");
  step("captions without any voice");
  } else if (partNo === "1") {
  // First visit: splash, set-up by a parent, title.
  await page.goto(url);
  await ready();
  await page.locator("#splash").click({ timeout: 3000 }).catch(() => {});
  await page.waitForSelector("#splash", { state: "detached" });
  await page.fill("#name", "נועם");
  await shot("1-setup");
  await page.click("#setup .btn");
  await page.waitForTimeout(300);
  await shot("2-title");
  await page.click("#play");
  await page.waitForTimeout(700);
  await shot("3-hub");
  step("set-up and hub");

  await tap("vault");
  await until(() => dungeon.engine.viewNow().doors?.length === 3 && dungeon.engine.viewNow().board, null, 20000);
  await page.waitForTimeout(700);
  await shot("4-hall");
  // A wrong door brings a new sign; the one the sign means opens.
  const before = await answer();
  await tap("door" + ((before.i + 1) % 3));
  await until((k) => window.dungeon.sign().key !== k, before.key);
  await until(() => !dungeon.engine.viewNow().busy);
  await page.waitForTimeout(600);
  await shot("4b-hall-again");
  await tap("door" + (await answer()).i);
  await until(() => dungeon.engine.viewNow().p, null, 20000);
  await free();
  await page.waitForTimeout(1500);
  await shot("5-vault");
  step("walked to the first chamber");

  // Every touch target is at least 56 px, measured on its box.
  const small = await G(() => {
    const e = dungeon.engine;
    return e.viewNow().targets.filter((t) => !t.off?.()).map((t) => {
      const c = [-1, 1].map((k) => e.screenOf(t.pos.clone().setX(t.pos.x + (k * t.size.x) / 2)));
      const d = [-1, 1].map((k) => e.screenOf(t.pos.clone().setZ(t.pos.z + (k * t.size.z) / 2)));
      return [t.id, Math.round(Math.hypot(c[1].x - c[0].x, c[1].y - c[0].y)), Math.round(Math.hypot(d[1].x - d[0].x, d[1].y - d[0].y))];
    }).filter(([, a, b]) => Math.min(a, b) < 56);
  });
  assert.deepEqual(small, [], "small targets");

  // Puzzle 1 with treasure: break through the zero, drag one piece, tap the others.
  let v = await vault();
  const start = v.floor.slice();
  await tap("floor2");
  await tap("floor1");
  v = await vault();
  assert.deepEqual(v.floor, [start[0] + 10, 9, start[2] - 1]);
  const a = await spot("floor0");
  const b = await spot("tray0");
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2, { steps: 4 });
  await page.mouse.move(b.x, b.y, { steps: 4 });
  await page.mouse.up();
  v = await vault();
  assert.equal(v.scale[0], 1, "a dragged coin lands in the tray");
  const need = [v.puzzle.nums[1] % 10, Math.floor(v.puzzle.nums[1] / 10) % 10, Math.floor(v.puzzle.nums[1] / 100)];
  for (let i = 0; i < 3; i++) for (let k = i ? 0 : 1; k < need[i]; k++) await tap("tray" + i);
  v = await vault();
  assert.equal(v.floor[0] + v.floor[1] * 10 + v.floor[2] * 100, v.puzzle.answer);
  await page.waitForTimeout(900);
  await dial(v.puzzle.answer);
  await page.waitForTimeout(400);
  await shot("6-paid");
  await tap("wheel");
  await until(() => dungeon.engine.viewNow().session.index === 1);
  await free();
  step("solved with treasure (tap and drag)");

  // Puzzle 2: three misses. Twice the mistake is explained, then the whole solution and a new riddle.
  // The first step comes only from the hint button, and the hints have to wait.
  const old = (await vault()).puzzle;
  const untouched = (await vault()).floor;
  await dial(1);
  await tap("wheel");
  await until(() => dungeon.engine.viewNow().session.cur.misses === 1);
  await free();
  await page.waitForTimeout(500);
  await shot("7-miss1");
  await tap("wheel");
  await until(() => dungeon.engine.viewNow().session.cur.misses === 2);
  await free();
  v = await vault();
  assert.equal(v.help, 0, "a miss is not a hint");
  assert.deepEqual(v.floor, untouched, "a miss does not give the first step");
  for (let k = 1; k <= 2; k++) {
    await page.click("#b-hint");
    await until((k) => dungeon.engine.viewNow().session.cur.help === k, k);
    await free();
    await G(() => (dungeon.store.state.hintAt = 0));
  }
  assert.notDeepEqual((await vault()).floor, untouched, "the second hint is a first step");
  // The helper's step must leave him in the middle of a solvable riddle.
  await tap("wheel");
  await page.waitForTimeout(6000);
  await shot("8-solution");
  await until((k) => dungeon.engine.viewNow().p.key !== k, old.key, 90000);
  await free();
  v = await vault();
  assert.equal(v.index, 1, "a shown puzzle does not count");
  step("three misses");

  // Progress and the riddle on the table survive a reload; then the graphics context is lost.
  await page.reload();
  await ready();
  await page.locator("#splash").click({ timeout: 3000 }).catch(() => {});
  await page.waitForSelector("#splash", { state: "detached" });
  await page.click("#play");
  await G(() => dungeon.chamber("vault", "door"));
  await until(() => dungeon.engine.viewNow().p);
  await free();
  const w = await vault();
  assert.equal(w.index, 1);
  assert.equal(w.puzzle.key, v.puzzle.key);
  const lost = await G(async () => {
    const x = dungeon.engine.renderer.getContext().getExtension("WEBGL_lose_context");
    if (!x) return false;
    x.loseContext();
    await new Promise((r) => setTimeout(r, 400));
    x.restoreContext();
    await new Promise((r) => setTimeout(r, 900));
    return !dungeon.engine.renderer.getContext().isContextLost();
  });
  assert.ok(lost, "graphics come back");
  await shot("9-restored");
  step("reload and lost graphics");

  } else if (partNo === "dragon") {
  await enter();
  await G(() => {
    const s = dungeon.store.state;
    for (const id in s.rooms) s.rooms[id].wins = { door: 1, twist: 1, treasure: 1 };
    s.items = Object.keys(s.rooms).map((id) => id + "-treasure");
    s.finale.bells = ["vault", "stairs", "crystals", "bridge"];
    dungeon.store.save();
    dungeon.hub();
  });
  await until(() => dungeon.engine.viewNow().friends?.length === 6);
  await page.waitForTimeout(1200);
  await shot("dragon-0-hub");
  await tap("gate");
  await until(() => dungeon.engine.viewNow().bells, null, 30000);
  await page.waitForTimeout(1200);
  await shot("dragon-1-lair");
  assert.deepEqual(await tooSmall(), []);
  for (const id of ["forge", "statues"]) {
    await tap("bell-" + id);
    await until((id) => dungeon.engine.viewNow().p && dungeon.engine.viewNow().id === id, id, 30000);
    await solve();
    await until(() => !dungeon.engine.viewNow().p, null, 60000);
    step("bell of " + id);
  }
  await page.waitForTimeout(3800);
  await shot("dragon-2-awake");
  await until(() => dungeon.engine.viewNow().steer, null, 60000);
  assert.equal(await G(() => dungeon.store.state.finale.awake), true);
  await page.waitForTimeout(1500);
  await shot("dragon-3-flight");
  const from = await G(() => dungeon.engine.viewNow().yaw);
  await page.mouse.move(width * 0.9, height * 0.3);
  await page.mouse.down();
  // Waits for the turn, not for the clock: a slow computer draws fewer pictures in a second.
  await until((from) => dungeon.engine.viewNow().yaw < from - 0.2, from, 20000);
  await shot("dragon-4-turn");
  await page.mouse.up();
  const calls = await G(() => dungeon.engine.stats());
  assert.ok(calls.calls < 150, `${calls.calls} draw calls`);
  await page.click("#b-home");
  await until(() => dungeon.engine.viewNow().bells);
  await page.waitForTimeout(900);
  await tap("dragon");
  await until(() => dungeon.engine.viewNow().steer, null, 30000);
  step(`flies again (${calls.calls} draw calls, ${calls.triangles} triangles)`);

  } else if (partNo === "turn") {
  // The phone is turned in the middle of a riddle: everything is still there and works.
  await enter();
  for (const id of ROOM_NAMES) for (const ch of ["door", "twist"]) {
    await page.setViewportSize({ width, height });
    await G(([id, ch]) => dungeon.chamber(id, ch), [id, ch]);
    await until(([id, ch]) => dungeon.engine.viewNow().p && dungeon.engine.viewNow().id === id && dungeon.engine.viewNow().ch === ch, [id, ch]);
    await settle();
    const plan = await G(() => dungeon.engine.viewNow().solution());
    if (plan.length > 1) await tap(plan[0]);
    await settle();
    await page.setViewportSize({ width: height, height: width });
    await settle();
    await shot(`turn-${id}-${ch}`);
    const lost = await G(() => {
      const e = dungeon.engine;
      return e.viewNow().targets.filter((t) => !t.off?.()).filter((t) => {
        const s = e.screenOf(t.pos);
        return e.pick(s.x, s.y) !== t || s.x < 0 || s.y < 0 || s.x > innerWidth || s.y > innerHeight;
      }).map((t) => t.id);
    });
    assert.deepEqual(lost, [], `${id} ${ch}: out of reach after turning`);
    await solveTurned();
    step(`turned in ${id} ${ch}`);
  }

  } else if (ROOM_NAMES.includes(roomId)) {
  await enter();
  for (const ch of chamberName ? [chamberName] : ["door", "twist", "treasure"]) {
    await G(([id, ch]) => dungeon.chamber(id, ch), [roomId, ch]);
    await until((ch) => dungeon.engine.viewNow().p && dungeon.engine.viewNow().ch === ch, ch);
    await free();
    await page.waitForTimeout(1300);
    await shot(`${roomId}-${ch}-1`);
    // Chess squares cannot be 56 px on a narrow phone; everything else is.
    const small = await tooSmall();
    if (roomId !== "statues") assert.deepEqual(small, [], "small targets");
    await solve();
    await until(() => dungeon.engine.viewNow().session?.index === 1, null, 60000);
    step(`${ch}: solved`);
    // Three misses: twice what was wrong, then the whole solution and a new puzzle.
    await settle();
    const old = await key();
    for (let k = 1; k <= 3; k++) {
      await settle();
      if ((await key()) !== old) break;
      for (const id of await G(() => dungeon.engine.viewNow().wrong())) {
        await until(() => !dungeon.engine.viewNow().busy);
        await tap(id);
        await page.waitForTimeout(300);
      }
      if (roomId !== "bridge") {
        await until((k) => dungeon.engine.viewNow().session.cur.misses >= k, k);
        if (k === 1) await page.waitForTimeout(500), await shot(`${roomId}-${ch}-2`);
      }
    }
    if (roomId === "bridge") {
      await shot(`${roomId}-${ch}-2`);
      while ((await key()) === old) {
        const w = await G(() => (dungeon.engine.viewNow().busy ? null : dungeon.engine.viewNow().wrong()[0]));
        if (w && w !== "key-1") await tap(w);
        await page.waitForTimeout(150);
      }
    }
    await until((k) => dungeon.engine.viewNow().p.key !== k, old, 120000);
    await settle();
    assert.equal(await G(() => dungeon.engine.viewNow().session.index), 1, "a shown puzzle does not count");
    step(`${ch}: three misses`);
    if (ch === "door") {
      const now = await key();
      await page.reload();
      await ready();
      await page.waitForSelector("#splash", { state: "detached", timeout: 15000 });
      await page.click("#play");
      await G(([id, ch]) => dungeon.chamber(id, ch), [roomId, ch]);
      await until(() => dungeon.engine.viewNow().p);
      await settle();
      assert.equal(await key(), now, "the puzzle survives a reload");
      // All three hints by the button, then to the end of the chamber.
      const help = () => G(() => dungeon.engine.viewNow().session.cur.help);
      for (let k = 1; k <= 2; k++) {
        await page.click("#b-hint");
        await until((k) => dungeon.engine.viewNow().session.cur.help === k, k);
        await settle();
        // The next one has to wait, and the button says how long.
        await page.click("#b-hint");
        await page.waitForSelector("#b-hint.wait.count");
        assert.match(await page.locator("#b-hint b").innerText(), /^(3:00|2:\d\d)$/);
        assert.equal(await help(), k, "a hint before its time");
        if (k === 1) {
          await shot(`${roomId}-${ch}-wait`);
          await G(() => (dungeon.store.state.hintAt = Date.now() + 500));
          await page.waitForSelector("#b-hint.ready:not(.wait)");
          await settle();
        }
      }
      await page.waitForTimeout(400);
      await shot(`${roomId}-${ch}-3`);
      await solve();
      await until(() => dungeon.engine.viewNow().session?.index === 2, null, 60000);
      await solve();
      await until(() => !dungeon.engine.viewNow().p, null, 60000);
      assert.equal(await G((id) => dungeon.store.state.rooms[id].wins.door, roomId), 1);
      await page.waitForTimeout(700);
      await shot(`${roomId}-hall`);
      step("reload, hints, door open");
    }
  }
  const calls = await G(() => dungeon.engine.stats().calls);
  assert.ok(calls < 150, `${calls} draw calls`);
  step(`${calls} draw calls`);

  } else {
  // A chamber by head, offline. The door opens and leads back to the hall.
  await page.goto(url);
  await ready();
  await G(() => {
    dungeon.store.state.child = { name: "נועה", gender: "f" };
    dungeon.store.state.rooms.vault.solved.door = 1;
    dungeon.store.save();
  });
  await G(() => navigator.serviceWorker?.ready.then(() => 1)).catch(() => {});
  await page.waitForTimeout(800);
  await voiceKept();
  if (engineName === "chromium") await ctx.setOffline(true);
  else await new Promise((r) => (server.close(r), server.closeAllConnections())); // WebKit: take the server away
  await page.reload();
  await ready();
  await page.waitForSelector("#splash", { state: "detached", timeout: 15000 });
  await page.click("#play");
  await G(() => dungeon.chamber("vault", "door"));
  await until(() => dungeon.engine.viewNow().p);
  for (let k = 0; k < 2; k++) {
    await free();
    const at = await vault();
    await dial(at.puzzle.answer);
    await tap("wheel");
    if (k === 0) await until((i) => dungeon.engine.viewNow().session.index > i, at.index);
  }
  await until(() => dungeon.engine.viewNow().doors?.length === 3 && dungeon.engine.viewNow().board && !dungeon.engine.viewNow().p);
  assert.equal(await G(() => dungeon.store.state.rooms.vault.wins.door), 1);
  step("offline, first door open");

  // The second chamber earns the scale and wakes the hub.
  await page.waitForTimeout(500);
  await tap("door" + (await answer()).i);
  await until(() => dungeon.engine.viewNow().p);
  for (let k = 0; k < 3; k++) {
    await free();
    const at = await vault();
    if (at.puzzle.kind === "add") {
      for (const i of [0, 1, 2]) if ((await vault()).scale[i]) await tap("tray" + i);
      await page.waitForTimeout(700);
      await shot("10-add");
      for (const i of [0, 1]) await tap("star" + i);
      const f = (await vault()).floor;
      assert.equal(f[0] + f[1] * 10 + f[2] * 100, at.puzzle.answer);
      assert.ok(f.every((n) => n < 10));
    }
    await dial(at.puzzle.answer);
    await tap("wheel");
    if (k < 2) await until((i) => dungeon.engine.viewNow().session.index > i, at.index);
  }
  await until(() => dungeon.engine.viewNow().friends?.length === 1);
  await page.waitForTimeout(900);
  await shot("11-hub-awake");
  assert.ok(await G(() => dungeon.store.hasScale("vault")));
  step("scale earned, hub awake");

  // The parents' area: long press and a multiplication.
  await page.waitForTimeout(500);
  await page.click("#b-home");
  const lock = await page.locator("#lock").boundingBox();
  await page.mouse.move(lock.x + 28, lock.y + 28);
  await page.mouse.down();
  await page.waitForSelector(".gate", { timeout: 10000 }); // held until it opens: 1.2 s, more on a slow machine
  await page.mouse.up();
  const [m, n] = (await page.textContent(".gate .q")).match(/\d+/g).map(Number);
  for (const c of String(m * n)) await page.click(`[data-k="${c}"]`);
  await page.click('[data-k="✓"]');
  await page.click('details[data-room="vault"] summary');
  await page.click('[data-r="vault"][data-c="treasure"][data-fix="4"]');
  await page.waitForTimeout(200);
  await shot("12-parents");
  assert.equal(await G(() => dungeon.store.levelOf("vault", "treasure")), 4);
  assert.ok(await G(() => dungeon.store.levelOf("vault", "door") < 4), "only that chamber changes");
  await page.click("#close");
  await G(() => dungeon.chamber("vault", "treasure"));
  await until(() => dungeon.engine.viewNow().p);
  await page.click("#play").catch(() => {});
  await free();
  await page.waitForTimeout(1200);
  assert.equal((await vault()).puzzle.lv, 4);
  await shot("13-treasure");
  const calls = await G(() => dungeon.engine.stats().calls);
  assert.ok(calls < 150, `${calls} draw calls`);
  step(`parents' area and level 4 (${calls} draw calls)`);

  }
  assert.deepEqual(outside, [], "requests to other sites");
  assert.deepEqual(unsaid, [], "lines without a clip");
  assert.deepEqual(errors.filter((e) => !/WebGL|GPU stall|Failed to load resource|CONTEXT_LOST/i.test(e)), []);
  console.log(`ok ${engineName} ${dims} part ${partNo}`);
} catch (e) {
  await shot("failed").catch(() => {});
  console.log(`FAILED ${engineName} ${dims} after "${steps.at(-1)}":`, e.message, errors.slice(0, 3));
  process.exitCode = 1;
}
await browser.close();
server.close();

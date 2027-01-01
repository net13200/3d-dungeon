// The way through the castle: title → hub → a room's hall → a chamber, and back.
import * as store from "./store.js";
import * as audio from "./audio.js";
import { load as loadVoice } from "./voice.js";
import * as ui from "./ui.js";
import * as engine from "./engine.js";
import { piece } from "./phrases.js";
import { Session, Single } from "./session.js";
import { ROOMS, CHAMBERS } from "./config.js";
import { playLevel, record } from "./match.js";
import * as hints from "./hints.js";
import { newSeed } from "./rng.js";
import { Hub } from "../rooms/hub.js";
import { Hall } from "../rooms/hall.js";
import { Vault } from "../rooms/vault.js";
import { Stairs } from "../rooms/stairs.js";
import { Crystals } from "../rooms/crystals.js";
import { Forge } from "../rooms/forge.js";
import { Bridge } from "../rooms/bridge.js";
import { Statues } from "../rooms/statues.js";
import { Lair } from "../rooms/lair.js";
import { Flight } from "../rooms/flight.js";
import { wardrobe } from "./actors.js";
import { loadModels } from "./models.js";
import { PUZZLES } from "../puzzles/index.js";
import { generate as makeSign } from "../puzzles/sign.js";

const VIEWS = { vault: Vault, stairs: Stairs, crystals: Crystals, forge: Forge, bridge: Bridge, statues: Statues };
const HERE = { vault: "hereVault", stairs: "hereStairs", crystals: "hereCrystals", forge: "hereForge", bridge: "hereBridge", statues: "hereStatues" };
const GOT = { vault: "gotLantern", stairs: "gotCape", crystals: "gotNecklace", forge: "gotHat", bridge: "gotFirefly", statues: "gotCrown" };

store.state.session++;
store.save();
const gender = () => store.state.child?.gender || "m";

/* Says phrases by name (ready pieces, such as numbers, pass through). Resolves
 * true when it was heard to the end. */
function speak(...list) {
  const pieces = list.map((x) => (typeof x === "string" ? piece(x, gender()) : x));
  ui.caption(pieces);
  engine.setInsets(ui.insets());
  return audio.say(pieces);
}
function applySettings() {
  const { rate, music, voice } = store.state.settings;
  audio.setSound({ rate, music, voice });
  store.save();
  engine.setInsets(ui.insets());
}

// What he has earned is worn everywhere.
function dress() {
  wardrobe.clear();
  store.state.items.forEach((x) => wardrobe.add(x));
}

/* The button of a riddle: a hint when one is ready, else how long it still takes.
 * view: the room, give: what shows the hint. */
const timed = (view, give) => ({
  timed: true,
  hint: () => {
    if (!view() || view().busy) return;
    const min = hints.minutes();
    if (min) return ui.showWait(), speak("hintIn" + min, "hintTry");
    give();
    hints.used();
    ui.lamp();
  },
});

let moving = false;
async function go(make, hud) {
  if (moving) return;
  moving = true;
  audio.hush();
  ui.caption(null);
  await ui.fade(true);
  dress();
  const v = make();
  engine.setInsets(ui.insets());
  engine.show(v);
  ui.setHud(hud(v));
  await ui.fade(false);
  moving = false;
  return v;
}

const makeHub = (from) => {
  dress();
  return new Hub({
    from,
    awake: store.state.finale.awake,
    done: ROOMS.map((r) => r.id).filter(store.hasScale),
    on: { room: (id) => hall(id, true), gate: () => (store.allScales() ? lair() : speak("gateAsleep")) },
  });
};
const hubHud = () => ({ home: title, replay: () => speak(store.state.met.hub ? "hubWhere" : "hubGo"), hint: () => speak("hubGo") });

async function hub(from = null, news = null) {
  const v = await go(() => makeHub(from), hubHud);
  if (!v) return;
  if (news) {
    v.hero.play();
    v.pal.play("happy");
    if ((await speak(news)) && store.allScales() && !store.state.finale.awake) speak("fiOpen");
  } else speak("hubWhere");
}

// The chamber a hall leads to: the first unfinished one, later the one played least.
function nextChamber(id) {
  const w = store.state.rooms[id].wins;
  return CHAMBERS.reduce((a, b) => (w[b] < w[a] ? b : a));
}
const signsSeen = new Set();
let lastSign = null; // for tests
function newSign() {
  const lv = playLevel(store.state.sign);
  for (let i = 0; ; i++) {
    const p = makeSign(lv, newSeed());
    if (signsSeen.has(p.key) && i < 200) continue;
    signsSeen.add(p.key);
    return (lastSign = p);
  }
}

/* Reading is the riddle here, so the sign is not read aloud until he has tried:
 * help 1 how to think, 2 read together, 3 the door is shown. */
async function hall(id, arrived = false) {
  const free = store.state.settings.openAll;
  let p = null;
  let help = 0;
  let missed = false;
  let hinted = false;
  let v = null;
  const here = () => engine.viewNow() === v;
  const put = () => v.riddle((p = newSign()));
  const read = async (stage) => {
    const now = p;
    const heard = await speak("signTogether", { key: "sign", text: p.say });
    if (stage < 3 || !heard || !here() || p !== now) return;
    v.show(p.answer);
    speak("signHere");
  };
  const assist = () => (help >= 2 ? read(help) : speak(help ? "signThink" : "hallSign"));
  const door = async (i) => {
    if (v.busy) return;
    v.busy = true;
    if (i === p.answer) {
      const first = !missed && help < 2;
      store.state.sign = record(store.state.sign, { first, shown: help >= 3 });
      if (!hinted) hints.sooner();
      store.log({ r: "sign", ch: "sign", lv: p.lv, k: p.key, first, shown: help >= 3, kinds: [] });
      store.save();
      audio.sfx.right();
      v.hero.play();
      v.pal.play("happy");
      await v.open(i);
      if (here()) chamber(id, nextChamber(id));
      return;
    }
    missed = true;
    audio.sfx.sneeze();
    v.pal.play("tumble");
    await v.refuse(i);
    if (!here()) return;
    // A new sign and new doors: guessing takes longer than reading.
    // The door itself is shown only by a hint.
    help = Math.max(help, Math.min(2, help + 1));
    put();
    v.busy = false;
    v.walk(0, 1.2);
    const heard = await speak("signWrong");
    if (heard && here() && help >= 2) read(help);
  };
  v = await go(
    () => {
      const h = new Hall({ id, free, won: (ch) => store.state.rooms[id].wins[ch] > 0, on: { chamber: (ch) => chamber(id, ch), door } });
      if (!free) h.riddle((p = newSign()));
      return h;
    },
    () => ({
      home: () => hub(id),
      replay: () => (free ? speak("hubWhere") : assist()),
      ...(free ? { hint: () => speak("hubWhere") } : timed(() => v, () => ((help = Math.min(3, help + 1)), (hinted = true), assist()))),
    })
  );
  if (v) speak(...(arrived ? [HERE[id]] : []), free ? "hubWhere" : "hallSign");
}

async function chamber(id, ch) {
  const View = VIEWS[id];
  const v = await go(
    () =>
      new View({
        id,
        ch,
        session: new Session(id, ch, PUZZLES[id].generate),
        speak,
        met: store.state.met,
        on: {
          camera: () => engine.aim(),
          done: async (r) => {
            // A new scale is worth seeing: straight to the hub, where something woke up.
            if (r.scale) return hub(id, "gotScale");
            await hall(id);
            if (r.item) speak(GOT[id]);
          },
        },
      }),
    (view) => ({ home: () => hall(id), replay: () => view.replay(), ...timed(() => view, () => view.hint()) })
  );
  v?.start();
}

// ---------- The great dragon ----------
/* Behind the gate: six bells, one short puzzle at each. The sixth wakes the
 * dragon, and from then on it is always ready to fly. */
async function lair(rang = null) {
  const f = store.state.finale;
  const left = () => ROOMS.length - f.bells.length;
  const v = await go(
    () => new Lair({ rung: f.bells, awake: f.awake, from: rang, on: { bell, dragon: () => (f.awake ? flight() : speak("fiTouch")) } }),
    () => ({ home: () => hub(), replay: () => speak(f.awake ? "fiAgain" : "fiTouch"), hint: () => speak(f.awake ? "fiAgain" : "fiTouch") })
  );
  if (!v) return;
  const here = () => engine.viewNow() === v;
  if (f.awake) return speak("fiAgain");
  if (!rang && left()) return speak("fiHere", "fiTouch");
  if (rang) await v.ring(rang);
  if (!here()) return;
  if (left()) return speak("fiMore");
  v.busy = true;
  speak("fiWake");
  await v.wake();
  if (!here()) return;
  f.awake = true;
  store.save();
  await speak("fiThanks");
  if (here()) flight();
}
async function bell(id) {
  const v = await go(
    () => new VIEWS[id]({ id, ch: "door", session: new Single(id, "door", PUZZLES[id].generate), speak, met: store.state.met, on: { camera: () => engine.aim(), done: () => lair(id) } }),
    (view) => ({ home: () => lair(), replay: () => view.replay(), ...timed(() => view, () => view.hint()) })
  );
  v?.start();
}
async function flight() {
  const v = await go(
    () => new Flight(),
    () => ({ home: () => lair(), replay: () => speak("fiSteer"), hint: () => speak("fiSteer", "fiHome") })
  );
  if (!v) return;
  store.state.finale.flights++;
  store.save();
  audio.sfx.whoosh();
  speak("fiSteer", "fiHome");
}

function title() {
  audio.hush();
  ui.caption(null);
  ui.setHud(null);
  ui.title({
    onSettings: applySettings,
    onParents: () => ui.parents({ onChange: applySettings, onClose: () => (store.state.child ? (engine.show(makeHub(null)), title()) : begin()) }),
    onPlay: () => {
      audio.unlock();
      ui.closePanel();
      ui.setHud(hubHud());
      greet();
    },
  });
}
async function greet() {
  const hello = [piece("hello"), { key: "name", text: store.state.child.name + ".", quiet: true }];
  if (store.state.met.hub) return speak(...hello, "hubWhere");
  if (await speak(...hello, "intro")) {
    store.state.met.hub = true;
    store.save();
    await speak("hubGo");
  }
}
function begin() {
  engine.show(makeHub(null));
  if (store.state.child) title();
  else {
    ui.setHud(null);
    ui.setup(title);
  }
}

// ---------- Start ----------
ui.setupHud();
applySettings();
for (const e of ["pointerdown", "click"]) document.addEventListener(e, () => audio.unlock());
document.addEventListener("visibilitychange", () => {
  engine.run(!document.hidden);
  audio.sleep(document.hidden);
  if (document.hidden) store.save();
});
window.addEventListener("resize", () => engine.setInsets(ui.insets()));

await loadModels(["nitzotz", "explorer", "dragon", "mouse", "guardian", "frog", "crocodile", "rabbit", "cat", "baby"]);
// Signs in the 3D world are drawn on canvases, so the font has to be there first.
await Promise.race([Promise.all([document.fonts.load("800 20px 'Noto Sans Hebrew'", "אבג"), document.fonts.load("800 20px 'Noto Sans Hebrew'", "0123")]), new Promise((r) => setTimeout(r, 2500))]);
begin();
engine.run(!document.hidden);
document.documentElement.dataset.ready = "1";
loadVoice(gender());
window.addEventListener("online", () => loadVoice(gender()));
audio.whenHeard(() => {
  ui.caption();
  engine.setInsets(ui.insets());
});
if (new URLSearchParams(location.search).has("debug")) {
  const fast = new URLSearchParams(location.search).has("fast");
  engine.holdQuality(fast ? 3 : 0);
  if (fast && !new URLSearchParams(location.search).has("aloud")) audio.readFast();
  window.dungeon = { engine, store, audio, hub, hall, chamber, lair, bell, flight, sign: () => lastSign };
}

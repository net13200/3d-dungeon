// The way through the castle: title → hub → a room's hall → a chamber, and back.
import * as store from "./store.js";
import * as audio from "./audio.js";
import * as ui from "./ui.js";
import * as engine from "./engine.js";
import { piece } from "./phrases.js";
import { Session } from "./session.js";
import { ROOMS, CHAMBERS } from "./config.js";
import { playLevel, record } from "./match.js";
import { newSeed } from "./rng.js";
import { Hub } from "../rooms/hub.js";
import { Hall } from "../rooms/hall.js";
import { Vault } from "../rooms/vault.js";
import { generate } from "../puzzles/vault.js";
import { generate as makeSign } from "../puzzles/sign.js";

const CHAMBER_ROOMS = { vault: { generate, View: Vault } };

store.state.session++;
store.save();
const golden = () => store.state.items.includes("vault-treasure");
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

let moving = false;
async function go(make, hud) {
  if (moving) return;
  moving = true;
  audio.hush();
  ui.caption(null);
  await ui.fade(true);
  const v = make();
  engine.setInsets(ui.insets());
  engine.show(v);
  ui.setHud(hud(v));
  await ui.fade(false);
  moving = false;
  return v;
}

const makeHub = (from) =>
  new Hub({
    from,
    golden: golden(),
    done: ROOMS.map((r) => r.id).filter(store.hasScale),
    on: { room: (id) => hall(id), asleep: () => speak("roomAsleep"), gate: () => speak("gateAsleep") },
  });
const hubHud = () => ({ home: title, replay: () => speak(store.state.met.hub ? "hubWhere" : "hubGo"), hint: () => speak("hubGo") });

async function hub(from = null, news = null) {
  const v = await go(() => makeHub(from), hubHud);
  if (!v) return;
  if (news) {
    v.pal.play("happy");
    await speak(news);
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
async function hall(id) {
  const free = store.state.settings.openAll;
  let p = null;
  let help = 0;
  let missed = false;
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
      store.log({ r: "sign", ch: "sign", lv: p.lv, k: p.key, first, shown: help >= 3, kinds: [] });
      store.save();
      audio.sfx.right();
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
    help = Math.min(3, help + 1);
    put();
    v.busy = false;
    v.walk(0, 1.2);
    const heard = await speak("signWrong");
    if (heard && here() && help >= 2) read(help);
  };
  v = await go(
    () => {
      const h = new Hall({ free, golden: golden(), won: (ch) => store.state.rooms[id].wins[ch] > 0, on: { chamber: (ch) => chamber(id, ch), door } });
      if (!free) h.riddle((p = newSign()));
      return h;
    },
    () => ({
      home: () => hub(id),
      replay: () => (free ? speak("hubWhere") : assist()),
      hint: () => {
        if (free) return speak("hubWhere");
        if (v?.busy) return;
        help = Math.min(3, help + 1);
        assist();
      },
    })
  );
  if (v) speak(free ? "hubWhere" : "hallSign");
}

async function chamber(id, ch) {
  const { generate, View } = CHAMBER_ROOMS[id];
  const v = await go(
    () =>
      new View({
        ch,
        session: new Session(id, ch, generate),
        speak,
        golden: golden(),
        met: store.state.met,
        on: {
          camera: () => engine.aim(),
          done: async (r) => {
            // A new scale is worth seeing: straight to the hub, where something woke up.
            if (r.scale) return hub(id, "gotScale");
            await hall(id);
            if (r.item) speak("gotLantern");
          },
        },
      }),
    (view) => ({ home: () => hall(id), replay: () => view.replay(), hint: () => view.hint() })
  );
  v?.start();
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
  const hello = [piece("hello"), { key: "name", text: store.state.child.name + "." }];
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
document.addEventListener("pointerdown", () => audio.unlock());
document.addEventListener("visibilitychange", () => {
  engine.run(!document.hidden);
  audio.sleep(document.hidden);
  if (document.hidden) store.save();
});
window.addEventListener("resize", () => engine.setInsets(ui.insets()));

// Signs in the 3D world are drawn on canvases, so the font has to be there first.
await Promise.race([Promise.all([document.fonts.load("800 20px 'Noto Sans Hebrew'", "אבג"), document.fonts.load("800 20px 'Noto Sans Hebrew'", "0123")]), new Promise((r) => setTimeout(r, 2500))]);
begin();
engine.run(!document.hidden);
document.documentElement.dataset.ready = "1";
if (new URLSearchParams(location.search).has("debug")) {
  const fast = new URLSearchParams(location.search).has("fast");
  engine.holdQuality(fast ? 3 : 0);
  if (fast) audio.readFast();
  window.dungeon = { engine, store, audio, hub, hall, chamber, sign: () => lastSign };
}

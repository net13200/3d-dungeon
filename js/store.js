/* Everything is saved on this device only, under one versioned key. */
import { SAVE_KEY, ROOMS, START_LEVEL } from "./config.js";
import { newMatch, playLevel } from "./match.js";

const LOG_MAX = 2000;

const newRoom = (level = START_LEVEL) => ({
  match: newMatch(level),
  fixed: { door: 0, twist: 0, treasure: 0 }, // a level the parent chose for a chamber; 0: matched to the child
  solved: { door: 0, twist: 0, treasure: 0 }, // puzzles solved in the chamber's current round
  wins: { door: 0, twist: 0, treasure: 0 }, // finished rounds
  current: null, // the puzzle on the table: { ch, puzzle, misses, help }
  due: [], // missed puzzles that come back: { puzzle, session }
});

export function blank() {
  return {
    version: 1,
    child: null, // { name, gender: "m" | "f" }
    settings: { rate: 0.85, music: true, voice: true, captions: false, openAll: false },
    session: 0,
    met: {}, // first-time explanations already heard
    items: [], // cosmetics
    rooms: Object.fromEntries(ROOMS.map((r) => [r.id, newRoom()])),
    sign: newMatch(), // reading the sign in the halls has a level of its own
    finale: { bells: [], cur: {}, awake: false, flights: 0 }, // rooms whose bell rang; the puzzle at each bell
    hintAt: 0, // when the next hint is ready, see js/hints.js
    log: [], // { r, ch, lv, k, first, shown, kinds, ts }
  };
}

// Fill in whatever an older or damaged save is missing.
export function repair(s) {
  if (!s || typeof s !== "object" || s.version !== 1 || !s.rooms) throw new Error("not a save of this game");
  const b = blank();
  const out = { ...b, ...s, settings: { ...b.settings, ...s.settings } };
  if (!Array.isArray(out.log)) out.log = [];
  if (!Array.isArray(out.items)) out.items = [];
  if (!Number.isFinite(out.hintAt)) out.hintAt = 0;
  out.finale = { ...b.finale, ...s.finale };
  if (!Array.isArray(out.finale.bells)) out.finale.bells = [];
  if (!out.finale.cur || typeof out.finale.cur !== "object") out.finale.cur = {};
  out.sign = { ...b.sign, ...s.sign };
  out.met = out.met && typeof out.met === "object" ? out.met : {};
  out.rooms = {};
  for (const r of ROOMS) {
    const n = newRoom();
    const o = s.rooms[r.id] || {};
    out.rooms[r.id] = {
      ...n,
      ...o,
      match: { ...n.match, ...o.match, auto: true },
      // Until version 5 a parent could only stop the matching of a whole room.
      fixed: { ...n.fixed, ...(o.match?.auto === false ? { door: o.match.level, twist: o.match.level, treasure: o.match.level } : {}), ...o.fixed },
      solved: { ...n.solved, ...o.solved },
      wins: { ...n.wins, ...o.wins },
      due: Array.isArray(o.due) ? o.due : [],
    };
  }
  if (out.child) {
    const c = out.child;
    out.child = { name: String(c.name || "").slice(0, 20), gender: c.gender === "f" ? "f" : "m" };
  }
  return out;
}

export let state = load();
export let saveWorks = true;

function load() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    return raw ? repair(JSON.parse(raw)) : blank();
  } catch (_) {
    return blank();
  }
}

export function save() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    saveWorks = true;
  } catch (_) {
    saveWorks = false;
  }
  return saveWorks;
}

export function log(entry) {
  state.log.push({ ...entry, ts: Date.now() });
  if (state.log.length > LOG_MAX) state.log.splice(0, state.log.length - LOG_MAX);
}

export const hasScale = (id) => state.rooms[id].wins.door > 0 && state.rooms[id].wins.twist > 0;

export const exportData = () => JSON.stringify(state, null, 1);
export function importData(text) {
  state = repair(JSON.parse(text));
  save();
}
export function resetAll() {
  state = blank();
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch (_) {}
}

export const allScales = () => ROOMS.every((r) => hasScale(r.id));

// The level a chamber plays at now.
export const levelOf = (id, ch) => state.rooms[id].fixed[ch] || playLevel(state.rooms[id].match);
// The parent's choice for one chamber: 1–4, or 0 to match it to the child.
export function fixLevel(id, ch, level) {
  const room = state.rooms[id];
  if (room.fixed[ch] === level) return;
  room.fixed[ch] = level;
  // The riddle on the table was made for the old level.
  if (room.current?.ch === ch) room.current = null;
  if (ch === "door") delete state.finale.cur[id];
}

// What the parent sees for one room.
export function summary(id) {
  const es = state.log.filter((e) => e.r === id);
  const kinds = {};
  es.forEach((e) => (e.kinds || []).forEach((k) => (kinds[k] = (kinds[k] || 0) + 1)));
  const last = es.slice(-20);
  return {
    solved: es.filter((e) => !e.shown).length,
    total: es.length,
    first: last.length ? Math.round((100 * last.filter((e) => e.first).length) / last.length) : null,
    window: last.length,
    kinds: Object.entries(kinds).sort((a, b) => b[1] - a[1]),
  };
}

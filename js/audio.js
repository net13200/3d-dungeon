/* Voice, effects and music. Voice handling is adapted from Math-kids2/js/audio.js:
 * every spoken piece is { key, text } with a fixed key; a key in RECORDINGS plays
 * a checked recording, everything else is read by the device's Hebrew voice.
 * All sound is generated here, so nothing is downloaded. */
import { RECORDINGS } from "./phrases.js";
import { forVoice } from "./speech.js";

const opt = { rate: 0.85, voice: true, music: true, pron: {} };
let voice = null;
let ctx = null;
let master = null;
let current = null;
let token = 0;
let unlocked = false;
let reading = 45; // ms per letter when there is no voice
export const readFast = () => (reading = 4); // for tests

const synth = typeof window !== "undefined" && "speechSynthesis" in window ? window.speechSynthesis : null;

function pickVoice() {
  if (!synth) return;
  const he = synth.getVoices().filter((v) => /^(he|iw)/i.test(v.lang));
  voice = he.find((v) => v.localService) || he[0] || null; // prefer an offline voice
}
if (synth) {
  pickVoice();
  synth.addEventListener?.("voiceschanged", pickVoice);
}
export function hasHebrewVoice() {
  pickVoice();
  return !!voice;
}
export const voiceName = () => (voice ? voice.name : null);

const pause = (ms) => new Promise((r) => setTimeout(r, ms));

function playFile(src) {
  return new Promise((resolve) => {
    const a = new Audio(src);
    current = a;
    a.playbackRate = Math.max(0.6, Math.min(1.2, opt.rate / 0.85));
    const done = () => {
      if (current === a) current = null;
      resolve();
    };
    a.onended = a.onerror = done;
    a.play().catch(done);
  });
}

function speak(text) {
  return new Promise((resolve) => {
    const u = new SpeechSynthesisUtterance(forVoice(text, opt.pron));
    u.lang = "he-IL";
    u.voice = voice;
    u.rate = opt.rate;
    let over = false;
    const done = () => {
      if (over) return;
      over = true;
      clearTimeout(guard);
      resolve();
    };
    // Some engines never fire onend; never let the game hang on it.
    const guard = setTimeout(done, 1500 + (text.length * 160) / opt.rate);
    u.onend = u.onerror = done;
    synth.speak(u);
  });
}

export function hush() {
  duck(false);
  token++;
  if (synth) synth.cancel();
  if (current) {
    current.pause();
    current = null;
  }
}

// Recorded pieces stay separate; runs of device-voice pieces become one text.
export function chunks(pieces) {
  const out = [];
  for (const p of pieces) {
    if (!p || !p.text) continue;
    const file = RECORDINGS[p.key];
    const last = out[out.length - 1];
    if (file) out.push({ file });
    else if (last && last.text != null) last.text += " " + p.text;
    else out.push({ text: p.text });
  }
  return out;
}

/* Plays the pieces in order. Resolves true when finished, false when something
 * newer was said. With no voice it waits about as long as reading takes. */
export async function say(pieces) {
  hush();
  const mine = token;
  if (synth) await pause(60); // Safari drops a speak() that directly follows cancel()
  duck(true);
  for (const c of chunks(pieces)) {
    if (mine !== token) return false;
    if (!opt.voice) await pause(400 + (c.text || "").length * reading);
    else if (c.file) await playFile("audio/" + c.file);
    else if (synth && hasHebrewVoice()) await speak(c.text);
    else await pause(400 + c.text.length * reading);
  }
  if (mine !== token) return false;
  duck(false);
  return true;
}

// ---------- Effects ----------
function audio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = opt.music ? 1 : 0;
    master.connect(ctx.destination);
  }
  return ctx;
}

function tone(freq, at, dur, { type = "sine", gain = 0.12, to = null, out = null, attack = 0.015 } = {}) {
  if (!unlocked || !audio()) return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  const t = ctx.currentTime + at;
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(out || master);
  o.start(t);
  o.stop(t + dur + 0.05);
}

export const sfx = {
  tap: () => tone(660, 0, 0.08, { gain: 0.06 }),
  step: () => tone(190, 0, 0.06, { gain: 0.025, type: "triangle" }),
  lift: () => tone(520, 0, 0.12, { to: 760, gain: 0.06 }),
  drop: () => {
    tone(1250, 0, 0.12, { gain: 0.06, type: "triangle" });
    tone(1870, 0.03, 0.2, { gain: 0.035 });
  },
  crack: () => {
    tone(220, 0, 0.12, { type: "triangle", gain: 0.14, to: 120 });
    for (let i = 0; i < 8; i++) tone(1100 + ((i * 337) % 900), 0.08 + i * 0.045, 0.16, { gain: 0.04, type: "triangle" });
  },
  fuse: () => [392, 494, 587, 784].forEach((f, i) => tone(f, i * 0.07, 0.35, { type: "triangle", gain: 0.08 })),
  dial: () => tone(420, 0, 0.05, { type: "triangle", gain: 0.09 }),
  boing: () => {
    tone(300, 0, 0.28, { to: 150, gain: 0.1 });
    tone(180, 0.16, 0.3, { to: 270, gain: 0.08 });
  },
  yawn: () => tone(330, 0, 0.7, { to: 175, gain: 0.07, type: "triangle", attack: 0.15 }),
  bell: () => [523, 1047, 1568].forEach((f, i) => tone(f, i * 0.02, 2.2 - i * 0.5, { gain: 0.09 - i * 0.025 })),
  slide: () => tone(140, 0, 0.35, { to: 110, gain: 0.1, type: "triangle" }),
  whoosh: () => tone(180, 0, 1.2, { to: 420, gain: 0.05, type: "triangle", attack: 0.4 }),
  sneeze: () => {
    tone(420, 0, 0.3, { to: 700, gain: 0.06 });
    tone(900, 0.32, 0.22, { to: 300, gain: 0.1, type: "triangle" });
  },
  right: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.1, 0.5, { type: "triangle", gain: 0.1 })),
  open: () => {
    tone(98, 0, 1.4, { to: 147, gain: 0.14, type: "triangle", attack: 0.2 });
    [392, 523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.5 + i * 0.12, 0.9, { type: "triangle", gain: 0.07 }));
  },
};

// ---------- Ambient music: slow warm chords and a sparse music box ----------
const CHORDS = [
  [147, 220, 277, 330],
  [123, 185, 247, 294],
  [98, 196, 247, 370],
  [110, 220, 277, 330],
];
const SCALE = [587, 659, 740, 880, 988, 1175];
let musicGain = null;
let bar = 0;
let nextBar = 0;
let timer = null;

function duck(on) {
  if (musicGain) musicGain.gain.setTargetAtTime(on ? 0.35 : 1, ctx.currentTime, 0.25);
}
function schedule() {
  if (!ctx || ctx.state !== "running") return;
  while (nextBar < ctx.currentTime + 1.5) {
    const at = Math.max(0, nextBar - ctx.currentTime);
    CHORDS[bar % 4].forEach((f, i) => tone(f, at + i * 0.1, 6.4, { gain: 0.022, out: musicGain, attack: 1.8 }));
    for (let i = 0; i < 6; i++) if (Math.random() < 0.42) tone(SCALE[Math.floor(Math.random() * SCALE.length)], at + i, 1.8, { gain: 0.016, type: "triangle", out: musicGain });
    bar++;
    nextBar = Math.max(nextBar, ctx.currentTime) + 6;
  }
}

// iPhone only starts audio from a touch: call this from every first touch.
export function unlock() {
  if (!audio()) return;
  if (ctx.state !== "running") ctx.resume();
  if (unlocked) return;
  unlocked = true;
  if (synth) {
    const u = new SpeechSynthesisUtterance(" ");
    u.volume = 0;
    synth.speak(u);
  }
  musicGain = ctx.createGain();
  musicGain.connect(master);
  timer = setInterval(schedule, 400);
}

export function sleep(hidden) {
  if (hidden) hush();
  if (ctx && unlocked) hidden ? ctx.suspend() : ctx.resume();
}
export function setSound(s) {
  Object.assign(opt, s);
  if (master) master.gain.setTargetAtTime(opt.music ? 1 : 0, ctx.currentTime, 0.05);
  if (s.voice === false) hush();
}
export const voiceOn = () => opt.voice;

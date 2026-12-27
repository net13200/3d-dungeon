/* Difficulty matching: pure rules, the same for every room.
 *
 * m = { level, auto, streak, shown, ease, recent }
 *   level   the child's level in the room (1–4)
 *   auto    false when the parent fixed the level
 *   streak  puzzles solved at the first try, in a row
 *   shown   puzzles in a row where the whole solution was needed
 *   ease    true: the next puzzle is one level lower, then back up
 *   recent  first try or not, for the last puzzles of this level
 *
 * From the design: 5 first tries in a row → harder; two full solutions in a row
 * → one easier puzzle. Added to it: if 4 or fewer of the last 10 went well at
 * the first try, the level itself goes down (as Math-kids2 suggests to parents),
 * so he stays near the 60–80% target. The child is never told. */
import { MAX_LEVEL, START_LEVEL } from "./config.js";

export const UP_STREAK = 5;
export const DOWN_SHOWN = 2;
export const WINDOW = 10;
export const DOWN_AT = 4;

export const newMatch = (level = START_LEVEL) => ({ level, auto: true, streak: 0, shown: 0, ease: false, recent: [] });

export const playLevel = (m) => Math.max(1, m.level - (m.auto && m.ease ? 1 : 0));

export function setLevel(m, level) {
  return { ...newMatch(Math.max(1, Math.min(MAX_LEVEL, level))), auto: m.auto };
}

// result: { first: solved at the first try without real help, shown: needed the whole solution }
export function record(m, { first, shown }) {
  const eased = m.ease;
  const n = { ...m, ease: false, recent: m.recent.slice() };
  n.streak = first ? m.streak + 1 : 0;
  n.shown = shown ? m.shown + 1 : 0;
  // An eased puzzle says nothing about the level itself.
  if (!eased) n.recent = [...n.recent, first ? 1 : 0].slice(-WINDOW);
  if (!m.auto) return n;
  const good = n.recent.reduce((a, b) => a + b, 0);
  if (n.streak >= UP_STREAK) {
    n.streak = 0;
    if (n.level < MAX_LEVEL) return { ...n, level: n.level + 1, recent: [] };
  } else if (n.recent.length >= WINDOW && good <= DOWN_AT && n.level > 1) {
    return { ...n, level: n.level - 1, recent: [], shown: 0 };
  }
  if (n.shown >= DOWN_SHOWN) {
    n.shown = 0;
    n.ease = true;
  }
  return n;
}

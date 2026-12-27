// Every room's puzzles in one place: what to deal, and what the parents' area says about it.
import * as vault from "./vault.js";
import * as stairs from "./stairs.js";
import * as crystals from "./crystals.js";
import * as forge from "./forge.js";
import * as bridge from "./bridge.js";
import * as statues from "./statues.js";

export const PUZZLES = { vault, stairs, crystals, forge, bridge, statues };
export const mistakeText = (room, k) => (PUZZLES[room].mistakeText ? PUZZLES[room].mistakeText(k) : PUZZLES[room].MISTAKES[k] || k);

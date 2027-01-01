/* One clock for all hints in the castle: after a hint the next one takes a few minutes, so that he
 * tries by himself first. A riddle solved without a hint brings it closer. It is saved, so neither
 * another room nor closing the game goes around it. */
import * as store from "./store.js";
import { HINT_WAIT, HINT_SOONER } from "./config.js";

// Milliseconds until the next hint; never more than one wait, even if the device's clock was changed.
export const left = () => Math.max(0, Math.min(HINT_WAIT, store.state.hintAt - Date.now()));
export const minutes = () => Math.ceil(left() / 60000);
export const full = () => 1 - left() / HINT_WAIT;
const set = (ms) => ((store.state.hintAt = ms ? Date.now() + ms : 0), store.save());
export const used = () => set(HINT_WAIT);
export const sooner = () => left() && set(Math.max(0, left() - HINT_SOONER));

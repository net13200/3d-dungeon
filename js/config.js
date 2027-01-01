// The one place for the game's name, version and house rules.
export const GAME_NAME = "מבוך הדרקון"; // working title; index.html and manifest.webmanifest are checked against it by the tests
export const SAVE_KEY = "dragon-dungeon.v1";
export const PUZZLES_PER_CHAMBER = 3;
export const MAX_LEVEL = 4;
export const START_LEVEL = 2;
// After a hint the next one takes this long; each riddle solved without one makes it shorter. The voice has lines for 1 to 3 minutes.
export const HINT_WAIT = 3 * 60000;
export const HINT_SOONER = 60000;
export const ROOMS = [
  { id: "vault", name: "כספת הדרקון" },
  { id: "stairs", name: "המדרגות הנעלמות" },
  { id: "crystals", name: "גבישי השורש" },
  { id: "forge", name: "נפחיית הכישופים" },
  { id: "bridge", name: "גשר הגחליליות" },
  { id: "statues", name: "אולם הפסלים" },
];
export const CHAMBERS = ["door", "twist", "treasure"];

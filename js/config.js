// The one place for the game's name, version and house rules.
export const GAME_NAME = "מבוך הדרקון"; // working title; index.html and manifest.webmanifest are checked against it by the tests
export const SAVE_KEY = "dragon-dungeon.v1";
export const PUZZLES_PER_CHAMBER = 3;
export const MAX_LEVEL = 4;
export const START_LEVEL = 2;
export const ROOMS = [
  { id: "vault", name: "כספת הדרקון", ready: true },
  { id: "stairs", name: "המדרגות הנעלמות", ready: false },
  { id: "crystals", name: "גבישי השורש", ready: false },
  { id: "forge", name: "נפחיית הכישופים", ready: false },
  { id: "bridge", name: "גשר הגחליליות", ready: false },
  { id: "statues", name: "אולם הפסלים", ready: false },
];
export const CHAMBERS = ["door", "twist", "treasure"];

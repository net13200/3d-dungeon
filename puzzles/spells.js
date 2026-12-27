/* The words of the Spell Forge and the Firefly Bridge: Spelling-bee's levels 3
 * and 4 (28 words) and, for the treasure chambers, a word with its colour. */
import * as W from "./words.js";

// The source has this one word without niqqud; the voice needs it.
const FIX = { טרקטור: "טְרַקְטוֹר" };
export const WORDS = W.WORDS.filter((x) => x.lv >= 3).map((x) => ({ w: x.w, n: FIX[x.w] || x.n, e: x.e, c: x.c, say: x.n === x.w ? x.s.replace(x.w, FIX[x.w]) : x.s }));
export const { CATEGORIES, LETTERS, ALEPHBET, FINALS, base, SOUND_ALIKE, LOOK_ALIKE, soundsAlike } = W;
export const word = (w) => WORDS.find((x) => x.w === w);
export const letterName = (ch) => LETTERS[ch];

// Colours as words: masculine and feminine, [spelling, niqqud]
export const COLORS = {
  red: [["אדום", "אָדֹם"], ["אדומה", "אֲדֻמָּה"]],
  blue: [["כחול", "כָּחֹל"], ["כחולה", "כְּחֻלָּה"]],
  green: [["ירוק", "יָרֹק"], ["ירוקה", "יְרֻקָּה"]],
  yellow: [["צהוב", "צָהֹב"], ["צהובה", "צְהֻבָּה"]],
  purple: [["סגול", "סָגֹל"], ["סגולה", "סְגֻלָּה"]],
  white: [["לבן", "לָבָן"], ["לבנה", "לְבָנָה"]],
};
const FEMALE = ["עגבנייה", "מחברת", "צלחת", "טבעת", "צפרדע"];
const NO_COLOR = ["קשת", "ענבים", "ממתקים", "תינוק"]; // a rainbow has its own, two are plural, one is a person
export const SPELLS = WORDS.filter((x) => !NO_COLOR.includes(x.w)).flatMap((x) =>
  Object.entries(COLORS).map(([color, both]) => {
    const [w, n] = both[FEMALE.includes(x.w) ? 1 : 0];
    return { w: `${x.w} ${w}`, n: `${x.n} ${n}`, e: x.e + { red: "🔴", blue: "🔵", green: "🟢", yellow: "🟡", purple: "🟣", white: "⚪" }[color], noun: x.w, color, c: x.c };
  })
);
export const find = (w) => word(w) || SPELLS.find((x) => x.w === w);
export const nounOf = (w) => w.split(" ")[0];

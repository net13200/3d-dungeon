/* Words the device's Hebrew voice gets wrong, in a spelling it reads right. Used
 * only when the recorded clips (js/voice.js) have not arrived; captions keep the
 * normal text. */
const MARKS = /[\u0591-\u05BD\u05BF-\u05C7]/g;
export const bare = (s) => s.replace(MARKS, "");

const WAYS = { עַכְשָׁו: "עכשיו", חָתוּל: "חתול", וָו: "וָב", תָּו: "תָּב" };
// ה, ו, ל, ב, כ, מ, ש before a word, each with its own marks.
const PREFIX = "(?:[הולבכמש][\\u05B0-\\u05C2]+)*";
const RULES = Object.entries(WAYS).map(([word, way]) => [new RegExp(`^(${PREFIX})${word}$`), way]);

export function forVoice(text) {
  return text.replace(/[א-ת][א-ת\u0591-\u05BD\u05BF-\u05C7]*/g, (w) => {
    for (const [re, way] of RULES) {
      const m = w.match(re);
      if (m) return (bare(way) === way ? bare(m[1]) : m[1]) + way;
    }
    // אֵלָיו, מֵאֲחוֹרָיו: with niqqud the voice may say "o" at the end.
    return /\u05B8יו$/.test(w) ? bare(w) : w;
  });
}

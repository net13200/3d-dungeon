/* Words the device's Hebrew voice gets wrong, and other spellings to give it.
 * Only the voice sees these; captions keep the normal text. The parent can hear
 * each word and choose another spelling (saved in settings.pron: id → number). */
const MARKS = /[\u0591-\u05BD\u05BF-\u05C7]/g;
export const bare = (s) => s.replace(MARKS, "");

// word: as written in the game. ways: what the voice may be given, best guess first.
export const PRON = [
  { id: "now", word: "עַכְשָׁו", sample: "וְעַכְשָׁו", ways: ["עכשיו", "עַכְשָׁב", "עַכְשָׁיו"] },
  { id: "cat", word: "חָתוּל", sample: "חָתוּל", ways: ["חתול", "כָתוּל", "חָתוּל"] },
  { id: "vav", word: "וָו", sample: "הָאוֹת וָו", ways: ["וָב", "וו", "ואב"] },
  { id: "tsadi", word: "צָדִיק", sample: "הָאוֹת צָדִיק", ways: ["צָדִיק", "צדיק", "צָאדִיק"] },
  { id: "tav", word: "תָּו", sample: "הָאוֹת תָּו", ways: ["תָּב", "תאב", "תיו"] },
  { id: "bishop", word: "רָץ", sample: "הָרָץ", ways: ["רָץ", "ראץ", "רָאץ"] },
  { id: "knight", word: "פָּרָשׁ", sample: "לַפָּרָשׁ", ways: ["פָּרָשׁ", "פָּארָאשׁ", "פרש"] },
  { id: "check", word: "שָׁח", sample: "שָׁח", ways: ["שָׁח", "שאח", "שָׁאח"] },
  { id: "pawn", word: "פִּיּוֹן", sample: "הַפִּיּוֹן", ways: ["פִּיּוֹן", "פיון", "פִּיוֹן"] },
];
// ה, ו, ל, ב, כ, מ, ש before a word, each with its own marks.
const PREFIX = "(?:[הולבכמש][\\u05B0-\\u05C2]+)*";
const RULES = PRON.map((p) => ({ ...p, re: new RegExp(`^(${PREFIX})${p.word}$`) }));

export function forVoice(text, chosen = {}) {
  return text.replace(/[א-ת][א-ת\u0591-\u05BD\u05BF-\u05C7]*/g, (w) => {
    for (const r of RULES) {
      const m = w.match(r.re);
      if (!m) continue;
      const way = r.ways[chosen[r.id] || 0] || r.ways[0];
      return (bare(way) === way ? bare(m[1]) : m[1]) + way;
    }
    // אֵלָיו, מֵאֲחוֹרָיו: with niqqud the voice may say "o" at the end.
    return /\u05B8יו$/.test(w) ? bare(w) : w;
  });
}

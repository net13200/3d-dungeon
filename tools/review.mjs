// Writes CONTENT-REVIEW.md from js/phrases.js: node tools/review.mjs
import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { PHRASES, REVIEWED } from "../js/phrases.js";
import { generate } from "../puzzles/sign.js";
import { PUZZLES } from "../puzzles/index.js";
import { ROOMS } from "../js/config.js";
import { FAMILIES } from "../puzzles/families.js";
import { WORDS, SPELLS, COLORS } from "../puzzles/spells.js";
import { TEXT } from "../puzzles/chesstext.js";

export function review() {
  const rows = Object.entries(PHRASES)
    .filter(([, p]) => !p.src)
    .map(([k, p]) => {
      const t = typeof p.t === "string" ? p.t : p.t.m === p.t.f ? p.t.m : `בן: ${p.t.m}<br>בת: ${p.t.f}`;
      return `| ${REVIEWED.has(k) ? "✅" : "⬜"} | \`${k}\` | ${t} |`;
    });
  const src = Object.entries(PHRASES).filter(([, p]) => p.src).map(([k]) => `\`${k}\``).join(", ");
  const lv = ROOMS.flatMap(({ id, name }) => Object.entries(PUZZLES[id].LEVELS).flatMap(([ch, l]) => l.map((x, i) => `| ${name} | ${ch} | ${i + 1} | ${x.d} | ${x.ex} |`)));
  const mistakes = ROOMS.flatMap(({ id, name }) => Object.values(PUZZLES[id].MISTAKES).map((t) => `| ${name} | ${t} |`));
  const fams = FAMILIES.map((f) => `| ${f.src ? "Aleph" : "⬜ new"} | ${[...f.root].join("־")} | ${f.words.map((w, i) => (f.src && i >= f.src ? `${w} (⬜ new)` : w)).join(", ")} | ${f.near.join(", ")} |`);
  const keys = new Set();
  for (let l = 1; l <= 4; l++)
    for (let k = 0; k < 1500; k++) PUZZLES.crystals.generate("treasure", l, k).say.match(/[^.]+\./g).forEach((x) => keys.add(x.trim()));
  const colors = Object.values(COLORS).map(([m, f]) => `- ${m[1]}, ${f[1]}`);
  // Every sentence the signs can say, with one door riddle per line found by trying many.
  const said = new Map();
  for (let l = 1; l <= 4; l++)
    for (let s = 0; s < 1500; s++) {
      const bare = generate(l, s);
      bare.say.match(/[^.:]+[.:]/g).forEach((x) => said.set(x.trim(), true));
    }
  const signs = [...said.keys()].sort().map((x) => `- ${x}`);
  const samples = [1, 2, 3, 4].map((l) => `| ${l} | ${generate(l, 5).lines.join(" ")} |`);
  return `# Content review

All Hebrew written for this game, with niqqud. Generated from the data by \`node tools/review.mjs\`; do not edit by hand.

To approve a phrase, add its name to \`REVIEWED\` in \`js/phrases.js\` and run the script again. To correct one, change it in the same file.

Please check especially:

- **Numbers without a noun.** The voice says "בַּכַּסֶּפֶת יֵשׁ שְׁלוֹשׁ מֵאוֹת וּשְׁתַּיִם", the counting form that Math-kids2 uses, and never "302 coins", because that needs the masculine form.
- **הֲמָרָה is not mentioned.** Treasure is "divided" (מִתְחַלֵּק) and "joined" (מִתְחַבֵּר). Tell me if school words are better.
- **The 15 new word families** and the look-alike words beside them. The look-alikes share two letters with the root but must not belong to the family.
- **טְרַקְטוֹר** has no niqqud in Spelling-bee; I added it.
- **The chess texts** are those of Sugi Chess, in the plural. I added the niqqud and changed רגלי to פיון.
- **The example sentences of the 28 words**: I completed the niqqud.
- **נִיצוֹץ** is my suggestion for the hatchling's name.

## Spoken phrases

| | Name | Text |
| --- | --- | --- |
${rows.join("\n")}

Taken from Math-kids2 and Spelling-bee, already checked there: ${src}. Numbers are spoken by its \`numbers.js\`, copied unchanged.

## The sign at the doors

| Level | Example, as shown |
| --- | --- |
${samples.join("\n")}

All its sentences (shown with niqqud at level 1 only, spoken only after he has tried):

${signs.join("\n")}

## The Root Crystals: word families

| From | Root | Words | Look-alikes from other families |
| --- | --- | --- | --- |
${fams.join("\n")}

## The Root Crystals: where the key is

Shown without niqqud, spoken with it after he has tried.

${[...keys].sort().map((x) => `- ${x}`).join("\n")}

## The Spell Forge and the Firefly Bridge

${WORDS.length} words from Spelling-bee: ${WORDS.map((x) => x.n).join(", ")}.

Their sentences:

${WORDS.map((x) => `- ${x.say}`).join("\n")}

Spells (${SPELLS.length}) join a word with a colour. Colours, masculine and feminine:

${colors.join("\n")}

Feminine: ${[...new Set(SPELLS.filter((x) => /[הת]$/.test(x.w.split(" ")[1]) && x.color === "red").map((x) => x.n))].join(", ")}.

## The Statue Hall

| Riddle | Text | Hint |
| --- | --- | --- |
${Object.values(TEXT).map((t) => `| ${t.join(" | ")} |`).join("\n")}

## Level descriptions (parents' area only)

| Room | Chamber | Level | Text | Example |
| --- | --- | --- | --- | --- |
${lv.join("\n")}

## Names of mistakes (parents' area only)

| Room | Text |
| --- | --- |
${mistakes.join("\n")}
`;
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) writeFileSync(new URL("../CONTENT-REVIEW.md", import.meta.url), review());

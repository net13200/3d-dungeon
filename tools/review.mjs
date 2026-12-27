// Writes CONTENT-REVIEW.md from js/phrases.js: node tools/review.mjs
import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { PHRASES, REVIEWED } from "../js/phrases.js";
import { generate } from "../puzzles/sign.js";
import { LEVELS } from "../puzzles/vault.js";

export function review() {
  const rows = Object.entries(PHRASES)
    .filter(([, p]) => !p.src)
    .map(([k, p]) => {
      const t = typeof p.t === "string" ? p.t : p.t.m === p.t.f ? p.t.m : `בן: ${p.t.m}<br>בת: ${p.t.f}`;
      return `| ${REVIEWED.has(k) ? "✅" : "⬜"} | \`${k}\` | ${t} |`;
    });
  const src = Object.entries(PHRASES).filter(([, p]) => p.src).map(([k]) => `\`${k}\``).join(", ");
  const lv = Object.entries(LEVELS).flatMap(([ch, l]) => l.map((x, i) => `| ${ch} | ${i + 1} | ${x.d} | ${x.ex} |`));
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
- **נִיצוֹץ** is my suggestion for the hatchling's name.

## Spoken phrases: Milestone 1

| | Name | Text |
| --- | --- | --- |
${rows.join("\n")}

Taken from Math-kids2 and already checked there: ${src}. Numbers are spoken by its \`numbers.js\`, copied unchanged.

## The sign at the doors

| Level | Example, as shown |
| --- | --- |
${samples.join("\n")}

All its sentences (shown with niqqud at level 1 only, spoken only after he has tried):

${signs.join("\n")}

## Level descriptions (parents' area only)

| Chamber | Level | Text | Example |
| --- | --- | --- | --- |
${lv.join("\n")}
`;
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) writeFileSync(new URL("../CONTENT-REVIEW.md", import.meta.url), review());

/* Writes the list of files in js/load.js that the download bar counts: node tools/sizes.mjs
 * Run it after adding a file or changing one a lot (npm test says when). */
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { join } from "node:path";
const root = join(import.meta.dirname, "..");
const walk = (d) => readdirSync(join(root, d), { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? walk(`${d}/${f.name}`) : `${d}/${f.name}`));
export const measure = () =>
  ["js", "puzzles", "rooms", "vendor", "fonts", "models"].flatMap(walk)
    .filter((f) => /\.(js|woff2|bin\.txt)$/.test(f) && !/js\/(load|splash)\.js$/.test(f))
    .sort()
    .map((f) => {
      const b = readFileSync(join(root, f));
      return [f, b.length, f.endsWith(".woff2") ? b.length : gzipSync(b).length];
    });
if (process.argv[1] === import.meta.filename) {
  const p = join(root, "js/load.js");
  const list = measure();
  writeFileSync(p, readFileSync(p, "utf8").replace(/(\/\/ <files>\n)[^]*?( *\/\/ <\/files>)/, (_, a, b) => a + list.map((x) => "    " + JSON.stringify(x).replaceAll(",", ", ") + ",\n").join("") + b));
  console.log(list.length, "files,", Math.round(list.reduce((a, x) => a + x[2], 0) / 1024), "KB to download");
}

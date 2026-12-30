/* What the voice is given when it is not simply the text on the screen. */
import { words } from "../../js/numbers.js";
const FILES = { a: "אֵיי", b: "בִּי", c: "סִי", d: "דִּי", e: "אִי", f: "אֶף", g: "גִ'י", h: "אֵייץ'" };
export const spoken = (t) =>
  t
    .replace("בְּ־1858", "בִּשְׁנַת " + words(1858))
    .replace(/([a-h])([1-8])/g, (_, f, n) => ` ${FILES[f]} ${words(Number(n))}`) // chess squares
    .replace(/(^|[ (])([a-h])(?=[ .,)]|$)/g, (_, s, f) => s + FILES[f])
    .replace(/[()]/g, ",")
    .replace(/ +/g, " ");

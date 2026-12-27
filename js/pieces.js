/* The chess pieces of Sugi Chess (pieces.js there), drawn on a canvas: the same
 * classic outlines he knows, seen from the front, so each kind is clear at a glance. */
const THEMES = {
  w: { fill: "#fffaf0", shade: "#efdcb4", line: "#3a2e5c", eye: "#3a2e5c", cheek: "#ffb3c6" },
  b: { fill: "#5a4390", shade: "#412d72", line: "#160e2b", eye: "#ffffff", cheek: "#ff8fb1" },
};
const GOLD = "#ffc93c";
const BASE = "M22 83 Q22 77 28 77 H72 Q78 77 78 83 V89 H22 Z";
const ring = (x, y, w, h) => `M${x + h / 2} ${y} H${x + w - h / 2} A${h / 2} ${h / 2} 0 0 1 ${x + w - h / 2} ${y + h} H${x + h / 2} A${h / 2} ${h / 2} 0 0 1 ${x + h / 2} ${y} Z`;
const disc = (x, y, r) => `M${x - r} ${y} A${r} ${r} 0 1 0 ${x + r} ${y} A${r} ${r} 0 1 0 ${x - r} ${y} Z`;
// [path, "fill" | "shade" | "gold"]; face: its middle; lines: drawn on top
const SHAPES = {
  p: { face: [50, 32], parts: [["M34 78 C34 66 42 60 44 52 H56 C58 60 66 66 66 78 Z"], [ring(37, 47, 26, 8), "shade"], [disc(50, 33, 15)]] },
  r: { face: [50, 35], parts: [["M32 78 L35 48 H65 L68 78 Z"], ["M27 20 H38 V28 H45 V20 H55 V28 H62 V20 H73 V44 Q73 49 68 49 H32 Q27 49 27 44 Z"]], lines: ["M34 62 H66 M35 70 H65"] },
  n: { parts: [["M70 78 H32 C32 66 38 60 44 55 C36 57 28 57 24 51 C20 46 22 40 28 36 L41 24 C43 16 50 11 56 11 L58 4 L64 12 C75 18 79 32 77 47 C75 61 70 67 70 78 Z"]], lines: ["M61 15 C70 24 72 42 67 60"] },
  b: { face: [50, 39], parts: [["M36 78 C38 67 42 61 43 56 H57 C58 61 62 67 64 78 Z"], [ring(35, 51, 30, 8), "shade"], ["M50 13 C65 23 69 39 62 52 H38 C31 39 35 23 50 13 Z"], [disc(50, 9, 5)]], cut: "M58 19 L48 30" },
  q: { face: [50, 39], parts: [["M32 78 C34 67 40 61 42 55 H58 C60 61 66 67 68 78 Z"], [ring(36, 50, 28, 8), "shade"], [disc(50, 38, 14)], ["M36 29 L33 14 L42 21 L50 10 L58 21 L67 14 L64 29 Z", "gold"], [disc(33, 13, 3.6), "gold"], [disc(50, 8.5, 3.6), "gold"], [disc(67, 13, 3.6), "gold"]] },
  k: { face: [50, 40], parts: [["M29 78 C31 66 38 61 41 55 H59 C62 61 69 66 71 78 Z"], [ring(34, 50, 32, 8), "shade"], [disc(50, 39, 14)], ["M35 30 V17 L42.5 23 L50 16 L57.5 23 L65 17 V30 Z", "gold"], ["M47 2 H53 V6 H57 V11 H53 V17 H47 V11 H43 V6 H47 Z", "gold"]] },
};

// Fills a canvas of w by w.
export function drawPiece(c, w, type, white) {
  const k = THEMES[white ? "w" : "b"];
  const { parts, face, lines = [], cut } = SHAPES[type];
  const dot = (x, y, rx, ry, color) => {
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    c.fill();
  };
  const line = (d, width, color, alpha = 1) => {
    c.globalAlpha = alpha;
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke(new Path2D(d));
    c.globalAlpha = 1;
  };
  c.save();
  c.scale(w / 100, w / 100);
  c.translate(2, 4);
  c.scale(0.96, 0.96);
  c.lineJoin = c.lineCap = "round";
  const all = [[BASE, "shade"], ...parts].map(([d, f = "fill"]) => [new Path2D(d), f === "gold" ? GOLD : k[f]]);
  // A light rim keeps the dark pieces apart from the dark squares.
  c.strokeStyle = white ? "#ffffff" : "#d9ccff";
  c.lineWidth = 8;
  all.forEach(([p]) => c.stroke(p));
  c.strokeStyle = k.line;
  c.lineWidth = 3.5;
  all.forEach(([p, f]) => {
    c.fillStyle = f;
    c.fill(p);
    c.stroke(p);
  });
  lines.forEach((d) => line(d, 3, k.line, 0.45));
  if (cut) line(cut, 4, k.line);
  if (type === "n") {
    if (!white) line("M61 15 C70 24 72 42 67 60", 2, "#d9ccff", 0.6);
    dot(47, 29, 3.6, 3.6, k.eye);
    dot(29.5, 44, 2, 2, k.eye);
    dot(44, 40, 3, 1.8, k.cheek);
    line("M27 51 Q31 53.5 35 51", 2.2, k.eye);
  } else {
    const [x, y] = face;
    for (const s of [-1, 1]) {
      dot(x + s * 5.5, y, 2.7, 2.7, k.eye);
      dot(x + s * 10, y + 5, 2.8, 1.7, k.cheek);
    }
    line(`M${x - 4} ${y + 5} Q${x} ${y + 8.5} ${x + 4} ${y + 5}`, 2.2, k.eye);
  }
  c.restore();
}

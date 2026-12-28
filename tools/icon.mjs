/* Makes every icon from the game's own models: node tools/icon.mjs [out folder] (then shrink them to 256 colours).
 * Nitzotz looks out of a castle gate with a golden coin. */
import http from "node:http";
import { readFileSync, writeFileSync } from "node:fs";
import { extname, join } from "node:path";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const root = join(import.meta.dirname, "..");
const out = process.argv[2] || join(root, "icons");
const page$ = `<!doctype html><style>body{margin:0}</style><script type="importmap">${JSON.stringify({ imports: { three: "/vendor/three/three.module.min.js" } })}</script><script type="module">
import * as THREE from "three";
import { reflections, setLamps, KIND } from "/js/surface.js";
import { mesh, glowing, part, halo, block, cyl, tor, star, wall, cube } from "/js/kit.js";
import { Hatchling } from "/js/actors.js";
import { loadModels } from "/js/models.js";
const PI = Math.PI;
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
document.body.append(r.domElement);
r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1.12;
r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
const s = new THREE.Scene();
s.background = new THREE.Color("#2a1f55");
s.environment = reflections(r); s.environmentIntensity = 0.8;
s.add(new THREE.HemisphereLight("#c9c0ff", "#6a4060", 1.1));
const sun = new THREE.DirectionalLight("#ffe9cc", 2.6);
sun.position.set(-3, 5, 7); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = 0.02;
Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3 });
s.add(sun);
// The gate: stones round a warm glow.
const l = wall(12, 11.2, "#5d4c96", 4).map((g) => g.scale(0.6, 0.6, 0.6).translate(0, -2.6, -0.75));
const R = 1.24;
for (let i = 0; i < 9; i++) { const a = ((i + 0.5) / 9) * PI; l.push(part(block(0.4, 0.42, 0.7, 0.07), i % 2 ? "#b3a4dc" : "#a393d0", [Math.cos(a) * R, 1.0 + Math.sin(a) * R, -0.35], [0, 0, a], 1, KIND.stone)); }
for (const k of [-1, 1]) for (let i = 0; i < 7; i++) l.push(part(block(0.4, 0.46, 0.7, 0.07), i % 2 ? "#a393d0" : "#b3a4dc", [k * R, 0.77 - i * 0.48, -0.35], [0, 0, 0], 1, KIND.stone));
l.push(part(block(2.9, 0.5, 1.8, 0.07), "#a393d0", [0, -1.19, 0.2], [0, 0, 0], 1, KIND.stone));
s.add(mesh(l, { cast: false }));
const shape = new THREE.Shape().moveTo(-R, -3).lineTo(R, -3).lineTo(R, 1).absarc(0, 1, R, 0, PI, false).lineTo(-R, -3);
const g = part(new THREE.ShapeGeometry(shape, 24), "#ffffff", [0, 0, -0.42]);
{ const [p, c, a, b, k] = [g.attributes.position, g.attributes.color, new THREE.Color("#ffd98a"), new THREE.Color("#b04a9a"), new THREE.Color()]; for (let i = 0; i < p.count; i++) k.copy(a).lerp(b, Math.min(1, Math.max(0, (p.getY(i) + 0.6) / 2.6))).toArray(c.array, i * 3); }
s.add(glowing([g]));
const h = halo("#ffcf8a", 3.6, 0.75); h.position.set(0, 0.7, -0.3); s.add(h);
await loadModels(["nitzotz"]);
const n = new Hatchling();
n.blink = 9; n.tick(0.001, 0); n.body.position.y = 0;
{ const b = n.bones; b.head.rotation.set(-0.06, -0.06, 0.03); for (const [k, q] of [["L", -1], ["R", 1]]) { b["arm" + k].rotation.set(-0.35, q * -0.35, 0); b["wing" + k].rotation.set(0, q * -0.25, q * 0.3); } }
n.group.scale.setScalar(1.68); n.group.position.set(0, -0.93, 0.05); n.group.rotation.y = 0.1;
s.add(n.group);
const coin = new THREE.Group();
coin.add(mesh([part(cyl(0.4, 0.4, 0.12, 24), "#ffc52e", [0, 0, 0], [PI / 2, 0, 0]), part(tor(0.36, 0.05, 8, 30), "#ffd35c", [0, 0, 0.06])]), glowing([part(star(0.23, 0.5, 0.04), "#fff6d0", [0, 0, 0.07])]));
coin.position.set(0, -0.2, 1.05); coin.rotation.set(-0.12, -0.1, 0.12); s.add(coin);
setLamps([{ x: -2.2, y: 1.4, z: 1.2, power: 1.2 }, { x: 2.2, y: 1.4, z: 1.2, power: 1.2 }]);
s.traverse((o) => { if (o.isMesh && o !== l) o.receiveShadow = true; });
window.draw = (px, zoom) => { r.setPixelRatio(1); r.setSize(px, px); const c = new THREE.PerspectiveCamera(24 * zoom, 1, 0.1, 50); c.position.set(0, 1.0, 7.4); c.lookAt(0, 0.66, 0); r.render(s, c); return r.domElement.toDataURL(); };
window.ok = 1;
</script>`;
const types = { ".js": "text/javascript" };
const server = http.createServer((q, a) => { try { q.url === "/" ? a.writeHead(200, { "content-type": "text/html" }).end(page$) : a.writeHead(200, { "content-type": types[extname(q.url)] || "x/x" }).end(readFileSync(root + q.url)); } catch { a.writeHead(404).end(); } });
await new Promise((ok) => server.listen(0, ok));
const b = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const p = await b.newPage();
p.on("pageerror", (e) => console.log(e.message));
await p.goto(`http://localhost:${server.address().port}/`);
await p.waitForFunction(() => window.ok);
// Drawn large and made smaller in steps, so edges are clean. Maskable icons need more room round the picture.
for (const [name, px, zoom, corner] of [["icon-512", 512, 1, 0], ["icon-192", 192, 1, 0], ["apple-touch-icon", 180, 1, 0], ["favicon-32", 32, 0.82, 0.22], ["icon-maskable-512", 512, 1.22, 0], ["icon-maskable-192", 192, 1.22, 0]]) {
  const url = await p.evaluate(async ([px, zoom, corner]) => {
    const i = new Image(); i.src = draw(2048, zoom); await i.decode();
    let c = i, w = 2048;
    while (w > px) { const n = Math.max(px, w / 2), d = document.createElement("canvas"); d.width = d.height = n; const g = d.getContext("2d"); g.imageSmoothingQuality = "high"; if (n === px && corner) { g.beginPath(); g.roundRect(0, 0, n, n, n * corner); g.clip(); } g.drawImage(c, 0, 0, n, n); c = d; w = n; }
    return c.toDataURL("image/png");
  }, [px, zoom, corner]);
  writeFileSync(join(out, name + ".png"), Buffer.from(url.split(",")[1], "base64"));
}
await b.close(); server.close();

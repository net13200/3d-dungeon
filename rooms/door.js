/* The round doors: a ring of cut stone, and in it a door of metal with a wheel, or a
 * painted one with a picture. The gems on the ring show how many puzzles are solved. */
import * as THREE from "three";
import { KIND, lit } from "../js/surface.js";
import { mesh, glowing, part, halo, box, block, cyl, ico, tor, turned } from "../js/kit.js";
import { smooth } from "../js/noise.js";

const PI = Math.PI;
const tone = (c, k) => "#" + new THREE.Color(c).multiplyScalar(k).getHexString();
const GOLD = "#ffc93c";
const stud = (r) => new THREE.OctahedronGeometry(r, 2);
const SPREAD = 0.4; // angle between two gems

// A ring or disc that faces +z: rows [radius, z], from the outside in, with crisp steps.
function dish(rows, color, kind, n = 44) {
  const l = [];
  for (let i = 0; i < rows.length - 1; i++) {
    const [a, b] = [rows[i], rows[i + 1]];
    const [out, up] = [b[1] - a[1], a[0] - b[0]];
    l.push(part(turned([[a[0], a[1], out, up], [b[0], b[1], out, up]], n), color, [0, 0, 0], [PI / 2, 0, 0], 1, kind));
  }
  return l;
}
// Signs of use: k(x, y) says how much lighter or darker each point is.
function worn(g, k) {
  const [p, c] = [g.attributes.position, g.attributes.color];
  for (let i = 0; i < p.count; i++) {
    const v = k(p.getX(i), p.getY(i));
    c.setXYZ(i, Math.min(1, c.getX(i) * v), Math.min(1, c.getY(i) * v), Math.min(1, c.getZ(i) * v));
  }
  return g;
}
// A cut stone for the ring, or a rib: what stands at angle a, far from the middle.
const around = (g, a, far, z = 0) => g.rotateZ(a - PI / 2).translate(Math.cos(a) * far, Math.sin(a) * far, z);

/* color: of the door; r: its size; pic: parts of a picture in place of the wheel;
 * stone: colour of the ring; lean: how far it leans back, so it looks round from above;
 * steps: a sill in front, so far below its middle. swing(k): 0 shut, 1 open. */
export function vaultDoor(color, { r = 1.5, pic = null, stone = "#7a6ea6", lean = 0, steps = 0 } = {}) {
  const g = new THREE.Group();
  const body = new THREE.Group();
  body.rotation.x = -lean;
  body.position.z = lean * 1.5;
  g.add(body);

  // ---------- The ring ----------
  const N = 15;
  const l = [];
  const wide = (2 * PI * (r + 0.33)) / N;
  for (let i = 0; i < N; i++) {
    const key = i === 0;
    const k = 1 + (((i * 7) % 5) - 2) * 0.055;
    l.push(around(part(block(wide - 0.035, key ? 0.62 : 0.46, key ? 0.66 : 0.56, 0.08), tone(stone, key ? 1.3 : k), [0, 0, 0], [0, 0, 0], 1, KIND.stone), PI / 2 + (i / N) * PI * 2, r + (key ? 0.37 : 0.33)));
  }
  l.push(...dish([[r + 0.16, 0.2], [r + 0.13, 0.36], [r + 0.05, 0.36], [r, 0.26], [r, -0.1]], "#e0a63c", KIND.metal));
  if (steps) {
    // It stands on the floor, so these do not lean.
    const s = [part(block(r * 1.9, 0.2, 1.1, 0.06), tone(stone, 1.12), [0, 0.1, 0.55], [0, 0, 0], 1, KIND.stone), part(block(r * 2.5, 0.1, 1.7, 0.04), tone(stone, 0.92), [0, 0.05, 0.65], [0, 0, 0], 1, KIND.stone)];
    g.add(mesh(s.map((q) => q.translate(0, -steps, 0)), { cast: false }));
  }
  // Two hinges on the left.
  for (const y of [-0.42, 0.42]) l.push(part(cyl(0.12, 0.12, 0.42, 10), "#e0a63c", [-Math.sqrt(1 - y * y) * (r + 0.08), y * r, 0.34]), part(stud(0.13), GOLD, [-Math.sqrt(1 - y * y) * (r + 0.08), y * r + 0.25, 0.34]));
  body.add(mesh(l));
  const inside = glowing([part(new THREE.CircleGeometry(r, 32), "#ffe9a8", [0, 0, -0.12])]);
  inside.visible = false;
  body.add(inside);

  // ---------- The door ----------
  const hinge = new THREE.Group();
  hinge.position.x = -r;
  const leaf = new THREE.Group();
  leaf.position.x = r;
  hinge.add(leaf);
  body.add(hinge);
  const q = r - 0.02;
  let wheel = null;
  const d = [];
  if (pic) {
    // One clear colour, with a pale line round it.
    d.push(...dish([[q, -0.1], [q, 0.16], [q * 0.96, 0.21], [q * 0.87, 0.21]], color, KIND.paint));
    d.push(...dish([[q * 0.87, 0.21], [q * 0.86, 0.26], [q * 0.8, 0.26], [q * 0.79, 0.17]], "#fff1c4", KIND.metal));
    d.push(...dish([[q * 0.79, 0.17], [0, 0.17]], color, KIND.paint));
    d.push(...pic.map((p) => p.translate(0, 0, 0.18)));
  } else {
    const [dark, light] = [tone(color, 0.78), tone(color, 1.22)];
    d.push(...dish([[q, -0.1], [q, 0.14], [q * 0.97, 0.2], [q * 0.83, 0.2], [q * 0.81, 0.08]], color, KIND.metal));
    // Dust stays in the corners of the groove.
    d.push(...dish([[q * 0.81, 0.08], [q * 0.75, 0.08], [q * 0.62, 0.08], [q * 0.56, 0.08]], dark, KIND.metal).map((g) => worn(g, (x, y) => (Math.abs(Math.hypot(x, y) / q - 0.685) > 0.1 ? 0.5 : 1.02))));
    d.push(...dish([[q * 0.56, 0.08], [q * 0.54, 0.2], [q * 0.49, 0.23], [q * 0.44, 0.2], [0, 0.26]], light, KIND.metal));
    // Ribs between the rim and the middle, and rivets on the rim.
    for (let i = 0; i < 10; i++) d.push(around(part(box(0.15, q * 0.27, 0.13), color, [0, 0, 0], [0, 0, 0], 1, KIND.metal), (i / 10) * PI * 2, q * 0.685, 0.1));
    for (let i = 0; i < 20; i++) d.push(part(stud(0.062), "#fff1c4", [Math.cos(((i + 0.5) / 20) * PI * 2) * q * 0.9, Math.sin(((i + 0.5) / 20) * PI * 2) * q * 0.9, 0.2], [0, 0, 0], [1, 1, 0.7]));
    // The wheel: spokes that reach over the ring and end in knobs.
    // Hands have polished it between the spokes; nobody touches where they meet the rim.
    const w = [worn(part(tor(q * 0.35, 0.075, 8, 30), "#f2c04c", [0, 0, 0]), (x, y) => 0.72 + 0.5 * Math.abs(Math.sin((Math.atan2(y, x) - PI / 2) * 3)) ** 0.8), part(cyl(0.2, 0.26, 0.2, 14), "#e0a63c", [0, 0, 0.02], [PI / 2, 0, 0]), part(ico(0.17, 1), "#ff7a8a", [0, 0, 0.12], [0, 0, 0], [1, 1, 0.75], KIND.gem)];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * PI * 2 + PI / 2;
      w.push(around(worn(part(cyl(0.045, 0.06, q * 0.5, 8), "#e0a63c"), (_, y) => (y < 0 ? 0.62 : 1.05)), a, q * 0.25), part(stud(0.1), "#ffe07a", [Math.cos(a) * q * 0.51, Math.sin(a) * q * 0.51, 0]));
    }
    wheel = mesh(w);
    wheel.position.z = 0.46;
    leaf.add(wheel);
    d.push(part(cyl(0.13, 0.16, 0.3, 12), dark, [0, 0, 0.36], [PI / 2, 0, 0], 1, KIND.metal));
  }
  leaf.add(mesh(d));

  const h = halo("#ffdf8a", r * 4.4, 0.6);
  h.position.z = 0.6;
  h.visible = false;
  body.add(h);
  g.halo = h;
  // First the wheel turns, then the door comes open.
  g.swing = (k) => {
    const open = wheel ? smooth(0.32, 1, k) : k;
    if (wheel) wheel.rotation.z = -smooth(0, 0.5, k) * PI * 1.5;
    hinge.rotation.y = -open * 1.9;
    inside.visible = h.visible = open > 0.02;
    h.material.opacity = 0.6 * open;
  };

  /* Three cut gems in golden settings on top of the ring, from right to left.
   * Each has shine(on). */
  g.gems = () => {
    const at = (k) => PI / 2 + (k - 1) * SPREAD * (1.5 / r);
    const cup = [0, 1, 2].flatMap((k) => {
      const a = at(k);
      const [x, y] = [Math.cos(a) * (r + 0.36), Math.sin(a) * (r + 0.36)];
      return [part(cyl(0.29, 0.33, 0.2, 14), "#e0a63c", [x, y, 0.36], [PI / 2, 0, 0]), part(tor(0.27, 0.05, 6, 20), GOLD, [x, y, 0.46]), ...[0, 1, 2, 3].map((i) => part(stud(0.06), "#ffe07a", [x + Math.cos((i + 0.5) * (PI / 2)) * 0.27, y + Math.sin((i + 0.5) * (PI / 2)) * 0.27, 0.5]))];
    });
    body.add(mesh(cup));
    return [0, 1, 2].map((k) => {
      const a = at(k);
      const cut = new THREE.CylinderGeometry(0.13, 0.25, 0.16, 8);
      cut.userData.flat = true;
      const m = mesh([part(cut, "#ffffff", [0, 0, 0], [PI / 2, 0, 0])], { cast: false, material: lit({ color: "#584a7c", roughness: 0.2 }, KIND.gem) });
      m.position.set(Math.cos(a) * (r + 0.36), Math.sin(a) * (r + 0.36), 0.53);
      const glow = halo("#ffd86a", 1.5, 0.75);
      glow.position.z = 0.25;
      m.add(glow);
      m.shine = (on) => {
        m.material.color.set(on ? "#ffe27a" : "#6a5a96");
        m.material.emissive.set(on ? "#a86a10" : "#000000");
        glow.visible = on;
      };
      m.shine(false);
      body.add(m);
      return m;
    });
  };
  return g;
}

/* The Dragon's Vault: draws a puzzle from puzzles/vault.js and turns touches into
 * moves on its Table. The rules themselves live in the puzzle file.
 *
 * Like the written exercise, hundreds are on the left and ones on the right, and
 * tray, platform and dial of a place stand in one line. In landscape the dials
 * move to the side. */
import * as THREE from "three";
import { Table, digits, total, check, nextMove, level, VALUE } from "../puzzles/vault.js";
import { Hero, Hatchling } from "../js/actors.js";
import { landscape, tween, wait, ease, lights, reduced } from "../js/engine.js";
import { dressing, moonlight, motes, mesh, glowing, part, merge, halo, box, block, cyl, cone, ico, tor, star, sign, plate, FONT, floorTiles, wall, torch, CHAMBER_COLORS, solid } from "../js/kit.js";
import { mergeGeometries } from "../vendor/three/BufferGeometryUtils.js";
import { vaultDoor } from "./hall.js";
import { showFocus } from "./walk.js";
import { lit, KIND } from "../js/surface.js";
import { sfx, say } from "../js/audio.js";
import { num } from "../js/phrases.js";

const PI = Math.PI;
const X = [3.1, 0, -3.1]; // ones, tens, hundreds
const TINT = ["#4fc98a", "#5aa9f5", "#f58a6c"];
const LETTER = ["א", "ע", "מ"];
const CAP = [70, 70, 24];
const TILT = (34 * PI) / 180; // turns a flat thing towards the camera
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------- Models ----------
const coin = () => merge([part(cyl(0.25, 0.25, 0.09, 14), "#ffc52e", [0, 0.045, 0]), part(cyl(0.17, 0.17, 0.1, 12), "#ffe07a", [0, 0.05, 0])]);
const bar = () => {
  const g = block(0.42, 0.24, 1.12, 0.07);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setX(i, p.getX(i) * 0.72);
  return merge([part(g, "#ffb21f", [0, 0.12, 0]), part(box(0.2, 0.02, 0.62), "#ffdf80", [0, 0.245, 0])]);
};
const chest = () =>
  merge([
    part(box(0.82, 0.4, 0.62), "#9a5b32", [0, 0.2, 0]),
    part(cyl(0.31, 0.31, 0.82, 10), "#b06c3c", [0, 0.4, 0], [0, 0, PI / 2]),
    ...[-0.3, 0.3].flatMap((x) => [part(box(0.09, 0.42, 0.65), "#ffc93c", [x, 0.21, 0]), part(cyl(0.325, 0.325, 0.09, 10), "#ffc93c", [x, 0.4, 0], [0, 0, PI / 2])]),
    part(box(0.18, 0.2, 0.06), "#ffe9a0", [0, 0.38, 0.33]),
    part(box(0.05, 0.09, 0.07), "#5a3520", [0, 0.37, 0.34]),
  ]);

// Where the n-th piece of a place lies, on a platform or in the tray.
// Fives and tens are easy to see: five in a row, two rows make ten.
function slot(i, n, tray) {
  const k = tray ? 0.62 : 1;
  if (i === 2) {
    const per = tray ? 8 : 9;
    const c = tray ? 4 : 3;
    const q = n % per;
    const rows = per / c;
    return v3(((q % c) - (c - 1) / 2) * (tray ? 0.62 : 0.93), Math.floor(n / per) * 0.72 * k, (Math.floor(q / c) - (rows - 1) / 2) * (tray ? 0.6 : 0.86));
  }
  const rows = i === 1 ? 2 : tray ? 2 : 4;
  const per = rows * 5;
  const q = n % per;
  return v3(((q % 5) - 2) * (tray ? 0.46 : 0.54), Math.floor(n / per) * (i ? 0.26 : 0.1) * k, (Math.floor(q / 5) - (rows - 1) / 2) * (i === 1 ? (tray ? 0.76 : 1.24) : tray ? 0.5 : 0.62));
}

// The number wheel: ten flat faces, the digit facing the child is the one that counts.
const FACE = 1.02;
function drumGeometry(w) {
  const r = FACE / 2 / Math.tan(PI / 10);
  return mergeGeometries(
    Array.from({ length: 10 }, (_, d) => {
      const g = new THREE.PlaneGeometry(w, FACE);
      const uv = g.attributes.uv;
      for (let i = 0; i < 4; i++) uv.setX(i, (d + uv.getX(i)) / 10);
      return g.translate(0, 0, r).rotateX(-PI / 2 + (d * PI) / 5);
    })
  );
}
function drumTexture() {
  const c = document.createElement("canvas");
  c.width = 1280;
  c.height = 128;
  const g = c.getContext("2d");
  g.direction = "ltr";
  for (let d = 0; d < 10; d++) {
    g.fillStyle = d % 2 ? "#fff6df" : "#ffeecb";
    g.fillRect(d * 128, 0, 128, 128);
    g.fillStyle = "#d9b982";
    g.fillRect(d * 128, 0, 128, 3);
    g.fillStyle = "#3a2e5c";
    g.font = `800 104px ${FONT}`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.save();
    g.translate(d * 128 + 64, 69);
    g.scale(0.72, 1); // the face is wider than it is high
    g.fillText(String(d), 0, 0);
    g.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function dragonStatue() {
  const c = "#9d93bd";
  const c2 = "#857ba8";
  const l = [
    part(ico(1, 1), c, [0, 0.45, -0.75], [0, 0, 0], [1.9, 0.85, 0.8]), // back
    part(ico(1, 2), c, [0, 1.25, 0], [0, 0, 0], [1.15, 0.92, 0.95]), // head
    part(ico(0.7, 2), "#b1a8cf", [0, 0.95, 0.72], [0, 0, 0], [1.2, 0.72, 0.9]),
    part(ico(0.08, 1), "#5a5080", [-0.26, 1.2, 1.25]),
    part(ico(0.08, 1), "#5a5080", [0.26, 1.2, 1.25]),
    part(cone(0.24, 0.95, 6), "#e8dcc0", [-0.75, 2.2, -0.25], [-0.35, 0, 0.35]),
    part(cone(0.24, 0.95, 6), "#e8dcc0", [0.75, 2.2, -0.25], [-0.35, 0, -0.35]),
    part(ico(0.4, 1), c2, [-1.75, 0.3, 0.45], [0, 0, 0], [1, 0.75, 1.3]),
    part(ico(0.4, 1), c2, [1.75, 0.3, 0.45], [0, 0, 0], [1, 0.75, 1.3]),
  ];
  for (let i = 0; i < 4; i++) l.push(part(cone(0.2, 0.5, 4), c2, [0, 2.05 - i * 0.3, -0.35 - i * 0.3], [-0.4, 0, 0]));
  const g = new THREE.Group();
  g.add(mesh(l));
  const lid = (s, flip) => part(tor(0.17, 0.045, 5, 12, PI), "#4a3f72", [s * 0.45, 1.5, 0.78], [-0.3, s * 0.25, flip ? PI : 0]);
  g.asleep = mesh([lid(-1, true), lid(1, true)], { cast: false });
  g.happy = glowing([-1, 1].map((s) => part(tor(0.17, 0.055, 5, 12, PI), "#ffe08a", [s * 0.45, 1.44, 0.8], [-0.3, s * 0.25, 0])));
  g.happy.visible = false;
  g.add(g.asleep, g.happy);
  g.smile = (on) => {
    g.happy.visible = on;
    g.asleep.visible = !on;
  };
  return g;
}

// ---------- The treasure pieces: three instanced meshes, any number of moves ----------
class Pieces {
  constructor(scene) {
    this.meshes = [coin(), bar(), chest()].map((g, i) => {
      const m = new THREE.InstancedMesh(g, solid, CAP[i]);
      m.castShadow = m.receiveShadow = true;
      m.frustumCulled = false;
      scene.add(m);
      return m;
    });
    this.clear();
    this.o = new THREE.Object3D();
  }
  clear() {
    this.floor = [[], [], []];
    this.tray = [[], [], []];
    this.fading = [];
  }
  make(i, pos, scale = 1) {
    return { i, pos: pos.clone(), from: null, to: pos.clone(), t: 1, dur: 1, delay: 0, arc: 0, scale, s0: scale, s1: scale, held: false };
  }
  send(p, to, scale, { dur = 0.42, delay = 0, arc = 1.1 } = {}) {
    if (!p.held && p.to.distanceToSquared(to) < 1e-6 && p.s1 === scale) return;
    if (reduced.matches) arc = 0.2;
    Object.assign(p, { from: p.pos.clone(), to: to.clone(), s0: p.scale, s1: scale, t: 0, dur, delay, arc });
  }
  tick(dt) {
    const n = [0, 0, 0];
    const put = (p) => {
      if (p.t < 1 && !p.held) {
        if (p.delay > 0) p.delay -= dt;
        else {
          p.t = Math.min(1, p.t + dt / p.dur);
          const k = ease(p.t);
          p.pos.lerpVectors(p.from, p.to, k);
          p.pos.y += Math.sin(p.t * PI) * p.arc;
          p.scale = p.s0 + (p.s1 - p.s0) * k;
        }
      }
      if (n[p.i] >= CAP[p.i]) return;
      this.o.position.copy(p.pos);
      this.o.scale.setScalar(Math.max(0.001, p.scale));
      this.o.updateMatrix();
      this.meshes[p.i].setMatrixAt(n[p.i]++, this.o.matrix);
    };
    this.floor.forEach((l) => l.forEach(put));
    this.tray.forEach((l) => l.forEach(put));
    this.fading.forEach(put);
    this.fading = this.fading.filter((p) => p.t < 1);
    this.meshes.forEach((m, i) => {
      m.count = n[i];
      m.instanceMatrix.needsUpdate = true;
    });
  }
}

export class Vault {
  /* session: js/session.js; speak(names…) says phrases and shows captions;
   * on: { done(result) } when the chamber is finished; met: explanations heard */
  constructor({ session, speak, on, met, ch }) {
    Object.assign(this, { session, speak, on, met, ch });
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color("#1a1430");
    this.busy = false;
    this.gone = false;
    lights(this.scene, { reach: 12, at: [0, 0, 0] });
    this.dial = [0, 0, 0];
    this.touched = [false, false, false];
    this.build();
    this.pieces = new Pieces(this.scene);
    this.makeTargets();
  }
  leave() {
    this.gone = true;
  }

  // ---------- Building ----------
  build() {
    const add = (o) => (this.scene.add(o), o);
    this.room = add(new THREE.Group());
    const { stones, panes, beams } = dressing("#6d5a92", -10.4, { pillars: [6.4, 12.6], windows: [9.5] });
    const dim = (x, z) => Math.min(1, 0.6 + Math.max(0, z + 10.4) * 0.14) * (1 - 0.45 * Math.min(1, Math.max(0, (Math.abs(x) - 6) / 10)));
    this.room.add(mesh([floorTiles(34, 26, 1.7, "#6f5f86", () => true, dim), wall(34, 11.2, "#6d5a92", 5).map((g) => g.translate(0, 0, -10.4)), stones], { cast: false }), glowing(panes), moonlight(beams, -10.4));
    this.motes = add(motes(34, [0, 0.8, -3, 20, 5, 12], "#ffe2a8", 0.2));
    this.torches = [-4.9, 0.1, 7].map((x) => {
      const t = torch();
      t.position.set(x, 3.6, -10.1);
      this.room.add(t);
      return t;
    });
    this.platforms = X.map((_, i) => {
      const g = add(new THREE.Group());
      g.add(mesh([part(block(2.95, 2.95, 0.4, 0.14), TINT[i], [0, 0.0, 0], [-PI / 2, 0, 0]), part(block(2.68, 2.68, 0.1, 0.04), "#4b4070", [0, 0.2, 0], [-PI / 2, 0, 0])], { cast: false }));
      g.count = sign(1.25, 0.72, 160, () => {}, { transparent: true });
      g.count.position.set(0, 0.55, 1.72);
      g.count.rotation.x = -PI / 2 + TILT;
      g.add(g.count);
      g.star = glowing([part(star(0.42), "#fff0a0")]);
      g.star.rotation.x = -TILT * 1.4;
      g.star.add(halo("#ffd95c", 2.2, 0.55));
      g.star.visible = false;
      g.add(g.star);
      return g;
    });
    this.tray = add(new THREE.Group());
    this.tray.add(
      mesh([
        part(block(9.6, 0.34, 0.34, 0.08), "#8a6a34", [0, 0.2, -0.7]),
        ...X.map((x, i) => [part(cyl(1.42, 1.15, 0.34, 20), "#e0a63c", [x, 0.3, 0], [0, 0, 0], [1, 1, 0.74]), part(cyl(1.27, 1.2, 0.1, 20), "#6d4f86", [x, 0.45, 0], [0, 0, 0], [1, 1, 0.72]), part(tor(1.36, 0.06, 5, 26), TINT[i], [x, 0.48, 0], [PI / 2, 0, 0], [1, 0.74, 1])]),
      ])
    );
    this.statue = add(dragonStatue());
    this.price = add(sign(2.5, 1.0, 256, () => {}, { transparent: true }));
    this.price.rotation.x = -PI / 2 + TILT;
    this.board = add(sign(4.5, 4.7, 560, () => {}, { transparent: true }));
    this.board.rotation.x = -0.62;
    this.door = add(vaultDoor(CHAMBER_COLORS[this.ch], 1.75));
    this.gems = [0, 1, 2].map((k) => {
      const m = mesh([part(ico(0.24, 0), "#ffffff")], { cast: false, material: lit({ color: "#584a7c", roughness: 0.2 }, KIND.gem) });
      this.door.add(m);
      m.position.set((1 - k) * 0.7, 2.45, 0.2);
      m.visible = !this.session.single;
      return m;
    });

    const texture = drumTexture();
    const dg = drumGeometry(1.6);
    const dm = new THREE.MeshBasicMaterial({ map: texture });
    const shadeGeo = new THREE.PlaneGeometry(1.62, FACE + 0.02).translate(0, 0, FACE / 2 / Math.tan(PI / 10) + 0.02).rotateX(-PI / 2);
    const shade = new THREE.MeshBasicMaterial({ color: "#2b2050", transparent: true, opacity: 0.62, depthWrite: false });
    this.dials = X.map((_, i) => {
      const g = add(new THREE.Group());
      const tri = (dir) => part(cyl(0.72, 0.8, 0.26, 3), TINT[i], [0, dir < 0 ? 0.55 : 0.13, dir < 0 ? -2.55 : 1.6], [0, dir > 0 ? 0 : PI, 0], [1.15, 1, 0.8]);
      g.add(mesh([tri(-1), tri(1), part(block(2.15, 0.5, 2, 0.1), "#5d5088", [0, 0.05, 0])]));
      const tilt = new THREE.Group();
      tilt.position.set(0, -0.32, -0.75);
      tilt.rotation.x = TILT;
      const drum = new THREE.Mesh(dg, dm);
      tilt.add(drum);
      // A golden window marks the digit that counts; its neighbours are in shade.
      const y = FACE / 2 / Math.tan(PI / 10) + 0.05;
      const frame = [part(box(1.95, 0.16, 0.16), "#ffc93c", [0, y, -0.58]), part(box(1.95, 0.16, 0.16), "#ffc93c", [0, y, 0.58]), part(box(0.16, 0.16, 1.2), "#ffc93c", [-0.9, y, 0]), part(box(0.16, 0.16, 1.2), "#ffc93c", [0.9, y, 0])];
      tilt.add(mesh(frame, { cast: false }));
      for (const k of [-1, 1, -2]) {
        const s = new THREE.Mesh(shadeGeo, shade);
        s.rotation.x = (k * PI) / 5;
        tilt.add(s);
      }
      g.add(tilt);
      g.drum = drum;
      g.at = 0; // turns are counted, so 9 → 0 rolls on instead of spinning back
      return g;
    });
    this.wheel = add(new THREE.Group());
    const spin = new THREE.Group();
    const w = [part(tor(0.88, 0.17, 8, 28), "#ffc93c", [0, 0, 0], [PI / 2, 0, 0]), part(cyl(0.3, 0.34, 0.3, 12), "#ff9f3f", [0, 0.02, 0])];
    for (let k = 0; k < 3; k++) w.push(part(cyl(0.08, 0.08, 1.8, 6), "#e8a52c", [0, 0, 0], [PI / 2, 0, (k * PI) / 3]));
    spin.add(mesh(w));
    this.wheel.add(mesh([part(cyl(1.25, 1.4, 0.2, 24), "#5d5088", [0, 0.1, 0])], { cast: false }), spin);
    spin.position.y = 0.55;
    this.wheel.spin = spin;
    this.wheel.halo = halo("#ffd35c", 4, 0);
    this.wheel.halo.position.y = 0.8;
    this.wheel.add(this.wheel.halo);

    this.ring = add(glowing([part(tor(1, 0.07, 6, 36), "#fff0a0", [0, 0, 0], [PI / 2, 0, 0])]));
    this.ring.visible = false;
    this.focusRing = add(glowing([part(tor(1, 0.05, 5, 28), "#ffffff", [0, 0, 0], [PI / 2, 0, 0])]));
    this.dust = add(new THREE.InstancedMesh(part(ico(0.09, 0), "#ffffff"), new THREE.MeshBasicMaterial({ color: "#ffe3a0", transparent: true, opacity: 0.85 }), 24));
    this.dust.frustumCulled = false;
    this.dust.visible = false;
    this.hero = new Hero();
    this.pal = new Hatchling();
    add(this.hero.group);
    add(this.pal.group);
  }

  layout() {
    const wide = landscape();
    this.wide = wide;
    const pz = 0;
    const tz = -3.35;
    this.platforms.forEach((g, i) => g.position.set(X[i], 0.2, pz));
    this.tray.position.set(0, 0, tz);
    this.price.position.set(0, 0.75, tz + 1.22);
    this.statue.position.set(0, 0, tz - 1.75);
    if (wide) {
      this.dials.forEach((g, i) => g.position.set(8.2 + (1 - i) * 2.15, 0, -1.7));
      this.wheel.position.set(8.2, 0, 1.9);
      this.board.position.set(-7.5, 2.05, -2.2);
      this.door.position.set(-7.5, 2.3, -9.9);
    } else {
      this.dials.forEach((g, i) => g.position.set(X[i], 0, 5.2));
      this.wheel.position.set(0, 0, 8.75);
      this.board.position.set(-2.55, 2.75, -8.6);
      this.door.position.set(2.65, 2.1, -9.9);
    }
    this.hero.place(3.75, tz - 2.2, -0.4);
    this.home = { x: -3.2, z: tz - 1.75 };
    this.pal.place(this.home.x, this.home.z, 0.3);
    this.targets?.forEach((t) => t.put());
    if (this.pieces && this.table) this.arrange(0);
  }
  frame() {
    if (this.leaving) return { at: this.door.position.clone().setY(1.6), distance: 13 };
    const z = this.tray.position.z;
    const p = [v3(-4.65, 0.4, 1.7), v3(4.65, 0.4, 1.7), v3(0, 3, z - 2.2), v3(-4.3, 0.5, z), v3(4.3, 1.7, z - 2)];
    if (this.wide) p.push(v3(-9.7, 3.5, -3.4), v3(-9.7, 0, -1), v3(11.3, 0.4, -4.3), v3(11.3, 0.4, 0), v3(8.2, 0, 3.2));
    else p.push(v3(-4.7, 4.7, -9.8), v3(4.4, 4.3, -9.9), v3(-4.1, 0, 7), v3(0, 0, 10));
    return { points: p };
  }

  makeTargets() {
    const T = (id, put, tap, o = {}) => {
      const t = { id, pos: v3(0, 0, 0), size: v3(1, 1, 1), tap, ...o };
      t.put = () => put(t.pos, t.size);
      return t;
    };
    this.targets = [];
    for (let i = 2; i >= 0; i--) {
      const g = this.platforms[i];
      this.targets.push(
        T(`tray${i}`, (p, s) => (p.set(X[i], 0.7, this.tray.position.z), s.set(3, 1.2, 2.3)), () => (this.table.adding ? this.take(i) : this.pay(i)), { group: "tray", i }),
        T(`floor${i}`, (p, s) => (p.set(X[i], 0.6, g.position.z), s.set(3, 1, 3.1)), () => this.tapFloorPile(i), { group: "floor", i }),
        T(`up${i}`, (p, s) => (p.copy(this.dials[i].position).add(v3(0, 0.6, -1.7)), s.set(2.05, 1, 2.5)), () => this.turn(i, 1), { i }),
        T(`down${i}`, (p, s) => (p.copy(this.dials[i].position).add(v3(0, 0.3, 1)), s.set(2.05, 0.8, 2.5)), () => this.turn(i, -1), { i })
      );
      if (i < 2) this.targets.push(T(`star${i}`, (p, s) => (p.copy(this.starAt(i)), s.set(1.3, 1.3, 1.3)), () => this.fuse(i), { over: 30, i, off: () => !g.star.visible }));
    }
    this.targets.push(T("wheel", (p, s) => (p.copy(this.wheel.position).setY(0.5), s.set(3.2, 1.2, 2.6)), () => this.tryDoor()));
  }
  starAt(i) {
    return this.platforms[i].position.clone().add(v3(-1.05, 1.35, -1.15));
  }

  // ---------- A puzzle ----------
  start() {
    this.load(this.session.cur.puzzle);
    this.ask(true);
  }
  load(p) {
    this.p = p;
    this.L = level(p.ch, p.lv);
    this.table = new Table(p);
    this.dial = [0, 0, 0];
    this.touched = [false, false, false];
    this.moves = 0;
    this.praisedPay = false;
    this.pieces.clear();
    const t = this.table;
    [0, 1, 2].forEach((i) => {
      for (let n = 0; n < t.floor[i]; n++) this.pieces.floor[i].push(this.pieces.make(i, this.at(i, n, false).setY(7), 1));
      for (let n = 0; n < t.scale[i]; n++) this.pieces.tray[i].push(this.pieces.make(i, this.at(i, n, true).setY(7), 0.62));
    });
    this.arrange(0.5, 0.05);
    this.dials.forEach((_, i) => this.roll(i, 0));
    this.statue.smile(false);
    this.ring.visible = false;
    this.showGems();
    this.refresh();
  }
  showGems() {
    const n = this.session.index;
    this.gems.forEach((g, k) => {
      g.material.color.set(k < n ? "#ffe27a" : "#584a7c");
      g.material.emissive.set(k < n ? "#c98a1e" : "#000000");
    });
  }
  at(i, n, tray) {
    const s = slot(i, n, tray);
    return tray ? s.add(v3(X[i], 0.5, this.tray.position.z)) : s.add(v3(X[i], 0.46, this.platforms[i].position.z));
  }
  // Every piece slides to its place in the pile.
  arrange(dur = 0.42, stagger = 0) {
    for (const tray of [false, true])
      (tray ? this.pieces.tray : this.pieces.floor).forEach((l, i) =>
        l.forEach((p, n) => {
          const to = this.at(i, n, tray);
          if (!dur) Object.assign(p, { pos: to.clone(), to, t: 1, scale: tray ? 0.62 : 1, s1: tray ? 0.62 : 1 });
          else this.pieces.send(p, to, tray ? 0.62 : 1, { dur, delay: n * stagger, arc: p.pos.distanceTo(to) > 1.5 ? 1.1 : 0.15 });
        })
      );
  }

  riddle() {
    const { kind, nums } = this.p;
    const [a, b, c] = nums;
    if (kind === "sub") return ["vaultHas", num(a, "."), "dragonWants", num(b, "."), "howManyLeft"];
    if (kind === "add") return ["vaultHas", num(a, "."), "dragonAdds", ...(c ? [num(b), "andMore", num(c, ".")] : [num(b, ".")]), "howManyAll"];
    if (kind === "taken") return ["vaultHad", num(a, "."), "nowThere", num(b, "."), "howManyTook"];
    if (kind === "added") return ["vaultHad", num(a, "."), "nowThere", num(b, "."), "howManyAdded"];
    return ["dragonTook", num(a, "."), "thereLeft", num(b, "."), "howManyStart"];
  }
  // The riddle, and the first time also what can be done here, pointing at each thing.
  async ask(first = false) {
    const p = this.p;
    const mine = () => !this.gone && this.p === p && !this.busy;
    if (!(await this.speak(...this.riddle())) || !mine()) return;
    const how = this.table.adding ? "howAdd" : "howSub";
    if (first && this.met[how]) return;
    if (!first && this.session.index > 0) return;
    const list = this.table.adding
      ? [["howPour", this.tray.position, 2], ["howFuse", this.platforms[0].position, 1.8], ["howDial", this.wheel.position, 1.6]]
      : [["howBreak", this.platforms[2].position, 1.8], ["howScale", this.tray.position, 2], ["howDial", this.wheel.position, 1.6]];
    for (const [name, at, r] of list) {
      if (!mine()) return;
      this.point(at, r, 60);
      const heard = await this.speak(name);
      this.ring.visible = false;
      if (!heard) return;
    }
    this.met[how] = true;
  }
  replay() {
    this.ask();
  }

  // ---------- Moves ----------
  refresh() {
    const t = this.table;
    this.platforms.forEach((g, i) => {
      g.count.visible = this.L.labels;
      if (this.L.labels)
        g.count.redraw((c, w, h) => {
          plate(c, w, h, "#fff6df", TINT[i], 0.3);
          text(c, String(t.floor[i]), w / 2, h * 0.54, h * 0.72, "#3a2e5c");
        });
      if (i < 2) {
        g.star.visible = t.canFuse(i);
        g.star.position.copy(this.starAt(i)).sub(g.position);
        g.star.scale.setScalar(t.adding ? 1 : 0.7);
      }
    });
    this.price.redraw((c, w, h) => {
      const ask = t.price !== null;
      plate(c, w, h, ask && t.paid ? "#d9f7d4" : "#fff6df", ask && t.paid ? "#4fae6a" : "#c9923a", 0.24);
      const here = total(t.scale);
      const label = ask ? String(t.price) : t.adding ? (here ? "+ " + here : "✓") : here && this.L.labels ? String(here) : "?";
      text(c, label, w / 2, h * 0.54, h * 0.72, "#3a2e5c");
    });
    this.targets.forEach((x) => x.put());
    this.drawBoard();
  }
  tapFloorPile(i) {
    const t = this.table;
    if (i === 0) {
      if (!t.floor[0]) return this.nothing(i);
      sfx.tap();
      this.hop(this.pieces.floor[0]);
      return this.speak("coinSmall");
    }
    if (!t.canBreak(i)) return this.nothing(i);
    this.break(i);
  }
  nothing(i) {
    sfx.tap();
    this.pal.play("tumble");
    this.speak("emptyHere");
  }
  hop(list) {
    list.slice(-5).forEach((p, k) => {
      const to = p.to.clone();
      p.pos.y += 0.02;
      Object.assign(p, { from: p.pos.clone(), to, s0: p.scale, s1: p.scale, t: 0, dur: 0.35, delay: k * 0.05, arc: 0.4 });
    });
  }
  break(i) {
    if (!this.table.break(i)) return;
    this.moves++;
    sfx.crack();
    const old = this.pieces.floor[i].pop();
    this.puff(old.pos, 14);
    for (let n = 0; n < 10; n++) {
      const p = this.pieces.make(i - 1, old.pos.clone().add(v3((Math.random() - 0.5) * 0.5, 0.2, (Math.random() - 0.5) * 0.4)), 0.4);
      this.pieces.floor[i - 1].push(p);
      p.delay = 0.12 + n * 0.05;
      p.to = v3(99, 0, 0);
    }
    this.pieces.floor[i - 1].forEach((p, n) => this.pieces.send(p, this.at(i - 1, n, false), 1, { dur: 0.5, delay: p.to.x === 99 ? 0.1 + (n % 10) * 0.05 : 0, arc: p.to.x === 99 ? 1.5 : 0.1 }));
    this.refresh();
  }
  fuse(i) {
    if (!this.table.fuse(i)) return;
    this.moves++;
    sfx.fuse();
    const mid = this.platforms[i].position.clone().add(v3(0, 1.5, 0));
    this.pieces.floor[i].splice(-10).forEach((p, k) => {
      this.pieces.send(p, mid, 0.15, { dur: 0.35, delay: k * 0.02, arc: 0.3 });
      this.pieces.fading.push(p);
    });
    const big = this.pieces.make(i + 1, mid, 0.2);
    this.pieces.floor[i + 1].push(big);
    this.pieces.send(big, this.at(i + 1, this.pieces.floor[i + 1].length - 1, false), 1, { dur: 0.6, delay: 0.45, arc: 1.2 });
    this.arrange();
    this.refresh();
  }
  pay(i, piece = null) {
    const r = this.table.pay(i);
    if (r === "empty") {
      this.arrange();
      return this.nothing(i);
    }
    if (r === "tooMuch") {
      // The statue sneezes the piece back. Not a mistake, only funny.
      const p = piece || this.pieces.floor[i].at(-1);
      sfx.sneeze();
      this.shake(this.statue);
      this.pieces.send(p, this.at(i, this.pieces.floor[i].length - 1, false), 1, { dur: 0.7, arc: 2 });
      this.speak("tooMuch");
      return;
    }
    this.moves++;
    sfx.drop();
    this.pieces.tray[i].push(this.pieces.floor[i].pop());
    this.arrange();
    this.refresh();
    if (this.table.paid) {
      this.statue.smile(true);
      if (!this.praisedPay && !this.busy) this.speak("paidLeft");
      this.praisedPay = true;
    }
  }
  take(i) {
    const n = this.table.take(i);
    if (!n) return this.nothing(i);
    this.moves++;
    sfx.drop();
    this.pieces.floor[i].push(...this.pieces.tray[i].splice(-n));
    this.arrange();
    this.statue.smile(false);
    if (this.table.nextLoad()) {
      this.table.scale.forEach((k, j) => {
        for (let m = 0; m < k; m++) this.pieces.tray[j].push(this.pieces.make(j, this.at(j, m, true).setY(7), 0.62));
      });
      this.arrange(0.6, 0.05);
      if (!this.busy) this.speak("moreComing");
    }
    this.refresh();
  }
  dragFrom(t) {
    if (t.group !== "floor" && t.group !== "tray") return null;
    const fromTray = t.group === "tray";
    const list = (fromTray ? this.pieces.tray : this.pieces.floor)[t.i];
    if (!list.length) return null;
    // The whole pile moves when adding, one piece when paying.
    const held = fromTray && this.table.adding ? list.slice() : [list.at(-1)];
    held.forEach((p) => (p.held = true));
    sfx.lift();
    return {
      move: (at) => at && held.forEach((p, k) => p.pos.copy(at).add(v3((k % 3) * 0.35, 0.2 + k * 0.04, 0))),
      drop: (over, at) => {
        held.forEach((p) => (p.held = false));
        const z = at ? at.z : 1e9;
        const near = Math.abs(z - this.tray.position.z) < Math.abs(z - this.platforms[0].position.z) && at && Math.abs(at.x) < 6;
        const toTray = over?.group === "tray" || (!over && near);
        const toFloor = over?.group === "floor" || (!over && at && !near && Math.abs(at.x) < 6 && Math.abs(z) < 2.4);
        if (!fromTray && toTray && !this.table.adding) return this.pay(t.i, held[0]);
        if (fromTray && toFloor) return this.take(t.i);
        // A big piece dropped on the platform to its right is broken there.
        if (!fromTray && over?.group === "floor" && over.i === t.i - 1) {
          held[0].pos.copy(at);
          return this.break(t.i);
        }
        held.forEach((p) => (p.to = v3(0, -99, 0)));
        this.arrange();
      },
    };
  }

  // ---------- The dials ----------
  turn(i, by) {
    sfx.dial();
    this.touched[i] = true;
    this.dial[i] = (this.dial[i] + by + 10) % 10;
    this.roll(i, this.dial[i], by);
    this.drawBoard();
  }
  roll(i, digit, dir = 0) {
    const d = this.dials[i];
    let to = Math.round(d.at / 10) * 10 + digit;
    if (dir > 0) while (to <= d.at - 0.5) to += 10;
    if (dir < 0) while (to >= d.at + 0.5) to -= 10;
    const from = d.drum.rotation.x / (-PI / 5);
    d.at = to;
    const id = (d.turnId = (d.turnId || 0) + 1);
    tween(0.18, (k) => d.turnId === id && (d.drum.rotation.x = (-PI / 5) * (from + (to - from) * ease(k))), this);
  }
  async tryDoor() {
    if (this.busy) return;
    this.busy = true;
    this.ring.visible = false;
    const wrong = check(this.p, this.dial);
    await tween(0.5, (k) => (this.wheel.spin.rotation.y = -ease(k) * PI * (wrong ? 0.25 : 1)), this);
    if (this.gone) return;
    if (!wrong) return this.win();
    sfx.boing();
    this.pal.play("tumble");
    await tween(0.45, (k) => (this.wheel.spin.rotation.y = -PI * 0.25 * (1 - ease(k)) * Math.cos(k * 9)), this);
    if (this.gone) return;
    await this.help(this.session.miss(wrong.kind), wrong);
  }

  // ---------- Help ----------
  hint() {
    if (this.busy) return;
    this.busy = true;
    this.help(this.session.hint(), null);
  }
  async help(stage, wrong) {
    if (stage >= 3) return this.showAll();
    if (stage === 2) return this.firstStep();
    // Stage 1: the hatchling only points at where to look.
    let i;
    const say = [];
    if (wrong) {
      i = wrong.col;
      const why = { noBorrow: "whyBorrow", zero: "whyReduce", reduce: "whyReduce", carry: "whyCarry", wholes: "whyWholes", calc: "whyCount" }[wrong.kind];
      if (wrong.kind === "wholes") say.push(why);
      else say.push("almostLook", "the" + i, why);
    } else {
      const m = nextMove(this.table);
      i = m ? m.col : null;
      say.push("lookHere", i === null ? "theDial" : "the" + i);
    }
    if (wrong?.kind === "wholes" || i === null) this.point(i === null ? this.dials[1].position : this.tray.position, 2.2);
    else this.point(this.platforms[i].position, 1.9);
    this.busy = false;
    this.speak(...say);
  }
  // Stage 2: one step together, the rest is his.
  async firstStep() {
    await this.speak("startTogether");
    if (this.gone) return;
    const m = nextMove(this.table);
    if (!m) {
      const i = digits(this.p.answer).findIndex((d, k) => d !== this.dial[k]);
      if (i >= 0) await this.setDial(i, digits(this.p.answer)[i]);
    } else {
      this.point(this.platforms[m.col].position, 1.9, 2);
      await wait(0.5);
      let n = m;
      while (n && n.type === m.type && (m.type === "break" || n.col === m.col)) {
        this.perform(n);
        await wait(m.type === "break" ? 1.1 : 0.45);
        if (this.gone) return;
        n = nextMove(this.table);
      }
    }
    this.busy = false;
  }
  perform(m) {
    if (m.type === "break") this.break(m.col);
    else if (m.type === "fuse") this.fuse(m.col);
    else if (m.type === "pay") this.pay(m.col);
    else this.take(m.col);
  }
  async setDial(i, d) {
    this.point(this.dials[i].position, 1.5, 1.2);
    this.dial[i] = d;
    this.touched[i] = true;
    sfx.dial();
    this.roll(i, d);
    this.drawBoard();
    await wait(0.5);
  }
  // Stage 3: the whole solution, slowly, then a similar riddle for him.
  async showAll() {
    const stop = () => this.gone;
    await this.speak("showHow");
    if (stop()) return;
    this.load(this.p);
    await wait(1.2);
    let m;
    while ((m = nextMove(this.table))) {
      if (stop()) return;
      const col = m.col;
      this.point(this.platforms[col].position, 1.9, 30);
      if (m.type === "break") {
        const talk = this.speak(m.zero ? "solZero" : "solBreak" + col);
        await wait(0.9);
        this.perform(m);
        await talk;
        await wait(0.5);
      } else if (m.type === "pay") {
        const n = digits(this.p.kind === "sub" ? this.p.nums[1] : this.p.kind === "taken" ? this.p.nums[1] : this.p.nums[0])[col] - this.table.scale[col];
        const talk = this.speak("solPay", num(n, "."));
        for (let k = 0; k < n && !stop(); k++) {
          this.perform(m);
          await wait(0.28);
        }
        await talk;
      } else if (m.type === "fuse") {
        const talk = this.speak("solFuse" + col);
        await wait(0.7);
        this.perform(m);
        await talk;
        await wait(0.4);
      } else {
        if (col === 0) this.speak("solPour");
        this.perform(m);
        await wait(0.8);
      }
    }
    for (let i = 0; i < 3; i++) {
      if (stop()) return;
      const d = digits(this.p.answer)[i];
      const talk = this.speak("solDial", num(d, "."));
      await this.setDial(i, d);
      await talk;
    }
    sfx.right();
    await tween(0.8, (k) => (this.wheel.spin.rotation.y = -ease(k) * PI), this);
    if (stop()) return;
    await wait(0.8);
    if (stop()) return;
    const next = this.session.shown();
    await this.speak("yourTurn");
    if (stop()) return;
    this.load(next);
    await wait(0.8);
    this.busy = false;
    this.ask();
  }
  point(pos, r = 1.8, secs = 5) {
    this.ring.position.set(pos.x, 0.62, pos.z);
    this.ring.size = r;
    this.ring.visible = true;
    this.ringLeft = secs;
    this.pal.play("point");
    this.pal.face = Math.atan2(pos.x - this.pal.pos.x, pos.z - this.pal.pos.z);
  }

  // ---------- Success ----------
  async win() {
    const inHead = this.moves === 0;
    const result = this.session.solved();
    sfx.right();
    this.statue.smile(true);
    this.pal.play("happy");
    this.puff(this.wheel.position.clone().setY(1), 20);
    tween(0.9, (k) => (this.wheel.halo.material.opacity = Math.sin(k * PI) * 0.8), this);
    this.gems.forEach((g, k) => {
      if (k < this.session.index || result.done) {
        g.material.color.set("#ffe27a");
        g.material.emissive.set("#c98a1e");
      }
    });
    await this.speak(inHead ? "inHead" : "praise" + Math.floor(Math.random() * 4));
    if (this.gone) return;
    if (!result.done) {
      await wait(0.3);
      const next = this.session.deal();
      this.load(next);
      await wait(0.9);
      this.busy = false;
      return this.ask(true);
    }
    this.leaving = true;
    this.on.camera();
    await wait(reduced.matches ? 0.2 : 1.2);
    sfx.open();
    this.speak("doorOpens");
    await tween(1.6, (k) => this.door.swing(ease(k)), this);
    const d = this.door.position;
    this.hero.place(d.x - 1.2, d.z + 4, PI);
    this.pal.place(d.x + 1.2, d.z + 4.2, PI);
    this.hero.path = [{ x: d.x, z: d.z + 0.8 }];
    this.pal.path = [{ x: d.x + 0.5, z: d.z + 1.4 }];
    this.pal.play("happy");
    await wait(1.4);
    if (!this.gone) this.on.done(result);
  }

  // ---------- The written exercise on the wall ----------
  drawBoard() {
    const { p, table: t, dial, touched } = this;
    this.board.redraw((c, w, h) => {
      plate(c, w, h, "#2f4a45", "#a8703c", 0.07);
      const col = (i) => w * (0.82 - i * 0.235);
      const chalk = "#fdf8ea";
      LETTER.forEach((l, i) => text(c, l, col(i), h * 0.12, h * 0.1, TINT[i]));
      const D = (n) => digits(n).map((d, i) => (n < VALUE[i] ? null : d));
      const riddle = dial.map((d, i) => (touched[i] ? d : "?"));
      const rows = {
        sub: [D(p.nums[0]), D(p.nums[1]), riddle],
        add: [...p.nums.map(D), riddle],
        taken: [D(p.nums[0]), riddle, D(p.nums[1])],
        added: [D(p.nums[0]), riddle, D(p.nums[1])],
        start: [riddle, D(p.nums[0]), D(p.nums[1])],
      }[p.kind];
      const n = rows.length;
      const y = (r) => (n === 4 ? h * (0.35 + r * 0.155 + (r === 3 ? 0.03 : 0)) : h * (0.41 + r * 0.2 + (r === 2 ? 0.03 : 0)));
      const big = n === 4 ? h * 0.145 : h * 0.18;
      rows.forEach((row, r) =>
        row.forEach((d, i) => {
          if (row === riddle) {
            c.fillStyle = "rgba(255,226,138,.16)";
            c.beginPath();
            c.roundRect(col(i) - w * 0.095, y(r) - big * 0.58, w * 0.19, big * 1.12, 12);
            c.fill();
          }
          if (d !== null) text(c, String(d), col(i), y(r), big, row === riddle ? "#ffe28a" : chalk);
        })
      );
      c.fillStyle = chalk;
      const sy = (y(n - 3) + y(n - 2)) / 2;
      c.fillRect(w * 0.075, sy - 5, w * 0.1, 10);
      if (p.kind === "add" || p.kind === "added") c.fillRect(w * 0.125 - 5, sy - w * 0.05, 10, w * 0.1);
      c.fillRect(w * 0.07, (y(n - 2) + y(n - 1)) / 2 - 2, w * 0.86, 6);
      // The small numbers of the exchange, written as he makes it.
      if (!t.adding && p.kind !== "added") {
        const A = digits(p.nums[0]);
        A.forEach((a, i) => {
          const now = t.floor[i] + t.scale[i];
          if (now === a) return;
          c.strokeStyle = "#ff9d80";
          c.lineWidth = 7;
          c.beginPath();
          c.moveTo(col(i) - big * 0.32, y(0) + big * 0.36);
          c.lineTo(col(i) + big * 0.32, y(0) - big * 0.36);
          c.stroke();
          text(c, String(now), col(i), y(0) - big * 0.82, big * 0.56, "#ffb79f");
        });
      }
      if (p.kind === "add") t.fused.forEach((f, i) => f && text(c, String(f), col(i + 1), y(0) - big * 0.82, big * 0.56, "#ffb79f"));
    });
  }

  // ---------- Little movements ----------
  puff(at, n) {
    if (reduced.matches) return;
    const o = new THREE.Object3D();
    const dir = Array.from({ length: n }, () => v3(Math.random() - 0.5, Math.random() * 0.9, Math.random() - 0.5).normalize().multiplyScalar(1 + Math.random()));
    const from = at.clone();
    this.dust.count = n;
    this.dust.visible = true;
    const id = (this.puffId = (this.puffId || 0) + 1);
    tween(0.6, (k) => {
      if (this.puffId !== id) return;
      dir.forEach((d, i) => {
        o.position.copy(from).addScaledVector(d, k * 1.3);
        o.position.y -= k * k * 0.8;
        o.scale.setScalar(1.6 * (1 - k) + 0.01);
        o.updateMatrix();
        this.dust.setMatrixAt(i, o.matrix);
      });
      this.dust.instanceMatrix.needsUpdate = true;
      if (k === 1) this.dust.visible = false;
    }, this);
  }
  shake(o) {
    const z = o.position.z;
    tween(0.6, (k) => {
      o.rotation.x = Math.sin(k * PI * 3) * 0.12 * (1 - k);
      o.position.z = z;
    }, this);
  }
  tick(dt, t) {
    this.motes.tick(t);
    this.torches.forEach((f) => f.tick(t));
    this.hero.tick(dt, t);
    this.pal.tick(dt, t);
    this.pieces.tick(dt);
    this.platforms.forEach((g) => g.star.visible && (g.star.rotation.z = Math.sin(t * 2) * 0.2));
    if (this.ring.visible) {
      this.ring.scale.setScalar(this.ring.size * (1 + Math.sin(t * 4) * 0.05));
      if ((this.ringLeft -= dt) < 0) this.ring.visible = false;
    }
    if (this.table && !this.busy && this.touched.every(Boolean)) this.wheel.halo.material.opacity = 0.22 + Math.sin(t * 3) * 0.1;
    else if (!this.busy) this.wheel.halo.material.opacity = 0;
    showFocus(this.focusRing);
  }
}

function text(c, s, x, y, size, color) {
  c.fillStyle = color;
  c.font = `800 ${Math.round(size)}px ${FONT}`;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillText(s, x, y);
}

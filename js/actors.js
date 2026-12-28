// The explorer, the hatchling and the castle's creatures. All original, all from code.
import * as THREE from "three";
import { soft, turned, part, mesh, glowing, halo, cyl, cone, ico, tor } from "./kit.js";
import { KIND } from "./surface.js";
import { figure } from "./models.js";

const PI = Math.PI;
const turn = (from, to, k) => {
  const d = ((((to - from) % (2 * PI)) + 3 * PI) % (2 * PI)) - PI;
  return from + d * k;
};

/* What he has earned so far: every room's treasure adds one thing to wear.
 * app.js fills it in before a view is built. */
export const wardrobe = new Set();
const has = (room) => wardrobe.has(room + "-treasure");

class Walker {
  constructor(speed) {
    this.group = new THREE.Group();
    this.speed = speed;
    this.path = [];
    this.face = 0;
    this.phase = 0;
    this.moving = false;
  }
  get pos() {
    return this.group.position;
  }
  place(x, z, face = 0) {
    this.path = [];
    this.pos.set(x, 0, z);
    this.group.rotation.y = this.face = face;
  }
  step(dt) {
    let left = this.speed * dt;
    this.moving = this.path.length > 0;
    while (left > 0 && this.path.length) {
      const n = this.path[0];
      const dx = n.x - this.pos.x;
      const dz = n.z - this.pos.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.01) this.face = Math.atan2(dx, dz);
      if (d <= left) {
        this.pos.x = n.x;
        this.pos.z = n.z;
        this.path.shift();
        left -= d;
      } else {
        this.pos.x += (dx / d) * left;
        this.pos.z += (dz / d) * left;
        left = 0;
      }
    }
    this.group.rotation.y = turn(this.group.rotation.y, this.face, 1 - Math.exp(-dt * 12));
  }
}

/* Bones move softly to where they are wanted, never in a jump. */
const ease = (now, want, k) => {
  for (const n in want) {
    if (Array.isArray(want[n])) want[n].forEach((v, i) => (now[n][i] += (v - now[n][i]) * k));
    else now[n] += (want[n] - now[n]) * k;
  }
};

/* The explorer. The body is sculpted (tools/models/explorer.py). */
const STAND = { armL: [0, 0, 0], armR: [-0.95, 0, 0], foreL: -0.15, foreR: -0.35, head: [0, 0, 0], chest: [0, 0, 0], leg: 0, foot: 0, apart: 0, mouth: 0 };
export class Hero extends Walker {
  constructor() {
    super(5.2);
    this.body = new THREE.Group();
    const f = figure("explorer");
    this.bones = f.bones;
    this.lidTurn = ((f.info.lidOpen - 34) * PI) / 180;
    this.body.add(f.mesh);
    f.bones.cape0.scale.setScalar(has("stairs") ? 1 : 0); // a cape for the climber
    if (has("statues")) {
      // The crown sits on the hat, and leans back with it.
      const spikes = Array.from({ length: 7 }, (_, i) => (i * 2 * PI) / 7);
      f.hang("head", mesh(soft([part(turned([[0.225, 1.79, 0, -1], [0.262, 1.78, 0.6, -1], [0.268, 1.86, 1, 0], [0.24, 1.87, 0, 1], [0.225, 1.8, -1, 0]], 24), "#ffd35c", [0, 0, 0], [0, 0, 0], 1, KIND.metal), ...spikes.flatMap((a) => [part(cone(0.062, 0.17, 6), "#ffd35c", [Math.sin(a) * 0.252, 1.93, Math.cos(a) * 0.252], [0, 0, 0], 1, KIND.metal), part(ico(0.026, 1), "#fff0b0", [Math.sin(a) * 0.252, 2.02, Math.cos(a) * 0.252], [0, 0, 0], 1, KIND.metal), part(ico(0.026, 1), "#ff6f8f", [Math.sin(a + 0.45) * 0.266, 1.82, Math.cos(a + 0.45) * 0.266], [0, 0, 0], 1, KIND.gem)])]).map((g) => g.translate(0, -1.5, 0).rotateX(-0.42).translate(0, 1.55, -0.07))));
    }
    this.lantern = new THREE.Group();
    this.lantern.position.set(0.345, 0.47, 0.115);
    f.hang("foreR", this.lantern);
    this.group.add(this.body);
    this.light = new THREE.PointLight("#ffc070", 9, 7, 1.7);
    this.light.position.set(0.4, 1.3, 0.5);
    this.group.add(this.light);
    this.setLantern(has("vault"));
    this.now = structuredClone(STAND);
    this.sway = 0;
    this.blink = 1.5;
    this.act = 0;
    this.sitting = false; // on the dragon's back
  }
  setLantern(golden) {
    this.lantern.clear();
    const metal = golden ? "#ffc93c" : "#6a5878";
    const posts = [0, 1, 2, 3].map((i) => part(cyl(0.012, 0.012, 0.22, 5), metal, [Math.cos(i * 1.571 + 0.78) * 0.125, -0.24, Math.sin(i * 1.571 + 0.78) * 0.125], [0, 0, 0], 1, KIND.metal));
    this.lantern.add(
      mesh(soft([
        part(tor(0.075, 0.016, 6, 16), metal, [0, 0.0, 0], [0, PI / 2, 0], 1, KIND.metal),
        part(turned([[0.02, -0.06, 0.4, 1], [0.07, -0.09, 0.7, 0.7], [0.15, -0.13, 0.5, 0.8], [0.155, -0.145, 1, 0], [0, -0.145, 0, -1]], 16), metal, [0, 0, 0], [0, 0, 0], 1, KIND.metal),
        part(turned([[0, -0.335, 0, 1], [0.14, -0.335, 0.3, 1], [0.155, -0.36, 1, 0], [0.14, -0.39, 0.4, -1], [0, -0.39, 0, -1]], 16), metal, [0, 0, 0], [0, 0, 0], 1, KIND.metal),
        ...posts,
        ...(golden ? [part(ico(0.04, 2), "#ff6f8f", [0, -0.04, 0], [0, 0, 0], 1, KIND.gem), part(tor(0.128, 0.014, 5, 18), "#fff0b0", [0, -0.24, 0], [PI / 2, 0, 0], 1, KIND.metal)] : []),
      ])),
      glowing([part(turned([[0, -0.15, 0, 1], [0.08, -0.16, 0.7, 0.7], [0.11, -0.24, 1, 0], [0.09, -0.32, 0.7, -0.7], [0, -0.335, 0, -1]], 14), golden ? "#fff0a0" : "#ffcf70")])
    );
    const h = halo(golden ? "#ffe27a" : "#ffb860", golden ? 2.3 : 1.6, 0.6);
    h.position.y = -0.24;
    this.lantern.add(h);
  }
  // happy: arms up and two little jumps
  play() {
    this.act = 1.2;
  }
  tick(dt, t) {
    this.step(dt);
    const n = this.bones;
    if (this.moving) this.phase += dt * 11;
    this.sway += ((this.moving ? 1 : 0) - this.sway) * Math.min(1, dt * 10);
    const g = this.sway;
    const s = Math.sin(this.phase);
    const c = Math.cos(this.phase);
    const breath = Math.sin(t * 2);
    const want = structuredClone(STAND);
    // Standing, he looks around, and up at whoever plays.
    want.head = [-0.1 + 0.05 * g + Math.sin(t * 0.8) * 0.03, Math.sin(t * 0.43) * Math.sin(t * 0.19) * 0.42 * (1 - g), Math.sin(t * 0.6) * 0.04];
    want.chest = [0.07 * g, 0, 0];
    if (this.sitting) Object.assign(want, { leg: -1.25, foot: 0.9, apart: 0.42, armL: [-0.75, 0, 0.1], armR: [-0.75, 0, -0.1], head: [-0.05, want.head[1] * 0.6, want.head[2]] });
    let hop = 0;
    if (this.act > 0) {
      this.act = Math.max(0, this.act - dt);
      hop = this.sitting ? 0 : Math.abs(Math.sin((1 - this.act / 1.2) * PI * 2)) * 0.32;
      if (this.act > 0.15) Object.assign(want, { armL: [-2.5, 0, -0.35], armR: [-2.2, 0, 0.3], foreL: -0.2, foreR: -0.2, head: [-0.24, 0, 0], mouth: 1 });
    }
    const q = this.now;
    ease(q, want, Math.min(1, dt * 11));
    n.legL.rotation.set(q.leg + s * 0.72 * g, 0, -q.apart);
    n.legR.rotation.set(q.leg - s * 0.72 * g, 0, q.apart);
    // The knee bends while the leg swings forward.
    n.footL.rotation.x = q.foot + Math.max(0, -c) * 0.85 * g;
    n.footR.rotation.x = q.foot + Math.max(0, c) * 0.85 * g;
    n.armL.rotation.set(q.armL[0] - s * 0.7 * g + breath * 0.02, 0, q.armL[2] - 0.04 - breath * 0.015);
    n.armR.rotation.set(q.armR[0] + s * 0.13 * g, 0, q.armR[2] + 0.04);
    n.foreL.rotation.x = q.foreL - 0.35 * g;
    n.foreR.rotation.x = q.foreR;
    // The lantern hangs straight down, and swings a little.
    this.lantern.rotation.x = -n.armR.rotation.x - n.foreR.rotation.x - q.chest[0] + s * 0.14 * g + breath * 0.03;
    n.chest.rotation.set(q.chest[0], s * 0.09 * g, 0);
    n.chest.scale.setScalar(1 + breath * 0.008);
    n.body.rotation.z = c * 0.03 * g;
    n.head.rotation.set(q.head[0], q.head[1] - s * 0.05 * g, q.head[2]);
    n.scarf.rotation.set(-0.35 * g - Math.abs(s) * 0.2 * g + Math.sin(t * 2.6) * 0.04, 0, Math.sin(t * 1.9) * 0.05 + s * 0.12 * g);
    n.feather.rotation.set(-0.18 * g + Math.sin(t * 3.1) * 0.05, 0, 0);
    n.cape0.rotation.x = 0.05 + g * 0.3 + Math.sin(t * 3) * 0.025;
    n.cape1.rotation.x = (this.sitting ? 0.5 : 0.04) + g * (0.3 + Math.sin(t * 13) * 0.07) + Math.sin(t * 3 - 0.9) * 0.05;
    n.mouth.scale.set(0.8 + q.mouth * 0.2, Math.max(0.02, q.mouth), 1);
    n.mouth.visible = q.mouth > 0.04;
    this.blink -= dt;
    if (this.blink < 0) this.blink = 2 + Math.random() * 3.5;
    n.lidL.rotation.x = n.lidR.rotation.x = this.blink < 0.16 ? Math.min(1, Math.sin((this.blink / 0.16) * PI) * 1.4) * this.lidTurn : 0;
    this.body.position.y = Math.abs(c) * 0.06 * g + hop;
    this.light.intensity = 9 + Math.sin(t * 7) * 0.5;
  }
}

/* Nitzotz. The body is sculpted (tools/models/nitzotz.py) and bends with its bones;
 * every movement is worked out here. */
const REST = { armL: [0, 0, 0], armR: [0, 0, 0], head: [0, 0, 0], chest: [0, 0, 0], wings: 0, spread: 0, mouth: 0, lids: 0, legs: 0 };
export class Hatchling extends Walker {
  constructor() {
    super(5.6);
    this.body = new THREE.Group();
    const f = figure("nitzotz");
    this.bones = f.bones;
    this.lidTurn = ((f.info.lidOpen - 34) * PI) / 180;
    this.body.add(f.mesh);
    if (has("forge")) f.hang("head", mesh([part(cone(0.24, 0.5, 8), "#ff8a5c", [0, 1.46, 0.03], [-0.12, 0, 0.12]), part(tor(0.23, 0.05, 5, 14), "#fff3d0", [0, 1.24, 0.05], [PI / 2, 0, 0]), part(ico(0.09, 1), "#fff3d0", [-0.04, 1.72, 0.01])]));
    if (has("crystals")) {
      f.hang("chest", glowing([part(ico(0.085, 0), "#e2a8ff", [0, 0.545, 0.29])]));
      f.hang("chest", mesh([part(tor(0.215, 0.026, 4, 14), "#ffd35c", [0, 0.625, 0.075], [PI / 2 + 0.32, 0, 0])]));
    }
    if (has("bridge")) {
      this.firefly = new THREE.Group();
      this.firefly.add(glowing([part(ico(0.07, 1), "#f4ff9a")]), halo("#d8f26b", 1.1, 0.8));
      this.group.add(this.firefly);
    }
    this.body.scale.setScalar(0.95);
    this.group.add(this.body);
    this.act = null;
    this.blink = 2;
    this.now = structuredClone(REST);
    this.gait = 0;
  }
  // happy (jump and spin), tumble (falls over, gets up), point (bounces), yawn
  play(name) {
    this.act = { name, t: 0, len: { happy: 1.3, tumble: 1.5, point: 1.2, yawn: 1.6 }[name] };
  }
  tick(dt, t) {
    this.step(dt);
    const b = this.body;
    const n = this.bones;
    if (this.moving) this.phase += dt * 9;
    this.gait += ((this.moving ? 1 : 0) - this.gait) * Math.min(1, dt * 9);
    const g = this.gait;
    const s = Math.sin(this.phase);
    const breath = Math.sin(t * 2.4);
    let y = Math.abs(s) * 0.2 * g;
    let flap = breath * 0.1 * (1 - g) + Math.sin(t * 24) * 0.55 * g;
    // How the limbs would like to be; they get there softly.
    const want = structuredClone(REST);
    want.head = [Math.sin(t * 0.9) * 0.05 - 0.17, // looks up a little, as we see it from above
      Math.sin(t * 0.55) * 0.22 * (1 - g), Math.sin(t * 0.7) * 0.06];
    want.spread = 0.25 * g;
    want.chest = [0.1 * g, 0, 0];
    b.rotation.set(0, 0, s * 0.09 * g);
    if (this.act) {
      const a = this.act;
      a.t += dt;
      const k = Math.min(1, a.t / a.len);
      if (a.name === "happy") {
        y += Math.abs(Math.sin(k * PI * 2)) * 0.8;
        b.rotation.y = k * PI * 2;
        flap = Math.sin(t * 30) * 0.7;
        if (k < 0.9) Object.assign(want, { armL: [-2.2, 0, -0.5], armR: [-2.2, 0, 0.5], head: [-0.3, 0, 0], mouth: 1, spread: 0.4, legs: 0.5 });
      } else if (a.name === "tumble") {
        const f = Math.sin(Math.min(1, k * 1.6) * PI * 0.5) - Math.max(0, (k - 0.7) / 0.3);
        b.rotation.x = f * 1.5;
        y += f * 0.3;
        flap = Math.sin(t * 34) * 0.6;
        if (k > 0.12 && k < 0.7) Object.assign(want, { lids: 1, armL: [-1.6, 0, -0.6], armR: [-1.6, 0, 0.6], legs: -0.7 });
      } else if (a.name === "point") {
        y += Math.abs(Math.sin(k * PI * 3)) * 0.3;
        if (k < 0.85) Object.assign(want, { armR: [-1.5, 0.2, 0.2], mouth: 0.7, head: [-0.22, 0, 0.1] });
      } else if (a.name === "yawn") {
        b.rotation.x = -Math.sin(k * PI) * 0.12;
        if (k > 0.1 && k < 0.85) Object.assign(want, { mouth: 1.15, lids: 1, head: [-0.42, 0, 0.08], chest: [-0.16, 0, 0], armL: [-1.1, 0, -1.1], armR: [-1.1, 0, 1.1], spread: 0.5 });
      }
      if (k >= 1) this.act = null;
    }
    const q = this.now;
    ease(q, want, Math.min(1, dt * 11));
    this.blink -= dt;
    if (this.blink < 0) this.blink = 2 + Math.random() * 3;
    const lid = Math.max(q.lids, this.blink < 0.16 ? Math.sin((this.blink / 0.16) * PI) * 1.4 : 0);
    n.lidL.rotation.x = n.lidR.rotation.x = Math.min(1, lid) * this.lidTurn;
    n.mouth.scale.set(0.75 + q.mouth * 0.25, Math.max(0.02, q.mouth), 1);
    n.mouth.position.z = n.mouth.userData.z ??= n.mouth.position.z;
    n.mouth.position.z -= q.mouth < 0.05 ? 0.03 : 0;
    // It lands softly: a little wider when low, a little taller in the air.
    const press = 1 + (Math.abs(s) - 0.5) * 0.09 * g;
    b.scale.set(0.95 / Math.sqrt(press), 0.95 * press, 0.95 / Math.sqrt(press));
    n.chest.scale.setScalar(1 + breath * 0.012);
    n.chest.rotation.set(...q.chest);
    n.head.rotation.set(q.head[0] - 0.04 * g, q.head[1], q.head[2] - s * 0.05 * g);
    n.armL.rotation.set(q.armL[0] + s * 0.6 * g + breath * 0.04, q.armL[1], q.armL[2]);
    n.armR.rotation.set(q.armR[0] - s * 0.6 * g + breath * 0.04, q.armR[1], q.armR[2]);
    n.legL.rotation.x = -s * 0.75 * g + q.legs;
    n.legR.rotation.x = s * 0.75 * g + q.legs;
    n.earL.rotation.z = Math.sin(t * 1.7) * 0.05 + g * Math.sin(this.phase * 2) * 0.16;
    n.earR.rotation.z = -n.earL.rotation.z;
    [["L", -1], ["R", 1]].forEach(([k, side]) => {
      n["wing" + k].rotation.set(0, side * (0.12 - q.spread), side * flap);
      n["tip" + k].rotation.set(0, side * (0.25 - q.spread * 0.6), side * flap * 0.6);
    });
    for (let i = 0; i < 4; i++) {
      const v = n["tail" + i];
      v.rotation.y = Math.sin(t * 3 - i * 0.7) * (0.12 + i * 0.05) * (1 + g * 0.5);
      v.rotation.x = Math.sin(t * 1.5 - i * 0.6) * 0.04;
    }
    b.position.y = y;
    this.firefly?.position.set(Math.cos(t * 1.3) * 0.7, 1.5 + Math.sin(t * 2.1) * 0.2, Math.sin(t * 1.3) * 0.7);
  }
}

// A round mouse that moves in once its room is won, in the colour of the room.
export class Mouse extends Walker {
  constructor(color = "#e8b45a") {
    super(1.8);
    const f = figure("mouse", color);
    this.bones = f.bones;
    this.lidTurn = ((f.info.lidOpen - 34) * PI) / 180;
    this.group.add(f.mesh);
    this.wait = 1;
    this.at = Math.random() * 9;
    this.group.scale.setScalar(1.5);
  }
  tick(dt, t, spots) {
    this.step(dt);
    const n = this.bones;
    const g = this.moving ? 1 : 0;
    const k = t + this.at; // everyone in his own time
    const s = Math.sin(k * 14) * g;
    this.group.position.y = Math.abs(s) * 0.08;
    // It sniffs, looks around and rubs its hands.
    const busy = (1 - g) * Math.max(0, Math.sin(k * 0.9));
    n.head.rotation.set(-0.12 + Math.sin(k * 11) * 0.03 * busy, Math.sin(k * 0.7) * 0.35 * (1 - g), 0);
    n.body.rotation.x = 0.12 * g;
    n.footL.rotation.x = s * 0.7;
    n.footR.rotation.x = -s * 0.7;
    n.handL.rotation.set(-0.3 * busy + s * 0.5, 0.25 * busy, 0);
    n.handR.rotation.set(-0.3 * busy - s * 0.5 + Math.sin(k * 11) * 0.1 * busy, -0.25 * busy, 0);
    n.earL.rotation.z = Math.sin(k * 2.3) * 0.07;
    n.earR.rotation.z = -n.earL.rotation.z;
    for (let i = 0; i < 3; i++) n["tail" + i].rotation.y = Math.sin(k * (g ? 9 : 2) - i * 0.8) * (0.18 + i * 0.06);
    const b = k % 3.7;
    n.lidL.rotation.x = n.lidR.rotation.x = b < 0.15 ? Math.min(1, Math.sin((b / 0.15) * PI) * 1.4) * this.lidTurn : 0;
    if (!this.moving && (this.wait -= dt) < 0) {
      this.wait = 2 + Math.random() * 4;
      this.path = [spots[Math.floor(Math.random() * spots.length)]];
    }
  }
}

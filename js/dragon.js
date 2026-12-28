/* The great dragon: round, violet and friendly, a grown-up Nitzotz. It sleeps
 * curled up, wakes with a yawn, and carries the two friends over the kingdom.
 * It faces +z. The body is sculpted (tools/models/dragon.py) and stands on its feet;
 * every movement is worked out here. */
import * as THREE from "three";
import { figure } from "./models.js";

const PI = Math.PI;
const down = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.12, 0.95, 0.16, "YXZ")); // how the head rests on the floor
const q = new THREE.Quaternion();
const mix = (a, b, k) => a + (b - a) * k;

export class GreatDragon {
  constructor() {
    this.group = new THREE.Group();
    this.body = new THREE.Group();
    this.group.add(this.body);
    const f = figure("dragon");
    this.bones = f.bones;
    this.lidTurn = ((f.info.lidOpen - 34) * PI) / 180;
    this.body.add(f.mesh);
    for (const k in f.bones) if (/neck|tail/.test(k)) f.bones[k].rotation.order = "YXZ";
    this.up = 0; // 0 asleep, 1 awake
    this.yawn = 0;
    this.stir = 0;
    this.flying = false;
  }
  tick(dt, t, turn = 0) {
    const n = this.bones;
    const f = this.flying;
    const u = this.up;
    const sleep = 1 - u;
    const breath = Math.sin(t * (f ? 2 : 1.3));
    this.stir = Math.max(0, this.stir - dt * 0.5);
    const wag = Math.sin(t * 9) * this.stir * 0.3;
    n.body.scale.set(1 + breath * 0.014, 1 + breath * 0.02, 1);
    this.body.position.y = f ? -1.35 : sleep * -0.62;

    // Asleep the neck and the tail curl round to the front; awake the head is high.
    for (let i = 0; i < 3; i++) {
      n["neck" + i].rotation.set(f ? 0.14 : sleep * [0.8, 0.3, 0.3][i] - u * [0.1, 0.06, 0][i], sleep * 0.34 - turn * 0.16 + (u ? Math.sin(t * 0.6) * 0.04 * u : 0), 0);
    }
    n.head.rotation.set((f ? -0.3 : u * -0.22 + Math.sin(t * 0.9) * 0.04 * u) - this.yawn * 0.35, -turn * 0.16, wag * 0.4 + Math.sin(t * 0.8) * 0.03 * u);
    if (sleep > 0) {
      q.set(0, 0, 0, 1);
      for (let i = 0; i < 3; i++) q.multiply(n["neck" + i].quaternion);
      n.head.quaternion.slerp(q.invert().multiply(down), sleep);
    }
    n.mouth.scale.set(0.8 + this.yawn * 0.2, Math.max(0.02, this.yawn * 1.25), 1);
    n.mouth.visible = this.yawn > 0.03;
    for (let i = 0; i < 5; i++) {
      n["tail" + i].rotation.set(f ? 0.03 : sleep * [0.36, -0.04, -0.03, -0.02, 0][i], sleep * [-0.5, -0.72, -0.72, -0.66, -0.5][i] + Math.sin(t * 1.8 - i * 0.8) * (f ? 0.12 : 0.09 * u) + wag * (0.5 + i * 0.2) + turn * 0.14, 0);
    }

    // Lying down the legs fold under it, in the air they trail behind.
    [["L", -1], ["R", 1]].forEach(([k, s], i) => {
      const paddle = f ? Math.sin(t * 1.7 + i * 1.4) * 0.08 : 0;
      n["front" + k].rotation.set(f ? 0.75 + paddle : sleep * -1.3, 0, sleep * s * 0.12);
      n["paw" + k].rotation.x = f ? 0.5 : sleep * 1.3;
      n["hind" + k].rotation.set(f ? 0.8 - paddle : sleep * -1.05, 0, sleep * s * 0.18);
      n["foot" + k].rotation.x = f ? 0.55 : sleep * 1.05;
      n["ear" + k].rotation.set(0, sleep * s * 0.35, s * (sleep * -0.35 + Math.sin(t * 1.3 + i) * 0.05));

      // Wings: spread in the air, folded like a fan on the ground.
      const fold = f ? 0 : 0.72 + sleep * 0.28;
      const beat = f ? Math.sin(t * 3.4) * 0.42 + 0.1 : 0.12 - 0.42 * sleep + breath * 0.015;
      const late = f ? Math.sin(t * 3.4 - 0.8) * 0.3 : -0.12 - 0.2 * sleep;
      n["wing" + k].rotation.set(0, s * fold * 0.95, s * beat);
      n["fore" + k].rotation.set(0, s * fold * -1.15, s * late);
      [1.78, 1.22, 0.62].forEach((a, j) => n[`f${j}${k}`].rotation.set(0, s * fold * a, s * (f ? late * 0.7 : -0.1 * fold)));

      const blink = t % 4.3 < 0.16 ? Math.sin(((t % 4.3) / 0.16) * PI) * 1.4 : 0;
      const shut = Math.min(1, Math.max(blink, 1 - u * 1.6, this.yawn * 1.6 - 0.3, 0));
      n["lid" + k].rotation.x = mix(0, this.lidTurn, shut);
    });
  }
}

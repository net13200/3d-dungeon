/* The flight over the kingdom. The world is one tile that repeats in all
 * directions, so there is no edge; the ground pushes the dragon up, so it can
 * never crash. Nothing to win: stars ring when he flies through them. */
import * as THREE from "three";
import { GreatDragon } from "../js/dragon.js";
import { Hero, Hatchling } from "../js/actors.js";
import { reduced } from "../js/engine.js";
import { mesh, merge, glowing, part, halo, cube as box, star } from "../js/kit.js";
import { lump } from "../js/grow.js";
import { T, wrap, land, ground, SAILS } from "./land.js";
import { kingdom } from "./kingdom.js";
import { rng } from "../js/rng.js";
import { sfx } from "../js/audio.js";

const PI = Math.PI;
const SKY = "#c3dff0"; // the mist far away
const LOW = 9;

// Deep blue above, warm mist at the horizon. It hangs still behind everything.
function sky() {
  const c = document.createElement("canvas");
  c.width = 8;
  c.height = 256;
  const g = c.getContext("2d");
  const d = g.createLinearGradient(0, 0, 0, 256);
  d.addColorStop(0, "#5fa8ea");
  d.addColorStop(0.3, "#a5d3f5");
  d.addColorStop(0.5, "#fbe8cf");
  d.addColorStop(1, "#cfe6ef");
  g.fillStyle = d;
  g.fillRect(0, 0, 8, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class Flight {
  constructor() {
    this.scene = new THREE.Scene();
    this.scene.background = sky();
    this.mirror = 0.45;
    this.scene.fog = new THREE.Fog(SKY, 48, 142);
    this.targets = [];
    this.busy = false;
    this.scene.add(new THREE.HemisphereLight("#dcecff", "#8fae7a", 1.5));
    const sun = new THREE.DirectionalLight("#ffe2b0", 2.9);
    sun.position.set(-20, 40, 25);
    this.scene.add(sun);
    const { fields, lights, sails } = kingdom();
    const solid = mesh(sails).material;
    const bright = glowing([part(box(1, 1, 1), "#fff")]).material;
    this.chunks = [];
    this.sails = [];
    const hang = (geo, mat, x, z) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, 0, z);
      if (!geo.boundingSphere) geo.computeBoundingSphere();
      this.scene.add(m);
      return m;
    };
    for (let i = -1; i <= 1; i++)
      for (let k = -1; k <= 1; k++) {
        for (const f of fields) this.chunks.push(hang(f, solid, i * T, k * T));
        this.chunks.push(hang(lights, bright, i * T, k * T));
        for (const [x, y, z, turn] of SAILS) {
          const m = hang(sails, solid, i * T + x, k * T + z);
          m.position.y = y;
          m.rotation.set(0, turn, 0, "YXZ");
          this.sails.push(m);
        }
      }
    // Clouds and stars hang in the air and wrap round him.
    const r = rng(5);
    const puff = merge([[0, 0, 0, 3.2], [2.9, -0.5, 0.4, 2.1], [-3, -0.4, 0.2, 2.3], [0.9, 1, -0.6, 2.1]].map(([x, y, z, s], i) => lump(s, "#ffffff", { seed: i, at: [x, y, z], squash: 0.62, rough: 0.2, fine: 1.6, detail: 2, foot: 0.86, deep: 0.04 })));
    const put = (geo, mat, n, low, high) => {
      const m = new THREE.InstancedMesh(geo, mat, n);
      m.frustumCulled = false;
      m.spots = Array.from({ length: n }, () => ({ x: (r.next() - 0.5) * T, y: low + r.next() * (high - low), z: (r.next() - 0.5) * T, off: 0 }));
      m.spots.forEach((p) => (p.y += ground(p.x, p.z)));
      this.scene.add(m);
      return m;
    };
    this.clouds = put(puff, new THREE.MeshLambertMaterial({ color: "#ffffff", emissive: "#9fb8d8", emissiveIntensity: 0.5 }), 26, 25, 34);
    this.stars = put(part(star(1.3), "#ffe25a"), bright, 30, 10, 17);
    this.dragon = new GreatDragon();
    this.dragon.up = 1;
    this.dragon.flying = true;
    this.craft = new THREE.Group();
    this.craft.add(this.dragon.group);
    this.hero = new Hero();
    this.pal = new Hatchling();
    this.hero.sitting = true;
    this.hero.group.position.set(0, 1.72, 0.3);
    this.pal.group.position.set(0, 1.98, -0.72);
    for (const a of [this.hero, this.pal]) this.dragon.body.add(a.group);
    this.hero.light.removeFromParent();
    this.scene.add(this.craft);
    this.sparkle = halo("#fff2a0", 6, 0);
    this.scene.add(this.sparkle);
    // His shadow on the land below: it shows how high he is.
    this.shade = new THREE.Mesh(new THREE.RingGeometry(0.01, 4.4, 20, 3).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: "#1f4a3a", transparent: true, opacity: 0.24, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }));
    this.shade.frustumCulled = false;
    this.scene.add(this.shade);
    this.yaw = PI; // towards the castle
    this.want = { x: 0, y: 0 };
    this.now = { x: 0, y: 0 };
    this.pos = new THREE.Vector3(0, LOW + 6, 62);
    this.craft.position.copy(this.pos);
    this.eye = null;
    this.calm = reduced.matches;
    this.met = 0;
  }
  // x: −1 left … 1 right, y: 1 up … −1 down
  steer(x, y) {
    this.want.x = Math.max(-1, Math.min(1, x * 1.4));
    this.want.y = Math.max(-1, Math.min(1, y * 1.3));
  }
  frame() {
    return null;
  }
  tick(dt, t) {
    const { pos, now, want, calm } = this;
    const lag = 1 - Math.exp(-dt * (calm ? 1.2 : 2.2));
    now.x += (want.x - now.x) * lag;
    now.y += (want.y - now.y) * lag;
    this.yaw -= now.x * dt * (calm ? 0.38 : 0.85);
    const v = calm ? 6 : 12.5;
    pos.x = wrap(pos.x + Math.sin(this.yaw) * v * dt);
    pos.z = wrap(pos.z + Math.cos(this.yaw) * v * dt);
    // Look a little ahead, so the climb over a mountain is soft.
    const ahead = Math.max(ground(pos.x, pos.z), ground(pos.x + Math.sin(this.yaw) * 10, pos.z + Math.cos(this.yaw) * 10));
    const low = ahead + LOW;
    this.height = Math.max(0, Math.min(16, (this.height ?? 5) + now.y * dt * (calm ? 2.5 : 6)));
    const y = low + this.height;
    pos.y += (y - pos.y) * (1 - Math.exp(-dt * 1.6));
    pos.y = Math.max(pos.y, ground(pos.x, pos.z) + 3.5);
    this.craft.position.copy(pos);
    this.craft.position.y += Math.sin(t * 1.7) * (calm ? 0.05 : 0.25);
    this.craft.rotation.set(-now.y * 0.25, this.yaw, now.x * (calm ? 0.08 : 0.42), "YXZ");
    // What the mist hides is not drawn at all.
    for (const m of this.chunks) {
      const { center, radius } = m.geometry.boundingSphere;
      m.visible = Math.hypot(m.position.x + center.x - pos.x, m.position.z + center.z - pos.z) < 130 + radius * 0.6;
    }
    this.shadow(pos.x + 4, pos.z - 5);
    this.sails.forEach((m) => (m.rotation.z = t * (calm ? 0.25 : 0.7)));
    this.dragon.tick(dt, calm ? t * 0.6 : t, now.x);
    this.hero.tick(dt, t);
    this.pal.tick(dt, t);
    this.hang(this.clouds, t, false);
    this.hang(this.stars, t, true);
    this.sparkle.material.opacity = Math.max(0, this.sparkle.material.opacity - dt * 1.5);
  }
  // The shadow lies on the hills: every point of it has the height of the land there.
  shadow(x, z) {
    const a = this.shade.geometry.attributes.position;
    for (let i = 0; i < a.count; i++) a.setY(i, land(x + a.getX(i), z + a.getZ(i)) + 0.2);
    a.needsUpdate = true;
    this.shade.position.set(x, 0, z);
  }
  hang(m, t, ring) {
    const o = (this.dummy ||= new THREE.Object3D());
    m.spots.forEach((p, i) => {
      const x = this.pos.x + wrap(p.x - this.pos.x + (ring ? 0 : t * 0.5));
      const z = this.pos.z + wrap(p.z - this.pos.z);
      const y = p.y + (ring ? Math.sin(t * 1.5 + i) * 0.4 : 0);
      o.position.set(x, y, z);
      o.rotation.y = ring ? t * 1.2 + i : i;
      o.scale.setScalar(ring && p.off > t ? 0.001 : ring ? 1 : 1 + (i % 4) * 0.25);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      if (ring && p.off <= t && Math.hypot(x - this.pos.x, (y - this.pos.y) * 0.7, z - this.pos.z) < 4.6) {
        p.off = t + 25;
        this.met++;
        sfx.fuse();
        this.hero.play();
        this.pal.play("happy");
        this.sparkle.position.set(x, y, z);
        this.sparkle.material.opacity = 0.9;
      }
    });
    m.instanceMatrix.needsUpdate = true;
  }
  // Behind and above the dragon; always level, so nobody gets dizzy.
  pilot(camera) {
    const wide = window.innerWidth > window.innerHeight;
    const back = wide ? 15 : 27;
    const at = new THREE.Vector3(this.pos.x - Math.sin(this.yaw) * back, this.pos.y + (wide ? 7.5 : 13), this.pos.z - Math.cos(this.yaw) * back);
    const look = new THREE.Vector3(this.pos.x + Math.sin(this.yaw) * 9, this.pos.y - (wide ? 0.6 : 1.5), this.pos.z + Math.cos(this.yaw) * 9);
    camera.position.copy(at);
    camera.lookAt(look);
  }
}

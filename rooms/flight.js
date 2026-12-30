/* The flight over the kingdom. The world is one tile that repeats in all
 * directions, so there is no edge; the ground pushes the dragon up, so it can
 * never crash. Nothing to win: stars ring when he flies through them. */
import * as THREE from "three";
import { GreatDragon } from "../js/dragon.js";
import { Hero, Hatchling } from "../js/actors.js";
import { reduced } from "../js/engine.js";
import { mesh, merge, glowing, part, halo, cube as box, star } from "../js/kit.js";
import { outside, grain } from "../js/surface.js";
import { mirror, noMirror } from "../js/mirror.js";
import { outdoors, sun, skyDome, cloudCards } from "../js/outdoors.js";
import { T, wrap, land, ground, SAILS, HUB } from "./land.js";
import { kingdom } from "./kingdom.js";
import { rng } from "../js/rng.js";
import { sfx } from "../js/audio.js";

const PI = Math.PI;
const MIST = "#d3e0ea"; // for the few things that js/outdoors.js does not draw
const LOW = 9;

const BANK = new THREE.Vector3(3, 40, 3); // so far from the water things still show in it
// The dragon's shape from above, soft at the edges, for its shadow. Its nose points up.
let drawn = null;
function shape() {
  if (drawn) return drawn;
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  g.fillRect(0, 0, 128, 128); // black: no shadow
  // Only the blurred shadow of the drawing lands on the picture; the drawing itself is far outside it.
  g.shadowColor = "#fff";
  g.shadowBlur = 5;
  g.shadowOffsetX = 400;
  g.fillStyle = "#fff";
  g.translate(64 - 400, 0);
  const fill = (path) => (path(), g.fill());
  const egg = (y, w, h) => fill(() => (g.beginPath(), g.ellipse(0, y, w, h, 0, 0, 7)));
  egg(68, 8, 20), egg(44, 4, 14), egg(27, 5, 8);
  for (const k of [-1, 1]) fill(() => (g.beginPath(), g.moveTo(k * 3, 24), g.lineTo(k * 12, 25), g.lineTo(k * 4, 31))); // ears
  fill(() => (g.beginPath(), g.moveTo(-6, 82), g.quadraticCurveTo(0, 124, 3, 124), g.quadraticCurveTo(4, 100, 6, 82)));
  for (const k of [-1, 1])
    fill(() => {
      g.beginPath();
      g.moveTo(k * 5, 56), g.quadraticCurveTo(k * 24, 44, k * 36, 48), g.quadraticCurveTo(k * 52, 52, k * 59, 72);
      g.quadraticCurveTo(k * 48, 64, k * 42, 76), g.quadraticCurveTo(k * 32, 66, k * 24, 78), g.quadraticCurveTo(k * 16, 68, k * 6, 74);
    });
  return (drawn = new THREE.CanvasTexture(c));
}

export class Flight {
  constructor() {
    this.scene = new THREE.Scene();
    this.scene.add(skyDome(grain));
    this.mirror = 0.35;
    this.scene.fog = new THREE.Fog(MIST, 60, 145);
    this.targets = [];
    this.busy = false;
    this.scene.add(new THREE.HemisphereLight("#dbe7ff", "#a0a878", 1.6));
    const light = new THREE.DirectionalLight("#ffdca2", 3.3);
    light.position.copy(sun).multiplyScalar(50);
    this.scene.add(light);
    const { fields, lights, sails, shadows, over, pools } = kingdom();
    outdoors.uShade.value = shadows;
    outdoors.uBridge.value.set(...over);
    const solid = mesh(sails).material;
    const bright = glowing([part(box(1, 1, 1), "#fff")]).material;
    this.chunks = [];
    this.pools = [];
    [this.box, this.near] = [new THREE.Box3(), new THREE.Box3()];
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
        fields.forEach((f, n) => {
          const m = hang(f, solid, i * T, k * T);
          this.chunks.push(m);
          if (pools[n]) this.pools.push([m, pools[n].clone().translate(m.position)]);
        });
        this.chunks.push(hang(lights, bright, i * T, k * T));
        for (const [x, y, z, turn] of SAILS) {
          const m = hang(sails, solid, i * T + x, k * T + z);
          m.position.y = y;
          m.rotation.set(-HUB.lean, turn, 0, "YXZ");
          this.sails.push(m);
        }
      }
    // Clouds and stars hang in the air and wrap round him.
    const r = rng(5);
    const put = (m, n, low, high) => {
      m.frustumCulled = false;
      m.spots = Array.from({ length: n }, () => ({ x: (r.next() - 0.5) * T, y: low + r.next() * (high - low), z: (r.next() - 0.5) * T, off: 0 }));
      m.spots.forEach((p) => (p.y += ground(p.x, p.z)));
      this.scene.add(m);
      return m;
    };
    this.clouds = put(cloudCards(26), 26, 15, 27);
    this.stars = put(new THREE.InstancedMesh(part(star(1.3), "#ffe25a"), bright, 30), 30, 10, 17);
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
    this.shade = new THREE.Mesh(new THREE.PlaneGeometry(12.5, 12.5, 11, 11).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: "#1c2f3c", alphaMap: shape(), transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, fog: false }));
    this.flat = this.shade.geometry.attributes.position.array.slice();
    this.shade.frustumCulled = false;
    this.scene.add(this.shade);
    this.scene.traverse((o) => o.isMesh && (o.material = outside(o.material)));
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
    // A little ahead of him, where it can be seen whichever way he flies.
    this.shadow(pos.x - sun.x * 3 + Math.sin(this.yaw) * 9, pos.z - sun.z * 3 + Math.cos(this.yaw) * 9);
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
    const [s, c] = [Math.sin(this.yaw + PI), Math.cos(this.yaw + PI)];
    for (let i = 0; i < a.count; i++) {
      const [px, pz] = [this.flat[i * 3], this.flat[i * 3 + 2]];
      const [u, w] = [px * c + pz * s, pz * c - px * s];
      a.setXYZ(i, u, Math.max(0, land(x + u, z + w)) + 0.2, w);
    }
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
      o.rotation.y = ring ? t * 1.2 + i : 0;
      o.scale.setScalar(ring && p.off > t ? 0.001 : ring ? 1 : 6.5 + (i % 4) * 1.6);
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
  // Drawn before the picture itself, when there is water in it: what the water shows.
  reflect(renderer, camera, fine) {
    const seen = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const wet = this.pools.filter(([m, b]) => m.visible && b.distanceToPoint(this.pos) < 80 && seen.intersectsBox(b)).map(([, b]) => b);
    if (!fine || !wet.length) return noMirror(), false;
    // Only what stands close to that water, not the whole land.
    const away = this.chunks.filter((m) => {
      if (!m.visible) return false;
      const box = m.geometry.boundingBox || (m.geometry.computeBoundingBox(), m.geometry.boundingBox);
      this.box.copy(box).translate(m.position);
      return !wet.some((b) => this.box.intersectsBox(this.near.copy(b).expandByVector(BANK))) || this.box.distanceToPoint(this.pos) > 80;
    });
    // Nobody with bones is drawn here: on an iPhone, a figure drawn in both rounds was missing from the screen.
    mirror(renderer, this.scene, camera, [this.shade, this.sparkle, this.stars, this.craft, ...away]);
    return true;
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

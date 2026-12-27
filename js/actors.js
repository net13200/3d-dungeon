// The explorer, the hatchling and the castle's creatures. All original, all from code.
import * as THREE from "three";
import { soft, turned, cube, part, mesh, glowing, halo, box, block, cyl, cone, ico, tor } from "./kit.js";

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

export class Hero extends Walker {
  constructor() {
    super(5.2);
    const skin = "#f2c09a";
    const coat = "#2f8f83";
    this.body = new THREE.Group();
    const hair = "#5b3420";
    // The hat sits far back, so his face is seen from above.
    const hat = (l) => l.map((g) => g.translate(0, -1.5, 0).rotateX(-0.42).translate(0, 1.55, -0.07));
    this.body.add(
      mesh(
        soft([
          part(turned([[0, 0.38, 0, -1], [0.38, 0.38, 0.3, -1], [0.4, 0.42, 1, 0.2], [0.33, 0.62, 1, 0.35], [0.27, 0.85, 1, 0.3], [0.2, 1.05, 1, 0.8], [0, 1.1, 0, 1]], 22), coat),
          part(tor(0.385, 0.035, 8, 20), "#f4e3bd", [0, 0.43, 0], [PI / 2, 0, 0]),
          part(tor(0.325, 0.04, 8, 20), "#7a4b2e", [0, 0.63, 0], [PI / 2, 0, 0]),
          part(block(0.12, 0.1, 0.05, 0.02), "#ffc93c", [0, 0.63, 0.35]),
          ...[0.78, 0.92].map((y) => part(ico(0.03), "#ffc93c", [0, y, 0.33 - (y - 0.7) * 0.25])),
          part(block(0.4, 0.44, 0.24, 0.09), "#a8693c", [0, 0.82, -0.32]), // backpack
          part(block(0.42, 0.16, 0.27, 0.06), "#8a5a34", [0, 0.99, -0.32]),
          part(cyl(0.08, 0.08, 0.5, 10), "#e8d3a0", [0, 1.12, -0.32], [0, 0, PI / 2]), // a map on top
          part(tor(0.17, 0.085, 10, 16), "#ffb547", [0, 1.05, 0], [PI / 2, 0, 0]), // scarf
          part(block(0.13, 0.3, 0.07, 0.03), "#ff9f3f", [0.13, 0.9, 0.27], [-0.25, 0, 0.12]),
          part(ico(0.37, 2), skin, [0, 1.36, 0.02], [0, 0, 0], [1, 0.95, 0.96]),
          ...[-1, 1].flatMap((k) => [
            part(ico(0.08), skin, [k * 0.36, 1.34, 0], [0, 0, 0], [0.6, 1, 0.9]),
            part(ico(0.066), "#2f2148", [k * 0.13, 1.4, 0.335], [0, 0, 0], [0.85, 1.25, 0.6]),
            part(ico(0.022), "#ffffff", [k * 0.13 + 0.02, 1.44, 0.375]),
            part(ico(0.06), "#f5988a", [k * 0.23, 1.28, 0.27], [0, 0, 0], [1, 0.65, 0.5]),
            part(tor(0.05, 0.013, 6, 8, PI), hair, [k * 0.13, 1.5, 0.33], [-0.3, 0, 0], [1.1, 0.5, 1]),
            part(ico(0.13, 1), hair, [k * 0.27, 1.5, 0.06], [0, 0, 0], [0.7, 1.05, 1.1]),
          ]),
          part(ico(0.036), "#e8a47e", [0, 1.32, 0.38]),
          part(tor(0.075, 0.017, 6, 10, PI), "#a3533f", [0, 1.265, 0.345], [0.2, 0, PI]),
          ...[-0.17, 0, 0.16].map((x, i) => part(ico(0.13, 1), hair, [x, 1.63 - Math.abs(x) * 0.25, 0.23], [0, 0, x * 2], [1, 0.6, 0.75 + i * 0.05])),
          part(ico(0.355, 1), hair, [0, 1.42, -0.06], [0, 0, 0], [1.02, 0.95, 0.95]),
          ...hat([
            part(turned([[0.2, 1.5, 0, -1], [0.46, 1.52, 0.3, -1], [0.5, 1.57, 1, 0.3], [0.46, 1.585, 0, 1], [0.3, 1.56, -0.4, 1], [0.29, 1.6, 1, 0.2], [0.27, 1.76, 1, 0.3], [0.2, 1.83, 0.6, 1], [0.08, 1.795, -0.3, 1], [0, 1.79, 0, 1]], 24), "#96602f"),
            part(cyl(0.3, 0.305, 0.08, 14), "#ffb547", [0, 1.63, 0]),
            part(cone(0.05, 0.34, 6), "#ff7f6b", [0.3, 1.78, -0.06], [-0.5, 0, -0.35]), // a feather
          ]),
        ])
      )
    );
    if (has("stairs")) {
      // A cape for the climber.
      this.cape = mesh([part(cyl(0.2, 0.46, 0.95, 8), "#c23a5a", [0, -0.46, 0], [0, 0, 0], [1, 1, 0.34]), part(cyl(0.47, 0.48, 0.07, 8), "#ffd35c", [0, -0.9, 0], [0, 0, 0], [1, 1, 0.34])]);
      this.cape.position.set(0, 1.08, -0.36);
      this.body.add(this.cape);
    }
    if (has("statues")) this.body.add(mesh(hat([part(tor(0.24, 0.045, 5, 14), "#ffd35c", [0, 1.84, 0], [PI / 2, 0, 0]), ...[0, 1, 2, 3, 4].map((i) => part(cone(0.06, 0.2, 4), "#ffd35c", [Math.cos(i * 1.257) * 0.24, 1.93, Math.sin(i * 1.257) * 0.24]))])));
    const leg = () => mesh(soft([part(cyl(0.11, 0.1, 0.36, 8), "#4a4470", [0, -0.16, 0]), part(cyl(0.12, 0.12, 0.12, 8), "#7d5238", [0, -0.28, 0]), part(ico(0.15, 1), "#7d5238", [0, -0.36, 0.06], [0, 0, 0], [0.85, 0.6, 1.3])]));
    const arm = () => mesh(soft([part(cyl(0.08, 0.105, 0.42, 8), coat, [0, -0.18, 0]), part(tor(0.1, 0.03, 8, 12), "#f4e3bd", [0, -0.36, 0], [PI / 2, 0, 0]), part(ico(0.1, 1), skin, [0, -0.44, 0])]));
    this.legs = [leg(), leg()];
    this.arms = [arm(), arm()];
    this.legs.forEach((l, i) => l.position.set(i ? 0.15 : -0.15, 0.44, 0));
    this.arms.forEach((a, i) => a.position.set(i ? 0.3 : -0.3, 0.98, 0));
    this.lantern = new THREE.Group();
    this.lantern.position.set(0, -0.5, 0.06);
    this.arms[1].add(this.lantern);
    this.body.add(...this.legs, ...this.arms);
    this.group.add(this.body);
    this.light = new THREE.PointLight("#ffc070", 9, 7, 1.7);
    this.light.position.set(0.4, 1.3, 0.5);
    this.group.add(this.light);
    this.setLantern(has("vault"));
  }
  setLantern(golden) {
    this.lantern.clear();
    const metal = golden ? "#ffc93c" : "#5a4a66";
    this.lantern.add(
      mesh([
        part(tor(0.08, 0.018, 4, 10), metal, [0, 0.02, 0]),
        part(cone(golden ? 0.17 : 0.14, 0.12, 6), metal, [0, -0.09, 0]),
        part(cyl(0.13, 0.15, 0.05, 6), metal, [0, -0.36, 0]),
        ...(golden ? [part(ico(0.05, 0), "#ff6f8f", [0, 0, 0]), part(tor(0.13, 0.02, 4, 8), "#fff0b0", [0, -0.25, 0], [PI / 2, 0, 0])] : []),
      ]),
      glowing([part(cyl(0.1, 0.12, 0.2, 6), golden ? "#fff0a0" : "#ffcf70", [0, -0.24, 0])])
    );
    const h = halo(golden ? "#ffe27a" : "#ffb860", golden ? 2.3 : 1.6, 0.6);
    h.position.y = -0.24;
    this.lantern.add(h);
  }
  tick(dt, t) {
    this.step(dt);
    if (this.moving) this.phase += dt * 11;
    const k = this.moving ? 1 : 0;
    this.sway = (this.sway || 0) + (k - (this.sway || 0)) * Math.min(1, dt * 10);
    const s = Math.sin(this.phase) * this.sway;
    this.legs[0].rotation.x = s * 0.8;
    this.legs[1].rotation.x = -s * 0.8;
    this.arms[0].rotation.x = -s * 0.7;
    this.arms[1].rotation.x = -0.9 + s * 0.15;
    this.lantern.rotation.x = 0.9 - s * 0.15;
    this.body.position.y = Math.abs(Math.cos(this.phase)) * 0.07 * this.sway + Math.sin(t * 2) * 0.008;
    if (this.cape) this.cape.rotation.x = 0.12 + this.sway * 0.45 + Math.sin(t * 3) * 0.04;
    this.light.intensity = 9 + Math.sin(t * 7) * 0.5;
  }
}

export class Hatchling extends Walker {
  constructor() {
    super(5.6);
    const c = "#8a6be0";
    const c2 = "#6f51c9";
    const be = "#ffd9a0";
    this.body = new THREE.Group();
    this.body.add(
      mesh(soft([
        part(ico(0.34, 2), c, [0, 0.4, 0], [0, 0, 0], [1, 1.02, 0.95]),
        part(ico(0.27, 2), be, [0, 0.36, 0.13], [0, 0, 0], [0.86, 0.95, 0.82]),
        part(ico(0.36, 2), c, [0, 0.92, 0.08], [0, 0, 0], [1.08, 0.92, 0.95]), // head
        part(ico(0.2, 2), "#a48aee", [0, 0.83, 0.35], [0, 0, 0], [1.1, 0.72, 0.8]), // snout
        part(ico(0.026, 1), "#3d2b73", [-0.07, 0.88, 0.5]),
        part(ico(0.026, 1), "#3d2b73", [0.07, 0.88, 0.5]),
        part(tor(0.085, 0.013, 6, 12, PI * 0.8), "#3d2b73", [0, 0.842, 0.507], [0.1, 0, PI * 1.1]), // smile
        part(cone(0.07, 0.24, 7), be, [-0.17, 1.27, 0], [-0.25, 0, 0.25]),
        part(cone(0.07, 0.24, 7), be, [0.17, 1.27, 0], [-0.25, 0, -0.25]),
        part(cone(0.08, 0.17, 7), "#ff9f5c", [0, 1.26, -0.12], [-0.5, 0, 0]),
        part(cone(0.08, 0.17, 7), "#ff9f5c", [0, 1.0, -0.3], [-1.2, 0, 0]),
        part(cone(0.08, 0.17, 7), "#ff9f5c", [0, 0.5, -0.36], [-1.4, 0, 0]),
        part(ico(0.13, 1), c2, [-0.17, 0.1, 0.08], [0, 0, 0], [1, 0.75, 1.3]),
        part(ico(0.13, 1), c2, [0.17, 0.1, 0.08], [0, 0, 0], [1, 0.75, 1.3]),
        part(ico(0.075, 1), c2, [-0.3, 0.46, 0.18]),
        part(ico(0.075, 1), c2, [0.3, 0.46, 0.18]),
        part(ico(0.05, 1), "#ff9db0", [-0.27, 0.84, 0.3]),
        part(ico(0.05, 1), "#ff9db0", [0.27, 0.84, 0.3]),
        // Stripes on the belly, freckles on the back.
        ...[0.24, 0.35, 0.46].map((y) => {
          const r = 0.232 * Math.sqrt(1 - ((y - 0.36) / 0.2565) ** 2);
          return part(tor(r, 0.01, 6, 12, PI * 0.8), "#e9b06c", [0, y, 0.13], [PI / 2, 0, 0.1 * PI], [1, 0.96, 1]);
        }),
        ...[[-0.2, 0.62, -0.22], [0.22, 0.55, -0.2], [0.13, 0.7, -0.26], [-0.2, 1.16, -0.1], [0.24, 1.12, -0.12]].map((q) => part(ico(0.055), "#a48aee", q)),
      ]))
    );
    this.tail = mesh(soft([part(cone(0.15, 0.6, 9), c, [0, 0, -0.26], [-PI / 2, 0, 0]), part(cone(0.13, 0.24, 8), "#ff9f5c", [0, 0, -0.6], [-PI / 2, 0, 0], [1, 1, 0.5])]));
    this.tail.position.set(0, 0.24, -0.22);
    const wing = (s) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0, s * 0.62, 0.34, -0.12, s * 0.42, -0.06, -0.1, 0, 0, 0, s * 0.42, -0.06, -0.1, s * 0.16, -0.2, -0.06], 3));
      const back = g.clone();
      back.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0, s * 0.42, -0.06, -0.1, s * 0.62, 0.34, -0.12, 0, 0, 0, s * 0.16, -0.2, -0.06, s * 0.42, -0.06, -0.1], 3));
      const m = mesh(soft([part(g, "#ffb36b"), part(back, "#ffb36b"), part(cyl(0.012, 0.03, 0.72, 7), c2, [s * 0.31, 0.17, -0.05], [-0.17, 0, -s * 1.07]), part(cyl(0.01, 0.022, 0.44, 7), c2, [s * 0.21, -0.03, -0.04], [-0.1, 0, -s * 1.72])]));
      m.position.set(s * 0.22, 0.6, -0.18);
      return m;
    };
    this.wings = [wing(-1), wing(1)];
    // Big eyes with a golden ring, looking a little up.
    const eye = (s) => [part(ico(0.135, 2), "#ffffff", [s * 0.17, 1.0, 0.31]), part(ico(0.098, 2), "#ffb545", [s * 0.163, 1.012, 0.372]), part(ico(0.074, 2), "#2c1f55", [s * 0.16, 1.015, 0.41]), part(ico(0.03, 1), "#ffffff", [s * 0.14 + 0.02, 1.055, 0.468]), part(ico(0.014, 1), "#ffffff", [s * 0.17 - 0.01, 0.985, 0.478])];
    const lid = (s) => part(tor(0.075, 0.02, 4, 8, PI), "#3d2b73", [s * 0.17, 1.0, 0.41], [0, 0, PI]);
    this.open = mesh([eye(-1), eye(1)], { cast: false });
    this.shut = mesh([lid(-1), lid(1)], { cast: false });
    this.shut.visible = false;
    this.body.add(this.tail, ...this.wings, this.open, this.shut);
    if (has("forge")) this.body.add(mesh([part(cone(0.24, 0.5, 8), "#ff8a5c", [0, 1.44, 0.02], [-0.12, 0, 0.12]), part(tor(0.23, 0.05, 5, 14), "#fff3d0", [0, 1.22, 0.04], [PI / 2, 0, 0]), part(ico(0.09, 1), "#fff3d0", [-0.04, 1.7, 0])]));
    if (has("crystals")) this.body.add(glowing([part(ico(0.1, 0), "#e2a8ff", [0, 0.6, 0.4])]), mesh([part(tor(0.27, 0.03, 4, 14), "#ffd35c", [0, 0.64, 0.1], [PI / 2 + 0.35, 0, 0])]));
    if (has("bridge")) {
      this.firefly = new THREE.Group();
      this.firefly.add(glowing([part(ico(0.07, 1), "#f4ff9a")]), halo("#d8f26b", 1.1, 0.8));
      this.group.add(this.firefly);
    }
    this.body.scale.setScalar(0.95);
    this.group.add(this.body);
    this.act = null;
    this.blink = 2;
  }
  // happy (jump and spin), tumble (falls over, gets up), point (bounces), yawn
  play(name) {
    this.act = { name, t: 0, len: { happy: 1.3, tumble: 1.5, point: 1.2, yawn: 1.6 }[name] };
  }
  tick(dt, t) {
    this.step(dt);
    const b = this.body;
    if (this.moving) this.phase += dt * 9;
    let y = this.moving ? Math.abs(Math.sin(this.phase)) * 0.22 : Math.sin(t * 2.4) * 0.015;
    let flap = this.moving ? Math.sin(t * 24) * 0.6 : Math.sin(t * 2.4) * 0.12;
    b.rotation.set(0, 0, this.moving ? Math.sin(this.phase) * 0.12 : 0);
    let shut = false;
    if (this.act) {
      const a = this.act;
      a.t += dt;
      const k = Math.min(1, a.t / a.len);
      if (a.name === "happy") {
        y += Math.abs(Math.sin(k * PI * 2)) * 0.8;
        b.rotation.y = k * PI * 2;
        flap = Math.sin(t * 30) * 0.8;
      } else if (a.name === "tumble") {
        const f = Math.sin(Math.min(1, k * 1.6) * PI * 0.5) - Math.max(0, (k - 0.7) / 0.3);
        b.rotation.x = f * 1.5;
        y += f * 0.12;
        shut = k > 0.15 && k < 0.7;
        flap = Math.sin(t * 34) * 0.7;
      } else if (a.name === "point") y += Math.abs(Math.sin(k * PI * 3)) * 0.35;
      else if (a.name === "yawn") {
        b.rotation.x = -Math.sin(k * PI) * 0.35;
        shut = k > 0.15 && k < 0.9;
      }
      if (k >= 1) this.act = null;
    }
    this.blink -= dt;
    if (this.blink < 0) this.blink = 2 + Math.random() * 3;
    if (this.blink < 0.12) shut = true;
    this.open.visible = !shut;
    this.shut.visible = shut;
    b.position.y = y;
    this.wings[0].rotation.z = -flap;
    this.wings[1].rotation.z = flap;
    this.firefly?.position.set(Math.cos(t * 1.3) * 0.7, 1.5 + Math.sin(t * 2.1) * 0.2, Math.sin(t * 1.3) * 0.7);
    this.tail.rotation.y = Math.sin(t * 3) * 0.35;
  }
}

// A round golden mouse that moves in once the vault is awake.
export class Mouse extends Walker {
  constructor(color = "#e8b45a") {
    super(1.8);
    this.group.add(
      mesh(soft([
        part(ico(0.3, 2), color, [0, 0.28, 0], [0, 0, 0], [0.9, 0.85, 1.2]),
        part(cyl(0.16, 0.16, 0.05, 10), color, [-0.18, 0.58, 0.12], [PI / 2, 0, 0]),
        part(cyl(0.16, 0.16, 0.05, 10), color, [0.18, 0.58, 0.12], [PI / 2, 0, 0]),
        part(cyl(0.1, 0.1, 0.06, 8), "#ffc2c8", [-0.18, 0.58, 0.13], [PI / 2, 0, 0]),
        part(cyl(0.1, 0.1, 0.06, 8), "#ffc2c8", [0.18, 0.58, 0.13], [PI / 2, 0, 0]),
        part(ico(0.04, 1), "#33264d", [-0.1, 0.36, 0.33]),
        part(ico(0.04, 1), "#33264d", [0.1, 0.36, 0.33]),
        part(ico(0.05, 1), "#ff8fa0", [0, 0.27, 0.38]),
        part(cyl(0.02, 0.03, 0.55, 5), "#ffc2c8", [0, 0.2, -0.55], [1.3, 0, 0]),
      ]))
    );
    this.wait = 1;
    this.group.scale.setScalar(1.5);
  }
  tick(dt, t, spots) {
    this.step(dt);
    this.group.position.y = this.moving ? Math.abs(Math.sin(t * 14)) * 0.08 : 0;
    if (!this.moving && (this.wait -= dt) < 0) {
      this.wait = 2 + Math.random() * 4;
      this.path = [spots[Math.floor(Math.random() * spots.length)]];
    }
  }
}

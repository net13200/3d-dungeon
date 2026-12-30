/* The long shadows on the land of the flight. Nothing there moves but the sails, so all
 * shadows are drawn once into one picture that covers the tile and repeats with it. */
import * as THREE from "three";
import { T, wrap } from "./land.js";
import { sun } from "../js/outdoors.js";

const N = 1024;
const K = N / T;
// things: { x, z, y, r, h, tip?, w?, d?, turn? }: round with radius r, or a box of w by d; h high, tip: more height that ends in a point.
export function shade(things, height) {
  const c = document.createElement("canvas");
  c.width = c.height = N;
  const g = c.getContext("2d", { willReadFrequently: true });
  g.fillStyle = "#fff";
  g.fillRect(0, 0, N, N);
  // Mountains: walk from each spot towards the sun and see if the land rises above the ray.
  const flat = Math.hypot(sun.x, sun.z);
  const [dx, dz, up] = [sun.x / flat, sun.z / flat, sun.y / flat];
  const M = 256;
  const low = g.createImageData(M, M);
  for (let k = 0; k < M; k++)
    for (let i = 0; i < M; i++) {
      const [x, z] = [((i + 0.5) / M - 0.5) * T, ((k + 0.5) / M - 0.5) * T];
      const y = height(x, z);
      let over = -1;
      for (let d = 1.5; d < 42; d *= 1.2) over = Math.max(over, (height(wrap(x + dx * d), wrap(z + dz * d)) - y - d * up) / (0.5 + d * 0.06));
      low.data.set([0, 0, 0, Math.max(0, Math.min(1, over)) * 255], (k * M + i) * 4);
    }
  const small = document.createElement("canvas");
  small.width = small.height = M;
  small.getContext("2d").putImageData(low, 0, 0);
  g.imageSmoothingQuality = "high";
  g.drawImage(small, 0, 0, N, N);

  g.fillStyle = "#000";
  g.strokeStyle = "#000";
  const far = 1 / up; // how far a shadow reaches for each unit of height
  const draw = (t) => {
    const at = (x, z) => [(x / T + 0.5) * N, (z / T + 0.5) * N];
    const shape = (l) => (g.beginPath(), l.forEach(([x, z], i) => g[i ? "lineTo" : "moveTo"](...at(x, z))), g.closePath(), g.fill());
    const go = (x, z, h) => [x - dx * h * far, z - dz * h * far];
    if (t.w) {
      const [s, q] = [Math.sin(t.turn || 0), Math.cos(t.turn || 0)];
      const foot = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [t.x + (a * t.w * q) / 2 + (b * t.d * s) / 2, t.z - (a * t.w * s) / 2 + (b * t.d * q) / 2]);
      for (let i = 0; i < 4; i++) shape([foot[i], foot[(i + 1) % 4], go(...foot[(i + 1) % 4], t.h), go(...foot[i], t.h)]);
      shape(foot.map((p) => go(...p, t.h)));
      if (t.tip) for (let i = 0; i < 4; i += 2) shape([go(...foot[i], t.h), go(...foot[i + 1], t.h), go(t.x + (t.w * q * 0.45) * (i ? 1 : -1), t.z - (t.w * s * 0.45) * (i ? 1 : -1), t.h + t.tip), go(t.x - (t.w * q * 0.45) * (i ? 1 : -1), t.z + (t.w * s * 0.45) * (i ? 1 : -1), t.h + t.tip)]);
      return;
    }
    const [a, b] = [-dz * t.r, dx * t.r];
    const ball = (x, z, r, long = r) => (g.beginPath(), g.ellipse(...at(x, z), long * K, r * K, Math.atan2(dz, dx), 0, 7), g.fill());
    if (t.crown) {
      // A tree: a thin trunk and a round or pointed crown in the air.
      const [ex, ez] = go(t.x, t.z, t.h);
      g.lineWidth = 0.42 * K;
      g.beginPath(), g.moveTo(...at(t.x, t.z)), g.lineTo(...at(...go(t.x, t.z, t.h * 0.6))), g.stroke();
      ball(t.x, t.z, t.r * 0.45);
      if (t.crown === "fir") {
        const [bx, bz] = go(t.x, t.z, t.h * 0.18);
        shape([[bx + a, bz + b], [bx - a, bz - b], [ex, ez]]);
      } else ball(...go(t.x, t.z, t.h * 0.66), t.r, t.r * 1.45);
      return;
    }
    ball(t.x, t.z, t.r * 1.08);
    const [ex, ez] = go(t.x, t.z, t.h);
    shape([[t.x + a, t.z + b], [t.x - a, t.z - b], [ex - a, ez - b], [ex + a, ez + b]]);
    if (t.tip) shape([[ex + a * 1.25, ez + b * 1.25], [ex - a * 1.25, ez - b * 1.25], go(t.x, t.z, t.h + t.tip)]);
    else ball(ex, ez, t.r);
  };
  for (const t of things) for (const i of [-T, 0, T]) for (const k of [-T, 0, T]) if (Math.abs(t.x + i) < T / 2 + 45 && Math.abs(t.z + k) < T / 2 + 45) draw({ ...t, x: t.x + i, z: t.z + k });

  // Soft edges: a small blur that wraps round the tile.
  const px = g.getImageData(0, 0, N, N).data;
  let a = new Float32Array(N * N);
  for (let i = 0; i < a.length; i++) a[i] = px[i * 4];
  for (const step of [1, N]) {
    const b = new Float32Array(N * N);
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        const i = y * N + x;
        const on = (k) => (step === 1 ? y * N + ((x + k + N) % N) : ((y + k + N) % N) * N + x);
        b[i] = (a[i] * 2 + a[on(1)] * 1.5 + a[on(-1)] * 1.5 + a[on(2)] * 0.5 + a[on(-2)] * 0.5) / 6;
      }
    a = b;
  }
  const t = new THREE.DataTexture(Uint8Array.from(a), N, N, THREE.RedFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

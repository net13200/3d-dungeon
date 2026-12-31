/* The open air of the flight, added to the material of surface.js: grass, earth, rock
 * and snow drawn per pixel, a lane with two ruts, foam along the banks, one low sun and
 * mist that takes its colour. Only materials made with outside() get it, so the rooms
 * stay as they are. All patterns fade out before their details are smaller than a pixel. */
import * as THREE from "three";

export const TILE = 170; // side of the land's tile (rooms/land.js): patterns repeat with it
const SUN = new THREE.Vector3(-0.82, 0.5, 0.2).normalize();
export const outdoors = {
  uSun: { value: SUN },
  uSunColor: { value: new THREE.Color("#ffd08a") },
  uShade: { value: null }, // shadows of all that stands on the land, drawn once
  uBridge: { value: new THREE.Vector2(0, 0) },
  uMirror: { value: new THREE.DataTexture(new Uint8Array([190, 220, 245, 255]), 1, 1) }, // js/mirror.js
  uMirrored: { value: 0 },
  uScreen: { value: new THREE.Vector2(1, 1) },
};
outdoors.uMirror.value.needsUpdate = true;
export const sun = SUN;

// What the air looks like in a direction, as it is on the screen: blue above, pale below, gold round the sun.
export const AIR = `
uniform vec3 uSun;
vec3 haze(vec2 d) {
  float s = dot(normalize(d), normalize(uSun.xz)) * 0.5 + 0.5;
  return mix(mix(vec3(0.71, 0.86, 0.97), vec3(0.93, 0.93, 0.92), smoothstep(0.35, 0.8, s)), vec3(1.0, 0.87, 0.64), pow(s, 7.0) * 0.9);
}`;

export const HEAD = `
float roadX(float z) { return sin(z * 0.08) * 5.0 * smoothstep(-10.0, 16.0, z); } // as in rooms/land.js
uniform vec3 uSunColor;
uniform sampler2D uShade;
uniform vec2 uBridge, uScreen;
uniform sampler2D uMirror;
uniform float uMirrored;
float gFoam;
float gShade;
vec3 gDent; // how the pattern leans the surface, in the world
vec2 lean2(vec4 t) { return t.ba - 0.502; }
${AIR}
float dot1(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
// One round spot in every square of a grid: x how far inside it (0 … 1), y, z its own random numbers.
vec3 spots(vec2 p, float size, float px) {
  vec2 id = floor(p);
  float a = dot1(id), b = dot1(id + 17.3);
  float r = size * (0.55 + 0.45 * b);
  float d = length(fract(p) - 0.5 - (vec2(a, b) - 0.5) * (0.96 - 2.0 * size));
  return vec3(1.0 - smoothstep(r - px, r + px, d), a, b);
}`;

// Kinds: 9 land (its fraction says how bare it is), 10 roof tiles, 11 leaves and crops, 7 water (its fraction: how deep).
export const COLOR = `
gShade = 1.0;
gFoam = 0.0;
gDent = vec3(0.0);
{
  vec2 g = vSpot.xz / ${TILE}.0;
  vec3 c = diffuseColor.rgb;
  if (gKind == 9.0) {
    vec4 A = texture2D(uNoise, g * 3.0), B = texture2D(uNoise, g * 11.0 + 0.3);
    float n1 = A.r - 0.5, n2 = B.r - 0.5, n3 = 0.0, n4 = 0.0;
    vec2 tilt = vec2(0.0);
    #ifndef LITE
    vec4 C = texture2D(uNoise, g * 41.0 + 0.6), D = texture2D(uNoise, g * vec2(83.0, 59.0));
    n3 = C.g - 0.5;
    n4 = D.g - 0.5;
    tilt = lean2(C) * 1.9 + lean2(D) * 1.4 + lean2(B) * 0.7;
    #endif
    float px = length(fwidth(vSpot.xz)), near = 1.0 - smoothstep(0.05, 0.22, px);
    float y = vSpot.y, bare = (vKind - 9.0) * 2.5;
    // Grass: dry on the open patches, deep green in the hollows.
    float dry = smoothstep(0.02, 0.2, n1 + n2 * 0.7);
    c = mix(c, vec3(0.50, 0.47, 0.12), dry * 0.6);
    c *= 1.0 - 0.42 * smoothstep(0.02, 0.22, -n1 - n2 * 0.6);
    c *= 1.0 + n2 * 0.5 + n3 * 0.7 + n4 * 0.5;
    #ifndef LITE
    vec3 f = spots(vSpot.xz * 1.25, 0.16, px * 1.25);
    float bloom = f.x * step(0.62, f.y) * smoothstep(0.03, 0.12, n2 - n1 * 0.5) * near * (1.0 - smoothstep(0.2, 0.4, bare));
    c = mix(c, f.z < 0.45 ? vec3(0.95, 0.93, 0.85) : f.z < 0.8 ? vec3(0.95, 0.68, 0.10) : vec3(0.88, 0.36, 0.50), bloom);
    #endif
    // Sand at the banks, dark where the water wets it.
    float sand = smoothstep(0.78, 0.5, y + n2 * 0.9 + n3 * 0.35);
    c = mix(c, vec3(0.74, 0.55, 0.29) * (1.0 + n3 * 0.6 + n2 * 0.4) * mix(0.55, 1.0, smoothstep(0.05, 0.28, y + n3 * 0.15)), sand);
    // The lane: two ruts, a grassy middle, pebbles, edges that crumble into the grass.
    float side = vSpot.x - roadX(vSpot.z), lean = roadX(vSpot.z + 0.5) - roadX(vSpot.z - 0.5);
    float al = abs(side) / sqrt(1.0 + lean * lean);
    if (al < 5.0 && vSpot.z > -18.0) {
      float there = smoothstep(-17.0, -15.0, vSpot.z) * (1.0 - smoothstep(74.0, 82.0, vSpot.z + n2 * 8.0));
      float e = al - 1.62 + n2 * 1.3 + n3 * 0.5;
      float lane = (1.0 - smoothstep(-0.1 - px, 0.1 + px, e)) * there;
      float worn = (1.0 - smoothstep(-0.2, 1.9, e + n1)) * there;
      float rx = al - 0.8 + n2 * 0.35, rut = exp(-rx * rx * 16.0);
      float mid = smoothstep(0.42, 0.12, al + n2 * 0.7) * smoothstep(-0.2, 0.0, n3 + n1 + 0.1);
      vec3 earth = mix(vec3(0.62, 0.42, 0.21), vec3(0.33, 0.18, 0.08), rut * 0.85) * (1.0 + n2 * 0.7 + n3 * 1.0);
      float peb = 0.0;
      #ifndef LITE
      vec3 s = spots(vec2(side, vSpot.z) * 2.3, 0.27, px * 2.3);
      peb = s.x * step(0.6, s.y) * (1.0 - rut * 0.9) * near;
      earth = mix(earth, mix(vec3(0.42, 0.36, 0.30), vec3(0.74, 0.65, 0.52), s.z) * (1.0 + n3), peb);
      #endif
      earth = mix(earth, vec3(0.30, 0.36, 0.08) * (1.0 + n3 * 1.4), mid * 0.85);
      c = mix(c, vec3(0.47, 0.35, 0.15) * (1.0 + n3 * 1.1 + n2 * 0.5), worn * 0.62);
      c = mix(c, earth, lane);
      tilt = mix(tilt, tilt * 0.6 + vec2(sign(side) * rx * rut * 2.2, 0.0), lane);
    }
    // Rock where the mountains are bare, snow on what lies flat near the top.
    if (bare > 0.02) {
      vec3 a = abs(vSide);
      vec2 w = a.x > a.z ? vSpot.zy : vSpot.xy;
      vec4 R = texture2D(uNoise, w * vec2(0.05, 0.08)), S = texture2D(uNoise, w * vec2(0.16, 0.2));
      float layer = sin(vSpot.y * 2.6 + R.r * 9.0) * 0.5 + 0.5;
      vec3 stone = mix(vec3(0.24, 0.20, 0.36), vec3(0.50, 0.44, 0.58), R.r * 0.7 + S.g * 0.5) * (0.72 + 0.3 * layer + S.g * 0.35);
      float rock = smoothstep(0.34, 0.6, bare + n2 * 0.6 + n3 * 0.3 + (0.75 - vSide.y) * 0.5);
      c = mix(c, stone, rock);
      float snow = smoothstep(-0.25, 0.25, (vSpot.y - 12.2) * 0.35 + n2 * 2.2 + (vSide.y - 0.62) * 3.2 + (S.g - 0.5) * 1.2);
      c = mix(c, vec3(0.90, 0.93, 1.0) * (0.94 + S.g * 0.1), snow);
      vec2 q = (lean2(R) * 1.1 + lean2(S) * 0.9) * (1.0 - snow * 0.7);
      tilt *= 1.0 - rock;
      gDent = rock * (a.x > a.z ? vec3(0.0, q.y, q.x) : vec3(q.x, q.y, 0.0));
    }
    diffuseColor.rgb = max(c, vec3(0.0));
    gDent += vec3(tilt.x, 0.0, tilt.y);
    // Shadows of what stands here, and those of clouds that drift over the land.
    float sky = texture2D(uNoise, g * 2.0 + uTime * vec2(0.0022, 0.0012)).r;
    gShade = texture2D(uShade, g + 0.5).r * mix(0.55, 1.0, smoothstep(0.36, 0.48, sky));
  } else if (gKind == 7.0) {
    float deep = (vKind - 7.0) * 4.5 - 0.5;
    vec4 W1 = texture2D(uNoise, g * 9.0 + uTime * vec2(0.012, 0.004)), W2 = texture2D(uNoise, g * 14.0 - uTime * vec2(0.006, 0.011));
    float w1 = W1.g, w2 = W2.g;
    float w3 = texture2D(uNoise, g * 31.0 + uTime * vec2(0.02, 0.01)).g;
    float px = length(fwidth(vSpot.xz));
    vec2 q = lean2(W1) + lean2(W2);
    gDent = vec3(q.x, 0.0, q.y) * 0.3 * (1.0 - smoothstep(0.1, 0.5, px));
    c = mix(vec3(0.16, 0.50, 0.50), vec3(0.03, 0.20, 0.46), smoothstep(0.05, 1.15, deep + (w1 - 0.5) * 0.5));
    // Foam: a thick line at the bank, and a thin one that comes and goes further out.
    float bank = 1.0 - smoothstep(0.06, 0.2, deep - (w3 - 0.5) * 0.5 - (w2 - 0.5) * 0.3);
    float out2 = deep - 0.42 - 0.1 * sin(uTime * 0.7 + w1 * 9.0) - (w3 - 0.5) * 0.3;
    float line = (1.0 - smoothstep(0.02, 0.09 + px * 0.1, abs(out2))) * smoothstep(0.42, 0.62, w2) * 0.6;
    vec2 at = vSpot.xz - uBridge;
    float pier = (1.0 - smoothstep(0.05, 0.45, abs(abs(at.x) - 2.05) + (w3 - 0.5) * 1.1)) * (1.0 - smoothstep(2.2, 3.4, abs(at.y)));
    float foam = clamp(bank + line + pier * 0.45, 0.0, 1.0);
    c = mix(c, vec3(0.86, 0.95, 0.97), foam * (0.7 + 0.3 * w3));
    gFoam = foam;
    diffuseColor.rgb = c;
    gShade = mix(0.6, 1.0, texture2D(uShade, g + 0.5).r);
  }
  #ifndef LITE
  else if (gKind == 11.0) {
    vec3 a = abs(vSide);
    vec2 uv = a.y > a.x && a.y > a.z ? vSpot.xz : (a.x > a.z ? vSpot.zy : vSpot.xy);
    vec4 L1 = texture2D(uNoise, uv * 0.12), L2 = texture2D(uNoise, uv * 0.045 + 0.4);
    vec2 q = lean2(L1) * 1.3 + lean2(L2) * 1.0;
    if (vKind > 11.2) {
      // Straw: long thin stalks that run down the slope, in bundles.
      vec2 along = normalize(vec2(-vSide.z, vSide.x) + 0.0001);
      vec2 way = vec2(dot(vSpot.xz, along), vSpot.y);
      vec4 T1 = texture2D(uNoise, way * vec2(0.42, 0.045)), T2 = texture2D(uNoise, way * vec2(0.13, 0.07) + 0.2);
      diffuseColor.rgb *= 0.42 + 0.72 * T1.g + 0.4 * T2.g;
      q = vec2(lean2(T1).x * 1.2, 0.0);
    } else {
      // Leaves: light and dark ones side by side, as far as they can be told apart.
      vec4 L0 = texture2D(uNoise, uv * 0.42 + 0.7);
      diffuseColor.rgb *= (0.5 + 0.6 * L1.g + 0.44 * L2.g) * (0.36 + 1.28 * L0.g);
      q += lean2(L0) * 0.9;
    }
    gDent = a.y > a.x && a.y > a.z ? vec3(q.x, 0.0, q.y) : a.x > a.z ? vec3(0.0, q.y, q.x) : vec3(q.x, q.y, 0.0);
  } else if (gKind == 10.0) {
    float many = vKind > 10.2 ? 5.2 : 3.6;
    float px = fwidth(vSpot.y) * many, fade = 1.0 - smoothstep(0.25, 0.7, px);
    float row = fract(vSpot.y * many), id = floor(vSpot.y * many);
    float l = texture2D(uNoise, vec2(vSpot.x + vSpot.z, id * 3.7) * 0.11).g;
    if (vKind > 10.2) {
      // On a house every tile is seen: each lies over the gap between two below it.
      vec2 along = normalize(vec2(-vSide.z, vSide.x));
      float u = dot(vSpot.xz, along) * 3.4 + 0.5 * mod(id, 2.0), w = fwidth(dot(vSpot.xz, along)) * 3.4;
      float seen = 1.0 - smoothstep(0.2, 0.6, w), gap = abs(fract(u) - 0.5);
      l = mix(l, dot1(vec2(floor(u), id)), 0.7 * seen);
      diffuseColor.rgb *= 1.0 - 0.45 * seen * smoothstep(0.42 - w, 0.47, gap);
    }
    diffuseColor.rgb *= mix(1.0, (0.62 + 0.5 * smoothstep(0.0, 0.35, row)) * (0.68 + 0.64 * l), fade);
    gDent = vec3(0.0, (0.5 - row) * 0.3 * fade, 0.0); // each row leans over the next
  } else if (gKind == 0.0) {
    vec3 a = abs(vSide);
    vec2 uv = a.y > a.x && a.y > a.z ? vSpot.xz : (a.x > a.z ? vSpot.zy : vSpot.xy);
    diffuseColor.rgb *= 0.8 + 0.4 * texture2D(uNoise, uv * 0.09).g;
  }
  #endif
}
`;
export const ROUGH = `
if (gKind == 7.0) roughnessFactor = 0.34;
else if (gKind == 9.0) roughnessFactor = 0.95;
else if (gKind > 9.5) roughnessFactor = 0.85;
`;
export const LIGHT = `
{
  reflectedLight.directDiffuse *= gShade;
  reflectedLight.directSpecular *= gKind == 7.0 ? gShade * 0.4 : gShade; // the lake shines, but does not dazzle
  if (gKind == 7.0) reflectedLight.indirectSpecular *= 0.15; // the mirror does it better
  reflectedLight.indirectDiffuse *= mix(0.82, 1.0, gShade);
  vec3 n = inverseTransformDirection(normal, viewMatrix), V = normalize(cameraPosition - vPlace);
  float back = max(0.0, 0.35 - dot(V, uSun)), edge = pow(1.0 - max(0.0, dot(n, V)), 3.0);
  // A bright edge on what stands against the sun; leaves let some of its light through.
  if (gKind != 9.0 && gKind != 7.0) reflectedLight.directDiffuse += uSunColor * (diffuseColor.rgb * 0.75 + 0.25) * edge * back * max(0.0, dot(n, uSun) + 0.45) * 1.5;
  if (gKind == 11.0) reflectedLight.directDiffuse += diffuseColor.rgb * uSunColor * max(0.0, 0.4 - dot(n, uSun)) * back * 0.35;
}
`;
export const NORMAL = `
#ifndef LITE
{
  vec3 n = inverseTransformDirection(normal, viewMatrix);
  n = normalize(n - (gDent - dot(gDent, n) * n));
  normal = normalize((viewMatrix * vec4(n, 0.0)).xyz);
}
#endif
`;
// In place of three's own fog. Colours here are as they appear on the screen.
export const FOG = `
{
  vec3 ray = vPlace - cameraPosition;
  float far = length(ray.xz);
  vec3 mist = haze(ray.xz);
  if (gKind == 7.0) {
    // What stands on the bank and the sky above, broken by the ripples; more of it the flatter he looks.
    vec2 at = gl_FragCoord.xy / uScreen;
    at = vec2(at.x, 1.0 - at.y) + gDent.xz * vec2(0.16, 0.42) * min(1.0, 26.0 / length(ray));
    vec3 seen = mix(mix(mist, vec3(0.45, 0.70, 0.95), 0.6), texture2D(uMirror, clamp(at, 0.002, 0.998)).rgb, uMirrored);
    float flatly = 1.0 - abs(ray.y) / length(ray);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, seen, (0.2 + 0.62 * smoothstep(0.2, 0.95, flatly)) * (1.0 - gFoam * 0.85));
  }
  float k = 1.0 - exp(-pow(far * 0.0078, 2.6));
  #ifndef LITE
  // Low mist lies on the water and in the valleys.
  float drift = texture2D(uNoise, vPlace.xz * ${(4 / TILE).toFixed(6)} + uTime * vec2(0.0016, 0.0007)).r;
  float low = exp(-max(vPlace.y, 0.0) * 0.55) * smoothstep(34.0, 90.0, far) * smoothstep(0.38, 0.62, drift);
  k = max(k, low * 0.62);
  #endif
  k = max(k, smoothstep(98.0, 140.0, far));
  gl_FragColor.rgb = mix(gl_FragColor.rgb, mist, k);
}
`;

// ---------- The sky: a ball round the camera ----------
let skin = null; // kept for the next flight, like the clouds' picture below
export function skyDome(noise) {
  const m = (skin ??= new THREE.ShaderMaterial({
    uniforms: { uSun: outdoors.uSun, uNoise: noise },
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
    vertexShader: "varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position.z = 0.0; }",
    // The land ends some 12 degrees below the true horizon, so the sky begins there and the sun hangs just above it.
    fragmentShader: `varying vec3 vDir; uniform sampler2D uNoise; ${AIR}
      void main() {
        vec3 d = normalize(vDir);
        float h = d.y + 0.2;
        vec3 c = mix(haze(d.xz), vec3(0.33, 0.62, 0.92), smoothstep(0.0, 0.3, h));
        vec2 u = vec2(atan(d.x, d.z) * 0.95493, d.y * 3.2);
        float n = texture2D(uNoise, u * vec2(1.0, 1.0)).r * 0.65 + texture2D(uNoise, u * vec2(3.0, 2.6) + 0.2).r * 0.35;
        c = mix(c, haze(d.xz) * 0.35 + 0.65, smoothstep(0.5, 0.68, n) * 0.75 * smoothstep(0.02, 0.1, h));
        vec3 low = normalize(vec3(uSun.x, -0.075 * length(uSun.xz), uSun.z));
        float s = max(0.0, dot(d, low));
        c += vec3(1.0, 0.78, 0.45) * (pow(s, 50.0) * 0.16 + pow(s, 420.0) * 0.22);
        c = mix(c, vec3(1.0, 0.995, 0.95), smoothstep(0.9993, 0.99945, s));
        gl_FragColor = vec4(min(c, 1.0), 1.0);
      }`,
  }));
  const ball = new THREE.Mesh(new THREE.SphereGeometry(20, 24, 16), m);
  ball.renderOrder = -10;
  ball.frustumCulled = false;
  ball.onBeforeRender = (_, __, camera) => {
    ball.position.copy(camera.position);
    ball.updateMatrixWorld();
    ball.modelViewMatrix.multiplyMatrices(camera.matrixWorldInverse, ball.matrixWorld);
  };
  return ball;
}

// ---------- Clouds: painted cards that always face the camera, lit from the sun's side ----------
function puffs(n = 128) {
  // Four clouds in one picture, each a heap of soft balls with a ragged edge.
  let s = 11;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const cells = 24;
  const v = Float32Array.from({ length: cells * cells }, rnd);
  const grid = (x, y) => {
    const [i, j] = [Math.floor(x), Math.floor(y)];
    const f = (k) => k * k * (3 - 2 * k);
    const at = (a, b) => v[(b % cells) * cells + (a % cells)];
    const [p, q] = [f(x - i), f(y - j)];
    return (at(i, j) * (1 - p) + at(i + 1, j) * p) * (1 - q) + (at(i, j + 1) * (1 - p) + at(i + 1, j + 1) * p) * q;
  };
  const d = new Uint8Array(4 * n * n * 4);
  for (let k = 0; k < 4; k++) {
    const balls = Array.from({ length: 9 }, (_, i) => {
      const x = (i / 8 - 0.5) * 1.25 + (rnd() - 0.5) * 0.14;
      const r = 0.16 + 0.2 * (1 - Math.abs(x) * 1.45) * (0.6 + rnd() * 0.7);
      return [x, -0.32 + r * (0.75 + rnd() * 0.65), Math.max(0.1, r)];
    });
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const [u, w] = [(x + 0.5) / n * 2 - 1, (y + 0.5) / n * 2 - 1];
        const rag = (grid(x / 13 + k * 5, y / 13) - 0.5) * 0.55 + (grid(x / 6, y / 6 + k * 3) - 0.5) * 0.3 + (grid(x / 2.7 + k, y / 2.7) - 0.5) * 0.16;
        let a = 0;
        for (const [bx, by, r] of balls) a = Math.max(a, 1 - Math.hypot(u - bx, (w - by) * 1.15) / (r * 1.55));
        a += rag * 0.8 * Math.min(1, a * 4 + 0.3);
        a *= Math.min(1, (w + 0.62 + rag * 0.3) * 4); // a flatter foot
        a *= Math.min(1, (1 - Math.max(Math.abs(u), Math.abs(w))) * 7);
        const at = ((k >> 1) * n + y) * 2 * n + (k & 1) * n + x;
        d[at * 4] = Math.max(0, Math.min(1, a * 1.5)) * 255;
        d[at * 4 + 3] = 255;
      }
  }
  const t = new THREE.DataTexture(d, 2 * n, 2 * n);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}
let fluff = null;
export function cloudCards(n) {
  const m = (fluff ??= new THREE.ShaderMaterial({
    uniforms: { uSun: outdoors.uSun, map: { value: puffs() } },
    transparent: true,
    depthWrite: false,
    vertexShader: `varying vec2 vUv; varying vec2 vTo; varying float vFar; varying vec3 vRay; uniform vec3 uSun;
      void main() {
        vec4 at = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        float size = length(instanceMatrix[0].xyz), id = float(gl_InstanceID);
        vec4 v = viewMatrix * at;
        v.xy += position.xy * vec2(size * (mod(id, 3.0) < 1.0 ? -1.0 : 1.0), size * 0.62);
        vec2 cell = vec2(mod(id, 2.0), mod(floor(id * 0.5), 2.0));
        vUv = (cell + position.xy * 0.5 + 0.5) * 0.5;
        vTo = normalize((viewMatrix * vec4(uSun, 0.0)).xy + vec2(0.0, 0.5)) * vec2(mod(id, 3.0) < 1.0 ? -1.0 : 1.0, 1.0);
        vRay = at.xyz - cameraPosition;
        vFar = length(vRay);
        gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: `varying vec2 vUv; varying vec2 vTo; varying float vFar; varying vec3 vRay; uniform sampler2D map; ${AIR}
      void main() {
        float a = texture2D(map, vUv).r;
        float seen = smoothstep(30.0, 48.0, vFar) * (1.0 - smoothstep(100.0, 138.0, vFar));
        float o = smoothstep(0.05, 0.75, a) * seen * 0.94;
        if (o < 0.01) discard;
        float b = texture2D(map, vUv + vTo * 0.03).r, d = texture2D(map, vUv + vTo * 0.075).r;
        float lit = clamp(1.12 - b * 0.45 - d * 0.5 + a * 0.12, 0.0, 1.0);
        float s = pow(max(0.0, dot(normalize(vRay.xz), normalize(uSun.xz))), 4.0);
        vec3 c = mix(vec3(0.66, 0.74, 0.90), vec3(1.0, 0.98, 0.94), lit);
        c = mix(c, vec3(1.0, 0.90, 0.68), s * lit * (1.0 - a) * 0.9);
        gl_FragColor = vec4(mix(c, haze(vRay.xz), smoothstep(60.0, 138.0, vFar) * 0.7), o);
      }`,
  }));
  const g = new THREE.PlaneGeometry(2, 2);
  const mesh = new THREE.InstancedMesh(g, m, n);
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  return mesh;
}

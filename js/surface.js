/* How things look when light falls on them: one physically based material for the
 * whole game, with a small addition to its shader. Every vertex carries a kind, so
 * stone, metal, wood, skin and crystal can share a single draw call. All textures
 * are computed here; nothing is downloaded. */
import * as THREE from "three";
import * as open from "./outdoors.js";
import * as floors from "./floors.js";
import * as hide from "./hide.js";

export const KIND = { clay: 0, metal: 1, wood: 2, stone: 3, soft: 4, gem: 5, glaze: 6, water: 7, paint: 8, land: 9, tiles: 10, leaf: 11 };
export const LAMPS = 6;

// Tileable noise: r coarse clouds, g fine grain, b and a how g slopes in x and y (0.5 is flat).
function noiseTexture(n = 256) {
  let s = 7;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const layer = (cells) => {
    const v = Float32Array.from({ length: cells * cells }, rnd);
    const at = (x, y) => v[(y % cells) * cells + (x % cells)];
    return (px, py) => {
      const x = (px / n) * cells;
      const y = (py / n) * cells;
      const [i, j] = [Math.floor(x), Math.floor(y)];
      const f = (k) => k * k * (3 - 2 * k);
      const [u, w] = [f(x - i), f(y - j)];
      return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - w) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * w;
    };
  };
  const mix = (list) => (x, y) => list.reduce((a, [l, k]) => a + l(x, y) * k, 0);
  const coarse = mix([[layer(4), 0.45], [layer(8), 0.3], [layer(16), 0.25]]);
  const fine = mix([[layer(16), 0.4], [layer(32), 0.35], [layer(64), 0.25]]);
  const d = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const i = (y * n + x) * 4;
      d[i] = coarse(x, y) * 255;
      d[i + 1] = fine(x, y) * 255;
    }
  const g = (x, y) => d[(((y + n) % n) * n + ((x + n) % n)) * 4 + 1];
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const i = (y * n + x) * 4;
      d[i + 2] = Math.max(0, Math.min(255, 128 + (g(x + 1, y) - g(x - 1, y)) * 1.6));
      d[i + 3] = Math.max(0, Math.min(255, 128 + (g(x, y + 1) - g(x, y - 1)) * 1.6));
    }
  const t = new THREE.DataTexture(d, n, n);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

// The room that gold and crystal reflect: a warm window, a cool one, a dark floor.
export function reflections(renderer) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 128;
  const g = c.getContext("2d");
  const sky = g.createLinearGradient(0, 0, 0, 128);
  sky.addColorStop(0, "#b9a8ee");
  sky.addColorStop(0.48, "#8a78c4");
  sky.addColorStop(0.56, "#5b4a80");
  sky.addColorStop(1, "#4a3558");
  g.fillStyle = sky;
  g.fillRect(0, 0, 256, 128);
  for (const [x, y, r, color] of [[70, 30, 30, "#fff3d6"], [190, 38, 22, "#cfe4ff"], [128, 14, 26, "#ffffff"], [20, 66, 12, "#ffb868"], [236, 70, 12, "#ffb868"]]) {
    const b = g.createRadialGradient(x, y, 0, x, y, r);
    b.addColorStop(0, color);
    b.addColorStop(0.45, color);
    b.addColorStop(1, color + "00");
    g.fillStyle = b;
    g.fillRect(0, 0, 256, 128);
  }
  const t = new THREE.CanvasTexture(c);
  t.mapping = THREE.EquirectangularReflectionMapping;
  t.colorSpace = THREE.SRGBColorSpace;
  const p = new THREE.PMREMGenerator(renderer);
  const env = p.fromEquirectangular(t).texture;
  t.dispose();
  p.dispose();
  return env;
}

const shared = {
  uNoise: { value: noiseTexture() },
  uTime: { value: 0 },
  uLamps: { value: Array.from({ length: LAMPS }, () => new THREE.Vector4(0, -99, 0, 0)) },
  uLampColor: { value: new THREE.Color("#ff9d4a") },
  uFire: { value: 1 },
  uMoon: { value: new THREE.Vector4(0, 0, 0, 0) }, // a window: x, y, z and how bright
  uMoonColor: { value: new THREE.Color("#7fb0ff") },
  uCalm: { value: new THREE.Vector4(0, 0, 99, 99) }, // where he plays: x, z and how far it goes both ways
};
export const clock = (t) => (shared.uTime.value = t);
// list: [{ x, y, z, power }], at most six. They light what is near them, without shadows.
export function setLamps(list, fire = 1) {
  shared.uFire.value = fire;
  shared.uLamps.value.forEach((v, i) => {
    const l = list[i];
    if (l) v.set(l.x, l.y, l.z, l.power ?? 1);
    else v.set(0, -99, 0, 0);
  });
}

// The window that lights edges from behind, and the bright place in the middle of a room.
export function setMoon(moon = [0, 0, 0, 0], calm = [0, 0, 99, 99]) {
  shared.uMoon.value.fromArray(moon);
  shared.uCalm.value.fromArray(calm);
}

const VERTEX_HEAD = `
attribute float kind;
varying float vKind;
varying vec3 vSpot;
varying vec3 vSide;
varying vec3 vPlace;
${hide.VERTEX_HEAD}
`;
const VERTEX = `
#include <begin_vertex>
vKind = kind;
vSpot = position;
vSide = normal;
${hide.VERTEX}
`;
// Where a point really is, after its bones have moved it.
const PLACE = `
#include <skinning_vertex>
vec4 place = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
place = instanceMatrix * place;
#endif
vPlace = (modelMatrix * place).xyz;
`;
const HEAD = `
varying float vKind;
varying vec3 vSpot;
varying vec3 vSide;
varying vec3 vPlace;
uniform sampler2D uNoise;
uniform float uTime;
uniform vec4 uLamps[${LAMPS}];
uniform vec3 uLampColor, uMoonColor;
uniform vec4 uMoon, uCalm;
uniform float uFire;
float gKind;
float gBump;
${hide.HEAD}
#ifdef OUTSIDE
${open.HEAD}
#else
${floors.HEAD}
#endif
`;
const COLOR = `
#include <color_fragment>
#ifdef FIXED_KIND
gKind = float(FIXED_KIND);
#else
gKind = floor(vKind + 0.5);
#endif
gBump = 0.0;
#ifndef LITE
#ifdef OUTSIDE
if (gKind < 6.5 && gKind != 0.0 && gKind != 4.0)
#else
if (gKind < 8.5)
#endif
{
  vec3 a = abs(vSide);
  vec2 uv = a.y > a.x && a.y > a.z ? vSpot.xz : (a.x > a.z ? vSpot.zy : vSpot.xy);
  bool wood = gKind == 2.0;
  if (wood && vKind > 2.2 && a.y < max(a.x, a.z)) uv = uv.yx; // planks that lie: the grain runs along them
  vec2 fine = wood ? uv * vec2(1.6, 0.16) : uv * 0.21;
  vec4 big = texture2D(uNoise, uv * 0.045);
  vec4 grain = texture2D(uNoise, fine);
  if (gKind == 3.0) {
    diffuseColor.rgb *= 0.62 + 0.5 * big.r + 0.36 * grain.g;
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.08, 0.98, 0.9), big.g);
    gBump = grain.g * 0.075 + big.r * 0.03;
  } else if (wood) {
    diffuseColor.rgb *= 0.66 + 0.68 * grain.g;
    gBump = grain.g * 0.02;
  } else if (gKind == 0.0) {
    diffuseColor.rgb *= 0.93 + 0.14 * grain.g;
  } else if (gKind == 6.0) {
    gBump = grain.g * 0.006;
  } else if (gKind == 7.0) {
    vec2 w = vPlace.xz * 0.055;
    gBump = (texture2D(uNoise, w + uTime * vec2(0.011, 0.006)).g + texture2D(uNoise, w * 1.4 - uTime * vec2(0.007, 0.012)).g) * 0.35;
  }
}
#endif
${hide.COLOR}
#ifdef OUTSIDE
${open.COLOR}
#else
${floors.COLOR}
#endif
`;
const ROUGH = `
#include <metalnessmap_fragment>
if (gKind == 1.0) { roughnessFactor = 0.32; metalnessFactor = 0.62; }
else if (gKind == 2.0) roughnessFactor = 0.68;
else if (gKind == 3.0) roughnessFactor = 0.82;
else if (gKind == 4.0) roughnessFactor = 0.52;
else if (gKind == 5.0) roughnessFactor = 0.14;
else if (gKind == 6.0) roughnessFactor = 0.72;
else if (gKind == 7.0) roughnessFactor = 0.1;
else if (gKind == 8.0) roughnessFactor = 0.45;
${hide.ROUGH}
#ifdef OUTSIDE
${open.ROUGH}
#else
${floors.ROUGH}
#endif
`;
const NORMAL = `
#include <normal_fragment_maps>
#ifndef LITE
{
  vec3 px = dFdx(-vViewPosition);
  vec3 py = dFdy(-vViewPosition);
  vec3 r1 = cross(py, normal);
  vec3 r2 = cross(normal, px);
  float det = dot(px, r1) * faceDirection;
  vec3 slope = sign(det) * ((dFdx(gBump) + gLift.x) * r1 + (dFdy(gBump) + gLift.y) * r2);
  normal = normalize(abs(det) * normal - slope);
}
#endif
#ifdef OUTSIDE
${open.NORMAL}
#else
${floors.NORMAL}
#endif
`;
const LIGHT = `
#include <aomap_fragment>
{
  vec3 up = inverseTransformDirection(normal, viewMatrix);
  vec3 through = vec3(0.0); // light from behind
#ifndef OUTSIDE
  // Torches: warm pools of light on whatever is near.
  // Paint keeps its colour: a yellow door must never look orange.
  // It and the stones with letters have the same light in every room.
  vec3 lamp = gKind == 8.0 ? vec3(0.45 / uFire) : gKind == 6.0 ? uLampColor / uFire : uLampColor;
  vec3 warm = vec3(0.0);
  for (int i = 0; i < ${LAMPS}; i++) {
    vec3 d = uLamps[i].xyz - vPlace;
    float q = dot(d, d);
    float face = max(0.0, (dot(up, normalize(d)) + 0.3) / 1.3);
    through += lamp * uLamps[i].w * max(0.0, -dot(up, normalize(d))) * 0.8 / (1.0 + q * 0.45);
    warm += lamp * uLamps[i].w * face / (1.0 + q * 0.45) * (1.0 - smoothstep(30.0, 90.0, q));
  }
  reflectedLight.directDiffuse += diffuseColor.rgb * warm;
  if (uMoon.w > 0.0 && gKind != 8.0 && gKind != 6.0) {
    // The corners are darker than the place where he plays.
    float out1 = length((vPlace.xz - uCalm.xy) / uCalm.zw);
    float dusk = 1.0 - 0.5 * smoothstep(0.75, 1.7, out1);
    reflectedLight.indirectDiffuse *= dusk;
    reflectedLight.directDiffuse *= dusk;
    // The window: cool light on the edges that turn towards it, and a little on what lies below.
    vec3 w = uMoon.xyz - vPlace;
    float q = dot(w, w);
    w /= sqrt(q);
    float edge = pow(1.0 - max(0.0, dot(normal, normalize(vViewPosition))), 2.2);
    float near = uMoon.w / (1.0 + q * 0.012), to = dot(up, w);
    reflectedLight.directDiffuse += uMoonColor * (diffuseColor.rgb * 0.7 + 0.14) * edge * (gKind == 3.0 ? 0.35 : 1.0) * smoothstep(-0.1, 0.7, to) * near * 4.2;
    #ifndef LITE
    through += uMoonColor * max(0.0, -to) * near * 1.2;
    reflectedLight.directDiffuse += uMoonColor * diffuseColor.rgb * max(0.0, to) * near * 0.6;
    #endif
  }
#endif
#ifdef OUTSIDE
  // Low sun behind a wing, or in the eyes of whoever looks at it.
  through = uSunColor * (max(0.0, 0.15 - dot(up, uSun)) * 1.2 + 0.45 * pow(max(0.0, dot(normalize(vPlace - cameraPosition), normalize(uSun * vec3(1.0, 0.0, 1.0)))), 3.0));
#endif
${hide.GLOW}
  // Little light from the room reaches the foot of a wall or a leg.
  float foot = (1.0 - smoothstep(0.0, 1.3, vPlace.y)) * (1.0 - clamp(up.y, 0.0, 1.0)) * step(-0.4, vPlace.y);
  reflectedLight.indirectDiffuse *= 1.0 - 0.5 * foot;
  float rim = pow(1.0 - max(0.0, dot(normal, normalize(vViewPosition))), 3.0);
  if (gKind == 4.0) totalEmissiveRadiance += (diffuseColor.rgb * 0.5 + vec3(0.12, 0.09, 0.2)) * rim * (uMoon.w > 0.0 ? 0.4 : 0.75);
  else if (gKind == 8.0) totalEmissiveRadiance += diffuseColor.rgb * 0.2;
  else if (gKind == 5.0) totalEmissiveRadiance += diffuseColor.rgb * (0.28 + rim * 0.9);
}
#ifdef OUTSIDE
${open.LIGHT}
#endif
`;
const FOG = `
#ifdef OUTSIDE
${open.FOG}
#else
#include <fog_fragment>
#endif
`;

const all = new Set();
let lite = false;
// opts as for MeshStandardMaterial; kind: when the geometry does not say it itself
export function lit(opts = {}, kind = null) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0, ...opts });
  m.defines = { ...m.defines };
  if (kind !== null) m.defines.FIXED_KIND = kind;
  if (lite) m.defines.LITE = "";
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared, open.outdoors);
    const swap = (k, at, code) => (s[k] = s[k].replace(`#include <${at}>`, code));
    s.vertexShader = VERTEX_HEAD + s.vertexShader;
    swap("vertexShader", "begin_vertex", VERTEX);
    swap("vertexShader", "skinning_vertex", PLACE);
    s.fragmentShader = s.fragmentShader.replace("void main() {", HEAD + "\nvoid main() {");
    swap("fragmentShader", "color_fragment", COLOR);
    swap("fragmentShader", "metalnessmap_fragment", ROUGH);
    swap("fragmentShader", "normal_fragment_maps", NORMAL);
    swap("fragmentShader", "aomap_fragment", LIGHT);
    swap("fragmentShader", "fog_fragment", FOG);
  };
  m.customProgramCacheKey = () => "castle";
  all.add(m);
  m.addEventListener("dispose", () => all.delete(m));
  return m;
}
// The same material in the open air (js/outdoors.js). Made once for each, then kept.
const twins = new Map();
export function outside(m) {
  if (!all.has(m)) return m;
  if (!twins.has(m)) {
    const t = lit();
    const { onBeforeCompile, customProgramCacheKey } = t;
    t.copy(m);
    Object.assign(t, { onBeforeCompile, customProgramCacheKey, defines: { ...m.defines, OUTSIDE: "" } });
    twins.set(m, t);
    m.addEventListener("dispose", () => (twins.delete(m), t.dispose()));
  }
  return twins.get(m);
}
export const grain = shared.uNoise;
// Slow devices: no grain and no reflections.
export function setLite(on) {
  if (on === lite) return;
  lite = on;
  for (const m of all) {
    if (on) m.defines.LITE = "";
    else delete m.defines.LITE;
    m.needsUpdate = true;
  }
}

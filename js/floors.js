/* The floors of the six rooms, drawn per pixel by the material of surface.js, so a whole
 * floor is one flat sheet. A corner's kind says which floor it is (FLOOR), and its fraction
 * (0 … 0.4) how much may happen there: nothing much in the middle, where he reads and
 * plays, and all of it along the walls. Lines fade before they are thinner than a pixel. */
export const FLOOR = { vault: 9, stairs: 10, crystals: 11, forge: 12, bridge: 13, statues: 14, garden: 15 };

export const HEAD = `
vec3 gDent; // how the pattern leans the floor
float gRough, gMetal;
float rnd(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
/* Stones of one size in rows. shift: how far every other row moves along.
 * at: where in its stone, id: which stone. Returns how much of a joint of this width is here. */
float laid(vec2 p, vec2 size, float shift, float wide, vec2 px, out vec2 at, out vec2 id) {
  vec2 q = p / size;
  q.x += shift * mod(floor(q.y), 2.0);
  id = floor(q);
  at = (fract(q) - 0.5) * size;
  vec2 d = size * 0.5 - abs(at);
  vec2 j = clamp((wide * 0.5 - d) / px + 0.5, 0.0, 1.0) * min(vec2(1.0), wide / px);
  return max(j.x, j.y);
}
// A thin line where v passes 0.5, so wide on the floor but never thinner than a pixel.
float thread(float v, float wide, vec2 px) {
  float far = abs(v - 0.5) / max(length(vec2(dFdx(v), dFdy(v))), 0.0005), w = wide / max(px.x, px.y);
  return clamp(w * 0.5 - far + 0.5, 0.0, 1.0) * min(1.0, w);
}
// The worn rim of a stone falls away towards the joint.
vec2 rim(vec2 at, vec2 size, float wide) { return sign(at) * smoothstep(size * 0.5 - wide, size * 0.5, abs(at)); }
`;

export const COLOR = `
gDent = vec3(0.0);
gRough = 0.8;
gMetal = 0.0;
if (gKind > 8.5) {
  vec2 p = vSpot.xz, px = max(fwidth(p), vec2(0.0005)), at, id;
  float much = clamp((vKind - gKind) * 2.5, 0.0, 1.0), fine = 1.0 - smoothstep(0.03, 0.12, max(px.x, px.y));
  vec3 c = diffuseColor.rgb;
  vec2 lean = vec2(0.0);
  vec4 A = vec4(0.5), B = vec4(0.5);
  #ifndef LITE
  A = texture2D(uNoise, p * 0.043);
  B = texture2D(uNoise, p * 0.21);
  #endif
  if (gKind == 9.0) {
    // The Vault: large polished slabs with thin joints of gold.
    float j = laid(p, vec2(2.7), 0.0, 0.055, px, at, id);
    float h = rnd(id);
    c *= 0.86 + 0.28 * h;
    lean = rim(at, vec2(2.7), 0.07) * 0.3;
    #ifndef LITE
    // Every slab is cut from another place of the same marble.
    mat2 way = h > 0.5 ? mat2(0.09, 0.05, -0.022, 0.04) : mat2(0.09, -0.05, 0.022, 0.04);
    float v = textureGrad(uNoise, way * at + vec2(h, h * 7.3), way * dFdx(p), way * dFdy(p)).r;
    c *= 0.80 + 0.26 * v + 0.14 * B.r;
    float w = v + (B.r - 0.5) * 0.14 + (B.g - 0.5) * 0.03;
    float vein = (0.45 * (1.0 - smoothstep(0.0, 0.03, abs(w - 0.5))) * fine + 0.6 * thread(w, 0.045, px)) * smoothstep(0.34, 0.6, A.r + (h - 0.5) * 0.2);
    c = mix(c, vec3(0.42, 0.33, 0.50), min(vein, 1.0) * (0.2 + 0.35 * much));
    #endif
    c = mix(c, vec3(0.50, 0.29, 0.07), j * (0.6 + 0.4 * much)); // dull where the coins are counted
    gRough = mix(0.34 + 0.16 * A.r, 0.42, j);
    gMetal = j * 0.45;
  } else if (gKind == 10.0) {
    // The Stairs: pale smooth slabs, some with a fine crack.
    vec2 size = vec2(2.5, 1.7);
    float j = laid(p, size, 0.5, 0.06, px, at, id);
    float h = rnd(id + 3.0);
    c *= 0.93 + 0.12 * h;
    lean = rim(at, size, 0.06) * 0.35;
    #ifndef LITE
    c *= 0.93 + 0.14 * A.r;
    vec2 u = at * 0.06 + vec2(h, h * 5.1);
    vec4 V = textureGrad(uNoise, u, dFdx(p) * 0.06, dFdy(p) * 0.06);
    float v = V.r + (B.g - 0.5) * 0.05;
    float line = thread(v, 0.035, px) * smoothstep(0.44, 0.56, A.r + 0.12 * much); // it runs out somewhere
    c *= 1.0 - line * step(0.4, h) * (0.16 + 0.34 * much);
    lean += (B.ba - 0.502) * 0.25 * (0.3 + much);
    #endif
    c *= 1.0 - 0.4 * j;
    gRough = 0.5;
  } else if (gKind == 11.0) {
    // The Root Crystals: the rock of the cave itself, trodden smooth in the middle.
    vec4 R = texture2D(uNoise, p * 0.09 + 0.37);
    float hill = A.r * 0.6 + R.r * 0.4;
    c *= mix(0.92, 0.62, much) + mix(0.18, 0.75, much) * hill;
    #ifndef LITE
    c *= 0.86 + 0.28 * B.g;
    float split = thread(R.r + (B.r - 0.5) * 0.10 + (B.g - 0.5) * 0.04 + 0.03, 0.06, px);
    c *= 1.0 - split * (0.05 + 0.35 * much);
    // Grains of crystal in the rock.
    vec2 q = p * 3.1;
    float s = rnd(floor(q)), g = 1.0 - smoothstep(0.07, 0.11 + px.x * 3.1, length(fract(q) - 0.5));
    c = mix(c, s > 0.965 ? vec3(0.62, 0.36, 0.80) : vec3(0.36, 0.52, 0.80), step(0.93, s) * g * much * fine);
    lean = (A.ba - 0.502) * 0.7 * much + (R.ba - 0.502) * (0.4 + 1.1 * much) + (B.ba - 0.502) * (0.35 + 0.7 * much);
    #endif
    gRough = 0.78;
  } else if (gKind == 12.0) {
    // The Forge: bricks, blackened by soot towards the walls.
    vec2 size = vec2(1.05, 0.5);
    float j = laid(p, size, 0.5, 0.05, px, at, id);
    float h = rnd(id), k = rnd(id + 19.7);
    vec3 brick = c * mix(vec3(0.86, 0.90, 0.98), vec3(1.10, 1.00, 0.90), h) * (0.88 + 0.2 * k);
    brick *= 1.0 - step(0.86, k) * (0.12 + 0.3 * much);
    lean = rim(at, size, 0.07) * 0.4;
    c = mix(brick, c * 0.45, j * (0.55 + 0.45 * much));
    #ifndef LITE
    c *= 0.84 + 0.32 * B.g;
    c *= 1.0 - much * 0.6 * smoothstep(0.35, 0.62, A.r + (B.r - 0.5) * 0.4);
    lean += (B.ba - 0.502) * (0.3 + 0.6 * much);
    #endif
    gRough = 0.85;
  } else if (gKind == 13.0) {
    // The Bridge: round cobbles with moss between them, wet at the edge of the canyon.
    vec2 size = vec2(0.92, 0.78), q = p;
    q += (B.r - 0.5) * 0.12;
    laid(q, size, 0.5, 0.05, px, at, id);
    float h = rnd(id), r = 0.2 + 0.08 * h;
    vec2 b = abs(at) - size * (0.455 + 0.02 * h) + r;
    float d = length(max(b, 0.0)) + min(max(b.x, b.y), 0.0) - r; // below 0 on the stone
    float w = max(px.x, px.y), gap = smoothstep(-0.5 * w, 0.5 * w + 0.03, d) * min(1.0, 0.16 / w);
    c *= 0.84 + 0.3 * h;
    lean = sign(at) * smoothstep(vec2(0.0), size * 0.5, abs(at)) * smoothstep(-0.22, 0.0, d) * 0.55;
    float moss = smoothstep(0.56, 0.40, A.r - 0.10 * much + (B.g - 0.5) * 0.3) * smoothstep(-0.22 - 0.2 * much, 0.0, d) * (0.35 + 0.65 * much);
    vec3 green = vec3(0.085, 0.14, 0.05) * (0.6 + 0.8 * B.g);
    c = mix(c, c * 0.34, gap);
    c = mix(c, green * dot(c, vec3(3.6)), clamp(moss + gap * 0.5, 0.0, 1.0) * 0.75);
    #ifndef LITE
    c *= 0.86 + 0.28 * B.g;
    lean += (B.ba - 0.502) * 0.6;
    #endif
    gRough = 0.8;
  } else if (gKind == 15.0) {
    // The castle garden: grass in tufts, dry here and deep there, and a path that many feet have worn.
    #ifndef LITE
    vec4 T = texture2D(uNoise, p * vec2(0.62, 0.41));
    c *= (0.52 + 0.5 * A.r + 0.5 * B.g) * mix(1.0, 0.55 + 0.9 * T.g, fine);
    c = mix(c, c * vec3(1.9, 1.25, 0.75), smoothstep(0.52, 0.72, A.r + (B.r - 0.5) * 0.3) * 0.6);
    lean = (B.ba - 0.502) * 0.7 + (T.ba - 0.502) * 0.8 * fine;
    #endif
    float along = (p.y - 12.3) * 0.34667, off = abs(p.x - 0.1 - sin(along) * 2.4);
    float worn = (1.0 - smoothstep(1.3, 3.1, off + (A.r - 0.5) * 1.6 + (B.g - 0.5) * 0.9)) * smoothstep(10.4, 11.6, p.y);
    vec3 earth = dot(c, vec3(0.3, 0.6, 0.1)) * vec3(2.3, 1.55, 1.15);
    c = mix(c, earth, worn * 0.8);
    gRough = 0.95;
  } else {
    // The Statue Hall: worn marble, broad slabs between narrow bands: nothing like a chessboard.
    float z = mod(p.y, 2.9), band = step(2.35, z);
    vec2 size = mix(vec2(3.3, 2.35), vec2(4.4, 0.55), band);
    float row = floor(p.y / 2.9), x = p.x + row * 1.13 + band * 0.9;
    id = vec2(floor(x / size.x), row * 2.0 + band);
    at = vec2((fract(x / size.x) - 0.5) * size.x, z - mix(1.175, 2.625, band));
    vec2 d = size * 0.5 - abs(at), e = clamp((0.018 - d) / px + 0.5, 0.0, 1.0) * min(vec2(1.0), 0.036 / px);
    float j = max(e.x, e.y), h = rnd(id + 7.0);
    c *= mix(vec3(1.0), vec3(0.80, 0.78, 0.86), band) * (0.95 + 0.08 * h);
    lean = rim(at, size, 0.08) * 0.3;
    #ifndef LITE
    vec2 u = at * 0.055 + vec2(h, h * 3.7);
    float v = textureGrad(uNoise, u, dFdx(p) * 0.055, dFdy(p) * 0.055).r + (B.r - 0.5) * 0.16;
    c *= 1.0 - (1.0 - smoothstep(0.0, 0.07, abs(v - 0.5))) * (0.07 + 0.2 * much) * fine;
    c *= 0.93 + 0.14 * A.r;
    lean += (B.ba - 0.502) * 0.35 * much;
    #endif
    c *= 1.0 - 0.5 * j;
    gRough = 0.40 + 0.25 * A.r + 0.15 * much;
  }
  diffuseColor.rgb = c;
  gDent = vec3(lean.x, 0.0, lean.y);
}
`;
export const ROUGH = `
if (gKind > 8.5) { roughnessFactor = gRough; metalnessFactor = gMetal; }
`;
export const NORMAL = `
if (gKind > 8.5) normal = normalize((viewMatrix * vec4(normalize(vec3(0.0, 1.0, 0.0) + gDent), 0.0)).xyz);
`;

/* What the sculpted characters are covered with: scales, wing skin, horn, cloth and
 * leather, drawn per pixel by the material of surface.js. The sculptors in tools/models
 * say which point is which (SCALES ... in clay.py); faces, bellies and eyes stay smooth.
 * Every pattern fades away before it is as fine as a pixel, so nothing glitters. */

/* Scales lie in rows round the spine and get smaller where the body does. For every point:
 * how far along (x) and round (y) it is, counted in scales. info.spine: from the nose to the
 * tip of the tail, [y, z, radius of the body]; info.round: how many scales go round it. */
export function lay(g, { spine, round, wrist }) {
  const n = spine.length;
  const rows = [0];
  const cell = spine.map(([, , r]) => (r * 2 * Math.PI) / round);
  for (let i = 1; i < n; i++) rows.push(rows[i - 1] + Math.hypot(spine[i][0] - spine[i - 1][0], spine[i][1] - spine[i - 1][1]) / ((cell[i] + cell[i - 1]) / 2));
  const p = g.attributes.position;
  const { kind, normal } = g.attributes;
  const big = Math.max(...spine.map((s) => s[2]));
  const out = new Float32Array(p.count * 2);
  for (let k = 0; k < p.count; k++) {
    const [x, y, z] = [p.getX(k), p.getY(k), p.getZ(k)];
    let [sum, row, up, along, ty, tz, off] = [1e-9, 0, 0, 0, 0, 0, 0];
    for (let i = 0; i + 1 < n; i++) {
      const [ay, az, ar] = spine[i];
      const [dy, dz] = [spine[i + 1][0] - ay, spine[i + 1][1] - az];
      const l = Math.hypot(dy, dz);
      const free = ((y - ay) * dy + (z - az) * dz) / (l * l);
      const t = Math.max(0, Math.min(1, free));
      const far = Math.hypot(x, y - ay - dy * t, z - az - dz * t) / (ar + (spine[i + 1][2] - ar) * t);
      const w = Math.exp(-far * far * 7);
      sum += w;
      row += w * (rows[i] + (rows[i + 1] - rows[i]) * t);
      up += (w * ((y - ay - dy * t) * -dz + (z - az - dz * t) * dy)) / l;
      along += w;
      ty += (w * dy) / l;
      tz += (w * dz) / l;
      off += w * far;
    }
    const part = Math.round((kind.getX(k) % 1) * 20);
    if (part > 1) {
      // Wings: the way round the wrist and the way from it. Horns: a flat measure. Both as large as the body.
      const [wx, wy] = [Math.abs(x) - wrist[0], y + z - wrist[1] - wrist[2]];
      out[k * 2] = part === 2 ? Math.atan2(wx, -wy) : (x + z) / big;
      out[k * 2 + 1] = (part === 2 ? Math.hypot(wx, wy) : y) / big;
      continue;
    }
    out[k * 2] = row / sum;
    out[k * 2 + 1] = (Math.atan2(x, up / along) / (2 * Math.PI)) * round;
    // Where the skin turns to face along the spine, or stands far from it, scales would be drawn out: smooth there, and underneath.
    const face = Math.abs(normal.getY(k) * ty + normal.getZ(k) * tz) / Math.hypot(ty, tz);
    if (part === 1 && (face > 0.46 || off / sum > 1.32 || Math.abs(out[k * 2 + 1]) > round * 0.29)) kind.setX(k, 4);
  }
  return out;
}

// The attribute is called uv, as three always knows that one; whatever has no scales simply lacks it.
export const VERTEX_HEAD = `
varying vec4 vHide; // scales, wing, horn, cloth
varying vec3 vScale; // along, round, and how much leather
`;
export const VERTEX = `
{
  float part = floor(kind) == 4.0 ? floor(fract(kind) * 20.0 + 0.5) : 0.0;
  vHide = vec4(part == 1.0, part == 2.0, part == 3.0, part == 4.0);
  vScale = vec3(uv, float(part == 5.0));
}
`;
export const HEAD = `
varying vec4 vHide;
varying vec3 vScale;
float gVein;
vec2 gLift; // how the scales lift the skin, from this pixel to the next
`;
export const COLOR = `
gVein = 0.0;
gLift = vec2(0.0);
#ifndef LITE
if (gKind == 4.0 && dot(vHide, vec4(1.0)) + vScale.z > 0.01) {
  vec3 c = diffuseColor.rgb, a = abs(vSide);
  vec2 uv = a.y > a.x && a.y > a.z ? vSpot.xz : (a.x > a.z ? vSpot.zy : vSpot.xy);
  if (vHide.x > 0.01) {
    // Rows of round scales, each lying over the one behind it.
    vec2 q = vScale.xy, w = fwidth(q);
    float seen = smoothstep(0.5, 1.0, vHide.x) * (1.0 - smoothstep(0.16, 0.42, max(w.x, w.y)));
    float side = abs(fract(q.y + 0.5 * mod(floor(q.x), 2.0)) - 0.5) * 2.0, down = fract(q.x);
    float tip = 0.92 - 0.52 * side * side, next = 0.92 - 0.52 * (1.0 - side) * (1.0 - side);
    float soft1 = w.x * 1.5 + 0.07, f = down - tip;
    float over = smoothstep(soft1, -soft1, f); // 1 on the scale, 0 on the one below it
    float high = mix((down - 1.0) / next, down / tip, over);
    float dark = (1.0 - over) * (1.0 - smoothstep(0.0, 0.45, f));
    c *= mix(1.0, (0.90 + 0.17 * high) * (1.0 - 0.32 * dark), seen);
    // The slope of all this, worked out and not measured between pixels, so it has no jagged dots.
    float turn = sign(fract(q.y + 0.5 * mod(floor(q.x), 2.0)) - 0.5);
    float edge = min(3.5, 3.0 * over * (1.0 - over) / soft1) * (1.0 - (down - 1.0) / next);
    vec2 lean = vec2(mix(1.0 / next, 1.0 / tip, over) - edge, -edge * 2.08 * side * turn);
    float size = seen * 0.085 * length(fwidth(vSpot)) / max(length(w), 0.01);
    gLift = size * vec2(dot(lean, dFdx(q)), dot(lean, dFdy(q)));
  } else if (vHide.y > 0.01) {
    // Thin skin: veins that branch, and a little unevenness between them.
    vec2 p = vScale.xy;
    vec4 m = texture2D(uNoise, vec2(p.x * 0.35, p.y * 0.35));
    // They leave the wrist, part, and bend a little on their way to the edge.
    float a = p.x + (m.r - 0.5) * 0.13 * p.y;
    float big = abs(fract(a * 3.2) - 0.5), small = abs(fract(a * 6.4 + (m.g - 0.5) * 0.5 + 0.25) - 0.5);
    float w1 = fwidth(a * 3.2), w2 = fwidth(a * 6.4);
    float v1 = (1.0 - smoothstep(0.012, 0.03 + w1, 0.5 - big)) * min(1.0, 0.05 / w1), v2 = (1.0 - smoothstep(0.01, 0.03 + w2, 0.5 - small)) * min(1.0, 0.05 / w2);
    gVein = vHide.y * max(v1, v2 * 0.7 * smoothstep(0.7, 1.3, p.y)) * smoothstep(0.1, 0.5, p.y);
    c *= mix(vec3(1.0), vec3(0.92, 0.74, 0.68), gVein * 0.8) * (0.93 + 0.14 * m.g);
  } else if (vHide.z > 0.01) {
    // Horn: scratched along its length, with a chip here and there.
    vec2 p = vScale.xy;
    float n = texture2D(uNoise, p * vec2(2.2, 0.7)).g, chip = smoothstep(0.62, 0.70, texture2D(uNoise, p * 0.8 + 0.3).g);
    c *= mix(1.0, (0.82 + 0.34 * n) * (1.0 - 0.25 * chip), vHide.z);
  } else {
    float dirt = texture2D(uNoise, uv * 1.3).g;
    if (vHide.w > 0.01) {
      // Cloth: threads over and under each other.
      vec2 q = uv * 46.0, w = fwidth(q);
      float seen = 1.0 - smoothstep(0.2, 0.55, max(w.x, w.y));
      vec2 t = abs(fract(q) - 0.5) * 2.0;
      float up = mod(floor(q.x) + floor(q.y), 2.0), knot = 1.0 - mix(t.x * t.x, t.y * t.y, up);
      c *= mix(1.0, 0.86 + 0.19 * knot + 0.05 * up, seen) * (0.92 + 0.16 * dirt);
      gBump = knot * 0.0022 * seen;
    } else {
      // Leather and felt: rubbed pale where it was worn, dark in between.
      float grain = texture2D(uNoise, uv * 2.1).g, rub = smoothstep(0.55, 0.68, texture2D(uNoise, uv * vec2(0.9, 2.3) + 0.4).g);
      c *= 0.84 + 0.30 * grain;
      c = mix(c, c * 1.35 + 0.035, rub * 0.4);
      gBump = grain * 0.006;
    }
    // He has walked a long way: dried mud on the boots and on the hem of the cape.
    float mud = smoothstep(0.02, -0.05, vSpot.y - mix(0.15, 0.38, step(0.01, vHide.w)) + (dirt - 0.5) * 0.28);
    c = mix(c, vec3(0.20, 0.13, 0.075) * (0.7 + 0.6 * dirt), mud * 0.5);
  }
  diffuseColor.rgb = c;
}
#endif
`;
export const ROUGH = `
#ifndef LITE
if (gKind == 4.0) roughnessFactor += dot(vHide, vec4(0.1, 0.02, -0.14, 0.36)) + vScale.z * 0.16;
#endif
`;
// back: how much light falls on the other side. Only wings let it through.
export const GLOW = `
#ifndef LITE
if (gKind == 4.0 && vHide.y > 0.01) through *= vHide.y * (1.0 - 0.55 * gVein);
else
#endif
through = vec3(0.0);
reflectedLight.directDiffuse += through * diffuseColor.rgb * vec3(1.0, 0.62, 0.34);
`;

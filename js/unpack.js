/* Reads the files of models/. Every number is stored as the step from the one before it,
 * and all low bytes come before all high bytes: like that they travel at less than half
 * the size. The names end in .txt because GitHub Pages only compresses text. */
export function unpack(buffer) {
  const n = new DataView(buffer).getUint32(0, true);
  const info = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, n)));
  const bytes = new Uint8Array(buffer);
  let at = 4 + n;
  const take = (Type, count, parts) => {
    const a = new Type(count * parts);
    const wide = a.BYTES_PER_ELEMENT === 2;
    for (let k = 0; k < parts; k++) {
      let v = 0;
      for (let i = 0; i < count; i++) {
        v += wide ? bytes[at + i] | (bytes[at + count + i] << 8) : bytes[at + i];
        a[i * parts + k] = v; // the array itself keeps only the bits it has room for
      }
      at += wide ? count * 2 : count;
    }
    return a;
  };
  const p = info.points;
  return { info, position: take(Uint16Array, p, 3), index: take(Uint16Array, info.corners / 3, 3), normal: take(Int8Array, p, 3), colour: take(Uint8Array, p, 3), kind: take(Uint8Array, p, 1), bone: take(Uint8Array, p, 4), weight: take(Uint8Array, p, 4), end: at };
}

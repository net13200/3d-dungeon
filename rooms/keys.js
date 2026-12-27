// A table of letter stones, right to left like the alphabet. Used by the forge and the bridge.
import { tile, face } from "../js/kit.js";
import { v3, FACING } from "./room.js";

export const KEY = { bg: "#f1e9ff", ink: "#3a2e5c", edge: "#b7a6dd" };
export class Keys {
  /* room: the view; labels: what is on the stones; at: () → { x, z } of the middle
   * of the first row; tap(i) */
  constructor(room, labels, { cols = 6, at, tap, drag = false, onto = null, colors = KEY }) {
    Object.assign(this, { room, labels, cols, at, colors });
    this.tiles = labels.map((s) => {
      const t = room.add(tile(1.46, 1.5, 0.4, face(s, colors)));
      t.rotation.x = FACING;
      return t;
    });
    this.tiles.forEach((t, i) => {
      t.position.copy(this.spot(i));
      room.target({ id: "key" + i, size: [1.55, 0.8, 1.75], at: () => this.spot(i), off: () => t.off, tap: () => tap(i), drag: drag ? () => t : null, onto });
    });
  }
  spot(i) {
    const { cols, labels } = this;
    const row = Math.floor(i / cols);
    const last = labels.length - row * cols < cols ? labels.length - row * cols : cols;
    const { x, z } = this.at();
    return v3(x + ((last - 1) / 2 - (i % cols)) * 1.56, 0.45, z + row * 1.8);
  }
  layout() {
    this.tiles.forEach((t, i) => t.position.copy(this.spot(i)));
  }
  paint(i, colors) {
    this.tiles[i].redraw(face(this.labels[i], { ...this.colors, ...colors }));
  }
  drop() {
    this.tiles.forEach((t) => t.drop());
    this.room.untarget((t) => /^key/.test(t.id));
  }
}

/* Gets the whole game before it starts, all files at once, and shows how far it is.
 * On later visits everything comes from the device and the bar never appears.
 * window.castle: a promise that is kept when the first view stands behind the splash. */
(() => {
  "use strict";
  // file, its size, and about how much of it travels (written by tools/sizes.mjs)
  const FILES = [
    // <files>
    ["fonts/baloo2-sugigames.woff2", 1772, 1772],
    ["fonts/noto-sans-hebrew-hebrew.woff2", 12264, 12264],
    ["fonts/noto-sans-hebrew-latin.woff2", 20192, 20192],
    ["js/actors.js", 15296, 4810],
    ["js/app.js", 11120, 3999],
    ["js/audio.js", 8899, 3354],
    ["js/build.js", 27262, 9249],
    ["js/config.js", 957, 567],
    ["js/dragon.js", 3861, 1595],
    ["js/engine.js", 13477, 5079],
    ["js/floors.js", 8652, 3203],
    ["js/grow.js", 23445, 7905],
    ["js/hide.js", 7690, 3181],
    ["js/hints.js", 855, 463],
    ["js/kit.js", 28377, 9638],
    ["js/match.js", 2147, 993],
    ["js/mirror.js", 2882, 1223],
    ["js/models.js", 3799, 1672],
    ["js/noise.js", 1223, 624],
    ["js/numbers.js", 3594, 1585],
    ["js/outdoors.js", 18740, 6787],
    ["js/path.js", 2947, 1176],
    ["js/phrases.js", 25964, 6686],
    ["js/pieces.js", 3802, 1686],
    ["js/rng.js", 548, 326],
    ["js/session.js", 4876, 1837],
    ["js/speech.js", 1020, 686],
    ["js/store.js", 4878, 1999],
    ["js/surface.js", 12692, 4787],
    ["js/things.js", 8401, 2942],
    ["js/ui.js", 16759, 6382],
    ["js/unpack.js", 1237, 637],
    ["js/voice.js", 3698, 1683],
    ["models/baby.bin.txt", 78712, 32441],
    ["models/cat.bin.txt", 85342, 31361],
    ["models/crocodile.bin.txt", 98928, 43603],
    ["models/dragon.bin.txt", 370589, 155209],
    ["models/explorer.bin.txt", 303429, 137444],
    ["models/frog.bin.txt", 70282, 27189],
    ["models/guardian.bin.txt", 131050, 70789],
    ["models/mouse.bin.txt", 107458, 50417],
    ["models/nitzotz.bin.txt", 286383, 109717],
    ["models/rabbit.bin.txt", 82342, 32368],
    ["puzzles/bridge.js", 3216, 1323],
    ["puzzles/chess/engine.js", 34569, 9408],
    ["puzzles/chess/puzzles.js", 103529, 27666],
    ["puzzles/chesstext.js", 9914, 2861],
    ["puzzles/crystals.js", 10197, 3702],
    ["puzzles/families.js", 3176, 1400],
    ["puzzles/forge.js", 4516, 1846],
    ["puzzles/index.js", 540, 276],
    ["puzzles/sign.js", 4916, 1947],
    ["puzzles/spells.js", 4200, 2047],
    ["puzzles/stairs.js", 6962, 2707],
    ["puzzles/statues.js", 6161, 2485],
    ["puzzles/vault.js", 12348, 4393],
    ["puzzles/words.js", 9928, 3474],
    ["rooms/bridge.js", 10492, 3845],
    ["rooms/crystals.js", 20589, 6336],
    ["rooms/door.js", 7831, 3042],
    ["rooms/flight.js", 11155, 4230],
    ["rooms/forge.js", 13781, 4829],
    ["rooms/growth.js", 6502, 2606],
    ["rooms/hall.js", 8349, 3459],
    ["rooms/hub.js", 16885, 6024],
    ["rooms/keys.js", 2070, 933],
    ["rooms/kingdom.js", 13469, 5076],
    ["rooms/lair.js", 6237, 2535],
    ["rooms/land.js", 3159, 1453],
    ["rooms/room.js", 10701, 3836],
    ["rooms/shade.js", 4797, 2001],
    ["rooms/stairs.js", 12475, 4155],
    ["rooms/statues.js", 11435, 3916],
    ["rooms/vault.js", 35482, 11188],
    ["rooms/walk.js", 2686, 1033],
    ["vendor/three/BufferGeometryUtils.js", 31768, 6913],
    ["vendor/three/three.module.min.js", 691648, 172158],
    // </files>
  ];
  const box = document.getElementById("load");
  const bar = document.getElementById("load-bar");
  const words = document.getElementById("load-words");
  const all = FILES.reduce((a, f) => a + f[2], 0);
  const got = FILES.map(() => 0);
  let shown = 0;
  let stuck = false;
  const draw = () => {
    if (stuck) return;
    // The last bit is for building the castle.
    shown = Math.max(shown, Math.min(97, Math.floor((got.reduce((a, b) => a + b, 0) / all) * 97)));
    bar.style.width = shown + "%";
    box.setAttribute("aria-valuenow", shown);
    words.textContent = `הטירה בדרך… ${shown}%`;
  };
  async function get([file, size, wire], i) {
    const r = await fetch(file);
    if (!r.ok) throw new Error(`${file}: ${r.status}`);
    if (r.body?.getReader) {
      const reader = r.body.getReader();
      for (let n = 0; ; ) {
        const { done, value } = await reader.read();
        if (done) break;
        n += value.length;
        got[i] = wire * Math.min(1, n / size);
        draw();
      }
    } else await r.arrayBuffer();
    got[i] = wire;
    draw();
  }
  function failed(e) {
    console.error(e);
    stuck = true;
    box.hidden = false;
    box.classList.add("is-stuck");
    words.textContent = "ההורדה נעצרה. בדקו שיש אינטרנט.";
    const b = document.createElement("button");
    b.textContent = "ננסה שוב";
    b.addEventListener("pointerdown", (x) => x.stopPropagation());
    b.addEventListener("click", () => location.reload());
    box.append(b);
  }
  draw();
  // A quick download needs no bar.
  const later = setTimeout(() => (box.hidden = false), 1200);
  window.castle = Promise.all(FILES.map(get))
    .then(() => import(new URL("js/app.js", document.baseURI)))
    .then(() => {
      clearTimeout(later);
      shown = 100;
      draw();
    });
  window.castle.catch((e) => (clearTimeout(later), failed(e)));
})();

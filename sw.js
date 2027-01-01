/* Offline support: everything the app needs is cached on install.
 * Bump CACHE on every release, or phones keep the old version. */
const CACHE = "dragon-dungeon-v25";
const VOICE = "dragon-dungeon-voice"; // js/voice.js keeps the voice packs here itself
const SHELL = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "css/app.css",
  "js/actors.js",
  "js/app.js",
  "js/audio.js",
  "js/config.js",
  "js/dragon.js",
  "js/engine.js",
  "js/grow.js",
  "js/kit.js",
  "js/load.js",
  "js/match.js",
  "js/models.js",
  "js/unpack.js",
  "models/baby.bin.txt",
  "models/cat.bin.txt",
  "models/crocodile.bin.txt",
  "models/dragon.bin.txt",
  "models/explorer.bin.txt",
  "models/frog.bin.txt",
  "models/guardian.bin.txt",
  "models/mouse.bin.txt",
  "models/nitzotz.bin.txt",
  "models/rabbit.bin.txt",
  "js/noise.js",
  "js/numbers.js",
  "js/path.js",
  "js/phrases.js",
  "js/pieces.js",
  "js/speech.js",
  "js/rng.js",
  "js/session.js",
  "js/splash.js",
  "js/hints.js",
  "js/store.js",
  "js/surface.js",
  "js/outdoors.js",
  "js/floors.js",
  "js/hide.js",
  "js/build.js",
  "js/mirror.js",
  "js/things.js",
  "js/ui.js",
  "js/voice.js",
  "puzzles/bridge.js",
  "puzzles/chess/engine.js",
  "puzzles/chess/puzzles.js",
  "puzzles/chesstext.js",
  "puzzles/crystals.js",
  "puzzles/families.js",
  "puzzles/forge.js",
  "puzzles/index.js",
  "puzzles/sign.js",
  "puzzles/spells.js",
  "puzzles/stairs.js",
  "puzzles/statues.js",
  "puzzles/vault.js",
  "puzzles/words.js",
  "rooms/bridge.js",
  "rooms/crystals.js",
  "rooms/door.js",
  "rooms/flight.js",
  "rooms/forge.js",
  "rooms/growth.js",
  "rooms/hall.js",
  "rooms/hub.js",
  "rooms/keys.js",
  "rooms/kingdom.js",
  "rooms/shade.js",
  "rooms/lair.js",
  "rooms/land.js",
  "rooms/room.js",
  "rooms/stairs.js",
  "rooms/statues.js",
  "rooms/vault.js",
  "rooms/walk.js",
  "voice/clips.json",
  "vendor/three/three.module.min.js",
  "vendor/three/BufferGeometryUtils.js",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/apple-touch-icon.png",
  "icons/icon-maskable-192.png",
  "icons/icon-maskable-512.png",
  "icons/favicon-32.png",
  "fonts/baloo2-sugigames.woff2",
  "fonts/noto-sans-hebrew-hebrew.woff2",
  "fonts/noto-sans-hebrew-latin.woff2",
];

// "reload": from the site itself, or a file of the last version could come from the browser's own cache and stay.
self.addEventListener("install", (e) => {
  e.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(SHELL.map((u) => new Request(u, { cache: "reload" }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== VOICE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || e.request.url.endsWith(".pack")) return;
  const url = new URL(e.request.url);
  if (url.search === "?now") return; // js/voice.js, newest()
  if (url.pathname.endsWith("/listen.html")) return e.respondWith(fetch(url, { cache: "no-cache" })); // never an old one
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then(
      (hit) =>
        hit ||
        fetch(e.request).then((res) => {
          if (res.ok && new URL(e.request.url).origin === location.origin) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(e.request, copy));
          }
          return res;
        })
    )
  );
});

/* Offline support: everything the app needs is cached on install.
 * Bump CACHE on every release, or phones keep the old version. */
const CACHE = "dragon-dungeon-v2";
const SHELL = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "css/app.css",
  "js/actors.js",
  "js/app.js",
  "js/audio.js",
  "js/config.js",
  "js/engine.js",
  "js/kit.js",
  "js/match.js",
  "js/numbers.js",
  "js/path.js",
  "js/phrases.js",
  "js/rng.js",
  "js/session.js",
  "js/splash.js",
  "js/store.js",
  "js/ui.js",
  "puzzles/sign.js",
  "puzzles/vault.js",
  "rooms/hall.js",
  "rooms/hub.js",
  "rooms/vault.js",
  "rooms/walk.js",
  "vendor/three/three.module.min.js",
  "vendor/three/BufferGeometryUtils.js",
  "icons/icon.svg",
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

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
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

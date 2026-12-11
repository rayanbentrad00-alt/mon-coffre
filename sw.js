// Mon coffre : garde l'appli et Firebase en cache pour qu'elle s'ouvre sans internet (iPhone, navigateur).
// Les données elles-mêmes sont gardées par Firestore sur le téléphone, pas ici.
const V = "coffre-v1";
const SHELL = ["./", "./index.html", "./firebase-config.js", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png", "./apple-touch-icon.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(V).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
function save(req, res) {
  if (res && (res.ok || res.type === "opaque")) { const cp = res.clone(); caches.open(V).then((c) => c.put(req, cp)); }
  return res;
}
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  // Firestore et la connexion passent toujours par le réseau (Firestore gère lui-même le hors-ligne).
  if (url.hostname.endsWith("googleapis.com") && url.hostname !== "fonts.googleapis.com") return;
  if (url.origin === self.location.origin) {
    // Réseau d'abord pour recevoir les mises à jour, cache si pas d'internet.
    e.respondWith(fetch(req).then((r) => save(req, r)).catch(() =>
      caches.match(req, { ignoreSearch: true }).then((m) => m || caches.match("./index.html"))));
    return;
  }
  const lib = url.hostname === "www.gstatic.com" && url.pathname.startsWith("/firebasejs/");
  const font = url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com";
  if (lib || font) {
    e.respondWith(caches.match(req).then((m) => m || fetch(req).then((r) => save(req, r))));
  }
});

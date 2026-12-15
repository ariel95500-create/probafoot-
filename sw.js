// ProbaFoot hors ligne : la page et la bibliothèque sont gardées sur l'appareil.
// Page et données (grilles, bilan, archives) : réseau d'abord, revalidé (toujours à jour), copie locale si pas de réseau.
// Le reste (bibliothèque, icônes, police) : copie locale d'abord.
const VERSION = "probafoot-20261215-2";
const SHELL = ["./", "index.html", "bibliotheque.json", "grilles.json", "fiabilite.json", "archives.json", "manifest.webmanifest",
  "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png", "icons/favicon-48.png",
  ...[400, 500, 700].flatMap((w) => ["latin", "latin-ext"].map((s) => `fonts/schibsted-grotesk-${s}-${w}-normal.woff2`))];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(VERSION).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("probafoot-") && k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// cache: "no-cache" : revalidation auprès du serveur à chaque ouverture (GitHub Pages autorise sinon 10 minutes de cache).
const networkFirst = (request) =>
  fetch(request.url, { cache: "no-cache", credentials: "same-origin" })
    .then((response) => {
      if (response.ok) {
        const copy = response.clone();
        caches.open(VERSION).then((cache) => cache.put(request, copy));
      }
      return response;
    })
    .catch(() => caches.match(request, { ignoreSearch: true }).then((hit) => hit || caches.match("index.html")));

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (request.mode === "navigate" || /\/(grilles|fiabilite|archives)\.json$/.test(url.pathname)) {
    event.respondWith(networkFirst(request));
    return;
  }
  event.respondWith(caches.match(request).then((hit) => hit || fetch(request)));
});

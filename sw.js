// ProbaFoot est fermé : ce service worker remplace celui de l'appli installée, efface les copies gardées hors ligne
// (page, cotes, grilles), puis se retire. Les grilles enregistrées par le joueur (stockage local) ne sont pas touchées.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith("probafoot-")).map((k) => caches.delete(k)));
    await self.registration.unregister();
    for (const client of await self.clients.matchAll({ type: "window" })) client.navigate(client.url).catch(() => {});
  })());
});

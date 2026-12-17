// Nova Kasa: avisos do painel + cópia do site no aparelho (funciona sem internet).
// Páginas e código: tenta a internet primeiro e guarda a cópia; sem internet, usa a cópia.
// Fotos, letras e pedaços do mapa: usa a cópia guardada primeiro (mais rápido).
const CACHE = "novakasa-v4";
const BASICO = ["./", "index.html", "admin.html", "privacidade.html", "estilo.css", "site.js", "comum.js", "dados.js", "admin.js", "gestao.js", "acesso.js", "porta.js", "painel-site.js", "site-publicado.js", "robo.js",
  "imoveis-publicados.js", "catalogo-whatsapp.js", "vendor/fontes/fontes.css", "vendor/leaflet/leaflet.css", "vendor/leaflet/leaflet.js", "vendor/qrcode.js", "fotos/dayana-recorte.webp"];
self.addEventListener("install", e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => Promise.all(BASICO.map(u => c.add(u).catch(() => {}))))); });
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  const r = e.request;
  if (r.method !== "GET") return;
  const u = new URL(r.url);
  const mapa = /tile\.openstreetmap\.org$/.test(u.hostname);
  if (u.origin !== location.origin && !mapa) return; // GitHub, Meta, WhatsApp etc.: direto na internet
  const guardado = /\.(webp|jpg|jpeg|png|svg|woff2)$/.test(u.pathname) || mapa;
  if (guardado) {
    e.respondWith(caches.match(r).then(c => c || fetch(r).then(resp => { if (resp.ok || resp.type === "opaque") { const cp = resp.clone(); caches.open(CACHE).then(k => k.put(r, cp)); } return resp; })));
  } else {
    e.respondWith(fetch(r).then(resp => { if (resp.ok) { const cp = resp.clone(); caches.open(CACHE).then(k => k.put(r, cp)); } return resp; })
      .catch(() => caches.match(r, { ignoreSearch: true }).then(c => c || caches.match("index.html"))));
  }
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window" }).then(ls => {
    for (const c of ls) if (c.url.includes("admin.html")) return c.focus();
    return self.clients.openWindow("admin.html#agenda");
  }));
});

// Avisos do painel da Nova Kasa (notificações no celular)
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("notificationclick", e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window" }).then(ls => {
    for (const c of ls) if (c.url.includes("admin.html")) return c.focus();
    return self.clients.openWindow("admin.html#agenda");
  }));
});

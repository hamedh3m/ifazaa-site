// نسخة تجربة قديمة انحذفت (حامد 16 ديسمبر): هذا العامل يمسح ملفاته المخزنة ويشيل نفسه
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil((async () => {
  const scope = new URL("./", self.location).pathname, keys = await caches.keys();
  await Promise.all(keys.filter(k => k.startsWith("fz" + scope)).map(k => caches.delete(k)));
  await self.registration.unregister();
  (await self.clients.matchAll({ type: "window" })).forEach(c => c.navigate("/app/"));
})()));

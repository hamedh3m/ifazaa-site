// فزعة: يخزن ملفات التطبيق عشان يفتح بسرعة وبدون نت
// مساحة التخزين المؤقت مشتركة على مستوى الموقع كله، والموقع فيه أكثر من نسخة من التطبيق
// (/app/ و /app/v11/). كان كل عامل خدمة يحذف أي مفتاح غير مفتاحه، فالنسخ
// تمسح تخزين بعضها وتضيّع العمل دون اتصال عند كل تحديث. صرنا ننسب المفتاح لنطاق النسخة
// ونحذف مفاتيح نطاقنا وحدها — ولو انتسخ المجلد مرة ثانية ينعزل من نفسه.
const SCOPE = new URL("./", self.location).pathname;            // "/app/" أو "/app/test/" ...
const PREFIX = "fz" + SCOPE;                                    // "fz/app/" أو "fz/app/test/"
const CACHE = PREFIX + "v390";
const MINE = new RegExp("^" + PREFIX.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "v\\d+$");
const OLD = /^fazaa-app-v\d+$/;                                 // الأسماء القديمة المشتركة: تُنظّف مرة
const FILES = ["./", "./index.html", "./manifest.webmanifest", "./manifest-en.webmanifest", "./icon-192.png", "./icon-512.png", "./apple-touch-icon.png", "./qaid/"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(
    ks.filter(k => k !== CACHE && (MINE.test(k) || OLD.test(k))).map(k => caches.delete(k))
  )));
  self.clients.claim();
});
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  if (url.origin === location.origin && url.pathname.startsWith("/media/")) return;   // فيديوهات الحلقات: من النت مباشرة (التخزين يخرب التقديم والتأخير)
  if (url.origin === location.origin) {
    // الصفحة: من النت أول، ولو ما فيه نت من المخزن
    e.respondWith(fetch(e.request, { cache: "no-cache" }).then(r => { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); return r; })
      .catch(() => caches.match(e.request).then(r => r || caches.match("./"))));
  } else if (url.host === "api.ifazaa.com" && url.pathname.includes("/food/img/")) {
    // صور الوصفات ما تتغير (اسمها عشوائي): من الجوال أول، والنت أول مرة بس. مخزنها ما ينمسح مع التحديثات
    e.respondWith(caches.open("fz-img").then(c => c.match(e.request).then(r => r || fetch(e.request).then(res => { if (res.ok || res.type === "opaque") c.put(e.request, res.clone()); return res; }))));
  } else if (url.host.includes("fonts.g")) {
    e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(res => { const c = res.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); return res; })));
  }
});

// تنبيهات الجوال: تذكير من فزعة يطلع حتى والتطبيق مسكّر
self.addEventListener("push", e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data ? e.data.text() : "" }; }
  e.waitUntil(self.registration.showNotification(d.title || "فزعة", {
    body: d.body || "", icon: "icon-192.png", badge: "icon-192.png", dir: "auto",
    tag: "fazaa-" + Date.now(), data: { url: self.registration.scope + (() => { try { return d.url ? new URL(d.url).hash : ""; } catch { return ""; } })() }
  }));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || self.registration.scope;
  e.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true }).then(cs => {
    const hash = (() => { try { return new URL(url).hash; } catch { return ""; } })();
    for (const c of cs) if (c.url.startsWith(self.registration.scope) && "focus" in c) {
      if (hash) c.postMessage({ type: "fz-open", hash });      // التطبيق مفتوح: يروح للبطاقة على طول
      return c.focus();
    }
    return clients.openWindow(url);
  }));
});

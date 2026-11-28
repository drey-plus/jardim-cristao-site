/* Service worker simples: permite instalar o site como app e abrir offline as páginas já visitadas. */
var CACHE = "jardim-v13";
self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return c.addAll(["index.html", "assets/styles.css", "assets/app.js", "assets/site-data.js", "assets/videos-data.js", "assets/fonts/montserrat.woff2", "assets/logo-branco.png", "assets/simbolo-claro.png", "assets/favicon.png"]);
  }));
  self.skipWaiting();
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (k) { return Promise.all(k.filter(function (n) { return n !== CACHE; }).map(function (n) { return caches.delete(n); })); }));
});
self.addEventListener("fetch", function (e) {
  if (e.request.method !== "GET") return;
  e.respondWith(fetch(e.request).then(function (r) {
    var copy = r.clone(); caches.open(CACHE).then(function (c) { c.put(e.request, copy); }); return r;
  }).catch(function () { return caches.match(e.request); }));
});

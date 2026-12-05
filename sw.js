const CACHE_NAME = "gut-atlas-v1";
const CORE_FILES = [
  "./", "./index.html", "./manifest.json",
  "./js/three.min.js", "./js/sdf.js", "./js/refs.js", "./js/data.js", "./js/kit.js", "./js/section.js",
  "./js/levels1.js", "./js/levels2.js", "./js/levels3.js", "./js/main.js",
  "./icon-192.png", "./icon-512.png", "./apple-touch-icon.png",
];
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE_NAME).then((c) => c.addAll(CORE_FILES)));
  self.skipWaiting();
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))));
  self.clients.claim();
});
// three.min.js はキャッシュ優先。アプリ本体は手元の控えを即返し、裏で取り直して次回に反映する。
function putCache(req, res) {
  if (res && res.ok) { const cl = res.clone(); caches.open(CACHE_NAME).then((c) => c.put(req, cl)); }
  return res;
}
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || !e.request.url.startsWith(self.registration.scope)) return;
  const u = new URL(e.request.url);
  if (u.pathname.endsWith("three.min.js")) {
    e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then((res) => putCache(e.request, res))));
    return;
  }
  const isNav = e.request.mode === "navigate";
  const key = isNav ? new Request(new URL("./index.html", self.registration.scope)) : e.request;
  const net = fetch(e.request).then((res) => putCache(key, res));
  e.waitUntil(net.catch(() => {}));
  e.respondWith(caches.match(key, { ignoreSearch: true }).then((hit) => hit || net.catch(() => caches.match("./index.html"))));
});

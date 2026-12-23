/* Lets the page open with no signal, so a thought can be written down anywhere. It always asks the network first and
   falls back on the last copy it saw; GitHub is never answered from here. */
var FILES = ['./', 'style.css', 'draft.css', 'app.js', 'draft.js', 'notes.js', 'icons.js', 'tip.js', 'graph.js', 'favicon.svg', 'fonts/roboto-latin-400-normal.woff2', 'fonts/roboto-latin-500-normal.woff2'];
self.addEventListener('install', function (e) { self.skipWaiting(); e.waitUntil(caches.open('zibaldone').then(function (c) { return c.addAll(FILES); })); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(function (r) {
    if (r.ok) { var copy = r.clone(); e.waitUntil(caches.open('zibaldone').then(function (c) { return c.put(e.request, copy); })); }
    return r;
  }).catch(function () { return caches.match(e.request, { ignoreSearch: true }).then(function (r) { return r || Response.error(); }); }));
});

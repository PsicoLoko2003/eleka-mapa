// Guarda la app y el dibujo del mapa ya visto para usarlos sin internet. Los datos no pasan por aquí.
const APP = 'app-v11', MAP = 'mapa-v2', ROOT = new URL('./', self.location).pathname;
const FILES = ['', 'app.css', 'app.js', 'mapa.js', 'rubros.js', 'tipos.js', 'lugares.json', 'zonas.js', 'icons.js', 'local.js', 'sectores.js', 'ejemplos.json', 'casas/lista.json', 'demos.js', 'seguir.js', 'guion.js', 'venta.js', 'demo.html', 'demo.js', 'demo.css', 'vendor/qrcode.js', 'vendor/maplibre-gl-csp.js', 'vendor/maplibre-gl-csp-worker.js', 'vendor/maplibre-gl.css', 'fonts/onest.woff2', 'fonts/medium/0-255.pbf', 'manifest.webmanifest', 'icon-192.png'].map(f => ROOT + f);
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(APP).then(c => c.addAll(FILES))); });
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (/^(app|mapa)-/.test(k) && k !== APP && k !== MAP) await caches.delete(k);
  await caches.delete('casas'); await caches.delete('casas-2'); await caches.delete('casas-3'); // formato anterior
  await self.clients.claim();
})()));
async function mapTile(req) {
  const c = await caches.open(MAP), key = req.url.split('?')[0], old = await c.match(key); if (old) return old;
  const r = await fetch(req);
  if (r.status === 200) { await c.put(key, r.clone()).catch(() => {}); const keys = await c.keys(); if (keys.length > 700) for (const k of keys.slice(0, 50)) c.delete(k); }
  return r;
}
// Una demo abierta sin internet: la página sale de aquí y sus datos de la copia que guardó la app.
async function demoPage() {
  const r = await caches.match(`${ROOT}demo.html`); return r ? new Response((await r.text()).replace('<base href="./">', '<base href="../">'), { headers: { 'Content-Type': 'text/html; charset=utf-8' } }) : Response.error();
}
// Imagen enviada con "Compartir" desde Facebook, Instagram o la galería.
async function shared(req) {
  try { const f = (await req.formData()).get('foto'); if (f?.size) await (await caches.open('demos')).put(`${ROOT}compartido`, new Response(f, { headers: { 'Content-Type': f.type } })); } catch {}
  return Response.redirect(`${ROOT}?compartido`, 303);
}
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (u.origin !== location.origin) return;
  if (e.request.method === 'POST' && u.pathname === `${ROOT}compartir`) return e.respondWith(shared(e.request));
  if (e.request.method !== 'GET') return;
  if (u.pathname.startsWith(`${ROOT}api/base/`)) return e.respondWith(mapTile(e.request));
  if (u.pathname.startsWith(`${ROOT}api/`)) return;
  if (u.pathname.startsWith(`${ROOT}d/`)) return e.respondWith(fetch(e.request).catch(demoPage));
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(APP).then(c => c.put(e.request, copy))); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
self.addEventListener('push', e => {
  const d = e.data.json();
  e.waitUntil(self.registration.showNotification(d.title, { body: d.body, icon: `${ROOT}icon-192.png`, tag: d.id, data: d.id }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(async cs => {
    if (!cs[0]) return self.clients.openWindow(`${ROOT}#${e.notification.data}`);
    await cs[0].focus(); cs[0].postMessage(e.notification.data);
  }));
});

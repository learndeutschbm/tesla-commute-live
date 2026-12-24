// App shell cache. Live train data is never cached: it always comes from the network.
const CACHE = 'tesla-commute-v42';
const SHELL = ['./', './index.html', './?go=work', './?go=home', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== 'tc-state').map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.pathname.startsWith('/api/')) return;
  // map library and fonts: cache first, so the app still opens without signal
  if (url.host === 'cdnjs.cloudflare.com' || url.host === 'fonts.googleapis.com' || url.host === 'fonts.gstatic.com') {
    e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return r; })));
    return;
  }
  if (url.origin !== location.origin) return; // live train data and map tiles: always from the network
  // Network first so new deploys show up at once; cache only as offline fallback
  e.respondWith(fetch(e.request).then(r => {
    const copy = r.clone();
    caches.open(CACHE).then(c => c.put(e.request, copy));
    return r;
  }).catch(() => caches.match(e.request).then(r => r || caches.match('./index.html'))));
});
// Tapping a leave-now or disruption alert opens the app
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({type: 'window', includeUncontrolled: true}).then(list => {
    for (const c of list) if ('focus' in c) return c.focus();
    return self.clients.openWindow('./');
  }));
});
// Alerts while the app is closed. An alert for a plan that has changed since is not on the list any more and stays silent.
self.addEventListener('push', e => {
  e.waitUntil((async () => {
    let d = {}; try { d = e.data.json(); } catch (x) {}
    if (d.k) { try { const r = await (await caches.open('tc-state')).match('/alerts-valid'); if (r && !(await r.json()).includes(d.k)) return; } catch (x) {} }
    await self.registration.showNotification(d.title || 'Tesla commute', {body: d.body || '', tag: d.tag || 'alert', renotify: true, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', vibrate: [300, 150, 300, 150, 300]});
  })());
});

/* WebDrop service worker — makes the web app work fully offline and handles notification taps. */
const CACHE = 'webdrop-v18';
const SHELL = [
  './', 'index.html', 'manifest.webmanifest',
  'css/app.css', 'css/drop.css',
  'js/mascot.js', 'js/store.js', 'js/schedule.js', 'js/sound.js', 'js/figure.js', 'js/buddy.js', 'js/peek.js', 'js/sidepeek.js', 'js/drop.js', 'js/pressure.js', 'fonts/roboto-flex-wdrop.woff2', 'js/stats.js', 'js/platform.js', 'js/app.js',
  'img/kai/stand.webp', 'img/kai/wave.webp', 'img/kai/hand.webp', 'img/kai/dog.webp', 'img/kai/blink.webp', 'img/kai/cuff.webp', 'img/kai/thumb.webp', 'img/mira/body.webp', 'img/mira/blink.webp', 'img/mira/smile.webp', 'img/mira/thumb.webp', 'img/lia/body.webp', 'img/lia/hands.webp', 'img/lia/blink.webp', 'img/lia/thumb.webp',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png',
];

self.addEventListener('install', e => {
  // firebase-config.js is optional (it isn't in the public repo), so a missing one must not break offline mode
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL).then(() => c.add('js/firebase-config.js').catch(() => {}))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

// App shell: cache first, refresh in the background. Fonts: cache once fetched.
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const isFont = /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (url.origin !== location.origin && !isFont) return;
  e.respondWith(caches.open(CACHE).then(async cache => {
    const hit = await cache.match(req, { ignoreSearch: url.origin === location.origin });
    const fresh = fetch(req).then(res => {
      if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone());
      return res;
    }).catch(() => null);
    if (hit) { e.waitUntil(fresh); return hit; }
    const res = await fresh;
    if (res) return res;
    if (req.mode === 'navigate') return cache.match('index.html');
    return new Response('', { status: 504 });
  }));
});

self.addEventListener('notificationclick', e => {
  const action = e.action || 'open';
  const item = e.notification.data || {};
  e.notification.close();
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (all.length) {
      const c = all[0];
      c.postMessage({ type: 'wd-action', action, item });
      if (action === 'open' && 'focus' in c) return c.focus();
      return;
    }
    return self.clients.openWindow(`./?action=${encodeURIComponent(action)}&key=${encodeURIComponent(item.key || '')}`);
  })());
});

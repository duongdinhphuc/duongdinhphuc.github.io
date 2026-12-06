/* Gia phả: cho trang mở được khi không có mạng.
   Có mạng thì luôn lấy bản mới (rồi cất vào bộ nhớ đệm); mất mạng thì dùng bản đã cất.
   Dữ liệu gia phả không đi qua đây: nó nằm trong IndexedDB của trình duyệt. */
const CACHE = 'giapha-v1';
const CORE = ['./', 'app.js', 'tools.js', 'tools.css', 'manifest.webmanifest', 'icon-192.png', '../assets/theme-init.js', '../assets/site.css', '../assets/site.js'];
const FONT = /^https:\/\/fonts\.(googleapis|gstatic)\.com\//;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(CORE.map(u => fetch(u, { cache: 'reload' }).then(r => r.ok && c.put(u, r)).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('giapha-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (FONT.test(req.url)) {                                   // phông chữ: có sẵn thì dùng luôn
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => { const cp = r.clone(); caches.open(CACHE).then(c => c.put(req, cp)); return r; })));
    return;
  }
  if (url.origin !== location.origin) return;
  const key = url.origin + url.pathname;                     // bỏ ?v=… để bản cất vẫn khớp khi đổi phiên bản
  e.respondWith(fetch(req).then(r => {
    if (r.status === 200 && r.type === 'basic') { const cp = r.clone(); caches.open(CACHE).then(c => c.put(key, cp)); }
    return r;
  }).catch(() => caches.match(key).then(hit => hit || (req.mode === 'navigate' ? caches.match(new URL('./', self.registration.scope).href) : undefined)).then(hit => hit || Response.error())));
});

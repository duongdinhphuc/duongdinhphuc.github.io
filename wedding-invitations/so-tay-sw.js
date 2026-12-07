/* Sổ tay cưới: cho trang mở được khi không có mạng (ví dụ ngày cưới ở nơi sóng yếu).
   Có mạng thì lấy bản mới (rồi cất vào bộ nhớ đệm); mất mạng, hoặc mạng quá 3 giây chưa trả lời, thì dùng bản đã cất.
   Chỉ điều khiển trang so-tay.html; thiệp cưới và trang tạo thiệp không đi qua đây.
   Nội dung sổ tay không đi qua đây: nó đã mã hoá và cất trong localStorage của trình duyệt. */
const CACHE = 'sotay-v2';
const CORE = ['so-tay.html', 'so-tay.js', 'rsvp.js', 'cloud.js', 'qr.js', 'nhac.js', 'templates.js', 'so-tay.webmanifest', 'icon-so-tay-192.png',
  '../assets/theme-init.js', '../assets/site.css', '../assets/site.js'];
const FONT = /^https:\/\/fonts\.(googleapis|gstatic)\.com\//;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(CORE.map(u => fetch(u, { cache: 'reload' }).then(r => r.ok && c.put(new URL(u, location).href, r)).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('sotay-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (FONT.test(req.url)) {                                   // phông chữ: có sẵn thì dùng luôn
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => { const cp = r.clone(); caches.open(CACHE).then(c => c.put(req, cp)); return r; })));
    return;
  }
  if (url.origin !== location.origin || /\.(m4a|mp3|jpe?g|webp)$/.test(url.pathname)) return;   // nhạc, ảnh: không cất
  const key = url.origin + url.pathname;                     // bỏ ?v=… và #… để bản cất vẫn khớp khi đổi phiên bản
  const live = fetch(req);
  // cất bản mới (kể cả khi mạng về muộn hơn 3 giây) để lần sau dùng
  e.waitUntil(live.then(r => r.status === 200 && r.type === 'basic' ? caches.open(CACHE).then(c => c.put(key, r.clone())) : 0).catch(() => {}));
  e.respondWith((async () => {
    const hit = await caches.match(key) || (req.mode === 'navigate' ? await caches.match(new URL('so-tay.html', location).href) : undefined);
    if (!hit) return live.catch(() => Response.error());
    // sóng yếu: chờ mạng tối đa 3 giây, quá thì dùng bản đã cất
    return Promise.race([live.catch(() => hit), new Promise(r => setTimeout(() => r(hit), 3000))]);
  })());
});

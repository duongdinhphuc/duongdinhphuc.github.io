/* Đọc truyện khi mất mạng: có mạng thì luôn lấy bản mới, mất mạng hoặc mạng quá chậm thì dùng bản đã lưu.
   Chỉ lưu mã của trang và phông chữ. Truyện nằm trong IndexedDB, không đi qua đây. */
const CACHE = 'reader-1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || !/^http/.test(r.url) || r.url.includes('goatcounter')) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE), old = await c.match(r);
    const net = fetch(r).then(x => { if (x.ok) c.put(r, x.clone()).catch(() => {}); return x; });
    if (!old) return net;
    net.catch(() => {});
    return Promise.race([net.catch(() => old), new Promise(k => setTimeout(k, 3000, old))]);
  })());
});

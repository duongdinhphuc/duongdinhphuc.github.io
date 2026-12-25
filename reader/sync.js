/* Đồng bộ chỗ đang đọc giữa các máy đã ghép. Chỉ gửi vị trí đọc, không gửi file hay nội dung truyện.
   - Các máy dùng chung một chìa khoá 43 ký tự, truyền qua link/QR sau dấu # nên không gửi lên máy chủ nào.
   - Nội dung mã hoá AES-GCM, lưu một document trong wed_plans (dùng chung luật với sổ tay cưới, xem ../lunar-new-year/FIREBASE.md).
   - { b: { mã truyện: { c: chương, p: đoạn, t: tên chương, at: giờ đọc, d: máy nào } } }
   - Mỗi lần ghi phải tăng n đúng 1. Máy khác vừa ghi thì bị từ chối: tải bản mới về rồi mới ghi tiếp. */
const RE = /ghep=([\w-]{43})(?![\w-])/, LS = 'reader.sync';
let me = null; try { me = JSON.parse(localStorage.getItem(LS) || 'null'); } catch (e) {}
let doc = null, chain = Promise.resolve(), FS = null;

const script = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { s.remove(); no(new Error('net')); }; document.head.append(s); });
const lib = async () => { if (!FS) { if (!document.querySelector('script[src*="cloud.js"]')) await script('../wedding-invitations/cloud.js?v=4'); FS = CLOUD.fs; } return FS; };
const b64 = u => btoa(String.fromCharCode(...u)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const un64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const rand = n => b64(crypto.getRandomValues(new Uint8Array(n)));
const aes = k => crypto.subtle.importKey('raw', un64(k), 'AES-GCM', false, ['encrypt', 'decrypt']);
const idOf = async k => b64(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('reader:' + k)))).slice(0, 20);
async function seal(o, k) {
  const iv = crypto.getRandomValues(new Uint8Array(12)), ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await aes(k), new TextEncoder().encode(JSON.stringify(o))));
  const u = new Uint8Array(12 + ct.length); u.set(iv); u.set(ct, 12); return b64(u);
}
async function unseal(d, k) { const u = un64(d); return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.slice(0, 12) }, await aes(k), u.slice(12)))); }

async function load(k) {
  const fs = await lib(), r = await fs.net(`${fs.DOCS}/wed_plans/${await idOf(k)}?key=${fs.KEY}`, { cache: 'no-store' });
  if (r.status === 404) throw new Error('gone'); if (!r.ok) throw new Error('net');
  const f = (await r.json()).fields; return { n: +f.n.integerValue, b: (await unseal(f.d.stringValue, k)).b };
}
/* trả về false nếu máy khác vừa ghi trước */
async function save(k, n, b) {
  const fs = await lib(), id = await idOf(k), name = p => fs.NAME + p;
  const writes = [{ update: { name: name('wed_plans/' + id), fields: { d: fs.S(await seal({ b }, k)), n: fs.I(n) } }, currentDocument: { exists: n > 1 }, updateTransforms: [{ fieldPath: 'up', setToServerValue: 'REQUEST_TIME' }] }];
  await fs.auth(); const auth = { Authorization: 'Bearer ' + fs.tok() };
  if (n === 1) {   // tạo mới: luật cho tối đa 3 lần mỗi ngày
    const q = `wed_pquota/${fs.uid()}_${fs.day()}`, r = await fs.net(`${fs.DOCS}/${q}`, { headers: auth, cache: 'no-store' });
    if (!r.ok && r.status !== 404) throw new Error('net');
    const used = r.ok ? +(await r.json()).fields.n.integerValue : 0; if (used >= 3) throw new Error('limit');
    writes.push({ update: { name: name(q), fields: { n: fs.I(used + 1), last: fs.S(id) } }, currentDocument: { exists: used > 0 } });
  }
  // keepalive: vừa đọc xong mà đóng trang hoặc tắt màn hình thì vẫn gửi nốt
  const r = await fs.net(fs.DOCS + ':commit', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json', ...auth }, body: JSON.stringify({ writes }) });
  if (r.ok) return true; if ([400, 403, 409, 412].includes(r.status)) return false; throw new Error('net');
}
const queue = fn => { const p = chain.then(fn); chain = p.catch(() => {}); return p; };
const keep = k => { me = { k, d: rand(6) }; localStorage.setItem(LS, JSON.stringify(me)); };

export const Sync = {
  on: () => !!me,
  key: t => (RE.exec(t) || [])[1] || null,
  same: k => !!me && me.k === k,
  link: () => location.origin + location.pathname + '#ghep=' + me.k,
  create: () => queue(async () => { const k = rand(32); if (!await save(k, 1, {})) throw new Error('net'); doc = { n: 1, b: {} }; keep(k); }),
  join: k => queue(async () => { doc = await load(k); keep(k); }),
  stop() { me = doc = null; localStorage.removeItem(LS); },
  pull: () => queue(async () => { const k = me && me.k; if (!k) return; const x = await load(k); if (me && me.k === k) doc = x; }),
  /* chỗ đọc do máy khác gửi mà máy này chưa trả lời (ack = mốc giờ của lần đã trả lời) */
  other(key, ack) { const r = me && doc && doc.b[key]; return r && r.d !== me.d && r.at !== ack ? r : null; },
  /* true: đã gửi; false: máy khác có chỗ đọc mới, phải hỏi người đọc trước rồi mới được ghi đè */
  put: (key, pos, ack) => queue(async () => {
    for (let i = 0; i < 3; i++) {
      if (!me) return true; const { k, d } = me;
      if (!doc || i) doc = await load(k);
      if (Sync.other(key, ack)) return false;
      const b = { ...doc.b, [key]: { ...pos, d } }, n = doc.n + 1;
      if (await save(k, n, b)) { if (me && me.k === k) doc = { n, b }; return true; }
    }
    throw new Error('net');
  }),
  async qr() { if (!document.querySelector('script[src*="qr.js"]')) await script('../flower-arranging/qr.js'); return QR.svg(Sync.link()); }
};

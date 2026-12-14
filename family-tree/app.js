/* =========================================================
   GIA PHẢ: chạy hoàn toàn trên trình duyệt.
   - Dữ liệu là một object `doc`, tự lưu nháp vào localStorage.
   - "Xuất file" tải về file .giapha.json; "Mở file" đọc lại file đó.
   Cấu trúc file (v1):
     { app:'gia-pha', v:1, name, g0 (đời của người đầu tiên), note, next (số id tiếp theo),
       people:{ p1:{ n tên, a tên thường gọi, g 'm'|'f'|'', o con thứ, b sinh, dead, d mất,
                     gio 'ngày/tháng' âm lịch, h tên húy, bur nơi an táng, x ghi chú,
                     f id cha, m id mẹ, ad con nuôi, s [id vợ/chồng] } } }
   ========================================================= */
(function () {
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const KEY = 'giapha:v1', VER = 1, MAXP = 3000, MAXS = 6;
const LIM = { chi: 40, tu: 80, hieu: 160, n: 80, a: 60, b: 40, d: 40, h: 80, bur: 160, x: 3000, name: 120, note: 3000 };
const CW0 = 200, CH0 = 84, SG0 = 24, GX0 = 26, GY0 = 66, LBL0 = 110;
const CW = CW0, CH = CH0;   // cỡ thẻ trên màn hình
const INAPP = /Zalo|FBAN|FBAV|FB_IAB|Messenger|Instagram|Line\//i.test(navigator.userAgent);
const IOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

let doc = blank(), P = doc.people;
let sel = null, closed = new Set(), dirty = false, expAt = 0, view = 'tree', noDraft = false;
let undo = [], redo = [];
let L = null, L0 = null;          // L: cây đang hiện; L0: cả cây (dùng để tính đời, con cái)
let bv = null;                    // xem theo nhánh: { t: 'down' | 'up', id }
let hl = null;                    // tô đường quan hệ: { ids: [mã theo thứ tự đường đi], txt }
let editAt = 0, isDemo = false, fromFile = false;    // lần sửa nội dung cuối (ms); bản nháp là gia phả mẫu
let atStart = !(history.state && history.state.gp === 'tree');   // đang ở màn đầu (trang chung) hay trong cây
/* Ảnh: không nằm trong doc (để hoàn tác và lưu nháp nhẹ), doc chỉ giữ mã ảnh person.ph.
   PHB[mã] = { blob, url }: ảnh 600×750 JPEG, url là blob: để hiện trên trang. Nháp lưu ảnh vào IndexedDB. */
const PHB = {};
const PH_RE = /^f[a-z0-9]{6,16}$/, DATA_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/;
const phUrl = id => id && PHB[id] ? PHB[id].url : '';
function keepPhoto(id, blob) { if (PHB[id]) return; PHB[id] = { blob, url: URL.createObjectURL(blob) }; }
const IDB = (() => {
  let dbp;
  const open = () => dbp || (dbp = new Promise((res, rej) => {
    const r = indexedDB.open('giapha', 2);
    r.onupgradeneeded = () => { const db = r.result, has = n => db.objectStoreNames.contains(n);
      if (!has('kv')) db.createObjectStore('kv'); if (!has('ph')) db.createObjectStore('ph'); if (!has('hist')) db.createObjectStore('hist', { autoIncrement: true }); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  }));
  const tx = (st, mode, fn) => open().then(db => new Promise((res, rej) => {
    const t = db.transaction(st, mode), q = fn(t.objectStore(st));
    t.oncomplete = () => res(q && q.result); t.onerror = t.onabort = () => rej(t.error);
  }));
  return {
    get: (st, k) => tx(st, 'readonly', o => o.get(k)), put: (st, k, v) => tx(st, 'readwrite', o => o.put(v, k)),
    del: (st, k) => tx(st, 'readwrite', o => o.delete(k)), add: (st, v) => tx(st, 'readwrite', o => o.add(v)), all: st => tx(st, 'readonly', o => o.getAll()), keys: st => tx(st, 'readonly', o => o.getAllKeys()), clear: st => tx(st, 'readwrite', o => o.clear())
  };
})();
let idbOk = typeof indexedDB !== 'undefined';
/* chỗ cắm cho extra.js: thêm nút vào bảng chi tiết, việc trong menu ⋯ */
const HK = { panel: [], act: {}, click: [] };
const hook = (k, ...a) => HK[k].map(f => f(...a)).join('');
let tx = 0, ty = 0, sc = 1;

/* ---------------- Tiện ích ---------------- */
function blank() { return { app: 'gia-pha', v: VER, ro: false, name: '', g0: 1, note: '', next: 1, people: {}, mar: {} }; }
/* thông tin từng cuộc hôn nhân, khoá là cặp id "pA|pB": r thứ bậc (ca, ke, thu), st tình trạng (ly ly hôn, goa góa) */
const mk = (a, b) => num(a) < num(b) ? a + '|' + b : b + '|' + a;
const mar = (a, b) => (doc.mar && doc.mar[mk(a, b)]) || {};
const RANK = { ca: ['Vợ cả', 'Chồng trước'], ke: ['Vợ kế', 'Chồng sau'], thu: ['Vợ thứ', ''] };
const RORD = { ca: 0, '': 1, ke: 2, thu: 3 };
/* nhãn của người s trong quan hệ với người kia, ví dụ "Vợ kế · đã ly hôn" */
function marTag(s, other) {
  const m = mar(s, other), r = RANK[m.r], out = [];
  if (r && r[P[s].g === 'm' ? 1 : 0]) out.push(r[P[s].g === 'm' ? 1 : 0]);
  if (m.st === 'ly') out.push(out.length ? 'đã ly hôn' : 'Đã ly hôn');
  return out.join(' · ');
}
function person(o) { return Object.assign({ n: '', a: '', g: '', o: 0, b: '', dead: false, d: '', gio: '', h: '', bur: '', x: '', f: '', m: '', ad: false, s: [], ph: '', chi: '', tu: '', hieu: '' }, o); }
const str = (v, n) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').slice(0, n);
const int = v => { const x = parseInt(v, 10); return isFinite(x) ? x : 0; };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const num = id => +id.slice(1);
const nm = id => (P[id] && P[id].n.trim()) || 'Chưa đặt tên';
const yr = s => { const m = String(s || '').match(/\d{4}/); return m ? +m[0] : 0; };
const fold = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
const title = id => P[id].g === 'm' ? 'ông' : P[id].g === 'f' ? 'bà' : '';
/* tuổi khi mất theo cách tính truyền thống (tuổi ta = năm mất − năm sinh + 1): từ 60 tuổi là hưởng thọ, trẻ hơn là hưởng dương */
function age(p) {
  const b = yr(p.b), d = yr(p.d);
  if (!p.dead || !b || !d || d < b) return '';
  const a = d - b + 1;
  return (a >= 60 ? 'Hưởng thọ ' : 'Hưởng dương ') + a + ' tuổi';
}
/* chi, ngành: ghi ở người đứng đầu chi, con cháu tự thuộc chi đó (theo cha, không có thì theo mẹ); dâu rể theo chi của vợ/chồng */
function chiOf(id, seen) {
  seen = seen || new Set(); if (!P[id] || seen.has(id)) return null; seen.add(id);
  const p = P[id]; if (p.chi) return { n: p.chi, from: id };
  for (const k of [p.f, p.m]) { const c = k && chiOf(k, seen); if (c) return c; }
  if (!p.f && !p.m) for (const k of p.s) { const c = chiOf(k, seen); if (c) return c; }
  return null;
}
const CHIC = ['#1f9e89', '#d08a17', '#7b4fb8', '#4b8f29', '#a0522d', '#1d7fbf', '#8a8a1c', '#cf5c2b'];
let chiOn = false; try { chiOn = localStorage.getItem('giapha:chi') === '1'; } catch (e) {}
function chiList() { const a = []; for (const id of Object.keys(P).sort((x, y) => num(x) - num(y))) if (P[id].chi && !a.includes(P[id].chi)) a.push(P[id].chi); return a; }
const SEAL = '<i class="cd" title="Cố: đã mất">Cố</i>';
function years(p) {
  const b = yr(p.b), d = yr(p.d);
  if (p.dead) return b || d ? (b || '?') + ' – ' + (d || '?') : 'Đã mất';
  return b ? 'Sinh ' + b : '';
}
function toast(t, ms) { const e = $('toast'); e.textContent = t; e.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('show'), ms || 3200); }

/* ---------------- Kiểm tra dữ liệu (file mở vào hoặc nháp) ---------------- */
/* opt.photos: map ảnh trong file (mã → data URL) để kiểm tra; opt.refs: nháp, giữ nguyên mã ảnh */
function clean(r, opt) {
  opt = opt || {};
  if (!r || typeof r !== 'object' || r.app !== 'gia-pha' || !r.people || typeof r.people !== 'object') throw new Error('File này không phải file gia phả của trang. Hãy chọn file .giapha đã xuất từ trang này.');
  if (int(r.v) > VER) throw new Error('File được tạo bằng phiên bản mới hơn của trang. Hãy tải lại trang (hoặc xoá bộ nhớ đệm) rồi mở lại.');
  const ids = Object.keys(r.people).filter(k => /^p\d{1,7}$/.test(k)).slice(0, MAXP), has = new Set(ids), d = blank();
  d.ro = !!r.ro;   // bản chỉ xem
  d.name = str(r.name, LIM.name); d.note = str(r.note, LIM.note); d.g0 = clamp(int(r.g0) || 1, 1, 99);
  let mx = 0;
  for (const id of ids) {
    const q = r.people[id] || {}; mx = Math.max(mx, num(id));
    const ref = v => typeof v === 'string' && has.has(v) && v !== id ? v : '';
    const gio = str(q.gio, 5).match(/^(\d{1,2})\/(\d{1,2})$/);
    d.people[id] = person({
      n: str(q.n, LIM.n), a: str(q.a, LIM.a), g: q.g === 'm' || q.g === 'f' ? q.g : '', o: clamp(int(q.o), 0, 99),
      b: str(q.b, LIM.b), dead: !!q.dead, d: str(q.d, LIM.d), h: str(q.h, LIM.h), bur: str(q.bur, LIM.bur), x: str(q.x, LIM.x),
      gio: gio && +gio[1] >= 1 && +gio[1] <= 30 && +gio[2] >= 1 && +gio[2] <= 12 ? (+gio[1]) + '/' + (+gio[2]) : '',
      f: ref(q.f), m: ref(q.m), ad: !!q.ad, chi: str(q.chi, LIM.chi).trim(), tu: str(q.tu, LIM.tu), hieu: str(q.hieu, LIM.hieu),
      ph: typeof q.ph === 'string' && PH_RE.test(q.ph) && (opt.refs || (opt.photos && opt.photos[q.ph])) ? q.ph : '',
      s: [...new Set((Array.isArray(q.s) ? q.s : []).map(ref).filter(Boolean))].slice(0, MAXS)
    });
    if (d.people[id].f === d.people[id].m) d.people[id].m = '';
  }
  const D = d.people;
  for (const id of ids) for (const k of D[id].s) if (!D[k].s.includes(id)) D[k].s.push(id);
  // cắt vòng lặp tổ tiên (A là cha của B, B lại là cha của A…) để cây không dựng vô hạn
  const isAnc = (a, b) => { const st = [b], seen = new Set(); while (st.length) { const x = st.pop(); if (x === a) return true; if (seen.has(x)) continue; seen.add(x); const p = D[x]; if (p.f) st.push(p.f); if (p.m) st.push(p.m); } return false; };
  for (const id of ids) for (const k of ['f', 'm']) { const par = D[id][k]; if (par && isAnc(id, par)) D[id][k] = ''; }
  for (const id of ids) { const p = D[id]; p.s = p.s.filter(k => k !== p.f && k !== p.m && D[k].f !== id && D[k].m !== id); }
  d.next = Math.max(int(r.next), mx + 1);
  if (r.mar && typeof r.mar === 'object') for (const k of Object.keys(r.mar).slice(0, MAXP * MAXS)) {
    const [a, b] = k.split('|'), v = r.mar[k] || {};
    if (!D[a] || !D[b] || !D[a].s.includes(b)) continue;
    const o = {}; if (['ca', 'ke', 'thu'].includes(v.r)) o.r = v.r; if (['ly', 'goa'].includes(v.st)) o.st = v.st;
    if (o.r || o.st) d.mar[mk(a, b)] = o;
  }
  return d;
}

/* ---------------- Lưu nháp ---------------- */
function save() {
  clearTimeout(save.t);
  save.t = setTimeout(() => {
    if (dirty) histAdd('auto');
    const st = { doc, dirty, expAt, editAt, demo: isDemo, file: fromFile, sel, closed: [...closed], bv };
    const lsSave = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); noDraft = false; } catch (e) { noDraft = true; } status(); };
    if (!idbOk) return lsSave();
    IDB.put('kv', 'draft', JSON.parse(JSON.stringify(st))).then(() => { noDraft = false; status(); try { localStorage.removeItem(KEY); } catch (e) {} }, () => { idbOk = false; lsSave(); });
  }, 300);
}
/* ---------------- Lịch sử phiên bản: bản chụp gia phả lưu trong IndexedDB của máy ----------------
   Tự chụp khi đang sửa (cách nhau ít nhất 10 phút), lúc xuất file, trước khi mở/gộp/khôi phục gia phả khác. Giữ 40 bản gần nhất. */
const HMAX = 40, HGAP = 10 * 60e3;
let lastHist = { t: 0, j: '' };
function histAdd(why, force) {
  if (!idbOk || doc.ro || !Object.keys(P).length) return Promise.resolve();
  const j = JSON.stringify(doc);
  if (j === lastHist.j || (!force && Date.now() - lastHist.t < HGAP)) return Promise.resolve();
  lastHist = { t: Date.now(), j };
  return IDB.add('hist', { t: Date.now(), why, name: doc.name, n: Object.keys(P).length, doc: j })
    .then(() => IDB.keys('hist')).then(ks => Promise.all(ks.slice(0, Math.max(0, ks.length - HMAX)).map(k => IDB.del('hist', k)))).catch(() => {});
}
async function histList() {
  if (!idbOk) return null;
  const [ks, vs] = await Promise.all([IDB.keys('hist'), IDB.all('hist')]);
  return ks.map((k, i) => ({ k, t: vs[i].t, why: vs[i].why, name: vs[i].name, n: vs[i].n, same: vs[i].doc === JSON.stringify(doc) })).reverse();
}
async function histRestore(k) {
  const e = await IDB.get('hist', k); if (!e) return false;
  const d = clean(JSON.parse(e.doc), { refs: true });
  for (const p of Object.values(d.people)) if (p.ph && !PHB[p.ph]) { let b = null; try { b = await IDB.get('ph', p.ph); } catch (_) {} if (b instanceof Blob) keepPhoto(p.ph, b); else p.ph = ''; }
  await histAdd('restore', true);
  setDoc(d, { dirty: true, keepHist: true }); setView('tree');
  return true;
}
function status() {
  const n = Object.keys(P).length;
  $('ttlName').textContent = doc.name || (n ? 'Gia phả chưa đặt tên' : 'Gia phả');
  const home = atStart || !n;                     // trang chung: tiêu đề chung, không hiện tên gia phả đang làm
  document.title = home ? 'Gia phả dòng họ 🌳' : (doc.name || 'Gia phả') + ' 🌳';
  document.body.classList.toggle('atstart', home);
  const dot = $('dot'), st = $('stat');
  document.body.classList.toggle('ro', !!doc.ro);
  if (!n) { dot.className = ''; st.textContent = 'Chưa có dữ liệu'; return; }
  const cnt = n + ' người';
  if (doc.ro) { dot.className = 'ok'; st.textContent = cnt + ' · Bản chỉ xem, không sửa được'; return; }
  if (noDraft) { dot.className = ''; st.textContent = cnt + ' · Không lưu nháp được, nhớ xuất file'; return; }
  if (!idbOk && Object.values(P).some(p => p.ph)) { dot.className = ''; st.textContent = cnt + ' · Ảnh chưa được lưu nháp, nhớ xuất file'; return; }
  if (dirty) { dot.className = ''; st.textContent = cnt + ' · Có thay đổi chưa xuất ra file'; }
  else { dot.className = 'ok'; st.textContent = cnt + (expAt ? ' · Đã xuất file lúc ' + new Date(expAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : ' · Khớp với file đã mở'); }
}
/* thay gia phả: ảnh của gia phả cũ bỏ khỏi nháp, ảnh của gia phả mới (nếu có) ghi vào */
function setDoc(d, opt) {
  if (!(opt && opt.keepHist)) histAdd('swap', true);
  // ảnh cũ vẫn giữ trong máy cho lịch sử phiên bản, khi tải lại trang mới dọn ảnh không còn ai dùng
  if (idbOk) Promise.all(Object.values(d.people).filter(p => p.ph && PHB[p.ph]).map(p => IDB.put('ph', p.ph, PHB[p.ph].blob))).catch(() => {});
  doc = d; P = doc.people; sel = null; closed = new Set(); undo = []; redo = []; bv = null; hl = null;
  dirty = !!(opt && opt.dirty); expAt = 0; editAt = Date.now(); isDemo = !!(opt && opt.demo); fromFile = !!(opt && opt.file);
  goTree(); save(); render(); openPanel(); fit(false); $('bUndo').disabled = true;
}

/* ---------------- Hoàn tác ---------------- */
function snap() { undo.push(JSON.stringify(doc)); if (undo.length > 60) undo.shift(); redo = []; $('bUndo').disabled = false; }
function back(from, to) {
  if (!from.length) return;
  to.push(JSON.stringify(doc)); doc = JSON.parse(from.pop()); P = doc.people;
  if (sel && !P[sel]) sel = null;
  $('bUndo').disabled = !undo.length; commit(true);
}
function commit(keepPanel) { if (doc.ro) { render(); openPanel(true); return; } dirty = true; editAt = Date.now(); save(); render(); if (!keepPanel || !sel) openPanel(); else openPanel(true); }

/* ---------------- Dựng cây ----------------
   build(o): o.cw, o.ch, o.sg, o.gx, o.gy, o.lbl kích thước (mặc định là cỡ trên màn hình),
   o.root: chỉ dựng nhánh con cháu của một người, o.all: bỏ qua các nhánh đang thu gọn (khi in) */
function build(o) {
  o = o || {};
  const CW = o.cw || CW0, CH = o.ch || CH0, SG = o.sg || SG0, GX = o.gx || GX0, GY = o.gy || GY0, LBL = o.lbl ?? LBL0;
  const ids = Object.keys(P), kids = {};
  ids.forEach(i => kids[i] = []);
  ids.forEach(i => { const p = P[i]; if (p.f) kids[p.f].push(i); if (p.m) kids[p.m].push(i); });
  const noPar = i => !P[i].f && !P[i].m;
  const rank = i => P[i].g === 'm' ? 0 : P[i].g === '' ? 1 : 2;
  const pref = (a, b) => rank(a) < rank(b) || (rank(a) === rank(b) && num(a) < num(b));
  let roots = ids.filter(i => noPar(i) && !P[i].s.some(s => !noPar(s)));
  const rs = new Set(roots);
  roots = roots.filter(i => !P[i].s.some(s => rs.has(s) && pref(s, i)));
  if (o.root && P[o.root]) roots = [o.root];

  const blood = new Set(), shown = new Set(), hidden = new Set(), nodes = [], lines = [], gen = {};
  // nhánh đang thu gọn: con cháu (và vợ chồng của họ) không hiện, cũng không bị đưa ra làm cây riêng
  const hideAll = k => { if (hidden.has(k) || shown.has(k)) return; hidden.add(k); P[k].s.forEach(x => { if (!shown.has(x)) hidden.add(x); }); kids[k].forEach(hideAll); };
  function meas(id) {
    blood.add(id); shown.add(id);
    const p = P[id], sps = p.s.slice().sort((a, b) => RORD[mar(id, a).r || ''] - RORD[mar(id, b).r || '']);
    sps.forEach(s => shown.add(s));
    let ks = kids[id].filter(k => !blood.has(k));
    const t = { id, sps, kids: [], hid: 0, all: ks.length };
    if (!o.all && closed.has(id) && ks.length) { t.hid = ks.length; ks.forEach(hideAll); ks = []; }
    const other = k => { const q = P[k], x = q.f === id ? q.m : q.f, j = sps.indexOf(x); return j < 0 ? 99 : j; };
    ks.sort((a, b) => other(a) - other(b) || (P[a].o || 99) - (P[b].o || 99) || (yr(P[a].b) || 9999) - (yr(P[b].b) || 9999) || num(a) - num(b));
    ks.forEach(k => blood.add(k));
    t.kids = ks.map(meas);
    t.bw = (1 + sps.length) * CW + sps.length * SG;
    t.kw = t.kids.reduce((a, c) => a + c.w, 0) + GX * Math.max(0, t.kids.length - 1);
    t.w = Math.max(t.bw, t.kw);
    t.n = 1 + t.kids.reduce((a, c) => a + c.n, 0);
    return t;
  }
  function place(t, x, depth) {
    const bx = x + (t.w - t.bw) / 2, y = depth * (CH + GY);
    nodes.push({ id: t.id, x: bx, y, sp: false, tog: t.all, hid: t.hid });
    if (gen[t.id] === undefined) gen[t.id] = depth;
    t.sps.forEach((s, i) => {
      const sx = bx + (i + 1) * (CW + SG), ly = mar(t.id, s).st === 'ly';
      nodes.push({ id: s, x: sx, y, sp: true, of: t.id });
      if (gen[s] === undefined) gen[s] = depth;
      lines.push(i === 0
        ? { c: 'lsp' + (ly ? ' ly' : ''), d: `M${bx + CW} ${y + CH / 2}H${sx}` }
        : { c: 'lsp' + (ly ? ' ly' : ''), d: `M${bx + CW / 2} ${y}C${bx + CW / 2} ${y - 30} ${sx + CW / 2} ${y - 30} ${sx + CW / 2} ${y}` });
      // ly hôn: hai vạch chéo cắt ngang đường nối vợ chồng (ký hiệu quen dùng trong phả đồ)
      if (ly) {
        const mx = i === 0 ? bx + CW + SG / 2 : (bx + sx + CW) / 2, my = i === 0 ? y + CH / 2 : y - 22.5;
        lines.push({ c: 'lsx', d: `M${mx - 6} ${my + 7}L${mx - 1} ${my - 7}M${mx + 1} ${my + 7}L${mx + 6} ${my - 7}` });
      }
    });
    let cx = x + (t.w - t.kw) / 2;
    for (const k of t.kids) {
      const kx = place(k, cx, depth + 1), q = P[k.id], x2 = q.f === t.id ? q.m : q.f, j = t.sps.indexOf(x2);
      let ox, oy;
      if (j >= 0) { ox = bx + (j + 1) * (CW + SG) - SG / 2; oy = y + CH / 2; }
      else { ox = bx + CW / 2; oy = y + CH; }
      const bus = y + CH + GY / 2 + (j > 0 ? j * 5 : 0), ky = (depth + 1) * (CH + GY);
      lines.push({ c: 'ln' + (q.ad ? ' ad' : ''), d: `M${ox} ${oy}V${bus}H${kx}V${ky}` });
      cx += k.w + GX;
    }
    return bx + CW / 2;
  }
  const trees = [], top = new Set();
  const go = r => { top.add(r); const t = meas(r); trees.push(t); };
  roots.forEach(go);
  // ai chưa hiện (dữ liệu lạ) thì đưa lên làm gốc riêng để không mất người
  if (!o.root) for (const id of ids) {
    if (shown.has(id) || hidden.has(id)) continue;
    let tp = id; const seen = new Set();
    while (!seen.has(tp)) { seen.add(tp); const p = P[tp], up = [p.f, p.m].find(k => k && !shown.has(k)); if (!up) break; tp = up; }
    go(tp);
  }
  trees.sort((a, b) => b.n - a.n);
  let x = LBL, depthMax = 0;
  const depth = t => 1 + Math.max(0, ...t.kids.map(depth));
  for (const t of trees) { place(t, x, 0); x += t.w + GX * 3; depthMax = Math.max(depthMax, depth(t)); }
  const W = Math.max(x - GX * 3, LBL), H = depthMax * (CH + GY) - GY;
  return { nodes, lines, gen, W, H, rows: depthMax, kids, top, CW, CH, GY, rowGen: r => r };
}
/* cây tổ tiên của một người: người đó ở dưới cùng, cha mẹ ở trên, ông bà ở trên nữa */
function buildUp(id, o) {
  o = o || {};
  const CW = o.cw || CW0, CH = o.ch || CH0, GX = o.gx || GX0, GY = o.gy || GY0, LBL = o.lbl ?? LBL0;
  const seen = new Set();
  function meas(i) {
    seen.add(i);
    const ps = [P[i].f, P[i].m].filter(k => k && P[k] && !seen.has(k)).map(meas);
    const pw = ps.reduce((a, c) => a + c.w, 0) + GX * Math.max(0, ps.length - 1);
    return { id: i, ps, pw, w: Math.max(CW, pw), d: 1 + Math.max(0, ...ps.map(c => c.d)) };
  }
  const t = meas(id), rows = t.d, nodes = [], lines = [];
  const Y = dep => (rows - 1 - dep) * (CH + GY);
  function place(n, x, dep) {
    const nx = x + (n.w - CW) / 2, y = Y(dep);
    nodes.push({ id: n.id, x: nx, y, sp: false });
    let cx = x + (n.w - n.pw) / 2;
    for (const c of n.ps) {
      const px = place(c, cx, dep + 1);
      lines.push({ c: 'ln', d: `M${nx + CW / 2} ${y}V${y - GY / 2}H${px}V${Y(dep + 1) + CH}` });
      cx += c.w + GX;
    }
    return nx + CW / 2;
  }
  place(t, LBL, 0);
  const full = L0 || build({ all: true }), g = full.gen[id] ?? 0;
  return { nodes, lines, gen: full.gen, W: LBL + t.w, H: rows * (CH + GY) - GY, rows, kids: full.kids, top: full.top, CW, CH, GY, rowGen: r => g - (rows - 1 - r) };
}

/* ảnh tròn trên thẻ; chưa có ảnh thì hiện chữ cái đầu của tên gọi (chữ cuối trong họ tên) */
function initial(id) { const w = P[id].n.trim().split(/\s+/).pop() || ''; return [...w][0] ? [...w][0].toUpperCase() : '?'; }
function avatar(id, big) {
  const u = phUrl(P[id].ph);
  return `<span class="av${P[id].dead ? ' dd' : ''}${big ? ' big' : ''}">${u ? `<img src="${u}" alt="" draggable="false">` : `<i>${esc(initial(id))}</i>`}</span>`;
}
function render() {
  if (bv && !P[bv.id]) bv = null;
  L0 = build();
  if (!bv) L = L0;
  else if (bv.t === 'up') L = buildUp(bv.id);
  else { L = build({ root: bv.id }); const g = L0.gen[bv.id] ?? 0; L.rowGen = r => g + r; L.gen = L0.gen; L.kids = L0.kids; L.top = L0.top; }
  const g0 = doc.g0 || 1, cv = $('cv');
  let h = `<svg width="${L.W}" height="${Math.max(L.H, 1)}">${L.lines.map(l => `<path class="${l.c}" d="${l.d}"/>`).join('')}</svg>`;
  for (let r = 0; r < L.rows; r++) h += `<div class="gl" style="left:0;top:${r * (CH + GY0) + CH / 2 - 7}px">Đời ${g0 + L.rowGen(r)}</div>`;
  const bn = $('bvBar');
  if (bv) { bn.hidden = false; $('bvTxt').textContent = (bv.t === 'up' ? 'Đang xem tổ tiên của ' : 'Đang xem con cháu của ') + nm(bv.id); } else bn.hidden = true;
  if (hl && !hl.ids.every(id => P[id])) hl = null;
  const hs = new Set(hl ? hl.ids : []);
  $('hlBar').hidden = !hl; if (hl) $('hlTxt').textContent = hl.txt;
  cv.classList.toggle('hlon', !!hl);
  if (hl) {                          // đường nối các người trên đường quan hệ
    const pos = {}; L.nodes.forEach(n => pos[n.id] = [n.x + CW / 2, n.y + CH / 2]);
    const pts = hl.ids.map(id => pos[id]).filter(Boolean);
    let d = ''; pts.forEach(([x, y], i) => { if (!i) { d = `M${x} ${y}`; return; } const [px, py] = pts[i - 1]; d += py === y ? `H${x}` : `V${(py + y) / 2}H${x}V${y}`; });
    h += `<svg class="hlp" width="${L.W}" height="${Math.max(L.H, 1)}"><path d="${d}"/></svg>`;
  }
  const cl = chiOn ? chiList() : [];
  for (const n of L.nodes) {
    const p = P[n.id], y = years(p), ch = chiOn && chiOf(n.id), ci = ch ? cl.indexOf(ch.n) : -1;
    h += `<button type="button" class="pc ${p.g}${n.sp ? ' sp' : ''}${p.dead ? ' dead' : ''}${n.id === sel ? ' on' : ''}${ci >= 0 ? ' ch' : ''}${hs.has(n.id) ? ' hl' : ''}" data-id="${n.id}" style="left:${n.x}px;top:${n.y}px${ci >= 0 ? ';--chi:' + CHIC[ci % CHIC.length] : ''}"${ch ? ` title="${esc(ch.n)}"` : ''}>` + avatar(n.id) +
      `<span class="tx"><b class="${p.n.trim() ? '' : 'no'}">${esc(nm(n.id))}</b>${p.dead ? `<span>${SEAL}${esc(y)}</span>${age(p) ? `<span class="ht">${age(p)}</span>` : ''}` : y || p.a ? `<span>${esc(y || p.a)}</span>` : ''}</span></button>`;
    const tag = n.sp && marTag(n.id, n.of);
    if (tag) h += `<span class="mt${mar(n.id, n.of).st === 'ly' ? ' ly' : ''}" style="left:${n.x + 10}px;top:${n.y - 10}px">${esc(tag)}</span>`;
    if (n.tog) h += `<button type="button" class="tg${n.hid ? ' cl' : ''}" data-tg="${n.id}" style="left:${n.x + 8}px;top:${n.y + CH + 6}px" title="${n.hid ? 'Mở nhánh' : 'Thu gọn nhánh'}">${n.hid ? '▸ ' + n.hid + ' con' : '▾'}</button>`;
  }
  cv.innerHTML = h;
  $('lgChi').innerHTML = cl.map((c, i) => `<span><i class="lc" style="background:${CHIC[i % CHIC.length]}"></i>${esc(c)}</span>`).join('');
  cv.style.width = L.W + 'px'; cv.style.height = L.H + 'px';
  $('start').hidden = !!Object.keys(P).length && !atStart;
  startInfo(); HK.nav && HK.nav();
  if (view === 'list') renderList();
  status();
}

/* ---------------- Danh sách theo đời ---------------- */
function relText(id) {
  const p = P[id], par = [p.f, p.m].filter(Boolean);
  if (par.length) return (p.ad ? 'Con nuôi ' : 'Con ') + par.map(k => (title(k) ? title(k) + ' ' : '') + nm(k)).join(' và ');
  const who = k => (title(k) ? title(k) + ' ' : '') + nm(k);
  const tg = (s, o) => { const t = marTag(s, o); return t ? ' (' + t.toLowerCase() + ')' : ''; };
  if (p.s.length && L.top.has(id)) return (p.g === 'f' ? 'Chồng: ' : p.g === 'm' ? 'Vợ: ' : 'Vợ/chồng: ') + p.s.map(k => who(k) + tg(k, id)).join(', ');
  if (p.s.length) return (p.g === 'f' ? 'Vợ ' : p.g === 'm' ? 'Chồng ' : 'Vợ/chồng ') + who(p.s[0]) + tg(id, p.s[0]);
  return '';
}
function renderList() {
  const g0 = doc.g0 || 1, by = {}, q = fold($('q').value.trim());
  Object.keys(P).forEach(id => { if (q && !fold([P[id].n, P[id].a, P[id].h, P[id].tu, P[id].hieu].join(' ')).includes(q)) return; const g = L.gen[id] ?? 0; (by[g] = by[g] || []).push(id); });
  const pos = {}; L.nodes.forEach((n, i) => { if (pos[n.id] === undefined) pos[n.id] = i; });
  const gs = Object.keys(by).map(Number).sort((a, b) => a - b);
  $('listIn').innerHTML = gs.length ? gs.map(g => `<h3>Đời ${g0 + g}<small>${by[g].length} người</small></h3>` + by[g].sort((a, b) => (pos[a] ?? 1e9) - (pos[b] ?? 1e9)).map(id => {
    const p = P[id], sp = !p.f && !p.m && p.s.length, y = years(p);
    return `<button type="button" class="row ${p.g}${sp ? ' sp' : ''}${p.dead ? ' dead' : ''}${id === sel ? ' on' : ''}" data-id="${id}">${p.dead ? SEAL : ''}<div><b>${esc(nm(id))}</b>${p.a ? ` <small style="display:inline">(${esc(p.a)})</small>` : ''}<small>${esc(relText(id))}</small></div>${y ? `<em>${esc(y)}${age(p) ? `<br><span class="ht">${age(p)}</span>` : ''}</em>` : ''}</button>`;
  }).join('')).join('') : `<p class="empty">${q ? 'Không tìm thấy ai tên như vậy.' : 'Chưa có ai trong gia phả.'}</p>`;
}

/* ---------------- Bảng chi tiết ---------------- */
function openPanel(keepScroll) {
  const pn = $('panel');
  if (!sel || !P[sel]) { pn.hidden = true; sel = null; mark(); pnState(); return; }
  const p = P[sel], g0 = doc.g0 || 1, gen = L.gen[sel], st = keepScroll ? pn.scrollTop : 0;
  const link = k => `<a data-go="${k}">${esc((title(k) ? title(k) + ' ' : '') + nm(k))}</a>`;
  const kids = (L.kids[sel] || []).slice().sort((a, b) => (P[a].o || 99) - (P[b].o || 99) || num(a) - num(b));
  const rel = [];
  if (p.f || p.m) rel.push((p.ad ? 'Con nuôi của ' : 'Con của ') + [p.f, p.m].filter(Boolean).map(link).join(' và '));
  if (p.s.length) rel.push((p.g === 'f' ? 'Chồng: ' : p.g === 'm' ? 'Vợ: ' : 'Vợ/chồng: ') + p.s.map(k => link(k) + (marTag(k, sel) ? ' <small>(' + esc(marTag(k, sel).toLowerCase()) + ')</small>' : '')).join(', '));
  // hôn nhân: thứ bậc và tình trạng của từng cuộc hôn nhân
  const marHtml = p.s.length ? `<div class="mar w"><label>Hôn nhân</label>${p.s.map(k => {
    const m = mar(sel, k), wife = P[k].g !== 'm', opt = (v, t, cur) => `<option value="${v}"${cur === v ? ' selected' : ''}>${t}</option>`;
    const ranks = wife ? [['', 'Không ghi thứ bậc'], ['ca', 'Vợ cả (chính thất)'], ['ke', 'Vợ kế (kế thất)'], ['thu', 'Vợ thứ (thứ thất)']] : [['', 'Không ghi thứ bậc'], ['ca', 'Chồng trước'], ['ke', 'Chồng sau']];
    return `<div class="mr"><b>${esc((title(k) ? title(k) + ' ' : '') + nm(k))}</b>
      <select data-mar="${k}" data-f="r" aria-label="Thứ bậc">${ranks.map(([v, t]) => opt(v, t, m.r || '')).join('')}</select>
      <select data-mar="${k}" data-f="st" aria-label="Tình trạng">${opt('', 'Đang chung sống', m.st || '')}${opt('ly', 'Đã ly hôn', m.st || '')}${opt('goa', 'Góa (một người đã mất)', m.st || '')}</select></div>`;
  }).join('')}</div>` : '';
  if (kids.length) rel.push('Con: ' + kids.map(k => `<a data-go="${k}">${esc(nm(k))}</a>`).join(', '));
  // cha/mẹ còn lại: chọn trong số vợ/chồng của người cha (hoặc mẹ) thuộc dòng họ
  let other = '';
  const anchor = p.f && !(p.m && (P[p.m].f || P[p.m].m) && !(P[p.f].f || P[p.f].m)) ? p.f : p.m;
  if (anchor && P[anchor].s.length) {
    const slot = anchor === p.f ? 'm' : 'f', cur = p[slot];
    other = `<label class="w">${slot === 'm' ? 'Mẹ' : 'Cha'} (${esc(title(anchor) || '')} ${esc(nm(anchor))} có ${P[anchor].s.length} ${slot === 'm' ? 'vợ' : 'chồng'})<select data-k="${slot}"><option value="">Chưa rõ</option>${P[anchor].s.map(k => `<option value="${k}"${k === cur ? ' selected' : ''}>${esc(nm(k))}</option>`).join('')}</select></label>`;
  }
  const [gd, gm] = (p.gio || '/').split('/');
  const sel30 = (n, v, lb) => `<select data-gio="${lb}" aria-label="${lb === 'd' ? 'Ngày' : 'Tháng'} giỗ"><option value="">${lb === 'd' ? 'Ngày' : 'Tháng'}</option>${Array.from({ length: n }, (_, i) => `<option${+v === i + 1 ? ' selected' : ''}>${i + 1}</option>`).join('')}</select>`;
  const sp = p.g === 'm' ? 'Vợ' : p.g === 'f' ? 'Chồng' : 'Vợ/Chồng';
  if (doc.ro) {
    const c = chiOf(sel), row = (t, v) => v ? `<dt>${t}</dt><dd>${esc(v)}</dd>` : '';
    pn.innerHTML = `
    <div class="ph"><h2 id="pName">${esc(nm(sel))}</h2><button class="x" type="button" id="pClose" aria-label="Đóng">✕</button></div>
    <div class="pp"><button type="button" class="pimg${p.dead ? ' dd' : ''}" id="pImg" aria-label="Xem ảnh lớn"${phUrl(p.ph) ? '' : ' disabled'}>${phUrl(p.ph) ? `<img src="${phUrl(p.ph)}" alt="Ảnh ${esc(nm(sel))}">` : `<i>${esc(initial(sel))}</i><small>Chưa có ảnh</small>`}</button></div>
    <div class="rel">${gen !== undefined ? `<span class="g">Đời ${g0 + gen}</span>` : ''}<span class="st">${p.dead ? 'Đã mất' + (age(p) ? ' · ' + age(p).toLowerCase() : '') : 'Còn sống'}</span><br>${rel.join('<br>')}</div>
    <div class="add"><button class="btn" type="button" data-add="center">◎ Tìm trên cây</button>
      <button class="btn" type="button" data-bv="down"${(L0.kids[sel] || []).length ? '' : ' disabled'}>⬇ Con cháu</button>
      <button class="btn" type="button" data-bv="up"${p.f || p.m ? '' : ' disabled'}>⬆ Tổ tiên</button></div>
    ${hook('panel', sel)}
    <dl class="ro">${row('Tên thường gọi', p.a)}${row('Con thứ', p.o || '')}${row('Giới tính', p.g === 'm' ? 'Nam' : p.g === 'f' ? 'Nữ' : '')}${row('Sinh', p.b)}${row('Mất', p.dead ? p.d : '')}${row('Ngày giỗ', p.dead && p.gio ? p.gio.replace('/', ' tháng ') + ' âm lịch' : '')}${row('Nơi an táng', p.dead ? p.bur : '')}${row('Tên húy', p.h)}${row('Tên tự', p.tu)}${row('Thụy hiệu', p.hieu)}${row('Chi, ngành', c ? c.n : '')}${row('Con nuôi', p.ad ? 'Có' : '')}${row('Ghi chú', p.x)}</dl>`;
    pn.hidden = false; pn.scrollTop = st; mark(); pnState(); return;
  }
  pn.innerHTML = `
    <div class="ph"><h2 id="pName">${esc(nm(sel))}</h2><button class="x" type="button" id="pClose" aria-label="Đóng">✕</button></div>
    <div class="fm fm1"><label class="w">Họ và tên<input type="text" data-k="n" maxlength="${LIM.n}" value="${esc(p.n)}" placeholder="Ví dụ: Nguyễn Văn An" autocomplete="off" enterkeyhint="done"></label></div>
    <div class="add">
      <button class="btn" type="button" data-add="f"${p.f ? ' disabled' : ''}>＋ Cha</button>
      <button class="btn" type="button" data-add="m"${p.m ? ' disabled' : ''}>＋ Mẹ</button>
      <button class="btn" type="button" data-add="s"${p.s.length >= MAXS ? ' disabled' : ''}>＋ ${sp}</button>
      <button class="btn" type="button" data-add="son">＋ Con trai</button>
      <button class="btn" type="button" data-add="dau">＋ Con gái</button>
      <button class="btn" type="button" data-add="center">◎ Tìm trên cây</button>
    </div>
    ${hook('panel', sel)}
    <div class="pp"><button type="button" class="pimg${P[sel].dead ? ' dd' : ''}" id="pImg" aria-label="${phUrl(p.ph) ? 'Xem ảnh lớn' : 'Thêm ảnh'}">${phUrl(p.ph) ? `<img src="${phUrl(p.ph)}" alt="Ảnh ${esc(nm(sel))}">` : `<i>${esc(initial(sel))}</i><small>Chưa có ảnh</small>`}</button>
      <div class="pbt"><button class="btn" type="button" id="phAdd">📷 ${phUrl(p.ph) ? 'Đổi ảnh' : 'Thêm ảnh'}</button>${phUrl(p.ph) ? '<button class="btn" type="button" id="phDel">Xoá ảnh</button>' : ''}<span class="note">Ảnh được lưu đủ nét để in phả đồ treo tường.</span></div></div>
    <div class="rel">${gen !== undefined ? `<span class="g">Đời ${g0 + gen}</span>` : ''}<span class="st">${p.dead ? 'Đã mất' + (age(p) ? ' · ' + age(p).toLowerCase() : '') : 'Còn sống'}</span><br>${rel.join('<br>')}</div>
    <div class="fm">
      <label>Tên thường gọi<input type="text" data-k="a" maxlength="${LIM.a}" value="${esc(p.a)}" placeholder="Cụ Cả, ông Hai…" autocomplete="off"></label>
      <label>Con thứ<input type="number" data-k="o" min="0" max="99" inputmode="numeric" value="${p.o || ''}" placeholder="1, 2…"></label>
      <label class="w">Chi, ngành<input type="text" data-k="chi" maxlength="${LIM.chi}" value="${esc(p.chi)}" list="chiDl" placeholder="${(() => { const c = chiOf(sel); return c && c.from !== sel ? esc('Đang thuộc ' + c.n + ' (theo ' + nm(c.from) + ')') : 'Ví dụ: Chi Giáp, Ngành trưởng'; })()}" autocomplete="off"><datalist id="chiDl">${chiList().map(c => `<option value="${esc(c)}">`).join('')}</datalist><span class="note">Chỉ cần ghi ở người đứng đầu chi, con cháu tự thuộc chi đó.</span></label>
      <div class="w"><label>Giới tính</label><div class="rad"><label><input type="radio" name="g" value="m"${p.g === 'm' ? ' checked' : ''}><span>Nam</span></label><label><input type="radio" name="g" value="f"${p.g === 'f' ? ' checked' : ''}><span>Nữ</span></label></div></div>
      <label class="w">Sinh<input type="text" data-k="b" maxlength="${LIM.b}" value="${esc(p.b)}" placeholder="Năm hoặc ngày sinh, ví dụ 1950 hoặc 12/3/1950" autocomplete="off"></label>
      <label class="w chk"><input type="checkbox" data-k="dead"${p.dead ? ' checked' : ''}> Đã mất</label>
      ${p.dead ? `
      <label class="w">Mất<input type="text" data-k="d" maxlength="${LIM.d}" value="${esc(p.d)}" placeholder="Năm hoặc ngày mất" autocomplete="off"></label>
      <div class="w"><label>Ngày giỗ (âm lịch)</label><div class="gio">${sel30(30, gd, 'd')}${sel30(12, gm, 'm')}</div></div>
      <label class="w">Nơi an táng<input type="text" data-k="bur" maxlength="${LIM.bur}" value="${esc(p.bur)}" placeholder="Nghĩa trang, xứ đồng…" autocomplete="off"></label>` : ''}
      <details class="w old"${p.h || p.tu || p.hieu ? ' open' : ''}><summary>Tên húy, tên tự, thụy hiệu</summary><div class="fm">
        <label>Tên húy<input type="text" data-k="h" maxlength="${LIM.h}" value="${esc(p.h)}" placeholder="Tên kiêng gọi" autocomplete="off"></label>
        <label>Tên tự<input type="text" data-k="tu" maxlength="${LIM.tu}" value="${esc(p.tu)}" placeholder="Tên chữ đặt khi trưởng thành" autocomplete="off"></label>
        <label class="w">Thụy hiệu<input type="text" data-k="hieu" maxlength="${LIM.hieu}" value="${esc(p.hieu)}" placeholder="Tên đặt sau khi mất, ví dụ Phúc Thiện" autocomplete="off"></label>
      </div></details>
      ${marHtml}
      ${other}
      ${p.f || p.m ? `<label class="w chk"><input type="checkbox" data-k="ad"${p.ad ? ' checked' : ''}> Là con nuôi</label>` : ''}
      <label class="w">Ghi chú<textarea data-k="x" maxlength="${LIM.x}" placeholder="Tiểu sử, công đức, nghề nghiệp, quê quán…">${esc(p.x)}</textarea></label>
    </div>
    <div class="add two">
      <button class="btn" type="button" data-bv="down"${(L0.kids[sel] || []).length ? '' : ' disabled'}>⬇ Chỉ xem con cháu</button>
      <button class="btn" type="button" data-bv="up"${p.f || p.m ? '' : ' disabled'}>⬆ Chỉ xem tổ tiên</button>
    </div>
    <button class="btn del" type="button" id="pDel">Xoá người này</button>`;
  pn.hidden = false; pn.scrollTop = st;
  mark(); pnState();
}
/* đang mở khung sửa: trên điện thoại thu gọn thanh trên để cây còn chỗ */
function pnState() { document.body.classList.toggle('pnopen', !$('panel').hidden); }
new MutationObserver(pnState).observe($('panel'), { attributes: true, attributeFilter: ['hidden'] });
/* Enter trong ô chữ một dòng: xong, cất bàn phím (điện thoại) */
$('panel').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input[type=text]')) { e.preventDefault(); e.target.blur(); } });
function mark() {
  document.querySelectorAll('.pc.on,.row.on').forEach(e => e.classList.remove('on'));
  if (sel) document.querySelectorAll(`[data-id="${sel}"]`).forEach(e => e.classList.add('on'));
}
function pick(id, center) {
  sel = id; openPanel(); save();
  if (center) { if (view === 'tree') focusOn(id); else { const r = document.querySelector(`.row[data-id="${id}"]`); r && r.scrollIntoView({ block: 'center', behavior: 'smooth' }); } }
}

/* thêm người */
function add(kind) {
  const p = P[sel];
  if (kind === 'center') { focusOn(sel); if (matchMedia('(max-width:760px)').matches) $('panel').hidden = true; return; }
  window.stat?.('gia-pha/them-nguoi');
  snap();
  const id = 'p' + (doc.next++), q = person();
  if (kind === 'f') { q.g = 'm'; p.f = id; if (p.m && P[p.m].s.length < MAXS) { q.s.push(p.m); P[p.m].s.push(id); } }
  if (kind === 'm') { q.g = 'f'; p.m = id; if (p.f && P[p.f].s.length < MAXS) { q.s.push(p.f); P[p.f].s.push(id); } }
  if (kind === 's') { q.g = p.g === 'm' ? 'f' : p.g === 'f' ? 'm' : ''; q.s.push(sel); p.s.push(id); }
  if (kind === 'son' || kind === 'dau') {
    q.g = kind === 'son' ? 'm' : 'f';
    const asMom = p.g === 'f';
    q[asMom ? 'm' : 'f'] = sel;
    if (p.s.length) q[asMom ? 'f' : 'm'] = p.s[p.s.length - 1];
    q.o = (L.kids[sel] || []).length + 1;
    closed.delete(sel);
  }
  P[id] = q; sel = id;
  commit();
  focusOn(id);
  const inp = $('panel').querySelector('[data-k="n"]'); inp && inp.focus({ preventScroll: true });
}
function del() {
  const p = P[sel], k = (L.kids[sel] || []).length;
  if (!confirm(`Xoá "${nm(sel)}" khỏi gia phả?` + (k ? `\n\n${k} người con vẫn được giữ, nhưng sẽ không còn nối với người này.` : '') + '\n\nCó thể bấm Hoàn tác (↶) để lấy lại.')) return;
  snap();
  for (const id in P) { const q = P[id]; if (q.f === sel) q.f = ''; if (q.m === sel) q.m = ''; q.s = q.s.filter(x => x !== sel); }
  for (const k of Object.keys(doc.mar)) if (k.split('|').includes(sel)) delete doc.mar[k];
  delete P[sel]; closed.delete(sel); sel = null;
  commit();
}

/* sửa trong bảng: chụp bản hoàn tác một lần cho mỗi lần vào ô */
let snapped = null;
$('panel').addEventListener('focusin', e => { const k = e.target.dataset && (e.target.dataset.k || e.target.dataset.gio); if (k && snapped !== e.target) { snap(); snapped = e.target; } });
$('panel').addEventListener('focusout', () => { snapped = null; });
let rt = 0;
function softRender() { clearTimeout(rt); rt = setTimeout(() => { render(); mark(); }, 150); }
$('panel').addEventListener('input', e => {
  const t = e.target, k = t.dataset.k, p = P[sel];
  if (!p) return;
  if (k && t.type !== 'checkbox' && t.tagName !== 'SELECT') {
    p[k] = k === 'o' ? clamp(int(t.value), 0, 99) : str(t.value, LIM[k] || 80);
    if (k === 'n') $('pName').textContent = nm(sel);
    if (k === 'chi') p.chi = p.chi.trimStart();
    dirty = true; save(); softRender();
  }
});
$('panel').addEventListener('change', e => {
  const t = e.target, p = P[sel];
  if (!p) return;
  if (t.name === 'g') { if (snapped !== t) snap(); p.g = t.value; snapped = null; commit(true); return; }
  if (t.type === 'checkbox') { if (snapped !== t) snap(); p[t.dataset.k] = t.checked; snapped = null; commit(true); return; }
  if (t.dataset.gio) { const s = $('panel').querySelectorAll('[data-gio]'); const d = s[0].value, m = s[1].value; p.gio = d && m ? d + '/' + m : ''; dirty = true; save(); return; }
  if (t.dataset.mar) {
    if (snapped !== t) snap(); snapped = null;
    const key = mk(sel, t.dataset.mar), o = Object.assign({}, doc.mar[key]);
    if (t.value) o[t.dataset.f] = t.value; else delete o[t.dataset.f];
    if (o.r || o.st) doc.mar[key] = o; else delete doc.mar[key];
    commit(true); return;
  }
  if (t.tagName === 'SELECT' && t.dataset.k) { p[t.dataset.k] = t.value; commit(true); }
});
$('panel').addEventListener('click', e => {
  const t = e.target.closest('button,a'); if (!t) return;
  if (t.id === 'pClose') { sel = null; openPanel(); save(); }
  else if (t.id === 'pDel') del();
  else if (t.id === 'phAdd' || (t.id === 'pImg' && !phUrl(P[sel].ph))) $('phFile').click();
  else if (t.id === 'pImg') lightbox(phUrl(P[sel].ph), nm(sel));
  else if (t.id === 'phDel') { snap(); P[sel].ph = ''; commit(true); }
  else if (t.dataset.add) add(t.dataset.add);
  else if (t.dataset.bv) setBranch({ t: t.dataset.bv, id: sel });
  else if (t.dataset.go) pick(t.dataset.go, true);
  else HK.click.forEach(f => f(t));
});

/* ---------------- Kéo, phóng to ---------------- */
const vp = $('vp'), cv = $('cv');
function apply(anim) {
  cv.classList.toggle('anim', !!anim);
  cv.style.transform = `translate(${tx}px,${ty}px) scale(${sc})`;
  if (anim) { clearTimeout(apply.t); apply.t = setTimeout(() => cv.classList.remove('anim'), 480); }
}
function zoomAt(f, px, py, anim) { const ns = clamp(sc * f, .15, 2.5); f = ns / sc; tx = px - (px - tx) * f; ty = py - (py - ty) * f; sc = ns; apply(anim); }
function fit(anim) {
  if (!L || !L.nodes.length) return;
  const r = vp.getBoundingClientRect(), W = L.W + 40, H = L.H + 80;
  sc = clamp(Math.min(r.width / W, r.height / H), .15, 1);
  tx = (r.width - L.W * sc) / 2; ty = Math.max(30, (r.height - L.H * sc) / 2);
  // màn hẹp mà cây rộng: không thu quá nhỏ, đặt cụ tổ ở giữa phía trên rồi kéo sang để xem tiếp
  if (sc < .5 && r.width < 760) { sc = .5; const n = L.nodes[0]; tx = r.width / 2 - (n.x + CW / 2) * sc; ty = 24; }
  apply(anim);
}
function focusOn(id) {
  if (view !== 'tree') return;
  // mở các nhánh đang thu gọn phía trên người này
  let up = id, opened = false; const seen = new Set();
  while (up && !seen.has(up)) { seen.add(up); const p = P[up]; for (const k of [p.f, p.m]) if (k && closed.delete(k)) opened = true; up = p.f || p.m; }
  if (opened) render();
  const n = L.nodes.find(x => x.id === id); if (!n) return;
  const r = vp.getBoundingClientRect(), mob = matchMedia('(max-width:760px)').matches, pn = $('panel');
  // trên điện thoại khung sửa che nửa dưới: đặt người vào giữa phần cây còn nhìn thấy
  const vis = mob && !pn.hidden ? Math.max(120, pn.getBoundingClientRect().top - r.top) : r.height;
  if (sc < .6) sc = .8;
  if (mob && !pn.hidden) sc = Math.min(sc, (vis - 16) / (CH * 1.9), r.width / (CW * 2.3));
  tx = r.width / 2 - (n.x + CW / 2) * sc; ty = (mob ? vis * (pn.hidden ? .5 : .62) : r.height * .4) - (n.y + CH / 2) * sc;
  apply(true); mark();
  const el = cv.querySelector(`.pc[data-id="${id}"]`);
  if (el) { el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit'); }
}
/* người vừa chọn bị bảng chi tiết che thì kéo cây cho thấy */
function inView(id) {
  const el = cv.querySelector(`.pc[data-id="${id}"]`); if (!el) return;
  const a = el.getBoundingClientRect(), v = vp.getBoundingClientRect(), pn = $('panel'), mob = matchMedia('(max-width:760px)').matches;
  const bottom = mob && !pn.hidden ? pn.getBoundingClientRect().top : v.bottom;
  let dx = 0, dy = 0;
  if (a.right > v.right - 10) dx = v.right - 10 - a.right; else if (a.left < v.left + 10) dx = v.left + 10 - a.left;
  if (a.bottom > bottom - 10) dy = bottom - 10 - a.bottom; else if (a.top < v.top + 10) dy = v.top + 10 - a.top;
  if (dx || dy) { tx += dx; ty += dy; apply(true); }
}
const ptr = new Map(); let moved = false, start = null, pinch = null;
vp.addEventListener('pointerdown', e => {
  if (e.button > 0) return;
  ptr.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (ptr.size === 1) { moved = false; start = { x: e.clientX, y: e.clientY, tx, ty }; }
  if (ptr.size === 2) { const [a, b] = [...ptr.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), sc, tx, ty, cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 }; moved = true; }
});
vp.addEventListener('pointermove', e => {
  if (!ptr.has(e.pointerId)) return;
  ptr.set(e.pointerId, { x: e.clientX, y: e.clientY });
  const r = vp.getBoundingClientRect();
  if (ptr.size >= 2 && pinch) {
    const [a, b] = [...ptr.values()], d = Math.hypot(a.x - b.x, a.y - b.y), cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
    const ns = clamp(pinch.sc * d / pinch.d, .15, 2.5), f = ns / pinch.sc, px = pinch.cx - r.left, py = pinch.cy - r.top;
    sc = ns; tx = px - (px - pinch.tx) * f + (cx - pinch.cx); ty = py - (py - pinch.ty) * f + (cy - pinch.cy); apply();
    return;
  }
  if (!start) return;
  const dx = e.clientX - start.x, dy = e.clientY - start.y;
  if (!moved && Math.hypot(dx, dy) > 5) { moved = true; vp.classList.add('drag'); try { vp.setPointerCapture(e.pointerId); } catch (_) {} }
  if (moved) { tx = start.tx + dx; ty = start.ty + dy; apply(); }
});
const up = e => { ptr.delete(e.pointerId); if (ptr.size < 2) pinch = null; if (!ptr.size) { start = null; vp.classList.remove('drag'); } else if (ptr.size === 1) { const [a] = [...ptr.values()]; start = { x: a.x, y: a.y, tx, ty }; } };
vp.addEventListener('pointerup', up); vp.addEventListener('pointercancel', up);
vp.addEventListener('wheel', e => {
  e.preventDefault();
  const r = vp.getBoundingClientRect();
  if (e.ctrlKey || e.metaKey) zoomAt(Math.exp(-e.deltaY * .01), e.clientX - r.left, e.clientY - r.top);
  else { tx -= e.deltaX; ty -= e.deltaY; apply(); }
}, { passive: false });
vp.addEventListener('click', e => {
  if (moved) { moved = false; return; }
  const tg = e.target.closest('[data-tg]');
  if (tg) { const id = tg.dataset.tg; closed.has(id) ? closed.delete(id) : closed.add(id); render(); save(); return; }
  const c = e.target.closest('.pc');
  if (c) { pick(c.dataset.id); inView(c.dataset.id); }
  else if (sel) { sel = null; openPanel(); save(); }
});
const mid = () => { const r = vp.getBoundingClientRect(); return [r.width / 2, r.height / 2]; };
$('zIn').onclick = () => zoomAt(1.25, ...mid(), true);
$('zOut').onclick = () => zoomAt(.8, ...mid(), true);
$('zFit').onclick = () => fit(true);

/* xem theo nhánh */
function setBranch(b) {
  bv = b; if (b) hl = null; render(); openPanel(true); save();
  if (b) { fit(true); if (matchMedia('(max-width:760px)').matches) { $('panel').hidden = true; } }
  else if (sel) focusOn(sel); else fit(true);
}
$('bvOff').onclick = () => setBranch(null);
/* tô đường quan hệ giữa hai người (từ công cụ xưng hô) */
function setHL(ids, txt) {
  hl = ids && ids.length ? { ids, txt } : null;
  if (hl) {
    bv = null; setView('tree');
    for (const id of ids) { let up = id; const seen = new Set(); while (up && !seen.has(up)) { seen.add(up); const p = P[up]; for (const k of [p.f, p.m]) if (k) closed.delete(k); up = p.f || p.m; } }
  }
  render();
  if (!hl) return;
  sel = null; openPanel();
  const ns = L.nodes.filter(n => hl.ids.includes(n.id)); if (!ns.length) return;
  const x0 = Math.min(...ns.map(n => n.x)), x1 = Math.max(...ns.map(n => n.x)) + CW, y0 = Math.min(...ns.map(n => n.y)), y1 = Math.max(...ns.map(n => n.y)) + CH;
  const r = vp.getBoundingClientRect(), w = r.width;
  sc = clamp(Math.min((w - 60) / (x1 - x0), (r.height - 140) / (y1 - y0)), .2, 1);
  tx = (w - (x1 - x0) * sc) / 2 - x0 * sc; ty = (r.height - (y1 - y0) * sc) / 2 - y0 * sc + 20;
  apply(true);
}
$('hlOff').onclick = () => setHL(null);
/* đưa cả nhóm người (vd. cha và các con vừa thêm) vào phần cây đang nhìn thấy, không bị khung sửa che */
function showIds(ids) {
  if (view !== 'tree') return;
  const ns = L.nodes.filter(n => ids.includes(n.id)); if (!ns.length) return;
  const x0 = Math.min(...ns.map(n => n.x)), x1 = Math.max(...ns.map(n => n.x)) + CW, y0 = Math.min(...ns.map(n => n.y)), y1 = Math.max(...ns.map(n => n.y)) + CH;
  const r = vp.getBoundingClientRect(), pn = $('panel'), mob = matchMedia('(max-width:760px)').matches;
  const vis = mob && !pn.hidden ? Math.max(120, pn.getBoundingClientRect().top - r.top) : r.height;
  sc = clamp(Math.min((r.width - 40) / (x1 - x0), (vis - 40) / (y1 - y0), 1), .25, 1);
  tx = (r.width - (x1 - x0) * sc) / 2 - x0 * sc; ty = (vis - (y1 - y0) * sc) / 2 - y0 * sc;
  apply(true); mark();
}

/* ---------------- Cách xem, tìm ---------------- */
function setView(v) {
  view = v;
  $('vTree').setAttribute('aria-pressed', v === 'tree'); $('vList').setAttribute('aria-pressed', v === 'list');
  $('list').hidden = v !== 'list'; vp.hidden = $('zm').hidden = $('lg').hidden = v !== 'tree'; $('hint').hidden = v !== 'tree' || hintOff;
  if (v === 'list') renderList(); else { mark(); }
}
let hintOff = false; try { hintOff = localStorage.getItem('giapha:hint') === '0'; } catch (e) {}
$('vTree').onclick = () => setView('tree');
$('vList').onclick = () => setView('list');
$('list').addEventListener('click', e => { const r = e.target.closest('.row'); if (r) pick(r.dataset.id); });
const q = $('q'), res = $('res'); let hits = [], hi = -1;
function search() {
  const s = fold(q.value.trim());
  if (view === 'list') renderList();
  if (!s) { res.hidden = true; return; }
  hits = Object.keys(P).filter(id => fold([P[id].n, P[id].a, P[id].h, P[id].tu, P[id].hieu].join(' ')).includes(s)).slice(0, 30); hi = -1;
  res.innerHTML = hits.length ? hits.map((id, i) => `<button type="button" data-i="${i}"><b>${esc(nm(id))}</b><small>Đời ${(doc.g0 || 1) + (L.gen[id] ?? 0)}${relText(id) ? ' · ' + esc(relText(id)) : ''}</small></button>`).join('') : '<p>Không tìm thấy</p>';
  res.hidden = view === 'list' && !!hits.length ? true : false;
}
q.addEventListener('input', search);
q.addEventListener('focus', () => { if (q.value.trim()) search(); });
q.addEventListener('keydown', e => {
  if (res.hidden || !hits.length) return;
  const bs = res.querySelectorAll('button');
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); hi = (hi + (e.key === 'ArrowDown' ? 1 : -1) + hits.length) % hits.length; bs.forEach((b, i) => b.classList.toggle('on', i === hi)); bs[hi].scrollIntoView({ block: 'nearest' }); }
  if (e.key === 'Enter') { e.preventDefault(); choose(hits[Math.max(0, hi)]); }
  if (e.key === 'Escape') res.hidden = true;
});
res.addEventListener('pointerdown', e => e.preventDefault());       // giữ ô tìm không bị mất focus trước khi bấm
res.addEventListener('click', e => { const b = e.target.closest('button'); if (b) choose(hits[+b.dataset.i]); });
q.addEventListener('blur', () => setTimeout(() => res.hidden = true, 120));
function choose(id) { res.hidden = true; q.blur(); pick(id, true); }

/* ---------------- Mở, xuất file ---------------- */
function slug(s) { return fold(s).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50); }
/* ---------------- Định dạng file .giapha ----------------
   Bản 2 (đang dùng): dòng "GIAPHA-2", rồi lời nhắn đọc được (mở bằng Notepad sẽ thấy), rồi 1 byte 0,
     [1 byte cờ: bit0 có mật khẩu (chưa dùng), bit1 đã nén gzip] [12 byte IV ngẫu nhiên] [dữ liệu mã hoá AES-GCM].
     Mọi thứ trước IV là dữ liệu xác thực kèm: sửa lời nhắn hay cờ cũng bị phát hiện.
   Bản 1 (vài file thử, vẫn đọc được): "GIAPHA" [1] [cờ] [12 byte IV] [dữ liệu mã hoá], xác thực 8 byte đầu.
   Dữ liệu trước khi mã hoá: [4 byte độ dài JSON][JSON][ảnh nhị phân nối liền]; JSON.photos[mã] = [vị trí, độ dài, kiểu ảnh]
   Chìa khoá dựng từ chuỗi cố định bên dưới: chỉ trang này mở được, nhưng không phải bảo mật tuyệt đối (mã nguồn công khai).
   ĐỪNG đổi chuỗi này, nếu đổi thì mọi file đã xuất sẽ không mở được nữa. */
const MAGIC = [71, 73, 65, 80, 72, 65], FMT = 2;
const NOTE = d => `GIAPHA-${FMT}
==============================================================
 FILE GIA PHẢ
 Xuất từ trang "Gia phả online": https://duongdinhphuc.github.io/family-tree/
 Ngày xuất: ${d.toLocaleDateString('vi-VN')}

 Để xem hoặc sửa: mở trang trên, bấm "Mở file" rồi chọn file này.
 Nội dung đã được mã hoá nên chỉ trang trên mở được.
 Đừng sửa file này: sửa dù một ký tự cũng làm file không mở được nữa.
==============================================================
`;
let keyP;
const fileKey = () => keyP || (keyP = crypto.subtle.digest('SHA-256', new TextEncoder().encode('duongdinhphuc.github.io/family-tree · gia phả · khoá file v1'))
  .then(h => crypto.subtle.importKey('raw', h, 'AES-GCM', false, ['encrypt', 'decrypt'])));
const canGz = typeof CompressionStream !== 'undefined';
const gz = async (u, out) => new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(out ? new CompressionStream('gzip') : new DecompressionStream('gzip'))).arrayBuffer());
async function pack(obj, photos) {
  const idx = {}, parts = []; let off = 0;
  for (const [id, b] of Object.entries(photos)) { const u = new Uint8Array(await b.arrayBuffer()); idx[id] = [off, u.length, b.type || 'image/jpeg']; parts.push(u); off += u.length; }
  const js = new TextEncoder().encode(JSON.stringify(Object.assign({}, obj, { photos: idx })));
  const body = new Uint8Array(4 + js.length + off);
  new DataView(body.buffer).setUint32(0, js.length); body.set(js, 4);
  let at = 4 + js.length; for (const u of parts) { body.set(u, at); at += u.length; }
  const data = canGz ? await gz(body, true) : body;
  const note = new TextEncoder().encode(NOTE(new Date()).replace(/\n/g, '\r\n'));   // \r\n để Notepad cũ cũng xuống dòng đúng
  const head = new Uint8Array(note.length + 2); head.set(note); head[note.length] = 0; head[note.length + 1] = canGz ? 2 : 0;
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: head }, await fileKey(), data);
  return new Blob([head, iv, ct], { type: 'application/octet-stream' });
}
async function unpack(buf) {
  const u = new Uint8Array(buf);
  if (u.length < 8 || MAGIC.some((c, i) => u[i] !== c)) return null;                      // không phải file .giapha
  let fl, ivAt;                                                                            // vị trí byte cờ và IV
  if (u[6] === 1) fl = 7;                                                                  // bản 1
  else if (u[6] === 45) {                                                                  // "GIAPHA-<số>"
    const ver = parseInt(new TextDecoder().decode(u.slice(7, 11)), 10);
    if (!(ver <= FMT)) throw new Error('File được tạo bằng phiên bản mới hơn của trang. Hãy tải lại trang (hoặc xoá bộ nhớ đệm) rồi mở lại.');
    const z = u.subarray(0, 8192).indexOf(0);
    if (z < 0) throw new Error('File bị hỏng nên không mở được.');
    fl = z + 1;
  } else return null;
  ivAt = fl + 1;
  if (u[fl] & 1) throw new Error('File này được khoá bằng mật khẩu, trang chưa hỗ trợ mở.');
  let data;
  try { data = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.slice(ivAt, ivAt + 12), additionalData: u[6] === 1 ? u.slice(0, 8) : u.slice(0, ivAt) }, await fileKey(), u.slice(ivAt + 12))); }
  catch (e) { throw new Error('File bị hỏng hoặc đã bị sửa nên không mở được. Hãy dùng lại bản file gốc đã xuất.'); }
  if (u[fl] & 2) {
    if (typeof DecompressionStream === 'undefined') throw new Error('Trình duyệt này đã cũ, chưa mở được file gia phả. Hãy cập nhật trình duyệt rồi thử lại.');
    data = await gz(data, false);
  }
  const n = new DataView(data.buffer, data.byteOffset).getUint32(0);
  if (n > data.length - 4) throw new Error('File bị hỏng nên không mở được.');
  const obj = JSON.parse(new TextDecoder().decode(data.subarray(4, 4 + n))), base = 4 + n, photos = {};
  if (obj && obj.photos && typeof obj.photos === 'object') for (const [id, v] of Object.entries(obj.photos)) {
    if (!PH_RE.test(id) || !Array.isArray(v)) continue;
    const [o, l, t] = v;
    if (!(Number.isInteger(o) && Number.isInteger(l) && o >= 0 && l > 0 && l < 3e6 && base + o + l <= data.length) || !/^image\/(jpeg|png|webp)$/.test(t)) continue;
    photos[id] = new Blob([data.slice(base + o, base + o + l)], { type: t });
  }
  if (obj) delete obj.photos;
  return { obj, photos };
}
let busy = false;
async function exportFile(ro) {
  ro = ro === true;
  if (doc.ro) { toast('Đây là bản chỉ xem nên không xuất lại được.'); return; }
  if (!Object.keys(P).length) { toast('Gia phả chưa có ai để xuất.'); return; }
  if (busy) return;
  if (!window.crypto || !crypto.subtle) { alert('Trình duyệt này không hỗ trợ xuất file gia phả. Hãy dùng Chrome, Safari, Edge hoặc Firefox bản mới.'); return; }
  if (INAPP) { alert('Trình duyệt trong Zalo, Facebook, Messenger thường không tải được file.\n\nHãy bấm ⋯ ở góc màn hình, chọn "Mở bằng trình duyệt" (Safari hoặc Chrome) rồi xuất file. Nháp vẫn được giữ trên máy này.'); }
  busy = true; $('bSave').disabled = true;
  try {
    const photos = {};
    for (const p of Object.values(P)) if (p.ph && PHB[p.ph]) photos[p.ph] = PHB[p.ph].blob;
    const blob = await pack(Object.assign({}, doc, { saved: new Date().toISOString(), ro }), photos);
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = (slug(doc.name) || 'gia-pha') + (ro ? '-ban-chi-xem' : '') + '.giapha';
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 8000);
    window.stat?.(ro ? 'gia-pha/xuat-chi-xem' : 'gia-pha/xuat-file');
    if (ro) { toast('Đã xuất bản chỉ xem ' + a.download + '. Người nhận mở được, xem được nhưng không sửa được.', 6000); return; }
    dirty = false; expAt = Date.now(); save(); histAdd('export', true);
    const mb = blob.size > 1e6 ? ` (${(blob.size / 1e6).toFixed(1).replace('.', ',')} MB)` : '';
    toast(IOS ? 'Đã xuất file' + mb + '. Trên iPhone, file nằm trong app Tệp (Files) → Tải về.' : 'Đã xuất file ' + a.download + mb, 5000);
  } catch (e) { alert('Không xuất được file: ' + (e.message || e)); }
  finally { busy = false; $('bSave').disabled = false; }
}
function askReplace() {
  return !dirty || !Object.keys(P).length || confirm('Gia phả đang làm có thay đổi chưa xuất ra file. Mở gia phả khác sẽ thay thế nó.\n\nTiếp tục?');
}
/* đọc file gia phả: trả về { d, photos } hoặc báo lỗi (alert) rồi trả về null */
async function readGP(f) {
  if (f.size > 300e6) { alert('File quá lớn, không phải file gia phả của trang.'); return null; }
  try {
    const buf = await f.arrayBuffer();
    if (!window.crypto || !crypto.subtle) throw new Error('Trình duyệt này không mở được file gia phả. Hãy dùng Chrome, Safari, Edge hoặc Firefox bản mới.');
    const got = await unpack(buf);
    let photos = {}, d;
    if (got) { photos = got.photos; d = clean(got.obj, { photos }); }
    else {
      // file .json của bản đầu (trước khi có định dạng .giapha)
      const raw = JSON.parse(new TextDecoder().decode(buf));
      if (raw && raw.photos && typeof raw.photos === 'object') for (const [k, v] of Object.entries(raw.photos))
        if (PH_RE.test(k) && typeof v === 'string' && v.length < 4e6 && DATA_RE.test(v)) photos[k] = await (await fetch(v)).blob();
      d = clean(raw, { photos });
    }
    return { d, photos };
  } catch (e) {
    alert(e instanceof SyntaxError ? 'Không đọc được file. Hãy chọn đúng file .giapha đã xuất từ trang này.' : e.message || 'Không đọc được file.');
    return null;
  }
}
async function openFile(f) {
  if (!f) return;
  const got = await readGP(f); if (!got) return;
  const d = got.d;
  for (const p of Object.values(d.people)) if (p.ph && got.photos[p.ph]) keepPhoto(p.ph, got.photos[p.ph]);
  if (!askReplace()) return;
  setDoc(d, { file: true }); setView(view);
  window.stat?.(d.ro ? 'gia-pha/mo-ban-chi-xem' : 'gia-pha/mo-file');
  toast(`Đã mở ${d.ro ? 'bản chỉ xem của ' : ''}gia phả ${d.name ? '"' + d.name + '"' : ''} (${Object.keys(d.people).length} người).`);
}
$('bOpen').onclick = $('sOpen').onclick = () => $('file').click();
$('file').onchange = e => { openFile(e.target.files[0]); e.target.value = ''; };
$('bSave').onclick = () => exportFile();
let dragN = 0;
addEventListener('dragenter', e => { if ([...(e.dataTransfer.types || [])].includes('Files')) { dragN++; $('drop').hidden = false; } });
addEventListener('dragleave', () => { if (--dragN <= 0) { dragN = 0; $('drop').hidden = true; } });
addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', e => { e.preventDefault(); dragN = 0; $('drop').hidden = true; const f = e.dataTransfer.files && e.dataTransfer.files[0]; if (f) openFile(f); });

/* ---------------- Màn đầu ↔ cây, nút Back ----------------
   Màn đầu là mục đầu tiên trong lịch sử trình duyệt; vào cây thì thêm một mục.
   Back trong cây → về màn đầu; Back ở màn đầu → về trang chủ. */
function startInfo() {
  const n = Object.keys(P).length, b = $('sGo');
  b.hidden = !n; $('sNew').classList.toggle('pri', !n);
  if (!n) return;
  $('sGoTx').textContent = (doc.name || 'Gia phả đang làm') + ' · ' + n + ' người';
  const w = $('sGoAt');
  w.textContent = editAt ? 'Sửa lần cuối ' + whenTx(editAt) : '';
  const warn = dirty && !isDemo && !doc.ro;
  $('sGoWarn').hidden = !warn;
  if (warn) $('sGoWarn').textContent = expAt ? '⚠ Có thay đổi chưa xuất ra file (lần xuất trước: ' + whenTx(expAt) + ')' : fromFile ? '⚠ Có thay đổi chưa xuất ra file. Hãy xuất file lại để lưu.' : '⚠ Chưa xuất ra file lần nào. Hãy xuất file để không mất dữ liệu.';
}
/* "hôm nay lúc 21:40", "hôm qua lúc 8:05", "ngày 3/12 lúc 9:00", khác năm thì thêm năm */
function whenTx(t) {
  const d = new Date(t), now = new Date(), day = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const hm = d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0'), k = Math.round((day(now) - day(d)) / 864e5);
  if (k === 0) return 'hôm nay lúc ' + hm;
  if (k === 1) return 'hôm qua lúc ' + hm;
  return 'ngày ' + d.getDate() + '/' + (d.getMonth() + 1) + (d.getFullYear() !== now.getFullYear() ? '/' + d.getFullYear() : '') + ' lúc ' + hm;
}
function goTree() {
  if (!atStart) return;
  atStart = false; history.pushState({ gp: 'tree' }, '');
  $('start').hidden = !!Object.keys(P).length;
}
function showStart() {
  atStart = true;
  ovPop = true; document.querySelectorAll('.ov [data-x]').forEach(b => b.click()); setTimeout(() => { ovPop = false; });   // đóng các cửa sổ in, sách, lịch giỗ… đang mở
  $('res').hidden = true; $('more').hidden = true; $('panel').hidden = true;
  render();
}
function goStart() { if (history.state && history.state.gp === 'tree') history.back(); else showStart(); }
/* cửa sổ (lịch giỗ, thống kê, in…) mở thì thêm một mục lịch sử: Back chỉ đóng cửa sổ */
let ovBack = 0, ovPop = false;
new MutationObserver(ms => {
  for (const m of ms) {
    for (const n of m.addedNodes) if (n.classList && n.classList.contains('ov') && !atStart) history.pushState({ gp: 'tree', ov: 1 }, '');
    for (const n of m.removedNodes) if (n.classList && n.classList.contains('ov') && !ovPop && history.state && history.state.ov) { ovBack++; history.back(); }
  }
}).observe(document.body, { childList: true });
addEventListener('popstate', e => {
  if (ovBack) { ovBack--; return; }                                                   // do đóng cửa sổ bằng nút ✕
  const ov = [...document.querySelectorAll('.ov')].pop();
  if (ov && e.state && e.state.gp === 'tree') { ovPop = true; const x = ov.querySelector('[data-x]'); x ? x.click() : ov.remove(); setTimeout(() => { ovPop = false; }); return; }
  if (e.state && e.state.gp === 'tree') { if (!Object.keys(P).length) { history.back(); return; } atStart = false; render(); openPanel(); fit(false); }
  else showStart();
});
$('sGo').onclick = () => { window.stat?.('gia-pha/lam-tiep'); goTree(); render(); openPanel(); fit(false); if (sel) focusOn(sel); };

function newDoc() {
  if (!askReplace()) return;
  window.stat?.('gia-pha/tao-moi');
  const d = blank(); d.people.p1 = person({ g: 'm' }); d.next = 2;
  setDoc(d, { dirty: true }); setView('tree'); sel = 'p1'; openPanel(); save();
  const inp = $('panel').querySelector('[data-k="n"]'); inp && inp.focus();
  toast('Nhập tên người đầu tiên (thường là cụ tổ), rồi thêm vợ, con cháu từ đó.', 5000);
}
function demo() {
  if (!askReplace()) return;
  window.stat?.('gia-pha/xem-mau');
  const d = blank(); d.name = 'Gia phả họ Trần (mẫu)'; d.note = 'Đây là gia phả mẫu với tên người được đặt ngẫu nhiên.';
  const add = (id, o) => { d.people[id] = person(o); };
  add('p1', { n: 'Trần Văn Khang', a: 'Cụ Tổ', g: 'm', dead: true, b: '1880', d: '1948', gio: '12/3', bur: 'Nghĩa trang làng', s: ['p2'] });
  add('p2', { n: 'Lê Thị Hiền', g: 'f', dead: true, b: '1884', d: '1960', gio: '8/10', s: ['p1'] });
  add('p3', { n: 'Trần Văn Bình', g: 'm', o: 1, f: 'p1', m: 'p2', dead: true, b: '1905', d: '1972', gio: '20/7', s: ['p4'] });
  add('p4', { n: 'Phạm Thị Lụa', g: 'f', dead: true, b: '1910', d: '1985', gio: '2/1', s: ['p3'] });
  add('p5', { n: 'Trần Thị Nhàn', g: 'f', o: 2, f: 'p1', m: 'p2', dead: true, b: '1909', d: '1990' });
  add('p6', { n: 'Trần Văn Cường', g: 'm', o: 3, f: 'p1', m: 'p2', dead: true, b: '1913', d: '1968', gio: '15/11', s: ['p7', 'p8'], x: 'Hai đời vợ.' });
  add('p7', { n: 'Vũ Thị Mai', g: 'f', dead: true, b: '1915', d: '1940', s: ['p6'] });
  add('p8', { n: 'Đỗ Thị Hoa', g: 'f', dead: true, b: '1920', d: '2001', s: ['p6'] });
  add('p9', { n: 'Trần Văn Dũng', g: 'm', o: 1, f: 'p3', m: 'p4', dead: true, b: '1932', d: '2010', gio: '5/5', s: ['p10'] });
  add('p10', { n: 'Ngô Thị Lan', g: 'f', b: '1936', s: ['p9'] });
  add('p11', { n: 'Trần Văn Hùng', g: 'm', o: 2, f: 'p3', m: 'p4', b: '1938', s: ['p12'] });
  add('p12', { n: 'Bùi Thị Thu', g: 'f', b: '1942', s: ['p11'] });
  add('p13', { n: 'Trần Văn Minh', g: 'm', o: 1, f: 'p6', m: 'p7', dead: true, b: '1938', d: '1999', gio: '27/9' });
  add('p14', { n: 'Trần Thị Yến', g: 'f', o: 2, f: 'p6', m: 'p8', b: '1945' });
  add('p15', { n: 'Trần Văn Quang', g: 'm', o: 3, f: 'p6', m: 'p8', b: '1948', s: ['p16'] });
  add('p16', { n: 'Hoàng Thị Ngọc', g: 'f', b: '1952', s: ['p15'] });
  add('p17', { n: 'Trần Quốc Tuấn', g: 'm', o: 1, f: 'p9', m: 'p10', b: '1960', s: ['p18'] });
  add('p18', { n: 'Lý Thị Hạnh', g: 'f', b: '1964', s: ['p17'] });
  add('p19', { n: 'Trần Thu Hà', g: 'f', o: 2, f: 'p9', m: 'p10', b: '1965' });
  add('p20', { n: 'Trần Đức Thắng', g: 'm', o: 1, f: 'p11', m: 'p12', b: '1966' });
  add('p21', { n: 'Trần Minh Khôi', g: 'm', o: 1, f: 'p15', m: 'p16', b: '1975', ad: true });
  add('p22', { n: 'Trần Gia Bảo', g: 'm', o: 1, f: 'p17', m: 'p18', b: '1990' });
  add('p23', { n: 'Trần Ngọc Anh', g: 'f', o: 2, f: 'p17', m: 'p18', b: '1994' });
  add('p24', { n: 'Đinh Văn Long', g: 'm', b: '1962', s: ['p19'] });
  add('p25', { n: 'Mai Văn Sơn', g: 'm', b: '1960', s: ['p19'] });
  d.people.p19.s = ['p24', 'p25'];
  add('p26', { n: 'Đinh Hà My', g: 'f', o: 1, f: 'p24', m: 'p19', b: '1988' });
  add('p27', { n: 'Mai Hà Phương', g: 'f', o: 2, f: 'p25', m: 'p19', b: '1996' });
  d.mar = { 'p6|p7': { r: 'ca', st: 'goa' }, 'p6|p8': { r: 'ke' }, 'p19|p24': { r: 'ca', st: 'ly' }, 'p19|p25': { r: 'ke' } };
  d.next = 28;
  setDoc(d, { dirty: true, demo: true }); setView('tree');
  toast('Đây là gia phả mẫu. Bấm vào một người để xem và thử sửa.', 4500);
}
$('sNew').onclick = newDoc;
$('sDemo').onclick = demo;

/* menu ⋯ */
const more = $('more');
$('bMore').onclick = e => { e.stopPropagation(); more.hidden = !more.hidden; $('bMore').setAttribute('aria-expanded', !more.hidden); };
addEventListener('click', e => { if (!more.hidden && !e.target.closest('.menu')) { more.hidden = true; $('bMore').setAttribute('aria-expanded', 'false'); } });
more.addEventListener('click', e => {
  const a = e.target.closest('[data-a]'); if (!a) return; more.hidden = true;
  (({ ro: () => exportFile(true), chi: () => { chiOn = !chiOn; try { localStorage.setItem('giapha:chi', chiOn ? '1' : '0'); } catch (e) {} render(); if (chiOn && !chiList().length) toast('Chưa ai được ghi chi, ngành. Chọn người đứng đầu chi rồi điền ô "Chi, ngành".', 5000); }, info: openInfo, redo: () => back(redo, undo), fit: () => { setView('tree'); fit(true); }, new: newDoc, demo })[a.dataset.a] || HK.act[a.dataset.a])();
});
$('bUndo').onclick = () => back(undo, redo);
addEventListener('keydown', e => {
  const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement && document.activeElement.tagName);
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !typing) { e.preventDefault(); e.shiftKey ? back(redo, undo) : back(undo, redo); }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); exportFile(); }
  if (doc.ro && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') return;
  if (e.key === 'Escape' && !typing && sel && !$('dlg').open && !$('crop').open && !document.querySelector('.lb,.ov')) { sel = null; openPanel(); }
});

/* thông tin gia phả */
function openInfo() {
  $('iName').value = doc.name; $('iG0').value = doc.g0 || 1; $('iNote').value = doc.note;
  $('dlg').showModal();
}
$('ttl').onclick = () => { if (Object.keys(P).length && !doc.ro) openInfo(); };
$('dlg').addEventListener('close', () => {
  if ($('dlg').returnValue !== 'ok') return;
  snap();
  doc.name = str($('iName').value.trim(), LIM.name); doc.g0 = clamp(int($('iG0').value) || 1, 1, 99); doc.note = str($('iNote').value, LIM.note);
  commit(true);
});

/* ---------------- Ảnh: chọn, căn khung, xem lớn ---------------- */
// Ảnh lưu ở 600×750 (khung dọc 4:5): in rõ tới khoảng 5×6 cm ở 300 dpi. Vòng tròn trên thẻ lấy phần giữa phía trên.
const OW = 600, OH = 750;
const crop = { img: null, z: 1, ox: 0, oy: 0 };
const cc = $('cc'), cx2 = cc.getContext('2d');
function cropBase() { return Math.max(OW / crop.img.naturalWidth, OH / crop.img.naturalHeight); }
function cropDraw() {
  const s = cropBase() * crop.z, w = crop.img.naturalWidth * s, h = crop.img.naturalHeight * s;
  // không để lộ khoảng trống quanh ảnh
  crop.ox = clamp(crop.ox, (OW - w) / 2, (w - OW) / 2); crop.oy = clamp(crop.oy, (OH - h) / 2, (h - OH) / 2);
  cx2.fillStyle = '#fff'; cx2.fillRect(0, 0, OW, OH);
  cx2.imageSmoothingQuality = 'high';
  cx2.drawImage(crop.img, (OW - w) / 2 + crop.ox, (OH - h) / 2 + crop.oy, w, h);
}
$('phFile').onchange = e => {
  const f = e.target.files[0]; e.target.value = '';
  if (!f || !sel) return;
  if (!/^image\//.test(f.type)) { alert('Hãy chọn một file ảnh (JPG, PNG…).'); return; }
  const u = URL.createObjectURL(f), img = new Image();
  img.onload = () => { crop.img = img; crop.z = 1; crop.ox = crop.oy = 0; $('cz').value = 1; cropDraw(); $('crop').showModal(); URL.revokeObjectURL(u);
    if (Math.min(img.naturalWidth, img.naturalHeight) < 300) toast('Ảnh này khá nhỏ, khi in ra có thể bị mờ.', 4500); };
  img.onerror = () => { URL.revokeObjectURL(u); alert('Không mở được ảnh này. Hãy thử ảnh JPG hoặc PNG khác.'); };
  img.src = u;
};
$('cz').oninput = e => { crop.z = +e.target.value; cropDraw(); };
{
  const cf = $('cf'), pts = new Map(); let st = null, pin = null;
  const k = () => OW / cf.getBoundingClientRect().width;      // đổi từ điểm trên màn hình sang điểm trên ảnh
  cf.addEventListener('pointerdown', e => { cf.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 1) st = { x: e.clientX, y: e.clientY, ox: crop.ox, oy: crop.oy };
    if (pts.size === 2) { const [a, b] = [...pts.values()]; pin = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), z: crop.z }; } });
  cf.addEventListener('pointermove', e => { if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 2 && pin) { const [a, b] = [...pts.values()]; crop.z = clamp(pin.z * Math.hypot(a[0] - b[0], a[1] - b[1]) / pin.d, 1, 4); $('cz').value = crop.z; cropDraw(); return; }
    if (st) { crop.ox = st.ox + (e.clientX - st.x) * k(); crop.oy = st.oy + (e.clientY - st.y) * k(); cropDraw(); } });
  const end = e => { pts.delete(e.pointerId); pin = null; st = null; if (pts.size === 1) { const [a] = [...pts.values()]; st = { x: a[0], y: a[1], ox: crop.ox, oy: crop.oy }; } };
  cf.addEventListener('pointerup', end); cf.addEventListener('pointercancel', end);
  cf.addEventListener('wheel', e => { e.preventDefault(); crop.z = clamp(crop.z * Math.exp(-e.deltaY * .002), 1, 4); $('cz').value = crop.z; cropDraw(); }, { passive: false });
}
$('crop').addEventListener('close', () => {
  const ok = $('crop').returnValue === 'ok', who = sel; crop.img = null;
  if (!ok || !who || !P[who]) return;
  const put = b => {
    const id = 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    keepPhoto(id, b);
    if (idbOk) IDB.put('ph', id, b).catch(() => { idbOk = false; status(); });
    snap(); P[who].ph = id; commit(true);
  };
  cc.toBlob(b => { if (!b) return alert('Không lưu được ảnh.'); if (b.size > 260e3) cc.toBlob(b2 => put(b2 || b), 'image/jpeg', .78); else put(b); }, 'image/jpeg', .88);
});
function lightbox(u, name) {
  if (!u) return;
  const d = document.createElement('div'); d.className = 'lb'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'Ảnh ' + name);
  d.innerHTML = `<img src="${u}" alt="Ảnh ${esc(name)}"><p>${esc(name)}</p><button class="x" type="button" aria-label="Đóng">✕</button>`;
  const close = () => { d.remove(); removeEventListener('keydown', kd); };
  const kd = e => { if (e.key === 'Escape') close(); };
  d.onclick = close; addEventListener('keydown', kd);
  document.body.appendChild(d);
}

/* ---------------- Khởi động ---------------- */
if (INAPP) document.body.insertAdjacentHTML('afterbegin', '<div class="warn" style="grid-column:1/-1">Bạn đang mở trong Zalo/Facebook: có thể không xuất hoặc mở file được. Hãy mở trang bằng Safari hoặc Chrome.</div>'), document.body.style.gridTemplateRows = 'auto auto 1fr';
(async () => {
  let s = null;
  if (idbOk) { try { s = await IDB.get('kv', 'draft'); } catch (e) { idbOk = false; } }
  if (!s) { try { s = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {} }
  try {
    if (s && s.doc) { doc = clean(s.doc, { refs: true }); P = doc.people; dirty = !!s.dirty; expAt = +s.expAt || 0; editAt = +s.editAt || 0; isDemo = !!s.demo; fromFile = !!s.file; closed = new Set((s.closed || []).filter(k => P[k])); sel = P[s.sel] ? s.sel : null; bv = s.bv && P[s.bv.id] && (s.bv.t === 'up' || s.bv.t === 'down') ? s.bv : null; }
  } catch (e) {}
  // nạp ảnh của nháp, bỏ ảnh không còn ai dùng
  if (idbOk) {
    try {
      const used = new Set(Object.values(P).map(p => p.ph).filter(Boolean));
      try { for (const h of await IDB.all('hist')) for (const m of String(h.doc).matchAll(/"ph":"(f[a-z0-9]{6,16})"/g)) used.add(m[1]); } catch (e) {}
      for (const k of await IDB.keys('ph')) {
        if (!used.has(k)) { IDB.del('ph', k); continue; }
        const b = await IDB.get('ph', k); if (b instanceof Blob) keepPhoto(k, b);
      }
    } catch (e) {}
  }
  for (const p of Object.values(P)) if (p.ph && !PHB[p.ph]) p.ph = '';
  if (!Object.keys(P).length && !atStart) atStart = true;
  render(); fit(false); if (!atStart) openPanel(); setView('tree');
  if (sel && !atStart) focusOn(sel);
})();
addEventListener('resize', () => { clearTimeout(fit.t); fit.t = setTimeout(() => { if (!sel) fit(false); }, 200); });
$('hint').addEventListener('click', () => { $('hint').hidden = hintOff = true; try { localStorage.setItem('giapha:hint', '0'); } catch (e) {} });
/* cho extra.js dùng chung dữ liệu và hàm */
window.GP = {
  get doc() { return doc; }, chiOf, get chiOn() { return chiOn; }, CHIC, chiList, get P() { return P; }, get L0() { return L0; }, get sel() { return sel; }, get dirty() { return dirty; },
  HK, $, esc, nm, yr, years, age, title, fold, str, int, clamp, num, mk, mar, marTag, person, clean, phUrl, keepPhoto, PHB, initial, SEAL, LIM, MAXS,
  readGP, histAdd, histList, histRestore, histClear: () => IDB.clear('hist').then(() => { lastHist = { t: 0, j: '' }; }), get idbOk() { return idbOk; }, savePhoto: (id, b) => { keepPhoto(id, b); if (idbOk) IDB.put('ph', id, b).catch(() => {}); },
  build, buildUp, toast, snap, commit, pick, setDoc, setView, render, openPanel, showIds, askReplace, pack, unpack, slug, focusOn, setHL, IOS, INAPP
};
/* ---------------- Nhạc nền riêng của trang ----------------
   Tiếng gảy kiểu đàn tranh trên thang ngũ cung (Rê – Mi – Sol – La – Si), có luyến lên nốt, rung ở nốt dài,
   thỉnh thoảng vuốt dây một chuỗi nốt; bè trầm Rê – La giữ nền. Tự sinh bằng Web Audio, không cần file. */
const GPM = (function () {
  let ac = null, master = null, delay = null, timer = 0, nextT = 0, droneT = 0, playing = false, pos = 9, q = [];
  const BEAT = .62, SC = [0, 2, 5, 7, 9], rnd = Math.random;
  const mid = i => 50 + 12 * Math.floor(i / 5) + SC[((i % 5) + 5) % 5], hz = m => 440 * Math.pow(2, (m - 69) / 12);
  function setup() {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    master = ac.createGain(); master.gain.value = 0;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2800; master.connect(lp).connect(ac.destination);
    delay = ac.createDelay(1); delay.delayTime.value = .37;
    const fb = ac.createGain(), dlp = ac.createBiquadFilter(); fb.gain.value = .34; dlp.type = 'lowpass'; dlp.frequency.value = 1600;
    const wet = ac.createGain(); wet.gain.value = .4; delay.connect(dlp).connect(fb).connect(delay); dlp.connect(wet).connect(master);
  }
  function pluck(m, t, v, bend, len) {
    const f = hz(m), o = ac.createOscillator(), o2 = ac.createOscillator(), g = ac.createGain(), g2 = ac.createGain();
    o.type = 'triangle'; o2.type = 'sine'; g2.gain.value = .22;
    if (bend) { o.frequency.setValueAtTime(f * .9, t); o.frequency.exponentialRampToValueAtTime(f, t + .16); o2.frequency.setValueAtTime(f * 1.8, t); o2.frequency.exponentialRampToValueAtTime(f * 2, t + .16); }
    else { o.frequency.setValueAtTime(f, t); o2.frequency.setValueAtTime(f * 2, t); }
    if (len > 3) {                                    // rung dây ở nốt ngân dài
      const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = 5; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * .008, t + .6);
      l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + len);
    }
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .006); g.gain.exponentialRampToValueAtTime(.0008, t + len);
    o.connect(g); o2.connect(g2).connect(g); g.connect(master); g.connect(delay);
    o.start(t); o2.start(t); o.stop(t + len + .05); o2.stop(t + len + .05);
  }
  function drone(t, len) {
    [38, 45].forEach((m, i) => {
      const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.value = hz(m);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(i ? .03 : .045, t + 2); g.gain.setValueAtTime(i ? .03 : .045, t + len - 2); g.gain.linearRampToValueAtTime(0, t + len + .5);
      o.connect(g).connect(master); o.start(t); o.stop(t + len + .6);
    });
  }
  function phrase() {
    const out = [];
    if (rnd() < .3) out.push({ gl: 1 });
    const n = 4 + ((rnd() * 4) | 0);
    for (let k = 0; k < n; k++) {
      pos = Math.max(5, Math.min(14, pos + [-2, -1, -1, 1, 1, 2][(rnd() * 6) | 0]));
      out.push({ i: pos, d: [1, 1, 1, 2, .5][(rnd() * 5) | 0] });
    }
    pos = rnd() < .6 ? (pos < 10 ? 5 + 5 * (rnd() < .5) : 10) : pos;      // kết câu về Rê hoặc La
    if (rnd() < .5 && pos % 5 === 0) pos += 3;
    out.push({ i: pos, d: 3, end: 1 }, { d: 1.5 });
    return out;
  }
  function schedule() {
    while (nextT < ac.currentTime + .3) {
      if (nextT >= droneT) { drone(droneT, 10); droneT += 10; }
      if (!q.length) q = phrase();
      const it = q.shift();
      if (it.gl) { for (let k = 0; k < 5; k++) pluck(mid(pos - 4 + k), nextT + k * .075, .05 + k * .008, false, 1.6); nextT += .55; continue; }
      if (it.i != null) pluck(mid(it.i), nextT, it.end ? .14 : .1 + rnd() * .03, it.d >= 2 && rnd() < .6, it.d >= 2 ? 3.6 : 2.2);
      nextT += it.d * BEAT;
    }
  }
  function start() {
    if (!ac) setup(); if (ac.state === 'suspended') ac.resume();
    playing = true; nextT = droneT = ac.currentTime + .1; q = [];
    master.gain.cancelScheduledValues(ac.currentTime); master.gain.setValueAtTime(master.gain.value, ac.currentTime);
    master.gain.linearRampToValueAtTime(.6, ac.currentTime + 2.5);
    clearInterval(timer); timer = setInterval(schedule, 90); schedule();
  }
  function stop() {
    if (!ac) return; playing = false; clearInterval(timer);
    master.gain.cancelScheduledValues(ac.currentTime); master.gain.setValueAtTime(master.gain.value, ac.currentTime);
    master.gain.linearRampToValueAtTime(0, ac.currentTime + .8);
    setTimeout(() => { if (!playing) ac.suspend(); }, 900);
  }
  document.addEventListener('visibilitychange', () => {
    if (!ac || !playing) return;
    if (document.hidden) { clearInterval(timer); ac.suspend(); } else { ac.resume(); nextT = droneT = ac.currentTime + .1; timer = setInterval(schedule, 90); }
  });
  return { start, stop };
})();
Site.init({ homeHref: '../', music: GPM });
{
  const a = document.querySelector('.site-home');
  const sync = () => { if (!a) return; const t = atStart || !Object.keys(P).length ? 'Về trang chủ' : 'Về trang đầu gia phả'; a.title = t; a.setAttribute('aria-label', t); };
  if (a) a.addEventListener('click', e => { if (atStart || !Object.keys(P).length) return; e.preventDefault(); goStart(); });
  HK.nav = sync; sync();
}
})();

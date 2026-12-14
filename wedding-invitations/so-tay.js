/* =========================================================
   SỔ TAY CƯỚI: việc cần làm, chi phí, khách mời, dùng chung giữa cô dâu và chú rể.
   - Link: so-tay.html#<chìa khoá 43 ký tự>. Chìa khoá không bao giờ rời khỏi máy (phần # không gửi lên mạng).
   - Mã document trong wed_plans = 20 ký tự đầu dấu vân tay SHA-256 của chìa khoá.
   - Nội dung: JSON → nén (deflate) → mã hoá AES-GCM → base64url, lưu một document. Luật: ../lunar-new-year/FIREBASE.md
   - Hai người sửa cùng lúc: mỗi việc / khoản chi / khách có mốc giờ sửa riêng (u), khi gộp lấy bản mới hơn.
     Xoá thì để lại dấu (del) để máy kia biết mà xoá theo.
   - Mỗi lần ghi phải tăng n đúng 1 (luật kiểm tra). Ghi trượt vì người kia vừa ghi → tải về, gộp, ghi lại.
   - Luôn có bản trên máy (localStorage), mất mạng vẫn dùng được, có mạng lại thì tự gửi.
   ========================================================= */
(() => {
'use strict';
const $ = id => document.getElementById(id);
const FS = CLOUD.fs;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fold = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().trim();
const now = () => Date.now();
const nid = () => now().toString(36) + Math.random().toString(36).slice(2, 7);
const icon = (n, cls) => `<svg class="i${cls ? ' ' + cls : ''}" aria-hidden="true"><use href="#i-${n}"/></svg>`;
let tt = 0;
function toast(m, ms) { const e = $('toast'); e.textContent = m; e.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('show'), ms || 2600); }

/* ---------------- base64url, mã hoá ---------------- */
function b64u(u8) { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
function unb64u(s) { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
const KEY_RE = /^[A-Za-z0-9_-]{43}$/;
const newKey = () => b64u(crypto.getRandomValues(new Uint8Array(32)));
const keyOf = k => crypto.subtle.importKey('raw', unb64u(k), 'AES-GCM', false, ['encrypt', 'decrypt']);
async function idOf(k) { return b64u(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('wedplan:' + k)))).slice(0, 20); }
const pipe = (u8, t) => new Response(new Blob([u8]).stream().pipeThrough(t)).arrayBuffer().then(b => new Uint8Array(b));
async function seal(obj, ck) {
  let data = new TextEncoder().encode(JSON.stringify(obj)), flag = 0;
  if (window.CompressionStream) { data = await pipe(data, new CompressionStream('deflate-raw')); flag = 1; }
  const pt = new Uint8Array(data.length + 1); pt[0] = flag; pt.set(data, 1);
  const iv = crypto.getRandomValues(new Uint8Array(12)), ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, ck, pt));
  const out = new Uint8Array(12 + ct.length); out.set(iv); out.set(ct, 12); return b64u(out);
}
async function unseal(d, ck) {
  const u = unb64u(d), pt = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.slice(0, 12) }, ck, u.slice(12)));
  let data = pt.slice(1); if (pt[0] === 1) data = await pipe(data, new DecompressionStream('deflate-raw'));
  return JSON.parse(new TextDecoder().decode(data));
}

/* ---------------- Cơ sở dữ liệu (Firestore REST, qua cloud.js) ---------------- */
const R = {
  async get(id) {
    const r = await FS.net(`${FS.DOCS}/wed_plans/${id}?key=${FS.KEY}`, { cache: 'no-store' });
    if (r.status === 404) return null; if (!r.ok) throw new FS.Err(r.status === 403 ? 'denied' : 'net');
    const f = (await r.json()).fields || {}; return { d: f.d?.stringValue || '', n: +(f.n?.integerValue || 0) };
  },
  async ver(id) {        // chỉ lấy số lần lưu, để biết có gì mới không
    const r = await FS.net(`${FS.DOCS}/wed_plans/${id}?mask.fieldPaths=n&key=${FS.KEY}`, { cache: 'no-store' });
    if (r.status === 404) return 0; if (!r.ok) throw new FS.Err(r.status === 403 ? 'denied' : 'net');
    return +((await r.json()).fields?.n?.integerValue || 0);
  },
  async put(id, d, n) {
    const w = [{ update: { name: FS.NAME + 'wed_plans/' + id, fields: { d: FS.S(d), n: FS.I(n) } }, currentDocument: { exists: n > 1 }, updateTransforms: [{ fieldPath: 'up', setToServerValue: 'REQUEST_TIME' }] }];
    if (n === 1) {            // tạo mới: đếm số sổ tay tạo trong ngày (tối đa 3)
      await FS.auth();
      const q = `wed_pquota/${FS.uid()}_${FS.day()}`, r = await FS.net(`${FS.DOCS}/${q}`, { headers: { Authorization: 'Bearer ' + FS.tok() } });
      if (!r.ok && r.status !== 404) throw new FS.Err(r.status === 403 ? 'denied' : 'net');
      const used = r.ok ? +((await r.json()).fields?.n?.integerValue || 0) : 0; if (used >= 3) throw new FS.Err('limit');
      w.push({ update: { name: FS.NAME + q, fields: { n: FS.I(used + 1), last: FS.S(id) } }, currentDocument: { exists: used > 0 } });
    }
    await FS.commit(w);
  },
  del: id => FS.commit([{ delete: FS.NAME + 'wed_plans/' + id }])
};

/* ---------------- Dữ liệu ----------------
   s: cài đặt {a chú rể, b cô dâu, d ngày cưới yyyy-mm-dd, bud ngân sách, mam giá một mâm, per số người một mâm, u}
   t: việc {n tên, ph mốc, o người phụ trách, due hạn tự đặt, off số ngày trước ngày cưới (việc gợi ý), k đã xong, x ghi chú, ord, u, del}
   e: khoản chi {n, c hạng mục, est dự kiến, pr giá chốt, pd đã trả, due hạn trả, w ai chi, v nhà cung cấp, tel, x, u, del}
   g: khách {n, sd bên (t nhà trai, g nhà gái), gp nhóm, c số người, tel, st trạng thái 0–3, x, ok đã xem không trùng, u, del} */
const blank = () => ({ v: 1, s: { a: '', b: '', d: '', bud: 0, mam: 0, per: 10, u: 0 }, t: {}, e: {}, g: {}, r: {}, p: {}, h: {}, b: {}, l: {}, q: {} });
function tidy(o) {
  const d = blank(); if (!o || typeof o !== 'object') return d;
  if (o.s && typeof o.s === 'object') Object.assign(d.s, o.s);
  for (const k of ['t', 'e', 'g', 'r', 'p', 'h', 'b', 'l', 'q']) if (o[k] && typeof o[k] === 'object' && !Array.isArray(o[k])) for (const [id, x] of Object.entries(o[k])) if (x && typeof x === 'object') d[k][id] = x;
  return d;
}
function merge(A, B) {
  const o = blank(); o.s = (B.s.u || 0) > (A.s.u || 0) ? { ...B.s } : { ...A.s };
  for (const k of ['t', 'e', 'g', 'r', 'p', 'h', 'b', 'l', 'q']) {
    o[k] = { ...A[k] };
    for (const [id, x] of Object.entries(B[k])) { const y = o[k][id]; if (!y || (x.u || 0) > (y.u || 0)) o[k][id] = x; }
  }
  return o;
}
const live = k => Object.entries(doc[k]).filter(([, x]) => !x.del);
function prune() { const lim = now() - 120 * 864e5; for (const k of ['t', 'e', 'g', 'r', 'p', 'h', 'b', 'l', 'q']) for (const [id, x] of Object.entries(doc[k])) if (x.del && (x.u || 0) < lim) delete doc[k][id];
  const L = Object.entries(doc.l).sort(([, a], [, b]) => (b.t || 0) - (a.t || 0)), old = now() - 90 * 864e5;
  L.forEach(([id, x], i) => { if (i >= 250 || (x.t || 0) < old) delete doc.l[id]; }); }

/* ---------------- Hoạt động gần đây ----------------
   l: {k ai sửa (a chú rể, b cô dâu, x người khác, kh khách trên thiệp, '' chưa rõ), w tên (x, kh), dv mã máy, x nội dung, g loại, ref mục, t lúc, u}
   Không gắn vào từng nút: mỗi lần sửa, so sổ tay trước và sau (snap) để tự ghi lại. */
let snap = null;
const clone = o => JSON.parse(JSON.stringify(o));
function dev() { try { let d = localStorage.getItem('wedPlanDev'); if (!d) { d = nid(); localStorage.setItem('wedPlanDev', d); } return d; } catch (e) { return 'x'; } }
const me = () => { const m = ls('wedPlanMe:' + ID); return m && /^[abx]$/.test(m.k) ? m : null; };
const KN = { t: 'việc', e: 'khoản chi', g: 'khách', p: 'mốc lịch trình', h: 'người giúp', b: 'mâm', q: 'lễ vật' };
const qn = n => { n = String(n || '').trim(); if (n.length > 50) n = n.slice(0, 50).replace(/\s+\S*$/, '') + '…'; return '“' + n + '”'; };
function edit1(k, x, y) {
  const n = qn(y.n);
  if (k === 't') { if (!!y.k !== !!x.k) return y.k ? ['t✓', 'đánh dấu xong ' + n, 'đánh dấu xong # việc'] : ['t~', 'bỏ đánh dấu xong ' + n, 'bỏ đánh dấu xong # việc']; }
  if (k === 'q' && !!y.k !== !!x.k) return y.k ? ['q✓', 'đã chuẩn bị xong ' + n, 'đã chuẩn bị xong # lễ vật'] : ['q~', 'bỏ đánh dấu ' + n, 'sửa # lễ vật'];
  if (k === 'e' && (y.pd || 0) > (x.pd || 0)) return ['e$', `ghi đã trả ${short(y.pd - (x.pd || 0))} cho ${n}`, 'ghi đã trả # khoản chi'];
  if (k === 'g') {
    if (y.ra !== x.ra) return null;                          // khách tự trả lời trên thiệp, đã ghi riêng
    if ((y.m || 0) !== (x.m || 0) || (y.q || '') !== (x.q || '')) return gave(y) ? ['gm', 'ghi tiền mừng của ' + n, 'ghi tiền mừng của # khách'] : ['g~', 'xoá tiền mừng của ' + n, 'sửa # khách'];
    if (!!y.ty !== !!x.ty) return y.ty ? ['gty', 'đã nhắn cảm ơn ' + n, 'đã nhắn cảm ơn # khách'] : ['g~', 'bỏ đánh dấu cảm ơn ' + n, 'sửa # khách'];
    if ((y.st || 0) !== (x.st || 0)) return ['gs' + (y.st || 0), `chuyển ${n} sang “${GST[y.st || 0]}”`, `chuyển # khách sang “${GST[y.st || 0]}”`];
    if ((y.tb || '') !== (x.tb || '')) { const b = y.tb && doc.b[y.tb]; return b ? ['gb', `xếp ${n} vào ${b.n}`, 'xếp # khách vào mâm'] : ['gb-', `bỏ ${n} khỏi mâm`, 'bỏ # khách khỏi mâm']; }
  }
  return [k + '~', `sửa ${KN[k]} ${n}`, `sửa # ${KN[k]}`];
}
function diffs(A, B) {
  const out = [];
  for (const k of Object.keys(KN)) for (const [id, y] of Object.entries(B[k])) {
    const x = A[k][id]; if (x && (x.u || 0) === (y.u || 0)) continue;
    const was = x && !x.del;
    if (y.del) { if (was) out.push({ g: k + '-', x: `xoá ${KN[k]} ${qn(x.n)}`, p: `xoá # ${KN[k]}` }); continue; }
    if (!was) { out.push({ g: k + '+', x: `thêm ${KN[k]} ${qn(y.n)}`, p: `thêm # ${KN[k]}` }); continue; }
    const e = edit1(k, x, y); if (e) out.push({ g: e[0], x: e[1], p: e[2], ref: k + id });
  }
  const a = A.s, b = B.s;
  if ((a.u || 0) !== (b.u || 0)) {
    if (a.d !== b.d) out.push({ g: 's', x: b.d ? 'đổi ngày cưới sang ' + fdate(b.d) : 'xoá ngày cưới', ref: 'sd' });
    if ((a.bud || 0) !== (b.bud || 0)) out.push({ g: 's', x: b.bud ? 'đặt ngân sách ' + short(b.bud) : 'xoá ngân sách', ref: 'sbud' });
    if (a.a !== b.a || a.b !== b.b) out.push({ g: 's', x: 'sửa tên cô dâu chú rể', ref: 'sab' });
    if (a.card !== b.card && b.card) out.push({ g: 's', x: 'kết nối thiệp cưới', ref: 'scard' });
    if (!!a.seat !== !!b.seat) out.push({ g: 's', x: b.seat ? 'bật xếp khách vào mâm' : 'tắt xếp khách vào mâm', ref: 'sseat' });
    if ((a.tm || '') !== (b.tm || '')) out.push({ g: 's', x: 'sửa lời cảm ơn', ref: 'stm' });
    if ((a.sp ?? 50) !== (b.sp ?? 50)) out.push({ g: 's', x: 'đổi cách chia khoản chung: ' + splN(b.sp ?? 50), ref: 'ssp' });
    if ((a.trap || 0) !== (b.trap || 0) && b.trap) out.push({ g: 's', x: `chọn ${b.trap} tráp ăn hỏi`, ref: 'strap' });
  }
  return out;
}
function logAdd(x, o) { const m = me(), t = now(), id = (o && o.id) || 'l' + nid(); if (doc.l[id]) return; doc.l[id] = { k: m ? m.k : '', w: m && m.k === 'x' ? m.n : '', dv: dev(), x, t, u: t, ...(o || {}) }; delete doc.l[id].id; }
function logDiff() {
  if (!snap) { snap = clone(doc); return; }
  const D = diffs(snap, doc), grp = {};
  for (const d of D) (grp[d.g] = grp[d.g] || []).push(d);
  for (const L of Object.values(grp)) {
    if (L.length >= 3 && L[0].p) { logAdd(L[0].p.replace('#', L.length), { g: L[0].g }); continue; }
    for (const d of L) {
      // sửa cùng một mục liên tiếp trong 2 phút → gộp vào dòng cũ
      const last = d.ref && Object.values(doc.l).find(e => e.ref === d.ref && e.dv === dev() && now() - e.t < 120000);
      if (last) { last.x = d.x; last.g = d.g; last.t = last.u = now(); } else logAdd(d.x, { g: d.g, ...(d.ref ? { ref: d.ref } : {}) });
    }
  }
  // khách trả lời trên thiệp (mã cố định theo lượt trả lời để hai máy không ghi trùng)
  for (const [rid, r] of Object.entries(doc.r)) {
    const o = snap.r[rid]; if (r.del || (o && o.at === r.at)) continue;
    const id = 'l' + rid.replace(/[^A-Za-z0-9]/g, '').slice(-14) + (r.at || 0).toString(36);
    if (!doc.l[id]) doc.l[id] = { k: 'kh', w: r.n, dv: '', x: r.st === 2 ? 'trả lời trên thiệp: sẽ đến' + (r.c > 1 ? ', ' + r.c + ' người' : '') : 'trả lời trên thiệp: không đến được', t: r.at || now(), u: now() };
  }
  snap = clone(doc);
}
/* sau khi nhận bản từ máy kia: báo người kia vừa làm gì */
function fresh(before) {
  const N = Object.entries(doc.l).filter(([id, e]) => !before[id] && e.dv !== dev()).map(([, e]) => e).sort((a, b) => b.t - a.t);
  snap = clone(doc); return N;
}
function whoN(e) {
  if (e.k === 'a') return first(doc.s.a) || 'Chú rể';
  if (e.k === 'b') return first(doc.s.b) || 'Cô dâu';
  if (e.k === 'x' || e.k === 'kh') return e.w || 'Khách';
  return e.dv === dev() ? 'Bạn' : 'Người cùng làm';
}
function ago(t) {
  const m = Math.round((now() - t) / 60000);
  if (m < 1) return 'vừa xong'; if (m < 60) return m + ' phút trước';
  const h = Math.round(m / 60); if (h < 24) return h + ' giờ trước';
  const d = new Date(t), y = new Date(); y.setDate(y.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return 'hôm qua';
  return d.getDate() + '/' + (d.getMonth() + 1);
}
let seen0 = 0, actN = 6;
function seenLoad() { try { seen0 = +(localStorage.getItem('wedPlanSeen:' + ID) || 0); localStorage.setItem('wedPlanSeen:' + ID, String(now())); } catch (e) {} }
function vAct() {
  const L = Object.values(doc.l).sort((a, b) => b.t - a.t);
  if (!L.length) return '';
  const row = e => { const n = whoN(e), nw = e.dv !== dev() && seen0 && e.t > seen0;
    return `<div class="row act"><span class="av ${/^(a|b|kh)$/.test(e.k) ? e.k : 'x'}" aria-hidden="true">${esc((n.match(/\p{L}/u) || ['?'])[0].toUpperCase())}</span><p><b>${esc(n)}</b> ${esc(e.x)}<span class="m">${ago(e.t)}${nw ? ' <span class="tag">Mới</span>' : ''}</span></p></div>`; };
  return `<h2 class="h2">Hoạt động gần đây</h2><div class="list">${L.slice(0, actN).map(row).join('')}</div>`
    + (L.length > actN && actN < 40 ? `<button class="btn sm w100" type="button" data-a="lmore" style="margin-top:10px">Xem thêm</button>` : '');
}
/* hỏi "Bạn là ai" một lần trên mỗi máy */
function whoSheet() {
  const m = me(), A = first(doc.s.a) || 'Chú rể', B = first(doc.s.b) || 'Cô dâu';
  const opt = (k, n, sub) => `<button class="who${m && m.k === k ? ' on' : ''}" type="button" data-a="me" data-v="${k}"><span class="av ${k}" aria-hidden="true">${esc(n[0].toUpperCase())}</span><span><b>${esc(n)}</b><small>${sub}</small></span></button>`;
  sheet('Bạn là ai?', `<p class="muted" style="margin-bottom:14px">Để hai người biết ai vừa sửa gì trong sổ tay. Chỉ hỏi một lần trên máy này.</p>
    <div class="whos">${opt('a', A, 'Chú rể')}${opt('b', B, 'Cô dâu')}</div>
    <label class="f" style="margin-top:14px"><span class="l">Hoặc người nhà, bạn bè</span><div class="lk"><input id="fWho" maxlength="30" placeholder="Ví dụ: Mẹ, chị Hà" autocapitalize="words" autocomplete="off" value="${m && m.k === 'x' ? esc(m.n) : ''}"><button class="btn pri" type="button" data-a="me" data-v="x">Chọn</button></div></label>`,
    `<button class="btn w100" type="button" data-a="close">Để sau</button>`);
  curDel = null;
  try { sessionStorage.setItem('wedPlanAsk:' + ID, '1'); } catch (e) {}
}
function setMe(k) {
  let n = '';
  if (k === 'x') { n = val('fWho'); if (!n) { req('fWho', 'Nhập tên để người kia biết là ai'); return; } }
  try { localStorage.setItem('wedPlanMe:' + ID, JSON.stringify({ k, n })); } catch (e) {}
  // các thay đổi trước đó trên máy này chưa có tên → gán tên
  for (const e of Object.values(doc.l)) if (e.dv === dev() && !e.k) { e.k = k; e.w = n; e.u = now(); }
  closeSheet(); changed(); toast('Cảm ơn ' + (k === 'a' ? first(doc.s.a) || 'chú rể' : k === 'b' ? first(doc.s.b) || 'cô dâu' : n));
}
function askWho() { let a = false; try { a = !!sessionStorage.getItem('wedPlanAsk:' + ID); } catch (e) {} if (!me() && !a) setTimeout(() => { if (!sh.open && !$('app').hidden) whoSheet(); }, 700); }

/* ---------------- Trạng thái ---------------- */
let KEY = '', ID = '', CK = null, doc = blank(), baseN = 0, pend = false, busy = false, again = false, gone = false;
const LS = 'wedPlan:';
const saveLocal = () => { try { localStorage.setItem(LS + ID, JSON.stringify({ doc, n: baseN, pend })); } catch (e) {} };
const ls = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
const mine = () => (Array.isArray(ls('wedPlans')) ? ls('wedPlans') : []).filter(x => x && KEY_RE.test(x.k));
function remember() { const l = mine().filter(x => x.k !== KEY); l.unshift({ k: KEY, a: doc.s.a, b: doc.s.b, d: doc.s.d, at: now() }); try { localStorage.setItem('wedPlans', JSON.stringify(l.slice(0, 12))); } catch (e) {} }
function forget(k) { try { localStorage.setItem('wedPlans', JSON.stringify(mine().filter(x => x.k !== k))); } catch (e) {} }

/* ---------------- Trạng thái lưu ---------------- */
let syncSt = '';
function status(s) {
  syncSt = s; const b = $('sync'); if (!b) return;
  const M = { open: ['', 'Đang mở…'], saving: ['saving', 'Đang lưu…'], ok: ['ok', 'Đã lưu'], off: ['warn', 'Mất mạng · đã lưu trên máy'],
    local: ['warn', 'Chỉ lưu trên máy này'], retry: ['warn', 'Mạng chập chờn · sẽ tự lưu lại'], err: ['bad', 'Chưa lưu được · bấm để thử lại'], limit: ['bad', 'Hôm nay đã tạo đủ 3 sổ tay'], big: ['bad', 'Sổ tay quá lớn'] }[s] || ['', ''];
  b.className = 'pill sync ' + M[0]; $('syncT').textContent = M[1];
}
let pt = 0;
const netSt = () => status(navigator.onLine ? 'retry' : 'off');   // lỗi mạng: chỉ báo "Mất mạng" khi máy thật sự mất mạng
const nap = ms => new Promise(r => setTimeout(r, ms));
function changed() { pend = true; logDiff(); prune(); saveLocal(); remember(); render(); clearTimeout(pt); pt = setTimeout(push, 1200); status('saving'); }
async function push() {
  if (!ID || gone) return;
  if (busy) { again = true; return; }
  if (!navigator.onLine) { status('off'); return; }
  busy = true; status('saving');
  try {
    for (let i = 0, nf = 0; i < 4; i++) {
      const n = baseN + 1, d = await seal(doc, CK);
      if (d.length > 690000) { status('big'); return; }
      try { await R.put(ID, d, n); baseN = n; pend = false; saveLocal(); status('ok'); return; }
      catch (e) {
        if (e.code === 'limit') { status('limit'); return; }
        if (e.code === 'net') { if (navigator.onLine && nf++ < 2) { await nap(1500 * nf); i--; continue; } netSt(); return; }   // lỗi thoáng qua: thử lại ngay
        // bị từ chối: hoặc người kia vừa lưu (n đã tăng), hoặc cơ sở dữ liệu chưa có luật cho sổ tay
        let r; try { r = await R.get(ID); } catch (x) { if (x.code === 'denied') status('local'); else netSt(); return; }
        const rn = r ? r.n : 0;
        if (rn === baseN) { status('local'); return; }
        if (r) { doc = merge(doc, tidy(await unseal(r.d, CK))); snap = clone(doc); baseN = rn; saveLocal(); render(); }
        else if (baseN > 0) { lost(); return; }   // người kia đã xoá sổ tay: không tự tạo lại
        else baseN = 0;
      }
    }
    status('err');
  } catch (e) { status('err'); }
  finally { busy = false; if (again) { again = false; push(); } }
}
/* sổ tay đã bị xoá trên mạng (người kia bấm "Xoá sổ tay này"): ngừng đồng bộ, nội dung vẫn xem được trên máy */
function lost() { gone = true; status('err'); $('syncT').textContent = 'Sổ tay đã bị xoá trên mạng'; toast('Sổ tay này đã bị xoá trên mạng. Những gì đang thấy chỉ còn trên máy này.', 6000); }
async function pull() {
  if (!ID || busy || gone || document.hidden) return;
  try {
    const v = await R.ver(ID);
    if (!v && baseN > 0 && !(await R.get(ID))) { lost(); return; }
    if (v > baseN) {
      const r = await R.get(ID); if (!r) return;
      const L0 = doc.l; doc = merge(doc, tidy(await unseal(r.d, CK))); baseN = r.n; saveLocal(); render();
      const N = fresh(L0); if (N.length) toast(N.length === 1 ? whoN(N[0]) + ' vừa ' + N[0].x : `Có ${N.length} thay đổi mới từ ${whoN(N[0])}`, 3500);
      if (pend) push(); else status('ok');
    } else if (pend) push();
    else if (syncSt === 'off' || syncSt === 'retry') status('ok');
  } catch (e) { if (e.code === 'denied') status('local'); else if (!navigator.onLine) status('off'); }
  inbox(); cardCheck();
}
setInterval(pull, 10000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) pull(); });
addEventListener('online', () => { if (pend) push(); else pull(); });
addEventListener('offline', () => status('off'));

/* ---------------- Thiệp cưới: gửi link riêng cho từng khách, khách trả lời ngay trên thiệp ----------------
   s.card: mã thiệp (wed_cards), s.box: hộp nhận trả lời, s.rk: khoá bí mật để đọc trả lời (xem rsvp.js).
   r: các câu trả lời đã nhận {mã: {n tên khách ghi, k mã khách trong link, st 2 sẽ đến / 3 không đến, c số người, x lời nhắn, at lúc trả lời, g đã ghép với khách nào, h đã bỏ qua}} */
const CARD_RE = /^[A-Za-z0-9]{10}$/;
const hasCard = () => CARD_RE.test(doc.s.card || '') && RSVP.BOX.test(doc.s.box || '') && !!doc.s.rk;
function inviteLink(id) {
  const g = id ? doc.g[id] : null, k = g && RSVP.GID.test(id) ? '&k=' + id : '';
  return new URL('mau.html', location.href.split(/[?#]/)[0]).href + '?r=' + doc.s.box + k + '#' + doc.s.card + (g ? '.' + RSVP.name64(g.n) : '');
}
async function ensureBox() {
  if (RSVP.BOX.test(doc.s.box || '') && doc.s.rk) return;
  const k = await RSVP.make();
  await FS.commit([{ update: { name: FS.NAME + 'wed_rsvp/' + k.box, fields: { k: FS.S(k.pub) } }, currentDocument: { exists: false } }]);
  doc.s = { ...doc.s, box: k.box, rk: k.jwk, u: now() };
}
function applyR(gid, rec) { const g = doc.g[gid]; doc.g[gid] = { ...g, st: rec.st, ...(rec.st === 2 ? { c: rec.c } : {}), rx: rec.x, ra: rec.at, u: now() }; }
let rT = 0, rBusy = false;
async function inbox(gap) {
  if (!ID || !hasCard() || rBusy || gone || document.hidden || now() - rT < (gap ?? 60000)) return;
  rBusy = true; rT = now();
  try {
    let since = 0; try { since = +(localStorage.getItem('wedRsvpT:' + ID) || 0); } catch (e) {}
    const q = { structuredQuery: { from: [{ collectionId: 'r' }], where: { fieldFilter: { field: { fieldPath: 'up' }, op: 'GREATER_THAN', value: { timestampValue: new Date(since).toISOString() } } }, orderBy: [{ field: { fieldPath: 'up' } }], limit: 300 } };
    const r = await FS.net(`${FS.DOCS}/wed_rsvp/${doc.s.box}:runQuery?key=${FS.KEY}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(q) });
    if (!r.ok) return;
    let got = 0, max = since;
    for (const x of await r.json()) {
      const d = x.document; if (!d || !d.fields) continue;
      const rid = d.name.split('/').pop(), at = Date.parse(d.fields.up?.timestampValue || '') || 0, old = doc.r[rid]; max = Math.max(max, at);
      if (old && !old.del && (old.at || 0) >= at) continue;          // máy kia đã nhận rồi
      let o; try { o = await RSVP.open(doc.s.rk, d.fields.d.stringValue); } catch (e) { continue; }
      const st = o.st === 2 ? 2 : 3, rec = { n: String(o.n || '').slice(0, 60), k: String(o.k || ''), st, c: st === 2 ? Math.max(1, Math.min(20, +o.c || 1)) : 0, x: String(o.x || '').slice(0, 300), at, u: now() };
      // ghép: theo mã khách trong link; không có thì khách đã ghép lần trước; rồi theo tên nếu khớp đúng một người
      const ok = id => id && doc.g[id] && !doc.g[id].del;
      let gid = ok(rec.k) ? rec.k : old && ok(old.g) ? old.g : '';
      if (!gid) { const m = live('g').filter(([, g]) => gkey(g.n) === gkey(rec.n)); if (m.length === 1) gid = m[0][0]; }
      if (gid) { applyR(gid, rec); rec.g = gid; }
      doc.r[rid] = rec; got++;
    }
    try { localStorage.setItem('wedRsvpT:' + ID, String(max)); } catch (e) {}
    if (got) { changed(); toast(got === 1 ? 'Có khách vừa trả lời trên thiệp' : `Có ${got} khách vừa trả lời trên thiệp`, 3500); }
  } catch (e) {} finally { rBusy = false; }
}
const pendR = () => Object.entries(doc.r).filter(([, r]) => !r.del && !r.g && !r.h).sort(([, a], [, b]) => b.at - a.at);
const rTag = r => r.st === 2 ? `<span class="tag ok">Sẽ đến${r.c > 1 ? ' · ' + r.c + ' người' : ''}</span>` : '<span class="tag bad">Không đến</span>';
async function sendInvite(id) {
  const g = doc.g[id]; if (!g || !hasCard()) return;
  window.stat?.('sotay/gui-thiep-khach');
  const url = inviteLink(id), text = `Thân mời ${g.n} tới dự lễ cưới của ${doc.s.a || 'chú rể'} & ${doc.s.b || 'cô dâu'}`;
  let done = false;
  if (navigator.share && matchMedia('(pointer:coarse)').matches) { try { await navigator.share({ text, url }); done = true; } catch (e) { if (e.name === 'AbortError') return; } }
  if (!done) { try { await navigator.clipboard.writeText(url); } catch (e) { prompt('Sao chép link thiệp:', url); } toast(`Đã sao chép link thiệp của ${g.n}. Dán vào Zalo hoặc Messenger để gửi nhé`, 3600); }
  if (!(doc.g[id].st > 0)) {
    doc.g[id] = { ...doc.g[id], st: 1, u: now() };
    const sg = sh.open && $('shB').querySelector('[data-seg=st]'); if (sg && segV('st') === '0') sg.querySelectorAll('[role=radio]').forEach(b => b.setAttribute('aria-checked', b.dataset.v === '1'));
    changed();
  }
}
function parseCard(t) {
  t = t.trim(); let m;
  if ((m = /(?:mau\.html(?:\?[^#\s]*)?#|tao\.html#)([A-Za-z0-9]{10})(?![A-Za-z0-9])/.exec(t)) || (m = /^([A-Za-z0-9]{10})$/.exec(t))) return m[1];
  return /mau\.html/.test(t) ? 'old' : '';
}
async function connect(id, btn) {
  const err = m => { const i = $('fL'); let e = i && i.parentElement.querySelector('.err'); if (i && !e) { e = document.createElement('span'); e.className = 'err'; i.after(e); } if (e) e.textContent = m; else toast(m); };
  if (btn) btn.disabled = true;
  try {
    const r = await FS.net(`${FS.DOCS}/wed_cards/${id}?mask.fieldPaths=n&key=${FS.KEY}`, { cache: 'no-store' });
    if (r.status === 404) return err('Không tìm thấy thiệp này. Có thể thiệp đã bị xoá.');
    if (!r.ok) throw new FS.Err('net');
    await ensureBox();
    doc.s = { ...doc.s, card: id, u: now() }; closeSheet(); changed(); toast('Đã kết nối thiệp. Bấm biểu tượng máy bay giấy cạnh tên khách để gửi thiệp', 4000);
  } catch (e) { err(e.code === 'denied' ? 'Cơ sở dữ liệu chưa bật nhận trả lời từ khách. Thử lại sau nhé.' : 'Chưa kết nối được. Kiểm tra mạng rồi thử lại nhé.'); }
  finally { if (btn) btn.disabled = false; }
}
function cardSheet() {
  let mc = []; try { mc = CLOUD.mine(); } catch (e) {}
  sheet('Kết nối thiệp cưới', `
    <p style="margin-bottom:16px">Mỗi khách sẽ có nút ${icon('send', 's')} để gửi link thiệp mang tên riêng. Khách bấm <b>Sẽ đến</b> hay <b>Không đến</b> ngay trên thiệp, sổ tay tự cập nhật.</p>
    ${mc.length ? `<div class="f"><span class="l">Thiệp đã tạo trên máy này</span><div class="list" style="margin:0">${mc.map(c => `<div class="row"><button class="main" type="button" data-a="cardpick" data-v="${c.id}"><span class="t">${esc(c.a || '…')} &amp; ${esc(c.b || '…')}${c.id === doc.s.card ? ' <span class="tag ok">Đang dùng</span>' : ''}</span><span class="m">${c.d ? 'Cưới ngày ' + esc(fdate(c.d)) : ''}</span></button></div>`).join('')}</div></div>` : ''}
    <label class="f"><span class="l">${mc.length ? 'Hoặc dán link thiệp' : 'Dán link thiệp'}</span><input id="fL" placeholder="Link khách hoặc link quản lý của thiệp" autocomplete="off" inputmode="url"><span class="hint">Lấy ở trang tạo thiệp, sau khi bấm "Lưu và lấy link".</span></label>
    <p class="muted" style="font-size:.9rem">Chưa có thiệp? <a href="tao.html" target="_blank" rel="noopener" style="color:var(--accent);font-weight:800">Tạo thiệp cưới online</a></p>
    ${doc.s.card ? `<h3 class="h2">Bỏ kết nối</h3><p class="muted" style="font-size:.9rem;margin-bottom:10px">Link đã gửi vẫn mở được thiệp, nhưng sổ tay ngừng nhận trả lời.</p><button class="btn sm del" type="button" data-a="cardoff">Bỏ kết nối thiệp</button>` : ''}`,
    foot(false, 'Kết nối'), () => {
      const id = parseCard(val('fL'));
      if (!id) return req('fL', 'Dán link thiệp vào đây nhé'), false;
      if (id === 'old') { req('fL', ''); $('fL').parentElement.querySelector('.err').textContent = 'Đây là link dự phòng. Hãy dùng link khách (link ngắn) của thiệp nhé.'; return false; }
      connect(id, $('shF').querySelector('[data-a=save]')); return false;
    });
  curDel = null;
}
function matchSheet(rid) {
  const r = doc.r[rid], L = live('g').sort(([, a], [, b]) => gkey(a.n).localeCompare(gkey(b.n), 'vi'));
  sheet('Ghép với khách có sẵn', `
    <p style="margin-bottom:14px"><b>${esc(r.n)}</b> trả lời ${rTag(r)}${r.x ? `<span class="rx">“${esc(r.x)}”</span>` : ''}</p>
    <label class="f"><span class="l">Đây là khách nào trong danh sách?</span><select id="fM">${L.map(([id, g]) => `<option value="${id}">${esc(g.n)}${g.sd ? ' (' + (g.sd === 't' ? 'nhà trai' : 'nhà gái') + ')' : ''}</option>`).join('')}</select></label>`,
    foot(false, 'Ghép'), () => { const gid = $('fM').value; if (!gid) return false; applyR(gid, r); doc.r[rid] = { ...r, g: gid, u: now() }; toast('Đã cập nhật ' + doc.g[gid].n); return true; });
  curDel = null;
}

/* ---------------- Ngày, tiền ---------------- */
const pd = s => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; };
const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const today = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
const days = s => { const d = pd(s); return d ? Math.round((d - today()) / 864e5) : null; };
const fdate = s => { const d = pd(s); if (!d) return ''; return d.getDate() + '/' + (d.getMonth() + 1) + (d.getFullYear() !== new Date().getFullYear() ? '/' + d.getFullYear() : ''); };
const WD = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'];
const money = v => Math.round(v || 0).toLocaleString('vi-VN') + ' ₫';
function short(v) {
  v = Math.round(v || 0); const a = Math.abs(v), f = (x, d) => x.toFixed(d).replace('.', ',').replace(/,0+$/, '');
  if (a >= 1e9) return f(v / 1e9, a >= 1e10 ? 0 : 2) + ' tỷ';
  if (a >= 1e6) return f(v / 1e6, a >= 1e8 ? 0 : 1) + ' tr';
  if (a >= 1e3) return Math.round(v / 1e3) + 'k';
  return String(v);
}
const num = s => +String(s || '').replace(/\D/g, '').slice(0, 15) || 0;
function words(v) { if (!v) return ''; if (v >= 1e9) return '= ' + short(v).replace(' tỷ', ' tỷ đồng'); if (v >= 1e6) return '= ' + short(v).replace(' tr', ' triệu đồng'); if (v >= 1e3) return '= ' + short(v).replace('k', ' nghìn đồng'); return ''; }

/* ---------------- Danh mục ---------------- */
const PH = [['p1', '6–12 tháng trước'], ['p2', '3–6 tháng trước'], ['p3', '1–3 tháng trước'], ['p4', '2–4 tuần trước'], ['p5', 'Tuần cuối'], ['p6', 'Ngày cưới'], ['p7', 'Sau cưới']];
const phOf = off => off >= 180 ? 'p1' : off >= 90 ? 'p2' : off >= 30 ? 'p3' : off >= 8 ? 'p4' : off >= 1 ? 'p5' : off === 0 ? 'p6' : 'p7';
const TPL = [
  [330, 'Bàn với hai gia đình về thời gian và quy mô đám cưới'], [300, 'Xem ngày cưới, ngày ăn hỏi hợp tuổi'], [300, 'Thống nhất tổng ngân sách và phần mỗi bên lo'],
  [270, 'Lên danh sách khách mời sơ bộ hai bên'], [240, 'Chọn và đặt cọc nhà hàng hoặc địa điểm tiệc'], [210, 'Chọn studio chụp ảnh cưới'],
  [150, 'Lễ dạm ngõ (chạm ngõ)'], [120, 'Chụp ảnh cưới'], [120, 'Chọn nhẫn cưới, vàng cưới'], [110, 'Đặt may áo dài, thuê váy cưới, vest'],
  [100, 'Đặt trang điểm cô dâu'], [100, 'Đặt quay phim, chụp ảnh ngày cưới'], [90, 'Đặt trang trí rạp, cổng hoa, phông cưới'], [90, 'Đặt xe hoa, xe đưa đón khách'],
  [60, 'Làm thiệp cưới online và in thiệp giấy'], [60, 'Chốt danh sách khách mời'], [60, 'Chuẩn bị lễ ăn hỏi: tráp, đội bê tráp, phong bì'],
  [45, 'Đăng ký kết hôn'], [45, 'Đặt hoa cưới cầm tay, hoa cài áo'], [45, 'Chọn MC, ban nhạc, nhạc cho tiệc'], [30, 'Lễ ăn hỏi'],
  [25, 'Gửi thiệp mời và link thiệp cho khách'], [20, 'Chốt thực đơn và số mâm với nhà hàng'], [20, 'Sắm đồ cho phòng tân hôn'],
  [14, 'Hỏi lại những khách chưa trả lời'], [14, 'Thử trang phục lần cuối'], [10, 'Phân công người đón khách, ghi sổ mừng, bê tráp'],
  [5, 'Báo lại số khách với nhà hàng'], [3, 'Trang trí phòng tân hôn'], [3, 'Chuẩn bị phong bì, tiền lẻ'], [2, 'Kiểm tra giờ đón dâu, xe hoa'], [1, 'Nghỉ ngơi, ngủ sớm'],
  [0, 'Lễ vu quy, lễ thành hôn'], [0, 'Tiệc cưới: đón khách, cảm ơn khách'],
  [-2, 'Lễ lại mặt'], [-7, 'Thanh toán nốt các khoản còn lại'], [-7, 'Ghi lại sổ mừng cưới'], [-7, 'Nhắn cảm ơn khách và người giúp đỡ'], [-30, 'Nhận ảnh, video cưới']
];
const CAT = [['an', 'Lễ ăn hỏi'], ['tiec', 'Tiệc cưới'], ['tp', 'Trang phục, làm đẹp'], ['anh', 'Ảnh, quay phim'], ['tt', 'Trang trí, hoa'], ['nhan', 'Nhẫn, vàng cưới'],
  ['xe', 'Xe cưới'], ['thiep', 'Thiệp, quà cảm ơn'], ['phong', 'Phòng tân hôn'], ['tm', 'Trăng mật'], ['khac', 'Khác']];
const CATN = Object.fromEntries(CAT);
const QUICK = [['Nhà hàng tiệc cưới', 'tiec'], ['Váy cưới, áo dài', 'tp'], ['Trang điểm cô dâu', 'tp'], ['Chụp ảnh cưới', 'anh'], ['Quay phim ngày cưới', 'anh'],
  ['Nhẫn cưới', 'nhan'], ['Trang trí rạp, cổng hoa', 'tt'], ['Xe hoa', 'xe'], ['Tráp ăn hỏi', 'an'], ['In thiệp cưới', 'thiep']];
const GRP = ['Họ hàng bên nội', 'Họ hàng bên ngoại', 'Bạn của bố mẹ', 'Hàng xóm', 'Bạn học', 'Đồng nghiệp', 'Bạn bè'];
const GST = ['Chưa mời', 'Đã mời', 'Sẽ đến', 'Không đến'], GSTC = ['dim', '', 'ok', 'bad'];
const first = n => (n || '').trim().split(/\s+/).pop() || '';
const OWN = () => [['c', 'Cả hai'], ['a', first(doc.s.a) || 'Chú rể'], ['b', first(doc.s.b) || 'Cô dâu'], ['t', 'Nhà trai'], ['g', 'Nhà gái']];
const ownN = o => (OWN().find(x => x[0] === o) || ['', ''])[1];
const WHO = [['c', 'Chung'], ['t', 'Nhà trai'], ['g', 'Nhà gái']];

/* hạn của một việc: tự đặt, hoặc tính từ ngày cưới với việc gợi ý (đổi ngày cưới thì hạn tự dời theo) */
function dueOf(t) {
  if (t.due) return t.due; if (t.off == null || !doc.s.d) return '';
  const w = pd(doc.s.d), d = new Date(w); d.setDate(d.getDate() - t.off);
  // việc gợi ý mà mốc đã qua lúc tạo sổ tay (cưới gấp): cho 2 tuần để làm bù, thay vì báo quá hạn ngay
  const c = pd(doc.s.c); if (c && t.off > 0 && d < c) { c.setDate(c.getDate() + 14); d.setTime(Math.min(c, w - 864e5)); }
  return iso(d);
}
const phaseOf = t => t.ph || (t.off != null ? phOf(t.off) : 'p3');
function seedTasks() { const u = now(); TPL.forEach(([off, n], i) => { doc.t['s' + i + nid()] = { n, off, o: 'c', k: 0, ord: i, u }; }); }

/* khoản chi: số phải trả = giá chốt, chưa chốt thì lấy dự kiến */
const costOf = e => e.pr || e.est || 0;
const leftOf = e => Math.max(0, costOf(e) - (e.pd || 0));
function payTag(e) {
  const c = costOf(e), p = e.pd || 0;
  if (c && p >= c) return '<span class="tag ok">Đã trả đủ</span>';
  if (p > 0) return `<span class="tag warn">Đã cọc ${esc(short(p))}</span>`;
  return '<span class="tag dim">Chưa trả</span>';
}

/* khách có thể bị trùng: so tên đã bỏ dấu và bỏ cách xưng hô, hoặc trùng số điện thoại */
const TITLE = /^(ong|ba|bac|chu|co|di|cau|mo|thim|anh|chi|em|chau|ban|thay|cu|gia dinh|vo chong|nha|em gai|em trai|anh trai|chi gai)\s+/;
function gkey(n) {
  let f = fold(n).replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim(), p;
  do { p = f; f = f.replace(TITLE, ''); } while (f !== p);
  return f.replace(/\s+(va gia dinh|va vo|va chong|va nguoi yeu|va ban gai|va ban trai|gia dinh)$/, '').trim();
}
function dupMap() {
  const by = new Map(), m = new Map(), add = (k, id) => { if (!by.has(k)) by.set(k, []); by.get(k).push(id); };
  for (const [id, g] of live('g')) { const k = gkey(g.n); if (k.length >= 2) add('n:' + k, id); const t = String(g.tel || '').replace(/\D/g, ''); if (t.length >= 9) add('t:' + t.slice(-9), id); }
  for (const ids of by.values()) if (ids.length > 1) for (const id of ids) { if (!m.has(id)) m.set(id, new Set()); ids.forEach(x => x !== id && m.get(id).add(x)); }
  for (const [id, s] of [...m]) { if (doc.g[id].ok && [...s].every(x => doc.g[x].ok)) m.delete(id); }
  return m;
}
const ppl = g => Math.max(1, +g.c || 1);

/* ---------------- Vẽ ---------------- */
let tab = (() => { try { return sessionStorage.getItem('wedPlanTab') || 'home'; } catch (e) { return 'home'; } })();
let tf = 'open', gf = 'all', gq = '';
const shut = new Set();
function header() {
  const s = doc.s, nm = s.a || s.b ? `${esc(s.a || 'Chú rể')} &amp; ${esc(s.b || 'Cô dâu')}` : 'Sổ tay cưới';
  $('hName').innerHTML = nm; document.title = (s.a || s.b ? `${s.a || '…'} & ${s.b || '…'} · ` : '') + 'Sổ tay cưới';
  const d = pd(s.d), k = days(s.d);
  $('hWhen').innerHTML = d ? `<span>${WD[d.getDay()]}, ${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}</span><span class="cd">${k > 0 ? 'Còn ' + k + ' ngày' : k === 0 ? 'Hôm nay là ngày cưới' : 'Đã cưới được ' + -k + ' ngày'}</span>`
    : '<button class="pill" type="button" data-a="set">' + icon('cal', 's') + 'Đặt ngày cưới</button>';
}
function render() {
  if ($('app').hidden) return;
  header();
  document.querySelectorAll('#nav [data-tab]').forEach(b => { if (b.dataset.tab === tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  const F = { home: ['', ''], todo: ['Thêm việc', 'task'], money: ['Thêm khoản chi', 'cost'], guest: seating() ? ['Thêm mâm', 'bnew'] : ['Thêm khách', 'guest'],
    day: { an: ['Thêm lễ vật', 'qnew'], plan: ['Thêm mốc', 'pnew'], help: ['Thêm người giúp', 'hnew'], gift: ['Ghi tiền mừng', 'mnew'], thank: ['', ''], sum: ['', ''] }[dv] || ['', ''] }[tab] || ['', ''];
  $('fab').hidden = !F[1]; $('fabT').textContent = F[0]; $('fab').dataset.a = F[1];
  const v = $('view'), y = scrollY;
  v.innerHTML = tab === 'todo' ? vTodo() : tab === 'money' ? vMoney() : tab === 'guest' ? vGuest() : tab === 'day' ? vDay() : vHome();
  if (tab === 'guest' && !seating()) gList();
  if (tab === 'day' && dv === 'gift') mList();
  scrollTo(0, y);
}

function stats() {
  const T = live('t').map(([, x]) => x), done = T.filter(t => t.k).length;
  const late = T.filter(t => !t.k && (days(dueOf(t)) ?? 1) < 0).length;
  const E = live('e').map(([, x]) => x), est = E.reduce((a, e) => a + costOf(e), 0), paid = E.reduce((a, e) => a + (e.pd || 0), 0);
  const G = live('g').map(([, x]) => x), come = G.filter(g => g.st !== 3), people = come.reduce((a, g) => a + ppl(g), 0);
  return { T, done, late, E, est, paid, left: Math.max(0, est - paid), G, people, mam: Math.ceil(people / (doc.s.per || 10)) };
}
function vHome() {
  const S = stats(), bud = doc.s.bud || 0, over = bud && S.est > bud;
  const pct = (a, b) => b ? Math.min(100, Math.round(a / b * 100)) : 0;
  let h = vCardDiff() + `<div class="stats">
    <button class="st" type="button" data-tab="todo"><span class="k">${icon('todo', 's')}Việc cần làm</span>
      <span class="v">${S.done}<small>/${S.T.length} việc</small></span><span class="bar"><i style="width:${pct(S.done, S.T.length)}%"></i></span>
      <span class="sub">${S.late ? `<b class="bad">${S.late} việc quá hạn</b>` : S.T.length ? 'Không có việc quá hạn' : 'Chưa có việc nào'}</span></button>
    <button class="st" type="button" data-tab="money"><span class="k">${icon('money', 's')}Chi phí</span>
      <span class="v">${esc(short(S.paid))}<small> đã trả</small></span><span class="bar${over ? ' over' : ''}"><i style="width:${pct(S.paid, Math.max(bud, S.est))}%"></i><i style="width:${pct(S.left, Math.max(bud, S.est))}%"></i></span>
      <span class="sub">${S.left ? `Còn phải trả <b>${esc(short(S.left))}</b>` : 'Không còn khoản phải trả'}${bud ? ` · Ngân sách ${esc(short(bud))}` : ''}${over ? `<br><b class="bad">Vượt ngân sách ${esc(short(S.est - bud))}</b>` : ''}</span></button>
    <button class="st" type="button" data-tab="guest"><span class="k">${icon('users', 's')}Khách mời</span>
      <span class="v">${S.people}<small> người</small></span><span class="bar"><i style="width:${pct(S.G.filter(g => g.st === 2).length, S.G.length)}%"></i></span>
      <span class="sub">Khoảng <b>${S.mam} mâm</b> · ${S.G.filter(g => g.st === 2).length} khách đã báo sẽ đến</span></button>
  </div>`;
  // sắp tới: việc chưa xong có hạn, khoản còn phải trả có hạn
  const up = [];
  for (const [id, t] of live('t')) { const d = dueOf(t); if (!t.k && d && days(d) <= 30) up.push({ d, h: `<button class="main" type="button" data-a="task" data-id="${id}"><span class="t">${esc(t.n)}</span><span class="m">${dueTag(d)}${t.o && t.o !== 'c' ? `<span>${esc(ownN(t.o))}</span>` : ''}</span></button>` }); }
  for (const [id, e] of live('e')) if (leftOf(e) && e.due && days(e.due) <= 30) up.push({ d: e.due, h: `<button class="main" type="button" data-a="cost" data-id="${id}"><span class="t">Trả ${esc(e.n)}</span><span class="m">${dueTag(e.due)}<span>còn ${esc(short(leftOf(e)))}</span></span></button>` });
  up.sort((a, b) => a.d < b.d ? -1 : 1);
  h += `<h2 class="h2">Sắp tới <small>30 ngày tới</small></h2>`;
  h += up.length ? `<div class="list">${up.slice(0, 8).map(x => `<div class="row">${x.h}</div>`).join('')}</div>`
    : `<div class="list"><p class="empty"><b>Chưa có việc nào sắp tới hạn</b>${doc.s.d ? 'Việc và khoản trả có hạn trong 30 ngày tới sẽ hiện ở đây.' : 'Đặt ngày cưới để các việc gợi ý tự có hạn.'}</p></div>`;
  let shared = false; try { shared = localStorage.getItem('wedPlanShared:' + ID) === '1'; } catch (e) {}
  if (!shared) h += `<div class="card sec" style="display:flex;gap:14px;align-items:center"><span class="feat"><span class="ic" style="width:44px;height:44px;border-radius:14px;background:var(--accent2);color:var(--accent);display:grid;place-items:center">${icon('heart')}</span></span>
      <p style="flex:1"><b>Mời người ấy cùng làm</b><br><span class="muted" style="font-size:.9rem">Gửi link để cả hai cùng xem và sửa sổ tay này.</span></p><button class="btn pri sm" type="button" data-a="share">Mời</button></div>`;
  const B = vBackup();
  return (B.warn ? h.replace('<h2 class="h2">Sắp tới', B.h + '<h2 class="h2">Sắp tới') : h) + vApp() + vAct() + (B.warn ? '' : B.h);
}
/* sao lưu: mất link thì không ai lấy lại được sổ tay, nên nhắc tải file khi lâu chưa tải mà sổ tay đã có nhiều thay đổi */
function vBackup() {
  let bk = 0; try { bk = +(localStorage.getItem('wedPlanBk:' + ID) || 0); } catch (e) {}
  const items = ['t', 'e', 'g', 'p', 'h', 'q'].reduce((a, k) => a + live(k).length, 0), since = Object.values(doc.l).filter(e => e.t > bk).length, d = bk ? Math.floor((now() - bk) / 864e5) : 0;
  const warn = items >= 15 && since >= 10 && (!bk || d >= 14);
  const txt = warn ? (bk ? `<b>Đã ${d} ngày chưa sao lưu</b><br>Từ lần trước đã có ${since} thay đổi. Tải bản mới để phòng khi mất link.` : `<b>Chưa sao lưu lần nào</b><br>Nếu mất link, không ai lấy lại được sổ tay. Tải một bản về máy cho chắc.`)
    : `<b>Sao lưu</b><br>${bk ? `Lần gần nhất trên máy này: ${fdate(iso(new Date(bk)))}.` : 'Tải một bản về máy để phòng khi mất link.'} File không được mã hoá, cất cẩn thận.`;
  return { warn, h: `<div class="card sec cardc${warn ? ' bkw' : ''}"><span class="ic">${icon('dl')}</span><div style="flex:1"><p style="font-size:.92rem">${txt}</p><button class="btn ${warn ? 'pri ' : ''}sm" type="button" data-a="backup" style="margin-top:10px">${icon('dl', 's')}Tải bản sao lưu</button></div></div>` };
}
function dueTag(d) {
  const k = days(d); if (k == null) return '';
  const t = k < 0 ? `Quá hạn ${-k} ngày` : k === 0 ? 'Hôm nay' : k === 1 ? 'Ngày mai' : k <= 7 ? `Còn ${k} ngày` : 'Hạn ' + fdate(d);
  return `<span class="tag ${k < 0 ? 'bad' : k <= 7 ? 'warn' : 'dim'}">${icon('cal', 's')}${t}</span>`;
}

function vTodo() {
  const all = live('t'), T = all.map(([, x]) => x), done = T.filter(t => t.k).length;
  if (!all.length) return `<div class="list" style="margin-top:6px"><div class="empty"><b>Chưa có việc nào</b>Bắt đầu nhanh với danh sách gợi ý theo phong tục cưới hỏi, rồi sửa, xoá hoặc thêm việc riêng.<br><button class="btn pri" type="button" data-a="seed">${icon('todo')}Thêm ${TPL.length} việc gợi ý</button></div></div>`;
  const late = T.filter(t => !t.k && (days(dueOf(t)) ?? 1) < 0).length;
  const F = [['open', 'Chưa xong', T.length - done], ['all', 'Tất cả', T.length], ['late', 'Quá hạn', late], ['a', 'Của ' + ownN('a')], ['b', 'Của ' + ownN('b')], ['done', 'Đã xong', done]];
  let h = `<div class="card" style="margin-bottom:12px"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:10px"><b>${done}/${T.length} việc đã xong</b><span class="muted">${T.length ? Math.round(done / T.length * 100) : 0}%</span></div><div class="bar"><i style="width:${T.length ? done / T.length * 100 : 0}%"></i></div></div>`;
  h += `<div class="chips" role="group" aria-label="Lọc việc">${F.map(([k, n, c]) => `<button class="chip" type="button" data-a="tf" data-v="${k}" aria-pressed="${tf === k}">${esc(n)}${c != null ? ` <b>${c}</b>` : ''}</button>`).join('')}</div><div class="tools" style="margin-top:-4px"><button class="btn sm" type="button" data-a="ics" data-v="todo">${icon('cal', 's')}Nhắc trên lịch điện thoại</button></div>`;
  const ok = t => tf === 'all' ? true : tf === 'open' ? !t.k : tf === 'done' ? !!t.k : tf === 'late' ? !t.k && (days(dueOf(t)) ?? 1) < 0 : t.o === tf;
  let any = false;
  for (const [pk, pn] of PH) {
    const ps = all.filter(([, t]) => phaseOf(t) === pk);
    if (!ps.length) continue;
    const show = ps.filter(([, t]) => ok(t)); if (!show.length) continue; any = true;
    show.sort(([, a], [, b]) => (dueOf(a) || '9') < (dueOf(b) || '9') ? -1 : (dueOf(a) || '9') > (dueOf(b) || '9') ? 1 : (a.ord ?? 999) - (b.ord ?? 999));
    const d = ps.filter(([, t]) => t.k).length, open = !shut.has(pk);
    h += `<div class="list"><button class="grp" type="button" data-a="ph" data-v="${pk}" aria-expanded="${open}"><span class="n">${esc(pn)}</span><small>${d}/${ps.length}</small>${icon('down', 's')}</button>`;
    if (open) h += show.map(([id, t]) => { const du = dueOf(t);
      return `<div class="row${t.k ? ' done' : ''}"><button class="ck" type="button" role="checkbox" aria-checked="${!!t.k}" data-a="tk" data-id="${id}" aria-label="Đánh dấu xong: ${esc(t.n)}"><span>${icon('check')}</span></button>
        <button class="main" type="button" data-a="task" data-id="${id}"><span class="t">${esc(t.n)}</span><span class="m">${du && !t.k ? dueTag(du) : du ? `<span>${fdate(du)}</span>` : ''}${t.o && t.o !== 'c' ? `<span class="tag">${esc(ownN(t.o))}</span>` : ''}${t.x ? '<span>Có ghi chú</span>' : ''}</span></button></div>`; }).join('');
    h += '</div>';
  }
  if (!any) h += `<div class="list"><p class="empty"><b>Không có việc nào ở đây</b>${tf === 'open' ? 'Tất cả đã xong. Tuyệt vời!' : 'Thử chọn bộ lọc khác.'}</p></div>`;
  return h;
}

function vMoney() {
  const S = stats(), bud = doc.s.bud || 0, top = Math.max(bud, S.est) || 1;
  const by = { t: 0, g: 0, c: 0 }; S.E.forEach(e => by[e.w || 'c'] += costOf(e));
  let h = `<div class="card"><div class="two" style="gap:14px">
      <button type="button" class="main" data-a="set" style="text-align:left"><span class="muted" style="font-weight:800;font-size:.85rem">Ngân sách</span><span style="display:block;font:800 1.3rem var(--font-heading)">${bud ? esc(short(bud)) : '<span class="muted" style="font-size:1rem">Chưa đặt</span>'}</span></button>
      <div><span class="muted" style="font-weight:800;font-size:.85rem">Dự kiến tổng</span><span style="display:block;font:800 1.3rem var(--font-heading)" class="${bud && S.est > bud ? 'bad' : ''}">${esc(short(S.est))}</span></div>
      <div><span class="muted" style="font-weight:800;font-size:.85rem">Đã trả</span><span style="display:block;font:800 1.3rem var(--font-heading)" class="okc">${esc(short(S.paid))}</span></div>
      <div><span class="muted" style="font-weight:800;font-size:.85rem">Còn phải trả</span><span style="display:block;font:800 1.3rem var(--font-heading)">${esc(short(S.left))}</span></div></div>
    <div class="bar${bud && S.est > bud ? ' over' : ''}" style="height:10px;margin-top:14px"><i style="width:${S.paid / top * 100}%"></i><i style="width:${S.left / top * 100}%"></i></div>
    <p class="muted" style="font-size:.85rem;margin-top:8px">${bud && S.est > bud ? `<b class="bad">Vượt ngân sách ${esc(short(S.est - bud))}.</b> ` : bud ? `Còn dư ${esc(short(bud - S.est))} so với ngân sách. ` : ''}Nhà trai ${esc(short(by.t))} · Nhà gái ${esc(short(by.g))} · Chung ${esc(short(by.c))}</p>${S.E.length ? `<button class="btn sm" type="button" data-a="gosum" style="margin-top:10px">${icon('users', 's')}Chia chi phí hai nhà</button>` : ''}</div>`;
  if (!S.E.length) {
    h += `<h2 class="h2">Thêm nhanh</h2><div class="chips" style="flex-wrap:wrap">${QUICK.map(([n, c]) => `<button class="chip" type="button" data-a="qcost" data-n="${esc(n)}" data-c="${c}">${icon('plus', 's')} ${esc(n)}</button>`).join('')}</div>
      <div class="list"><p class="empty"><b>Chưa có khoản chi nào</b>Ghi từng khoản: giá dự kiến, giá chốt, tiền đã cọc. Sổ tay tự cộng và nhắc khoản sắp tới hạn trả.</p></div>`;
    return h;
  }
  for (const [ck, cn] of CAT) {
    const it = live('e').filter(([, e]) => (e.c || 'khac') === ck); if (!it.length) continue;
    it.sort(([, a], [, b]) => (b.u || 0) - (a.u || 0));
    const sum = it.reduce((a, [, e]) => a + costOf(e), 0);
    h += `<h2 class="h2">${esc(cn)} <small>${esc(short(sum))}</small></h2><div class="list">` + it.map(([id, e]) => {
      const l = leftOf(e), k = e.due && l ? days(e.due) : null;
      return `<div class="row"><button class="main" type="button" data-a="cost" data-id="${id}"><span class="t">${esc(e.n)}</span><span class="m">${payTag(e)}${e.w && e.w !== 'c' ? `<span>${esc((WHO.find(x => x[0] === e.w) || [])[1])}</span>` : ''}${e.v ? `<span>${esc(e.v)}</span>` : ''}${k != null ? dueTag(e.due) : ''}</span></button>
        <span class="amt">${esc(short(costOf(e)))}${l && e.pd ? `<small class="muted">còn ${esc(short(l))}</small>` : !e.pr && e.est ? '<small class="muted">dự kiến</small>' : ''}</span></div>`; }).join('') + '</div>';
  }
  return h;
}

function vGuest() {
  if (!doc.s.seat) return vGuestList();
  const seg2 = `<div class="dvs" style="grid-template-columns:1fr 1fr" role="group" aria-label="Khách mời"><button class="chip" type="button" data-a="gv" data-v="list" aria-pressed="${gv === 'list'}">${icon('users', 's')} Danh sách</button><button class="chip" type="button" data-a="gv" data-v="seat" aria-pressed="${gv === 'seat'}">${icon('lines', 's')} Xếp mâm</button></div>`;
  return seg2 + (seating() ? vSeat() : vGuestList());
}
function vGuestList() {
  const S = stats(), D = dupMap(), side = k => S.G.filter(g => g.sd === k).reduce((a, g) => a + (g.st !== 3 ? ppl(g) : 0), 0);
  const cnt = st => S.G.filter(g => g.st === st).length;
  let h = `<div class="card"><div class="stats" style="grid-template-columns:repeat(3,minmax(0,1fr));gap:8px">
      <div><span class="muted" style="font-weight:800;font-size:.82rem">Nhà trai</span><span style="display:block;font:800 1.35rem var(--font-heading)">${side('t')}</span></div>
      <div><span class="muted" style="font-weight:800;font-size:.82rem">Nhà gái</span><span style="display:block;font:800 1.35rem var(--font-heading)">${side('g')}</span></div>
      <button type="button" data-a="set" style="text-align:left"><span class="muted" style="font-weight:800;font-size:.82rem">Số mâm</span><span style="display:block;font:800 1.35rem var(--font-heading)">${S.mam}</span></button></div>
    <p class="muted" style="font-size:.85rem;margin-top:8px">${S.people} người (không tính khách báo không đến), ${doc.s.per || 10} người một mâm${doc.s.mam ? ` · tiền tiệc khoảng <b>${esc(short(S.mam * doc.s.mam))}</b>` : ''}.<br>${GST.map((n, i) => `${n} ${cnt(i)}`).join(' · ')}</p></div>`;
  if (!hasCard()) h += `<div class="card sec cardc"><span class="ic">${icon('send')}</span><div><b>Gửi thiệp, khách tự báo có đến không</b><p class="muted" style="font-size:.9rem;margin-top:2px">Gửi link thiệp mang tên riêng cho từng khách. Khách bấm trả lời trên thiệp, sổ tay tự cập nhật.</p><button class="btn pri sm" type="button" data-a="card" style="margin-top:12px">${icon('send', 's')}Kết nối thiệp cưới</button></div></div>`;
  const P = pendR();
  if (P.length) h += `<div class="list inbox sec"><div class="grp" style="cursor:default"><span class="n">Khách tự trả lời trên thiệp</span><small>${P.length}</small></div>${P.map(([rid, r]) => `<div class="row"><div class="main"><span class="t">${esc(r.n)}</span><span class="m">${rTag(r)}<span>${esc(fdate(iso(new Date(r.at))))}</span></span>${r.x ? `<span class="rx">“${esc(r.x)}”</span>` : ''}</div>
    <div class="acts"><button class="btn sm pri" type="button" data-a="radd" data-id="${rid}">${icon('plus', 's')}Thêm vào danh sách</button>${S.G.length ? `<button class="btn sm" type="button" data-a="rmatch" data-id="${rid}">Là khách có sẵn</button>` : ''}<button class="btn sm" type="button" data-a="rskip" data-id="${rid}">Bỏ qua</button></div></div>`).join('')}</div>`;
  if (D.size) h += `<p class="note sec">${icon('alert', 's')}<span>Có ${D.size} khách có thể bị trùng tên hoặc số điện thoại. <button type="button" data-a="gf" data-v="dup">Xem</button></span></p>`;
  if (!S.G.length) return h + `<div class="list sec"><div class="empty"><b>Chưa có khách nào</b>Thêm từng người, hoặc nhập cả danh sách từ file Excel, danh bạ hay chữ dán vào.<br><button class="btn pri" type="button" data-a="bulk">${icon('file')}Nhập danh sách khách</button></div></div>`;
  const F = [['all', 'Tất cả'], ['t', 'Nhà trai'], ['g', 'Nhà gái'], ['s0', 'Chưa mời'], ['s1', 'Đã mời'], ['s2', 'Sẽ đến'], ['s3', 'Không đến']];
  if (D.size) F.push(['dup', 'Có thể trùng']);
  h += `<div class="sec"><div class="srch">${icon('search')}<input id="gq" type="search" placeholder="Tìm khách theo tên, số điện thoại…" aria-label="Tìm khách" value="${esc(gq)}" autocomplete="off"></div>
    <div class="chips" role="group" aria-label="Lọc khách">${F.map(([k, n]) => `<button class="chip" type="button" data-a="gf" data-v="${k}" aria-pressed="${gf === k}">${esc(n)}</button>`).join('')}</div>
    <div class="tools"><button class="btn sm" type="button" data-a="bulk">${icon('file', 's')}Nhập danh sách</button><button class="btn sm" type="button" data-a="csv">${icon('dl', 's')}Tải về (Excel)</button>${hasCard() ? `<button class="btn sm" type="button" data-a="cardlink">${icon('share', 's')}Link thiệp chung</button>` : ''}</div></div><div id="glist"></div>`;
  return h;
}
/* danh sách khách vẽ riêng để gõ tìm không làm mất chỗ con trỏ */
function gList() {
  const box = $('glist'); if (!box) return;
  const D = dupMap(), q = fold(gq), qd = gq.replace(/\D/g, '');
  const ok = ([id, g]) => (gf === 'all' || (gf === 't' || gf === 'g' ? g.sd === gf : gf === 'dup' ? D.has(id) : g.st === +gf.slice(1)))
    && (!q || fold(g.n).includes(q) || fold(g.gp).includes(q) || (qd.length >= 3 && String(g.tel || '').replace(/\D/g, '').includes(qd)));
  const L = live('g').filter(ok);
  if (!L.length) { box.innerHTML = '<div class="list"><p class="empty"><b>Không có khách nào khớp</b>Thử tìm tên khác hoặc chọn bộ lọc khác.</p></div>'; return; }
  const groups = new Map();
  L.sort(([, a], [, b]) => (a.sd || 'z').localeCompare(b.sd || 'z') || (a.gp || '~').localeCompare(b.gp || '~', 'vi') || gkey(a.n).localeCompare(gkey(b.n), 'vi'));
  for (const x of L) { const k = (x[1].sd === 't' ? 'Nhà trai' : x[1].sd === 'g' ? 'Nhà gái' : 'Chưa chọn bên') + (x[1].gp ? ' · ' + x[1].gp : ''); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(x); }
  let h = ''; const card = hasCard();
  for (const [k, xs] of groups) {
    h += `<div class="list"><div class="grp" style="cursor:default"><span class="n">${esc(k)}</span><small>${xs.reduce((a, [, g]) => a + ppl(g), 0)} người</small></div>` + xs.map(([id, g]) =>
      `<div class="row"><button class="main" type="button" data-a="guest" data-id="${id}"><span class="t">${esc(g.n)}</span><span class="m">${ppl(g) > 1 ? `<span>${ppl(g)} người</span>` : ''}${g.tel ? `<span>${esc(g.tel)}</span>` : ''}${D.has(id) ? '<span class="tag warn">Có thể trùng</span>' : ''}</span>${g.rx ? `<span class="rx">“${esc(g.rx)}”</span>` : ''}</button>
        ${card ? `<button class="sendb" type="button" data-a="send1" data-id="${id}" aria-label="Gửi thiệp cho ${esc(g.n)}">${icon('send')}</button>` : ''}<button class="stbtn" type="button" data-a="gst" data-id="${id}" aria-label="Trạng thái: ${GST[g.st || 0]}. Bấm để đổi"><span class="tag ${GSTC[g.st || 0]}">${GST[g.st || 0]}</span></button></div>`).join('') + '</div>';
  }
  box.innerHTML = h;
}

/* ---------------- Bảng sửa (trượt từ dưới lên) ---------------- */
const sh = $('sh');
let onSave = null;
function sheet(title, body, foot, save) {
  $('shT').textContent = title; $('shB').innerHTML = body; $('shF').innerHTML = foot; onSave = save || null;
  if (!sh.open) { sh.showModal(); history.pushState({ sheet: 1 }, ''); }
  $('shB').scrollTop = 0;
  const f = $('shB').querySelector('[data-focus]'); if (f && !matchMedia('(pointer:coarse)').matches) f.focus();
}
let selfBack = false, closing = false;   // đóng bảng bằng nút → tự lùi lịch sử; bỏ qua popstate do chính mình gây ra
const unSheet = () => { onSave = null; if (history.state && history.state.sheet) { selfBack = true; history.back(); } };
function closeSheet() { if (!sh.open) return; closing = true; unSheet(); sh.close(); }
// sự kiện "close" có thể đến trễ, khi bảng khác đã mở: đóng bằng nút thì đã dọn ở trên; bảng đang mở lại thì bỏ qua
sh.addEventListener('close', () => { if (closing) { closing = false; return; } if (!sh.open) unSheet(); });
addEventListener('popstate', () => { if (selfBack) { selfBack = false; return; } if (sh.open) sh.close(); });
sh.addEventListener('click', e => { if (e.target === sh) closeSheet(); });   // bấm ra ngoài
const seg = (name, opts, cur) => `<div class="seg" role="radiogroup" data-seg="${name}">${opts.map(([v, n]) => `<button class="chip" type="button" role="radio" data-v="${v}" aria-checked="${String(cur) === String(v)}">${esc(n)}</button>`).join('')}</div>`;
const segV = name => { const b = $('shB').querySelector(`[data-seg="${name}"] [aria-checked=true]`); return b ? b.dataset.v : ''; };
const val = id => ($(id)?.value || '').trim();
const mIn = (id, label, v, hint) => `<label class="f"><span class="l">${label}</span><input id="${id}" class="mn" inputmode="numeric" autocomplete="off" placeholder="0" value="${v ? Math.round(v).toLocaleString('vi-VN') : ''}"><span class="hint" data-w="${id}">${v ? words(v) : hint || ''}</span></label>`;
const foot = (del, saveTxt) => `${del ? `<button class="btn del" type="button" data-a="del" aria-label="Xoá">${icon('trash', 's')}Xoá</button>` : ''}<button class="btn" type="button" data-a="close">Huỷ</button><button class="btn pri" type="button" data-a="save">${saveTxt || 'Lưu'}</button>`;
function req(id, msg) { const i = $(id); if (i.value.trim()) return true; let e = i.parentElement.querySelector('.err'); if (!e) { e = document.createElement('span'); e.className = 'err'; i.after(e); } e.textContent = msg; i.focus(); return false; }

function editTask(id) {
  const t = id ? doc.t[id] : { n: '', o: 'c', ph: tf && PH.some(p => p[0] === tf) ? tf : 'p3' };
  const du = id ? dueOf(t) : '';
  sheet(id ? 'Sửa việc' : 'Thêm việc', `
    <label class="f"><span class="l">Việc cần làm</span><input id="fN" maxlength="120" data-focus value="${esc(t.n)}" placeholder="Ví dụ: Đặt bánh cưới" autocomplete="off"></label>
    <div class="f"><span class="l">Ai lo việc này</span>${seg('o', OWN(), t.o || 'c')}</div>
    <div class="two st2"><label class="f"><span class="l">Mốc</span><select id="fP">${PH.map(([k, n]) => `<option value="${k}"${phaseOf(t) === k ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></label>
    <label class="f"><span class="l">Hạn</span><input id="fD" type="date" value="${esc(du)}">${t.off != null && !t.due && doc.s.d ? '<span class="hint">Tự tính theo ngày cưới</span>' : ''}</label></div>
    <label class="f"><span class="l">Ghi chú</span><textarea id="fX" maxlength="1000" placeholder="Số điện thoại, địa chỉ, ý tưởng…">${esc(t.x)}</textarea></label>
    ${id ? `<label class="chk"><input type="checkbox" id="fK"${t.k ? ' checked' : ''}> Đã xong</label>` : ''}`, foot(!!id), () => {
    if (!req('fN', 'Nhập tên việc nhé')) return false;
    const o = { ...(id ? doc.t[id] : { ord: 999 }), n: val('fN'), o: segV('o') || 'c', ph: $('fP').value, x: val('fX'), u: now() };
    const d = $('fD').value; if (d !== du) o.due = d; if (!d) o.due = '';
    if (id) o.k = $('fK').checked ? 1 : 0; else o.k = 0;
    doc.t[id || 't' + nid()] = o; return true;
  });
  curDel = id ? () => { doc.t[id] = { u: now(), del: 1 }; } : null;
}
let curDel = null;

function editCost(id, preset) {
  const e = id ? doc.e[id] : { n: preset?.n || '', c: preset?.c || 'khac', w: 'c' };
  sheet(id ? 'Sửa khoản chi' : 'Thêm khoản chi', `
    <label class="f"><span class="l">Tên khoản</span><input id="fN" maxlength="100" data-focus value="${esc(e.n)}" placeholder="Ví dụ: Nhà hàng tiệc cưới" autocomplete="off"></label>
    <label class="f"><span class="l">Hạng mục</span><select id="fC">${CAT.map(([k, n]) => `<option value="${k}"${(e.c || 'khac') === k ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></label>
    <div class="two st2">${mIn('fE', 'Dự kiến', e.est, 'Số tiền ước tính')}${mIn('fR', 'Giá chốt', e.pr, 'Khi đã thống nhất giá')}</div>
    ${mIn('fPd', 'Đã trả (gồm tiền cọc)', e.pd)}
    <div class="tools" style="margin-top:-6px"><button class="btn sm" type="button" data-a="payall">${icon('check', 's')}Đã trả đủ</button></div>
    <label class="f"><span class="l">Hạn trả tiếp</span><input id="fD" type="date" value="${esc(e.due)}"><span class="hint">Sổ tay nhắc khi còn dưới 30 ngày</span></label>
    <div class="f"><span class="l">Ai chi</span>${seg('w', WHO, e.w || 'c')}</div>
    <div class="two st2"><label class="f"><span class="l">Nhà cung cấp</span><input id="fV" maxlength="80" value="${esc(e.v)}" placeholder="Tên cửa hàng, studio…" autocomplete="off"></label>
    <label class="f"><span class="l">Số điện thoại</span><span class="lk"><input id="fT" type="tel" inputmode="tel" maxlength="20" value="${esc(e.tel)}" placeholder="0912 345 678" autocomplete="off">${e.tel ? `<a class="btn" href="tel:${esc(String(e.tel).replace(/[^\d+]/g, ''))}" aria-label="Gọi">${icon('phone', 's')}</a>` : ''}</span></label></div>
    <label class="f"><span class="l">Ghi chú</span><textarea id="fX" maxlength="1000" placeholder="Điều khoản, những gì đã gồm trong giá…">${esc(e.x)}</textarea></label>`, foot(!!id), () => {
    if (!req('fN', 'Nhập tên khoản chi nhé')) return false;
    doc.e[id || 'e' + nid()] = { ...(id ? doc.e[id] : {}), n: val('fN'), c: $('fC').value, est: num($('fE').value), pr: num($('fR').value), pd: num($('fPd').value), due: $('fD').value, w: segV('w') || 'c', v: val('fV'), tel: val('fT'), x: val('fX'), u: now() };
    return true;
  });
  curDel = id ? () => { doc.e[id] = { u: now(), del: 1 }; } : null;
}

function editGuest(id) {
  editGuest.cur = id || null;
  const g = id ? doc.g[id] : { n: '', sd: gf === 't' || gf === 'g' ? gf : '', c: 1, st: 0 };
  const D = id ? dupMap().get(id) : null;
  sheet(id ? 'Sửa khách' : 'Thêm khách', `
    ${id && hasCard() ? `<div class="tools"><button class="btn sm pri" type="button" data-a="send1" data-id="${id}">${icon('send', 's')}Gửi thiệp cho khách này</button></div>` : ''}
    ${g.ra ? `<p class="note" style="background:var(--okbg);color:var(--ok)">${icon('msg', 's')}<span>Khách trả lời trên thiệp ngày ${esc(fdate(iso(new Date(g.ra))))}: ${g.st === 2 ? 'sẽ đến' + (ppl(g) > 1 ? ', ' + ppl(g) + ' người' : '') : 'không đến được'}.${g.rx ? `<br>“${esc(g.rx)}”` : ''}</span></p>` : ''}
    ${D ? `<p class="note">${icon('alert', 's')}<span>Có thể trùng với: ${[...D].map(x => `<b>${esc(doc.g[x].n)}</b> (${doc.g[x].sd === 't' ? 'nhà trai' : doc.g[x].sd === 'g' ? 'nhà gái' : 'chưa chọn bên'})`).join(', ')}. <button type="button" data-a="notdup">Không trùng</button></span></p>` : ''}
    <label class="f"><span class="l">Tên khách</span><input id="fN" maxlength="80" data-focus value="${esc(g.n)}" placeholder="Ví dụ: Chú Minh và gia đình" autocapitalize="words" autocomplete="off"><span class="hint" id="fDup"></span></label>
    <div class="f"><span class="l">Khách bên</span>${seg('sd', [['t', 'Nhà trai'], ['g', 'Nhà gái']], g.sd)}</div>
    <label class="f"><span class="l">Nhóm</span><input id="fG" maxlength="40" list="gpL" value="${esc(g.gp)}" placeholder="Họ hàng, bạn học, đồng nghiệp…" autocomplete="off"><datalist id="gpL">${[...new Set([...GRP, ...live('g').map(([, x]) => x.gp).filter(Boolean)])].map(x => `<option value="${esc(x)}">`).join('')}</datalist></label>
    <div class="two st2"><div class="f"><span class="l">Số người đi cùng</span><div class="step"><button type="button" data-a="dec" aria-label="Bớt một người">−</button><input id="fC" type="number" inputmode="numeric" min="1" max="99" value="${ppl(g)}" aria-label="Số người"><button type="button" data-a="inc" aria-label="Thêm một người">+</button></div></div>
    <label class="f"><span class="l">Số điện thoại</span><input id="fT" type="tel" inputmode="tel" maxlength="20" value="${esc(g.tel)}" placeholder="Không bắt buộc" autocomplete="off"></label></div>
    <div class="f"><span class="l">Trạng thái</span>${seg('st', GST.map((n, i) => [i, n]), g.st || 0)}</div>
    <label class="f"><span class="l">Ghi chú</span><textarea id="fX" maxlength="500" placeholder="Mời dự lễ nào, ăn chay, cần xe đón…">${esc(g.x)}</textarea></label>`, foot(!!id), () => {
    if (!req('fN', 'Nhập tên khách nhé')) return false;
    doc.g[id || 'g' + nid()] = { ...(id ? doc.g[id] : {}), n: val('fN'), sd: segV('sd'), gp: val('fG'), c: Math.max(1, Math.min(99, +$('fC').value || 1)), tel: val('fT'), st: +segV('st') || 0, x: val('fX'), u: now() };
    return true;
  });
  curDel = id ? () => { doc.g[id] = { u: now(), del: 1 }; } : null;
  // báo trùng ngay khi gõ tên
  $('fN').addEventListener('input', () => { const k = gkey($('fN').value), hit = k.length >= 2 && live('g').find(([x, o]) => x !== id && gkey(o.n) === k); $('fDup').innerHTML = hit ? `<span class="warnc">Đã có <b>${esc(hit[1].n)}</b> (${hit[1].sd === 't' ? 'nhà trai' : hit[1].sd === 'g' ? 'nhà gái' : 'chưa chọn bên'})</span>` : ''; });
}

/* ---------------- Nhập danh sách khách ----------------
   Nguồn: file Excel (.xlsx), CSV, chữ dán vào (kể cả các ô copy từ Excel, Google Sheets), danh bạ điện thoại.
   Mọi nguồn đều đưa về bảng các dòng, rồi tự nhận cột: tên, số người, điện thoại, bên, nhóm, trạng thái, ghi chú. */
let impF = null;    // {name, rows} khi đã chọn file / danh bạ
let impR = [];      // các dòng đã nhận ra: {n, c, tel, sd, gp, st, x, on, dup}
async function unzip(buf) {      // đọc file .xlsx (là file zip): trả về {tên file: Uint8Array}
  const u = new Uint8Array(buf), v = new DataView(buf), out = {};
  let e = u.length - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw 0;
  let p = v.getUint32(e + 16, true); const n = v.getUint16(e + 10, true), td = new TextDecoder();
  for (let i = 0; i < n; i++) {
    const m = v.getUint16(p + 10, true), cs = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), xl = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true), off = v.getUint32(p + 42, true);
    const name = td.decode(u.subarray(p + 46, p + 46 + nl)); p += 46 + nl + xl + cl;
    if (!/^xl\/(sharedStrings\.xml|workbook\.xml|_rels\/workbook\.xml\.rels|worksheets\/[^/]+\.xml)$/.test(name)) continue;
    const s = off + 30 + v.getUint16(off + 26, true) + v.getUint16(off + 28, true), raw = u.subarray(s, s + cs);
    out[name] = m === 0 ? raw : m === 8 ? await pipe(raw, new DecompressionStream('deflate-raw')) : null;
  }
  return out;
}
async function readXlsx(buf) {
  const Z = await unzip(buf), td = new TextDecoder(), X = k => Z[k] ? new DOMParser().parseFromString(td.decode(Z[k]), 'application/xml') : null;
  const all = (d, tag) => d ? [...d.getElementsByTagNameNS('*', tag)] : [];
  const SS = all(X('xl/sharedStrings.xml'), 'si').map(si => all(si, 't').map(t => t.textContent).join(''));
  // trang tính đầu tiên theo thứ tự trong sổ
  let path = '';
  const wb = X('xl/workbook.xml'), rels = X('xl/_rels/workbook.xml.rels'), s1 = all(wb, 'sheet')[0];
  if (s1 && rels) { const id = s1.getAttribute('r:id') || s1.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id'), r = all(rels, 'Relationship').find(x => x.getAttribute('Id') === id); if (r) path = 'xl/' + r.getAttribute('Target').replace(/^\/?xl\//, '').replace(/^\//, ''); }
  if (!Z[path]) path = Object.keys(Z).filter(k => k.startsWith('xl/worksheets/')).sort()[0];
  if (!path) throw 0;
  const rows = [];
  for (const r of all(X(path), 'row')) {
    const row = [];
    for (const c of all(r, 'c')) {
      const col = (c.getAttribute('r') || '').replace(/\d+/g, '').split('').reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1, t = c.getAttribute('t');
      const vv = all(c, 'v')[0]?.textContent ?? '';
      row[col >= 0 ? col : row.length] = t === 's' ? SS[+vv] ?? '' : t === 'inlineStr' ? all(c, 't').map(x => x.textContent).join('') : vv;
    }
    rows.push(Array.from(row, x => String(x ?? '').trim()));
    if (rows.length > 2000) break;
  }
  return rows;
}
function readCsv(t) {
  const L = t.replace(/^﻿/, '').split(/\r?\n/).slice(0, 5).join('\n'), cnt = ch => (L.match(new RegExp(ch, 'g')) || []).length;
  const sep = cnt('\t') ? '\t' : cnt(';') > cnt(',') ? ';' : ',', rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (q) { if (ch === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += ch; continue; }
    if (ch === '"' && !f) q = true; else if (ch === sep) { row.push(f.trim()); f = ''; } else if (ch === '\n' || ch === '\r') { if (ch === '\r' && t[i + 1] === '\n') i++; row.push(f.trim()); rows.push(row); row = []; f = ''; } else if (ch !== '﻿') f += ch;
  }
  if (f || row.length) { row.push(f.trim()); rows.push(row); }
  return rows;
}
/* nhận dạng từng loại ô */
const telOf = s => { let d = String(s || '').replace(/[^\d+]/g, '').replace(/^\+?84/, '0'); if (/^[1-9]\d{8}$/.test(d)) d = '0' + d; return /^0\d{9,10}$/.test(d) ? d : ''; };
const sideOf = s => { const f = fold(s).replace(/[^a-z ]/g, '').trim(); return /^(nha trai|ben trai|trai|nt|chu re|ben chu re|ben nam)$/.test(f) ? 't' : /^(nha gai|ben gai|gai|ng|co dau|ben co dau|ben nu)$/.test(f) ? 'g' : ''; };
const stOf = s => { const f = fold(s); const i = GST.findIndex(x => fold(x) === f); return i >= 0 ? i : /^(co|se den|di|ok|x)$/.test(f) ? 2 : /^(khong|khong di)$/.test(f) ? 3 : -1; };
const HD = [['n', /^(ho va ten|ho ten|ten|ten khach|khach|khach moi|danh sach|nguoi duoc moi|name|full name)$/], ['c', /^(so nguoi|sl|so luong|nguoi|so khach|di cung|so suat)$/],
  ['tel', /^(sdt|so dt|so dien thoai|dien thoai|dt|phone|mobile|di dong)$/], ['sd', /^(ben|nha|thuoc ben|ben nao)$/], ['gp', /^(nhom|quan he|moi quan he|nhom khach|loai|group)$/],
  ['st', /^(trang thai|tinh trang|xac nhan|di khong)$/], ['x', /^(ghi chu|note|ghi chu them|dia chi)$/], ['-', /^(stt|tt|so tt|#)$/]];
const hdOf = s => { const f = fold(s).replace(/[^a-z0-9# ]/g, ' ').replace(/\s+/g, ' ').trim(); const h = HD.find(([, re]) => re.test(f)); return h ? h[0] : ''; };
function rowsToGuests(rows) {
  rows = rows.map(r => r.map(x => String(x ?? '').trim())).filter(r => r.some(Boolean));
  // dòng tiêu đề: trong 5 dòng đầu, dòng có ít nhất một ô là tên cột quen thuộc (phải có cột tên)
  let H = null, hi = rows.slice(0, 5).findIndex(r => r.map(hdOf).includes('n'));
  if (hi >= 0) { H = rows[hi].map(hdOf); rows = rows.slice(hi + 1); }
  const G = [];
  for (const r of rows) {
    const g = { n: '', c: 0, tel: '', sd: '', gp: '', st: -1, x: '' }, rest = [];
    if (H) {
      r.forEach((v, i) => {
        if (!v) return; const k = H[i];
        if (k === 'n') g.n = g.n ? g.n + ' ' + v : v;
        else if (k === 'c') g.c = +String(v).replace(/\D/g, '') || 0;
        else if (k === 'tel') g.tel = telOf(v) || g.tel;
        else if (k === 'sd') g.sd = sideOf(v);
        else if (k === 'gp') g.gp = v;
        else if (k === 'st') g.st = stOf(v);
        else if (k === 'x') g.x = g.x ? g.x + '; ' + v : v;
        else if (k !== '-') rest.push(v);
      });
      if (rest.length) g.x = [g.x, ...rest].filter(Boolean).join('; ');
    } else if (r.filter(Boolean).length === 1) Object.assign(g, lineOf(r.find(Boolean)));
    else {
      // không có tiêu đề: đoán theo nội dung từng ô
      for (const v of r) {
        if (!v) continue;
        if (!g.tel && telOf(v)) g.tel = telOf(v);
        else if (!g.c && /^\d{1,2}(\s*(nguoi|người|ng))?$/i.test(v) && +v.replace(/\D/g, '') <= 50) { if (g.n || +v.replace(/\D/g, '') > 0) g.c = g.n ? +v.replace(/\D/g, '') : 0; }
        else if (!g.sd && sideOf(v)) g.sd = sideOf(v);
        else if (stOf(v) >= 0 && fold(v).length > 2) g.st = stOf(v);
        else if (!g.n && /\p{L}/u.test(v)) g.n = v;
        else if (!g.gp && GRP.some(x => fold(x) === fold(v))) g.gp = v;
        else if (/\p{L}/u.test(v)) g.x = g.x ? g.x + '; ' + v : v;
      }
    }
    g.n = g.n.replace(/\s+/g, ' ').trim().slice(0, 80);
    if (!g.n || !/\p{L}/u.test(g.n) || /^(tong|tong cong|cong)\b/.test(fold(g.n))) continue;
    g.c = Math.max(1, Math.min(50, g.c || 1)); g.x = g.x.slice(0, 300); g.gp = g.gp.slice(0, 40);
    G.push(g); if (G.length >= 1000) break;
  }
  return G;
}
/* một dòng chữ tự do: "Bác Tư và gia đình – 4 người – 0912 345 678 (nhà trai)" */
function lineOf(l) {
  let s = ' ' + l.replace(/^\s*(\d{1,4}[.)]|[-*•+])\s+/, '') + ' ', tel = '', c = 0, sd = '';
  s = s.replace(/(\+?84|0)[\d .-]{8,13}\d/, m => { const t = telOf(m); if (t) { tel = t; return ' '; } return m; });
  s = s.replace(/\(([^)]*)\)/g, (m, x) => { const k = sideOf(x); if (k) { sd = k; return ' '; } return m; });
  s = s.replace(/[,;–—|\t-]\s*(nh[àa] trai|nh[àa] g[áa]i|b[êe]n trai|b[êe]n g[áa]i)\s*(?=[,;–—|\t-]|$)/i, (m, x) => { sd = sideOf(x); return ' '; });
  /* số đứng cuối dòng là số người, trừ khi nó thuộc tên nhóm: "Bạn Hải lớp 12", "Anh Nam phòng 3" */
  s = s.replace(/(^|[,;–—|\t-]|\s)\s*(\d{1,2})\s*(người|nguoi|ng|khách|suất)?\.?\s*$/iu, (m, a, n, u, at, all) => {
    if (!u && /\s/.test(a || ' ') && /(^|\s)(lớp|lop|khoá|khóa|khoa|k|phòng|phong|tổ|to|đội|doi|nhóm|nhom|số|so|tầng|tang|xóm|xom|khu|ngõ|ngo|đơn vị|team|câu lạc bộ|clb)\s*$/iu.test(all.slice(0, at))) return m;
    c = +n; return ' ';
  });
  s = s.replace(/(\d{1,2})\s*(người|ng)(?![\p{L}\p{M}])/iu, (m, n) => { if (!c) c = +n; return ' '; });
  const n = s.replace(/\s+[,;–—|-]\s*$/, '').replace(/^[\s,;–—|-]+|[\s,;–—|-]+$/g, '').replace(/\s+/g, ' ');
  return { n, c, tel, sd };
}
function impMark() {
  const N = new Set(), T = new Set();
  for (const [, g] of live('g')) { N.add(gkey(g.n)); const t = String(g.tel || '').replace(/\D/g, ''); if (t.length >= 9) T.add(t.slice(-9)); }
  const seenN = new Set(), seenT = new Set();
  for (const g of impR) {
    const k = gkey(g.n), t = g.tel.slice(-9);
    g.dup = (k.length >= 2 && N.has(k)) || (t && T.has(t)) ? 'old' : (k.length >= 2 && seenN.has(k)) || (t && seenT.has(t)) ? 'self' : '';
    g.on = !g.dup; seenN.add(k); if (t) seenT.add(t);
  }
}
function impDraw() {
  const box = $('impP'); if (!box) return;
  const sd0 = segV('sd'), on = impR.filter(g => g.on), ppl0 = on.reduce((a, g) => a + g.c, 0), old = impR.filter(g => g.dup).length;
  $('shF').querySelector('[data-a=save]').textContent = on.length ? `Thêm ${on.length} khách` : 'Thêm khách';
  if (!impR.length) { box.innerHTML = impF ? `<p class="err" style="display:block">Không tìm thấy tên khách nào trong ${esc(impF.name)}. File cần có một cột tên khách.</p>` : ''; return; }
  box.innerHTML = `<h3 class="h2">Xem lại trước khi thêm <small>${on.length}/${impR.length} khách · ${ppl0} người</small></h3>
    ${old ? `<p class="note" style="margin-bottom:10px">${icon('alert', 's')}<span>${old} khách bị trùng với danh sách hoặc lặp lại trong file nên được bỏ chọn. Tích lại nếu đó là người khác trùng tên.</span></p>` : ''}
    <div class="list imp">${impR.slice(0, 1000).map((g, i) => `<label class="row"><input type="checkbox" data-i="${i}"${g.on ? ' checked' : ''}><span class="main"><span class="t">${esc(g.n)}</span><span class="m">${g.c > 1 ? `<span>${g.c} người</span>` : ''}${(g.sd || sd0) ? `<span>${sideN(g.sd || sd0)}</span>` : ''}${g.tel ? `<span>${esc(g.tel)}</span>` : ''}${g.gp ? `<span>${esc(g.gp)}</span>` : ''}${g.st > 0 ? `<span>${GST[g.st]}</span>` : ''}${g.dup === 'old' ? '<span class="tag warn">Đã có trong danh sách</span>' : g.dup === 'self' ? '<span class="tag warn">Lặp lại trong file</span>' : ''}</span>${g.x ? `<span class="rx">${esc(g.x)}</span>` : ''}</span></label>`).join('')}</div>`;
}
function impRun() {
  impR = impF ? rowsToGuests(impF.rows) : rowsToGuests($('fL').value.split(/\r?\n/).slice(0, 2000).map(l => l.includes('\t') ? l.split('\t') : [l]));
  impMark(); impDraw();
}
function bulk() {
  impF = null; impR = [];
  const pick = 'contacts' in navigator && 'ContactsManager' in window;
  sheet('Nhập danh sách khách', `
    <div class="imps">
      <button class="imb" type="button" data-a="impf">${icon('file')}<span><b>Chọn file Excel</b><small>File .xlsx hoặc .csv</small></span></button>
      ${pick ? `<button class="imb" type="button" data-a="impc">${icon('phone')}<span><b>Chọn từ danh bạ</b><small>Danh bạ điện thoại</small></span></button>` : ''}
    </div>
    <input type="file" id="impI" accept=".xlsx,.csv,.txt,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden>
    <div id="impS"></div>
    <label class="f" id="impT"><span class="l">Hoặc dán danh sách vào đây</span><textarea id="fL" data-focus rows="6" style="min-height:150px" placeholder="Bác Tư và gia đình, 4 người, 0912 345 678&#10;Chị Lan&#10;Anh Tuấn (đồng nghiệp), 2"></textarea><span class="hint">Mỗi dòng một người. Có thể ghi thêm số người, số điện thoại. Copy các ô từ Excel, Google Sheets dán vào cũng được.</span></label>
    <div class="f"><span class="l">Khách bên</span>${seg('sd', [['t', 'Nhà trai'], ['g', 'Nhà gái'], ['', 'Chưa rõ']], gf === 'g' ? 'g' : gf === 't' ? 't' : '')}<span class="hint">Dùng cho khách chưa ghi bên trong danh sách.</span></div>
    <label class="f"><span class="l">Nhóm</span><input id="fG" maxlength="40" list="gpL2" placeholder="Không bắt buộc" autocomplete="off"><datalist id="gpL2">${GRP.map(x => `<option value="${esc(x)}">`).join('')}</datalist><span class="hint">Dùng cho khách chưa ghi nhóm.</span></label>
    <div id="impP"></div>`, foot(false, 'Thêm khách'), () => {
    if (!impR.length) { if (impF) return false; return req('fL', 'Chọn file hoặc dán danh sách khách vào đây nhé'), false; }
    const L = impR.filter(g => g.on); if (!L.length) { toast('Chưa chọn khách nào'); return false; }
    const sd = segV('sd'), gp = val('fG'), u = now();
    L.forEach(g => { doc.g['g' + nid()] = { n: g.n, c: g.c, sd: g.sd || sd, gp: g.gp || gp, ...(g.tel ? { tel: g.tel } : {}), ...(g.x ? { x: g.x } : {}), st: g.st >= 0 ? g.st : 0, u }; });
    toast(`Đã thêm ${L.length} khách`); window.stat?.('sotay/nhap-khach'); return true;
  });
  curDel = null;
  let tt = 0;
  $('fL').addEventListener('input', () => { clearTimeout(tt); tt = setTimeout(impRun, 250); });
  $('impI').addEventListener('change', async e => { const f = e.target.files[0]; e.target.value = ''; if (f) impFile(f); });
  $('impP').addEventListener('change', e => { const i = e.target.dataset.i; if (i == null) return; impR[+i].on = e.target.checked; impDraw(); });
  $('shB').querySelector('[data-seg=sd]').addEventListener('click', () => setTimeout(impDraw, 0));
}
function impSrc(name, rows) {
  impF = rows ? { name, rows } : null;
  $('impS').innerHTML = impF ? `<p class="note" style="margin-bottom:12px">${icon('file', 's')}<span style="flex:1">Đang dùng <b>${esc(name)}</b></span><button type="button" data-a="impx">Bỏ</button></p>` : '';
  $('impT').hidden = !!impF; impRun();
}
async function impFile(f) {
  if (f.size > 8e6) { toast('File quá lớn'); return; }
  try {
    const buf = await f.arrayBuffer(), u = new Uint8Array(buf, 0, 4);
    if (u[0] === 0x50 && u[1] === 0x4b) { if (!window.DecompressionStream) throw 'old'; impSrc(f.name, await readXlsx(buf)); }
    else if (u[0] === 0xd0 && u[1] === 0xcf) toast('Đây là file Excel đời cũ (.xls). Mở bằng Excel rồi lưu lại thành .xlsx nhé', 5000);
    else impSrc(f.name, readCsv(new TextDecoder().decode(buf)));
  } catch (e) { toast(e === 'old' ? 'Trình duyệt này chưa đọc được file Excel. Hãy lưu thành .csv' : 'Không đọc được file này. Hãy lưu thành .xlsx hoặc .csv', 4500); }
}
async function impContacts() {
  try {
    const L = await navigator.contacts.select(['name', 'tel'], { multiple: true });
    if (L && L.length) impSrc(`${L.length} người từ danh bạ`, L.map(c => [(c.name || [])[0] || '', (c.tel || [])[0] || '']).map(([n, t]) => [n, telOf(t)]));
  } catch (e) {}
}

function settings() {
  const s = doc.s;
  sheet('Cài đặt sổ tay', `
    <div class="two st2"><label class="f"><span class="l">Chú rể</span><input id="fA" maxlength="40" value="${esc(s.a)}" autocapitalize="words" autocomplete="off"></label>
    <label class="f"><span class="l">Cô dâu</span><input id="fB" maxlength="40" value="${esc(s.b)}" autocapitalize="words" autocomplete="off"></label></div>
    <label class="f"><span class="l">Ngày cưới</span><input id="fD" type="date" min="2000-01-01" max="2199-12-31" value="${esc(s.d)}"><span class="hint">Hạn của các việc gợi ý tự tính theo ngày này.</span></label>
    ${mIn('fBud', 'Tổng ngân sách', s.bud)}
    <div class="two st2">${mIn('fM', 'Giá một mâm', s.mam)}<label class="f"><span class="l">Số người một mâm</span><input id="fPer" type="number" inputmode="numeric" min="4" max="20" value="${s.per || 10}"></label></div>
    <label class="chk"><input type="checkbox" id="fSeat"${s.seat ? ' checked' : ''}> Xếp khách vào từng mâm</label>
    <p class="muted" style="font-size:.88rem;margin:-4px 0 14px">Bật khi tiệc ở nhà hàng hoặc trung tâm tiệc cưới có bàn đánh số. Cỗ ở nhà văn hoá, sân bóng… thì không cần.</p>
    ${standalone() ? '' : `<h3 class="h2">Cài vào điện thoại</h3><p class="muted" style="font-size:.9rem;margin-bottom:10px">Mở nhanh từ màn hình chính, mất mạng vẫn mở được.</p><button class="btn sm" type="button" data-a="appin">${icon('phone', 's')}Cài sổ tay</button>`}
    <h3 class="h2">Bạn là ai</h3>
    <p style="display:flex;align-items:center;gap:10px;margin-bottom:6px"><span style="flex:1">${me() ? 'Trên máy này bạn là <b>' + esc(whoN({ k: me().k, w: me().n })) + '</b>' : 'Chưa chọn. Chọn để người kia biết ai vừa sửa gì.'}</span><button class="btn sm" type="button" data-a="who">${me() ? 'Đổi' : 'Chọn'}</button></p>
    <h3 class="h2">Thiệp cưới</h3>
    <p class="muted" style="font-size:.9rem;margin-bottom:10px">${hasCard() ? 'Đã kết nối thiệp. Khách trả lời trên thiệp sẽ tự cập nhật vào danh sách khách.' : 'Chưa kết nối thiệp cưới.'}</p>
    <button class="btn sm" type="button" data-a="card">${icon('send', 's')}${hasCard() ? 'Đổi thiệp' : 'Kết nối thiệp'}</button>
    <h3 class="h2">Sao lưu</h3>
    <p class="muted" style="font-size:.9rem;margin-bottom:10px">Sổ tay đã lưu trên mạng và trên máy này. Tải thêm một bản sao lưu để phòng khi mất link. File sao lưu không được mã hoá: cất cẩn thận, đừng gửi lên nhóm chat. Mở file ở trang đầu sẽ tạo một sổ tay mới với link mới.</p>
    <button class="btn sm" type="button" data-a="backup">${icon('dl', 's')}Tải bản sao lưu</button>
    <h3 class="h2">Xoá sổ tay</h3>
    <button class="btn sm del" type="button" data-a="wipe">${icon('trash', 's')}Xoá sổ tay này</button>`, foot(false), () => {
    const per = Math.max(4, Math.min(20, +$('fPer').value || 10));
    doc.s = { ...s, a: val('fA'), b: val('fB'), d: $('fD').value, bud: num($('fBud').value), mam: num($('fM').value), per, seat: $('fSeat').checked ? 1 : 0, u: now() };
    return true;
  });
  curDel = null;
}

const link = () => location.href.split('#')[0].split('?')[0] + '#' + KEY;
function share() {
  const u = link();
  let qr = ''; try { if (typeof VQR !== 'undefined') qr = VQR.png(u, 6); } catch (e) {}
  sheet('Mời người ấy cùng làm', `
    <p style="margin-bottom:14px">Gửi link này cho người cùng chuẩn bị đám cưới. Mở link là thấy ngay sổ tay, sửa gì hai người đều thấy.</p>
    <div class="lk"><input id="fL" readonly value="${esc(u)}" aria-label="Link sổ tay"><button class="btn pri" type="button" data-a="copy">${icon('copy', 's')}Sao chép</button></div>
    ${navigator.share ? `<button class="btn w100" type="button" data-a="send" style="margin-top:10px">${icon('share', 's')}Gửi qua Zalo, Messenger…</button>` : ''}
    ${qr ? `<p class="muted" style="text-align:center;margin-top:18px;font-weight:700">Hoặc người ấy quét mã này bằng điện thoại</p><img class="qr" src="${qr}" alt="Mã QR mở sổ tay">` : ''}
    <p class="note" style="margin-top:18px">${icon('lock', 's')}<span>Ai có link này đều xem và sửa được sổ tay. Chỉ gửi cho người cùng chuẩn bị, đừng đăng lên mạng.</span></p>`, `<button class="btn w100" type="button" data-a="close">Xong</button>`);
  curDel = null;
  try { localStorage.setItem('wedPlanShared:' + ID, '1'); } catch (e) {}
}

function syncInfo() {
  if (syncSt === 'err' || syncSt === 'off' || syncSt === 'retry') { push(); return; }
  if (syncSt !== 'local' && syncSt !== 'limit' && syncSt !== 'big') { pull(); toast('Đã kiểm tra, sổ tay đang mới nhất'); return; }
  sheet('Chưa lưu lên mạng được', `<p>${syncSt === 'limit' ? 'Mỗi người tạo được tối đa 3 sổ tay mỗi ngày. Sổ tay này vẫn lưu trên máy bạn, ngày mai sẽ tự lưu lên mạng.' : syncSt === 'big' ? 'Sổ tay quá lớn để lưu lên mạng. Hãy xoá bớt ghi chú dài hoặc khách không cần thiết.' : 'Cơ sở dữ liệu của trang chưa nhận sổ tay này. Sổ tay vẫn lưu trên máy bạn và sẽ tự lưu lên mạng khi được. Trong lúc này người kia chưa thấy được thay đổi.'}</p>`,
    `<button class="btn" type="button" data-a="close">Đóng</button><button class="btn pri" type="button" data-a="retry">Thử lại</button>`);
  curDel = null;
}

/* ---------------- Ngày cưới: lịch trình, người giúp, sổ mừng, cảm ơn ----------------
   p: mốc lịch trình {h giờ, d ngày (trống = ngày cưới), n việc, w ai phụ trách, tel, x ghi chú, u, del}
   h: người giúp {n tên, j việc được giao, tel, x, u, del}
   khách có thêm: m tiền mừng, q quà khác, ty đã nhắn cảm ơn. s.tm: lời cảm ơn mẫu ({ten} là tên khách) */
let dv = (() => { try { return sessionStorage.getItem('wedPlanDv') || 'plan'; } catch (e) { return 'plan'; } })();
let mq = '', hideM = (() => { try { return sessionStorage.getItem('wedPlanHideM') === '1'; } catch (e) { return false; } })(), thf = 'todo';
const DV = [['an', 'Ăn hỏi'], ['plan', 'Lịch trình'], ['help', 'Người giúp'], ['gift', 'Sổ mừng'], ['thank', 'Cảm ơn'], ['sum', 'Tổng kết']];
const JOBS = ['Điều phối chung', 'Dẫn đoàn nhà trai', 'Bê tráp', 'Đỡ tráp', 'Đón khách', 'Ghi sổ mừng', 'Giữ nhẫn cưới', 'Lái xe hoa', 'Chụp ảnh', 'Dẫn chương trình', 'Lo âm thanh, nhạc'];
const PTPL = [['06:00', 'Trang điểm, làm tóc cho cô dâu'], ['07:30', 'Nhà trai tập trung, kiểm tra tráp, nhẫn, phong bì'], ['08:00', 'Đoàn nhà trai xuất phát đón dâu'],
  ['08:30', 'Lễ gia tiên nhà gái, xin phép rước dâu'], ['09:30', 'Rước dâu về nhà trai'], ['10:00', 'Lễ gia tiên nhà trai'], ['11:00', 'Tiệc tại nhà, mời cơm khách'],
  ['16:30', 'Cô dâu chú rể có mặt tại nhà hàng'], ['17:00', 'Đón khách, chụp ảnh lưu niệm'], ['18:00', 'Làm lễ trên sân khấu, khai tiệc'], ['20:00', 'Tiễn khách, thanh toán với nhà hàng']];
const TM0 = 'Cảm ơn {ten} đã dành thời gian đến chung vui trong ngày cưới của chúng mình. Sự có mặt và lời chúc của bạn là món quà rất quý. Chúc bạn và gia đình luôn mạnh khoẻ, hạnh phúc!';
const mShow = v => hideM ? '•••' : short(v);
const sideN = k => k === 't' ? 'Nhà trai' : k === 'g' ? 'Nhà gái' : '';
const telA = t => t ? `<a class="sendb" href="tel:${esc(String(t).replace(/[^\d+]/g, ''))}" aria-label="Gọi ${esc(t)}">${icon('phone')}</a>` : '';
const gave = g => (g.m || 0) > 0 || !!g.q;

/* ---------------- Tổng kết tiền bạc hai nhà ----------------
   Chi phí: khoản ghi "Nhà trai" / "Nhà gái" là của riêng bên đó; khoản "Chung" chia theo tỉ lệ s.sp (phần trăm nhà trai, mặc định 50).
   Tiền mừng: theo bên của khách trong sổ mừng. */
const SPL = [[100, 'Nhà trai lo hết'], [70, 'Trai 70 · Gái 30'], [60, 'Trai 60 · Gái 40'], [50, 'Chia đôi'], [40, 'Trai 40 · Gái 60'], [30, 'Trai 30 · Gái 70'], [0, 'Nhà gái lo hết']];
const spOf = () => { const v = doc.s.sp; return v == null || isNaN(+v) ? 50 : Math.max(0, Math.min(100, +v)); };
function sides() {
  const sp = spOf(), R = {}, C = { cost: 0, paid: 0, left: 0 }, U = { gift: 0, n: 0 };
  for (const k of ['t', 'g']) R[k] = { own: 0, sh: 0, cost: 0, paid: 0, left: 0, gift: 0, gn: 0, gq: 0 };
  for (const [, e] of live('e')) {
    const c = costOf(e), p = Math.min(c, e.pd || 0), l = leftOf(e), w = e.w === 't' || e.w === 'g' ? e.w : 'c';
    if (w === 'c') { C.cost += c; C.paid += p; C.left += l; } else { R[w].own += c; R[w].paid += p; R[w].left += l; }
  }
  const f = { t: sp / 100, g: 1 - sp / 100 };
  for (const k of ['t', 'g']) { const x = R[k]; x.sh = Math.round(C.cost * f[k]); x.cost = x.own + x.sh; x.paid += Math.round(C.paid * f[k]); x.left += Math.round(C.left * f[k]); }
  for (const [, g] of live('g')) if (gave(g)) { const x = R[g.sd]; if (x) { x.gift += g.m || 0; x.gn++; if (g.q) x.gq++; } else { U.gift += g.m || 0; U.n++; } }
  return { R, C, U, sp };
}
const splN = sp => (SPL.find(x => x[0] === sp) || [0, `Trai ${sp} · Gái ${100 - sp}`])[1];
function vSum() {
  const { R, C, U, sp } = sides(), M = v => esc(mShow(v));
  if (!live('e').length && !R.t.gn && !R.g.gn && !U.n) return `<div class="list"><div class="empty"><b>Chưa có gì để tổng kết</b>Ghi các khoản chi ở tab Chi phí (chọn ai chi: nhà trai, nhà gái hay chung) và tiền mừng ở Sổ mừng. Sổ tay sẽ tự tính mỗi bên chi bao nhiêu, nhận mừng bao nhiêu.<br><button class="btn pri" type="button" data-tab="money">${icon('money')}Sang Chi phí</button></div></div>`;
  const bal = k => R[k].gift - R[k].cost;
  const row = (n, f, cls) => `<span class="muted">${n}</span>${['t', 'g'].map(k => `<span class="${cls ? cls(k) : ''}">${f(k)}</span>`).join('')}`;
  let h = `<div class="card"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px"><b>Hai nhà chi và nhận</b><button class="btn sm" type="button" style="white-space:nowrap" data-a="hidem" aria-pressed="${hideM}">${hideM ? 'Hiện số tiền' : 'Ẩn số tiền'}</button></div>
    <div class="sumt"><span></span><b>Nhà trai</b><b>Nhà gái</b>
      ${row('Chi riêng', k => M(R[k].own))}
      ${C.cost ? row('Phần khoản chung', k => M(R[k].sh)) : ''}
      ${row('<b>Tổng chi phí</b>', k => `<b>${M(R[k].cost)}</b>`)}
      ${row('Đã trả', k => M(R[k].paid), () => 'okc')}
      ${row('Còn phải trả', k => M(R[k].left))}
      ${row('<b>Tiền mừng</b>', k => `<b>${M(R[k].gift)}</b><small class="muted">${R[k].gn} khách${R[k].gq ? `, ${R[k].gq} quà` : ''}</small>`)}
      ${row('Mừng trừ chi phí', k => `<b>${hideM ? '•••' : (bal(k) > 0 ? '+' : bal(k) < 0 ? '−' : '') + esc(short(Math.abs(bal(k))))}</b>`, k => hideM ? '' : bal(k) >= 0 ? 'okc' : 'bad')}
    </div></div>`;
  h += `<div class="list sec"><button class="row main" type="button" data-a="spl" style="width:100%"><span style="flex:1;text-align:left"><span class="t">Khoản chung ${M(C.cost)}</span><span class="m"><span>${esc(splN(sp))}</span></span></span><span class="tag">Đổi</span></button></div>`;
  const notes = [];
  if (U.n) notes.push(`${U.n} khách mừng chưa ghi bên (${M(U.gift)}) nên chưa tính vào bên nào. <button type="button" data-a="dv" data-v="gift">Xem sổ mừng</button>`);
  notes.push('Chi phí tính theo giá chốt; khoản chưa chốt giá thì tính theo giá dự kiến.');
  h += notes.map(n => `<p class="note sec">${icon('alert', 's')}<span>${n}</span></p>`).join('');
  h += `<div class="tools sec"><button class="btn sm" type="button" data-a="scopy">${icon('copy', 's')}Chép để gửi Zalo</button><button class="btn sm" type="button" data-a="scsv">${icon('dl', 's')}Tải về (Excel)</button></div>`;
  return h;
}
function sumText() {
  const { R, C, U, sp } = sides(), m = v => short(v), b = v => (v > 0 ? '+' : v < 0 ? '−' : '') + short(Math.abs(v));
  let t = `TỔNG KẾT CHI PHÍ VÀ TIỀN MỪNG\n${doc.s.a || 'Chú rể'} & ${doc.s.b || 'Cô dâu'}`;
  for (const [k, n] of [['t', 'NHÀ TRAI'], ['g', 'NHÀ GÁI']]) { const x = R[k]; t += `\n\n${n}\n- Chi phí: ${m(x.cost)}${C.cost ? ` (riêng ${m(x.own)}, phần chung ${m(x.sh)})` : ''}\n- Đã trả: ${m(x.paid)}, còn phải trả: ${m(x.left)}\n- Tiền mừng: ${m(x.gift)} (${x.gn} khách)\n- Mừng trừ chi phí: ${b(x.gift - x.cost)}`; }
  if (C.cost) t += `\n\nKhoản chung ${m(C.cost)}: ${splN(sp)}.`;
  if (U.n) t += `\n${U.n} khách mừng chưa ghi bên: ${m(U.gift)}.`;
  return t;
}
function sumCsv() {
  const { R, C, U, sp } = sides(), r = k => R[k];
  saveCsv('tong-ket', [['', 'Nhà trai', 'Nhà gái'], ['Chi riêng', r('t').own, r('g').own], ['Phần khoản chung', r('t').sh, r('g').sh], ['Tổng chi phí', r('t').cost, r('g').cost], ['Đã trả', r('t').paid, r('g').paid],
    ['Còn phải trả', r('t').left, r('g').left], ['Tiền mừng', r('t').gift, r('g').gift], ['Số khách mừng', r('t').gn, r('g').gn], ['Mừng trừ chi phí', r('t').gift - r('t').cost, r('g').gift - r('g').cost],
    [], ['Khoản chung', C.cost, splN(sp)], ...(U.n ? [['Mừng chưa ghi bên', U.gift, U.n + ' khách']] : [])]);
}
function editSplit() {
  sheet('Chia khoản chung', `<p class="muted" style="margin-bottom:14px">Các khoản ghi "Chung" (tiệc chung, ảnh cưới…) được chia cho hai nhà theo tỉ lệ này. Khoản ghi riêng của bên nào thì tính cho bên đó.</p>
    <div class="f"><span class="l">Tỉ lệ nhà trai · nhà gái</span>${seg('sp', SPL.map(([v, n]) => [v, n]), spOf())}</div>`, foot(false), () => {
    const v = +segV('sp'); doc.s = { ...doc.s, sp: isNaN(v) ? 50 : v, u: now() }; return true;
  });
  curDel = null;
}

/* ---------------- Lễ ăn hỏi: lễ vật trong tráp, đội bê tráp ----------------
   q: lễ vật {n tên, sl số lượng, nm mua ở đâu, pr giá, k đã có, x ghi chú, ord, u, del}
   Đội bê tráp là người giúp (h) có việc "Bê tráp" (nhà trai) hoặc "Đỡ tráp" (nhà gái), thêm sd bên, sz cỡ áo, ok đã nhận đồ. */
const TRAY = [['Trầu cau', 'Buồng cau đẹp, lá trầu xanh tươi'], ['Rượu và thuốc lá', 'Thường 2 chai rượu, 1 cây thuốc'], ['Chè', 'Chè Thái Nguyên hoặc chè sen'], ['Bánh cốm', 'Thường khoảng 100 chiếc'],
  ['Hoa quả', 'Chọn quả to, tươi, đẹp'], ['Bánh phu thê', 'Tượng trưng cho vợ chồng gắn bó'], ['Mứt sen', 'Mứt hạt sen trần'], ['Xôi gấc', 'Màu đỏ tượng trưng cho may mắn'],
  ['Lợn quay', 'Có ở nhiều nơi miền Bắc'], ['Bánh đậu xanh', ''], ['Nem, chả', '']];
const TRAYN = [5, 7, 9, 11];
const isTray = x => /\btrap\b/.test(fold(x.j));
const isDo = j => fold(j).includes('do trap');      // "Đỡ tráp": bên nhà gái
const nPeople = n => String(n || '').split(/[,;]|\s+và\s+/).map(x => x.trim()).filter(Boolean).length || 1;
function vAn() {
  const N = +doc.s.trap || 0, L = live('q').sort(([, a], [, b]) => (a.ord ?? 99) - (b.ord ?? 99) || (a.u || 0) - (b.u || 0)), have = L.filter(([, x]) => x.k).length, sum = L.reduce((a, [, x]) => a + (x.pr || 0), 0);
  let h = `<div class="card"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:10px"><b>Số tráp</b><span class="muted">${L.length ? `${have}/${L.length} lễ vật đã có${sum ? ' · ' + esc(short(sum)) : ''}` : 'Thường là số lẻ'}</span></div>
    <div class="dvs" role="group" aria-label="Số tráp" style="grid-template-columns:repeat(4,minmax(0,1fr));margin:10px 0 0">${TRAYN.map(n => `<button class="chip" type="button" data-a="trapn" data-v="${n}" aria-pressed="${N === n}">${n} tráp</button>`).join('')}</div>
    ${L.length ? `<div class="bar"><i style="width:${Math.round(have / L.length * 100)}%"></i></div>` : ''}
    <p class="muted" style="font-size:.85rem;margin-top:8px">Số tráp và lễ vật tuỳ phong tục từng vùng; nên hỏi ý kiến hai gia đình.${N && L.length && L.length !== N ? ` <b>Đang có ${L.length} lễ vật cho ${N} tráp.</b>` : ''}</p></div>`;
  h += `<h2 class="h2">Lễ vật trong tráp <small>${L.length}</small></h2>`;
  if (!L.length) h += `<div class="list"><div class="empty"><b>Chưa có lễ vật nào</b>Thêm nhanh các lễ vật thường gặp rồi sửa theo phong tục nhà mình.<br><button class="btn pri" type="button" data-a="qseed">${icon('plus')}Thêm ${N || 7} lễ vật gợi ý</button></div></div>`;
  else h += '<div class="list">' + L.map(([id, x]) => `<div class="row${x.k ? ' done' : ''}"><button class="ck" type="button" role="checkbox" aria-checked="${!!x.k}" data-a="qk" data-id="${id}" aria-label="Đã có: ${esc(x.n)}"><span>${icon('check')}</span></button>
      <button class="main" type="button" data-a="qitem" data-id="${id}"><span class="t">${esc(x.n)}</span><span class="m">${x.sl ? `<span>${esc(x.sl)}</span>` : ''}${x.nm ? `<span>${esc(x.nm)}</span>` : ''}${x.x ? `<span>${esc(x.x)}</span>` : ''}</span></button>${x.pr ? `<span class="amt">${esc(short(x.pr))}</span>` : ''}</div>`).join('') + '</div>';
  const more = TRAY.filter(([n]) => !L.some(([, x]) => fold(x.n) === fold(n)));
  if (L.length && more.length) h += `<div class="chips sec" style="flex-wrap:wrap">${more.map(([n]) => `<button class="chip" type="button" data-a="qquick" data-v="${esc(n)}">${icon('plus', 's')} ${esc(n)}</button>`).join('')}</div>`;
  // đội bê tráp
  const T = live('h').filter(([, x]) => isTray(x)), cnt = k => T.filter(([, x]) => (x.sd || (isDo(x.j) ? 'g' : 't')) === k).reduce((a, [, x]) => a + nPeople(x.n), 0), need = N || L.length;
  h += `<h2 class="h2">Đội bê tráp</h2>
    <p class="muted" style="font-size:.9rem;margin-bottom:10px">${need ? `Cần khoảng <b>${need} nam</b> bê tráp bên nhà trai (đang có ${cnt('t')}) và <b>${need} nữ</b> đỡ tráp bên nhà gái (đang có ${cnt('g')}).` : 'Nhà trai cử nam thanh niên bê tráp, nhà gái cử nữ đỡ tráp; số người bằng số tráp.'}</p>
    <div class="tools"><button class="btn sm" type="button" data-a="hjob" data-v="Bê tráp" data-sd="t">${icon('plus', 's')}Người bê tráp</button><button class="btn sm" type="button" data-a="hjob" data-v="Đỡ tráp" data-sd="g">${icon('plus', 's')}Người đỡ tráp</button></div>`;
  if (T.length) h += '<div class="list">' + T.sort(([, a], [, b]) => (a.j || '').localeCompare(b.j || '', 'vi')).map(([id, x]) => `<div class="row"><button class="main" type="button" data-a="hitem" data-id="${id}"><span class="t">${esc(x.n)}</span><span class="m"><span class="tag">${esc(x.j)}</span>${x.sz ? `<span>${esc(x.sz)}</span>` : ''}${x.ok ? '<span class="tag ok">Đã nhận đồ</span>' : '<span class="tag dim">Chưa nhận đồ</span>'}</span></button>${telA(x.tel)}</div>`).join('') + '</div>';
  if (L.length || T.length) h += `<div class="tools sec"><button class="btn sm" type="button" data-a="acopy">${icon('copy', 's')}Chép để gửi Zalo</button></div>`;
  return h;
}
function anText() {
  const N = +doc.s.trap || 0, L = live('q').map(([, x]) => x).sort((a, b) => (a.ord ?? 99) - (b.ord ?? 99)), T = live('h').map(([, x]) => x).filter(isTray);
  let t = `LỄ ĂN HỎI ${(doc.s.a || 'Chú rể').toUpperCase()} & ${(doc.s.b || 'Cô dâu').toUpperCase()}${N ? `\n${N} tráp` : ''}`;
  if (L.length) t += '\n\nLỄ VẬT\n' + L.map((x, i) => `${i + 1}. ${x.n}${x.sl ? ' (' + x.sl + ')' : ''}${x.k ? ' ✓' : ''}`).join('\n');
  if (T.length) t += '\n\nĐỘI BÊ TRÁP\n' + T.map(x => `- ${x.j}: ${x.n}${x.sz ? ' · ' + x.sz : ''}${x.tel ? ' · ' + x.tel : ''}`).join('\n');
  return t;
}
function editTray(id, name) {
  const x = id ? doc.q[id] : { n: name || '' };
  sheet(id ? 'Sửa lễ vật' : 'Thêm lễ vật', `
    <label class="f"><span class="l">Lễ vật</span><input id="fN" maxlength="60" data-focus value="${esc(x.n)}" placeholder="Ví dụ: Bánh cốm" autocomplete="off"></label>
    <div class="two st2"><label class="f"><span class="l">Số lượng</span><input id="fS" maxlength="40" value="${esc(x.sl)}" placeholder="Ví dụ: 100 chiếc" autocomplete="off"></label>${mIn('fP', 'Giá', x.pr)}</div>
    <label class="f"><span class="l">Mua ở đâu, ai lo</span><input id="fW" maxlength="80" value="${esc(x.nm)}" placeholder="Không bắt buộc" autocomplete="off"></label>
    <label class="chk"><input type="checkbox" id="fK"${x.k ? ' checked' : ''}> Đã có, đã chuẩn bị xong</label>
    <label class="f"><span class="l">Ghi chú</span><textarea id="fX" maxlength="300">${esc(x.x)}</textarea></label>`, foot(!!id), () => {
    if (!req('fN', 'Nhập tên lễ vật nhé')) return false;
    doc.q[id || 'q' + nid()] = { ...(id ? doc.q[id] : { ord: live('q').length }), n: val('fN'), sl: val('fS'), pr: num($('fP').value), nm: val('fW'), k: $('fK').checked ? 1 : 0, x: val('fX'), u: now() };
    return true;
  });
  curDel = id ? () => { doc.q[id] = { u: now(), del: 1 }; } : null;
}
function seedTray() {
  const N = +doc.s.trap || 7, u = now();
  if (!doc.s.trap) doc.s = { ...doc.s, trap: N, u };
  TRAY.slice(0, N).forEach(([n, x], i) => { doc.q['q' + nid() + i] = { n, x, ord: i, u }; });
  changed(); toast(`Đã thêm ${Math.min(N, TRAY.length)} lễ vật gợi ý`);
}

function vDay() {
  let h = `<div class="dvs" role="group" aria-label="Phần của ngày cưới">${DV.map(([k, n]) => `<button class="chip" type="button" data-a="dv" data-v="${k}" aria-pressed="${dv === k}">${n}</button>`).join('')}</div>`;
  return h + (dv === 'an' ? vAn() : dv === 'help' ? vHelp() : dv === 'gift' ? vGift() : dv === 'thank' ? vThank() : dv === 'sum' ? vSum() : vPlan());
}
const planDay = x => x.d || doc.s.d || '';
function vPlan() {
  const L = live('p');
  if (!L.length) return `<div class="list"><div class="empty"><b>Chưa có lịch trình</b>Ghi từng mốc giờ trong ngày cưới: việc gì, ai lo, số điện thoại. Rồi chép gửi vào nhóm Zalo của gia đình.<br><button class="btn pri" type="button" data-a="pseed">${icon('lines')}Dùng lịch trình mẫu</button></div></div>`;
  const by = new Map();
  L.sort(([, a], [, b]) => (planDay(a) || '9').localeCompare(planDay(b) || '9') || (a.h || '99').localeCompare(b.h || '99')).forEach(x => { const k = planDay(x[1]); if (!by.has(k)) by.set(k, []); by.get(k).push(x); });
  let h = `<div class="tools"><button class="btn sm" type="button" data-a="pcopy">${icon('copy', 's')}Chép để gửi Zalo</button><button class="btn sm" type="button" data-a="ics" data-v="plan">${icon('cal', 's')}Thêm vào lịch điện thoại</button></div>`;
  for (const [d, xs] of by) {
    const D = pd(d);
    h += `<div class="list"><div class="grp" style="cursor:default"><span class="n">${D ? `${WD[D.getDay()]}, ${D.getDate()}/${D.getMonth() + 1}` : 'Chưa chọn ngày'}${d && d === doc.s.d ? ' · Ngày cưới' : ''}</span><small>${xs.length} mốc</small></div>` + xs.map(([id, x]) =>
      `<div class="row"><span class="tm">${esc(x.h || '--:--')}</span><button class="main" type="button" data-a="pitem" data-id="${id}"><span class="t">${esc(x.n)}</span><span class="m">${x.w ? `<span class="tag">${esc(x.w)}</span>` : ''}${x.x ? `<span>${esc(x.x)}</span>` : ''}</span></button>${telA(x.tel)}</div>`).join('') + '</div>';
  }
  return h;
}
function planText() {
  const s = doc.s, L = live('p').map(([, x]) => x).sort((a, b) => (planDay(a) || '9').localeCompare(planDay(b) || '9') || (a.h || '').localeCompare(b.h || ''));
  let t = `LỊCH TRÌNH NGÀY CƯỚI ${(s.a || 'Chú rể').toUpperCase()} & ${(s.b || 'Cô dâu').toUpperCase()}`, last = null;
  for (const x of L) {
    const d = planDay(x); if (d !== last) { last = d; const D = pd(d); t += `\n\n${D ? `${WD[D.getDay()]}, ${D.getDate()}/${D.getMonth() + 1}/${D.getFullYear()}` : 'Chưa chọn ngày'}`; }
    t += `\n${x.h || '--:--'}  ${x.n}${x.w || x.tel ? ` (${[x.w, x.tel].filter(Boolean).join(' · ')})` : ''}${x.x ? `\n        ${x.x}` : ''}`;
  }
  const H = live('h').map(([, x]) => x); if (H.length) t += '\n\nPHÂN CÔNG\n' + H.sort((a, b) => (a.j || '').localeCompare(b.j || '', 'vi')).map(x => `- ${x.j ? x.j + ': ' : ''}${x.n}${x.tel ? ' · ' + x.tel : ''}`).join('\n');
  return t;
}
function vHelp() {
  const L = live('h');
  const quick = `<div class="chips" style="flex-wrap:wrap">${JOBS.map(j => `<button class="chip" type="button" data-a="hjob" data-v="${esc(j)}">${icon('plus', 's')} ${esc(j)}</button>`).join('')}</div>`;
  if (!L.length) return `<p class="muted" style="font-size:.9rem;margin-bottom:10px">Ai lo việc gì trong ngày cưới. Chọn nhanh một việc:</p>${quick}<div class="list"><p class="empty"><b>Chưa phân công ai</b>Ghi tên và số điện thoại để ngày cưới cần là gọi được ngay.</p></div>`;
  L.sort(([, a], [, b]) => (a.j || '~').localeCompare(b.j || '~', 'vi') || (a.n || '').localeCompare(b.n || '', 'vi'));
  return `<div class="tools"><button class="btn sm" type="button" data-a="pcopy">${icon('copy', 's')}Chép để gửi Zalo</button></div><div class="list">` + L.map(([id, x]) =>
    `<div class="row"><button class="main" type="button" data-a="hitem" data-id="${id}"><span class="t">${esc(x.n)}</span><span class="m">${x.j ? `<span class="tag">${esc(x.j)}</span>` : ''}${x.tel ? `<span>${esc(x.tel)}</span>` : ''}${x.x ? `<span>${esc(x.x)}</span>` : ''}</span></button>${telA(x.tel)}</div>`).join('') + `</div><h2 class="h2">Thêm nhanh</h2>${quick}`;
}
function vGift() {
  const G = live('g').filter(([, g]) => gave(g)), sum = k => G.reduce((a, [, g]) => a + (!k || g.sd === k ? g.m || 0 : 0), 0);
  let h = `<div class="card"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px"><span class="muted" style="font-weight:800;font-size:.85rem">Tổng tiền mừng</span>
      <button class="btn sm" type="button" data-a="hidem" aria-pressed="${hideM}">${hideM ? 'Hiện số tiền' : 'Ẩn số tiền'}</button></div>
    <span style="display:block;font:800 1.6rem var(--font-heading)">${hideM ? '•••' : esc(money(sum()))}</span>
    <p class="muted" style="font-size:.85rem;margin-top:6px">Nhà trai ${esc(mShow(sum('t')))} · Nhà gái ${esc(mShow(sum('g')))} · ${G.length} khách đã mừng${G.filter(([, g]) => g.q).length ? ` · ${G.filter(([, g]) => g.q).length} khách tặng quà` : ''}</p></div>`;
  if (!G.length) return h + `<div class="list sec"><div class="empty"><b>Sổ mừng còn trống</b>Trong ngày cưới, người ghi sổ bấm <b>Ghi tiền mừng</b>, chọn tên khách có sẵn trong danh sách và nhập số tiền. Sổ tay tự cộng theo nhà trai, nhà gái.</div></div>`;
  return h + `<div class="sec"><div class="srch">${icon('search')}<input id="mq" type="search" placeholder="Tìm trong sổ mừng…" aria-label="Tìm trong sổ mừng" value="${esc(mq)}" autocomplete="off"></div>
    <div class="tools"><button class="btn sm" type="button" data-a="mcsv">${icon('dl', 's')}Tải sổ mừng (Excel)</button></div></div><div id="mlist"></div>`;
}
function mList() {
  const box = $('mlist'); if (!box) return;
  const q = fold(mq), L = live('g').filter(([, g]) => gave(g) && (!q || fold(g.n).includes(q) || fold(g.q).includes(q))).sort(([, a], [, b]) => (b.mu || 0) - (a.mu || 0));
  box.innerHTML = L.length ? '<div class="list">' + L.map(([id, g]) => `<div class="row"><button class="main" type="button" data-a="mitem" data-id="${id}"><span class="t">${esc(g.n)}</span><span class="m">${g.sd ? `<span>${sideN(g.sd)}</span>` : ''}${g.gp ? `<span>${esc(g.gp)}</span>` : ''}${g.q ? `<span class="tag">${esc(g.q)}</span>` : ''}</span></button><span class="amt">${g.m ? esc(mShow(g.m)) : ''}</span></div>`).join('') + '</div>'
    : '<div class="list"><p class="empty"><b>Không tìm thấy</b>Thử tên khác nhé.</p></div>';
}
function vThank() {
  const C = live('g').filter(([, g]) => g.st === 2 || gave(g)), done = C.filter(([, g]) => g.ty).length;
  if (!C.length) return `<div class="list"><div class="empty"><b>Chưa có ai để cảm ơn</b>Khách báo sẽ đến hoặc đã ghi trong sổ mừng sẽ hiện ở đây để hai bạn nhắn cảm ơn, không sót ai.</div></div>`;
  const L = C.filter(([, g]) => thf === 'all' || !g.ty).sort(([, a], [, b]) => (a.sd || 'z').localeCompare(b.sd || 'z') || gkey(a.n).localeCompare(gkey(b.n), 'vi'));
  let h = `<div class="card" style="margin-bottom:12px"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:10px"><b>Đã cảm ơn ${done}/${C.length} khách</b><button class="btn sm" type="button" data-a="tmsg">Sửa lời cảm ơn</button></div><div class="bar"><i style="width:${done / C.length * 100}%"></i></div></div>
    <div class="chips" role="group" aria-label="Lọc"><button class="chip" type="button" data-a="thf" data-v="todo" aria-pressed="${thf === 'todo'}">Chưa cảm ơn <b>${C.length - done}</b></button><button class="chip" type="button" data-a="thf" data-v="all" aria-pressed="${thf === 'all'}">Tất cả <b>${C.length}</b></button></div>`;
  if (!L.length) return h + '<div class="list"><p class="empty"><b>Đã cảm ơn hết mọi người</b>Tuyệt vời!</p></div>';
  return h + '<div class="list">' + L.map(([id, g]) => `<div class="row${g.ty ? ' done' : ''}"><button class="ck" type="button" role="checkbox" aria-checked="${!!g.ty}" data-a="ty" data-id="${id}" aria-label="Đã cảm ơn ${esc(g.n)}"><span>${icon('check')}</span></button>
    <button class="main" type="button" data-a="guest" data-id="${id}"><span class="t">${esc(g.n)}</span><span class="m">${g.sd ? `<span>${sideN(g.sd)}</span>` : ''}${g.st === 2 ? '<span>Đã đến dự</span>' : ''}${gave(g) ? `<span>Mừng ${g.m ? esc(mShow(g.m)) : ''}${g.m && g.q ? ', ' : ''}${g.q ? esc(g.q) : ''}</span>` : ''}</span></button>
    <button class="sendb" type="button" data-a="tsend" data-id="${id}" aria-label="Gửi lời cảm ơn cho ${esc(g.n)}">${icon('msg')}</button></div>`).join('') + '</div>';
}
async function shareText(text, okMsg) {
  if (navigator.share && matchMedia('(pointer:coarse)').matches) { try { await navigator.share({ text }); return true; } catch (e) { if (e.name === 'AbortError') return false; } }
  try { await navigator.clipboard.writeText(text); } catch (e) { prompt('Sao chép:', text); }
  toast(okMsg, 3400); return true;
}

function editPlan(id) {
  const x = id ? doc.p[id] : { h: '', d: '', n: '', w: '' };
  const who = [...new Set(live('h').map(([, y]) => y.n).concat(['Nhà trai', 'Nhà gái', 'Cô dâu', 'Chú rể']).filter(Boolean))];
  sheet(id ? 'Sửa mốc lịch trình' : 'Thêm mốc lịch trình', `
    <div class="two st2"><label class="f"><span class="l">Giờ</span><input id="fH" type="time" value="${esc(x.h)}"></label>
    <label class="f"><span class="l">Ngày</span><input id="fD" type="date" value="${esc(x.d || doc.s.d || '')}"></label></div>
    <label class="f"><span class="l">Việc</span><input id="fN" maxlength="100" data-focus value="${esc(x.n)}" placeholder="Ví dụ: Đoàn nhà trai xuất phát" autocomplete="off"></label>
    <div class="two st2"><label class="f"><span class="l">Ai phụ trách</span><input id="fW" maxlength="60" list="whoL" value="${esc(x.w)}" placeholder="Không bắt buộc" autocomplete="off"><datalist id="whoL">${who.map(n => `<option value="${esc(n)}">`).join('')}</datalist></label>
    <label class="f"><span class="l">Số điện thoại</span><input id="fT" type="tel" inputmode="tel" maxlength="20" value="${esc(x.tel)}" placeholder="Không bắt buộc" autocomplete="off"></label></div>
    <label class="f"><span class="l">Địa điểm, ghi chú</span><textarea id="fX" maxlength="300" placeholder="Địa chỉ, những gì cần mang theo…">${esc(x.x)}</textarea></label>`, foot(!!id), () => {
    if (!req('fN', 'Nhập việc nhé')) return false;
    const d = $('fD').value;
    doc.p[id || 'p' + nid()] = { ...(id ? doc.p[id] : {}), h: $('fH').value, d: d && d !== doc.s.d ? d : '', n: val('fN'), w: val('fW'), tel: val('fT'), x: val('fX'), u: now() };
    return true;
  });
  curDel = id ? () => { doc.p[id] = { u: now(), del: 1 }; } : null;
}
function editHelp(id, job, sd) {
  const x = id ? doc.h[id] : { n: '', j: job || '', sd: sd || '' };
  sheet(id ? 'Sửa người giúp' : 'Thêm người giúp', `
    <label class="f"><span class="l">Việc được giao</span><input id="fJ" maxlength="60" list="jobL" value="${esc(x.j)}" placeholder="Ví dụ: Bê tráp" autocomplete="off"><datalist id="jobL">${JOBS.map(j => `<option value="${esc(j)}">`).join('')}</datalist></label>
    <label class="f"><span class="l">Tên người giúp</span><input id="fN" maxlength="80" data-focus value="${esc(x.n)}" placeholder="Có thể ghi nhiều người: Hùng, Nam, Tú" autocapitalize="words" autocomplete="off"></label>
    <label class="f"><span class="l">Số điện thoại</span><input id="fT" type="tel" inputmode="tel" maxlength="20" value="${esc(x.tel)}" placeholder="Không bắt buộc" autocomplete="off"></label>
    <label class="f"><span class="l">Ghi chú</span><textarea id="fX" maxlength="300" placeholder="Giờ có mặt, đồ cần chuẩn bị…">${esc(x.x)}</textarea></label>
    <div id="trW"${isTray(x) ? '' : ' hidden'}><div class="f"><span class="l">Bên</span>${seg('hsd', [['t', 'Nhà trai'], ['g', 'Nhà gái']], x.sd || (isDo(x.j) ? 'g' : 't'))}</div>
      <label class="f"><span class="l">Cỡ áo, đồ mặc</span><input id="fZ" maxlength="40" value="${esc(x.sz)}" placeholder="Ví dụ: áo dài cỡ M" autocomplete="off"></label>
      <label class="chk"><input type="checkbox" id="fOk"${x.ok ? ' checked' : ''}> Đã nhận đồ mặc</label></div>`, foot(!!id), () => {
    if (!req('fN', 'Nhập tên người giúp nhé')) return false;
    const tr = isTray({ j: val('fJ') });
    doc.h[id || 'h' + nid()] = { ...(id ? doc.h[id] : {}), n: val('fN'), j: val('fJ'), tel: val('fT'), x: val('fX'), ...(tr ? { sd: segV('hsd'), sz: val('fZ'), ok: $('fOk').checked ? 1 : 0 } : {}), u: now() };
    return true;
  });
  curDel = id ? () => { doc.h[id] = { u: now(), del: 1 }; } : null;
  $('fJ').addEventListener('input', () => { $('trW').hidden = !isTray({ j: $('fJ').value }); });
  if (job && !id) setTimeout(() => $('fN').focus(), 50);
}
const QM = [200000, 300000, 500000, 1000000, 2000000];
function editGift(id) {
  const g = id ? doc.g[id] : null, names = live('g').map(([, x]) => x.n);
  sheet(id ? 'Sửa tiền mừng' : 'Ghi tiền mừng', `
    ${id ? `<p style="margin-bottom:14px"><b>${esc(g.n)}</b>${g.sd ? ` · ${sideN(g.sd)}` : ''}</p>` : `<label class="f"><span class="l">Tên khách</span><input id="fN" maxlength="80" data-focus list="gnL" placeholder="Gõ để tìm khách trong danh sách" autocomplete="off" autocapitalize="words"><datalist id="gnL">${names.map(n => `<option value="${esc(n)}">`).join('')}</datalist><span class="hint" id="fHit">Khách chưa có trong danh sách sẽ được thêm mới.</span></label>
    <div class="f" id="fSdW"><span class="l">Khách bên</span>${seg('sd', [['t', 'Nhà trai'], ['g', 'Nhà gái']], '')}</div>`}
    ${mIn('fM', 'Số tiền mừng', g?.m)}
    <div class="chips" style="flex-wrap:wrap;margin-top:-6px;margin-bottom:14px">${QM.map(v => `<button class="chip" type="button" data-a="qm" data-v="${v}">${short(v)}</button>`).join('')}</div>
    <label class="f"><span class="l">Quà khác</span><input id="fQ" maxlength="60" value="${esc(g?.q)}" placeholder="Ví dụ: 1 chỉ vàng, bộ chăn ga" autocomplete="off"></label>`, foot(false, id ? 'Lưu' : 'Ghi vào sổ'), () => {
    const m = num($('fM').value), q = val('fQ');
    if (id) { doc.g[id] = { ...doc.g[id], m, q, mu: now(), u: now() }; return true; }
    if (!req('fN', 'Nhập tên khách nhé')) return false;
    if (!m && !q) { toast('Nhập số tiền hoặc quà nhé'); return false; }
    const n = val('fN'), hit = live('g').filter(([, x]) => gkey(x.n) === gkey(n));
    if (hit.length === 1) { const [gid, x] = hit[0]; doc.g[gid] = { ...x, m: (x.m || 0) + m, q: [x.q, q].filter(Boolean).join(', '), st: x.st === 3 ? 3 : 2, mu: now(), u: now() }; toast(x.m ? `Đã cộng thêm vào ${x.n}` : `Đã ghi ${x.n}`); }
    else { doc.g['g' + nid()] = { n, sd: segV('sd'), gp: '', c: 1, st: 2, m, q, mu: now(), u: now() }; toast('Đã ghi ' + n); }
    return true;
  });
  curDel = null;
  if (!id) $('fN').addEventListener('input', () => {
    const k = gkey($('fN').value), hit = k.length >= 2 ? live('g').filter(([, x]) => gkey(x.n) === k) : [];
    $('fSdW').style.display = hit.length === 1 ? 'none' : '';
    $('fHit').innerHTML = hit.length === 1 ? `<span class="okc">Có trong danh sách: <b>${esc(hit[0][1].n)}</b>${hit[0][1].sd ? ' · ' + sideN(hit[0][1].sd) : ''}${hit[0][1].m ? ` · đã mừng ${esc(short(hit[0][1].m))}, số mới sẽ cộng thêm` : ''}</span>` : hit.length > 1 ? `<span class="warnc">Có ${hit.length} khách trùng tên này, sẽ thêm thành khách mới</span>` : 'Khách chưa có trong danh sách sẽ được thêm mới.';
  });
}
function thankMsg() {
  sheet('Lời cảm ơn mẫu', `<label class="f"><span class="l">Lời cảm ơn</span><textarea id="fX" rows="6" style="min-height:150px" maxlength="600">${esc(doc.s.tm || TM0)}</textarea><span class="hint">Chữ {ten} sẽ được thay bằng tên từng khách khi gửi.</span></label>`, foot(false), () => {
    const t = val('fX'); doc.s = { ...doc.s, tm: t && t !== TM0 ? t : '', u: now() }; return true;
  });
  curDel = null;
}
function mcsv() {
  const q = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
  const rows = [['Tên', 'Bên', 'Nhóm', 'Tiền mừng', 'Quà', 'Ghi chú']];
  live('g').filter(([, g]) => gave(g)).sort(([, a], [, b]) => (a.sd || '').localeCompare(b.sd || '') || gkey(a.n).localeCompare(gkey(b.n), 'vi')).forEach(([, g]) => rows.push([g.n, sideN(g.sd), g.gp, g.m || '', g.q, g.x]));
  download(`so-mung-${slug()}.csv`, '﻿' + rows.map(r => r.map(q).join(',')).join('\r\n'), 'text/csv;charset=utf-8');
}

/* ---------------- Xếp mâm ----------------
   b: mâm {n tên, sd bên (t / g / '' chung), cap số chỗ (trống = số người một mâm), ord, u, del}; khách có tb = mâm đang ngồi.
   Khách báo không đến thì không cần xếp. Xoá mâm thì khách ở mâm đó tự về "Chưa xếp chỗ". */
const seating = () => !!doc.s.seat && gv === 'seat';
let gv = (() => { try { return sessionStorage.getItem('wedPlanGv') || 'list'; } catch (e) { return 'list'; } })();
const capOf = t => +t.cap || doc.s.per || 10;
const tblOf = g => g.tb && doc.b[g.tb] && !doc.b[g.tb].del ? g.tb : '';
const tables = () => live('b').sort(([, a], [, b]) => (a.ord ?? 0) - (b.ord ?? 0));
const nextOrd = () => live('b').reduce((m, [, t]) => Math.max(m, t.ord ?? 0), 0) + 1;
const sideTag = sd => sd === 't' ? 'Nhà trai' : sd === 'g' ? 'Nhà gái' : 'Chung';
function seatUse() { const u = {}; for (const [, g] of live('g')) if (g.st !== 3) { const t = tblOf(g); if (t) u[t] = (u[t] || 0) + ppl(g); } return u; }
function vSeat() {
  const G = live('g').filter(([, g]) => g.st !== 3), T = tables(), use = seatUse();
  const un = G.filter(([, g]) => !tblOf(g)).sort(([, a], [, b]) => (a.sd || 'z').localeCompare(b.sd || 'z') || (a.gp || '~').localeCompare(b.gp || '~', 'vi') || gkey(a.n).localeCompare(gkey(b.n), 'vi'));
  const P = a => a.reduce((s, [, g]) => s + ppl(g), 0), all = P(G), done = all - P(un);
  let h = `<div class="card"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:10px"><b>${T.length} mâm · đã xếp ${done}/${all} người</b><span class="muted">${all ? Math.round(done / all * 100) : 0}%</span></div><div class="bar"><i style="width:${all ? done / all * 100 : 0}%"></i></div>
    <p class="muted" style="font-size:.85rem;margin-top:8px">${doc.s.per || 10} người một mâm, không tính khách báo không đến.</p></div>
    <div class="tools sec">${un.length ? `<button class="btn sm pri" type="button" data-a="autoseat">${icon('lines', 's')}Tự xếp ${un.length} khách</button>` : ''}${T.length ? `<button class="btn sm" type="button" data-a="seatcopy">${icon('copy', 's')}Chép gửi nhà hàng</button><button class="btn sm" type="button" data-a="seatcsv">${icon('dl', 's')}Tải về (Excel)</button>` : ''}</div>`;
  if (!G.length) return h + `<div class="list"><p class="empty"><b>Chưa có khách để xếp</b>Thêm khách ở phần Danh sách trước nhé.</p></div>`;
  if (un.length) h += `<div class="list"><div class="grp" style="cursor:default"><span class="n">Chưa xếp chỗ</span><small>${P(un)} người</small></div>${un.map(([id, g]) =>
    `<div class="row"><button class="main" type="button" data-a="seat" data-id="${id}"><span class="t">${esc(g.n)}</span><span class="m">${g.sd ? `<span>${sideN(g.sd)}</span>` : ''}${g.gp ? `<span>${esc(g.gp)}</span>` : ''}<span>${ppl(g)} người</span></span></button><button class="btn sm" type="button" data-a="seat" data-id="${id}">Xếp</button></div>`).join('')}</div>`;
  if (!T.length) return h + `<div class="list"><p class="empty"><b>Chưa có mâm nào</b>Bấm <b>Tự xếp</b> để sổ tay chia khách theo bên và theo nhóm, hoặc <b>Thêm mâm</b> rồi xếp từng người.</p></div>`;
  const by = {}; for (const [id, g] of G) { const t = tblOf(g); if (t) (by[t] = by[t] || []).push([id, g]); }
  return h + `<div class="tbls">${T.map(([tid, t]) => { const u = use[tid] || 0, cap = capOf(t), L = (by[tid] || []).sort(([, a], [, b]) => gkey(a.n).localeCompare(gkey(b.n), 'vi'));
    return `<div class="card tbl"><button class="th" type="button" data-a="bitem" data-id="${tid}"><b>${esc(t.n)}</b><span class="tag${t.sd ? '' : ' dim'}">${sideTag(t.sd)}</span><span class="${u > cap ? 'bad' : u === cap ? 'okc' : 'muted'}" style="margin-left:auto;font-weight:800">${u}/${cap}</span></button>
      <div class="bar${u > cap ? ' over' : ''}"><i style="width:${Math.min(100, u / cap * 100)}%"></i></div>
      <div class="gch">${L.length ? L.map(([id, g]) => `<button class="chip" type="button" data-a="seat" data-id="${id}">${esc(g.n)}${ppl(g) > 1 ? ` <b>${ppl(g)}</b>` : ''}</button>`).join('') : '<span class="muted" style="font-size:.88rem">Mâm trống</span>'}</div>
      ${u > cap ? `<p class="bad" style="font-size:.85rem;font-weight:700;margin-top:8px">Quá ${u - cap} chỗ</p>` : ''}</div>`; }).join('')}</div>`;
}
function seatSheet(gid) {
  const g = doc.g[gid], c = ppl(g), cur = tblOf(g), use = seatUse();
  const T = tables().sort(([, a], [, b]) => ((a.sd || '') === (g.sd || '') ? 0 : 1) - ((b.sd || '') === (g.sd || '') ? 0 : 1) || (a.ord ?? 0) - (b.ord ?? 0));
  sheet('Xếp chỗ', `
    <p style="margin-bottom:14px"><b>${esc(g.n)}</b> · ${c} người${g.sd ? ' · ' + sideN(g.sd) : ''}${g.gp ? ' · ' + esc(g.gp) : ''}</p>
    ${T.length ? `<div class="list" style="margin:0 0 12px">${T.map(([tid, t]) => { const left = capOf(t) - (use[tid] || 0) + (tid === cur ? c : 0);
      return `<div class="row"><button class="main" type="button" data-a="seatto" data-v="${tid}"><span class="t">${esc(t.n)}${tid === cur ? ' <span class="tag ok">Đang ngồi</span>' : ''}</span><span class="m"><span>${sideTag(t.sd)}</span><span class="${left < c ? 'bad' : ''}">${left > 0 ? 'Còn ' + left + ' chỗ' : 'Đã đầy'}</span></span></button></div>`; }).join('')}</div>` : ''}
    <button class="btn w100" type="button" data-a="seatto" data-v="new">${icon('plus', 's')}Xếp vào mâm mới</button>`,
    `${cur ? `<button class="btn del" type="button" data-a="seatto" data-v="">Bỏ khỏi mâm</button>` : ''}<button class="btn" type="button" data-a="close">Đóng</button>`);
  seatSheet.cur = gid; curDel = null;
}
function seatTo(tid) {
  const gid = seatSheet.cur, g = gid && doc.g[gid]; if (!g) return;
  if (tid === 'new') { const o = nextOrd(); tid = 'b' + nid(); doc.b[tid] = { n: 'Mâm ' + o, sd: g.sd || '', ord: o, u: now() }; }
  doc.g[gid] = { ...g, tb: tid, u: now() }; closeSheet(); changed();
  if (tid && capOf(doc.b[tid]) < (seatUse()[tid] || 0)) toast(`${doc.b[tid].n} đã quá số chỗ`);
}
function editTable(id) {
  const t = id ? doc.b[id] : { n: 'Mâm ' + nextOrd(), sd: '' };
  sheet(id ? 'Sửa mâm' : 'Thêm mâm', `
    <label class="f"><span class="l">Tên mâm</span><input id="fN" maxlength="40" value="${esc(t.n)}" placeholder="Ví dụ: Mâm 1, Bàn họ hàng nội" autocomplete="off"></label>
    <div class="f"><span class="l">Mâm của</span>${seg('sd', [['t', 'Nhà trai'], ['g', 'Nhà gái'], ['', 'Chung']], t.sd || '')}</div>
    <label class="f"><span class="l">Số chỗ</span><input id="fC" type="number" inputmode="numeric" min="1" max="30" value="${capOf(t)}"><span class="hint">Mặc định theo số người một mâm trong Cài đặt.</span></label>`, foot(!!id), () => {
    if (!req('fN', 'Đặt tên mâm nhé')) return false;
    const c = Math.max(1, Math.min(30, +$('fC').value || 0));
    doc.b[id || 'b' + nid()] = { ...(id ? doc.b[id] : { ord: nextOrd() }), n: val('fN'), sd: segV('sd'), cap: c === (doc.s.per || 10) ? 0 : c, u: now() };
    return true;
  });
  curDel = id ? () => { doc.b[id] = { u: now(), del: 1 }; } : null;
}
/* tự xếp: theo bên rồi theo nhóm; ưu tiên mâm đã có người cùng nhóm, rồi mâm cùng bên còn chỗ, hết thì mở mâm mới */
function autoSeat() {
  const per = doc.s.per || 10, u = now(), use = seatUse();
  const T = tables().map(([id, t]) => ({ id, t, used: use[id] || 0, gp: new Set() }));
  for (const [, g] of live('g')) { const x = g.st !== 3 && T.find(y => y.id === tblOf(g)); if (x) x.gp.add(g.gp || ''); }
  const so = g => g.sd === 't' ? 0 : g.sd === 'g' ? 1 : 2;   // nhà trai trước, nhà gái sau
  const un = live('g').filter(([, g]) => g.st !== 3 && !tblOf(g)).sort(([, a], [, b]) => so(a) - so(b) || (a.gp || '~').localeCompare(b.gp || '~', 'vi') || ppl(b) - ppl(a));
  let made = 0, ord = nextOrd() - 1;
  for (const [gid, g] of un) {
    const c = ppl(g), fit = T.filter(x => (x.t.sd || '') === (g.sd || '') && x.used + c <= (+x.t.cap || per));
    let x = fit.find(y => y.gp.has(g.gp || '')) || fit[0];
    if (!x) { ord++; made++; const id = 'b' + nid() + made; doc.b[id] = { n: 'Mâm ' + ord, sd: g.sd || '', ord, u }; x = { id, t: doc.b[id], used: 0, gp: new Set() }; T.push(x); }
    x.used += c; x.gp.add(g.gp || ''); doc.g[gid] = { ...g, tb: x.id, u };
  }
  changed(); toast(`Đã xếp ${un.length} khách${made ? `, mở thêm ${made} mâm` : ''}. Bấm vào tên để đổi chỗ`, 3600);
}
function seatRows() {
  const use = seatUse(), by = {};
  for (const [, g] of live('g')) { const t = g.st !== 3 && tblOf(g); if (t) (by[t] = by[t] || []).push(g); }
  return tables().map(([tid, t]) => ({ t, n: use[tid] || 0, L: (by[tid] || []).sort((a, b) => gkey(a.n).localeCompare(gkey(b.n), 'vi')) }));
}
function seatText() {
  const R = seatRows(), s = doc.s, tot = R.reduce((a, r) => a + r.n, 0);
  return `SƠ ĐỒ MÂM ${(s.a || 'Chú rể').toUpperCase()} & ${(s.b || 'Cô dâu').toUpperCase()}\nTổng: ${R.length} mâm, ${tot} người\n` +
    R.map(r => `\n${r.t.n} (${sideTag(r.t.sd)}, ${r.n} người)\n` + (r.L.length ? r.L.map(g => `- ${g.n}${ppl(g) > 1 ? ' (' + ppl(g) + ')' : ''}`).join('\n') : '- (trống)')).join('\n');
}
function seatCsv() {
  const rows = [['Mâm', 'Mâm của', 'Khách', 'Số người', 'Bên', 'Nhóm']];
  seatRows().forEach(r => r.L.forEach(g => rows.push([r.t.n, sideTag(r.t.sd), g.n, ppl(g), sideN(g.sd), g.gp])));
  saveCsv('so-do-mam', rows);
}

/* ---------------- Xuất file ---------------- */
function download(name, text, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
const slug = () => fold(`${doc.s.a}-${doc.s.b}`).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'so-tay';
const cq = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
const saveCsv = (name, rows) => download(`${name}-${slug()}.csv`, '﻿' + rows.map(r => r.map(cq).join(',')).join('\r\n'), 'text/csv;charset=utf-8');
function csv() {
  const q = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
  const rows = [['Tên', 'Bên', 'Nhóm', 'Số người', 'Số điện thoại', 'Trạng thái', 'Ghi chú', 'Lời nhắn trên thiệp']];
  live('g').sort(([, a], [, b]) => (a.sd || '').localeCompare(b.sd || '') || (a.gp || '').localeCompare(b.gp || '', 'vi')).forEach(([, g]) => rows.push([g.n, g.sd === 't' ? 'Nhà trai' : g.sd === 'g' ? 'Nhà gái' : '', g.gp, ppl(g), g.tel, GST[g.st || 0], g.x, g.rx]));
  download(`khach-moi-${slug()}.csv`, '﻿' + rows.map(r => r.map(q).join(',')).join('\r\n'), 'text/csv;charset=utf-8');
}

/* ---------------- Bấm ---------------- */
// Các nút được đếm lượt dùng (tên cố định, không kèm nội dung sổ tay)
const STAT_ACTS = { share: 'chia-se', copy: 'chia-se', send: 'chia-se', backup: 'sao-luu', csv: 'tai-excel', seatcsv: 'tai-excel', scsv: 'tai-excel', mcsv: 'tai-excel', icsdl: 'them-lich', seat: 'xep-mam' };
document.addEventListener('click', e => {
  const t = e.target.closest('[data-a],[data-tab]'); if (!t) return;
  if (t.dataset.tab) { tab = t.dataset.tab; window.stat?.('sotay/tab-' + tab, true); try { sessionStorage.setItem('wedPlanTab', tab); } catch (x) {} render(); scrollTo({ top: 0 }); if (tab === 'guest') inbox(15000); return; }
  const a = t.dataset.a, id = t.dataset.id;
  if (STAT_ACTS[a]) window.stat?.('sotay/' + STAT_ACTS[a]);
  if (t.closest('[data-seg]') && t.getAttribute('role') === 'radio') return;
  switch (a) {
    case 'close': closeSheet(); break;
    case 'save': if (onSave && onSave() !== false) { closeSheet(); changed(); } break;
    case 'del': if (curDel && confirm('Xoá mục này?')) { curDel(); closeSheet(); changed(); toast('Đã xoá'); } break;
    case 'tk': { const x = doc.t[id]; x.k = x.k ? 0 : 1; x.u = now(); changed(); if (x.k) toast('Xong một việc!'); break; }
    case 'task': editTask(id); break;
    case 'cost': editCost(id); break;
    case 'qcost': editCost(null, { n: t.dataset.n, c: t.dataset.c }); break;
    case 'guest': editGuest(id); break;
    case 'gst': { const g = doc.g[id]; g.st = ((g.st || 0) + 1) % 4; g.u = now(); changed(); break; }
    case 'tf': tf = t.dataset.v; render(); break;
    case 'gf': gf = t.dataset.v; if (tab !== 'guest') tab = 'guest'; render(); break;
    case 'ph': shut.has(t.dataset.v) ? shut.delete(t.dataset.v) : shut.add(t.dataset.v); render(); break;
    case 'seed': seedTasks(); changed(); toast(`Đã thêm ${TPL.length} việc gợi ý`); break;
    case 'bulk': bulk(); break;
    case 'impf': $('impI').click(); break;
    case 'impc': impContacts(); break;
    case 'impx': impSrc('', null); break;
    case 'csv': csv(); break;
    case 'me': setMe(t.dataset.v); break;
    case 'appin': appIn(); break;
    case 'apphide': try { localStorage.setItem('wedPlanApp', 'hide'); } catch (x) {} render(); toast('Khi cần, mở Cài đặt sổ tay để cài'); break;
    case 'ics': icsSheet(t.dataset.v); break;
    case 'icsdl': icsMake(); break;
    case 'cdUse': if (cardV) { doc.s = { ...doc.s, a: cardV.a || doc.s.a, b: cardV.b || doc.s.b, d: cardV.d || doc.s.d, u: now() }; changed(); toast('Đã sửa sổ tay theo thiệp'); } break;
    case 'cdIgn': { const x = cardDiff(); if (x) try { localStorage.setItem('wedPlanCardIgn:' + ID, x.sig); } catch (y) {} render(); break; }
    case 'who': whoSheet(); break;
    case 'lmore': actN = 40; render(); break;
    case 'gv': gv = t.dataset.v; try { sessionStorage.setItem('wedPlanGv', gv); } catch (x) {} render(); break;
    case 'seat': seatSheet(id); break;
    case 'seatto': seatTo(t.dataset.v); break;
    case 'bitem': editTable(id); break;
    case 'autoseat': autoSeat(); break;
    case 'seatcopy': shareText(seatText(), 'Đã chép sơ đồ mâm. Dán vào tin nhắn gửi nhà hàng nhé'); break;
    case 'seatcsv': seatCsv(); break;
    case 'dv': dv = t.dataset.v; try { sessionStorage.setItem('wedPlanDv', dv); } catch (x) {} render(); break;
    case 'pseed': { const u = now(); PTPL.forEach(([h, n], i) => { doc.p['p' + i + nid()] = { h, d: '', n, w: '', u }; }); changed(); toast('Đã thêm lịch trình mẫu, sửa lại cho hợp nhà mình nhé'); break; }
    case 'pitem': editPlan(id); break;
    case 'pcopy': shareText(planText(), 'Đã chép lịch trình. Dán vào nhóm Zalo của gia đình nhé'); break;
    case 'hjob': editHelp(null, t.dataset.v, t.dataset.sd); break;
    case 'trapn': doc.s = { ...doc.s, trap: +t.dataset.v, u: now() }; changed(); break;
    case 'qseed': seedTray(); break;
    case 'qk': { const x = doc.q[id]; doc.q[id] = { ...x, k: x.k ? 0 : 1, u: now() }; changed(); break; }
    case 'qitem': editTray(id); break;
    case 'qquick': editTray(null, t.dataset.v); break;
    case 'acopy': shareText(anText(), 'Đã chép. Dán vào nhóm Zalo của gia đình nhé'); break;
    case 'spl': editSplit(); break;
    case 'scopy': shareText(sumText(), 'Đã chép bản tổng kết. Dán vào Zalo để gửi nhé'); break;
    case 'scsv': sumCsv(); break;
    case 'gosum': tab = 'day'; dv = 'sum'; try { sessionStorage.setItem('wedPlanTab', tab); sessionStorage.setItem('wedPlanDv', dv); } catch (x) {} render(); scrollTo({ top: 0 }); break;
    case 'hitem': editHelp(id); break;
    case 'mitem': editGift(id); break;
    case 'mcsv': mcsv(); break;
    case 'hidem': hideM = !hideM; try { sessionStorage.setItem('wedPlanHideM', hideM ? '1' : ''); } catch (x) {} render(); break;
    case 'qm': { const i = $('fM'); i.value = (+t.dataset.v).toLocaleString('vi-VN'); i.dispatchEvent(new Event('input', { bubbles: true })); break; }
    case 'thf': thf = t.dataset.v; render(); break;
    case 'ty': { const g = doc.g[id]; doc.g[id] = { ...g, ty: g.ty ? 0 : 1, u: now() }; changed(); break; }
    case 'tmsg': thankMsg(); break;
    case 'tsend': { const g = doc.g[id], txt = (doc.s.tm || TM0).replace(/\{ten\}/g, g.n); shareText(txt, `Đã chép lời cảm ơn cho ${g.n}. Dán vào tin nhắn để gửi nhé`).then(ok => { if (ok && !doc.g[id].ty) { doc.g[id] = { ...doc.g[id], ty: 1, u: now() }; changed(); } }); break; }
    case 'card': cardSheet(); break;
    case 'cardpick': connect(t.dataset.v, t); break;
    case 'cardoff': if (confirm('Bỏ kết nối thiệp? Sổ tay sẽ ngừng nhận trả lời từ khách.')) { doc.s = { ...doc.s, card: '', u: now() }; closeSheet(); changed(); } break;
    case 'cardlink': sheet('Link thiệp chung', `<p style="margin-bottom:14px">Dùng khi mời cả nhóm hoặc đăng lên mạng. Khách tự ghi tên khi trả lời. Tên trùng với một khách trong danh sách thì sổ tay tự ghép, không thì hiện ở mục "Khách tự trả lời".</p><div class="lk"><input id="fL" readonly value="${esc(inviteLink())}" aria-label="Link thiệp chung"><button class="btn pri" type="button" data-a="copy">${icon('copy', 's')}Sao chép</button></div>`, `<button class="btn w100" type="button" data-a="close">Xong</button>`); curDel = null; break;
    case 'send1': sendInvite(id); break;
    case 'radd': { const r = doc.r[id], gid = 'g' + nid(); doc.g[gid] = { n: r.n, sd: '', gp: '', c: r.c || 1, st: r.st, rx: r.x, ra: r.at, u: now() }; doc.r[id] = { ...r, g: gid, u: now() }; changed(); toast('Đã thêm ' + r.n); break; }
    case 'rmatch': matchSheet(id); break;
    case 'rskip': doc.r[id] = { ...doc.r[id], h: 1, u: now() }; changed(); break;
    case 'set': settings(); break;
    case 'share': share(); break;
    case 'copy': { const i = $('fL'); i.select(); (navigator.clipboard ? navigator.clipboard.writeText(i.value) : Promise.reject()).then(() => toast('Đã sao chép link'), () => { document.execCommand('copy'); toast('Đã sao chép link'); }); break; }
    case 'send': navigator.share({ title: 'Sổ tay cưới', text: 'Sổ tay chuẩn bị đám cưới của chúng mình', url: link() }).catch(() => {}); break;
    case 'payall': { const c = num($('fR').value) || num($('fE').value); if (!c) { toast('Nhập giá trước nhé'); break; } $('fPd').value = c.toLocaleString('vi-VN'); $('fPd').dispatchEvent(new Event('input')); break; }
    case 'inc': case 'dec': { const i = $('fC'); i.value = Math.max(1, Math.min(99, (+i.value || 1) + (a === 'inc' ? 1 : -1))); break; }
    case 'backup': download(`so-tay-cuoi-${slug()}.json`, JSON.stringify({ app: 'so-tay-cuoi', v: 1, doc }), 'application/json'); try { localStorage.setItem('wedPlanBk:' + ID, String(now())); } catch (x) {} render(); toast('Đã tải bản sao lưu. Cất file cẩn thận nhé', 3500); break;
    case 'wipe': wipe(); break;
    case 'retry': closeSheet(); push(); break;
  }
});
/* chọn trong nhóm nút (một lựa chọn) */
$('sh').addEventListener('click', e => {
  const b = e.target.closest('[data-seg] [role=radio]'); if (!b) return;
  b.parentElement.querySelectorAll('[role=radio]').forEach(x => x.setAttribute('aria-checked', x === b));
});
/* ô tiền: tự thêm dấu chấm ngăn cách và đọc thành chữ */
$('sh').addEventListener('input', e => {
  const i = e.target; if (!i.classList.contains('mn')) return;
  const v = num(i.value); i.value = v ? v.toLocaleString('vi-VN') : '';
  const w = $('shB').querySelector(`[data-w="${i.id}"]`); if (w) w.textContent = words(v);
});
$('sh').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input:not([type=checkbox])') && !e.isComposing) { e.preventDefault(); $('shF').querySelector('[data-a=save]')?.click(); } });
$('fab').addEventListener('click', () => { const a = $('fab').dataset.a; a === 'task' ? editTask() : a === 'cost' ? editCost() : a === 'guest' ? editGuest() : a === 'pnew' ? editPlan() : a === 'hnew' ? editHelp() : a === 'mnew' ? editGift() : a === 'bnew' ? editTable() : a === 'qnew' ? editTray() : 0; });
$('sync').addEventListener('click', syncInfo);
$('view').addEventListener('input', e => { if (e.target.id === 'gq') { gq = e.target.value; gList(); } if (e.target.id === 'mq') { mq = e.target.value; mList(); } });
/* đang gõ trên điện thoại: ẩn nút thêm để khỏi che ô nhập */
addEventListener('focusin', e => { if (e.target.matches('input:not([type=checkbox]),textarea,select')) document.body.classList.add('typing'); });
addEventListener('focusout', () => setTimeout(() => { if (!document.activeElement || !document.activeElement.matches('input:not([type=checkbox]),textarea,select')) document.body.classList.remove('typing'); }, 60));

/* "Không trùng": ghi nhận khách này và những người bị nghi trùng là người khác nhau */
$('sh').addEventListener('click', e => {
  if (!e.target.closest('[data-a=notdup]') || !editGuest.cur) return;
  const id = editGuest.cur, D = dupMap().get(id), u = now();
  doc.g[id] = { ...doc.g[id], ok: 1, u }; (D ? [...D] : []).forEach(x => { doc.g[x] = { ...doc.g[x], ok: 1, u }; });
  closeSheet(); changed(); toast('Đã ghi nhận là người khác nhau');
});

async function wipe() {
  if (!confirm('Xoá hẳn sổ tay này cho cả hai người? Việc này không hoàn tác được. Nên tải bản sao lưu trước.')) return;
  closeSheet();
  try { if (baseN > 0) await R.del(ID); } catch (e) { alert('Chưa xoá được trên mạng (mất mạng?). Thử lại sau nhé.'); return; }
  gone = true; try { Object.keys(localStorage).filter(k => k.startsWith('wedPlan') && k.endsWith(':' + ID)).forEach(k => localStorage.removeItem(k)); localStorage.removeItem('wedRsvpT:' + ID); } catch (e) {} forget(KEY);
  location.replace(location.pathname);
}

/* ---------------- Cài như ứng dụng ----------------
   so-tay-sw.js cất trang vào bộ nhớ đệm để mất mạng vẫn mở được; nội dung sổ tay đã nằm sẵn trong localStorage. */
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
let bip = null;   // lời mời cài của Chrome Android
addEventListener('beforeinstallprompt', e => { e.preventDefault(); bip = e; if (tab === 'home') render(); });
addEventListener('appinstalled', () => { bip = null; try { localStorage.setItem('wedPlanApp', 'hide'); } catch (e) {} render(); toast('Đã cài sổ tay vào điện thoại'); });
if ('serviceWorker' in navigator && (location.protocol === 'https:' || /^(localhost|127\.0\.0\.1)$/.test(location.hostname)))
  addEventListener('load', () => navigator.serviceWorker.register('so-tay-sw.js', { scope: './so-tay' }).catch(() => {}));
function vApp() {
  let hide = false; try { hide = localStorage.getItem('wedPlanApp') === 'hide'; } catch (e) {}
  if (hide || standalone() || !matchMedia('(pointer:coarse)').matches) return '';
  return `<div class="card sec cardc"><span class="ic"><svg class="i" aria-hidden="true"><use href="#i-phone"/></svg></span><div style="flex:1"><b>Cài sổ tay vào điện thoại</b><p class="muted" style="font-size:.9rem;margin-top:2px">Mở nhanh từ màn hình chính. Ngày cưới mất sóng vẫn mở được, vẫn ghi tiền mừng được.</p>
    <div class="tools" style="margin-top:10px"><button class="btn pri sm" type="button" data-a="appin">${bip ? 'Cài đặt' : 'Xem cách cài'}</button><button class="btn sm" type="button" data-a="apphide">Để sau</button></div></div></div>`;
}
async function appIn() {
  if (bip) { bip.prompt(); try { await bip.userChoice; } catch (e) {} bip = null; render(); return; }
  sheet('Cài sổ tay vào điện thoại', (isIOS
    ? `<ol class="steps"><li>Mở trang này bằng <b>Safari</b>.</li><li>Bấm nút <b>Chia sẻ</b> (ô vuông có mũi tên đi lên) ở thanh dưới cùng.</li><li>Kéo xuống, chọn <b>Thêm vào MH chính</b> rồi bấm <b>Thêm</b>.</li></ol>`
    : `<ol class="steps"><li>Mở trang này bằng <b>Chrome</b>.</li><li>Bấm nút <b>⋮</b> ở góc trên bên phải.</li><li>Chọn <b>Thêm vào màn hình chính</b> hoặc <b>Cài đặt ứng dụng</b>.</li></ol>`)
    + `<p class="note" style="margin-top:14px">${icon('heart', 's')}<span>Biểu tượng sổ tay sẽ nằm trên màn hình chính. Bấm vào là mở ngay sổ tay này, kể cả khi mất mạng; có mạng lại thì tự lưu và đồng bộ.</span></p>`,
    `<button class="btn w100" type="button" data-a="close">Đã hiểu</button>`);
  curDel = null;
}

/* ---------------- Nhắc trên lịch điện thoại (file .ics) ---------------- */
function icsSheet(from) {
  const up = d => (days(d) ?? -1) >= 0;   // chỉ lấy mốc từ hôm nay trở đi
  const T = live('t').filter(([, t]) => !t.k && up(dueOf(t))), E = live('e').filter(([, e]) => leftOf(e) && up(e.due)), P = live('p').filter(([, x]) => up(planDay(x)) && /^\d\d:\d\d$/.test(x.h || ''));
  const chk = (id, n, c, on) => `<label class="chk"><input type="checkbox" id="${id}"${c && on ? ' checked' : ''}${c ? '' : ' disabled'}> ${n} <span class="muted">(${c})</span></label>`;
  sheet('Nhắc trên lịch điện thoại', `
    <p class="muted" style="margin-bottom:14px">Tải một file lịch rồi mở nó: điện thoại sẽ thêm các mốc dưới đây vào ứng dụng Lịch và tự nhắc, không cần mở sổ tay mỗi ngày.</p>
    ${chk('cT', 'Việc chưa xong có hạn', T.length, from !== 'plan')}
    ${chk('cE', 'Khoản còn phải trả có hạn', E.length, from !== 'plan')}
    ${chk('cP', 'Lịch trình có giờ', P.length, true)}
    ${chk('cD', 'Ngày cưới', up(doc.s.d) ? 1 : 0, true)}
    <div class="f" style="margin-top:6px"><span class="l">Nhắc việc và khoản trả</span>${seg('al', [['1', 'Trước 1 ngày'], ['3', 'Trước 3 ngày'], ['0', 'Đúng ngày']], '1')}<span class="hint">Mốc lịch trình luôn nhắc trước 30 phút.</span></div>
    <p class="note">${icon('alert', 's')}<span>Lịch không tự cập nhật khi sổ tay thay đổi. Sửa nhiều thì tải lại file; điện thoại có thể hỏi thay bản cũ hoặc thêm bản mới.</span></p>`,
    `<button class="btn" type="button" data-a="close">Huỷ</button><button class="btn pri" type="button" data-a="icsdl">${icon('cal', 's')}Tải file lịch</button>`);
  curDel = null;
}
function icsMake() {
  const up = d => (days(d) ?? -1) >= 0;
  const ymd = s => s.replace(/-/g, ''), next = s => { const d = pd(s); d.setDate(d.getDate() + 1); return iso(d); };
  const esc2 = s => String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  const fold = l => { const enc = new TextEncoder(); let out = '', cur = '', n = 0; for (const ch of l) { const b = enc.encode(ch).length; if (n + b > 73) { out += cur + '\r\n '; cur = ''; n = 1; } cur += ch; n += b; } return out + cur; };
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, ''), al = +segV('al');
  const trig = al === 0 ? 'PT8H' : al === 1 ? '-PT15H' : `-P${al - 1}DT15H`;      // 8 giờ sáng đúng ngày, hoặc 9 giờ sáng của 1 / 3 ngày trước
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//duongdinhphuc.github.io//So tay cuoi//VI', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:' + esc2(`Cưới ${first(doc.s.a) || 'chú rể'} & ${first(doc.s.b) || 'cô dâu'}`)];
  let n = 0;
  const ev = (uid, sum, desc, start, end, alarm) => { n++; L.push('BEGIN:VEVENT', `UID:${uid}-${ID.slice(0, 8)}@so-tay-cuoi`, 'DTSTAMP:' + stamp, start, end, 'SUMMARY:' + esc2(sum), ...(desc ? ['DESCRIPTION:' + esc2(desc)] : []), 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + esc2(sum), 'TRIGGER:' + alarm, 'END:VALARM', 'END:VEVENT'); };
  const day = (uid, sum, desc, d) => ev(uid, sum, desc, 'DTSTART;VALUE=DATE:' + ymd(d), 'DTEND;VALUE=DATE:' + ymd(next(d)), trig);
  if ($('cT').checked) for (const [id, t] of live('t')) { const d = dueOf(t); if (!t.k && up(d)) day(id, 'Hạn: ' + t.n, [t.o && t.o !== 'c' ? 'Phụ trách: ' + ownN(t.o) : '', t.x].filter(Boolean).join('\n'), d); }
  if ($('cE').checked) for (const [id, e] of live('e')) if (leftOf(e) && up(e.due)) day(id, `Trả ${e.n}: còn ${short(leftOf(e))}`, [e.v, e.tel].filter(Boolean).join(' · '), e.due);
  if ($('cP').checked) for (const [id, x] of live('p')) {
    const d = planDay(x); if (!up(d) || !/^\d\d:\d\d$/.test(x.h || '')) continue;
    const s = ymd(d) + 'T' + x.h.replace(':', '') + '00', e2 = new Date(pd(d).getTime() + (+x.h.slice(0, 2) * 60 + +x.h.slice(3) + 30) * 6e4), e3 = iso(e2).replace(/-/g, '') + 'T' + String(e2.getHours()).padStart(2, '0') + String(e2.getMinutes()).padStart(2, '0') + '00';
    ev(id, x.n, [x.w ? 'Ai lo: ' + x.w : '', x.tel ? 'Điện thoại: ' + x.tel : '', x.x].filter(Boolean).join('\n'), 'DTSTART:' + s, 'DTEND:' + e3, '-PT30M');
  }
  if ($('cD').checked && up(doc.s.d)) day('wedding', `Đám cưới ${doc.s.a || 'chú rể'} & ${doc.s.b || 'cô dâu'}`, '', doc.s.d);
  L.push('END:VCALENDAR');
  if (!n) { toast('Chưa chọn mốc nào để thêm'); return; }
  download(`lich-cuoi-${slug()}.ics`, L.map(fold).join('\r\n') + '\r\n', 'text/calendar;charset=utf-8');
  closeSheet(); toast(`Đã tải file lịch có ${n} mốc. Mở file để thêm vào Lịch`, 4500);
}

/* ---------------- Thiệp và sổ tay ghi khác nhau ----------------
   Đọc thiệp đã kết nối (một lần mỗi lần mở) và so ngày cưới, tên cô dâu chú rể. */
let cardV = null, cardT = 0;
async function cardCheck() {
  if (!CARD_RE.test(doc.s.card || '') || now() - cardT < 300000 || !navigator.onLine) return;
  cardT = now();
  try {
    // phần đọc thiệp (templates.js) chỉ tải khi sổ tay có kết nối thiệp
    if (typeof WED === 'undefined') await new Promise((ok, no) => { const sc = document.createElement('script'); sc.src = 'templates.js?v=18'; sc.onload = ok; sc.onerror = no; document.head.append(sc); }); const r = await CLOUD.read(doc.s.card, 8000); cardV = { a: r.card.a, b: r.card.b, d: r.card.d }; if (tab === 'home') render(); }
  catch (e) { if (e && e.code === 'gone') cardV = null; }
}
function cardDiff() {
  if (!cardV || !hasCard()) return null;
  const s = doc.s, D = [];
  if (cardV.d && cardV.d !== s.d) D.push(['Ngày cưới', fdateY(cardV.d), s.d ? fdateY(s.d) : 'chưa đặt']);
  if (cardV.a && cardV.a.trim() !== (s.a || '').trim()) D.push(['Chú rể', cardV.a, s.a || 'chưa ghi']);
  if (cardV.b && cardV.b.trim() !== (s.b || '').trim()) D.push(['Cô dâu', cardV.b, s.b || 'chưa ghi']);
  if (!D.length) return null;
  const sig = [cardV.a, cardV.b, cardV.d, s.a, s.b, s.d].join('|'); let ign = ''; try { ign = localStorage.getItem('wedPlanCardIgn:' + ID) || ''; } catch (e) {}
  return ign === sig ? null : { D, sig };
}
const fdateY = s => { const d = pd(s); return d ? `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}` : ''; };
function vCardDiff() {
  const x = cardDiff(); if (!x) return '';
  return `<div class="card sec cdiff"><b>${icon('alert', 's')} Thiệp và sổ tay đang ghi khác nhau</b>
    <div class="cdt"><span></span><span class="muted">Trên thiệp</span><span class="muted">Trong sổ tay</span>${x.D.map(([k, a, b]) => `<span class="muted">${k}</span><b>${esc(a)}</b><span>${esc(b)}</span>`).join('')}</div>
    <div class="tools"><button class="btn pri sm" type="button" data-a="cdUse">Sửa sổ tay theo thiệp</button><a class="btn sm" href="tao.html">Sửa thiệp</a><button class="btn sm" type="button" data-a="cdIgn">Bỏ qua</button></div></div>`;
}

/* ---------------- Mở sổ tay ---------------- */
async function openPlan(k) {
  window.stat?.('sotay/mo-link');
  KEY = k; CK = await keyOf(k); ID = await idOf(k);
  const c = ls(LS + ID);
  if (c && c.doc) { doc = tidy(c.doc); baseN = +c.n || 0; pend = !!c.pend; }
  snap = clone(doc); seenLoad();
  $('land').hidden = true; $('app').hidden = false; status('open'); render();
  let r;
  try { r = await R.get(ID); }
  catch (e) { if (!c) return showErr('Không tải được sổ tay. Kiểm tra mạng rồi tải lại trang nhé.'); remember(); if (e.code === 'denied') status('local'); else netSt(); return; }
  if (r) {
    try { const rd = tidy(await unseal(r.d, CK)); doc = c ? merge(doc, rd) : rd; }
    catch (e) { return showErr('Link sổ tay không đúng hoặc bị thiếu ký tự. Hãy mở lại đúng link người ấy gửi.'); }
    const N = fresh(c ? c.doc.l || {} : {}).filter(e => e.t > seen0);
    baseN = r.n; saveLocal(); remember(); render();
    if (pend) push(); else status('ok');
    if (N.length && seen0) toast(`Có ${N.length} thay đổi mới từ lần trước bạn mở`, 3500);
    inbox(0); askWho(); cardCheck();
  } else if (c) {
    if (baseN > 0 && !pend) { lost(); return; }
    baseN = 0; remember(); push();
  } else showErr('Không tìm thấy sổ tay này. Có thể sổ tay đã bị xoá, hoặc người tạo chưa lưu lên mạng được.');
}
function showErr(m) { $('app').hidden = true; $('land').hidden = false; landing(); const e = $('pErr'); e.textContent = m; e.hidden = false; $('pLink').focus(); }

/* tạo sổ tay mới (từ biểu mẫu hoặc từ file sao lưu) */
async function create(d) {
  window.stat?.('sotay/tao');
  const k = newKey(); doc = d; baseN = 0; pend = true;
  KEY = k; CK = await keyOf(k); ID = await idOf(k); snap = clone(doc); seenLoad(); logAdd('tạo sổ tay'); snap = clone(doc); saveLocal(); remember();
  history.replaceState(null, '', location.pathname + '#' + k);
  $('land').hidden = true; $('app').hidden = false; tab = 'home'; render(); push(); askWho();
}
$('newF').addEventListener('submit', async e => {
  e.preventDefault();
  if (!window.crypto || !crypto.subtle) { alert('Trình duyệt này quá cũ. Hãy mở bằng Chrome hoặc Safari bản mới.'); return; }
  const d = blank(); d.s = { ...d.s, a: $('nA').value.trim(), b: $('nB').value.trim(), d: $('nD').value, c: iso(today()), u: now() };
  const tc = new URLSearchParams(location.search).get('t'); if (CARD_RE.test(tc || '')) d.s.card = tc;
  if ($('nT').checked) { doc = d; seedTasks(); }
  $('nGo').disabled = true; await create(d); $('nGo').disabled = false;
  if (doc.s.card) ensureBox().then(changed, () => {});
});
function landing() {
  const q = new URLSearchParams(location.search);
  if (q.get('a') && !$('nA').value) $('nA').value = q.get('a').slice(0, 40);
  if (q.get('b') && !$('nB').value) $('nB').value = q.get('b').slice(0, 40);
  if (/^\d{4}-\d{2}-\d{2}$/.test(q.get('d') || '') && !$('nD').value) $('nD').value = q.get('d');
  const L = mine(); $('mine').hidden = !L.length;
  $('mineL').innerHTML = L.map(x => `<div class="row"><a class="main" href="#${esc(x.k)}"><span class="t">${esc(x.a || 'Chú rể')} &amp; ${esc(x.b || 'Cô dâu')}</span><span class="m">${x.d ? 'Cưới ngày ' + esc(fdate(x.d)) : 'Chưa đặt ngày cưới'}</span></a>${icon('down', 's')}</div>`).join('');
}
function goLink() {
  const m = /#([A-Za-z0-9_-]{43})(?![A-Za-z0-9_-])/.exec($('pLink').value.trim()) || /^([A-Za-z0-9_-]{43})$/.exec($('pLink').value.trim());
  if (!m) { $('pErr').textContent = 'Link chưa đúng. Hãy dán cả đường link người ấy gửi nhé.'; $('pErr').hidden = false; return; }
  location.hash = m[1];
}
$('pGo').onclick = goLink;
$('pLink').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); goLink(); } });
$('bkOpen').onclick = () => $('bkFile').click();
$('bkFile').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try { const j = JSON.parse(await f.text()); if (j.app !== 'so-tay-cuoi' || !j.doc) throw 0; if (!confirm('Tạo một sổ tay mới từ bản sao lưu này? Bạn sẽ có link mới để gửi lại cho người ấy.')) return; await create(tidy(j.doc)); toast('Đã mở bản sao lưu'); }
  catch (x) { alert('File này không phải bản sao lưu sổ tay cưới.'); }
};
addEventListener('hashchange', () => location.reload());

const h = location.hash.slice(1);
if (KEY_RE.test(h)) openPlan(h).catch(() => showErr('Không mở được sổ tay này.'));
else if (standalone() && mine().length) { const k = mine()[0].k; history.replaceState(null, '', location.pathname + '#' + k); openPlan(k).catch(() => showErr('Không mở được sổ tay này.')); }
else { $('land').hidden = false; landing(); }
Site.init({ music: wedMusic('nhac/canon-harp.m4a', .5), homeHref: './' });
})();

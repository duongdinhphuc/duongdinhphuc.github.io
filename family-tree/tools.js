/* =========================================================
   GIA PHẢ: các công cụ thêm (in phả đồ, lịch giỗ, xưng hô, thống kê, nhập nhanh, gộp file, lịch sử).
   Dùng chung dữ liệu và hàm của app.js qua window.GP.
   ========================================================= */
(function () {
const G = window.GP, { $, esc } = G;
const mm = v => v * 96 / 25.4;                       // mm → px (CSS px ở 96 dpi)
const cm1 = px => (px / mm(10)).toFixed(1).replace('.', ',');
function overlay(cls, html) {
  const d = document.createElement('div'); d.className = 'ov ' + cls; d.innerHTML = html;
  document.body.appendChild(d); return d;
}

/* ================= 1. IN PHẢ ĐỒ ================= */
const PAPER = { A4: [297, 210], A3: [420, 297], A2: [594, 420], A1: [841, 594], A0: [1189, 841] };
const PAD = 12;                                       // lề trang, mm
let pw = null, po = null;                             // cửa sổ in, tuỳ chọn đang chọn
function prLayout(o) {
  const ph = o.photo, dim = ph ? { cw: 150, ch: 238, sg: 18, gx: 22, gy: 58, lbl: 76 } : { cw: 168, ch: 96, sg: 18, gx: 20, gy: 54, lbl: 76 };
  const P = G.P;
  let L;
  if (o.scope === 'up' && P[o.id]) L = G.buildUp(o.id, dim);
  else if (o.scope === 'down' && P[o.id]) { L = G.build(Object.assign({ root: o.id, all: true }, dim)); const g = G.L0.gen[o.id] ?? 0; L.rowGen = r => g + r; }
  else L = G.build(Object.assign({ all: true }, dim));
  L.dim = dim; return L;
}
/* tỉ lệ thu phóng cây để vừa ô vẽ */
const fitScale = (L, bw, bh) => Math.min(bw / (L.W + 10), bh / (L.H + 30), mm(72) / L.dim.cw);
function prCard(n, L, o) {
  const p = G.P[n.id], d = L.dim, u = o.photo && G.phUrl(p.ph);
  let y = G.years(p);
  if (!p.dead && o.hideB) y = '';
  const ag = G.age(p);
  const ch = G.chiOn && G.chiOf(n.id), ci = ch ? G.chiList().indexOf(ch.n) : -1;
  return `<div class="qc ${p.g}${n.sp ? ' sp' : ''}${p.dead ? ' dead' : ''}${o.photo ? '' : ' np'}" style="left:${n.x}px;top:${n.y}px;width:${d.cw}px;height:${d.ch}px${ci >= 0 ? ';border-left:6px solid ' + G.CHIC[ci % G.CHIC.length] : ''}">` +
    (o.photo ? `<div class="qp">${u ? `<img src="${u}" alt="">` : `<i>${esc(G.initial(n.id))}</i>`}</div>` : '') +
    `<b>${esc(G.nm(n.id))}</b>` +
    (p.dead ? `<span>${G.SEAL}${esc(y || 'Đã mất')}</span>${ag ? `<span class="ht">${ag}</span>` : ''}` : y ? `<span>${esc(y)}</span>` : p.a ? `<span>${esc(p.a)}</span>` : '') +
    `</div>` + (n.sp && G.marTag(n.id, n.of) ? `<span class="qm" style="left:${n.x + 8}px;top:${n.y - 9}px">${esc(G.marTag(n.id, n.of))}</span>` : '');
}
function prRender() {
  const o = po, L = prLayout(o), doc = G.doc, g0 = doc.g0 || 1;
  // khổ giấy và chiều: "tự chọn" lấy chiều cho cây to hơn
  let [a, b] = PAPER[o.size], land;
  const est = (w, h) => fitScale(L, mm(w - PAD * 2), mm(h - PAD * 2) * (o.note && doc.note ? .78 : .86));
  if (o.ori === 'l') land = true; else if (o.ori === 'p') land = false; else land = est(a, b) >= est(b, a);
  const W = land ? a : b, H = land ? b : a;
  const k = Math.min(W, H) / 297;                    // cỡ chữ đầu trang theo khổ giấy (A3 = 1)
  let tt = `<svg width="${L.W}" height="${Math.max(L.H, 1)}">${L.lines.map(l => `<path class="${l.c}" d="${l.d}"/>`).join('')}</svg>`;
  for (let r = 0; r < L.rows; r++) tt += `<div class="qg" style="top:${r * (L.dim.ch + L.dim.gy) + L.dim.ch / 2 - 8}px">Đời ${g0 + L.rowGen(r)}</div>`;
  tt += L.nodes.map(n => prCard(n, L, o)).join('');
  const ad = Object.values(G.P).some(p => p.ad), ly = Object.values(doc.mar || {}).some(m => m.st === 'ly');
  const today = new Date().toLocaleDateString('vi-VN');
  const scopeTxt = o.scope === 'down' ? 'Con cháu của ' + G.nm(o.id) : o.scope === 'up' ? 'Tổ tiên của ' + G.nm(o.id) : '';
  const pg = `<div class="pg" id="pg" style="width:${W}mm;height:${H - .5}mm;padding:${PAD}mm;--k:${k}">
    <header><h1>${esc(o.title || 'Gia phả')}</h1>${scopeTxt ? `<p class="sc">${esc(scopeTxt)}</p>` : ''}${o.note && doc.note ? `<p class="nt">${esc(doc.note)}</p>` : ''}</header>
    <div class="tb" id="tb"><div class="tt" id="tt" style="width:${L.W}px;height:${L.H}px">${tt}</div></div>
    <footer><span class="ql"><span><i class="cd">Cố</i>Đã mất</span><span><i class="qs"></i>Dâu, rể</span><span><i class="qv"></i>Vợ chồng</span>${ly ? '<span><svg width="22" height="12" viewBox="0 0 24 14"><path d="M0 7H24" stroke="#9c8f80" stroke-width="2.5"/><path d="M7 13L11 1M13 13L17 1" stroke="#3a2a1e" stroke-width="2" stroke-linecap="round"/></svg>Đã ly hôn</span>' : ''}${ad ? '<span><i class="qa"></i>Con nuôi</span>' : ''}${G.chiOn ? G.chiList().map((c, i) => `<span><i class="qa" style="width:3mm;height:3mm;border:0;background:${G.CHIC[i % G.CHIC.length]}"></i>${esc(c)}</span>`).join('') : ''}</span>
      <span>Lập ngày ${today} · ${L.nodes.length} người · duongdinhphuc.github.io/family-tree</span></footer></div>`;
  pw.querySelector('.pgw').innerHTML = pg;
  // thu phóng cây cho vừa ô (đo sau khi trang đã dựng)
  const tb = $('tb'), s = fitScale(L, tb.offsetWidth, tb.offsetHeight), t = $('tt');
  t.style.transform = `translate(${(tb.offsetWidth - L.W * s) / 2}px,${Math.max(0, (tb.offsetHeight - L.H * s) / 2)}px) scale(${s})`;
  // cỡ thật khi in
  const cw = L.dim.cw * s, name = 15 * s * 25.4 / 96;
  const info = [`Khổ ${o.size} ${land ? 'ngang' : 'dọc'} (${W} × ${H} mm). Mỗi thẻ rộng khoảng ${cm1(cw)} cm` + (o.photo ? `, ảnh khoảng ${cm1(116 * s)} × ${cm1(145 * s)} cm.` : '.')];
  let warn = '';
  if (name < 2.2) {
    const big = Object.keys(PAPER).reverse().find(z => { const [x, y] = PAPER[z]; return Math.max(est(x, y), est(y, x)) * 15 * 25.4 / 96 >= 2.4; });
    warn = 'Chữ sẽ rất nhỏ khi in (cao khoảng ' + name.toFixed(1).replace('.', ',') + ' mm). ' + (big && big !== o.size ? `Nên chọn khổ ${big} trở lên` : 'Nên in khổ lớn hơn') + ', hoặc chỉ in một nhánh.';
  }
  pw.querySelector('.pin').innerHTML = esc(info[0]) + (warn ? `<b>${esc(warn)}</b>` : '');
  $('pgsz').textContent = `@page{size:${W}mm ${H}mm;margin:0}`;
  prZoom();
}
/* thu nhỏ trang cho vừa khung xem trước */
function prZoom() {
  const pv = pw && pw.querySelector('.prv'), pg = $('pg'); if (!pv || !pg) return;
  const s = Math.min((pv.clientWidth - 24) / pg.offsetWidth, (pv.clientHeight - 24) / pg.offsetHeight, 1);
  const w = pw.querySelector('.pgw'); w.style.transform = `scale(${s})`; w.style.width = pg.offsetWidth * s + 'px'; w.style.height = pg.offsetHeight * s + 'px';
}
function openPrint() {
  const P = G.P, doc = G.doc, ids = Object.keys(P);
  if (!ids.length) { G.toast('Gia phả chưa có ai để in.'); return; }
  if (!$('pgsz')) { const st = document.createElement('style'); st.id = 'pgsz'; document.head.appendChild(st); }
  const sel = G.sel && P[G.sel] ? G.sel : null, hasPh = ids.some(i => G.phUrl(P[i].ph));
  po = po || { size: ids.length > 60 ? 'A1' : ids.length > 25 ? 'A2' : 'A3', ori: 'a', scope: 'all', photo: hasPh, hideB: false, note: !!doc.note };
  po.title = doc.name || 'Gia phả'; po.id = sel; if (!sel && po.scope !== 'all') po.scope = 'all';
  const opt = (v, t, c) => `<option value="${v}"${c === v ? ' selected' : ''}>${t}</option>`;
  pw = overlay('prw', `
    <form class="prs" onsubmit="return false">
      <div class="ph"><h2>In phả đồ treo tường</h2><button class="x" type="button" data-x aria-label="Đóng">✕</button></div>
      <label>Tiêu đề<input type="text" name="title" maxlength="120" value="${esc(po.title)}"></label>
      <div class="two"><label>Khổ giấy<select name="size">${Object.keys(PAPER).map(z => opt(z, `${z} (${PAPER[z][1] / 10} × ${PAPER[z][0] / 10} cm)`, po.size)).join('')}</select></label>
      <label>Chiều giấy<select name="ori">${opt('a', 'Tự chọn', po.ori)}${opt('l', 'Ngang', po.ori)}${opt('p', 'Dọc', po.ori)}</select></label></div>
      <label>In phần nào<select name="scope">${opt('all', 'Cả cây', po.scope)}${sel ? opt('down', 'Con cháu của ' + esc(G.nm(sel)), po.scope) + opt('up', 'Tổ tiên của ' + esc(G.nm(sel)), po.scope) : ''}</select>${sel ? '' : '<span class="note">Muốn in một nhánh: đóng lại, bấm chọn một người rồi mở lại.</span>'}</label>
      <label class="chk"><input type="checkbox" name="photo"${po.photo ? ' checked' : ''}> In ảnh chân dung${hasPh ? '' : ' (chưa ai có ảnh)'}</label>
      <label class="chk"><input type="checkbox" name="hideB"${po.hideB ? ' checked' : ''}> Ẩn năm sinh của người còn sống</label>
      <label class="chk"><input type="checkbox" name="note"${po.note ? ' checked' : ''}${doc.note ? '' : ' disabled'}> In lời tựa${doc.note ? '' : ' (chưa viết, sửa ở ⋯ → Tên và thông tin)'}</label>
      <p class="pin"></p>
      <button class="btn pri" type="button" data-print>🖨 In hoặc lưu PDF</button>
      <p class="note">Trong hộp thoại in: chọn <b>Lưu thành PDF</b> (hoặc máy in), lề <b>Không</b>, bật <b>Đồ hoạ nền</b>. Nên dùng Chrome hoặc Edge trên máy tính để giữ đúng khổ giấy. Mang file PDF ra tiệm in để in khổ lớn.</p>
    </form>
    <div class="prv"><div class="pgw"></div></div>`);
  document.body.classList.add('printing');
  const f = pw.querySelector('form');
  f.addEventListener('input', e => { const t = e.target; po[t.name] = t.type === 'checkbox' ? t.checked : t.value; clearTimeout(f.t); f.t = setTimeout(prRender, t.type === 'text' ? 250 : 0); });
  pw.addEventListener('click', async e => {
    if (e.target.closest('[data-x]')) closePrint();
    else if (e.target.closest('[data-print]')) {
      await Promise.all([...pw.querySelectorAll('#pg img')].map(i => i.decode ? i.decode().catch(() => {}) : 0));
      window.stat?.('gia-pha/in-so-do');
      window.print();
    }
  });
  prRender();
}
function closePrint() { if (pw) pw.remove(); pw = null; document.body.classList.remove('printing'); $('pgsz').textContent = ''; }
addEventListener('keydown', e => { if (e.key === 'Escape' && pw) closePrint(); });
addEventListener('resize', () => pw && prZoom());
G.HK.act.print = openPrint;

/* ================= 2. LỊCH GIỖ ================= */
/* Âm lịch Việt Nam: thuật toán Hồ Ngọc Đức, múi giờ +7 */
const LU = (function () {
  const I = Math.floor, PI = Math.PI, TZ = 7;
  const jd = (d, m, y) => { const a = I((14 - m) / 12), yy = y + 4800 - a, mm = m + 12 * a - 3; return d + I((153 * mm + 2) / 5) + 365 * yy + I(yy / 4) - I(yy / 100) + I(yy / 400) - 32045; };
  const jd2 = j => { const a = j + 32044, b = I((4 * a + 3) / 146097), c = a - I(b * 146097 / 4), d = I((4 * c + 3) / 1461), e = c - I(1461 * d / 4), m = I((5 * e + 2) / 153);
    return new Date(b * 100 + d - 4800 + I(m / 10), m + 3 - 12 * I(m / 10) - 1, e - I((153 * m + 2) / 5) + 1); };
  const newMoon = k => { const T = k / 1236.85, T2 = T * T, T3 = T2 * T, dr = PI / 180; const j = 2415020.75933 + 29.53058868 * k + .0001178 * T2 - .000000155 * T3 + .00033 * Math.sin((166.56 + 132.87 * T - .009173 * T2) * dr);
    const Ms = 359.2242 + 29.10535608 * k - .0000333 * T2 - .00000347 * T3, Mp = 306.0253 + 385.81691806 * k + .0107306 * T2 + .00001236 * T3, Fm = 21.2964 + 390.67050646 * k - .0016528 * T2 - .00000239 * T3;
    const C = (.1734 - .000393 * T) * Math.sin(Ms * dr) + .0021 * Math.sin(2 * dr * Ms) - .4068 * Math.sin(Mp * dr) + .0161 * Math.sin(dr * 2 * Mp) - .0004 * Math.sin(dr * 3 * Mp) + .0104 * Math.sin(dr * 2 * Fm) - .0051 * Math.sin(dr * (Ms + Mp)) - .0074 * Math.sin(dr * (Ms - Mp)) + .0004 * Math.sin(dr * (2 * Fm + Ms)) - .0004 * Math.sin(dr * (2 * Fm - Ms)) - .0006 * Math.sin(dr * (2 * Fm + Mp)) + .001 * Math.sin(dr * (2 * Fm - Mp)) + .0005 * Math.sin(dr * (2 * Mp + Ms));
    const dt = T < -11 ? .001 + .000839 * T + .0002261 * T2 - .00000845 * T3 - .000000081 * T * T3 : -.000278 + .000265 * T + .000262 * T2; return I(j + C - dt + .5 + TZ / 24); };
  const sun = n => { const T = (n - .5 - TZ / 24 - 2451545) / 36525, T2 = T * T, dr = PI / 180, M = 357.5291 + 35999.0503 * T - .0001559 * T2 - .00000048 * T * T2, L0 = 280.46645 + 36000.76983 * T + .0003032 * T2;
    let L = (L0 + (1.9146 - .004817 * T - .000014 * T2) * Math.sin(dr * M) + (.019993 - .000101 * T) * Math.sin(dr * 2 * M) + .00029 * Math.sin(dr * 3 * M)) * dr; L -= PI * 2 * I(L / (PI * 2)); return I(L / PI * 6); };
  const m11 = y => { const k = I((jd(31, 12, y) - 2415021) / 29.530588853), n = newMoon(k); return sun(n) >= 9 ? newMoon(k - 1) : n; };
  const leapOff = a => { const k = I((a - 2415021.076998695) / 29.530588853 + .5); let i = 1, arc = sun(newMoon(k + i)), last; do { last = arc; i++; arc = sun(newMoon(k + i)); } while (arc !== last && i < 14); return i - 1; };
  /* dương → âm */
  function s2l(dt) {
    const y = dt.getFullYear(), n = jd(dt.getDate(), dt.getMonth() + 1, y), k = I((n - 2415021.076998695) / 29.530588853);
    let s = newMoon(k + 1); if (s > n) s = newMoon(k);
    let a = m11(y), b = a, ly; if (a >= s) { ly = y; a = m11(y - 1); } else { ly = y + 1; b = m11(y + 1); }
    const diff = I((s - a) / 29); let lp = 0, lm = diff + 11;
    if (b - a > 365) { const o = leapOff(a); if (diff >= o) { lm = diff + 10; if (diff === o) lp = 1; } }
    if (lm > 12) lm -= 12; if (lm >= 11 && diff < 4) ly--;
    return { d: n - s + 1, m: lm, y: ly, leap: lp };
  }
  /* âm → dương (tháng thường, không nhuận). Tháng thiếu không có ngày 30 thì lấy ngày cuối tháng (29) */
  function l2s(d, m, y) {
    const a = m < 11 ? m11(y - 1) : m11(y), b = m < 11 ? m11(y) : m11(y + 1);
    const k = I(.5 + (a - 2415021.076998695) / 29.530588853);
    let off = m - 11; if (off < 0) off += 12;
    if (b - a > 365 && off >= leapOff(a)) off += 1;
    const st = newMoon(k + off), len = newMoon(k + off + 1) - st;
    return { date: jd2(st + Math.min(d, len) - 1), short: d > len };
  }
  const CAN = ['Canh', 'Tân', 'Nhâm', 'Quý', 'Giáp', 'Ất', 'Bính', 'Đinh', 'Mậu', 'Kỷ'], CHI = ['Thân', 'Dậu', 'Tuất', 'Hợi', 'Tý', 'Sửu', 'Dần', 'Mão', 'Thìn', 'Tỵ', 'Ngọ', 'Mùi'];
  return { s2l, l2s, canChi: y => CAN[y % 10] + ' ' + CHI[y % 12] };
})();
G.LU = LU;
const THU = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'];
const day0 = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const dmy = d => d.getDate() + '/' + (d.getMonth() + 1) + '/' + d.getFullYear();
/* ngày mất ghi đủ ngày/tháng/năm dương lịch thì đổi ra năm âm, chỉ có năm thì dùng năm đó */
function deathLunarYear(p) {
  const m = String(p.d || '').match(/(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})/);
  if (m) { const dt = new Date(+m[3], +m[2] - 1, +m[1]); if (dt.getDate() === +m[1]) return LU.s2l(dt).y; }
  return G.yr(p.d);
}
/* các lần giỗ của mỗi người, bắt đầu từ năm âm lịch y */
function gioList(fromDate, years) {
  const P = G.P, out = [], ly0 = LU.s2l(fromDate).y, from = day0(fromDate), end = new Date(from); end.setFullYear(end.getFullYear() + years);
  for (const id of Object.keys(P)) {
    const p = P[id]; if (!p.dead || !p.gio) continue;
    const [d, m] = p.gio.split('/').map(Number), dy = deathLunarYear(p);
    for (let y = ly0; y <= ly0 + years; y++) {
      const r = LU.l2s(d, m, y); if (r.date < from || r.date >= end) continue;
      out.push({ id, d, m, y, date: r.date, short: r.short, n: dy ? y - dy : 0 });
    }
  }
  return out.sort((a, b) => a.date - b.date || G.num(a.id) - G.num(b.id));
}
const gioName = n => n === 1 ? 'Giỗ đầu' : n === 2 ? 'Giỗ hết (đoạn tang)' : n > 2 ? 'Giỗ lần thứ ' + n : 'Ngày giỗ';
/* sinh nhật (dương lịch) của người còn sống có ghi đủ ngày/tháng/năm sinh */
function bdOf(p) {
  const m = String(p.b || '').match(/(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})/); if (!m) return null;
  const dt = new Date(+m[3], +m[2] - 1, +m[1]); return dt.getMonth() === +m[2] - 1 ? { d: +m[1], m: +m[2], y: +m[3] } : null;
}
const bdDate = (b, y) => { const t = new Date(y, b.m - 1, b.d); return t.getMonth() === b.m - 1 ? t : new Date(y, b.m - 1, 28); };   // 29/2 năm thường → 28/2
function snList(fromDate, years) {
  const P = G.P, out = [], from = day0(fromDate), end = new Date(from); end.setFullYear(end.getFullYear() + years);
  for (const id of Object.keys(P)) {
    const p = P[id], b = !p.dead && bdOf(p); if (!b) continue;
    for (let y = from.getFullYear(); y <= end.getFullYear(); y++) { const dt = bdDate(b, y); if (dt >= from && dt < end && y > b.y) out.push({ sn: true, id, date: dt, age: y - b.y, b }); }
  }
  return out;
}
let gw = null, gf = 'all';
function openGio() {
  const P = G.P, today = day0(new Date());
  const ids = Object.keys(P).filter(i => P[i].dead);
  const list = gioList(today, 1).concat(snList(today, 1)).sort((a, b) => a.date - b.date || (a.sn ? 1 : 0) - (b.sn ? 1 : 0));
  if (!ids.length && !list.length) { G.toast('Chưa có ai đã mất hay ghi đủ ngày sinh.'); return; }
  const miss = ids.filter(i => !P[i].gio), noBd = Object.keys(P).filter(i => !P[i].dead && G.yr(P[i].b) && !bdOf(P[i]));
  const lt = LU.s2l(today), g0 = G.doc.g0 || 1;
  const rel = id => { const p = P[id], par = p.f || p.m; return 'Đời ' + (g0 + (G.L0.gen[id] ?? 0)) + (par ? ' · con ' + [p.f, p.m].filter(Boolean).map(k => G.title(k) + ' ' + G.nm(k)).join(' và ') : p.s.length ? ' · ' + (p.g === 'f' ? 'vợ' : 'chồng') + ' ' + G.title(p.s[0]) + ' ' + G.nm(p.s[0]) : ''); };
  const item = (g, i) => {
    const left = Math.round((g.date - today) / 864e5), when = left === 0 ? 'Hôm nay' : left === 1 ? 'Ngày mai' : 'Còn ' + left + ' ngày';
    if (g.sn) { const ld = LU.s2l(g.date); return `<li class="sn${left <= 7 ? ' soon' : ''}"><div class="gd"><b>${g.date.getDate()}</b><small>th ${g.date.getMonth() + 1}</small></div>
      <div class="gi"><a data-go="${g.id}">🎂 ${esc(G.nm(g.id))}</a>
      <small>${THU[g.date.getDay()]} ${dmy(g.date)} · ngày ${ld.d} tháng ${ld.m} âm lịch</small>
      <small>${esc(rel(g.id))}</small></div>
      <div class="gr"><em>${when}</em><small>Sinh nhật ${g.age} tuổi</small>
      <a class="gc" target="_blank" rel="noopener" href="${gcalSn(g)}" title="Thêm vào Google Calendar, nhắc hằng năm">＋ Google Lịch</a></div></li>`; }
    return `<li${left <= 7 ? ' class="soon"' : ''}><div class="gd"><b>${g.date.getDate()}</b><small>th ${g.date.getMonth() + 1}</small></div>
      <div class="gi"><a data-go="${g.id}">${esc(G.title(g.id) ? G.title(g.id) + ' ' : '')}${esc(G.nm(g.id))}</a>
      <small>${THU[g.date.getDay()]} ${dmy(g.date)} · ngày ${g.d}${g.short ? ' (tháng thiếu, làm ngày 29)' : ''} tháng ${g.m} âm lịch</small>
      <small>${esc(rel(g.id))}</small></div>
      <div class="gr"><em>${when}</em><small>${gioName(g.n)}</small>
      <span class="gbt"><button class="gc" type="button" data-vk="${i}">📜 Văn khấn</button><a class="gc" target="_blank" rel="noopener" href="${gcal(g)}" title="Thêm vào Google Calendar">＋ Google Lịch</a></span></div></li>`;
  };
  const nG = list.filter(x => !x.sn).length, nS = list.length - nG;
  gw = overlay('gw', `<div class="gwin">
    <div class="ph"><h2>🕯️ Lịch giỗ, sinh nhật</h2><button class="x" type="button" data-x aria-label="Đóng">✕</button></div>
    <p class="note">Hôm nay ${THU[today.getDay()]} ${dmy(today)}, tức ngày ${lt.d} tháng ${lt.m}${lt.leap ? ' (nhuận)' : ''} năm ${LU.canChi(lt.y)}. Các ngày giỗ và sinh nhật trong 12 tháng tới:</p>
    ${nG && nS ? `<div class="seg gf" role="group" aria-label="Lọc"><button type="button" data-f="all">Tất cả (${list.length})</button><button type="button" data-f="gio">🕯️ Ngày giỗ (${nG})</button><button type="button" data-f="sn">🎂 Sinh nhật (${nS})</button></div>` : ''}
    ${list.length ? `<ul class="gl2">${list.map(item).join('')}</ul>` : '<p class="empty">Chưa ai được ghi ngày giỗ.</p>'}
    ${miss.length ? `<p class="note">Chưa ghi ngày giỗ (bấm tên để thêm): ${miss.map(i => `<a data-go="${i}">${esc(G.nm(i))}</a>`).join(', ')}</p>` : ''}
    ${noBd.length ? `<p class="note">Mới ghi năm sinh, chưa có ngày tháng nên chưa hiện sinh nhật: ${noBd.slice(0, 12).map(i => `<a data-go="${i}">${esc(G.nm(i))}</a>`).join(', ')}${noBd.length > 12 ? '…' : ''}. Ghi ngày sinh dạng 12/3/1990.</p>` : ''}
    <div class="acts"><button class="btn pri" type="button" data-ics${list.length ? '' : ' disabled'}>📅 Thêm cả lịch vào điện thoại (.ics)</button></div>
    <p class="note">File .ics mở được bằng Lịch trên iPhone, Google Lịch, Outlook, có lời nhắc trước 1 ngày. Ngày giỗ theo âm lịch nên đổi ra dương lịch mỗi năm một khác, lịch ghi sẵn cho 10 năm rồi tải lại file mới; sinh nhật tự lặp lại hằng năm.</p>
  </div>`);
  gw.list = list;
  const filt = f => { gf = f; gw.querySelectorAll('.gf button').forEach(b => b.setAttribute('aria-pressed', b.dataset.f === f)); gw.querySelectorAll('.gl2 li').forEach(li => li.hidden = f !== 'all' && (f === 'sn') !== li.classList.contains('sn')); };
  if (nG && nS) filt(gf); else gf = 'all';
  gw.addEventListener('click', e => {
    const t = e.target.closest('[data-x],[data-go],[data-ics],[data-f],[data-vk]'); if (!t) return;
    if (t.dataset.go) { closeGio(); G.setView('tree'); G.pick(t.dataset.go, true); }
    else if (t.dataset.f) filt(t.dataset.f);
    else if (t.dataset.vk) openVK(gw.list[+t.dataset.vk]);
    else if (t.dataset.ics !== undefined) ics();
    else closeGio();
  });
}
function closeGio() { if (gw) gw.remove(); gw = null; }
addEventListener('keydown', e => { if (e.key === 'Escape' && gw) closeGio(); });
const ymd = d => d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');
const gioTitle = g => gioName(g.n) + ' ' + (G.title(g.id) ? G.title(g.id) + ' ' : '') + G.nm(g.id);
function gioDesc(g) {
  const p = G.P[g.id];
  return `Ngày ${g.d} tháng ${g.m} âm lịch năm ${LU.canChi(g.y)}.` + (G.age(p) ? ' ' + G.age(p) + '.' : '') + (p.bur ? ' An táng: ' + p.bur + '.' : '') + (G.doc.name ? '\n' + G.doc.name : '');
}
function gcal(g) {
  const e = new Date(g.date); e.setDate(e.getDate() + 1);
  return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(gioTitle(g)) + '&dates=' + ymd(g.date) + '/' + ymd(e) + '&details=' + encodeURIComponent(gioDesc(g));
}
function gcalSn(g) {
  const e = new Date(g.date); e.setDate(e.getDate() + 1);
  return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent('🎂 Sinh nhật ' + G.nm(g.id)) + '&dates=' + ymd(g.date) + '/' + ymd(e) + '&recur=' + encodeURIComponent('RRULE:FREQ=YEARLY') + '&details=' + encodeURIComponent('Sinh ngày ' + g.b.d + '/' + g.b.m + '/' + g.b.y + (G.doc.name ? '\n' + G.doc.name : ''));
}
function ics() {
  window.stat?.('gia-pha/lich-gio');
  const t = s => s.replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
  // dòng dài hơn 75 byte phải gấp lại (chuẩn iCalendar)
  const fold = l => { const enc = new TextEncoder(); let out = '', cur = ''; for (const ch of l) { if (enc.encode(cur + ch).length > 73) { out += cur + '\r\n '; cur = ''; } cur += ch; } return out + cur; };
  const now = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const ev = gioList(day0(new Date()), 10).map(g => { const e = new Date(g.date); e.setDate(e.getDate() + 1);
    return ['BEGIN:VEVENT', `UID:giapha-${G.slug(G.doc.name) || 'gp'}-${g.id}-${g.y}@duongdinhphuc.github.io`, 'DTSTAMP:' + now, 'DTSTART;VALUE=DATE:' + ymd(g.date), 'DTEND;VALUE=DATE:' + ymd(e),
      'SUMMARY:' + t('🕯️ ' + gioTitle(g)), 'DESCRIPTION:' + t(gioDesc(g)), 'TRANSP:TRANSPARENT',
      'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + t('Ngày mai: ' + gioTitle(g)), 'TRIGGER:-PT15H', 'END:VALARM', 'END:VEVENT'].map(fold).join('\r\n'); });
  const sn = Object.keys(G.P).filter(id => !G.P[id].dead && bdOf(G.P[id])).map(id => {
    const b = bdOf(G.P[id]), d0 = bdDate(b, b.y), e = new Date(d0); e.setDate(e.getDate() + 1);
    return ['BEGIN:VEVENT', `UID:giapha-${G.slug(G.doc.name) || 'gp'}-${id}-sn@duongdinhphuc.github.io`, 'DTSTAMP:' + now, 'DTSTART;VALUE=DATE:' + ymd(d0), 'DTEND;VALUE=DATE:' + ymd(e), 'RRULE:FREQ=YEARLY',
      'SUMMARY:' + t('🎂 Sinh nhật ' + G.nm(id)), 'DESCRIPTION:' + t('Sinh ngày ' + b.d + '/' + b.m + '/' + b.y + (G.doc.name ? '\n' + G.doc.name : '')), 'TRANSP:TRANSPARENT',
      'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + t('Ngày mai: sinh nhật ' + G.nm(id)), 'TRIGGER:-PT15H', 'END:VALARM', 'END:VEVENT'].map(fold).join('\r\n');
  });
  ev.push(...sn);
  const body = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//duongdinhphuc.github.io//Gia pha//VI', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:' + t('Giỗ, sinh nhật · ' + (G.doc.name || 'Gia phả')), ...ev, 'END:VCALENDAR'].join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([body], { type: 'text/calendar;charset=utf-8' }));
  a.download = 'lich-gio-sinh-nhat-' + (G.slug(G.doc.name) || 'gia-pha') + '.ics'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 8000);
  G.toast(G.IOS ? 'Đã tải file lịch. Mở file trong app Tệp (Files) rồi chọn "Thêm tất cả" để đưa vào Lịch.' : 'Đã tải ' + a.download + '. Mở file để thêm vào lịch.', 6000);
}
G.HK.act.gio = openGio;

/* ================= 3. CÁCH XƯNG HÔ (theo cách gọi miền Bắc) ================= */
const XH = (function () {
  const P = () => G.P;
  const sx = (id, m, f, u) => P()[id].g === 'm' ? m : P()[id].g === 'f' ? f : (u ?? m + '/' + f);
  let unsure = false;
  /* a lớn hơn b? (cùng cha mẹ thì xét con thứ, rồi năm sinh, cuối cùng là thứ tự nhập) */
  function older(a, b) {
    const pa = P()[a], pb = P()[b], same = (pa.f && pa.f === pb.f) || (pa.m && pa.m === pb.m);
    if (same && pa.o && pb.o && pa.o !== pb.o) return pa.o < pb.o;
    const ya = G.yr(pa.b), yb = G.yr(pb.b); if (ya && yb && ya !== yb) return ya < yb;
    if (pa.o && pb.o && pa.o !== pb.o) return pa.o < pb.o;
    unsure = true; return G.num(a) < G.num(b);
  }
  /* tổ tiên của x: mã → { d số đời, ch người con trên đường về x } */
  function ups(x) {
    const m = new Map([[x, { d: 0, ch: null }]]), q = [x];
    while (q.length) { const c = q.shift(), d = m.get(c).d; for (const k of [P()[c].f, P()[c].m]) if (k && P()[k] && !m.has(k)) { m.set(k, { d: d + 1, ch: c }); q.push(k); } }
    return m;
  }
  const pathUp = (m, top) => { const o = []; let c = top; while (c) { o.unshift(c); c = m.get(c).ch; } return o; };   // [x, cha/mẹ, …, top]
  const UNC = (x, b, sen) => P()[x].g === 'f' ? sx(b, sen ? 'bác' : 'cậu', sen ? 'bác' : 'dì') : sx(b, sen ? 'bác' : 'chú', sen ? 'bác' : 'cô');
  function blood(a, b) {
    const ua = ups(a), ub = ups(b); let best = null;
    for (const [id, v] of ua) if (ub.has(id)) { const s = v.d + ub.get(id).d; if (!best || s < best.s) best = { id, s, da: v.d, db: ub.get(id).d }; }
    if (!best) return null;
    const pa = pathUp(ua, best.id), pb = pathUp(ub, best.id), da = best.da, db = best.db, g = da - db, C = best.id;
    const r = { C, da, db, g, path: pa.concat(pb.slice(0, -1).reverse()) };
    if (db === 0) {                                     // b là tổ tiên trực hệ của a
      const side = P()[pa[1]].g === 'f' ? 'ngoại' : 'nội';
      r.kind = 'anc'; r.t = da === 1 ? sx(b, 'bố', 'mẹ', 'bố/mẹ') : da === 2 ? sx(b, 'ông', 'bà') + ' ' + side : da === 3 ? 'cụ ' + side : da === 4 ? 'kỵ' : 'tổ tiên ' + da + ' đời trên';
      if (da === 3) r.sub = sx(b, 'cụ ông', 'cụ bà');
      return r;
    }
    if (da === 0) {                                     // b là con cháu trực hệ của a
      const side = db >= 2 && P()[pb[db - 1]].g === 'f' ? ' ngoại' : db >= 2 ? ' nội' : '';
      r.kind = 'desc'; r.t = db === 1 ? 'con' + sx(b, ' trai', ' gái', '') : db === 2 ? 'cháu' + side : ['', '', '', 'chắt', 'chút', 'chít'][db] || 'hậu duệ ' + db + ' đời dưới';
      return r;
    }
    const sen = older(pb[db - 1], pa[da - 1]), ho = Math.max(da, db) > 1 && Math.min(da, db) > 1 ? ' họ' : '';
    r.sen = sen;
    if (g === 0) {
      r.kind = 'sib'; r.ho = da > 1;
      r.t = (sen ? sx(b, 'anh', 'chị', 'anh/chị') : 'em' + (da > 1 ? '' : sx(b, ' trai', ' gái', ''))) + (da > 1 ? ' họ' : '');
      if (da === 1) { const pA = P()[a], pB = P()[b]; if (!(pA.f === pB.f && pA.m === pB.m)) r.sub = pA.f && pA.f === pB.f ? 'cùng cha khác mẹ' : 'cùng mẹ khác cha'; }
      return r;
    }
    if (g > 0) {                                        // b ở đời trên
      const hoU = db > 1 ? ' họ' : '';
      r.kind = 'up' + Math.min(g, 3); r.base = UNC(pa[g], b, sen); r.ho = hoU;
      r.t = g === 1 ? r.base + hoU : g === 2 ? sx(b, 'ông ', 'bà ') + r.base + hoU : 'cụ' + hoU;
      return r;
    }
    const h = -g, hoD = da > 1 ? ' họ' : '';           // b ở đời dưới
    r.kind = 'down'; r.t = (h <= 2 ? 'cháu' : h === 3 ? 'chắt' : 'chút') + hoD; r.ho = hoD;
    return r;
  }
  /* b là dâu/rể: gọi theo quan hệ của a với người s (vợ/chồng của b) */
  function inlaw(r, b, s) {
    const dr = sx(b, 'rể', 'dâu', 'dâu/rể'), o = { kind: 'in', via: s, path: r.path.concat(b) };
    if (r.kind === 'anc') o.t = r.da === 1 ? sx(b, 'bố dượng', 'mẹ kế', 'bố dượng/mẹ kế') : r.da === 2 ? sx(b, 'ông', 'bà') + r.t.slice(r.t.indexOf(' ')) : r.t;
    else if (r.kind === 'desc') o.t = (r.db === 1 ? 'con ' : r.db === 2 ? 'cháu ' : 'chắt ') + dr;
    else if (r.kind === 'sib') o.t = (r.sen ? sx(b, 'anh rể', 'chị dâu', 'anh rể/chị dâu') : 'em ' + dr) + (r.ho ? ' họ' : '');
    else if (r.kind === 'up1' || r.kind === 'up2') {
      const m = { 'bác': 'bác', 'chú': 'thím', 'cô': 'chú', 'cậu': 'mợ', 'dì': 'chú' }[r.base] || r.base;
      o.t = (r.kind === 'up2' ? sx(b, 'ông ', 'bà ', '') : '') + m + r.ho;
      if (m === 'chú' && (r.base === 'cô' || r.base === 'dì')) o.sub = 'có nơi gọi là dượng';
    }
    else if (r.kind === 'down') o.t = 'cháu ' + dr + r.ho;
    else o.t = r.t;
    return o;
  }
  function rel(a, b, depth) {
    if (a === b) return { t: 'chính mình' };
    const pa = P()[a];
    if (pa.s.includes(b)) { const ly = G.mar(a, b).st === 'ly'; return { kind: 'sp', path: [a, b], t: sx(b, 'chồng', 'vợ', 'vợ/chồng') + (ly ? ' cũ' : ''), sub: ly ? '' : sx(b, 'thường gọi "anh", xưng "em"', 'thường gọi "em", xưng "anh"', '') }; }
    const r = blood(a, b); if (r) return r;
    for (const s of P()[b].s) { const q = blood(a, s); if (q) return inlaw(q, b, s); }
    if ((depth || 0) < 1) for (const s of pa.s) {
      const q = rel(s, b, 1); if (!q || !q.t) continue;
      // em của chồng/vợ: thường gọi thay con là chú, cô
      if (q.kind === 'sib' && !q.sen) return Object.assign({}, q, { by: s, path: [a].concat(q.path || []), t: sx(b, 'chú', 'cô', 'chú/cô') + (q.ho ? ' họ' : ''), sub: 'gọi thay con, cũng có thể gọi "em"', self: 'em' });
      return Object.assign({}, q, { by: s, path: [a].concat(q.path || []) });
    }
    return null;
  }
  return { rel: (a, b) => { unsure = false; const r = rel(a, b); if (r) r.unsure = unsure; return r; } };
})();
let xw = null;
function openXH(a) {
  const P = G.P, ids = Object.keys(P); if (ids.length < 2) { G.toast('Cần ít nhất hai người trong gia phả.'); return; }
  const g0 = G.doc.g0 || 1, gen = id => G.L0.gen[id] ?? 0;
  const ord = ids.slice().sort((x, y) => gen(x) - gen(y) || G.fold(G.nm(x)).localeCompare(G.fold(G.nm(y))));
  const opts = cur => '<option value="">Chọn người…</option>' + ord.map(id => `<option value="${id}"${id === cur ? ' selected' : ''}>Đời ${g0 + gen(id)} · ${esc(G.nm(id))}${G.yr(P[id].b) ? ' (' + G.yr(P[id].b) + ')' : ''}</option>`).join('');
  xw = overlay('tw', `<div class="gwin">
    <div class="ph"><h2>👪 Cách xưng hô</h2><button class="x" type="button" data-x aria-label="Đóng">✕</button></div>
    <div class="two"><label>Người gọi<select id="xA">${opts(a)}</select></label><label>Gọi người<select id="xB">${opts('')}</select></label></div>
    <div id="xOut" class="xo"></div>
    <p class="note">Cách gọi theo miền Bắc; mỗi vùng, mỗi nhà có thể gọi khác. Ai lớn hơn được tính theo vai vế của nhánh (con anh gọi con em là em dù ít tuổi hơn), dựa vào "con thứ" và năm sinh đã nhập.</p>
  </div>`);
  const show = () => {
    const A = $('xA').value, B = $('xB').value, o = $('xOut');
    if (!A || !B) { o.innerHTML = '<p class="note">Chọn hai người để xem cách gọi nhau.</p>'; return; }
    if (A === B) { o.innerHTML = '<p class="note">Hãy chọn hai người khác nhau.</p>'; return; }
    const r1 = XH.rel(A, B), r2 = XH.rel(B, A);
    if (!r1 || !r2) { o.innerHTML = `<p class="xr">Chưa tìm thấy quan hệ họ hàng giữa <b>${esc(G.nm(A))}</b> và <b>${esc(G.nm(B))}</b> trong gia phả này.</p>`; return; }
    const line = (x, y, r, back) => `<p class="xr"><b>${esc(G.nm(x))}</b> gọi ${esc(G.nm(y))} là <em>${esc(r.t)}</em>${back && back.kind !== 'sp' ? `, xưng là <em>${esc(back.self || back.t.split(/[ /]/)[0])}</em>` : ''}${r.sub ? ` <small>(${esc(r.sub)})</small>` : ''}${r.by ? ` <small>(gọi theo ${G.P[x].g === 'f' ? 'chồng' : G.P[x].g === 'm' ? 'vợ' : 'vợ/chồng'} là ${esc(G.nm(r.by))})</small>` : ''}</p>`;
    let why = '';
    if (r1.via) why = `${esc(G.nm(B))} là ${G.P[B].g === 'f' ? 'vợ' : 'chồng'} của ${esc(G.nm(r1.via))}. `;
    if (r1.C && r1.da && r1.db && !r1.by) why += `Tổ tiên chung gần nhất là ${esc(G.title(r1.C))} ${esc(G.nm(r1.C))}: ${esc(G.nm(A))} cách ${r1.da} đời, ${esc(G.nm(B))} cách ${r1.db} đời.`;
    o.innerHTML = line(A, B, r1, r2) + line(B, A, r2, r1) + (why ? `<p class="note">${why}</p>` : '') + (r1.unsure || r2.unsure ? '<p class="note">⚠ Chưa rõ ai lớn hơn (thiếu "con thứ" hoặc năm sinh), đang tạm tính theo thứ tự nhập vào gia phả.</p>' : '')
      + (r1.path && r1.path.length > 1 ? `<div class="acts"><button class="btn pri" type="button" data-hl>🌳 Tô đường quan hệ trên cây</button></div>` : '');
    xw.hlPath = r1.path; xw.hlTxt = G.nm(A) + ' gọi ' + G.nm(B) + ' là ' + r1.t;
  };
  xw.addEventListener('change', show);
  xw.addEventListener('click', e => {
    if (e.target.closest('[data-x]')) { xw.remove(); xw = null; }
    else if (e.target.closest('[data-hl]')) { const p = xw.hlPath, t = xw.hlTxt; xw.remove(); xw = null; G.setHL(p, t); }
  });
  show();
}
addEventListener('keydown', e => { if (e.key === 'Escape' && xw) { xw.remove(); xw = null; } });
G.XH = XH;
G.HK.act.xh = () => openXH(G.sel);
G.HK.panel.push(() => G.doc.ro ? '<div class="add one"><button class="btn" type="button" data-xh>👪 Xưng hô với người khác</button></div>' : '<div class="add two"><button class="btn" type="button" data-bulk>📋 Thêm nhanh nhiều con</button><button class="btn" type="button" data-xh>👪 Xưng hô với người khác</button></div>');
G.HK.click.push(t => { if (t.dataset.xh !== undefined) openXH(G.sel); });


/* ================= 6. THỐNG KÊ ================= */
function openStats() {
  const P = G.P, ids = Object.keys(P), g0 = G.doc.g0 || 1, now = new Date().getFullYear();
  if (!ids.length) { G.toast('Gia phả chưa có ai.'); return; }
  const cnt = f => ids.filter(f).length, link = id => `<a data-go="${id}">${esc(G.nm(id))}</a>`;
  const gen = {}; ids.forEach(id => { const g = G.L0.gen[id] ?? 0; gen[g] = (gen[g] || 0) + 1; });
  const gs = Object.keys(gen).map(Number).sort((a, b) => a - b), gmax = Math.max(...Object.values(gen));
  const ages = ids.filter(id => P[id].dead && G.yr(P[id].b) && G.yr(P[id].d) >= G.yr(P[id].b)).map(id => ({ id, a: G.yr(P[id].d) - G.yr(P[id].b) + 1 })).sort((a, b) => b.a - a.a);
  const avg = ages.length ? Math.round(ages.reduce((s, x) => s + x.a, 0) / ages.length) : 0;
  const alive = ids.filter(id => !P[id].dead && G.yr(P[id].b)).sort((a, b) => G.yr(P[a].b) - G.yr(P[b].b));
  const kids = G.L0.kids, most = ids.filter(id => (kids[id] || []).length).sort((a, b) => kids[b].length - kids[a].length);
  const pairs = new Set(); ids.forEach(id => P[id].s.forEach(s => pairs.add(G.mk(id, s))));
  const chi = {}; if (G.chiList().length) ids.forEach(id => { const c = G.chiOf(id); const k = c ? c.n : 'Chưa thuộc chi nào'; chi[k] = (chi[k] || 0) + 1; });
  const miss = [['Chưa đặt tên', id => !P[id].n.trim()], ['Chưa có năm sinh', id => !G.yr(P[id].b)], ['Chưa rõ giới tính', id => !P[id].g], ['Đã mất nhưng chưa ghi ngày giỗ', id => P[id].dead && !P[id].gio], ['Chưa có ảnh', id => !P[id].ph]]
    .map(([t, f]) => [t, ids.filter(f)]).filter(x => x[1].length);
  const box = (n, t) => `<div class="sb"><b>${n}</b><small>${t}</small></div>`;
  const sw = overlay('tw', `<div class="gwin">
    <div class="ph"><h2>📊 Thống kê gia phả</h2><button class="x" type="button" data-x aria-label="Đóng">✕</button></div>
    <div class="sg">${box(ids.length, 'người')}${box(gs.length, 'đời')}${box(cnt(id => P[id].g === 'm'), 'nam')}${box(cnt(id => P[id].g === 'f'), 'nữ')}${box(cnt(id => !P[id].dead), 'còn sống')}${box(cnt(id => P[id].dead), 'đã mất')}${box(pairs.size, 'cặp vợ chồng')}${box(cnt(id => P[id].ph), 'người có ảnh')}</div>
    <h3>Số người mỗi đời</h3>
    <div class="sbar">${gs.map(g => `<div><span>Đời ${g0 + g}</span><i style="width:${Math.max(3, gen[g] / gmax * 100)}%"></i><b>${gen[g]}</b></div>`).join('')}</div>
    ${Object.keys(chi).length ? `<h3>Theo chi, ngành</h3><div class="sbar">${Object.entries(chi).sort((a, b) => b[1] - a[1]).map(([c, n]) => `<div><span>${esc(c)}</span><i style="width:${Math.max(3, n / ids.length * 100)}%"></i><b>${n}</b></div>`).join('')}</div>` : ''}
    <h3>Tuổi thọ</h3>
    <ul class="sl">
      ${ages.length ? `<li>Tuổi thọ trung bình của ${ages.length} người đã mất (có đủ năm sinh, năm mất): <b>${avg} tuổi</b></li>
      <li>Thọ nhất: ${link(ages[0].id)}, ${ages[0].a} tuổi</li>` : '<li>Chưa đủ năm sinh, năm mất để tính tuổi thọ.</li>'}
      ${alive.length ? `<li>Lớn tuổi nhất còn sống: ${link(alive[0])}, ${now - G.yr(P[alive[0]].b) + 1} tuổi</li><li>Nhỏ tuổi nhất: ${link(alive[alive.length - 1])}, sinh ${G.yr(P[alive[alive.length - 1]].b)}</li>` : ''}
      ${most.length ? `<li>Đông con nhất: ${link(most[0])}, ${kids[most[0]].length} người con</li>` : ''}
      ${cnt(id => P[id].ad) ? `<li>Con nuôi: ${cnt(id => P[id].ad)} người</li>` : ''}
    </ul>
    ${miss.length ? `<h3>Còn thiếu thông tin</h3><ul class="sl">${miss.map(([t, l]) => `<li>${t}: <b>${l.length}</b> người <small>(${l.slice(0, 8).map(link).join(', ')}${l.length > 8 ? '…' : ''})</small></li>`).join('')}</ul>` : '<p class="note">Thông tin đã khá đầy đủ. 👍</p>'}
    <p class="note">Tuổi tính theo tuổi ta (năm sau trừ năm trước, cộng 1).</p>
  </div>`);
  sw.addEventListener('click', e => {
    const t = e.target.closest('[data-x],[data-go]'); if (!t) return;
    sw.remove(); if (t.dataset.go) { G.setView('tree'); G.pick(t.dataset.go, true); }
  });
}
addEventListener('keydown', e => { if (e.key === 'Escape') { const o = document.querySelector('.ov.tw'); o && o.remove(); } });
G.HK.act.stats = openStats;

/* ================= 7. NHẬP NHANH NHIỀU CON ================= */
/* mỗi dòng một người: "Trần Văn An 1950", "Trần Thị Bình (1952-2010)", "- Trần Văn Cường, nữ"… */
function parseLine(l, defG) {
  let t = l.replace(/^\s*(?:[-*•+]|\d{1,2}[.)])\s*/, '').trim(); if (!t) return null;
  const o = { n: '', g: defG, b: '', d: '', dead: false };
  const y = t.match(/[(\[,\s-]*(\d{4})\s*(?:[-–—]\s*(\d{4}|\?))?\s*[)\]]?\s*$/);
  if (y && y.index > 0) { o.b = y[1]; if (y[2]) { o.dead = true; if (y[2] !== '?') o.d = y[2]; } t = t.slice(0, y.index).trim(); }
  const gm = t.match(/[,(\s]+(nam|nữ|trai|gái)\)?\s*$/i);
  if (gm) { o.g = /nữ|gái/i.test(gm[1]) ? 'f' : 'm'; t = t.slice(0, gm.index).trim(); }
  else if (/\s(thị|thi)\s/i.test(' ' + t + ' ')) o.g = 'f';
  if (/^(cố|mất)\s/i.test(t)) { o.dead = true; t = t.replace(/^(cố|mất)\s+/i, ''); }
  o.n = t.replace(/[,;]+$/, '').slice(0, G.LIM.n);
  return o.n ? o : null;
}
function openBulk() {
  const sel = G.sel, P = G.P, p = P[sel]; if (!p) return;
  const sps = p.s;
  const bw = overlay('tw', `<div class="gwin">
    <div class="ph"><h2>📋 Thêm nhanh các con của ${esc(G.nm(sel))}</h2><button class="x" type="button" data-x aria-label="Đóng">✕</button></div>
    <p class="note">Mỗi dòng một người, theo thứ tự từ con cả đến con út. Có thể ghi năm sinh, năm mất và giới tính ở cuối dòng. Tên có chữ "Thị" được hiểu là con gái.</p>
    <textarea id="bkT" rows="8" placeholder="Trần Văn An 1950&#10;Trần Thị Bình 1952-2010&#10;Trần Minh Châu, nữ, 1955&#10;Trần Văn Dũng"></textarea>
    <div class="two">${sps.length ? `<label>${p.g === 'f' ? 'Cha' : 'Mẹ'} của các con<select id="bkS">${sps.map((k, i) => `<option value="${k}"${i === sps.length - 1 ? ' selected' : ''}>${esc(G.nm(k))}</option>`).join('')}<option value="">Chưa rõ</option></select></label>` : ''}
    <label>Không ghi giới tính thì là<select id="bkG"><option value="m">Con trai</option><option value="f">Con gái</option><option value="">Chưa rõ</option></select></label></div>
    <div id="bkP" class="bkp"></div>
    <div class="acts"><button class="btn" type="button" data-x>Huỷ</button><button class="btn pri" type="button" id="bkOk" disabled>Thêm</button></div>
  </div>`);
  const rows = () => $('bkT').value.split(/\r?\n/).map(l => parseLine(l, $('bkG').value)).filter(Boolean).slice(0, 40);
  const prev = () => {
    const r = rows(); $('bkOk').disabled = !r.length; $('bkOk').textContent = r.length ? `Thêm ${r.length} người con` : 'Thêm';
    $('bkP').innerHTML = r.length ? `<table><tr><th>#</th><th>Họ tên</th><th>Giới tính</th><th>Năm</th></tr>${r.map((o, i) => `<tr><td>${(G.L0.kids[sel] || []).length + i + 1}</td><td>${esc(o.n)}</td><td>${o.g === 'm' ? 'Nam' : o.g === 'f' ? 'Nữ' : '?'}</td><td>${o.dead ? (o.b || o.d ? (o.b || '?') + ' – ' + (o.d || '?') : 'Đã mất') : esc(o.b)}</td></tr>`).join('')}</table>` : '';
  };
  bw.addEventListener('input', prev); bw.addEventListener('change', prev);
  bw.addEventListener('click', e => {
    if (e.target.closest('[data-x]')) { bw.remove(); return; }
    if (e.target.id !== 'bkOk') return;
    const r = rows(); if (!r.length) return;
    G.snap();
    const other = $('bkS') ? $('bkS').value : '', asMom = p.g === 'f', base = (G.L0.kids[sel] || []).length, doc = G.doc;
    let first = null; const added = [];
    r.forEach((o, i) => {
      const id = 'p' + (doc.next++), q = G.person({ n: o.n, g: o.g, b: o.b, d: o.d, dead: o.dead, o: base + i + 1 });
      q[asMom ? 'm' : 'f'] = sel; if (other) q[asMom ? 'f' : 'm'] = other;
      P[id] = q; first = first || id; added.push(id);
    });
    bw.remove(); G.commit(true); G.focusOn(first); G.showIds([sel, ...added]);   // focusOn mở nhánh nếu đang thu gọn
    G.toast(`Đã thêm ${r.length} người con. Bấm ↶ nếu muốn hoàn tác.`);
  });
  $('bkT').focus(); prev();
}
G.HK.click.push(t => { if (t.dataset.bulk !== undefined) openBulk(); });

/* ================= 8. GỘP HAI FILE ================= */
/* Ghép người trong file gộp với người đang có: cùng mã và cùng tên, rồi cùng tên + năm sinh (+ cha mẹ).
   Ai không ghép được là người mới. Ô trống bên này được điền từ bên kia; khác nhau thì để người dùng chọn. */
const FLD = { n: 'Họ tên', a: 'Tên thường gọi', g: 'Giới tính', o: 'Con thứ', b: 'Sinh', dead: 'Đã mất', d: 'Mất', gio: 'Ngày giỗ', h: 'Tên húy', tu: 'Tên tự', hieu: 'Thụy hiệu', bur: 'Nơi an táng', chi: 'Chi, ngành', x: 'Ghi chú', ph: 'Ảnh', f: 'Cha', m: 'Mẹ', ad: 'Con nuôi' };
function mergePlan(B) {
  const A = G.P, BP = B.people, key = p => G.fold(p.n).replace(/\s+/g, ' ').trim(), map = {}, used = new Set();
  for (const b of Object.keys(BP)) if (A[b] && key(A[b]) && key(A[b]) === key(BP[b])) { map[b] = b; used.add(b); }
  for (let pass = 0; pass < 3; pass++) for (const b of Object.keys(BP)) {
    if (map[b]) continue; const q = BP[b], k = key(q); if (!k) continue;
    let c = Object.keys(A).filter(a => !used.has(a) && key(A[a]) === k && (!G.yr(A[a].b) || !G.yr(q.b) || G.yr(A[a].b) === G.yr(q.b)));
    if (c.length > 1) c = c.filter(a => ['f', 'm'].every(r => !q[r] || !map[q[r]] || !A[a][r] || A[a][r] === map[q[r]]));
    if (c.length === 1) { map[b] = c[0]; used.add(c[0]); }
  }
  let next = G.doc.next; const added = [];
  for (const b of Object.keys(BP).sort((x, y) => G.num(x) - G.num(y))) if (!map[b]) { map[b] = 'p' + next++; added.push(b); }
  const R = v => v ? map[v] : '', empty = v => v === '' || v === 0 || v === false || v == null;
  const fill = [], conf = [];
  for (const b of Object.keys(BP)) {
    const a = map[b]; if (added.includes(b)) continue;
    const pa = A[a], pb = BP[b];
    for (const f of Object.keys(FLD)) {
      const va = pa[f], vb = f === 'f' || f === 'm' ? R(pb[f]) : pb[f];
      if (empty(vb) || va === vb) continue;
      if (f === 'ph' && va && G.PHB[va] && G.PHB[vb] && G.PHB[va].blob.size === G.PHB[vb].blob.size) continue;
      if (empty(va)) fill.push({ a, f, v: vb }); else conf.push({ a, f, va, vb });
    }
  }
  return { map, added, fill, conf, next };
}
function applyMerge(B, plan, pickB) {
  const A = G.P, doc = G.doc, BP = B.people, map = plan.map, R = v => v ? map[v] : '';
  G.snap();
  for (const b of plan.added) {
    const q = JSON.parse(JSON.stringify(BP[b])); q.f = R(q.f); q.m = R(q.m); q.s = q.s.map(R).filter(Boolean); A[map[b]] = G.person(q);
  }
  for (const x of plan.fill) A[x.a][x.f] = x.v;
  plan.conf.forEach((c, i) => { if (pickB[i]) A[c.a][c.f] = c.vb; });
  // vợ chồng: hợp cả hai bên
  for (const b of Object.keys(BP)) { const a = map[b]; for (const s of BP[b].s) { const t = map[s]; if (!A[a].s.includes(t)) A[a].s.push(t); if (!A[t].s.includes(a)) A[t].s.push(a); } }
  for (const [k, v] of Object.entries(B.mar || {})) { const [x, y] = k.split('|'), nk = G.mk(map[x], map[y]); if (!doc.mar[nk]) doc.mar[nk] = Object.assign({}, v); }
  if (!doc.name && B.name) doc.name = B.name;
  if (!doc.note && B.note) doc.note = B.note;
  doc.next = Math.max(doc.next, plan.next);
  // làm sạch lại (giới hạn số vợ chồng, cắt vòng lặp…) rồi thay vào chỗ cũ
  const c = G.clean(doc, { refs: true });
  for (const k of Object.keys(A)) delete A[k];
  Object.assign(A, c.people); doc.mar = c.mar; doc.next = c.next;
  G.commit();
}
function showVal(f, v, src) {
  if (f === 'g') return v === 'm' ? 'Nam' : v === 'f' ? 'Nữ' : '?';
  if (f === 'dead' || f === 'ad') return v ? 'Có' : 'Không';
  if (f === 'f' || f === 'm') return esc(src[v] ? src[v].n || 'Chưa đặt tên' : '?');
  if (f === 'ph') return G.phUrl(v) ? `<img src="${G.phUrl(v)}" alt="" class="mph">` : '';
  if (f === 'gio') return esc(v.replace('/', ' tháng ')) + ' âm lịch';
  const t = String(v); return esc(t.length > 140 ? t.slice(0, 140) + '…' : t);
}
async function openMerge(f) {
  if (!f) return;
  if (!Object.keys(G.P).length) { G.toast('Gia phả đang trống, hãy dùng "Mở file" thay vì gộp.'); return; }
  const got = await G.readGP(f); if (!got) return;
  const B = got.d;
  if (B.ro) { alert('File này là bản chỉ xem nên không gộp được. Hãy xin người gửi bản đầy đủ.'); return; }
  for (const p of Object.values(B.people)) if (p.ph && got.photos[p.ph]) G.savePhoto(p.ph, got.photos[p.ph]);
  const plan = mergePlan(B), A = G.P;
  const nB = Object.keys(B.people).length, upd = new Set([...plan.fill, ...plan.conf].map(x => x.a)).size;
  if (!plan.added.length && !plan.fill.length && !plan.conf.length) {
    // vẫn có thể khác ở vợ chồng, thứ bậc hôn nhân
    applyMerge(B, plan, []); G.toast('Hai file gần như giống nhau, không có gì mới để gộp.'); return;
  }
  const mw = overlay('tw', `<div class="gwin">
    <div class="ph"><h2>🔀 Gộp file "${esc(B.name || f.name)}"</h2><button class="x" type="button" data-x aria-label="Đóng">✕</button></div>
    <div class="sg">${'<div class="sb"><b>' + nB + '</b><small>người trong file gộp</small></div>'}<div class="sb"><b>${plan.added.length}</b><small>người mới sẽ thêm</small></div><div class="sb"><b>${upd}</b><small>người được bổ sung thông tin</small></div><div class="sb"><b>${plan.conf.length}</b><small>chỗ khác nhau cần chọn</small></div></div>
    ${plan.added.length ? `<p class="note">Người mới: ${plan.added.slice(0, 40).map(b => esc(B.people[b].n || 'Chưa đặt tên')).join(', ')}${plan.added.length > 40 ? '…' : ''}</p>` : ''}
    ${plan.conf.length ? `<h3>Thông tin khác nhau</h3>
      <div class="acts"><button class="btn" type="button" data-all="a">Giữ hết bản đang mở</button><button class="btn" type="button" data-all="b">Lấy hết từ file gộp</button></div>
      <div class="mc">${plan.conf.map((c, i) => `<div class="mr2"><b>${esc(G.nm(c.a))} · ${FLD[c.f]}</b>
        <label class="chk"><input type="radio" name="c${i}" value="a" checked><span>${showVal(c.f, c.va, A)} <small>(đang mở)</small></span></label>
        <label class="chk"><input type="radio" name="c${i}" value="b"><span>${showVal(c.f, c.vb, Object.assign({}, A, ...plan.added.map(b => ({ [plan.map[b]]: B.people[b] }))))} <small>(file gộp)</small></span></label></div>`).join('')}</div>` : ''}
    <p class="note">Người trùng tên và năm sinh được coi là một người. Ô đang trống sẽ tự điền từ file gộp. Gộp xong vẫn bấm ↶ để hoàn tác được.</p>
    <div class="acts"><button class="btn" type="button" data-x>Huỷ</button><button class="btn pri" type="button" data-go2>Gộp vào gia phả</button></div>
  </div>`);
  mw.addEventListener('click', e => {
    const t = e.target.closest('[data-x],[data-all],[data-go2]'); if (!t) return;
    if (t.dataset.all) { mw.querySelectorAll(`input[type=radio][value="${t.dataset.all}"]`).forEach(r => r.checked = true); return; }
    if (t.dataset.go2 !== undefined) {
      const pick = plan.conf.map((c, i) => mw.querySelector(`input[name="c${i}"]:checked`).value === 'b');
      G.histAdd('merge', true).then(() => applyMerge(B, plan, pick));
      G.toast(`Đã gộp: thêm ${plan.added.length} người, bổ sung ${upd} người.`, 4500);
    }
    mw.remove();
  });
}
{
  const inp = document.createElement('input'); inp.type = 'file'; inp.hidden = true; document.body.appendChild(inp);
  inp.onchange = e => { openMerge(e.target.files[0]); e.target.value = ''; };
  G.HK.act.merge = () => inp.click();
}

/* ================= 10. LỊCH SỬ PHIÊN BẢN ================= */
const WHY = { auto: 'Tự lưu khi đang sửa', swap: 'Trước khi mở gia phả khác', export: 'Lúc xuất file', merge: 'Trước khi gộp file', restore: 'Trước khi khôi phục bản cũ' };
function ago(t) {
  const m = Math.round((Date.now() - t) / 60e3);
  return m < 1 ? 'vừa xong' : m < 60 ? m + ' phút trước' : m < 1440 ? Math.round(m / 60) + ' giờ trước' : Math.round(m / 1440) + ' ngày trước';
}
async function openHist() {
  const list = await G.histList();
  if (!list) { G.toast('Trình duyệt này không lưu được lịch sử (đang ở chế độ ẩn danh?).', 5000); return; }
  const hw = overlay('tw', `<div class="gwin">
    <div class="ph"><h2>🕘 Lịch sử phiên bản</h2><button class="x" type="button" data-x aria-label="Đóng">✕</button></div>
    <p class="note">Trang tự chụp lại gia phả khi bạn đang sửa (khoảng 10 phút một lần), lúc xuất file và trước khi mở, gộp hay khôi phục gia phả khác. Lịch sử chỉ nằm trên trình duyệt của máy này, giữ ${40} bản gần nhất.</p>
    ${list.length ? `<ul class="hl">${list.map(h => `<li${h.same ? ' class="cur"' : ''}><div><b>${new Date(h.t).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' })}</b> <small>${ago(h.t)}</small>
      <small>${esc(WHY[h.why] || h.why)} · ${esc(h.name || 'Chưa đặt tên')} · ${h.n} người</small></div>
      ${h.same ? '<em>Giống bản đang mở</em>' : `<button class="btn" type="button" data-k="${h.k}">Khôi phục</button>`}</li>`).join('')}</ul>
      <div class="acts"><button class="btn" type="button" data-clear>Xoá lịch sử trên máy này</button></div>` : '<p class="empty">Chưa có bản chụp nào. Sửa gia phả một lúc rồi quay lại đây.</p>'}
  </div>`);
  hw.addEventListener('click', async e => {
    const t = e.target.closest('[data-x],[data-k],[data-clear]'); if (!t) return;
    if (t.dataset.k) {
      const h = list.find(x => String(x.k) === t.dataset.k);
      if (!confirm(`Khôi phục gia phả về lúc ${new Date(h.t).toLocaleString('vi-VN')}?\n\nBản đang mở được chụp lại trước, nên vẫn quay lại được.`)) return;
      hw.remove();
      if (await G.histRestore(h.k)) G.toast('Đã khôi phục. Nhớ xuất file nếu muốn giữ bản này.', 5000);
      return;
    }
    if (t.dataset.clear !== undefined) { if (!confirm('Xoá hết lịch sử phiên bản trên máy này? Gia phả đang mở không bị ảnh hưởng.')) return; await G.histClear(); G.toast('Đã xoá lịch sử.'); }
    hw.remove();
  });
}
G.HK.act.hist = openHist;
/* ================= 9. KIỂM TRA DỮ LIỆU ================= */
/* lv 1: chắc chắn có chỗ sai; lv 2: nên xem lại */
function checks() {
  const P = G.P, ids = Object.keys(P), out = [], yr = G.yr, now = new Date().getFullYear();
  const L = id => `<a data-go="${id}">${esc((G.title(id) ? G.title(id) + ' ' : '') + G.nm(id))}</a>`;
  const add = (lv, id, t) => out.push({ lv, id, t });
  for (const id of ids) {
    const p = P[id], b = yr(p.b), d = yr(p.d);
    if (!p.n.trim()) add(2, id, 'Chưa đặt tên');
    if (p.b.trim() && !b) add(2, id, `Năm sinh “${esc(p.b)}” chưa có đủ 4 chữ số năm nên trang không tính được tuổi, đời`);
    if (p.dead && p.d.trim() && !d) add(2, id, `Năm mất “${esc(p.d)}” chưa có đủ 4 chữ số năm`);
    if (b > now) add(1, id, `Năm sinh ${b} ở tương lai`);
    if (p.dead && d > now) add(1, id, `Năm mất ${d} ở tương lai`);
    if (p.dead && b && d && d < b) add(1, id, `Năm mất (${d}) trước năm sinh (${b})`);
    else if (p.dead && b && d && d - b + 1 > 115) add(2, id, `Thọ ${d - b + 1} tuổi, kiểm tra lại năm sinh, năm mất`);
    if (!p.dead && b && b <= now && now - b + 1 > 105) add(2, id, `Đã ${now - b + 1} tuổi mà chưa đánh dấu đã mất`);
    for (const [k, g, t] of [['f', 'm', 'Cha'], ['m', 'f', 'Mẹ']]) {
      const pid = p[k], q = pid && P[pid]; if (!q) continue;
      if (q.g && q.g !== g) add(1, id, `${t} là ${L(pid)} nhưng người này đang ghi giới tính ${q.g === 'm' ? 'nam' : 'nữ'}`);
      const qb = yr(q.b), qd = q.dead ? yr(q.d) : 0;
      if (b && qb) {
        const a = b - qb;
        if (a <= 0) add(1, id, `Sinh năm ${b}, ${a < 0 ? 'trước cả' : 'cùng năm với'} ${t.toLowerCase()} ${L(pid)} (sinh ${qb})`);
        else if (a < 13) add(1, id, `${t} ${L(pid)} mới ${a} tuổi khi sinh người này`);
        else if (a < 15 && !p.ad) add(2, id, `${t} ${L(pid)} mới ${a} tuổi khi sinh người này`);
        else if (a > (g === 'm' ? 75 : 52) && !p.ad) add(2, id, `${t} ${L(pid)} đã ${a} tuổi khi sinh người này`);
      }
      if (b && qd && !p.ad && (g === 'f' ? qd < b : qd < b - 1)) add(1, id, `Sinh năm ${b}, sau khi ${t.toLowerCase()} ${L(pid)} mất (${qd})`);
    }
    for (const s of p.s) {
      if (G.mk(id, s) !== id + '|' + s) continue;          // mỗi cặp xét một lần
      const q = P[s], sb = yr(q.b);
      if (p.g && q.g && p.g === q.g) add(2, id, `Vợ chồng với ${L(s)} nhưng hai người cùng ghi giới tính ${p.g === 'm' ? 'nam' : 'nữ'}`);
      if (b && sb && Math.abs(b - sb) > 35) add(2, id, `Chênh ${Math.abs(b - sb)} tuổi với vợ/chồng ${L(s)}`);
    }
    if (ids.length > 1 && !p.f && !p.m && !p.s.length && !(G.L0.kids[id] || []).length) add(2, id, 'Chưa nối với ai trong gia phả (không có cha mẹ, vợ chồng, con)');
  }
  // có thể nhập trùng: cùng tên và cùng năm sinh, hoặc cùng tên, cùng cha mẹ
  const grp = {};
  for (const id of ids) { const p = P[id], n = G.fold(p.n.trim()).replace(/\s+/g, ' '); if (!n) continue; (grp[n] = grp[n] || []).push(id); }
  for (const g of Object.values(grp)) for (let i = 0; i < g.length; i++) for (let j = i + 1; j < g.length; j++) {
    const a = P[g[i]], c = P[g[j]], ya = yr(a.b), yc = yr(c.b);
    if ((ya && ya === yc) || (!ya || !yc) && ((a.f && a.f === c.f) || (a.m && a.m === c.m))) add(2, g[i], `Trùng tên${ya && ya === yc ? ' và năm sinh' : ', cùng cha mẹ'} với ${L(g[j])}, có thể đã nhập hai lần (gộp bằng cách xoá một người rồi nối lại)`);
  }
  // hai con cùng ghi "con thứ n"
  const sib = {};
  for (const id of ids) { const p = P[id]; if (!p.o || (!p.f && !p.m)) continue; const k = (p.f || '') + '|' + (p.m || '') + '|' + p.o; (sib[k] = sib[k] || []).push(id); }
  for (const g of Object.values(sib)) if (g.length > 1) add(2, g[0], `Cùng ghi là con thứ ${P[g[0]].o} với ${g.slice(1).map(L).join(', ')}`);
  return out;
}
function openCheck() {
  if (!Object.keys(G.P).length) { G.toast('Gia phả chưa có ai.'); return; }
  const out = checks(), e1 = out.filter(x => x.lv === 1), e2 = out.filter(x => x.lv === 2);
  const L = id => `<a data-go="${id}">${esc(G.nm(id))}</a>`;
  const list = a => `<ul class="ck">${a.map(x => `<li class="l${x.lv}"><b>${L(x.id)}</b><span>${x.t}</span></li>`).join('')}</ul>`;
  const w = overlay('tw', `<div class="gwin">
    <div class="ph"><h2>🩺 Kiểm tra dữ liệu</h2><button class="x" type="button" data-x aria-label="Đóng">✕</button></div>
    <p class="cks">${out.length ? `Tìm thấy <b>${e1.length}</b> chỗ chắc chắn sai và <b>${e2.length}</b> chỗ nên xem lại. Bấm vào tên để mở người đó và sửa.` : 'Không thấy chỗ nào vô lý. 👍'}</p>
    ${e1.length ? `<h3>Chắc chắn có chỗ sai</h3>${list(e1)}` : ''}
    ${e2.length ? `<h3>Nên xem lại</h3>${list(e2)}` : ''}
    <p class="note">Trang chỉ so năm sinh, năm mất, giới tính và quan hệ với nhau. Nếu bạn chắc thông tin đúng (ví dụ con nuôi, người sống rất thọ) thì cứ để nguyên.</p>
  </div>`);
  w.addEventListener('click', e => {
    const t = e.target.closest('[data-x],[data-go]'); if (!t) return;
    w.remove(); if (t.dataset.go) { G.setView('tree'); G.pick(t.dataset.go, true); }
  });
}
G.HK.act.check = openCheck;

/* ================= 10. XUẤT ẢNH PNG ================= */
const INK = '#3a2a1e', MUT = '#7d6a58', CREAM = '#fffaf2', SEALC = '#b3261e';
const GC = { m: '#26386b', f: '#c2477a', '': '#9c8f80' };
function mix(hex, k) {                                 // trộn màu với nền kem, k = tỉ lệ màu
  const a = parseInt(hex.slice(1), 16), b = parseInt(CREAM.slice(1), 16), ch = s => Math.round(((a >> s) & 255) * k + ((b >> s) & 255) * (1 - k));
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
}
function rr(c, x, y, w, h, r) { c.beginPath(); if (c.roundRect) c.roundRect(x, y, w, h, r); else c.rect(x, y, w, h); }
function wrapTxt(c, t, w, max) {
  const ws = t.split(/\s+/), out = []; let cur = '';
  for (const x of ws) { const n = cur ? cur + ' ' + x : x; if (c.measureText(n).width <= w || !cur) cur = n; else { out.push(cur); cur = x; } }
  if (cur) out.push(cur);
  if (out.length > max) { out.length = max; let l = out[max - 1] + '…'; while (c.measureText(l).width > w && l.length > 2) l = l.slice(0, -2) + '…'; out[max - 1] = l; }
  return out;
}
function seal(c, x, y, z, F) {
  c.save(); c.translate(x + z / 2, y + z / 2); c.rotate(-5 * Math.PI / 180);
  c.fillStyle = SEALC; c.fillRect(-z / 2, -z / 2, z, z);
  c.strokeStyle = 'rgba(255,250,242,.55)'; c.lineWidth = 1; c.strokeRect(-z / 2 + 2, -z / 2 + 2, z - 4, z - 4);
  c.fillStyle = CREAM; c.font = `700 ${z * .53}px ${F}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Cố', 0, z * .04);
  c.restore();
}
function drawCard(c, n, L, o, img, F) {
  const p = G.P[n.id], d = L.dim, x = n.x, y = n.y, w = d.cw, h = d.ch, gc = GC[p.g || ''];
  rr(c, x, y, w, h, 8); c.fillStyle = p.g ? mix(gc, .07) : CREAM; c.fill();
  c.save(); c.clip();
  c.fillStyle = gc;
  if (n.sp) for (let i = 0; i < w; i += 9) c.fillRect(x + i, y, 5, 4); else c.fillRect(x, y, w, 4);
  const ch = G.chiOn && G.chiOf(n.id), ci = ch ? G.chiList().indexOf(ch.n) : -1;
  if (ci >= 0) { c.fillStyle = G.CHIC[ci % G.CHIC.length]; c.fillRect(x, y, 6, h); }
  c.restore();
  rr(c, x + .5, y + .5, w - 1, h - 1, 8); c.strokeStyle = 'rgba(90,60,30,.22)'; c.lineWidth = 1; c.stroke();
  c.textAlign = 'center'; c.textBaseline = 'alphabetic';
  c.font = `700 15px ${F}`;
  const nameL = wrapTxt(c, G.nm(n.id), w - 14, 2);
  let yt = G.years(p); if (!p.dead && o.hideB) yt = '';
  const sub = p.dead ? (yt || 'Đã mất') : yt || p.a || '', ag = G.age(p);
  const hh = nameL.length * 19 + (sub ? 18 : 0) + (ag ? 16 : 0);
  let cy = o.photo ? y + 12 : y + 2 + (h - hh) / 2;
  const cx = x + w / 2;
  if (o.photo) {
    const px = cx - 58, pw2 = 116, ph2 = 145;
    c.save(); rr(c, px, cy, pw2, ph2, 4); c.fillStyle = p.g ? mix(gc, .22) : '#e9e0d2'; c.fill(); c.clip();
    if (img) { const r = Math.max(pw2 / img.naturalWidth, ph2 / img.naturalHeight), iw = img.naturalWidth * r, ih = img.naturalHeight * r; c.drawImage(img, px + (pw2 - iw) / 2, cy + (ph2 - ih) / 2, iw, ih); }
    else { c.fillStyle = '#fff'; c.font = `600 44px ${F}`; c.textBaseline = 'middle'; c.fillText(G.initial(n.id), cx, cy + ph2 / 2); c.textBaseline = 'alphabetic'; }
    c.restore();
    if (p.dead) { c.strokeStyle = '#9a7436'; c.lineWidth = 1.3; c.strokeRect(px + .65, cy + .65, pw2 - 1.3, ph2 - 1.3); c.strokeRect(px + 3.35, cy + 3.35, pw2 - 6.7, ph2 - 6.7); }
    cy += ph2 + 5;
  }
  c.fillStyle = INK; c.font = `700 15px ${F}`;
  nameL.forEach(l => { cy += 19; c.fillText(l, cx, cy - 4); });
  if (sub) {
    cy += 18; c.font = '12px ' + (o.body || 'sans-serif');
    if (p.dead) { const tw = c.measureText(sub).width, t0 = cx - (tw + 21) / 2; seal(c, t0, cy - 15, 16, F); c.textAlign = 'left'; c.fillStyle = INK; c.fillText(sub, t0 + 21, cy - 3); c.textAlign = 'center'; }
    else { c.fillStyle = INK; c.fillText(sub, cx, cy - 3); }
  }
  if (ag) { cy += 16; c.font = '700 11.5px ' + (o.body || 'sans-serif'); c.fillStyle = SEALC; c.fillText(ag, cx, cy - 3); }
  const tag = n.sp && G.marTag(n.id, n.of);
  if (tag) {
    c.font = '700 10.5px ' + (o.body || 'sans-serif'); const tw = c.measureText(tag).width + 14;
    rr(c, x + 8, y - 9, tw, 17, 9); c.fillStyle = CREAM; c.fill(); c.strokeStyle = 'rgba(90,60,30,.25)'; c.stroke();
    c.fillStyle = MUT; c.textAlign = 'left'; c.fillText(tag, x + 15, y + 3); c.textAlign = 'center';
  }
}
async function treeCanvas(o) {
  const L = prLayout(o), doc = G.doc, g0 = doc.g0 || 1;
  const F = getComputedStyle(document.documentElement).getPropertyValue('--serif').trim() || 'Georgia,serif';
  o.body = getComputedStyle(document.body).fontFamily;
  await document.fonts.ready.catch(() => {});
  const scopeTxt = o.scope === 'down' ? 'Con cháu của ' + G.nm(o.id) : o.scope === 'up' ? 'Tổ tiên của ' + G.nm(o.id) : '';
  const M = 48, head = scopeTxt ? 118 : 88, foot = 56, W = Math.max(L.W, 600) + M * 2, H = L.H + head + foot + M * 2;
  const s = Math.min(2, Math.sqrt(16e6 / (W * H)), 8000 / W, 8000 / H);
  const cv = document.createElement('canvas'); cv.width = Math.round(W * s); cv.height = Math.round(H * s);
  const c = cv.getContext('2d'); c.scale(s, s);
  c.fillStyle = CREAM; c.fillRect(0, 0, W, H);
  c.textAlign = 'center'; c.fillStyle = '#a3312a'; c.font = `700 40px ${F}`; c.fillText(o.title || doc.name || 'Gia phả', W / 2, M + 40);
  if (scopeTxt) { c.fillStyle = '#a8782a'; c.font = `600 20px ${F}`; c.fillText(scopeTxt, W / 2, M + 72); }
  c.strokeStyle = '#a8782a'; c.lineWidth = 1.2;
  for (const dy of [0, 4]) { c.beginPath(); c.moveTo(M, M + head - 22 + dy); c.lineTo(W - M, M + head - 22 + dy); c.stroke(); }
  c.save(); c.translate(M + Math.max(0, (W - M * 2 - L.W) / 2), M + head);
  c.textAlign = 'right'; c.fillStyle = '#a8782a'; c.font = `700 13px ${F}`;
  for (let r = 0; r < L.rows; r++) c.fillText('Đời ' + (g0 + L.rowGen(r)), 62, r * (L.dim.ch + L.dim.gy) + L.dim.ch / 2 + 5);
  const ST = { ln: ['#8a7a68', 1.6], lsp: ['#a3312a', 2.2], lsx: [INK, 2.2] };
  for (const l of L.lines) {
    const k = l.c.split(' ')[0], st = ST[k] || ST.ln;
    c.strokeStyle = l.c === 'lsp ly' ? '#9c8f80' : st[0]; c.lineWidth = st[1]; c.lineCap = k === 'lsx' ? 'round' : 'butt';
    c.setLineDash(l.c === 'ln ad' ? [5, 4] : []); c.stroke(new Path2D(l.d));
  }
  c.setLineDash([]);
  const imgs = {};
  if (o.photo) await Promise.all(L.nodes.map(async n => {
    const u = G.phUrl(G.P[n.id].ph); if (!u) return;
    const i = new Image(); i.src = u; try { await i.decode(); imgs[n.id] = i; } catch (e) {}
  }));
  for (const n of L.nodes) drawCard(c, n, L, o, imgs[n.id], F);
  c.restore();
  c.textAlign = 'left'; c.fillStyle = MUT; c.font = '13px ' + o.body;
  c.fillText(`Lập ngày ${new Date().toLocaleDateString('vi-VN')} · ${L.nodes.length} người · Ô viền nét đứt: dâu, rể · Dấu Cố: đã mất`, M, H - M - 6);
  c.textAlign = 'right'; c.fillText('duongdinhphuc.github.io/family-tree', W - M, H - M - 6);
  return cv;
}
let iw = null, io = null;
async function pngRender() {
  window.stat?.('gia-pha/luu-anh');
  const box = iw.querySelector('.pngv'); box.innerHTML = '<p class="empty">Đang vẽ ảnh…</p>';
  const cv = await treeCanvas(Object.assign({}, io));
  const b = await new Promise(r => cv.toBlob(r, 'image/png'));
  if (!iw) return;
  if (!b) { box.innerHTML = '<p class="empty">Cây quá lớn, trình duyệt không vẽ được ảnh. Hãy chọn một nhánh hoặc bỏ ảnh chân dung.</p>'; return; }
  if (iw.url) URL.revokeObjectURL(iw.url);
  iw.url = URL.createObjectURL(b); iw.blob = b;
  const name = (G.slug(io.title || G.doc.name) || 'gia-pha') + '.png';
  iw.file = name;
  const share = navigator.canShare && navigator.canShare({ files: [new File([b], name, { type: 'image/png' })] });
  box.innerHTML = `<div class="acts"><a class="btn pri" href="${iw.url}" download="${name}">⬇ Tải ảnh về</a>${share ? '<button class="btn" type="button" data-share>📤 Gửi ảnh</button>' : ''}<span class="note">${cv.width} × ${cv.height} điểm ảnh, ${(b.size / 1e6).toFixed(1).replace('.', ',')} MB${G.IOS ? '. Hoặc nhấn giữ ảnh để lưu vào app Ảnh.' : ''}</span></div><img class="pngi" src="${iw.url}" alt="Ảnh cây gia phả">`;
}
function openPng() {
  const P = G.P, ids = Object.keys(P);
  if (!ids.length) { G.toast('Gia phả chưa có ai.'); return; }
  const sel = G.sel && P[G.sel] ? G.sel : null, hasPh = ids.some(i => G.phUrl(P[i].ph));
  io = { title: G.doc.name || 'Gia phả', scope: 'all', id: sel, photo: hasPh, hideB: false };
  const opt = (v, t) => `<option value="${v}">${t}</option>`;
  iw = overlay('tw', `<div class="gwin wide">
    <div class="ph"><h2>🖼 Lưu cây thành ảnh</h2><button class="x" type="button" data-x aria-label="Đóng">✕</button></div>
    <form class="pngf" onsubmit="return false">
      <label>Phần nào<select name="scope">${opt('all', 'Cả cây')}${sel ? opt('down', 'Con cháu của ' + esc(G.nm(sel))) + opt('up', 'Tổ tiên của ' + esc(G.nm(sel))) : ''}</select></label>
      <label class="chk"><input type="checkbox" name="photo"${hasPh ? ' checked' : ''}> Có ảnh chân dung</label>
      <label class="chk"><input type="checkbox" name="hideB"> Ẩn năm sinh người còn sống</label>
    </form>
    <div class="pngv"></div>
    <p class="note">Ảnh hợp để gửi qua Zalo, Facebook. Muốn in khổ lớn treo tường thì dùng ⋯ → In phả đồ, lưu PDF để chữ sắc nét hơn.</p>
  </div>`);
  iw.querySelector('form').addEventListener('change', e => { const t = e.target; io[t.name] = t.type === 'checkbox' ? t.checked : t.value; pngRender(); });
  iw.addEventListener('click', async e => {
    if (e.target.closest('[data-x]')) closePng();
    else if (e.target.closest('[data-share]')) { try { await navigator.share({ files: [new File([iw.blob], iw.file, { type: 'image/png' })], title: io.title }); } catch (er) {} }
  });
  pngRender();
}
function closePng() { if (!iw) return; if (iw.url) URL.revokeObjectURL(iw.url); iw.remove(); iw = null; }
addEventListener('keydown', e => { if (e.key === 'Escape' && iw) closePng(); });
G.HK.act.png = openPng;

/* ================= 11. SÁCH GIA PHẢ (PHẢ KÝ) ================= */
const BOOK = { A4: [210, 297], A5: [148, 210] };
let bw = null, bo = null;
function bookData(o) {
  const P = G.P, L0 = G.L0, kids = L0.kids;
  // người trong họ (không phải dâu rể), xếp theo đời rồi theo vị trí trên cây
  let nodes = L0.nodes.filter(n => !n.sp);
  const inTree = new Set(L0.nodes.map(n => n.id));
  Object.keys(P).forEach(id => { if (!inTree.has(id)) nodes.push({ id, x: 1e9, y: 1e9 }); });
  if (o.scope === 'down' && P[o.id]) {
    const keep = new Set(), st = [o.id];
    while (st.length) { const x = st.pop(); if (keep.has(x)) continue; keep.add(x); (kids[x] || []).forEach(k => st.push(k)); }
    nodes = nodes.filter(n => keep.has(n.id));
  }
  nodes.sort((a, b) => (L0.gen[a.id] ?? 99) - (L0.gen[b.id] ?? 99) || a.y - b.y || a.x - b.x);
  const no = {}; nodes.forEach((n, i) => no[n.id] = i + 1);
  return { ids: nodes.map(n => n.id), no };
}
function bookHtml(o) {
  const P = G.P, doc = G.doc, g0 = doc.g0 || 1, { ids, no } = bookData(o), kids = G.L0.kids;
  const nm = id => esc(G.nm(id)), who = id => esc((G.title(id) ? G.title(id) + ' ' : '') + G.nm(id));
  const ref = id => no[id] ? ` <span class="br">(số ${no[id]})</span>` : '';
  const row = (t, v) => v ? `<dt>${t}</dt><dd>${v}</dd>` : '';
  const yrs = p => { let b = p.b.trim(); if (!p.dead && o.hideB) b = ''; return b; };
  const ph = id => o.photo && G.phUrl(P[id].ph) ? `<img class="bimg${P[id].dead ? ' dd' : ''}" src="${G.phUrl(P[id].ph)}" alt="">` : '';
  const names = p => row('Tên thường gọi', esc(p.a)) + row('Tên húy', esc(p.h)) + row('Tên tự', esc(p.tu)) + row('Thụy hiệu', esc(p.hieu));
  const life = p => row('Sinh', esc(yrs(p))) + (p.dead ? row('Mất', esc(p.d.trim()) + (G.age(p) ? ` <i>(${G.age(p).toLowerCase()})</i>` : '') || 'Đã mất') + row('Ngày giỗ', p.gio ? p.gio.replace('/', ' tháng ') + ' âm lịch' : '') + row('An táng', esc(p.bur)) : '');
  const kidOrd = (a, b) => (P[a].o || 99) - (P[b].o || 99) || (G.yr(P[a].b) || 9999) - (G.yr(P[b].b) || 9999) || G.num(a) - G.num(b);
  const entry = id => {
    const p = P[id], ch = G.chiOf(id), par = [p.f, p.m].filter(Boolean);
    const kind = p.g === 'm' ? 'Con trai' : p.g === 'f' ? 'Con gái' : 'Con';
    const parTxt = par.length ? `${p.ad ? kind + ' nuôi' : kind}${p.o ? ' thứ ' + p.o : ''} của ${par.map(k => who(k) + ref(k)).join(' và ')}.` : '';
    const sps = p.s.map(s => {
      const q = P[s], tag = G.marTag(s, id), r = (p.g === 'f' ? 'Chồng' : p.g === 'm' ? 'Vợ' : 'Vợ/chồng');
      const bits = [yrs(q) ? 'sinh ' + esc(yrs(q)) : '', q.dead ? 'mất ' + esc(q.d.trim() || 'chưa rõ năm') + (G.age(q) ? ', ' + G.age(q).toLowerCase() : '') : '', q.dead && q.gio ? 'giỗ ' + q.gio.replace('/', ' tháng ') + ' âm lịch' : '', q.dead && q.bur ? 'an táng tại ' + esc(q.bur) : '', q.h ? 'tên húy ' + esc(q.h) : '', q.hieu ? 'thụy hiệu ' + esc(q.hieu) : '', q.f || q.m ? 'con của ' + [q.f, q.m].filter(Boolean).map(k => who(k) + ref(k)).join(' và ') : ''].filter(Boolean);
      return `<div class="bsp">${ph(s)}<b>${r}: ${nm(s)}</b>${tag ? ` <i>(${esc(tag.toLowerCase())})</i>` : ''}${q.dead ? ' ' + G.SEAL : ''}${bits.length ? '. ' + bits.join('; ').replace(/^./, c => c.toUpperCase()) + '.' : ''}${q.x ? `<p class="bx">${esc(q.x)}</p>` : ''}</div>`;
    }).join('');
    const ks = (kids[id] || []).slice().sort(kidOrd);
    let kHtml = '';
    if (ks.length) {
      const by = {}; ks.forEach(k => { const q = P[k], o2 = q.f === id ? q.m : q.f; (by[o2 || ''] = by[o2 || ''] || []).push(k); });
      const grp = Object.keys(by), li = k => `<li>${nm(k)}${P[k].ad ? ' (con nuôi)' : ''}${G.yr(P[k].b) && !(o.hideB && !P[k].dead) ? ', ' + G.yr(P[k].b) : ''}${ref(k)}</li>`;
      kHtml = `<div class="bk"><b>Con (${ks.length} người):</b>${grp.map(g => `${grp.length > 1 && g ? `<div class="bkg">Với ${who(g)}:</div>` : ''}<ol>${by[g].map(li).join('')}</ol>`).join('')}</div>`;
    }
    return `<article class="be">${ph(id)}
      <h4><span class="bn">${no[id]}</span>${nm(id)}${p.dead ? ' ' + G.SEAL : ''}</h4>
      ${parTxt || ch ? `<p class="bm">${parTxt}${ch ? ` <span class="bc">${esc(ch.n)}</span>` : ''}</p>` : ''}
      <dl>${names(p)}${life(p)}</dl>
      ${p.x ? `<p class="bx">${esc(p.x)}</p>` : ''}
      ${sps}${kHtml}</article>`;
  };
  // chia theo đời
  const byG = {}; ids.forEach(id => { const g = G.L0.gen[id] ?? 0; (byG[g] = byG[g] || []).push(id); });
  const gens = Object.keys(byG).map(Number).sort((a, b) => a - b);
  const total = ids.length + new Set(ids.flatMap(id => P[id].s.filter(s => !no[s]))).size;
  const scopeTxt = o.scope === 'down' && P[o.id] ? 'Chi nhánh con cháu của ' + who(o.id) : '';
  let h = `<section class="bsh cover"><div class="cv1"><h1>${esc(o.title || 'Gia phả')}</h1>${scopeTxt ? `<p class="cvs">${scopeTxt}</p>` : ''}
    <p class="cvm">${gens.length} đời · ${total} người</p></div><p class="cvd">Lập ngày ${new Date().toLocaleDateString('vi-VN')}</p></section>`;
  if (o.note && doc.note) h += `<section class="bsh"><h2>Lời tựa</h2><p class="bnote">${esc(doc.note)}</p></section>`;
  h += `<section class="bsh"><h2>Cách đọc</h2><p>Mỗi người trong họ có một mục, đánh số từ đời trên xuống đời dưới. Số trong ngoặc, ví dụ <span class="br">(số 12)</span>, là số mục của người đó để lật tìm. Vợ, chồng (dâu, rể) được ghi trong mục của người trong họ. ${G.SEAL} là người đã mất. Ngày giỗ tính theo âm lịch.</p>
    <h2>Tóm lược các đời</h2>${gens.map(g => `<p class="bsum"><b>Đời ${g0 + g}</b> (${byG[g].length} người): ${byG[g].map(id => nm(id) + ' <span class="br">' + no[id] + '</span>').join(', ')}</p>`).join('')}</section>`;
  for (const g of gens) h += `<section class="bsh"><h2>Đời thứ ${g0 + g}</h2>${byG[g].map(entry).join('')}</section>`;
  // bảng tra tên (cả dâu rể)
  const idx = [];
  ids.forEach(id => { idx.push([G.nm(id), no[id], '']); P[id].s.forEach(s => { if (!no[s]) idx.push([G.nm(s), no[id], (P[id].g === 'f' ? 'chồng của ' : 'vợ của ') + G.nm(id)]); }); });
  const last = n => { const w = G.fold(n).split(/\s+/); return w[w.length - 1] + ' ' + w.join(' '); };
  idx.sort((a, b) => last(a[0]).localeCompare(last(b[0]), 'vi'));
  h += `<section class="bsh"><h2>Bảng tra tên</h2><p class="note2">Xếp theo tên (chữ cuối của họ tên). Số là số mục.</p><div class="bidx">${idx.map(([n, k, t]) => `<div><span>${esc(n)}${t ? ` <i>(${esc(t)})</i>` : ''}</span><b>${k}</b></div>`).join('')}</div></section>`;
  return h;
}
function bookRender() {
  const [w, h] = BOOK[bo.size], pv = bw.querySelector('.prv');
  pv.style.setProperty('--pw', w + 'mm'); pv.style.setProperty('--ph', h + 'mm'); pv.style.setProperty('--bf', bo.size === 'A5' ? '9.5pt' : '11pt');
  pv.innerHTML = `<div class="book">${bookHtml(bo)}</div>`;
  $('pgsz').textContent = `@page{size:${w}mm ${h}mm;margin:${bo.size === 'A5' ? '14mm 12mm 16mm' : '18mm 17mm 20mm'};@bottom-center{content:counter(page);font:10pt Georgia,serif;color:#7d6a58}}@page:first{@bottom-center{content:none}}`;
  bw.querySelector('.pin').textContent = `${bookData(bo).ids.length} mục, mỗi đời bắt đầu ở trang mới.`;
}
function openBook() {
  const P = G.P, doc = G.doc, ids = Object.keys(P);
  if (!ids.length) { G.toast('Gia phả chưa có ai.'); return; }
  if (!$('pgsz')) { const st = document.createElement('style'); st.id = 'pgsz'; document.head.appendChild(st); }
  const sel = G.sel && P[G.sel] ? G.sel : null, hasPh = ids.some(i => G.phUrl(P[i].ph));
  bo = { title: doc.name || 'Gia phả', size: 'A4', scope: 'all', id: sel, photo: hasPh, hideB: false, note: !!doc.note };
  const opt = (v, t, c) => `<option value="${v}"${c === v ? ' selected' : ''}>${t}</option>`;
  bw = overlay('prw bkw', `
    <form class="prs" onsubmit="return false">
      <div class="ph"><h2>Sách gia phả</h2><button class="x" type="button" data-x aria-label="Đóng">✕</button></div>
      <p class="note">Gia phả dạng quyển: mỗi người một mục, ghi đủ cha mẹ, vợ chồng, con cái, ngày giỗ, tiểu sử, xếp theo từng đời. Hợp để in đóng quyển cất giữ.</p>
      <label>Tên sách<input type="text" name="title" maxlength="120" value="${esc(bo.title)}"></label>
      <label>Khổ giấy<select name="size">${opt('A4', 'A4 (21 × 29,7 cm)', 'A4')}${opt('A5', 'A5 (14,8 × 21 cm), nửa tờ A4', '')}</select></label>
      <label>In phần nào<select name="scope">${opt('all', 'Cả họ', 'all')}${sel ? opt('down', 'Con cháu của ' + esc(G.nm(sel)), '') : ''}</select>${sel ? '' : '<span class="note">Muốn in một chi: đóng lại, bấm chọn người đứng đầu chi rồi mở lại.</span>'}</label>
      <label class="chk"><input type="checkbox" name="photo"${hasPh ? ' checked' : ''}> In ảnh chân dung${hasPh ? '' : ' (chưa ai có ảnh)'}</label>
      <label class="chk"><input type="checkbox" name="hideB"> Ẩn năm sinh của người còn sống</label>
      <label class="chk"><input type="checkbox" name="note"${doc.note ? ' checked' : ' disabled'}> In lời tựa${doc.note ? '' : ' (chưa viết)'}</label>
      <p class="pin"></p>
      <button class="btn pri" type="button" data-print>🖨 In hoặc lưu PDF</button>
      <p class="note">Trong hộp thoại in: chọn <b>Lưu thành PDF</b> (hoặc máy in), bật <b>Đồ hoạ nền</b>. Để lề mặc định.</p>
    </form>
    <div class="prv"></div>`);
  document.body.classList.add('printing');
  const f = bw.querySelector('form');
  f.addEventListener('input', e => { const t = e.target; bo[t.name] = t.type === 'checkbox' ? t.checked : t.value; clearTimeout(f.t); f.t = setTimeout(bookRender, t.type === 'text' ? 250 : 0); });
  bw.addEventListener('click', async e => {
    if (e.target.closest('[data-x]')) closeBook();
    else if (e.target.closest('[data-print]')) { window.stat?.('gia-pha/in-sach'); await Promise.all([...bw.querySelectorAll('.prv img')].map(i => i.decode ? i.decode().catch(() => {}) : 0)); window.print(); }
  });
  bookRender();
}
function closeBook() { if (bw) bw.remove(); bw = null; document.body.classList.remove('printing'); $('pgsz').textContent = ''; }
addEventListener('keydown', e => { if (e.key === 'Escape' && bw) closeBook(); });
G.HK.act.book = openBook;
/* ================= 12. VĂN KHẤN NGÀY GIỖ ================= */
let vw = null, vo = null;
/* cách gọi người mất trong bài khấn, theo quan hệ với người đứng khấn */
function vkRef(tc, id) {
  const P = G.P, n = G.nm(id);
  if (!tc || !P[tc]) return (G.title(id) || 'cụ') + ' ' + n;
  const r = XH.rel(tc, id), f = P[id].g === 'f';
  if (r && r.kind === 'anc') {
    const h = ['', 'Hiển khảo', 'Hiển tổ khảo', 'Hiển tằng tổ khảo', 'Hiển cao tổ khảo'][r.da];
    if (h) return (f ? h.replace('khảo', 'tỷ') : h) + ' ' + n;
    return 'Tiên tổ ' + n;
  }
  if (r && r.kind === 'sp') return (f ? 'Hiền thê ' : 'Phu quân ') + n;
  if (r && r.t) return r.t.split('/')[0] + ' ' + n;
  return (G.title(id) || 'cụ') + ' ' + n;
}
function vkText(g, o) {
  const P = G.P, p = P[g.id], ld = LU.s2l(g.date), ref = vkRef(o.tc, g.id);
  const kind = g.n === 1 ? 'ngày giỗ đầu (Tiểu tường)' : g.n === 2 ? 'ngày giỗ hết (Đại tường)' : 'ngày giỗ';
  const ho = (o.name.trim() || (p.f || p.m ? G.nm(g.id) : p.s[0] ? G.nm(p.s[0]) : G.nm(g.id))).trim().split(/\s+/)[0];
  const bio = [G.yr(p.b) ? 'sinh năm ' + G.yr(p.b) : '', p.d.trim() ? 'mất ' + (/\//.test(p.d) ? 'ngày ' : 'năm ') + p.d.trim() : '', G.age(p) ? G.age(p).toLowerCase() : ''].filter(Boolean).join(', ');
  const dots = '……………………………………';
  return [
    o.nam ? 'Nam mô A Di Đà Phật! (3 lần)' : '',
    'Con lạy chín phương Trời, mười phương Chư Phật, Chư Phật mười phương.\nCon kính lạy Hoàng thiên, Hậu thổ, chư vị Tôn thần.\nCon kính lạy ngài Đông trù Tư mệnh Táo phủ Thần quân, ngài Bản gia Thổ địa Long mạch Tôn thần.\nCon kính lạy các cụ Tổ khảo, Tổ tỷ, chư vị Hương linh gia tiên họ ' + ho + '.',
    `Hôm nay là ngày ${ld.d} tháng ${ld.m}${ld.leap ? ' (nhuận)' : ''} năm ${LU.canChi(ld.y)}, tức ${THU[g.date.getDay()].toLowerCase()} ngày ${dmy(g.date)}, là ${kind} của ${ref}${bio ? ' (' + bio + ')' : ''}.` + (p.bur ? `\nAn táng tại ${p.bur}.` : ''),
    `Tín chủ con là: ${o.name.trim() || dots}\nNgụ tại: ${o.addr.trim() || dots}`,
    `Tín chủ con cùng toàn gia con cháu thành tâm sắm sửa hương hoa, lễ vật, trà quả, thắp nén tâm hương dâng lên trước án.\nThành khẩn kính mời ${ref} linh thiêng về chứng giám lòng thành, thụ hưởng lễ vật.\nKính xin phù hộ độ trì cho toàn gia con cháu luôn mạnh khoẻ, bình an, gia đạo hưng long, mọi sự tốt lành.\nTín chủ con lại kính mời các cụ Tổ khảo, Tổ tỷ, bá thúc, cô dì, huynh đệ, tỷ muội và các vị Hương linh nội ngoại cùng về hâm hưởng.`,
    'Tín chủ con lễ bạc tâm thành, trước án kính lễ, cúi xin chứng giám.',
    o.nam ? 'Nam mô A Di Đà Phật! (3 lần)' : ''
  ].filter(Boolean);
}
function vkRender() {
  const pv = vw.querySelector('.prv'), [w, h] = BOOK[vo.size];
  pv.style.setProperty('--pw', w + 'mm'); pv.style.setProperty('--ph', h + 'mm'); pv.style.setProperty('--bf', vo.size === 'A5' ? '12pt' : '14pt');
  const ps = vkText(vo.g, vo);
  pv.innerHTML = `<div class="vkp" contenteditable="true" spellcheck="false"><h1>Văn khấn ${esc(vo.g.n === 1 ? 'giỗ đầu' : vo.g.n === 2 ? 'giỗ hết' : 'ngày giỗ')}</h1>${ps.map(x => `<p${/^Nam mô/.test(x) ? ' class="c"' : ''}>${esc(x).replace(/\n/g, '<br>')}</p>`).join('')}</div>`;
  $('pgsz').textContent = `@page{size:${w}mm ${h}mm;margin:${vo.size === 'A5' ? '14mm 13mm' : '22mm 20mm'}}`;
  try { localStorage.setItem('giapha:vk', JSON.stringify({ tc: vo.tc, name: vo.name, addr: vo.addr, size: vo.size, nam: vo.nam })); } catch (e) {}
}
function openVK(g) {
  if (!g) return;
  window.stat?.('gia-pha/van-khan');
  if (!$('pgsz')) { const st = document.createElement('style'); st.id = 'pgsz'; document.head.appendChild(st); }
  const P = G.P; let sv = {}; try { sv = JSON.parse(localStorage.getItem('giapha:vk') || '{}') || {}; } catch (e) {}
  const tc = sv.tc && P[sv.tc] && !P[sv.tc].dead ? sv.tc : '';
  vo = { g, tc, name: tc ? G.nm(tc) : (sv.name || ''), addr: sv.addr || '', size: sv.size === 'A5' ? 'A5' : 'A4', nam: sv.nam !== false };
  const alive = Object.keys(P).filter(i => !P[i].dead && i !== g.id).sort((a, b) => (G.L0.gen[a] ?? 0) - (G.L0.gen[b] ?? 0) || G.fold(G.nm(a)).localeCompare(G.fold(G.nm(b))));
  const opt = (v, t, c) => `<option value="${v}"${c === v ? ' selected' : ''}>${t}</option>`;
  vw = overlay('prw vkw', `
    <form class="prs" onsubmit="return false">
      <div class="ph"><h2>📜 Văn khấn</h2><button class="x" type="button" data-x aria-label="Đóng">✕</button></div>
      <p class="note">${esc(gioName(g.n))} ${esc(G.title(g.id))} ${esc(G.nm(g.id))}, ${THU[g.date.getDay()].toLowerCase()} ${dmy(g.date)}.</p>
      <label>Người đứng khấn<select name="tc"><option value="">Người khác (gõ tên bên dưới)</option>${alive.map(i => opt(i, esc(G.nm(i)), tc)).join('')}</select><span class="note">Chọn người trong gia phả để bài khấn tự gọi người mất cho đúng (Hiển khảo, Hiển tỷ, Hiển tổ khảo…).</span></label>
      <label>Tên người khấn<input type="text" name="name" maxlength="80" value="${esc(vo.name)}" placeholder="Để trống để điền tay sau khi in"></label>
      <label>Ngụ tại<input type="text" name="addr" maxlength="160" value="${esc(vo.addr)}" placeholder="Địa chỉ nơi làm giỗ"></label>
      <label class="chk"><input type="checkbox" name="nam"${vo.nam ? ' checked' : ''}> Mở đầu, kết thúc bằng "Nam mô A Di Đà Phật"</label>
      <label>Khổ giấy<select name="size">${opt('A4', 'A4', vo.size)}${opt('A5', 'A5 (nửa tờ A4)', vo.size)}</select></label>
      <button class="btn pri" type="button" data-print>🖨 In hoặc lưu PDF</button>
      <button class="btn" type="button" data-copy>📋 Chép chữ để gửi</button>
      <p class="note">Bài khấn theo mẫu phổ biến, mỗi vùng, mỗi nhà có thể khác. Bấm vào bản bên phải để sửa trực tiếp trước khi in (đổi các ô bên trái sẽ soạn lại từ đầu).</p>
    </form>
    <div class="prv"></div>`);
  document.body.classList.add('printing');
  const f = vw.querySelector('form');
  f.addEventListener('input', e => {
    const t = e.target; vo[t.name] = t.type === 'checkbox' ? t.checked : t.value;
    if (t.name === 'tc') { vo.name = t.value ? G.nm(t.value) : ''; f.elements.name.value = vo.name; }
    if (t.name === 'name' && vo.tc && t.value !== G.nm(vo.tc)) { vo.tc = ''; f.elements.tc.value = ''; }
    clearTimeout(f.t); f.t = setTimeout(vkRender, t.type === 'text' ? 250 : 0);
  });
  vw.addEventListener('click', async e => {
    if (e.target.closest('[data-x]')) closeVK();
    else if (e.target.closest('[data-print]')) window.print();
    else if (e.target.closest('[data-copy]')) {
      const tx = [...vw.querySelectorAll('.vkp p')].map(p => p.innerText.trim()).join('\n\n');
      try { await navigator.clipboard.writeText(tx); G.toast('Đã chép bài khấn. Dán vào Zalo, tin nhắn để gửi.'); } catch (er) { G.toast('Trình duyệt không cho chép, hãy bôi đen chữ rồi chép tay.'); }
    }
  });
  vkRender();
}
function closeVK() { if (vw) vw.remove(); vw = null; if (!document.querySelector('.prw')) { document.body.classList.remove('printing'); $('pgsz').textContent = ''; } }
addEventListener('keydown', e => { if (e.key === 'Escape' && vw) { e.stopImmediatePropagation(); closeVK(); } }, true);
/* ================= 13. CÀI NHƯ ỨNG DỤNG, DÙNG KHÔNG CẦN MẠNG ================= */
const STANDALONE = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
let installEv = null;
if ('serviceWorker' in navigator && (location.protocol === 'https:' || /^(localhost|127\.0\.0\.1)$/.test(location.hostname)))
  addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEv = e; });
addEventListener('appinstalled', () => { installEv = null; G.toast('Đã cài Gia phả. Mở từ biểu tượng trên màn hình chính.', 5000); });
if (STANDALONE) { document.querySelector('[data-a=install]')?.remove(); if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); }
async function openInstall() {
  if (installEv) { installEv.prompt(); const r = await installEv.userChoice.catch(() => null); if (r && r.outcome === 'accepted') installEv = null; return; }
  const android = /Android/i.test(navigator.userAgent), ios = G.IOS && !android;
  const steps = G.INAPP ? '<li>Bấm <b>⋯</b> ở góc màn hình, chọn <b>Mở bằng trình duyệt</b> (Safari hoặc Chrome).</li><li>Mở lại trang này rồi làm theo hướng dẫn cài.</li>'
    : ios ? '<li>Mở trang này bằng <b>Safari</b>.</li><li>Bấm nút <b>Chia sẻ</b> (hình vuông có mũi tên ⬆) ở thanh dưới.</li><li>Kéo xuống, chọn <b>Thêm vào MH chính</b>, rồi bấm <b>Thêm</b>.</li>'
    : android ? '<li>Mở trang này bằng <b>Chrome</b>.</li><li>Bấm <b>⋮</b> ở góc trên bên phải.</li><li>Chọn <b>Cài đặt ứng dụng</b> hoặc <b>Thêm vào màn hình chính</b>.</li>'
    : '<li>Dùng <b>Chrome</b> hoặc <b>Edge</b>.</li><li>Bấm biểu tượng cài đặt (màn hình có mũi tên ⬇) ở cuối thanh địa chỉ, hoặc vào menu <b>⋮</b> → <b>Cài đặt trang này như ứng dụng</b>.</li>';
  const w = overlay('tw', `<div class="gwin">
    <div class="ph"><h2>📲 Cài vào điện thoại</h2><button class="x" type="button" data-x aria-label="Đóng">✕</button></div>
    <p>Gia phả sẽ có biểu tượng riêng trên màn hình chính, mở ra như một ứng dụng và <b>dùng được cả khi không có mạng</b> (lên quê, vào nhà thờ họ không có sóng vẫn xem, sửa được).</p>
    <ol class="sl">${steps}</ol>
    ${ios ? '<p class="cks">⚠ Trên iPhone, bản cài có bộ nhớ riêng, không thấy nháp đang làm trong Safari. Hãy <b>Xuất file</b> ở đây trước, rồi mở file đó trong bản vừa cài.</p>' : ''}
    <p class="note">Không cần tải từ App Store hay CH Play. Muốn gỡ thì nhấn giữ biểu tượng rồi xoá như ứng dụng bình thường; nhớ xuất file trước khi gỡ.</p>
  </div>`);
  w.addEventListener('click', e => { if (e.target.closest('[data-x]')) w.remove(); });
}
G.HK.act.install = openInstall;
/* @end */
})();

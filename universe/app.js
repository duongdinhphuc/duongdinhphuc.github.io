/* Du lịch vũ trụ: ghép cảnh 3D, chuyến đi, tự khám phá, thanh khoảng cách, thẻ, nhạc và thống kê. */
import { STOPS, BODIES, EXTRA, LEVELS, SCALE_NOTE, OUTRO, REAL_NOTE, COMPARE, LIGHT } from './data.js';
import { fmtDistance, fmtLight, fmtClock, fmtNum, C_KMS, AU_KM } from './fmt.js';
import { createTour } from './tour.js';
import { createDwell } from './dwell.js';
import { SPACE_MUSIC } from './music.js';

const $ = id => document.getElementById(id);
const stat = (n, once, t) => window.stat && window.stat('universe/' + n, once, t);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const mobile = matchMedia('(max-width:760px), (pointer:coarse)').matches;

Site.init({ homeHref: '../', music: SPACE_MUSIC });

/* ---------- máy không có WebGL: hiện các điểm dừng dạng thẻ ---------- */
function hasGL() { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; } }
function fallback() {
  $('fbList').innerHTML = STOPS.map(s => `<li class="glass"><small>${esc(fmtDistance(s.distKm))}</small><h2>${esc(s.name)}</h2><p>${esc(s.text)}</p></li>`).join('');
  ['cv', 'intro', 'load', 'hud', 'card', 'credit'].forEach(id => { const e = $(id); if (e) e.hidden = true; });
  $('fallback').hidden = false;
  stat('khong-3d', true);
}

let uni = null;
if (!hasGL()) fallback();
else {
  try {
    const { createUniverse } = await import('./scene.js');
    uni = createUniverse($('cv'), { mobile, onLow: () => stat('may-yeu', true), onPick: picked, onFrame: hud });
  } catch (e) { console.error(e); fallback(); }
}
if (uni) init();

function init() {
  uni.start('earth', 'trai-dat', 4.2);
  uni.rig.phi = 1.3; uni.rig.theta = -.9; uni.setAuto(.05); uni.setShift(.17); uni.setLocked(true);
  $('load').classList.add('off'); setTimeout(() => $('load').remove(), 700);
}

/* ---------- chế độ ---------- */
let mode = 'intro', playing = false, playT = 0, finished = false;
function setMode(m) {
  mode = m;
  $('intro').classList.toggle('off', m !== 'intro'); $('intro').inert = m !== 'intro';
  $('ctrl').hidden = m !== 'tour';
  $('exp').hidden = m !== 'explore';
  $('xbar').hidden = m !== 'xp';
  $('menu').hidden = true; $('menuBtn').setAttribute('aria-expanded', 'false');
  $('hud').classList.toggle('off', m === 'intro');
  if (m !== 'tour') setPlay(false);
  shiftCard(!$('card').classList.contains('off'));
  // nút đang có focus vừa bị ẩn: chuyển focus sang nút mở menu/thanh mới hiện, để bàn phím không bị lạc
  const a = document.activeElement;
  if (a && a !== document.body && !a.offsetParent) { const t = m === 'explore' ? $('menuBtn') : m === 'tour' ? $('next') : m === 'xp' ? $('xExit') : null; t && t.focus(); }
  uni.setLocked(m === 'intro');   // màn mở đầu: không cho cuộn/chụm đổi tầng khi chữ giới thiệu còn hiện
  uni.setAuto(m === 'intro' ? .05 : 0);
}

/* ---------- chuyến đi có dẫn đường ---------- */
let noteShown = false;
const tour = createTour(STOPS, {
  async stop(i, s) {
    clearTimeout(playT); dots(); cardOff();
    if (finished) { finished = false; $('next').textContent = 'Tiếp ›'; }
    const ok = await uni.flyTo(s.level, s.body, { ms: s.level === uni.level ? 3200 : 3600 });
    if (!ok || tour.index !== i) return;
    card(s.name, s.text, s.facts);
    stat('den/' + s.id, true);
    if (s.level === 'solar' && !noteShown) { noteShown = true; note(SCALE_NOTE, 8000); }
    if (playing) playT = setTimeout(() => tour.next(), 9500);
  },
  async finish() {
    clearTimeout(playT); setPlay(false); cardOff();
    finished = true; $('next').textContent = '↺ Đi lại';   // hết chuyến: nút Tiếp thành Đi lại
    stat('hoan-thanh-chuyen-di', true);
    const ok = await uni.flyTo('earth', 'trai-dat', { ms: 4000 });
    if (ok) { note(OUTRO, 12000); uni.zoomTo(160, 9000); }
  },
});
function startTour(at = 0) {
  setMode('tour'); stat('bat-dau-chuyen-di', true);
  tour.go(at);
}
$('goTour').onclick = () => startTour(0);
$('reTour').onclick = () => startTour(Math.max(0, tour.index));
$('next').onclick = () => finished ? tour.go(0) : tour.next();
$('prev').onclick = () => tour.prev();
$('exit').onclick = () => explore();
$('play').onclick = () => { if (finished) { tour.go(0); setPlay(true); return; } setPlay(!playing); if (playing && !uni.flying) tour.next(); };
function setPlay(v) { playing = v; $('play').textContent = v ? '⏸' : '▶'; $('play').setAttribute('aria-pressed', v); $('play').setAttribute('aria-label', v ? 'Dừng tự chạy' : 'Tự chạy'); if (!v) clearTimeout(playT); }

const seen = new Set();
function dots() {
  if (tour.index >= 0) seen.add(tour.index);
  $('dots').innerHTML = STOPS.map((s, i) => `<button type="button" class="dot${i === tour.index ? ' on' : seen.has(i) ? ' seen' : ''}" data-i="${i}" aria-label="${esc(s.name)}" title="${esc(s.name)}"></button>`).join('');
}
$('dots').onclick = e => { const b = e.target.closest('[data-i]'); if (b) tour.go(+b.dataset.i); };

addEventListener('keydown', e => {
  if (e.target.closest && e.target.closest('input,textarea,select')) return;
  if (mode === 'xp' && xpKind === 'compare') {
    if (e.key === 'ArrowRight') { e.preventDefault(); cmp.next(); } else if (e.key === 'ArrowLeft') { e.preventDefault(); cmp.prev(); }
  }
  if (mode === 'tour') {
    if (e.key === 'ArrowRight') { e.preventDefault(); tour.next(); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); tour.prev(); }
    else if (e.key === ' ' && e.target === document.body || e.key === ' ' && e.target === $('cv')) { e.preventDefault(); $('play').click(); }
  }
  if (e.key === 'Escape') { const was = !$('menu').hidden; $('menu').hidden = true; $('menuBtn').setAttribute('aria-expanded', 'false'); cardOff(); if (was) $('menuBtn').focus(); }
});

/* ---------- tự khám phá ---------- */
let hintShown = false;
function explore() {
  setMode('explore'); stat('tu-kham-pha', true);
  if (!hintShown) { hintShown = true; hint(mobile ? 'Kéo để xoay · chụm hai ngón để phóng to · chạm một thiên thể để bay tới' : 'Kéo để xoay · cuộn chuột để phóng to · bấm một thiên thể để bay tới'); }
}
$('goExplore').onclick = explore;
function menuMain() {
  $('menu').innerHTML = '<p class="mh">Trải nghiệm</p>' +
    '<button type="button" data-x="light">⚡ Bay bằng tốc độ ánh sáng<small>thời gian thật</small></button>' +
    '<button type="button" data-x="real">📏 Hệ Mặt Trời đúng tỉ lệ thật<small>bay qua từng hành tinh</small></button>' +
    '<button type="button" data-x="compare">⚖️ So sánh kích thước<small>từ Trái Đất tới sao khổng lồ</small></button>' +
    '<p class="mh">Đi tới</p>' + STOPS.map((s, i) => `<button type="button" data-i="${i}">${esc(s.name)}<small>${esc(fmtDistance(s.distKm))}</small></button>`).join('');
}
function menuLight() {
  $('menu').innerHTML = '<p class="mh">Bay từ Trái Đất bằng tốc độ ánh sáng tới…</p>' +
    LIGHT.map(id => { const s = STOPS.find(x => x.id === id); return `<button type="button" data-l="${id}">${esc(s.name)}<small>${esc(fmtClock(s.distKm / C_KMS))}</small></button>`; }).join('') +
    '<button type="button" data-back="1">‹ Quay lại</button>';
}
menuMain();
$('menuBtn').onclick = () => { const h = !$('menu').hidden; if (!h) menuMain(); $('menu').hidden = h; $('menuBtn').setAttribute('aria-expanded', !h); };
$('menu').onclick = async e => {
  const x = e.target.closest('[data-x],[data-l],[data-back]');
  if (x) {
    if (x.dataset.back) return menuMain();
    if (x.dataset.x === 'light') return menuLight();
    $('menu').hidden = true; $('menuBtn').setAttribute('aria-expanded', 'false');
    if (x.dataset.l) return lightGo(x.dataset.l);
    return x.dataset.x === 'real' ? realTour() : startCompare();
  }
  const b = e.target.closest('[data-i]'); if (!b) return;
  $('menu').hidden = true; $('menuBtn').setAttribute('aria-expanded', 'false'); const s = STOPS[+b.dataset.i];
  cardOff();
  if (await uni.flyTo(s.level, s.body)) card(s.name, s.text, s.facts);
};
async function picked(level, id) {
  if (mode === 'xp') { if (level === 'compare') { const i = COMPARE.findIndex(c => c.id === id); if (i >= 0) cmp.go(i); } return; }
  if (mode === 'intro') explore();
  if (mode === 'tour') { setPlay(false); }
  const s = STOPS.find(x => x.body === id && x.level === level) || STOPS.find(x => x.body === id), b = BODIES[id], x = EXTRA[id];
  stat('cham/' + id, true, b ? b.name : id);
  cardOff();
  const ok = await uni.flyTo(level, id);
  if (!ok) return;
  if (s) card(s.name, s.text, s.facts);
  else if (b && x) card(b.name, x.text, [['Cách Trái Đất', fmtDistance(x.distKm)]]);
}

/* ---------- trải nghiệm thêm: tốc độ ánh sáng, tỉ lệ thật, so sánh kích thước ---------- */
let xpTok = 0, xpKind = '', skipT = null;
function startXp(kind, label) {
  const my = ++xpTok; xpKind = kind;
  setMode('xp'); cardOff(); uni.setTimeScale(1);
  $('hud').classList.toggle('off', kind === 'compare');
  bar(label, '');
  return my;
}
function bar(label, btns) { $('xLabel').textContent = label; if (btns != null) $('xBtns').innerHTML = btns; }
async function exitXp() {
  xpTok++; uni.stop(); uni.setTimeScale(1); clearTimeout(skipT); cardOff();
  setMode('explore');
  if (uni.level === 'real' || uni.level === 'compare') await uni.flyTo('solar', 'mat-troi');
}
$('xExit').onclick = exitXp;
$('xBtns').onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.ts) { uni.setTimeScale(+b.dataset.ts); $('xBtns').querySelectorAll('[data-ts]').forEach(x => x.setAttribute('aria-pressed', x === b)); }
  if (b.dataset.cmp) b.dataset.cmp === 'next' ? cmp.next() : cmp.prev();
  if (b.dataset.skip) skipNow();
};
const sleepTok = (ms, my) => new Promise(r => { skipT = setTimeout(r, ms); skipNow.r = r; }).then(() => my === xpTok);
function skipNow() { clearTimeout(skipT); if (skipNow.r) skipNow.r(); uni.setTimeScale(6); }

/* bay từ Trái Đất bằng đúng tốc độ ánh sáng, đồng hồ chạy theo thời gian thật (có tua nhanh) */
async function lightGo(dest) {
  const s = STOPS.find(x => x.id === dest), total = s.distKm / C_KMS, lvl = dest === 'mat-trang' ? 'earth' : 'real';
  stat('anh-sang/' + dest, true, s.name);
  const my = startXp('light', '⚡ Chuẩn bị xuất phát từ Trái Đất…');
  // camera đi phía sau hướng bay để nhìn về phía trước; đặt góc ngay từ đầu (chuyến bay dài nên không xoay dần)
  const toward = lvl === 'real' ? Math.sign(BODIES[s.body].aAU - 1 || -1) : 0;
  const theta = toward ? -toward * (Math.PI / 2 - .1) : undefined;
  if (!await uni.flyTo(lvl, 'trai-dat', { dist: lvl === 'earth' ? 3 : .3, theta }) || my !== xpTok) return;
  if (theta != null) { uni.rig.theta = theta; uni.rig.phi = 1.42; }
  bar('', [1, 10, 100, 1000].map(k => `<button type="button" class="btn" data-ts="${k}" aria-pressed="${k === 1}">×${k}</button>`).join(''));
  note('Ánh sáng đi 300.000 km mỗi giây, đủ chạy 7,5 vòng quanh Trái Đất. Thử xem nó mất bao lâu để tới ' + s.name + '.', 7000);
  $('xLabel').setAttribute('aria-live', 'off');   // đồng hồ chạy từng khung hình: không bắt trình đọc màn hình đọc liên tục
  const ok = await uni.flyTo(lvl, s.body, { ms: total * 1000, linear: true, bump: false, theta: theta ?? uni.rig.theta, dist: lvl === 'earth' ? 1.9 : undefined,
    progress: e => { if (my === xpTok) bar(`⚡ ${s.name} · ${fmtClock(e * total)} / ${fmtClock(total)}`); } });
  uni.setTimeScale(1); $('xLabel').setAttribute('aria-live', 'polite');
  if (!ok || my !== xpTok) return;
  bar(`⚡ Tới ${s.name} sau ${fmtClock(total)}`, '');
  card(s.name, `Ánh sáng, thứ nhanh nhất vũ trụ, cũng phải đi mất ${fmtLight(s.distKm)} mới tới được đây. ` + s.text.split('. ')[0] + '.', [['Cách Trái Đất', fmtDistance(s.distKm)], ['Ánh sáng đi mất', fmtLight(s.distKm)]]);
}

/* Hệ Mặt Trời đúng tỉ lệ thật: bay từ Mặt Trời ra, chậm lại khi ngang qua từng hành tinh */
const REAL_SEQ = ['sao-thuy', 'sao-kim', 'trai-dat', 'sao-hoa', 'sao-moc', 'sao-tho', 'sao-thien-vuong', 'sao-hai-vuong', 'sao-diem-vuong'];
async function realTour() {
  stat('ti-le-that', true);
  const my = startXp('real', '📏 Hệ Mặt Trời đúng tỉ lệ thật');
  const theta = -Math.PI / 2 + .1;
  if (!await uni.flyTo('real', 'mat-troi', { dist: 22, theta }) || my !== xpTok) return;
  note(REAL_NOTE, 9000);
  if (!await sleepTok(3000, my)) return;
  let prev = 0;
  for (const id of REAL_SEQ) {
    const b = BODIES[id], x = b.aAU * 1000;
    bar('📏 Đang bay tới ' + b.name + '…', '<button type="button" class="btn" data-skip="1">Nhanh hơn ›</button>');
    const ok = await uni.flyTo('real', id, { ms: 1800 + (x - prev) * 1.4, bump: false, theta });
    uni.setTimeScale(1); prev = x;
    if (!ok || my !== xpTok) return;
    bar(`📏 ${b.name} · cách Mặt Trời ${fmtDistance(b.aAU * AU_KM)}`);
    if (!await sleepTok(2800, my)) return;
  }
  bar('📏 Hết Hệ Mặt Trời. Phần lớn chuyến đi là khoảng trống!', '');
}

/* so sánh kích thước: lần lượt từ Trái Đất tới sao siêu khổng lồ */
const cmp = createTour(COMPARE, {
  async stop(i, c) {
    cardOff(); bar(`⚖️ ${i + 1}/${COMPARE.length} · ${c.name}`);
    const my = xpTok, ok = await uni.flyTo('compare', c.id, { ms: 3400, bump: false, theta: 0 });   // luôn nhìn từ phía trước: vật nhỏ ở bên trái
    if (!ok || my !== xpTok || cmp.index !== i) return;
    const k = c.r >= 109.2 ? ['Mặt Trời', c.r / 109.2] : ['Trái Đất', c.r];
    const fact = c.id === 'trai-dat' ? '6.371 km' : c.id === 'mat-troi' ? 'gấp 109 lần Trái Đất' : `gấp ${fmtNum(k[1], k[1] < 10 ? 1 : 0)} lần ${k[0]}`;
    card(c.name, c.text, [['Bán kính', fact]]);
  },
  finish() { note('Ngôi sao lớn nhất còn chưa là gì so với khoảng cách giữa các ngôi sao. Thử chuyến đi chính để thấy điều đó!', 8000); },
});
function startCompare() {
  stat('so-kich-thuoc', true);
  startXp('compare', '⚖️ So sánh kích thước');
  bar('⚖️ So sánh kích thước', '<button type="button" class="btn" data-cmp="prev" aria-label="Trước">‹</button><button type="button" class="btn" data-cmp="next">Tiếp ›</button>');
  cmp.go(0);
}

/* ---------- thẻ, ghi chú, gợi ý ---------- */
const shiftCard = on => uni.setShift(mode === 'intro' ? .17 : on && mobile ? .2 : 0, on && !mobile ? .16 : 0);
function card(name, text, facts) {
  $('cardName').textContent = name; $('cardText').textContent = text;
  $('cardFacts').innerHTML = (facts || []).map(([k, v]) => `<li><span>${esc(k)}</span><b>${esc(v)}</b></li>`).join('');
  $('card').classList.remove('off'); $('card').inert = false; shiftCard(true);
}
function cardOff() { $('card').classList.add('off'); $('card').inert = true; shiftCard(false); }
$('cardX').onclick = cardOff;
let noteT = 0;
function note(text, ms) { $('note').textContent = text; $('note').classList.remove('off'); clearTimeout(noteT); noteT = setTimeout(() => $('note').classList.add('off'), ms); }
$('note').onclick = () => $('note').classList.add('off');
let hintT = 0;
function hint(text) { $('hint').textContent = text; $('hint').classList.remove('off'); clearTimeout(hintT); hintT = setTimeout(() => $('hint').classList.add('off'), 6000); }

/* ---------- thanh khoảng cách + nhãn tên trên cảnh (mỗi khung hình) ---------- */
const pool = [], box = document.createElement('div');
box.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:4';
document.body.appendChild(box);
let hudT = 0;
function hud(dt) {
  hudT += dt;
  if (mode !== 'intro' && hudT > .1) {
    hudT = 0;
    const rest = !uni.flying && (STOPS.find(x => x.body === uni.focus && x.level === uni.level) || null);
    const km = rest ? rest.distKm : uni.camKm(), lvName = (LEVELS.find(l => l.id === uni.level) || {}).name || '';
    $('lvl').textContent = lvName;
    $('hudDist').textContent = fmtDistance(km);
    $('hudLight').textContent = km < 1 ? '—' : fmtLight(rest && rest.lightKm || km);   // rìa vũ trụ: ánh sáng chỉ đi 13,8 tỷ năm dù nay đã cách 46,5 tỷ năm ánh sáng
    const cm = uni.cmKm();
    $('hudScale').textContent = cm ? '1 cm trên màn hình ≈ ' + fmtDistance(cm).replace('Ngay tại đây', 'chưa tới 1 km') : 'Khoảng cách ở đây đã được thu nhỏ';
    $('hudScale').parentElement.querySelector('i').style.display = cm ? '' : 'none';
  }
  labels();
}
function labels() {
  let k = 0;
  const placed = [];
  const put = (x, y, text, cls) => {
    // nhãn trùng chỗ với nhãn đã đặt (hành tinh thẳng hàng ở xa) thì bỏ, giữ nhãn đặt trước
    if (placed.some(p => Math.abs(p[0] - x) < 70 && Math.abs(p[1] - y) < 18)) return;
    placed.push([x, y]);
    let el = pool[k];
    if (!el) { el = document.createElement('span'); el.style.cssText = 'position:absolute;transform:translate(-50%,-150%);font:700 12px Nunito,sans-serif;white-space:nowrap;padding:2px 8px;border-radius:999px;background:rgba(8,12,30,.55);color:#dfe6ff;transition:opacity .3s'; box.appendChild(el); pool.push(el); }
    if (el.textContent !== text) el.textContent = text;
    el.style.left = x + 'px'; el.style.top = y + 'px'; el.style.display = '';
    el.style.color = cls === 'hi' ? '#ffcf7a' : cls === 'dim' ? '#8f9cc8' : '#dfe6ff';
    k++;
  };
  if (mode !== 'intro' && (!uni.flying || mode === 'xp')) {   // trải nghiệm: vẫn hiện tên hành tinh phía trước khi đang bay qua khoảng trống
    for (const id of uni.targets()) {
      if (id === uni.focus) continue;
      const s = uni.screen(id); if (!s || s.r > 60 || s.x < 0 || s.y < 0 || s.x > innerWidth || s.y > innerHeight) continue;
      put(s.x, s.y - Math.min(s.r, 40), (BODIES[id] || {}).name || id);
    }
    for (const l of uni.labels()) {
      const s = uni.worldToScreen(l.obj); if (!s || s.x < 0 || s.y < 0 || s.x > innerWidth || s.y > innerHeight) continue;
      put(s.x, s.y - 4, l.text, l.hi ? 'hi' : l.dim ? 'dim' : '');
    }
  }
  for (let i = k; i < pool.length; i++) pool[i].style.display = 'none';
}

/* ---------- ở lại bao lâu (chỉ tính lúc tab đang hiện) ---------- */
const dwell = createDwell([60, 180, 600], s => stat('o-lai-' + { 60: 1, 180: 3, 600: 10 }[s] + '-phut', true));
dwell.setVisible(!document.hidden);
document.addEventListener('visibilitychange', () => dwell.setVisible(!document.hidden));
setInterval(() => dwell.tick(), 1000);

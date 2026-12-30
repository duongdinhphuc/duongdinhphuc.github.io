/* Giao diện trang đạp xe: nút đạp/phanh/lái/chuông, báo lối rẽ, thẻ địa điểm, bản đồ, chụp ảnh, đổi giờ, thời tiết, mùa. */
import { PLACES, EDGES, THEMES, HILL, MAP } from './map.js';
import { LOOK } from './rider.js';
import { WEATHERS, SEASONS } from './weather.js';
import { VILLAGE_MUSIC, bell, windAt } from './sound.js';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const stat = (n, once) => window.stat && window.stat('flower-ride/' + n, once);
const mobile = matchMedia('(max-width:760px), (pointer:coarse)').matches;
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('flower-ride.' + k)) ?? d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('flower-ride.' + k, JSON.stringify(v)); } catch (e) {} } };

Site.init({ homeHref: '../', music: VILLAGE_MUSIC });

/* dáng người và xe cố định: áo đỏ, xe xanh, nón lá */
const look = { shirt: LOOK.shirt[0], bike: LOOK.bike[0], hat: 'non' };

/* ---------- dựng cảnh ---------- */
function hasGL() { try { return !!document.createElement('canvas').getContext('webgl2'); } catch (e) { return false; } }
function fallback() {
  $('fbList').innerHTML = PLACES.map(p => `<li class="glass"><b>${p.icon} ${esc(p.name)}</b><p>${esc(p.text)}</p></li>`).join('');
  ['cv', 'intro', 'load'].forEach(id => { const e = $(id); if (e) e.hidden = true; });
  $('fallback').hidden = false; stat('khong-3d', true);
}
let ride = null;
if (!hasGL()) fallback();
else {
  try {
    const { createRide } = await import('./scene.js');
    ride = await createRide($('cv'), { mobile, look, view: store.get('view', 'eye'), onLow: () => stat('may-yeu', true) });
  } catch (e) { console.error(e); fallback(); }
}
if (ride && /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) window.__ride = ride;   // để thử và chụp ảnh khi làm trên máy
if (ride) {
  $('load').classList.add('off'); setTimeout(() => $('load').remove(), 700);
  ride.pose({ yaw: -2.4, pitch: .22, dist: 11 });
}

/* chụp ảnh giới thiệu khi làm trên máy: ?shot=1&e=0&s=200&h=17&yaw=.5&pitch=.2&dist=9 */
const SHOT = window.__ride && new URLSearchParams(location.search);
if (SHOT && SHOT.has('shot')) {
  const n = (k, d) => SHOT.has(k) ? +SHOT.get(k) : d;
  document.body.classList.add('shot');
  const css = document.createElement('style'); css.textContent = 'body.shot>*:not(#cv){display:none!important}'; document.head.appendChild(css);
  ride.jump(n('e', 0), n('s', 200), n('dir', 1)); ride.setHour(n('h', 17)); ride.pose({ yaw: n('yaw', .5), pitch: n('pitch', .2), dist: n('dist', 9), fp: n('fp', 0) === 1, fpPitch: n('fpp', -.4) });
  if (SHOT.has('v')) ride.st.v = n('v', 0);
  if (SHOT.has('p')) ride.setPedal(true);
  if (SHOT.has('w')) ride.setWeather(SHOT.get('w'));
  if (SHOT.has('season')) ride.setSeason(SHOT.get('season'));
  if (SHOT.has('w') || SHOT.has('season')) ride.weather.settle();
  if (SHOT.has('bow')) ride.weather.showBow(true);
}

/* ---------- bắt đầu ---------- */
let started = false;
$('go').addEventListener('click', () => {
  if (!ride || started) return;
  started = true; $('intro').classList.add('off'); setTimeout(() => $('intro').hidden = true, 800);
  ['hud', 'tools', 'ctrl'].forEach(id => $(id).hidden = false);
  if (!mobile) { $('mini').hidden = false; $('keys').hidden = false; }
  ride.pose({ yaw: 0, pitch: .3, dist: 8.5 });
  if (!Site.isMusicOn()) { VILLAGE_MUSIC.start(); Site.setMusic(true); }
  stat('bat-dau');
  setTimeout(() => showPlace(PLACES.find(p => p.id === 'oai'), true), 900);
});

/* ---------- điều khiển ---------- */
function hold(btn, on, off) {
  const down = e => { e.preventDefault(); btn.classList.add('on'); on(); try { btn.setPointerCapture(e.pointerId); } catch (_) {} };
  const up = () => { btn.classList.remove('on'); off(); };
  btn.addEventListener('pointerdown', down);
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(ev => btn.addEventListener(ev, up));
  btn.addEventListener('contextmenu', e => e.preventDefault());
}
hold($('pedal'), () => ride.setPedal(true), () => ride.setPedal(false));
hold($('brake'), () => ride.setBrake(true), () => ride.setBrake(false));
hold($('sLeft'), () => ride.setSteer(1), () => ride.setSteer(0));
hold($('sRight'), () => ride.setSteer(-1), () => ride.setSteer(0));
const ring = () => { bell(); ride.bell(); stat('chuong', true); };
$('bBell').addEventListener('click', ring);
$('bTurn').addEventListener('click', () => ride.uturn());
let cruise = false;
function setCruise(b) { cruise = b; ride.setCruise(b); $('bCruise').setAttribute('aria-pressed', b); }
$('bCruise').addEventListener('click', () => setCruise(!cruise));

const keysDown = new Set();
addEventListener('keydown', e => {
  if (!started || e.target.closest?.('input,textarea') || e.metaKey || e.ctrlKey) return;
  const k = e.key.toLowerCase();
  if ([' ', 'arrowup', 'w', 'arrowdown', 's', 'arrowleft', 'arrowright', 'a', 'd'].includes(k)) e.preventDefault();
  if (e.repeat) return;
  keysDown.add(k);
  if (k === 'arrowup' || k === 'w') ride.setPedal(true);
  else if (k === ' ') ride.setBrake(true);
  else if (k === 'arrowdown' || k === 's' || k === 'q') ride.uturn();
  else if (k === 'arrowleft' || k === 'a' || k === 'arrowright' || k === 'd') steerKeys();
  else if (k === 'b') ring();
  else if (k === 'c') setCruise(!cruise);
  else if (k === 'm') toggleBig();
  else if (k === 't') nextTime();
  else if (k === 'g') nextWeather();
  else if (k === 'n') nextSeason();
  else if (k === 'p') shoot();
  else if (k === 'v') toggleView();
  else if (k === 'escape') closeBig();
});
addEventListener('keyup', e => {
  const k = e.key.toLowerCase(); keysDown.delete(k);
  if (!['w', 'arrowup'].some(x => keysDown.has(x))) ride && ride.setPedal(false);
  if (!keysDown.has(' ')) ride && ride.setBrake(false);
  if (ride) steerKeys();
});
addEventListener('blur', () => { keysDown.clear(); if (ride) { ride.setPedal(false); ride.setBrake(false); ride.setSteer(0); } });
/* bẻ lái: trái +1, phải -1; giữ cả hai thì đi thẳng */
function steerKeys() { ride.setSteer((['a', 'arrowleft'].some(x => keysDown.has(x)) ? 1 : 0) - (['d', 'arrowright'].some(x => keysDown.has(x)) ? 1 : 0)); }

/* ---------- giờ trong ngày ---------- */
const TIMES = [[null, 'Theo giờ thật'], [6.1, 'Bình minh'], [9, 'Buổi sáng'], [12.5, 'Trưa'], [16.6, 'Buổi chiều'], [18.35, 'Hoàng hôn'], [21, 'Đêm trăng']];
let ti = 0;
function nextTime() {
  ti = (ti + 1) % TIMES.length; ride.setHour(TIMES[ti][0]);
  banner('ĐỔI GIỜ', TIMES[ti][1]); stat('doi-gio', true);
}
$('tTime').addEventListener('click', nextTime);

/* ---------- thời tiết và mùa ---------- */
const WX = [null, ...Object.keys(WEATHERS)], SEA = Object.keys(SEASONS);
let wi = 0;
function wxUI() { const k = WX[wi]; $('tWeather').textContent = k ? WEATHERS[k].icon : '🌦️'; }
function nextWeather() {
  wi = (wi + 1) % WX.length; const k = WX[wi]; ride.setWeather(k); wxUI();
  banner('THỜI TIẾT', k ? WEATHERS[k].icon + ' ' + WEATHERS[k].name : '🌦️ Tự đổi theo trời'); stat('thoi-tiet', true);
}
function seasonUI() { $('tSeason').textContent = SEASONS[ride.weather.season].icon; }
function nextSeason() {
  const s = SEA[(SEA.indexOf(ride.weather.season) + 1) % SEA.length]; ride.setSeason(s); store.set('season', s); seasonUI();
  banner('ĐỔI MÙA', SEASONS[s].icon + ' ' + SEASONS[s].name); stat('doi-mua', true);
}
$('tWeather').addEventListener('click', nextWeather);
$('tSeason').addEventListener('click', nextSeason);
if (ride && !(SHOT && SHOT.has('season'))) { const s = store.get('season', 'xuan'); if (SEASONS[s]) { ride.setSeason(s); ride.weather.settle(); } seasonUI(); wxUI(); }

/* ---------- chụp ảnh ---------- */
async function shoot() {
  const blob = await ride.snapshot(); if (!blob) return;
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'dap-xe-dong-hoa-bon-mua.jpg';
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  const f = document.createElement('div'); f.style.cssText = 'position:fixed;inset:0;background:#fff;z-index:30;opacity:.85;transition:opacity .5s;pointer-events:none';
  document.body.appendChild(f); requestAnimationFrame(() => { f.style.opacity = 0; setTimeout(() => f.remove(), 600); });
  stat('anh');
}
$('tShot').addEventListener('click', shoot);
/* góc nhìn: bằng mắt người đạp xe hoặc từ sau lưng */
function viewUI() { const fp = ride.firstPerson; $('tView').textContent = fp ? '🧍' : '👀'; $('tView').title = (fp ? 'Nhìn từ sau lưng' : 'Nhìn bằng mắt') + ' (V)'; $('tView').setAttribute('aria-label', $('tView').title); }
function toggleView() { ride.setView(!ride.firstPerson); store.set('view', ride.firstPerson ? 'eye' : 'back'); viewUI(); stat('goc-nhin', true); }
$('tView').addEventListener('click', toggleView);
if (ride) viewUI();

/* ---------- nơi ghé qua ---------- */
const seen = new Set(store.get('seen', []).filter(id => PLACES.some(p => p.id === id)));
let here = null, bannerT = 0, cardFor = null, cardT = 0;
function banner(small, name) {
  $('bnSmall').textContent = small; $('bnName').textContent = name;
  const b = $('banner'); b.classList.add('on'); clearTimeout(bannerT); bannerT = setTimeout(() => b.classList.remove('on'), 3200);
}
function showPlace(p, force) {
  if (!p) return;
  banner(seen.has(p.id) ? 'GHÉ LẠI' : 'BẠN ĐANG Ở', p.icon + ' ' + p.name);
  if (!seen.has(p.id) || force) {
    $('cTag').textContent = seen.has(p.id) ? 'ĐÃ GHÉ' : `NƠI THỨ ${seen.size + 1} / ${PLACES.length}`;
    $('cName').textContent = p.icon + ' ' + p.name; $('cText').textContent = p.text;
    $('card').classList.remove('off'); cardFor = p.id;
    clearTimeout(cardT); cardT = setTimeout(() => $('card').classList.add('off'), 14000);
  }
  if (!seen.has(p.id)) {
    seen.add(p.id); store.set('seen', [...seen]); mini = drawMap(miniBase, false);
    if (seen.size === PLACES.length) { stat('ghe-het', true); setTimeout(() => banner('🎉 TUYỆT VỜI', 'Bạn đã ghé đủ ' + PLACES.length + ' cánh đồng hoa'), 3600); }
  }
  seenUI();
}
function seenUI() { $('hSeen').textContent = `Đã ghé ${seen.size}/${PLACES.length}`; }
seenUI();
$('card').querySelector('.x').addEventListener('click', () => $('card').classList.add('off'));
$('hSeen').addEventListener('click', () => openBig());

/* ---------- báo lối rẽ sắp tới ---------- */
let hintKey = '';
function hintUI(h) {
  const key = h ? h.name + h.side : '';
  if (key === hintKey) return; hintKey = key;
  const box = $('fork');
  if (!h) { box.classList.add('off'); return; }
  $('fLbl').textContent = (h.side > 0 ? '← ' : '') + 'Lối rẽ bên ' + (h.side > 0 ? 'trái' : 'phải') + (h.side < 0 ? ' →' : '');
  $('fOpts').textContent = h.name;
  box.classList.remove('off');
}

/* ---------- bản đồ ---------- */
const W = MAP.x1 - MAP.x0, H = MAP.z1 - MAP.z0;
function drawMap(cv, big, k = 1) {
  const g = cv.getContext('2d'), sx = cv.width / W, sz = cv.height / H, X = x => (x - MAP.x0) * sx, Z = z => (z - MAP.z0) * sz;
  g.fillStyle = '#a9c77a'; g.fillRect(0, 0, cv.width, cv.height);
  g.lineCap = 'round'; g.lineJoin = 'round';
  const line = e => { g.beginPath(); e.curve.getSpacedPoints(Math.ceil(e.len / 8)).forEach((p, i) => i ? g.lineTo(X(p.x), Z(p.z)) : g.moveTo(X(p.x), Z(p.z))); g.stroke(); };
  for (const e of EDGES) { g.strokeStyle = THEMES[e.theme].carpet; g.globalAlpha = .75; g.lineWidth = 34 * sx; line(e); }
  g.globalAlpha = 1; g.fillStyle = '#7fae5e'; g.beginPath(); g.arc(X(HILL.x), Z(HILL.z), 30 * sx, 0, Math.PI * 2); g.fill();
  for (const e of EDGES) { g.strokeStyle = '#f6ecd2'; g.lineWidth = Math.max(big ? 3 : 2, e.w * sx * 1.6); line(e); }
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const p of PLACES) {
    g.font = `${big ? Math.round(20 * k) : 22}px system-ui`; g.globalAlpha = seen.has(p.id) ? 1 : .55; g.fillText(p.icon, X(p.x), Z(p.z));
    if (big) { g.font = `800 ${Math.round(11 * k)}px Nunito,system-ui`; g.fillStyle = '#2b3726'; g.globalAlpha = 1; g.lineWidth = 3 * k; g.strokeStyle = 'rgba(255,255,255,.75)'; const ty = Z(p.z) + 17 * k, tx = p.name + (seen.has(p.id) ? ' ✓' : ''); g.strokeText(tx, X(p.x), ty); g.fillText(tx, X(p.x), ty); g.fillStyle = '#7fb0c8'; }
  }
  g.globalAlpha = 1;
  return { X, Z, sx, sz };
}
const miniCv = $('mini').querySelector('canvas'), miniBase = document.createElement('canvas');
miniBase.width = miniCv.width; miniBase.height = miniCv.height;
let mini = drawMap(miniBase, false);
function drawRider(g, m, st, size) {
  const x = m.X(st.pos.x), z = m.Z(st.pos.z);
  g.save(); g.translate(x, z); g.rotate(Math.PI - st.yaw);
  g.fillStyle = '#e9564a'; g.strokeStyle = '#fff'; g.lineWidth = size / 4;
  g.beginPath(); g.moveTo(0, -size); g.lineTo(size * .7, size * .8); g.lineTo(0, size * .4); g.lineTo(-size * .7, size * .8); g.closePath(); g.stroke(); g.fill();
  g.restore();
}
const bigCv = $('big').querySelector('canvas'), bigBase = document.createElement('canvas');
bigBase.width = bigCv.width; bigBase.height = bigCv.height;
let bigM = null;
function openBig() {
  if (!ride) return;
  $('big').hidden = false;
  const k = bigCv.width / Math.max(200, bigCv.getBoundingClientRect().width);
  bigM = drawMap(bigBase, true, k); bigM.k = k; stat('ban-do', true);
}
function closeBig() { $('big').hidden = true; }
function toggleBig() { $('big').hidden ? openBig() : closeBig(); }
$('tMap').addEventListener('click', toggleBig); $('mini').addEventListener('click', openBig);
$('bigX').addEventListener('click', closeBig);
$('big').addEventListener('click', e => { if (e.target === $('big')) closeBig(); });
bigCv.addEventListener('click', e => {
  const rc = bigCv.getBoundingClientRect();
  const x = MAP.x0 + (e.clientX - rc.left) / rc.width * W, z = MAP.z0 + (e.clientY - rc.top) / rc.height * H;
  // điểm gần nhất trên mạng đường
  let best = null;
  for (const ed of EDGES) {
    const n = Math.ceil(ed.len / 4);
    for (let k = 0; k <= n; k++) { const p = ed.curve.getPointAt(k / n), d = (p.x - x) ** 2 + (p.z - z) ** 2; if (!best || d < best.d) best = { d, e: ed, s: k / n * ed.len }; }
  }
  if (!best || best.d > 60 * 60) return;
  ride.jump(best.e.i, Math.min(best.e.len - 1, Math.max(1, best.s)), 1);
  ride.st.v = 0; here = null; closeBig(); stat('ban-do-di-toi', true);
});

/* ---------- mỗi khung hình ---------- */
let hudT = 0, lastHour = -1;
if (ride) ride.onFrame = r => {
  const st = r.st, now = performance.now();
  hintUI(started ? st.hint : null);
  windAt(st.v, started && Site.isMusicOn());
  if (now - hudT > 150) {
    hudT = now;
    $('hSpeed').firstChild.nodeValue = Math.round(st.v * 3.6);
    $('hOdo').textContent = st.odo < 1000 ? Math.round(st.odo) + ' m' : (st.odo / 1000).toFixed(2).replace('.', ',') + ' km';
    const h = r.hour; if (Math.abs(h - lastHour) > .01) {
      lastHour = h; const hh = Math.floor(h), mm = Math.floor((h - hh) * 60);
      $('hClock').textContent = (h >= 19 || h < 5 ? '🌙 ' : h >= 17 ? '🌇 ' : '☀️ ') + String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0');
      VILLAGE_MUSIC.night = (h >= 19.2 || h < 5) ? 1 : 0;
    }
    // vào vùng một nơi nào đó
    let near = null, nd = Infinity;
    for (const p of PLACES) { const d = Math.hypot(p.x - st.pos.x, p.z - st.pos.z); if (d < p.r && d < nd) { near = p; nd = d; } }
    if (started && near && near !== here) showPlace(near);
    if (near) here = near;
    else if (here && Math.hypot(here.x - st.pos.x, here.z - st.pos.z) > here.r * 1.4) {
      if (cardFor === here.id) $('card').classList.add('off');
      here = null;
    }
    if (!$('mini').hidden) {
      const g = miniCv.getContext('2d'); g.drawImage(miniBase, 0, 0); drawRider(g, mini, st, 12);
    }
  }
  if (!$('big').hidden && bigM) { const g = bigCv.getContext('2d'); g.drawImage(bigBase, 0, 0); drawRider(g, bigM, st, 9 * bigM.k); }
};

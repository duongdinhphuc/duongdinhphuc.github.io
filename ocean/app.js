/* Du lịch dưới biển: ghép cảnh 3D, các điểm dừng, đồng hồ lặn, đèn lặn, nhạc. */
import { STOPS } from './data.js';
import { CREATURES } from './creatures.js';
import { COLORS, colorLeft, fmtDepth, fmtPressure, fmtLight, fmtTemp } from './water.js';
import { SEA_MUSIC } from './music.js';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const stat = (n, once) => window.stat && window.stat('ocean/' + n, once);
const mobile = matchMedia('(max-width:760px), (pointer:coarse)').matches;

Site.init({ homeHref: '../', music: SEA_MUSIC });

$('sw').innerHTML = COLORS.map(c => `<i style="background:${c.css}" title="${c.name}" data-k="${c.k}"></i>`).join('');

function hasGL() { try { const c = document.createElement('canvas'); return !!c.getContext('webgl2'); } catch (e) { return false; } }
function fallback() {
  $('fbList').innerHTML = STOPS.map(s => `<li><small>${esc(fmtDepth(s.depth))}</small><h2>${esc(s.name)}</h2><p>${esc(s.text)}</p></li>`).join('');
  ['cv', 'intro', 'load', 'hud', 'card'].forEach(id => { const e = $(id); if (e) e.hidden = true; });
  $('fallback').hidden = false; stat('khong-3d', true);
}

let sea = null;
if (!hasGL()) fallback();
else {
  try {
    const { createOcean } = await import('./scene.js');
    sea = createOcean($('cv'), { mobile, onLow: () => stat('may-yeu', true), onFrame: hud, onPick: openInfo });
  } catch (e) { console.error(e); fallback(); }
}
if (sea) { $('load').classList.add('off'); setTimeout(() => $('load').remove(), 700); }

/* ---------- đồng hồ lặn ---------- */
let lastD = -1;
const sw = [...$('sw').children];
function hud(d) {
  if (Math.abs(d - lastD) < .05) return; lastD = d;
  $('hDepth').textContent = fmtDepth(d);
  $('hP').textContent = fmtPressure(d); $('hT').textContent = fmtTemp(d); $('hL').textContent = fmtLight(d);
  // màu còn thấy: ánh nắng đi xuống d mét rồi phản chiếu về mắt cách vài mét
  sw.forEach(e => { e.style.opacity = Math.max(.06, colorLeft(+e.dataset.k, d + 3)).toFixed(2); });
  $('torch').hidden = d < 2;
  const sub = d > 45;   // từ vách 40 m trở xuống là tàu lặn
  if (sub !== inSub) { inSub = sub; torchLabel(); }
}

/* ---------- điểm dừng ---------- */
let cur = 0, busy = false, torchOn = false, inSub = false, torchTouchedDeep = false;
$('dots').innerHTML = STOPS.map((s, i) => `<button type="button" class="dot" data-i="${i}" aria-label="${esc(s.name)}"></button>`).join('');
function show(i) {
  const s = STOPS[i];
  $('cDepth').textContent = fmtDepth(s.depth); $('cName').textContent = s.name; $('cText').textContent = s.text;
  $('cLife').innerHTML = (s.life || []).map(l => `<li><b>${esc(l.name)}.</b> ${esc(l.text)}</li>`).join('');
  $('cmp').innerHTML = i === STOPS.length - 1 ? compare() : '';
  const last = i === STOPS.length - 1;
  $('prev').disabled = i === 0; $('next').textContent = last ? '↑ Về mặt biển' : 'Lặn tiếp ↓';
  if (s.depth >= 40 && !torchOn && !torchTouchedDeep) setTorch(true);   // tàu lặn tự bật đèn pha khi xuống tầng tối
  [...$('dots').children].forEach((d, k) => d.setAttribute('aria-current', k === i ? 'step' : 'false'));
  $('card').classList.remove('off');
}
async function go(i) {
  if (!sea || i < 0 || i >= STOPS.length) return;
  const dd = Math.abs(STOPS[i].depth - STOPS[cur].depth);
  cur = i; busy = true; $('card').classList.add('off');
  await sea.goStop(i, Math.min(8000, 3000 + Math.log10(1 + dd) * 1100));
  busy = false; show(i); stat('diem/' + STOPS[i].id);
}
$('start').onclick = () => { $('intro').classList.add('off'); $('hud').hidden = false; show(0); stat('bat-dau', true); };
/* mở thẳng một điểm dừng bằng đường dẫn, vd. /ocean/#ran-san-ho */
const deep = STOPS.findIndex(s => '#' + s.id === location.hash);
if (sea && deep > 0) {
  $('intro').classList.add('off'); $('hud').hidden = false; cur = deep;
  sea.goStop(deep, 1).then(() => show(deep));
}
$('next').onclick = () => go(cur === STOPS.length - 1 ? 0 : cur + 1);
$('prev').onclick = () => go(cur - 1);
$('dots').onclick = e => { const b = e.target.closest('.dot'); if (b) go(+b.dataset.i); };
addEventListener('keydown', e => {
  if (infoOpen) return;
  if ($('intro').classList.contains('off') && !e.target.closest('input,textarea')) {
    if (e.key === 'ArrowDown' || e.key === 'PageDown') go(cur + 1);
    if (e.key === 'ArrowUp' || e.key === 'PageUp') go(cur - 1);
  }
});

/* ---------- đèn lặn (nông) / đèn pha tàu lặn (sâu) ---------- */
function torchLabel() {
  $('torch').setAttribute('aria-pressed', torchOn);
  $('torch').textContent = (inSub ? '💡 ' : '🔦 ') + (torchOn ? 'Tắt ' : 'Bật ') + (inSub ? 'đèn tàu' : 'đèn lặn');
}
function setTorch(on) { torchOn = on; sea && sea.setTorch(on); torchLabel(); }
$('torch').onclick = () => {
  setTorch(!torchOn); if (inSub) torchTouchedDeep = true;
  if (torchOn) stat('den-lan', true); else if (inSub) stat('tat-den-sau', true);
};

/* ---------- so sánh độ sâu (thẻ cuối) ---------- */
function compare() {
  const W = 300, max = 11000, X = d => 12 + d / max * (W - 24);
  const marks = [['Landmark 81 (461 m) nếu úp ngược', 461], ['Titanic', 3800], ['Everest (8.849 m) úp ngược', 8849], ['Đáy Challenger', 10935]];
  return `<svg viewBox="0 0 ${W} 112" role="img" aria-label="So sánh độ sâu">
    <rect x="12" y="20" width="${W - 24}" height="8" rx="4" fill="url(#cmpg)"/>
    <defs><linearGradient id="cmpg"><stop offset="0" stop-color="#3fc6e8"/><stop offset=".25" stop-color="#155a8a"/><stop offset="1" stop-color="#030a14"/></linearGradient></defs>
    ${marks.map(([n, d], k) => `<line x1="${X(d)}" y1="16" x2="${X(d)}" y2="${36 + k * 18}" stroke="#ffd36e" stroke-width="1.5"/>
      <text x="${Math.min(X(d), W - 8)}" y="${46 + k * 18}" fill="#d6ecf4" font-size="11" text-anchor="${d > 6000 ? 'end' : 'start'}">${esc(n)}</text>`).join('')}
    <text x="12" y="12" fill="#a3c4d2" font-size="10">0 m</text><text x="${W - 12}" y="12" fill="#a3c4d2" font-size="10" text-anchor="end">11.000 m</text>
  </svg>`;
}
$('cardMin').onclick = () => $('card').classList.toggle('min');

/* ---------- thẻ sinh vật: chạm vào một con trong cảnh ---------- */
let infoOpen = false, infoBack = null;
function openInfo(key, obj, idx) {
  if (!$('intro').classList.contains('off')) return;   // chưa bấm “Bắt đầu lặn” thì chưa mở thẻ
  const c = CREATURES[key]; if (!c) return;
  const has3d = obj && sea;
  $('info').classList.toggle('has3d', !!has3d);
  if (has3d) sea.showcase(obj, $('iCv'), idx); else if (sea) sea.hideShowcase();
  $('iName').textContent = c.name; $('iSci').textContent = c.sci; $('iSize').textContent = c.size;
  $('iDepth').textContent = c.depth; $('iFood').textContent = c.food; $('iText').textContent = c.text; $('iFactT').textContent = c.fact;
  const living = !/không phải sinh vật|thiết bị|rác/.test(c.sci);
  $('iKind').textContent = living ? 'Sinh vật biển' : 'Dưới đáy biển';
  $('iFacts').querySelectorAll('dt')[2].hidden = $('iFood').hidden = c.food === '—';
  infoBack = document.activeElement; infoOpen = true;
  $('info').hidden = false; requestAnimationFrame(() => { $('info').classList.add('on'); $('infoBg').classList.add('on'); });
  $('iClose').focus({ preventScroll: true });
  stat('sinh-vat/' + key);
}
function closeInfo() {
  if (!infoOpen) return; infoOpen = false;
  $('info').classList.remove('on'); $('infoBg').classList.remove('on');
  setTimeout(() => { if (!infoOpen) { $('info').hidden = true; sea && sea.hideShowcase(); } }, 260);
  if (infoBack && infoBack.focus) infoBack.focus({ preventScroll: true });
}
$('iClose').onclick = closeInfo; $('infoBg').onclick = closeInfo;
addEventListener('keydown', e => { if (e.key === 'Escape') closeInfo(); });


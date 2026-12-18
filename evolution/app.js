/* Trình chiếu phim: một đồng hồ duy nhất điều khiển cảnh 3D, phụ đề, thanh thời gian và thẻ loài. */
import * as THREE from 'three';
import { CHAPTERS, SPECIES, DURATION } from './data.js';
import { createClock, chapterAt, yearsAt, fmtYears, timelinePos, lineTimes, subtitleAt, voiceSchedule, smooth, clamp01 } from './film.js';
import { CLIPS } from './voice.js';
import { createLucy, LENGTH as LUCY_LEN } from './chapters/lucy.js';
import { createHabilis, LENGTH as HABILIS_LEN } from './chapters/habilis.js';
import { createIntro, LENGTH as INTRO_LEN } from './chapters/intro.js';
import { createAncestor, LENGTH as ANCESTOR_LEN } from './chapters/ancestor.js';
import { createFire, LENGTH as FIRE_LEN } from './chapters/fire.js';
import { createSpecies, LENGTH as SPECIES_LEN } from './chapters/species.js';
import { createCave, LENGTH as CAVE_LEN } from './chapters/cave.js';
import { createFarm, LENGTH as FARM_LEN } from './chapters/farm.js';
import { createSpeed, LENGTH as SPEED_LEN } from './chapters/speed.js';
import { createAI, LENGTH as AI_LEN } from './chapters/ai.js';
import { createGovernor } from '../universe/quality.js';

const $ = s => document.querySelector(s);
const lite = matchMedia('(pointer: coarse)').matches || innerWidth < 720;

/* ---------- Three.js ---------- */
const cv = $('#cv');
const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: !lite, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
const camera = new THREE.PerspectiveCamera(42, 1, 0.05, 1200);
const blank = new THREE.Scene(); blank.background = new THREE.Color('#050403');

/* cảnh đã dựng, theo id chương; chương chưa dựng hiện thẻ tiêu đề trên nền tối */
/* cảnh chỉ được tạo khi sắp cần (đỡ tốn bộ nhớ, trang mở nhanh hơn) */
const makers = {
  'mo-dau': [() => createIntro({ lite }), INTRO_LEN],
  'to-tien': [() => createAncestor({ lite }), ANCESTOR_LEN],
  'lua': [() => createFire({ lite }), FIRE_LEN],
  'nhieu-loai': [() => createSpecies({ lite }), SPECIES_LEN],
  'nhan-thuc': [() => createCave({ lite }), CAVE_LEN],
  'ruong-dong': [() => createFarm({ lite }), FARM_LEN],
  'tang-toc': [() => createSpeed({ lite }), SPEED_LEN],
  'ai': [() => createAI({ lite }), AI_LEN],
  'dung-thang': [() => createLucy({ lite }), LUCY_LEN],
  'cong-cu': [() => createHabilis({ lite }), HABILIS_LEN],
};
const built = {}, scenes = {};
function sceneFor(id) {
  if (!makers[id]) return null;
  if (!built[id]) {
    const c = built[id] = makers[id][0](), s = new THREE.Scene();
    s.add(c.scene); s.fog = c.fog; if (c.background) s.background = c.background; scenes[id] = s;
  }
  return built[id];
}

const gov = createGovernor({ max: Math.min(devicePixelRatio || 1, lite ? 1.5 : 2) });
let ratio = gov.feed(16);
let fixed = null;                                         // [rộng, cao] khi xuất ảnh hoặc video: bỏ qua cỡ cửa sổ
function resize() {
  if (fixed) return;
  renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.fov = camera.aspect < 0.8 ? 62 : 42;               // điện thoại dọc: mở rộng góc nhìn
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

/* ---------- dữ liệu phim ---------- */
const clock = createClock(DURATION);
const voice = voiceSchedule(CHAPTERS, CLIPS);
const voiced = new Set(voice.map(v => CHAPTERS[chapterAt(CHAPTERS, v.t0)].id));
const lines = [
  ...voice.map((v, i) => ({ s: v.s, t0: v.t0, t1: Math.min(v.t1 + 0.4, voice[i + 1]?.t0 ?? Infinity) })),
  ...CHAPTERS.flatMap(c => (c.say && !voiced.has(c.id) ? lineTimes(c.say, c.t0 + 2) : [])),
];
const end = i => (CHAPTERS[i + 1] ? CHAPTERS[i + 1].t0 : DURATION);

/* ---------- giao diện ---------- */
const ui = {
  fade: $('#fade'), title: $('#title'), card: $('#card'), sub: $('#sub'), year: $('#year'), needle: $('#needle'),
  guess: $('#guess'), note: $('#note'), wip: $('#wip'), play: $('#play'), bar: $('#bar'), fill: $('#fill'), time: $('#time'),
  chapters: $('#chapters'), list: $('#list'), start: $('#start'), endcard: $('#endcard'),
};

// vạch chia thanh thời gian (năm trước)
for (const [y, s] of [[7e6, '7 triệu'], [1e6, '1 triệu'], [1e5, '100.000'], [1e4, '10.000'], [1e3, '1.000'], [100, '100'], [0, 'Nay']]) {
  const t = document.createElement('span'); t.className = 'tick'; t.style.left = timelinePos(y) * 100 + '%'; t.textContent = s;
  $('#ticks').append(t);
}
// vạch chương trên thanh tua và danh sách chương
CHAPTERS.forEach((c, i) => {
  if (!c.title) return;
  const k = document.createElement('i'); k.style.left = (c.t0 / DURATION) * 100 + '%'; ui.bar.append(k);
  const b = document.createElement('button');
  b.type = 'button'; b.innerHTML = `<b>${i}</b><span>${c.title}</span>`;
  b.onclick = () => { go(c.t0); ui.chapters.close(); };
  ui.list.append(b);
});

const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
let lastCard = null, lastSub = '', inFade = 0, inWhite = 0;

function drawUI(t) {
  const i = chapterAt(CHAPTERS, t), c = CHAPTERS[i], τ = t - c.t0;
  // đen chuyển giữa hai chương
  ui.fade.style.opacity = Math.max(i === 0 ? 0 : 1 - smooth(τ / 1.2), smooth((t - end(i) + 1.0) / 1.0), inFade, inWhite);
  ui.fade.style.background = inWhite > 0 ? '#f4f6fb' : '';               // loé trắng khi chuyển sang kỷ nguyên AI
  // tiêu đề chương hiện 4 giây đầu
  ui.title.textContent = c.title;
  ui.title.style.opacity = c.title ? smooth((τ - 0.8) / 0.8) * (1 - smooth((τ - 4.5) / 0.8)) : 0;
  // thẻ loài
  const sp = c.sp ? SPECIES[c.sp] : null;
  if (sp !== lastCard) {
    lastCard = sp;
    if (sp) ui.card.innerHTML = `<b>${sp.name}</b>${sp.sci ? `<i>${sp.sci}</i>` : ''}<span>${[sp.h, sp.brain].filter(Boolean).join(' · ')}</span><small>${sp.when}</small>`;
  }
  ui.card.classList.toggle('on', !!sp && τ > 5 && τ < end(i) - c.t0 - 1.5);
  // ghi chú tư liệu
  const nt = (c.notes || []).find(([a, b]) => τ >= a && τ < b);
  if (nt && ui.note.textContent !== nt[2]) ui.note.textContent = nt[2];
  ui.note.classList.toggle('on', !!nt);
  // phụ đề
  const s = subtitleAt(lines, t);
  if (s !== lastSub) { lastSub = s; ui.sub.textContent = s; ui.sub.classList.toggle('on', !!s); }
  // thời gian
  const y = yearsAt(CHAPTERS, t);
  ui.year.textContent = c.id === 'ket' ? '' : c.guess ? 'Tương lai?' : fmtYears(y);
  ui.needle.style.left = timelinePos(c.guess ? -1 : y) * 100 + '%';
  ui.guess.classList.toggle('on', !!c.guess);
  ui.wip.classList.toggle('on', !makers[c.id] && c.id !== 'ket');
  ui.endcard.classList.toggle('on', c.id === 'ket');
  ui.fill.style.width = (t / DURATION) * 100 + '%';
  ui.time.textContent = `${mmss(t)} / ${mmss(DURATION)}`;
  ui.play.textContent = clock.playing ? '❚❚' : '▶';
  ui.play.setAttribute('aria-label', clock.playing ? 'Tạm dừng' : 'Xem');
}

function render(t) {
  const i = chapterAt(CHAPTERS, t), c = CHAPTERS[i], ch = sceneFor(c.id), nx = CHAPTERS[i + 1];
  if (nx && nx.t0 - t < 6) sceneFor(nx.id);                 // dựng sẵn cảnh của chương sau
  if (ch) {
    camera.up.set(0, 1, 0);                                   // chương AI có lúc đổi hướng này
    const r = ch.update(Math.min(t - c.t0, makers[c.id][1]), camera); inFade = r?.fade ?? 0; inWhite = r?.white ?? 0;   // chương có thể tự tối màn hình khi chuyển cảnh bên trong
    renderer.render(scenes[c.id], camera);
  } else renderer.render(blank, camera);
  drawUI(t);
}

/* ---------- âm thanh: giọng đọc từng câu + nhạc nền từng chương, phát bằng Web Audio, bám theo đồng hồ phim ---------- */
const AC = window.AudioContext || window.webkitAudioContext;
const ac = AC ? new AC() : null, buf = {};
const score = CHAPTERS.map((c, i) => ({ file: 'nhac:' + c.id, a: 0, t0: c.t0, t1: end(i), b: end(i) - c.t0 }));
const duckOf = q => voice.filter(v => v.t0 >= q.t0 && v.t0 < q.t1).map(v => [v.t0 - q.t0, v.t1 - q.t0]);
const load = q => (buf[q.file] ??= (q.file.startsWith('nhac:')
  ? import('./score.js').then(m => m.renderScore(q.file.slice(5), q.b, duckOf(q)))
  : fetch(`audio/${q.file}.mp3`).then(r => r.arrayBuffer()).then(d => ac.decodeAudioData(d))
).then(x => (buf[q.file] = x), () => null));
let muted = localStorage.getItem('evo-muted') === '1';
const tracks = [[voice, 1], [score, 0.55]].map(([list, vol]) => {
  const out = ac?.createGain(); if (out) { out.gain.value = vol; out.connect(ac.destination); }
  return { list, out, cur: null };                                    // cur: đoạn đang phát {q, src, at}
});
function syncTrack(k, t) {
  const q = clock.playing && !muted ? k.list.find(q => t >= q.t0 && t < q.t1) : null;
  const heard = k.cur && k.cur.q === q ? ac.currentTime - k.cur.at : NaN;   // vị trí đang phát, tính theo giờ phim
  if (q && Math.abs(heard - (t - q.t0)) < 0.3) return;                     // vẫn đúng nhịp
  if (k.cur) { try { k.cur.src.stop(); } catch {} k.cur = null; }
  const b = q && buf[q.file];
  if (!(b instanceof AudioBuffer)) { if (q) load(q); return; }
  const off = t - q.t0, src = ac.createBufferSource();
  src.buffer = b; src.connect(k.out); src.start(0, q.a + off, q.b - q.a - off);
  k.cur = { q, src, at: ac.currentTime - off };
}
const syncAudio = t => { if (ac?.state === 'running') for (const k of tracks) syncTrack(k, t); };
// tải (hoặc dựng nhạc) trước cho đoạn đang xem và các đoạn sắp tới
const warm = t => { if (ac) for (const k of tracks) for (const q of k.list) if (q.t1 > t && q.t0 < t + 45) load(q); };
// trình duyệt (nhất là Safari trên iPhone) chỉ cho phát tiếng sau một cú chạm
const unlock = () => {
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}   // iPhone: vẫn có tiếng khi gạt nút im lặng
  if (ac && ac.state !== 'running') ac.resume();
};
/* Khi đã có tiếng, giờ phim bám theo đồng hồ âm thanh: máy khựng (lần đầu dựng cảnh, tải tiếng) thì hình bỏ vài khung
   để theo kịp, còn tiếng chạy liền không bị cắt rồi phát lại. Chưa có tiếng thì đi theo thời gian giữa hai khung hình. */
let anchor = null;                                       // { a: giờ âm thanh, t: giờ phim } lúc bắt đầu bám
function tickClock(dt) {
  if (!clock.playing || ac?.state !== 'running') { anchor = null; return clock.tick(dt); }
  if (!anchor || Math.abs(clock.t - anchor.last) > 1e-6) anchor = { a: ac.currentTime, t: clock.t };   // vừa bấm chạy, tua, hoặc mới có tiếng
  const t = Math.min(DURATION, anchor.t + (ac.currentTime - anchor.a));
  clock.seek(t); if (t >= DURATION) clock.pause();
  anchor.last = clock.t; return t;
}

/* ---------- vòng lặp ---------- */
let prev = performance.now(), hold = false;             // hold: đang xem thử một góc máy, không vẽ đè
function loop(now) {
  const dt = (now - prev) / 1000; prev = now;
  if (clock.playing) {
    const r = gov.feed(dt * 1000); if (r !== ratio) { ratio = r; resize(); }
  }
  if (!hold) { const t = tickClock(dt); render(t); syncAudio(t); if (Math.floor(now / 2000) !== Math.floor((now - dt * 1000) / 2000)) warm(t); }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

/* ---------- điều khiển ---------- */
function go(t) { unlock(); warm(t); hold = false; clock.seek(t); clock.play(); ui.start.hidden = true; }
const toggle = () => { unlock(); hold = false; clock.playing ? clock.pause() : clock.play(); ui.start.hidden = true; };
ui.play.onclick = toggle;
cv.onclick = () => { if (ui.start.hidden && !revealTap) toggle(); };
$('#fromStart').onclick = () => go(0);
$('#replay').onclick = () => go(0);
$('#toStart').onclick = () => { hold = false; clock.pause(); clock.seek(0); ui.start.hidden = false; };   // về màn có nút "Bắt đầu xem"
$('#menu').onclick = () => ui.chapters.showModal();
$('#closeList').onclick = () => ui.chapters.close();
const snd = $('#snd');
const drawSnd = () => { snd.textContent = muted ? '🔇' : '🔊'; snd.setAttribute('aria-label', muted ? 'Bật tiếng' : 'Tắt tiếng'); };
snd.onclick = () => { unlock(); muted = !muted; localStorage.setItem('evo-muted', muted ? '1' : '0'); drawSnd(); };
drawSnd();
/* toàn màn hình: dùng API của trình duyệt; nơi không cho (iPhone, khung nhúng) thì chuyển sang chế độ xem gọn:
   ẩn nút và thanh điều khiển, chạm hoặc rê chuột để hiện lại vài giây */
const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
const immersive = on => { document.body.classList.toggle('immersive', on); peekUI(); };
let uiTimer = 0;
function peekUI() {
  document.body.classList.add('show-ui'); clearTimeout(uiTimer);
  uiTimer = setTimeout(() => document.body.classList.remove('show-ui'), 2500);
}
addEventListener('pointermove', () => document.body.classList.contains('immersive') && peekUI());
let revealTap = false;                                         // chạm đầu tiên khi đang ẩn: chỉ hiện nút, không dừng phim
addEventListener('pointerdown', () => {
  const b = document.body.classList; revealTap = b.contains('immersive') && !b.contains('show-ui');
  if (b.contains('immersive')) peekUI();
}, true);
$('#full').onclick = async () => {
  if (fsEl()) return (document.exitFullscreen || document.webkitExitFullscreen).call(document);
  if (document.body.classList.contains('immersive')) return immersive(false);
  const el = document.documentElement, req = el.requestFullscreen || el.webkitRequestFullscreen;
  try { if (!req) throw 0; await Promise.race([req.call(el), new Promise(r => setTimeout(r, 700))]); } catch {}
  if (!fsEl()) immersive(true);                                   // bị chặn, bị từ chối hoặc không trả lời
};
const drawFull = () => { const on = !!fsEl() || document.body.classList.contains('immersive'); $('#full').textContent = on ? '⤡' : '⛶'; $('#full').setAttribute('aria-label', on ? 'Thoát toàn màn hình' : 'Toàn màn hình'); };
for (const ev of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(ev, drawFull);
new MutationObserver(drawFull).observe(document.body, { attributes: true, attributeFilter: ['class'] });
const seekAt = e => { const r = ui.bar.getBoundingClientRect(); clock.seek(clamp01((e.clientX - r.left) / r.width) * DURATION); };
ui.bar.onpointerdown = e => { seekAt(e); ui.bar.setPointerCapture(e.pointerId); ui.bar.onpointermove = seekAt; };
ui.bar.onpointerup = () => { ui.bar.onpointermove = null; };
addEventListener('keydown', e => {
  if (e.target.closest('input,textarea') || ui.chapters.open) return;
  if (e.code === 'Space') { e.preventDefault(); toggle(); }
  if (e.code === 'ArrowRight') clock.seek(clock.t + 5);
  if (e.code === 'ArrowLeft') clock.seek(clock.t - 5);
});
document.addEventListener('visibilitychange', () => { if (document.hidden) clock.pause(); });

/* lúc xuất video (giai đoạn sau): trình duyệt tự động gọi film.frame(t) cho từng khung */
window.film = {
  duration: DURATION,
  voice,                                                    // lịch giọng đọc, để ghép tiếng khi xuất MP4
  score,                                                    // nhạc nền từng chương (score.js renderScore)
  canvas: cv,
  // khoá cỡ khung hình (xuất ảnh chia sẻ, video 1080p); gọi không tham số để trả về theo cửa sổ
  size(w, h) {
    fixed = w ? [w, h] : null;
    if (!fixed) return resize();
    renderer.setPixelRatio(1); renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.fov = 42; camera.updateProjectionMatrix();
  },
  frame(t) { hold = false; clock.pause(); clock.seek(t); ui.start.hidden = true; render(t); },
  // xem thử từ một góc máy tuỳ ý (dùng khi chỉnh cảnh)
  peek(t, eye, look) {
    this.frame(t); camera.position.set(...eye); camera.lookAt(...look);
    const c = CHAPTERS[chapterAt(CHAPTERS, t)]; if (scenes[c.id]) renderer.render(scenes[c.id], camera);
    hold = true;
  },
};

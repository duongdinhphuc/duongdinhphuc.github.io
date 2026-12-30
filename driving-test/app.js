/* Trang tập lái sa hình: bàn phím, vô lăng cảm ứng, công tắc trên xe, giọng đọc, vòng chạy chính, thi thử, tập từng bài, lái mẫu và phần xem lại. */
import { CAR, CARS, CAR_ID, SPEC, RANGE, customCar, WHEELS, newCar, roll, drive, wheelBoxes, steerText, steerKey, selfCenter, softGas, softBrake, clamp } from './car.js';
import { EXERCISES, DANGER, PARTS, TOTAL, byId, startPose, poseLocal, onKerb, height, lampLeft } from './course.js';
import { createJudge } from './judge.js';
import { SAMPLES, samplePath, partPose, createDriver } from './samples.js';
import { remember, advice } from './coach.js';
import { createSound } from './sound.js';
import { drawReview, summary, clock } from './review.js';

const $ = id => document.getElementById(id);
const stat = (n, once) => window.stat && window.stat('driving-test/' + n, once);
const mobile = matchMedia('(max-width:760px), (pointer:coarse)').matches;
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('driving-test.' + k)) ?? d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('driving-test.' + k, JSON.stringify(v)); } catch (e) {} } };
Site.init({ homeHref: '../', noMusic: true });      // không nhạc nền để nghe rõ tiếng báo lỗi

/* ---------- âm báo ---------- */
let ac = null; const engine = createSound();
const openAudio = () => { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running') ac.resume(); } catch (e) {} };
function tone(list) {
  try {
    openAudio();
    list.forEach(([f, at, len, type = 'sine']) => { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at; o.type = type; o.frequency.value = f; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.16, t + .015); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len + .02); });
  } catch (e) {}
}
const ding = () => tone([[880, 0, .5], [1175, .16, .7]]), buzz = () => tone([[196, 0, .28, 'square']]);

const alarm = () => tone([0, .25, .5, .75, 1, 1.25].map(t => [t % .5 ? 740 : 988, t, .2, 'square'])), tick = on => tone([[on ? 1500 : 1100, 0, .03, 'triangle']]);

/* giọng đọc: dùng giọng tiếng Việt có sẵn trong máy; máy không có thì chỉ hiện chữ */
let voiceOn = store.get('voice', true), vi = null;
const synth = window.speechSynthesis, findVoice = () => { try { vi = synth.getVoices().find(v => /^vi/i.test(v.lang)) || null; } catch (e) {} };
if (synth) { findVoice(); synth.addEventListener && synth.addEventListener('voiceschanged', findVoice); }
function speak(text, cut = false) { if (!voiceOn || !vi || !text) return; try { if (cut) synth.cancel(); const u = new SpeechSynthesisUtterance(text); u.voice = vi; u.lang = vi.lang; u.rate = 1.05; synth.speak(u); } catch (e) {} }
/* nút phải bấm được khi ngón khác đang giữ phanh hoặc vô lăng: iPhone không phát click lúc có hai ngón, nên ăn ngay khi chạm */
const tap = (b, f) => {
  let t = -1e9;
  b.addEventListener('pointerdown', e => { if (e.button) return; t = performance.now(); f(); });
  b.addEventListener('click', e => { if (e.detail === 0 || performance.now() - t > 1500) f(); });      // bàn phím, trình đọc màn hình
};
/* iPhone chỉ cho đọc sau khi người dùng chạm: đọc một câu rỗng ngay lúc bấm nút vào bài */
const unlock = () => { try { if (vi && !synth.speaking) { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; synth.speak(u); } } catch (e) {} };
/* giữ màn hình sáng khi đang lái, vì lúc dừng chờ không chạm vào máy */
let lockS = null;
async function awake(on) { try { if (on && !lockS && navigator.wakeLock) { lockS = await navigator.wakeLock.request('screen'); lockS.addEventListener('release', () => { lockS = null; }); } else if (!on && lockS) { lockS.release(); lockS = null; } } catch (e) {} }
const buzzHand = ms => { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {} };
const hush = () => { try { synth.cancel(); } catch (e) {} };

let toastT = 0;
function toast(text, kind = '', ms = 1900) { const t = $('toast'); t.textContent = text; t.className = 'glass on ' + kind; clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), ms); }

let sc = null;
try {
  if (!document.createElement('canvas').getContext('webgl2')) throw new Error('no webgl2');
  const { createScene } = await import('./scene.js');
  sc = await createScene($('cv'), { mobile, onLow: () => stat('may-yeu', true), mirrorEls: { L: $('mL'), R: $('mR'), C: $('mC'), M: $('mM') } });
} catch (e) { console.error(e); $('fallback').hidden = false; stat('khong-3d', true); }
/* giữ tấm che tới khi cảnh sẵn sàng, để không ai bấm vào một sân còn trống */
const uncover = () => sc?.busy ? setTimeout(uncover, 100) : $('load').remove(); uncover();
if (sc) run();

function run() {
  let car = newCar(startPose(byId('doc'))), judge = createJudge(), mode = 'free', id = null, part = null, logged = true, driver = null, paused = true, guideOn = store.get('guide', true), step = 0, stops = [], tip = '', speed = 1;
  const held = new Set(), touch = { gas: false, brake: false }; let gas = 0, brake = 0, center = false, blink = 0, turned = false, keyT = 0, idle = 0;
  /* trợ giúp lái, đổi được trong danh sách bài */
  const help = { center: true, map: true, dist: true, sound: true, ...store.get('help', {}) };
  const sky = { night: false, rain: false, ...store.get('sky', {}) };
  const demo = () => !!driver, parkStep = () => { const e = judge.ex; return e && SAMPLES[e.id] ? e : null; };

  /* ---------- bắt đầu một lượt: mode là 'exam' (thi thử), 'one' (một bài) hoặc 'free' ---------- */
  /* p là số thứ tự của đoạn khó cần tập riêng, null là tập cả bài */
  function start(m, which = null, show = false, p = null) {
    keepLog(); openAudio(); mode = m; id = which; part = p; const piece = p == null ? null : PARTS[which][p]; const list = m === 'exam' ? EXERCISES : m === 'one' ? [byId(id)] : [], first = list[0];
    car = newCar({ ...(piece ? partPose(id, piece) : first ? startPose(first) : { x: 8, y: -1.75, h: 0 }), belt: !(first && first.kind === 'start'), wet: sky.rain });
    gas = brake = 0; center = false; held.clear(); step = piece && typeof piece.at === 'number' ? piece.at + 1 : 0; tip = ''; speed = 1; hush(); unlock(); awake(true); $('toast').classList.remove('on'); $('alarm').hidden = true;
    judge = createJudge(list, onEvent, { exam: m === 'exam', lamp0: m === 'exam' ? Math.random() * 50 : 30, part: piece }); paused = false; logged = show || m === 'free';
    stops = m === 'one' && SAMPLES[id] ? samplePath(id).filter(p => p.end) : [];
    driver = show ? createDriver(m === 'exam' ? null : id, car, judge, (_, k) => { step = k; }) : null;
    stat((show ? 'xem-mau-' : 'tap-') + (m === 'exam' ? 'thi-thu' : id || 'tu-do') + (piece ? '-doan-' + (p + 1) : ''));
    for (const k of ['menu', 'review']) $(k).hidden = true;
    for (const k of ['tools', 'hud', 'ctrl']) $(k).hidden = false;
    $('tFast').hidden = !show; $('tFast').setAttribute('aria-pressed', false); $('tGuide').hidden = m !== 'one' || show;
    document.body.classList.toggle('map', help.map && m !== 'exam'); applyGuide(); setView('seat');
    if (show) return;
    if (first && first.kind === 'start') { speak('Thắt dây an toàn, chuẩn bị xuất phát.', true); toast('Thắt dây an toàn, giữ phanh, chuyển sang số D', '', 3600); }
    else toast(`Giữ phanh, chuyển sang số ${piece && typeof piece.at === 'number' && SAMPLES[which][piece.at + 1][1] < 0 ? 'R' : 'D'} rồi nhả phanh`, '', 3200);
  }
  const again = () => { if (!paused || rst) start(mode, id, demo(), part); };
  /* ghi lỗi của lượt vừa lái vào máy để gợi ý bài nên tập; lượt bỏ dở mà có lỗi cũng tính */
  const getLog = () => { const l = store.get('log', []); return Array.isArray(l) ? l.filter(r => r && Array.isArray(r.f)) : []; };
  function keepLog() { if (logged) return; logged = true; store.set('log', remember(getLog(), judge.st, part)); }
  function menu() {
    keepLog();
    paused = true; driver = null; rst = null; hush(); awake(false); $('alarm').hidden = true; $('menu').hidden = false; $('review').hidden = true; for (const k of ['tools', 'hud', 'ctrl', 'step', 'dist']) $(k).hidden = true; distShown = '';
    const rec = store.get('rec', {}), ex = store.get('exam', { n: 0, pass: 0, best: 0 });
    $('examNote').textContent = ex.n ? `Đã thi ${ex.n} lượt, đạt ${ex.pass}.${ex.best ? ` Điểm cao nhất ${ex.best}.` : ''}` : '18 phút, 100 điểm, từ 80 điểm là đạt. Có tình huống nguy hiểm bất ngờ.';
    $('voiceNote').hidden = !!vi || !synth;
    $('list').innerHTML = [...EXERCISES, DANGER].map(e => { const r = rec[e.id]; return `<div class="ex"><div><h2>${e.no ? `<i>${e.no}</i>` : '<i>!</i>'}${e.name}</h2><span>${r ? `Đã tập ${r.n} lượt · ` + (r.best == null ? 'chưa lượt nào đạt' : r.best ? 'tốt nhất: mất ' + r.best + ' điểm' : 'tốt nhất: không lỗi') : e.short}</span></div><button class="btn" type="button" data-demo="${e.id}" aria-label="Xem mẫu ${e.name}">Mẫu</button><button class="btn pri" type="button" data-go="${e.id}" aria-label="Tập ${e.name}">Tập</button>${PARTS[e.id] ? `<div class="parts"><span>Tập riêng:</span>${PARTS[e.id].map((p, i) => `<button type="button" data-go="${e.id}" data-part="${i}">${p.name}</button>`).join('')}</div>` : ''}</div>`; }).join('');
    const weak = advice(getLog()), low = t => t[0].toLowerCase() + t.slice(1); $('coach').hidden = !weak.length;
    $('weak').innerHTML = weak.map(w => { const e = byId(w.e), p = w.part == null ? null : PARTS[w.e][w.part]; return `<div class="ex"><div><h2>${e.name}${p ? ': ' + low(p.name) : ''}</h2><span>${w.runs} lượt gần đây${w.outs ? `, ${w.outs} lượt bị loại` : ''}. Hay gặp nhất: ${low(w.text)}${w.times > 1 ? ` (${w.times} lần)` : ''}.</span></div><button class="btn pri" type="button" data-go="${w.e}" ${p ? `data-part="${w.part}"` : ''} aria-label="Tập ${e.name}">Tập</button></div>`; }).join('');
  }
  function onEvent(type, d) {
    if (type === 'alarm') { $('alarm').hidden = false; $('alarmT').textContent = 'Phanh dừng xe, bật đèn khẩn cấp' + (mobile ? '' : ' (H)'); alarm(); buzzHand([200, 100, 200]); speak('Nguy hiểm!', true); return; }
    if (type === 'alarm-off') { $('alarm').hidden = true; toast('Hết báo nguy hiểm. Tắt đèn khẩn cấp rồi đi tiếp.', '', 3000); speak('Hết tình huống nguy hiểm.', true); return; }
    if (type === 'enter') { if (d.no && mode === 'exam') { ding(); speak(`Bài số ${d.no}. ${d.name.replace(':', ',')}.`); toast(`Bài ${d.no}: ${d.name}`, '', 2400); } else if (d.limit && !demo()) toast('Vào bài, bắt đầu tính giờ'); }
    else if (type === 'go') { ding(); speak('Xuất phát!', true); toast('Xuất phát!', 'ok'); }
    else if (type === 'lamp-off') { ding(); if (!demo()) toast('Đèn xanh đã tắt'); }
    else if (type === 'good') { ding(); toast(d, 'ok'); }
    else if (type === 'parked') { ding(); toast('Xe đã vào hết chuồng. Giờ lái ra.', 'ok', 2600); speak('Xe đã vào chuồng.'); }
    else if (type === 'next') { if (mode === 'exam') speak(d.way + '.'); }
    if (demo()) return;
    if (type === 'fault') { buzz(); buzzHand(120); if (d.points) { toast(`${d.text} · trừ ${d.points}`, 'bad', 2600); speak(`${d.text}. Trừ ${d.points} điểm.`, d.points >= 10); } }
    else if (type === 'fail') { if (mode === 'exam') return; buzz(); toast(d + '. Khi thi thật là bị loại.', 'bad', 4200); speak(d + '. Bị loại.', true); }
    else if (type === 'done') finish(d);
  }

  /* ---------- kết quả ---------- */
  let rst = null, sel = null;
  function finish(st) {
    paused = true; rst = st; keepLog(); awake(false); $('alarm').hidden = true; if (!st.failed) ding(); const exam = mode === 'exam', score = Math.max(0, 100 - st.lost);
    stat((st.failed ? 'hong-' : 'xong-') + (exam ? 'thi-thu' : id));
    if (exam) { const r = store.get('exam', { n: 0, pass: 0, best: 0 }); r.n++; if (!st.failed) { r.pass++; r.best = Math.max(r.best, score); } store.set('exam', r); speak(st.failed ? `Không đạt. ${st.failed}.` : `Đạt. ${score} điểm.`, true); }
    else if (part == null) { const rec = store.get('rec', {}), r = rec[id] || { n: 0, best: null }; r.n++; if (!st.failed) r.best = r.best == null ? st.lost : Math.min(r.best, st.lost); rec[id] = r; store.set('rec', rec); }
    $('rTitle').textContent = exam ? (st.failed ? 'Chưa đạt' : `Đạt: ${score} điểm`) : `${byId(id).name}${part == null ? '' : ', ' + PARTS[id][part].name.toLowerCase()}: ` + (st.failed ? 'chưa đạt' : st.lost ? `mất ${st.lost} điểm` : 'không lỗi'); $('rTitle').className = st.failed || (!exam && st.lost) ? 'badt' : 'okt';
    $('rEx').hidden = !exam;
    if (exam) $('rEx').innerHTML = '<button type="button" data-i="-1">Cả sân</button>' + EXERCISES.map((e, i) => { const m = st.marks[i], lost = st.faults.filter(f => f.i === i).reduce((s, f) => s + f.points, 0), out = st.failAt === i; return `<button type="button" data-i="${i}" ${m ? '' : 'disabled'} class="${out || lost ? 'no' : m ? 'yes' : ''}">${e.no}. ${e.name}<b>${out ? 'loại' : !m ? '–' : lost ? '−' + lost : '✓'}</b></button>`; }).join('');
    $('review').hidden = false; for (const k of ['tools', 'ctrl', 'step', 'hud']) $(k).hidden = true;
    pick(exam ? -1 : 0);
  }
  /* chọn xem cả sân (−1) hay một bài */
  function pick(i) {
    const st = rst, ex = i < 0 ? null : st.list[i], m = ex && (st.marks[i] || {}), one = mode === 'one', pad = 25;
    sel = { ex, from: one || !ex ? 0 : Math.max(0, m.r0 - pad), to: one || !ex ? st.trail.length : Math.min(st.trail.length, (m.r1 ?? st.trail.length) + pad) };
    const s = summary(ex, st, sel.from, sel.to), li = (el, a, none) => $(el).replaceChildren(...(a.length ? a : [none]).map(t => { const e = document.createElement('li'); e.textContent = t; return e; })), faults = s.faults.filter((_, k) => !ex || one || st.faults[k].i === i);
    const secs = ex ? (m.t1 ?? st.total) - (m.t0 ?? 0) : st.total;
    $('rSub').textContent = [st.failed, s.park, ex ? `Thời gian trong bài ${clock(secs)}` + (one ? `, đổi chiều tiến lùi ${st.moves} lần.` : '.') : `Tổng thời gian ${clock(secs)}, mất ${st.lost} điểm.`].filter(Boolean).join('. ').replace(/\.\./g, '.');
    li('rF', faults.map(f => `${f.t} · ${f.text}` + (f.points ? ` (−${f.points})` : '')), 'Không có lỗi nào'); li('rM', s.marks, 'Không đánh lái'); $('rMs').hidden = !ex; $('rsL').hidden = !ex; $('rKey').hidden = !ex;
    document.querySelectorAll('#rEx button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.i === i));
    $('rt').min = sel.from; $('rt').max = sel.to - 1; $('rt').value = sel.to - 1; paint();
  }
  $('rEx').onclick = e => { const b = e.target.closest('button'); if (b) pick(+b.dataset.i); };
  const paint = () => { if (rst && sel && !$('review').hidden) drawReview($('rv'), sel.ex, rst, +$('rt').value, $('rs').checked, sel.from, sel.to); };
  $('rt').oninput = $('rs').onchange = paint;

  /* ---------- lời nhắc: bài ghép xe theo từng bước, bài khác theo vị trí xe; khi thi chỉ nhắc đường đi ---------- */
  function applyGuide() { sc.guide(demo() ? id || 'all' : mode === 'one' && guideOn ? id : null); $('tGuide').setAttribute('aria-pressed', guideOn); showStep(); }
  function showStep() {
    let head = '', text = ''; const e = judge.ex, st = judge.st;
    if (e && mode === 'exam' && st.phase === 'approach') { head = `Tiếp theo: bài ${e.no}`; text = `${e.way}. ${e.name}.`; }
    else if (e && (demo() || (mode === 'one' && guideOn))) {
      if (SAMPLES[e.id]) { const s = SAMPLES[e.id]; head = `Bước ${step + 1}/${s.length}`; text = s[Math.min(step, s.length - 1)][2]; }
      else { const L = poseLocal(e.P, car), fx = L.x + Math.cos(L.h) * CAR.front; head = e.name; text = (e.tips.filter(t => fx >= t[0]).at(-1) || e.tips[0])[1]; if (e.kind === 'track' && L.y > 6) text = e.tips[2][1]; if (e.kind === 'curve' && L.y > 7) text = 'Sang cua phải: đánh lái sớm, giữ đầu xe bám phía ngoài (bên trái).'; }
    }
    if (tip === head + text) return; tip = head + text; $('step').hidden = !text; $('sNo').textContent = head; $('sText').textContent = text;
    $('sPrev').hidden = $('sNext').hidden = demo() || mode === 'exam' || !parkStep();
  }
  const goStep = d => { step = clamp(step + d, 0, Math.max(0, stops.length - 1)); };
  $('sPrev').onclick = () => goStep(-1); $('sNext').onclick = () => goStep(1);
  function setView(v) { sc.setView(v); document.body.classList.toggle('seat', v === 'seat'); sc.resize(); }
  const nextView = () => setView({ seat: 'chase', chase: 'top', top: 'seat' }[sc.view]);
  const toggleGuide = () => { if (mode === 'one' && !driver) { guideOn = !guideOn; store.set('guide', guideOn); applyGuide(); } };

  /* ---------- công tắc trên xe ---------- */
  function sw(k) {
    if (driver) return;
    if (k === 'belt') { car.belt = !car.belt; tone([[car.belt ? 900 : 500, 0, .07, 'triangle']]); }
    else if (k === 'haz') { car.haz = !car.haz; blink = 0; }
    else { car.sig = car.sig === k ? null : k; turned = false; blink = 0; }
  }
  document.querySelectorAll('#sig button').forEach(b => { tap(b, () => sw(b.dataset.s)); });
  const setVoice = () => { voiceOn = !voiceOn; store.set('voice', voiceOn); if (!voiceOn) hush(); $('tVoice').setAttribute('aria-pressed', voiceOn); };
  $('tVoice').onclick = setVoice; voiceOn = !voiceOn; setVoice();
  $('tFast').onclick = () => { speed = speed === 1 ? 4 : 1; $('tFast').setAttribute('aria-pressed', speed > 1); };

  /* ---------- trợ giúp lái ---------- */
  const setHelp = (k, v) => { help[k] = v; store.set('help', help); $('h-' + k).checked = v; document.body.classList.toggle('map', help.map && mode !== 'exam'); sc.resize(); };
  for (const k in help) { const el = $('h-' + k); if (el) { el.checked = help[k]; el.onchange = () => setHelp(k, el.checked); } }
  /* còn bao xa tới vạch dừng, tính từ cản trước; thi thử thì không hiện */
  function distText() {
    const e = judge.ex; if (!help.dist || mode === 'exam' || !e || !(e.kind === 'stop' || e.kind === 'hill' || e.kind === 'cross' && judge.lamp() !== 'green')) return '';
    const L = poseLocal(e.P, car), fx = L.x + Math.cos(L.h) * CAR.front;
    if (fx < -9 || fx > 2.5 || Math.cos(L.h) < .6 || Math.abs(L.y) > 5) return '';
    return fx > 0 ? 'Quá vạch rồi' : fx >= -.5 ? `Dừng ở đây, còn ${Math.round(-fx * 100)} cm` : `Còn ${(-fx).toFixed(1).replace('.', ',')} m tới vạch`;
  }

  /* ---------- cần số ---------- */
  function gear(g, late) {
    if (driver || g === car.gear) return;
    if (Math.abs(car.v) > .15) return toast('Đạp phanh cho xe dừng hẳn rồi mới đổi số');
    if (brake < .3 && !touch.brake && !late) return void setTimeout(gear, 150, g, true);   // hai ngón chạm cùng lúc: Safari có thể báo số trước, phanh sau
    if (brake < .3 && !touch.brake) return toast('Giữ phanh khi chuyển số');
    car.gear = g; car.v = 0;
  }
  document.querySelectorAll('#gears button').forEach(b => { tap(b, () => gear(b.dataset.g)); });

  /* ---------- chân ga, chân phanh, vô lăng cảm ứng ---------- */
  for (const k of ['gas', 'brake']) {
    const el = $(k); const set = on => { touch[k] = on; el.classList.toggle('on', on); };
    el.addEventListener('pointerdown', e => { e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (x) {} set(true); });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(t, () => set(false));
    el.addEventListener('contextmenu', e => e.preventDefault());
  }
  const wh = $('wheel'); let grab = null;
  const ang = e => { const r = wh.getBoundingClientRect(); return Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2) * 180 / Math.PI; };
  wh.addEventListener('pointerdown', e => { if (driver) return; e.preventDefault(); try { wh.setPointerCapture(e.pointerId); } catch (x) {} grab = { id: e.pointerId, a: ang(e) }; center = false; });
  wh.addEventListener('pointermove', e => { if (!grab || grab.id !== e.pointerId) return; const a = ang(e); let d = a - grab.a; d -= Math.round(d / 360) * 360; grab.a = a;
    const r = wh.getBoundingClientRect(); if (Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2) < r.width * .14) return;      // ngón tay lướt qua tâm thì góc nhảy lung tung
    d *= 1 + Math.min(.7, Math.abs(d) / 14);                                    // xoay chậm thì đúng góc tay, xoay nhanh thì ăn nhiều hơn
    car.steer = clamp(car.steer - d, -CAR.lock, CAR.lock); });
  for (const t of ['pointerup', 'pointercancel']) wh.addEventListener(t, () => { grab = null; if (Math.abs(car.steer) < 10) car.steer = 0; });
  $('wText').onclick = () => { if (!driver) center = true; };

  /* ---------- bàn phím ---------- */
  const KEY = { ArrowUp: 'gas', KeyW: 'gas', ArrowDown: 'brake', KeyS: 'brake', Space: 'brake', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (paused) { if (e.code === 'Escape' && !$('review').hidden) menu(); return; }
    if (KEY[e.code]) { e.preventDefault(); held.add(e.code); if (KEY[e.code] === 'left' || KEY[e.code] === 'right') center = false; return; }
    if (e.repeat) return;
    const act = { Digit1: () => gear('P'), Digit2: () => gear('R'), Digit3: () => gear('N'), Digit4: () => gear('D'), KeyT: () => { if (!driver) center = true; }, KeyC: nextView, KeyG: toggleGuide, KeyB: back, KeyQ: () => sw('L'), KeyE: () => sw('R'), KeyH: () => sw('haz'), KeyF: () => sw('belt'), KeyM: () => setHelp('map', !help.map), Enter: again, Escape: menu }[e.code];
    if (act) { e.preventDefault(); act(); }
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { engine.update(ac, { on: false, v: 0 }); hush(); held.clear(); touch.gas = touch.brake = false; document.querySelectorAll('.pedal').forEach(b => b.classList.remove('on')); } else if (!paused) awake(true); });
  addEventListener('pointerdown', () => { if (ac && ac.state !== 'running') openAudio(); }, true);     // iPhone tắt tiếng khi có cuộc gọi hoặc chuyển ứng dụng: chạm lại là có tiếng
  addEventListener('gesturestart', e => e.preventDefault());                     // iPhone: hai ngón cùng lúc trên vô lăng và chân ga không được phóng to trang
  addEventListener('keyup', e => held.delete(e.code));
  addEventListener('blur', () => { held.clear(); touch.gas = touch.brake = false; });
  const on = k => [...held].some(c => KEY[c] === k);
  function back() { if (sc.view !== 'seat') setView('seat'); sc.look.toYaw = Math.abs(sc.look.toYaw) > 1 ? 0 : -2.7; sc.look.pitch = 0; }

  /* ---------- kéo để nhìn quanh ---------- */
  const cv = $('cv'); let drag = null;
  cv.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY]; try { cv.setPointerCapture(e.pointerId); } catch (x) {} });
  cv.addEventListener('pointermove', e => { if (!drag) return; sc.drag(e.clientX - drag[0], e.clientY - drag[1]); drag = [e.clientX, e.clientY]; });
  for (const t of ['pointerup', 'pointercancel']) cv.addEventListener(t, () => { drag = null; });
  cv.addEventListener('wheel', e => { e.preventDefault(); sc.zoom(Math.exp(e.deltaY * .001)); }, { passive: false });

  tap($('tBack'), back); tap($('tView'), nextView); $('tGuide').onclick = toggleGuide; $('tReset').onclick = again; $('tMenu').onclick = menu;
  $('rMenu').onclick = menu; $('rAgain').onclick = () => start(mode, id, false, part); $('free').onclick = () => start('free'); $('exam').onclick = () => start('exam'); $('examDemo').onclick = () => start('exam', null, true);
  $('list').onclick = $('weak').onclick = e => { const b = e.target.closest('button'); if (b) start('one', b.dataset.go || b.dataset.demo, !!b.dataset.demo, b.dataset.part ? +b.dataset.part : null); };

  /* ---------- xe tập và trời ---------- */
  const vn = (x, n = 3) => String(+x.toFixed(n)).replace('.', ','), num = k => parseFloat($('c-' + k).value.replace(',', '.'));
  $('car').innerHTML = Object.entries(CARS).map(([k, c]) => `<option value="${k}">${c.name}</option>`).join('') + '<option value="custom">Xe khác, tự nhập số đo</option>'; $('car').value = CAR_ID;
  $('carNote').textContent = `Đang tập với ${SPEC.name}: dài ${vn(SPEC.a)} m, rộng ${vn(SPEC.b)} m, bán kính quay vòng ${vn(SPEC.turnR)} m${SPEC.guess ? ' (ước chừng, chưa tìm được số công bố)' : ''}.`;
  const useCar = k => { store.set('car', k); stat('xe-' + k); location.reload(); };
  const own = { ...SPEC, ...customCar(store.get('custom', null)) }; for (const k in RANGE) { $('c-' + k).value = vn(own[k]); $('c-' + k).placeholder = RANGE[k].map(v => vn(v)).join(' – '); }
  $('own').hidden = CAR_ID !== 'custom';
  $('car').onchange = () => { const k = $('car').value; $('own').hidden = k !== 'custom'; if (k !== 'custom') useCar(k); };
  $('own').onsubmit = e => {
    e.preventDefault(); const o = Object.fromEntries(Object.keys(RANGE).map(k => [k, num(k)])), bad = Object.keys(RANGE).find(k => !(o[k] >= RANGE[k][0] && o[k] <= RANGE[k][1]));
    if (customCar(o)) { store.set('custom', o); return useCar('custom'); }
    $('ownErr').hidden = false; $('ownErr').textContent = bad ? `${$('c-' + bad).dataset.n} phải từ ${vn(RANGE[bad][0])} đến ${vn(RANGE[bad][1])} m.` : 'Chiều dài và chiều dài cơ sở chưa khớp nhau. Bạn xem lại hai số này.'; $('c-' + (bad || 'wb')).focus();
  };
  const setSky = () => { sc.sky(sky); document.body.classList.toggle('rain', sky.rain); document.body.classList.toggle('night', sky.night); $('s-night').checked = sky.night; $('s-rain').checked = sky.rain; };
  for (const k of ['night', 'rain']) $('s-' + k).onchange = e => { sky[k] = e.target.checked; store.set('sky', sky); stat('troi-' + (k === 'night' ? 'toi' : 'mua') + (sky[k] ? '' : '-tat')); setSky(); };
  setSky();
  $('howL').innerHTML = (mobile ? ['Kéo xoay vô lăng bằng ngón cái, xoay nhanh thì ăn nhiều hơn. Xe đang tiến mà buông tay thì vô lăng tự trả dần; lúc lùi hoặc đứng yên thì giữ nguyên góc. Bấm dòng chữ dưới vô lăng để trả thẳng lái.', 'Giữ nút Phanh rồi bấm P, R, N, D để đổi số. Nhả phanh là xe tự bò.', 'Hàng nút trên vô lăng: xi nhan trái, đèn khẩn cấp, xi nhan phải, dây an toàn.', 'Kéo trên màn hình để nhìn quanh, 👀 để ngoái ra sau, 🎥 để đổi góc nhìn.']
    : ['<kbd>←</kbd> <kbd>→</kbd> đánh lái: nhấp để nhích, giữ để quay nhanh. Xe đang tiến mà buông phím thì vô lăng tự trả dần; lúc lùi hoặc đứng yên thì giữ nguyên góc. <kbd>T</kbd> trả thẳng lái.', '<kbd>↑</kbd> ga, <kbd>↓</kbd> hoặc <kbd>Space</kbd> phanh. Nhả phanh là xe tự bò.', 'Giữ phanh rồi bấm <kbd>1</kbd> P, <kbd>2</kbd> R, <kbd>3</kbd> N, <kbd>4</kbd> D.', '<kbd>Q</kbd> xi nhan trái, <kbd>E</kbd> xi nhan phải, <kbd>H</kbd> đèn khẩn cấp, <kbd>F</kbd> dây an toàn, <kbd>M</kbd> khung nhìn từ trên. Xi nhan tự tắt khi trả lái sau khi rẽ.', 'Kéo chuột để nhìn quanh, <kbd>B</kbd> ngoái ra sau, <kbd>C</kbd> đổi góc nhìn, <kbd>G</kbd> đường gợi ý, <kbd>Enter</kbd> làm lại.']).map(t => `<li>${t}</li>`).join('');
  addEventListener('resize', () => { sc.resize(); paint(); });

  /* ---------- vòng chạy ---------- */
  const H = 1 / 120; let last = performance.now(), acc = 0;
  function sim(dt) {
    gas = clamp(gas + (on('gas') || touch.gas ? 1.4 : -5) * dt, 0, 1); brake = clamp(brake + (on('brake') || touch.brake ? 2.6 : -7) * dt, 0, 1);
    const s = (on('left') ? 1 : 0) - (on('right') ? 1 : 0);
    keyT = s ? keyT + dt : 0; idle = s || grab ? 0 : idle + dt;
    if (s) car.steer = steerKey(car.steer, s, keyT, dt);
    else if (center) { car.steer -= clamp(car.steer, -450 * dt, 450 * dt); if (!car.steer) center = false; }
    else if (help.center && idle > .35) car.steer = selfCenter(car, dt);
    if (car.sig) { const d = car.steer * (car.sig === 'L' ? 1 : -1); if (d > 170) turned = true; else if (turned && d < 70) { car.sig = null; turned = false; } }   // cần xi nhan tự trả về
    const hx = Math.cos(car.h), hy = Math.sin(car.h), grade = (height(car.x + hx * CAR.wb, car.y + hy * CAR.wb) - height(car.x, car.y)) / CAR.wb;
    car.brk = brake > .04; car.gas = gas; drive(car, softGas(gas), softBrake(brake), dt, grade);
    if (car.v) {
      const p = { x: car.x, y: car.y, h: car.h }; roll(car, car.v * dt);
      const hit = wheelBoxes(car).findIndex(onKerb);
      if (hit >= 0) { Object.assign(car, p); car.v = 0; engine.hit(); judge.bump(car, hit); }
    }
    judge.update(car, dt);
  }
  function advance(dt) {
    if (paused) return;
    if (driver) {
      for (let k = 0; k < speed && !paused; k++) { const was = Math.abs(car.v), go = driver(dt); car.brk = Math.abs(car.v) < was - .001 || !car.v; if (go) judge.update(car, dt); if (!go || judge.st.phase === 'done') { toast(mode === 'exam' ? 'Xe mẫu đã thi xong. Đến lượt bạn.' : 'Đến lượt bạn', 'ok'); menu(); return; } }
      return;
    }
    acc = Math.min(acc + dt, .1); while (acc >= H && !paused) { acc -= H; sim(H); }
    const g = parkStep() && guideOn && stops[step];
    if (g && step < stops.length - 1 && !(g.park && !judge.st.parked) && Math.hypot(car.x - g.x, car.y - g.y) < .45 && Math.abs(Math.sin(car.h - g.h)) < .16 && Math.abs(car.v) < .1) step++;
  }
  let shown = '', lit = false, distShown = '';
  function ui(dt) {
    const st = judge.st, e = judge.ex; showStep();
    const ds = distText(); if (ds !== distShown) { distShown = ds; $('dist').textContent = ds; $('dist').hidden = !ds; $('dist').className = 'glass' + (ds[0] === 'D' ? ' ok' : ds[0] === 'Q' ? ' bad' : ''); }
    blink = car.sig || car.haz ? (blink + dt) % .72 : 0; const on = (car.sig || car.haz) && blink < .38; if (!!on !== lit && !paused) tick(on); lit = !!on; car.blink = lit;
    $('wheelG').setAttribute('transform', `rotate(${-car.steer})`);
    const t = mode === 'exam' ? st.total : st.t, near = e && e.kind === 'cross' && !demo() ? `${{ green: 'Đèn xanh', yellow: 'Đèn vàng', red: 'Đèn đỏ' }[judge.lamp()]} ${lampLeft(st.total + st.lamp0)}` : '';
    const s = [steerText(car.steer), car.gear, Math.round(Math.abs(car.v) * 3.6), clock(t), st.lost, st.i, mode, id, car.sig, car.haz, car.belt, lit, near].join('|'); if (s === shown) return; shown = s;
    const kmh = Math.round(Math.abs(car.v) * 3.6);
    $('wText').textContent = steerText(car.steer); $('hSpeed').textContent = kmh + ' km/h'; $('hSpeed').className = kmh > 24 && !(e && e.kind === 'gear') && mode !== 'free' ? 'badt' : '';
    $('hName').textContent = mode === 'free' ? 'Lái tự do' : (demo() ? 'Lái mẫu' : mode === 'exam' ? `Thi thử · bài ${e ? e.no : ''}` : e.name);
    $('hTime').textContent = clock(t) + (mode === 'exam' ? ` / ${TOTAL / 60}:00` : ''); $('hTime').hidden = mode === 'free'; $('hLamp').textContent = near; $('hLamp').className = judge.lamp() === 'red' ? 'badt' : 'okt';
    $('hLost').textContent = mode === 'exam' ? `${100 - st.lost} điểm` : st.lost ? `−${st.lost}` : ''; $('hLost').className = st.lost ? 'lost' : 'okt';
    document.querySelectorAll('#gears button').forEach(b => b.setAttribute('aria-pressed', b.dataset.g === car.gear));
    document.querySelectorAll('#sig button').forEach(b => { const k = b.dataset.s, act = k === 'belt' ? car.belt : k === 'haz' ? car.haz : car.sig === k; b.setAttribute('aria-pressed', act); b.classList.toggle('lit', lit && (k === 'haz' ? car.haz : k !== 'belt' && (car.haz || car.sig === k))); });
    $('sig').classList.toggle('nobelt', !car.belt);
  }
  function frame(now) { const dt = Math.min(.1, (now - last) / 1000); last = now; if (!sc.busy) advance(dt); engine.update(ac, { on: help.sound && !paused && !document.hidden, v: car.v, gas: driver ? Math.min(1, Math.abs(car.v) / 12) : gas, gear: car.gear, line: judge.touching().some(Boolean), rain: sky.rain, wet: sky.rain }); if ($('review').hidden) { ui(dt); sc.render(car, dt, judge.lamp(), judge.lamp(true)); } requestAnimationFrame(frame); }
  menu(); sc.setView('chase'); document.body.classList.remove('seat'); sc.look.orbit = 2.5; sc.look.dist = 9;
  requestAnimationFrame(frame);
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) window.__dt = { sc, start, menu, get car() { return car; }, get judge() { return judge; }, step(t) { for (let i = 0; i < t * 60; i++) advance(1 / 60); ui(1 / 60); sc.render(car, 1 / 60, judge.lamp(), judge.lamp(true)); }, sw, pick, touch, WHEELS };
}

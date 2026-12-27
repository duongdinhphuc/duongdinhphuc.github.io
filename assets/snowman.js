/* NẶN NGƯỜI TUYẾT TRÊN TRANG CHỦ (nạp sau đoạn mã chính trong index.html; chỉ chơi được khi trời đang có tuyết: SKY.snow > 0)
   - Chuột: rê dọc lớp tuyết đọng trên mép các ô, tuyết bị phủi xuống vón thành cục; dừng tay thì cục rơi xuống đáy màn hình
     Mép ô trống dần, vài giây sau tuyết đọng lại
   - Điện thoại: chạm giữ vào chỗ trống để có cục tuyết rồi kéo đi, kéo qua mép ô cũng phủi được tuyết (vuốt vẫn là cuộn trang)
   - Kéo hai cục chạm nhau thành người tuyết, cục thứ ba thì cao thêm và có mũ; bấm vào người tuyết thì vỡ ra
   Mỗi "vật" (th): x, y = điểm chạm đất; rs = bán kính các cục từ dưới lên (đang vẽ), to = bán kính muốn tới. */
(function () {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const TAU = Math.PI * 2, R = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const MIN = 14, MAX = 34, LOOSE = innerWidth < 600 ? 3 : 6, MEN = 2, HOLD = 350, IDLE = 900;
  const root = document.documentElement;
  let cv = null, g, W = 0, H = 0, things = [], bits = [], ball = null, drag = null, touch = null, eat = false, raf = 0, last = 0, lx = null, ly = 0;

  const css = document.createElement('style');
  css.textContent = 'html .tile.capped::after{content:none}.cap{position:absolute;left:12px;right:12px;top:-24px;width:calc(100% - 24px);height:42px;z-index:4;pointer-events:none;filter:drop-shadow(0 2px 2px rgba(40,70,110,.22))}#snowman{position:fixed;inset:0;width:100%;height:100%;height:100lvh;pointer-events:none;z-index:38}.sn-over,.sn-over *{cursor:grab!important}.sn-drag,.sn-drag *{cursor:grabbing!important;user-select:none!important;-webkit-user-select:none!important}';
  document.head.append(css);

  const snowing = () => SKY.snow > 0 && !HomeFX.pause;
  const blank = t => t.closest && !t.closest('a,button,input,textarea,label,dialog');
  const floor = () => innerHeight - 3;

  function size() {
    if (!cv) return; const w = cv.clientWidth, h = cv.clientHeight; if (w === W && h === H) return;
    W = w; H = h; const d = Math.min(devicePixelRatio || 1, 2); cv.width = W * d; cv.height = H * d; g.setTransform(d, 0, 0, d, 0, 0);
  }
  function wake() {
    if (!cv) { cv = document.createElement('canvas'); cv.id = 'snowman'; cv.setAttribute('aria-hidden', 'true'); document.body.append(cv); g = cv.getContext('2d'); size(); }
    if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
  }
  addEventListener('resize', () => { if (cv) { size(); wake(); } });

  /* ---------------- Vật ---------------- */
  const centers = th => { let y = th.y - th.rs[0] * .95; return th.rs.map((r, i) => { if (i) y -= (th.rs[i - 1] + r) * .8; return { x: th.x, y, r }; }); };
  const isMan = th => th.to.length > 1;
  const hit = (x, y, pad) => things.findLast(th => centers(th).some(c => Math.hypot(c.x - x, c.y - y) < c.r + pad));
  const touching = (a, b) => { const B = centers(b); return centers(a).some(p => B.some(q => Math.hypot(p.x - q.x, p.y - q.y) < (p.r + q.r) * .92)); };
  function puff(x, y, r, n, v) { for (let i = 0; i < n; i++) { const a = R(0, TAU), s = R(.3, 1) * v; bits.push({ x: x + Math.cos(a) * r * R(0, 1), y: y + Math.sin(a) * r * R(0, 1), vx: Math.cos(a) * s, vy: Math.sin(a) * s - v * .5, r: R(1.2, 3.6), life: 1 }); } }
  function burst(th) { for (const c of centers(th)) puff(c.x, c.y, c.r, 26, 4.5); things = things.filter(o => o !== th); if (drag && drag.th === th) letGo(); }
  /* quá số lượng thì vật cũ nhất tan ra, nhường chỗ cho cái mới */
  function trim(man, max) { const same = things.filter(th => isMan(th) === man && !(drag && drag.th === th)); if (same.length > max) burst(same[0]); }
  function add(x, y, r) { const th = { x, y: y + r * .95, vx: 0, vy: 0, rs: [r], to: [r], rot: 0, born: 0, hop: 0, wave: 0 }; things.push(th); trim(false, LOOSE); return th; }

  function join(a, b) {   // a: vật còn lại, b: vật nhập vào
    const n = a.to.length + b.to.length, all = [...a.to, ...b.to], body = clamp(Math.sqrt(all.reduce((s, r) => s + r * r, 0)), 28, 40);
    const k = n === 2 ? [1, .74] : [1, .76, .6];
    a.rs = [...a.rs, ...b.rs].sort((p, q) => q - p); a.to = k.map(v => v * body); if (!a.born) a.born = .001; a.hop = 1; a.wave = 1; a.vx = 0;
    things = things.filter(o => o !== b); const top = centers(a).at(-1); puff(top.x, top.y, top.r, 34, 3.6); trim(true, MEN); wake();
  }
  function tryJoin(th) {
    for (const o of things) if (o !== th && o.to.length + th.to.length <= 3 && touching(th, o)) {
      if (isMan(th)) join(th, o); else { if (drag && drag.th === th) letGo(); join(o, th); }
      return true;
    }
  }

  /* ---------------- Gom tuyết quanh con trỏ ---------------- */
  const radius = () => Math.min(MAX, Math.sqrt(ball.m));
  function gather(x, y, m) {   // m: lượng tuyết thêm vào
    if (!ball) ball = { x, y, m: 0, t: 0 };
    ball.x = x; ball.y = y; if (m) { ball.t = performance.now(); ball.m = Math.min(MAX * MAX, ball.m + m); }
    if (bits.length > 400) bits.splice(0, bits.length - 400);
    wake();
  }
  function fly(x, y) { const a = R(0, TAU), q = R(50, 130); bits.push({ x: x + Math.cos(a) * q, y: y + Math.sin(a) * q, vx: 0, vy: 0, r: R(1.2, 3), life: 1, pull: 1 }); }
  function drop() {   // cục còn quá nhỏ thì tan thành bông tuyết
    if (!ball) return null; const r = radius(), b = ball; ball = null; for (const p of bits) p.pull = 0; wake();
    if (r < MIN) { puff(b.x, b.y, r, 6, 1.2); return null; } return add(b.x, b.y, r);
  }

  /* ---------------- Tuyết đọng trên mép ô: mỗi cột COL px có độ dày h: 1 là bình thường, tuyết rơi trúng thì dày thêm tới THICK ---------------- */
  const COL = 6, BRUSH = 22, BASE = 24, THICK = 1.7, GAIN = 1.7;   // GAIN: lượng tuyết của mỗi px mép ô
  const caps = [];
  /* nhiễu mượt một chiều: mép tuyết lồi lõm tự nhiên, không lặp lại */
  const rnd = n => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };
  const noise = v => { const i = Math.floor(v), f = v - i, u = f * f * (3 - 2 * f); return rnd(i) * (1 - u) + rnd(i + 1) * u; };
  /* hạt tuyết li ti: chấm tối làm bề mặt xốp, chấm sáng lấp lánh */
  const GRAIN = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 84; const q = c.getContext('2d'); for (let i = 0; i < 1900; i++) { q.fillStyle = i % 3 ? `rgba(92,124,172,${R(.03, .15)})` : `rgba(255,255,255,${R(.3, .9)})`; const s = R(.6, 1.9); q.fillRect(R(0, 256), R(0, 84), s, s); } return c; })();
  function drawCap(c) {
    const { q, h, w } = c, n = h.length, day = root.dataset.theme === 'light', S = c.k * 97; c.cv.width = w * c.d; q.setTransform(c.d, 0, 0, c.d, 0, 0);
    const at = i => h[i] * Math.min(1, Math.sqrt(i / 4), Math.sqrt((n - 1 - i) / 4)), x = i => i * w / (n - 1);
    const up = [], dn = [];
    for (let i = 0; i < n; i++) { const X = x(i), a = at(i); up.push([X, BASE - a * (3.2 + 5.5 * noise(X * .021 + S) + 1.6 * noise(X * .09 + S))]); dn.push([X, BASE + Math.min(1.25, a) * (2.2 + 6.5 * noise(X * .045 + S + 40) ** 1.5 + 5 * noise(X * .13 + S + 80) ** 3)]); }
    const curve = (ps, first) => { if (first) q.moveTo(...ps[0]); else q.lineTo(...ps[0]); for (let i = 1; i < ps.length - 1; i++) q.quadraticCurveTo(ps[i][0], ps[i][1], (ps[i][0] + ps[i + 1][0]) / 2, (ps[i][1] + ps[i + 1][1]) / 2); q.lineTo(...ps.at(-1)); };
    const f = q.createLinearGradient(0, BASE - 11, 0, BASE + 12); (day ? ['#ffffff', '#fafcff', '#dfe9f5', '#b7cae1'] : ['#f6f9ff', '#e6edfb', '#bccbe6', '#8598c0']).forEach((k, i) => f.addColorStop([0, .4, .7, 1][i], k));
    q.fillStyle = f; q.beginPath(); curve(up, true); curve(dn.slice().reverse()); q.closePath(); q.fill();
    q.globalCompositeOperation = 'source-atop';
    q.strokeStyle = day ? 'rgba(120,150,192,.34)' : 'rgba(70,92,140,.4)'; q.lineWidth = 3.5; q.beginPath(); curve(dn, true); q.stroke();   // mặt dưới khuất sáng
    q.strokeStyle = 'rgba(255,255,255,.95)'; q.lineWidth = 2.5; q.beginPath(); curve(up, true); q.stroke();   // gờ trên bắt sáng
    for (let X = -(c.k * 53 % 128); X < w; X += 128) q.drawImage(GRAIN, X, 0, 128, 42);
    q.globalCompositeOperation = 'source-over';
  }
  new MutationObserver(() => caps.forEach(c => c.h && drawCap(c))).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  function fit(c) { const w = c.cv.clientWidth; if (!w || w === c.w) return; const n = Math.round(w / COL) + 1, old = c.h; c.w = w; c.h = Float32Array.from({ length: n }, (_, i) => old ? old[Math.min(old.length - 1, i)] : c.from); c.d = Math.min(devicePixelRatio || 1, 2); c.cv.height = 42 * c.d; drawCap(c); }
  function setCaps(on) {
    if (on === !!caps.length) return;
    if (!on) { for (const c of caps) { c.ro.disconnect(); c.cv.remove(); c.tile.classList.remove('capped'); } caps.length = 0; return; }
    document.querySelectorAll('.tile').forEach((tile, i) => {   // mùa Giáng sinh: tuyết có sẵn; ngày có tuyết thật: dày lên dần
      const e = document.createElement('canvas'), c = { tile, cv: e, q: e.getContext('2d'), k: i * 1.9, w: 0, h: null, t: 0, from: root.dataset.season === 'xmas' ? 1 : 0 };
      e.className = 'cap'; e.setAttribute('aria-hidden', 'true'); tile.classList.add('capped'); tile.append(e); c.ro = new ResizeObserver(() => fit(c)); c.ro.observe(e); caps.push(c); fit(c);
    });
  }
  setInterval(() => {   // 5 giây sau lần phủi cuối thì tuyết đọng lại, đầy sau khoảng 15 giây
    if (document.hidden) return; setCaps(SKY.snow > 0); const now = performance.now();
    for (const c of caps) if (c.h && now - c.t > 5000 && c.h.some(v => v < 1)) { c.h = c.h.map(v => v < 1 ? Math.min(1, v + .0067) : v); drawCap(c); }
  }, 100);
  setCaps(SKY.snow > 0);
  /* cho phần vẽ tuyết rơi trong index.html: edges() = vị trí các mép ô lúc này; land() = một bông đậu xuống, chỗ đó dày thêm */
  window.SnowCaps = {
    edges() { const a = []; for (const c of caps) { if (!c.h) continue; const b = c.cv.getBoundingClientRect(); if (b.width && b.top < innerHeight && b.top > -60) a.push({ c, l: b.left, r: b.right, y: b.top + BASE }); } return a; },
    top(e, x) { return e.y - 6.5 * e.c.h[Math.round((x - e.l) / (e.r - e.l) * (e.c.h.length - 1))]; },
    land(e, x, r) { const h = e.c.h, m = (x - e.l) / (e.r - e.l) * (h.length - 1), k = 1.2 + r * .25; for (let i = Math.max(0, Math.ceil(m - k * 2.5)); i < h.length && i < m + k * 2.5; i++) h[i] = Math.min(THICK, h[i] + .13 * Math.exp(-(i - m) * (i - m) / (k * k))); drawCap(e.c); }
  };
  /* phủi dọc đoạn con trỏ vừa đi, trả về lượng tuyết rơi xuống */
  function brush(x0, y0, x1, y1) {
    let got = 0; const steps = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 10) || 1;
    for (const c of caps) {
      if (!c.h) continue; const b = c.cv.getBoundingClientRect(), y = b.top + BASE; if (Math.max(y0, y1) < y - 20 || Math.min(y0, y1) > y + 20 || Math.max(x0, x1) < b.left - BRUSH || Math.min(x0, x1) > b.right + BRUSH) continue;
      const step = b.width / (c.h.length - 1); let here = 0;
      for (let s = 1; s <= steps; s++) {
        const px = x0 + (x1 - x0) * s / steps, py = y0 + (y1 - y0) * s / steps; if (Math.abs(py - y) > 20) continue;
        for (let i = Math.max(0, Math.ceil((px - BRUSH - b.left) / step)); i < c.h.length && b.left + i * step < px + BRUSH; i++) {
          if (!c.h[i]) continue; const cx = b.left + i * step, v = c.h[i], left = Math.abs(cx - px) < BRUSH * .6 ? 0 : v * .55; c.h[i] = left < .06 ? 0 : left; here += (v - c.h[i]) * step;
          if (Math.random() < (v - c.h[i]) * 1.6) bits.push({ x: cx + R(-4, 4), y: y + R(-6, 6), vx: R(-.8, .8) + (x1 - x0) * .03, vy: R(-1.6, .6), r: R(1.4, 4), life: 1, pull: 1, wait: R(6, 16) });
        }
      }
      if (here) { got += here; c.t = performance.now(); drawCap(c); }
    }
    return got * GAIN;
  }

  /* ---------------- Kéo ---------------- */
  function grab(th, x, y) { drag = { th, dx: th.x - x, dy: th.y - y, sx: x, sy: y, moved: false }; th.vx = th.vy = 0; root.classList.add('sn-drag'); things = things.filter(o => o !== th).concat(th); wake(); }
  function letGo() { drag = null; root.classList.remove('sn-drag', 'sn-over'); }
  function pull(x, y) {
    const th = drag.th; if (!drag.moved && Math.hypot(x - drag.sx, y - drag.sy) < 6) return; drag.moved = true;
    const nx = clamp(x + drag.dx, 0, innerWidth), ny = Math.min(y + drag.dy, floor());
    th.vx = clamp(nx - th.x, -5, 5); th.vy = clamp(ny - th.y, -9, 9); th.rot += (nx - th.x) / th.rs[0]; th.x = nx; th.y = ny; drag.t = performance.now(); tryJoin(th); wake();
  }

  addEventListener('pointerdown', e => {
    eat = false; if (e.button || !e.isPrimary || (e.target.closest && e.target.closest('dialog'))) return;
    const mouse = e.pointerType === 'mouse', x = e.clientX, y = e.clientY; let th = null;
    if (mouse && ball) drop();
    th = hit(x, y, mouse ? 3 : 10);
    if (th) { grab(th, x, y); if (isMan(th)) eat = true; e.stopPropagation(); return; }
    if (!mouse) { lx = x; ly = y; }
    if (!mouse && snowing() && blank(e.target)) touch = { x, y, on: false, timer: setTimeout(() => { touch.on = true; root.classList.add('sn-drag'); gather(x, y, 0); }, HOLD) };
  }, true);

  addEventListener('pointermove', e => {
    if (!e.isPrimary) return; const x = e.clientX, y = e.clientY, x0 = lx === null ? x : lx, y0 = lx === null ? y : ly; lx = x; ly = y;
    if (drag) return pull(x, y);
    if (touch) {
      if (touch.on) { gather(x, y, brush(x0, y0, x, y)); if (radius() >= MIN) meet(); }
      else if (Math.hypot(x - touch.x, y - touch.y) > 8) endTouch();
      return;
    }
    if (e.pointerType !== 'mouse' || e.buttons) return;
    const over = things.length ? hit(x, y, 3) : null; root.classList.toggle('sn-over', !!over);
    if (over && isMan(over) && !over.wave) { over.wave = 1; wake(); }
    if (over && ball && radius() >= MIN) return void meet();
    if (over || !snowing()) return void drop();
    const m = brush(x0, y0, x, y); if (m || ball) gather(x, y + 14, m);
  }, { passive: true });
  /* cục đang gom chạm vào một vật khác thì ghép luôn */
  function meet() { const r = radius(), t = { x: ball.x, y: ball.y + r * .95, rs: [r], to: [r] }; if (things.some(o => o.to.length < 3 && touching(t, o))) { const th = drop(); if (th) tryJoin(th); endTouch(); } }

  function endTouch() { if (!touch) return; clearTimeout(touch.timer); if (touch.on) { root.classList.remove('sn-drag'); drop(); } touch = null; }
  function up(e) {
    if (!e.isPrimary) return; endTouch(); if (!drag) return;
    const { th, moved, t } = drag; letGo(); if (moved) { eat = true; if (performance.now() - t > 80) th.vx = th.vy = 0; } else { th.vx = th.vy = 0; if (isMan(th) && e.type === 'pointerup') burst(th); } wake();
    /* chạm nhẹ vào cục tuyết nằm trên một ô: vẫn mở ô đó (touchstart đã bị chặn nên phải tự bấm hộ) */
    if (!moved && !isMan(th) && e.pointerType !== 'mouse' && e.type === 'pointerup') { const el = document.elementFromPoint(e.clientX, e.clientY), a = el && el.closest('a,button'); if (a) a.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window, clientX: e.clientX, clientY: e.clientY })); }
  }
  addEventListener('pointerup', up, true); addEventListener('pointercancel', up, true);
  document.addEventListener('mouseleave', () => { lx = null; if (!drag) drop(); });
  addEventListener('click', e => { if (eat && e.isTrusted) { e.preventDefault(); e.stopPropagation(); } eat = false; }, true);
  addEventListener('dragstart', e => { if (drag) e.preventDefault(); }, true);
  addEventListener('mousedown', e => { if (drag) e.preventDefault(); }, true);
  addEventListener('contextmenu', e => { if (touch || (drag && e.pointerType !== 'mouse')) e.preventDefault(); }, true);
  addEventListener('touchstart', e => { if (drag && e.cancelable) e.preventDefault(); }, { passive: false });
  addEventListener('touchmove', e => { if ((drag || (touch && touch.on)) && e.cancelable) e.preventDefault(); }, { passive: false });

  /* ---------------- Vẽ ---------------- */
  /* cục tuyết = thân xốp (mép gồ ghề, lỗ nhỏ, hạt li ti; xoay khi lăn) + lớp sáng tối đứng yên, sáng từ góc trên bên trái */
  const body = (() => {
    const c = document.createElement('canvas'), s = 200; c.width = c.height = s; const q = c.getContext('2d'); q.translate(100, 100); q.fillStyle = '#fbfdff'; q.beginPath();
    for (let i = 0; i < 90; i++) { const a = i / 90 * TAU, r = 95 + 2.2 * Math.sin(a * 5 + 1) + 1.6 * Math.sin(a * 11) + R(-1.3, 1.3); q.lineTo(Math.cos(a) * r, Math.sin(a) * r); } q.fill(); q.globalCompositeOperation = 'source-atop';
    const spot = (x, y, r, k, al) => { const f = q.createRadialGradient(x, y, 0, x, y, r); f.addColorStop(0, `rgba(${k},${al})`); f.addColorStop(1, `rgba(${k},0)`); q.fillStyle = f; q.fillRect(x - r, y - r, r * 2, r * 2); };
    for (let i = 0; i < 46; i++) { const a = R(0, TAU), d = Math.sqrt(Math.random()) * 92, x = Math.cos(a) * d, y = Math.sin(a) * d, r = R(6, 20); spot(x + r * .22, y + r * .25, r, '112,144,190', R(.1, .24)); spot(x - r * .22, y - r * .25, r * .8, '255,255,255', .6); }
    for (let i = 0; i < 1500; i++) { q.fillStyle = i % 2 ? `rgba(96,128,176,${R(.05, .22)})` : `rgba(255,255,255,${R(.4, 1)})`; const w = R(1, 3); q.fillRect(R(-100, 100), R(-100, 100), w, w); } return c;
  })();
  const shade = (() => {
    const c = document.createElement('canvas'), s = 200; c.width = c.height = s; const q = c.getContext('2d'), k = q.createRadialGradient(70, 58, 6, 92, 88, 112);
    k.addColorStop(0, 'rgba(255,255,255,.55)'); k.addColorStop(.35, 'rgba(255,255,255,.08)'); k.addColorStop(.62, 'rgba(120,152,198,.2)'); k.addColorStop(.88, 'rgba(82,112,164,.5)'); k.addColorStop(1, 'rgba(96,126,176,.46)'); q.fillStyle = k; q.beginPath(); q.arc(100, 100, 95, 0, TAU); q.fill(); return c;
  })();
  function drawBall(x, y, r, rot) { g.save(); g.translate(x, y); g.rotate(rot); g.drawImage(body, -r * 1.03, -r * 1.03, r * 2.06, r * 2.06); g.restore(); g.drawImage(shade, x - r * 1.03, y - r * 1.03, r * 2.06, r * 2.06); }
  const dot = (x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
  function arm(x, y, len, a, side) {
    g.save(); g.translate(x, y); g.scale(side, 1); g.rotate(a); g.strokeStyle = '#6b4630'; g.lineCap = 'round'; g.lineWidth = Math.max(2, len * .09);
    g.beginPath(); g.moveTo(0, 0); g.lineTo(len, 0); g.moveTo(len * .66, 0); g.lineTo(len * .92, -len * .26); g.moveTo(len * .72, 0); g.lineTo(len * .95, len * .22); g.stroke(); g.restore();
  }
  function drawMan(th, t) {
    const c = centers(th), n = c.length, head = c[n - 1], neck = c[n - 2], pop = i => { const p = clamp(th.born * 2.2 - i * .28, 0, 1); return p <= 0 ? 0 : 1 + 2.2 * Math.pow(p - 1, 3) + 1.2 * Math.pow(p - 1, 2); };
    const hop = th.hop ? Math.sin((1 - th.hop) * Math.PI * 2) : 0, sq = 1 + hop * .07;
    g.save(); g.translate(th.x, th.y); g.scale(2 - sq, sq); g.translate(-th.x, -th.y - Math.max(0, hop) * 14);
    const p3 = pop(3), al = neck.r * 1.05 * p3; if (p3) { arm(neck.x - neck.r * .82, neck.y - neck.r * .25, al, -.35, -1); arm(neck.x + neck.r * .82, neck.y - neck.r * .25, al, -.4 - (th.wave ? .55 + Math.sin(t * .014) * .4 : 0) * Math.min(1, th.wave * 3), 1); }
    c.forEach((b, i) => drawBall(b.x, b.y, b.r, i * 1.7));
    const r = head.r, p0 = pop(0), p1 = pop(1), p2 = pop(2), p4 = pop(4), my = (neck.y - neck.r + head.y + r) / 2;
    g.fillStyle = '#2b2f3a'; if (p0) { dot(head.x - r * .33, head.y - r * .2, r * .12 * p0); dot(head.x + r * .33, head.y - r * .2, r * .12 * p0); for (let i = 0; i < 5; i++) { const a = .55 + i * .51; dot(head.x + Math.cos(a) * r * .56, head.y + r * .02 + Math.sin(a) * r * .5, r * .055 * p0); } for (let i = 0; i < 2; i++) dot(neck.x, neck.y + neck.r * (.05 + i * .36), neck.r * .085 * p0); }
    if (p1) { g.fillStyle = '#f0842c'; g.beginPath(); g.moveTo(head.x - r * .05, head.y - r * .09); g.quadraticCurveTo(head.x - r * .16, head.y + r * .04, head.x - r * .04, head.y + r * .15); g.lineTo(head.x + r * .8 * p1, head.y + r * .1); g.closePath(); g.fill(); }
    if (p2) {
      const w = r * .8 * p2, s = r * .3; g.fillStyle = '#b52c36'; g.save(); g.translate(head.x + w * .5, my); g.rotate(-.18); g.beginPath(); g.roundRect(-s * .55, 0, s * 1.15, r * .95 * p2, 3); g.fill(); g.fillStyle = '#f4e3d2'; g.fillRect(-s * .55, r * .6 * p2, s * 1.15, r * .12); g.restore();
      g.strokeStyle = '#d63a45'; g.lineCap = 'round'; g.lineWidth = s; g.beginPath(); g.moveTo(head.x - w, my - r * .1); g.quadraticCurveTo(head.x, my + r * .3, head.x + w, my - r * .1); g.stroke();
    }
    if (n > 2 && p4) {
      g.save(); g.translate(head.x, head.y - r * .72 - (1 - Math.min(1, p4)) * 30); g.rotate(-.1); g.globalAlpha = Math.min(1, p4); g.fillStyle = '#2f3442'; g.beginPath(); g.roundRect(-r * .95, -r * .1, r * 1.9, r * .2, r * .1); g.fill(); g.beginPath(); g.roundRect(-r * .6, -r * 1.02, r * 1.2, r * .98, [r * .12, r * .12, 0, 0]); g.fill(); g.fillStyle = '#d63a45'; g.fillRect(-r * .6, -r * .34, r * 1.2, r * .22); g.restore();
    }
    g.restore();
  }

  function frame(t) {
    const dt = clamp((t - last) / 16.67, 0, 3), F = floor(); last = t; let busy = !!(drag || ball || touch);
    g.clearRect(0, 0, W, H);
    if (ball) {
      if (touch && touch.on) { if (ball.m < MAX * MAX) { ball.m = Math.min(MAX * MAX, ball.m + 11 * dt); fly(ball.x, ball.y); } }
      else if (t - ball.t > IDLE) drop();
    }
    for (const th of things) {
      th.rs.forEach((r, i) => { const d = th.to[i] - r; if (Math.abs(d) > .1) { th.rs[i] += d * .14 * dt; busy = true; } });
      if (th.born && th.born < 1.2) { th.born += .016 * dt; busy = true; }
      if (th.hop) { th.hop = Math.max(0, th.hop - .022 * dt); busy = true; } if (th.wave) { th.wave = Math.max(0, th.wave - .008 * dt); busy = true; }
      if (drag && drag.th === th) continue;
      const r = th.rs[0]; th.vy += .55 * dt; th.y += th.vy * dt; th.x += th.vx * dt; th.rot += th.vx * dt / r;
      if (th.y >= F) { if (th.vy > 5) puff(th.x, F, r * .5, 7, 1.6); th.vy = th.vy > 3 ? -th.vy * .22 : 0; th.y = F; th.vx *= Math.pow(isMan(th) ? .7 : .94, dt); if (Math.abs(th.vx) < .04) th.vx = 0; }
      const side = isMan(th) ? r * 1.35 : r; if (th.x < side) { th.x = side; th.vx = Math.abs(th.vx) * .4; } else if (th.x > innerWidth - side) { th.x = innerWidth - side; th.vx = -Math.abs(th.vx) * .4; }
      for (const o of things) if (o !== th && !(drag && drag.th === o)) { const gap = r + o.rs[0] + 2, d = th.x - o.x; if (Math.abs(d) < gap && Math.abs(th.y - o.y) < r) th.vx += (d < 0 || (!d && things.indexOf(th) < things.indexOf(o)) ? -1 : 1) * .12 * dt; }
      if (th.vx || th.vy || th.y < F) busy = true;
    }
    for (const th of things) {
      const near = clamp(1 - (F - th.y) / 160, 0, 1), r = th.rs[0]; if (near) { g.fillStyle = `rgba(40,65,105,${.24 * near})`; g.beginPath(); g.ellipse(th.x, F, r * .95, 4, 0, 0, TAU); g.fill(); }
      if (isMan(th)) drawMan(th, t); else drawBall(th.x, th.y - r * .95, r, th.rot);
    }
    if (ball && ball.m > 9) drawBall(ball.x, ball.y, radius(), ball.x * .03);
    if (bits.length) {
      busy = true; g.fillStyle = root.dataset.theme === 'light' ? '#fdfeff' : 'rgba(236,243,255,.92)'; 
      for (const p of bits) {
        if (p.wait > 0) { p.wait -= dt; p.vy += .16 * dt; } else if (p.pull && ball) { const dx = ball.x - p.x, dy = ball.y - p.y, d = Math.hypot(dx, dy) || 1; if (d < radius() + 3) p.life = 0; p.vx = p.vx * .86 + dx / d * 1.5 * dt; p.vy = p.vy * .86 + dy / d * 1.5 * dt; } else { p.vy += .12 * dt; p.life -= .02 * dt; }
        p.x += p.vx * dt; p.y += p.vy * dt; if (p.life <= 0 || p.y > H) { p.life = 0; continue; }
        g.globalAlpha = Math.min(1, p.life * 2); g.beginPath(); g.arc(p.x, p.y, p.r, 0, TAU); g.fill();
      }
      g.globalAlpha = 1; bits = bits.filter(p => p.life > 0);
    }
    raf = busy ? requestAnimationFrame(frame) : 0;
  }
  window.__snowman = () => ({ balls: things.filter(o => !isMan(o)).length, men: things.filter(isMan).length, things: things.map(o => ({ x: o.x, y: centers(o)[0].y, n: o.to.length })), gather: ball ? radius() : 0, running: !!raf, caps: caps.map(c => c.h ? +(c.h.reduce((a, b) => a + b, 0) / c.h.length).toFixed(2) : null) });
})();

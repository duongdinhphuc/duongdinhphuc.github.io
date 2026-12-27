/* HIỆU ỨNG RIÊNG CỦA TRANG CHỦ (nạp trước đoạn mã chính trong index.html)
   - HomeFX.moon(ngày)      hình mặt trăng tròn/khuyết theo tuần trăng thật
   - HomeFX.sky(...)        chim, đom đóm, cánh hoa, pháo hoa trên nền trời (vẽ chung canvas #sky)
   - HomeFX.portal(...)     cửa vào riêng cho từng trang
   - HomeFX.pause           true khi đang chuyển trang: ô thôi chạy cho nhẹ
   - ô sống dậy             rê chuột (máy tính) hoặc ô gần giữa màn hình nhất (điện thoại)
   - __season()             'xmas' (10/12–31/12) | 'tet' (trước Tết 7 ngày tới mùng 7) | ''
   Thêm trang mới: khai báo một dòng trong TILE (ô) và DOOR (cửa vào) theo class của ô; thiếu thì dùng kiểu chung. */
window.HomeFX = (function () {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches, TAU = Math.PI * 2;
  const R = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.random() * a.length | 0], clamp = v => Math.min(1, Math.max(0, v));
  const out = p => 1 - Math.pow(1 - p, 3), io = p => p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
  const PINK = ['#ffc4d6', '#ff9dbd', '#ffe1ea'], GREEN = ['#9ed36a', '#5fae4e', '#d8e58a'], FALL = ['#e8862e', '#c9482b', '#f0b440'], GOLD = ['#ffd84a', '#ffb52e', '#fff0a8'], WHITE = ['#fff'];

  /* ---------------- Hình nhỏ vẽ sẵn, gốc toạ độ ở giữa ---------------- */
  const SHAPE = {
    petal(g, s) { g.beginPath(); g.moveTo(0, -s); g.bezierCurveTo(s * 1.1, -s * .5, s * .6, s * .8, 0, s); g.bezierCurveTo(-s * .6, s * .8, -s * 1.1, -s * .5, 0, -s); g.fill(); },
    leaf(g, s) { g.beginPath(); g.moveTo(0, -s * 1.3); g.quadraticCurveTo(s, 0, 0, s * 1.3); g.quadraticCurveTo(-s, 0, 0, -s * 1.3); g.fill(); g.strokeStyle = 'rgba(60,40,10,.3)'; g.lineWidth = .8; g.beginPath(); g.moveTo(0, -s); g.lineTo(0, s * 1.6); g.stroke(); },
    flake(g, s) { g.beginPath(); g.arc(0, 0, s * .6, 0, TAU); g.fill(); },
    heart(g, s) { g.beginPath(); g.moveTo(0, s); g.bezierCurveTo(-s * 1.7, -s * .2, -s * .8, -s * 1.3, 0, -s * .4); g.bezierCurveTo(s * .8, -s * 1.3, s * 1.7, -s * .2, 0, s); g.fill(); },
    bubble(g, s) { g.strokeStyle = 'rgba(220,248,255,.85)'; g.lineWidth = 1.2; g.beginPath(); g.arc(0, 0, s, 0, TAU); g.stroke(); g.fillStyle = 'rgba(255,255,255,.8)'; g.beginPath(); g.arc(-s * .35, -s * .35, s * .2, 0, TAU); g.fill(); },
    ember(g, s) { g.globalCompositeOperation = 'lighter'; g.drawImage(GLOW.fire, -s * 2, -s * 2, s * 4, s * 4); g.globalCompositeOperation = 'source-over'; }
  };
  function glow(c) { const e = document.createElement('canvas'); e.width = e.height = 64; const g = e.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, `rgba(${c},1)`); q.addColorStop(.25, `rgba(${c},.55)`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(0, 0, 64, 64); return e; }
  const GLOW = { fire: glow('255,150,50'), fly: glow('214,255,120'), white: glow('255,250,225'), amber: glow('255,170,30') };

  /* Đám hạt bay: rơi xuống (up = false) hoặc nổi lên. src() trả về {k: hình, c: màu} cho hạt mới */
  function flock(W, H, n, src, o = {}) {
    const up = o.up, S = o.size || [3, 6], V = o.v || [.4, 1.1], ps = [];
    const make = first => ({ ...src(), x: o.x ? o.x() : R(-.1, 1.05) * W, y: first ? R(0, H) : up ? H + 12 : -12, s: R(...S), v: R(...V), a: R(0, TAU), w: R(-.04, .04), ph: R(0, TAU), al: 0 });
    for (let i = 0; i < n; i++) ps.push(make(!o.x));
    return (g, dt) => ps.forEach((p, i) => {
      p.ph += .03 * dt; p.a += p.w * dt; p.al = Math.min(1, p.al + .04 * dt); p.y += (up ? -1 : 1) * p.v * dt; p.x += ((o.wind || 0) + Math.sin(p.ph) * .45) * dt;
      if (up ? p.y < (o.top || 0) * H - 12 : p.y > H + 12) ps[i] = make(false);
      g.save(); g.globalAlpha = p.al * (o.top ? clamp((p.y - o.top * H) / (H * .3)) : 1); g.translate(p.x, p.y); g.rotate(p.a); g.fillStyle = p.c; SHAPE[p.k](g, p.s); g.restore();
    });
  }
  const of = (k, cols) => () => ({ k, c: pick(cols) });

  /* ======================= Ô SỐNG DẬY ======================= */
  /* I(u,v): điểm trên ảnh gốc (0..1) → toạ độ trong ô, khớp cách ảnh được cắt cho vừa ô */
  function mapImg(tile, W, H) {
    const im = tile.querySelector('.bshot'); if (!im || !im.naturalWidth) return null;
    const pos = getComputedStyle(im).objectPosition.split(' ').map(v => parseFloat(v) / 100), s = Math.max(W / im.naturalWidth, H / im.naturalHeight), w = im.naturalWidth * s, h = im.naturalHeight * s, x = (W - w) * pos[0], y = (H - h) * pos[1];
    const I = (u, v) => [x + u * w, y + v * h]; Object.assign(I, { im, s, w, h, x, y }); return I;
  }
  const TILE = {
    xmas: (W, H) => flock(W, H, 30, of('flake', WHITE), { size: [2, 5] }),
    tet: (W, H) => flock(W, H, 18, of('petal', [...PINK, ...GOLD]), { size: [3, 6], wind: .35 }),
    wed: (W, H) => flock(W, H, 12, of('heart', ['#fff', '#ffd9e2', '#ff8fa9']), { size: [3, 6], up: true }),
    fam: (W, H) => flock(W, H, 12, of('leaf', GREEN), { size: [4, 6], wind: .5 }),
    flo: (W, H) => flock(W, H, 16, of('petal', PINK), { size: [3, 6], wind: .4 }),
    rdr: (W, H) => {
      const lv = flock(W, H, 7, of('leaf', FALL), { size: [3, 5], wind: .7 });
      return (g, dt, t) => { for (let i = 0; i < 3; i++) { const x = ((t * (.012 + i * .006) + i * 170) % (W * 1.8)) - W * .5; g.globalAlpha = .4; g.drawImage(GLOW.white, x, H * (.42 + i * .16), W * .7, H * .34); } g.globalAlpha = 1; lv(g, dt); };
    },
    /* bốn mùa đổi nhau mỗi 3 giây */
    bike: (W, H) => { const M = [['petal', PINK], ['petal', GOLD], ['leaf', FALL], ['flake', WHITE]], t0 = performance.now(); return flock(W, H, 26, () => { const m = M[((performance.now() - t0) / 3000 | 0) % 4]; return { k: m[0], c: pick(m[1]) }; }, { size: [3, 6], v: [1, 2.2], wind: .8 }); },
    /* mặt nước gợn: vẽ lại ảnh theo từng dải ngang lệch nhau */
    sea: (W, H, I) => {
      const bb = flock(W, H, 14, of('bubble', WHITE), { size: [2, 6], v: [.5, 1.3], up: true });
      return (g, dt, t) => {
        if (I) { const k = 1.04, w = I.w * k, h = I.h * k, x = I.x - I.w * .02, y = I.y - I.h * .02, n = 48, sh = I.im.naturalHeight / n;
          for (let i = 0; i < n; i++) { const dy = y + i * h / n; if (dy > H || dy + h / n < 0) continue; g.drawImage(I.im, 0, i * sh, I.im.naturalWidth, sh, x + Math.sin(i * .42 + t * .0024) * 3, dy, w, h / n + .8); } }
        g.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 4; i++) { const x = W * (.12 + i * .24) + Math.sin(t * .0005 + i * 2) * 26, a = .07 + .05 * Math.sin(t * .0011 + i * 1.7); g.fillStyle = `rgba(170,235,255,${a})`; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 26, 0); g.lineTo(x - 18, H); g.lineTo(x - 80, H); g.fill(); }
        g.globalCompositeOperation = 'source-over'; bb(g, dt);
      };
    },
    /* bụi băng chạy theo vành sao Thổ, sao lấp lánh */
    uni: (W, H, I) => {
      const st = Array.from({ length: 34 }, () => [R(0, W), R(0, H), R(.5, 1.5), R(0, TAU)]), rk = Array.from({ length: 46 }, () => [R(0, TAU), R(.31, .47), R(.6, 1.7)]);
      return (g, dt, t) => {
        g.fillStyle = '#fff'; for (const s of st) { g.globalAlpha = .15 + .7 * Math.abs(Math.sin(t * .0016 + s[3])); g.fillRect(s[0], s[1], s[2], s[2]); }
        if (I) { const [cx, cy] = I(.5, .51), w = I.w; g.save(); g.translate(cx, cy); g.rotate(-.33); g.fillStyle = '#ffeccb';
          for (const r of rk) { r[0] += .006 * dt * (.45 / r[1]); const x = Math.cos(r[0]) * r[1] * w, y = Math.sin(r[0]) * r[1] * w * .46; if (y < 0 && Math.hypot(x, y) < w * .21) continue; g.globalAlpha = .85; g.beginPath(); g.arc(x, y, r[2], 0, TAU); g.fill(); } g.restore(); }
        g.globalAlpha = 1;
      };
    },
    /* lửa trại bập bùng, tàn lửa bay */
    evo: (W, H, I) => {
      const f = I ? I(.495, .56) : [W / 2, H * .6], em = flock(W, f[1], 18, of('ember', WHITE), { size: [1, 2.4], v: [.5, 1.4], up: true, x: () => f[0] + R(-9, 9) });
      return (g, dt, t) => { const k = .75 + .16 * Math.sin(t * .011) + .1 * Math.sin(t * .027 + 1), r = H * .8 * k; g.globalCompositeOperation = 'lighter'; g.globalAlpha = .5 * k; g.drawImage(GLOW.fire, f[0] - r, f[1] - r * .8, r * 2, r * 1.6); g.globalAlpha = .9 * k; g.drawImage(GLOW.white, f[0] - 13, f[1] - 18 * k, 26, 30); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; em(g, dt); };
    },
    /* xi nhan nháy, đèn pha rọi */
    drv: (W, H, I) => (g, dt, t) => {
      if (!I) return; const a = I(.3, .56), b = I(.4, .635), on = t % 900 < 480; g.globalCompositeOperation = 'lighter';
      for (const p of [a, b]) { g.globalAlpha = .75; g.drawImage(GLOW.white, p[0] - 13, p[1] - 13, 26, 26); g.globalAlpha = .28; g.save(); g.translate(p[0], p[1]); g.rotate(2.45); g.drawImage(GLOW.white, 0, -20, W * .3, 40); g.restore(); }
      if (on) { g.globalAlpha = 1; g.drawImage(GLOW.amber, b[0] - 11, b[1] - 20, 36, 36); } g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    },
    /* quả cầu bay qua lại trên lưới */
    bdm: (W, H, I) => (g, dt, t) => {
      if (!I) return; const a = I(.6, .6), b = I(.55, .29), at = p => { const q = p % 2, f = q < 1 ? q : 2 - q, z = 1 - f * .5; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f - Math.sin(f * Math.PI) * H * .3, z]; }, p = t / 850;
      for (let i = 9; i >= 0; i--) { const [x, y, z] = at(p - i * .022 + 2); g.globalAlpha = i ? .5 * (1 - i / 10) : 1; g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, (i ? 2.6 - i * .15 : 4.2) * z, 0, TAU); g.fill(); } g.globalAlpha = 1;
    }
  };
  const kind = t => [...t.classList].find(c => TILE[c]);
  let cur = null;
  function wake(tile) {
    if (cur && cur.tile === tile) return; if (cur) { const o = cur; o.tile.classList.remove('alive'); o.c.style.opacity = 0; setTimeout(() => o.c.remove(), 400); cur = null; }
    const k = tile && kind(tile); if (!k) return;
    const art = tile.querySelector('.art'), W = art.clientWidth, H = art.clientHeight, d = Math.min(devicePixelRatio || 1, 2), c = document.createElement('canvas'); c.className = 'tfx'; c.width = W * d; c.height = H * d;
    const im = tile.querySelector('.bshot'); if (im && !im.naturalWidth) { im.addEventListener('load', () => { if (cur && cur.tile === tile) { cur.c.remove(); cur = null; wake(tile); } }, { once: true }); }
    art.append(c); tile.classList.add('alive'); const g = c.getContext('2d'), draw = TILE[k](W, H, mapImg(tile, W, H)); g.scale(d, d); cur = { tile, c };
    requestAnimationFrame(() => c.style.opacity = 1);
    let last = performance.now(); (function f(t) { if (!c.isConnected) return; requestAnimationFrame(f); if (API.pause) return; const dt = clamp((t - last) / 50) * 3; last = t; g.clearRect(0, 0, W, H); draw(g, dt, t); })(last);
  }
  function initTiles() {
    if (reduce) return; const ts = [...document.querySelectorAll('.tile')].filter(kind);
    if (matchMedia('(hover: hover) and (pointer: fine)').matches) { for (const t of ts) { t.addEventListener('pointerenter', () => wake(t)); t.addEventListener('pointerleave', () => wake(null)); t.addEventListener('focus', () => t.matches(':focus-visible') && wake(t)); t.addEventListener('blur', () => wake(null)); } return; }
    let tm = 0; const near = () => { let b = null, bd = 1e9; for (const t of ts) { const r = t.getBoundingClientRect(); if (!r.width) continue; const d = Math.abs(r.top + r.height / 2 - innerHeight / 2) + Math.abs(r.left + r.width / 2 - innerWidth / 2) * .1; if (d < bd) { bd = d; b = t; } } wake(b); };
    addEventListener('scroll', () => { clearTimeout(tm); tm = setTimeout(near, 140); }, { passive: true }); setTimeout(near, 1500);
  }

  /* ======================= CỬA VÀO RIÊNG TỪNG TRANG ======================= */
  /* Mỗi kiểu nhận (g, p 0→1 là độ che phủ, ms, dt) và phải phủ kín màn hình khi p = 1 */
  const grad = (g, H, a, b) => { const q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, a); q.addColorStop(1, b); return q; };
  /* sóng dâng từ dưới lên: nhiều lớp màu, lớp sau chậm hơn một nhịp; lớp cuối phủ kín */
  function rise(W, H, layers, o = {}) {
    const amp = o.amp || 22, len = o.len || 190;
    return (g, p, ms) => layers.forEach((c, i) => {
      const last = i === layers.length - 1, q = clamp(p * 1.25 - i * .25 / Math.max(1, layers.length - 1)), top = H + amp * 2 - q * (H + amp * 5); g.fillStyle = Array.isArray(c) ? grad(g, H, ...c) : c; g.globalAlpha = last ? 1 : .85; g.beginPath(); g.moveTo(0, H); g.lineTo(0, top);
      for (let x = 0; x <= W + 12; x += 12) { const w = o.spike ? -Math.abs(Math.sin(x / 38 + i + ms * .006)) * amp * (1 + Math.sin(x * .7 + ms * .01) * .5) : Math.sin(x / len * TAU + ms * .005 + i * 1.8) * amp + Math.sin(x / len * 2.7 * TAU - ms * .004) * amp * .3; g.lineTo(x, top + w); }
      g.lineTo(W, H); g.closePath(); g.fill(); g.globalAlpha = 1;
    });
  }
  const circle = (W, H, x, y, a, b) => { const r = Math.hypot(Math.max(x, W - x), Math.max(y, H - y)) + 10; return (g, p) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.beginPath(); g.arc(x, y, r * p, 0, TAU); g.fill(); }; };
  /* dải nghiêng quét ngang từ trái sang */
  const band = (g, W, H, p, c) => { const s = H * .22, x = -s + p * (W + s * 2); g.fillStyle = c; g.beginPath(); g.moveTo(0, 0); g.lineTo(x, 0); g.lineTo(x - s, H); g.lineTo(0, H); g.fill(); return [x, s]; };
  const many = (W, small, big) => W < 600 ? small : big;
  const DOOR = {
    sea: (W, H) => { const w = rise(W, H, ['rgba(170,235,250,.8)', 'rgba(60,170,205,.9)', ['#1f93b8', '#06293f']], { amp: 26, len: W < 600 ? 260 : 420 }), b = flock(W, H, many(W, 30, 60), of('bubble', WHITE), { size: [4, 15], v: [6, 13], up: true }); return (g, p, ms, dt) => { w(g, p, ms); g.save(); g.beginPath(); const top = H * (1 - p); g.rect(0, top, W, H); g.clip(); b(g, dt); g.restore(); }; },
    /* nhảy siêu không gian: sao kéo thành vệt từ giữa màn hình */
    uni: (W, H, x, y) => { const c = circle(W, H, x, y, '#1b1f4a', '#04050f'), st = Array.from({ length: many(W, 130, 260) }, () => [R(0, TAU), R(.02, .7), pick(['#fff', '#c9d8ff', '#ffe9c4'])]), M = Math.hypot(W, H) / 2; return (g, p, ms, dt) => { c(g, p); const v = Math.pow(clamp(ms / 1000), 2.2); g.lineCap = 'round'; for (const s of st) { const r0 = s[1]; s[1] += (.002 + v * .05) * dt * (.3 + s[1]); const a = Math.cos(s[0]), b = Math.sin(s[0]); if (s[1] > 1.1) { s[1] = R(.02, .15); continue; } if (p < .35) continue; g.globalAlpha = clamp((p - .35) * 3) * (.4 + s[1]); g.strokeStyle = s[2]; g.lineWidth = 1 + s[1] * 1.8; g.beginPath(); g.moveTo(W / 2 + a * r0 * M, H / 2 + b * r0 * M); const r1 = s[1] + .006 + v * .22 * s[1]; g.lineTo(W / 2 + a * r1 * M, H / 2 + b * r1 * M); g.stroke(); } g.globalAlpha = 1; }; },
    /* cánh hoa cuốn theo vòng xoáy */
    flo: (W, H, x, y) => { const c = circle(W, H, x, y, '#f7c6d0', '#c45a74'), M = Math.hypot(W, H) * .6, ps = Array.from({ length: many(W, 70, 130) }, () => ({ a: R(0, TAU), r: R(.05, 1), s: R(8, 20), c: pick(PINK), k: R(0, TAU) })); return (g, p, ms, dt) => { c(g, p); for (const o of ps) { o.a += .035 * dt * (1.3 - o.r); o.k += .06 * dt; const r = o.r * M * out(clamp(ms / 800)); g.save(); g.globalAlpha = clamp(ms / 200); g.translate(x + (W / 2 - x) * p + Math.cos(o.a) * r, y + (H / 2 - y) * p + Math.sin(o.a) * r); g.rotate(o.k); g.scale(1, .55 + .45 * Math.sin(o.k)); g.fillStyle = o.c; SHAPE.petal(g, o.s); g.restore(); } }; },
    /* lật trang: hai trang giấy rồi tới bìa sách */
    rdr: (W, H) => (g, p) => [['#f4ecd6', '#d9ccab'], ['#efe5cb', '#cfc09b'], ['#8c3138', '#5c1b22']].forEach((c, i) => { const q = io(clamp(p * 1.5 - i * .25)); if (!q) return; const x = W * (1 - q * 1.12), bend = Math.sin(q * Math.PI) * W * .16, sh = g.createLinearGradient(x - 50, 0, x + W * .3, 0); g.save(); g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 40; sh.addColorStop(0, c[1]); sh.addColorStop(.35, c[0]); sh.addColorStop(1, c[0]); g.fillStyle = sh; g.beginPath(); g.moveTo(x + bend, 0); g.quadraticCurveTo(x - bend, H * .5, x + bend * .6, H); g.lineTo(W + 60, H); g.lineTo(W + 60, 0); g.fill(); g.restore(); if (i < 2) { g.fillStyle = 'rgba(90,70,40,.2)'; for (let y = H * .16; y < H * .86; y += 30) g.fillRect(x + W * .16, y, W * (.62 + .16 * Math.sin(y)), 4); } }),
    /* phong bì khép lại */
    wed: (W, H) => { const h = flock(W, H, 22, of('heart', ['#fff', '#ffd9e2', '#ffb3c4']), { size: [5, 12], v: [2, 5], up: true }); return (g, p, ms, dt) => { const a = out(clamp(p * 1.7)), b = io(clamp(p * 1.7 - .6)), y0 = H - a * H * .72; g.fillStyle = grad(g, H, '#e58fa2', '#b5475f'); g.beginPath(); g.moveTo(0, y0); g.lineTo(W / 2, y0 + H * .2 * a); g.lineTo(W, y0); g.lineTo(W, H); g.lineTo(0, H); g.fill(); g.save(); g.shadowColor = 'rgba(80,10,30,.5)'; g.shadowBlur = 34; g.fillStyle = grad(g, H, '#f3b6c2', '#c8607a'); const t = b * H * .42; g.beginPath(); g.moveTo(0, -40); g.lineTo(W, -40); g.lineTo(W, t); g.lineTo(W / 2, t + b * H * .24); g.lineTo(0, t); g.fill(); g.restore(); if (p > .6) h(g, dt); }; },
    /* tán lá mọc lên */
    fam: (W, H) => { const w = rise(W, H, ['#cfe39a', '#8fbf5a', ['#5f9a45', '#5b3a1e']], { amp: 30, len: 120 }), l = flock(W, H, many(W, 26, 50), of('leaf', GREEN), { size: [8, 15], v: [2, 6], up: true, wind: 1 }); return (g, p, ms, dt) => { w(g, p, ms); if (p > .3) l(g, dt); }; },
    /* mặt đường quét qua, mép cờ ca-rô */
    drv: (W, H) => (g, p, ms) => { const [x, s] = band(g, W, H, p, '#474d57'), n = 26, k = 3; g.save(); g.beginPath(); g.moveTo(0, 0); g.lineTo(x, 0); g.lineTo(x - s, H); g.lineTo(0, H); g.clip(); g.fillStyle = '#fff'; const L = 130, off = (ms * 1.6) % (L * 2); for (let i = -2; i * L * 2 < W + L * 2; i++) g.fillRect(i * L * 2 - off + L * 2, H * .82, L, 12); g.fillStyle = '#ffd84a'; g.fillRect(0, H * .1, W, 7); g.fillRect(0, H * .95, W, 7); g.restore(); const c = H / n; for (let r = 0; r < n; r++) for (let j = 0; j < k; j++) { g.fillStyle = (r + j) % 2 ? '#111' : '#fff'; g.fillRect(x - s * (r / n) - (j + 1) * c, r * c, c + 1, c + 1); } },
    /* sân cầu quét qua, quả cầu đập thẳng tới màn hình */
    bdm: (W, H) => (g, p, ms) => { band(g, W, H, clamp(p * 1.3), '#eafff5'); band(g, W, H, clamp(p * 1.3 - .06), '#ffd84a'); const [x, s] = band(g, W, H, clamp(p * 1.3 - .12) / .88 * 1.0, '#1f7a57'); g.save(); g.beginPath(); g.moveTo(0, 0); g.lineTo(x, 0); g.lineTo(x - s, H); g.lineTo(0, H); g.clip(); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 5; g.strokeRect(W * .12, H * .1, W * .76, H * .8); g.beginPath(); g.moveTo(W * .5, H * .1); g.lineTo(W * .5, H * .9); g.moveTo(W * .12, H * .5); g.lineTo(W * .88, H * .5); g.stroke(); g.restore(); },
    /* bốn mùa nối nhau tràn vào */
    bike: (W, H) => { const C = ['#f7a8c4', '#7cc35a', '#e08a35', '#9fc6e6'], f = [flock(W, H, 18, of('petal', PINK), { size: [7, 13], v: [2, 6], wind: 4 }), flock(W, H, 14, of('leaf', FALL), { size: [7, 13], v: [2, 6], wind: 4 }), flock(W, H, 24, of('flake', WHITE), { size: [4, 9], v: [2, 6], wind: 4 })]; return (g, p, ms, dt) => { C.forEach((c, i) => band(g, W, H, clamp(p * 1.6 - i * .2), c)); if (p > .25) f.forEach(d => d(g, dt)); }; },
    /* lửa bùng lên, tàn lửa bay */
    evo: (W, H) => { const w = rise(W, H, ['#ffd36b', '#f28a2a', '#a83a12', ['#3a1a0c', '#140804']], { spike: true, amp: 38 }), e = flock(W, H, many(W, 40, 80), of('ember', WHITE), { size: [4, 10], v: [4, 11], up: true }); return (g, p, ms, dt) => { w(g, p, ms); if (p > .2) e(g, dt); }; },
    /* tuyết dâng */
    xmas: (W, H) => { const w = rise(W, H, ['#d9ecf7', '#fff', ['#1b6a45', '#7d1f2a']], { amp: 20, len: W < 600 ? 240 : 380 }), s = flock(W, H, many(W, 50, 100), of('flake', WHITE), { size: [4, 11], v: [3, 8] }); return (g, p, ms, dt) => { w(g, p, ms); s(g, dt); }; },
    /* nền đỏ, pháo hoa vàng */
    tet: (W, H, x, y) => { const c = circle(W, H, x, y, '#e8462f', '#a80f1b'), fw = fireworks(() => [R(.12, .88) * W, R(.12, .8) * H], many(W, 5, 6)); return (g, p, ms, dt) => { c(g, p); if (p > .3) fw(g, dt, ms, 110); }; }
  };
  function portal(c, tile, x, y) {
    const W = innerWidth, H = innerHeight, d = Math.min(devicePixelRatio || 1, 1.5), g = c.getContext('2d'); c.width = W * d; c.height = H * d; g.scale(d, d);
    const cs = getComputedStyle(tile), v = n => cs.getPropertyValue(n).trim(), k = kind(tile), draw = k && DOOR[k] ? DOOR[k](W, H, x, y) : circle(W, H, x, y, v('--c1'), v('--c2'));
    const t0 = performance.now(); let last = t0; API.pause = true;
    (function f(t) { if (!c.isConnected) { API.pause = false; return; } requestAnimationFrame(f); const ms = Math.max(0, t - t0), dt = clamp((t - last) / 50) * 3; last = t; g.clearRect(0, 0, W, H); draw(g, io(clamp(ms / 680)), ms, dt); })(t0);
  }

  /* ======================= BẦU TRỜI: chim, đom đóm, cánh hoa, pháo hoa ======================= */
  function fireworks(where, burstMax) {
    let sp = [], next = 0; const COL = ['255,216,74', '255,120,120', '255,170,220', '150,220,255', '190,255,150'];
    return (g, dt, t, gap) => {
      if (t > next) { next = t + gap * R(.6, 1.4); if (sp.length < burstMax * 60) { const [x, y] = where(), c = pick(COL), n = 46, v = R(2.4, 4); for (let i = 0; i < n; i++) { const a = i / n * TAU, q = v * R(.55, 1); sp.push({ x, y, vx: Math.cos(a) * q, vy: Math.sin(a) * q, l: 1, c }); } } }
      g.lineWidth = 2; g.lineCap = 'round';
      for (const p of sp) { p.vx *= 1 - .022 * dt; p.vy = p.vy * (1 - .022 * dt) + .025 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.l -= .014 * dt; if (p.l <= 0) continue; g.strokeStyle = `rgba(${p.c},${p.l.toFixed(2)})`; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * 4, p.y - p.vy * 4); g.stroke(); }
      sp = sp.filter(p => p.l > 0); return sp.length;
    };
  }
  let birds = null, nextBird = 0, flies = [], petals = null, pW = 0, fire = null, SW = 0, SH = 0;
  /* st: trạng thái từ SKY (bird, fly, petal, firework). Trả về true nếu có vẽ */
  function sky(g, W, H, dt, t, st, light) {
    SW = W; SH = H; let on = false; const small = W < 600;
    if (st.bird && !birds && t > nextBird) { const L = Math.random() < .5, n = 5 + (Math.random() * 5 | 0); birds = { d: L ? 1 : -1, x: L ? -40 : W + 40, y: R(.05, .16) * H, v: R(1.1, 1.6), b: Array.from({ length: n }, (_, i) => { const r = (i + 1) >> 1; return [r * 21 + R(-4, 4), (i % 2 ? 1 : -1) * r * 11 + R(-3, 3), R(0, TAU), R(6, 8.5)]; }) }; }
    if (birds) { on = true; birds.x += birds.v * birds.d * dt; g.strokeStyle = light ? 'rgba(50,40,70,.75)' : 'rgba(190,190,225,.6)'; g.lineWidth = 1.7; g.lineCap = 'round'; for (const b of birds.b) { b[2] += .13 * dt; const x = birds.x - b[0] * birds.d, y = birds.y + b[1] + Math.sin(t * .001 + b[0]) * 3, w = Math.sin(b[2]) * b[3] * .55, s = b[3]; g.beginPath(); g.moveTo(x - s, y - w); g.quadraticCurveTo(x - s * .4, y - w * .6 - 2, x, y); g.quadraticCurveTo(x + s * .4, y - w * .6 - 2, x + s, y - w); g.stroke(); } if (birds.x < -260 || birds.x > W + 260 || !st.bird && (birds.x < -30 || birds.x > W + 30)) { birds = null; nextBird = t + R(9000, 18000); } }
    if (st.fly || flies.length) { const n = st.fly ? small ? 9 : 18 : 0; while (flies.length < n) flies.push({ x: R(0, W), y: R(.35, 1) * H, a: R(0, TAU), p: R(0, TAU), o: 0 }); g.globalCompositeOperation = 'lighter'; for (const f of flies) { on = true; f.o = clamp(f.o + (n ? .01 : -.02) * dt); f.a += R(-.09, .09) * dt; f.p += .035 * dt; f.x += Math.cos(f.a) * .5 * dt; f.y += Math.sin(f.a) * .35 * dt; if (f.x < -10) f.x = W + 10; if (f.x > W + 10) f.x = -10; if (f.y < H * .3) f.a = R(.4, 2.7); if (f.y > H) f.a = -R(.4, 2.7); const k = Math.max(0, Math.sin(f.p)); g.globalAlpha = f.o * k; g.drawImage(GLOW.fly, f.x - 11, f.y - 11, 22, 22); } g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; if (!n && flies.every(f => !f.o)) flies = []; }
    if (st.petal) { on = true; if (!petals || pW !== W) { petals = flock(W, H, small ? 16 : 34, of('petal', [...PINK, ...PINK, ...GOLD]), { size: [4, 8], v: [.5, 1.3], wind: .5 }); pW = W; } petals(g, dt); } else petals = null;
    if (st.firework) { on = true; fire = fire || fireworks(() => [R(.05, .95) * SW, R(.06, .4) * SH], 3); fire(g, dt, t, 2600); }
    return on;
  }

  /* ======================= TRĂNG THEO NGÀY ÂM LỊCH ======================= */
  /* tuần trăng 0..1 (0 = trăng non, .5 = rằm), tính từ kỳ trăng non 6/1/2000 18:14 GMT */
  const phase = d => { const m = 29.530588853, a = ((d - Date.UTC(2000, 0, 6, 18, 14)) / 864e5) % m; return (a + m) % m / m; };
  function moon(date) {
    const k = phase(date), wane = k > .5, q = wane ? 1 - k : k, rx = Math.abs(Math.cos(q * TAU)) * 46, lit = (1 - Math.cos(k * TAU)) / 2;
    const s = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><defs><radialGradient id='a' cx='.42' cy='.4'><stop offset='0' stop-color='#fffdf4'/><stop offset='1' stop-color='#cdd7ee'/></radialGradient><clipPath id='c'><path d='M50 4A46 46 0 0 1 50 96A${rx.toFixed(1)} 46 0 0 ${q < .25 ? 0 : 1} 50 4'/></clipPath></defs><circle cx='50' cy='50' r='46' fill='#8fa2d0' fill-opacity='.2'/><g ${wane ? "transform='matrix(-1 0 0 1 100 0)'" : ''}><g clip-path='url(#c)'><circle cx='50' cy='50' r='46' fill='url(#a)'/><g fill='#8c9bc0' fill-opacity='.42'><circle cx='34' cy='38' r='9'/><circle cx='62' cy='60' r='13'/><circle cx='61' cy='27' r='6'/><circle cx='40' cy='71' r='7'/><circle cx='77' cy='42' r='5'/></g></g></g></svg>`;
    return { url: `url("data:image/svg+xml,${encodeURIComponent(s)}")`, lit };
  }

  /* ======================= DỊP LỄ ======================= */
  window.__season = function () {
    const n = new Date(), m = n.getMonth(), d = n.getDate(); if (m === 11 && d >= 10) return 'xmas';
    const e = document.querySelector('.tile.tet'); if (!e) return ''; const [y, mo, da] = e.dataset.date.split('-').map(Number), k = (new Date(y, m, d) - new Date(y, mo - 1, da)) / 864e5; return n.getFullYear() === y && k >= -7 && k <= 6 ? 'tet' : '';
  };
  /* cành đào / cành mai ở góc trên */
  function branch(cols, core) {
    const f = [[52, 50, 11], [96, 62, 13], [120, 98, 10], [150, 70, 14], [186, 96, 12], [214, 74, 10], [236, 112, 13], [172, 134, 11], [78, 100, 9], [262, 96, 8], [142, 40, 9], [204, 40, 8]];
    const fl = ([x, y, r], i) => `<g transform='translate(${x} ${y}) rotate(${i * 47})'>` + [0, 72, 144, 216, 288].map(a => `<ellipse cy='${-r * .62}' rx='${r * .46}' ry='${r * .6}' fill='${cols[i % cols.length]}' transform='rotate(${a})'/>`).join('') + `<circle r='${r * .24}' fill='${core}'/></g>`;
    return `<svg viewBox='0 0 290 160' aria-hidden='true'><g fill='none' stroke='#5a3a2c' stroke-linecap='round'><path d='M-6 18Q70 60 150 68T282 100' stroke-width='6'/><path d='M84 56Q110 84 124 104M150 68Q170 40 206 38M196 78Q186 112 170 136M60 46Q74 76 78 102M118 62Q130 48 144 38' stroke-width='3'/></g>${f.map(fl).join('')}</svg>`;
  }
  const API = { pause: false, moon, sky, portal, initTiles, branch };
  return API;
})();

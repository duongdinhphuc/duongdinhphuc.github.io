/* Ngọn núi ở đầu tủ truyện: đọc tới đâu, đèn trên đường núi sáng tới đó, đỉnh núi là chương cuối.
   Phong cảnh vẽ một lần trên canvas (vẽ lại khi đổi ngày/đêm hoặc đổi cỡ màn hình); đường và đèn là SVG nằm đè lên.
   Mọi toạ độ tính trong khung 2400 x 600, cắt giống preserveAspectRatio="xMidYMax slice". */
const W = 2400, H = 600, PX = 1240, PY = 118;
export const seeded = s => () => (s = Math.imul(s ^ s >>> 15, s | 1), s ^= s + Math.imul(s ^ s >>> 7, s | 61), ((s ^ s >>> 14) >>> 0) / 4294967296);
const hash = n => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
const noise = (x, k) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return hash(i + k * 57) * (1 - u) + hash(i + 1 + k * 57) * u; };
const fbm = (x, k, n = 5) => { let v = 0, a = .5; for (let i = 0; i < n; i++) { v += a * noise(x, k + i); x *= 2.07; a *= .5; } return v; };
const peak = (x, at, top, wide, tall) => top + tall * (1 - Math.exp(-Math.pow(Math.abs(x - at) / wide, 1.22)));

const main = x => { const d = Math.abs(x - PX); return Math.min(peak(x, PX, PY, x < PX ? 255 : 330, 440), peak(x, PX - 215, 292, 150, 260), peak(x, PX + 262, 318, 190, 240)) + (fbm(x / 46, 3) - .5) * Math.min(90, 6 + d * .42); };
const LAYERS = [
  { y: x => Math.min(peak(x, 700, 250, 260, 200), peak(x, 1800, 215, 300, 230), peak(x, 180, 270, 280, 180), 470) + (fbm(x / 90, 11) - .5) * 70, c: 0, fade: 210 },
  { y: x => Math.min(peak(x, 430, 285, 230, 240), peak(x, 2110, 270, 260, 250), peak(x, 960, 345, 190, 170), 520) + (fbm(x / 70, 23) - .5) * 80, c: 1, fade: 230 },
  { y: main, c: 2, fade: 430, ink: 1 },
  { y: x => 512 - 70 * Math.exp(-Math.pow((x - 560) / 300, 2)) - 90 * Math.exp(-Math.pow((x - 1960) / 330, 2)) + (fbm(x / 120, 37) - .5) * 60, c: 3, fade: 200, tree: [9, 20] },
  { y: x => 572 - 95 * Math.exp(-Math.pow((x - 250) / 330, 2)) - 80 * Math.exp(-Math.pow((x - 2240) / 330, 2)) + (fbm(x / 150, 51) - .5) * 40, c: 4, fade: 240, tree: [20, 46] }
];
const LOOK = {
  light: { sky: ['#a9c6cf', '#d3dfdc', '#f3e9d2'], sun: ['rgba(255,240,205,.95)', 'rgba(255,226,170,0)', 1590, 190, 210], hill: ['#a9c0c2', '#8fadac', '#5f8784', '#48716b', '#2c5550'], mist: '#e9ebe0', ink: 'rgba(18,52,52,', lit: 'rgba(255,255,244,' },
  dark: { sky: ['#071318', '#10262d', '#294248'], sun: ['rgba(238,240,220,1)', 'rgba(150,190,190,0)', 1640, 130, 170], hill: ['#24404a', '#1d3640', '#1a3138', '#11242a', '#0a181c'], mist: '#2d484e', ink: 'rgba(2,10,14,', lit: 'rgba(170,205,205,' }
};

/* đường lên núi: zíc zắc trên mặt núi, càng lên cao càng hẹp */
const PATH = Array.from({ length: 161 }, (_, i) => {
  const s = i / 160, y = 520 - (520 - PY - 6) * Math.pow(s, .92), d = 300 * Math.pow(-Math.log(1 - Math.min(.97, Math.max(0, (y - PY) / 440))), 1 / 1.22);
  return [PX + Math.min(170, d * .5) * Math.sin(s * Math.PI * 5.4 + .5) * (1 - s * .25), y];
});
const LEN = PATH.reduce((a, p, i) => (a.push(i ? a[i - 1] + Math.hypot(p[0] - PATH[i - 1][0], p[1] - PATH[i - 1][1]) : 0), a), []);
const spot = t => { const l = t * LEN.at(-1); let i = LEN.findIndex(v => v >= l); if (i < 1) return PATH[0]; const k = (l - LEN[i - 1]) / (LEN[i] - LEN[i - 1] || 1); return [0, 1].map(j => PATH[i - 1][j] + (PATH[i][j] - PATH[i - 1][j]) * k); };
const LAMPS = 9;

function pine(g, x, y, h, r) {
  g.beginPath(); g.moveTo(x, y - h);
  for (let i = 1; i <= 4; i++) { const w = h * .085 * i * (1 + r() * .35), yy = y - h + h * .23 * i; g.lineTo(x + w, yy); g.lineTo(x + w * .45, yy - h * .02); }
  for (let i = 4; i; i--) { const w = h * .085 * i * (1 + r() * .35), yy = y - h + h * .23 * i; g.lineTo(x - w * .45, yy - h * .02); g.lineTo(x - w, yy); }
  g.closePath(); g.fill(); g.fillRect(x - h * .02, y - h * .1, h * .04, h * .14);
}

export function mountain(host) {
  const cv = host.querySelector('canvas'), svg = host.querySelector('svg'); let theme = 'light', now = 0, raf = 0, size = '';
  const path = PATH.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('preserveAspectRatio', 'xMidYMax slice');
  svg.innerHTML = `<defs><radialGradient id="gl"><stop offset="0" stop-color="#ffd98a" stop-opacity=".95"/><stop offset=".35" stop-color="#ffb44d" stop-opacity=".4"/><stop offset="1" stop-color="#ff9d2e" stop-opacity="0"/></radialGradient></defs>
    <path class="way" d="${path}"/><path class="done" d="${path}" pathLength="1"/>
    ${Array.from({ length: LAMPS }, (_, i) => { const [x, y] = spot((i + 1) / LAMPS); return i === LAMPS - 1
      ? `<g class="lp" transform="translate(${x} ${y + 3})"><circle r="46" cy="-12" fill="url(#gl)"/><path class="post" d="M-17-13Q-9-15-7-22L7-22Q9-15 17-13ZM-11-13H11V0H-11ZM-10-22Q-5-24-3-30H3Q5-24 10-22Z"/><path class="fire" d="M-7-10h5V-2h-5ZM2-10h5V-2h-5Z"/></g>`
      : `<g class="lp" transform="translate(${x} ${y}) scale(${1.25 - i * .06})"><circle r="26" cy="-9" fill="url(#gl)"/><path class="post" d="M-5-12L0-17 5-12ZM-3.4-12h6.8v6h-6.8ZM-1.4-6h2.8V0h-2.8Z"/><path class="fire" d="M-2-11h4v4h-4Z"/></g>`; }).join('')}
    <g class="me"><circle r="44" fill="url(#gl)"/><circle class="dot" r="6.5"/></g>`;
  const lamps = [...svg.querySelectorAll('.lp')], me = svg.querySelector('.me'), done = svg.querySelector('.done');

  function set(t) {
    now = t; const [x, y] = spot(t); me.setAttribute('transform', `translate(${x} ${y - 4})`); done.style.strokeDashoffset = 1 - t;
    lamps.forEach((l, i) => l.classList.toggle('on', t > 0 && t >= (i + 1) / LAMPS - .004));
  }
  function draw() {
    const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return;
    const key = [w, h, theme].join(); if (key === size) return; size = key;
    const dpr = Math.min(2, devicePixelRatio || 1), L = LOOK[theme], s = Math.max(w / W, h / H), ox = (w - W * s) / 2, oy = h - H * s, r = seeded(77);
    cv.width = w * dpr; cv.height = h * dpr; const g = cv.getContext('2d'); g.scale(dpr, dpr);
    const X = px => (px - ox) / s;   // toạ độ màn hình ra toạ độ cảnh
    let q = g.createLinearGradient(0, 0, 0, h); L.sky.forEach((c, i) => q.addColorStop(i / 2 * .85, c)); g.fillStyle = q; g.fillRect(0, 0, w, h);
    g.save(); g.translate(ox, oy); g.scale(s, s);
    const [c0, c1, sx, sy0, sr] = L.sun, top = -oy / s, right = Math.min(sx, X(w) - 60), sy = right < sx ? 215 : sy0;   // màn hình hẹp: hạ trăng xuống cho khỏi nằm sau nút
    if (theme === 'dark') for (let i = 0; i < 260; i++) { g.globalAlpha = .25 + r() * .7; g.fillStyle = '#eef3e6'; const z = r() < .08 ? 1.7 : .8; g.beginPath(); g.arc(r() * W, top + r() * (360 - top), z, 0, 7); g.fill(); } g.globalAlpha = 1;
    q = g.createRadialGradient(right, sy, 0, right, sy, sr); q.addColorStop(0, c0.replace(/[\d.]+\)$/, theme === 'dark' ? '.3)' : '.95)')); q.addColorStop(1, c1); g.fillStyle = q; g.fillRect(0, top, W, H - top);
    g.fillStyle = theme === 'dark' ? c0 : '#fff8e2'; g.beginPath(); g.arc(right, sy, theme === 'dark' ? 24 : 30, 0, 7); g.fill();
    const a = Math.max(0, X(0) - 40), b = Math.min(W, X(w) + 40), step = Math.max(1, 1 / s);
    for (const l of LAYERS) {
      const shape = new Path2D(); shape.moveTo(a, H + 10); let min = H; for (let x = a; x <= b; x += step) { const y = l.y(x); min = Math.min(min, y); shape.lineTo(x, y); } shape.lineTo(b, H + 10); shape.closePath();
      if (l.tree) { g.fillStyle = L.hill[l.c]; for (let x = a; x < b; x += l.tree[0] * (.35 + r() * .9)) { const n = noise(x / 130, l.c + 70); if (n > .34) pine(g, x, l.y(x) + 3, l.tree[0] + (l.tree[1] - l.tree[0]) * r() * n * 1.3, r); } }
      q = g.createLinearGradient(0, min, 0, min + l.fade); q.addColorStop(0, L.hill[l.c]); q.addColorStop(1, l.c === 4 ? L.hill[4] : L.mist); g.fillStyle = q; g.fill(shape);
      if (l.ink) {   // nét bút chảy dọc sườn núi: bên khuất sáng thì đậm, bên hứng sáng thì nhạt
        g.save(); g.clip(shape); g.lineCap = 'round';
        for (let i = 0; i < 2300; i++) {
          const d = Math.pow(r(), 1.5) * 620 * (r() < .5 ? -1 : 1), x = PX + d, y0 = l.y(x), y = y0 + Math.pow(r(), 1.6) * 250, len = 8 + r() * 34, dir = Math.sign(d) * (.35 + r() * .5), left = fbm(x / 40 + y / 130, 5) > .5, al = (1 - (y - y0) / 270) * (1 - Math.abs(d) / 700);
          g.strokeStyle = (left ? L.ink : L.lit) + (al * (left ? .2 : .13)).toFixed(3) + ')'; g.lineWidth = .8 + r() * 2.6;
          g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + dir * len * .3, y + len * .5, x + dir * len, y + len); g.stroke();
        }
        g.restore();
        g.fillStyle = L.hill[3]; g.globalAlpha = .75; for (let i = 0; i < 120; i++) { const d = (40 + r() * 330) * (r() < .5 ? -1 : 1), x = PX + d, y = l.y(x) + r() * 60; if (noise(x / 30, 90) > .5) pine(g, x, y, 7 + r() * 8, r); } g.globalAlpha = 1;
      }
    }
    g.restore();
  }
  new ResizeObserver(draw).observe(host);
  return {
    theme(t) { theme = t === 'dark' ? 'dark' : 'light'; draw(); },
    /* đi từ chỗ lần trước tới t */
    climb(t, from = now) {
      cancelAnimationFrame(raf); t = Math.min(1, Math.max(0, t));
      if (matchMedia('(prefers-reduced-motion: reduce)').matches || document.hidden || Math.abs(t - from) < .001) return set(t);
      const t0 = performance.now(), ms = 900 + 1500 * Math.abs(t - from), go = n => { const k = Math.min(1, (n - t0) / ms), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; set(from + (t - from) * e); if (k < 1) raf = requestAnimationFrame(go); };
      set(from); raf = requestAnimationFrame(go);
    }
  };
}

/* Dãy núi nhỏ dùng làm thanh tiến độ ở bìa sách và chân trang đọc; cùng tên truyện thì ra cùng dãy núi */
export function ridge(seed, n = 60) {
  const k = [...seed].reduce((a, c) => a * 31 + c.codePointAt(0) | 0, 7) % 997, ys = Array.from({ length: n + 1 }, (_, i) => fbm(i / n * 7, k, 4)), lo = Math.min(...ys), hi = Math.max(...ys);
  const v = ys.map((y, i) => .12 + .88 * ((y - lo) / (hi - lo)) * (.45 + .55 * Math.sin(Math.PI * (.12 + .76 * i / n))));
  return { d: 'M0 100' + v.map((y, i) => `L${(i / n * 100).toFixed(2)} ${(100 - y * 92).toFixed(1)}`).join('') + 'L100 100Z', at: t => { const f = Math.min(.9999, Math.max(0, t)) * n, i = Math.floor(f); return (v[i] + (v[i + 1] - v[i]) * (f - i)) * .92; } };
}

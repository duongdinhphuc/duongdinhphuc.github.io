/* Cảnh giấy của các mẫu thiệp: dải phố đứng yên dưới đáy màn hình, khách cuộn tới đâu cô dâu chú rể đi tới đó, tới cổng hoa cuối đường.
   Hình vẽ sẵn bằng ve.js + the-gioi.js + xuat.sh, mỗi mẫu một thư mục; độ dài, chỗ dừng khai ở mục g của mẫu trong templates.js.
   Mọi thứ chỉ dời bằng transform và chỉ chạy khi có chuyển động, nên cuộn trên điện thoại không khựng. */
const H = 260, CAU = 420, R = 190, CAO = 46;                                      // phải khớp với ve.js
const FW = 124, FH = 132, BUOC = 62;                                              // khung hình đôi uyên ương; điểm mỗi vòng bước
const cauY = (x, bum) => !bum || Math.abs(x - CAU) >= R ? 0 : CAO * (.5 + .5 * Math.cos(Math.PI * (x - CAU) / R));
export function start({ id, g, stage, main, reduce, pv, nang = 0, cho, greeted }) {
  const L = g.L || 2700, CUOI = g.E || 2380, at = f => new URL(`${id}/${f}.webp`, import.meta.url).href;
  const rs = document.documentElement.style; for (const f of ['xa', 'truoc', 'doi', 'mai']) rs.setProperty('--' + f, `url(${at(f)})`); rs.setProperty('--hoa', `url(${at('hoa')})`); rs.setProperty('--dat', g.d);
  /* nang: nhấc dải phố lên khi đã cuộn khỏi bìa, để thanh chuyển mẫu không che chân hai bạn */
  const el = document.createElement('div'); el.className = 'pho'; el.setAttribute('aria-hidden', 'true');
  el.innerHTML = `<i class="veil"></i><div class="in"><div class="far"></div><div class="st">${Array.from({ length: L / 900 }, (_, i) => i).map(i => `<img alt="" style="left:${i * 900}px" ${i ? 'data-' : ''}src="${at('p' + i)}">`).join('')}</div><div class="dv"><i></i></div>${g.bum ? `<div class="st"><img class="lc" alt="" src="${at('cau')}"></div>` : ''}<div class="fr"></div></div>`;
  document.body.append(el);
  stage.insertAdjacentHTML('afterbegin', `<div class="phs" aria-hidden="true"><img class="m1" alt="" src="${at('may')}"><img class="m2" alt="" src="${at('may')}"><img class="m3" alt="" src="${at('may')}"><img class="d1" alt="" src="${at('den')}"><img class="d2" alt="" src="${at('den2')}"><img class="d3" alt="" src="${at('den2')}"><img class="d4" alt="" src="${at('den')}"></div>`);
  const q = s => el.querySelector(s), veil = q('.veil'), box = q('.in'), far = q('.far'), st = el.querySelectorAll('.st'), dv = q('.dv'), sp = dv.firstChild, fr = q('.fr');
  let san = false, s = 1, vw = 0, vh = 0, max = 1, x = CAU, goal = CAU, pha = 0, mat = 1, still = 0, raf = 0, last = 0, chao = null, now = -1;
  /* chờ hình phố đầu tiên và đôi uyên ương tải xong (tối đa 4 giây) rồi mới bắt đầu cảnh chào */
  const ready = Promise.race([Promise.all(['p0', 'doi'].map(f => { const m = new Image(); m.src = at(f); return m.decode().catch(() => {}) })), new Promise(ok => setTimeout(ok, 4000))]).then(() => cho).then(() => { san = true });
  const cam = X => Math.max(0, Math.min(L - vw, X - vw / 2));
  function size() { vh = stage.clientHeight || innerHeight; s = Math.max(.5, Math.min(1.12, vh / 880), innerWidth / L); vw = innerWidth / s; max = Math.max(1, document.documentElement.scrollHeight - innerHeight); box.style.width = vw + 'px'; document.documentElement.style.setProperty('--ph', H * s + nang + 'px'); aim(); if (reduce || pv) x = goal; draw(); go() }
  function aim() { const k = Math.min(1, Math.max(0, scrollY / max)); goal = reduce ? CAU : CAU + (CUOI - CAU) * k; const m = Math.min(1, scrollY / (vh * .45)); veil.style.opacity = m.toFixed(2); box.style.transform = `translate3d(0,${(-nang * m).toFixed(1)}px,0) scale(${s})` }
  /* ảnh các đoạn phố sau chỉ tải khi sắp đi tới */
  function load(c) { st[0].querySelectorAll('img[data-src]').forEach((m, i) => { if (c + vw + 900 > parseFloat(m.style.left)) { m.src = m.dataset.src; m.removeAttribute('data-src') } }) }
  function khung(i) { if (i === now) return; now = i; sp.style.transform = `translate3d(${-(i % 6) * FW}px,${-(i / 6 | 0) * FH}px,0)` }
  function draw() { const c = cam(chao ? CAU : x); load(c); far.style.transform = `translate3d(${-(c * .3 % 1400)}px,0,0)`; for (const e of st) e.style.transform = `translate3d(${-c}px,0,0)`; fr.style.transform = `translate3d(${-(c * 1.3 % 1200)}px,0,0)`;
    dv.style.transform = `translate3d(${x - c - FW / 2}px,${-cauY(x, g.bum)}px,0) scaleX(${mat})` }
  function step(n) { raf = 0; const dt = Math.min(50, n - (last || n)) / 1e3; last = n;
    if (chao) { chao.t += dt; const a = Math.min(1, chao.t / chao.d); x = chao.x0 + (CAU - chao.x0) * a; pha += dt * chao.v / BUOC * 12;
      if (a < 1) khung(Math.floor(pha) % 12); else { const b = chao.t - chao.d - .25; khung(b < 0 ? 12 : b < .4 ? 13 + Math.min(3, b * 10 | 0) : b < 1 ? 16 : b < 1.4 ? 16 - Math.min(3, (b - 1) * 10 | 0) : 12); if (b > 1.5) { chao = null; greeted() } }
      draw(); go(); return }
    const d = (goal - x) * (1 - Math.exp(-dt * 7)); if (Math.abs(goal - x) < .25) x = goal; else x += d; const v = Math.abs(d);
    if (v > .12) { still = 0; mat = d > 0 ? 1 : -1; pha += v / BUOC * 12; khung(Math.floor(pha) % 12) } else { still += dt; if (still > .12) { const cuoi = CUOI - x < 30 && !reduce; if (cuoi) mat = 1; khung(cuoi ? 17 : 12) } }
    draw(); if (x !== goal || still <= .12) go(); else last = 0 }
  function go() { if (!raf && !(chao && !san)) raf = requestAnimationFrame(step) }
  addEventListener('scroll', () => { aim(); if (pv) x = goal; go() }, { passive: true }); addEventListener('resize', size); new ResizeObserver(size).observe(main); size();
  return {
    /* màn chào: hai bạn từ mép màn hình đi lên giữa cầu rồi cúi chào */
    reset() { stage.classList.remove('greet'); aim(); if (reduce || pv) { x = goal; khung(12); draw(); greeted(); return } const x0 = cam(CAU) - 70, v = 92; chao = { t: 0, x0, v, d: (CAU - x0) / v }; x = x0; mat = 1; last = 0; draw(); const c = chao; setTimeout(() => { if (chao === c) greeted() }, 11000); ready.then(() => { if (chao === c) go() }) },
    open() { if (chao) { chao = null; go() } }
  };
}

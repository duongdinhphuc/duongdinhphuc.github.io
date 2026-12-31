/* Mẫu "Sách nổi": sách bật dựng kiểu 90 độ. Trang sau đứng yên, bìa (sàn) ngả xuống quanh gáy; lớp giấy cách gáy d luôn song song trang sau,
   nên khi sàn mở góc t thì lớp nằm ở độ cao d·cos t và nhô ra d·sin t, đúng như giấy gấp thật. Ghi thẳng transform vào từng lớp:
   đổi biến CSS ở thẻ cha bắt trình duyệt tính lại kiểu cho cả cây con mỗi khung hình, máy yếu bị giật.
   Màn mở: chạm thì bìa ngả. Trong thiệp: góc mở đi theo tay cuộn. Hình vẽ bằng sach-noi-ve.js. */
const at = f => new URL(`sach-noi/${f}.webp`, import.meta.url).href;
/* cao: chiều cao lớp a b c t; tyle: cách gáy (điểm vẽ) */
const LOP = [[142, 150, 92, 110], [214, 158, 104, 130], [222, 158, 92, 160], [216, 158, 106, 150], [214, 158, 96, 130], [222, 160, 104, 90]];
const TEN = ['', 'Gặp nhau', 'Hẹn hò', 'Dưới trời sao', 'Về chung nhà', 'Ngày cưới'];
const lop = i => { const D = i ? [70, 130, 196] : [66, 124, 184], im = f => `<img alt="" ${i ? 'loading="lazy" ' : ''}decoding="async" src="${at(f + i)}">`, w = i ? 300 : 420;
  return ['a', 't', 'b', 'c'].map(k => { const n = 'abct'.indexOf(k), t = k === 't'; return `<div class="lop${t ? ' treo' : ''}" data-d="${t ? 98 : D[n]}" style="height:calc(var(--u)*${LOP[i][n] + 1});${t ? `bottom:auto;top:calc(var(--u)*${i ? 14 : 10})` : ''}"><div class="${t ? 'bay' : ''}" style="height:100%">${im(k)}</div></div>` }).join('') +
    `<div class="san" style="height:calc(var(--u)*${i ? 300 : w})">` };
const sach = el => ({ el, t: 0, y: 0, q: el.querySelector('.quyen'), san: el.querySelector('.san'), chu: el.querySelector('figcaption'), lop: [...el.querySelectorAll('.lop')].map(e => [e, +e.dataset.d, e.classList.contains('treo') ? 0 : -1]) });
const u = v => `calc(var(--u)*${v.toFixed(3)})`;
function mo(o, t, yaw = 0) { const a = t * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  o.q.style.transform = `rotateX(${(-17 * s).toFixed(3)}deg) rotateY(${yaw.toFixed(3)}deg)`; o.san.style.transform = `translateZ(${u(3 * c)}) rotateX(${(-t).toFixed(3)}deg)`;
  for (const [e, d, n] of o.lop) e.style.transform = `translate3d(0,${u(d * n * c - 2 * s)},${u(d * (s + .01))})`; if (o.chu) o.chu.style.opacity = s.toFixed(3) }
const esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`), dau = s => ([...String(s).trim().split(/\s+/).pop()][0] || '').toUpperCase();

export function start({ stage, scene, ten, main, reduce, pv, cho, greeted }) {
  document.documentElement.style.setProperty('--mai', `url(${at('mai')})`);
  stage.insertAdjacentHTML('afterbegin', `<div class="phs" aria-hidden="true"><img class="m1" alt="" src="${at('may')}"><img class="m2" alt="" src="${at('may')}"><img class="m3" alt="" src="${at('may')}"></div>`);
  /* cuốn sách ở màn mở: bìa chữ của mẫu là trang sau */
  const q = document.createElement('div'); q.className = 'quyen bs'; q.innerHTML = lop(0) + `<div class="ngoai"><span><small>Chuyện của</small><b>${esc(dau(ten[0]))} & ${esc(dau(ten[1]))}</b><i>một cuốn sách nhỏ</i></span></div><div class="dat"><img alt="" src="${at('d0')}"></div></div>`;
  scene.classList.add('sn'); scene.append(q); q.prepend(scene.querySelector('.cover'));
  let raf = 0; const S0 = sach(scene), dat0 = t => mo(S0, t); dat0(pv ? 90 : 0);
  const ready = Promise.race([Promise.all(['n0', 'vai', 'a0', 'b0', 'c0', 'd0'].map(f => { const m = new Image(); m.src = at(f); return m.decode().catch(() => {}) })), new Promise(r => setTimeout(r, 4000))]);
  ready.then(() => cho).then(greeted);

  /* các chương: góc mở theo vị trí trên màn hình, đuổi mềm để không giật */
  let L = [], r2 = 0, tr = 0, io;
  const muc = r => { const y = (r.top + r.height * .6) / innerHeight, p = Math.min((1.02 - y) / .44, (y + .22) / .3), k = Math.max(0, Math.min(1, p)); return 90 * k * k * (3 - 2 * k) };
  function buoc(n) { r2 = 0; let con = 0; const k = 1 - Math.exp(-Math.min(50, tr ? n - tr : 16.7) / 45);      // theo thời gian thật: máy chậm hay màn 120 Hz đều bám tay như nhau
    tr = n; const R = L.map(o => o.el.getBoundingClientRect()), vh = innerHeight;
    L.forEach((o, i) => { const r = R[i]; if (r.bottom < -vh * .6 || r.top > vh * 1.6) return; const g = muc(r), y = ((r.top + r.height / 2) / vh - .45) * -16, dt = g - o.t, dy = y - o.y;
      if (Math.abs(dt) < .05 && Math.abs(dy) < .02) return; o.t += dt * k; o.y += dy * k; mo(o, o.t, o.y); con = 1 });
    if (con) r2 = requestAnimationFrame(buoc); else tr = 0 }
  const chay = () => { if (!r2 && L.length) r2 = requestAnimationFrame(buoc) };
  if (!pv && !reduce) { addEventListener('scroll', chay, { passive: true }); addEventListener('resize', chay) }
  return {
    chuong: (k, n) => `<figure class="chuong sn"><div class="quyen" aria-hidden="true"><div class="nen"><img alt="" loading="lazy" decoding="async" src="${at('n' + k)}"></div>${lop(k)}<div class="ngoai"><small>Chương ${n}</small><b>${TEN[k]}</b></div><div class="dat"><img alt="" loading="lazy" decoding="async" src="${at('d' + k)}"></div></div></div><figcaption><b>Chương ${n}.</b> ${TEN[k]}</figcaption></figure>`,
    quet() { L = [...main.querySelectorAll('.chuong')].map(el => { const o = sach(el); mo(o, pv || reduce ? 90 : 0); return o });
      /* còn cách hơn một màn hình: tải và giải mã ảnh sẵn; ở xa thì không vẽ, không chạy */
      io?.disconnect(); io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting && !e.target.san) { e.target.san = 1; e.target.querySelectorAll('img').forEach(m => { m.loading = 'eager'; m.decode().catch(() => {}) }) } e.target.classList.toggle('gan', e.isIntersecting) }), { rootMargin: '120% 0px' }); L.forEach(o => io.observe(o.el)); if (!pv && !reduce) chay(); else L = [] },
    reset() { cancelAnimationFrame(raf); if (!pv) dat0(0) },
    /* bìa ngả xuống, quá đà một chút rồi nằm yên */
    open() { cancelAnimationFrame(raf); if (reduce) return dat0(90); const t0 = performance.now(), T = 2300; const f = n => { const u = Math.min(1, (n - t0) / T), e = u < .62 ? .5 - .5 * Math.cos(Math.PI * u / .62) : 1 + .045 * Math.sin((u - .62) / .38 * Math.PI * 2) * (1 - u) / .38; dat0(90 * e); if (u < 1) raf = requestAnimationFrame(f) }; raf = requestAnimationFrame(f) } };
}

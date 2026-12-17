/* =========================================================
   TRANG KỸ THUẬT CẦU LÔNG: danh sách theo trình độ ↔ chi tiết một kỹ thuật
   - Mỗi kỹ thuật có đường dẫn riêng: #ma-ky-thuat (gửi Zalo được)
   - Nút Back trong chi tiết → về danh sách; ở danh sách → về trang chủ
   ========================================================= */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const T = window.TECH, LV = window.LEVELS, byId = Object.fromEntries(T.map(t => [t.id, t]));
  const ready = T.filter(t => t.anim);
  const store = {
    get(k, d) { try { const v = localStorage.getItem('bd:' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('bd:' + k, JSON.stringify(v)); } catch (e) {} }
  };
  let done = new Set(store.get('done', [])), lv = store.get('lv', 1), cur = null, inApp = false;
  if (!LV[lv]) lv = 1;   // tab đã bị bỏ (vd. tab Đôi nam nữ cũ)
  $('y').textContent = new Date().getFullYear();

  /* ---------- trình xem 3D: một bộ dựng dùng chung ---------- */
  let vw = null;
  if (window.THREE && window.BD) {
    try { vw = BD.Viewer($('stage')); } catch (e) { vw = null; }
  }
  if (!vw) $('stage').insertAdjacentHTML('beforeend', '<div class="msg">Không tải được phần hoạt hình 3D. Hãy kiểm tra kết nối mạng hoặc mở bằng Chrome, Safari bản mới.</div>');
  const posters = {};
  function poster(t) {
    if (!vw || !t.anim) return '';
    if (!posters[t.id]) {
      const a = t.anim, pre = BD.timeline(t).pre, at = a.poster ?? (a.shuttle && !a.shuttle.noHit ? a.shuttle.tc - .14 + pre : a.dur * .8);
      try { posters[t.id] = vw.poster(t, at, 480, 360); } catch (e) { posters[t.id] = ''; }
    }
    return posters[t.id];
  }
  // nhân vật 3D tải xong sau: vẽ lại ảnh xem trước cho khớp
  if (vw && window.BD_SKIN_READY) BD_SKIN_READY.then(() => { for (const k in posters) delete posters[k]; renderList(); });

  /* ---------- nên học tiếp: bài đầu tiên chưa học, theo thứ tự cơ bản → đánh đôi ---------- */
  const nextUp = (after) => {
    const i0 = after ? ready.indexOf(after) + 1 : 0;
    return ready.slice(i0).concat(ready.slice(0, i0)).find(t => !done.has(t.id) && t !== after) || null;
  };
  function renderNext() {
    const n = nextUp(), any = done.size > 0;
    $('next').innerHTML = n ? `<button type="button" data-id="${n.id}">👉 <span>${any ? 'Nên học tiếp' : 'Bắt đầu với'}: <b>${esc(n.n)}</b> <small>· ${LV[n.lv].n}</small></span></button>`
      : '<p>🎉 Bạn đã học hết các kỹ thuật. Ôn lại bằng chế độ Tự kiểm tra nhé!</p>';
  }
  $('next').addEventListener('click', e => { const b = e.target.closest('[data-id]'); if (b) { inApp = true; location.hash = b.dataset.id; } });

  /* ---------- danh sách ---------- */
  function renderList() {
    renderNext();
    $('tabs').innerHTML = LV.map((_, i) => i).filter(i => LV[i]).map(i => {
      const all = T.filter(t => t.lv === i), d = all.filter(t => done.has(t.id)).length;
      return `<button type="button" data-lv="${i}" aria-pressed="${i === lv}">${LV[i].n}<small>${d}/${all.length}</small></button>`;
    }).join('');
    const items = T.filter(t => t.lv === lv), d = items.filter(t => done.has(t.id)).length;
    $('bar').style.width = (items.length ? d / items.length * 100 : 0) + '%';
    $('grid').innerHTML = items.map(t => {
      const p = poster(t);
      return `<button type="button" class="card" data-id="${t.id}"${t.anim ? '' : ' disabled'}>
        <span class="pic">${p ? `<img src="${p}" alt="">` : '🏸'}${t.anim ? '' : '<span class="soon">Sắp có</span>'}${done.has(t.id) ? '<span class="ok">✓ Đã học</span>' : ''}</span>
        <span class="tx"><h3>${esc(t.n)}<small>${esc(t.en)}</small></h3><p>${esc(t.s)}</p></span></button>`;
    }).join('');
  }
  $('tabs').addEventListener('click', e => { const b = e.target.closest('[data-lv]'); if (!b) return; lv = +b.dataset.lv; store.set('lv', lv); renderList(); });
  $('grid').addEventListener('click', e => { const c = e.target.closest('.card'); if (!c || c.disabled) return; inApp = true; location.hash = c.dataset.id; });

  /* ---------- chi tiết ---------- */
  function renderInfo(t) {
    const i = ready.indexOf(t), pv = ready[i - 1], nx = ready[i + 1];
    $('info').innerHTML = `<span class="lvb ${LV[t.lv].c}">${LV[t.lv].n}</span>
      <h2>${esc(t.n)}<small>${esc(t.en)}</small></h2><p>${esc(t.s)}</p>
      <button type="button" class="share" id="share">🔗 Gửi bài này</button>
      ${t.trick ? `<h4>Cách lừa</h4><dl class="trick">${[['👀', 'Đối thủ thấy'], ['🎯', 'Bạn thực sự đánh'], ['🔑', 'Mấu chốt'], ['⏱️', 'Dùng khi']].map(([i, k], n) => `<div><dt><i>${i}</i>${k}</dt><dd>${esc(t.trick[n])}</dd></div>`).join('')}</dl>` : ''}
      ${t.grip ? `<h4>Cầm vợt</h4><button type="button" class="tip" data-t="0"><i>✋</i><b>${esc(t.grip[0])}</b><span>${esc(t.grip[1])}</span></button>` : ''}
      <h4>Các bước</h4><ol class="steps" id="steps">${t.steps.map((s, k) => `<li><button type="button" data-k="${k}"><b>${esc(s.h)}</b><span>${esc(s.d)}</span></button></li>`).join('')}</ol>
      ${t.after ? `<h4>Sau cú đánh</h4><button type="button" class="tip" data-t="${t.after.t}"><i>↩️</i><b>${esc(t.after.h)}</b><span>${esc(t.after.d)}</span></button>` : ''}
      <h4>Lỗi hay gặp</h4>${t.err.some(x => x[2]) ? '<button type="button" class="quizgo" id="quizgo">🎯 Tự kiểm tra: đoán đúng hay sai</button>' : ''}<ul class="err">${t.err.map(([a, b, bad], i) => `<li data-ei="${i}"><b>${esc(a)}</b><span>${esc(b)}</span>${bad ? `<button type="button" class="cmp" data-e="${i}">▶ Xem sai và đúng</button>` : ''}</li>`).join('')}</ul>
      <h4>Bài tập</h4><ul class="dr">${t.dr.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
      <button type="button" class="done${done.has(t.id) ? ' on' : ''}" id="done">${done.has(t.id) ? '✓ Đã học xong' : 'Đánh dấu đã học'}</button>
      ${done.has(t.id) && nextUp(t) ? `<button type="button" class="upnext" data-go="${nextUp(t).id}"><small>Nên học tiếp</small>${esc(nextUp(t).n)} ›</button>` : ''}
      <div class="nav"><button type="button" data-go="${pv ? pv.id : ''}"${pv ? '' : ' disabled'}>‹ ${pv ? esc(pv.n) : 'Hết'}</button><button type="button" data-go="${nx ? nx.id : ''}"${nx ? '' : ' disabled'}>${nx ? esc(nx.n) : 'Hết'} ›</button></div>`;
    $('phs').innerHTML = BD.timeline(t).phases.map((p, k) => `<button type="button" data-ph="${k}" style="flex:${Math.max(.6, p[1] - p[0])}">${esc(p[2])}</button>`).join('');
  }
  $('info').addEventListener('click', e => {
    const s = e.target.closest('[data-k]');
    if (s) { seekPhase(cur.steps[+s.dataset.k].p + BD.timeline(cur).pi); if (matchMedia('(max-width:860px)').matches) $('stage').scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
    const ce = e.target.closest('[data-e]');
    if (ce) { setCmp({ err: +ce.dataset.e, mode: 'sai' }, true); window.stat?.('cau-long/so-sanh-loi'); return; }
    const tp = e.target.closest('[data-t]');
    if (tp && vw) { vw.seek(+tp.dataset.t + BD.timeline(cur).pre + .001); vw.play(true); setPlay(); tick(vw.t); if (matchMedia('(max-width:860px)').matches) $('stage').scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
    const g = e.target.closest('[data-go]'); if (g && g.dataset.go) { inApp = true; location.replace('#' + g.dataset.go); return; }
    if (e.target.closest('#share')) { share(); return; }
    if (e.target.closest('#quizgo')) { startQuiz(); return; }
    if (e.target.id === 'done') { done.has(cur.id) ? done.delete(cur.id) : (done.add(cur.id), window.stat?.('cau-long/danh-dau-xong')); store.set('done', [...done]); renderInfo(cur); lastPh = -1; if (looping) setLoopPh(loopPh); tick(vw ? vw.t : 0); }
  });
  $('phs').addEventListener('click', e => { const b = e.target.closest('[data-ph]'); if (b) seekPhase(+b.dataset.ph); });
  /* bấm một bước: tua tới đầu giai đoạn đó và phát chậm qua giai đoạn */
  function seekPhase(k) { if (!vw) return; const p = BD.timeline(cur).phases[k]; if (looping) setLoopPh(k); vw.seek(p[0] + .001); vw.play(true); setPlay(); tick(vw.t); }

  /* ---------- lặp một bước: phát đi phát lại đúng giai đoạn đang xem ---------- */
  let looping = false, loopPh = -1;
  const phaseAt = t => { const ph = BD.timeline(cur).phases, k = ph.findIndex(p => t >= p[0] && t < p[1]); return k < 0 ? ph.length - 1 : k; };
  function setLoopPh(k) {
    loopPh = looping ? k : -1;
    if (vw) { const p = BD.timeline(cur).phases[k]; vw.setLoop(looping ? [p[0] + .001, p[1] - .002] : null); }
    document.querySelectorAll('#phs button').forEach((b, i) => b.classList.toggle('lp', i === loopPh));
  }
  function setLooping(on) {
    looping = on; $('loop').setAttribute('aria-pressed', on);
    if (!cur) return;
    const k = on ? phaseAt(vw ? vw.t : 0) : -1;
    setLoopPh(k);
    if (on && vw) { vw.seek(BD.timeline(cur).phases[k][0] + .001); vw.play(true); setPlay(); tick(vw.t); }
  }
  $('loop').onclick = () => setLooping(!looping);

  let lastPh = -1;
  function tick(t) {
    if (!cur) return;
    const ph = BD.timeline(cur).phases, k = Math.max(0, ph.findIndex(p => t >= p[0] && t < p[1]) === -1 ? ph.length - 1 : ph.findIndex(p => t >= p[0] && t < p[1]));
    if (!scrubbing) $('scrub').value = Math.round(t / BD.timeline(cur).dur * 1000);
    if (k === lastPh) return; lastPh = k;
    $('phName').textContent = ph[k][2];
    document.querySelectorAll('#phs button').forEach((b, i) => b.classList.toggle('on', i === k));
    document.querySelectorAll('#steps button').forEach(b => b.classList.toggle('on', cur.steps[+b.dataset.k].p + BD.timeline(cur).pi === k));
  }
  if (vw) vw.onTime = tick;

  const setPlay = () => { const on = vw && vw.playing; $('play').textContent = on ? '❚❚' : '▶'; $('play').setAttribute('aria-label', on ? 'Tạm dừng' : 'Phát'); };
  $('play').onclick = () => { if (!vw) return; vw.play(!vw.playing); setPlay(); };
  let scrubbing = false;
  $('scrub').addEventListener('input', () => { if (!vw) return; scrubbing = true; vw.play(false); setPlay(); vw.seek($('scrub').value / 1000 * BD.timeline(cur).dur); tick(vw.t); });
  $('scrub').addEventListener('change', () => { scrubbing = false; if (looping && vw) setLoopPh(phaseAt(vw.t)); });

  let spd = store.get('spd', .5);
  const markSeg = (id, attr, val) => document.querySelectorAll(`#${id} button`).forEach(b => b.setAttribute('aria-pressed', b.dataset[attr] == val));
  $('spd').addEventListener('click', e => { const b = e.target.closest('[data-s]'); if (!b) return; spd = +b.dataset.s; store.set('spd', spd); vw && vw.setSpeed(spd); markSeg('spd', 's', spd); });
  $('views').addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (b && vw) vw.setView(b.dataset.v); });
  if (vw) vw.onView = v => markSeg('views', 'v', v);
  $('trails').onchange = e => vw && vw.setTrails(e.target.checked);
  $('opp').checked = store.get('opp', true) !== false;
  $('opp').onchange = e => { store.set('opp', e.target.checked); vw && vw.setOpp(e.target.checked); };
  $('lefty').checked = !!store.get('lefty', false);
  $('lefty').onchange = e => { store.set('lefty', e.target.checked); vw && vw.setMirror(e.target.checked); };
  if (vw) { vw.setSpeed(spd); vw.setMirror($('lefty').checked); vw.setOpp($('opp').checked); }
  markSeg('spd', 's', spd);

  /* ---------- so sánh sai / đúng cho một lỗi ---------- */
  let cmp = null;
  function setCmp(c, fresh) {
    if (c && quiz) { quiz = null; $('quiz').hidden = true; $('stage').classList.remove('quizon'); }
    cmp = c;
    $('cmpbar').hidden = !cmp; $('stage').classList.toggle('cmp', !!cmp);
    document.querySelectorAll('ul.err li').forEach(li => li.classList.toggle('on', !!cmp && +li.dataset.ei === cmp.err));
    if (cmp) document.querySelectorAll('#cmpbar [data-m]').forEach(b => b.classList.toggle('on', b.dataset.m === cmp.mode));
    if (!vw || !cur) return;
    vw.load(cur, cmp || undefined); if (looping && loopPh >= 0) setLoopPh(Math.min(loopPh, BD.timeline(cur).phases.length - 1));
    if (fresh) { vw.seek(0); vw.play(true); if (matchMedia('(max-width:860px)').matches) $('stage').scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    setPlay(); tick(vw.t);
  }
  $('cmpbar').addEventListener('click', e => {
    const b = e.target.closest('[data-m]'); if (!b || !cmp) return;
    if (b.dataset.m === 'x') setCmp(null); else setCmp({ err: cmp.err, mode: b.dataset.m });
  });

  /* ---------- thông báo nhỏ ---------- */
  let toastT = 0;
  function toast(msg) { const el = $('toast'); el.textContent = msg; el.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('on'), 2200); }

  /* ---------- gửi bài: link giữ góc nhìn, bước đang xem và chế độ lặp ---------- */
  function shareUrl() {
    const q = new URLSearchParams();
    if (vw && vw.view && vw.view !== (cur.anim.view || 'side')) q.set('v', vw.view);
    if (vw) { const k = phaseAt(vw.t); if (k > 0) q.set('b', k); }
    if (looping) q.set('l', 1);
    if (cmp) { q.set('e', cmp.err); q.set('m', cmp.mode); }
    const qs = q.toString();
    return location.origin + location.pathname + '#' + cur.id + (qs ? '?' + qs : '');
  }
  async function share() {
    window.stat?.('cau-long/chia-se');
    const url = shareUrl(), title = cur.n + ' · Kỹ thuật cầu lông';
    if (navigator.share && matchMedia('(pointer:coarse)').matches) { try { await navigator.share({ title, url }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(url); toast('Đã chép link, dán vào Zalo hoặc Messenger để gửi'); }
    catch (e) { prompt('Chép link này để gửi:', url); }
  }

  /* ---------- tự kiểm tra: phát ngẫu nhiên cách đúng hoặc cách sai của một lỗi, người xem đoán ---------- */
  let quiz = null;
  function startQuiz() { if (!cur) return; window.stat?.('cau-long/tu-kiem-tra'); quiz = { n: 0, ok: 0, last: null }; if (looping) setLooping(false); setCmp(null); $('stage').classList.add('quizon'); nextQuiz(); if (matchMedia('(max-width:860px)').matches) $('stage').scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  function nextQuiz() {
    const errs = cur.err.map((x, i) => x[2] ? i : -1).filter(i => i >= 0);
    let q; do { q = { err: errs[Math.floor(Math.random() * errs.length)], mode: Math.random() < .5 ? 'sai' : 'dung' }; } while (errs.length * 2 > 1 && quiz.last && q.err === quiz.last.err && q.mode === quiz.last.mode);
    quiz.q = q; quiz.last = q; quiz.answered = false;
    if (vw) { vw.load(cur, { err: q.err, mode: q.mode, quiz: true }); vw.seek(0); vw.play(true); setPlay(); lastPh = -1; tick(0); }
    renderQuiz();
  }
  function renderQuiz() {
    const el = $('quiz'); el.hidden = !quiz; if (!quiz) return;
    const sc = quiz.n ? `<small>Đúng ${quiz.ok}/${quiz.n} câu</small>` : '<small>Xem động tác ở phần được tô sáng</small>';
    if (!quiz.answered) { el.innerHTML = `<p>Động tác này đúng hay sai?${sc}</p><div class="r"><button type="button" data-q="dung">✓ Đúng</button><button type="button" data-q="sai">✗ Sai</button><button type="button" data-q="x" aria-label="Thoát tự kiểm tra">✕</button></div>`; return; }
    const e = cur.err[quiz.q.err], right = quiz.pick === quiz.q.mode;
    el.innerHTML = `<p><span class="${right ? 'ok' : 'no'}">${right ? '✓ Chính xác!' : '✗ Chưa đúng.'}</span> ${quiz.q.mode === 'sai' ? 'Đây là cách sai: ' + esc(e[2].sai) : 'Đây là cách đúng: ' + esc(e[2].dung)}.<small>${esc(e[1])}</small></p><div class="r"><button type="button" data-q="next">Câu khác ›</button><button type="button" data-q="x">Thoát</button></div>`;
  }
  function endQuiz() { if (!quiz) return; quiz = null; $('quiz').hidden = true; $('stage').classList.remove('quizon'); if (vw && cur) { vw.load(cur); vw.seek(0); vw.play(true); setPlay(); lastPh = -1; tick(0); } }
  $('quiz').addEventListener('click', e => {
    const b = e.target.closest('[data-q]'); if (!b || !quiz) return;
    const v = b.dataset.q;
    if (v === 'x') endQuiz();
    else if (v === 'next') nextQuiz();
    else if (!quiz.answered) { quiz.answered = true; quiz.pick = v; quiz.n++; if (v === quiz.q.mode) quiz.ok++; renderQuiz(); }
  });

  /* ---------- toàn màn hình: API thật nếu có (máy tính, Android), iPhone thì phủ kín bằng CSS ---------- */
  const col = document.querySelector('.stagecol');
  const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
  function setFs(on) {
    if (on === col.classList.contains('fs')) return;
    col.classList.toggle('fs', on); document.body.classList.toggle('fsopen', on);
    $('fs').textContent = on ? '✕' : '⛶'; $('fs').setAttribute('aria-label', on ? 'Thoát toàn màn hình' : 'Toàn màn hình');
    const rq = col.requestFullscreen || col.webkitRequestFullscreen, ex = document.exitFullscreen || document.webkitExitFullscreen;
    try {
      if (on && rq && !fsEl()) { const r = rq.call(col); r && r.catch && r.catch(() => {}); }
      if (!on && fsEl() && ex) { const r = ex.call(document); r && r.catch && r.catch(() => {}); }
    } catch (e) {}
  }
  $('fs').onclick = () => setFs(!col.classList.contains('fs'));
  // thoát bằng Esc hoặc nút của trình duyệt: bỏ lớp CSS theo
  ['fullscreenchange', 'webkitfullscreenchange'].forEach(ev => document.addEventListener(ev, () => { if (!fsEl()) setFs(false); }));

  /* ---------- phím tắt (chỉ ở trang chi tiết) ---------- */
  addEventListener('keydown', e => {
    if (!cur || !vw || e.ctrlKey || e.metaKey || e.altKey) return;
    const tg = e.target, tag = tg && tg.tagName;
    if (tag === 'TEXTAREA' || tag === 'SELECT' || (tag === 'INPUT' && tg.type !== 'checkbox' && tg.type !== 'range') || (tg && tg.isContentEditable)) return;
    const ph = BD.timeline(cur).phases, k = phaseAt(vw.t);
    let ok = true;
    switch (e.key) {
      case ' ': case 'k': case 'K': if (tg && tg.blur) tg.blur(); vw.play(!vw.playing); setPlay(); break;
      case 'ArrowRight': if (tag === 'INPUT' && tg.type === 'range') return; seekPhase(Math.min(ph.length - 1, k + 1)); break;
      case 'ArrowLeft': if (tag === 'INPUT' && tg.type === 'range') return; seekPhase(vw.t - ph[k][0] > .35 ? k : Math.max(0, k - 1)); break;
      case '1': case '2': case '3': { const b = document.querySelector(`#spd [data-s="${['.25', '.5', '1'][+e.key - 1]}"]`); b && b.click(); break; }
      case 'l': case 'L': setLooping(!looping); break;
      case 'f': case 'F': setFs(!col.classList.contains('fs')); break;
      case 'Escape': if (col.classList.contains('fs')) setFs(false); else if (quiz) endQuiz(); else if (cmp) setCmp(null); else ok = false; break;
      default: ok = false;
    }
    if (ok) e.preventDefault();
  });

  /* ---------- chuyển trang theo #mã ---------- */
  function route() {
    const [hid, hq] = location.hash.slice(1).split('?'), t = byId[decodeURIComponent(hid)], qp = new URLSearchParams(hq || '');
    if (t && t.anim) {
      cur = t; lv = t.lv;
      window.stat?.('cau-long/ky-thuat/' + t.id, true, t.n);   // mã và tên kỹ thuật do code đặt
      $('list').hidden = true; $('det').hidden = false;
      document.title = t.n + ' · Kỹ thuật cầu lông 🏸';
      quiz = null; $('quiz').hidden = true; $('stage').classList.remove('quizon');
      renderInfo(t); lastPh = -1; cmp = null; looping = false; $('loop').setAttribute('aria-pressed', false); loopPh = -1; vw && vw.setLoop(null); $('cmpbar').hidden = true; $('stage').classList.remove('cmp');
      if (vw) { vw.load(t); vw.show(true); setPlay(); tick(0); }
      // link được gửi: mở đúng góc nhìn, bước, chế độ lặp, so sánh
      if (vw && hq) {
        window.stat?.('cau-long/mo-link-nhan', true);
        const e = +qp.get('e'), m = qp.get('m');
        if (qp.has('e') && t.err[e] && t.err[e][2] && (m === 'sai' || m === 'dung')) setCmp({ err: e, mode: m });
        if (qp.get('v')) vw.setView(qp.get('v'));
        const k = +qp.get('b'), ph = BD.timeline(t).phases;
        if (qp.get('l') === '1') { looping = true; $('loop').setAttribute('aria-pressed', true); }
        if (k > 0 && k < ph.length) seekPhase(k); else if (looping) setLoopPh(0);
      }
      scrollTo(0, 0);
    } else {
      cur = null; if (vw) vw.show(false); setFs(false);
      $('det').hidden = true; $('list').hidden = false;
      document.title = 'Kỹ thuật cầu lông 🏸';
      renderList();
    }
    homeTitle();
  }
  addEventListener('hashchange', route);

  Site.init({ homeHref: '../', onTheme: th => vw && vw.setTheme(th) });
  /* nút ← góc trên: trong chi tiết thì về danh sách */
  const home = document.querySelector('.site-home');
  function homeTitle() { if (!home) return; const t = cur ? 'Về danh sách kỹ thuật' : 'Về trang chủ'; home.title = t; home.setAttribute('aria-label', t); }
  if (home) home.addEventListener('click', e => {
    if (!cur) return; e.preventDefault();
    if (inApp) history.back(); else { history.replaceState(null, '', location.pathname + location.search); route(); }
  });
  // đổi sáng/tối: cập nhật màu sân
  new MutationObserver(() => vw && vw.setTheme(document.documentElement.dataset.theme)).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  route();
})();

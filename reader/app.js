import { parseFile, UserError } from './parse.js?v=1';
const $ = id => document.getElementById(id), esc = (tag, t, c) => { const e = document.createElement(tag); if (c) e.className = c; e.textContent = t; return e; };
const count = n => window.stat && stat('reader/' + n, true);

/* ---------- Kho truyện trên máy (IndexedDB): sách và từng chương để riêng, đọc chương nào lấy chương đó ---------- */
const dbp = new Promise((ok, no) => {
  const r = indexedDB.open('tu-truyen', 1);
  r.onupgradeneeded = () => { r.result.createObjectStore('books', { keyPath: 'id' }); r.result.createObjectStore('chaps'); };
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
});
dbp.catch(() => {});
async function tx(stores, mode, fn) {
  const t = (await dbp).transaction(stores, mode), out = fn(...stores.map(s => t.objectStore(s)));
  return new Promise((ok, no) => { t.oncomplete = () => ok(out && out.result); t.onerror = t.onabort = () => no(t.error); });
}
const range = id => IDBKeyRange.bound([id, 0], [id, Infinity]);
const saveBook = b => tx(['books'], 'readwrite', s => s.put(b));
const addBook = (b, chapters) => tx(['books', 'chaps'], 'readwrite', (s, c) => { s.put(b); chapters.forEach((x, i) => c.put(x.p, [b.id, i])); });
const chapter = (id, i) => tx(['chaps'], 'readonly', c => c.get([id, i]));

/* ---------- Tủ truyện ---------- */
const COLORS = ['#234b6b', '#2f6650', '#7b2f33', '#8a5a1c', '#474a6e', '#3f5d63'];
const SAMPLE = 'mau';
let books = [];
const at = b => b.pos ? b.pos.c + 1 : 0;
async function shelf() {
  try { books = (await tx(['books'], 'readonly', s => s.getAll())).sort((a, b) => (b.used || 0) - (a.used || 0)); } catch (e) { fail(new UserError('Trình duyệt đang chặn lưu dữ liệu (có thể do chế độ ẩn danh), nên chưa mở được truyện.')); return; }
  const list = books.some(b => b.id === SAMPLE) ? books : [...books, { id: SAMPLE, title: 'Ngọn đèn thứ chín', n: 3, hint: 'Truyện ngắn tự viết, đọc thử' }];
  $('books').replaceChildren(...list.map(b => {
    const li = document.createElement('li'), bt = esc('button', '', 'bk'), cv = esc('span', '', 'cv'), rb = esc('span', '', 'rb'), i = document.createElement('i'), inf = esc('span', '', 'inf');
    bt.type = 'button'; bt.dataset.id = b.id;
    cv.style.setProperty('--c', COLORS[[...b.title].reduce((n, c) => n + c.codePointAt(0), 0) % COLORS.length]);
    i.style.width = at(b) / b.n * 100 + '%'; rb.append(i); cv.append(esc('span', b.title, 'lb'), rb);
    inf.append(esc('b', b.pos ? 'Đọc tiếp' : 'Bắt đầu đọc'), b.pos ? b.titles[b.pos.c] : b.hint || b.n + ' chương');
    bt.append(cv, inf); li.append(bt);
    if (b.id !== SAMPLE) { const d = esc('button', '✕', 'del'); d.type = 'button'; d.dataset.del = b.id; d.title = 'Bỏ khỏi tủ'; d.setAttribute('aria-label', 'Bỏ khỏi tủ: ' + b.title); li.append(d); }
    return li;
  }));
  $('keep').hidden = !books.some(b => b.id !== SAMPLE);
}
$('books').addEventListener('click', async e => {
  const d = e.target.closest('[data-del]'), b = e.target.closest('[data-id]');
  if (d) {
    const x = books.find(k => k.id === d.dataset.del);
    if (!confirm(`Bỏ "${x.title}" khỏi tủ?\nChỗ đang đọc cũng bị xoá. File gốc của bạn không bị ảnh hưởng.`)) return;
    await tx(['books', 'chaps'], 'readwrite', (s, c) => { s.delete(x.id); c.delete(range(x.id)); }); shelf();
  } else if (b) go(b.dataset.id);
});
async function go(id) {
  try {
    if (id === SAMPLE && !books.some(b => b.id === SAMPLE)) {
      const r = await fetch('mau.txt'); if (!r.ok) throw new Error(r.status);
      await store(new File([await r.blob()], 'Ngọn đèn thứ chín.txt'), SAMPLE);
    }
    count('mo-truyen'); history.pushState({ b: id }, ''); await openBook(id);
  } catch (e) { fail(e); }
}

/* ---------- Mở file ---------- */
function fail(e) {
  if (!(e instanceof UserError)) console.error(e);
  $('err').textContent = e instanceof UserError ? e.message : e && e.name === 'QuotaExceededError' ? 'Bộ nhớ trình duyệt không đủ chỗ cho truyện này.' : 'Chưa mở được truyện này. Bạn thử lại, hoặc dùng file khác.';
  $('err').hidden = false;
}
async function store(file, id, onProgress) {
  const { title, chapters } = await parseFile(file, onProgress);
  const b = { id, title, n: chapters.length, titles: chapters.map(c => c.t), size: file.size, name: file.name, used: Date.now() };
  await addBook(b, chapters); books.push(b); return b;
}
let busy = false;
async function take(file) {
  if (!file || busy) return;
  $('err').hidden = true;
  const same = books.find(b => b.name === file.name && b.size === file.size);
  if (same) return go(same.id);
  busy = true; $('open').disabled = true; $('work').hidden = false; $('wT').textContent = file.name; $('wS').textContent = 'Đang mở file…'; $('wP').value = 0;
  try {
    navigator.storage && navigator.storage.persist && navigator.storage.persist().catch(() => {});
    const b = await store(file, 'b' + Date.now(), (p, s) => { $('wP').value = p; $('wS').textContent = s; });
    count('mo-file'); await go(b.id);
  } catch (e) { fail(e); } finally { busy = false; $('open').disabled = false; $('work').hidden = true; }
}
$('open').onclick = () => $('file').click();
$('file').onchange = e => { const f = e.target.files[0]; e.target.value = ''; take(f); };
addEventListener('dragover', e => { e.preventDefault(); $('shelf').classList.add('drop'); });
addEventListener('dragleave', e => { if (!e.relatedTarget) $('shelf').classList.remove('drop'); });
addEventListener('drop', e => { e.preventDefault(); $('shelf').classList.remove('drop'); if (!cur) take(e.dataTransfer.files[0]); });

/* ---------- Trang đọc ---------- */
let cur = null, ci = 0, ticket = 0;
const paras = () => $('cP').children;
async function openBook(id) {
  const b = await tx(['books'], 'readonly', s => s.get(id)); if (!b) return false;
  cur = b; b.used = Date.now(); buildToc();
  $('shelf').hidden = true; $('read').hidden = false; document.body.classList.add('reading'); document.title = b.title; $('bT').textContent = b.title;
  await show(b.pos ? b.pos.c : 0, b.pos ? b.pos.p : 0); return true;
}
async function show(i, p = 0) {
  const my = ++ticket, b = cur, ps = await chapter(b.id, i); if (my !== ticket || !ps) return;
  ci = i; $('cT').textContent = b.titles[i]; $('cP').replaceChildren(...ps.map(t => esc('p', t)));
  $('bC').textContent = `${b.titles[i]} (${i + 1}/${b.n})`; $('prev').disabled = !i; $('next').disabled = i === b.n - 1;
  $('bar').classList.remove('off');
  if (p && paras()[p]) paras()[p].scrollIntoView(); else scrollTo(0, 0);
  lastY = scrollY; mark();
}
/* vị trí = đoạn đầu tiên còn thấy dưới thanh trên, nên đổi cỡ chữ hay xoay máy vẫn đúng chỗ */
function firstSeen() { const k = [...paras()].findIndex(p => p.getBoundingClientRect().bottom > 84); return k < 0 ? Math.max(0, paras().length - 1) : scrollY < 40 ? 0 : k; }
function mark() {
  if (!cur) return;
  cur.pos = { c: ci, p: firstSeen() }; saveBook(cur).catch(() => {});
  $('prog').style.width = Math.min(1, scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight)) * 100 + '%';
}
let lastY = 0, mT = 0;
addEventListener('scroll', () => {
  if (!cur) return;
  const y = scrollY; if (Math.abs(y - lastY) > 12) { $('bar').classList.toggle('off', y > lastY && y > 120); lastY = y; }
  clearTimeout(mT); mT = setTimeout(mark, 200);
}, { passive: true });
addEventListener('pagehide', () => { mark(); hush(); });
$('page').addEventListener('click', e => { if (!e.target.closest('button') && !String(getSelection())) $('bar').classList.toggle('off'); });
const turn = d => { const i = ci + d; if (cur && i >= 0 && i < cur.n) { const on = saying; hush(); return show(i).then(() => { if (on) speak(0); }); } };
$('prev').onclick = () => turn(-1); $('next').onclick = () => turn(1);
addEventListener('keydown', e => { if (!cur || document.querySelector('dialog[open]') || e.metaKey || e.ctrlKey || e.altKey) return; if (e.key === 'ArrowLeft') turn(-1); if (e.key === 'ArrowRight') turn(1); });
function closeBook() { mark(); hush(); cur = null; ticket++; document.querySelectorAll('dialog[open]').forEach(d => d.close()); $('read').hidden = true; $('shelf').hidden = false; document.body.classList.remove('reading'); document.title = 'Tủ truyện 📖'; scrollTo(0, 0); return shelf(); }
$('back').onclick = () => history.back();
addEventListener('popstate', e => { const id = e.state && e.state.b; if (id) openBook(id).then(ok => ok || closeBook()); else if (cur) closeBook(); });

/* ---------- Mục lục ---------- */
const fold = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
function buildToc() {
  $('q').value = '';
  $('list').replaceChildren(...cur.titles.map((t, i) => { const li = document.createElement('li'), b = esc('button', t); b.type = 'button'; b.dataset.i = i; li.dataset.f = fold(t); li.append(b); return li; }));
}
function openToc() {
  $('list').querySelector('[aria-current]')?.removeAttribute('aria-current');
  $('q').value = ''; filter(); const b = $('list').children[ci].firstChild; b.setAttribute('aria-current', 'true'); $('toc').showModal(); b.focus({ preventScroll: true }); b.scrollIntoView({ block: 'center' });
}
function filter() { const q = fold($('q').value.trim()), num = /^\d+$/.test(q) && new RegExp('(^|\\D)' + q + '(\\D|$)'); for (const li of $('list').children) li.hidden = q ? !(num ? num.test(li.dataset.f) : li.dataset.f.includes(q)) : false; }
$('q').oninput = filter; $('where').onclick = $('toc2').onclick = openToc;
$('list').onclick = e => { const b = e.target.closest('button'); if (b) { $('toc').close(); hush(); show(+b.dataset.i); } };
document.querySelectorAll('dialog').forEach(d => d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-x]')) d.close(); }));

/* ---------- Chữ và nền ---------- */
const root = document.documentElement, o = { fs: 19, lh: 1.75, bg: 'paper', font: 'serif' };
try { Object.assign(o, JSON.parse(localStorage.getItem('reader.opts') || '{}')); } catch (e) {}
function apply(keep) {
  const k = keep && cur ? firstSeen() : 0;
  root.style.setProperty('--fs', o.fs); root.style.setProperty('--lh', o.lh); root.dataset.bg = o.bg; root.dataset.font = o.font;
  $('fsV').textContent = o.fs; $('lhV').textContent = o.lh.toFixed(2).replace('.', ',');
  document.querySelectorAll('.seg').forEach(s => s.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', o[s.dataset.k] === b.dataset.v)));
  if (k) paras()[k].scrollIntoView();
  try { localStorage.setItem('reader.opts', JSON.stringify(o)); } catch (e) {}
}
$('opts').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.fs) o.fs = Math.min(32, Math.max(14, o.fs + +b.dataset.fs));
  else if (b.dataset.lh) o.lh = Math.min(2.4, Math.max(1.3, +(o.lh + b.dataset.lh * .15).toFixed(2)));
  else if (b.dataset.v) o[b.parentNode.dataset.k] = b.dataset.v;
  else return;
  apply(true);
});
const musUI = () => { $('mus').textContent = Site.isMusicOn() ? 'Đang bật' : 'Đang tắt'; $('mus').setAttribute('aria-pressed', Site.isMusicOn()); };
$('mus').onclick = () => { document.querySelector('[data-site="music"]').click(); musUI(); };
$('set').onclick = () => { musUI(); $('opts').showModal(); };

/* ---------- Đọc thành tiếng bằng giọng tiếng Việt có sẵn của máy; lúc đọc thì nhạc nền tạm nghỉ ---------- */
const syn = window.speechSynthesis; let saying = false, run = 0;
const viVoice = () => syn.getVoices().find(v => /^vi/i.test(v.lang));
if (syn) syn.getVoices(); else $('say').hidden = true;
function hush() { if (!saying) return; saying = false; run++; syn.cancel(); $('say').setAttribute('aria-pressed', 'false'); $('cP').querySelector('.on')?.classList.remove('on'); if (Site.isMusicOn()) Site.ambient.start(); }
function speak(i) {
  if (!saying) { saying = true; Site.ambient.stop(); $('say').setAttribute('aria-pressed', 'true'); }
  const my = ++run, p = paras()[i];
  $('cP').querySelector('.on')?.classList.remove('on');
  if (!p) { if (ci < cur.n - 1) show(ci + 1).then(() => my === run && speak(0)); else hush(); return; }
  p.classList.add('on'); const r = p.getBoundingClientRect(); if (r.top < 70 || r.bottom > innerHeight - 20) p.scrollIntoView({ block: r.height > innerHeight * .7 ? 'start' : 'center', behavior: 'smooth' });
  const u = new SpeechSynthesisUtterance(p.textContent); u.lang = 'vi-VN'; u.voice = viVoice() || null;
  u.onend = () => { if (my === run) speak(i + 1); };
  u.onerror = e => { if (my === run && e.error !== 'interrupted' && e.error !== 'canceled') hush(); };
  syn.speak(u);
}
$('say').onclick = () => {
  if (saying) return hush();
  if (!viVoice()) return alert('Máy này chưa có giọng đọc tiếng Việt. Bạn tải thêm giọng tiếng Việt trong phần cài đặt giọng nói của máy rồi mở lại trang.');
  count('doc-tieng'); syn.cancel(); speak(firstSeen());
};

Site.init({ homeHref: '../' }); apply(); await shelf();
const id = history.state && history.state.b; if (id && !(await openBook(id))) history.replaceState(null, '');

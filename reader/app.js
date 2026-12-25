import { parseFile, UserError } from './parse.js?v=2';
import { Sync } from './sync.js?v=1';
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
/* ghi từng nhóm chương cho nhẹ bộ nhớ; sách ghi sau cùng nên đang ghi dở thì sách chưa hiện trong tủ */
async function addBook(b, chapters) {
  await tx(['chaps'], 'readwrite', c => c.delete(range(b.id)));
  for (let i = 0; i < chapters.length; i += 100) await tx(['chaps'], 'readwrite', c => { chapters.slice(i, i + 100).forEach((x, k) => c.put(x.p, [b.id, i + k])); });
  await saveBook(b);
}
const chapter = (id, i) => tx(['chaps'], 'readonly', c => c.get([id, i]));

/* File PDF đang đọc dở: cất tạm từng chặng ở kho riêng, lỡ trang bị tắt thì mở lại file sẽ đọc tiếp */
const draftDb = () => new Promise((ok, no) => { const r = indexedDB.open('tu-truyen-tam', 1); r.onupgradeneeded = () => r.result.createObjectStore('parts', { autoIncrement: true }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
async function draftTx(mode, fn) {
  const db = await draftDb();
  try { const t = db.transaction('parts', mode), q = fn(t.objectStore('parts')); return await new Promise((ok, no) => { t.oncomplete = () => ok(q && q.result); t.onerror = t.onabort = () => no(t.error); }); } finally { db.close(); }
}
const draftInfo = () => { try { return JSON.parse(localStorage.getItem('reader.draft') || 'null'); } catch (e) { return null; } };
async function dropDraft() { try { localStorage.removeItem('reader.draft'); await draftTx('readwrite', s => s.clear()); } catch (e) {} }
async function draftFor(file) {
  const d = draftInfo(); let parts = [];
  try {
    if (d && d.v === 1 && d.name === file.name && d.size === file.size) parts = await draftTx('readonly', s => s.getAll());
    else await dropDraft();
  } catch (e) {}
  return { parts, async put(x) {
    try { await draftTx('readwrite', s => s.add(x)); localStorage.setItem('reader.draft', JSON.stringify({ v: 1, name: file.name, size: file.size, end: x.end, N: x.N })); } catch (e) {}   // không cất được thì vẫn đọc tiếp bình thường
  } };
}

/* ---------- Tủ truyện ---------- */
const COLORS = ['#234b6b', '#2f6650', '#7b2f33', '#8a5a1c', '#474a6e', '#3f5d63'];
let books = [], busy = false;
const at = b => b.pos ? b.pos.c + 1 : 0;
async function shelf() {
  try { books = (await tx(['books'], 'readonly', s => s.getAll())).sort((a, b) => (b.used || 0) - (a.used || 0)); } catch (e) { fail(new UserError('Trình duyệt đang chặn lưu dữ liệu (có thể do chế độ ẩn danh), nên chưa mở được truyện.')); return; }
  $('books').replaceChildren(...books.map(b => {
    const li = document.createElement('li'), bt = esc('button', '', 'bk'), cv = esc('span', '', 'cv'), rb = esc('span', '', 'rb'), i = document.createElement('i'), inf = esc('span', '', 'inf');
    bt.type = 'button'; bt.dataset.id = b.id;
    cv.style.setProperty('--c', COLORS[[...b.title].reduce((n, c) => n + c.codePointAt(0), 0) % COLORS.length]);
    i.style.width = at(b) / b.n * 100 + '%'; rb.append(i); cv.append(esc('span', b.title, 'lb'), rb);
    inf.append(esc('b', b.pos ? 'Đọc tiếp' : 'Bắt đầu đọc'), b.pos ? b.titles[b.pos.c] : b.n + ' chương');
    bt.append(cv, inf); li.append(bt);
    const d = esc('button', '✕', 'del'); d.type = 'button'; d.dataset.del = b.id; d.title = 'Bỏ khỏi tủ'; d.setAttribute('aria-label', 'Bỏ khỏi tủ: ' + b.title); li.append(d); const r = esc('button', '✎', 'ren'); r.type = 'button'; r.dataset.ren = b.id; r.title = 'Đổi tên'; r.setAttribute('aria-label', 'Đổi tên: ' + b.title); li.append(r);
    return li;
  }));
  const d = !busy && draftInfo(); $('draft').hidden = !d;
  if (d) $('draft').textContent = `“${d.name}” đang mở dở tới trang ${d.end} / ${d.N}. Bạn bấm Mở file truyện và chọn lại đúng file đó, trang sẽ đọc tiếp từ đây.`;
  $('shelf').classList.toggle('has', books.length > 0);
  $('keep').hidden = !books.length;
}
$('books').addEventListener('click', async e => {
  const d = e.target.closest('[data-del]'), b = e.target.closest('[data-id]');
  const rn = e.target.closest('[data-ren]');
  if (rn) {
    const x = books.find(k => k.id === rn.dataset.ren), t = (prompt('Tên truyện', x.title) || '').trim();
    if (t && t !== x.title) { x.title = t; await saveBook(x); shelf(); }
  } else if (d) {
    const x = books.find(k => k.id === d.dataset.del);
    if (!confirm(`Bỏ "${x.title}" khỏi tủ?\nChỗ đang đọc cũng bị xoá. File gốc của bạn không bị ảnh hưởng.`)) return;
    await tx(['books', 'chaps'], 'readwrite', (s, c) => { s.delete(x.id); c.delete(range(x.id)); }); shelf();
  } else if (b) go(b.dataset.id);
});
async function go(id) {
  try {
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
  const { title, chapters } = await parseFile(file, onProgress, await draftFor(file));
  const b = { id, title, n: chapters.length, titles: chapters.map(c => c.t), size: file.size, name: file.name, used: Date.now() };
  if (onProgress) onProgress(1, 'Đang xếp truyện vào tủ…');
  await addBook(b, chapters); await dropDraft(); books.push(b); return b;
}
/* Mở bản khác của một bộ đã có trong tủ (file dịch tốt hơn, PDF sang EPUB...): tìm bản cũ và chương tương ứng để đọc tiếp */
const words = s => new Set(fold(s).match(/[a-z0-9]+/g) || []), volume = s => (/\b(?:tap|quyen|phan)\W*(\d+)/.exec(fold(s)) || [])[1];
function alike(a, b) {
  if (volume(a) !== volume(b)) return false;
  const x = words(a), y = words(b), same = [...x].filter(w => y.has(w)).length, min = Math.min(x.size, y.size);
  return same >= 2 ? same / min >= .6 : same === 1 && x.size === 1 && y.size === 1;
}
const older = b => books.filter(x => x.id !== b.id && x.pos && (x.pos.c || x.pos.p) && (alike(x.title, b.title) || alike(x.name.replace(/\.\w+$/, ''), b.name.replace(/\.\w+$/, '')))).sort((x, y) => y.used - x.used)[0];
const numOf = t => +(/(?:chuong|hoi|chapter)\s*(?:thu\s+)?(\d+)/.exec(fold(t)) || [])[1] || 0;
async function sameSpot(a, b) {
  const t = a.titles[a.pos.c], num = numOf(t), of = x => x.titles.flatMap((k, i) => numOf(k) === num ? [i] : []), hits = num ? of(b) : [];
  let c = hits.find(i => fold(b.titles[i]) === fold(t)) ?? hits[Math.min(of(a).indexOf(a.pos.c), hits.length - 1)] ?? b.titles.findIndex(k => fold(k) === fold(t));
  const sure = c >= 0; if (!sure) c = Math.floor(a.pos.c / a.n * b.n);   // không có chương cùng số, cùng tên: ước theo tiến độ
  const line = ((await chapter(a.id, a.pos.c)) || [])[a.pos.p], p = line && line.length > 20 ? (await chapter(b.id, c)).indexOf(line) : 0;
  return { c, p: Math.max(0, p), sure };   // cùng bản dịch thì về đúng đoạn, khác bản dịch thì về đầu chương
}
async function carry(b) {
  const a = older(b); if (!a) return;
  const { c, p, sure } = await sameSpot(a, b);
  if (!confirm(`Truyện này giống "${a.title}" trong tủ, bạn đang đọc tới "${a.titles[a.pos.c]}".\n\nĐọc tiếp bản mới từ ${sure ? '' : 'khoảng '}"${b.titles[c]}"?\nBấm Huỷ để đọc từ đầu. Bản cũ vẫn còn trong tủ.`)) return;
  b.pos = { c, p, at: Date.now() }; await saveBook(b);
}
async function take(file) {
  if (!file || busy) return;
  $('err').hidden = $('draft').hidden = true;
  const same = books.find(b => b.name === file.name && b.size === file.size);
  if (same) return go(same.id);
  busy = true; awake(); $('open').disabled = true; $('work').hidden = false; $('wT').textContent = file.name; $('wS').textContent = 'Đang mở file…'; $('wP').value = 0;
  try {
    navigator.storage && navigator.storage.persist && navigator.storage.persist().catch(() => {});
    const b = await store(file, 'f:' + file.size + ':' + file.name, (p, s) => { $('wP').value = p; $('wS').textContent = s; });
    count('mo-file'); await carry(b); await go(b.id);
  } catch (e) { fail(e); } finally { busy = false; if (!cur) sleepOk(); $('open').disabled = false; $('work').hidden = true; }
}
$('open').onclick = () => $('file').click();
$('file').onchange = e => { const f = e.target.files[0]; e.target.value = ''; take(f); };
addEventListener('dragover', e => { e.preventDefault(); $('shelf').classList.add('drop'); });
addEventListener('dragleave', e => { if (!e.relatedTarget) $('shelf').classList.remove('drop'); });
addEventListener('drop', e => { e.preventDefault(); $('shelf').classList.remove('drop'); if (!cur) take(e.dataTransfer.files[0]); });

/* Giữ màn hình sáng khi đọc hoặc khi đang mở file; 10 phút không chạm, không cuộn thì thôi giữ */
let lock = null, lockT = 0, wantLock = false;
async function awake() {
  wantLock = true; clearTimeout(lockT); lockT = setTimeout(() => busy ? awake() : sleepOk(), 600000);
  if (lock || !navigator.wakeLock || document.hidden) return;
  try { lock = true; const l = await navigator.wakeLock.request('screen'); l.addEventListener('release', () => { if (lock === l) lock = null; }); lock = l; if (!wantLock) sleepOk(); } catch (e) { lock = null; }
}
function sleepOk() { wantLock = false; clearTimeout(lockT); if (lock && lock.release) { lock.release(); lock = null; } }
document.addEventListener('visibilitychange', () => { if (!document.hidden && (cur || busy)) awake(); });
addEventListener('beforeunload', e => { if (busy) e.preventDefault(); });

/* ---------- Trang đọc: các chương nối tiếp nhau, cuộn gần hết thì chương sau tự nối vào ---------- */
let cur = null, ci = 0, ticket = 0, adding = null;
const TOP = 84, secs = () => [...$('flow').children], secOf = i => $('flow').querySelector(`section[data-i="${i}"]`), paras = s => s.lastChild.children;
history.scrollRestoration = 'manual';
async function openBook(id) {
  const b = await tx(['books'], 'readonly', s => s.get(id)); if (!b) return false;
  cur = b; if (b.pos) b.pos.at ??= b.used || 0; b.used = Date.now(); buildToc(); from = null; awake();
  $('shelf').hidden = true; $('read').hidden = false; document.body.classList.add('reading'); document.title = b.title; $('bT').textContent = b.title; tint();
  // chờ phông chữ (tối đa 0,8 giây) để chỗ đang đọc không bị xê dịch sau khi đã cuộn tới
  if (o.font === 'serif') await Promise.race([Promise.all([400, 700].map(w => document.fonts.load(w + ' 19px Literata', 'aạ'))).catch(() => {}), new Promise(k => setTimeout(k, 800))]);
  if (cur !== b) return true;
  await show(b.pos ? b.pos.c : 0, b.pos ? b.pos.p : 0); syncPull(); return true;
}
function section(i, ps) {
  const s = document.createElement('section'), tx = esc('div', '', 'tx');
  s.dataset.i = i; tx.append(...ps.map(t => esc('p', t))); s.append(esc('h2', cur.titles[i]), tx); return s;
}
async function show(i, p = 0) {
  const my = ++ticket, ps = await chapter(cur.id, i); if (my !== ticket || !ps) return;
  adding = null; $('flow').replaceChildren(section(i, ps)); $('bar').classList.remove('off');
  const el = p && paras(secOf(i))[p]; if (el) el.scrollIntoView(); else scrollTo(0, 0);
  settle(); mark(); grow();
}
/* nối thêm đúng một chương; gọi nhiều lần cùng lúc vẫn chỉ nối một */
function add() {
  if (adding) return adding;
  const my = ticket, i = +$('flow').lastChild.dataset.i + 1; if (i >= cur.n) return Promise.resolve(false);
  return adding = chapter(cur.id, i).then(ps => { if (my !== ticket || !ps) return false; $('flow').append(section(i, ps)); adding = null; return true; });
}
async function grow() {
  while (cur && $('flow').lastChild && document.documentElement.scrollHeight - scrollY - innerHeight < 2000) if (!await add()) break;
  if (cur && $('flow').lastChild) $('end').hidden = +$('flow').lastChild.dataset.i < cur.n - 1;
}
/* vị trí = đoạn đầu tiên còn thấy dưới thanh trên, nên đổi cỡ chữ hay xoay máy vẫn đúng chỗ */
function here() {
  const all = secs(), s = all.findLast(x => x.getBoundingClientRect().top <= TOP + 40) || all[0], ps = [...paras(s)];
  let p = ps.findIndex(x => x.getBoundingClientRect().bottom > TOP); if (p < 0) p = Math.max(0, ps.length - 1);
  return { s, c: +s.dataset.i, p: s === all[0] && scrollY < 40 ? 0 : p };
}
function mark() {
  if (!cur || !$('flow').lastChild) return;
  const h = here(), r = h.s.getBoundingClientRect(), done = Math.min(1, Math.max(0, (innerHeight - r.top) / r.height)); ci = h.c;
  const was = cur.pos;   // at = lúc người đọc thật sự đổi chỗ; mở lại đúng chỗ cũ thì giữ nguyên
  cur.pos = { c: h.c, p: h.p, at: !was ? 0 : was.c === h.c && was.p === h.p ? was.at || 0 : Date.now() }; saveBook(cur).catch(() => {}); send();
  const rest = [...paras(h.s)].slice(h.p).reduce((n, x) => n + x.textContent.length, 0), all = (h.c + done) / cur.n * 100;
  $('bC').textContent = cur.titles[ci]; $('prev').disabled = !ci; $('next').disabled = ci === cur.n - 1;
  $('left').textContent = `Còn khoảng ${Math.max(1, Math.round(rest / 1100))} phút hết chương`;   // chừng 250 tiếng mỗi phút
  $('pct').textContent = (cur.n > 200 ? all.toFixed(1).replace('.', ',') : Math.round(all)) + '%'; $('prog').style.width = done * 100 + '%';
}
let lastY = 0, mT = 0, quiet = 0;
const settle = () => { lastY = scrollY; quiet = Date.now() + 500; };   // trang tự cuộn thì không tính là người đọc cuộn
addEventListener('scroll', () => {
  if (!cur) return;
  const y = scrollY; if (Date.now() < quiet) lastY = y; else if (Math.abs(y - lastY) > 12) { $('bar').classList.toggle('off', y > lastY && y > 120); lastY = y; }
  if (!$('end').hidden && document.documentElement.scrollHeight - y - innerHeight < 60) $('bar').classList.remove('off');
  clearTimeout(mT); mT = setTimeout(() => { mark(); awake(); }, 200); grow();
}, { passive: true });
addEventListener('pagehide', () => { mark(); send(true); hush(); });
$('page').addEventListener('click', () => { if (!String(getSelection())) $('bar').classList.toggle('off'); awake(); });
const turn = d => { const i = ci + d; if (cur && i >= 0 && i < cur.n) { const on = saying; hush(); return show(i).then(() => { if (on) speak(i, 0); }); } };
$('prev').onclick = () => turn(-1); $('next').onclick = () => turn(1);
addEventListener('keydown', e => { if (!cur || document.querySelector('dialog[open]') || e.metaKey || e.ctrlKey || e.altKey) return; if (e.key === 'ArrowLeft') turn(-1); if (e.key === 'ArrowRight') turn(1); });
function closeBook() { mark(); send(true); $('far').hidden = true; hush(); sleepOk(); cur = null; ticket++; $('flow').replaceChildren(); document.querySelectorAll('dialog[open]').forEach(d => d.close()); $('read').hidden = true; $('shelf').hidden = false; document.body.classList.remove('reading'); document.title = 'Tủ truyện 📖'; tint(); scrollTo(0, 0); return shelf(); }
$('back').onclick = () => history.back();
addEventListener('popstate', e => { const id = e.state && e.state.b; if (id) openBook(id).then(ok => ok || closeBook()); else if (cur) closeBook(); });

/* ---------- Đồng bộ chỗ đang đọc với máy khác (sync.js) ---------- */
const bkey = b => b.size + ':' + b.n;   // cùng một file thì hai máy ra cùng mã, dù đổi tên
const spot = b => ({ c: b.pos.c, p: b.pos.p, t: b.titles[b.pos.c], at: b.pos.at ?? b.used ?? 0 });
let sendT = 0, sendAt = 0, farPos = null;
/* gửi sau khi ngừng cuộn 4 giây, cách nhau ít nhất 20 giây; rời trang thì gửi ngay */
function send(now) {
  clearTimeout(sendT); const b = cur; if (!b || !Sync.on() || !b.pos || !b.pos.at || b.pos.at === b.sent) return;
  if (!now) { sendT = setTimeout(() => send(true), Math.max(4000, sendAt + 20000 - Date.now())); return; }
  sendAt = Date.now(); const x = spot(b);
  Sync.put(bkey(b), x, b.ack).then(ok => { if (ok) b.sent = x.at; else if (cur === b) offer(); }).catch(() => {});   // mất mạng thì lần cuộn sau hoặc khi có mạng sẽ gửi lại
}
async function syncPull() { const b = cur; if (!b || !Sync.on()) return; try { await Sync.pull(); if (cur === b) { offer(); send(); } } catch (e) {} }
function offer() {
  const r = Sync.other(bkey(cur), cur.ack); $('far').hidden = true; if (!r) return;
  const c = cur.titles[r.c] === r.t ? r.c : cur.titles.indexOf(r.t), at = cur.pos || { c: 0, p: 0 };
  if (c < 0 || (c === at.c && Math.abs(r.p - at.p) < 3)) { cur.ack = r.at; saveBook(cur).catch(() => {}); return; }
  farPos = { c, p: r.p, at: r.at };
  $('farT').textContent = `Máy kia đọc tới “${r.t}” (${new Date(r.at).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'numeric' })})`;
  $('far').hidden = false;
}
$('farGo').onclick = () => { const f = farPos; $('far').hidden = true; hush(); from = cur.pos; cur.ack = f.at; show(f.c, f.p); };
$('farNo').onclick = () => { $('far').hidden = true; cur.ack = farPos.at; cur.pos.at = Date.now(); saveBook(cur).catch(() => {}); send(true); };
document.addEventListener('visibilitychange', () => { if (document.hidden) { mark(); send(true); } else syncPull(); });
addEventListener('focus', syncPull); addEventListener('online', syncPull);

const SYNC_ERR = { gone: 'Mã ghép này không còn dùng được. Bạn tạo mã mới ở máy kia.', limit: 'Hôm nay bạn đã tạo đủ 3 mã ghép. Mai bạn thử lại nhé.', net: 'Chưa kết nối được. Bạn kiểm tra mạng rồi thử lại.' };
const syncSay = t => { $('sMsg').textContent = t; $('sMsg').hidden = !t; }, syncFail = e => syncSay(SYNC_ERR[e.message] || SYNC_ERR.net);
async function syncUI() {
  const on = Sync.on(); $('sOff').hidden = on; $('sOn').hidden = !on; $('sync').textContent = on ? 'Đang đồng bộ với máy khác' : 'Đồng bộ với máy khác';
  if (on && $('syncD').open) { $('sLink').value = Sync.link(); try { $('sQr').innerHTML = await Sync.qr(); } catch (e) { $('sQr').textContent = ''; } }
}
async function syncDo(fn, done) {
  if (!$('syncD').open) $('syncD').showModal(); syncSay('Đang kết nối…'); $('sNew').disabled = $('sJoin').disabled = true;
  try {
    await fn(); count('dong-bo');
    for (const b of books) if (b.pos) await Sync.put(bkey(b), spot(b), b.ack);   // chỗ đọc máy kia gửi trước thì giữ nguyên, mở truyện sẽ hỏi
    syncSay(done);
  } catch (e) { syncFail(e); } finally { $('sNew').disabled = $('sJoin').disabled = false; syncUI(); }
}
function syncJoin(k) {
  if (Sync.same(k)) { $('syncD').open || $('syncD').showModal(); syncSay('Máy này đã ghép bằng mã này rồi.'); return syncUI(); }
  if (confirm(Sync.on() ? 'Máy này đang ghép bằng mã khác. Đổi sang mã mới?' : 'Ghép máy này để đồng bộ chỗ đang đọc?')) return syncDo(() => Sync.join(k), 'Đã ghép xong. Bạn mở cùng file truyện này ở cả hai máy là được.');
}
function fromHash() { const k = Sync.key(location.hash); if (!k) return; history.replaceState(history.state, '', location.pathname + location.search); syncJoin(k); }
addEventListener('hashchange', fromHash);
$('sync').onclick = () => { syncSay(''); $('syncD').showModal(); syncUI(); if (Sync.on()) Sync.pull().catch(syncFail); };
$('sNew').onclick = () => syncDo(() => Sync.create(), 'Đã tạo mã. Giờ bạn quét mã này bằng máy kia.');
$('sPaste').onsubmit = e => { e.preventDefault(); const k = Sync.key($('sIn').value); if (k) { $('sIn').value = ''; syncJoin(k); } else syncSay('Link ghép chưa đúng. Bạn chép lại cả link từ máy kia nhé.'); };
$('sCopy').onclick = async () => { try { await navigator.clipboard.writeText($('sLink').value); syncSay('Đã chép link.'); } catch (e) { $('sLink').select(); syncSay('Bạn giữ vào link rồi chọn Sao chép.'); } };
$('sStop').onclick = () => { if (confirm('Ngừng đồng bộ trên máy này?\nTruyện và chỗ đang đọc trên máy vẫn giữ nguyên.')) { Sync.stop(); syncSay('Đã ngừng đồng bộ trên máy này.'); syncUI(); } };

/* ---------- Mục lục ---------- */
const fold = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
function buildToc() {
  $('q').value = '';
  $('list').replaceChildren(...cur.titles.map((t, i) => { const li = document.createElement('li'), b = esc('button', t); b.type = 'button'; b.dataset.i = i; li.dataset.f = fold(t); li.append(b); return li; }));
}
let from = null;   // chỗ đang đọc trước khi nhảy chương từ mục lục
function openToc() {
  mark(); $('undo').hidden = !from || from.c === ci; if (from) $('undo').textContent = '↩ Về chỗ vừa đọc: ' + cur.titles[from.c];
  $('list').querySelector('[aria-current]')?.removeAttribute('aria-current');
  $('q').value = ''; filter(); const b = $('list').children[ci].firstChild; b.setAttribute('aria-current', 'true'); $('toc').showModal(); b.focus({ preventScroll: true }); b.scrollIntoView({ block: 'center' });
}
function filter() { const q = fold($('q').value.trim()), num = /^\d+$/.test(q) && new RegExp('(^|\\D)' + q + '(\\D|$)'); for (const li of $('list').children) li.hidden = q ? !(num ? num.test(li.dataset.f) : li.dataset.f.includes(q)) : false; }
$('q').oninput = filter; $('where').onclick = $('toc2').onclick = openToc;
$('list').onclick = e => { const b = e.target.closest('button'); if (b) { $('toc').close(); hush(); from = cur.pos; show(+b.dataset.i); } };
$('undo').onclick = () => { const f = from; $('toc').close(); hush(); from = null; show(f.c, f.p); };
document.querySelectorAll('dialog').forEach(d => d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-x]')) d.close(); }));

/* ---------- Chữ và nền ---------- */
const root = document.documentElement, o = { fs: 19, lh: 1.75, bg: root.dataset.theme === 'dark' ? 'night' : 'paper', font: 'serif' };
try { Object.assign(o, JSON.parse(localStorage.getItem('reader.opts') || '{}')); } catch (e) {}
const tint = () => { document.querySelector('meta[name="theme-color"]').content = cur ? { paper: '#f2e9d0', white: '#f4f6f6', night: '#1f2628' }[o.bg] : root.dataset.theme === 'dark' ? '#0d181c' : '#dbe4e2'; };
/* chỉ lưu khi người đọc tự chỉnh; chưa chỉnh thì ban đêm tự dùng nền đêm */
function apply(keep) {
  const k = keep && cur && here();
  root.style.setProperty('--fs', o.fs); root.style.setProperty('--lh', o.lh); root.dataset.bg = o.bg; root.dataset.font = o.font;
  $('fsV').textContent = o.fs; $('lhV').textContent = o.lh.toFixed(2).replace('.', ',');
  document.querySelectorAll('.seg').forEach(s => s.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', o[s.dataset.k] === b.dataset.v)));
  tint(); if (!keep) return;
  if (k) { if (k.p) paras(k.s)[k.p].scrollIntoView(); settle(); mark(); grow(); }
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
function hush() { if (!saying) return; saying = false; run++; syn.cancel(); $('say').setAttribute('aria-pressed', 'false'); $('flow').querySelector('.on')?.classList.remove('on'); if (Site.isMusicOn()) Site.ambient.start(); }
function speak(c, i) {
  if (!saying) { saying = true; Site.ambient.stop(); $('say').setAttribute('aria-pressed', 'true'); }
  const my = ++run, s = secOf(c), p = s && paras(s)[i]; awake();
  $('flow').querySelector('.on')?.classList.remove('on');
  if (!p) { if (c >= cur.n - 1) return hush(); (secOf(c + 1) ? Promise.resolve() : add()).then(() => { if (my === run) secOf(c + 1) ? speak(c + 1, 0) : hush(); }); return; }
  p.classList.add('on'); const r = p.getBoundingClientRect(); if (r.top < 70 || r.bottom > innerHeight - 20) p.scrollIntoView({ block: r.height > innerHeight * .7 ? 'start' : 'center', behavior: 'smooth' });
  const u = new SpeechSynthesisUtterance(p.textContent); u.lang = 'vi-VN'; u.voice = viVoice() || null;
  u.onend = () => { if (my === run) speak(c, i + 1); };
  u.onerror = e => { if (my === run && e.error !== 'interrupted' && e.error !== 'canceled') hush(); };
  syn.speak(u);
}
$('say').onclick = () => {
  if (saying) return hush();
  if (!viVoice()) return alert('Máy này chưa có giọng đọc tiếng Việt. Bạn tải thêm giọng tiếng Việt trong phần cài đặt giọng nói của máy rồi mở lại trang.');
  count('doc-tieng'); syn.cancel(); const h = here(); speak(h.c, h.p);
};

Site.init({ homeHref: '../', onTheme: () => tint() }); apply(); syncUI(); await shelf();
const id = history.state && history.state.b; if (id && !(await openBook(id))) history.replaceState(null, '');
fromHash();

/* Lưu mã trang và phông chữ để lần sau mất mạng vẫn mở được; lần đầu vào thì trang chưa đi qua sw.js nên tự lưu ở đây */
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').then(() => document.fonts.ready).then(() => caches.open('reader-1')).then(c =>
  [location.href, ...performance.getEntriesByType('resource').map(r => r.name)].filter(u => !/goatcounter|firestore|identitytoolkit|securetoken|sw\.js/.test(u)).forEach(async u => { if (!await c.match(u)) c.add(u).catch(() => {}); })).catch(() => {});

/* Đọc file truyện (PDF, EPUB, TXT) ngay trên máy người xem rồi tách thành chương.
   parseFile(file, onProgress) -> { title, chapters: [{ t: tên chương, p: [đoạn văn] }] }
   Mọi thứ trả về là chữ thuần, không phải HTML. Lỗi có câu báo tiếng Việt thì ném UserError. */
export class UserError extends Error {}

const PDFJS = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/';
const clean = s => s.normalize('NFC').replace(/[\u0000-\u0008\u000e-\u001f\u00ad\u200b\ufeff]/g, '').replace(/\s+/g, ' ').trim();
const median = a => a.length ? a.slice().sort((x, y) => x - y)[a.length >> 1] : 0;

/* ---------- Nhận ra tên chương ---------- */
const NUM = /^(?:(?:quyển|tập|phần)\s+\S+\s*[-–—:,.]?\s*)?(chương|hồi|chapter)\s*(?:thứ\s+)?(\d+|[ivxlcdm]+(?!\p{L}))\s*(.*)$/iu;
const NAMED = /^(mở đầu|lời mở đầu|lời nói đầu|phiên ngoại|ngoại truyện|vĩ thanh|lời kết|đại kết cục)(\s*[-–—:.(\d][^!?]{0,60})?$/iu;
function heading(s) {
  if (s.length > 120 || !/^\p{Lu}/u.test(s)) return null;
  const m = NUM.exec(s);
  if (m) {
    const rest = m[3];
    if (m[1].toLowerCase() === 'hồi' && rest && !/^[-–—:.]/.test(rest)) return null;   // "Hồi 3 tuổi, ..." là câu văn
    if (rest.length > 20 && /[,;]$|[^.]\.$/.test(rest)) return null;                    // câu văn bắt đầu bằng chữ "Chương"
    return { key: m[1].toLowerCase() + m[2].toLowerCase(), name: rest.replace(/^[\s\-–—:.]+/, '').toLowerCase(), bare: !/\p{L}/u.test(rest) };
  }
  return NAMED.test(s) ? { key: s.toLowerCase(), name: '', bare: false } : null;
}

const size = c => c.p.reduce((n, x) => n + x.length, 0);
const tally = a => a.reduce((m, k) => m.set(k, (m.get(k) || 0) + 1), new Map());

/* Dòng web nguồn chèn ở đầu/cuối rất nhiều chương (nút bấm, ngày đăng) không phải nội dung */
function trimRepeats(chs) {
  const norm = x => x.replace(/\d+/g, '#').toLowerCase(), min = Math.max(20, chs.length * .02);
  for (let round = 0; round < 4; round++) {
    let hit = 0;
    for (const end of [0, -1]) {
      const n = tally(chs.filter(c => c.p.length).map(c => norm(c.p.at(end))));
      for (const c of chs) if (c.p.length > 1 && c.p.at(end).length <= 60 && n.get(norm(c.p.at(end))) >= min) { end ? c.p.pop() : c.p.shift(); hit++; }
    }
    if (!hit) break;
  }
}

/* paras: mảng đoạn văn. Trả về null nếu không thấy ít nhất 2 chương. */
export function splitChapters(paras) {
  const text = paras.map(s => s.replace(/\s*(?:\.\s?|…\s?){4,}\s*\d*$/, '')), heads = text.map(heading);   // bỏ "....... 12" của trang mục lục
  // "Chương 993 - Tên truyện", "Chương 996 - Tên truyện"...: cùng một tên cho nhiều số là đầu trang web, không phải tên chương
  const keys = new Map(); heads.forEach(h => h && h.name && keys.set(h.name, (keys.get(h.name) || new Set()).add(h.key)));
  const out = [{ t: 'Trang đầu', key: '', p: [] }];
  for (let i = 0; i < paras.length; i++) {
    const s = text[i], h = heads[i];
    if (!h) { out.at(-1).p.push(paras[i]); continue; }
    if (h.name && keys.get(h.name).size >= 8) continue;
    let t = s, name = h.name;
    const nx = paras[i + 1];                                    // "Chương 5" đứng riêng, tên chương ở dòng dưới
    if (h.bare && nx && nx.length <= 80 && !/[.!?…,;:"”]$/.test(nx) && !/^[-–—"“\d]/.test(nx) && !heads[i + 1]) { t = s.replace(/[\s:.\-–—]+$/, '') + ': ' + nx; name = nx.toLowerCase(); i++; }
    out.push({ t, name, key: h.key, p: [] });
  }
  // chương rỗng ngay trước chương khác: dòng của mục lục, hoặc tên in hai lần với hai cách đánh số
  const res = out.filter((c, i) => c.key ? size(c) >= 30 || i === out.length - 1 : size(c) > 200);
  if (res.filter(c => c.key).length < 2) return null;
  trimRepeats(res);
  return res.map(({ t, p }) => ({ t, p }));
}

/* Không có tên chương: cắt thành từng phần khoảng 12.000 chữ cái để mở cho nhẹ */
function chunk(paras) {
  const out = []; let p = [], n = 0;
  for (const s of paras) { p.push(s); n += s.length; if (n > 12000) { out.push(p); p = []; n = 0; } }
  if (p.length) out.push(p);
  return out.map((x, i) => ({ t: 'Phần ' + (i + 1), p: x }));
}

/* ---------- PDF ---------- */
function pageLines(items) {
  const lines = []; let c = null;
  for (const it of items) {
    if (it.str === undefined) continue;
    const h = Math.hypot(it.transform[2], it.transform[3]) || it.height, x = it.transform[4], y = it.transform[5];
    if (!it.str.trim()) { if (c && it.str) c.t += ' '; continue; }
    if (!c || Math.abs(y - c.y) > .5 * Math.max(h, c.h)) { c = { t: it.str, x0: x, x1: x + it.width, y, h }; lines.push(c); continue; }
    if (x - c.x1 > .18 * h && !/\s$/.test(c.t) && !/^\s/.test(it.str)) c.t += ' ';
    c.t += it.str; c.x1 = Math.max(c.x1, x + it.width); c.h = Math.max(c.h, h);
  }
  return lines.map(l => ({ ...l, t: clean(l.t) })).filter(l => l.t);
}

/* Dòng lặp ở đầu/cuối nhiều trang (tên truyện, link, số trang) không phải nội dung */
function dropRunning(pages) {
  const norm = s => s.replace(/\d+/g, '#').toLowerCase();
  for (let round = 0; round < 3; round++) {
    let hit = 0;
    for (const end of [0, -1]) {
      const n = {};
      for (const p of pages) { const l = p.at(end); if (l) n[norm(l.t)] = (n[norm(l.t)] || 0) + 1; }
      const min = Math.max(4, pages.length * .2);
      for (const p of pages) {
        const l = p.at(end); if (!l) continue;
        const k = norm(l.t);
        if (/^[-–—\s]*(trang\s*)?#(\s*[/|]\s*#)?[-–—\s]*$/.test(k) || (n[k] >= min && !heading(l.t))) { end ? p.pop() : p.shift(); hit++; }
      }
    }
    if (!hit) break;
  }
}

/* Ghép dòng của một chặng thành đoạn văn. prev: dòng cuối của chặng trước.
   cont = true: đoạn đầu tiên nối tiếp đoạn cuối của chặng trước. */
function pdfParas(pages, prev) {
  dropRunning(pages);
  const body = median(pages.flatMap(p => p.map(l => l.h))), gaps = [];
  for (const p of pages) for (let i = 1; i < p.length; i++) { const g = p[i - 1].y - p[i].y; if (g > 0) gaps.push(g); }
  const gap = median(gaps), out = [];
  let cont = false;
  for (const p of pages) {
    if (!p.length) continue;
    const left = median(p.map(l => l.x0)), L = Math.min(left, ...p.map(l => l.x0).filter(x => x > left - body * 3)), R = Math.max(...p.map(l => l.x1)), W = R - L || 1;
    p.forEach((l, i) => {
      const big = l.h > body * 1.15, head = !!heading(l.t);
      let brk = !prev || head;
      if (prev && !head) {
        const samePage = i > 0, dy = samePage ? prev.y - l.y : 0, short = (prev.R - prev.x1) / prev.W;
        if (prev.head) brk = !(big && samePage && dy < prev.h * 2);                     // tên chương dài xuống dòng
        else brk = dy > gap * 1.45 || l.x0 - L > body * .8 || short > .4 || (short > .08 && /[.!?…:”"»*]$/.test(prev.t));
        if (brk && !prev.head && /^\p{Ll}/u.test(l.t) && /[\p{L},]$/u.test(prev.t)) brk = false;   // câu còn dở
      }
      if (!brk && !out.length) cont = true;
      if (brk || !out.length) out.push(l.t); else out[out.length - 1] += ' ' + l.t;
      prev = { ...l, R, W, head: brk ? head : prev.head };
    });
  }
  return { paras: out, cont, prev };
}

/* PDF dài hàng chục nghìn trang làm điện thoại hết bộ nhớ, vì pdf.js giữ lại dữ liệu của mọi trang đã đọc.
   Nên đọc từng chặng STEP trang: hết chặng thì đóng pdf.js, mở lại cho chặng sau, và chỉ lấy đúng phần file đang cần.
   saved.put(chặng) sau mỗi chặng, để lỡ trang bị tắt giữa chừng thì lần sau đọc tiếp từ saved.parts. */
const STEP = 800;
async function readPdf(file, onProgress, saved) {
  let lib;
  try { lib = await import(PDFJS + 'legacy/build/pdf.min.mjs'); } catch (e) { throw new UserError('Chưa tải được bộ đọc PDF. Bạn kiểm tra mạng rồi thử lại.'); }
  lib.GlobalWorkerOptions.workerSrc = PDFJS + 'legacy/build/pdf.worker.min.mjs';
  class FileRange extends lib.PDFDataRangeTransport {
    requestDataRange(a, b) { file.slice(a, b).arrayBuffer().then(x => this.onDataRange(a, new Uint8Array(x)), () => this.lost?.()); }
  }
  const parts = [...saved.parts];
  let at = parts.length ? parts.at(-1).end : 0, N = Infinity;
  while (at < N) {
    const range = new FileRange(file.size, null), lost = new Promise((_, no) => { range.lost = () => no(new UserError('Không đọc tiếp được file này. Bạn chọn lại file để đọc tiếp.')); });
    lost.catch(() => {});
    const task = lib.getDocument({ range, rangeChunkSize: 1 << 19, disableAutoFetch: true, disableStream: true, cMapUrl: PDFJS + 'cmaps/', cMapPacked: true, isEvalSupported: false, disableFontFace: true });
    try {
      let doc;
      try { doc = await Promise.race([task.promise, lost]); } catch (e) {
        if (e instanceof UserError) throw e;
        throw new UserError(e.name === 'PasswordException' ? 'File PDF này có mật khẩu. Bạn gỡ mật khẩu rồi mở lại.' : 'File PDF này bị hỏng hoặc không đúng định dạng.');
      }
      N = doc.numPages;
      const end = N - at < STEP * 1.25 ? N : at + STEP, pages = [];   // chặng cuối quá ngắn thì gộp vào chặng trước
      for (let i = at + 1; i <= end; i += 8) {
        const part = await Promise.race([lost, Promise.all(Array.from({ length: Math.min(8, end - i + 1) }, async (_, k) => {
          const pg = await doc.getPage(i + k), tc = await pg.getTextContent(); pg.cleanup(); return pageLines(tc.items);
        }))]);
        pages.push(...part); onProgress((at + pages.length) / N, `Đang đọc trang ${at + pages.length} / ${N}`);
      }
      const x = { ...pdfParas(pages, parts.at(-1)?.prev), end, N };
      parts.push(x); at = end;
      if (at < N) await saved.put(x);
    } finally { await task.destroy(); }
  }
  const paras = [];
  for (const x of parts) { if (x.cont && paras.length) paras[paras.length - 1] += ' ' + x.paras.shift(); for (const t of x.paras) paras.push(t); }
  let len = 0, bad = 0; for (const t of paras) { len += t.length; bad += (t.match(/[\ufffd\ue000-\uf8ff]/g) || []).length; }
  if (len < N * 20) throw new UserError('PDF này là ảnh chụp từng trang nên không lấy được chữ. Bạn cần bản PDF có chữ (bôi đen được).');
  if (bad > len * .05) throw new UserError('PDF này dùng phông chữ mã hoá riêng nên chữ lấy ra bị lỗi. Bạn thử bản PDF khác, hoặc bản EPUB, TXT.');
  return paras;
}

/* ---------- EPUB (file zip chứa các trang HTML) ---------- */
async function unzip(buf) {
  const v = new DataView(buf), u8 = new Uint8Array(buf), dec = new TextDecoder(), files = {};
  let e = buf.byteLength - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new UserError('File EPUB này bị hỏng.');
  let o = v.getUint32(e + 16, true);
  for (let i = v.getUint16(e + 10, true); i > 0; i--) {
    const nl = v.getUint16(o + 28, true), at = v.getUint32(o + 42, true);
    files[dec.decode(u8.subarray(o + 46, o + 46 + nl))] = { m: v.getUint16(o + 10, true), at, size: v.getUint32(o + 20, true) };
    o += 46 + nl + v.getUint16(o + 30, true) + v.getUint16(o + 32, true);
  }
  return async name => {
    const f = files[name]; if (!f) return null;
    const s = f.at + 30 + v.getUint16(f.at + 26, true) + v.getUint16(f.at + 28, true), raw = u8.subarray(s, s + f.size);
    return f.m ? new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text() : dec.decode(raw);
  };
}
async function readEpub(file, onProgress) {
  const get = await unzip(await file.arrayBuffer()), xml = s => new DOMParser().parseFromString(s, 'application/xml');
  const box = await get('META-INF/container.xml'); if (!box) throw new UserError('File EPUB này bị hỏng.');
  const root = xml(box).getElementsByTagNameNS('*', 'rootfile')[0].getAttribute('full-path'), opf = xml(await get(root));
  const href = {}; for (const it of opf.getElementsByTagNameNS('*', 'item')) href[it.getAttribute('id')] = it.getAttribute('href');
  const spine = [...opf.getElementsByTagNameNS('*', 'itemref')].map(r => href[r.getAttribute('idref')]).filter(Boolean), parts = [];
  for (let i = 0; i < spine.length; i++) {
    const html = await get(decodeURIComponent(new URL(spine[i], 'http://x/' + root).pathname.slice(1)));
    onProgress((i + 1) / spine.length, `Đang đọc phần ${i + 1} / ${spine.length}`);
    if (!html) continue;
    const d = new DOMParser().parseFromString(html, 'text/html');
    d.querySelectorAll('script,style,nav').forEach(n => n.remove());
    d.querySelectorAll('br').forEach(b => b.replaceWith('\n'));
    d.querySelectorAll('p,div,h1,h2,h3,h4,h5,h6,li,blockquote').forEach(b => { b.prepend('\n'); b.append('\n'); });
    const p = d.body.textContent.split('\n').map(clean).filter(Boolean);
    if (p.length) parts.push(p);
  }
  const t = opf.getElementsByTagNameNS('*', 'title')[0];
  return { title: t && clean(t.textContent), paras: parts.flat(), parts };
}

/* ---------- TXT ---------- */
function decodeTxt(buf) {
  const b = new Uint8Array(buf);
  if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(buf);
  if (b[0] === 0xfe && b[1] === 0xff) return new TextDecoder('utf-16be').decode(buf);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch (e) { return new TextDecoder('windows-1258').decode(buf); }
}

/* saved: { parts: các chặng PDF đã đọc lần trước, put(chặng) } */
export async function parseFile(file, onProgress = () => {}, saved = { parts: [], put() {} }) {
  const ext = (/\.(\w+)$/.exec(file.name) || [])[1]?.toLowerCase();
  let title = clean(file.name.replace(/\.\w+$/, '').replace(/_+/g, ' ')), paras, parts;
  if (ext === 'pdf') paras = await readPdf(file, onProgress, saved);
  else if (ext === 'epub') { const r = await readEpub(file, onProgress); paras = r.paras; parts = r.parts; title = r.title || title; }
  else if (ext === 'txt') paras = decodeTxt(await file.arrayBuffer()).split(/\r?\n/).map(clean).filter(Boolean);
  else throw new UserError('Trang này mở được file PDF, EPUB và TXT.');
  if (!paras.length) throw new UserError('File này không có chữ nào để đọc.');
  const chapters = splitChapters(paras) || (parts && parts.length > 1 ? parts.map((p, i) => p[0].length <= 80 && p.length > 1 ? { t: p[0], p: p.slice(1) } : { t: 'Phần ' + (i + 1), p }) : chunk(paras));
  return { title, chapters };
}

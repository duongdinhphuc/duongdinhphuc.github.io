/* Xuất phim thành MP4 ngay trong trình duyệt (Chrome có sẵn bộ mã hoá H.264 và AAC qua WebCodecs).
   Dựng từng khung theo giờ phim (không phụ thuộc máy nhanh hay chậm), vẽ chữ trên màn hình vào khung,
   trộn giọng đọc với nhạc nền, rồi tự đóng gói MP4. Dùng: (await import('./export.js')).exportMP4(film, { W: 3840, H: 2160, bitrate: 40e6, sink: httpSink(url) }) */
import { renderScore } from './score.js';

const $ = s => document.querySelector(s);

/* ---------- âm thanh: giọng đọc + nhạc nền thành một dải stereo 48 kHz ---------- */
export async function mixAudio(film, from, to, sr = 48000) {
  const ctx = new OfflineAudioContext(2, Math.ceil((to - from) * sr), sr);
  const files = [...new Set(film.voice.map(v => v.file))], vb = {};
  await Promise.all(files.map(async f => { vb[f] = await ctx.decodeAudioData(await (await fetch(`audio/${f}.mp3`)).arrayBuffer()); }));
  const place = (buf, t0, a, dur, vol) => {
    const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buf; g.gain.value = vol; s.connect(g).connect(ctx.destination);
    const skip = Math.max(0, from - t0); if (dur - skip <= 0 || t0 >= to) return;
    s.start(Math.max(0, t0 - from), a + skip, dur - skip);
  };
  for (const q of film.voice) place(vb[q.file], q.t0, q.a, q.b - q.a, 1);
  for (const q of film.score) {
    if (q.t1 <= from || q.t0 >= to) continue;
    const duck = film.voice.filter(v => v.t0 >= q.t0 && v.t0 < q.t1).map(v => [v.t0 - q.t0, v.t1 - q.t0]);
    place(await renderScore(q.file.slice(5), q.b, duck, sr), q.t0, 0, q.b, 0.55);
  }
  return ctx.startRendering();
}

/* ---------- chữ trên màn hình: chép lại từ giao diện trang vào khung hình ---------- */
function overlay() {
  const fade = { on: 0 }, eased = {};
  const ease = (k, target, dt, sec) => (eased[k] = (eased[k] ?? 0) + Math.sign(target - (eased[k] ?? 0)) * Math.min(Math.abs(target - (eased[k] ?? 0)), dt / sec));
  const wrap = (g, text, maxW) => {
    const out = []; let line = '';
    for (const w of text.split(/\s+/)) { const t = line ? line + ' ' + w : w; if (g.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t; }
    if (line) out.push(line); return out;
  };
  const glass = (g, x, y, w, h, r) => { g.fillStyle = 'rgba(20,14,8,.55)'; g.strokeStyle = 'rgba(255,230,190,.2)'; g.lineWidth = 1.5; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); g.stroke(); };
  return (g, W, H, dt) => {
    const k = H / 1080;
    // màn đen hoặc loé trắng giữa các cảnh
    const fo = +($('#fade').style.opacity || 0);
    if (fo > 0) { g.globalAlpha = fo; g.fillStyle = $('#fade').style.background || '#050403'; g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
    g.textBaseline = 'alphabetic';
    // nhãn viễn cảnh giả định
    const gu = ease('guess', $('#guess').classList.contains('on') ? 1 : 0, dt, 0.6);
    if (gu > 0) {
      g.globalAlpha = gu; g.font = `800 ${22 * k}px Nunito`; const t = $('#guess').textContent.trim().toUpperCase(), w = g.measureText(t).width + 40 * k;
      glass(g, W / 2 - w / 2, 22 * k, w, 44 * k, 22 * k); g.fillStyle = '#bfe6ff'; g.textAlign = 'center'; g.fillText(t, W / 2, 52 * k); g.globalAlpha = 1;
    }
    // thẻ loài
    const ca = ease('card', $('#card').classList.contains('on') ? 1 : 0, dt, 0.7);
    if (ca > 0) {
      const parts = [...$('#card').children].map(e => [e.tagName, e.textContent]);
      const font = { B: `700 ${30 * k}px "Noto Serif"`, I: `italic 600 ${24 * k}px Nunito`, SPAN: `600 ${22 * k}px Nunito`, SMALL: `700 ${22 * k}px Nunito` };
      const lh = { B: 40, I: 32, SPAN: 30, SMALL: 30 }, h = parts.reduce((a, [t]) => a + lh[t] * k, 0) + 30 * k;
      g.font = font.B; const w = Math.max(...parts.map(([t, s]) => ((g.font = font[t]), g.measureText(s).width))) + 44 * k;
      g.globalAlpha = ca; glass(g, 36 * k, 96 * k, w, h, 22 * k); g.textAlign = 'left';
      let y = 96 * k + 14 * k;
      for (const [t, s] of parts) { y += lh[t] * k; g.font = font[t]; g.fillStyle = t === 'SMALL' ? '#f0b45a' : t === 'B' ? '#fbf3e4' : '#d6c7ab'; g.fillText(s, 58 * k, y - 8 * k); }
      g.globalAlpha = 1;
    }
    // ghi chú tư liệu
    const no = ease('note', $('#note').classList.contains('on') ? 1 : 0, dt, 0.6);
    if (no > 0 && $('#note').textContent) {
      g.font = `600 ${22 * k}px Nunito`; const lines = wrap(g, $('#note').textContent, 520 * k), w = 560 * k, h = lines.length * 32 * k + 26 * k;
      g.globalAlpha = no; glass(g, W - w - 36 * k, 96 * k, w, h, 18 * k); g.fillStyle = '#fbf3e4'; g.textAlign = 'left';
      lines.forEach((l, i) => g.fillText(l, W - w - 16 * k, 96 * k + 40 * k + i * 32 * k)); g.globalAlpha = 1;
    }
    // tiêu đề chương
    const to = +($('#title').style.opacity || 0);
    if (to > 0 && $('#title').textContent) {
      g.globalAlpha = to; g.font = `700 ${78 * k}px "Noto Serif"`; g.textAlign = 'center'; g.fillStyle = '#fbf3e4';
      g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 24 * k; g.fillText($('#title').textContent, W / 2, H * 0.3 + 70 * k); g.shadowBlur = 0; g.globalAlpha = 1;
    }
    // phụ đề
    const su = ease('sub', $('#sub').classList.contains('on') ? 1 : 0, dt, 0.3);
    if (su > 0 && $('#sub').textContent) {
      g.font = `700 ${38 * k}px Nunito`; g.textAlign = 'center'; const lines = wrap(g, $('#sub').textContent, 1500 * k);
      g.globalAlpha = su; g.fillStyle = '#fbf3e4'; g.shadowColor = 'rgba(0,0,0,.85)'; g.shadowBlur = 14 * k;
      lines.forEach((l, i) => g.fillText(l, W / 2, H - 150 * k - (lines.length - 1 - i) * 54 * k)); g.shadowBlur = 0; g.globalAlpha = 1;
    }
    // thanh thời gian: các mốc, kim và số năm
    const x0 = 120 * k, x1 = W - 120 * k, y = H - 52 * k;
    g.strokeStyle = 'rgba(255,230,190,.35)'; g.lineWidth = 3 * k; g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke();
    g.font = `600 ${18 * k}px Nunito`; g.fillStyle = 'rgba(214,199,171,.85)'; g.textAlign = 'center';
    for (const t of document.querySelectorAll('#ticks .tick')) g.fillText(t.textContent, x0 + (x1 - x0) * parseFloat(t.style.left) / 100, y + 30 * k);
    const nx = x0 + (x1 - x0) * parseFloat($('#needle').style.left || 0) / 100;
    g.fillStyle = 'rgba(240,180,90,.3)'; g.beginPath(); g.arc(nx, y, 13 * k, 0, 7); g.fill();
    g.fillStyle = '#f0b45a'; g.beginPath(); g.arc(nx, y, 8 * k, 0, 7); g.fill();
    const yr = $('#guess').classList.contains('on') ? 'Tương lai?' : $('#year').textContent;
    if (yr) { g.font = `700 ${28 * k}px "Noto Serif"`; g.textAlign = 'right'; g.fillText(yr, x1, y - 20 * k); }
  };
}

/* ---------- đóng gói MP4 (một rãnh hình H.264, một rãnh tiếng AAC), ghi dần ra nơi lưu ----------
   Bố cục: ftyp · mdat (tiếng rồi hình, ghi dần trong lúc mã hoá) · moov (ghi cuối, biết đủ vị trí từng mẫu).
   sink: { write(bytes) nối vào cuối, patch(vị trí, bytes) ghi đè } để file vài GB không phải nằm trong bộ nhớ. */
const u32 = n => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255], u16 = n => [(n >> 8) & 255, n & 255];
const u64 = n => [...u32(Math.floor(n / 2 ** 32)), ...u32(n >>> 0)];
const str = s => [...s].map(c => c.charCodeAt(0));
const box = (type, ...parts) => { const body = parts.flat(Infinity); return [...u32(body.length + 8), ...str(type), ...body]; };
const full = (type, v, flags, ...parts) => box(type, v, (flags >> 16) & 255, (flags >> 8) & 255, flags & 255, ...parts);
const MATRIX = [0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000].flatMap(u32);

function track({ id, kind, scale, samples, delta, dur, desc, W, H, sr, bitrate }) {
  const vid = kind === 'video';
  const entry = vid
    ? box('avc1', [0, 0, 0, 0, 0, 0], u16(1), Array(16).fill(0), u16(W), u16(H), u32(0x480000), u32(0x480000), u32(0), u16(1), Array(32).fill(0), u16(0x18), u16(0xffff), box('avcC', [...desc]))
    : box('mp4a', [0, 0, 0, 0, 0, 0], u16(1), Array(8).fill(0), u16(2), u16(16), u32(0), u32(sr << 16),
      full('esds', 0, 0, 3, 23 + desc.length, u16(id), 0, 4, 15 + desc.length, 0x40, 0x15, 0, 0, 0, u32(bitrate), u32(bitrate), 5, desc.length, [...desc], 6, 1, 2));
  const stss = vid ? [full('stss', 0, 0, u32(samples.filter(s => s.key).length), samples.map((s, i) => (s.key ? u32(i + 1) : [])))] : [];
  const stbl = box('stbl', full('stsd', 0, 0, u32(1), entry), full('stts', 0, 0, u32(1), u32(samples.length), u32(delta)), ...stss,
    full('stsc', 0, 0, u32(1), u32(1), u32(1), u32(1)),                          // mỗi mẫu là một khúc riêng
    full('stsz', 0, 0, u32(0), u32(samples.length), samples.map(s => u32(s.size))),
    full('co64', 0, 0, u32(samples.length), samples.map(s => u64(s.off))));
  const minf = box('minf', vid ? full('vmhd', 0, 1, Array(8).fill(0)) : full('smhd', 0, 0, Array(4).fill(0)),
    box('dinf', full('dref', 0, 0, u32(1), full('url ', 0, 1))), stbl);
  const mdia = box('mdia', full('mdhd', 0, 0, u32(0), u32(0), u32(scale), u32(samples.length * delta), u16(0x55c4), u16(0)),
    full('hdlr', 0, 0, u32(0), str(vid ? 'vide' : 'soun'), Array(12).fill(0), str(vid ? 'Video' : 'Sound'), 0), minf);
  return box('trak', full('tkhd', 0, 3, u32(0), u32(0), u32(id), u32(0), u32(dur), Array(8).fill(0), u16(0), u16(vid ? 0 : 1), u16(vid ? 0 : 0x100), u16(0),
    MATRIX, u32(vid ? W << 16 : 0), u32(vid ? H << 16 : 0)), mdia);
}

class MP4Writer {
  constructor(sink) { this.sink = sink; this.buf = []; this.bufBytes = 0; this.pos = 0; this.tracks = { video: [], audio: [] }; }
  async start() {
    const head = [...box('ftyp', str('isom'), u32(512), str('isomiso2avc1mp41')), ...u32(1), ...str('mdat'), ...u64(0)];
    this.mdatAt = head.length - 16; this.pos = head.length;
    await this.sink.write(new Uint8Array(head));
  }
  add(kind, data, key) { this.tracks[kind].push({ off: this.pos, size: data.byteLength, key }); this.buf.push(data); this.bufBytes += data.byteLength; this.pos += data.byteLength; }
  async drain(force) {
    if (!this.buf.length || (!force && this.bufBytes < 32e6)) return;
    const parts = this.buf; this.buf = []; this.bufBytes = 0;
    await this.sink.write(new Blob(parts));
  }
  async finish({ vdesc, adesc, W, H, fps, sr, abitrate }) {
    await this.drain(true);
    await this.sink.patch(this.mdatAt, new Uint8Array([...u32(1), ...str('mdat'), ...u64(this.pos - this.mdatAt)]));
    const v = this.tracks.video, a = this.tracks.audio, dur = Math.round((v.length / fps) * 1000);
    const moov = box('moov', full('mvhd', 0, 0, u32(0), u32(0), u32(1000), u32(dur), u32(0x10000), u16(0x100), Array(10).fill(0), MATRIX, Array(24).fill(0), u32(3)),
      track({ id: 1, kind: 'video', scale: fps * 1000, delta: 1000, samples: v, desc: vdesc, dur, W, H }),
      track({ id: 2, kind: 'audio', scale: sr, delta: 1024, samples: a, desc: adesc, dur, sr, bitrate: abitrate }));
    await this.sink.write(new Uint8Array(moov));
  }
}

/* nơi lưu: giữ trong bộ nhớ (đoạn ngắn) hoặc gửi dần tới máy chủ nhỏ trên máy (?mode=new|append, ?at=vị trí) */
export function memorySink() {
  const parts = []; let size = 0;
  return {
    write: b => { parts.push(b); size += b.size ?? b.byteLength; },
    patch: async (at, b) => { const all = new Uint8Array(await new Blob(parts).arrayBuffer()); all.set(b, at); parts.length = 0; parts.push(all); },
    blob: () => new Blob(parts, { type: 'video/mp4' }),
  };
}
export function httpSink(url) {
  let first = true;
  const send = async (q, body) => { const r = await fetch(`${url}?${q}`, { method: 'POST', body }); if (!r.ok) throw new Error('lưu file lỗi ' + r.status); };
  return {
    write: b => { const q = first ? 'mode=new' : 'mode=append'; first = false; return send(q, b); },
    patch: (at, b) => send(`at=${at}`, b),
  };
}

/* ---------- xuất ---------- */
const avcLevel = (W, H, fps) => (W * H > 2.3e6 ? (fps > 30 ? '34' : '33') : fps > 30 ? '2a' : '28');   // 5.2 / 5.1 / 4.2 / 4.0

export async function exportMP4(film, { from = 0, to = film.duration, fps = 30, W = 1920, H = 1080, bitrate = 8e6, abitrate = 192000, sink = memorySink(), onProgress = () => {} } = {}) {
  await document.fonts.ready;
  const sr = 48000, mp4 = new MP4Writer(sink); let vdesc = null, adesc = null, fail = null, lastTs = -1;
  const ve = new VideoEncoder({
    output: (chunk, meta) => {
      if (meta?.decoderConfig?.description) vdesc = new Uint8Array(meta.decoderConfig.description);
      if (chunk.timestamp < lastTs) fail = new Error('khung hình không theo thứ tự'); lastTs = chunk.timestamp;
      const d = new Uint8Array(chunk.byteLength); chunk.copyTo(d); mp4.add('video', d, chunk.type === 'key');
    }, error: e => (fail = e),
  });
  ve.configure({ codec: 'avc1.6400' + avcLevel(W, H, fps), width: W, height: H, bitrate, framerate: fps, avc: { format: 'avc' } });
  const ae = new AudioEncoder({
    output: (chunk, meta) => {
      if (meta?.decoderConfig?.description) adesc = new Uint8Array(meta.decoderConfig.description);
      const d = new Uint8Array(chunk.byteLength); chunk.copyTo(d); mp4.add('audio', d, true);
    }, error: e => (fail = e),
  });
  ae.configure({ codec: 'mp4a.40.2', sampleRate: sr, numberOfChannels: 2, bitrate: abitrate });

  await mp4.start();
  onProgress({ step: 'tiếng', k: 0 });
  const mix = await mixAudio(film, from, to, sr);
  for (let i = 0; i < mix.length; i += sr) {
    const n = Math.min(sr, mix.length - i), d = new Float32Array(n * 2);
    d.set(mix.getChannelData(0).subarray(i, i + n), 0); d.set(mix.getChannelData(1).subarray(i, i + n), n);
    ae.encode(new AudioData({ format: 'f32-planar', sampleRate: sr, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round((i / sr) * 1e6), data: d }));
  }
  await ae.flush();                                                       // tiếng nằm đầu mdat, hình theo sau

  const c2 = document.createElement('canvas'); c2.width = W; c2.height = H; const g = c2.getContext('2d');
  const draw = overlay(), frames = Math.round((to - from) * fps);
  film.size(W, H);
  try {
    for (let i = 0; i < frames; i++) {
      if (fail) throw fail;
      film.frame(from + i / fps);
      g.drawImage(film.canvas, 0, 0, W, H); draw(g, W, H, 1 / fps);
      const vf = new VideoFrame(c2, { timestamp: Math.round((i * 1e6) / fps), duration: Math.round(1e6 / fps) });
      ve.encode(vf, { keyFrame: i % (fps * 2) === 0 }); vf.close();
      while (ve.encodeQueueSize > 4) await new Promise(r => ve.addEventListener('dequeue', r, { once: true }));
      await mp4.drain();
      if (i % fps === 0) onProgress({ step: 'hình', k: i / frames });
    }
    await ve.flush();
  } finally { film.size(); }
  if (fail) throw fail;
  onProgress({ step: 'đóng gói', k: 1 });
  await mp4.finish({ vdesc, adesc, W, H, fps, sr, abitrate });
  return sink;
}

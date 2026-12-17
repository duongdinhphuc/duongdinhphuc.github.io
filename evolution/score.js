/* Nhạc nền tự tạo bằng Web Audio, trầm lắng kiểu phim tài liệu: không dùng file nhạc của ai.
   Mỗi chương được "thu" sẵn thành một đoạn âm thanh (OfflineAudioContext), nên tua tới đâu phát tới đó,
   và lúc xuất MP4 dựng lại y hệt. Hạt giống ngẫu nhiên cố định nên lần nào nghe cũng giống nhau. */

const N = { C: 0, 'C#': 1, Db: 1, D: 2, Eb: 3, E: 4, F: 5, 'F#': 6, G: 7, Ab: 8, A: 9, Bb: 10, B: 11 };
const Q = { '': [0, 4, 7], m: [0, 3, 7], m7: [0, 3, 7, 10], m9: [0, 3, 7, 10, 14], maj7: [0, 4, 7, 11], add9: [0, 4, 7, 14], sus2: [0, 2, 7], sus4: [0, 5, 7] };
const hz = m => 440 * 2 ** ((m - 69) / 12);
const chord = s => { const [, r, q] = s.match(/^([A-G][b#]?)(.*)$/); return { root: N[r], iv: Q[q] }; };

/* chords: vòng hợp âm; bar: giây mỗi hợp âm; accel: nhịp nhanh dần; stop: giây dừng nhạc;
   amb: [loại tiếng môi trường, từ giây, tới giây, độ lớn] */
export const MOODS = {
  'mo-dau': { chords: ['Dm9', 'Bbmaj7', 'Fadd9', 'Csus2'], bar: 6.5, amb: [['space', 0, 25, 1]] },
  'to-tien': { chords: ['Am', 'Fmaj7', 'C', 'G'], bar: 7, amb: [['wind', 0, 35, 0.6], ['birds', 0, 35, 1]] },
  'dung-thang': { chords: ['Em', 'Cmaj7', 'G', 'D'], bar: 7, amb: [['wind', 0, 40, 1]] },
  'cong-cu': { chords: ['Dm', 'Bbmaj7', 'Gm', 'A'], bar: 7, amb: [['wind', 0, 30, 0.6], ['water', 0, 30, 0.5]] },
  'lua': { chords: ['Cm', 'Abmaj7', 'Eb', 'Bb'], bar: 7, amb: [['fire', 0, 23, 1], ['wind', 23, 40, 0.5]] },
  'nhieu-loai': { chords: ['F#m', 'D', 'A', 'E'], bar: 7, amb: [['space', 0, 17, 0.6], ['fire', 17, 40, 0.8]] },
  'nhan-thuc': { chords: ['Bm', 'G', 'D', 'Asus4'], bar: 7, amb: [['cave', 0, 15, 1], ['wind', 15, 30, 0.4]] },
  'ruong-dong': { chords: ['G', 'Em', 'C', 'D'], bar: 6, amb: [['water', 0, 25, 1], ['birds', 0, 20, 0.5]] },
  'tang-toc': { chords: ['Am', 'F', 'C', 'G'], bar: 4.5, accel: true, amb: [['tick', 1, 33, 1]] },
  'ai': { chords: ['Cmaj7', 'Am', 'Fmaj7', 'Em'], bar: 8, stop: 44, amb: [['city', 22, 36, 1], ['shimmer', 34, 50, 1]] },
  'ket': { chords: ['Dsus2'], bar: 20, amb: [['space', 0, 20, 0.6]] },
};

function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32); }
const seedOf = id => [...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

/* length: độ dài chương (giây); duck: [[t0, t1]] lúc có giọng đọc (giây trong chương) để hạ nhạc */
export async function renderScore(id, length, duck = [], sr = 24000) {
  const m = MOODS[id] || MOODS.ket, R = rng(seedOf(id));
  const ctx = new OfflineAudioContext(2, Math.ceil(length * sr), sr);

  // nhánh chung: nhạc → (hạ khi có lời) → nén nhẹ → ra loa; tiếng vang dựng từ nhiễu tắt dần
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 3; comp.connect(ctx.destination);
  const bus = ctx.createGain(); bus.connect(comp);
  const g = bus.gain; g.setValueAtTime(0, 0); g.linearRampToValueAtTime(1, 1.5);
  for (const [a, b] of duck) { g.setTargetAtTime(0.45, Math.max(1.6, a - 0.4), 0.15); g.setTargetAtTime(1, b + 0.2, 0.5); }
  g.setTargetAtTime(0, length - 1.8, 0.4);
  const rev = ctx.createConvolver(), ir = ctx.createBuffer(2, sr * 3.5, sr);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (R() * 2 - 1) * (1 - i / d.length) ** 3; }
  rev.buffer = ir; const wet = ctx.createGain(); wet.gain.value = 0.5; rev.connect(wet).connect(bus);
  const send = (node, dry = 1, w = 0.4) => {
    const a = ctx.createGain(); a.gain.value = dry; node.connect(a).connect(bus);
    const b = ctx.createGain(); b.gain.value = w; node.connect(b).connect(rev);
  };
  const noise = ctx.createBuffer(1, sr * 2, sr); { const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = R() * 2 - 1; }
  const loopNoise = () => { const s = ctx.createBufferSource(); s.buffer = noise; s.loop = true; return s; };

  // ---- hợp âm nền: bass sine + đệm sawtooth lọc mềm, vào ra chậm ----
  const stop = m.stop ?? length;
  let t = 0, k = 0;
  while (t < stop) {
    const bar = m.bar * (m.accel ? 1 - 0.6 * (t / length) : 1), c = chord(m.chords[k++ % m.chords.length]);
    const t1 = Math.min(t + bar, stop), att = Math.min(2.5, bar * 0.4), rel = Math.min(3, bar * 0.6);
    const env = (amp) => { const e = ctx.createGain(); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(amp, t + att); e.gain.setValueAtTime(amp, t1); e.gain.linearRampToValueAtTime(0, t1 + rel); return e; };
    const bass = ctx.createOscillator(); bass.frequency.value = hz(36 + c.root); const be = env(0.16); bass.connect(be); send(be, 1, 0.2);
    bass.start(t); bass.stop(t1 + rel + 0.1);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.Q.value = 0.3;
    const pe = env(0.035); lp.connect(pe); send(pe, 1, 0.6);
    for (const iv of c.iv) for (const det of [-6, 6]) {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(52 + ((c.root + iv) % 12) + (iv >= 12 ? 12 : 0)); o.detune.value = det;
      o.connect(lp); o.start(t); o.stop(t1 + rel + 0.1);
    }
    // vài nốt dạo thưa, như phím đàn gõ nhẹ trong phòng rộng
    for (let p = t + 0.8; p < t1 - 0.3; p += bar / 3) {
      if (R() > 0.55) continue;
      const note = 72 + c.root + c.iv[Math.floor(R() * c.iv.length)] % 12, f = hz(note > 84 ? note - 12 : note);
      const e = ctx.createGain(); e.gain.setValueAtTime(0, p); e.gain.linearRampToValueAtTime(0.05, p + 0.01); e.gain.exponentialRampToValueAtTime(0.0005, p + 3);
      for (const [mul, a] of [[1, 1], [2, 0.25]]) { const o = ctx.createOscillator(); o.frequency.value = f * mul; const ag = ctx.createGain(); ag.gain.value = a; o.connect(ag).connect(e); o.start(p); o.stop(p + 3.1); }
      send(e, 0.8, 0.9);
    }
    t += bar;
  }

  // ---- tiếng môi trường ----
  const span = (gain, a, b, lvl) => { gain.gain.setValueAtTime(0, a); gain.gain.linearRampToValueAtTime(lvl, a + 1.5); gain.gain.setValueAtTime(lvl, Math.max(a + 1.5, b - 1.5)); gain.gain.linearRampToValueAtTime(0, b); };
  const bed = (type, f, q, lvl, a, b, lfo = 0) => {             // nhiễu lọc chạy liên tục
    const s = loopNoise(), fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
    const gn = ctx.createGain(); span(gn, a, b, lvl); s.connect(fl).connect(gn); send(gn, 1, 0.2);
    if (lfo) { const o = ctx.createOscillator(), og = ctx.createGain(); o.frequency.value = lfo; og.gain.value = f * 0.4; o.connect(og).connect(fl.frequency); o.start(a); o.stop(b); }
    s.start(a, R() * 2); s.stop(b);
  };
  const blip = (at, f0, f1, dur, lvl, w = 0.5, type = 'sine') => {   // một tiếng ngắn: chim hót, giọt nước, tích tắc
    const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, at); o.frequency.exponentialRampToValueAtTime(f1, at + dur);
    const e = ctx.createGain(); e.gain.setValueAtTime(0, at); e.gain.linearRampToValueAtTime(lvl, at + 0.004); e.gain.exponentialRampToValueAtTime(0.0003, at + dur);
    o.connect(e); send(e, 1, w); o.start(at); o.stop(at + dur + 0.02);
  };
  for (const [kind, a, b0, lvl] of m.amb) {
    const b = Math.min(b0, length);
    if (kind === 'space') bed('lowpass', 90, 0.5, 0.35 * lvl, a, b, 0.05);
    if (kind === 'wind') bed('bandpass', 500, 0.6, 0.08 * lvl, a, b, 0.07);
    if (kind === 'water') bed('bandpass', 1400, 0.8, 0.025 * lvl, a, b, 0.3);
    if (kind === 'cave') {
      bed('lowpass', 130, 0.7, 0.25 * lvl, a, b, 0.04);
      for (let p = a + 1 + R() * 2; p < b - 0.5; p += 1.5 + R() * 2.5) blip(p, 1400 + R() * 1200, 700, 0.12, 0.05 * lvl, 1.2);
    }
    if (kind === 'birds') for (let p = a + 1 + R() * 3; p < b - 1; p += 2.5 + R() * 4) {
      const n = 2 + Math.floor(R() * 3), f = 2600 + R() * 1500;
      for (let j = 0; j < n; j++) blip(p + j * 0.13, f, f * (1.15 + R() * 0.2), 0.08, 0.018 * lvl, 0.6);
    }
    if (kind === 'fire') {
      bed('lowpass', 220, 0.5, 0.09 * lvl, a, b, 0.4);           // lửa reo
      for (let p = a + 0.2; p < b - 0.2; p += -Math.log(1 - R()) / 7) {   // tiếng nổ lách tách
        const s = ctx.createBufferSource(); s.buffer = noise; const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1500 + R() * 3000;
        const e = ctx.createGain(), v = (0.02 + R() * 0.08) * lvl * (R() < 0.08 ? 3 : 1); e.gain.setValueAtTime(v, p); e.gain.exponentialRampToValueAtTime(0.0003, p + 0.01 + R() * 0.03);
        s.connect(hp).connect(e); send(e, 1, 0.15); s.start(p, R() * 1.9, 0.05);
      }
    }
    if (kind === 'tick') for (let p = a, i = 0; p < b; i++) {      // đồng hồ chạy nhanh dần theo thời gian tăng tốc
      blip(p, 2200, 1800, 0.03, (i % 4 ? 0.025 : 0.04) * lvl, 0.3, 'triangle');
      p += Math.max(0.11, 0.9 * (1 - (p - a) / (b - a)) ** 1.6);
    }
    if (kind === 'city') {
      bed('lowpass', 160, 0.6, 0.12 * lvl, a, b, 0.08);
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 55; const fl = ctx.createBiquadFilter(); fl.frequency.value = 140;
      const gn = ctx.createGain(); span(gn, a, b, 0.02 * lvl); o.connect(fl).connect(gn); send(gn, 1, 0.3); o.start(a); o.stop(b);
    }
    if (kind === 'shimmer') for (const [f, d] of [[1760, 0], [2637, 0.3], [3520, -0.2]]) {   // tiếng sáng mảnh khi người tan thành hạt
      const o = ctx.createOscillator(); o.frequency.value = f; o.detune.value = d * 10;
      const tr = ctx.createOscillator(), tg = ctx.createGain(); tr.frequency.value = 3 + d * 4; tg.gain.value = 0.006 * lvl;
      const gn = ctx.createGain(); span(gn, a, b, 0.012 * lvl); tr.connect(tg).connect(gn.gain);
      o.connect(gn); send(gn, 0.5, 1.2); o.start(a); o.stop(b); tr.start(a); tr.stop(b);
    }
  }
  return ctx.startRendering();
}

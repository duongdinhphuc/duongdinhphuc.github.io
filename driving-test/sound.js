/* Tiếng xe, tạo ngay trong trình duyệt: động cơ, tiếng lăn bánh, lốp cán vạch, va bó vỉa, mưa. */
export function createSound() {
  let n = null, hitT = 0;
  function build(ac) {
    const out = ac.createGain(); out.gain.value = 0; out.connect(ac.destination);
    const len = ac.sampleRate * 2, buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const noise = (type, f, q) => { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = buf; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b).connect(g).connect(out); s.start(0, Math.random() * 2); return { b, g }; };
    const lp = ac.createBiquadFilter(), eng = ac.createGain(); lp.type = 'lowpass'; lp.frequency.value = 300; eng.gain.value = 0; lp.connect(eng).connect(out);
    const osc = [['sawtooth', 1, .5], ['square', .5, .3], ['triangle', 2, .5]].map(([type, k, a]) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = 27 * k; g.gain.value = a; o.connect(g).connect(lp); o.start(); return [o, k]; });
    /* tiếng cán vạch: tiếng rào ngắt đều từng nhịp */
    const line = noise('bandpass', 480, .8), gate = ac.createOscillator(), depth = ac.createGain(); gate.type = 'square'; gate.frequency.value = 14; depth.gain.value = 0; gate.connect(depth).connect(line.g.gain); gate.start();
    return { ac, out, lp, eng, osc, line, gate, depth, road: noise('lowpass', 240, .5), rain: noise('highpass', 1800, .3), hit: noise('lowpass', 260, .8) };
  }
  return {
    /* ac: AudioContext đã mở bằng một cú chạm; s: { on, v, gas, gear, line, rain, wet } */
    update(ac, s) {
      if (!ac || (!n && !s.on)) return; n ||= build(ac);
      const t = ac.currentTime, to = (p, v, k = .06) => p.setTargetAtTime(v, t, k), v = Math.abs(s.v), rolling = s.gear === 'D' || s.gear === 'R';
      to(n.out.gain, s.on ? 1 : 0, .04); if (!s.on) return;
      const rpm = 800 + (rolling ? v * 110 + s.gas * 1500 : s.gas * 2400);
      n.osc.forEach(([o, k]) => to(o.frequency, rpm / 30 * k, .12)); to(n.lp.frequency, 380 + rpm * .2 + s.gas * 320, .12); to(n.eng.gain, .05 + s.gas * .05, .12);
      to(n.road.g.gain, Math.min(.12, v * .014)); to(n.road.b.frequency, s.wet ? 900 : 240);
      const on = s.line && v > .08 ? .3 : 0; to(n.line.g.gain, on, .015); to(n.depth.gain, on, .015); to(n.gate.frequency, 8 + v * 9);
      to(n.rain.g.gain, s.rain ? .022 : 0, .3);
    },
    /* bánh đập vào bó vỉa */
    hit() { if (!n) return; const t = n.ac.currentTime; if (t - hitT < .4) return; hitT = t; const g = n.hit.g.gain; g.cancelScheduledValues(t); g.setValueAtTime(.9, t); g.setTargetAtTime(0, t + .02, .07); },
  };
}

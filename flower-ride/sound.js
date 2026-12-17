/* Âm thanh làm bằng Web Audio, không cần tệp: nhạc nền đồng quê, chuông xe "kính coong", tiếng gió theo tốc độ. */
let ac = null;
function ctx() {
  if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)();
  if (ac.state === 'suspended') ac.resume();
  return ac;
}
const hz = m => 440 * Math.pow(2, (m - 69) / 12);

/* Nhạc nền: sáo trúc thổi giai điệu ngũ cung chậm, đàn gảy đệm, tiếng chim hót lúc ngày, dế kêu lúc đêm. */
export const VILLAGE_MUSIC = (function () {
  let master = null, timer = 0, playing = false, nextT = 0, step = 0, echo = null;
  const SCALE = [62, 64, 66, 69, 71, 74, 76, 78, 81];                       // Rê ngũ cung
  const PHRASES = [[4, 5, 6, 5, 4, 3, -1, 2], [3, 4, 3, 2, 1, 2, -1, -1], [5, 6, 7, 6, 5, 4, 3, -1], [2, 3, 4, 3, 2, 1, 0, -1]];
  function setup() {
    const a = ctx();
    master = a.createGain(); master.gain.value = 0; master.connect(a.destination);
    const d = a.createDelay(1); d.delayTime.value = .42; const fb = a.createGain(); fb.gain.value = .32;
    const lp = a.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2200;
    d.connect(lp).connect(fb).connect(d); lp.connect(master); echo = d;
  }
  function flute(m, t, len) {
    const a = ac, o = a.createOscillator(), g = a.createGain(), v = a.createOscillator(), vg = a.createGain();
    o.type = 'sine'; o.frequency.value = hz(m + 12);
    v.frequency.value = 5.2; vg.gain.value = hz(m + 12) * .006; v.connect(vg).connect(o.frequency);
    // hơi thổi: nhiễu nhẹ qua lọc dải
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.09, t + .12); g.gain.setValueAtTime(.08, t + len * .7); g.gain.exponentialRampToValueAtTime(.001, t + len);
    o.connect(g); g.connect(master); g.connect(echo);
    o.start(t); v.start(t); o.stop(t + len + .05); v.stop(t + len + .05);
  }
  function pluck(m, t, vol = .07) {
    const a = ac, o = a.createOscillator(), g = a.createGain(), f = a.createBiquadFilter();
    o.type = 'triangle'; o.frequency.value = hz(m); f.type = 'lowpass'; f.frequency.setValueAtTime(2600, t); f.frequency.exponentialRampToValueAtTime(500, t + .8);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + 1.6);
    o.connect(f).connect(g).connect(master); g.connect(echo); o.start(t); o.stop(t + 1.7);
  }
  function bird(t) {
    const a = ac, n = 2 + Math.floor(Math.random() * 4), base = 2600 + Math.random() * 1500;
    for (let i = 0; i < n; i++) {
      const o = a.createOscillator(), g = a.createGain(), s = t + i * .11;
      o.frequency.setValueAtTime(base, s); o.frequency.exponentialRampToValueAtTime(base * (1.3 + Math.random() * .4), s + .07);
      g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(.025, s + .015); g.gain.exponentialRampToValueAtTime(.001, s + .09);
      o.connect(g).connect(master); o.start(s); o.stop(s + .1);
    }
  }
  function cricket(t) {
    const a = ac;
    for (let i = 0; i < 6; i++) {
      const o = a.createOscillator(), g = a.createGain(), s = t + i * .06;
      o.frequency.value = 4400; g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(.012, s + .01); g.gain.exponentialRampToValueAtTime(.001, s + .045);
      o.connect(g).connect(master); o.start(s); o.stop(s + .05);
    }
  }
  function tick() {
    if (!playing) return;
    const beat = .62;
    while (nextT < ac.currentTime + 1.2) {
      const ph = PHRASES[Math.floor(step / 8) % PHRASES.length], i = step % 8;
      if (ph[i] >= 0) flute(SCALE[ph[i]], nextT, beat * (ph[(i + 1) % 8] < 0 ? 2 : 1.05));
      if (i % 2 === 0) pluck(SCALE[[0, 3, 1, 2][Math.floor(step / 8) % 4]] - 12, nextT, .06);
      if (i % 4 === 1) pluck(SCALE[[2, 4, 3, 4][Math.floor(step / 8) % 4]] - 12, nextT, .04);
      const night = VILLAGE_MUSIC.night || 0;
      if (Math.random() < .12 * (1 - night)) bird(nextT + Math.random() * beat);
      if (Math.random() < .3 * night) cricket(nextT + Math.random() * beat);
      nextT += beat; step++;
    }
    timer = setTimeout(tick, 400);
  }
  return {
    night: 0,
    start() {
      if (!master) setup(); else ctx();
      playing = true; nextT = Math.max(nextT, ac.currentTime + .1);
      master.gain.cancelScheduledValues(ac.currentTime); master.gain.linearRampToValueAtTime(.9, ac.currentTime + 1.5);
      clearTimeout(timer); tick();
    },
    stop() {
      playing = false; clearTimeout(timer);
      if (master) { master.gain.cancelScheduledValues(ac.currentTime); master.gain.linearRampToValueAtTime(0, ac.currentTime + .6); }
    },
  };
})();

/* chuông xe: hai tiếng ngân "kính" cao, "coong" thấp hơn, mỗi tiếng vài bội âm lệch nhau như chuông kim loại */
export function bell() {
  const a = ctx(), t = a.currentTime + .01, out = a.createGain(); out.gain.value = .5; out.connect(a.destination);
  [[0, 2350], [.2, 1980]].forEach(([dt, f]) => {
    for (const [mul, vol, dec] of [[1, .32, 1.2], [2.76, .12, .5], [5.4, .05, .25]]) {
      const o = a.createOscillator(), g = a.createGain(); o.type = 'sine'; o.frequency.value = f * mul;
      g.gain.setValueAtTime(0, t + dt); g.gain.linearRampToValueAtTime(vol, t + dt + .004); g.gain.exponentialRampToValueAtTime(.0008, t + dt + dec);
      o.connect(g).connect(out); o.start(t + dt); o.stop(t + dt + dec + .05);
    }
  });
}

/* tiếng gió lùa qua tai, to dần theo tốc độ xe */
let wind = null;
export function windAt(v, on) {
  if (!on && !wind) return;
  const a = ctx();
  if (!wind) {
    const len = a.sampleRate * 2, buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0);
    let l = 0; for (let i = 0; i < len; i++) { l = (l + .03 * (Math.random() * 2 - 1)) / 1.03; d[i] = l * 3; }
    const src = a.createBufferSource(); src.buffer = buf; src.loop = true;
    const f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 500; f.Q.value = .6;
    const g = a.createGain(); g.gain.value = 0; src.connect(f).connect(g).connect(a.destination); src.start();
    wind = { g, f };
  }
  const k = on ? Math.min(1, v / 8) : 0;
  wind.g.gain.setTargetAtTime(k * k * .14, a.currentTime, .3);
  wind.f.frequency.setTargetAtTime(350 + k * 700, a.currentTime, .3);
}

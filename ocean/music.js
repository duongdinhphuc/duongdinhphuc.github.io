/* Nhạc nền dưới nước (Web Audio, không cần file): tiếng nước ù trầm, hợp âm đệm chậm, thỉnh thoảng tiếng ngân như cá voi. */
export const SEA_MUSIC = (function () {
  let ac = null, master = null, timer = 0, playing = false, nextT = 0, step = 0;
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);
  const CH = [[50, 57, 62, 66], [47, 54, 59, 62], [43, 50, 55, 59], [45, 52, 57, 61]];
  function setup() {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    master = ac.createGain(); master.gain.value = 0; master.connect(ac.destination);
    // tiếng nước: nhiễu nâu qua lọc thấp, cường độ lên xuống chậm
    const len = ac.sampleRate * 4, buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
    let last = 0; for (let i = 0; i < len; i++) { last = (last + .02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.2; }
    const src = ac.createBufferSource(); src.buffer = buf; src.loop = true;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 380;
    const g = ac.createGain(); g.gain.value = .5;
    const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = .08; lg.gain.value = .22; lfo.connect(lg).connect(g.gain); lfo.start();
    src.connect(lp).connect(g).connect(master); src.start();
  }
  function pad(ch, t, len) {
    ch.forEach((n, i) => {
      const o = ac.createOscillator(), g = ac.createGain(), f = ac.createBiquadFilter();
      o.type = 'sawtooth'; o.frequency.value = hz(n - 12); o.detune.value = (i - 1.5) * 7;
      f.type = 'lowpass'; f.frequency.value = 520;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.022, t + 3); g.gain.setValueAtTime(.022, t + len - 3); g.gain.linearRampToValueAtTime(0, t + len + .5);
      o.connect(f).connect(g).connect(master); o.start(t); o.stop(t + len + .6);
    });
  }
  function song(t) {   // tiếng ngân trượt cao độ, nghe như cá voi ở xa
    const o = ac.createOscillator(), g = ac.createGain(), f = ac.createBiquadFilter();
    o.type = 'sine'; const a = 300 + Math.random() * 250;
    o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(a * (Math.random() < .5 ? 1.6 : .62), t + 2.6);
    f.type = 'bandpass'; f.frequency.value = a; f.Q.value = 2;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.05, t + .9); g.gain.linearRampToValueAtTime(0, t + 3.2);
    o.connect(f).connect(g).connect(master); o.start(t); o.stop(t + 3.3);
  }
  function schedule() {
    while (nextT < ac.currentTime + .5) {
      pad(CH[step % CH.length], nextT, 9);
      if (Math.random() < .45) song(nextT + 2 + Math.random() * 4);
      nextT += 8; step++;
    }
  }
  function start() {
    if (!ac) setup(); if (ac.state === 'suspended') ac.resume();
    playing = true; nextT = ac.currentTime + .1;
    master.gain.cancelScheduledValues(ac.currentTime); master.gain.setValueAtTime(master.gain.value, ac.currentTime);
    master.gain.linearRampToValueAtTime(.7, ac.currentTime + 3);
    clearInterval(timer); timer = setInterval(schedule, 250); schedule();
  }
  function stop() {
    if (!ac) return; playing = false; clearInterval(timer);
    master.gain.cancelScheduledValues(ac.currentTime); master.gain.setValueAtTime(master.gain.value, ac.currentTime);
    master.gain.linearRampToValueAtTime(0, ac.currentTime + 1);
    setTimeout(() => { if (!playing) ac.suspend(); }, 1100);
  }
  document.addEventListener('visibilitychange', () => {
    if (!ac || !playing) return;
    if (document.hidden) { clearInterval(timer); ac.suspend(); } else { ac.resume(); nextT = ac.currentTime + .1; timer = setInterval(schedule, 250); }
  });
  return { start, stop };
})();

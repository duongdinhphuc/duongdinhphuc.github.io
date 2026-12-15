/* Nhạc nền không gian: nền trầm chuyển chậm giữa các hợp âm, chuông xa thưa thớt, tiếng vọng dài.
   Tự sinh bằng Web Audio, không cần file. Cắm vào Site.init({ music: SPACE_MUSIC }). */
export const SPACE_MUSIC = (function () {
  let ac = null, master = null, delay = null, timer = 0, nextT = 0, chordT = 0, ci = 0, playing = false;
  const hz = m => 440 * Math.pow(2, (m - 69) / 12), rnd = Math.random;
  // Dsus2 → Bm7 → Gmaj7 → Asus4, mỗi hợp âm 12 giây
  const CH = [[50, 52, 57, 62, 64], [47, 54, 57, 62, 66], [43, 50, 54, 59, 62], [45, 50, 52, 57, 64]], LEN = 12;
  function setup() {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    master = ac.createGain(); master.gain.value = 0;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400; master.connect(lp).connect(ac.destination);
    delay = ac.createDelay(2); delay.delayTime.value = .62;
    const fb = ac.createGain(), dlp = ac.createBiquadFilter(), wet = ac.createGain();
    fb.gain.value = .55; dlp.type = 'lowpass'; dlp.frequency.value = 1400; wet.gain.value = .5;
    delay.connect(dlp).connect(fb).connect(delay); dlp.connect(wet).connect(master);
  }
  function pad(ch, t) {
    ch.slice(0, 4).forEach((m, i) => [-7, 7].forEach(cents => {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = 'sine'; o.frequency.value = hz(m - 12 * (i < 2 ? 1 : 0)); o.detune.value = cents;
      const v = i < 2 ? .05 : .03;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 4); g.gain.setValueAtTime(v, t + LEN - 3); g.gain.linearRampToValueAtTime(0, t + LEN + 2);
      o.connect(g).connect(master); o.start(t); o.stop(t + LEN + 2.2);
    }));
  }
  function bell(m, t, v) {
    const f = hz(m), o = ac.createOscillator(), o2 = ac.createOscillator(), g = ac.createGain(), g2 = ac.createGain();
    o.type = 'sine'; o2.type = 'sine'; o.frequency.value = f; o2.frequency.value = f * 2.76; g2.gain.value = .08;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .02); g.gain.exponentialRampToValueAtTime(.0006, t + 5);
    o.connect(g); o2.connect(g2).connect(g); g.connect(master); g.connect(delay);
    o.start(t); o2.start(t); o.stop(t + 5.1); o2.stop(t + 5.1);
  }
  function schedule() {
    while (chordT < ac.currentTime + .5) { pad(CH[ci % CH.length], chordT); ci++; chordT += LEN; }
    while (nextT < ac.currentTime + .5) {
      const ch = CH[(ci - 1 + CH.length) % CH.length];
      if (rnd() < .55) bell(ch[(rnd() * ch.length) | 0] + 24, nextT, .035 + rnd() * .03);
      nextT += 1.6 + rnd() * 2.6;
    }
  }
  function start() {
    if (!ac) setup(); if (ac.state === 'suspended') ac.resume();
    playing = true; nextT = ac.currentTime + 2; chordT = ac.currentTime + .1;
    master.gain.cancelScheduledValues(ac.currentTime); master.gain.setValueAtTime(master.gain.value, ac.currentTime);
    master.gain.linearRampToValueAtTime(.5, ac.currentTime + 3);
    clearInterval(timer); timer = setInterval(schedule, 200); schedule();
  }
  function stop() {
    if (!ac) return; playing = false; clearInterval(timer);
    master.gain.cancelScheduledValues(ac.currentTime); master.gain.setValueAtTime(master.gain.value, ac.currentTime);
    master.gain.linearRampToValueAtTime(0, ac.currentTime + 1);
    setTimeout(() => { if (!playing) ac.suspend(); }, 1100);
  }
  document.addEventListener('visibilitychange', () => {
    if (!ac || !playing) return;
    if (document.hidden) { clearInterval(timer); ac.suspend(); }
    // hợp âm đã hẹn trước khi ẩn vẫn còn ngân: giữ mốc cũ nếu chưa tới, tránh hai hợp âm chồng nhau
    else { ac.resume(); nextT = Math.max(nextT, ac.currentTime + 1); chordT = Math.max(chordT, ac.currentTime + .1); clearInterval(timer); timer = setInterval(schedule, 200); }
  });
  return { start, stop };
})();

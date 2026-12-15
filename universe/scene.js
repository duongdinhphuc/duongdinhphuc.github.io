/* Lõi cảnh 3D: renderer, trời sao nền, các tầng tỉ lệ, camera bay, điều khiển kéo/chụm, chọn thiên thể.
   Mỗi tầng có đơn vị riêng; chỉ một tầng hiện tại một lúc, đổi tầng bằng cú lùi xa + mờ chớp, nên không lo sai số thực.

   Module tầng: build(THREE, ctx) -> {
     group, targets: { id: { obj, viewDist } }, update(dt, t), unitKm (km mỗi đơn vị; 0 = tầng thu nhỏ không đều),
     home (id tâm tầng), anchor (id vật đại diện cho tầng bên trong), anchorScale (1 đơn vị tầng trong = ? đơn vị tầng này),
     leaveDist (lùi xa tới đây thì sang tầng ngoài), near, far, bgStars (độ sáng trời sao nền), labels: [{ obj, text }] }  */
import * as THREE from 'three';
import { createGovernor } from './quality.js';
import { build as earth } from './levels/earth.js';
import { build as solar } from './levels/solar.js';
import { build as deep } from './levels/deep.js';
import { build as real } from './levels/real.js';
import { build as compare } from './levels/compare.js';

/* ORDER: các tầng nối liền nhau (phóng ra/thu vào để đi qua lại). real, compare: cảnh riêng, vào/ra bằng chớp mờ. */
const ORDER = ['earth', 'solar', 'stars', 'galaxy', 'group', 'cosmic'];
const BUILD = { earth, solar, stars: deep.stars, galaxy: deep.galaxy, group: deep.group, cosmic: deep.cosmic, real, compare };
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const RM = matchMedia('(prefers-reduced-motion: reduce)'), reduce = () => RM.matches;
const sleep = ms => new Promise(r => setTimeout(r, ms));

export function createUniverse(canvas, { onLow, onFrame, onPick, onUser, mobile } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: (devicePixelRatio || 1) < 2, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  // điện thoại: vẽ tối đa 1,5 điểm ảnh mỗi điểm CSS (màn 3× vẽ đủ 2×/3× rất tốn GPU mà mắt khó thấy khác)
  let ratio = Math.min(devicePixelRatio || 1, mobile ? 1.5 : 2); renderer.setPixelRatio(ratio); setStarPx(ratio);
  const governor = createGovernor({ onLow, max: ratio });

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, .01, 2000);
  scene.add(camera);

  /* ---------- ảnh bề mặt: hiện màu trơn trước, tải xong mới gắn ảnh, lỗi thì giữ màu ---------- */
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  // máy tính dùng bản 4K (có sẵn cho các ảnh này), điện thoại dùng bản 2K cho nhẹ
  const HI = new Set(['earth', 'earth-night', 'moon', 'sun', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'saturn-ring']);
  const upQ = [];   // ảnh đã giải nén, chờ nạp lên GPU (mỗi khung hình một ảnh, tránh khựng khi vào tầng có nhiều hành tinh)
  const texCache = new Map();   // mỗi ảnh chỉ tải và nạp lên GPU một lần, các tầng/cảnh dùng chung
  function texture(name, srgb) {
    const key = name + (srgb ? ':s' : ':l');
    if (!texCache.has(key)) {
      const img = new Image(); img.decoding = 'async';
      img.src = 'tex/' + name + (!mobile && HI.has(name) ? '-4k' : '') + '.webp';
      texCache.set(key, img.decode().then(() => new Promise(res => upQ.push(() => {
        const t = new THREE.Texture(img);
        if (srgb) t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = Math.min(8, maxAniso); t.needsUpdate = true;
        renderer.initTexture(t); res(t);
      }))));
    }
    return texCache.get(key);
  }
  function skin(mat, name, slot = 'map', color = true, onLoad) {
    texture(name, slot === 'map' || slot === 'emissiveMap').then(t => {
      if (mat.uniforms) mat.uniforms[slot].value = t; else { mat[slot] = t; if (color && slot === 'map') mat.color.set('#ffffff'); }
      mat.needsUpdate = true; onLoad && onLoad(t);
    }).catch(() => {});   // tải lỗi: giữ màu trơn
  }
  const ctx = { THREE, skin, mobile: !!mobile, renderer, glow: glowTexture(), starMaterial, rnd: seeded };

  /* ---------- trời sao nền: luôn đi theo camera nên như ở xa vô tận ---------- */
  const bg = starfield(mobile ? 6000 : 15000);
  scene.add(bg.points);
  /* vệt sao khi bay nhanh + bụi trôi trước mặt (gắn vào camera) */
  const warp = warpLines(mobile ? 70 : 110); camera.add(warp.lines);
  const dust = dustPoints(mobile ? 160 : 300); camera.add(dust.points);
  /* màn chớp khi đổi tầng */
  const fadeMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0, depthTest: false, depthWrite: false });
  const fade = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), fadeMat); fade.position.z = -.5; fade.renderOrder = 999; camera.add(fade);

  /* ---------- các tầng, dựng lười ---------- */
  const built = {};
  function lv(id) {
    if (!built[id]) { built[id] = BUILD[id](THREE, ctx); built[id].group.visible = false; scene.add(built[id].group); }
    return built[id];
  }
  // dựng sẵn tầng kế tiếp khi máy rảnh và không đang bay (dựng giữa chuyến bay làm khựng)
  const idle = window.requestIdleCallback ? f => requestIdleCallback(f, { timeout: 4000 }) : f => setTimeout(f, 1500);
  function prebuild(id) { idle(() => { if (built[id]) return; if (busy) return setTimeout(() => prebuild(id), 1500); lv(id); }); }
  let cur = null;          // id tầng đang hiện
  function show(id) {
    if (cur) lv(cur).group.visible = false;
    cur = id; const L = lv(id);
    L.group.visible = true;
    camera.near = L.near; camera.far = L.far; camera.updateProjectionMatrix();
    bg.setLevel(L.bgStars);
    const i = ORDER.indexOf(id); if (i >= 0 && ORDER[i + 1]) prebuild(ORDER[i + 1]);
  }

  /* ---------- camera: luôn = tâm nhìn + toạ độ cầu (theta, phi, dist) ---------- */
  const rig = { focus: null, fp: new THREE.Vector3(), theta: .6, phi: 1.2, dist: 3, auto: 0 };
  let fitK = 1;   // màn hình dọc (điện thoại) hẹp ngang: lùi camera thêm để vật không tràn hai bên
  const tmp = new THREE.Vector3();
  function focusPos(id, out) { const t = lv(cur).targets[id]; return t ? t.obj.getWorldPosition(out) : out.set(0, 0, 0); }
  function place() {
    if (rig.focus) focusPos(rig.focus, rig.fp);
    const sp = Math.sin(rig.phi), d = rig.dist * fitK;
    camera.position.set(rig.fp.x + d * sp * Math.sin(rig.theta), rig.fp.y + d * Math.cos(rig.phi), rig.fp.z + d * sp * Math.cos(rig.theta));
    camera.lookAt(rig.fp);
  }

  /* ---------- bay ---------- */
  let flight = 0, warpV = 0, onProg = null, busy = 0;   // busy: số chuyến flyTo/zoom đang chạy, lúc đó không nhận cuộn/chụm
  let aim = null;   // vật chuyến bay đang hướng tới (để dừng giữa chừng còn có chỗ bám)
  let timeScale = 1;                                      // tua nhanh chuyến bay đang chạy (tốc độ ánh sáng ×10, ×100…)
  function tween(ms, step, my) {
    return new Promise(res => {
      let last = performance.now(), done = 0;
      const f = () => {
        if (my !== flight) return res(false);
        const now = performance.now(); done += (now - last) * timeScale; last = now;
        const t = Math.min(1, done / ms);
        step(t);
        if (t < 1) requestAnimationFrame(f); else res(true);
      };
      requestAnimationFrame(f);
    });
  }
  /* di chuyển rig tới vật id trong tầng hiện tại, khoảng nhìn d1 */
  async function move(id, d1, ms, my, { theta, phi, bump = true, linear = false } = {}) {
    aim = id;
    const fp0 = rig.fp.clone(), d0 = rig.dist, th0 = rig.theta, ph0 = rig.phi;
    const end = new THREE.Vector3(); focusPos(id, end);
    let th1 = theta ?? th0 + .5;
    const L = lv(cur);
    if (theta == null && L.sunDir && L.sunDir(id, end, tmp)) {
      // đứng lệch 45° so với hướng Mặt Trời, chọn phía gần góc hiện tại để không xoay vòng xa
      const s = Math.atan2(tmp.x, tmp.z), wrap = a => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;
      const a = wrap(s + .8 - th0), b = wrap(s - .8 - th0); th1 = th0 + (Math.abs(a) < Math.abs(b) ? a : b);
    }
    const ph1 = phi ?? Math.min(Math.max(ph0, .9), 1.35);
    const travel = fp0.distanceTo(end), k = bump ? Math.min(6, travel / Math.max(d0, d1)) : 0;
    rig.focus = null;
    if (reduce()) {
      if (!await fadeTo(1, 300, my)) return false;
      rig.fp.copy(focusPos(id, end)); rig.dist = d1; rig.theta = th1; rig.phi = ph1; rig.focus = id; onProg && onProg(1);
      return fadeTo(0, 400, my);
    }
    const ok = await tween(ms, t => {
      const e = linear ? t : ease(t);
      focusPos(id, end);
      rig.fp.lerpVectors(fp0, end, e);
      rig.dist = Math.exp(Math.log(d0) + (Math.log(d1) - Math.log(d0)) * e) * (1 + k * Math.sin(Math.PI * t) * .6);
      rig.theta = th0 + (th1 - th0) * e; rig.phi = ph0 + (ph1 - ph0) * e;
      warpV = Math.max(warpV, k > 1.5 ? Math.sin(Math.PI * t) * Math.min(1, k / 4) : 0);
      onProg && onProg(e);
    }, my);
    if (ok) rig.focus = id;
    return ok;
  }
  function fadeTo(v, ms, my) { const a = fadeMat.opacity; return tween(ms, t => { fadeMat.opacity = a + (v - a) * t; }, my); }
  /* đổi sang tầng kề bên (một bậc), giữ cảm giác liền mạch */
  async function step(to, my) {
    const from = cur, out = ORDER.indexOf(to) > ORDER.indexOf(from), A = lv(from);
    if (out) {
      warpV = 1;
      if (!await move(rig.focus || A.home, A.leaveDist, 1400, my, { bump: false })) return false;
      if (!await fadeTo(1, 220, my)) return false;
      const B = lv(to);   // chưa dựng sẵn thì dựng lúc màn hình đang tối
      show(to); rig.focus = B.anchor; rig.dist = A.leaveDist * B.anchorScale; place();
    } else {
      const B = lv(to);
      // đang nhìn sát vật đại diện (gần hơn mức chui vào) thì khỏi lùi ra rồi mới chui: chớp sang luôn, đứng gần
      const d1 = B.leaveDist * A.anchorScale, close = rig.focus === A.anchor && rig.dist <= d1;
      if (!close && !await move(A.anchor, d1, 1600, my)) return false;
      if (!await fadeTo(1, 220, my)) return false;
      show(to); rig.focus = B.home; rig.dist = close ? Math.min(B.leaveDist, B.targets[B.home].viewDist * 1.5) : B.leaveDist; place();
    }
    return fadeTo(0, 380, my);
  }
  /* bay tới thiên thể body ở tầng level; trả về true nếu tới nơi (false nếu bị chuyến khác chen ngang) */
  async function flyTo(level, body, { ms = 3000, progress, bump, linear, dist, theta } = {}) {
    const my = ++flight; onProg = progress || null;
    fadeMat.opacity = 0; busy++;
    try {
      // vào/ra cảnh riêng (tỉ lệ thật, so kích thước): chớp mờ rồi đặt camera thẳng vào chỗ
      if (cur !== level && (!ORDER.includes(level) || !ORDER.includes(cur))) {
        if (!await fadeTo(1, 260, my)) return false;
        show(level); const tg = lv(level).targets[body]; if (!tg) return false;
        rig.focus = body; rig.dist = dist ?? tg.viewDist; if (tg.phi) rig.phi = tg.phi; if (theta != null) rig.theta = theta; place();
        return await fadeTo(0, 420, my) && my === flight;
      }
      while (cur !== level) {
        const i = ORDER.indexOf(cur), j = ORDER.indexOf(level);
        const ok = await step(ORDER[i + Math.sign(j - i)], my);
        if (my !== flight || ok === false) return false;
      }
      const tg = lv(level).targets[body]; if (!tg) return false;
      return await move(body, dist ?? tg.viewDist, ms, my, { phi: tg.phi, bump, linear, theta }) && my === flight;
    } finally { busy--; }
  }

  /* ---------- điều khiển: kéo xoay, cuộn/chụm phóng to, chạm chọn ---------- */
  const ptr = new Map(); let drag = null, pinch = null, moved = false;
  canvas.addEventListener('pointerdown', e => {
    canvas.setPointerCapture(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]);
    if (ptr.size === 1) { drag = [e.clientX, e.clientY]; moved = false; }
    if (ptr.size === 2) { moved = true; const [a, b] = [...ptr.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); }
  });
  canvas.addEventListener('pointermove', e => {
    if (!ptr.has(e.pointerId)) return;
    const p = ptr.get(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]);
    if (ptr.size === 2 && pinch) { const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); zoom(pinch / d); pinch = d; moved = true; return; }
    if (!drag) return;
    const dx = e.clientX - p[0], dy = e.clientY - p[1];
    if (Math.abs(e.clientX - drag[0]) + Math.abs(e.clientY - drag[1]) > 6) moved = true;
    if (moved) { user(); rig.theta -= dx * .005; rig.phi = Math.min(3.0, Math.max(.12, rig.phi - dy * .005)); }
  });
  const end = e => {
    ptr.delete(e.pointerId); if (ptr.size < 2) pinch = null;
    if (!ptr.size) { if (drag && !moved) { const id = pickAt(e.clientX, e.clientY); if (id && onPick) onPick(cur, id); } drag = null; }
  };
  canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(e.deltaY * .0012)); }, { passive: false });
  function user() { if (flight && rig.focus === null) return; rig.auto = 0; onUser && onUser(); }
  let zoomBusy = false;
  let locked = false;
  function zoom(f) {
    if (locked || zoomBusy || busy || rig.focus === null) return;
    user();
    const L = lv(cur), i = ORDER.indexOf(cur);
    if (i < 0) { rig.dist = Math.min(L.leaveDist, Math.max(.0001, rig.dist * f)); return; }   // cảnh riêng: chỉ phóng to/thu nhỏ
    // đang nhìn vật đại diện cho tầng bên trong: phóng sát tới mức tầng trong bắt đầu thì chui vào tầng đó
    const inner = rig.focus === L.anchor && ORDER[i - 1] ? lv(ORDER[i - 1]).leaveDist * L.anchorScale : 0;
    const min = inner ? Math.min(inner * .9, rig.dist) : (L.targets[rig.focus] && L.targets[rig.focus].viewDist * .45) || .01;
    rig.dist = Math.max(min, rig.dist * f);
    if ((rig.dist > L.leaveDist && ORDER[i + 1]) || (f < 1 && inner && rig.dist <= inner)) onProg = null;
    if (rig.dist > L.leaveDist && ORDER[i + 1]) { zoomBusy = true; step(ORDER[i + 1], ++flight).then(() => { zoomBusy = false; }); }
    else if (f < 1 && inner && rig.dist <= inner) { zoomBusy = true; step(ORDER[i - 1], ++flight).then(() => { zoomBusy = false; }); }
    else rig.dist = Math.min(rig.dist, L.leaveDist * 1.01);
  }

  /* ---------- chọn vật gần điểm chạm nhất (theo toạ độ màn hình) ---------- */
  const v = new THREE.Vector3();
  function screen(id) {
    const t = lv(cur).targets[id]; if (!t) return null;
    t.obj.getWorldPosition(v); const d = v.distanceTo(camera.position);
    v.project(camera); if (v.z > 1) return null;
    const r = rect;
    const rad = (t.radius || 0) / (d * Math.tan(camera.fov * Math.PI / 360)) * r.height / 2;
    return { x: (v.x + 1) / 2 * r.width + r.left, y: (1 - v.y) / 2 * r.height + r.top, r: rad };
  }
  function pickAt(x, y) {
    let best = null, bd = 1e9;
    for (const id of Object.keys(lv(cur).targets)) {
      const s = screen(id); if (!s) continue;
      const d = Math.hypot(s.x - x, s.y - y);
      if (d < Math.max(28, s.r * 1.1) && d < bd) { bd = d; best = id; }
    }
    return best;
  }

  /* ---------- vẽ ---------- */
  let last = performance.now(), T = 0, raf = 0, paused = false;
  function frame(now) {
    raf = 0;
    const dt = Math.min(.1, (now - last) / 1000), ms = now - last; last = now; T += dt;
    if (upQ.length) upQ.shift()();
    const r = governor.feed(ms); if (r !== ratio) { ratio = r; renderer.setPixelRatio(r); setStarPx(r); resize(); }
    if (rig.auto) rig.theta += rig.auto * dt;
    if (Math.abs(shiftTo - shift) > .001 || Math.abs(shiftXTo - shiftX) > .001) { const k = Math.min(1, dt * 3); shift += (shiftTo - shift) * k; shiftX += (shiftXTo - shiftX) * k; view(); }
    if (cur) lv(cur).update(dt, T, camera);
    place();
    bg.points.position.copy(camera.position); bg.update(T);
    warpV *= Math.pow(.2, dt); warp.update(dt, reduce() ? 0 : warpV); dust.update(dt);
    // màn tối luôn nằm ngay sau mặt phẳng near (cảnh so kích thước/vũ trụ có near lớn, đặt cố định sẽ bị cắt mất)
    if (fadeMat.opacity > 0) { fade.position.z = -camera.near * 2; fade.scale.setScalar(camera.near * 4); }
    fade.visible = fadeMat.opacity > 0;
    renderer.render(scene, camera);
    onFrame && onFrame(dt);
    loop();
  }
  function loop() { if (!raf && !paused && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } }
  document.addEventListener('visibilitychange', loop);

  let shift = 0, shiftTo = 0, shiftX = 0, shiftXTo = 0;   // đẩy khung nhìn lên/xuống (màn mở đầu: Trái Đất nằm cao, chừa chỗ cho chữ)
  let rect = canvas.getBoundingClientRect();
  function resize() {
    rect = canvas.getBoundingClientRect();
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h; fitK = w < h ? Math.pow(h / w, .7) : 1;
    view();
  }
  function view() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    if (Math.abs(shift) > .001 || Math.abs(shiftX) > .001) camera.setViewOffset(w, h, w * shiftX, h * shift, w, h); else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(canvas); resize();

  return {
    camera, rig, flyTo, pickAt, screen, resize,
    get level() { return cur; }, get focus() { return rig.focus; },
    get flying() { return rig.focus === null || busy > 0; },
    get unitKm() { return cur ? lv(cur).unitKm : 0; },
    /* camera đang cách Trái Đất bao xa (km) */
    camKm() { const L = cur && lv(cur); return L && L.kmFrom ? L.kmFrom(camera.position) : 0; },
    labels() { return cur ? lv(cur).labels || [] : []; },
    targets() { return cur ? Object.keys(lv(cur).targets) : []; },
    worldToScreen(obj) { obj.getWorldPosition(v); v.project(camera); if (v.z > 1) return null; const r = rect; return { x: (v.x + 1) / 2 * r.width + r.left, y: (1 - v.y) / 2 * r.height + r.top }; },
    /* bao nhiêu km ứng với 1 cm (≈ 38 px CSS) ở chỗ đang nhìn; 0 nếu tầng thu nhỏ không đều */
    cmKm() { const L = cur && lv(cur); if (!L || !L.unitKm) return 0; const h = canvas.clientHeight || 1; return 2 * rig.dist * fitK * Math.tan(camera.fov * Math.PI / 360) / h * 38 * L.unitKm; },
    start(level, body, dist) { show(level); rig.focus = body; rig.dist = dist; place(); loop(); },
    setAuto(v) { rig.auto = v; },
    /* lùi/tiến chậm tới khoảng nhìn d, giữ nguyên vật đang nhìn */
    zoomTo(d, ms) { const id = rig.focus; if (!id) return Promise.resolve(false); onProg = null; return move(id, d, ms, ++flight, { bump: false, theta: rig.theta + .3, phi: rig.phi }); },
    setLocked(v) { locked = v; },
    setTimeScale(v) { timeScale = v; },
    setShift(y, x = 0) { shiftTo = y; shiftXTo = x; },
    setPaused(p) { paused = p; if (!p) loop(); },
    preload(level) { lv(level); },
    /* dừng mọi chuyến bay: bỏ màn tối, camera đứng yên tại chỗ và bám vào vật đang bay tới để còn xoay/phóng to được */
    stop() {
      flight++; fadeMat.opacity = 0; onProg = null;
      if (rig.focus !== null || !cur) return;
      const T = lv(cur).targets, id = T[aim] ? aim : lv(cur).home;
      rig.focus = id; focusPos(id, rig.fp); tmp.copy(camera.position).sub(rig.fp);
      const d = tmp.length() || 1; rig.dist = d / fitK; rig.phi = Math.acos(Math.max(-1, Math.min(1, tmp.y / d))); rig.theta = Math.atan2(tmp.x, tmp.z); place();
    },
  };
}

/* ---------- các lớp dùng chung ---------- */
/* số ngẫu nhiên có seed: lần nào mở trang cảnh cũng giống nhau */
function seeded(seed) { let s = seed % 2147483647 || 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.18, 'rgba(255,255,255,.55)'); r.addColorStop(.45, 'rgba(255,255,255,.12)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/* điểm sao tròn mềm, lấp lánh; size theo px. Mọi vật liệu sao được nhớ lại để cập nhật khi đổi độ phân giải. */
const STAR_PX = { ratio: 1, mats: [] };
function setStarPx(r) { STAR_PX.ratio = r; for (const m of STAR_PX.mats) m.uniforms.uPx.value = r * m.userData.scale; }
export function starMaterial({ twinkle = 1, attenuate = false, scale = 1 } = {}) {
  const m = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uTw: { value: twinkle }, uOp: { value: 1 }, uPx: { value: STAR_PX.ratio * scale } },
    vertexShader: `attribute float size; attribute vec3 color; varying vec3 vC; varying float vA; uniform float uT, uTw, uPx;
      void main(){ vec4 mv = modelViewMatrix * vec4(position,1.); gl_Position = projectionMatrix * mv;
        float tw = 1. - uTw * .35 * (.5 + .5 * sin(uT * (1.3 + fract(position.x * 12.9898) * 2.) + position.y * 78.2));
        vC = color; vA = tw;
        float ps = size * uPx ${attenuate ? '* (300. / -mv.z)' : ''};
        vA *= clamp(10. / ps, 0., 1.); gl_PointSize = min(ps, 10.); }`,
    fragmentShader: `varying vec3 vC; varying float vA; uniform float uOp;
      void main(){ vec2 p = gl_PointCoord - .5; float d = length(p); if (d > .5) discard;
        float a = smoothstep(.5, 0., d); a = a * a; gl_FragColor = vec4(vC * (1. + 1.5 * a), a * vA * uOp); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  m.userData.scale = scale; STAR_PX.mats.push(m);
  return m;
}

function starfield(n) {
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), size = new Float32Array(n);
  let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const tints = [[.75, .82, 1], [1, 1, 1], [1, .94, .82], [1, .8, .62], [.9, .92, 1]];
  for (let i = 0; i < n; i++) {
    const u = rnd() * 2 - 1, a = rnd() * Math.PI * 2, r = Math.sqrt(1 - u * u);
    // dồn nhẹ về một dải nghiêng (gợi dải Ngân Hà trên trời)
    const band = rnd() < .35 ? .25 : 1;
    pos.set([r * Math.cos(a) * 900, u * 900 * band, r * Math.sin(a) * 900], i * 3);
    const t = tints[(rnd() * tints.length) | 0], m = rnd(); col.set(t.map(c => c * (.35 + .65 * m)), i * 3);
    size[i] = .6 + Math.pow(rnd(), 7) * 3.2;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('size', new THREE.BufferAttribute(size, 1));
  const mat = starMaterial({ twinkle: 1 });   // vẫn kiểm tra độ sâu: hành tinh che được sao nền
  const points = new THREE.Points(g, mat); points.renderOrder = -10; points.frustumCulled = false;
  points.rotation.z = .5;
  // bầu trời sao nằm ở 900 đơn vị nhưng luôn vẽ sau cùng, không bị cắt bởi mặt phẳng far nhờ đặt scale theo camera.far
  points.onBeforeRender = (r, sc, cam) => { points.scale.setScalar(cam.far * .9 / 900); };
  let target = 1;
  return {
    points,
    setLevel(v) { target = v; },
    update(t) { mat.uniforms.uT.value = t; mat.uniforms.uOp.value += (target - mat.uniforms.uOp.value) * .05; points.visible = mat.uniforms.uOp.value > .01; },
  };
}

/* vệt sao băng khi bay nhanh: đầu sáng trắng xanh, đuôi thuôn nhỏ dần, ngả cam rồi tắt hẳn.
   Mỗi vệt là một dải tam giác (5 đỉnh) quay mặt về camera + một chấm sáng ở đầu; độ sáng, tốc độ, độ dài khác nhau. */
function warpLines(n) {
  const S = [], pos = new Float32Array(n * 15), col = new Float32Array(n * 15), idx = [];
  const hp = new Float32Array(n * 3), hc = new Float32Array(n * 3), hs = new Float32Array(n);
  const spawn = (p, far) => {
    const a = Math.random() * Math.PI * 2, r = .6 + Math.sqrt(Math.random()) * 13;   // chừa khoảng giữa: không có vệt chĩa thẳng vào mắt
    p.x = Math.cos(a) * r; p.y = Math.sin(a) * r * .65;
    p.z = far ? -40 - Math.random() * 25 : -3 - Math.random() * 62;
    p.sp = .6 + Math.random() * .9; p.len = .5 + Math.random();
    p.b = .4 + Math.pow(Math.random(), 2.5) * .6;                 // đa số mờ, thỉnh thoảng một vệt rất sáng
    p.fl = Math.random() * 6.28;
    const d = Math.hypot(p.x, p.y); p.nx = -p.y / d; p.ny = p.x / d;
  };
  for (let i = 0; i < n; i++) {
    const p = {}; spawn(p, false); S.push(p);
    const o = i * 5; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2, o + 2, o + 3, o + 4);
    hs[i] = 2.5 + p.b * 2.5;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(idx);
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const tails = new THREE.Mesh(g, mat); tails.frustumCulled = false; tails.renderOrder = 5;
  const hg = new THREE.BufferGeometry();
  hg.setAttribute('position', new THREE.BufferAttribute(hp, 3)); hg.setAttribute('color', new THREE.BufferAttribute(hc, 3)); hg.setAttribute('size', new THREE.BufferAttribute(hs, 1));
  const hm = starMaterial({ twinkle: 0 });
  const heads = new THREE.Points(hg, hm); heads.frustumCulled = false; heads.renderOrder = 6;
  const lines = new THREE.Group(); lines.add(tails, heads);
  let T = 0;
  return {
    lines,
    update(dt, v) {
      lines.visible = v > .02; if (!lines.visible) return;
      T += dt; mat.opacity = Math.min(.85, v); hm.uniforms.uOp.value = mat.opacity;
      const go = 80 * v * dt;
      S.forEach((p, i) => {
        p.z += go * p.sp; if (p.z > -1.5) spawn(p, true);
        // hiện dần ở xa, tắt dần khi sát mắt; chập chờn nhẹ như vật cháy trong khí quyển
        const f = Math.min(1, (p.z + 65) / 12) * Math.min(1, (-1.5 - p.z) / 3) * p.b * (.85 + .15 * Math.sin(T * 23 + p.fl));
        const L = (2 + v * 9) * p.len, w = .0011 * -p.z * (.5 + p.b);
        const zm = p.z - L * .3, zt = p.z - L, wm = w * .6;
        const o = i * 15;
        pos[o] = p.x + p.nx * w;  pos[o + 1] = p.y + p.ny * w;  pos[o + 2] = p.z;
        pos[o + 3] = p.x - p.nx * w; pos[o + 4] = p.y - p.ny * w; pos[o + 5] = p.z;
        pos[o + 6] = p.x + p.nx * wm; pos[o + 7] = p.y + p.ny * wm; pos[o + 8] = zm;
        pos[o + 9] = p.x - p.nx * wm; pos[o + 10] = p.y - p.ny * wm; pos[o + 11] = zm;
        pos[o + 12] = p.x; pos[o + 13] = p.y; pos[o + 14] = zt;
        // đầu: trắng xanh; giữa: vàng cam; đuôi: tắt
        col[o] = col[o + 3] = .85 * f; col[o + 1] = col[o + 4] = .93 * f; col[o + 2] = col[o + 5] = f;
        col[o + 6] = col[o + 9] = .9 * f; col[o + 7] = col[o + 10] = .55 * f; col[o + 8] = col[o + 11] = .25 * f;
        col[o + 12] = col[o + 13] = col[o + 14] = 0;
        hp[i * 3] = p.x; hp[i * 3 + 1] = p.y; hp[i * 3 + 2] = p.z;
        hc[i * 3] = .95 * f; hc[i * 3 + 1] = f; hc[i * 3 + 2] = f;
      });
      g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = true;
      hg.attributes.position.needsUpdate = hg.attributes.color.needsUpdate = true;
    },
  };
}

function dustPoints(n) {
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), size = new Float32Array(n);
  for (let i = 0; i < n; i++) { pos.set([(Math.random() * 2 - 1) * 3, (Math.random() * 2 - 1) * 2, -.5 - Math.random() * 6], i * 3); col.set([.55, .6, .8], i * 3); size[i] = .8 + Math.random() * 1.4; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('size', new THREE.BufferAttribute(size, 1));
  const mat = starMaterial({ twinkle: 0 }); mat.uniforms.uOp.value = .2;
  const points = new THREE.Points(g, mat); points.frustumCulled = false;
  return {
    points,
    update(dt) {
      for (let i = 0; i < n; i++) { let x = pos[i * 3] + dt * .05, y = pos[i * 3 + 1] + dt * .02; if (x > 3) x -= 6; if (y > 2) y -= 4; pos[i * 3] = x; pos[i * 3 + 1] = y; }
      g.attributes.position.needsUpdate = true;
    },
  };
}

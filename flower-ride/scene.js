/* Bộ máy chạy cảnh: trời và nắng theo giờ, máy quay đi theo xe, đạp/thả dốc/phanh, chọn ngả ở ngã ba. */
import * as THREE from 'three';
import { createGovernor } from '../universe/quality.js';
import { buildWorld } from './world.js';
import { createWeather } from './weather.js';
import { createLife } from './life.js';
import { NATURE } from './world.js';
import { loadPhotos, loadSky } from './photos.js';
import { makeRider } from './rider.js';
import { EDGES, NODE_POS, SPUR_ENDS, CLEAR_R, height, roadsNear, keepInside } from './map.js';

const PI = Math.PI, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t;

/* bảng màu trời theo giờ trong ngày (nội suy vòng 24 giờ) */
const SKY = [
  { h: 0, top: '#070d22', hor: '#1c2846', sun: '#8ea6e0', si: .28, hs: '#38507e', hg: '#1a2418', hi: .32, night: 1 },
  { h: 4.8, top: '#0e1834', hor: '#2e3a5c', sun: '#8ea6e0', si: .28, hs: '#3a5080', hg: '#1c2618', hi: .34, night: 1 },
  { h: 6, top: '#4a66a4', hor: '#f0b48c', sun: '#ffb47a', si: 1.5, hs: '#a8b8e0', hg: '#5a6a3a', hi: .6, night: .15 },
  { h: 8, top: '#2a6cc0', hor: '#b4d2e8', sun: '#ffeac4', si: 3, hs: '#c4dcff', hg: '#6f8a48', hi: .85, night: 0 },
  { h: 12, top: '#1f62bc', hor: '#aecfe8', sun: '#fff6e6', si: 3.3, hs: '#cfe4ff', hg: '#738f4a', hi: .9, night: 0 },
  { h: 16, top: '#2f6cbc', hor: '#c6d4da', sun: '#ffe6b4', si: 3, hs: '#cfe0ff', hg: '#7a8a48', hi: .82, night: 0 },
  { h: 17.6, top: '#4a6cb0', hor: '#ffbf86', sun: '#ffae5c', si: 2.7, hs: '#dccfd0', hg: '#7a7a40', hi: .72, night: 0 },
  { h: 18.5, top: '#34467f', hor: '#f58a5c', sun: '#ff7a48', si: 1.3, hs: '#c8a6a8', hg: '#4e4a30', hi: .6, night: .25 },
  { h: 19.6, top: '#141f44', hor: '#46406a', sun: '#a0a8e0', si: .32, hs: '#3e4a7a', hg: '#1e2618', hi: .36, night: .85 },
  { h: 24, top: '#070d22', hor: '#1c2846', sun: '#8ea6e0', si: .28, hs: '#38507e', hg: '#1a2418', hi: .32, night: 1 },
];
const _c1 = new THREE.Color(), _c2 = new THREE.Color();
function skyAt(h) {
  h = ((h % 24) + 24) % 24;
  let i = 0; while (SKY[i + 1].h < h) i++;
  const a = SKY[i], b = SKY[i + 1], t = (h - a.h) / (b.h - a.h), o = {};
  for (const k of ['top', 'hor', 'sun', 'hs', 'hg']) o[k] = _c1.set(a[k]).lerp(_c2.set(b[k]), t).clone();
  for (const k of ['si', 'hi', 'night']) o[k] = lerp(a[k], b[k], t);
  return o;
}

export async function createRide(canvas, { mobile, look, onLow, view }) {
  const photos = await loadPhotos();
  const renderer = new THREE.WebGLRenderer({ canvas, context: canvas.getContext('webgl2', { alpha: false, antialias: true, depth: true, stencil: false, powerPreference: 'high-performance' }) });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.08;   // nén chỗ quá sáng nhưng giữ màu tươi
  const gov = createGovernor({ min: .6, max: Math.min(devicePixelRatio || 1, mobile ? 1.6 : 2), onLow });
  renderer.setPixelRatio(gov.feed(16));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(mobile ? 70 : 62, 1, .05, 9000);
  const FOG_FAR = mobile ? 1900 : 2800;                                  // nhìn rất xa cho thấy đất trời bao la
  scene.fog = new THREE.Fog('#cfe4ef', 260, FOG_FAR);

  /* bầu trời: dải màu từ chân trời lên đỉnh theo giờ, mây lấy hình từ ảnh chụp rồi nhuộm nắng theo giờ,
     quầng mặt trời/mặt trăng, dải Ngân Hà ban đêm */
  const skyU = { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sunC: { value: new THREE.Color() }, sunD: { value: new THREE.Vector3() }, moon: { value: 0 },
    day: { value: photos['sky-day'] }, grey: { value: photos['sky-rain'] }, milky: { value: null }, night: { value: 0 }, cloud: { value: 0 }, mist: { value: 0 }, drift: { value: 0 }, lit: { value: new THREE.Color() } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(8000, 32, 16), new THREE.ShaderMaterial({
    uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position = p.xyww; }',
    fragmentShader: `uniform vec3 top, hor, sunC, sunD, lit; uniform float moon, night, cloud, mist, drift; uniform sampler2D day, grey, milky; varying vec3 vD;
      void main(){ vec3 D = normalize(vD); float y = clamp(D.y, 0., 1.); vec3 c = mix(hor, top, pow(y, .5));
        vec2 u = vec2(atan(D.z, D.x) / 6.2832 + drift, 1. - acos(clamp(D.y, -1., 1.)) / 1.669);      // ảnh chụp phủ từ đỉnh trời xuống quá chân trời một chút
        float d = max(dot(D, sunD), 0.), low = smoothstep(.0, .1, D.y);
        vec3 glow = sunC * (pow(d, mix(1400., 2400., moon)) * mix(6., 1.6, moon) + pow(d, 60.) * mix(.35, .1, moon) + pow(d, 7.) * mix(.16, .03, moon));
        if (night > .01) c += pow(texture2D(milky, vec2(u.x * 1., u.y)).rgb, vec3(1.35)) * night * 2.2 * (1. - cloud) * low;
        vec3 p = texture2D(day, u).rgb; float m = smoothstep(.36, .8, p.r / max(p.b, .001)) * low * (1. - mist), l = dot(p, vec3(.3, .6, .1));
        vec3 shade = mix(top, hor, .55) * .8 + lit * .12;
        vec3 cl = mix(shade, lit, smoothstep(.25, .85, l)) + sunC * pow(d, 6.) * .25;
        c = mix(c + glow, cl + glow * .25, m * (1. - night * .75) * (1. - cloud * .6));
        float g = dot(texture2D(grey, u).rgb, vec3(.33)); c = mix(c, c * clamp(g / .42, .45, 1.7), cloud * low * (1. - mist));      // trời nhiều mây: vân mây xám dày
        if (D.y < 0.) c = hor;
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  sky.renderOrder = -2; sky.frustumCulled = false; scene.add(sky);
  // ánh phản chiếu bầu trời lên kim loại, dựng lại khi đổi giờ
  const pmrem = new THREE.PMREMGenerator(renderer), envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(sky.geometry, sky.material));
  const envGround = new THREE.Mesh(new THREE.CircleGeometry(2500, 24).rotateX(-PI / 2).translate(0, -30, 0), new THREE.MeshBasicMaterial({ color: '#6f8a48' })); envScene.add(envGround);
  let envRT = null;
  function refreshEnv() { const rt = pmrem.fromScene(envScene, 0, .1, 5000); if (envRT) envRT.dispose(); envRT = rt; scene.environment = rt.texture; scene.environmentIntensity = .55; }

  const hemi = new THREE.HemisphereLight('#d8ecff', '#738f4a', 1); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#ffffff', 1.8); sun.castShadow = true;
  const S = mobile ? 40 : 55;
  Object.assign(sun.shadow.camera, { left: -S, right: S, top: S, bottom: -S, near: 10, far: 400 });
  sun.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .04;
  scene.add(sun, sun.target);

  const world = buildWorld(scene, { mobile, photos });
  const weather = createWeather(scene, { mobile });
  const life = createLife(scene, { mobile });
  const rider = makeRider(look, photos); scene.add(rider.root);
  // đèn pha trước xe, chỉ bật khi trời tối
  const lamp = new THREE.SpotLight('#ffe0a0', 0, 45, .55, .7, 1.1); lamp.position.set(0, .8, .92);
  lamp.target.position.set(0, 0, 12); rider.root.add(lamp, lamp.target);

  /* ---------- giờ trong ngày ---------- */
  let hour = null, shownHour = 12;                // null = theo đồng hồ thật
  const sunDir = new THREE.Vector3();
  function realHour() { const d = new Date(); return d.getHours() + d.getMinutes() / 60; }
  function applyTime(h) {
    shownHour = h;
    const k = skyAt(h), up = Math.sin((h - 6) / 12 * PI), day = up > -.05;
    // mặt trời mọc đông (x+), lặn tây; ban đêm dùng mặt trăng ở phía đối diện
    const a = (h - 6) / 12 * PI;
    if (day) sunDir.set(Math.cos(a), Math.max(.06, Math.sin(a)), .35).normalize();
    else { const m = (h + 6) / 12 * PI; sunDir.set(Math.cos(m), Math.max(.25, Math.abs(Math.sin(m))), -.3).normalize(); }
    skyU.sunC.value.copy(k.sun); skyU.sunD.value.copy(sunDir); skyU.moon.value = day ? 0 : 1;
    sun.color.copy(k.sun); hemi.color.copy(k.hs); hemi.groundColor.copy(k.hg);
    world.setNight(k.night); lamp.intensity = k.night * 60;
    envGround.material.color.copy(k.hg).multiplyScalar(.7);
    baseK = k; applyAtmos(true);
  }
  /* trộn màu trời theo thời tiết: mây làm trời xám và tắt nắng, sương kéo tầm nhìn lại gần */
  let baseK = null, milkyAsked = false; const WHITE = new THREE.Color('#ffffff'); const envAt = { cloud: -1, fog: -1 };
  const GREY = new THREE.Color('#9aa3ab'), MIST = new THREE.Color('#d5dcdf'), _top = new THREE.Color(), _hor = new THREE.Color(), _g = new THREE.Color();
  function applyAtmos(forceEnv) {
    const k = baseK, w = weather.cur, dim = 1 - k.night * .82;
    _g.copy(GREY).multiplyScalar(dim);
    _top.copy(k.top).lerp(_g, w.cloud * .8); _hor.copy(k.hor).lerp(_g, w.cloud * .55);
    _g.copy(MIST).multiplyScalar(dim * (1 - w.rain * .28)); _hor.lerp(_g, w.fog * .85); _top.lerp(_g, w.fog * .85);
    skyU.top.value.copy(_top); skyU.hor.value.copy(_hor);
    // trời mây, sương: màu sương lấy giữa chân trời và đỉnh trời để đồi xa chìm vào nền trời, không trắng bệch
    scene.fog.color.copy(_hor).lerp(_top, .14 + Math.max(w.cloud, w.fog) * .45); renderer.setClearColor(scene.fog.color);
    sun.intensity = k.si * (1 - w.cloud * .78) * (1 - w.fog * .4); hemi.intensity = k.hi * (1 - w.cloud * .12) * (1 + w.fog * .9);
    skyU.night.value = skyU.milky.value ? k.night : 0; skyU.cloud.value = w.cloud; skyU.mist.value = w.fog;
    if (k.night > 0 && !milkyAsked) { milkyAsked = true; loadSky('sky-night').then(t => { skyU.milky.value = t; applyAtmos(true); }); }
    _g.copy(k.sun).lerp(WHITE, .35).multiplyScalar(.12 + .98 * (1 - k.night)); skyU.lit.value.copy(_g);
    scene.fog.near = 260 * (1 - w.fog * .97) * (1 - w.rain * .5);
    scene.fog.far = FOG_FAR * (1 - k.night * .35) * (1 - w.fog * .965) * (1 - w.rain * .55);
    world.setHaze(_hor); world.setWeather(w.cloud, w.rain, w.fog);
    if (forceEnv || Math.abs(envAt.cloud - w.cloud) > .1 || Math.abs(envAt.fog - w.fog) > .1) { envAt.cloud = w.cloud; envAt.fog = w.fog; refreshEnv(); }
  }
  applyTime(realHour());
  let lastClock = 0;

  /* ---------- lái tự do trong lòng đường (hai bên có rào) ---------- */
  const startE = EDGES.find(e => e.theme === 'oai');
  const st = { v: 0, odo: 0, pedal: false, brake: false, cruise: false, steer: 0, steerS: 0, uturn: 0, yaw: 0, pos: new THREE.Vector3(), turn: 0, turnS: 0, grade: 0, hint: null, e: startE };
  const P = new THREE.Vector3(), T = new THREE.Vector3();
  const angDiff = (a, b) => (b - a + 3 * PI) % (2 * PI) - PI;
  // sân tròn cuối mỗi lối hoa: tâm và chỗ lối ra rời sân, để xe tự đi vòng theo mép sân rồi ra
  const YARDS = SPUR_ENDS.map(sp => {
    const out = EDGES.find(e => e.spur && !e.enter && e.a === sp.id), m = out.curve.getPointAt(Math.min(1, CLEAR_R / out.len));
    return { x: sp.x, z: sp.z, mouth: Math.atan2(m.x - sp.x, m.z - sp.z) };
  });
  const groundY = (x, z, e) => height(x, z) + .12 + (e ? e.i * .002 : 0);
  function place(e, s, dir) {
    const t = clamp(s / e.len, 0, 1); e.curve.getPointAt(t, P); e.curve.getTangentAt(t, T); if (dir < 0) T.negate();
    P.x -= T.z * e.w * .2; P.z += T.x * e.w * .2;            // đứng lệch về bên phải đường
    st.e = e; st.pos.set(P.x, groundY(P.x, P.z, e), P.z); st.yaw = Math.atan2(T.x, T.z); st.uturn = 0;
  }
  place(startE, 14, 1);
  /* lối rẽ sắp tới (trong 40 m phía trước): báo tên và bên trái/phải */
  function findHint() {
    if (st.e && st.e.spur) return null;                    // đang ở trong lối vòng thì không báo
    const fx = Math.sin(st.yaw), fz = Math.cos(st.yaw); let best = null;
    for (const e of EDGES) {
      if (!e.spur) continue;
      const [jx, jz] = NODE_POS[e.roadEnd], dx = jx - st.pos.x, dz = jz - st.pos.z, ahead = dx * fx + dz * fz, d = Math.hypot(dx, dz);
      if (d > 45 || ahead < -2 || (best && d > best.d)) continue;
      e.curve.getPointAt(e.enter ? .15 : .85, P);
      const sx = P.x - jx, sz = P.z - jz, side = sx * fz - sz * fx;       // > 0: bên trái
      best = { d, name: e.label, side: side > 0 ? 1 : -1 };
    }
    return best;
  }

  /* ---------- máy quay ---------- */
  const cam = { yaw: 0, pitch: .3, dist: 8.5, drag: false, idle: 0, look: new THREE.Vector3(), fp: view !== 'back', fpPitch: -.4, eye: null };   // fp: nhìn bằng mắt người đạp xe
  const ptrs = new Map(); let pinch = 0;
  setView(cam.fp);
  canvas.addEventListener('pointerdown', e => { ptrs.set(e.pointerId, [e.clientX, e.clientY]); cam.drag = true; cam.idle = 0; try { canvas.setPointerCapture(e.pointerId); } catch (_) {} });
  canvas.addEventListener('pointermove', e => {
    const p = ptrs.get(e.pointerId); if (!p) return;
    if (ptrs.size === 2) {
      const [a, b] = [...ptrs.values()], d0 = Math.hypot(a[0] - b[0], a[1] - b[1]);
      p[0] = e.clientX; p[1] = e.clientY;
      const [c, d] = [...ptrs.values()], d1 = Math.hypot(c[0] - d[0], c[1] - d[1]);
      if (pinch) cam.dist = clamp(cam.dist * d0 / Math.max(1, d1), 3.5, 60); pinch = 1; return;
    }
    cam.yaw -= (e.clientX - p[0]) * .006;
    if (cam.fp) { cam.yaw = clamp(cam.yaw, -2.4, 2.4); cam.fpPitch = clamp(cam.fpPitch - (e.clientY - p[1]) * .004, -1.1, .6); }
    else cam.pitch = clamp(cam.pitch + (e.clientY - p[1]) * .004, -.05, 1.35);
    p[0] = e.clientX; p[1] = e.clientY;
  });
  const up = e => { ptrs.delete(e.pointerId); pinch = 0; if (!ptrs.size) cam.drag = false; };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('lostpointercapture', up);
  canvas.addEventListener('wheel', e => { e.preventDefault(); cam.dist = clamp(cam.dist * Math.exp(e.deltaY * .001), 3.5, 60); }, { passive: false });

  function resize() {
    const w = innerWidth, h = innerHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize); resize();

  /* tia từ điểm nhìn ra máy quay cắt hộp chắn gần nhất ở khoảng cách nào */
  function wallHit(o, dx, dy, dz, maxD) {
    let best = maxD;
    for (const b of world.blockers) {
      const px = o.x - b.x, pz = o.z - b.z;
      if (Math.abs(px) > maxD + 25 || Math.abs(pz) > maxD + 25) continue;
      const c = Math.cos(b.ry), s = Math.sin(b.ry);
      const O = [px * c - pz * s, o.y, px * s + pz * c], D = [dx * c - dz * s, dy, dx * s + dz * c];
      const lo = [-b.hw, b.y0, -b.hd], hi = [b.hw, b.y1, b.hd];
      let t0 = 0, t1 = best, ok = true;
      for (let k = 0; k < 3 && ok; k++) {
        if (Math.abs(D[k]) < 1e-6) { if (O[k] < lo[k] || O[k] > hi[k]) ok = false; continue; }
        let a = (lo[k] - O[k]) / D[k], bb = (hi[k] - O[k]) / D[k]; if (a > bb) [a, bb] = [bb, a];
        t0 = Math.max(t0, a); t1 = Math.min(t1, bb); if (t0 > t1) ok = false;
      }
      if (ok && t0 > 0 && t0 < best) best = t0;
    }
    return best;
  }

  /* góc nhìn: bằng mắt (ẩn đầu và nón để khỏi che) hoặc từ sau lưng */
  function setView(fp) {
    cam.fp = !!fp; cam.yaw = 0; rider.setFirstPerson(cam.fp);
    camera.fov = cam.fp ? (mobile ? 82 : 68) : (mobile ? 62 : 55); camera.near = cam.fp ? .05 : .3; camera.updateProjectionMatrix();
  }

  /* ---------- vòng lặp ---------- */
  let last = performance.now(), t0 = last, frameAvg = 16;
  const tmpP = new THREE.Vector3();
  function frame(now) {
    // khung đầu có thể ra số âm (mốc rAF sớm hơn lúc dựng cảnh) nên kẹp về 0
    const dt = clamp((now - last) / 1000, 0, .05); frameAvg = lerp(frameAvg, now - last, .1); last = now;
    const t = (now - t0) / 1000;
    if (hour === null && now - lastClock > 30000) { lastClock = now; applyTime(realHour()); }

    // lực: đạp thì tăng tốc tới khoảng 24 km/h, thả thì trôi chậm lại, lên dốc chậm, xuống dốc nhanh
    const fx = Math.sin(st.yaw), fz = Math.cos(st.yaw);
    st.grade = clamp((height(st.pos.x + fx * 1.5, st.pos.z + fz * 1.5) - height(st.pos.x, st.pos.z)) / 1.5, -.3, .3);
    const pedaling = (st.pedal || st.cruise) && !st.brake;
    const vmax = st.cruise && !st.pedal ? 4.6 : 6.8;
    let a = pedaling ? 2.4 * Math.max(0, 1 - st.v / vmax) - (st.v > vmax ? .6 : 0) : -.18 - .012 * st.v * st.v;
    if (st.brake) a = -5;
    a -= 9.8 * st.grade * .55;
    st.v = clamp(st.v + a * dt, 0, 11);

    // lái: bấm trái/phải là bẻ lái ngay (chậm thì quẹo gắt được); quay đầu thì xoay nửa vòng thật nhanh
    const yaw0 = st.yaw;
    if (st.uturn) { const step = Math.sign(st.uturn) * Math.min(Math.abs(st.uturn), dt * 3.6); st.yaw += step; st.uturn -= step; st.v = Math.min(st.v, 2.2); if (Math.abs(st.uturn) < 1e-3) st.uturn = 0; }
    // tay lái vào dần chứ không giật: nhấp phím thì lách nhẹ, giữ phím thì quẹo hết cỡ
    st.steerS += (st.steer - st.steerS) * Math.min(1, dt * (st.steer ? 6 : 10));
    if (Math.abs(st.steerS) < .01) st.steerS = 0;
    if (!st.uturn && st.steerS) st.yaw += st.steerS * clamp(3.3 - st.v * .15, 2.2, 3.3) * dt;
    if (!st.uturn && !st.steer && st.v > .4) {               // không bẻ lái thì xe tự ôm theo đường
      // nhắm một điểm giữa lòng đường ở phía trước (như người lái nhìn trước vài mét), nên vào cua êm và không quẹt rào;
      // ở ngã ba có nhiều đường chồng nhau: bám đường có hướng gần với hướng xe nhất
      let dA = null;
      const yd = YARDS.find(y => Math.hypot(st.pos.x - y.x, st.pos.z - y.z) < CLEAR_R + .3);
      for (const r0 of roadsNear(st.pos.x, st.pos.z)) {
        if (r0.d > r0.e.w / 2 + .5) continue;
        const fwd = Math.sin(st.yaw) * r0.tx + Math.cos(st.yaw) * r0.tz >= 0 ? 1 : -1;
        if (yd && !(r0.e.spur && !r0.e.enter && fwd > 0)) continue;   // trong sân thì chỉ bám lối ra
        const ahead = 3 + st.v * .6, t = clamp((r0.s + fwd * ahead) / r0.e.len, 0, 1);
        r0.e.curve.getPointAt(t, P);
        let d = angDiff(st.yaw, Math.atan2(P.x - st.pos.x, P.z - st.pos.z));
        if (Math.hypot(P.x - st.pos.x, P.z - st.pos.z) < 1) d = angDiff(st.yaw, Math.atan2(r0.tx * fwd, r0.tz * fwd));
        if (dA === null || Math.abs(d) < Math.abs(dA)) dA = d;
      }
      if (yd && (dA === null || Math.abs(dA) > .9)) {          // trong sân cuối lối hoa: chạy vòng theo mép sân tới lối ra
        const rx = st.pos.x - yd.x, rz = st.pos.z - yd.z, th = Math.atan2(rx, rz);
        const go = angDiff(th, yd.mouth), turn = Math.abs(go) < .5 ? go : Math.sign(rx * Math.cos(st.yaw) - rz * Math.sin(st.yaw) || 1) * -.7;
        const R = Math.abs(go) < .5 ? CLEAR_R + 2 : 3.6, ta = th + turn;
        dA = angDiff(st.yaw, Math.atan2(yd.x + Math.sin(ta) * R - st.pos.x, yd.z + Math.cos(ta) * R - st.pos.z));
        st.yaw += dA * Math.min(1, dt * 3.5);
      } else if (dA !== null && Math.abs(dA) < .9) st.yaw += dA * Math.min(1, dt * 2.6) * (1 - Math.abs(st.steerS));
    }
    // tiến tới; chạm rào thì trượt dọc rào, mất bớt tốc độ
    const ds = st.v * dt; st.odo += ds;
    const nx = st.pos.x + Math.sin(st.yaw) * ds, nz = st.pos.z + Math.cos(st.yaw) * ds, k = keepInside(nx, nz);
    if (k.ok) { st.pos.x = nx; st.pos.z = nz; if (k.road) st.e = k.road.e; }
    else {
      st.pos.x = k.x; st.pos.z = k.z;
      if (ds > 1e-4) { const mx = k.x - (nx - Math.sin(st.yaw) * ds), mz = k.z - (nz - Math.cos(st.yaw) * ds), mv = Math.hypot(mx, mz);
        st.v *= 1 - (1 - clamp(mv / ds, 0, 1)) * Math.min(1, dt * 5);    // đâm thẳng vào rào thì chậm nhiều, sượt qua thì chậm ít
        if (mv > 1e-4 && !st.uturn) st.yaw += angDiff(st.yaw, Math.atan2(mx, mz)) * Math.min(1, dt * (st.steer ? 1.2 : 2.5)); }
      if (k.road) st.e = k.road.e;
    }
    st.pos.y += (groundY(st.pos.x, st.pos.z, st.e) - st.pos.y) * Math.min(1, dt * 20);
    st.turnS += (angDiff(yaw0, st.yaw) / Math.max(dt, 1e-3) - st.turnS) * Math.min(1, dt * 6);   // tốc độ quay đầu xe đã làm mượt
    if ((st.hintT = (st.hintT || 0) - dt) < 0) { st.hintT = .25; st.hint = findHint(); }
    rider.root.position.copy(st.pos); rider.root.rotation.set(0, st.yaw, 0);
    rider.bike.rotation.x = -Math.atan(st.grade);
    rider.update(dt, st.v, pedaling && st.v < vmax + .3, st.turnS, st.brake);

    if (!cam.drag) { cam.idle += dt; if (cam.idle > 2.5 && st.v > .8) cam.yaw *= 1 - Math.min(1, dt * .8); }
    if (cam.fp) {
      // nhìn bằng mắt người đạp xe: thấy ghi đông, giỏ, hai tay; kéo để ngoái nhìn quanh, nghiêng theo xe khi vào cua
      rider.root.updateMatrixWorld(true);
      rider.eye.getWorldPosition(tmpP);
      cam.eye = tmpP; camera.position.copy(tmpP);
      const fy = st.yaw + cam.yaw, fpp = cam.fpPitch - Math.atan(st.grade) * .6;
      cam.look.set(cam.eye.x + Math.sin(fy) * Math.cos(fpp), cam.eye.y + Math.sin(fpp), cam.eye.z + Math.cos(fy) * Math.cos(fpp));
      camera.up.set(0, 1, 0); camera.lookAt(cam.look);
      camera.rotateZ(-rider.bike.rotation.z * .7);
      // đường đất gồ ghề: rung nhẹ theo tốc độ; đi nhanh thì tầm nhìn rộng ra một chút
      const vib = Math.min(1, st.v / 6) * .0035;
      camera.position.y += (Math.sin(t * 37) + Math.sin(t * 23.7 + 1.3) * .6) * vib;
      camera.rotateX((Math.sin(t * 29.3) + Math.sin(t * 17.1 + 2)) * vib * .35);
      const fov = (mobile ? 82 : 68) + Math.min(1, st.v / 7) * 4;
      if (Math.abs(camera.fov - fov) > .05) { camera.fov += (fov - camera.fov) * Math.min(1, dt * 2); camera.updateProjectionMatrix(); }
    } else {
      // máy quay phía sau lưng, kéo để nhìn quanh; thả tay một lúc thì từ từ quay về sau lưng
      const cy = st.yaw + PI + cam.yaw, cp = cam.pitch;
      cam.look.set(st.pos.x, st.pos.y + 1.35, st.pos.z);
      const dx = Math.sin(cy) * Math.cos(cp), dyc = Math.sin(cp), dz = Math.cos(cy) * Math.cos(cp);
      // có vật chắn giữa người và máy quay thì kéo máy quay lại gần, hết chắn thì lùi ra từ từ
      const lim = Math.max(1.8, wallHit(cam.look, dx, dyc, dz, cam.dist) - .5);
      cam.eff = cam.eff === undefined ? lim : lim < cam.eff ? lim : cam.eff + (lim - cam.eff) * Math.min(1, dt * 2.5);
      camera.position.set(cam.look.x + dx * cam.eff, cam.look.y + dyc * cam.eff, cam.look.z + dz * cam.eff);
      const gy = height(camera.position.x, camera.position.z) + .7;
      if (camera.position.y < gy) camera.position.y = gy;
      camera.lookAt(cam.look);
    }
    sky.position.copy(camera.position); skyU.drift.value = t * .00035 * weather.cur.wind;      // mây trôi chậm

    sun.position.copy(st.pos).addScaledVector(sunDir, 200); sun.target.position.copy(st.pos);
    world.update(t, dt, camera, st.pos);
    weather.update(dt, t, camera, { hour: shownHour, night: baseK.night, sunDir }); applyAtmos(false);
    life.update(t, dt, st.pos, { night: baseK.night, rain: weather.cur.rain, wind: weather.cur.wind, winter: NATURE.uWinter.value });
    renderer.render(scene, camera);
    const pr = gov.feed(frameAvg); if (pr !== renderer.getPixelRatio()) renderer.setPixelRatio(pr);
    api.onFrame && api.onFrame(api);
    requestAnimationFrame(frame);
  }

  const api = {
    st, rider, camera,
    get speed() { return st.v; },
    get hour() { return shownHour; },
    get realTime() { return hour === null; },
    setPedal(b) { st.pedal = b; },
    setBrake(b) { st.brake = b; },
    setCruise(b) { st.cruise = b; },
    setSteer(d) { st.steer = d; },                          // 1: trái, -1: phải, 0: thả
    uturn() { if (!st.uturn) st.uturn = PI; },
    setHour(h) { hour = h; applyTime(h === null ? realHour() : h); },
    weather,
    setWeather(k) { weather.set(k); },
    bell() { life.bell(st.pos); },
    setSeason(s) { weather.setSeason(s); },
    setLook(l) { rider.setLook(l); },
    snapshot() { renderer.render(scene, camera); return new Promise(res => canvas.toBlob(res, 'image/jpeg', .92)); },
    /* phục vụ chụp ảnh og: đặt máy quay cố định */
    pose(o) { Object.assign(cam, o); if ('fp' in o) setView(o.fp); },
    get firstPerson() { return cam.fp; },
    setView,
    jump(edgeIdx, s, dir = 1) { place(EDGES[edgeIdx], s, dir); },
    get fps() { return 1000 / frameAvg; },
    get info() { return { ...renderer.info.render, geo: renderer.info.memory.geometries, pr: renderer.getPixelRatio() }; },
    onFrame: null,
  };
  requestAnimationFrame(frame);
  return api;
}

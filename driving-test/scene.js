/* Cảnh 3D: sân tập, gương và các góc nhìn. Mặt sân (x, y) của phần tính toán ứng với (x, −z) trong cảnh. */
import * as THREE from 'three';
import { createGovernor } from '../universe/quality.js';
import { CAR, clamp, wheelCenters } from './car.js';
import { buildCar, fit } from './carshape.js';
import { createSky, RAIN_LAYER } from './sky.js';
import { EXERCISES, DANGER, height } from './course.js';
import { SAMPLES, PATHS, samplePath, pathOf } from './samples.js';
import { buildYard, canvasTex, flat, ribbon } from './yard.js';

const PI = Math.PI;
/* đường mẫu trên mặt sân: vệt hai bánh sau, xanh là tiến, cam là lùi; khung xe đánh số ở chỗ dừng để đổi tay lái */
const mat = c => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
/* bài đi tới: vệt hai bánh sau */
function roadGuide(paths) {
  const polys = [];
  for (const p of paths) for (const s of [1, -1]) polys.push(...ribbon(p.filter((_, i) => i % 3 === 0 || i === p.length - 1).map((q, i, l) => { const a = l[Math.max(0, i - 1)], b = l[Math.min(l.length - 1, i + 1)], h = Math.atan2(b.y - a.y, b.x - a.x); return [q.x - Math.sin(h) * CAR.half * s, q.y + Math.cos(h) * CAR.half * s]; }), .07));
  const g = new THREE.Group(); g.add(new THREE.Mesh(flat(polys, .012), mat('#35b6ff'))); g.visible = false; return g;
}
function buildGuide(ex) {
  if (!SAMPLES[ex.id]) return roadGuide([pathOf(ex.id)]);
  const g = new THREE.Group(), path = samplePath(ex.id);
  for (const back of [false, true]) {
    const polys = [];
    for (let s = 0; s <= path.at(-1).seg; s++) { const p = path.filter(q => q.seg === s); if (p[0].back === back) for (const i of [2, 3]) polys.push(...ribbon(p.map(q => wheelCenters(q)[i]), .07)); }
    g.add(new THREE.Mesh(flat(polys, back ? .012 : .01), mat(back ? '#ff9a3c' : '#35b6ff')));
  }
  let n = 0;
  for (const p of path.filter(q => q.end && q.seg < path.at(-1).seg)) {
    const C = Math.cos(p.h), S = Math.sin(p.h), P = (x, y) => [p.x + C * x - S * y, p.y + S * x + C * y];
    const x = CAR.front - .3, w = .9; n++;
    g.add(new THREE.Mesh(flat(ribbon([P(x, -w), P(x + .3, -w), P(x + .3, w), P(x, w)], .06), .014), mat(p.park ? '#58d36a' : '#ffe14a')));
    const t = canvasTex(64, 64, c => { c.fillStyle = p.park ? '#2f9e44' : '#f2c200'; c.beginPath(); c.arc(32, 32, 30, 0, 7); c.fill(); c.fillStyle = p.park ? '#fff' : '#222'; c.font = '800 40px sans-serif'; c.textAlign = 'center'; c.fillText(n, 32, 46); });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(.55, .55).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false })), o = P(x + .7 + (n % 2) * .6, 0); m.position.set(o[0], .02, -o[1]); m.rotation.y = p.h - PI / 2; g.add(m);
  }
  g.visible = false; return g;
}

export const VIEWS = ['seat', 'chase', 'top'];
const CAR_MID = (CAR.front - CAR.rear) / 2;
export function createScene(canvas, { mobile, onLow, mirrorEls }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.05;
  const gov = createGovernor({ min: .7, max: Math.min(devicePixelRatio || 1, mobile ? 1.75 : 2), onLow }); let ratio = gov.feed(16); renderer.setPixelRatio(ratio);
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog('#dbe8ee', 90, 420);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(600, 24, 12), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { low: { value: new THREE.Vector3(.72, .82, .87) }, top: { value: new THREE.Vector3(.16, .38, .68) } }, vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 d;uniform vec3 low;uniform vec3 top;void main(){float y=clamp(normalize(d).y,0.,1.);gl_FragColor=vec4(mix(low,top,pow(y,.55)),1.);}' })); sky.renderOrder = -1; scene.add(sky);
  const hemi = new THREE.HemisphereLight('#dcebff', '#8a9468', 1.5); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff3dd', 2.4), S = 26; sun.castShadow = true; Object.assign(sun.shadow.camera, { left: -S, right: S, top: S, bottom: -S, near: 5, far: 120 }); sun.shadow.mapSize.setScalar(mobile ? 1024 : 2048); sun.shadow.bias = -.0005; sun.shadow.normalBias = .03; scene.add(sun, sun.target);
  const pm = new THREE.PMREMGenerator(renderer), es = new THREE.Scene(); es.add(sky.clone()); const eg = new THREE.Mesh(new THREE.CircleGeometry(400, 24).rotateX(-PI / 2).translate(0, -2, 0), new THREE.MeshBasicMaterial({ color: '#7d8276' })); es.add(eg); scene.environment = pm.fromScene(es, 0, .1, 1000).texture; scene.environmentIntensity = .5;
  const yard = buildYard(scene, mobile);
  const guides = {}, makeGuide = id => { if (!guides[id]) scene.add(guides[id] = id === 'all' ? roadGuide(Object.values(PATHS)) : buildGuide([...EXERCISES, DANGER].find(e => e.id === id))); };
  const car = buildCar(); scene.add(car.root);
  const air = createSky({ scene, sky, hemi, sun, car, road: yard.road, mobile });

  const cam = new THREE.PerspectiveCamera(62, 1, .05, 900);
  /* ba gương: vẽ cảnh nhìn ra sau vào ảnh rồi lật ngang */
  const hud = new THREE.Scene(), hudCam = new THREE.OrthographicCamera(0, 1, 1, 0, -1, 1);
  const mirrors = [['L', .93, 1.02, 1.95, .16, -.3, 40], ['R', -.93, 1.02, 1.95, -.16, -.3, 40], ['C', 0, 1.28, -1.05, 0, -.13, 26]].map(([k, x, y, z, yaw, pitch, fov]) => {
    const rt = new THREE.WebGLRenderTarget(mobile ? 256 : 384, mobile ? 192 : 288, { samples: mobile ? 2 : 4, type: THREE.HalfFloatType }), c = new THREE.PerspectiveCamera(fov, 4 / 3, .05, 900); c.layers.enable(1);
    rt.texture.wrapS = THREE.RepeatWrapping; rt.texture.repeat.x = -1; rt.texture.offset.x = 1;
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: rt.texture, depthTest: false })); hud.add(quad);
    return { k, rt, c, quad, el: mirrorEls[k], p: fit(x, y, z), d: new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)) };
  });
  /* khung nhìn từ trên xuống: đầu xe luôn hướng lên. Máy quay đặt ngay trên nóc xe nên tán cây không che */
  { const rt = new THREE.WebGLRenderTarget(mobile ? 256 : 384, mobile ? 256 : 384, { samples: mobile ? 2 : 4, type: THREE.HalfFloatType }), c = new THREE.OrthographicCamera(-4.6, 4.6, 4.6, -4.6, .05, 12); c.layers.enable(1);
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: rt.texture, depthTest: false })); hud.add(quad);
    mirrors.push({ k: 'M', rt, c, quad, el: mirrorEls.M, top: true }); }
  let W = 1, H = 1, view = 'seat', tick = 0, shade = 0;
  const look = { yaw: 0, pitch: 0, toYaw: 0, orbit: .0, tilt: .42, dist: 8, top: 24 };
  function resize() {
    W = canvas.clientWidth || innerWidth; H = canvas.clientHeight || innerHeight; renderer.setSize(W, H, false); cam.aspect = W / H;
    hudCam.right = W; hudCam.top = H; hudCam.updateProjectionMatrix();
    for (const m of mirrors) {
      const r = m.el.getBoundingClientRect(); m.on = view === 'seat' && r.width > 4; m.quad.visible = m.on; if (!m.on) continue;
      m.quad.scale.set(r.width, r.height, 1); m.quad.position.set(r.left + r.width / 2, H - r.top - r.height / 2, 0); if (!m.top) { m.c.aspect = r.width / r.height; m.c.updateProjectionMatrix(); }
    }
  }
  /* đổi trời thì máy phải dịch lại cách vẽ mọi vật liệu: dịch ngầm, trong lúc đó giữ nguyên hình cũ để trang không đứng */
  let busy = 0;
  async function setSky(o) {
    air.set(o); const me = ++turnNo; busy = me; cam.layers.enableAll();
    const jobs = [null, mirrors[0].rt].map(rt => { renderer.setRenderTarget(rt); return renderer.compileAsync(scene, cam); }); renderer.setRenderTarget(null);
    try { await Promise.race([Promise.all(jobs), new Promise(r => setTimeout(r, 6000))]); } catch (e) {}
    if (busy === me) { busy = 0; tick = 0; }
  }
  let turnNo = 0;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), N = new THREE.Vector3(0, 0, -1);
  function render(c, dt, lampA, lampB) {
    if (busy) return;
    yard.setLamp(lampA, lampB);
    car.sync(c, dt); air.frame(c, dt); car.root.updateMatrixWorld();
    const M = car.root.matrixWorld;
    sun.target.position.copy(car.root.position); sun.position.copy(car.root.position).add(a.set(18, 38, 16));
    look.yaw += (look.toYaw - look.yaw) * Math.min(1, dt * 9);
    cam.layers.set(0); cam.layers.enable(RAIN_LAYER); cam.up.copy(Y);
    if (view === 'seat') {
      cam.layers.enable(2); cam.fov = W < H ? 74 : 60;
      a.copy(car.eye); a.x += clamp(look.yaw, -1.2, 1.2) * .08; cam.position.copy(a).applyMatrix4(M);
      const p = look.pitch - .1; b.set(Math.sin(look.yaw) * Math.cos(p), Math.sin(p), Math.cos(look.yaw) * Math.cos(p)).add(a).applyMatrix4(M); cam.lookAt(b);
    } else if (view === 'chase') {
      cam.layers.enable(1); cam.fov = W < H ? 62 : 48; const o = look.orbit + PI, d = look.dist * (W < H ? 1.35 : 1);
      a.set(Math.sin(o) * Math.cos(look.tilt) * d, Math.sin(look.tilt) * d, Math.cos(o) * Math.cos(look.tilt) * d + 1.2).applyMatrix4(M); a.y = Math.max(a.y, .4); cam.position.copy(a); cam.lookAt(b.set(0, .7, 1.2).applyMatrix4(M));
    } else {
      cam.layers.enable(1); cam.fov = 40; b.set(0, 0, 1.2).applyMatrix4(M); const d = look.top * Math.max(1, .9 * H / W); cam.position.set(b.x, d + b.y, b.z); cam.up.copy(N); cam.lookAt(b.x, 0, b.z);
    }
    cam.updateProjectionMatrix();
    renderer.shadowMap.needsUpdate = !mobile || !(shade++ % 3);              // điện thoại: ba khung hình mới tính lại bóng một lần
    renderer.autoClear = true;
    if (view === 'seat') {
      const live = mirrors.filter(m => m.on && !m.top), map = mirrors.find(m => m.on && m.top), fresh = !tick; tick++;
      if (map && (tick % 2 || fresh)) {                                          // khung nhìn từ trên và các gương thay phiên nhau
        a.set(0, 2.3, CAR_MID).applyMatrix4(M); map.c.position.copy(a); map.c.up.set(0, 0, 1).transformDirection(M); map.c.lookAt(b.set(0, 0, CAR_MID).applyMatrix4(M));
        renderer.setRenderTarget(map.rt); renderer.render(scene, map.c);
      }
      const turn = map ? tick >> 1 : tick;
      live.forEach((m, i) => {
        if (!fresh && (live.length > 1 && (turn + i) % live.length || map && tick % 2)) return;       // mỗi khung hình chỉ vẽ một gương cho nhẹ máy
        m.c.position.copy(m.p).applyMatrix4(M); m.c.lookAt(b.copy(m.p).add(m.d).applyMatrix4(M)); renderer.setRenderTarget(m.rt); renderer.render(scene, m.c);
      });
      renderer.setRenderTarget(null);
    }
    renderer.render(scene, cam);
    if (view === 'seat') { renderer.autoClear = false; renderer.render(hud, hudCam); }
    const r = gov.feed(dt * 1000); if (r !== ratio) { ratio = r; renderer.setPixelRatio(r); renderer.setSize(W, H, false); }
  }
  resize();
  return {
    render, resize, look, renderer, sky: setSky, get busy() { return !!busy; },
    get view() { return view; }, setView(v) { view = v; tick = 0; look.toYaw = look.yaw = 0; look.pitch = 0; look.orbit = 0; resize(); },
    drag(dx, dy) { if (view === 'seat') { look.toYaw = clamp(look.toYaw + dx * .005, -2.75, 2.75); look.yaw = look.toYaw; look.pitch = clamp(look.pitch + dy * .004, -.75, .5); } else if (view === 'chase') { look.orbit -= dx * .006; look.tilt = clamp(look.tilt + dy * .004, .08, 1.4); } },
    zoom(k) { look.dist = clamp(look.dist * k, 4, 22); look.top = clamp(look.top * k, 9, 70); },
    guide(id) { if (id) makeGuide(id); for (const k in guides) guides[k].visible = k === id; },
  };
}

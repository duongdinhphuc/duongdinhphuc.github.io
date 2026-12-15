/* Hiệu ứng 3D của thiệp cưới (three.js): lớp phủ trong suốt trên cả trang, mỗi mẫu một bộ hạt riêng.
   mau.html nạp file này sau khi trang đã hiện; nếu máy không có WebGL thì start() trả về null và trang dùng lại bản 2D.
   Toạ độ: camera nhìn vào gốc từ z = 10; mặt phẳng z = 0 trùng mặt thiệp, hạt có z lớn hơn bay ra phía trước thiệp. */
import * as THREE from 'three';

const R = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.random() * a.length | 0];
const CZ = 10, FOV = 50, TAN = Math.tan(FOV * Math.PI / 360);

/* ---------- hình khối ---------- */
function heartGeo() {
  const s = new THREE.Shape();
  s.moveTo(0, -.55); s.bezierCurveTo(-.9, .05, -.5, .78, 0, .32); s.bezierCurveTo(.5, .78, .9, .05, 0, -.55);
  const g = new THREE.ExtrudeGeometry(s, { depth: .16, bevelEnabled: true, bevelThickness: .1, bevelSize: .08, bevelSegments: 3, curveSegments: 10 });
  g.center(); return g;
}
/* cánh hoa: hình giọt nước, uốn cong lòng chảo để lật trong gió có bóng sáng */
function petalGeo() {
  const s = new THREE.Shape();
  s.moveTo(0, -.5); s.quadraticCurveTo(.48, -.1, .16, .42); s.quadraticCurveTo(0, .52, -.16, .42); s.quadraticCurveTo(-.48, -.1, 0, -.5);
  const g = new THREE.ShapeGeometry(s, 8), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, .55 * x * x + .12 * (y + .5) * (y + .5)); }
  g.computeVertexNormals(); return g;
}

/* ---------- vỏ bọc chung cho một nhóm hạt dạng khối (InstancedMesh) ---------- */
class Pool {
  constructor(scene, geo, mat, cap) {
    this.m = new THREE.InstancedMesh(geo, mat, cap); this.m.frustumCulled = false; this.m.count = 0;
    this.m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.m.setColorAt(0, new THREE.Color()); this.cap = cap; this.a = [];
    scene.add(this.m);
  }
  add(o) { if (this.a.length >= this.cap) this.a.shift(); this.a.push(o); return o; }
  draw(D, C) {
    const a = this.a, m = this.m; m.count = a.length;
    for (let i = 0; i < a.length; i++) {
      const o = a[i], k = o.life !== undefined ? Math.min(1, o.life * 3) : 1;
      D.position.copy(o.p); D.rotation.set(o.rx, o.ry, o.rz); D.scale.setScalar(o.s * k); D.updateMatrix();
      m.setMatrixAt(i, D.matrix); m.setColorAt(i, C.set(o.c));
    }
    m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }
}

/* ---------- hạt sáng (tia lửa, sao, bụi sáng): Points có cỡ, màu, độ mờ riêng ---------- */
const PV = `attribute float sz;attribute float al;attribute vec3 col;attribute float ph;uniform float uS;uniform float uT;uniform float uTw;varying vec3 vC;varying float vA;
void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=max(1.,sz*uS/-mv.z);gl_Position=projectionMatrix*mv;vC=col;vA=al*(1.-uTw+uTw*(.55+.45*sin(uT*2.3+ph)));}`;
const PF = `uniform float uSoft;uniform float uP;varying vec3 vC;varying float vA;void main(){float d=length(gl_PointCoord-.5);float a=1.-smoothstep(uSoft,.5,d);if(a<.01)discard;gl_FragColor=vec4(vC,pow(a,uP)*vA);}`;
class Dots {
  constructor(scene, cap, o) {
    this.cap = cap; this.a = [];
    const g = new THREE.BufferGeometry(); this.g = g;
    for (const [k, n] of [['position', 3], ['col', 3], ['sz', 1], ['al', 1], ['ph', 1]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(cap * n), n).setUsage(THREE.DynamicDrawUsage));
    this.u = { uS: { value: 1 }, uT: { value: 0 }, uTw: { value: o.tw || 0 }, uSoft: { value: o.soft ?? .05 }, uP: { value: o.pow || 1 } };
    const mat = new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: PV, fragmentShader: PF, transparent: true, depthWrite: false });
    this.pts = new THREE.Points(g, mat); this.pts.frustumCulled = false; scene.add(this.pts);
  }
  add(o) { if (this.a.length >= this.cap) this.a.shift(); o.ph = o.ph ?? R(0, 6.3); this.a.push(o); return o; }
  draw(C) {
    const A = this.g.attributes, a = this.a;
    for (let i = 0; i < a.length; i++) {
      const o = a[i]; A.position.setXYZ(i, o.p.x, o.p.y, o.p.z); C.setStyle(o.c, THREE.LinearSRGBColorSpace); A.col.setXYZ(i, C.r, C.g, C.b);   // shader tự viết: giữ nguyên mã màu sRGB
      A.sz.setX(i, o.s); A.al.setX(i, (o.al ?? 1) * (o.life !== undefined ? Math.min(1, o.life * 2) : 1)); A.ph.setX(i, o.ph);
    }
    for (const k in A) A[k].needsUpdate = true; this.g.setDrawRange(0, a.length);
  }
}

/* bong bóng: viền sáng ngũ sắc theo góc nhìn (fresnel), giữa trong suốt */
const BV = `varying vec3 vN;varying vec3 vV;void main(){vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);vN=normalize(mat3(modelMatrix*instanceMatrix)*normal);vV=normalize(cameraPosition-w.xyz);gl_Position=projectionMatrix*viewMatrix*w;}`;
const BF = `varying vec3 vN;varying vec3 vV;void main(){float c=abs(dot(normalize(vN),vV));float f=pow(1.-c,2.2);vec3 ir=.55+.45*cos(6.283*(f*1.3+vec3(0.,.33,.67)));
float h=pow(max(dot(normalize(vN),normalize(vec3(-.45,.6,.65))),0.),60.);gl_FragColor=vec4(mix(vec3(1.),ir,.65)+h,min(1.,f*.9+.05+h));}`;

/* ---------- bộ hiệu ứng theo kiểu nền của mẫu ---------- */
export function start({ canvas, kind, id, cols, fw, dark }) {
  let ren;
  try { ren = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' }); } catch (e) { return null; }
  if (!ren.getContext()) return null;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(FOV, 1, .1, 80), world = new THREE.Group();
  cam.position.z = CZ; scene.add(world);
  scene.add(new THREE.HemisphereLight(0xfff8f2, 0xe2cdd4, 2.1));         // mặt dưới cũng sáng hồng nhạt: cánh hoa lật ngửa không bị sẫm
  const sun = new THREE.DirectionalLight(0xfff1d6, 1.6); sun.position.set(3, 5, 7); scene.add(sun);
  const glint = new THREE.PointLight(0xffffff, 40, 18); scene.add(glint);         // đốm sáng chạy vòng: giấy vàng loé lên khi lật
  const D = new THREE.Object3D(), C = new THREE.Color();
  const phong = o => new THREE.MeshPhongMaterial({ side: THREE.DoubleSide, ...o });

  /* các nhóm hạt; nhóm nào mẫu không dùng thì không tạo */
  const heart = new Pool(world, heartGeo(), phong({ shininess: 90, specular: 0x664444 }), 140);
  const spark = new Dots(world, 900, { soft: .1 });
  let flake = null, glow = null, bub = null;
  if (kind === 'petal') flake = new Pool(world, petalGeo(), phong({ shininess: 14, specular: 0x332222, emissive: 0x4a2c32, transparent: true, opacity: .93 }), 260);
  if (kind === 'foil') flake = new Pool(world, new THREE.PlaneGeometry(1, .62), phong({ shininess: 140, specular: 0xfff0b0, emissive: 0x5a3a08 }), 300);
  if (kind === 'none') flake = new Pool(world, new THREE.PlaneGeometry(1, .7), new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, emissive: 0x2a2622 }), 120);
  if (kind === 'bubble') bub = new Pool(world, new THREE.SphereGeometry(.5, 28, 18), new THREE.ShaderMaterial({ vertexShader: BV, fragmentShader: BF, transparent: true, depthWrite: false }), 160);
  if (kind === 'star' || kind === 'dust') glow = new Dots(world, 700, { tw: kind === 'star' ? .8 : .35, soft: kind === 'dust' ? .18 : .08, pow: kind === 'dust' ? 2 : 1.4 });

  /* khung nhìn: nửa chiều cao/ngang thấy được ở độ sâu z */
  let W = 1, H = 1, A = 1, small = false;
  const hh = z => TAN * (CZ - z), hw = z => hh(z) * A;
  /* trên điện thoại, thanh địa chỉ co giãn khi cuộn làm chiều cao đổi liên tục; dựng lại khung vẽ mỗi lần như thế
     làm cuộn bị giật. Chỉ dựng lại khi đổi chiều ngang hoặc chiều cao đổi hẳn (xoay máy), còn lại để khung vẽ tự giãn */
  function size(e) {
    if (e && innerWidth === W && Math.abs(innerHeight - H) < 200) return;
    W = innerWidth; H = innerHeight; A = W / H; small = W < 700;
    ren.setPixelRatio(Math.min(devicePixelRatio || 1, small ? 1.5 : 2)); ren.setSize(W, H, false);
    cam.aspect = A; cam.updateProjectionMatrix();
    const s = ren.getPixelRatio() * H / (2 * TAN); spark.u.uS.value = s; if (glow) glow.u.uS.value = s;
  }
  size(); addEventListener('resize', size);
  /* điểm trên màn hình → vị trí 3D ở độ sâu z (để tim bay ra đúng chỗ vừa chạm) */
  const ray = new THREE.Vector3();
  function at(x, y, z = 1.5) {
    ray.set(x / W * 2 - 1, 1 - y / H * 2, .5).unproject(cam).sub(cam.position).normalize();
    const k = (z - cam.position.z) / ray.z; return cam.position.clone().addScaledVector(ray, k).sub(world.position);
  }
  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  /* ---------- hạt nền ---------- */
  const area = Math.max(.55, Math.min(1, innerWidth * innerHeight / (1280 * 800)));
  const N = Math.round(({ foil: 34, petal: 30, star: 420, bubble: 18, dust: 70, none: 10 }[kind] || 0) * area);
  const amb = [];
  function ambOne(o = {}) {
    const z = kind === 'star' ? R(-28, 2) : R(-6, 4.5), y = o.y ?? R(-hh(z), hh(z)), x = R(-hw(z), hw(z)) * 1.05;
    const base = { p: V(x, y - world.position.y, z), rx: R(0, 6), ry: R(0, 6), rz: R(0, 6), c: pick(cols), amb: 1 };
    if (kind === 'petal') return flake.add({ ...base, s: R(.22, .4), v: V(R(-.15, .15), R(-.55, -.3), R(-.05, .05)), w: V(R(-1, 1), R(-1.4, 1.4), R(-.8, .8)), fl: R(0, 6) });
    if (kind === 'foil') return flake.add({ ...base, s: R(.14, .26), v: V(R(-.1, .1), R(-.7, -.35), 0), w: V(R(-3, 3), R(-4, 4), R(-1, 1)), fl: R(0, 6) });
    if (kind === 'none') return flake.add({ ...base, s: R(.16, .26), c: pick(['#fffdf8', '#efe3cc', '#c98e92']), v: V(R(-.08, .08), R(-.3, -.18), 0), w: V(R(-1, 1), R(-1.2, 1.2), R(-.6, .6)), fl: R(0, 6) });
    if (kind === 'bubble') return bub.add({ ...base, s: R(.18, .5), v: V(R(-.1, .1), R(.35, .7), 0), w: V(0, 0, 0), fl: R(0, 6) });
    if (kind === 'star') return glow.add({ ...base, s: R(.09, .26), al: R(.6, 1), v: V(0, 0, 0) });
    if (kind === 'dust') { const near = z > 2.2; return glow.add({ ...base, s: near ? R(.35, .7) : R(.06, .18), al: near ? R(.12, .25) : R(.45, .9), v: V(R(-.06, .06), R(.06, .2), 0) }); }
  }
  for (let i = 0; i < N; i++) amb.push(ambOne());

  /* ---------- hiệu ứng theo yêu cầu ---------- */
  const HEARTC = ['#e0526f', '#f29bab', '#d9354f', '#ff8fa8'];
  function hearts(x, y, n) {
    const o = at(x, y, R(1, 2.2));
    for (let i = 0; i < n; i++) heart.add({ p: o.clone(), v: V(R(-1.6, 1.6), R(1.2, 3.6), R(.5, 2.6)), rx: R(-.4, .4), ry: R(-1, 1), rz: R(-.4, .4), w: V(R(-1, 1), R(-3, 3), R(-1, 1)), s: R(.16, .3), c: pick(HEARTC), life: 1, dec: R(.35, .5), g: -2.6, dr: .985 });
  }
  /* hạt của mẫu bung ra từ một điểm, bay cả về phía người xem */
  function pop(o, n, sp = 1) {
    for (let i = 0; i < n; i++) {
      const d = V(R(-1, 1), R(-.6, 1.2), R(-.3, 1.4)).normalize().multiplyScalar(R(2.5, 7.5) * sp), p = o.clone();
      const q = { p, v: d, rx: R(0, 6), ry: R(0, 6), rz: R(0, 6), w: V(R(-5, 5), R(-5, 5), R(-3, 3)), c: pick(cols), life: 1, dec: R(.22, .36), g: -3, dr: .975, fl: R(0, 6) };
      if (flake) flake.add({ ...q, s: kind === 'petal' ? R(.25, .42) : R(.16, .3) });
      else if (bub) bub.add({ ...q, s: R(.15, .38), g: 1.2, dr: .96 });
      else spark.add({ ...q, s: R(.1, .22), c: pick(cols.concat(fw)), g: -1.2, dr: .96, dec: R(.4, .7) });
      if (i % 3 === 0) spark.add({ p: p.clone(), v: d.clone().multiplyScalar(.8), c: pick(fw), s: R(.06, .12), life: 1, dec: R(.6, 1), g: -.8, dr: .95 });
    }
  }
  function spray(r) { if (kind === 'none') return hearts(r.left + r.width / 2, r.top + r.height * .6, 5); pop(at(r.left + r.width / 2, r.top + r.height * .3, 1), 10, .45); }
  /* màn mở thiệp: mỗi kiểu nền một cách */
  let warp = 0, swirl = 0;
  function open() {
    const c = at(W / 2, H * .42, .5);
    if (kind === 'star') { warp = 1; pop(c, 60, 1.1); return; }
    if (kind === 'petal') { swirl = 1; pop(c, 70, .9); return; }
    if (kind === 'bubble') { for (let i = 0; i < 40; i++) bub.add({ p: V(R(-hw(1), hw(1)), -hh(1) - R(0, 2), R(-2, 3)), v: V(R(-.4, .4), R(3, 6), 0), rx: 0, ry: 0, rz: 0, w: V(0, 0, 0), s: R(.2, .55), c: '#fff', life: 1, dec: R(.18, .26), g: 0, dr: 1, fl: R(0, 6) }); pop(c, 20, .8); return; }
    pop(c, kind === 'none' ? 46 : 90, 1);
  }
  /* màn kết: pháo hoa 3D nổ ở nhiều độ sâu */
  let fin = false;
  function finale() {
    if (fin) return; fin = true;
    for (let k = 0; k < 7; k++) setTimeout(() => {
      const o = at(R(W * .15, W * .85), R(H * .15, H * .5), R(-3, 1.5)), c1 = fw[k % fw.length], c2 = fw[(k + 1) % fw.length];
      for (let i = 0; i < 70; i++) { const d = V(R(-1, 1), R(-1, 1), R(-1, 1)).normalize().multiplyScalar(R(3.2, 4.2)); spark.add({ p: o.clone(), v: d, c: i % 2 ? c1 : c2, s: R(.09, .16), life: 1, dec: R(.45, .6), g: -.9, dr: .955, tr: 1 }); }
      hearts(R(W * .2, W * .8), R(H * .3, H * .6), 5);
    }, k * 420);
  }
  /* vệt sáng theo con trỏ */
  let lx = 0, ly = 0;
  function trail(x, y) { if (Math.hypot(x - lx, y - ly) < 22) return; lx = x; ly = y; const p = at(x, y, 2.5); spark.add({ p, v: V(R(-.4, .4), R(-.3, .4), R(-.2, .2)), c: pick(fw), s: R(.04, .08), life: 1, dec: 1.3, g: -.3, dr: .97 }); }
  /* sao băng thỉnh thoảng vụt qua (mẫu đêm sao) */
  let shoot = 3;
  function shooting() { const z = R(-14, -4), y = R(.2, .9) * hh(z), x = R(-.9, .2) * hw(z); spark.add({ p: V(x, y - world.position.y, z), v: V(R(9, 14), R(-4, -6), 0), c: '#fff8e0', s: .14, life: 1, dec: .9, g: 0, dr: 1, tr: 2 }); }

  /* ---------- nghiêng theo chuột / con quay điện thoại, trôi theo cuộn trang ---------- */
  let tx = 0, ty = 0, cx = 0, cy = 0;
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { tx = e.clientX / W - .5; ty = e.clientY / H - .5; } }, { passive: true });
  addEventListener('deviceorientation', e => { if (e.gamma == null) return; tx = Math.max(-1, Math.min(1, e.gamma / 35)) * .5; ty = Math.max(-1, Math.min(1, (e.beta - 45) / 35)) * .5; }, { passive: true });

  /* ---------- vòng lặp ---------- */
  let last = performance.now(), t = 0;
  const step = (o, dt) => {
    o.v.multiplyScalar(Math.pow(o.dr ?? 1, dt * 60)); if (o.g) o.v.y += o.g * dt;
    o.p.addScaledVector(o.v, dt); if (o.w) { o.rx += o.w.x * dt; o.ry += o.w.y * dt; o.rz += o.w.z * dt; }
    if (o.life !== undefined) o.life -= o.dec * dt;
  };
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, .05); last = now; t += dt;
    cx += (tx - cx) * .05; cy += (ty - cy) * .05;
    cam.position.set(cx * 2.2, -cy * 1.6, CZ); cam.lookAt(0, 0, 0);
    world.position.y = scrollY / H * hh(0) * 2 * .35;                            // cuộn trang: hạt trôi chậm hơn nội dung, có chiều sâu
    glint.position.set(Math.cos(t * .7) * 5, Math.sin(t * .9) * 3, 4);
    warp = Math.max(0, warp - dt * .55); swirl = Math.max(0, swirl - dt * .4);

    for (const o of amb) {
      const fl = o.fl !== undefined ? (o.fl += dt * 1.6) : 0;
      if (kind === 'petal' || kind === 'none') { o.p.x += (o.v.x + Math.sin(fl) * .25) * dt; o.p.y += o.v.y * dt; o.rx += o.w.x * dt * (1 + Math.sin(fl)); o.ry += o.w.y * dt; o.rz += o.w.z * dt; }
      else if (kind === 'foil') { o.p.x += (o.v.x + Math.sin(fl) * .18) * dt; o.p.y += o.v.y * dt; o.rx += o.w.x * dt; o.ry += o.w.y * dt; o.rz += o.w.z * dt; }
      else if (kind === 'bubble') { o.p.x += (o.v.x + Math.sin(fl) * .2) * dt; o.p.y += o.v.y * dt; }
      else if (kind === 'dust') { o.p.x += (o.v.x + Math.sin(t * .3 + o.ph) * .05) * dt; o.p.y += o.v.y * dt; }
      if (swirl) { const a = Math.atan2(o.p.y + world.position.y, o.p.x); o.p.x -= Math.sin(a) * swirl * 3 * dt; o.p.y += Math.cos(a) * swirl * 3 * dt; o.p.z += swirl * 2 * dt; }
      if (warp) { o.p.z += warp * warp * 38 * dt; if (o.p.z > CZ - 1.5) o.p.z -= 30; }
      /* ra khỏi khung nhìn thì quay lại từ phía bên kia */
      const z = o.p.z, Y = o.p.y + world.position.y, h = hh(z) + .6, w = hw(z) + .6;
      if (Y < -h) o.p.y += 2 * h; else if (Y > h) o.p.y -= 2 * h;
      if (o.p.x < -w) o.p.x += 2 * w; else if (o.p.x > w) o.p.x -= 2 * w;
      if (kind !== 'star' && z > 5) o.p.z = R(-6, 4);
    }
    /* hạt bay một lần: bung ra, rơi, mờ dần rồi biến mất */
    for (const P of [heart, flake, bub, spark, glow]) {
      if (!P) continue;
      P.a = P.a.filter(o => {
        if (o.amb) return true;
        step(o, dt);
        if (o.tr && Math.random() < (o.tr === 2 ? 1 : .15)) spark.add({ p: o.p.clone(), v: V(0, 0, 0), c: o.c, s: o.s * .7, life: o.life * .6, dec: o.tr === 2 ? 1.6 : 1.2, g: -.4, dr: .9 });
        return o.life === undefined ? true : o.life > 0;
      });
    }
    if (kind === 'star' && (shoot -= dt) < 0) { shoot = R(3.5, 8); shooting(); }
    heart.draw(D, C); if (flake) flake.draw(D, C); if (bub) bub.draw(D, C);
    spark.u.uT.value = t; spark.draw(C); if (glow) { glow.u.uT.value = t; glow.draw(C); }
    ren.render(scene, cam);
  }
  requestAnimationFrame(frame);
  return { hearts, spray, open, finale, trail };
}

/* ======================= Mẫu "Hồng nhung": màn mở thiệp dựng bằng three.js =======================
   Phong bì lơ lửng, nghiêng theo chuột/điện thoại. Chạm: dấu sáp bật ra, nắp lật lên, thiệp trượt ra rồi bay tới
   đúng chỗ của bìa thiệp thật (DOM) để mau.html chuyển sang bìa thật không bị giật. */
const ease = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2, clamp = x => Math.max(0, Math.min(1, x));
const seg = (t, a, b) => ease(clamp((t - a) / (b - a)));
function canvasTex(w, h, paint) { const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
/* chữ tự thu nhỏ cho vừa bề ngang */
function fitText(g, s, x, y, size, font, w) { let z = size; g.font = `${z}px ${font}`; while (z > 10 && g.measureText(s).width > w) { z -= 2; g.font = `${z}px ${font}`; } g.fillText(s, x, y); }
const initials = s => ([...String(s).trim().split(/\s+/).pop()][0] || '').toUpperCase();

/* mặt trước tấm thiệp, vẽ giống bìa SVG của mẫu (dùng chung phông chữ đã tải trên trang) */
function cardFace(d, F) {
  return canvasTex(600, 840, (g, W, H) => {
    const bg = g.createRadialGradient(W / 2, H * .34, 40, W / 2, H * .4, H * .8); bg.addColorStop(0, '#fffbf6'); bg.addColorStop(1, '#f3e2d6'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
    const gold = g.createLinearGradient(0, 0, W, H); gold.addColorStop(0, '#ecd08f'); gold.addColorStop(.5, '#b8862e'); gold.addColorStop(1, '#f1dba4');
    g.strokeStyle = gold; g.lineWidth = 3.2; g.strokeRect(28, 28, W - 56, H - 56); g.lineWidth = 1.4; g.strokeRect(44, 44, W - 88, H - 88);
    g.lineWidth = 3; g.beginPath(); g.arc(W / 2, 192, 70, 0, 7); g.stroke(); g.lineWidth = 1.2; g.beginPath(); g.arc(W / 2, 192, 58, 0, 7); g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.fillStyle = '#a8475f'; fitText(g, initials(d.a) + '&' + initials(d.b), W / 2, 212, 52, F.vibes, 100);
    g.fillStyle = '#8d6a6f'; g.font = `600 21px ${F.viet}`; g.letterSpacing = '6px'; g.fillText('TRÂN TRỌNG KÍNH MỜI', W / 2, 332); g.letterSpacing = '0px';
    g.fillStyle = '#8f3550'; fitText(g, d.a, W / 2, 448, 88, F.vibes, 470); g.fillStyle = '#c9a24d'; g.font = `44px ${F.vibes}`; g.fillText('&', W / 2, 508); g.fillStyle = '#8f3550'; fitText(g, d.b, W / 2, 592, 88, F.vibes, 470);
    g.strokeStyle = gold; g.lineWidth = 2; g.beginPath(); g.moveTo(208, 644); g.lineTo(276, 644); g.moveTo(324, 644); g.lineTo(392, 644); g.stroke();
    g.fillStyle = gold; g.beginPath(); g.moveTo(W / 2, 632); g.lineTo(W / 2 + 12, 644); g.lineTo(W / 2, 656); g.lineTo(W / 2 - 12, 644); g.fill();
    g.fillStyle = '#7d5b66'; g.font = `30px ${F.play}`; g.letterSpacing = '4px'; g.fillText(d.dt, W / 2, 712); g.letterSpacing = '0px';
  });
}

export function envelope({ canvas, card, F, scene: domScene }) {
  let ren;
  try { ren = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true }); } catch (e) { return null; }
  if (!ren.getContext()) return null;
  const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(FOV, 1, .1, 60); cam.position.z = CZ;
  sc.add(new THREE.HemisphereLight(0xfff4ec, 0x5a3048, 1.6));
  const key = new THREE.DirectionalLight(0xfff0dc, 2.4); key.position.set(-3, 4, 6); sc.add(key);
  const rim = new THREE.PointLight(0xffc9a0, 30, 14); rim.position.set(3, -2, 4); sc.add(rim);

  /* kích thước phong bì (đứng), thiệp tỉ lệ 1 : 1,4 như bìa thật */
  const EW = 2.4, EH = 3.2, CW = 2.12, CH = CW * 1.4, FL = EH * .56;
  const env = new THREE.Group(), body = new THREE.Group(); env.add(body); sc.add(env);
  const paper = new THREE.MeshStandardMaterial({ color: 0xf6ebe1, roughness: .82, side: THREE.FrontSide });
  const paperB = new THREE.MeshStandardMaterial({ color: 0xeedfd2, roughness: .85, side: THREE.BackSide });
  const liner = new THREE.MeshStandardMaterial({ roughness: .7, side: THREE.FrontSide, map: canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#8f2f45'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(236,208,143,.55)';
    for (let y = 0; y < h; y += 32) for (let x = (y / 32 % 2) * 16; x < w; x += 32) { g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); }
  }) });
  const fade = []; [paper, paperB, liner].forEach(m => { m.transparent = true; fade.push(m); });
  /* tấm sau: mặt trong là lót đỏ chấm vàng, mặt ngoài là giấy */
  const back = new THREE.PlaneGeometry(EW, EH);
  const bIn = new THREE.Mesh(back, liner), bOut = new THREE.Mesh(back, paperB); bIn.position.z = bOut.position.z = -.04; body.add(bIn, bOut);
  /* túi trước: hai vạt chéo gặp nhau ở giữa, chừa khe chữ V phía trên */
  const ps = new THREE.Shape(); ps.moveTo(-EW / 2, EH / 2); ps.lineTo(0, EH * .02); ps.lineTo(EW / 2, EH / 2); ps.lineTo(EW / 2, -EH / 2); ps.lineTo(-EW / 2, -EH / 2); ps.closePath();
  const pocket = new THREE.Mesh(new THREE.ShapeGeometry(ps), paper); pocket.position.z = .04; body.add(pocket);
  const edge = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.ShapeGeometry(ps)), new THREE.LineBasicMaterial({ color: 0xc9a24d, transparent: true, opacity: .8 })); edge.position.z = .045; body.add(edge); fade.push(edge.material);
  /* nắp: bản lề ở mép trên, mặt ngoài giấy, mặt trong lót đỏ */
  const fs = new THREE.Shape(); fs.moveTo(-EW / 2, 0); fs.lineTo(EW / 2, 0); fs.lineTo(0, -FL); fs.closePath();
  const fg = new THREE.ShapeGeometry(fs), flap = new THREE.Group();
  const flapM = new THREE.MeshStandardMaterial({ color: 0xf0dfd1, roughness: .7, transparent: true }); fade.push(flapM);
  const fOut = new THREE.Mesh(fg, flapM), fIn = new THREE.Mesh(fg, new THREE.MeshStandardMaterial({ map: liner.map, roughness: .7, side: THREE.BackSide, transparent: true })); fade.push(fIn.material);
  const fEdge = new THREE.LineSegments(new THREE.EdgesGeometry(fg), edge.material); fEdge.position.z = .004;
  flap.add(fOut, fIn, fEdge); flap.position.set(0, EH / 2, .07); body.add(flap);
  /* dấu sáp: trụ dẹt màu đỏ rượu, mặt trên in chữ cái đầu hai tên */
  const sealTop = canvasTex(256, 256, (g, w) => {
    const r = g.createRadialGradient(w * .42, w * .38, 10, w / 2, w / 2, w / 2); r.addColorStop(0, '#c4566f'); r.addColorStop(.7, '#8f2f45'); r.addColorStop(1, '#6e1f33'); g.fillStyle = r; g.fillRect(0, 0, w, w);
    g.strokeStyle = 'rgba(255,220,170,.55)'; g.lineWidth = 6; g.beginPath(); g.arc(w / 2, w / 2, w * .36, 0, 7); g.stroke();
    g.fillStyle = '#f3d9a0'; g.textAlign = 'center'; g.textBaseline = 'middle'; fitText(g, initials(card.a) + '&' + initials(card.b), w / 2, w / 2 + 6, 86, F.vibes, w * .62);
  });
  const wax = new THREE.MeshStandardMaterial({ color: 0x8f2f45, roughness: .35, metalness: .1 });
  const seal = new THREE.Mesh(new THREE.CylinderGeometry(.34, .36, .1, 40), [wax, new THREE.MeshStandardMaterial({ map: sealTop, roughness: .3 }), wax]);
  seal.rotation.x = Math.PI / 2; const sealAt = new THREE.Vector3(0, EH / 2 - FL + .12, .14); seal.position.copy(sealAt); body.add(seal);
  /* tấm thiệp nằm trong phong bì */
  const cardM = new THREE.MeshStandardMaterial({ map: cardFace(card, F), roughness: .55 });
  const cardMesh = new THREE.Mesh(new THREE.PlaneGeometry(CW, CH), cardM); cardMesh.position.set(0, -EH / 2 + CH / 2 + .1, 0); body.add(cardMesh);
  /* bụi vàng bay quanh phong bì */
  const dust = new Dots(sc, 80, { tw: .7, soft: .1, pow: 1.4 });
  for (let i = 0; i < 46; i++) dust.add({ p: new THREE.Vector3(R(-4, 4), R(-3.5, 3.5), R(-3, 3)), c: pick(['#f3d9a0', '#ffe7c4', '#e7b8a8']), s: R(.05, .13), al: R(.4, .9), v: new THREE.Vector3(R(-.05, .05), R(.04, .14), 0) });
  const sparks = new Dots(sc, 200, { soft: .1 });

  let W = 1, H = 1, A = 1, base = 1; const col = new THREE.Color();
  function size() {
    W = canvas.clientWidth || innerWidth; H = canvas.clientHeight || innerHeight; A = W / H;
    ren.setPixelRatio(Math.min(devicePixelRatio || 1, W < 700 ? 1.5 : 2)); ren.setSize(W, H, false); cam.aspect = A; cam.updateProjectionMatrix();
    const vh = 2 * TAN * CZ; base = Math.min(vh * .5 / EH, vh * A * .62 / EW);
    const s = ren.getPixelRatio() * H / (2 * TAN); dust.u.uS.value = sparks.u.uS.value = s;
  }
  size(); addEventListener('resize', size);
  let tx = 0, ty = 0, cx = 0, cy = 0;
  const pm = e => { if (e.pointerType === 'mouse') { tx = e.clientX / innerWidth - .5; ty = e.clientY / innerHeight - .5; } };
  const om = e => { if (e.gamma != null) { tx = Math.max(-.5, Math.min(.5, e.gamma / 70)); ty = Math.max(-.5, Math.min(.5, (e.beta - 45) / 70)); } };
  addEventListener('pointermove', pm, { passive: true }); addEventListener('deviceorientation', om, { passive: true });

  /* vị trí cuối của tấm thiệp: trùng khung bìa thật trên trang */
  function target() {
    const r = domScene.getBoundingClientRect(), c = canvas.getBoundingClientRect(), vh = 2 * TAN * CZ;
    return { y: (.5 - (r.top - c.top + r.height / 2) / H) * vh, x: ((r.left - c.left + r.width / 2) / W - .5) * vh * A, s: r.height / H * vh / CH };
  }
  let t0 = -1, t = 0, raf = 0, last = performance.now(), from = null, to = null, done = false;
  const q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), v0 = new THREE.Vector3(), s0 = new THREE.Vector3();
  function reset() {
    t0 = -1; done = false; from = null;
    body.add(cardMesh); cardMesh.position.set(0, -EH / 2 + CH / 2 + .1, 0); cardMesh.rotation.set(0, 0, 0); cardMesh.scale.setScalar(1);
    flap.rotation.x = 0; flap.position.z = .07; seal.position.copy(sealAt); seal.rotation.set(Math.PI / 2, 0, 0); seal.scale.setScalar(1); seal.visible = true;
    env.position.set(0, 0, 0); fade.forEach(m => m.opacity = m === edge.material ? .8 : 1); sparks.a = [];
    if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
  }
  function open() { if (t0 < 0) { t0 = t; for (let i = 0; i < 40; i++) { const p = seal.getWorldPosition(new THREE.Vector3()); sparks.add({ p, v: new THREE.Vector3(R(-1, 1), R(-1, 1), R(.2, 1.4)).normalize().multiplyScalar(R(1.5, 4)), c: pick(['#ffe2a0', '#f3c964', '#fff4d6', '#e0526f']), s: R(.07, .15), life: 1, dec: R(.7, 1.1), g: -1.5, dr: .95 }); } } }
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, .05); last = now; t += dt;
    cx += (tx - cx) * .06; cy += (ty - cy) * .06;
    const k = t0 < 0 ? 0 : t - t0;
    /* lơ lửng và nghiêng theo người xem; khi mở thì đứng yên dần cho thiệp bay ra */
    const calm = 1 - seg(k, 0, 1);
    env.scale.setScalar(base);
    env.rotation.set((Math.sin(t * .7) * .08 + cy * .5) * calm, (Math.sin(t * .5) * .28 + cx * .9) * calm, Math.sin(t * .6) * .03 * calm);
    env.position.y = Math.sin(t * 1.1) * .1 * calm - seg(k, 2.0, 2.9) * 4;
    if (t0 >= 0) {
      /* 0 – 0,7 s: dấu sáp phồng lên rồi bật về phía người xem */
      const sp = clamp(k / .7); seal.scale.setScalar(1 + Math.sin(sp * Math.PI) * .3 - seg(k, .45, .8));
      seal.position.set(sealAt.x + seg(k, .3, .8) * .6, sealAt.y + seg(k, .3, .8) * .5, sealAt.z + seg(k, .3, .8) * 2.4); seal.rotation.y = seg(k, .3, .8) * 5; seal.visible = k < .8;
      /* 0,35 – 1,25 s: nắp lật lên; xong thì lùi ra sau tấm thiệp */
      flap.rotation.x = -(Math.PI - .1) * seg(k, .35, 1.25); if (k > 1.25) flap.position.z = -.08;   // mép nhọn vòng ra trước rồi lên trên, như mở phong bì thật
      /* 1,2 – 2,2 s: thiệp trượt lên khỏi túi */
      if (k < 2.05) { cardMesh.position.y = -EH / 2 + CH / 2 + .1 + seg(k, 1.2, 2.2) * (CH * .78); cardMesh.position.z = k > 1.9 ? .2 : 0; }
      /* 2,05 – 3,1 s: thiệp rời phong bì, bay tới đúng chỗ bìa thật */
      else if (!from) {
        cardMesh.updateWorldMatrix(true, false); cardMesh.matrixWorld.decompose(v0, q0, s0); sc.attach(cardMesh);
        from = { p: v0.clone(), q: q0.clone(), s: s0.x }; to = target(); q1.identity();
      }
      if (from) {
        const u = seg(k, 2.05, 3.1);
        cardMesh.position.set(from.p.x + (to.x - from.p.x) * u, from.p.y + (to.y - from.p.y) * u, from.p.z * (1 - u) + Math.sin(u * Math.PI) * 2.2);
        cardMesh.quaternion.slerpQuaternions(from.q, q1, u); cardMesh.rotateY(Math.sin(u * Math.PI) * .35);
        cardMesh.scale.setScalar(from.s + (to.s - from.s) * u);
      }
      fade.forEach(m => m.opacity = (m === edge.material ? .8 : 1) * (1 - seg(k, 2.1, 2.8)));
      if (k > 3.3 && !done) { done = true; cancelAnimationFrame(raf); raf = 0; return; }   // mau.html đã chuyển sang bìa thật: ngừng vẽ cho đỡ tốn pin
    }
    for (const o of dust.a) { o.p.addScaledVector(o.v, dt); if (o.p.y > 3.6) o.p.y = -3.6; }
    sparks.a = sparks.a.filter(o => { o.v.multiplyScalar(Math.pow(o.dr, dt * 60)); o.v.y += o.g * dt; o.p.addScaledVector(o.v, dt); o.life -= o.dec * dt; return o.life > 0; });
    dust.u.uT.value = sparks.u.uT.value = t; dust.draw(col); sparks.draw(col);
    ren.render(sc, cam);
  }
  reset();
  return { open, reset, ready: true };
}

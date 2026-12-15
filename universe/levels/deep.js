/* Tầng 3–6, sinh theo thủ tục (có seed cố định):
   stars  – 1 đơn vị = 1 năm ánh sáng: Mặt Trời ở tâm, các sao trong vòng ~25 năm ánh sáng (toạ độ thật).
   galaxy – 1 đơn vị = 1.000 năm ánh sáng: dải Ngân Hà xoắn ốc, "Bạn ở đây" cách tâm 26.
   group  – 1 đơn vị = 10.000 năm ánh sáng: Ngân Hà, Andromeda, Tam Giác, hai Mây Magellan.
   cosmic – 1 đơn vị = 10 triệu năm ánh sáng: mạng lưới thiên hà, rìa vũ trụ quan sát được ở 4.650. */
import { LY_KM } from '../fmt.js';

/* bộ đệm điểm ghi thẳng vào mảng số (đám lớn hàng chục nghìn điểm: không tạo mảng nhỏ cho từng điểm, đỡ khựng khi dựng) */
function buf(max) {
  const pos = new Float32Array(max * 3), col = new Float32Array(max * 3), sz = new Float32Array(max); let i = 0;
  return { pos, col, sz, get n() { return i; },
    add(x, y, z, r, g, b, s) { const k = i * 3; pos[k] = x; pos[k + 1] = y; pos[k + 2] = z; col[k] = r; col[k + 1] = g; col[k + 2] = b; sz[i++] = s; } };
}
/* đám điểm: pts = [[x,y,z, r,g,b, size], ...] hoặc một buf() */
function cloud(THREE, ctx, pts, opt = {}) {
  let pos, col, sz;
  if (pts.add) { pos = pts.pos.subarray(0, pts.n * 3); col = pts.col.subarray(0, pts.n * 3); sz = pts.sz.subarray(0, pts.n); }
  else {
    const n = pts.length; pos = new Float32Array(n * 3); col = new Float32Array(n * 3); sz = new Float32Array(n);
    pts.forEach((p, i) => { pos.set([p[0], p[1], p[2]], i * 3); col.set([p[3], p[4], p[5]], i * 3); sz[i] = p[6]; });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('size', new THREE.BufferAttribute(sz, 1));
  const m = ctx.starMaterial({ twinkle: opt.twinkle ?? 0, attenuate: opt.attenuate ?? true, scale: opt.scale ?? 1 });
  if (opt.normal) m.blending = THREE.NormalBlending;
  const p = new THREE.Points(g, m); p.frustumCulled = false; return p;
}
function glow(THREE, ctx, color, size, opacity = 1) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: ctx.glow, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity }));
  s.scale.setScalar(size); return s;
}
/* tấm mặt nạ tròn: giữa trắng, ra mép đen (dùng làm alphaMap cho ảnh tinh vân) */
let VIG = null;
function vignette(THREE) {
  if (VIG) return VIG;
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'), r = g.createRadialGradient(128, 128, 40, 128, 128, 128);
  r.addColorStop(0, '#fff'); r.addColorStop(.7, '#999'); r.addColorStop(1, '#000');
  g.fillStyle = r; g.fillRect(0, 0, 256, 256);
  return (VIG = new THREE.CanvasTexture(c));
}
const hex = c => { const v = parseInt(c.slice(1), 16); return [(v >> 16 & 255) / 255, (v >> 8 & 255) / 255, (v & 255) / 255]; };
const gauss = rnd => { let u = 0; for (let i = 0; i < 4; i++) u += rnd(); return u / 2 - 1; };

/* thiên hà xoắn ốc dạng hạt, bán kính R, n hạt */
function spiral(THREE, ctx, { n, R, arms = 4, pitch = .22, seed = 1, warm = '#ffd9a0', cool = '#a9c4ff', pink = '#ff9ec7', thick = .06, dim = .13 }) {
  const rnd = ctx.rnd(seed), pts = buf(n), W = hex(warm), C = hex(cool), P = hex(pink);
  // thứ tự gọi rnd() giữ nguyên như bản cũ để hình không đổi
  for (let i = 0; i < n; i++) {
    const bulge = rnd() < .22;
    if (bulge) {
      const r = Math.pow(rnd(), 1.6) * R * .16, a = rnd() * Math.PI * 2, u = rnd() * 2 - 1, s = Math.sqrt(1 - u * u);
      const c0 = W[0] * dim * (.7 + rnd() * .4), c1 = W[1] * dim * (.7 + rnd() * .4), c2 = W[2] * dim * (.7 + rnd() * .4);
      pts.add(r * s * Math.cos(a), r * u * .55, r * s * Math.sin(a), c0, c1, c2, 1.2 + rnd() * 1.6);
      continue;
    }
    if (rnd() < .3) {   // sao rải đều giữa các nhánh, mờ hơn
      const r = R * Math.pow(rnd(), .7), a = rnd() * Math.PI * 2, y = gauss(rnd) * R * thick * .8, k = r / R, d = dim * .55;
      const c0 = (W[0] * (1 - k) + C[0] * k) * d * (.5 + rnd() * .5), c1 = (W[1] * (1 - k) + C[1] * k) * d * (.5 + rnd() * .5), c2 = (W[2] * (1 - k) + C[2] * k) * d * (.5 + rnd() * .5);
      pts.add(Math.cos(a) * r, y, Math.sin(a) * r, c0, c1, c2, .7 + rnd() * .8);
      continue;
    }
    const r = R * (.08 + .92 * Math.pow(rnd(), .85)), arm = (rnd() * arms) | 0;
    const a = arm / arms * Math.PI * 2 + Math.log(r / (R * .08)) / pitch + gauss(rnd) * .42 * (1 - r / R * .4);
    const y = gauss(rnd) * R * thick * (1 - r / R * .7);
    const k = r / R, pinkish = rnd() < .04, d = dim * (pinkish ? 2 : 1);
    const b0 = pinkish ? P[0] : W[0] * (1 - k) + C[0] * k, b1 = pinkish ? P[1] : W[1] * (1 - k) + C[1] * k, b2 = pinkish ? P[2] : W[2] * (1 - k) + C[2] * k;
    const c0 = b0 * d * (.55 + rnd() * .5), c1 = b1 * d * (.55 + rnd() * .5), c2 = b2 * d * (.55 + rnd() * .5);
    pts.add(Math.cos(a) * r, y, Math.sin(a) * r, c0, c1, c2, (pinkish ? 2.2 : .9) + rnd() * 1.2);
  }
  const grp = new THREE.Group();
  grp.add(cloud(THREE, ctx, pts, { scale: R / 50 }));
  const halo = glow(THREE, ctx, warm, R * .9, .35); grp.add(halo); grp.userData.halo = halo;
  return grp;
}

/* ---------------- tầng 3: các ngôi sao láng giềng ---------------- */
// [id hoặc null, tên, năm ánh sáng, xích kinh (giờ), xích vĩ (độ), màu, cỡ]
const NEAR = [
  ['proxima-centauri', 'Proxima Centauri', 4.2465, 14.495, -62.68, '#ff7a5c', 2.2],
  ['alpha-centauri', 'Alpha Centauri', 4.37, 14.66, -60.83, '#fff0d0', 4.2],
  [null, 'Sao Barnard', 5.96, 17.96, 4.69, '#ff8a6a', 1.8],
  [null, 'Wolf 359', 7.86, 10.94, 7.01, '#ff7a5c', 1.5],
  [null, 'Lalande 21185', 8.31, 11.06, 35.97, '#ff9474', 1.9],
  ['sirius', 'Sirius', 8.6, 6.75, -16.72, '#cfe0ff', 5],
  [null, 'Epsilon Eridani', 10.5, 3.55, -9.46, '#ffd2a0', 2.6],
  [null, 'Procyon', 11.46, 7.65, 5.22, '#fff6e0', 3.6],
  [null, '61 Cygni', 11.4, 21.12, 38.75, '#ffb27a', 2.4],
  [null, 'Tau Ceti', 11.9, 1.73, -15.94, '#ffe8c0', 2.6],
  [null, 'Altair', 16.7, 19.85, 8.87, '#e8f0ff', 3.8],
  [null, 'Vega', 25, 18.62, 38.78, '#cfdcff', 4.4],
];
function stars(THREE, ctx) {
  const group = new THREE.Group(), targets = {}, labels = [], rnd = ctx.rnd(3);
  const xyz = (d, ra, dec) => { const a = ra / 24 * Math.PI * 2, b = dec * Math.PI / 180; return [d * Math.cos(b) * Math.cos(a), d * Math.sin(b), -d * Math.cos(b) * Math.sin(a)]; };
  // Mặt Trời ở tâm
  const sun = glow(THREE, ctx, '#fff2c0', .9); group.add(sun);
  group.add(glow(THREE, ctx, '#ffd27a', 3, .35));
  targets['mat-troi-sao'] = { obj: sun, viewDist: 2.2, radius: 0 };
  for (const [id, name, d, ra, dec, color, s] of NEAR) {
    const o = glow(THREE, ctx, color, s * .22); o.position.set(...xyz(d, ra, dec)); group.add(o);
    const halo = glow(THREE, ctx, color, s * .7, .25); halo.position.copy(o.position); group.add(halo);
    if (id) targets[id] = { obj: o, viewDist: id === 'sirius' ? 2.4 : 1.6, radius: 0 };
    else labels.push({ obj: o, text: name });
  }
  // sao lùn mờ quanh đó
  const faint = [];
  for (let i = 0; i < (ctx.mobile ? 60 : 110); i++) {
    const d = 3 + Math.pow(rnd(), .5) * 22, u = rnd() * 2 - 1, a = rnd() * Math.PI * 2, s = Math.sqrt(1 - u * u);
    const c = hex(rnd() < .7 ? '#ff8f6e' : '#fff0d8');
    faint.push([d * s * Math.cos(a), d * u, d * s * Math.sin(a), ...c, 1.2 + rnd() * 1.6]);
  }
  group.add(cloud(THREE, ctx, faint, { twinkle: .6, scale: .5 }));
  // vòng tròn 5, 10, 20 năm ánh sáng quanh Mặt Trời cho dễ hình dung
  for (const r of [5, 10, 20]) {
    group.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 160 }, (_, k) => { const a = k / 160 * Math.PI * 2; return new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r); })),
      new THREE.LineBasicMaterial({ color: '#7f9dff', transparent: true, opacity: .14, depthWrite: false })));
    const tag = new THREE.Object3D(); tag.position.set(r, 0, 0); group.add(tag); labels.push({ obj: tag, text: r + ' năm ánh sáng', dim: true });
  }
  return { group, targets, labels, unitKm: LY_KM, home: 'mat-troi-sao', anchor: 'mat-troi-sao', anchorScale: 1.5e-4, leaveDist: 70, kmFrom: p => p.length() * LY_KM, near: .0005, far: 4000, bgStars: .55, update() {} };
}

/* ---------------- tầng 4: dải Ngân Hà ---------------- */
function galaxy(THREE, ctx) {
  const group = new THREE.Group(), targets = {};
  const mw = spiral(THREE, ctx, { n: ctx.mobile ? 50000 : 220000, R: 50, seed: 21, pitch: .4, dim: ctx.mobile ? .13 : .095 });
  group.add(mw);
  const center = new THREE.Object3D(); group.add(center);
  targets['ngan-ha'] = { obj: center, viewDist: 150, radius: 50, phi: .62 };
  // Mặt Trời: cách tâm 26 nghìn năm ánh sáng, giữa hai nhánh
  const a = Math.log(26 / 4) / .4 + Math.PI / 4;
  const sun = glow(THREE, ctx, '#ffe9a8', .5); sun.position.set(Math.cos(a) * 26, 0, Math.sin(a) * 26); group.add(sun);
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.3, 48), new THREE.MeshBasicMaterial({ color: '#ffcf7a', transparent: true, opacity: .8, side: THREE.DoubleSide, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; sun.add(ring);
  targets['mat-troi-sao'] = { obj: sun, viewDist: 8, radius: 0 };
  // tinh vân và hố đen: ảnh thật (NASA, ESA, CSA, STScI; EHT) dán lên tấm luôn quay về phía camera, mép mờ dần.
  // Kích thước được phóng to vài lần so với thật để nhìn thấy được ở tỉ lệ nghìn năm ánh sáng.
  const out = sun.position.clone().normalize(), side = new THREE.Vector3(-out.z, 0, out.x);
  const photo = (id, tex, w, h, pos) => {
    const m = new THREE.SpriteMaterial({ color: '#000000', alphaMap: vignette(THREE), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    ctx.skin(m, tex);
    const s = new THREE.Sprite(m); s.scale.set(w, h, 1); s.position.copy(pos); group.add(s);
    targets[id] = { obj: s, viewDist: Math.max(w, h) * 2.1, radius: 0 };
    return s;
  };
  photo('tinh-van-orion', 'orion', .07, .07, sun.position.clone().addScaledVector(out, 1.2).addScaledVector(side, .6));
  photo('tru-cot', 'pillars', .04, .07, sun.position.clone().addScaledVector(out, -6.2).addScaledVector(side, -2));
  photo('sgr-a', 'sgra', .02, .02, new THREE.Vector3(0, .05, 0));
  return {
    group, targets, labels: [{ obj: sun, text: '📍 Bạn ở đây', hi: true }], unitKm: 1000 * LY_KM, home: 'ngan-ha', anchor: 'mat-troi-sao', anchorScale: .001,
    leaveDist: 420, near: .0005, far: 6000, bgStars: .12, kmFrom: p => p.distanceTo(sun.position) * 1000 * LY_KM,
    update(dt, t, camera) { mw.rotation.y += dt * .004; ring.scale.setScalar(1 + .15 * Math.sin(performance.now() / 400)); ring.visible = camera.position.distanceTo(sun.position) > 4;
      // quầng sáng lõi chỉ đẹp khi nhìn từ xa; tới gần tâm thì tắt để khỏi phủ mù cả màn hình
      mw.userData.halo.material.opacity = .35 * Math.min(1, Math.max(0, (camera.position.length() - 8) / 30)); },
  };
}

/* ---------------- tầng 5: Nhóm thiên hà Địa phương ---------------- */
function group(THREE, ctx) {
  const group = new THREE.Group(), targets = {};
  const mw = spiral(THREE, ctx, { n: ctx.mobile ? 14000 : 45000, R: 5, seed: 21, pitch: .4 }); group.add(mw);
  targets['ngan-ha'] = { obj: mw, viewDist: 22, radius: 5 };
  const place = (o, d, ra, dec) => { const a = ra / 24 * Math.PI * 2, b = dec * Math.PI / 180; o.position.set(d * Math.cos(b) * Math.cos(a), d * Math.sin(b), -d * Math.cos(b) * Math.sin(a)); };
  const m31 = spiral(THREE, ctx, { n: ctx.mobile ? 18000 : 60000, R: 11, seed: 31, arms: 2, pitch: .3, warm: '#ffe2b8', cool: '#c9d6ff' });
  place(m31, 250, .71, 41.27); m31.rotation.set(1.35, .3, .2); group.add(m31);
  targets['andromeda'] = { obj: m31, viewDist: 46, radius: 11, phi: 1.05 };
  const m33 = spiral(THREE, ctx, { n: ctx.mobile ? 5000 : 9000, R: 3, seed: 33, arms: 2, pitch: .3, warm: '#f4e6ff', cool: '#a8c4ff' });
  place(m33, 273, 1.56, 30.66); m33.rotation.set(.9, 0, .4); group.add(m33);
  targets['tam-giac'] = { obj: m33, viewDist: 14, radius: 3 };
  const blob = (n, r, seed, color) => { const rnd = ctx.rnd(seed), c = hex(color), pts = [];
    for (let i = 0; i < n; i++) pts.push([gauss(rnd) * r, gauss(rnd) * r * .6, gauss(rnd) * r, ...c.map(x => x * (.6 + rnd() * .4)), 1 + rnd()]);
    const g = new THREE.Group(); g.add(cloud(THREE, ctx, pts, { scale: .2 })); g.add(glow(THREE, ctx, color, r * 2.5, .4)); return g; };
  const lmc = blob(1500, .7, 41, '#dfe8ff'); place(lmc, 16, 5.39, -69.75); group.add(lmc);
  const smc = blob(900, .45, 43, '#dfe8ff'); place(smc, 20, .88, -72.8); group.add(smc);
  targets['magellan-lon'] = { obj: lmc, viewDist: 6, radius: .7 };
  targets['magellan-nho'] = { obj: smc, viewDist: 5, radius: .45 };
  // vài chục thiên hà lùn mờ
  const rnd = ctx.rnd(51), dw = [];
  for (let i = 0; i < 60; i++) { const d = 20 + rnd() * 330, u = rnd() * 2 - 1, a = rnd() * Math.PI * 2, s = Math.sqrt(1 - u * u); dw.push([d * s * Math.cos(a), d * u, d * s * Math.sin(a), .7, .75, .9, 2 + rnd() * 2]); }
  group.add(cloud(THREE, ctx, dw, { scale: .6 }));
  return {
    group, targets, labels: [], unitKm: 1e4 * LY_KM, home: 'ngan-ha', anchor: 'ngan-ha', anchorScale: .1, leaveDist: 1500, near: .005, far: 12000, bgStars: .06, kmFrom: p => p.length() * 1e4 * LY_KM,
    update(dt) { mw.rotation.y += dt * .01; m31.rotation.z += dt * .004; },
  };
}

/* ---------------- tầng 6: mạng lưới vũ trụ ---------------- */
function cosmic(THREE, ctx) {
  const group = new THREE.Group(), targets = {}, rnd = ctx.rnd(61), R = 4650;
  // các nút (siêu đám thiên hà), nối mỗi nút với 3 nút gần nhất thành sợi
  const nodes = [];
  while (nodes.length < 340) { const p = [(rnd() * 2 - 1) * R, (rnd() * 2 - 1) * R, (rnd() * 2 - 1) * R]; if (Math.hypot(...p) < R) nodes.push(p); }
  const N = ctx.mobile ? 16000 : 32000, pts = buf(N), gold = hex('#ffd9a8'), blue = hex('#a8c0ff');
  const edges = [];
  nodes.forEach((a, i) => nodes.map((b, j) => [j, Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])]).sort((x, y) => x[1] - y[1]).slice(1, 4).forEach(([j]) => { if (i < j) edges.push([a, nodes[j]]); }));
  for (let i = 0; i < N; i++) {
    const node = rnd() < .3;
    let x, y, z;
    if (node) { const a = nodes[(rnd() * nodes.length) | 0], s = 60; x = a[0] + gauss(rnd) * s; y = a[1] + gauss(rnd) * s; z = a[2] + gauss(rnd) * s; }
    else { const e = edges[(rnd() * edges.length) | 0], a = e[0], b = e[1], t = rnd(), s = 45; x = a[0] + (b[0] - a[0]) * t + gauss(rnd) * s; y = a[1] + (b[1] - a[1]) * t + gauss(rnd) * s; z = a[2] + (b[2] - a[2]) * t + gauss(rnd) * s; }
    const k = rnd(), m = .4 + rnd() * .6;
    pts.add(x, y, z, (gold[0] * k + blue[0] * (1 - k)) * m, (gold[1] * k + blue[1] * (1 - k)) * m, (gold[2] * k + blue[2] * (1 - k)) * m, node ? 1.4 + rnd() * 1.4 : .8 + rnd() * .9);
  }
  group.add(cloud(THREE, ctx, pts, { scale: 30 }));
  // rìa vũ trụ quan sát được: một quả cầu mờ phát sáng ở viền
  const edge = new THREE.Mesh(new THREE.SphereGeometry(R, 64, 32), new THREE.ShaderMaterial({
    vertexShader: `varying vec3 vN, vW; void main(){ vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `varying vec3 vN, vW; void main(){ float f = pow(1. - abs(dot(normalize(cameraPosition - vW), vN)), 2.5); gl_FragColor = vec4(vec3(1., .62, .38) * f * .7, f * .6); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  }));
  group.add(edge);
  const here = glow(THREE, ctx, '#ffffff', 40); group.add(here);
  const center = new THREE.Object3D(); group.add(center);
  targets['ngan-ha'] = { obj: here, viewDist: 400, radius: 0 };
  targets['ria-vu-tru'] = { obj: center, viewDist: 11500, radius: R };
  return {
    group, targets, labels: [{ obj: here, text: '📍 Ngân Hà ở đây', hi: true }], unitKm: 1e7 * LY_KM, home: 'ngan-ha', anchor: 'ngan-ha', anchorScale: .001,
    leaveDist: 16000, near: .5, far: 60000, bgStars: 0, kmFrom: p => p.length() * 1e7 * LY_KM,
    update(dt) { group.rotation.y += dt * .006; },
  };
}

export const build = { stars, galaxy, group, cosmic };

/* Tầng 2: Hệ Mặt Trời. Khoảng cách và kích thước được THU NHỎ CÓ CHỦ ĐÍCH (trang luôn nói rõ điều này):
   bán kính quỹ đạo r = 40 · a^0,55 (a tính bằng AU), bán kính hành tinh = 0,6 · (R / R_Trái Đất)^0,6, Mặt Trời tối đa 6. */
import { BODIES } from '../data.js';
import { AU_KM } from '../fmt.js';

const PLANETS = ['sao-thuy', 'sao-kim', 'trai-dat', 'sao-hoa', 'sao-moc', 'sao-tho', 'sao-thien-vuong', 'sao-hai-vuong', 'sao-diem-vuong'];
const TILT = { 'trai-dat': 23.4, 'sao-hoa': 25.2, 'sao-moc': 3.1, 'sao-tho': 26.7, 'sao-thien-vuong': 97.8, 'sao-hai-vuong': 28.3, 'sao-diem-vuong': 122.5, 'sao-kim': 177.4 };
export const orbitR = a => 40 * Math.pow(a, .55);
const radius = km => .6 * Math.pow(km / 6371, .6);

export function build(THREE, ctx) {
  const group = new THREE.Group(), rnd = ctx.rnd(7), targets = {}, spin = [];
  const seg = ctx.mobile ? 40 : 64;

  // Mặt Trời: tự phát sáng, có quầng
  const sunMat = new THREE.MeshBasicMaterial({ color: '#ffb340' }); ctx.skin(sunMat, 'sun');
  const sun = new THREE.Mesh(new THREE.SphereGeometry(6, seg, seg / 2), sunMat); group.add(sun);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: ctx.glow, color: '#ffc46b', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  halo.scale.setScalar(46); group.add(halo);
  const halo2 = new THREE.Sprite(new THREE.SpriteMaterial({ map: ctx.glow, color: '#ff8a3d', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: .5 }));
  halo2.scale.setScalar(120); group.add(halo2);
  targets['mat-troi'] = { obj: sun, viewDist: 42, radius: 6 };
  spin.push([sun, .02]);

  const light = new THREE.PointLight('#fff4e0', 3.2, 0, 0); group.add(light);
  group.add(new THREE.AmbientLight('#6070a0', .08));

  // các hành tinh
  const orbits = [];
  PLANETS.forEach((id, i) => {
    const b = BODIES[id], R = radius(b.radiusKm), r = orbitR(b.aAU);
    const mat = new THREE.MeshStandardMaterial({ color: b.color, roughness: 1, metalness: 0 });
    if (b.tex) ctx.skin(mat, b.tex);
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(R, seg, seg / 2), mat);
    const tilt = new THREE.Group(); tilt.rotation.z = (TILT[id] || 0) * Math.PI / 180; tilt.add(mesh);
    const pivot = new THREE.Group(); pivot.rotation.y = 1.1 + i * 2.39; tilt.position.set(r, 0, 0); pivot.add(tilt);
    if (id === 'sao-diem-vuong') pivot.rotation.x = 17 * Math.PI / 180;
    group.add(pivot);
    orbits.push([pivot, .012 / Math.pow(b.aAU, 1.5)]);
    spin.push([mesh, Math.sign(b.dayH) * Math.min(.6, 6 / Math.abs(b.dayH))]);
    targets[id] = { obj: mesh, viewDist: Math.max(1.6, R * 7), radius: R };
    // đường quỹ đạo
    const pts = Array.from({ length: 200 }, (_, k) => { const a = k / 200 * Math.PI * 2; return new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r); });
    const line = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: '#8fa6ff', transparent: true, opacity: id === 'trai-dat' ? .32 : .14, depthWrite: false }));
    if (id === 'sao-diem-vuong') line.rotation.x = pivot.rotation.x;
    group.add(line);
    // vành Sao Thổ: ảnh vành chạy theo bán kính
    if (id === 'sao-tho') {
      const g = new THREE.RingGeometry(R * 1.24, R * 2.3, 128, 1), p = g.attributes.position, uv = g.attributes.uv;
      for (let k = 0; k < p.count; k++) { const d = Math.hypot(p.getX(k), p.getY(k)); uv.setXY(k, (d - R * 1.24) / (R * 1.06), .5); }
      const rm = new THREE.MeshBasicMaterial({ color: '#d8c7a0', side: THREE.DoubleSide, transparent: true, opacity: .9, depthWrite: false });
      ctx.skin(rm, 'saturn-ring');
      const ringMesh = new THREE.Mesh(g, rm); ringMesh.rotation.x = -Math.PI / 2; tilt.add(ringMesh);
    }
  });

  // vành đai tiểu hành tinh (2,2–3,2 AU) và vành đai Kuiper (30–50 AU)
  const belt = (n, a0, a1, h, color, size) => {
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), sz = new Float32Array(n), c = new THREE.Color(color);
    for (let i = 0; i < n; i++) {
      const r = orbitR(a0 + (a1 - a0) * rnd()), a = rnd() * Math.PI * 2;
      pos.set([Math.cos(a) * r, (rnd() - .5) * h, Math.sin(a) * r], i * 3);
      const m = .5 + rnd() * .5; col.set([c.r * m, c.g * m, c.b * m], i * 3); sz[i] = size * (.5 + rnd());
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('size', new THREE.BufferAttribute(sz, 1));
    const pts = new THREE.Points(g, ctx.starMaterial({ twinkle: 0, attenuate: true, scale: .5 })); group.add(pts);
    orbits.push([pts, .0006]);
  };
  belt(ctx.mobile ? 1200 : 2000, 2.2, 3.2, 3, '#b8a58a', .5);
  belt(ctx.mobile ? 1800 : 3000, 30, 50, 30, '#9fb4d8', .7);

  // Voyager 1: chấm sáng ở khoảng 170 AU, bay chếch lên khỏi mặt phẳng các hành tinh
  const vg = new THREE.Sprite(new THREE.SpriteMaterial({ map: ctx.glow, color: '#e8f0ff', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  const vr = orbitR(BODIES['voyager-1'].aAU), va = 35 * Math.PI / 180;
  vg.position.set(Math.cos(va) * vr * .5, Math.sin(va) * vr, Math.cos(va) * vr * .86); vg.scale.setScalar(5);
  group.add(vg);
  targets['voyager-1'] = { obj: vg, viewDist: 26, radius: 0 };
  const trail = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), vg.position.clone()]),
    new THREE.LineDashedMaterial({ color: '#c8d6ff', dashSize: 6, gapSize: 6, transparent: true, opacity: .3 }));
  trail.computeLineDistances(); group.add(trail);

  return {
    group, targets, unitKm: 0, home: 'mat-troi', anchor: 'trai-dat', anchorScale: .6, leaveDist: 1700, near: .01, far: 9000, bgStars: 1,
    labels: [],
    // hướng về Mặt Trời (ở gốc toạ độ): camera đứng chếch phía này để thấy mặt được chiếu sáng
    sunDir: (id, p, out) => out.copy(p).negate().lengthSq() > 1e-6 && !!out.normalize(),
    // đổi ngược từ toạ độ đã thu nhỏ ra AU thật
    kmFrom: p => Math.abs(Math.pow(p.length() / 40, 1 / .55) - 1) * AU_KM,
    update(dt) {
      for (const [o, w] of orbits) o.rotation.y += w * dt;
      for (const [o, w] of spin) o.rotation.y += w * dt;
    },
  };
}

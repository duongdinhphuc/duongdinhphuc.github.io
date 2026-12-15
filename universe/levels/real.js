/* Cảnh riêng: Hệ Mặt Trời ĐÚNG TỈ LỆ THẬT. 1 đơn vị = 1/1000 AU (≈ 149.598 km).
   Các hành tinh xếp thẳng hàng trên một tia từ Mặt Trời (để bay qua lần lượt và để thời gian ánh sáng
   từ Trái Đất khớp với khoảng cách gần nhất |a − 1| AU trong data.js). Kích thước đúng thật nên hành tinh bé xíu. */
import { BODIES } from '../data.js';
import { AU_KM } from '../fmt.js';

const U = AU_KM / 1000;   // km mỗi đơn vị
const PLANETS = ['sao-thuy', 'sao-kim', 'trai-dat', 'sao-hoa', 'sao-moc', 'sao-tho', 'sao-thien-vuong', 'sao-hai-vuong', 'sao-diem-vuong'];

export function build(THREE, ctx) {
  const group = new THREE.Group(), targets = {}, spin = [];
  const R = km => km / U;

  const sunMat = new THREE.MeshBasicMaterial({ color: '#ffb340' }); ctx.skin(sunMat, 'sun');
  const sun = new THREE.Mesh(new THREE.SphereGeometry(R(695700), 64, 32), sunMat); group.add(sun);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: ctx.glow, color: '#ffc46b', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  halo.scale.setScalar(R(695700) * 8); group.add(halo);
  targets['mat-troi'] = { obj: sun, viewDist: 22, radius: R(695700) };
  group.add(new THREE.PointLight('#fff4e0', 3.2, 0, 0));
  group.add(new THREE.AmbientLight('#6070a0', .1));

  for (const id of PLANETS) {
    const b = BODIES[id], r = R(b.radiusKm), x = b.aAU * 1000;
    const mat = new THREE.MeshStandardMaterial({ color: b.color, roughness: 1, metalness: 0 });
    if (b.tex) ctx.skin(mat, b.tex);
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 48, 24), mat);
    mesh.position.set(x, 0, 0); group.add(mesh);
    spin.push(mesh);
    targets[id] = { obj: mesh, viewDist: Math.max(r * 5, .02), radius: r };
    if (id === 'sao-tho') {
      const g = new THREE.RingGeometry(r * 1.24, r * 2.3, 96, 1), p = g.attributes.position, uv = g.attributes.uv;
      for (let k = 0; k < p.count; k++) { const d = Math.hypot(p.getX(k), p.getY(k)); uv.setXY(k, (d - r * 1.24) / (r * 1.06), .5); }
      const rm = new THREE.MeshBasicMaterial({ color: '#d8c7a0', side: THREE.DoubleSide, transparent: true, opacity: .9, depthWrite: false });
      ctx.skin(rm, 'saturn-ring');
      const ring = new THREE.Mesh(g, rm); ring.rotation.x = -Math.PI / 2 + .47; ring.position.copy(mesh.position); group.add(ring);
    }
    // quỹ đạo thật (vòng tròn mờ) để thấy hành tinh nằm trên một đường rất xa nhau
    const pts = Array.from({ length: 256 }, (_, k) => { const a = k / 256 * Math.PI * 2; return new THREE.Vector3(Math.cos(a) * x, 0, Math.sin(a) * x); });
    group.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: '#8fa6ff', transparent: true, opacity: .12, depthWrite: false })));
  }
  const earthPos = new THREE.Vector3(1000, 0, 0);

  return {
    group, targets, labels: [], unitKm: U, home: 'mat-troi', anchor: null, anchorScale: 1, leaveDist: 60000, near: .001, far: 150000, bgStars: 1,
    kmFrom: p => p.distanceTo(earthPos) * U,
    update(dt, t, camera) {
      for (const m of spin) m.rotation.y += dt * .1;
      // khoảng nhìn rất khác nhau (0,2 tới 40.000 đơn vị): chỉnh mặt phẳng cắt theo chỗ đang nhìn để không bị nhoè độ sâu
      const d = camera.position.length() + 1;
      // …nhưng không được xa hơn mặt hành tinh gần nhất (ở Sao Diêm Vương camera cách tâm chỉ 0,04 đơn vị)
      let gap = 1e9; for (const m of spin) gap = Math.min(gap, camera.position.distanceTo(m.position) - m.geometry.parameters.radius);
      camera.near = Math.max(.0005, Math.min(.05, d * 1e-5, gap * .3)); camera.far = 150000; camera.updateProjectionMatrix();
    },
  };
}

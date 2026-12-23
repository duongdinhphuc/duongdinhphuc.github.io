/* Hình chiếc xe: thân ngoài, khoang lái, vô lăng. Lớp 0 là cảnh chung, lớp 1 là thân xe (nhìn từ ngoài và trong gương), lớp 2 là khoang lái (chỉ ghế lái thấy). */
import * as THREE from 'three';
import { CAR, wheelAngle } from './car.js';
import { height } from './course.js';

const REAR = .98, Z = z => (z + 2.34) * .9486 - REAR, W = .92, PI = Math.PI;       // hình vẽ theo một chiếc sedan dài 4,43 m, rộng 1,73 m
/* co giãn hình đó cho đúng dài, rộng của xe đang chọn; bốn bánh đặt riêng theo số đo thật */
const FX = CAR.b / 1.73, FZ = CAR.a / 4.43;
export const fit = (x, y, z) => new THREE.Vector3(x * FX, y, (z + REAR) * FZ - CAR.rear);
const sEl = (t, e) => { const a = t * PI * 2, c = Math.cos(a), s = Math.sin(a); return [Math.sign(c) * Math.abs(c) ** (2 / e), Math.sign(s) * Math.abs(s) ** (2 / e)]; };
/* nối các mặt cắt ngang thành vỏ xe */
function loft(st, M, section, close = true) {
  const pos = [], idx = [], S = st.length;
  st.forEach(s => { for (let k = 0; k < M; k++) { const [x, y] = section(s, k / (close ? M : M - 1)); pos.push(x, y, s.z); } });
  for (let i = 0; i < S - 1; i++) for (let k = 0; k < (close ? M : M - 1); k++) { const a = i * M + k, b = i * M + (k + 1) % M; idx.push(a, a + M, b, b, a + M, b + M); }
  if (close) for (const [i, f] of [[0, true], [S - 1, false]]) {
    const c = pos.length / 3; pos.push(0, (st[i].yb + st[i].yt) / 2, st[i].z);
    for (let k = 0; k < M; k++) { const a = i * M + k, b = i * M + (k + 1) % M; f ? idx.push(c, b, a) : idx.push(c, a, b); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const HULL = [[2.33, .6, .44, .62], [2.29, .78, .31, .7], [2.2, .87, .25, .76], [2, .905, .22, .82], [1.6, .915, .21, .88], [1, .92, .21, .935], [.3, .92, .21, .965], [-.5, .92, .21, .985],
  [-1.2, .92, .21, 1], [-1.7, .915, .22, 1.02], [-2, .9, .25, 1.01], [-2.2, .87, .3, .97], [-2.3, .8, .38, .91], [-2.34, .62, .5, .83]].map(([z, hw, yb, yt]) => ({ z: Z(z), hw: hw * W, yb, yt }));
const hull = (a, b) => loft(HULL.slice(a, b), 28, (s, t) => { const [x, y] = sEl(t, 5); return [x * s.hw, (s.yb + s.yt) / 2 + y * (s.yt - s.yb) / 2]; });
const HOUSE = [[.98, .965], [.72, 1.1], [.45, 1.25], [.18, 1.37], [-.1, 1.43], [-.6, 1.447], [-1, 1.425], [-1.3, 1.33], [-1.55, 1.17], [-1.75, 1.01], [-1.82, .975]].map(([z, yt]) => ({ z: Z(z), yb: .94, yt }));
const house = (grow, a, b) => loft(HOUSE.slice(a, b), 16, (s, t) => { const [x, y] = sEl(a === undefined ? t / 2 : .08 + t * .34, 6), Y = Math.max(0, y); return [x * (.87 - .19 * Y) * W * (1 + grow), s.yb + Y * (s.yt - s.yb) * (1 + grow)]; }, false);

export function buildCar() {
  const root = new THREE.Group(), out = new THREE.Group(), cab = new THREE.Group(); root.add(out, cab); for (const g of [out, cab]) { g.scale.set(FX, 1, FZ); g.position.z = REAR * FZ - CAR.rear; }
  const paint = new THREE.MeshPhysicalMaterial({ color: '#e9edf0', roughness: .32, metalness: .25, clearcoat: 1, clearcoatRoughness: .1 });
  const glass = new THREE.MeshStandardMaterial({ color: '#18202a', roughness: .05, metalness: .9, side: THREE.DoubleSide });
  const black = new THREE.MeshStandardMaterial({ color: '#0d0e10', roughness: .75, side: THREE.DoubleSide });
  const add = (to, g, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); to.add(o); return o; };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  /* ---- vỏ ngoài ---- */
  add(out, hull(), paint).castShadow = true;
  add(out, house(0), glass).castShadow = true;
  add(out, house(.006, 3, 8), paint);
  for (const s of [-1, 1]) {
    add(out, box(.05, .42, .12), paint, s * .713, 1.17, Z(-.42), 0, 0, -s * -.36);
    add(out, box(.2, .13, .11), paint, s * .93, 1, Z(.74));
    add(out, box(.4, .07, .08), new THREE.MeshStandardMaterial({ color: '#f4f8ff', roughness: .2 }), s * .54, .74, Z(2.21), 0, s * .25);
    add(out, box(.3, .1, .08), new THREE.MeshStandardMaterial({ color: '#c81812', roughness: .3 }), s * .64, .88, Z(-2.27), 0, -s * .3);
    add(out, box(.02, .035, .16), paint, s * .845, .82, Z(-.2)); add(out, box(.02, .035, .16), paint, s * .845, .82, Z(-1.15));
  }
  add(out, box(1, .18, .05), black, 0, .42, Z(2.31)); add(out, box(1.3, .12, .05), black, 0, .36, Z(-2.31));
  /* đèn xi nhan bốn góc */
  const amber = { L: new THREE.MeshBasicMaterial({ color: '#7a4a08' }), R: new THREE.MeshBasicMaterial({ color: '#7a4a08' }) };
  for (const s of [-1, 1]) { const m = amber[s > 0 ? 'L' : 'R']; add(out, box(.12, .07, .1), m, s * .74, .72, Z(2.14), 0, s * .4); add(out, box(.1, .1, .1), m, s * .78, .77, Z(-2.2), 0, -s * .4); }
  const plate = new THREE.MeshStandardMaterial({ color: '#f3f3ee', roughness: .6 });
  add(out, box(.47, .11, .02), plate, 0, .52, Z(2.345)); add(out, box(.47, .11, .02), plate, 0, .64, Z(-2.355));
  const beacon = add(out, box(.5, .12, .16), new THREE.MeshStandardMaterial({ color: '#f2c230', roughness: .4 }), 0, 1.5, Z(-.5));   // hộp biển trên nóc như xe tập lái
  beacon.castShadow = true;
  const tire = new THREE.MeshStandardMaterial({ color: '#17181a', roughness: .9 }), rim = new THREE.MeshStandardMaterial({ color: '#b9bec5', roughness: .3, metalness: .8 });
  const tg = new THREE.CylinderGeometry(.31, .31, CAR.tireW, 28).rotateZ(PI / 2), rg = new THREE.CylinderGeometry(.2, .2, .02, 20).rotateZ(PI / 2), sg = box(.022, .36, .05);
  const hubs = [], wheels = [[CAR.half, CAR.wb], [-CAR.half, CAR.wb], [CAR.half, 0], [-CAR.half, 0]].map(([x, z]) => {
    const pivot = new THREE.Group(), spin = new THREE.Group(), s = Math.sign(x); pivot.position.set(x, .31, z); pivot.add(spin); root.add(pivot); hubs.push(pivot);
    add(spin, tg, tire).castShadow = true; add(spin, rg, rim, s * .09);
    for (let k = 0; k < 3; k++) add(spin, sg, black, s * .097, 0, 0, k * PI / 3);
    add(out, new THREE.CircleGeometry(.39, 24, 0, PI), black, s * .848, .31, (z + CAR.rear) / FZ - REAR, 0, s * PI / 2);
    return { pivot, spin };
  });
  /* ---- khoang lái ---- */
  const dark = new THREE.MeshStandardMaterial({ color: '#565a61', roughness: .95 }), soft = new THREE.MeshStandardMaterial({ color: '#7b7d80', roughness: .95 }), roof = new THREE.MeshStandardMaterial({ color: '#b9b6ae', roughness: 1, side: THREE.DoubleSide });
  add(cab, hull(0, 7), paint); add(cab, hull(9, 14), paint);                                   // nắp máy và cốp nhìn từ trong xe
  add(cab, box(1.56, .72, 3), new THREE.MeshStandardMaterial({ color: '#45484d', roughness: 1, side: THREE.BackSide }), 0, .58, .85);
  add(cab, box(1.5, .36, .5), dark, 0, .72, 1.9); add(cab, new THREE.CylinderGeometry(.1, .1, 1.5, 12).rotateZ(PI / 2), dark, 0, .8, 1.66);
  add(cab, box(.4, .09, .2), dark, .36, .89, 1.7);                                             // cụm đồng hồ
  add(cab, box(.26, .14, .03), new THREE.MeshStandardMaterial({ color: '#0c1118', roughness: .15 }), 0, .88, 1.62, -.15);
  add(cab, box(.26, .3, 1.1), soft, 0, .55, 1.05); add(cab, new THREE.CylinderGeometry(.022, .022, .16, 8), black, 0, .76, 1.2, -.2); add(cab, new THREE.SphereGeometry(.035, 12, 8), black, 0, .85, 1.18);
  for (const s of [-1, 1]) {
    add(cab, box(.07, .12, 2.75), dark, s * .755, .93, .85);
    const bar = (a, b, t, m) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), o = add(cab, box(t, t * .8, A.distanceTo(B)), m); o.position.copy(A).lerp(B, .5); o.lookAt(B); };
    bar([s * .75, .95, 2.12], [s * .59, 1.38, 1.2], .055, dark);                                // cột chữ A
    bar([s * .59, 1.38, 1.2], [s * .59, 1.39, .2], .05, roof); bar([s * .77, .95, .62], [s * .6, 1.38, .55], .08, dark); bar([s * .72, .97, -.42], [s * .57, 1.38, .25], .09, dark);
  }
  add(cab, box(1.2, .03, 1.02), roof, 0, 1.41, .72); add(cab, box(1.2, .05, .05), dark, 0, 1.38, 1.2);
  const seat = (x, z, w) => { add(cab, box(w, .62, .14), soft, x, .72, z, -.18); add(cab, box(w, .14, .5), soft, x, .45, z + .28); };
  seat(-.36, .62, .48); add(cab, box(.26, .17, .1), soft, -.36, 1.12, .53, -.18); seat(0, -.2, 1.3);
  const wheel = new THREE.Group(), tilt = new THREE.Group(); tilt.position.set(.36, .8, 1.5); tilt.rotation.x = .45; tilt.add(wheel); cab.add(tilt);
  const leather = new THREE.MeshStandardMaterial({ color: '#25272b', roughness: .55 });
  add(wheel, new THREE.TorusGeometry(.18, .015, 12, 48), leather); add(wheel, new THREE.CylinderGeometry(.055, .06, .035, 20).rotateX(PI / 2), leather);
  for (const a of [0, PI, -PI / 2]) add(wheel, box(.13, .03, .014), leather, Math.cos(a) * .115, Math.sin(a) * .115, 0, 0, 0, a);
  add(wheel, box(.03, .034, .034), new THREE.MeshStandardMaterial({ color: '#e8b23a' }), 0, .18, 0);    // dấu vàng ở đỉnh vô lăng để biết đang lệch bao nhiêu
  for (const g of [out, ...hubs]) g.traverse(o => o.layers.set(1)); cab.traverse(o => o.layers.set(2));

  root.rotation.order = 'YXZ';
  let spun = 0;
  return {
    root, cab, eye: fit(.36, 1.2, .98),
    sync(c, dt) {
      const hr = height(c.x, c.y), hf = height(c.x + Math.cos(c.h) * CAR.wb, c.y + Math.sin(c.h) * CAR.wb), lit = c.blink;
      root.position.set(c.x, hr, -c.y); root.rotation.y = c.h + PI / 2; root.rotation.x = -Math.atan2(hf - hr, CAR.wb);
      for (const k of ['L', 'R']) amber[k].color.set(lit && (c.haz || c.sig === k) ? '#ffb21a' : '#7a4a08');
      wheel.rotation.z = -c.steer * PI / 180; spun += c.v * dt / .31;
      wheels.forEach((w, i) => { if (i < 2) w.pivot.rotation.y = wheelAngle(c.steer); w.spin.rotation.x = spun; });
    },
  };
}

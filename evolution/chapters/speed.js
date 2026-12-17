/* Chương 8 · Thời gian tăng tốc (35 giây). Máy quay lao dọc một hành lang tối, mỗi chặng là một phát minh dựng lại
   bằng hình khối đơn giản (không mô phỏng một sản phẩm thương hiệu cụ thể), kèm năm. Khoảng cách giữa các chặng
   ngắn dần, máy quay nhanh dần: thời gian như tăng tốc. Cuối chương các vệt sáng loé lên thành màu trắng. */
import * as THREE from 'three';
import { smooth, lerp, clamp01, rng } from '../film.js';
import { label, glowDot } from './rig.js';

export const LENGTH = 35;
/* [giây, năm, tên] — xếp theo thời gian */
export const STATIONS = [
  [2.5, 1769, 'Máy hơi nước (James Watt)'],
  [7.5, 1879, 'Bóng đèn điện sợi đốt'],
  [12, 1903, 'Máy bay có động cơ (anh em Wright)'],
  [16.5, 1946, 'Máy tính điện tử ENIAC'],
  [20.5, 1969, 'Dấu chân trên Mặt Trăng (Apollo 11)'],
  [24, 1991, 'World Wide Web, Internet đến mọi nhà'],
  [27, 2007, 'Điện thoại thông minh màn hình cảm ứng'],
];
const GAP = [0, 9, 8, 7, 6, 5, 4.2];                           // khoảng cách giữa các chặng ngắn dần
const Z = []; { let z = -6; STATIONS.forEach((_, i) => { z -= GAP[i]; Z.push(z); }); }
const SIDE = i => (i % 2 ? 1 : -1) * 1.15;

export function createSpeed({ lite }) {
  const R = rng(81), scene = new THREE.Group();
  const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, metalness: 0.3, ...o });

  /* hành lang: sàn tối có vạch sáng, cột khung ở mỗi chặng */
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(8, 120).rotateX(-Math.PI / 2).translate(0, 0, -50), std('#121620', { roughness: 0.35, metalness: 0.6 }));
  floor.receiveShadow = true; scene.add(floor);
  const lineMat = new THREE.MeshBasicMaterial({ color: '#5a8cff', transparent: true, opacity: 0.6 });
  for (const x of [-2.4, 2.4]) { const l = new THREE.Mesh(new THREE.PlaneGeometry(0.03, 120).rotateX(-Math.PI / 2).translate(x, 0.002, -50), lineMat); scene.add(l); }
  Z.forEach(z => {
    const frame = new THREE.Group();
    for (const x of [-2.6, 2.6]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.08, 3, 0.08), new THREE.MeshBasicMaterial({ color: '#2a3550' })); p.position.set(x, 1.5, z - 1.2); frame.add(p); }
    const top = new THREE.Mesh(new THREE.BoxGeometry(5.28, 0.08, 0.08), new THREE.MeshBasicMaterial({ color: '#2a3550' })); top.position.set(0, 3, z - 1.2); frame.add(top);
    scene.add(frame);
  });
  scene.add(new THREE.HemisphereLight('#8090b0', '#101018', 0.6));
  const key = new THREE.DirectionalLight('#ffffff', 1.6); key.position.set(3, 6, 4); scene.add(key, key.target);

  const things = [];
  const at = (i, g) => { g.position.set(SIDE(i), 0, Z[i]); scene.add(g); return g; };
  const ped = i => { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.6, 0.5, 32), std('#1c2230')); p.position.y = 0.25; p.receiveShadow = true; return p; };

  // 1769 máy hơi nước: nồi hơi, xi lanh đứng, đòn gánh, bánh đà
  { const g = new THREE.Group(); g.add(ped(0));
    const boiler = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.7, 24).rotateZ(Math.PI / 2), std('#7a4a2a', { metalness: 0.6 })); boiler.position.set(-0.1, 0.75, 0); g.add(boiler);
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.45, 18), std('#5a5a5a', { metalness: 0.8 })); cyl.position.set(0.25, 0.98, 0); g.add(cyl);
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.05, 0.06), std('#3a2a1a')); beam.position.set(0, 1.35, 0); g.add(beam);
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.6, 0.06), std('#3a2a1a')); post.position.set(0, 1.05, 0); g.add(post);
    const wheel = new THREE.Group(); wheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.025, 10, 40), std('#2a2a2a', { metalness: 0.8 })));
    for (let k = 0; k < 6; k++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.015, 0.015), std('#2a2a2a')); sp.rotation.z = (k / 6) * Math.PI; wheel.add(sp); }
    wheel.position.set(-0.45, 1.05, 0.15); g.add(wheel);
    const steam = Array.from({ length: 14 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowDot(), color: '#e8eef5', transparent: true, depthWrite: false })); g.add(s); return s; });
    things.push({ g: at(0, g), update(τ) {
      wheel.rotation.z = -τ * 3; beam.rotation.z = 0.12 * Math.sin(τ * 3);
      steam.forEach((s, k) => { const life = (τ * 0.6 + k / 14) % 1; s.position.set(0.25 + life * 0.2, 1.25 + life * 0.8, Math.sin(k) * 0.1 * life); s.scale.setScalar(0.1 + life * 0.35); s.material.opacity = 0.35 * (1 - life); });
    } }); }
  // 1879 bóng đèn: bầu thuỷ tinh, sợi đốt sáng dần
  { const g = new THREE.Group(); g.add(ped(1));
    const glass = new THREE.Mesh(new THREE.SphereGeometry(0.22, 32, 24).scale(1, 1.25, 1), new THREE.MeshPhysicalMaterial({ color: '#ffffff', transmission: 1, roughness: 0.05, thickness: 0.02, transparent: true, opacity: 0.35 }));
    glass.position.y = 1.15; g.add(glass);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.16, 20), std('#a8a8a8', { metalness: 0.9, roughness: 0.3 })); base.position.y = 0.82; g.add(base);
    const fil = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.004, 6, 24, Math.PI), new THREE.MeshBasicMaterial({ color: '#ffd080' })); fil.position.y = 1.12; g.add(fil);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowDot(), color: '#ffcc70', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); glow.position.y = 1.12; g.add(glow);
    const bulbLight = new THREE.PointLight('#ffcc80', 0, 6, 2); bulbLight.position.y = 1.15; g.add(bulbLight);
    things.push({ g: at(1, g), update(τ) { const on = smooth((τ - 6.5) / 0.4) * (0.92 + 0.08 * Math.sin(τ * 40)); glow.scale.setScalar(0.9 * on + 0.01); bulbLight.intensity = 3 * on; fil.material.color.setRGB(0.3 + on, 0.2 + 0.6 * on, 0.1 + 0.3 * on); } }); }
  // 1903 máy bay hai tầng cánh
  { const g = new THREE.Group(); g.add(ped(2));
    const plane = new THREE.Group(), cloth = std('#d8ccb0', { metalness: 0, roughness: 0.9 }), stick = std('#6a4a2a', { metalness: 0 });
    for (const y of [0, 0.22]) { const w = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.012, 0.22), cloth); w.position.y = y; plane.add(w); }
    for (let k = -3; k <= 3; k++) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.22, 0.01), stick); s.position.set(k * 0.2, 0.11, 0.08); plane.add(s); }
    const elev = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.01, 0.1), cloth); elev.position.set(0, 0.1, 0.45); plane.add(elev);
    const rud = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.2, 0.1), cloth); rud.position.set(0, 0.11, -0.45); plane.add(rud);
    const props = [-0.25, 0.25].map(x => { const p = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.24, 0.01), stick); p.position.set(x, 0.11, -0.14); plane.add(p); return p; });
    plane.position.y = 1.0; g.add(plane);
    things.push({ g: at(2, g), update(τ) { props.forEach(p => { p.rotation.z = τ * 25; }); plane.position.y = 1.0 + 0.05 * Math.sin(τ * 2); plane.rotation.z = 0.05 * Math.sin(τ * 1.3); plane.rotation.y = 0.5; } }); }
  // 1946 máy tính ENIAC: dãy tủ có đèn nhấp nháy
  { const g = new THREE.Group(); g.add(ped(3));
    for (let k = -1; k <= 1; k++) { const cab = new THREE.Mesh(new THREE.BoxGeometry(0.34, 1.0, 0.2), std('#20242c')); cab.position.set(k * 0.36, 1.0, 0); g.add(cab); }
    const LN = 90, leds = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.02, 0.02), new THREE.MeshBasicMaterial({ color: '#ffffff' }), LN), m4 = new THREE.Matrix4();
    for (let i = 0; i < LN; i++) { m4.makeTranslation(-0.5 + (i % 15) * 0.07, 0.65 + Math.floor(i / 15) * 0.12, 0.101); leds.setMatrixAt(i, m4); leds.setColorAt(i, new THREE.Color('#ff8a3a')); }
    g.add(leds); const seed = Array.from({ length: LN }, () => R() * 10), col = new THREE.Color();
    things.push({ g: at(3, g), update(τ) { for (let i = 0; i < LN; i++) leds.setColorAt(i, col.set(Math.sin(τ * 6 + seed[i] * 7) > 0.2 ? '#ffa24a' : '#3a1a0a')); leds.instanceColor.needsUpdate = true; } }); }
  // 1969 dấu giày trên đất Mặt Trăng
  { const g = new THREE.Group(); g.add(ped(4));
    const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
    x.fillStyle = '#808080'; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 3000; i++) { x.fillStyle = `rgba(${R() < 0.5 ? 255 : 0},${R() < 0.5 ? 255 : 0},${R() < 0.5 ? 255 : 0},0.04)`; x.fillRect(R() * 256, R() * 256, 2, 2); }
    x.save(); x.translate(128, 128); x.rotate(0.3); x.fillStyle = '#4a4a4a'; x.beginPath(); x.roundRect(-36, -90, 72, 180, 34); x.fill();
    x.strokeStyle = '#6a6a6a'; x.lineWidth = 5; for (let k = -80; k < 85; k += 14) { x.beginPath(); x.moveTo(-32, k); x.lineTo(32, k); x.stroke(); } x.restore();
    const tex = new THREE.CanvasTexture(c);
    const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.04, 40), new THREE.MeshStandardMaterial({ color: '#b0aea8', map: tex, bumpMap: tex, bumpScale: 3, roughness: 1 }));
    soil.position.y = 0.52; g.add(soil);
    things.push({ g: at(4, g), update() {} }); }
  // 1991 Internet: quả cầu lưới, các cung nối thành phố
  { const g = new THREE.Group(); g.add(ped(5));
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.35, 24, 16), new THREE.MeshBasicMaterial({ color: '#4aa0ff', wireframe: true, transparent: true, opacity: 0.4 }));
    ball.position.y = 1.0; g.add(ball);
    const arcs = new THREE.Group(); ball.add(arcs);
    for (let k = 0; k < 16; k++) {
      const a = new THREE.Vector3(R() - 0.5, R() - 0.5, R() - 0.5).normalize().multiplyScalar(0.35), b = new THREE.Vector3(R() - 0.5, R() - 0.5, R() - 0.5).normalize().multiplyScalar(0.35);
      const mid = a.clone().add(b).normalize().multiplyScalar(0.5);
      arcs.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(new THREE.QuadraticBezierCurve3(a, mid, b).getPoints(20)), new THREE.LineBasicMaterial({ color: '#9fd0ff' })));
    }
    things.push({ g: at(5, g), update(τ) { ball.rotation.y = τ * 0.6; } }); }
  // 2007 điện thoại cảm ứng: màn hình sáng với các ô ứng dụng chung chung
  { const g = new THREE.Group(); g.add(ped(6));
    const sc = document.createElement('canvas'); sc.width = 256; sc.height = 512; const x = sc.getContext('2d');
    const gr = x.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, '#1b3a6a'); gr.addColorStop(1, '#3a1b5a'); x.fillStyle = gr; x.fillRect(0, 0, 256, 512);
    const cols = ['#4ac26b', '#f0a83a', '#4a8cf0', '#e05a5a', '#a06af0', '#3ac2c2', '#f0d03a', '#f07ab0'];
    for (let r = 0; r < 5; r++) for (let c = 0; c < 4; c++) { x.fillStyle = cols[(r * 4 + c) % 8]; x.beginPath(); x.roundRect(22 + c * 56, 60 + r * 72, 44, 44, 11); x.fill(); }
    const phone = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.58, 0.03), std('#15161a', { metalness: 0.7, roughness: 0.25 })); phone.add(body);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.27, 0.5), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc) })); screen.position.z = 0.016; phone.add(screen);
    phone.position.y = 1.05; g.add(phone);
    things.push({ g: at(6, g), update(τ) { phone.rotation.y = -0.5 + 0.2 * Math.sin(τ * 0.8); } }); }

  // nhãn năm và tên phát minh
  const labels = STATIONS.map(([, year, name], i) => {
    const y = label(String(year), { h: 0.24, color: '#ffffff', font: '700 72px "Be Vietnam Pro", system-ui, sans-serif' }); y.position.set(SIDE(i) * 1.05, 1.95, Z[i]); scene.add(y);
    const n = label(name, { h: 0.1, color: '#b8c8e8' }); n.position.set(SIDE(i) * 1.05, 1.74, Z[i]); scene.add(n); return [y, n];
  });

  // vệt sáng cuối chương
  const SN = 260, sp = new Float32Array(SN * 6), sseed = Array.from({ length: SN }, () => [R() * 2 - 1, R() * 2 - 1, R()]);
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const streaks = new THREE.LineSegments(sg, new THREE.LineBasicMaterial({ color: '#cfe0ff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  scene.add(streaks);

  /* đường đi máy quay: tới chặng i lúc STATIONS[i][0], nhìn sang vật ở chặng đó */
  const camZ = τ => {
    if (τ <= STATIONS[0][0]) return lerp(2, Z[0] + 3.2, smooth(τ / STATIONS[0][0]));
    for (let i = 0; i < STATIONS.length - 1; i++) { const a = STATIONS[i][0], b = STATIONS[i + 1][0]; if (τ < b) return lerp(Z[i] + 3.2, Z[i + 1] + 3.2, smooth((τ - a) / (b - a))); }
    const k = τ - STATIONS[STATIONS.length - 1][0]; return Z[Z.length - 1] + 3.2 - k * k * 1.2;
  };
  const look = new THREE.Vector3(), tmp = new THREE.Vector3();
  const fog = new THREE.FogExp2('#05070d', 0.05), background = new THREE.Color('#05070d');

  function update(τ, camera) {
    things.forEach(t => t.update(τ));
    const z = camZ(τ);
    let i = 0; for (let k = 0; k < STATIONS.length; k++) if (τ > STATIONS[k][0] - 2.2) i = k;
    const end = τ > 28;
    camera.position.set(0.15 * Math.sin(τ * 0.7), 1.35, z);
    look.set(SIDE(i) * 0.8, 1.2, Z[i]);
    if (end) look.lerp(tmp.set(0, 1.4, z - 10), smooth((τ - 28) / 1.5));
    camera.lookAt(look);
    labels.forEach(([y, n], k) => { const o = smooth((τ - STATIONS[k][0] + 1.6) / 0.6); y.material.opacity = n.material.opacity = o; });
    key.position.set(3, 6, z + 2); key.target.position.set(0, 0, z - 4);

    // vệt sáng: dài và dày dần khi tăng tốc
    const speed = smooth((τ - 26) / 6);
    for (let k = 0; k < SN; k++) {
      const [x, y, s] = sseed[k], zz = z - 2 - ((s * 40 + τ * 30 * (0.5 + s)) % 40), len = 0.2 + speed * 6;
      const px = x * 3, py = 1.4 + y * 1.6;
      sp.set([px, py, zz, px, py, zz + len], k * 6);
    }
    sg.attributes.position.needsUpdate = true; streaks.material.opacity = speed;
    return { fade: 0, white: smooth((τ - 32.5) / 2) };
  }
  return { scene, fog, background, update };
}

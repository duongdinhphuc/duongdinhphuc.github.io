/* Chương 9 · Kỷ nguyên AI (50 giây). VIỄN CẢNH GIẢ ĐỊNH, không phải dự báo; nhãn "Viễn cảnh giả định" luôn hiện trên màn hình.
   0 – 12 s: một người và một hình người bằng ánh sáng (AI) cùng làm việc bên bàn ánh sáng.
   12 – 22 s: hình ánh sáng tự nhân bản thành hàng loạt bản sao.
   22 – 36 s: thành phố về đêm vẫn sáng đèn, xe tự chạy, đường phố không người.
   36 – 44 s: người đứng giữa quảng trường, tan dần thành hạt sáng bay lên.
   44 – 50 s: máy quay bay cao, thành phố nhìn từ trên xuống như một bản mạch. */
import * as THREE from 'three';
import { createHumanoid, BODY } from '../humanoid.js';
import { smooth, lerp, clamp01, rng } from '../film.js';
import { shotRig, glowDot } from './rig.js';

export const LENGTH = 50;
const CITY = 22, DISSOLVE = 36;

/* chất liệu "người ánh sáng": viền sáng theo góc nhìn, vân quét chạy dọc thân */
function lightMaterial() {
  const u = { uT: { value: 0 }, uA: { value: 1 } };
  const m = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `#include <common>
      #include <skinning_pars_vertex>
      varying vec3 vN; varying vec3 vV; varying float vY;
      void main(){
        #include <skinbase_vertex>
        #include <begin_vertex>
        #include <beginnormal_vertex>
        #include <skinnormal_vertex>
        #include <skinning_vertex>
        vec4 mv = modelViewMatrix * vec4(transformed, 1.);
        vN = normalize(normalMatrix * objectNormal); vV = normalize(-mv.xyz); vY = (modelMatrix * vec4(transformed, 1.)).y;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform float uT, uA; varying vec3 vN; varying vec3 vV; varying float vY;
      void main(){
        float rim = pow(1. - abs(dot(normalize(vN), normalize(vV))), 2.);
        float scan = .5 + .5 * sin(vY * 60. - uT * 6.);
        vec3 c = vec3(.35, .75, 1.) * (rim * 1.4 + .12 + .1 * scan);
        gl_FragColor = vec4(c * uA, 1.);
      }`,
  });
  m.userData.u = u; return m;
}

export function createAI({ lite }) {
  const R = rng(91), scene = new THREE.Group(), studio = new THREE.Group(), city = new THREE.Group(); scene.add(studio, city);

  /* ── phòng làm việc sáng dịu ── */
  const floor = new THREE.Mesh(new THREE.CircleGeometry(30, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#1a1f2a', roughness: 0.3, metalness: 0.5 }));
  floor.receiveShadow = true; studio.add(floor);
  studio.add(new THREE.HemisphereLight('#9fb4d8', '#141820', 0.9));
  const keyL = new THREE.DirectionalLight('#ffffff', 1.6); keyL.position.set(2, 5, 4); keyL.castShadow = true; keyL.shadow.mapSize.set(1024, 1024); studio.add(keyL);
  const table = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.04, 48), new THREE.MeshStandardMaterial({ color: '#0f1420', emissive: '#1b4a7a', emissiveIntensity: 0.6, roughness: 0.2 }));
  table.position.set(0, 0.95, 0); studio.add(table);
  const legT = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 0.95, 16), new THREE.MeshStandardMaterial({ color: '#202634' })); legT.position.set(0, 0.47, 0); studio.add(legT);
  // hình chiếu trên bàn: một phân tử xoay (gợi chữa bệnh, khoa học)
  const holo = new THREE.Group(); holo.position.set(0, 1.25, 0); studio.add(holo);
  const atomMat = new THREE.MeshBasicMaterial({ color: '#7fd0ff', transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending });
  const atoms = []; for (let i = 0; i < 14; i++) { const a = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 8), atomMat); a.position.set((R() - 0.5) * 0.4, (R() - 0.5) * 0.3, (R() - 0.5) * 0.4); holo.add(a); atoms.push(a); }
  for (let i = 1; i < atoms.length; i++) { const j = Math.floor(R() * i); holo.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([atoms[i].position, atoms[j].position]), new THREE.LineBasicMaterial({ color: '#4aa8ff', transparent: true, opacity: 0.6 }))); }

  const human = createHumanoid({ lite }); human.setBody({ ...BODY.modern, skin: '#8a5a3c' });
  human.group.position.set(-0.9, 0, 0.1); human.group.rotation.y = Math.PI / 2 - 0.2; studio.add(human.group);
  const lm = lightMaterial();
  const ais = Array.from({ length: lite ? 9 : 17 }, (_, i) => {
    const h = createHumanoid({ lite: true }); h.setBody(BODY.sapiens); h.setSkin(lm); studio.add(h.group); return h;
  });
  ais[0].group.position.set(0.9, 0, 0.1); ais[0].group.rotation.y = -Math.PI / 2 + 0.2;
  const slots = ais.map((_, i) => i === 0 ? new THREE.Vector3(0.9, 0, 0.1) : new THREE.Vector3(1.6 + ((i - 1) % 4) * 0.9, 0, -1.6 + Math.floor((i - 1) / 4) * 1.1));

  /* ── thành phố đêm ── */
  const winTex = (() => {
    const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d');
    g.fillStyle = '#05070c'; g.fillRect(0, 0, 64, 128);
    for (let y = 4; y < 128; y += 8) for (let x = 4; x < 64; x += 8) { const r = R(); g.fillStyle = r < 0.55 ? `rgba(255,${200 + R() * 40},${140 + R() * 60},${0.5 + R() * 0.5})` : r < 0.7 ? 'rgba(140,200,255,.6)' : '#0a0d14'; g.fillRect(x, y, 4, 5); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; return t;
  })();
  const GRID = 14, BLOCK = 9, STREET = 4;
  const bGeo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const bMat = new THREE.MeshStandardMaterial({ color: '#10141c', emissive: '#ffffff', emissiveMap: winTex, emissiveIntensity: 1.1, roughness: 0.6, metalness: 0.3 });
  bMat.onBeforeCompile = sh => {                                                  // cửa sổ lặp theo kích thước toà nhà
    sh.vertexShader = sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_INSTANCING\n vec3 s = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));\n vEmissiveMapUv = uv * vec2(abs(normal.x) > .5 ? s.z : s.x, s.y) / vec2(2.6, 9.);\n#endif');
  };
  const bCount = GRID * GRID * 4, buildings = new THREE.InstancedMesh(bGeo, bMat, bCount);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sv = new THREE.Vector3(), pv = new THREE.Vector3();
  let bi = 0;
  for (let gx = 0; gx < GRID; gx++) for (let gz = 0; gz < GRID; gz++) {
    const cx = (gx - GRID / 2) * (BLOCK + STREET), cz = (gz - GRID / 2) * (BLOCK + STREET), center = Math.hypot(cx, cz);
    if (center < 16) continue;                                                    // quảng trường giữa
    for (let k = 0; k < 4; k++) {
      const w = 3 + R() * 1.2, d = 3 + R() * 1.2, h = 6 + R() * 22 * Math.exp(-center / 70) + (R() < 0.08 ? 30 : 0);
      buildings.setMatrixAt(bi++, m4.compose(pv.set(cx + ((k % 2) - 0.5) * 4.4, 0, cz + (Math.floor(k / 2) - 0.5) * 4.4), q, sv.set(w, h, d)));
    }
  }
  buildings.count = bi; city.add(buildings);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#07090e', roughness: 0.4, metalness: 0.4 }));
  city.add(ground);
  // vạch đường phát sáng (nhìn từ trên giống đường mạch)
  const lines = new THREE.Group(), lmat = new THREE.MeshBasicMaterial({ color: '#2a6aff', transparent: true, opacity: 0.55 });
  for (let k = 0; k <= GRID; k++) {
    const o = (k - GRID / 2) * (BLOCK + STREET) - STREET / 2 - BLOCK / 2;
    lines.add(new THREE.Mesh(new THREE.PlaneGeometry(0.12, GRID * (BLOCK + STREET)).rotateX(-Math.PI / 2).translate(o, 0.01, -6.5), lmat));
    lines.add(new THREE.Mesh(new THREE.PlaneGeometry(GRID * (BLOCK + STREET), 0.12).rotateX(-Math.PI / 2).translate(-6.5, 0.01, o), lmat));
  }
  city.add(lines);
  // xe tự lái: kích thước như xe con thật (dài 4,5 m, rộng 1,8 m, cao 1,45 m), đèn pha chiếu xuống mặt đường
  const CN = lite ? 120 : 260;
  const carSeed = Array.from({ length: CN }, () => [Math.floor(R() * (GRID + 1)), R() < 0.5, R(), R() < 0.5 ? 1 : -1]);
  const cars = carParts().map(([geo, mat]) => new THREE.InstancedMesh(geo, mat, CN));
  const paint = ['#e9e9e6', '#e9e9e6', '#9aa0a8', '#9aa0a8', '#15171b', '#15171b', '#4a4f57', '#1f3354', '#7d1d1d'];
  for (let i = 0; i < CN; i++) cars[0].setColorAt(i, new THREE.Color(paint[Math.floor(R() * paint.length)]));
  cars.forEach(m => city.add(m));
  city.add(new THREE.HemisphereLight('#3a4a70', '#05060a', 0.6));
  const moon = new THREE.DirectionalLight('#9fb4ff', 0.5); moon.position.set(-40, 60, 20); city.add(moon);

  // người ở quảng trường + hạt tan ra
  const lone = createHumanoid({ lite }); lone.setBody({ ...BODY.modern, skin: '#8a5a3c' }); lone.group.position.set(0, 0, 0); city.add(lone.group);
  const plaza = new THREE.PointLight('#ffd8a0', 4, 12, 1.5); plaza.position.set(0, 4, 2); city.add(plaza);
  const PN = 1800, pp = new Float32Array(PN * 3), pbase = new Float32Array(PN * 3), pseed = Array.from({ length: PN }, () => [R(), R(), R()]);
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
  const dust = new THREE.Points(pg, new THREE.PointsMaterial({ size: 0.035, map: glowDot(), color: '#ffd9a8', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  city.add(dust);
  let sampled = false;
  const sample = () => {                                      // lấy điểm trên da người ở tư thế hiện tại
    const pos = lone.geometry.attributes.position, mesh = lone.group.children.find(o => o.isSkinnedMesh), v = new THREE.Vector3();
    lone.group.updateMatrixWorld(true);
    for (let i = 0; i < PN; i++) { const j = Math.floor(pseed[i][0] * pos.count); v.fromBufferAttribute(pos, j); mesh.applyBoneTransform(j, v); v.applyMatrix4(mesh.matrixWorld); pbase.set([v.x, v.y, v.z], i * 3); }
    sampled = true;
  };

  const rig = shotRig([
    { t: 0, f: k => [new THREE.Vector3(lerp(0.5, 0.2, k), 1.5, lerp(3.4, 2.6, k)), new THREE.Vector3(0, 1.2, 0)] },          // hai bên bàn
    { t: 6, f: k => [new THREE.Vector3(-1.9, 1.55, 1.3 - 0.2 * k), new THREE.Vector3(0.6, 1.25, 0)] },                          // nhìn qua vai người về phía AI
    { t: 12, f: k => [new THREE.Vector3(lerp(-1, -2.5, k), lerp(1.8, 3, k), lerp(3, 6, k)), new THREE.Vector3(2.2, 1, -0.6)] },  // AI nhân bản
    { t: CITY, cut: true, f: k => [new THREE.Vector3(-6.5 + 0.8 * Math.sin(k * 3), lerp(10, 6, k), lerp(75, 30, k)), new THREE.Vector3(-6.5, lerp(5, 2, k), lerp(35, -10, k))] }, // lướt dọc phố
    { t: 30, f: k => [new THREE.Vector3(lerp(-6.5, -6, k), lerp(5, 2.5, k), lerp(22, 9, k)), new THREE.Vector3(0, 1.2, 0)] },        // hạ xuống quảng trường
    { t: DISSOLVE, f: k => [new THREE.Vector3(lerp(-3.5, -3, k), 1.5, lerp(3.5, 3, k)), new THREE.Vector3(0, 1.3 + k * 0.8, 0)] },  // người tan thành hạt
    { t: 44, f: k => [new THREE.Vector3(lerp(-3, 0, k), lerp(2, 140, smooth(k)), lerp(3, 0.01, k)), new THREE.Vector3(0, 0, 0)] }, // bay cao: thành phố như bản mạch
  ], LENGTH, 1.5);

  const fog = new THREE.FogExp2('#0a0e18', 0.004), background = new THREE.Color('#05070d');

  function update(τ, camera) {
    const inCity = τ >= CITY;
    studio.visible = !inCity; city.visible = inCity; fog.density = inCity ? 0.006 : 0.02;
    lm.userData.u.uT.value = τ;
    holo.rotation.y = τ * 0.4; holo.scale.setScalar(0.8 + 0.2 * smooth(τ / 2));

    // người và AI cùng chỉ vào hình chiếu
    human.pose({ nod: 0.25, reach: new THREE.Vector3(-0.25, 1.22, 0.1), reachW: smooth((τ - 2) / 1.2) * (1 - smooth((τ - 10) / 1)), grip: 0.2 });
    ais.forEach((a, i) => {
      const born = i === 0 ? 0 : 12.5 + (i - 1) * 0.35, k = smooth((τ - born) / 0.8);
      a.group.visible = k > 0.01;
      a.group.position.copy(i === 0 ? slots[0] : slots[0].clone().lerp(slots[i], k));
      if (i) a.group.rotation.y = -Math.PI / 2 + 0.2 + (1 - k) * 0.5;
      a.pose({ nod: 0.2, reach: i === 0 ? new THREE.Vector3(0.25, 1.24, 0.05) : null, reachW: i === 0 ? smooth((τ - 3) / 1.2) : 0 });
    });
    lm.userData.u.uA.value = 1;

    // xe chạy
    carSeed.forEach(([lane, alongX, s, dir], i) => {
      const L = GRID * (BLOCK + STREET), p = (((s * L + τ * 9 * dir) % L) + L) % L - L / 2 - 6.5;
      const o = (lane - GRID / 2) * (BLOCK + STREET) - STREET / 2 - BLOCK / 2 + (alongX ? dir : -dir) * 1.05;   // đi bên phải đường
      m4.compose(pv.set(alongX ? p : o, 0, alongX ? o : p), q.setFromAxisAngle(sv.set(0, 1, 0), (alongX ? Math.PI / 2 : 0) + (dir < 0 ? Math.PI : 0)), sv.set(1, 1, 1));
      for (const m of cars) m.setMatrixAt(i, m4);
    });
    for (const m of cars) m.instanceMatrix.needsUpdate = true;

    // người tan thành hạt
    lone.pose({ nod: -0.15 * smooth((τ - 37) / 2) });
    const g = smooth((τ - DISSOLVE - 1) / 5);
    lone.setOpacity(1 - smooth((τ - DISSOLVE - 0.5) / 3));
    if (τ >= DISSOLVE && !sampled) sample();
    if (τ < DISSOLVE) sampled = false;
    dust.visible = τ >= DISSOLVE && sampled;
    if (dust.visible) {
      for (let i = 0; i < PN; i++) {
        const [a, b, c] = pseed[i], t = clamp01(g * 1.4 - b * 0.4);
        pp.set([pbase[i * 3] + Math.sin(a * 30 + τ) * t * 1.2, pbase[i * 3 + 1] + t * t * (3 + c * 5), pbase[i * 3 + 2] + Math.cos(a * 30 + τ) * t * 1.2], i * 3);
      }
      pg.attributes.position.needsUpdate = true; dust.material.opacity = 1 - smooth((τ - 44) / 4);
    }

    // nhìn thẳng từ trên xuống: đổi hướng "trên" của máy quay để tránh lật hình
    if (τ > 44) camera.up.set(0, 1, 0).lerp(new THREE.Vector3(0, 0, -1), smooth((τ - 44) / 3)).normalize();
    rig(τ, camera);
    return { fade: τ > CITY - 0.7 && τ < CITY + 0.7 ? 1 - smooth(Math.abs(τ - CITY) / 0.7) : 0 };
  }
  return { scene, fog, background, update };
}

/* Các phần của một chiếc xe con (đầu xe hướng +z, gốc ở mặt đường): [hình, vật liệu] */
function carParts() {
  const side = (pts, width, bevel) => {                     // dựng khối từ hình nhìn ngang, đùn theo bề rộng xe
    const sh = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y)));
    return new THREE.ExtrudeGeometry(sh, { depth: width - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 4 })
      .translate(0, 0, -(width - 2 * bevel) / 2).rotateY(-Math.PI / 2);
  };
  const body = join([
    side([[-2.2, 0.3], [2.18, 0.3], [2.26, 0.6], [2.05, 0.82], [0.95, 0.93], [-1.65, 0.97], [-2.22, 0.88], [-2.28, 0.58]], 1.8, 0.06),
    new THREE.BoxGeometry(1.36, 0.05, 1.45).translate(0, 1.43, -0.5),                   // mui xe
  ]);
  const glass = side([[-1.62, 0.95], [0.92, 0.93], [0.32, 1.41], [-1.2, 1.43], [-1.7, 1.02]], 1.5, 0.03);
  const wheels = join([-1, 1].flatMap(x => [-1.38, 1.36].map(z => new THREE.CylinderGeometry(0.34, 0.34, 0.24, 16).rotateZ(Math.PI / 2).translate(x * 0.82, 0.34, z))));
  const rims = join([-1, 1].flatMap(x => [-1.38, 1.36].map(z => new THREE.CylinderGeometry(0.21, 0.21, 0.26, 12).rotateZ(Math.PI / 2).translate(x * 0.82, 0.34, z))));
  const trim = join([                                                               // cản trước sau và ốp sườn màu tối
    new THREE.BoxGeometry(1.84, 0.2, 0.12).translate(0, 0.4, 2.24), new THREE.BoxGeometry(1.84, 0.2, 0.12).translate(0, 0.42, -2.26),
    ...[-1, 1].map(x => new THREE.BoxGeometry(0.04, 0.12, 2.6).translate(x * 0.91, 0.38, 0)),
  ]);
  const heads = join([-1, 1].map(x => new THREE.BoxGeometry(0.36, 0.11, 0.06).translate(x * 0.6, 0.7, 2.2)));
  const tails = join([-1, 1].map(x => new THREE.BoxGeometry(0.42, 0.09, 0.06).translate(x * 0.6, 0.8, -2.25)));
  const beam = new THREE.PlaneGeometry(2.6, 8).rotateX(-Math.PI / 2).translate(0, 0.03, 6.3);
  // vệt đèn pha: hình nón loang, sáng gần xe, mờ dần ra xa và ra hai mép
  const bt = document.createElement('canvas'); bt.width = 64; bt.height = 128; {
    const g = bt.getContext('2d'), img = g.createImageData(64, 128);
    for (let y = 0; y < 128; y++) for (let x = 0; x < 64; x++) {
      const d = (127 - y) / 127, half = 0.18 + 0.82 * d, e = Math.abs(x - 31.5) / 31.5 / half;
      const a = e > 1 ? 0 : (1 - e * e) * (1 - d) ** 1.4 * Math.min(1, d * 12);
      img.data.set([255, 236, 200, a * 255], (y * 64 + x) * 4);
    }
    g.putImageData(img, 0, 0);
  }
  const beamTex = new THREE.CanvasTexture(bt); beamTex.colorSpace = THREE.SRGBColorSpace;
  // ảnh phản chiếu: trời đêm và một dải đèn thành phố ở đường chân trời, để sơn và kính xe bắt sáng
  const ec = document.createElement('canvas'); ec.width = 256; ec.height = 128; {
    const g = ec.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 128);
    gr.addColorStop(0, '#0b1426'); gr.addColorStop(0.45, '#1c2840'); gr.addColorStop(0.52, '#5a4a3a'); gr.addColorStop(0.6, '#0a0c10'); gr.addColorStop(1, '#050608');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 128);
    for (let i = 0; i < 260; i++) { g.fillStyle = Math.random() < 0.7 ? '#ffd9a0' : '#9cc8ff'; g.fillRect(Math.random() * 256, 40 + Math.random() * 26, 1.5, 1.5); }
  }
  const env = new THREE.CanvasTexture(ec); env.mapping = THREE.EquirectangularReflectionMapping; env.colorSpace = THREE.SRGBColorSpace;
  return [
    [body, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.32, metalness: 0.45, envMap: env, envMapIntensity: 2.2 })],   // màu sơn đặt riêng từng xe
    [glass, new THREE.MeshStandardMaterial({ color: '#1a2230', roughness: 0.05, metalness: 1, envMap: env, envMapIntensity: 3 })],
    [wheels, new THREE.MeshStandardMaterial({ color: '#1a1a1c', roughness: 0.8, envMap: env, envMapIntensity: 0.6 })],
    [rims, new THREE.MeshStandardMaterial({ color: '#b8bcc4', roughness: 0.25, metalness: 1, envMap: env, envMapIntensity: 1.5 })],
    [trim, new THREE.MeshStandardMaterial({ color: '#16171a', roughness: 0.6, envMap: env, envMapIntensity: 0.6 })],
    [heads, new THREE.MeshBasicMaterial({ color: '#fff6e2', toneMapped: false })],
    [tails, new THREE.MeshBasicMaterial({ color: '#ff2414', toneMapped: false })],
    [beam, new THREE.MeshBasicMaterial({ map: beamTex, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending })],
  ];
}

/* gộp nhiều hình (chỉ vị trí và pháp tuyến) thành một */
function join(list) {
  list = list.map(g => (g.index ? g.toNonIndexed() : g));
  const n = list.reduce((a, g) => a + g.attributes.position.count, 0), P = new Float32Array(n * 3), Nn = new Float32Array(n * 3);
  let o = 0;
  for (const g of list) { P.set(g.attributes.position.array, o * 3); Nn.set(g.attributes.normal.array, o * 3); o += g.attributes.position.count; }
  const m = new THREE.BufferGeometry();
  m.setAttribute('position', new THREE.BufferAttribute(P, 3)); m.setAttribute('normal', new THREE.BufferAttribute(Nn, 3));
  return m;
}

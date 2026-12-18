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

  /* ── thành phố đêm, theo kích thước thật ──
     Ô phố 90 m: khối nhà 76 m (gồm vỉa hè 4 m mỗi bên), lòng đường 14 m = 4 làn 3,5 m. Tầng nhà cao 3,6 m.
     Ô chính giữa để trống làm quảng trường. Đèn đường, cây, vạch kẻ đường đặt theo từng đoạn phố. */
  const P = 90, ROAD = 14, BLK = P - ROAD, N = lite ? 8 : 12, REACH = lite ? 460 : 700;
  const env = nightEnv();
  const dummy = new THREE.Object3D();
  const put = (mesh, i, x, y, z, sx = 1, sy = 1, sz = 1, ry = 0) => {
    dummy.position.set(x, y, z); dummy.rotation.set(0, ry, 0); dummy.scale.set(sx, sy, sz); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix);
  };

  // nhà: mỗi khối hộp là một bản sao; aInfo = kiểu mặt nhà, hạt giống, tỉ lệ phòng sáng đèn, sắc tường
  const boxes = [], aviation = [];
  const add = (x, y, z, w, h, d, style, lit) => boxes.push([x, y, z, w, h, d, style, R(), lit, R()]);
  const tower = (x, z, w, d, h, y0, style, lit) => {
    h = Math.max(3, Math.round(h / 3.6)) * 3.6;
    if (h > 110 && R() < 0.6) {                                                  // thu nhỏ dần ở phần trên
      const h1 = Math.round(h * 0.68 / 3.6) * 3.6;
      add(x, y0, z, w, h1, d, style, lit); add(x, y0 + h1, z, w * 0.72, h - h1, d * 0.72, style, lit);
      w *= 0.72; d *= 0.72;
    } else add(x, y0, z, w, h, d, style, lit);
    const top = y0 + h;
    add(x + (R() - 0.5) * w * 0.3, top, z + (R() - 0.5) * d * 0.3, w * (0.25 + R() * 0.2), 2.5 + R() * 3, d * (0.25 + R() * 0.2), 3, 0);   // máy móc trên mái
    if (top > 100) aviation.push([x, top + 6.5, z]);
  };
  for (let i = -N; i <= N; i++) for (let j = -N; j <= N; j++) {
    if (!i && !j) continue;                                                       // quảng trường
    const cx = i * P, cz = j * P, dist = Math.hypot(cx, cz), hmax = 30 + 190 * Math.exp(-dist / 320);
    if (R() < 0.38) {                                                             // một toà tháp lớn
      const w = 28 + R() * 18, d = 28 + R() * 18, h = hmax * (0.55 + 0.45 * R()), ox = (R() - 0.5) * (66 - w), oz = (R() - 0.5) * (66 - d);
      const style = R() < 0.6 ? 0 : 2, lit = 0.14 + R() * 0.3;
      if (h > 90) { add(cx, 0, cz, 64, 14.4, 64, 2, 0.45); tower(cx + ox * 0.3, cz + oz * 0.3, w, d, h - 14.4, 14.4, style, lit); }   // tháp trên khối đế
      else tower(cx + ox, cz + oz, w, d, h, 0, style, lit);
    } else for (let k = 0; k < 4; k++) {                                          // bốn toà vừa và thấp
      const w = 20 + R() * 11, d = 20 + R() * 11, h = Math.max(12, hmax * (0.12 + 0.45 * R()));
      const style = R() < 0.6 ? 1 : R() < 0.5 ? 2 : 0;
      tower(cx + ((k % 2) - 0.5) * 34, cz + (Math.floor(k / 2) - 0.5) * 34, w, d, h, 0, style, style === 1 ? 0.18 + R() * 0.3 : 0.14 + R() * 0.3);
    }
  }
  const bGeo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), info = new Float32Array(boxes.length * 4);
  bGeo.setAttribute('aInfo', new THREE.InstancedBufferAttribute(info, 4));
  const buildings = new THREE.InstancedMesh(bGeo, facadeMaterial(env), boxes.length);
  boxes.forEach(([x, y, z, w, h, d, ...inf], i) => { put(buildings, i, x, y, z, w, h, d); info.set(inf, i * 4); });
  city.add(buildings);
  const avMat = new THREE.MeshBasicMaterial({ color: '#ff2a1a', toneMapped: false });
  const avLights = new THREE.InstancedMesh(new THREE.SphereGeometry(0.6, 10, 8), avMat, Math.max(1, aviation.length));
  aviation.forEach(([x, y, z], i) => put(avLights, i, x, y, z)); avLights.count = aviation.length; city.add(avLights);

  // mặt đất: lòng đường nhựa; khối vỉa hè cao 15 cm; quảng trường lát đá
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(2600, 2600).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#16171a', roughness: 0.62, metalness: 0.15, envMap: env, envMapIntensity: 0.5 }));
  city.add(ground);
  const walks = new THREE.InstancedMesh(new THREE.BoxGeometry(BLK, 0.15, BLK).translate(0, 0.075, 0), new THREE.MeshStandardMaterial({ color: '#3a3b3e', roughness: 0.9 }), (2 * N + 1) ** 2);
  let wi = 0; for (let i = -N; i <= N; i++) for (let j = -N; j <= N; j++) if (i || j) put(walks, wi++, i * P, 0, j * P);
  walks.count = wi; city.add(walks);
  const plazaFloor = new THREE.Mesh(new THREE.BoxGeometry(BLK, 0.15, BLK).translate(0, 0.075, 0), new THREE.MeshStandardMaterial({ map: paving(), roughness: 0.7, metalness: 0.1, envMap: env, envMapIntensity: 0.6 }));
  city.add(plazaFloor);

  // từng đoạn phố giữa hai ngã tư: vạch kẻ, vạch qua đường, dải đèn xanh ở mép đường (đường thông minh)
  const segs = [];
  for (let k = -N - 1; k <= N; k++) for (let m = -N; m <= N; m++) {
    const c = (k + 0.5) * P, a2 = m * P;
    if (Math.hypot(c, a2) < REACH + 200) { segs.push([c, a2, false]); segs.push([c, a2, true]); }  // false: đường dọc trục z
  }
  const at = (c, a2, alongX, along, across) => (alongX ? [a2 + along, c + across] : [c + across, a2 + along]);
  const marks = new THREE.InstancedMesh(stretchUV(new THREE.PlaneGeometry(ROAD, BLK).rotateX(-Math.PI / 2), BLK / 12), new THREE.MeshBasicMaterial({ map: roadMarks(), transparent: true, opacity: 0.85, depthWrite: false }), segs.length);
  const zebra = new THREE.InstancedMesh(new THREE.PlaneGeometry(ROAD - 1, 3.2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: zebraTex(), transparent: true, opacity: 0.8, depthWrite: false }), segs.length * 2);
  const strips = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.18, BLK - 8).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#3d8bff', transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }), segs.length * 2);
  segs.forEach(([c, a2, alongX], i) => {
    const ry = alongX ? Math.PI / 2 : 0, [x, z] = at(c, a2, alongX, 0, 0);
    put(marks, i, x, 0.02, z, 1, 1, 1, ry);
    for (const s of [-1, 1]) {
      const [zx, zz] = at(c, a2, alongX, s * (BLK / 2 - 2), 0); put(zebra, i * 2 + (s > 0), zx, 0.025, zz, 1, 1, 1, ry);
      const [sx, sz] = at(c, a2, alongX, 0, s * (ROAD / 2 - 0.35)); put(strips, i * 2 + (s > 0), sx, 0.03, sz, 1, 1, 1, ry);
    }
  });
  [marks, zebra, strips].forEach(m => { m.renderOrder = 1; city.add(m); });

  // đèn đường hai bên mỗi 25 m, cây xen giữa; vũng sáng dưới đèn và quầng sáng quanh bóng đèn
  const lamps = [], trees = [];
  segs.forEach(([c, a2, alongX]) => {
    for (const s of [-1, 1]) for (const along of [-25, 0, 25]) {
      const [x, z] = at(c, a2, alongX, along, s * (ROAD / 2 + 0.6));
      if (Math.hypot(x, z) < REACH) lamps.push([x, z, alongX ? s * Math.PI / 2 : s > 0 ? Math.PI : 0, ...at(c, a2, alongX, along, s * (ROAD / 2 - 1.9))]);
      const [tx, tz] = at(c, a2, alongX, along + 12.5, s * (ROAD / 2 + 2.2));
      if (Math.hypot(tx, tz) < REACH * 0.85 && R() < 0.85) trees.push([tx, tz, 0.8 + R() * 0.45]);
    }
  });
  for (let k = 0; k < 20; k++) {                                                   // hàng cây quanh quảng trường, chừa lối máy quay bay vào (hướng tây bắc)
    const a3 = ((k + 0.5) / 20) * Math.PI * 2, deg = (a3 * 180) / Math.PI;
    if (deg > 105 && deg < 160) continue;
    trees.push([Math.cos(a3) * 34, Math.sin(a3) * 34, 0.8 + R() * 0.25]);
  }
  for (let k = 0; k < 6; k++) { const a3 = ((k + 0.5) / 6) * Math.PI * 2, ry = Math.PI - a3; lamps.push([Math.cos(a3) * 14, Math.sin(a3) * 14, ry, Math.cos(a3) * 14 + Math.cos(ry) * 2.45, Math.sin(a3) * 14 - Math.sin(ry) * 2.45, 0.185]); }
  for (let k = 0; k < 8; k++) { const a3 = ((k + 0.5) / 8) * Math.PI * 2, ry = Math.PI - a3; lamps.push([Math.cos(a3) * 26, Math.sin(a3) * 26, ry, Math.cos(a3) * 26 + Math.cos(ry) * 2.45, Math.sin(a3) * 26 - Math.sin(ry) * 2.45, 0.185]); }   // đèn quảng trường
  const [poleGeo, headGeo] = lampParts();
  const poles = new THREE.InstancedMesh(poleGeo, new THREE.MeshStandardMaterial({ color: '#2a2d33', roughness: 0.5, metalness: 0.7, envMap: env }), lamps.length);
  const heads = new THREE.InstancedMesh(headGeo, new THREE.MeshBasicMaterial({ color: '#ffe3b8', toneMapped: false }), lamps.length);
  const pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(18, 18).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: poolTex(), color: '#ffcf96', transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false }), lamps.length);
  const haloPos = new Float32Array(lamps.length * 3);
  // py: độ cao vũng sáng (đèn quảng trường nằm trên mặt lát đá cao 15 cm)
  lamps.forEach(([x, z, ry, hx, hz, py = 0.035], i) => { put(poles, i, x, 0, z, 1, 1, 1, ry); put(heads, i, x, 0, z, 1, 1, 1, ry); put(pools, i, hx, py, hz); haloPos.set([hx, 8.55, hz], i * 3); });
  pools.renderOrder = 2;
  const halos = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(haloPos, 3)),
    new THREE.PointsMaterial({ size: 2.6, map: glowDot(), color: '#ffd29a', transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
  city.add(poles, heads, pools, halos);
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.12, 0.18, 3.2, 6).translate(0, 1.6, 0), new THREE.MeshStandardMaterial({ color: '#2b2219', roughness: 1 }), trees.length);
  const crowns = new THREE.InstancedMesh(treeCrown(), new THREE.MeshStandardMaterial({ color: '#3a5a3a', emissive: '#16110a', roughness: 0.95, flatShading: true }), trees.length);
  trees.forEach(([x, z, sc], i) => { put(trunks, i, x, 0.15, z, sc, sc, sc); put(crowns, i, x, 0.15, z, sc, sc, sc, R() * 6); });
  city.add(trunks, crowns);

  /* xe tự lái: chạy thành tốp 1–3 xe theo làn, cùng tốc độ. Xe trục x và trục z đi qua ngã tư ở hai nhịp
     lệch nhau nửa ô phố, nên không bao giờ cùng lúc ở trong một ngã tư. */
  const V = 11, LW = 2 * (N + 1) * P, CARK = lite ? 4 : 7, dens = lite ? 0.16 : 0.24;
  const carSeed = [];
  for (const alongX of [true, false]) for (let k = -CARK - 1; k <= CARK; k++) for (const dir of [1, -1]) for (const lane of [1.75, 5.25]) {
    const c = (k + 0.5) * P, phase = alongX ? 0 : -P / 2;
    for (let m = -N - 1; m <= N; m++) if (R() < dens) {
      const n = 1 + Math.floor(R() * 3);
      for (let j = 0; j < n; j++) carSeed.push([alongX, c + (alongX ? dir : -dir) * lane, dir, (phase * dir) - dir * j * 7 + (m + 0.5) * P]);
    }
  }
  const CN = carSeed.length, cars = carParts(env).map(([geo, mat, order]) => { const m = new THREE.InstancedMesh(geo, mat, CN); if (order) m.renderOrder = order; return m; });
  const paint = ['#e9e9e6', '#e9e9e6', '#d8d9db', '#9aa0a8', '#9aa0a8', '#15171b', '#15171b', '#15171b', '#4a4f57', '#1f3354', '#7d1d1d', '#2e3b2f'];
  for (let i = 0; i < CN; i++) cars[0].setColorAt(i, new THREE.Color(paint[Math.floor(R() * paint.length)]));
  cars.forEach(m => city.add(m));
  city.add(new THREE.HemisphereLight('#4a5a80', '#0a0b0f', 0.7));
  const moon = new THREE.DirectionalLight('#9fb4ff', 0.45); moon.position.set(-40, 60, 20); city.add(moon);

  // người ở quảng trường + hạt tan ra
  const lone = createHumanoid({ lite }); lone.setBody({ ...BODY.modern, skin: '#8a5a3c' }); lone.group.position.set(0, 0.15, 0); city.add(lone.group);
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

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sv = new THREE.Vector3(), pv = new THREE.Vector3();
  const rig = shotRig([
    { t: 0, f: k => [new THREE.Vector3(lerp(0.5, 0.2, k), 1.5, lerp(3.4, 2.6, k)), new THREE.Vector3(0, 1.2, 0)] },          // hai bên bàn
    { t: 6, f: k => [new THREE.Vector3(-1.9, 1.55, 1.3 - 0.2 * k), new THREE.Vector3(0.6, 1.25, 0)] },                          // nhìn qua vai người về phía AI
    { t: 12, f: k => [new THREE.Vector3(lerp(-1, -2.5, k), lerp(1.8, 3, k), lerp(3, 6, k)), new THREE.Vector3(2.2, 1, -0.6)] },  // AI nhân bản
    { t: CITY, cut: true, f: k => [new THREE.Vector3(-45 + 2.5 * Math.sin(k * 2.5), lerp(34, 13, smooth(k)), lerp(330, 50, k)), new THREE.Vector3(-45 + 4 * k, lerp(20, 4, k), lerp(200, -40, k))] }, // lướt dọc phố về phía quảng trường
    { t: 30, f: k => [new THREE.Vector3(lerp(-45, -6, smooth(k)), lerp(13, 2.5, smooth(k)), lerp(50, 9, smooth(k))), new THREE.Vector3(0, 1.2, 0)] },   // qua ngã tư, hạ xuống quảng trường
    { t: DISSOLVE, f: k => [new THREE.Vector3(lerp(-3.5, -3, k), 1.5, lerp(3.5, 3, k)), new THREE.Vector3(0, 1.3 + k * 0.8, 0)] },  // người tan thành hạt
    { t: 44, f: k => [new THREE.Vector3(lerp(-3, 0, k), lerp(2, 560, smooth(k)), lerp(3, 0.01, k)), new THREE.Vector3(0, 0, 0)] }, // bay cao: thành phố như bản mạch
  ], LENGTH, 1.5);

  const fog = new THREE.FogExp2('#0a0e18', 0.004), background = new THREE.Color('#05070d');
  const studioFog = new THREE.Color('#0a0e18'), studioBg = new THREE.Color('#05070d'), cityHaze = new THREE.Color('#0d1322');

  function update(τ, camera) {
    const inCity = τ >= CITY;
    studio.visible = !inCity; city.visible = inCity;
    fog.color.copy(inCity ? cityHaze : studioFog); background.copy(inCity ? cityHaze : studioBg);
    avMat.color.setScalar(0).r = (τ * 0.9) % 1 < 0.3 ? 1 : 0.08;                  // đèn báo máy bay nháy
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
    carSeed.forEach(([alongX, o, dir, p0], i) => {
      const p = ((((p0 + dir * V * τ) + LW / 2) % LW) + LW) % LW - LW / 2;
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
    fog.density = inCity ? lerp(0.0024, 0.00055, smooth((camera.position.y - 30) / 320)) : 0.02;   // bay cao thì bớt sương để thấy cả thành phố
    const hk = smooth((camera.position.y - 40) / 300);                               // càng lên cao, lưới đèn đường càng rõ như đường mạch
    strips.material.opacity = 0.55 + 0.45 * hk; pools.material.opacity = 0.42 + 0.35 * hk; halos.material.size = 2.6 + 14 * hk;
    return { fade: τ > CITY - 0.7 && τ < CITY + 0.7 ? 1 - smooth(Math.abs(τ - CITY) / 0.7) : 0 };
  }
  return { scene, fog, background, update };
}

/* ảnh phản chiếu dùng chung: trời đêm, dải đèn thành phố ở đường chân trời, mặt đất tối */
function nightEnv() {
  const ec = document.createElement('canvas'); ec.width = 512; ec.height = 256;
  const g = ec.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256), R = rng(7);
  gr.addColorStop(0, '#0b1426'); gr.addColorStop(0.42, '#1c2840'); gr.addColorStop(0.5, '#6a5440'); gr.addColorStop(0.56, '#17181c'); gr.addColorStop(1, '#060708');
  g.fillStyle = gr; g.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 900; i++) { g.fillStyle = R() < 0.7 ? '#ffd9a0' : '#9cc8ff'; g.fillRect(R() * 512, 70 + R() * 58, 2, 2); }
  const t = new THREE.CanvasTexture(ec); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}

/* mặt nhà vẽ bằng shader theo mét thật: tầng 3,6 m; mỗi ô cửa sáng hay tắt tuỳ phòng, tầng văn phòng sáng cả dãy.
   Kiểu: 0 tường kính, 1 bê tông cửa sổ ô (nhà ở), 2 cửa sổ dải, 3 khối máy trên mái (không cửa).
   Ở xa, khi một ô cửa nhỏ hơn hai điểm ảnh, chuyển sang màu trung bình để không bị nhiễu răng cưa. */
function facadeMaterial(env) {
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8, metalness: 0, envMap: env, envMapIntensity: 1 });
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aInfo; varying vec4 vInfo; varying vec3 vFac;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        { vec3 sc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
          vec3 lp = position * sc; float wy = (instanceMatrix * vec4(position, 1.)).y;
          float face = abs(normal.y) > .5 ? 4. : abs(normal.x) > .5 ? (normal.x > 0. ? 0. : 1.) : (normal.z > 0. ? 2. : 3.);
          float u = abs(normal.x) > .5 ? lp.z : lp.x;
          vFac = vec3(u + face * 41.3, wy, face); vInfo = aInfo; }`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec4 vInfo; varying vec3 vFac;
        float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        float band(float x, float a, float b, float e){ return smoothstep(a - e, a + e, x) * (1. - smoothstep(b - e, b + e, x)); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float st = vInfo.x, seed = vInfo.y, litF = vInfo.z, tint = vInfo.w;
        bool roof = vFac.z > 3.5 || st > 2.5;
        vec2 cell = st < .5 ? vec2(1.5, 3.6) : st < 1.5 ? vec2(3., 3.3) : vec2(3., 3.6);
        vec2 f = vFac.xy / cell, id = floor(f), w = fract(f), e = fwidth(f);
        float far = smoothstep(.22, .55, max(e.x, e.y));
        vec4 box = st < .5 ? vec4(.04, .96, .27, .97) : st < 1.5 ? vec4(.27, .73, .3, .84) : vec4(.02, .98, .36, .8);
        float gm = (box.y - box.x) * (box.w - box.z);
        float glass = roof ? 0. : mix(band(w.x, box.x, box.y, e.x) * band(w.y, box.z, box.w, e.y), gm, far);
        float fk = id.y + seed * 97.;
        float r1 = h21(vec2(id.x, fk)), r2 = h21(vec2(fk, seed * 13.1)), r3 = h21(id + seed * 7.7);
        float on = st > .5 && st < 1.5 ? step(r1, litF) : max(step(r2, litF) * step(.1, r1), step(r1, .04));
        float lobby = 1. - step(5., vFac.y);
        on = mix(on, step(r2, .85), lobby); on = mix(on, mix(litF, .85, lobby), far);
        vec3 lc = r3 < .6 ? vec3(1., .68, .38) : r3 < .88 ? vec3(1., .84, .62) : vec3(.66, .8, 1.);
        lc = mix(lc, vec3(1., .8, .58), far);
        float r4 = h21(id * 1.7 + seed), li = mix((r4 < .25 ? .25 : .5 + .6 * r4) * (.65 + .45 * w.y), .6, far) * (st > .5 && st < 1.5 ? .6 : .62) * (1. + lobby * 1.6);   // r4 < .25: rèm kéo, sáng mờ
        vec3 wall = st < .5 ? vec3(.12, .13, .15) : st < 1.5 ? mix(vec3(.3, .29, .27), vec3(.42, .39, .34), tint) : vec3(.16, .17, .19);
        if (roof) wall = vec3(.05, .05, .055);
        diffuseColor.rgb = mix(wall, vec3(.05, .06, .08), glass);
        float fRough = roof ? .95 : mix(st < .5 ? .3 : .85, .06, glass), fMetal = roof ? 0. : mix(st < .5 ? .6 : .05, .85, glass * (1. - on));
        vec3 fEmit = glass * on * lc * li;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = fRough;')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = fMetal;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance = fEmit;');
  };
  return m;
}

const canvasTex = (w, h, draw, repeat) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
};
const stretchUV = (geo, k) => { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * k); return geo; };
// vạch kẻ trên lòng đường 14 m (ngang ảnh) × 12 m (dọc, lặp): vạch vàng đôi ở giữa, vạch trắng đứt chia làn, vạch trắng liền sát lề
const roadMarks = () => canvasTex(256, 128, (g) => {
  const m = 256 / 14; g.fillStyle = '#e8c35a'; g.fillRect(128 - 5, 0, 3, 128); g.fillRect(128 + 2, 0, 3, 128);
  g.fillStyle = '#e6e6e0'; for (const x of [3.5, 10.5]) g.fillRect(x * m - 1.5, 0, 3, 32); for (const x of [0.4, 13.6]) g.fillRect(x * m - 1.5, 0, 3, 128);
}, true);
const zebraTex = () => canvasTex(256, 32, (g) => { g.fillStyle = '#e6e6e0'; for (let x = 4; x < 256; x += 19) g.fillRect(x, 2, 10, 28); });
const poolTex = () => canvasTex(128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
});
const paving = () => { const t = canvasTex(256, 256, (g) => {
  const R = rng(5); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const v = 70 + R() * 22; g.fillStyle = `rgb(${v},${v - 2},${v - 6})`; g.fillRect(x * 16, y * 16, 15, 15); }
}, true); t.repeat.set(BLK_TILES, BLK_TILES); return t; };
const BLK_TILES = 76 / 8;                                                  // ô lát 0,5 m

/* tán cây: nhiều cụm lá nhỏ lệch nhau, mặt gồ ghề, để không thành một quả cầu tròn */
function treeCrown() {
  const R = rng(33), parts = [];
  for (let i = 0; i < 9; i++) {
    const a = R() * Math.PI * 2, r = i ? 0.6 + R() * 0.9 : 0, g = new THREE.IcosahedronGeometry(0.75 + R() * 0.55, 1).scale(0.85 + R() * 0.3, 0.8 + R() * 0.3, 0.85 + R() * 0.3);   // mỗi cụm méo một kiểu, không để hở mặt
    parts.push(g.translate(Math.cos(a) * r, 4.3 + R() * 1.6 + (i ? 0 : 0.5), Math.sin(a) * r));
  }
  const g = join(parts); g.computeVertexNormals(); return g;
}

/* cột đèn đường: cột 9 m, cần vươn 2,5 m ra lòng đường (hướng +x), chụp đèn dẹt */
function lampParts() {
  const pole = join([
    new THREE.CylinderGeometry(0.08, 0.13, 9, 8).translate(0, 4.5, 0),
    new THREE.CylinderGeometry(0.05, 0.05, 2.6, 6).rotateZ(Math.PI / 2 - 0.08).translate(1.25, 8.85, 0),
    new THREE.BoxGeometry(0.8, 0.12, 0.32).translate(2.45, 8.72, 0),
    new THREE.CylinderGeometry(0.2, 0.22, 0.5, 10).translate(0, 0.25, 0),
  ]);
  return [pole, new THREE.BoxGeometry(0.62, 0.03, 0.24).translate(2.45, 8.645, 0)];
}

/* Xe con cỡ thật (dài 4,6 m, rộng 1,84 m, cao 1,45 m, chiều dài cơ sở 2,76 m), đầu xe hướng +z, gốc ở mặt đường.
   Thân và khoang kính dựng bằng cách nối các mặt cắt ngang (bo tròn dạng siêu elip) dọc theo thân xe. */
function loft(stations, M, section, close = true) {
  const pos = [], idx = [], S = stations.length;
  stations.forEach(st => { for (let k = 0; k < M; k++) { const [x, y] = section(st, k / (close ? M : M - 1)); pos.push(x, y, st.z); } });
  for (let i = 0; i < S - 1; i++) for (let k = 0; k < (close ? M : M - 1); k++) {
    const a = i * M + k, b = i * M + ((k + 1) % M), c = a + M, d = b + M; idx.push(a, c, b, b, c, d);
  }
  if (close) for (const [i, flip] of [[0, true], [S - 1, false]]) {                         // nắp hai đầu
    const cIdx = pos.length / 3, st = stations[i]; pos.push(0, (st.yb + st.yt) / 2, st.z);
    for (let k = 0; k < M; k++) { const a = i * M + k, b = i * M + ((k + 1) % M); flip ? idx.push(cIdx, b, a) : idx.push(cIdx, a, b); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
const sEl = (t, e) => { const a = t * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); return [Math.sign(c) * Math.abs(c) ** (2 / e), Math.sign(s) * Math.abs(s) ** (2 / e)]; };

function carParts(env) {
  const body = loft([
    [2.33, 0.6, 0.44, 0.62], [2.29, 0.78, 0.31, 0.7], [2.2, 0.87, 0.25, 0.76], [2.0, 0.905, 0.22, 0.82], [1.6, 0.915, 0.21, 0.88], [1.0, 0.92, 0.21, 0.935],
    [0.3, 0.92, 0.21, 0.965], [-0.5, 0.92, 0.21, 0.985], [-1.2, 0.92, 0.21, 1.0], [-1.7, 0.915, 0.22, 1.02], [-2.0, 0.9, 0.25, 1.01], [-2.2, 0.87, 0.3, 0.97], [-2.3, 0.8, 0.38, 0.91], [-2.34, 0.62, 0.5, 0.83],
  ].map(([z, hw, yb, yt]) => ({ z, hw, yb, yt })), 28, (st, t) => { const [x, y] = sEl(t, 5); return [x * st.hw, (st.yb + st.yt) / 2 + y * (st.yt - st.yb) / 2]; });
  const house = [[0.98, 0.965], [0.72, 1.1], [0.45, 1.25], [0.18, 1.37], [-0.1, 1.43], [-0.6, 1.447], [-1.0, 1.425], [-1.3, 1.33], [-1.55, 1.17], [-1.75, 1.01], [-1.82, 0.975]].map(([z, yt]) => ({ z, yb: 0.94, yt }));
  const greenhouse = (grow, from, to) => loft(house.slice(from, to), 16, (st, t) => {          // nửa trên siêu elip, hẹp dần lên mui
    const [x, y] = sEl(from === undefined ? t / 2 : 0.08 + t * 0.34, 6), Y = Math.max(0, y);
    return [x * (0.87 - 0.19 * Y) * (1 + grow), st.yb + Y * (st.yt - st.yb) * (1 + grow)];
  }, false);
  const glass = greenhouse(0);
  const paintBits = join([
    body, greenhouse(0.006, 3, 8),                                                               // mui sơn cùng màu thân
    ...[-1, 1].flatMap(x => [new THREE.BoxGeometry(0.05, 0.42, 0.12).rotateZ(-x * 0.36).translate(x * 0.775, 1.17, -0.42),   // trụ B
      new THREE.BoxGeometry(0.2, 0.11, 0.13).translate(x * 1.0, 1.0, 0.74)]),                    // gương chiếu hậu
  ]);
  const wheelAt = (f) => [-1, 1].flatMap(x => [-1.36, 1.4].map(z => f(x, z)));
  const tires = join(wheelAt((x, z) => new THREE.CylinderGeometry(0.33, 0.33, 0.23, 18).rotateZ(Math.PI / 2).translate(x * 0.82, 0.33, z)));
  const rims = join([
    ...wheelAt((x, z) => new THREE.CylinderGeometry(0.21, 0.21, 0.02, 20).rotateZ(Math.PI / 2).translate(x * 0.94, 0.33, z)),
    new THREE.BoxGeometry(0.52, 0.12, 0.02).translate(0, 0.5, 2.34), new THREE.BoxGeometry(0.52, 0.12, 0.02).translate(0, 0.62, -2.355),   // biển số
  ]);
  const trim = join([
    ...wheelAt((x, z) => new THREE.CircleGeometry(0.42, 20, 0, Math.PI).rotateY(x * Math.PI / 2).translate(x * 0.93, 0.33, z)),            // hốc bánh xe
    new THREE.BoxGeometry(1.1, 0.2, 0.06).translate(0, 0.42, 2.31),                                                                   // hốc gió trước
    new THREE.BoxGeometry(1.5, 0.14, 0.06).translate(0, 0.36, -2.32),                                                                 // cản sau
    ...[-1, 1].map(x => new THREE.BoxGeometry(0.03, 0.1, 2.0).translate(x * 0.905, 0.29, 0)),                                         // ốp sườn
  ]);
  const heads = join([-1, 1].map(x => new THREE.BoxGeometry(0.46, 0.07, 0.1).rotateY(-x * 0.25).translate(x * 0.6, 0.74, 2.2)));
  const tails = join([new THREE.BoxGeometry(1.3, 0.045, 0.06).translate(0, 0.9, -2.31), ...[-1, 1].map(x => new THREE.BoxGeometry(0.32, 0.1, 0.08).rotateY(x * 0.3).translate(x * 0.7, 0.88, -2.27))]);
  const beam = new THREE.PlaneGeometry(3.2, 9).rotateX(-Math.PI / 2).translate(0, 0.05, 6.9);
  const beamTex = canvasTex(64, 128, (g) => {
    const img = g.createImageData(64, 128);
    for (let y = 0; y < 128; y++) for (let x = 0; x < 64; x++) {
      const d = (127 - y) / 127, half = 0.18 + 0.82 * d, e = Math.abs(x - 31.5) / 31.5 / half;
      img.data.set([255, 236, 200, (e > 1 ? 0 : (1 - e * e) * (1 - d) ** 1.4 * Math.min(1, d * 12)) * 255], (y * 64 + x) * 4);
    }
    g.putImageData(img, 0, 0);
  });
  const shadow = new THREE.PlaneGeometry(2.4, 5.1).rotateX(-Math.PI / 2).translate(0, 0.045, 0);   // bóng tối dưới gầm xe
  const shadowTex = canvasTex(64, 128, (g) => { g.filter = 'blur(7px)'; g.fillStyle = '#000'; g.beginPath(); g.roundRect(14, 14, 36, 100, 12); g.fill(); });
  return [
    [paintBits, new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.35, metalness: 0.4, clearcoat: 1, clearcoatRoughness: 0.08, envMap: env, envMapIntensity: 2 })],   // màu sơn đặt riêng từng xe
    [glass, new THREE.MeshStandardMaterial({ color: '#0d121a', roughness: 0.04, metalness: 1, envMap: env, envMapIntensity: 2.6 })],
    [tires, new THREE.MeshStandardMaterial({ color: '#141416', roughness: 0.85, envMap: env, envMapIntensity: 0.4 })],
    [rims, new THREE.MeshStandardMaterial({ color: '#b8bcc4', roughness: 0.25, metalness: 1, envMap: env, envMapIntensity: 1.5 })],
    [trim, new THREE.MeshStandardMaterial({ color: '#08080a', roughness: 0.7, side: THREE.DoubleSide })],
    [heads, new THREE.MeshBasicMaterial({ color: '#f4f8ff', toneMapped: false })],
    [tails, new THREE.MeshBasicMaterial({ color: '#ff1a10', toneMapped: false })],
    [shadow, new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.8, depthWrite: false }), 3],
    [beam, new THREE.MeshBasicMaterial({ map: beamTex, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }), 4],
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

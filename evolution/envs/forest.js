/* Rừng mưa châu Phi cuối thế Miocen (khoảng 7 triệu năm trước): thân cây lớn có rễ bạnh, tán cao khép kín,
   tầng giữa thấp hơn, dương xỉ và cây bụi dưới tán, dây leo rủ, ánh nắng lốm đốm xuyên qua tán lá.
   Chỗ trống phía +x mở ra bìa rừng sáng (gợi rừng thưa dần thành thảo nguyên ở chương sau). */
import * as THREE from 'three';
import { rng } from '../film.js';
import { glowDot } from '../chapters/rig.js';

const NOISE = `
  float hash2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise2(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3. - 2. * f);
    return mix(mix(hash2(i), hash2(i + vec2(1, 0)), u.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), u.x), u.y); }`;

function merge(list) {
  list = list.map(g => (g.index ? g.toNonIndexed() : g));
  let n = 0; for (const g of list) n += g.attributes.position.count;
  const P = new Float32Array(n * 3), Nn = new Float32Array(n * 3), C = new Float32Array(n * 3); let o = 0;
  for (const g0 of list) {
    const g = g0; g.computeVertexNormals();
    P.set(g.attributes.position.array, o * 3); Nn.set(g.attributes.normal.array, o * 3);
    if (g.attributes.color) C.set(g.attributes.color.array, o * 3);
    o += g.attributes.position.count;
  }
  const m = new THREE.BufferGeometry();
  m.setAttribute('position', new THREE.BufferAttribute(P.subarray(0, o * 3), 3));
  m.setAttribute('normal', new THREE.BufferAttribute(Nn.subarray(0, o * 3), 3));
  m.setAttribute('color', new THREE.BufferAttribute(C.subarray(0, o * 3), 3));
  return m;
}
const paint = (g, c, jitter = 0, R) => {
  const a = new Float32Array(g.attributes.position.count * 3);
  for (let i = 0; i < a.length; i += 3) { const k = 1 + (R ? (R() - 0.5) * jitter : 0); a.set([c.r * k, c.g * k, c.b * k], i); }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
};

export function createForest({ lite = false } = {}) {
  const R = rng(17), g = new THREE.Group();
  const height = (x, z) => 0.25 * Math.sin(x * 0.15) * Math.cos(z * 0.12) + 0.1 * Math.sin(x * 0.6 + z * 0.4);
  const OPEN = new THREE.Vector3(22, 0, 0);                   // bìa rừng

  /* mặt đất: lá mục, đất đỏ, đốm nắng */
  const geo = new THREE.PlaneGeometry(160, 160, lite ? 80 : 140, lite ? 80 : 140).rotateX(-Math.PI / 2), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i)));
  geo.computeVertexNormals();
  const uTime = { value: 0 };
  const gm = new THREE.MeshStandardMaterial({ roughness: 1 });
  gm.onBeforeCompile = sh => {
    sh.uniforms.uTime = uTime;
    sh.vertexShader = 'varying vec3 vW;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vW = (modelMatrix * vec4(transformed, 1.)).xyz;');
    sh.fragmentShader = `varying vec3 vW; uniform float uTime;\n${NOISE}\n` + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 P = vW.xz; float n = noise2(P * .3) * .5 + noise2(P * 1.7) * .3 + noise2(P * 9.) * .2;
        vec3 c = mix(vec3(.2, .13, .07), vec3(.36, .25, .12), n);                     // đất, lá mục
        c = mix(c, vec3(.3, .32, .12), smoothstep(.55, .8, noise2(P * .8 + 3.)) * .6); // rêu
        c *= .85 + .3 * hash2(floor(P * 22.));
        float open = smoothstep(14., 24., vW.x);
        c = mix(c, vec3(.55, .48, .28), open * .7);                                  // bìa rừng: cỏ khô sáng
        diffuseColor.rgb = c;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float spots = smoothstep(.6, .8, noise2(vW.xz * .45 + vec2(uTime * .02, 0.)) * .65 + noise2(vW.xz * 1.6) * .35);
        totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .9, .6) * spots * .9;                   // nắng lốm đốm qua tán lá`);
  };
  const ground = new THREE.Mesh(geo, gm); ground.receiveShadow = true; g.add(ground);

  /* thân cây lớn: hơi cong, rễ bạnh ở gốc; tán cao */
  const wood = [], leaves = [], leafGeo = new THREE.IcosahedronGeometry(1, 2);
  const trunks = [];
  const tree = (x, z, h, r) => {
    const y = height(x, z), curve = new THREE.CatmullRomCurve3([0, 0.35, 0.7, 1].map(t => new THREE.Vector3(x + Math.sin(t * 3 + x) * 0.4 * t, y + h * t, z + Math.cos(t * 2 + z) * 0.3 * t)));
    const tg = new THREE.TubeGeometry(curve, 10, r, 9, false), tp = tg.attributes.position;
    for (let i = 0; i < tp.count; i++) {                                      // thon dần lên ngọn
      const yy = (tp.getY(i) - y) / h, c = curve.getPoint(Math.min(1, Math.max(0, yy)));
      const k = 1 - 0.55 * yy; tp.setX(i, c.x + (tp.getX(i) - c.x) * k); tp.setZ(i, c.z + (tp.getZ(i) - c.z) * k);
    }
    wood.push(paint(tg, new THREE.Color('#4a3d30'), 0.3, R));
    for (let b = 0; b < 5; b++) {                                             // rễ bạnh
      const a = (b / 5) * Math.PI * 2 + R(), sh = new THREE.Shape(), L = r * (2 + R()), Hh = r * (2.6 + R() * 1.4);
      sh.moveTo(0, -0.05); sh.lineTo(r * 0.7 + L, -0.05); sh.quadraticCurveTo(r * 0.9, 0.1 * Hh, r * 0.5, Hh); sh.lineTo(0, Hh);
      const bg = new THREE.ExtrudeGeometry(sh, { depth: r * 0.22, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, -r * 0.11).rotateY(a).translate(x, y, z);
      wood.push(paint(bg, new THREE.Color('#3f3428'), 0.2, R));
    }
    const top = curve.getPoint(1);
    for (let k = 0; k < (lite ? 6 : 10); k++) {
      const lg = leafGeo.clone().scale(2.5 + R() * 3, 1.2 + R() * 1.4, 2.5 + R() * 3).translate(top.x + (R() - 0.5) * 7, top.y + (R() - 0.3) * 2.5, top.z + (R() - 0.5) * 7);
      leaves.push(paint(lg, new THREE.Color().setHSL(0.27 + R() * 0.06, 0.45, 0.12 + R() * 0.07), 0.2, R));
    }
    trunks.push({ x, z, r, h, curve });
  };
  tree(2.2, -1.6, 22, 0.55);                                  // cây chính: tổ tiên leo lên cây này
  for (let i = 0; i < (lite ? 40 : 70); i++) {
    const a = R() * Math.PI * 2, d = 4 + Math.pow(R(), 0.7) * 45, x = Math.cos(a) * d, z = Math.sin(a) * d;
    if ((x > 12 && Math.abs(z) < 10) || (x > -14 && Math.abs(z - 0.3) < 3.6)) continue; // chừa lối đi và lối ra bìa rừng
    tree(x, z, 14 + R() * 12, 0.25 + R() * 0.45);
  }
  /* tầng giữa: cây nhỏ tán tròn */
  for (let i = 0; i < (lite ? 40 : 80); i++) {
    const x = (R() - 0.5) * 70, z = (R() - 0.5) * 70; if (Math.hypot(x, z) < 3 || (x > 10 && Math.abs(z) < 6) || (x > -14 && Math.abs(z - 0.3) < 2.6)) continue;
    const y = height(x, z), h = 3 + R() * 5;
    wood.push(paint(new THREE.CylinderGeometry(0.06, 0.1, h, 6).translate(x, y + h / 2, z), new THREE.Color('#4d4032')));
    leaves.push(paint(leafGeo.clone().scale(1.2 + R(), 0.9 + R() * 0.6, 1.2 + R()).translate(x, y + h, z), new THREE.Color().setHSL(0.28 + R() * 0.05, 0.5, 0.15 + R() * 0.08)));
  }
  /* dây leo rủ */
  for (let i = 0; i < (lite ? 20 : 45); i++) {
    const t = trunks[Math.floor(R() * trunks.length)], top = t.curve.getPoint(0.85 + R() * 0.15), end = top.clone().add(new THREE.Vector3((R() - 0.5) * 3, -(5 + R() * 10), (R() - 0.5) * 3));
    const mid = top.clone().lerp(end, 0.5).add(new THREE.Vector3((R() - 0.5) * 2, -1, (R() - 0.5) * 2));
    wood.push(paint(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(top, mid, end), 10, 0.025, 4), new THREE.Color('#3e4a26')));
  }
  const woodMesh = new THREE.Mesh(merge(wood), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
  const leafMesh = new THREE.Mesh(merge(leaves), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }));
  woodMesh.castShadow = woodMesh.receiveShadow = true; leafMesh.receiveShadow = true;
  g.add(woodMesh, leafMesh);

  /* dương xỉ, cây bụi dưới tán: lá dài cong toả tròn, nhân bản */
  const frond = [];
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2, len = 0.7 + (k % 3) * 0.15, pos = [];
    for (let i = 0; i < 6; i++) {
      const t0 = i / 6, t1 = (i + 1) / 6, w0 = 0.09 * Math.sin(Math.PI * t0 + 0.2), w1 = 0.09 * Math.sin(Math.PI * t1 + 0.2);
      const P = t => [Math.cos(a) * len * t, 0.55 * Math.sin(t * 2.4) * len, Math.sin(a) * len * t], A = P(t0), B = P(t1);
      const sx = -Math.sin(a), sz = Math.cos(a);
      pos.push(A[0] - sx * w0, A[1], A[2] - sz * w0, A[0] + sx * w0, A[1], A[2] + sz * w0, B[0] + sx * w1, B[1], B[2] + sz * w1,
        A[0] - sx * w0, A[1], A[2] - sz * w0, B[0] + sx * w1, B[1], B[2] + sz * w1, B[0] - sx * w1, B[1], B[2] - sz * w1);
    }
    const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); fg.computeVertexNormals(); frond.push(paint(fg, new THREE.Color('#3f6a24')));
  }
  const fern = merge(frond), FN = lite ? 500 : 1300;
  const ferns = new THREE.InstancedMesh(fern, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.8 }), FN);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), v = new THREE.Vector3(), c = new THREE.Color();
  for (let i = 0; i < FN; i++) {
    let x, z; do { x = (R() - 0.5) * 80; z = (R() - 0.5) * 80; } while (Math.hypot(x - 0.5, z - 0.5) < 2.2 || (x > 3 && x < 30 && Math.abs(z - 0.3) < 1.6));
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), R() * 6.3); const k = 0.6 + R() * 1.1; s.set(k, k, k);
    m.compose(v.set(x, height(x, z), z), q, s); ferns.setMatrixAt(i, m); ferns.setColorAt(i, c.setHSL(0.24 + R() * 0.08, 0.4 + R() * 0.2, 0.55 + R() * 0.35));
  }
  ferns.receiveShadow = true; g.add(ferns);

  /* tia nắng xiên qua tán: dải sáng mờ cộng màu */
  const shaftMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec2 vU; void main(){ float a = smoothstep(0., .3, vU.y) * (1. - smoothstep(.6, 1., vU.y)) * sin(vU.x * 3.14159); gl_FragColor = vec4(vec3(1., .92, .65) * a * .09, 1.); }',
  });
  for (let i = 0; i < 14; i++) {
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(0.8 + R() * 1.6, 26), shaftMat);
    sh.position.set((R() - 0.5) * 18, 11, (R() - 0.5) * 14); sh.rotation.set(0.35, R() * 3, 0.25); g.add(sh);
  }

  /* bụi phấn lơ lửng trong nắng */
  const DN = 300, dp = new Float32Array(DN * 3);
  for (let i = 0; i < DN; i++) dp.set([(R() - 0.5) * 12, R() * 5, (R() - 0.5) * 10], i * 3);
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3));
  const dust = new THREE.Points(dg, new THREE.PointsMaterial({ size: 0.03, map: glowDot(), transparent: true, depthWrite: false, color: '#fff2c0', opacity: 0.7 }));
  g.add(dust);

  const hemi = new THREE.HemisphereLight('#bcd9a0', '#3a2c18', 1.3);
  const sun = new THREE.DirectionalLight('#ffe2a8', 2.2);
  sun.castShadow = true; sun.shadow.mapSize.set(lite ? 1024 : 2048, lite ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 80 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
  g.add(hemi, sun, sun.target);
  const sunDir = new THREE.Vector3(6, 20, 8).normalize();

  return {
    group: g, height, trunk: trunks[0], open: OPEN,
    fog: new THREE.FogExp2('#5d6e45', 0.045),
    update(t, focus) {
      uTime.value = t;
      dust.position.set(focus.x, 0.2, focus.z);
      sun.position.copy(focus).addScaledVector(sunDir, 40); sun.target.position.copy(focus);
    },
  };
}

/* Thảo nguyên châu Phi lúc nắng chiều: bầu trời có quầng mặt trời và sương xa, đất có vân và gồ ghề
   (tô trong shader), cỏ từng lá lay theo gió, cây keo cành nhánh, đá gồ ghề, bụi lơ lửng.
   Dải tro núi lửa chạy dọc trục x (z ≈ 0) là đường Lucy đi, đất ở đó phẳng. */
import * as THREE from 'three';
import { rng, smooth } from '../film.js';

const NOISE = `
  float hash2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise2(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3. - 2. * f);
    return mix(mix(hash2(i), hash2(i + vec2(1, 0)), u.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), u.x), u.y); }
  float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < OCT; i++){ s += a * noise2(p); p = p * 2.03 + 17.1; a *= .5; } return s; }
`;

/* ghép nhiều hình (đã đặt sẵn vị trí) thành một để vẽ một lần */
function merge(list) {
  const parts = list.map(g => (g.index ? g.toNonIndexed() : g));
  const n = parts.reduce((a, g) => a + g.attributes.position.count, 0);
  const out = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'color']) {
    if (!parts[0].attributes[name]) continue;
    const arr = new Float32Array(n * 3); let o = 0;
    for (const g of parts) { arr.set(g.attributes[name].array, o); o += g.attributes[name].array.length; }
    out.setAttribute(name, new THREE.BufferAttribute(arr, 3));
  }
  return out;
}
/* pháp tuyến mượt cho lưới không chia sẻ đỉnh (Icosahedron...): cộng dồn pháp tuyến của các đỉnh trùng vị trí */
export function smoothNormals(g) {
  g.computeVertexNormals();
  const p = g.attributes.position, n = g.attributes.normal, acc = new Map(), key = i => `${p.getX(i).toFixed(5)},${p.getY(i).toFixed(5)},${p.getZ(i).toFixed(5)}`;
  for (let i = 0; i < p.count; i++) { const k = key(i), a = acc.get(k) || [0, 0, 0]; a[0] += n.getX(i); a[1] += n.getY(i); a[2] += n.getZ(i); acc.set(k, a); }
  for (let i = 0; i < p.count; i++) { const [x, y, z] = acc.get(key(i)), l = Math.hypot(x, y, z) || 1; n.setXYZ(i, x / l, y / l, z / l); }
  return g;
}
const paint = (g, c) => { const a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) a.set([c.r, c.g, c.b], i); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };

/* site: 'hadar' (Lucy, dải tro có dấu chân) hoặc 'olduvai' (bờ suối nhiều đá cuội, nơi ghè đá) */
export function createSavanna({ lite = false, site = 'hadar' } = {}) {
  const olduvai = site === 'olduvai';
  const zc = x => -2.4 + 0.5 * Math.sin(x * 0.13);          // tim dòng suối (chỉ có ở Olduvai)
  const WATER = -0.2;
  const R = rng(7), g = new THREE.Group();
  const OCT = lite ? 3 : 5;
  const sunDir = new THREE.Vector3(16, 15, 26).normalize();               // nắng chiều chiếu từ phía máy quay đi song song

  /* ---------- bầu trời ---------- */
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      top: { value: new THREE.Color('#3a6fc2') }, mid: { value: new THREE.Color('#f4d9ad') }, low: { value: new THREE.Color('#d9b07a') },
      sun: { value: sunDir },
    },
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform vec3 top, mid, low, sun; varying vec3 vP;
      void main(){
        vec3 d = normalize(vP); float h = d.y;
        vec3 c = mix(mid, vec3(.62, .78, .95), smoothstep(.0, .14, h));            // chân trời vàng nhạt → xanh nhạt
        c = mix(c, top, smoothstep(.05, .42, h));                                 // → xanh đậm trên cao
        if (h < 0.) c = mix(mid, low, clamp(-h * 6., 0., 1.));
        float s = max(dot(d, sun), 0.);
        c += vec3(1., .72, .42) * (pow(s, 8.) * .3 + pow(s, 60.) * .6);       // quầng nắng
        c += vec3(1., .96, .88) * smoothstep(.9994, .9998, s) * 4.;             // đĩa mặt trời
        c = mix(c, mid * 1.02, exp(-abs(h) * 22.) * .4);                       // sương mỏng ở chân trời
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(480, 32, 16), skyMat);
  sky.renderOrder = -1; g.add(sky);

  /* ---------- địa hình ---------- */
  const height = (x, z) => {
    let h = 0.55 * Math.sin(x * 0.05) + 0.45 * Math.cos(z * 0.045 + 1) + 0.22 * Math.sin((x + z) * 0.13) + 0.1 * Math.sin(x * 0.7 + z * 0.4);
    const r = Math.hypot(x, z);
    h += Math.max(0, r - 110) * 0.05 * (1.2 + Math.sin(Math.atan2(z, x) * 5) * 0.8);       // đồi xa
    if (olduvai) {                                                                          // bãi bằng ven suối, lòng suối lõm xuống
      const dz = Math.abs(z - zc(x));
      return h * smooth((dz - 2.5) / 12) - 0.45 * (1 - smooth((dz - 0.9) / 1.4)) + 0.04 * Math.sin(x * 1.7 + z * 2.3) * smooth((dz - 1.6) / 1.5);
    }
    const path = Math.abs(x) < 60 ? smooth((Math.abs(z) - 1.5) / 7) : 1;                   // dải đường đi phẳng
    const near = smooth((r - 4) / 14);
    return h * Math.min(path, Math.max(near, path));
  };
  const geo = new THREE.PlaneGeometry(700, 700, lite ? 140 : 220, lite ? 140 : 220).rotateX(-Math.PI / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i)));
  geo.computeVertexNormals();
  const col = (h) => new THREE.Color(h);
  const gu = {
    cSand: { value: col('#c49a5a') }, cRed: { value: col('#a0703f') }, cDry: { value: col('#cdb071') },
    cAsh: { value: col('#a49b8c') }, cAshD: { value: col('#8a8173') }, uSite: { value: olduvai ? 1 : 0 },
  };
  const groundMat = new THREE.MeshStandardMaterial({ roughness: 0.97 });
  groundMat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, gu);
    sh.vertexShader = 'varying vec3 vW;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vW = (modelMatrix * vec4(transformed, 1.)).xyz;');
    sh.fragmentShader = `#define OCT ${OCT}\nvarying vec3 vW; uniform vec3 cSand, cRed, cDry, cAsh, cAshD; uniform float uSite;\n${NOISE}\n` + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 P = vW.xz;
        float big = fbm(P * .035), mid = fbm(P * .4), fine = noise2(P * 11.);
        vec3 c = mix(cSand, cRed, smoothstep(.38, .72, big));
        c = mix(c, cDry, smoothstep(.45, .8, mid) * .7);                        // mảng cỏ khô phủ đất
        c *= .86 + .28 * fine;
        vec2 cp = P * 16., ci = floor(cp), cf = fract(cp) - .5 - (vec2(hash2(ci + 3.1), hash2(ci + 7.7)) - .5) * .5;
        c *= 1. - step(.9, hash2(ci)) * (1. - smoothstep(.12, .22, length(cf * vec2(1., 1.3)))) * .35; // sỏi nhỏ, tròn
        float edge = 1.45 + (fbm(P * .5) - .5) * 1.2;
        float ash = (1. - smoothstep(edge - .35, edge + .35, abs(vW.z))) * smoothstep(-37., -33., vW.x) * (1. - smoothstep(10., 15., vW.x));
        vec3 ac = mix(cAshD, cAsh, .5 + .5 * fbm(P * 2.5)) * (.92 + .16 * fine);
        c = mix(c, ac, ash * (1. - uSite));
        // Olduvai: bãi sỏi cuội xám ven suối, đất ướt sẫm sát mép nước
        float dz = abs(vW.z - (-2.4 + .5 * sin(vW.x * .13)));
        vec3 gv = mix(vec3(.42, .39, .35), vec3(.6, .55, .48), noise2(P * 9.)) * (.8 + .4 * noise2(P * 40.));
        c = mix(c, gv, uSite * (1. - smoothstep(1.7, 2.8, dz + (fbm(P * .8) - .5) * 1.2)));
        c *= 1. - uSite * .4 * (1. - smoothstep(1.4, 2.0, dz));
        diffuseColor.rgb = c;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        float e = .02, k0 = fbm(vW.xz * 4.), kx = fbm((vW.xz + vec2(e, 0.)) * 4.), kz = fbm((vW.xz + vec2(0., e)) * 4.);
        vec3 gr = vec3(kx - k0, 0., kz - k0) / e * .05;
        normal = normalize(normal - (viewMatrix * vec4(gr, 0.)).xyz);`);
  };
  const ground = new THREE.Mesh(geo, groundMat);
  ground.receiveShadow = true; g.add(ground);

  /* ---------- cỏ: mỗi búi 9 lá cong, nhân bản hàng nghìn búi, lay theo gió ---------- */
  const blades = [];
  const BR = rng(3);
  for (let b = 0; b < 9; b++) {
    const h = 0.16 + BR() * 0.32, w = 0.007 + BR() * 0.006, bend = 0.15 + BR() * 0.35, a = BR() * Math.PI * 2;
    const ox = (BR() - 0.5) * 0.12, oz = (BR() - 0.5) * 0.12, segs = 4, pos = [], nor = [], colr = [];
    const root = new THREE.Color('#8c7340'), tip = new THREE.Color(BR() < 0.3 ? '#f2e2ae' : '#e4c47a');
    const P = i => { const t = i / segs; return [t, h * t, bend * h * t * t, w * (1 - t * 0.92)]; };
    for (let i = 0; i < segs; i++) {
      const [t0, y0, z0, w0] = P(i), [t1, y1, z1, w1] = P(i + 1);
      const quad = [[-w0, y0, z0], [w0, y0, z0], [w1, y1, z1], [-w0, y0, z0], [w1, y1, z1], [-w1, y1, z1]];
      const ts = [t0, t0, t1, t0, t1, t1];
      quad.forEach(([x, y, z], k) => {
        const c = Math.cos(a), s = Math.sin(a);
        pos.push(x * c + z * s + ox, y, -x * s + z * c + oz); nor.push(0.25 * s, 0.95, 0.25 * c);
        const cc = root.clone().lerp(tip, Math.pow(ts[k], 0.7)); colr.push(cc.r, cc.g, cc.b);
      });
    }
    const bg = new THREE.BufferGeometry();
    bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    bg.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    bg.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3));
    blades.push(bg);
  }
  const tuft = merge(blades);
  const uTime = { value: 0 };
  const grassMat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.9 });
  grassMat.onBeforeCompile = sh => {
    sh.uniforms.uTime = uTime;
    sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>',
      `#include <begin_vertex>
       vec3 ip = instanceMatrix[3].xyz;
       float gust = .6 + .4 * sin(uTime * .35 + ip.x * .05);
       float w = (sin(uTime * 1.9 + ip.x * .37 + ip.z * .23) * .6 + sin(uTime * 3.1 + ip.z * .5) * .25) * gust * position.y * position.y;
       transformed.x += w * .45; transformed.z += w * .3;`);
  };
  const N = lite ? 3500 : 9000;
  const grass = new THREE.InstancedMesh(tuft, grassMat, N);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), v = new THREE.Vector3(), e = new THREE.Euler(), c = new THREE.Color();
  for (let i = 0; i < N; i++) {
    let x, z;
    do {
      if (R() < 0.75) { x = -45 + R() * 75; z = (R() < 0.5 ? -1 : 1) * (1.6 + Math.pow(R(), 1.6) * 28); }     // dày quanh đường đi
      else { const a = R() * Math.PI * 2, r = 20 + Math.pow(R(), 0.8) * 90; x = Math.cos(a) * r; z = Math.sin(a) * r; }
    } while (olduvai ? Math.abs(z - zc(x)) < 2.7 + R() * 0.9 || Math.hypot(x, z) < 1.8 : Math.abs(z) < 1.9 + R() * 0.6 && x > -36 && x < 14);
    e.set((R() - 0.5) * 0.2, R() * 6.28, (R() - 0.5) * 0.2); q.setFromEuler(e);
    const k = 0.7 + R() * 0.9 + Math.max(0, Math.hypot(x, z) - 30) * 0.01; s.set(k, k * (0.7 + R() * 0.6), k);
    m.compose(v.set(x, height(x, z) - 0.01, z), q, s); grass.setMatrixAt(i, m);
    grass.setColorAt(i, c.setHSL(0.12 + R() * 0.03, 0.2 + R() * 0.2, 0.82 + R() * 0.18));
  }
  grass.receiveShadow = true; g.add(grass);

  /* ---------- cây keo: thân cong, cành toả lên, tán dẹt gồm nhiều chùm lá ---------- */
  const bark = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
  const leafMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  const woodParts = [], leafParts = [];
  const limb = (a, b, r0, r1) => {
    const d = new THREE.Vector3().subVectors(b, a), len = d.length();
    const cg = new THREE.CylinderGeometry(r1, r0, len, 7, 2).translate(0, len / 2, 0);
    cg.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
    cg.translate(a.x, a.y, a.z);
    woodParts.push(paint(cg, new THREE.Color('#4a3a2c').multiplyScalar(0.85 + R() * 0.3)));
  };
  const leafGeo = new THREE.IcosahedronGeometry(1, 2);
  const acacia = (x, z, sc) => {
    const y = height(x, z), base = new THREE.Vector3(x, y - 0.1, z), lean = new THREE.Vector3((R() - 0.5) * 0.5, 1, (R() - 0.5) * 0.5).normalize();
    const top = base.clone().addScaledVector(lean, 2.2 * sc);
    limb(base, top, 0.17 * sc, 0.11 * sc);
    const crown = top.y + 1.1 * sc, spread = 2.4 * sc;
    for (let b = 0; b < 5; b++) {
      const ang = (b / 5) * Math.PI * 2 + R() * 0.8;
      const mid = top.clone().add(new THREE.Vector3(Math.cos(ang) * spread * 0.45, 0.6 * sc, Math.sin(ang) * spread * 0.45));
      limb(top, mid, 0.1 * sc, 0.06 * sc);
      const tip = new THREE.Vector3(top.x + Math.cos(ang) * spread * (0.8 + R() * 0.3), crown - R() * 0.2 * sc, top.z + Math.sin(ang) * spread * (0.8 + R() * 0.3));
      limb(mid, tip, 0.06 * sc, 0.025 * sc);
    }
    // tán: các chùm lá xếp thành đĩa dẹt, mặt dưới tối hơn
    const n = lite ? 22 : 40;
    for (let k = 0; k < n; k++) {
      const a = R() * Math.PI * 2, r = Math.sqrt(R()) * spread * 1.05;
      const lg = leafGeo.clone();
      lg.scale((0.55 + R() * 0.5) * sc, (0.16 + R() * 0.12) * sc, (0.55 + R() * 0.5) * sc);
      lg.translate(top.x + Math.cos(a) * r, crown + 0.15 * sc - (r / spread) * 0.25 * sc + (R() - 0.5) * 0.2 * sc, top.z + Math.sin(a) * r);
      const cc = new THREE.Color().setHSL(0.17 + R() * 0.05, 0.38 + R() * 0.15, 0.2 + R() * 0.1);
      const pa = lg.attributes.position, colr = new Float32Array(pa.count * 3);
      for (let i = 0; i < pa.count; i++) { const k2 = pa.getY(i) > crown ? 1.15 : 0.6; colr.set([cc.r * k2, cc.g * k2, cc.b * k2], i * 3); }
      lg.setAttribute('color', new THREE.BufferAttribute(colr, 3));
      leafParts.push(lg);
    }
  };
  acacia(-9, -8, 1.3); acacia(14, -16, 1.6); acacia(-30, 12, 1.2); acacia(5, 22, 1.4); acacia(-22, -26, 1.5);
  for (let i = 0; i < (lite ? 12 : 24); i++) { const a = R() * Math.PI * 2, r = 35 + R() * 120; acacia(Math.cos(a) * r, Math.sin(a) * r, 1.1 + R() * 1.0); }
  /* Hadar thời Lucy: cây bụi keo và Commiphora xen đồng cỏ, rừng sung ven sông Awash (theo phấn hoa hoá thạch) */
  const clump = (x, y, z, sx, sy, sz, h, sat, l) => {
    const lg = leafGeo.clone(); lg.scale(sx, sy, sz); lg.translate(x, y, z);
    const cc = new THREE.Color().setHSL(h, sat, l), pa = lg.attributes.position, colr = new Float32Array(pa.count * 3);
    for (let i = 0; i < pa.count; i++) { const k2 = pa.getY(i) > y ? 1.1 : 0.62; colr.set([cc.r * k2, cc.g * k2, cc.b * k2], i * 3); }
    lg.setAttribute('color', new THREE.BufferAttribute(colr, 3)); leafParts.push(lg);
  };
  const bush = (x, z, sc) => {                              // bụi thấp nhiều chùm, vài cành khô nhô ra
    const y = height(x, z);
    for (let k = 0; k < 5; k++) clump(x + (R() - 0.5) * 1.2 * sc, y + (0.35 + R() * 0.4) * sc, z + (R() - 0.5) * 1.2 * sc, (0.45 + R() * 0.3) * sc, (0.35 + R() * 0.2) * sc, (0.45 + R() * 0.3) * sc, 0.15 + R() * 0.07, 0.3 + R() * 0.15, 0.2 + R() * 0.08);
    for (let k = 0; k < 3; k++) { const a = R() * 6.28; limb(new THREE.Vector3(x, y, z), new THREE.Vector3(x + Math.cos(a) * 0.7 * sc, y + (0.9 + R() * 0.4) * sc, z + Math.sin(a) * 0.7 * sc), 0.03 * sc, 0.008 * sc); }
  };
  for (let i = 0; i < (lite ? 40 : 90); i++) {
    const x = -70 + R() * 130, z = (R() < 0.5 ? -1 : 1) * (6 + Math.pow(R(), 1.3) * 60);
    bush(x, z, 0.7 + R() * 0.9);
  }
  // dải rừng ven sông ở phía xa: tán tròn, xanh đậm hơn cây keo
  for (let i = 0; i < (lite ? 45 : 90); i++) {
    const x = -200 + i * (400 / (lite ? 45 : 90)) + (R() - 0.5) * 4, z = -95 - Math.sin(x * 0.02) * 12 + (R() - 0.5) * 10, y = height(x, z), sc = 3 + R() * 2.5;
    limb(new THREE.Vector3(x, y - 0.2, z), new THREE.Vector3(x, y + sc * 0.9, z), 0.18 * sc, 0.12 * sc);
    for (let k = 0; k < 3; k++) clump(x + (R() - 0.5) * sc, y + sc * (1.3 + R() * 0.4), z + (R() - 0.5) * sc, sc * (0.9 + R() * 0.4), sc * (0.7 + R() * 0.3), sc * (0.9 + R() * 0.4), 0.22 + R() * 0.05, 0.35, 0.16 + R() * 0.06);
  }
  const wood = new THREE.Mesh(merge(woodParts), bark), leaves = new THREE.Mesh(merge(leafParts), leafMat);
  wood.castShadow = leaves.castShadow = true; wood.receiveShadow = leaves.receiveShadow = true;
  g.add(wood, leaves);

  /* ---------- đá gồ ghề ---------- */
  const rockParts = [];
  const rockBase = new THREE.IcosahedronGeometry(1, lite ? 2 : 3);
  for (let i = 0; i < (lite ? 30 : 60); i++) {
    const a = R() * Math.PI * 2, r = 3 + R() * 45, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (olduvai ? Math.abs(z - zc(x)) < 2.4 || Math.hypot(x, z) < 2 : Math.abs(z) < 2.2 && x > -36 && x < 14) continue;
    const rg = rockBase.clone(), pa = rg.attributes.position, sd = R() * 100, size = 0.12 + Math.pow(R(), 2) * 0.6;
    for (let k = 0; k < pa.count; k++) {
      v.fromBufferAttribute(pa, k);
      const nn = 1 + 0.22 * Math.sin(v.x * 3.1 + sd) * Math.sin(v.y * 2.7 + sd * 1.3) * Math.sin(v.z * 3.3 + sd * 0.7) + 0.08 * Math.sin(v.x * 9 + v.z * 7 + sd);
      v.multiplyScalar(nn); v.y = v.y > 0 ? v.y * 0.65 : v.y * 0.3;               // đáy phẳng, lún vào đất
      pa.setXYZ(k, v.x, v.y, v.z);
    }
    rg.scale(size * (0.8 + R() * 0.5), size, size * (0.8 + R() * 0.5)).rotateY(R() * 6).translate(x, height(x, z) + 0.02, z);
    rockParts.push(paint(rg, new THREE.Color().setHSL(0.08, 0.08 + R() * 0.08, 0.38 + R() * 0.14)));
  }
  const rocks = new THREE.Mesh(merge(rockParts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }));
  rocks.castShadow = rocks.receiveShadow = true; g.add(rocks);

  /* ---------- Olduvai: dòng suối nông và bãi đá cuội (đá bazan, thạch anh: nguyên liệu ghè đá ở Olduvai) ---------- */
  let water = null;
  if (olduvai) {
    const cob = [], cb = new THREE.IcosahedronGeometry(1, 1);
    for (let i = 0; i < (lite ? 160 : 360); i++) {
      const x = (R() - 0.5) * 16, side = R() < 0.25 ? 0 : R() < 0.5 ? -1 : 1, z = zc(x) + (side ? side * (0.5 + R() * 1.9) : (R() - 0.5) * 1.4);
      const sz = 0.02 + Math.pow(R(), 2.6) * 0.08, cg = cb.clone(), pa = cg.attributes.position;
      for (let k = 0; k < pa.count; k++) { v.fromBufferAttribute(pa, k); v.multiplyScalar(1 + 0.08 * Math.sin(v.x * 5 + i) * Math.sin(v.z * 4 + i)); pa.setXYZ(k, v.x, v.y, v.z); }
      cg.scale(sz * (1 + R() * 0.5), sz * (0.5 + R() * 0.25), sz * (0.8 + R() * 0.4)).rotateY(R() * 6).translate(x, height(x, z) + sz * 0.25, z);
      smoothNormals(cg);                                    // cuội sông tròn nhẵn
      const kind = R(), cc = kind < 0.55 ? new THREE.Color().setHSL(0.08, 0.06, 0.22 + R() * 0.1) : kind < 0.9 ? new THREE.Color().setHSL(0.07, 0.15, 0.36 + R() * 0.12) : new THREE.Color().setHSL(0.1, 0.1, 0.55 + R() * 0.1);
      cob.push(paint(cg, cc));                                // bazan sẫm, đá nâu, thạch anh sáng
    }
    const cobbles = new THREE.Mesh(merge(cob), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }));
    cobbles.castShadow = cobbles.receiveShadow = true; g.add(cobbles);

    const wg = new THREE.PlaneGeometry(120, 3.8, 240, 4).rotateX(-Math.PI / 2), wp = wg.attributes.position;
    for (let i = 0; i < wp.count; i++) wp.setZ(i, wp.getZ(i) + zc(wp.getX(i)));
    const wMat = new THREE.MeshStandardMaterial({ color: '#2f3a2e', roughness: 0.1, transparent: true, opacity: 0.9 });
    wMat.onBeforeCompile = sh => {
      sh.uniforms.uTime = uTime;
      sh.vertexShader = 'varying vec3 vW;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vW = (modelMatrix * vec4(transformed, 1.)).xyz;');
      sh.fragmentShader = `#define OCT 2\nvarying vec3 vW; uniform float uTime;\n${NOISE}\n` + sh.fragmentShader
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          vec2 q = vW.xz * vec2(3., 6.) - vec2(uTime * 1.2, 0.);                  // gợn nước chảy theo dòng
          float e = .05, n0 = noise2(q), nx = noise2(q + vec2(e, 0.)), nz = noise2(q + vec2(0., e));
          normal = normalize(normal - (viewMatrix * vec4((nx - n0) / e * .06, 0., (nz - n0) / e * .06, 0.)).xyz);`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          float fr = pow(1. - abs(dot(normalize(vViewPosition), normal)), 3.);
          totalEmissiveRadiance += vec3(.5, .62, .75) * (.03 + .4 * fr);         // trời phản chiếu, mạnh dần ở góc nhìn xiên`);
    };
    water = new THREE.Mesh(wg, wMat); water.position.y = WATER; water.receiveShadow = true; g.add(water);
  }

  /* ---------- bụi tròn lơ lửng trong nắng ---------- */
  const dotCv = document.createElement('canvas'); dotCv.width = dotCv.height = 32;
  const dctx = dotCv.getContext('2d'), grd = dctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  dctx.fillStyle = grd; dctx.fillRect(0, 0, 32, 32);
  const DN = 160, dp = new Float32Array(DN * 3);
  for (let i = 0; i < DN; i++) dp.set([(R() - 0.5) * 14, 0.2 + R() * 1.8, (R() - 0.5) * 8], i * 3);
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3));
  const dust = new THREE.Points(dg, new THREE.PointsMaterial({ color: '#fff0c8', size: 0.025, map: new THREE.CanvasTexture(dotCv), transparent: true, opacity: 0.6, depthWrite: false }));
  g.add(dust);

  /* ---------- ánh sáng: nắng chiều ấm, bầu trời xanh dịu ---------- */
  const hemi = new THREE.HemisphereLight('#d6e2ff', '#b08a58', 1.45);
  const sunL = new THREE.DirectionalLight('#ffd6a3', 3.2);
  sunL.castShadow = true;
  sunL.shadow.mapSize.set(lite ? 1024 : 2048, lite ? 1024 : 2048);
  Object.assign(sunL.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 90 });
  sunL.shadow.bias = -0.0004; sunL.shadow.normalBias = 0.02;
  g.add(hemi, sunL, sunL.target);

  return {
    group: g, height, stream: zc, water: WATER,
    fog: new THREE.FogExp2('#ecd3a8', 0.0065),
    /* t: thời gian phim; focus: điểm cần đổ bóng rõ (nhân vật) */
    update(t, focus) {
      uTime.value = t;
      dust.position.set(focus.x + Math.sin(t * 0.1) * 0.5, Math.sin(t * 0.3) * 0.1, focus.z);
      sunL.position.copy(focus).addScaledVector(sunDir, 45); sunL.target.position.copy(focus);
    },
  };
}

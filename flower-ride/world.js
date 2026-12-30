/* Dựng cánh đồng hoa: đồi cỏ, đường đất hai vệt bánh xe, hoa nở kín hai bên đường (mỗi đoạn một loài),
   thảm hoa trải xa tới chân núi, cây cô đơn có xích đu, hàng rào gỗ, ghế đá, mây, bướm và đom đóm. */
import * as THREE from 'three';
import { GEO, mat, Chunks } from './build.js';
import { plantTrees } from './trees.js';
import { height, noise, rng, EDGES, ROADS, SPUR_ENDS, NODE_POS, roadDist, roadsNear, PLAZAS, JUNC_R, nearestEdge, THEMES, HILL, PLACES } from './map.js';

const PI = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z);
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const r = rng(5281);
const pick = a => a[Math.floor(r() * a.length)];
const U = { uTime: { value: 0 }, uRider: { value: new THREE.Vector3(0, -999, 0) } };
/* mùa và thời tiết: weather.js đổi các giá trị này, mọi vật liệu cùng đọc chung
   uWind: độ mạnh gió · uTint: nhân màu cỏ · uSnow: tuyết phủ · uAutumn: lá vàng đỏ · uWinter: cây trơ, hoa héo */
export const NATURE = { uWind: { value: 1 }, uTint: { value: new THREE.Color(1, 1, 1) }, uSnow: { value: 0 }, uAutumn: { value: 0 }, uWinter: { value: 0 } };
export const NATURE_HEAD = 'uniform float uWind, uSnow, uAutumn, uWinter;\nuniform vec3 uTint;\n';
const natureUniforms = sh => Object.assign(sh.uniforms, NATURE);
/* đồ vật (gỗ, cột): bề mặt có vân cũ, sứt sẹo như gỗ sơn lâu năm; tuyết đọng mặt trên */
function weathered(m, photos) {
  m.onBeforeCompile = sh => {
    natureUniforms(sh); sh.uniforms.uDet = { value: photos.asphalt };
    sh.vertexShader = 'varying vec3 vWN;\nvarying vec3 vWP;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.)).xyz;\nvWN = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader = NATURE_HEAD + 'uniform sampler2D uDet;\nvarying vec3 vWN;\nvarying vec3 vWP;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      { float av = textureLod(uDet, vec2(.5), 9.).g, a = texture2D(uDet, vec2((vWP.x + vWP.z) * .22, vWP.y * 1.9)).g / av, b = texture2D(uDet, vec2(vWP.x - vWP.z, vWP.y) * .9 + .3).g / av;
        diffuseColor.rgb *= mix(vec3(.62, .56, .48), vec3(1.02), clamp(a * b * 1.05 - .1, 0., 1.)); }
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.74, .80, .88), uSnow * smoothstep(.35, .8, vWN.y));`);
  };
  return m;
}

/* vật liệu hoa: đung đưa theo gió, ngả ra khi xe đi qua; mỗi bông lấy một trong 4 kiểu trong dải ảnh */
function flowerMat(tex, a2c) {
  const m = new THREE.MeshLambertMaterial({ map: tex, alphaTest: .45, alphaToCoverage: a2c });
  m.onBeforeCompile = sh => {
    sh.uniforms.uTime = U.uTime; sh.uniforms.uRider = U.uRider; natureUniforms(sh);
    sh.vertexShader = NATURE_HEAD + 'uniform float uTime;\nuniform vec3 uRider;\nattribute float aVar;\nvarying float vFy;\n' + sh.vertexShader
      .replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_MAP\nvMapUv.x = (clamp(uv.x, .012, .988) + aVar) * .25;\nvFy = uv.y;\n#endif')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 ip = instanceMatrix[3].xyz;
        float hk = position.y * position.y;
        float sw = (sin(uTime * 1.7 * (.7 + uWind * .3) + ip.x * .13 + ip.z * .09) * .1 + sin(uTime * 3.3 + ip.x * .7 + ip.z * .4) * .035) * uWind + (uWind - 1.) * .05;
        vec2 wv = vec2(sw, sw * .45);
        vec2 dd = ip.xz - uRider.xz; float dl = length(dd);
        if (dl < 1.7 && abs(ip.y - uRider.y) < 3.) wv += normalize(dd + 1e-4) * (1.7 - dl) * .6;
        float s2 = dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz);
        transformed += transpose(mat3(instanceMatrix)) * vec3(wv.x, 0., wv.y) / s2 * hk;
        transformed.y -= length(wv) * hk * .2 / sqrt(s2);
        transformed.y *= 1. - uWinter * .45;`);
    sh.fragmentShader = NATURE_HEAD + 'varying float vFy;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      { vec2 dx = dFdx(vMapUv * vec2(2048., 512.)), dy = dFdy(vMapUv * vec2(2048., 512.)); float lod = max(0., .5 * log2(max(dot(dx, dx), dot(dy, dy))));
        diffuseColor.a = min(1., diffuseColor.a * (1. + lod * .3)); }                      // ở xa ảnh thu nhỏ làm hoa mỏng đi: bù lại cho đầy
      diffuseColor.rgb *= 1.5 * mix(.42, 1., smoothstep(0., .5, vFy));                       // gốc cây khuất nắng nên sẫm
      { float l = dot(diffuseColor.rgb, vec3(.3, .59, .11));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(l) * vec3(1.15, .92, .62), uAutumn * .4);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.74, .80, .88), uWinter * .55); }`);
  };
  return m;
}
/* hai mặt phẳng cắt chéo, mỗi mặt dựng cả hai chiều (để khỏi bị tối mặt sau), gốc ở chân, pháp tuyến hướng lên để sáng đều */
const QUAD = (() => {
  const a = new THREE.PlaneGeometry(1, 1).translate(0, .5, 0), b = a.clone().rotateY(PI / 2);
  const g = new THREE.BufferGeometry(), pos = [], uv = [], idx = [];
  [a, b].forEach((q, k) => {
    pos.push(...q.attributes.position.array); uv.push(...q.attributes.uv.array);
    const ix = Array.from(q.index.array, i => i + k * 4); idx.push(...ix);
    for (let i = 0; i < ix.length; i += 3) idx.push(ix[i], ix[i + 2], ix[i + 1]);
  });
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(8).fill([0, 1, 0]).flat(), 3)); g.setIndex(idx);
  return g;
})();


/* ---------- mặt đất: ảnh thảm cỏ thật, nhuộm sắc theo từng vùng; thửa hoa phía xa tính ngay trong shader nên sắc nét ---------- */
const PARCEL = ['#e8c21c', '#c93a2c', '#8a6cc8', '#e58bb4', '#efeee4', '#e07a20', '#d98ab0', '#eaa616', '#a648b0', '#e8604e'].map(c => new THREE.Color(c));
const GROUND = `uniform sampler2D uDet, uNor; varying vec3 vWP;
  vec3 rel(vec2 p) { return texture2D(uDet, p).rgb / textureLod(uDet, vec2(.5), 9.).rgb; }`;
const WP_VERT = ['#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.)).xyz;'];
function groundMat(photos, snowAmt) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uDet: { value: photos.grass }, uNor: { value: photos['grass-n'] }, uPal: { value: PARCEL } }); natureUniforms(sh);
    sh.vertexShader = 'attribute vec4 aCar;\nattribute float aPar;\nvarying vec4 vCar;\nvarying float vPar;\nvarying vec3 vWP;\n' + sh.vertexShader.replace(...WP_VERT).replace('#include <begin_vertex>', '#include <begin_vertex>\nvCar = aCar; vPar = aPar;');
    sh.fragmentShader = NATURE_HEAD + GROUND + `varying vec4 vCar; varying float vPar; uniform vec3 uPal[10];
      float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    ` + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      { vec2 q = vWP.xz; float far = length(vWP - cameraPosition);
        vec3 a = rel(q / 2.6), b = rel(vec2(q.x * .6 - q.y * .8, q.x * .8 + q.y * .6) / 9.1), w = rel(q / 61.);
        vec3 d = mix(a * mix(vec3(1.), b, .6), b * mix(vec3(1.), w, .7), smoothstep(20., 160., far));
        diffuseColor.rgb *= d;
        // hoa nhìn từ xa hòa thành thảm màu; lại gần thì thấy cỏ và gốc hoa
        float sp = .55 + .5 * a.g * b.g;
        diffuseColor.rgb = mix(diffuseColor.rgb, vCar.rgb * sp, vCar.a * smoothstep(12., 70., far) * (1. - uWinter * .7));
        if (vPar > .01) {
          vec2 rg = floor(q / 420.); float an = (h2(rg) - .5) * 1.2, ca = cos(an), sa = sin(an); vec2 u = vec2(q.x * ca - q.y * sa, q.x * sa + q.y * ca), c = floor(u / vec2(95., 48.)), f = u - c * vec2(95., 48.);
          float h = h2(c + rg * 17.), e = min(min(f.x, 95. - f.x), min(f.y, 48. - f.y));
          if (h < .7) {
            float pw = fwidth(u.y), row = mix(smoothstep(.22, .5, abs(fract(u.y / 2.4) - .5) * 1.6), .72, smoothstep(.5, 1.6, pw));   // luống hoa, giữa là rãnh cỏ
            vec3 pc = uPal[int(h2(c + 31.) * 9.99)] * mix(.8, 1.12, h2(c + 7.));
            diffuseColor.rgb = mix(diffuseColor.rgb, pc * sp, row * smoothstep(1., 3.5 + pw, e) * vPar * (1. - uWinter * .7));
          } else diffuseColor.rgb *= mix(vec3(.8, .9, .8), vec3(1.25, 1.15, .8), h2(c + 3.));
        }
        diffuseColor.rgb *= uTint;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.74, .80, .88), uSnow * ${snowAmt.toFixed(2)} * clamp(.55 + .45 * a.g, 0., 1.)); }`)
      .replace('#include <normal_fragment_maps>', `{ vec3 t = texture2D(uNor, vWP.xz / 2.6).xyz * 2. - 1.; float k = .8 * (1. - smoothstep(10., 60., length(vWP - cameraPosition))); normal = normalize(normal + (viewMatrix * vec4(t.x, 0., -t.y, 0.)).xyz * k); }`);
  };
  return m;
}
/* đường đất: hai vệt bánh nén chặt, giữa và hai mép cỏ mọc lấn không đều, đất loang chỗ đậm chỗ nhạt, lẫn sỏi
   uv.x: vị trí ngang (-.5 tới .5 là lòng đường) · uv.y: 1 là sân đất ở ngã rẽ */
function dirtMat(photos) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uDet: { value: photos.asphalt }, uNor: { value: photos['asphalt-n'] }, uGr: { value: photos.grass } }); natureUniforms(sh);
    sh.vertexShader = 'varying vec2 vR;\nvarying vec3 vWP;\n' + sh.vertexShader.replace(...WP_VERT).replace('#include <begin_vertex>', '#include <begin_vertex>\nvR = uv;');
    sh.fragmentShader = NATURE_HEAD + GROUND + 'uniform sampler2D uGr; varying vec2 vR; float gk;\n' + sh.fragmentShader.replace('#include <color_fragment>', `
      { vec2 q = vWP.xz; vec3 gr = texture2D(uGr, q / 2.6).rgb, ga = textureLod(uGr, vec2(.5), 9.).rgb;
        float n1 = rel(q / 3.1).g, n2 = rel(q.yx / 1.05 + .3).g, n3 = texture2D(uGr, q / 23.).g / ga.g, n4 = texture2D(uGr, q / 5.3 + .4).g / ga.g, au = abs(vR.x);
        float ns = (n3 - 1.) * .55 + (n4 - 1.) * .3 + (gr.g / ga.g - 1.) * .22;
        if (au > .57 + ns * .16) discard;
        float road = 1. - vR.y, rut = exp(-pow((au - .27) / .11, 2.)) * road;
        gk = max((1. - smoothstep(.02, .13, au + ns * .11 - .02)) * road, smoothstep(.42, .55, au - ns * .12));
        vec3 c = mix(vec3(.30, .20, .115), vec3(.47, .345, .215), clamp(.5 + ns * 1.1, 0., 1.));
        c = mix(c, vec3(.54, .42, .285), rut * .55) * mix(1., n1, .75) * mix(1., n2, .55);
        c = mix(c, vec3(.60, .54, .46), smoothstep(1.28, 1.6, n2 * n4) * .55 * (1. - rut * .6));        // sỏi
        c = mix(c, vec3(.17, .245, .075) * gr / ga * uTint, gk);
        diffuseColor.rgb = c * mix(vec3(1.), uTint, .4);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.74, .80, .88), uSnow * mix(.62, .92, gk) * (1. - rut * .55) * clamp(.4 + .6 * n1, 0., 1.)); }`)
      .replace('#include <normal_fragment_maps>', `{ vec3 t = texture2D(uNor, vWP.xz / 1.05).xyz * 2. - 1.; float k = .55 * (1. - gk) * (1. - smoothstep(8., 45., length(vWP - cameraPosition))); normal = normalize(normal + (viewMatrix * vec4(t.x, 0., -t.y, 0.)).xyz * k); }`);
  };
  return m;
}

/* ---------- cây, đồ gỗ ---------- */
const blockers = [];
const blockAt = (x, z, hw, y0, y1) => blockers.push({ x, z, ry: 0, hw, hd: hw, y0, y1 });
/* ---------- cảnh chính ---------- */
export function buildWorld(scene, { mobile, photos }) {
  blockers.length = 0;
  const mats = {
    solid: weathered(new THREE.MeshLambertMaterial({ vertexColors: true }), photos),
    road: dirtMat(photos),
  };
  const ch = new Chunks(160);
  const BAND = mobile ? 11 : 16;

  /* ---------- mặt đất: cỏ, dưới chân hoa ngả màu hoa, xa xa là những thảm hoa lớn ---------- */
  const grassA = new THREE.Color('#76994a'), grassB = new THREE.Color('#577f38'), dryC = new THREE.Color('#a3a45a'), mtn = new THREE.Color('#4c6b42');
  const carpetC = {}; for (const k in THEMES) carpetC[k] = new THREE.Color(THEMES[k].carpet);
  function carpetK(x, z, d) {
    const n = noise(x * .008 + 3, z * .008 - 2);
    const far = smooth(.48, .6, n) * (1 - smooth(220, 340, d)) * .92;
    return Math.max(.8 * (1 - smooth(BAND, BAND + 14, d)), far);
  }
  function terrain(x0, x1, z0, z1, step, hole) {
    const nx = Math.round((x1 - x0) / step), nz = Math.round((z1 - z0) / step);
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, nx, nz).rotateX(-PI / 2).translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
    const p = g.attributes.position, col = new Float32Array(p.count * 3), car = new Float32Array(p.count * 4), par = new Float32Array(p.count), c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i); let h = height(x, z);
      if (hole && x > hole[0] && x < hole[1] && z > hole[2] && z < hole[3]) h -= 6;
      p.setY(i, h);
      const n = noise(x * .05, z * .05), n2 = noise(x * .17 + 9, z * .17);
      c.copy(grassA).lerp(grassB, n * .7).lerp(dryC, Math.max(0, n2 - .6) * 1.2);
      const rr = Math.hypot(x, z * 1.15), plain = 1 - smooth(1500, 1800, rr);
      if (!hole && rr < 1000) { const ne = nearestEdge(x, z), cc = carpetC[ne.e.theme]; car.set([cc.r, cc.g, cc.b, carpetK(x, z, ne.d)], i * 4); par[i] = smooth(50, 95, ne.d); }
      else par[i] = plain;
      par[i] *= 1 - smooth(16, 30, h);
      if (h > 20) c.lerp(mtn, Math.min(1, (h - 20) / 40));
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aCar', new THREE.BufferAttribute(car, 4)); g.setAttribute('aPar', new THREE.BufferAttribute(par, 1)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, groundMat(photos, hole ? .6 : .9)); m.receiveShadow = true; m.matrixAutoUpdate = false;
    return m;
  }
  const IN = [-900, 900, -780, 780];
  scene.add(terrain(IN[0], IN[1], IN[2], IN[3], mobile ? 6 : 4.5, null));
  scene.add(terrain(-3600, 3600, -3600, 3600, mobile ? 60 : 36, [IN[0] + 45, IN[1] - 45, IN[2] + 45, IN[3] - 45]));

  /* ---------- đường đất ---------- */
  const yardR = id => id[0] === 'X' ? 7.5 : id[0] === 'J' ? JUNC_R + .9 : 3.4;
  for (const e of EDGES) {
    const n = Math.ceil(e.len / 2), lift = .07 + e.i * .0006, W = .74, [A, B] = [NODE_POS[e.a], NODE_POS[e.b]];
    let prev = null;
    for (let k = 0; k <= n; k++) {
      const t = k / n, p = e.curve.getPointAt(t), tg = e.curve.getTangentAt(t), y = height(p.x, p.z) + lift, at = a => V(p.x - tg.z * e.w * a, y, p.z + tg.x * e.w * a);
      const yk = Math.max(1 - smooth(yardR(e.a) - 1.5, yardR(e.a) + 2.5, Math.hypot(p.x - A[0], p.z - A[1])), 1 - smooth(yardR(e.b) - 1.5, yardR(e.b) + 2.5, Math.hypot(p.x - B[0], p.z - B[1])));
      const row = [at(-W), at(0), at(W), yk];
      if (prev) for (const j of [0, 1]) ch.at(p.x, p.z, 'road').quad(prev[j], prev[j + 1], row[j + 1], row[j], '#ffffff', [(j - 1) * W, prev[3], j * W, prev[3], j * W, yk, (j - 1) * W, yk]);
      prev = row;
    }
  }
  for (const id in NODE_POS) {                                  // sân đất tròn ở ngã rẽ và cuối lối hoa
    const [x, z] = NODE_POS[id], R0 = yardR(id) * 1.12, y0 = height(x, z), B = ch.at(x, z, 'road'), P2 = (a, q) => V(x + Math.cos(a) * R0 * q, y0 + .062, z + Math.sin(a) * R0 * q);
    for (let i = 0; i < 28; i++) { const a = i / 28 * PI * 2, b = (i + 1) / 28 * PI * 2;
      B.quad(P2(a, 0), P2(a, .5), P2(b, .5), P2(b, 0), '#ffffff', [0, 1, .32, 1, .32, 1, 0, 1]); B.quad(P2(a, .5), P2(a, 1), P2(b, 1), P2(b, .5), '#ffffff', [.32, 1, .66, 1, .66, 1, .32, 1]); }
  }

  /* ---------- đồ vật bên đường: ghế, biển gỗ, hàng rào; giữ chỗ để hoa không mọc đè ---------- */
  const keep = PLAZAS.filter(p => p.r === JUNC_R).map(p => [p.x, p.z, JUNC_R + 1.2]);
  const free = (x, z) => keep.every(k => (k[0] - x) ** 2 + (k[1] - z) ** 2 > k[2] * k[2]);
  for (const pl of PLACES) {
    if (pl.id === 'doi') continue;
    const e = ROADS.find(e => e.theme === pl.id), t = .5, p = e.curve.getPointAt(t), tg = e.curve.getTangentAt(t);
    const side = 1, ox = -tg.z * side, oz = tg.x * side, ry = Math.atan2(-ox, -oz);
    // ghế gỗ quay ra đường
    const bx = p.x + ox * (3.6 / 2 + 1.4), bz = p.z + oz * (3.6 / 2 + 1.4), by = height(bx, bz), B = ch.at(bx, bz), T = mat(bx, by, bz, 1, 1, 1, ry);
    const put = (g, x, y, z, sx, sy, sz, c, rx = 0) => B.add(g, T.clone().multiply(mat(x, y, z, sx, sy, sz, 0, rx)), c);
    put(GEO.box, 0, .45, 0, 1.8, .08, .45, '#9a6b42'); put(GEO.box, 0, .8, -.24, 1.8, .4, .06, '#9a6b42', -.15);
    for (const sx of [-.75, .75]) put(GEO.box, sx, .22, 0, .08, .45, .4, '#6e4a2e');
    keep.push([bx, bz, 1.8]);
    // biển gỗ tên cánh đồng
    const sx2 = p.x - ox * (3.6 / 2 + .9) + tg.x * 3, sz2 = p.z - oz * (3.6 / 2 + .9) + tg.z * 3, sy = height(sx2, sz2), S = ch.at(sx2, sz2);
    S.add(GEO.box, mat(sx2, sy + .8, sz2, .1, 1.6, .1), '#6e4a2e');
    S.add(GEO.box, mat(sx2, sy + 1.45, sz2, 1.2, .5, .06, Math.atan2(tg.x, tg.z) + PI / 2), '#b88a5a');
    S.add(GEO.box, mat(sx2, sy + 1.45, sz2, .9, .12, .07, Math.atan2(tg.x, tg.z) + PI / 2), THEMES[pl.id].carpet);
    keep.push([sx2, sz2, 1]);
  }
  /* hàng rào gỗ trắng hai bên mọi con đường và vòng quanh sân cuối lối rẽ; hở ở chỗ giao với đường khác */
  const FSTEP = mobile ? 3 : 2.4, RAILS = mobile ? [.62] : [.35, .72];
  const gapAt = (x, z, own) => roadsNear(x, z).some(r => r.e !== own && r.d < r.e.w / 2 + .25);
  function fence(pts, own, skip) {
    let prev = null;
    for (const [x, z] of pts) {
      if (gapAt(x, z, own) || (skip && skip(x, z))) { prev = null; continue; }
      const y = height(x, z), B = ch.at(x, z);
      B.add(GEO.box, mat(x, y + .45, z, .1, .9, .1), '#f1ead8');
      if (prev) for (const hy of RAILS) { const a = V(prev[0], prev[1] + hy, prev[2]), b = V(x, y + hy, z), d = b.clone().sub(a);
        B.add(GEO.box, mat((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2, .05, .07, d.length(), Math.atan2(d.x, d.z), -Math.atan2(d.y, Math.hypot(d.x, d.z))), '#f1ead8'); }
      prev = [x, y, z];
    }
  }
  const nearClearing = (x, z) => SPUR_ENDS.some(sp => Math.hypot(x - sp.x, z - sp.z) < 7.6) || PLAZAS.some(p => p.r === JUNC_R && Math.hypot(x - p.x, z - p.z) < JUNC_R + .6);
  for (const e of EDGES) for (const side of [-1, 1]) {
    const n = Math.ceil(e.len / FSTEP), pts = [], off = e.w / 2 + .25;
    for (let k = 0; k <= n; k++) { const t = k / n, p = e.curve.getPointAt(t), tg = e.curve.getTangentAt(t); pts.push([p.x - tg.z * off * side, p.z + tg.x * off * side]); }
    fence(pts, e, nearClearing);
  }
  for (const sp of SPUR_ENDS) {
    const pts = [], N = Math.ceil(2 * PI * 7.3 / FSTEP);
    for (let k = 0; k <= N; k++) { const a = k / N * PI * 2; pts.push([sp.x + Math.cos(a) * 7.3, sp.z + Math.sin(a) * 7.3]); }
    fence(pts, null, null);
  }

  /* ---------- cột đèn đường dọc các con đường chính: ban ngày tắt, tối thì sáng vàng ấm ---------- */
  const GLOW = (() => {                                    // chấm sáng tròn, mờ dần ra mép
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.25, 'rgba(255,255,255,.75)'); gr.addColorStop(.6, 'rgba(255,255,255,.18)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const lamps = [];
  for (const e of EDGES) if (e.main) {
    const off = e.w / 2 + .7;
    for (let s = 14; s < e.len - 8; s += 36) {
      const t = s / e.len, p = e.curve.getPointAt(t), tg = e.curve.getTangentAt(t), side = lamps.length % 2 ? 1 : -1;
      const x = p.x - tg.z * off * side, z = p.z + tg.x * off * side;
      if (gapAt(x, z, e) || nearClearing(x, z)) continue;
      const y = height(x, z), B = ch.at(x, z), ax = tg.z * side, az = -tg.x * side;     // tay đèn vươn ra giữa đường
      B.add(GEO.cyl, mat(x, y + 1.7, z, .11, 3.4, .11), '#3b4639');
      B.add(GEO.cyl, mat(x, y + .12, z, .22, .24, .22), '#3b4639');
      B.add(GEO.box, mat(x + ax * .45, y + 3.38, z + az * .45, .06, .06, .95, Math.atan2(ax, az)), '#3b4639');
      B.add(GEO.cone4, mat(x + ax * .9, y + 3.3, z + az * .9, .34, .2, .34, PI / 4), '#2f3830');
      lamps.push(new THREE.Vector3(x + ax * .9, y + 3.16, z + az * .9));
      keep.push([x, z, .9]);
    }
  }
  // bóng đèn: ban ngày màu kính trắng đục, tối thì vàng rực
  const bulbM = new THREE.MeshBasicMaterial({ color: '#e9e6dc', toneMapped: false });
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(.13, 10, 8), bulbM, lamps.length);
  lamps.forEach((v, i) => bulbs.setMatrixAt(i, new THREE.Matrix4().makeTranslation(v.x, v.y, v.z))); scene.add(bulbs);
  // quầng sáng quanh bóng và vũng sáng trên mặt đường
  const haloG = new THREE.BufferGeometry().setFromPoints(lamps);
  const haloM = new THREE.PointsMaterial({ map: GLOW, color: '#ffc964', size: 2.6, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const halos = new THREE.Points(haloG, haloM); halos.visible = false; scene.add(halos);
  const poolM = new THREE.MeshBasicMaterial({ map: GLOW, color: '#ffb84a', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4 });
  const pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(9, 9).rotateX(-PI / 2), poolM, lamps.length);
  lamps.forEach((v, i) => pools.setMatrixAt(i, new THREE.Matrix4().makeTranslation(v.x, height(v.x, v.z) + .14, v.z))); pools.visible = false; scene.add(pools);
  // vài bóng đèn thật đi theo người đạp xe để rọi sáng xe, rào và hoa gần đó
  const lampLights = [0, 1, 2].map(() => { const L = new THREE.PointLight('#ffc070', 0, 16, 1.6); L.visible = false; scene.add(L); return L; });
  let lampT = 0;
  /* cuối mỗi lối rẽ: khoảng sân nhỏ giữa ruộng hoa, ghế gỗ, khung ảnh gỗ và cột biển hình trái tim */
  for (const sp of SPUR_ENDS) {
    const { x, z } = sp, y = height(x, z), B = ch.at(x, z), ry = sp.dir;
    const T = mat(x, y, z, 1, 1, 1, ry), put = (g, a, b, c, sx, sy, sz, col, rx = 0, rz = 0) => B.add(g, T.clone().multiply(mat(a, b, c, sx, sy, sz, 0, rx, rz)), col);
    // ghế quay lưng về phía lối vào, nhìn ra ruộng hoa
    put(GEO.box, 0, .45, 6.3, 1.8, .08, .45, '#9a6b42'); put(GEO.box, 0, .8, 6.06, 1.8, .4, .06, '#9a6b42', .15);
    for (const k of [-.75, .75]) put(GEO.box, k, .22, 6.3, .08, .45, .4, '#6e4a2e');
    // khung ảnh gỗ lớn để đứng chụp hình
    for (const k of [-1.3, 1.3]) put(GEO.box, -6.3, 1.2, k, .14, 2.4, .14, '#f1ead8');
    put(GEO.box, -6.3, 2.4, 0, .14, .14, 2.74, '#f1ead8'); put(GEO.box, -6.3, .55, 0, .1, .1, 2.6, '#f1ead8');
    put(GEO.sphere, -6.3, 2.75, 0, .05, .22, .22, '#ef7fa0');
    // cột biển có trái tim
    put(GEO.box, 5.4, .9, 3.4, .1, 1.8, .1, '#6e4a2e');
    put(GEO.sphere, 5.4, 1.85, 3.48, .06, .16, .16, '#e9564a'); put(GEO.sphere, 5.4, 1.85, 3.3, .06, .16, .16, '#e9564a'); put(GEO.cone4, 5.4, 1.7, 3.39, .2, .22, .2, '#e9564a', PI);
    keep.push([x, z, 8]);
  }

  /* cây cô đơn trên đồi, có xích đu */
  const swing = new THREE.Group(), trees = [];
  {
    const x = HILL.x, z = HILL.z, y = height(x, z);
    trees.push({ x, y, z, h: 15, kind: 0 });
    blockAt(x, z, 6, y + 6, y + 12); blockAt(x, z, .8, y - 1, y + 6);
    swing.position.set(x + 3.6, y + 5.5, z);
    const lam = c => new THREE.MeshLambertMaterial({ color: c });
    for (const s of [-.35, .35]) { const rope = new THREE.Mesh(GEO.cyl, lam('#d8c8a0')); rope.scale.set(.02, 4.6, .02); rope.position.set(0, -2.3, s); swing.add(rope); }
    const seat = new THREE.Mesh(GEO.box, lam('#9a6b42')); seat.scale.set(.4, .06, .9); seat.position.y = -4.6; seat.castShadow = true; swing.add(seat);
    scene.add(swing);
    keep.push([x, z, 7], [x + 3.6, z, 2]);
  }

  /* ---------- hoa ---------- */
  const buckets = new Map(), RR = rng(77);
  function addF(theme, x, z, sc) {
    if (!free(x, z)) return;
    const k = theme + ':' + Math.floor(x / 70) + ':' + Math.floor(z / 70);
    let b = buckets.get(k); if (!b) { b = { theme, a: [] }; buckets.set(k, b); }
    b.a.push(x, height(x, z) - .04, z, RR() * PI * 2, sc, Math.floor(RR() * 4), .88 + RR() * .26, RR() - .5, RR() - .5);
  }
  const DENS = mobile ? .85 : 1.7;
  for (const e of EDGES) {
    const th = THEMES[e.theme];
    for (let s = 0; s < e.len; s += 1) {
      const t = s / e.len, p = e.curve.getPointAt(t), tg = e.curve.getTangentAt(t);
      for (const side of [-1, 1]) {
        const cnt = Math.floor(DENS * BAND * .62 + RR());
        for (let i = 0; i < cnt; i++) {
          const o = e.w / 2 + (th.h > 1.2 ? 1.8 : .3) + BAND * Math.pow(RR(), 1.5), j = RR() - .5;
          const x = p.x - tg.z * side * o + tg.x * j, z = p.z + tg.x * side * o + tg.z * j;
          if (roadDist(x, z) < .25) continue;
          const g = RR() < .28, kind = !g ? e.theme : RR() < .45 ? 'wild' : 'grass';   // lẫn cỏ xanh và hoa dại đủ màu
          addF(kind, x, z, (kind === 'wild' ? .78 : g ? .5 : th.h) * (.75 + RR() * .5) * (1 - (o - e.w / 2) / BAND * .25));
        }
        for (let i = 0; i < (mobile ? 2 : 5); i++) {               // cỏ mọc ven đường, chen dưới chân rào
          const o = e.w / 2 + .02 + RR() * RR() * 1.7, j = RR() - .5, x = p.x - tg.z * side * o + tg.x * j, z = p.z + tg.x * side * o + tg.z * j;
          if (roadDist(x, z) > .02) addF(RR() < .1 ? 'wild' : 'grass', x, z, .2 + RR() * .28);
        }
        if (!mobile) for (let i = 0; i < 4; i++) {          // thảm hoa lan ra xa hơn, theo từng mảng
          const o = e.w / 2 + BAND + RR() * 45, j = RR() - .5;
          const x = p.x - tg.z * side * o + tg.x * j, z = p.z + tg.x * side * o + tg.z * j;
          const ne = nearestEdge(x, z);
          if (carpetK(x, z, ne.d) < .35 || roadDist(x, z) < .3) continue;
          addF(ne.e.theme, x, z, THEMES[ne.e.theme].h * (.7 + RR() * .5));
        }
      }
    }
  }
  const fmats = {};
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sv = new THREE.Vector3(), pv = new THREE.Vector3(), cc = new THREE.Color(), Y = V(0, 1, 0);
  const flowers = [];
  for (const b of buckets.values()) {
    if (!fmats[b.theme]) fmats[b.theme] = flowerMat(photos.flowers[b.theme], true);
    const n = b.a.length / 9, geo = QUAD.clone(), vars = new Float32Array(n);
    const im = new THREE.InstancedMesh(geo, fmats[b.theme], n);
    for (let i = 0; i < n; i++) {
      const o = i * 9, s = b.a[o + 4];
      m4.compose(pv.set(b.a[o], b.a[o + 1], b.a[o + 2]), q.setFromAxisAngle(Y, b.a[o + 3]), sv.set(s, s, s));
      im.setMatrixAt(i, m4); vars[i] = b.a[o + 5]; const br = b.a[o + 6]; im.setColorAt(i, cc.setRGB(br * (1 + b.a[o + 7] * .14), br, br * (1 + b.a[o + 8] * .14)));   // mỗi bông lệch sắc một chút
    }
    geo.setAttribute('aVar', new THREE.InstancedBufferAttribute(vars, 1));
    im.computeBoundingSphere(); im.receiveShadow = true; im.matrixAutoUpdate = false;
    scene.add(im); flowers.push(im);
  }

  /* ---------- cây ---------- */
  for (const e of EDGES) if (e.main && (e.theme === 'oai' || e.theme === 'daq')) {       // hàng cây thon hai bên một số đoạn
    for (let s = 20; s < e.len - 20; s += 16) for (const side of [-1, 1]) {
      const t = s / e.len, p = e.curve.getPointAt(t), tg = e.curve.getTangentAt(t), o = e.w / 2 + BAND + 2;
      const x = p.x - tg.z * side * o, z = p.z + tg.x * side * o;
      if (roadDist(x, z) > 3 && free(x, z)) { const y = height(x, z), h = 8 + r() * 2.5; trees.push({ x, y, z, h, kind: 0 }); blockAt(x, z, 2.6, y + h * .4, y + h); }
    }
  }
  for (let i = 0; i < (mobile ? 220 : 420); i++) {                         // cây lẻ giữa đồng cỏ
    const x = (r() - .5) * 3000, z = (r() - .5) * 2600;
    if (roadDist(x, z) < BAND + 6 || height(x, z) > 25 || !free(x, z)) continue;
    const bloom = r() < .3 ? pick(['#d8341c', '#8f5fd0', '#e87aa6', '#e8b41c', '#f2ecec']) : null;   // phượng, bằng lăng, hoa đào, hoàng yến, hoa ban
    const y = height(x, z), h = 6 + r() * 6; trees.push({ x, y, z, h, kind: bloom || r() < .6 ? 0 : 1, bloom }); blockAt(x, z, h * .35, y + h * .4, y + h); keep.push([x, z, 3]);
  }
  for (let i = 0; i < (mobile ? 2200 : 6000); i++) {                       // rừng trên núi xa
    const a = r() * PI * 2, d = 1700 + r() * 1300, x = Math.cos(a) * d, z = Math.sin(a) * d / 1.15, y = height(x, z);
    if (y >= 9 && noise(x * .006, z * .006) + r() * .35 > .55) trees.push({ x, y, z, h: 20 + r() * 16, kind: 0 });
  }
  plantTrees(scene, photos, trees, r);

  const parts = ch.meshes(mats, true);
  for (const m of parts) scene.add(m);

  /* ---------- bướm quanh người đạp xe ---------- */
  const wingTex = (() => {
    const c = document.createElement('canvas'); c.width = 64; c.height = 64; const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.beginPath(); g.ellipse(30, 22, 26, 18, .3, 0, PI * 2); g.fill(); g.beginPath(); g.ellipse(26, 46, 18, 14, -.3, 0, PI * 2); g.fill();
    g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.arc(34, 22, 6, 0, PI * 2); g.fill();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const wingG = new THREE.PlaneGeometry(.16, .16).translate(.08, 0, 0).rotateX(-PI / 2);
  const flies = [];
  for (let i = 0; i < (mobile ? 30 : 60); i++) {
    const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ map: wingTex, color: pick(['#f6d04a', '#ffffff', '#f39ac0', '#8fc3f2', '#f59a3a']), transparent: true, alphaTest: .4, side: THREE.DoubleSide });
    const w1 = new THREE.Mesh(wingG, m), w2 = new THREE.Mesh(wingG, m); w2.scale.x = -1; g.add(w1, w2);
    scene.add(g); flies.push({ g, w1, w2, ph: r() * 9, sp: .6 + r() * .8, home: V(0, -999, 0), rad: 1 + r() * 2 });
  }

  /* ---------- đom đóm ban đêm, bay quanh chỗ người đạp xe ---------- */
  const ff = []; for (let i = 0; i < (mobile ? 150 : 300); i++) ff.push((r() - .5) * 90, .4 + r() * 2.5, (r() - .5) * 90);
  const ffg = new THREE.BufferGeometry(); ffg.setAttribute('position', new THREE.Float32BufferAttribute(ff, 3));
  const ffm = new THREE.PointsMaterial({ map: GLOW, color: '#d8ff7a', size: .45, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const fireflies = new THREE.Points(ffg, ffm); fireflies.visible = false; fireflies.frustumCulled = false; scene.add(fireflies);
  const ffBase = ff.slice(); let nightK = 0;

  /* ---------- các lớp dãy núi xa, càng xa càng nhạt dần vào màu chân trời ---------- */
  const hazeU = { hor: { value: new THREE.Color('#cfe4ef') }, fog: { value: 0 } };
  const ranges = [[3300, 260, '#38583a', .3], [4300, 420, '#3f6066', .46], [5600, 700, '#4a6a90', .58]].map(([R0, H, col, haze], li) => {
    const N = 360, pos = [], hv = [], idx = [];
    for (let i = 0; i <= N; i++) {
      const a = i / N * PI * 2, n = noise(i * .09 + li * 13, li * 7) * .6 + noise(i * .31 + li * 5, 3) * .3 + noise(i * 1.1, li) * .1;
      const e0 = smooth(0, 24, Math.min(i, N - i)), top = H * (.35 + (n * e0 + .45 * (1 - e0)) * .9), x = Math.cos(a) * R0, z = Math.sin(a) * R0;
      pos.push(x, -40, z, x, top, z); hv.push(0, 1);
      if (i < N) { const b = i * 2; idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('hv', new THREE.Float32BufferAttribute(hv, 1)); g.setIndex(idx);
    const m = new THREE.ShaderMaterial({ uniforms: { hor: hazeU.hor, fog: hazeU.fog, base: { value: new THREE.Color(col) }, haze: { value: haze }, tx: { value: photos.grass } }, fog: false, side: THREE.DoubleSide, depthWrite: true,
      vertexShader: 'attribute float hv; varying float vH; varying vec3 vP; void main(){ vH = hv; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'uniform vec3 hor, base; uniform float haze, fog; uniform sampler2D tx; varying float vH; varying vec3 vP; void main(){ float a = (vP.x - vP.z) * .0012; vec2 q = vec2(a, vP.y * .0016); float n = texture2D(tx, q * vec2(1., .5) + vP.y * .0004).g + texture2D(tx, q * 3.1).g * .5; vec3 far = mix(hor * vec3(.80, .87, .95), hor, fog); vec3 c = mix(base * min(1., dot(hor, vec3(.55))) * mix(.45, 1.7, smoothstep(.12, .42, n)), far, max(fog, clamp(haze + (1. - vH) * .45, 0., 1.))); gl_FragColor = vec4(c, 1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
    const mesh = new THREE.Mesh(g, m); mesh.renderOrder = -1 + li * 0; mesh.frustumCulled = false; scene.add(mesh); return mesh;
  });

  /* ---------- đàn chim bay ngang trời ---------- */
  const birdWing = new THREE.BufferGeometry();                 // một cánh chim: tam giác từ thân ra đầu cánh
  birdWing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, .3, 0, 0, -.2, 1, 0, -.05], 3));
  const birdM = new THREE.MeshBasicMaterial({ color: '#2a2e36', side: THREE.DoubleSide });
  const flocks = [];
  for (let f = 0; f < (mobile ? 3 : 5); f++) {
    const grp = new THREE.Group(), n = 7 + Math.floor(r() * 8), birds = [];
    for (let i = 0; i < n; i++) { const b = new THREE.Group(); b.add(new THREE.Mesh(birdWing, birdM), new THREE.Mesh(birdWing, birdM)); b.children[1].scale.x = -1; const row = Math.ceil(i / 2), side = i % 2 ? 1 : -1; b.position.set(side * row * 2.2, (r() - .5) * .8, -row * 2.4); b.scale.setScalar(.9 + r() * .4); grp.add(b); birds.push(b); }
    grp.position.set((r() - .5) * 1200, 70 + r() * 90, (r() - .5) * 1200); grp.rotation.y = r() * PI * 2; scene.add(grp);
    flocks.push({ grp, birds, sp: 9 + r() * 5, ph: r() * 9 });
  }

  /* ---------- cập nhật mỗi khung hình ---------- */
  let cullT = -1;
  function cull(cam) {
    const far = (scene.fog ? scene.fog.far : 1200) + 100, ff2 = mobile ? 200 : 300;
    for (const m of parts) { const b = m.geometry.boundingSphere; m.visible = Math.hypot(b.center.x - cam.position.x, b.center.z - cam.position.z) - b.radius < far; }
    for (const m of flowers) { const b = m.boundingSphere; m.visible = Math.hypot(b.center.x - cam.position.x, b.center.z - cam.position.z) - b.radius < ff2; }
  }
  function update(t, dt, cam, rider) {
    U.uTime.value = t; if (rider) U.uRider.value.copy(rider);
    if (t - cullT > .4) { cullT = t; cull(cam); }
    swing.rotation.z = Math.sin(t * 1.1) * .12;
    for (const f of flocks) {                                 // chim vỗ cánh, lượn chậm; bay xa quá thì quay lại gần người
      f.grp.rotation.y += Math.sin(t * .05 + f.ph) * dt * .04;
      f.grp.translateZ(f.sp * dt);
      if (rider && Math.hypot(f.grp.position.x - rider.x, f.grp.position.z - rider.z) > 1300) { f.grp.position.x = rider.x + (r() - .5) * 600; f.grp.position.z = rider.z + (r() - .5) * 600; }
      f.birds.forEach((b, i) => { const fl = Math.sin(t * 6 + i * .7 + f.ph) * .55 + .1; b.children[0].rotation.z = fl; b.children[1].rotation.z = -fl; });
      f.grp.visible = nightK < .5 && wx.rain < .3;
    }
    if (rider) for (const f of flies) {
      if (f.home.distanceTo(rider) > 40) {               // bay ra phía trước, quanh hoa ven đường
        const a = r() * PI * 2, d = 6 + r() * 25; f.home.set(rider.x + Math.cos(a) * d, 0, rider.z + Math.sin(a) * d); f.home.y = height(f.home.x, f.home.z) + .8;
      }
      const tt = t * f.sp + f.ph, x = f.home.x + Math.sin(tt * .9) * f.rad + Math.sin(tt * 2.3) * .3, z = f.home.z + Math.cos(tt * .7) * f.rad;
      const y = f.home.y + Math.sin(tt * 1.7) * .4 + .3;
      f.g.rotation.y = Math.atan2(x - f.g.position.x, z - f.g.position.z) + PI / 2;
      f.g.position.set(x, y, z);
      const fl = Math.sin(t * 22 + f.ph) * 1.1; f.w1.rotation.z = fl; f.w2.rotation.z = -fl;
      f.g.visible = nightK < .6 && wx.rain < .3 && NATURE.uWinter.value < .5;
    }
    if (rider && nightK > .05 && (lampT -= dt) < 0) {       // chọn 3 cột đèn gần nhất để thắp đèn thật
      lampT = .4;
      const near = lamps.map(v => [v, (v.x - rider.x) ** 2 + (v.z - rider.z) ** 2]).sort((a, b) => a[1] - b[1]);
      lampLights.forEach((L, i) => { const n = near[i]; if (n) L.position.set(n[0].x, n[0].y - .3, n[0].z); });
    }
    if (fireflies.visible && rider) {
      fireflies.position.set(Math.round(rider.x / 30) * 30, 0, Math.round(rider.z / 30) * 30);
      const p = ffg.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const bx = ffBase[i * 3] + fireflies.position.x, bz = ffBase[i * 3 + 2] + fireflies.position.z;
        p.setXYZ(i, ffBase[i * 3] + Math.sin(t * .5 + i) * .8, height(bx, bz) + ffBase[i * 3 + 1] + Math.sin(t * .7 + i * 1.7) * .4, ffBase[i * 3 + 2] + Math.cos(t * .4 + i * .3) * .8);
      }
      p.needsUpdate = true; ffm.opacity = nightK * (.6 + .4 * Math.sin(t * 3));
    }
  }
  const BULB_DAY = new THREE.Color('#e9e6dc'), BULB_ON = new THREE.Color('#ffd27a').multiplyScalar(2.2);
  /* trời mây: mây xám và dày hơn; mưa thì chim, bướm, đom đóm đi trú */
  const wx = { cloud: 0, rain: 0, fog: 0 };
  function setWeather(c, rain, fog) { wx.cloud = c; wx.rain = rain; wx.fog = fog; hazeU.fog.value = Math.min(1, fog * 1.1 + rain * .5); fireflies.visible = nightK > .05 && rain < .3 && NATURE.uWinter.value < .5; }
  function setNight(k) {
    nightK = k; fireflies.visible = k > .05 && wx.rain < .3 && NATURE.uWinter.value < .5;
    const on = THREE.MathUtils.smoothstep(k, .2, .6);      // chạng vạng thì đèn bật
    bulbM.color.copy(BULB_DAY).lerp(BULB_ON, on);
    halos.visible = pools.visible = on > 0; haloM.opacity = on * .9; poolM.opacity = on * .55;
    lampLights.forEach(L => { L.visible = on > 0; L.intensity = on * 14; });
  }
  function setHaze(hor) { hazeU.hor.value.copy(hor); }
  return { update, setNight, setHaze, setWeather, blockers };
}

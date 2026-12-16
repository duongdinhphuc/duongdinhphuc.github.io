/* Cảnh 3D chuyến lặn (three.js). Đơn vị: mét, y = 0 là mặt biển, y âm là dưới nước.
   Nước được tô bằng shader riêng gắn vào mọi vật dưới nước (hàm wz):
   - ánh nắng đi từ mặt biển xuống tới vật bị nước hút theo từng màu (đỏ mất trước, lam đi sâu nhất),
   - từ vật tới mắt lại bị hút thêm và hòa dần vào màu nước,
   - vân sáng gợn (caustics) in lên mặt hướng lên trên, đèn lặn chiếu từ mắt người xem.
   San hô, cá, vích đều dựng bằng code (không dùng mô hình tải ngoài). */
import * as THREE from 'three';
import { createGovernor } from '../universe/quality.js';
import { STOPS } from './data.js';
import { buildDeep } from './deep.js';

/* ---------- ngẫu nhiên có hạt giống và nhiễu cho hình khối ---------- */
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const fract = x => x - Math.floor(x);
const hash3 = (x, y, z) => fract(Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453);
const sm = t => t * t * (3 - 2 * t);
function noise3(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z), fx = sm(x - ix), fy = sm(y - iy), fz = sm(z - iz);
  const l = (a, b, t) => a + (b - a) * t, h = (a, b, c) => hash3(ix + a, iy + b, iz + c);
  return l(l(l(h(0, 0, 0), h(1, 0, 0), fx), l(h(0, 1, 0), h(1, 1, 0), fx), fy), l(l(h(0, 0, 1), h(1, 0, 1), fx), l(h(0, 1, 1), h(1, 1, 1), fx), fy), fz);
}
const fbm = (x, z, o = 4) => { let s = 0, a = .5, f = 1; for (let i = 0; i < o; i++) { s += a * noise3(x * f, 0.37 * i, z * f); a *= .5; f *= 2.03; } return s; };

/* độ cao đáy biển: gò rạn ở giữa (~ -12,5 m), cát thoải dần ra xa */
export function floorY(x, z) {
  const r2 = x * x + z * z, r = Math.sqrt(r2);
  const x0 = 46 + (fbm(z * .07 + 3, 1.7) - .5) * 9;   // mép vách lượn vào ra: chỗ lồi như trụ đá, chỗ lõm như khe
  const cliff = x > x0 ? Math.pow(x - x0, 1.15) * 2.6 * (1 + .3 * (fbm(z * .09 + 7, x * .09) - .5)) : 0;   // vách dốc đứng ra biển khơi
  return -14.6 + 2.4 * Math.exp(-r2 / 70) - Math.max(0, r - 40) * 0.18 + (fbm(x * 0.06, z * 0.06) - .5) * 1.6 - cliff;
}

/* ---------- GLSL dùng chung ---------- */
const UNI = `
uniform float uTime, uUnder, uS, uTorch, uCaus, uSub;
uniform vec3 uCam, uK, uWater, uSunCol, uSunDir, uFwd;`;
const LIB = UNI + `
vec2 h22(vec2 p){ p = vec2(dot(p,vec2(127.1,311.7)), dot(p,vec2(269.5,183.3))); return fract(sin(p)*43758.5453); }
float vor(vec2 p, float t){
  vec2 i = floor(p), f = fract(p); float d1 = 8., d2 = 8.;
  for (int y=-1; y<=1; y++) for (int x=-1; x<=1; x++) {
    vec2 g = vec2(x,y), o = h22(i+g); o = .5 + .42*sin(t + 6.2831*o);
    float d = length(g + o - f); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
  }
  return d2 - d1;
}
float caustic(vec2 p, float t){
  p += .25*vec2(sin(p.y*1.7 + t*.8), cos(p.x*1.5 + t*.7));
  float a = vor(p*1.15, t*.9);
#ifdef WZ_LOWQ
  return pow(clamp(1.-a*2.6,0.,1.),6.)*1.2;
#else
  float b = vor(p*1.6 + vec2(3.1,1.7), t*1.13 + 2.);
  return (pow(clamp(1.-a*2.6,0.,1.),6.) + pow(clamp(1.-b*2.6,0.,1.),6.))*.8;
#endif
}
vec3 sky(vec3 d){
  d = normalize(d); float y = max(d.y, 0.);
  vec3 c = mix(vec3(.55,.72,.90), vec3(.06,.22,.66), pow(y,.4));
  float s = max(dot(d, uSunDir), 0.);
  return c + uSunCol*(pow(s,1400.)*60. + pow(s,10.)*.22);
}
vec3 waterBg(vec3 d){
  float eye = max(0., -uCam.y);
  float up = clamp(d.y*.5 + .5, 0., 1.);
  // dưới 150 m nắng gần như hết, chỉ còn chút lam thẫm rọi từ trên xuống (tầng chạng vạng), tắt hẳn quá 1.000 m
  // nước tán xạ ngược ánh đèn tàu lặn: một quầng mờ xanh lục trong vùng đèn chiếu
  float haze = uTorch*uSub*smoothstep(.35,.97,dot(d, uFwd));
  return vec3(.005,.016,.02)*haze + uWater*exp(-uK*eye*.9)*(.16 + 1.35*pow(up, 2.4)) + vec3(.0,.02,.075)*smoothstep(60.,180.,eye)*exp(-eye/260.)*pow(up, 1.6);
}
vec3 wzApply(vec3 col, vec3 alb, float upf, float ndl, vec3 wp){
  vec3 toP = wp - uCam; float r = length(toP); vec3 dir = toP/max(r,1e-4);
  if (wp.y < 0.) {
    float dObj = -wp.y;
    col += alb*uSunCol*caustic(wp.xz, uTime)*upf*exp(-dObj*.07)*uCaus*exp(-r*.06);
    col *= exp(-uK*dObj);
  }
  // đèn lặn (uSub = 0) hoặc đèn pha tàu lặn (uSub = 1): chiếu từ chỗ người xem, quãng ngắn nên màu đỏ còn giữ được
  float cd = dot(dir, uFwd);
  float cone = mix(smoothstep(.8,.97,cd), smoothstep(.3,.82,cd), uSub);
  float fall = mix(1./(1. + .03*r*r), exp(-.08*r)/(1. + .012*r*r), uSub);   // đèn tàu thật chỉ soi rõ chừng 10 m, xa hơn chìm dần vào bóng tối
  vec3 torch = uTorch*mix(1.5, 2., uSub)*cone*fall*exp(-uK*r*mix(.45, .15, uSub))*(alb*(.15 + .85*ndl) + .12*pow(ndl, 24.));   // tàu lặn: máy quay đã cân bằng trắng nên ít ngả xanh
  if (uUnder > .5) col = col*exp(-(uK+uS)*r) + waterBg(dir)*(1. - exp(-uS*r)) + torch*exp(-uS*r);
  else {
    col += torch;
    if (wp.y > 0.) col = mix(col, sky(vec3(dir.x, .015, dir.z)), 1. - exp(-r*.00035));
  }
  return col;
}`;
const GERST = `
uniform vec4 uW[4];
vec3 gerstner(vec2 p, float t, out vec3 N){
  vec3 off = vec3(0.); float sx = 0., sz = 0., sy = 0.;
  for (int i=0; i<4; i++) {
    vec2 D = normalize(uW[i].xy); float k = 6.2831853/uW[i].z, A = uW[i].w, c = sqrt(9.8/k);
    float f = k*(dot(D,p) - c*t), Q = .55/(k*A*4.), S = sin(f), C = cos(f);
    off += vec3(Q*A*D.x*C, A*S, Q*A*D.y*C);
    float WA = k*A; sx += D.x*WA*C; sz += D.y*WA*C; sy += Q*WA*S;
  }
  N = normalize(vec3(-sx, 1. - sy, -sz));
  return off;
}`;

export function createOcean(canvas, { mobile, onLow, onFrame, onPick } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: (devicePixelRatio || 1) < 2, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.25;
  let ratio = Math.min(devicePixelRatio || 1, mobile ? 1.5 : 2); renderer.setPixelRatio(ratio);
  const governor = createGovernor({ onLow, max: ratio, min: mobile ? .5 : .6 });

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(62, 1, .05, 6000);
  const R = rng(20261215);
  /* vật chạm được: gắn khoá trong creatures.js; bấm vào sẽ mở thẻ thông tin */
  const pickables = [];
  const tag = (o, key) => { o.userData.pick = key; pickables.push(o); return o; };
  const Q = mobile ? .5 : 1;   // điện thoại: bớt số vật

  const U = {
    uTime: { value: 0 }, uUnder: { value: 0 }, uS: { value: .032 }, uTorch: { value: 0 }, uCaus: { value: .8 }, uSub: { value: 0 },
    uCam: { value: new THREE.Vector3() }, uK: { value: new THREE.Vector3(.33, .068, .03) },
    uWater: { value: new THREE.Vector3(.06, .37, .43) }, uSunCol: { value: new THREE.Vector3(1.25, 1.16, 1.02) },
    uSunDir: { value: new THREE.Vector3(.32, .78, -.54).normalize() }, uFwd: { value: new THREE.Vector3(0, 0, -1) },
    uW: { value: [new THREE.Vector4(1, .25, 22, .28), new THREE.Vector4(.6, .8, 12, .17), new THREE.Vector4(-.35, 1, 7, .09), new THREE.Vector4(.9, -.45, 3.6, .045)] },
  };
  const LOWQ = mobile ? '#define WZ_LOWQ\n' : '';

  /* Gắn nước vào vật liệu có sẵn của three.js. o.v: thêm vào đầu vertex, o.vb: sau begin_vertex,
     o.f: thêm vào đầu fragment, o.fc: sau color_fragment, o.fn: sau normal_fragment_maps,
     o.fe: sau emissivemap_fragment (để đặt totalEmissiveRadiance cho vật phát sáng) */
  function wz(mat, o = {}) {
    const lit = !mat.isMeshBasicMaterial;
    mat.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = 'uniform float uTime;\nvarying vec3 vWPos;\n' + (o.v || '') + '\n' + sh.vertexShader
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (o.vb || ''))
        .replace('#include <project_vertex>', `#include <project_vertex>
          { vec4 wp = vec4(transformed, 1.);
          #ifdef USE_INSTANCING
            wp = instanceMatrix*wp;
          #endif
            vWPos = (modelMatrix*wp).xyz; }`);
      sh.fragmentShader = LOWQ + (lit ? '#define WZ_LIT\n' : '') + 'varying vec3 vWPos;\n' + LIB + '\n' + (o.f || '') + '\n' + sh.fragmentShader
        .replace('#include <color_fragment>', '#include <color_fragment>\n' + (o.fc || ''))
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + (o.fn || ''))
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + (o.fe || ''))
        .replace('#include <tonemapping_fragment>', `{
          #ifdef WZ_LIT
            float upf = clamp((vec4(normal, 0.)*viewMatrix).y, 0., 1.);
            float ndl = clamp(dot(normal, normalize(normalize(vViewPosition) + vec3(.2,.45,0.))), 0., 1.);   // đèn gắn hơi cao hơn mắt: có bóng đổ nhẹ
            vec3 emi = totalEmissiveRadiance;   // ánh sáng tự phát (sinh vật phát quang): không bị nước nuốt như ánh nắng
            gl_FragColor.rgb = wzApply(gl_FragColor.rgb - emi, diffuseColor.rgb, upf, ndl, vWPos)
              + emi*exp(-(uK*.3 + uS*.6)*length(vWPos - uCam));
          #else
            gl_FragColor.rgb = wzApply(gl_FragColor.rgb, diffuseColor.rgb, 1., 1., vWPos);
          #endif
          }
          #include <tonemapping_fragment>`);
    };
    mat.customProgramCacheKey = () => 'wz:' + (o.key || '');
    return mat;
  }
  const std = (p, o) => wz(new THREE.MeshStandardMaterial(Object.assign({ roughness: .9, metalness: 0 }, p)), o);

  /* lay động theo chiều cao (cỏ biển, xúc tu, san hô mềm). aPh: pha riêng mỗi cây */
  const SWAY = amp => ({
    key: 'sway' + amp, v: 'attribute float aPh;\nvarying vec3 vLoc;',
    vb: `vLoc = position; float hh = max(position.y, 0.);
         transformed.x += sin(uTime*1.25 + aPh*6.2831)*hh*hh*${amp.toFixed(3)};
         transformed.z += cos(uTime*1.05 + aPh*4.7)*hh*hh*${(amp * .6).toFixed(3)};`,
    f: 'varying vec3 vLoc;',
  });

  /* ---------- ánh sáng ---------- */
  const sun = new THREE.DirectionalLight(0xfff3e0, 2.6); sun.position.copy(U.uSunDir.value).multiplyScalar(100); scene.add(sun);
  scene.add(new THREE.HemisphereLight(0xa6d8ff, 0x50442c, 1.0));

  /* ---------- nền: bầu trời khi ở trên, màu nước khi ở dưới ---------- */
  const dome = new THREE.Mesh(new THREE.SphereGeometry(4000, 32, 16), new THREE.ShaderMaterial({
    uniforms: U, side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vDir; void main(){ vec4 w = modelMatrix*vec4(position,1.); vDir = w.xyz - cameraPosition; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: LIB + `varying vec3 vDir;
      void main(){ vec3 d = normalize(vDir); gl_FragColor = vec4(uUnder > .5 ? waterBg(d) : sky(vec3(d.x, max(d.y,.0), d.z)), 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`,
  }));
  dome.renderOrder = -10; dome.frustumCulled = false; scene.add(dome);

  /* ---------- mặt biển: lưới gần có sóng Gerstner, vành xa phẳng (pháp tuyến vẫn theo sóng) ---------- */
  const surfMat = disp => new THREE.ShaderMaterial({
    uniforms: Object.assign({ uDisp: { value: disp } }, U), side: THREE.DoubleSide,
    vertexShader: `uniform float uTime, uDisp; varying vec3 vWPos; varying vec2 vXZ;` + GERST + `
      void main(){ vec4 w = modelMatrix*vec4(position,1.); vXZ = w.xz; vec3 n;
        if (uDisp > .5) w.xyz += gerstner(w.xz, uTime, n);
        vWPos = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: LIB + GERST + `varying vec3 vWPos; varying vec2 vXZ;
      void main(){
        vec3 N; gerstner(vXZ, uTime, N);
        vec2 q = vXZ;
        N = normalize(N + vec3(.07*sin(q.x*2.1 + uTime*1.7) + .04*sin(q.y*3.3 - uTime*2.1 + q.x), 0.,
                               .07*cos(q.y*1.9 + uTime*1.5) + .04*cos(q.x*2.9 + uTime*1.9)));
        vec3 V = normalize(uCam - vWPos); float r = length(uCam - vWPos); vec3 col;
        if (gl_FrontFacing) {
          N = normalize(mix(N, vec3(0.,1.,0.), clamp(r/500., 0., .85)));
          float F = .02 + .98*pow(1. - max(dot(N,V), 0.), 5.);
          vec3 Rf = reflect(-V, N); Rf.y = abs(Rf.y);
          float crest = clamp((vWPos.y + .15)*1.3, 0., 1.);
          vec3 body = vec3(.004,.04,.065) + vec3(.0,.14,.13)*crest*(.25 + .75*max(dot(-V, vec3(uSunDir.x,0.,uSunDir.z)), 0.));
          col = mix(body, sky(Rf), F);
          col = mix(col, sky(vec3(-V.x, .015, -V.z)), 1. - exp(-r*.0011));
        } else {
          vec3 n = -N, d = -V, t = refract(d, n, 1.333);
          if (dot(t,t) < 1e-5) col = waterBg(vec3(d.x, -abs(d.y), d.z))*.85;
          else { float F = .02 + .98*pow(1. - abs(dot(d,n)), 5.); col = sky(t)*(1. - F) + waterBg(vec3(d.x, -abs(d.y), d.z))*F; }
          col = col*exp(-(uK + uS)*r) + waterBg(d)*(1. - exp(-uS*r));
        }
        gl_FragColor = vec4(col, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const NEAR = 160, NSEG = mobile ? 110 : 180;
  const nearG = new THREE.PlaneGeometry(NEAR, NEAR, NSEG, NSEG); nearG.rotateX(-Math.PI / 2);
  const surfNear = new THREE.Mesh(nearG, surfMat(1)); surfNear.frustumCulled = false; scene.add(surfNear);
  const ringG = new THREE.RingGeometry(70, 3800, 96, 1); ringG.rotateX(-Math.PI / 2);
  const surfFar = new THREE.Mesh(ringG, surfMat(0)); surfFar.position.y = -.35; surfFar.frustumCulled = false; scene.add(surfFar);

  /* ---------- đảo đá vôi xa xa (như vịnh Hạ Long) ---------- */
  {
    const geos = [];
    for (let i = 0; i < 9; i++) {
      const g = new THREE.SphereGeometry(1, 28, 18), p = g.attributes.position, sx = 40 + R() * 70, sy = 70 + R() * 110;
      for (let k = 0; k < p.count; k++) {
        let x = p.getX(k), y = p.getY(k), z = p.getZ(k);
        const n = .78 + .45 * noise3(x * 2.3 + i * 7, y * 2.3, z * 2.3) + .14 * noise3(x * 11 + i, y * 2.5, z * 11) + .05 * noise3(x * 30, y * 30, z * 30);
        y = y < -.1 ? -.1 : y; x *= n * (1 - .25 * Math.max(0, y)); z *= n * (1 - .25 * Math.max(0, y));
        p.setXYZ(k, x, y, z);
      }
      g.scale(sx, sy, sx * (.7 + R() * .5));
      const a = -Math.PI / 2 + (R() - .5) * 1.9, d = 700 + R() * 800;
      g.translate(Math.cos(a) * d, 0, Math.sin(a) * d);
      g.computeVertexNormals(); geos.push(g.toNonIndexed());
    }
    scene.add(new THREE.Mesh(merge(geos, [.16, .21, .14]), std({ vertexColors: true, roughness: 1 })));
  }

  /* ---------- đáy biển ---------- */
  {
    const S = 260, N = mobile ? 130 : 200, g = new THREE.PlaneGeometry(S, S, N, N); g.rotateX(-Math.PI / 2);
    const p = g.attributes.position, col = new Float32Array(p.count * 3);
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k), z = p.getZ(k), y = floorY(x, z); p.setY(k, y);
      const n = fbm(x * .09 + 11, z * .09), grass = sm(Math.min(1, Math.max(0, (n - .55) * 5))) * (Math.hypot(x, z) > 16 ? 1 : 0);
      const v = .9 + .2 * noise3(x * .7, 3, z * .7), rf = 1 - .35 * Math.exp(-(x * x + z * z) / 90);
      col[k * 3] = (.78 * (1 - grass) + .30 * grass) * v * rf; col[k * 3 + 1] = (.71 * (1 - grass) + .38 * grass) * v * rf; col[k * 3 + 2] = (.55 * (1 - grass) + .20 * grass) * v * rf;
      const rock = sm(Math.min(1, Math.max(0, (x - 44) / 8)));   // vách đá: xám nâu, loang tảo đỏ và bọt biển
      if (rock > 0) {
        const m = noise3(x * .35, y * .35, z * .35), sp = noise3(x * 1.3 + 5, y * 1.3, z * 1.3);
        const rc = [.3 + .14 * m + .18 * (sp > .62), .28 + .08 * m, .26 + .04 * m + .08 * (sp < .3)];
        for (let c = 0; c < 3; c++) col[k * 3 + c] = col[k * 3 + c] * (1 - rock) + rc[c] * v * rock;
      }
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
    const fl = new THREE.Mesh(g, std({ vertexColors: true, roughness: 1 }, {
      key: 'floor',
      f: `float rh(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7)))*43758.5453); }
          float rn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f);
            return mix(mix(mix(rh(i), rh(i+vec3(1,0,0)), f.x), mix(rh(i+vec3(0,1,0)), rh(i+vec3(1,1,0)), f.x), f.y),
                       mix(mix(rh(i+vec3(0,0,1)), rh(i+vec3(1,0,1)), f.x), mix(rh(i+vec3(0,1,1)), rh(i+vec3(1,1,1)), f.x), f.y), f.z); }
          float rf(vec3 p){ return .5*rn(p) + .25*rn(p*2.1) + .125*rn(p*4.3) + .0625*rn(p*8.7); }`,
      fc: `{ float steep = smoothstep(44., 50., vWPos.x);   // vách đá: hốc tối, mảng sáng, vệt rong tảo
             float n = rf(vWPos*vec3(.5, .9, .5)), m = rf(vWPos*2.3 + 5.);
             diffuseColor.rgb *= mix(1., (.45 + .9*n)*(.8 + .4*m), steep); }`,
      fn: `{ float steep = smoothstep(44., 50., vWPos.x);
             if (steep > 0.) {   // gờ đá nằm ngang (đá trầm tích) và mấp mô nhỏ
               vec3 q = vWPos*vec3(.6, 1.4, .6); float e = .07;
               float h0 = rf(q), hx = rf(q + vec3(e,0,0)), hy = rf(q + vec3(0,e,0)), hz = rf(q + vec3(0,0,e));
               vec3 gr = vec3(hx - h0, hy - h0, hz - h0)/e + vec3(0., sin(vWPos.y*2.2 + rn(vWPos*.3)*4.)*.9, 0.);
               normal = normalize(normal - (viewMatrix*vec4(gr*.55*steep, 0.)).xyz);
             } }
           { float rp = vWPos.x*2.3 + sin(vWPos.z*.7)*1.6 + sin(vWPos.z*.21 + vWPos.x*.13)*3.;
             float fade = exp(-length(vWPos - uCam)*.05);
             normal = normalize(normal + (viewMatrix*vec4(cos(rp)*.28*fade, 0., 0., 0.)).xyz); }`,
    }));
    scene.add(fl);
  }

  /* ---------- đá nền rạn ---------- */
  {
    const geos = [];
    for (let i = 0; i < 12; i++) {
      const g = new THREE.SphereGeometry(1, 22, 16), p = g.attributes.position, c = new Float32Array(p.count * 3);
      for (let k = 0; k < p.count; k++) {
        const x = p.getX(k), y = p.getY(k), z = p.getZ(k), n = .65 + .45 * noise3(x * 1.8 + i * 5, y * 1.8, z * 1.8) + .18 * noise3(x * 6, y * 6 + i, z * 6);
        p.setXYZ(k, x * n, y * n * .7, z * n);
        const al = Math.max(0, y) * (.6 + .4 * noise3(x * 4, y * 4 + i, z * 4));
        c[k * 3] = .28 + .10 * (1 - al) - .05 * al; c[k * 3 + 1] = .26 + .12 * al; c[k * 3 + 2] = .22 - .04 * al;
      }
      g.setAttribute('color', new THREE.BufferAttribute(c, 3));
      const a = R() * 6.283, d = Math.sqrt(R()) * 13, x = Math.cos(a) * d, z = Math.sin(a) * d, s = .5 + R() * .8;
      g.scale(s, s, s); g.rotateY(R() * 6.28); g.translate(x, floorY(x, z) - s * .25, z);
      g.computeVertexNormals(); geos.push(g.toNonIndexed());
    }
    scene.add(new THREE.Mesh(merge(geos), std({ vertexColors: true, roughness: 1 })));
  }

  /* đặt vật lên mặt rạn: chọn điểm ngẫu nhiên trong bán kính, trả [x, y, z] */
  const spot = (rMax, rMin = 0) => { const a = R() * 6.283, d = rMin + Math.sqrt(R()) * (rMax - rMin), x = Math.cos(a) * d, z = Math.sin(a) * d; return [x, floorY(x, z), z]; };

  /* ---------- san hô quét 3D thật (Smithsonian, CC0; thu gọn bằng tools/pack-coral.mjs) ----------
     Mẫu bảo tàng là xương san hô trắng; ở đây tô màu san hô sống theo loài.
     cav: độ hõm từng đỉnh (0 = khe sâu) để khe tối đi. Vị trí đặt sẵn đồng bộ, hình tải sau. */
  const CORALS = [
    { f: 'porites', n: 10, s: [1.4, 2.8], base: [.56, .46, .26], tip: [.66, .56, .32], spread: [10, 2] },     // san hô khối thuỳ (Porites lobata)
    { f: 'favia', n: 18, s: [.5, 1.0], base: [.50, .48, .26], tip: [.78, .72, .44], spread: [10, 0] },      // san hô não tổ ong (Favia)
    { f: 'acropora', n: 16, s: [.9, 1.7], base: [.58, .48, .34], tip: [.62, .40, .66], spread: [10, 1] },    // san hô nhánh (Acropora), đầu cành tím
    { f: 'pocillopora', n: 22, s: [.45, .85], base: [.80, .40, .42], tip: [.92, .52, .55], spread: [11, 0] },// san hô bụi hồng (Pocillopora)
    { f: 'agaricia', n: 12, s: [.5, 1.0], base: [.62, .48, .28], tip: [.80, .68, .40], spread: [10, 2] },     // san hô phiến (Agaricia)
  ];
  const stag = [];
  const placed = CORALS.map(c => {
    const list = [], n = Math.round(c.n * (mobile ? .5 : 1));
    const eye = STOPS.find(t => t.id === 'ran-san-ho').cam;
    for (let i = 0; i < n; i++) {
      let [x, y, z] = spot(c.spread[0], c.spread[1]);
      for (let k = 0; k < 20 && Math.hypot(x - eye[0], z - eye[2]) < 5.5; k++) [x, y, z] = spot(c.spread[0], c.spread[1]);   // chừa chỗ trước mắt người xem
      const s = c.s[0] + R() * (c.s[1] - c.s[0]);
      list.push({ x, y, z, s, ry: R() * 6.283, tilt: (R() - .5) * .25, hue: R() });
      if (c.f === 'acropora' || c.f === 'pocillopora') stag.push([x, y + s * .6, z]);
    }
    return list;
  });
  async function loadCoral(name) {
    const buf = await (await fetch('models/' + name + '.bin?v=2')).arrayBuffer(), dv = new DataView(buf);
    const n = dv.getUint32(4, true), nt = dv.getUint32(8, true), S = [dv.getFloat32(12, true), dv.getFloat32(16, true), dv.getFloat32(20, true)];
    let o = 24;
    const q = new Uint16Array(buf, o, n * 3); o += n * 6;
    const nn = new Int8Array(buf, o, n * 3); o += n * 3;
    const cv = new Uint8Array(buf, o, n); o += n; o = Math.ceil(o / 4) * 4;
    const idx = n > 65535 ? new Uint32Array(buf, o, nt * 3) : new Uint16Array(buf, o, nt * 3);
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), cav = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (q[i * 3] / 65535 - .5) * S[0]; pos[i * 3 + 1] = q[i * 3 + 1] / 65535 * S[1]; pos[i * 3 + 2] = (q[i * 3 + 2] / 65535 - .5) * S[2];
      nor[i * 3] = nn[i * 3] / 127; nor[i * 3 + 1] = nn[i * 3 + 1] / 127; nor[i * 3 + 2] = nn[i * 3 + 2] / 127; cav[i] = cv[i] / 255;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('aCav', new THREE.BufferAttribute(cav, 1)); g.setIndex(new THREE.BufferAttribute(idx, 1));
    g.userData.h = S[1];
    return g;
  }
  CORALS.forEach((c, k) => loadCoral(c.f).then(g => {
    const list = placed[k], f3 = v => `vec3(${v.map(x => x.toFixed(3)).join(',')})`;
    const mat = std({ roughness: .82 }, {
      key: 'coral' + k, v: 'attribute float aCav;\nvarying float vCav, vH;',
      vb: `vCav = aCav; vH = position.y/${g.userData.h.toFixed(4)};`,
      f: 'varying float vCav, vH;',
      fc: `{ vec3 c = mix(${f3(c.base)}, ${f3(c.tip)}, smoothstep(.35, 1., vH)) * diffuseColor.rgb;
             diffuseColor.rgb = c * (.38 + .62*smoothstep(0., .75, vCav)); }`,
    });
    const m = new THREE.InstancedMesh(g, mat, list.length), o = new THREE.Object3D(), col = new THREE.Color();
    list.forEach((p, i) => {
      o.position.set(p.x, p.y - p.s * .1, p.z); o.rotation.set(p.tilt, p.ry, p.tilt * .7); o.scale.setScalar(p.s); o.updateMatrix(); m.setMatrixAt(i, o.matrix);
      m.setColorAt(i, col.setHSL(0, 0, .82 + p.hue * .3));
    });
    scene.add(m); tag(m, c.f === 'acropora' || c.f === 'pocillopora' ? 'san-ho-nhanh' : 'san-ho-khoi');
    shallow.push(m); m.visible = shallowOn;   // tải xong sau: vẫn ẩn khi đã xuống sâu
  }).catch(e => console.warn('san hô', c.f, e)));
  /* ---------- hải miên ống ---------- */
  {
    const geos = [];
    for (let i = 0; i < 6; i++) {
      const [x, y, z] = spot(14, 3), col = R() < .5 ? [.45, .2, .5] : [.75, .42, .2];
      for (let j = 0; j < 3 + (R() * 3 | 0); j++) {
        const h = .5 + R() * .7, g = new THREE.CylinderGeometry(.11 + R() * .04, .08, h, 14, 1, true);
        g.translate(0, h / 2, 0); g.rotateX((R() - .5) * .4); g.rotateZ((R() - .5) * .4); g.translate(x + (R() - .5) * .4, y - .05, z + (R() - .5) * .4);
        paint(g, col); geos.push(g.toNonIndexed());
      }
    }
    scene.add(tag(new THREE.Mesh(merge(geos), std({ vertexColors: true, roughness: .9, side: THREE.DoubleSide })), 'hai-mien-ong'));
  }

  /* ---------- quạt biển (gorgonian): ảnh vẽ nhánh lưới trên tấm phẳng, lay nhẹ ---------- */
  {
    const cv = document.createElement('canvas'); cv.width = cv.height = 256; const x = cv.getContext('2d');
    x.strokeStyle = '#fff'; x.lineCap = 'round';
    const br = (px, py, a, l, w, d) => { const qx = px + Math.cos(a) * l, qy = py - Math.sin(a) * l; x.lineWidth = w; x.beginPath(); x.moveTo(px, py); x.lineTo(qx, qy); x.stroke(); if (d > 0) { br(qx, qy, a + .35 + R() * .2, l * .8, w * .75, d - 1); br(qx, qy, a - .35 - R() * .2, l * .8, w * .75, d - 1); } };
    br(128, 256, Math.PI / 2, 48, 7, 7);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const g = new THREE.PlaneGeometry(1.5, 1.5, 6, 6); g.translate(0, .75, 0);
    const n = 12, m = new THREE.InstancedMesh(g, std({ map: tex, alphaTest: .45, side: THREE.DoubleSide, color: 0xc0306e }, SWAY(.05)), n);
    const ph = new Float32Array(n), o = new THREE.Object3D(), cols = [0xb02a6a, 0x8a2fa0, 0xd2542c];
    for (let i = 0; i < n; i++) {
      const [x2, y2, z2] = spot(14, 5), s = .8 + R() * .7;
      o.position.set(x2, y2 - .05, z2); o.rotation.set(0, R() * 6.28, 0); o.scale.set(s, s, s); o.updateMatrix(); m.setMatrixAt(i, o.matrix);
      m.setColorAt(i, new THREE.Color(cols[i % 3])); ph[i] = R();
    }
    g.setAttribute('aPh', new THREE.InstancedBufferAttribute(ph, 1)); scene.add(tag(m, 'quat-bien'));
  }

  /* ---------- san hô mềm (roi biển) ---------- */
  {
    const g = new THREE.CylinderGeometry(.018, .035, 1, 5, 6); g.translate(0, .5, 0);
    const n = Math.round(180 * Q), m = new THREE.InstancedMesh(g, std({ roughness: .8 }, SWAY(.09)), n), ph = new Float32Array(n), o = new THREE.Object3D();
    const cols = [0xff7a1a, 0xffc21a, 0xe23b2b, 0xff9f3d];
    for (let i = 0; i < n; i += 6) {
      const [x, y, z] = spot(14, 3), c = new THREE.Color(cols[(R() * 4) | 0]);
      for (let j = i; j < Math.min(n, i + 6); j++) {
        o.position.set(x + (R() - .5) * .5, y - .05, z + (R() - .5) * .5); o.rotation.set((R() - .5) * .5, R() * 6, (R() - .5) * .5);
        const s = .6 + R() * .9; o.scale.set(1, s, 1); o.updateMatrix(); m.setMatrixAt(j, o.matrix); m.setColorAt(j, c); ph[j] = R();
      }
    }
    g.setAttribute('aPh', new THREE.InstancedBufferAttribute(ph, 1)); scene.add(tag(m, 'san-ho-mem'));
  }

  /* ---------- cỏ biển trên cát ---------- */
  {
    const g = new THREE.PlaneGeometry(.05, .55, 1, 4); g.translate(0, .275, 0);
    const n = Math.round(2600 * Q), m = new THREE.InstancedMesh(g, std({ color: 0x4c8a3a, side: THREE.DoubleSide, roughness: .8 }, SWAY(.55)), n), ph = new Float32Array(n), o = new THREE.Object3D();
    let i = 0, tries = 0;
    while (i < n && tries++ < n * 20) {
      const a = R() * 6.283, d = 17 + R() * 40, x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (fbm(x * .09 + 11, z * .09) < .58) continue;
      o.position.set(x, floorY(x, z) - .03, z); o.rotation.set(0, R() * 6.28, 0); const s = .6 + R() * .9; o.scale.set(1, s, 1);
      o.updateMatrix(); m.setMatrixAt(i, o.matrix); ph[i++] = R();
    }
    m.count = i; g.setAttribute('aPh', new THREE.InstancedBufferAttribute(ph, 1)); scene.add(tag(m, 'co-bien'));
  }

  /* ---------- sao biển xanh ---------- */
  {
    const sh = new THREE.Shape();
    for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283 + Math.PI / 2, r = i % 2 ? .035 : .16; i ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
    const g = new THREE.ExtrudeGeometry(sh, { depth: .03, bevelEnabled: true, bevelThickness: .015, bevelSize: .015, bevelSegments: 2 }); g.rotateX(-Math.PI / 2);
    const n = 7, m = new THREE.InstancedMesh(g, std({ color: 0x2f62d8, roughness: .7 }), n), o = new THREE.Object3D();
    for (let i = 0; i < n; i++) { const [x, y, z] = spot(24, 12); o.position.set(x, y + .01, z); o.rotation.set(0, R() * 6, 0); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }
    scene.add(tag(m, 'sao-bien-xanh'));
  }

  /* ---------- hải quỳ (xúc tu đầu tròn hồng) và nơi cá hề ở ---------- */
  const ANEM = [[-2.2, 0, 1.2], [3.2, 0, -3.6]].map(([x, , z]) => [x, floorY(x, z) + .1, z]);
  {
    const g = new THREE.CylinderGeometry(.009, .024, .3, 10, 5); g.translate(0, .15, 0);
    const per = mobile ? 70 : 130, n = per * ANEM.length;
    const m = new THREE.InstancedMesh(g, std({ color: 0x9db86a, roughness: .6 }, Object.assign(SWAY(1.6), {
      key: 'anem', fc: 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.95,.45,.62), smoothstep(.2,.3,vLoc.y));',
    })), n);
    const ph = new Float32Array(n), o = new THREE.Object3D();
    ANEM.forEach(([x, y, z], a) => {
      const base = tag(new THREE.Mesh(new THREE.CylinderGeometry(.32, .38, .22, 20), std({ color: 0x8a4a5a })), 'hai-quy');
      base.position.set(x, y - .05, z); scene.add(base);
      for (let i = 0; i < per; i++) {
        const k = a * per + i, ang = R() * 6.283, d = Math.sqrt(R()) * .34;
        o.position.set(x + Math.cos(ang) * d, y + .05, z + Math.sin(ang) * d);
        o.rotation.set(Math.sin(ang) * d * 1.8, 0, -Math.cos(ang) * d * 1.8); const s = .8 + R() * .5; o.scale.set(1, s, 1);
        o.updateMatrix(); m.setMatrixAt(k, o.matrix); ph[k] = (d * 2 + R() * .2) % 1;
      }
    });
    g.setAttribute('aPh', new THREE.InstancedBufferAttribute(ph, 1)); scene.add(tag(m, 'hai-quy'));
  }

  /* ---------- cá ----------
     Dựng thân cá như ống có tiết diện bầu dục, cao/rộng thay đổi dọc thân (dẹt hai bên như cá rạn thật),
     rồi gắn đuôi, vây lưng, vây hậu môn (tấm phẳng) và hai vây ngực (vẫy riêng).
     Toạ độ riêng của cá: đầu hướng +z, thân từ z = -0,5 (cuống đuôi) tới 0,5 (mõm), đuôi tới khoảng -0,72.
     aPart: 0 thân, 1 vây giữa và đuôi, 2 / 3 vây ngực trái / phải. */
  function fishGeo(p) {
    const P = [], N = [], A = [], IDX = [];
    const H = u => p.h * (Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(u, p.sk))), .72) + .14 * Math.pow(1 - u, 3));
    const W = u => p.w * (Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(u, p.sk * .9))), .85) + .1 * Math.pow(1 - u, 3));
    const CY = u => p.h * .04 * Math.sin(Math.PI * u);   // lưng gù nhẹ
    const NZ = 30, NA = 24;
    for (let i = 0; i <= NZ; i++) {
      const u = i / NZ, z = u - .5, h = H(u) / 2, w = W(u) / 2;
      for (let j = 0; j <= NA; j++) {
        const a = j / NA * Math.PI * 2, cx = Math.sin(a), cy = Math.cos(a);
        // tiết diện hơi nhọn ở lưng và bụng (giống cá thật hơn hình bầu dục tròn)
        const k = 1 - .18 * Math.pow(Math.abs(cy), 4);
        P.push(cx * w * k, CY(u) + cy * h, z); N.push(0, 0, 0); A.push(0);
      }
    }
    for (let i = 0; i < NZ; i++) for (let j = 0; j < NA; j++) {
      const a = i * (NA + 1) + j, b = a + NA + 1;
      IDX.push(a, b, a + 1, a + 1, b, b + 1);
    }
    // pháp tuyến cho thân
    const g0 = new THREE.BufferGeometry(); g0.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g0.setIndex(IDX); g0.computeVertexNormals();
    const bn = g0.attributes.normal.array; for (let i = 0; i < bn.length; i++) N[i] = bn[i];
    // tấm vây phẳng trong mặt phẳng yz (x = 0)
    const fin = (pts, part, xoff = 0, rotY = 0) => {
      const sh = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y)));
      const g = new THREE.ShapeGeometry(sh, 4), pp = g.attributes.position, o = P.length / 3;
      const c = Math.cos(rotY), s = Math.sin(rotY);
      for (let k = 0; k < pp.count; k++) {
        const z = pp.getX(k), y = pp.getY(k), zp = z - pts[0][0];
        P.push(xoff + zp * s * Math.sign(xoff || 1), y, pts[0][0] + zp * c); N.push(1, 0, 0); A.push(part);
      }
      for (const i of g.index.array) IDX.push(o + i);
    };
    const top = z => CY(z + .5) + H(z + .5) / 2, bot = z => CY(z + .5) - H(z + .5) / 2;
    const th = p.h * p.tailH;
    const tails = {
      fork: [[-.47, .03], [-.74, th], [-.68, th * .8], [-.58, 0], [-.68, -th * .8], [-.74, -th], [-.47, -.03]],
      lunate: [[-.47, .04], [-.72, th], [-.66, th * .55], [-.63, 0], [-.66, -th * .55], [-.72, -th], [-.47, -.04]],
      round: [[-.47, .04], [-.6, th * .85], [-.68, th * .55], [-.71, 0], [-.68, -th * .55], [-.6, -th * .85], [-.47, -.04]],
      trunc: [[-.47, .04], [-.64, th], [-.67, th * .3], [-.67, -th * .3], [-.64, -th], [-.47, -.04]],
    };
    fin(tails[p.tail], 1);
    // vây lưng và vây hậu môn: đường chân bám theo lưng/bụng, mép ngoài theo hàm hình dạng
    const median = (z0, z1, hgt, shape, side) => {
      const pts = [], n = 12;
      for (let k = 0; k <= n; k++) { const s = k / n, z = z1 + (z0 - z1) * s; pts.push([z, (side > 0 ? top(z) : bot(z)) + side * hgt * shape(s)]); }
      for (let k = n; k >= 0; k--) { const s = k / n, z = z1 + (z0 - z1) * s; pts.push([z, (side > 0 ? top(z) : bot(z)) - side * .015]); }
      fin(pts, 1);
    };
    median(p.d[0], p.d[1], p.h * p.d[2], p.dShape, 1);
    median(p.an[0], p.an[1], p.h * p.an[2], s => Math.sin(Math.PI * Math.min(1, s * 1.15)) * (.6 + .4 * s), -1);
    // vây ngực: hình giọt nước, chếch ra hai bên, bám sau mang
    [-1, 1].forEach(sd => {
      const y0 = -p.h * .08, z0 = .2, L = p.h * .32 + .06;
      const pts = [[z0, y0], [z0 - L * .5, y0 + L * .28], [z0 - L, y0 + L * .1], [z0 - L * .9, y0 - L * .12], [z0 - L * .4, y0 - L * .16]];
      fin(pts, sd < 0 ? 2 : 3, sd * p.w * .42, .55);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    g.setAttribute('aPart', new THREE.Float32BufferAttribute(A, 1)); g.setIndex(IDX);
    return g;
  }
  /* hoa văn từng loài. L: toạ độ riêng của cá, yn: cao độ chuẩn hoá theo nửa chiều cao thân, part: phần cơ thể */
  const FISH_F = `varying vec3 vLoc; varying float vPart;
    float band(float x, float c, float w){ return smoothstep(w + .012, w, abs(x - c)); }
    vec3 fishPat(vec3 L){
      float z = L.z, yn = L.y/(HMAX*.5), part = vPart; bool fin = part > .5;
      vec3 c;
    #if SP == 0
      // cá hồng xanh (fusilier): lưng xanh lam, sọc vàng dọc thân, bụng trắng bạc, đuôi chẻ chóp đen
      c = mix(vec3(.85,.88,.94), vec3(.10,.30,.78), smoothstep(-.05,.2,yn));
      c = mix(c, vec3(1.,.8,.12), band(yn, .32, .1)*step(-.47, z));
      if (fin) c = z < -.46 ? mix(vec3(1.,.78,.1), vec3(.05), smoothstep(.55,.85,abs(L.y)/(HMAX*.45))) : vec3(.55,.7,.95);
    #elif SP == 1
      // cá đuôi gai xanh: lam đậm, mảng đen hình bảng màu, đuôi vàng
      c = vec3(.05,.24,.88);
      // mảng đen hình bảng màu: một vệt từ mắt chạy dọc lưng, phình ra ôm lấy một ô xanh phía sau vây ngực
      vec2 q1 = vec2((z + .05)/.4, (yn - .3)/.42), q2 = vec2((z + .02)/.17, (yn - .22)/.15);
      float outer = smoothstep(1.02, .94, length(q1)), inner = smoothstep(.94, 1.04, length(q2));
      float streak = smoothstep(.1,.06, abs(yn - .3 - (z - .35)*.2))*step(.2, z)*step(z, .36);
      float pal = max(outer*inner, streak);
      c = mix(c, vec3(.02,.02,.07), pal*step(-.45,z));
      if (z < -.43) c = vec3(1.,.82,.06);
      if (fin && z >= -.43) c = mix(vec3(.05,.2,.8), vec3(.01), smoothstep(.75,.95,abs(yn) - .55));
    #elif SP == 2
      // cá bướm: thân vàng tươi, sọc đen qua mắt, đốm đen gần đuôi trên vây lưng
      c = vec3(1.,.86,.12);
      c = mix(c, vec3(.97,.96,.9), smoothstep(.15,.35,z)*.7);
      c = mix(c, vec3(.03), band(z, .33, .03));
      if (fin) { c = vec3(1.,.8,.1); c = mix(c, vec3(.02), smoothstep(.07,.04,length(vec2(z + .32, yn - 1.15)))); if (z < -.46) c = vec3(.98,.92,.7); }
    #elif SP == 3
      // cá hề: cam, ba vạch trắng viền đen, mép vây đen
      c = vec3(1.,.38,.03);
      float b1 = abs(z - .29 - .06*yn*yn), b2 = abs(z - .0 - .1*(1. - yn*yn)), b3 = abs(z + .37);
      float b = min(min(b1, b2 - .01), b3 + .02);
      c = mix(c, vec3(.02), smoothstep(.068,.058,b));
      c = mix(c, vec3(1.), smoothstep(.052,.042,b));
      if (fin) c = mix(vec3(1.,.42,.05), vec3(.02), smoothstep(.6,.85,max(abs(yn) - .55, (-.5 - z)*6.)));
    #else
      // cá thia xanh (chromis): xanh lục lam óng, bụng nhạt
      c = mix(vec3(.25,.75,.85), vec3(.10,.45,.90), smoothstep(-.4,.5,yn));
      if (fin) c = vec3(.35,.7,.95);
    #endif
      if (!fin) {
        c = mix(c, c*.6 + .38, smoothstep(-.35,-.85,yn)*.5);                                   // bụng sáng
        float sc = abs(fract(z*55. + yn*3.) - .5) + abs(fract(z*55. - yn*3.) - .5);           // vảy
        c *= .9 + .1*smoothstep(.3,.6,sc);
        c *= 1. - .25*band(z, .22 - .05*yn*yn, .006);                                         // khe mang
        vec2 e = vec2(z - .35, L.y - HMAX*.1); float er = HMAX*EYE;                           // mắt
        float d = length(e);
        c = mix(c, IRIS, smoothstep(er, er*.85, d));
        c = mix(c, vec3(.01), smoothstep(er*.6, er*.5, d));
        c = mix(c, vec3(1.), smoothstep(er*.22, er*.1, length(e - vec2(er*.25, er*.3))));
      } else c *= .85;
      return c;
    }`;
  const SPECIES = [
    // cá hồng xanh: đàn lớn xoáy tròn giữa nước
    { sp: 0, h: .26, w: .12, sk: 1.25, tail: 'fork', tailH: 1.3, d: [-.38, .22, .28], dShape: s => .7 + .3 * Math.sin(Math.PI * s), an: [-.42, -.12, .25], len: .26, n: 220, metal: .55, eye: .13, iris: [.9, .9, .95] },
    // cá đuôi gai xanh: thân cao, vây lưng dài
    { sp: 1, h: .56, w: .12, sk: 1.15, tail: 'lunate', tailH: .7, d: [-.42, .26, .15], dShape: s => Math.min(1, s * 4) * .95, an: [-.42, .02, .14], len: .25, n: 16, metal: .15, eye: .08, iris: [.1, .2, .6] },
    // cá bướm: thân tròn dẹt, mõm nhọn
    { sp: 2, h: .72, w: .09, sk: 1.05, tail: 'trunc', tailH: .4, d: [-.44, .18, .2], dShape: s => Math.min(1, s * 3) * (1 - .3 * s), an: [-.44, -.06, .17], len: .17, n: 10, metal: .1, eye: .06, iris: [.05, .05, .05] },
    // cá hề: vây lưng có khía
    { sp: 3, h: .4, w: .17, sk: 1.2, tail: 'round', tailH: .7, d: [-.38, .14, .3], dShape: s => .55 + .45 * Math.abs(Math.sin(Math.PI * (s * 1.6 + .1))), an: [-.38, -.12, .3], len: .1, n: 6, metal: .1, eye: .1, iris: [.9, .45, .1] },
    // cá thia xanh: nhỏ, đuôi chẻ
    { sp: 4, h: .42, w: .14, sk: 1.2, tail: 'fork', tailH: .9, d: [-.36, .2, .3], dShape: s => .6 + .4 * Math.sin(Math.PI * s), an: [-.4, -.1, .26], len: .08, n: 56, metal: .2, eye: .12, iris: [.2, .45, .6] },
  ];
  const fish = SPECIES.map(s => {
    const n = s.sp === 3 ? 6 : Math.round(s.n * (s.sp === 0 || s.sp === 4 ? Q : 1));
    const g = fishGeo(s), ph = new Float32Array(n);
    for (let i = 0; i < n; i++) ph[i] = R();
    g.setAttribute('aPh', new THREE.InstancedBufferAttribute(ph, 1));
    const v3 = a => `vec3(${a.map(x => x.toFixed(2)).join(',')})`;
    const mat = std({ roughness: .38, metalness: s.metal, side: THREE.DoubleSide }, {
      key: 'fish' + s.sp, v: 'attribute float aPh, aPart;\nvarying vec3 vLoc; varying float vPart;',
      vb: `vLoc = position; vPart = aPart;
           float tw = smoothstep(.3, -.72, position.z), ph = uTime*${s.sp === 0 ? '9.' : '6.5'} + aPh*6.2831;
           transformed.x += sin(ph - position.z*6.)*.085*tw*tw - sin(ph)*.012;
           if (aPart > 1.5) {   // vây ngực vẫy
             float sd = aPart > 2.5 ? 1. : -1., d = max(0., .2 - position.z);
             transformed.x += sd*(.5 + .5*sin(uTime*7. + aPh*9.))*d*.9;
           }`,
      f: `#define SP ${s.sp}\n#define HMAX ${s.h.toFixed(3)}\n#define EYE ${s.eye.toFixed(3)}\n#define IRIS ${v3(s.iris)}\n` + FISH_F,
      fc: 'diffuseColor.rgb = fishPat(vLoc);',
    });
    const m = new THREE.InstancedMesh(g, mat, n); m.frustumCulled = false; scene.add(tag(m, ['ca-fusilier', 'ca-duoi-gai-xanh', 'ca-buom', 'ca-he', 'ca-thia'][s.sp]));
    const off = []; for (let i = 0; i < n; i++) off.push({ a: R() * 6.283, r: R(), h: R() - .5, w: .6 + R() * .8, p: R() * 100 });
    return Object.assign({}, s, { m, n, off });
  });
  const o3 = new THREE.Object3D(), tmp = new THREE.Vector3(), vel = new THREE.Vector3();
  /* vị trí con cá thứ i của loài s ở thời điểm t (mỗi loài một kiểu bơi) */
  function fishPos(s, i, t, out) {
    const f = s.off[i];
    if (s.sp === 0) {   // đàn xoáy: vòng xuyến quanh một tâm trôi chậm
      const a = f.a + t * (.32 + .08 * f.w), r = 2.2 + f.r * 2.2, cy = -7.2 + Math.sin(t * .05) * .8;
      out.set(-4 + Math.sin(t * .04) * 2 + Math.cos(a) * r, cy + f.h * 2.6 + Math.sin(t * .7 + f.p) * .25, -6 + Math.sin(a) * r * .8);
    } else if (s.sp === 1 || s.sp === 2) {   // đàn nhỏ đi dạo quanh rạn, có lúc lượn ngang trước mặt người xem
      const g = s.sp === 1 ? 0 : Math.floor(i / 2), a = t * (s.sp === 1 ? .09 : .07) + g * 1.7 + (s.sp === 2 ? 2 : 0);
      const cx = 1.5 + Math.cos(a) * (5 + 2 * Math.sin(a * 2.3)), cz = 3 + Math.sin(a) * (5 + 2 * Math.cos(a * 1.7));
      const k = s.sp === 1 ? 1.3 : .35;
      out.set(cx + Math.cos(f.a + t * .3) * f.r * k, floorY(cx, cz) + 1.5 + f.h * k + Math.sin(t * .4 + f.p) * .3, cz + Math.sin(f.a + t * .3) * f.r * k);
    } else if (s.sp === 3) {   // cá hề quanh hải quỳ
      const [x, y, z] = ANEM[i % 2], a = f.a + Math.sin(t * .35 + f.p) * 2.4;
      out.set(x + Math.cos(a) * (.25 + f.r * .3), y + .25 + f.r * .3 + Math.sin(t * .9 + f.p) * .06, z + Math.sin(a) * (.25 + f.r * .3));
    } else {   // cá thia lơ lửng trên san hô nhánh
      const [x, y, z] = stag[i % stag.length], a = f.a + t * .25 * (f.w - 1.1);
      out.set(x + Math.cos(a) * (.2 + f.r * .5) + Math.sin(t * 1.7 + f.p) * .05, y + f.h * .5 + Math.sin(t * .8 + f.p) * .12, z + Math.sin(a) * (.2 + f.r * .5));
    }
    return out;
  }
  function updateFish(t) {
    for (const s of fish) {
      for (let i = 0; i < s.n; i++) {
        fishPos(s, i, t, tmp); fishPos(s, i, t - .12, vel); vel.subVectors(tmp, vel);
        if (vel.lengthSq() < 1e-7) vel.set(0, 0, 1);
        o3.position.copy(tmp); o3.lookAt(tmp.x + vel.x, tmp.y + vel.y * .5, tmp.z + vel.z);
        o3.scale.setScalar(s.len * (.85 + s.off[i].w * .25)); o3.updateMatrix(); s.m.setMatrixAt(i, o3.matrix);
      }
      s.m.instanceMatrix.needsUpdate = true;
    }
  }

  /* ---------- vích (rùa biển xanh, dài khoảng 1 m) ----------
     Mai hình tim: 5 tấm sống lưng, 4 cặp tấm sườn, vòng tấm rìa; mỗi tấm có vân toả tia nâu vàng.
     Da đầu và chân chèo phủ vảy lớn sẫm màu viền vàng nhạt. Chân trước dài như cánh, đập lên xuống như bay. */
  const turtle = new THREE.Group(), flip = [];
  {
    const shell = new THREE.SphereGeometry(1, 72, 40), p = shell.attributes.position;
    for (let k = 0; k < p.count; k++) {
      let x = p.getX(k), y = p.getY(k), z = p.getZ(k);
      const taper = 1 - .3 * Math.max(0, -z) * Math.max(0, -z) - .08 * Math.max(0, z);   // thuôn về phía sau như hình tim
      x *= .8 * taper;
      y = y > 0 ? .36 * Math.pow(y, 1.6) * (1 - .15 * Math.max(0, -z)) + .03 * Math.exp(-x * x * 40) * y : -.08 * Math.pow(-y, 1.3);   // gờ sống lưng nhẹ
      const edge = Math.exp(-Math.pow(p.getY(k) / .12, 2));   // mép mai hơi loe
      x *= 1 + .04 * edge; z *= 1 + .03 * edge;
      p.setXYZ(k, x, y, z);
    }
    shell.computeVertexNormals();
    const SCUTE = `varying vec3 vLoc;
      // các tâm tấm vảy mai (x, z) trong toạ độ mai
      vec4 scute(vec2 q){
        vec2 S[13];
        S[0] = vec2(0.,.66); S[1] = vec2(0.,.34); S[2] = vec2(0.,.02); S[3] = vec2(0.,-.3); S[4] = vec2(0.,-.6);
        S[5] = vec2(.44,.46); S[6] = vec2(.47,.14); S[7] = vec2(.44,-.18); S[8] = vec2(.34,-.48);
        S[9] = vec2(-.44,.46); S[10] = vec2(-.47,.14); S[11] = vec2(-.44,-.18); S[12] = vec2(-.34,-.48);
        float d1 = 9., d2 = 9.; int id = 0;
        for (int i = 0; i < 13; i++) { vec2 dd = (q - S[i])*vec2(1., 1.15); float d = length(dd);
          if (d < d1) { d2 = d1; d1 = d; id = i; } else if (d < d2) d2 = d; }
        return vec4(d2 - d1, float(id), q - S[id]);
      }
      vec3 hh3(vec2 p){ vec3 q = vec3(dot(p,vec2(127.1,311.7)), dot(p,vec2(269.5,183.3)), dot(p,vec2(419.2,371.9))); return fract(sin(q)*43758.5453); }
      vec2 skinCell(vec2 p){ vec2 i = floor(p), f = fract(p); float d1 = 8., d2 = 8.;
        for (int y=-1; y<=1; y++) for (int x=-1; x<=1; x++) { vec2 g = vec2(x,y), o = .5 + .4*(hh3(i+g).xy - .5)*2.; float d = length(g + o - f);
          if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
        return vec2(d2 - d1, d1); }
      vec3 skin(vec2 p){
        vec2 c = skinCell(p);
        vec3 dark = mix(vec3(.22,.16,.08), vec3(.30,.26,.12), hh3(floor(p)).z);
        return mix(vec3(.62,.55,.36), dark, smoothstep(.02,.08,c.x));
      }`;
    const shellM = std({ roughness: .5 }, {
      key: 'shell', v: 'varying vec3 vLoc;', vb: 'vLoc = position;', f: SCUTE,
      fc: `{ vec2 q = vLoc.xz; float rr = length(q*vec2(1./.8, 1.));
             vec3 base;
             if (rr > .86) {   // vòng tấm rìa
               float ang = atan(q.x, q.y), cell = floor(ang*3.8 + 12.), fa = fract(ang*3.8);
               base = mix(vec3(.30,.20,.09), vec3(.55,.40,.18), hh3(vec2(cell, 1.)).x);
               base = mix(base, vec3(.12,.08,.04), smoothstep(.06,.0,min(fa, 1. - fa)) + smoothstep(.87,.86,rr)*.8);
             } else {
               vec4 s = scute(q); float seed = s.y;
               // vân toả tia không đều + đốm loang, như mai vích thật
               float ang = atan(s.w, s.z), rl = length(s.zw);
               float ray = .5 + .5*sin(ang*5. + seed*3.7 + sin(ang*3. + seed)*1.5 + rl*10.);
               float blot = skinCell(q*7. + seed).y;
               vec3 dark = vec3(.22,.14,.06), amber = vec3(.60,.42,.18), olive = vec3(.38,.33,.15);
               base = mix(dark, mix(olive, amber, hh3(vec2(seed, 3.)).x), ray*.55*smoothstep(.0,.3,rl) + .25*smoothstep(.2,.6,blot));
               base = mix(base, vec3(.10,.07,.03), smoothstep(.035,.0,s.x));   // rãnh giữa các tấm
             }
             diffuseColor.rgb = vLoc.y < -.015 ? vec3(.86,.80,.58) : base; }`,
    });
    turtle.add(new THREE.Mesh(shell, shellM));
    const skinM = (scale, key) => std({ roughness: .65 }, {
      key: 'skin' + key, v: 'varying vec3 vLoc; varying float vDn;', vb: 'vLoc = position; vDn = objectNormal.y;', f: SCUTE + 'varying float vDn;',
      fc: `diffuseColor.rgb = mix(skin(vLoc.xz*${scale} + vLoc.y*3.), mix(vec3(.85,.78,.56), skin(vLoc.xz*${scale}), .25), smoothstep(-.2,-.6,vDn));`,
    });
    // đầu: mõm ngắn tròn, phủ vảy lớn
    const hg = new THREE.SphereGeometry(1, 32, 20), hp = hg.attributes.position;
    for (let k = 0; k < hp.count; k++) {
      let x = hp.getX(k) * .13, y = hp.getY(k) * .11, z = hp.getZ(k) * .2;
      const f = Math.max(0, z / .2);
      x *= 1 - .3 * f * f; y *= 1 - .25 * f * f + (y > 0 ? .1 * (1 - f) : 0); y -= .02 * f * f;
      hp.setXYZ(k, x, y, z);
    }
    hg.computeVertexNormals();
    const head = new THREE.Mesh(hg, skinM('28.', 'h')); head.position.set(0, .03, 1.16); turtle.add(head);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(.09, .12, .26, 16), skinM('40.', 'n')); neck.rotation.x = Math.PI / 2; neck.position.set(0, .01, .97); turtle.add(neck);
    const eyeM = wz(new THREE.MeshStandardMaterial({ color: 0x120c06, roughness: .15 }));
    [-1, 1].forEach(sd => { const e = new THREE.Mesh(new THREE.SphereGeometry(.026, 12, 8), eyeM); e.position.set(sd * .095, .065, 1.2); turtle.add(e); });
    // chân chèo: tấm dày mỏng hình cánh, gốc ở vai
    const paddle = (pts, depth) => {
      const sh = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, z)));
      const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelThickness: depth * .5, bevelSize: depth * .6, bevelSegments: 2, curveSegments: 6 });
      g.translate(0, 0, -depth / 2); g.rotateX(Math.PI / 2);
      const pp = g.attributes.position;   // cong xuống dần về phía đầu chân chèo
      for (let k = 0; k < pp.count; k++) { const x = pp.getX(k); pp.setY(k, pp.getY(k) - .16 * x * x); }
      g.computeVertexNormals(); return g;
    };
    const front = paddle([[0, .09], [.22, .12], [.46, .09], [.66, 0], [.8, -.13], [.76, -.17], [.56, -.1], [.3, -.07], [0, -.09]], .02);
    const rear = paddle([[0, .07], [.12, .1], [.22, .06], [.26, -.03], [.2, -.1], [.08, -.09], [0, -.06]], .018);
    const flipM = skinM('22.', 'f');
    [[front, .52, .55, true], [rear, .4, -.72, false]].forEach(([g, x, z, isFront]) => [-1, 1].forEach(sd => {
      const pivot = new THREE.Group(); pivot.position.set(sd * x, -.01, z);
      const m = new THREE.Mesh(g, flipM); m.scale.x = sd; m.rotation.y = -sd * (isFront ? .35 : .9);   // chân trước chếch ra sau, chân sau xoè ra
      pivot.add(m); turtle.add(pivot); flip.push({ pivot, sd, front: isFront });
    }));
    const tail = new THREE.Mesh(new THREE.ConeGeometry(.05, .18, 10), skinM('40.', 't')); tail.rotation.x = -Math.PI / 2; tail.position.set(0, -.01, -1.04); turtle.add(tail);
    turtle.scale.setScalar(.5);   // hình dựng theo mai dài ~2 đơn vị: thu về vích thật, mai ~1 m, sải chân chèo ~1,4 m
    scene.add(tag(turtle, 'vich'));
  }
  /* đường bơi: vòng bầu dục quanh rạn, đi ngang trước mặt người xem ở điểm dừng rạn san hô */
  const TURT = { cx: 2, cz: 2, rx: 6.5, rz: 5.5, y: -9.5 };
  const turtAt = (a, out) => out.set(TURT.cx + Math.cos(a) * TURT.rx, TURT.y + Math.sin(a * 2) * .7, TURT.cz + Math.sin(a) * TURT.rz);
  let turtA = 2.2;
  const tp = new THREE.Vector3(), tn = new THREE.Vector3();
  function updateTurtle(t, dt) {
    const w = t * 2.3, stroke = Math.sin(w);
    turtA += dt * (.065 + .03 * Math.max(0, -Math.cos(w)));   // nhanh lên một chút mỗi lần đập chân xuống
    turtAt(turtA, tp); turtAt(turtA + .03, tn);
    turtle.position.copy(tp); turtle.position.y += stroke * .04;
    turtle.lookAt(tn); turtle.rotateZ(-.16 + Math.sin(t * .7) * .04); turtle.rotateX(-stroke * .03);
    for (const f of flip) {
      if (f.front) {
        f.pivot.rotation.set(f.sd * .45 * Math.cos(w), -f.sd * .2 * Math.cos(w), f.sd * (.12 + .7 * stroke));
      } else {
        f.pivot.rotation.set(0, f.sd * .15 * Math.sin(t * .8), f.sd * .12 * Math.sin(w + 1));
      }
    }
  }

  /* ---------- vệt nắng xuyên nước ---------- */
  {
    const n = mobile ? 14 : 22, g = new THREE.InstancedBufferGeometry(), base = new THREE.PlaneGeometry(1, 1); base.translate(0, -.5, 0);
    g.index = base.index; g.attributes.position = base.attributes.position;
    const par = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { par[i * 4] = (R() - .5) * 60; par[i * 4 + 1] = (R() - .5) * 60; par[i * 4 + 2] = 1.2 + R() * 4; par[i * 4 + 3] = R(); }
    g.setAttribute('aP', new THREE.InstancedBufferAttribute(par, 4)); g.instanceCount = n;
    const ray = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: UNI + `attribute vec4 aP; varying vec2 vUv; varying float vDist, vDep, vSeed;
        void main(){
          vec2 c = uCam.xz + mod(aP.xy - uCam.xz + 30., 60.) - 30.;
          c += vec2(sin(uTime*.11 + aP.w*20.), cos(uTime*.09 + aP.w*13.))*1.5;
          vec3 ax = normalize(vec3(.22, -1., -.15)), b = vec3(c.x, 0., c.y);
          float L = 26. + aP.w*22.; vec3 mid = b + ax*L*.5;
          vec3 side = normalize(cross(ax, normalize(uCam - mid)));
          float along = -position.y; vec3 p = b + ax*along*L + side*position.x*aP.z;
          vUv = vec2(position.x + .5, along); vSeed = aP.w; vDist = length(p - uCam); vDep = -p.y;
          gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.); }`,
      fragmentShader: UNI + `varying vec2 vUv; varying float vDist, vDep, vSeed;
        void main(){
          float e = sin(vUv.x*3.14159); e = e*e;
          float a = e*pow(1. - vUv.y, 1.6)*smoothstep(0., .05, vUv.y)*smoothstep(.5, 2.5, vDist);
          a *= .55 + .45*sin(uTime*.6 + vSeed*40.);
          vec3 c = uSunCol*vec3(.7,.95,1.)*exp(-uK*vDep)*exp(-uS*vDist*.6);
          gl_FragColor = vec4(c*a*.11*uUnder, 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    ray.frustumCulled = false; ray.renderOrder = 5; scene.add(ray);
  }

  const shallow = scene.children.filter(o => !o.isLight && o !== dome);   // cảnh nông: ẩn khi đã xuống sâu cho nhẹ máy

  /* ---------- hạt lơ lửng ("tuyết biển", sinh vật phù du) ---------- */
  const U2 = Object.assign({ uProj: { value: 500 } }, U);
  {
    const n = mobile ? 900 : 2000, pos = new Float32Array(n * 3), sz = new Float32Array(n);
    for (let i = 0; i < n; i++) { pos[i * 3] = (R() - .5) * 36; pos[i * 3 + 1] = (R() - .5) * 36; pos[i * 3 + 2] = (R() - .5) * 36; sz[i] = R(); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aS', new THREE.BufferAttribute(sz, 1));
    const pts = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: U2, transparent: true, depthWrite: false,
      vertexShader: UNI + `uniform float uProj; attribute float aS; varying float vA, vL;
        void main(){
          vec3 p = position + vec3(sin(uTime*.13 + aS*40.)*.4, sin(uTime*.07 + aS*17.)*.3 - uTime*.012, cos(uTime*.11 + aS*23.)*.4);
          vec3 w = uCam + mod(p - uCam + 18., 36.) - 18.;
          vec4 mv = viewMatrix*vec4(w, 1.); gl_Position = projectionMatrix*mv;
          float d = -mv.z; gl_PointSize = clamp(uProj*(.012 + aS*.03)/max(d, .1), 1., 14.);
          vA = step(w.y, -.2)*smoothstep(.2, 1.2, d)*exp(-uS*d*1.4)*uUnder;
          // ở dưới sâu, hạt chỉ thấy khi lọt vào đèn (như cảnh quay từ tàu lặn)
          vL = uTorch*mix(smoothstep(.8,.97,dot(normalize(w - uCam), uFwd)), smoothstep(.3,.85,dot(normalize(w - uCam), uFwd)), uSub)/(1. + .02*d*d); }`,
      fragmentShader: UNI + `varying float vA, vL;
        void main(){ float d = length(gl_PointCoord - .5); if (d > .5) discard;
          vec3 c = vec3(.7,.85,.9)*(exp(-uK*max(0., -uCam.y))*.7 + .15*exp(-max(0., -uCam.y)*.02) + vL*1.6);
          gl_FragColor = vec4(c, pow(1. - d*2., 1.5)*vA*.5);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    pts.frustumCulled = false; scene.add(pts);
  }

  /* ---------- bọt khí: người lặn thở ra, và khi vừa nhảy xuống nước ---------- */
  const BN = 160, bub = { p: new Float32Array(BN * 3), v: new Float32Array(BN), s: new Float32Array(BN), life: new Float32Array(BN), k: 0 };
  {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(bub.p, 3)); g.setAttribute('aS', new THREE.BufferAttribute(bub.s, 1));
    bub.g = g;
    const pts = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: U2, transparent: true, depthWrite: false,
      vertexShader: UNI + `uniform float uProj; attribute float aS; varying float vA;
        void main(){ vec4 mv = viewMatrix*vec4(position, 1.); gl_Position = projectionMatrix*mv;
          float d = -mv.z; gl_PointSize = clamp(uProj*aS/max(d, .05), 0., 60.); vA = step(position.y, -.05)*step(.001, aS)*uUnder; }`,
      fragmentShader: UNI + `varying float vA;
        void main(){ vec2 q = gl_PointCoord - .5; float d = length(q); if (d > .5) discard;
          float rim = smoothstep(.32, .48, d)*(1. - smoothstep(.48, .5, d));
          float hi = smoothstep(.14, .0, length(q - vec2(-.15, -.15)));
          vec3 c = vec3(.85,.95,1.)*exp(-uK*max(0., -uCam.y)*.6);
          gl_FragColor = vec4(c, (rim*.8 + hi*.9 + .06)*vA);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    pts.frustumCulled = false; pts.renderOrder = 6; scene.add(pts);
  }
  function emitBubbles(n, at, spread) {
    for (let j = 0; j < n; j++) {
      const i = bub.k++ % BN;
      bub.p[i * 3] = at.x + (Math.random() - .5) * spread; bub.p[i * 3 + 1] = at.y + (Math.random() - .5) * spread; bub.p[i * 3 + 2] = at.z + (Math.random() - .5) * spread;
      bub.v[i] = .5 + Math.random() * .8; bub.s[i] = .004 + Math.random() * .012; bub.life[i] = 7;
    }
  }
  function updateBubbles(t, dt) {
    for (let i = 0; i < BN; i++) {
      if (bub.life[i] <= 0) { bub.s[i] = 0; continue; }
      bub.life[i] -= dt; bub.p[i * 3 + 1] += bub.v[i] * dt; bub.p[i * 3] += Math.sin(t * 6 + i) * .15 * dt; bub.p[i * 3 + 2] += Math.cos(t * 5 + i) * .15 * dt;
      bub.s[i] *= 1 + dt * .03;
      if (bub.p[i * 3 + 1] > 0) bub.life[i] = 0;
    }
    bub.g.attributes.position.needsUpdate = true; bub.g.attributes.aS.needsUpdate = true;
  }

  /* ---------- camera: bay giữa các điểm dừng, kéo để nhìn quanh ---------- */
  const cam = { pos: new THREE.Vector3(...STOPS[0].cam), look: new THREE.Vector3(...STOPS[0].look), yaw: 0, pitch: 0 };
  let flight = null;
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  /* bay giữa hai điểm dừng: đi qua các điểm dừng ở giữa (và điểm "via" của chúng) để không xuyên qua đáy, vách */
  let at = 0;
  function goStop(i, ms = 4200) {
    const s = STOPS[i], path = [cam.pos.clone()];
    const via = k => (STOPS[k].via || []).map(v => new THREE.Vector3(...v));
    if (i > at) for (let k = at + 1; k <= i; k++) path.push(...via(k), new THREE.Vector3(...STOPS[k].cam));
    else { for (let k = at; k > i; k--) path.push(...via(k).reverse(), new THREE.Vector3(...STOPS[k - 1].cam)); }
    if (path.length < 2) path.push(new THREE.Vector3(...s.cam));
    path[path.length - 1] = new THREE.Vector3(...s.cam);
    const len = [0]; for (let k = 1; k < path.length; k++) len.push(len[k - 1] + path[k].distanceTo(path[k - 1]));
    at = i;
    return new Promise(res => {
      if (flight) flight.res();
      flight = { path, len, l0: cam.look.clone(), p1: path[path.length - 1], l1: new THREE.Vector3(...s.look), y0: cam.yaw, pi0: cam.pitch, t: 0, ms, res };
      if (s.id === 'ran-san-ho') turtA = 1.25 - .55;   // vích bơi ngang qua trước mặt lúc vừa tới rạn
    });
  }
  /* chạm (không kéo) vào một sinh vật: tia từ camera trúng hình nào thì lấy hình đó; trượt thì lấy con
     gần điểm chạm nhất trên màn hình (cá nhỏ khó bấm trúng). Chỉ xét vật đang hiện và trong 45 m */
  const caster = new THREE.Raycaster(), ndc = new THREE.Vector2(), pv = new THREE.Vector3(), pm = new THREE.Matrix4(), sph = new THREE.Sphere();
  const shown = o => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
  const ownerOf = o => { for (; o; o = o.parent) if (o.userData.pick) return o; return null; };
  function pickAt(cx, cy) {
    const r = canvas.getBoundingClientRect(), px = cx - r.left, py = cy - r.top;
    ndc.set(px / r.width * 2 - 1, -(py / r.height) * 2 + 1);
    caster.setFromCamera(ndc, camera); caster.far = 45;
    const list = pickables.filter(shown);
    const hit = caster.intersectObjects(list, true)[0];
    if (hit) return { o: ownerOf(hit.object), i: hit.instanceId ?? 0 };
    let best = null, bi = 0, bd = Math.max(26, r.width * .035);
    const test = (o, world, rad, i = 0) => {
      if (rad > 2.5) return;   // vật to (xác tàu, cá voi) chỉ chọn khi bấm trúng hình
      pv.copy(world); const d = pv.distanceTo(camera.position); if (d > 45) return;
      pv.project(camera); if (pv.z > 1 || pv.z < -1) return;
      const sx = (pv.x + 1) / 2 * r.width, sy = (1 - pv.y) / 2 * r.height;
      const pr = rad / d * r.height / (2 * Math.tan(camera.fov * Math.PI / 360));
      const dd = Math.hypot(sx - px, sy - py) - pr;
      if (dd < bd) { bd = dd; best = ownerOf(o); bi = i; }
    };
    for (const o of list) {
      o.updateWorldMatrix(true, false);
      if (o.isInstancedMesh) {
        if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
        for (let i = 0; i < o.count; i++) {
          o.getMatrixAt(i, pm); pm.premultiply(o.matrixWorld);
          sph.copy(o.geometry.boundingSphere).applyMatrix4(pm); test(o, sph.center, sph.radius, i);
        }
      } else {
        const b = new THREE.Box3().setFromObject(o); if (b.isEmpty()) continue;
        b.getBoundingSphere(sph); test(o, sph.center, sph.radius);
      }
    }
    return best ? { o: best, i: bi } : null;
  }
  let drag = null;
  canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t0: performance.now(), id: e.pointerId }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointerup', e => {
    if (!drag || e.pointerId !== drag.id || !onPick) return;
    if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 8 && performance.now() - drag.t0 < 600) { const p = pickAt(e.clientX, e.clientY); if (p) onPick(p.o.userData.pick, p.o, p.i); }
  });
  canvas.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    cam.yaw -= (e.clientX - drag.x) * .0045; cam.pitch = Math.max(-1.2, Math.min(1.2, cam.pitch - (e.clientY - drag.y) * .0045));
    drag.x = e.clientX; drag.y = e.clientY;
  });
  const end = () => { drag = null; }; canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);

  /* ---------- vòng vẽ ---------- */
  let last = performance.now(), wasUnder = false, nextBreath = 3, running = true, shallowOn = true;
  const deep = buildDeep({ THREE, scene, std, U, U2, UNI, R, mobile, noise3, fbm, floorY, tag });
  const dir = new THREE.Vector3(), look = new THREE.Vector3();
  function resize() {
    const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    U2.uProj.value = h * renderer.getPixelRatio() * .5 / Math.tan(camera.fov * Math.PI / 360);
  }
  addEventListener('resize', resize); resize();
  function frame(now) {
    if (!running) return;
    requestAnimationFrame(frame);
    const ms = now - last, dt = Math.min(.05, ms / 1000); last = now;
    const r = governor.feed(ms); if (r !== renderer.getPixelRatio()) { renderer.setPixelRatio(r); resize(); }
    const t = (U.uTime.value += dt);

    if (flight) {
      flight.t += dt * 1000 / flight.ms; const k = ease(Math.min(1, flight.t));
      const { path, len } = flight, L = len[len.length - 1] * k; let j = 1; while (j < len.length - 1 && len[j] < L) j++;
      cam.pos.lerpVectors(path[j - 1], path[j], len[j] > len[j - 1] ? (L - len[j - 1]) / (len[j] - len[j - 1]) : 1);
      cam.look.lerpVectors(flight.l0, flight.l1, k);
      cam.yaw = flight.y0 * (1 - k); cam.pitch = flight.pi0 * (1 - k);
      if (flight.t >= 1) { const f = flight; flight = null; f.res(); }
    }
    camera.position.copy(cam.pos);
    camera.position.y += cam.pos.y > -.5 ? Math.sin(t * .9) * .22 : Math.sin(t * .55) * .07;
    camera.position.x += Math.sin(t * .31) * .05;
    dir.subVectors(cam.look, cam.pos).normalize();
    const th = Math.atan2(dir.x, dir.z) + cam.yaw, ph = Math.max(-1.45, Math.min(1.45, Math.asin(dir.y) + cam.pitch));
    look.set(Math.sin(th) * Math.cos(ph), Math.sin(ph), Math.cos(th) * Math.cos(ph)).add(camera.position);
    camera.lookAt(look);
    camera.getWorldDirection(U.uFwd.value);

    const under = camera.position.y < 0;
    U.uUnder.value = under ? 1 : 0; U.uCam.value.copy(camera.position);
    if (under !== wasUnder) { if (under) emitBubbles(90, camera.position.clone().add(U.uFwd.value.clone().multiplyScalar(1.2)), 1.6); wasUnder = under; }
    if (under && camera.position.y > -45 && t > nextBreath) { nextBreath = t + 4.5 + Math.random() * 2; emitBubbles(14, camera.position.clone().add(new THREE.Vector3(0, -.35, 0)).addScaledVector(U.uFwd.value, .5), .25); }

    const snap = NEAR / NSEG; surfNear.position.set(Math.round(camera.position.x / snap) * snap, 0, Math.round(camera.position.z / snap) * snap);
    surfFar.position.x = camera.position.x; surfFar.position.z = camera.position.z;
    dome.position.copy(camera.position);

    const cy = camera.position.y, sub = Math.min(1, Math.max(0, (-cy - 28) / 14));
    U.uSub.value = sub;   // từ khoảng 45 m: đèn pha tàu lặn rộng và mạnh hơn đèn cầm tay
    const isShallow = cy > -150; if (isShallow !== shallowOn) { shallowOn = isShallow; for (const o of shallow) o.visible = isShallow; }
    if (isShallow) { updateFish(t); updateTurtle(t, dt); }
    updateBubbles(t, dt); deep.update(t, dt, cy);
    renderer.render(scene, camera);
    if (show) renderShowcase(dt);
    onFrame && onFrame(Math.max(0, -camera.position.y));
  }
  requestAnimationFrame(frame);

  /* ---------- khung xem riêng trong thẻ sinh vật: bản sao con được chọn, phóng cho vừa khung, xoay chậm.
     Dùng một renderer thứ hai trên canvas trong thẻ (dùng chung hình và vật liệu). Đặt con vật ở y = +500
     (trên mặt biển) và tắt nước khi vẽ, để thấy màu thật dưới ánh sáng trắng như ảnh chụp trong bể. */
  let show = null;
  function showcase(obj, el, i = 0) {
    if (!show || show.el !== el) {
      const r = new THREE.WebGLRenderer({ canvas: el, antialias: true, alpha: true });
      r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = .95;
      r.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); r.setClearColor(0x000000, 0);
      const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(28, 1, .01, 50), holder = new THREE.Group();
      holder.position.set(0, 500, 0); sc.add(holder);
      sc.add(new THREE.HemisphereLight(0xe8f4ff, 0x3a3430, 1.05));
      const kl = new THREE.DirectionalLight(0xffffff, 1.6); kl.position.set(2, 503, 3); kl.target = holder; sc.add(kl);
      const rim = new THREE.DirectionalLight(0x9fd8ff, .8); rim.position.set(-3, 501, -2); rim.target = holder; sc.add(rim);
      show = { r, sc, cam, holder, el, yaw: 0, pitch: .12, auto: true };
      let d = null;   // kéo để xoay con vật
      el.addEventListener('pointerdown', e => { d = { x: e.clientX, y: e.clientY }; show.auto = false; el.setPointerCapture(e.pointerId); });
      el.addEventListener('pointermove', e => { if (!d) return; show.yaw += (e.clientX - d.x) * .01; show.pitch = Math.max(-1, Math.min(1, show.pitch + (e.clientY - d.y) * .01)); d.x = e.clientX; d.y = e.clientY; });
      el.addEventListener('pointerup', () => { d = null; });
    }
    const { holder } = show;
    holder.clear();
    /* chọn phần cần vẽ: hình vô hình (vùng bấm) thì lấy hình thật cạnh nó; vật nhiều mảnh (xác tàu) lấy đủ mảnh;
       loài vẽ bằng nhiều lớp instanced cùng thứ tự (giun ống: ống, cổ, mang) lấy đúng con thứ i của mỗi lớp */
    const key = obj.userData.pick, sib = obj.parent ? obj.parent.children.filter(c => c.userData.pick === key) : [obj];
    const real = c => !(c.material && c.material.visible === false);
    let base = real(obj) ? obj : (sib.find(real) || obj);
    // mỗi phần là [hình gốc, chỉ số instance hoặc -1 nếu là hình thường]
    let parts = [[base, base.isInstancedMesh ? Math.min(i || 0, base.count - 1) : -1]];
    const m4 = new THREE.Matrix4(), col = new THREE.Color(), pos = new THREE.Vector3(), cen = new THREE.Vector3();
    const CLUSTER = { 'hai-quy': .6, 'co-bien': .4, 'vem-mieng-phun': .3 };   // loài dựng từ nhiều mảnh nhỏ: lấy cả cụm quanh chỗ chạm
    if (key === 'titanic' || key === 'sua-ong') {   // vật dựng từ nhiều mảnh: lấy đủ (mũi tàu kèm nhũ gỉ; sứa ống kèm thân và xúc tu)
      parts = [];
      const keys = key === 'titanic' ? ['titanic', 'nhu-gi'] : [key];
      for (const c of obj.parent.children.filter(c => keys.includes(c.userData.pick) && real(c)))
        if (c.isInstancedMesh) for (let j = 0; j < c.count; j++) parts.push([c, j]); else parts.push([c, -1]);
    }
    else if (CLUSTER[key]) {
      if (base.isInstancedMesh) { base.getMatrixAt(parts[0][1], m4); cen.setFromMatrixPosition(m4); } else cen.copy(base.position);
      parts = [];
      for (const c of sib.filter(real)) {
        if (c.isInstancedMesh) { for (let j = 0; j < c.count; j++) { c.getMatrixAt(j, m4); if (pos.setFromMatrixPosition(m4).distanceTo(cen) < CLUSTER[key]) parts.push([c, j]); } }
        else if (c.position.distanceTo(cen) < CLUSTER[key]) parts.push([c, -1]);
      }
      if (!parts.length) parts = [[base, base.isInstancedMesh ? 0 : -1]];
    }
    else if (base.isInstancedMesh) parts = sib.filter(c => c.isInstancedMesh && c.count === base.count && real(c)).map(c => [c, parts[0][1]]);
    const inner = new THREE.Group();
    const groups = new Map();   // gộp các instance cùng một hình vào một InstancedMesh
    for (const [p, k] of parts) {
      if (k < 0) { const c = p.clone(); c.traverse(o => { o.frustumCulled = false; o.visible = true; }); inner.add(c); continue; }
      if (!groups.has(p)) groups.set(p, []); groups.get(p).push(k);
    }
    for (const [p, ks] of groups) {
      const c = new THREE.InstancedMesh(p.geometry, p.material, ks.length);
      ks.forEach((k, j) => { p.getMatrixAt(k, m4); c.setMatrixAt(j, m4); if (p.instanceColor) { p.getColorAt(k, col); c.setColorAt(j, col); } });
      c.matrix.copy(p.matrix); c.matrix.decompose(c.position, c.quaternion, c.scale); c.frustumCulled = false; inner.add(c);
    }
    if (base.userData.extra && parts.length === 1) for (const e of base.userData.extra(parts[0][1])) { e.frustumCulled = false; inner.add(e); }   // vd. xúc tu sứa
    show.glow = parts.some(([p]) => p.material && p.material.isShaderMaterial);   // sứa: vật liệu tự tính ánh sáng theo đèn
    holder.add(inner); holder.rotation.set(0, 0, 0); inner.position.set(0, 0, 0); inner.scale.setScalar(1);
    holder.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(inner),   // không "precise": hộp của InstancedMesh đã tính theo ma trận con
      size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3()).sub(holder.position);
    const k = .5 / Math.max(size.length() / 2, 1e-4);   // quả cầu bao quanh có bán kính .5: xoay kiểu gì cũng lọt khung
    inner.scale.setScalar(k); inner.position.copy(mid).multiplyScalar(-k);
    show.yaw = -.6; show.pitch = .12; show.auto = true; show.on = true;
  }
  function renderShowcase(dt) {
    if (!show.on) return;
    const { r, sc, cam, holder, el } = show, w = el.clientWidth, h = el.clientHeight;
    if (!w || !h) return;
    if (el.width !== Math.round(w * r.getPixelRatio()) || el.height !== Math.round(h * r.getPixelRatio())) { r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
    if (show.auto) show.yaw += dt * .35;
    holder.rotation.set(show.pitch, show.yaw, 0);
    const half = Math.min(cam.fov * Math.PI / 360, Math.atan(Math.tan(cam.fov * Math.PI / 360) * cam.aspect)), dist = .5 / Math.sin(half) * 1.04;
    cam.position.set(0, 500.05, dist); cam.lookAt(0, 500, 0);
    const keep = [U.uUnder.value, U.uTorch.value, U.uSub.value], cpos = U.uCam.value.clone(), fwd = U.uFwd.value.clone();
    U.uUnder.value = 0; U.uTorch.value = show.glow ? .4 : .35; U.uSub.value = 1; U.uCam.value.copy(cam.position); cam.getWorldDirection(U.uFwd.value);   // đèn chớp nhẹ từ máy ảnh
    r.render(sc, cam);
    [U.uUnder.value, U.uTorch.value, U.uSub.value] = keep; U.uCam.value.copy(cpos); U.uFwd.value.copy(fwd);
  }

  return {
    showcase,
    hideShowcase() { if (show) { show.on = false; show.holder.clear(); } },
    goStop,
    get depth() { return Math.max(0, -camera.position.y); },
    setTorch(on) { const to = on ? 1 : 0, from = U.uTorch.value, t0 = performance.now(); const step = () => { const k = Math.min(1, (performance.now() - t0) / 400); U.uTorch.value = from + (to - from) * k; if (k < 1) requestAnimationFrame(step); }; step(); },
    stop() { running = false; },
  };
}

/* ---------- gộp hình khối (đều đã toNonIndexed), tô màu đỉnh nếu thiếu ---------- */
function paint(g, rgb) {
  const n = g.attributes.position.count, c = new Float32Array(n * 3);
  for (let k = 0; k < n; k++) { c[k * 3] = rgb[0]; c[k * 3 + 1] = rgb[1]; c[k * 3 + 2] = rgb[2]; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
}
function merge(geos, rgb = [1, 1, 1]) {
  let n = 0; for (const g of geos) n += g.attributes.position.count;
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3);
  let o = 0;
  for (const g of geos) {
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.color) paint(g, rgb);
    P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3); C.set(g.attributes.color.array, o * 3);
    o += g.attributes.position.count;
  }
  const m = new THREE.BufferGeometry();
  m.setAttribute('position', new THREE.BufferAttribute(P, 3)); m.setAttribute('normal', new THREE.BufferAttribute(N, 3)); m.setAttribute('color', new THREE.BufferAttribute(C, 3));
  return m;
}

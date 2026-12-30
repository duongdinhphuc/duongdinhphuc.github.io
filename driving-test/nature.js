/* Phần làm sân giống thật: ảnh chụp mặt đường, cỏ, trời; cây dựng bằng ảnh nhiều góc; cỏ quanh xe. Nguồn ảnh: img/NGUON.md */
import * as THREE from 'three';
import { ROADS, onRoad } from './course.js';

const url = n => new URL(`./img/${n}.webp`, import.meta.url).href, loader = new THREE.TextureLoader();
/* mạng hỏng, ảnh không về: dùng một màu trơn (cây và cỏ thì trong suốt) để vẫn vào tập được */
const PLAIN = { asphalt: [118, 118, 118, 255], grass: [92, 112, 58, 255], tree: [0, 0, 0, 0], tuft: [0, 0, 0, 0], 'sky-day': [150, 180, 212, 255], 'sky-rain': [150, 155, 160, 255], 'sky-night': [14, 17, 28, 255] };
const plain = name => { const t = new THREE.DataTexture(new Uint8Array(PLAIN[name] || [128, 128, 255, 255]), 1, 1); t.needsUpdate = true; return t; };
export async function photo(name, color = true) {
  const t = await loader.loadAsync(url(name)).catch(() => loader.loadAsync(url(name) + '?lai')).catch(() => plain(name)); t.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
export async function loadPhotos() {
  const names = ['asphalt', 'asphalt-n', 'grass', 'grass-n', 'tree', 'tree-n', 'tuft'], list = await Promise.all(names.map(n => photo(n, !n.endsWith('-n'))));
  return Object.fromEntries(names.map((n, i) => [n, list[i]]));
}
export const soft = { value: new THREE.Color() };       // ánh sáng trời rọi vào chỗ khuất nắng của cây cỏ
export const wet = { value: 0 };                     // 1 là trời mưa, mặt đường đọng nước

/* đốm loang tính sẵn vào một ảnh nhỏ, lặp mỗi 256 ô, để máy yếu khỏi phải tính lại cho từng điểm ảnh */
const speck = (() => { const d = new Uint8Array(65536).map(() => Math.random() * 256), t = new THREE.DataTexture(d, 256, 256, THREE.RedFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; })();
const NOISE = `uniform sampler2D speck;float ns(vec2 p){return texture2D(speck,p/256.).r;}
float fb(vec2 p){return ns(p)*.55+ns(p*2.1+7.)*.3+ns(p*4.3+3.)*.15;}`;
const LOOKS = {
  /* nhựa đường: hai cỡ vân trộn nhau cho khỏi thấy ô lặp, chỗ đậm chỗ nhạt, vài vết nứt, trời mưa có vũng nước */
  road: `vec3 a=texture2D(map,q/2.3).rgb,b=texture2D(map,vec2(q.x*.8-q.y*.6,q.x*.6+q.y*.8)/4.1).rgb;float n=fb(q*.22),m=fb(q*.9+40.);
    vec3 c=mix(a,b,smoothstep(.35,.65,n));c*=mix(.74,1.12,n)*mix(.9,1.08,m);
    float k=abs(ns(q*.55+ns(q*2.3)*.35)-.5),f=fwidth(k);c*=1.-.28*smoothstep(.006+f,.0,k)*smoothstep(.8,.9,ns(q*.11+9.));
    pud=wet*smoothstep(.52,.62,fb(q*.3+17.));c*=mix(1.,.55,wet)*mix(1.,.72,pud);rough=mix(mix(.93,.42,wet),.04,pud);`,
  grass: `vec3 a=texture2D(map,q/2.6).rgb,b=texture2D(map,vec2(q.x*.6-q.y*.8,q.x*.8+q.y*.6)/7.7).rgb;float n=fb(q*.09),m=fb(q*.6+11.);
    vec3 c=mix(a,b,.25+.5*n);c*=mix(.8,1.25,m);c=mix(vec3(dot(c,vec3(.3,.6,.1))),c,.82)*vec3(1.08,1.,.92);c=mix(c,c*vec3(1.32,1.1,.78),smoothstep(.5,.75,n)*.7);c*=mix(1.,.7,wet);rough=1.;`,
  /* sơn kẻ đường: mòn và bụi */
  paint: `vec3 c=vec3(mix(.72,1.,fb(q*1.7)));c*=mix(.62,1.,smoothstep(.16,.3,ns(q*19.)*.6+ns(q*47.)*.4));c*=mix(1.,.8,wet);rough=mix(.75,.35,wet);`,
  /* bê tông sơn: bó vỉa, tường */
  concrete: `vec2 w=vec2(q.x+q.y,wP.y*3.+q.x*.3);vec3 c=vec3(mix(.7,1.04,fb(w*2.4)))*mix(.86,1.,ns(w*31.));c*=mix(1.,.75,wet);rough=mix(.9,.5,wet);`,
};
/* phủ vân theo toạ độ sân lên một vật liệu */
export function ground(m, look, bump = null, k = .6) {
  m.onBeforeCompile = s => {
    s.uniforms.wet = wet; s.uniforms.speck = { value: speck }; s.uniforms.nMap = { value: bump };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 wP;').replace('#include <project_vertex>', '#include <project_vertex>\nwP=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 wP;uniform float wet;uniform sampler2D nMap;${NOISE}`)
      .replace('#include <map_fragment>', `float rough=1.,pud=0.;vec2 q=vec2(wP.x,-wP.z);{${LOOKS[look]}diffuseColor.rgb*=c;}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=rough;')
      .replace('#include <normal_fragment_maps>', bump ? `{vec3 t=texture2D(nMap,q/${look === 'grass' ? '2.6' : '1.1'}).xyz*2.-1.;normal=normalize(normal+(viewMatrix*vec4(t.x,0.,-t.y,0.)).xyz*${k.toFixed(2)}*(1.-pud));}` : '');
  };
  m.customProgramCacheKey = () => look + !!bump + k; return m;
}

/* ---- cây: mỗi cây là một tấm ảnh luôn quay về máy quay, có hướng sáng riêng từng chỗ nên vẫn ăn nắng; nhìn từ trên xuống thì đổi sang ảnh chụp từ trên ---- */
const DOWN = 'vec3 cam=-(transpose(mat3(viewMatrix))*viewMatrix[3].xyz);bool down=viewMatrix[1][2]>.85;';
const treeVert = top => `${DOWN}vec3 F=normalize(vec3(cam.x-at.x,0.,cam.z-at.z)+vec3(0.,0.,1e-4)),R=normalize(cross(vec3(0.,1.,0.),F));
  ${top ? 'float ca=cos(at.w*9.),sa=sin(at.w*9.);R=vec3(ca,0.,sa);F=vec3(-sa,0.,ca);vec3 transformed=down?at.xyz+vec3(0.,at.w*.62,0.)+(R*position.x-F*(position.y-.5))*at.w:vec3(0.);' : 'vec3 transformed=down?vec3(0.):at.xyz+R*position.x*at.w*look.y+vec3(0.,position.y*at.w-.06,0.);'}`;
function treeMesh(photos, list, top) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, 0, 0, .5, 0, 0, .5, 1, 0, -.5, 1, 0], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('at', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(t => [t.x, 0, -t.y, t.s])), 4));
  g.setAttribute('cell', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(t => [top ? 3 : t.k, t.kind ? 1 : 0])), 2));
  g.setAttribute('look', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(t => [t.tint, t.flip])), 2)); g.instanceCount = list.length;
  const inject = lit => s => {
    s.uniforms.nMap = { value: photos['tree-n'] }; s.uniforms.soft = soft;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 at;attribute vec2 cell,look;varying vec3 wR,wU,wF;varying float tint;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv=(clamp(uv,.004,.996)+cell)/vec2(4.,2.);tint=look.x;')
      .replace('#include <begin_vertex>', treeVert(top) + (top ? 'wR=R;wU=-F;wF=vec3(0.,1.,0.);' : 'wR=R*look.y;wU=vec3(0.,1.,0.);wF=F;'));
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 wR,wU,wF;varying float tint;uniform sampler2D nMap;uniform vec3 soft;')
      .replace('#include <map_fragment>', `vec4 tx=texture2D(map,vMapUv);float lod=max(0.,.5*log2(max(dot(dFdx(vMapUv*2048.),dFdx(vMapUv*2048.)),dot(dFdy(vMapUv*2048.),dFdy(vMapUv*2048.)))));diffuseColor=vec4(tx.rgb*mix(vec3(1.),vec3(1.25,1.08,.7),tint)*${top ? '1.8' : '2.1'},min(1.,tx.a*(1.+lod*.22)));`);
    if (lit) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', '{vec3 t=texture2D(nMap,vMapUv).xyz*2.-1.;normal=normalize((viewMatrix*vec4(wR*t.x+wU*(t.y+.35)+wF*t.z,0.)).xyz);}').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*soft;');
  };
  const m = new THREE.MeshLambertMaterial({ map: photos.tree, alphaTest: .45, side: THREE.DoubleSide, alphaToCoverage: true }); m.onBeforeCompile = inject(true); m.customProgramCacheKey = () => 'tree' + top;
  const o = new THREE.Mesh(g, m); o.frustumCulled = false;
  if (!top) { const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: photos.tree, alphaTest: .45, side: THREE.DoubleSide }); d.onBeforeCompile = inject(false); d.customProgramCacheKey = () => 'treeD'; o.customDepthMaterial = d; o.castShadow = true; }
  return o;
}
export function plant(scene, photos, list) { scene.add(treeMesh(photos, list, false), treeMesh(photos, list, true)); }

/* ---- cỏ mọc quanh xe: một thảm khóm cỏ đi theo xe, chỗ có đường thì không mọc ---- */
const AREA = [-40, -45, 220, 190];                   // góc và cỡ vùng của bản đồ mặt đường
export function roadMask(extra) {
  const c = document.createElement('canvas'), K = 8; c.width = AREA[2] * K; c.height = AREA[3] * K; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = g.strokeStyle = '#fff'; g.lineWidth = .8 * K; g.lineJoin = 'round';
  for (const p of [...ROADS, ...extra]) { g.beginPath(); p.forEach(([x, y]) => g.lineTo((x - AREA[0]) * K, c.height - (y - AREA[1]) * K)); g.closePath(); g.fill(); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return t;
}
export function lawn(photos, mask, n, layer) {
  const W = 26, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, 0, 0, .5, 0, 0, .5, 1, 0, -.5, 1, 0], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a.set([Math.random() * W, Math.random() * W, Math.random(), Math.random() * 6.28], i * 4); g.setAttribute('at', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n;
  const U = { mask: { value: mask }, mid: { value: new THREE.Vector2() } }, m = new THREE.MeshLambertMaterial({ map: photos.tuft, alphaTest: .4, side: THREE.DoubleSide, alphaToCoverage: true });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, { soft });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 at;uniform sampler2D mask;uniform vec2 mid;varying float vH,vS;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv=vec2((clamp(uv.x,.01,.99)+step(.5,fract(at.z*7.)))*.5,uv.y);')
      .replace('#include <begin_vertex>', `vec2 p=mod(at.xy-mid,${W}.)-${W / 2}.;float far=length(p);p+=mid;vec2 mu=vec2((p.x-(${AREA[0]}.))/${AREA[2]}.,(-p.y-(${AREA[1]}.))/${AREA[3]}.);
        float k=step(texture2D(mask,mu).r,.2)*smoothstep(${W / 2}.,${W / 2 - 4}.,far);vec3 cam=-(transpose(mat3(viewMatrix))*viewMatrix[3].xyz);k*=1.-smoothstep(.22,.5,cam.y/length(cam-vec3(p.x,0.,p.y)));float h=mix(.05,.13,at.z*at.z);vH=position.y;vS=at.z;vec3 transformed=vec3(p.x+cos(at.w)*position.x*.42*k,position.y*h*k-.045,p.y+sin(at.w)*position.x*.42*k)+vec3(-sin(at.w),0.,cos(at.w))*position.y*h*k*(fract(at.z*13.)-.5)*1.6;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vH,vS;uniform vec3 soft;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*soft*.8;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb*=mix(vec3(.42,.6,.36),vec3(.86,1.02,.62),smoothstep(.1,.6,vH))*mix(.8,1.2,vS);').replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);');
  };
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.receiveShadow = true; o.layers.set(layer); o.userData.follow = (x, z) => U.mid.value.set(x, z); return o;
}
/* chọn chỗ trồng: gốc cách đường đủ xa, tán không chồng nhau quá nhiều */
export function orchard(n, blocked) {
  let seed = 20261230; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, out = [];
  const clear = (x, y, r) => { for (let i = 0; i < 10; i++) { const t = i * .6283; if (onRoad(x + Math.cos(t) * r, y + Math.sin(t) * r) || onRoad(x + Math.cos(t) * r * .5, y + Math.sin(t) * r * .5)) return false; } return !onRoad(x, y) && !blocked(x, y); };
  const push = (x, y, kind) => { const h = kind ? 8 + rnd() * 3 : 4.4 + rnd() * 1.6, s = kind ? h / .76 : h / .69; out.push({ x, y, s, kind, k: Math.floor(rnd() * 3), tint: rnd() * .55, flip: rnd() > .5 ? 1 : -1 }); };
  for (let i = 0, tries = 0; i < n && tries < 6000; tries++) { const x = -24 + rnd() * 190, y = -26 + rnd() * 155, kind = rnd() > .62 ? 1 : 0, r = kind ? 7.5 : 4.2; if (clear(x, y, r) && !out.some(t => Math.hypot(t.x - x, t.y - y) < (t.kind + kind ? 7 : 5))) { push(x, y, kind); i++; } }
  return { out, push, rnd };
}

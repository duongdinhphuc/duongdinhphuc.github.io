/* Cây: mỗi cây là một tấm ảnh chụp thật luôn quay về máy quay, có hướng bề mặt từng chỗ nên vẫn ăn nắng;
   nhìn từ trên xuống thì đổi sang ảnh chụp từ trên. Lá đổi màu theo mùa, cây có hoa thì nhuộm màu hoa. */
import * as THREE from 'three';
import { NATURE, NATURE_HEAD } from './world.js';

const quad = () => {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, 0, 0, .5, 0, 0, .5, 1, 0, -.5, 1, 0], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); return g;
};
const VERT = top => `vec3 cam=-(transpose(mat3(viewMatrix))*viewMatrix[3].xyz);bool down=viewMatrix[1][2]>.85;
  vec3 F=normalize(vec3(cam.x-at.x,0.,cam.z-at.z)+vec3(0.,0.,1e-4)),R=normalize(cross(vec3(0.,1.,0.),F));
  ${top ? `float ca=cos(at.w*9.),sa=sin(at.w*9.);R=vec3(ca,0.,sa);F=vec3(-sa,0.,ca);
  vec3 transformed=down?at.xyz+vec3(0.,at.w*.62,0.)+(R*position.x-F*(position.y-.5))*at.w:vec3(0.);wR=R;wU=-F;wF=vec3(0.,1.,0.);`
    : 'vec3 transformed=down?vec3(0.):at.xyz+R*position.x*at.w*look.y+vec3(0.,position.y*at.w-.1,0.);wR=R*look.y;wU=vec3(0.,1.,0.);wF=F;'}`;
function treeMesh(photos, list, top) {
  const g = quad(), A = (n, f, k) => g.setAttribute(n, new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(f)), k)), c = new THREE.Color();
  A('at', t => [t.x, t.y, t.z, t.s], 4); A('cell', t => [top ? 3 : t.k, t.kind ? 0 : 1], 2); A('look', t => [t.tint, t.flip], 2);
  A('bloom', t => t.bloom ? [...c.set(t.bloom).toArray(), 1] : [0, 0, 0, 0], 4); g.instanceCount = list.length;
  const inject = lit => sh => {
    Object.assign(sh.uniforms, NATURE, { nMap: { value: photos['tree-n'] } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 at,bloom;attribute vec2 cell,look;varying vec3 wR,wU,wF;varying vec4 vBloom;varying float tint;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv=(clamp(uv,.004,.996)+cell)/vec2(4.,2.);tint=look.x;vBloom=bloom;').replace('#include <begin_vertex>', VERT(top));
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${NATURE_HEAD}varying vec3 wR,wU,wF;varying vec4 vBloom;varying float tint;uniform sampler2D nMap;`)
      .replace('#include <map_fragment>', `vec4 tx=texture2D(map,vMapUv);vec2 dx=dFdx(vMapUv*2048.),dy=dFdy(vMapUv*2048.);float lod=max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy))));
        float leaf=smoothstep(.98,1.12,tx.g/max(tx.r,.001)),L=dot(tx.rgb,vec3(.3,.6,.1)),h=fract(sin(dot(floor(vMapUv*vec2(560.,280.)),vec2(12.99,78.23)))*43758.5);
        vec3 col=tx.rgb*mix(vec3(1.),vec3(1.12,1.06,.72),tint)*mix(vec3(1.9,1.8,1.75),vec3(2.7,3.3,2.2),leaf);
        col=mix(col,vBloom.rgb*(.25+L*9.),vBloom.a*leaf*step(.22,h));
        col=mix(col,mix(vec3(.72,.2,.04),vec3(.95,.55,.08),fract(tint*7.))*(.2+L*9.),uAutumn*leaf*.9*(1.-uWinter));
        diffuseColor=vec4(col,min(1.,tx.a*(1.+lod*.22)));
        if(leaf>.5&&h<uWinter*.55)discard;`);
    if (lit) sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', `{vec3 t=texture2D(nMap,vMapUv).xyz*2.-1.;vec3 wn=normalize(wR*t.x+wU*(t.y+.4)+wF*t.z);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.74,.8,.88),uSnow*smoothstep(.2,.75,wn.y));normal=normalize((viewMatrix*vec4(wn,0.)).xyz);}`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*ambientLightColor*mix(.85,.2,smoothstep(250.,1100.,vFogDepth));');
  };
  const m = new THREE.MeshLambertMaterial({ map: photos.tree, alphaTest: .45, side: THREE.DoubleSide, alphaToCoverage: true }); m.onBeforeCompile = inject(true); m.customProgramCacheKey = () => 'cay' + top;
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.receiveShadow = false;
  const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: photos.tree, alphaTest: .45, side: THREE.DoubleSide }); d.onBeforeCompile = inject(false); d.customProgramCacheKey = () => 'cayBong' + top;
  o.customDepthMaterial = d; o.castShadow = true; return o;
}
/* list: { x, y, z, h: cao mấy mét, kind: 0 tán tròn dày · 1 tán thưa thân cong, bloom: màu hoa } */
export function plantTrees(scene, photos, list, r) {
  for (const t of list) { t.s = t.h / (t.kind ? .69 : .76); t.k = Math.floor(r() * 3); t.tint = r() * .7; t.flip = r() > .5 ? 1 : -1; }
  scene.add(treeMesh(photos, list, false), treeMesh(photos, list, true));
}

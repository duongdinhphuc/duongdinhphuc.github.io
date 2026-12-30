/* Trời nắng, mưa, tối: màu trời, ánh sáng, đèn xe, hạt mưa, mặt đường ướt, kính lái có nước và cần gạt. */
import * as THREE from 'three';
import { CAR } from './car.js';
import { photo, wet, soft } from './nature.js';

/* gain: độ sáng ảnh trời; far: sương xa; hemi, sun, env: ánh sáng trời, nắng, ánh phản chiếu */
const LOOK = {
  day: { img: 'sky-day', gain: 1.5, fog: '#b9c9da', far: [110, 900], hemi: .55, sun: 4.6, env: 1.05, expo: .8, soft: [.34, .4, .46] },
  rain: { img: 'sky-rain', gain: 1.25, fog: '#8f9aa3', far: [18, 230], hemi: .9, sun: .35, env: 1.15, expo: .85, soft: [.42, .46, .5] },
  night: { img: 'sky-night', gain: .8, fog: '#0b0f18', far: [40, 420], hemi: .34, sun: .3, env: 1.3, expo: 1.05, soft: [.03, .036, .055] },
  nightRain: { img: 'sky-rain', gain: .035, fog: '#090c12', far: [12, 130], hemi: .34, sun: .15, env: 1.4, expo: 1.05, soft: [.03, .036, .055] },
};
/* mặt trời trong ảnh trời nắng nằm ở cột .596, cao 48,6 độ; xoay cả bầu trời để nắng chiếu chéo từ sau lưng xe lúc xuất phát */
const HI = 48.6 * Math.PI / 180, AZ = Math.atan2(.62, -.55), PIC = (.596 * 2 - 0) * Math.PI, TURN = Math.atan2(Math.sin(PIC), Math.cos(PIC)) - AZ, HORIZON = 1088 / 2048;
const toSun = new THREE.Vector3(Math.cos(AZ) * Math.cos(HI), Math.sin(HI), Math.sin(AZ) * Math.cos(HI));
export const RAIN_LAYER = 3;                      // chỉ khung hình chính vẽ hạt mưa, gương và khung nhìn từ trên thì không

function rainDrops(n) {
  const base = new Float32Array(n * 6), end = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { const p = [Math.random() * 26, Math.random() * 11, Math.random() * 26]; base.set(p, i * 6); base.set(p, i * 6 + 3); end[i * 2 + 1] = 1; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(base, 3)); g.setAttribute('end', new THREE.BufferAttribute(end, 1));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, at: { value: new THREE.Vector3() }, c: { value: new THREE.Color() } },
    vertexShader: 'attribute float end;uniform float t;uniform vec3 at;varying float a;void main(){vec3 B=vec3(26.,11.,26.);vec3 p=mod(position-vec3(0.,t*9.,0.)-at,B)-B*vec3(.5,.15,.5);a=smoothstep(2.6,3.6,length(p.xz))*.34;p+=vec3(.02,.42,.03)*end;gl_Position=projectionMatrix*viewMatrix*vec4(p+at,1.);}',
    fragmentShader: 'uniform vec3 c;varying float a;void main(){gl_FragColor=vec4(c,a);}' });
  const o = new THREE.LineSegments(g, m); o.frustumCulled = false; o.visible = false; o.layers.set(RAIN_LAYER); o.renderOrder = 5; return o;
}
/* kính lái: giọt nước đọng dần, cần gạt đi qua thì sạch */
function windshield() {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([.74, .96, 2.1, -.74, .96, 2.1, -.58, 1.38, 1.21, .58, 1.38, 1.21], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: { value: 0 }, c: { value: new THREE.Color() } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 u;uniform float t;uniform vec3 c;const float T=1.7;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float wipe(vec2 p,vec2 o,inout float bar){vec2 d=p-o;float r=length(d),f=atan(d.y,d.x),k=(f-.12)/2.5,w=6.28318/T,now=.12+2.5*(.5-.5*cos(w*t));
  if(r<.74){vec2 q=vec2(cos(now),sin(now));bar=max(bar,smoothstep(.011,.006,abs(d.x*q.y-d.y*q.x))*step(0.,dot(d,q)));}
  if(r>.74||r<.08||k<0.||k>1.)return 9.;float a=acos(1.-2.*k)/w;return min(mod(t-a,T),mod(t+a,T));}
float drops(vec2 p,float s,float since){vec2 g=p*s,i=floor(g);float a=h(i),b=h(i+7.3);vec2 o=vec2(.3+.4*a,.3+.4*b);float R=.1+.2*h(i+3.1);return step(b*2.4,since)*smoothstep(R,R*.55,length(fract(g)-o));}
void main(){vec2 p=u*vec2(1.5,1.);float bar=0.;float s=min(wipe(p,vec2(.28,-.04),bar),wipe(p,vec2(.88,-.04),bar));
  float d=max(drops(p,24.,s),drops(p+4.7,43.,s)*.8);gl_FragColor=mix(vec4(c,d*.42),vec4(.02,.02,.025,.95),bar);}` });
  const o = new THREE.Mesh(g, m); o.visible = false; o.renderOrder = 6; o.layers.set(2); return o;
}

export function createSky({ renderer, scene, hemi, sun, car, yard, mobile }) {
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1000, 64, 32, 0, Math.PI * 2, 0, Math.PI * HORIZON).scale(-1, 1, 1), new THREE.MeshBasicMaterial({ fog: false, depthWrite: false })); dome.rotation.y = TURN; dome.renderOrder = -1; dome.frustumCulled = false; scene.add(dome);
  /* ánh phản chiếu trên xe và mặt đường ướt lấy từ chính ảnh trời, phía dưới là màu đất */
  const pm = new THREE.PMREMGenerator(renderer), es = new THREE.Scene(), earth = new THREE.Mesh(new THREE.CircleGeometry(900, 32).rotateX(-Math.PI / 2).translate(0, -3, 0), new THREE.MeshBasicMaterial()), copy = dome.clone(); es.add(copy, earth); const pics = {}, envs = {};
  const load = async L => { const t = pics[L.img] ||= await photo(L.img); t.wrapT = THREE.ClampToEdgeWrapping; return t; };
  const rain = rainDrops(mobile ? 700 : 1500), glass = windshield(); scene.add(rain); car.cab.add(glass);
  const spot = (z, tz, angle) => { const l = new THREE.SpotLight('#fff', 0, 60, angle, .7, 1.4); l.position.set(0, .75, z); l.target.position.set(0, -.6, tz); l.visible = false; car.root.add(l, l.target); return l; };
  const head = spot(CAR.front + .05, CAR.front + 15, .62), tail = spot(-CAR.rear - .05, -CAR.rear - 6, .8); let s = { night: false, rain: false };
  return {
    toSun, get night() { return s.night; },
    async set(o) {
      const n = { night: !!o.night, rain: !!o.rain }, key = n.night ? (n.rain ? 'nightRain' : 'night') : n.rain ? 'rain' : 'day', L = LOOK[key], pic = await load(L); s = n;
      dome.material.map = pic; dome.material.color.setScalar(L.gain); dome.material.needsUpdate = true;
      if (!envs[key]) { earth.material.color.set(n.night ? '#07080a' : n.rain ? '#4a4d48' : '#6f7360'); envs[key] = pm.fromScene(es, 0, .1, 1500).texture; } scene.environment = envs[key]; scene.environmentIntensity = L.env;
      scene.fog.color.set(L.fog); [scene.fog.near, scene.fog.far] = L.far; hemi.intensity = L.hemi; sun.intensity = L.sun; sun.color.set(s.night ? '#a9c0ff' : '#fff0d8'); renderer.toneMappingExposure = L.expo; wet.value = s.rain ? 1 : 0; soft.value.setRGB(...L.soft); yard.setNight(s.night);
      head.visible = tail.visible = s.night; rain.visible = glass.visible = s.rain; rain.material.uniforms.c.value.set(s.night ? '#5d6a7c' : '#eef4f7'); glass.material.uniforms.c.value.set(s.night ? '#39424f' : '#dfe7ea');
    },
    frame(c, dt) {
      if (s.night) { head.intensity = 190; const back = c.gear === 'R'; tail.color.set(back ? '#fff4e0' : '#ff3a22'); tail.intensity = back ? 75 : 9; }
      if (s.rain) { rain.material.uniforms.t.value += dt; rain.material.uniforms.at.value.copy(car.root.position); glass.material.uniforms.t.value += dt; }
    },
  };
}

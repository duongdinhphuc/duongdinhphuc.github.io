/* Trời nắng, mưa, tối: màu trời, ánh sáng, đèn xe, hạt mưa, mặt đường ướt, kính lái có nước và cần gạt. */
import * as THREE from 'three';
import { CAR } from './car.js';

const LOOK = {
  day: { low: [.72, .82, .87], top: [.16, .38, .68], fog: '#dbe8ee', far: [90, 420], hemi: 1.5, sun: 2.4, env: .5 },
  rain: { low: [.66, .7, .72], top: [.42, .47, .51], fog: '#a9b2b6', far: [22, 170], hemi: 1.45, sun: .35, env: .45 },
  night: { low: [.07, .09, .15], top: [.012, .018, .045], fog: '#0c111c', far: [25, 190], hemi: .32, sun: .2, env: .04 },
  nightRain: { low: [.06, .07, .1], top: [.02, .024, .035], fog: '#0b0e14', far: [12, 95], hemi: .25, sun: .1, env: .04 },
};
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

export function createSky({ scene, sky, hemi, sun, car, road, mobile }) {
  const rain = rainDrops(mobile ? 700 : 1500), glass = windshield(); scene.add(rain); car.cab.add(glass);
  const spot = (z, tz, angle) => { const l = new THREE.SpotLight('#fff', 0, 60, angle, .7, 1.4); l.position.set(0, .75, z); l.target.position.set(0, -.6, tz); l.visible = false; car.root.add(l, l.target); return l; };
  const head = spot(CAR.front + .05, CAR.front + 15, .62), tail = spot(-CAR.rear - .05, -CAR.rear - 6, .8), color = road.color.clone(); let s = { night: false, rain: false };
  return {
    set(o) {
      s = { night: !!o.night, rain: !!o.rain }; const L = LOOK[s.night ? (s.rain ? 'nightRain' : 'night') : s.rain ? 'rain' : 'day'];
      sky.material.uniforms.low.value.set(...L.low); sky.material.uniforms.top.value.set(...L.top); scene.fog.color.set(L.fog); [scene.fog.near, scene.fog.far] = L.far;
      hemi.intensity = L.hemi; sun.intensity = L.sun; sun.color.set(s.night ? '#a9c0ff' : '#fff3dd'); scene.environmentIntensity = L.env;
      road.roughness = s.rain ? .38 : .95; road.color.copy(color).multiplyScalar(s.rain ? .62 : 1);
      head.visible = tail.visible = s.night; rain.visible = glass.visible = s.rain; rain.material.uniforms.c.value.set(s.night ? '#5d6a7c' : '#eef4f7'); glass.material.uniforms.c.value.set(s.night ? '#39424f' : '#dfe7ea');
    },
    frame(c, dt) {
      if (s.night) { head.intensity = 190; const back = c.gear === 'R'; tail.color.set(back ? '#fff4e0' : '#ff3a22'); tail.intensity = back ? 75 : 9; }
      if (s.rain) { rain.material.uniforms.t.value += dt; rain.material.uniforms.at.value.copy(car.root.position); glass.material.uniforms.t.value += dt; }
    },
  };
}

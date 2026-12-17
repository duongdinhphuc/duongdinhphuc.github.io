/* Đêm ngoài trời quanh một bếp lửa: mặt đất, cỏ khô, bóng cây xa, trời sao, bếp đá, lửa bập bùng, tàn lửa.
   Bếp ở gốc toạ độ. Dùng cho chương lửa (Homo erectus) và chương nhiều loài người. */
import * as THREE from 'three';
import { smoothNormals } from './savanna.js';
import { rng } from '../film.js';
import { glowDot } from '../chapters/rig.js';

export function createCampfire({ lite = false, seed = 31, ground: groundCol = '#5a4630', grassCol = '#8a7448' } = {}) {
  const R = rng(seed), night = new THREE.Group();
  /* ── đêm trên đồng cỏ ── */
  const height = (x, z) => 0.12 * Math.sin(x * 0.3) * Math.cos(z * 0.25) + 0.04 * Math.sin(x * 1.3 + z);
  const gg = new THREE.PlaneGeometry(90, 90, 120, 120).rotateX(-Math.PI / 2), gp = gg.attributes.position;
  for (let i = 0; i < gp.count; i++) gp.setY(i, height(gp.getX(i), gp.getZ(i)));
  gg.computeVertexNormals();
  const gm = new THREE.MeshStandardMaterial({ roughness: 1, color: groundCol });
  gm.onBeforeCompile = sh => {
    sh.vertexShader = 'varying vec3 vW;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vW = (modelMatrix * vec4(transformed, 1.)).xyz;');
    sh.fragmentShader = `varying vec3 vW;
      float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n2(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), u.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), u.x), u.y); }\n` + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        float n = n2(vW.xz * 1.3) * .5 + n2(vW.xz * 6.) * .3 + n2(vW.xz * 31.) * .2;
        diffuseColor.rgb *= .7 + .6 * n;
        float r = length(vW.xz);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.08, .07, .06), smoothstep(.75, .35, r));   // tro than quanh bếp`);
  };
  const ground = new THREE.Mesh(gg, gm); ground.receiveShadow = true; night.add(ground);

  // cỏ khô thưa: lá mảnh nhân bản
  const blade = new THREE.PlaneGeometry(0.03, 0.45, 1, 3).translate(0, 0.22, 0), bp = blade.attributes.position;
  for (let i = 0; i < bp.count; i++) { const y = bp.getY(i); bp.setX(i, bp.getX(i) * (1 - y / 0.45)); bp.setZ(i, 0.06 * y * y * 5); }
  const GN = lite ? 3000 : 7000, grass = new THREE.InstancedMesh(blade, new THREE.MeshStandardMaterial({ color: grassCol, side: THREE.DoubleSide, roughness: 1 }), GN);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), v = new THREE.Vector3(), c = new THREE.Color();
  for (let i = 0; i < GN; i++) {
    let x, z; do { x = (R() - 0.5) * 40; z = (R() - 0.5) * 40; } while (Math.hypot(x, z) < 2.4);
    q.setFromEuler(new THREE.Euler((R() - 0.5) * 0.4, R() * 6.3, (R() - 0.5) * 0.4)); const k = 0.6 + R() * 0.9;
    grass.setMatrixAt(i, m4.compose(v.set(x, height(x, z), z), q, sc.set(k, k, k))); grass.setColorAt(i, c.setHSL(0.1 + R() * 0.04, 0.35, 0.3 + R() * 0.2));
  }
  night.add(grass);

  // bóng cây keo xa xa in trên nền trời
  const treeMat = new THREE.MeshBasicMaterial({ color: '#05070c', fog: false });
  for (let i = 0; i < 9; i++) {
    const a = R() * Math.PI * 2, d = 28 + R() * 12, x = Math.cos(a) * d, z = Math.sin(a) * d, h = 3 + R() * 3;
    const t = new THREE.Group();
    t.add(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, h, 5).translate(0, h / 2, 0), treeMat));
    t.add(new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6).scale(2.5 + R() * 1.5, 0.45, 2 + R()).translate(0, h + 0.2, 0), treeMat));
    t.position.set(x, 0, z); night.add(t);
  }

  // trời đêm: dải ngân hà và sao
  const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, fog: false, depthWrite: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 vD;
      float h3(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      void main(){
        vec3 d = normalize(vD); float up = max(d.y, 0.);
        vec3 col = mix(vec3(.05, .06, .1), vec3(.01, .015, .035), pow(up, .5));
        vec3 band = normalize(vec3(.4, .5, .77)); float mw = exp(-pow(dot(d, band) * 5., 2.));
        col += vec3(.08, .08, .11) * mw * smoothstep(0., .2, up);
        vec3 c = floor(d * 380.); float s = h3(c); col += vec3(.9, .92, 1.) * step(.9975 - mw * .004, s) * h3(c + 1.) * smoothstep(0., .15, up);
        gl_FragColor = vec4(col, 1.);
      }`,
  }));
  night.add(sky);

  /* bếp lửa: vòng đá, củi chéo, ngọn lửa là các tấm sáng xoay về máy quay */
  const stones = new THREE.Group();
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2, g = new THREE.IcosahedronGeometry(0.07 + R() * 0.03, 2).scale(1.2, 0.7, 1);
    const st = new THREE.Mesh(smoothNormals(g), new THREE.MeshStandardMaterial({ color: '#57524b', roughness: 0.9 }));
    st.position.set(Math.cos(a) * 0.36, 0.03, Math.sin(a) * 0.36); st.castShadow = true; stones.add(st);
  }
  night.add(stones);
  const logMat = new THREE.MeshStandardMaterial({ color: '#2d1f14', roughness: 0.9, emissive: '#ff4a10', emissiveIntensity: 0 });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3, lg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.032, 0.42, 7), logMat);
    lg.position.set(Math.cos(a) * 0.17, 0.06, Math.sin(a) * 0.17); lg.lookAt(0, 0.16, 0); lg.rotateX(Math.PI / 2);   // củi dựng chụm đầu vào giữa
    night.add(lg);
  }
  /* ngọn lửa: nhiều đốm sáng cộng màu bốc lên, nhỏ dần, chuyển từ vàng sang đỏ rồi tắt */
  const FN = lite ? 50 : 80, hot = new THREE.Color('#ffd27a'), mid = new THREE.Color('#ff7a1a'), cool = new THREE.Color('#a01e05');
  const puffs = Array.from({ length: FN }, () => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowDot(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    night.add(sp); return { sp, k: [R(), R(), R(), R()] };
  });
  const flames = { update(τ) {
    for (const { sp, k: [a, b, s, z] } of puffs) {
      const life = (τ * (0.9 + 0.8 * s) + a) % 1, r = 0.11 * (1 - life) * (0.3 + b * 0.7), ang = b * 40 + τ * 2;
      sp.position.set(Math.cos(ang) * r + 0.04 * Math.sin(τ * 5 + a * 9) * life, 0.07 + life * (0.42 + 0.25 * z), Math.sin(ang) * r);
      sp.scale.setScalar((0.16 + 0.1 * z) * (1 - life * 0.7));
      sp.material.color.copy(hot).lerp(mid, Math.min(1, life * 2)).lerp(cool, Math.max(0, life * 2 - 1)).multiplyScalar(0.55 * (1 - life) * (1 - life));
    }
  } };
  const fireLight = new THREE.PointLight('#ff9040', 6, 14, 1.6); fireLight.position.set(0, 0.45, 0);
  fireLight.castShadow = true; fireLight.shadow.mapSize.set(lite ? 512 : 1024, lite ? 512 : 1024); fireLight.shadow.bias = -0.0005; fireLight.shadow.normalBias = 0.025;
  night.add(fireLight, new THREE.HemisphereLight('#2a3550', '#0a0806', 0.35));

  // tàn lửa bay lên
  const EN = 90, ep = new Float32Array(EN * 3), seeds = Array.from({ length: EN }, () => [R(), R(), R()]);
  const eg = new THREE.BufferGeometry(); eg.setAttribute('position', new THREE.BufferAttribute(ep, 3));
  const embers = new THREE.Points(eg, new THREE.PointsMaterial({ size: 0.025, map: glowDot(), color: '#ffb060', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  night.add(embers);


  const fl0 = 6;
  return {
    group: night, height, fireLight,
    update(τ, camera) {
      const fl = 0.75 + 0.15 * Math.sin(τ * 13.1) + 0.1 * Math.sin(τ * 7.3 + 1) + 0.08 * Math.sin(τ * 23.7);
      fireLight.intensity = fl0 * fl; fireLight.position.x = 0.03 * Math.sin(τ * 9); logMat.emissiveIntensity = 0.12 + 0.08 * fl;
      flames.update(τ);
      for (let i = 0; i < EN; i++) {
        const [a, b, s] = seeds[i], life = (τ * (0.25 + 0.2 * s) + a) % 1;
        ep.set([Math.sin(a * 40 + τ * (0.6 + s)) * 0.12 * (1 + life * 3), 0.2 + life * 2.6, Math.cos(b * 40 + τ * (0.5 + s)) * 0.12 * (1 + life * 3)], i * 3);
      }
      eg.attributes.position.needsUpdate = true;
    },
  };
}

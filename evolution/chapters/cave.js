/* Chương 6 · Bùng nổ nhận thức (30 giây).
   0 – 15 s: trong hang, ánh đuốc. Vách trái có tranh vẽ tự dựng theo phong cách tranh hang (không chép một bức có thật):
   hình bàn tay in âm bản bằng màu đất đỏ, một con lợn rừng, vài người cầm giáo nhỏ. Một người tinh khôn áp bàn tay
   lên vách, thổi màu quanh tay để tạo thêm một hình bàn tay mới.
   15 – 30 s: quả địa cầu, các vệt sáng cho thấy người tinh khôn toả ra từ châu Phi tới châu Á, châu Âu, châu Úc, châu Mỹ.
   Tuổi ghi trên mỗi điểm là tuổi tối thiểu theo di chỉ khảo cổ. */
import * as THREE from 'three';
import { createHumanoid, BODY } from '../humanoid.js';
import { createEarth, ll } from '../envs/earth.js';
import { smooth, lerp, clamp01, rng } from '../film.js';
import { shotRig, glowDot, label, dip } from './rig.js';

export const LENGTH = 30;
const SWITCH = 15;
const WALL_X = -1.55, HAND = new THREE.Vector3(WALL_X + 0.06, 1.32, 3.0);

/* tranh vách hang: vẽ lên canvas, chiếu lên vách theo toạ độ (z, y) */
function artCanvas(newOnly) {
  const W = 4096, H = 1024, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'), R = rng(newOnly ? 5 : 3);
  const X = z => (z / 8) * W, Y = y => H - (y / 2) * H;         // vách z 0 → 8 m, cao 0 → 2 m
  const ochre = 'rgba(150,52,30,';
  // hình bàn tay in âm bản: phun màu thành quầng, chừa lại hình bàn tay
  const hand = (z, y, s, rot) => {
    const cx = X(z), cy = Y(y), k = s * (W / 8);
    const tmp = document.createElement('canvas'); tmp.width = tmp.height = Math.ceil(k * 2.6);
    const t = tmp.getContext('2d'), o = tmp.width / 2;
    for (let i = 0; i < 2600; i++) {                              // hạt màu phun, dày ở giữa, thưa ra ngoài
      const a = R() * Math.PI * 2, r = Math.pow(R(), 0.5) * k * 0.95;
      t.fillStyle = ochre + (0.05 + 0.08 * R()) + ')'; t.beginPath(); t.arc(o + Math.cos(a) * r, o + Math.sin(a) * r, 2 + R() * 5, 0, 7); t.fill();
    }
    t.globalCompositeOperation = 'destination-out'; t.translate(o, o + k * 0.15); t.rotate(rot); t.fillStyle = '#000';
    t.beginPath(); t.ellipse(0, 0, k * 0.34, k * 0.4, 0, 0, 7); t.fill(); t.fillRect(-k * 0.25, 0, k * 0.5, k * 0.75);   // lòng bàn tay, cổ tay                       // lòng bàn tay
    [[-0.26, -0.55, 0.35, -0.35], [-0.1, -0.75, 0.48, -0.08], [0.07, -0.78, 0.5, 0.02], [0.22, -0.7, 0.45, 0.12], [0.36, -0.15, 0.36, 0.9]].forEach(([fx, fy, len, ang]) => {
      t.save(); t.translate(fx * k, fy * k * 0.6); t.rotate(ang); t.beginPath(); t.roundRect(-k * 0.08, -len * k * 1.15, k * 0.16, len * k * 1.15, k * 0.08); t.fill(); t.restore();
    });
    g.drawImage(tmp, cx - o, cy - o);
  };
  if (newOnly) { hand(3.0, 1.32, 0.11, 0.1); return c; }
  hand(1.2, 1.25, 0.1, -0.2); hand(1.5, 1.45, 0.11, 0.15); hand(2.2, 1.1, 0.1, -0.05); hand(3.6, 1.5, 0.095, 0.3); hand(4.1, 1.2, 0.1, -0.1);
  // lợn rừng: dáng tự vẽ bằng nét màu đỏ, chấm lông gáy
  g.save(); g.translate(X(5.4), Y(1.25)); g.scale(2.2, 2.2); g.fillStyle = ochre + '0.55)'; g.strokeStyle = ochre + '0.8)'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(-90, 0); g.bezierCurveTo(-80, -45, 40, -55, 80, -20); g.lineTo(110, -5); g.lineTo(104, 8); g.lineTo(80, 10);
  g.bezierCurveTo(60, 30, -50, 35, -90, 0); g.fill(); g.stroke();
  [[-60, 18], [-40, 20], [40, 18], [60, 14]].forEach(([x, y]) => { g.beginPath(); g.moveTo(x, y); g.lineTo(x + 3, y + 42); g.stroke(); });
  for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(-40 + i * 12, -42 + Math.abs(i - 4) * 2); g.lineTo(-44 + i * 12, -58); g.stroke(); }
  g.restore();
  // người đi săn: hình que nhỏ cầm giáo
  const hunter = (z, y, s, dir) => {
    g.save(); g.translate(X(z), Y(y)); g.scale(2 * s * dir, 2 * s); g.strokeStyle = ochre + '0.75)'; g.lineWidth = 3.5; g.lineCap = 'round';
    g.beginPath(); g.arc(0, -46, 6, 0, 7); g.stroke();
    g.beginPath(); g.moveTo(0, -40); g.lineTo(2, -14); g.lineTo(-8, 8); g.moveTo(2, -14); g.lineTo(12, 6); g.moveTo(0, -32); g.lineTo(14, -24); g.lineTo(-30, -44); g.lineTo(36, -16); g.stroke();
    g.restore();
  };
  hunter(6.5, 1.15, 1, -1); hunter(6.8, 1.05, 0.9, -1); hunter(7.1, 1.2, 0.95, -1);
  return c;
}

export function createCave({ lite }) {
  const R = rng(61), scene = new THREE.Group(), cave = new THREE.Group(), globe = new THREE.Group(); scene.add(cave, globe);

  /* ── lòng hang: ống méo nhìn từ bên trong, sàn phẳng ── */
  const SEG = lite ? 90 : 160, RING = lite ? 48 : 72, L = 16;
  const geo = new THREE.CylinderGeometry(1, 1, L, RING, SEG, true).rotateX(Math.PI / 2).translate(0, 0, L / 2 - 4);
  const p = geo.attributes.position, nz = (x, y, z) => Math.sin(x * 2.1 + z * 0.7) * Math.cos(y * 1.7 - z * 0.4) * 0.5 + Math.sin(z * 3.3 + y * 2.9) * 0.25 + Math.sin(x * 7 + y * 6 + z * 5) * 0.08;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(y, x);
    const w = 1.7 + 0.3 * Math.sin(z * 0.5) + 0.35 * nz(x * 1.3, y * 1.3, z * 1.1) + 0.12 * nz(x * 4, y * 4, z * 3), h = 1.4 + 0.2 * Math.sin(z * 0.37 + 1) + 0.3 * nz(y * 1.2, x * 1.2, z) + 0.1 * nz(y * 5, x * 5, z * 4);
    let X = Math.cos(a) * w, Y = 1.2 + Math.sin(a) * h;
    if (X < 0 && Y > 0.3 && Y < 2.1 && z > -0.2 && z < 8.2) X = Math.min(X, WALL_X) + 0.04 * nz(x * 3, y * 3, z * 3);  // vách có tranh: phẳng hơn
    if (Y < 0) Y = -0.02 * (1 + nz(x, y, z));
    p.setXYZ(i, X, Y, z);
  }
  geo.computeVertexNormals();
  const art = new THREE.CanvasTexture(artCanvas(false)), art2 = new THREE.CanvasTexture(artCanvas(true));
  const uNew = { value: 0 };
  const rock = new THREE.MeshStandardMaterial({ color: '#8a7460', roughness: 0.95, side: THREE.BackSide });
  rock.onBeforeCompile = sh => {
    sh.uniforms.uArt = { value: art }; sh.uniforms.uArt2 = { value: art2 }; sh.uniforms.uNew = uNew;
    sh.vertexShader = 'varying vec3 vW;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vW = (modelMatrix * vec4(transformed, 1.)).xyz;');
    sh.fragmentShader = `varying vec3 vW; uniform sampler2D uArt, uArt2; uniform float uNew;
      float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n2(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), u.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), u.x), u.y); }\n` + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 P = vW.zy + vW.x * .3;
        float n = n2(P * 2.) * .5 + n2(P * 9.) * .3 + n2(P * 37.) * .2;
        vec3 c = mix(vec3(.42, .34, .27), vec3(.66, .56, .45), n);                   // đá vôi
        c = mix(c, vec3(.3, .25, .2), smoothstep(.6, .9, n2(P * .7 + 4.)) * .6);     // vệt ẩm
        if (vW.y < .05) c *= .6 + .3 * n;                                            // sàn đất
        if (vW.x < -1.2) {
          vec2 uv = vec2(vW.z / 8., vW.y / 2.);
          if (uv.x > 0. && uv.x < 1. && uv.y > 0. && uv.y < 1.) {
            vec4 a = texture2D(uArt, uv), b = texture2D(uArt2, uv);
            c = mix(c, a.rgb, a.a * (.75 + .25 * n));
            c = mix(c, b.rgb, b.a * uNew * (.75 + .25 * n));
          }
        }
        diffuseColor.rgb = c;`);
  };
  const tunnel = new THREE.Mesh(geo, rock); tunnel.receiveShadow = true; cave.add(tunnel);

  /* đuốc cắm trong khe đá; ánh lửa vàng cam bập bùng */
  const TORCH = new THREE.Vector3(-0.5, 0, 4.4);
  const torch = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.9, 6), new THREE.MeshStandardMaterial({ color: '#3a2a1c' }));
  torch.position.copy(TORCH).y += 0.42; torch.rotation.z = 0.15; cave.add(torch);
  const head = TORCH.clone().add(new THREE.Vector3(-0.07, 0.88, 0));
  const light = new THREE.PointLight('#ffa050', 5, 12, 1.5); light.position.copy(head).y += 0.15;
  light.castShadow = true; light.shadow.mapSize.set(lite ? 512 : 1024, lite ? 512 : 1024); light.shadow.bias = -0.0005; light.shadow.normalBias = 0.03;
  cave.add(light, new THREE.AmbientLight('#2a1f18', 0.25));
  const puffs = Array.from({ length: 36 }, () => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowDot(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    cave.add(s); return { s, k: [R(), R(), R()] };
  });
  const hot = new THREE.Color('#ffd27a'), red = new THREE.Color('#c2300a');

  /* người tinh khôn thổi màu in tay */
  const man = createHumanoid({ lite }); man.setBody({ ...BODY.sapiens, skin: '#5a3828' });
  man.group.position.set(-0.95, 0, 3.15); man.group.rotation.y = -Math.PI / 2 - 0.15; cave.add(man.group);
  const SN = 160, sp = new Float32Array(SN * 3), sseed = Array.from({ length: SN }, () => [R(), R(), R()]);
  const sgeo = new THREE.BufferGeometry(); sgeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const spray = new THREE.Points(sgeo, new THREE.PointsMaterial({ size: 0.012, color: '#a0402a', transparent: true, opacity: 0.8, depthWrite: false }));
  cave.add(spray);
  const mouth = new THREE.Vector3();

  /* ── địa cầu: người tinh khôn toả đi ── */
  const E = createEarth({ lite }); globe.add(E.group);
  const ROUTES = [
    { from: [36, 3], to: [46, 24], text: 'Rời châu Phi · khoảng 60.000 – 70.000 năm', at: 16 },
    { from: [46, 24], to: [25.4, 43], text: 'Bacho Kiro (châu Âu) · khoảng 45.000 năm', at: 17.5 },
    { from: [46, 24], to: [80, 20], text: '', at: 18 },
    { from: [80, 20], to: [120, -4.9], text: 'Sulawesi · tranh hang ít nhất 51.200 năm', at: 19.5 },
    { from: [120, -4.9], to: [132.6, -12.3], text: 'Madjedbebe (Úc) · ít nhất 50.000 năm', at: 21 },
    { from: [80, 20], to: [115.9, 39.7], text: 'Điền Nguyên (Trung Quốc) · khoảng 40.000 năm', at: 22 },
    { from: [115.9, 39.7], to: [172, 64], text: '', at: 23.5 },
    { from: [172, 64], to: [-106.3, 32.8], text: 'White Sands (châu Mỹ) · ít nhất 21.000 năm', at: 25, left: true },
  ].map(r => {
    const a = E.arc(r.from, r.to, { color: '#ffe08a', lift: 0.1 });
    const pin = E.pin(...r.to, '#fff0c0', 0.045); pin.material.opacity = 0;
    let lb = null; if (r.text) { lb = label(r.text, { h: 0.04 }); lb.center.set(r.left ? 1.04 : -0.04, 0.5); ll(...r.to, 1.02, lb.position); E.earth.add(lb); lb.material.opacity = 0; }
    return { ...r, a, pin, lb };
  });

  const rig = shotRig([
    { t: 0, f: k => [new THREE.Vector3(0.3, 1.45, lerp(9.5, 6.2, k)), new THREE.Vector3(-0.6, 1.3, lerp(6, 3, k))] },                // đi vào hang theo ánh đuốc
    { t: 5, f: k => [new THREE.Vector3(-0.35 - 0.1 * k, 1.5, 4.6 - 0.2 * k), new THREE.Vector3(-1.3, 1.3, 3.0)] },                 // người áp tay lên vách
    { t: 9.5, f: k => [new THREE.Vector3(-0.75, 1.45, 3.75 - 0.1 * k), HAND.clone()] },                                               // cận bàn tay: màu phun quanh tay
    { t: 12, f: k => [new THREE.Vector3(lerp(0.4, 0.9, k), 1.3, lerp(2.6, 4.5, k)), new THREE.Vector3(-1.6, 1.3, lerp(2.6, 5.2, k))] }, // lia dọc vách tranh
    { t: SWITCH, cut: true, f: k => [new THREE.Vector3(0, 0.1, 2.95), new THREE.Vector3(0, 0.05, 0)] },
  ], LENGTH, 1.2);

  const fog = new THREE.FogExp2('#000000', 0), background = new THREE.Color('#020306');

  function update(τ, camera) {
    const onGlobe = τ >= SWITCH;
    cave.visible = !onGlobe; globe.visible = onGlobe;

    // đuốc
    const fl = 0.8 + 0.12 * Math.sin(τ * 11.3) + 0.08 * Math.sin(τ * 6.1 + 2);
    light.intensity = 5 * fl;
    for (const { s, k: [a, b, z] } of puffs) {
      const life = (τ * (1 + z) + a) % 1;
      s.position.copy(head).add(mouth.set(Math.sin(b * 30 + τ * 3) * 0.03 * (1 - life), life * 0.3, Math.cos(b * 30) * 0.03 * (1 - life)));
      s.scale.setScalar(0.1 * (1 - life * 0.6)); s.material.color.copy(hot).lerp(red, life).multiplyScalar(0.6 * (1 - life) * (1 - life));
    }

    // in tay: 5 – 12 s áp tay, thổi màu 7 – 11 s, rút tay ra để lộ hình
    const press = smooth((τ - 5.5) / 1.2) * (1 - smooth((τ - 11.6) / 0.8));
    const blow = clamp01((τ - 7) / 4);
    man.pose({ nod: 0.1 + 0.15 * press, reachL: HAND, reachWL: press, gripL: 0 });
    uNew.value = smooth(blow);
    man.bonePos('neck', mouth); mouth.y += 0.12; mouth.x -= 0.08;
    const on = τ > 7 && τ < 11;
    for (let i = 0; i < SN; i++) {
      const [a, b, c] = sseed[i], life = (τ * 2.2 + a) % 1, ang = b * Math.PI * 2, rr = 0.03 + c * 0.1;
      const tx = HAND.x - 0.01, ty = HAND.y + Math.sin(ang) * rr, tz = HAND.z + Math.cos(ang) * rr;
      sp.set(on ? [lerp(mouth.x, tx, life), lerp(mouth.y, ty, life), lerp(mouth.z, tz, life)] : [0, -5, 0], i * 3);
    }
    sgeo.attributes.position.needsUpdate = true;

    // địa cầu xoay theo hướng người toả đi: từ châu Phi sang châu Mỹ
    const g = clamp01((τ - SWITCH) / (LENGTH - SWITCH));
    E.earth.rotation.set(lerp(0.2, 0.75, smooth((g - 0.5) / 0.5)), -THREE.MathUtils.degToRad(lerp(45, 115, smooth(g / 0.55)) + lerp(0, 100, smooth((g - 0.6) / 0.4))), 0);
    E.update(τ);
    ROUTES.forEach(r => {
      r.a.set(smooth((τ - r.at) / 1.8));
      const o = smooth((τ - r.at - 1.6) / 0.6); r.pin.material.opacity = o; if (r.lb) r.lb.material.opacity = o * (1 - smooth((τ - r.at - 6) / 1));
    });

    rig(τ, camera);
    return { fade: dip(τ, SWITCH, 0.7) };
  }
  return { scene, fog, background, update };
}

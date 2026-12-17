/* Chương 7 · Ruộng đồng và thành phố (35 giây). Tua nhanh một thung lũng ven sông ở vùng trồng lúa sớm:
   0 – 6 s: bãi cỏ ven sông, một người gieo hạt · 6 – 13 s: ô ruộng nước hiện ra, lúa lên xanh rồi chín vàng
   13 – 19 s: nhà sàn mọc lên thành làng (như di chỉ Hemudu, khoảng 7.000 năm) · 19 – 25 s: tường đất bao quanh, làng thành
   thành phố (như Liangzhu, khoảng 5.300 năm) · 25 – 35 s: cận cảnh bút sậy ấn ký hiệu lên tấm đất sét (Lưỡng Hà, khoảng 5.200 năm).
   Ký hiệu trên tấm đất sét là ký hiệu dựng lại, không phải chữ thật. Ruộng bậc thang không đưa vào vì xuất hiện muộn hơn nhiều. */
import * as THREE from 'three';
import { createHumanoid, BODY } from '../humanoid.js';
import { smoothNormals } from '../envs/savanna.js';
import { smooth, lerp, clamp01, rng } from '../film.js';
import { shotRig, glowDot, dip } from './rig.js';

export const LENGTH = 35;
const TABLET = 25;

export function createFarm({ lite }) {
  const R = rng(71), scene = new THREE.Group(), valley = new THREE.Group(), desk = new THREE.Group(); scene.add(valley, desk);

  /* ── thung lũng: sông chảy theo trục x, đồi hai bên ── */
  const riverZ = x => -6 + 1.2 * Math.sin(x * 0.08);
  const height = (x, z) => {
    const d = z - riverZ(x);
    const hills = Math.max(0, Math.abs(d) - 22) * 0.35 + 2.5 * Math.sin(x * 0.05 + z * 0.03) * smooth((Math.abs(d) - 25) / 20);
    return d > -2.5 && d < 2.5 ? -0.35 * Math.cos((d / 2.5) * Math.PI / 2) : hills;
  };
  const gg = new THREE.PlaneGeometry(260, 200, 200, 160).rotateX(-Math.PI / 2), gp = gg.attributes.position;
  for (let i = 0; i < gp.count; i++) gp.setY(i, height(gp.getX(i), gp.getZ(i)));
  gg.computeVertexNormals();
  const uField = { value: 0 }, uRipe = { value: 0 };
  const gm = new THREE.MeshStandardMaterial({ roughness: 0.95 });
  gm.onBeforeCompile = sh => {
    sh.uniforms.uField = uField; sh.uniforms.uRipe = uRipe;
    sh.vertexShader = 'varying vec3 vW;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vW = (modelMatrix * vec4(transformed, 1.)).xyz;');
    sh.fragmentShader = `varying vec3 vW; uniform float uField, uRipe;
      float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n2(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), u.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), u.x), u.y); }\n` + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 P = vW.xz; float n = n2(P * .2) * .5 + n2(P * 1.3) * .3 + n2(P * 7.) * .2;
        vec3 c = mix(vec3(.18, .27, .09), vec3(.33, .4, .15), n);                       // cỏ
        c = mix(c, vec3(.2, .3, .14), smoothstep(1., 4., vW.y));                        // rừng trên đồi
        // ruộng: các ô chữ nhật hai bên bờ sông, mở rộng dần theo uField
        float dz = vW.z - (-6. + 1.2 * sin(vW.x * .08));
        vec2 cell = vec2(vW.x / 6., (dz - 3.) / 4.5); vec2 fc = fract(cell), id = floor(cell);
        float inField = step(3., abs(dz)) * step(abs(dz), 3. + 4.5 * 3.) * step(abs(vW.x - 2.), 6. * 4.);
        float reach = step(h2(id) * .7 + length(id * vec2(.12, .25)) * .25, uField);
        float bund = 1. - step(.04, fc.x) * step(fc.x, .96) * step(.05, fc.y) * step(fc.y, .95);   // bờ ruộng
        vec3 water = vec3(.16, .22, .24) + .06 * n2(P * 3.);
        vec3 rice = mix(vec3(.22, .5, .1), vec3(.72, .58, .18), uRipe) * (.8 + .25 * sin(fc.y * 90.) * sin(fc.x * 70.));   // hàng lúa
        vec3 field = mix(water, rice, smoothstep(.1, .8, uField * 1.2 - h2(id) * .3) * (.8 + .2 * n));
        c = mix(c, mix(field, vec3(.4, .33, .2), bund), inField * reach);
        diffuseColor.rgb = c;`);
  };
  const ground = new THREE.Mesh(gg, gm); ground.receiveShadow = true; valley.add(ground);
  const river = new THREE.Mesh(new THREE.PlaneGeometry(260, 5, 120, 1).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#3d5a63', roughness: 0.15, metalness: 0.2 }));
  const rp = river.geometry.attributes.position; for (let i = 0; i < rp.count; i++) rp.setZ(i, rp.getZ(i) + riverZ(rp.getX(i)));
  river.position.y = -0.12; valley.add(river);

  // trời ban ngày
  const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, fog: false, depthWrite: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec3 vD; void main(){ float u = max(vD.y, 0.); gl_FragColor = vec4(mix(vec3(.82, .86, .86), vec3(.36, .55, .8), pow(u, .45)), 1.); }',
  }));
  valley.add(sky);
  const sun = new THREE.DirectionalLight('#fff0d8', 2.2); sun.position.set(30, 40, 25); sun.castShadow = true;
  sun.shadow.mapSize.set(lite ? 1024 : 2048, lite ? 1024 : 2048); Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 1, far: 140 }); sun.shadow.bias = -0.0004;
  valley.add(sun, new THREE.HemisphereLight('#cfe0f0', '#5a4a30', 0.55));

  /* nhà sàn: cột gỗ, sàn, mái tranh dốc */
  const wood = new THREE.MeshStandardMaterial({ color: '#6b5034', roughness: 0.9 }), thatch = new THREE.MeshStandardMaterial({ color: '#a88a52', roughness: 1 });
  const wallMat = new THREE.MeshStandardMaterial({ color: '#8a6a44', roughness: 0.95 });
  function house(w, d) {
    const g = new THREE.Group();
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1]]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 1.2, 5), wood); p.position.set(x * w * 0.45, 0.6, z * d * 0.45); g.add(p); }
    const floor = new THREE.Mesh(new THREE.BoxGeometry(w, 0.1, d), wood); floor.position.y = 1.2; g.add(floor);
    const walls = new THREE.Mesh(new THREE.BoxGeometry(w * 0.92, 0.9, d * 0.85), wallMat); walls.position.y = 1.7; g.add(walls);
    const shape = new THREE.Shape(); shape.moveTo(-w * 0.62, 0); shape.lineTo(0, w * 0.75); shape.lineTo(w * 0.62, 0); shape.lineTo(-w * 0.62, 0);
    const roof = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: d * 1.15, bevelEnabled: false }).translate(0, 0, -d * 0.575), thatch);
    roof.position.y = 2.1; g.add(roof);
    g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    return g;
  }
  const houses = [];
  const addHouse = (x, z, t, big = 1) => { const h = house(3 * big, 2.2 * big); h.position.set(x, Math.max(0, height(x, z)), z); h.rotation.y = (R() - 0.5) * 0.3; valley.add(h); houses.push({ h, t }); };
  for (let i = 0; i < 10; i++) addHouse(-6 + (i % 5) * 5 + R() * 1.5, 17 + Math.floor(i / 5) * 5 + R(), 13 + i * 0.45);           // làng nhà sàn
  for (let i = 0; i < 26; i++) { const a = R() * Math.PI * 2, d = 4 + R() * 16; addHouse(4 + Math.cos(a) * d * 1.3, 25 + Math.sin(a) * d * 0.7, 19.5 + i * 0.16, 0.9 + R() * 0.3); } // thành phố
  // tường đất bao quanh thành
  const wallRing = new THREE.Group(), WALLC = new THREE.Vector3(4, 0, 25);
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2, x = WALLC.x + Math.cos(a) * 27, z = WALLC.z + Math.sin(a) * 15;
    const seg = new THREE.Mesh(new THREE.BoxGeometry(4.2, 3, 2.6), new THREE.MeshStandardMaterial({ color: '#9a7d58', roughness: 1 }));
    seg.position.set(x, Math.max(0, height(x, z)) + 1.5, z); seg.rotation.y = Math.atan2(-15 * Math.cos(a), -27 * Math.sin(a));   // xoay theo tiếp tuyến elip seg.castShadow = seg.receiveShadow = true; wallRing.add(seg);
  }
  valley.add(wallRing);
  // khói bếp
  const smokes = Array.from({ length: lite ? 30 : 60 }, () => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowDot(), color: '#d8d2c8', transparent: true, depthWrite: false, opacity: 0 }));
    valley.add(s); return { s, k: [R(), R(), Math.floor(R() * 36)] };
  });

  /* người gieo hạt: áo vải thô (phỏng đoán) */
  const man = createHumanoid({ lite }); man.setBody({ ...BODY.modern, shirt: 0xbba27a, pants: 0x8a7350, skin: '#6e4a33' });
  man.group.position.set(-2, height(-2, 0), 0); man.group.rotation.y = Math.PI / 2; valley.add(man.group);
  const seeds = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(60 * 3), 3)), new THREE.PointsMaterial({ size: 0.02, color: '#e8d9a0' }));
  valley.add(seeds);
  const hand = new THREE.Vector3();

  /* ── tấm đất sét và bút sậy ── */
  const tg = new THREE.BoxGeometry(0.11, 0.025, 0.08, 24, 4, 18), tp = tg.attributes.position;
  for (let i = 0; i < tp.count; i++) { const x = tp.getX(i), y = tp.getY(i), z = tp.getZ(i); const k = 1 - 0.18 * (x / 0.055) ** 4 - 0.18 * (z / 0.04) ** 4; tp.setY(i, y * Math.max(0.3, k) + 0.0006 * Math.sin(x * 300) * Math.sin(z * 260)); }
  tg.computeVertexNormals();
  const glyph = document.createElement('canvas'); glyph.width = 1024; glyph.height = 768;
  const gctx = glyph.getContext('2d');
  const MARKS = [];
  { const RR = rng(5); for (let row = 0; row < 5; row++) { let x = 70; while (x < 950) { const n = 1 + Math.floor(RR() * 4); for (let j = 0; j < n; j++) MARKS.push([x + j * 36, 110 + row * 130 + (RR() - 0.5) * 20, RR() < 0.6 ? 0 : RR() < 0.5 ? Math.PI / 2 : Math.PI / 4]); x += n * 36 + 55 + RR() * 30; } } }
  const tabTex = new THREE.CanvasTexture(glyph); tabTex.colorSpace = THREE.SRGBColorSpace;
  let drawn = 0;
  const drawMarks = n => {
    if (n === drawn) return; gctx.fillStyle = '#a88660'; gctx.fillRect(0, 0, 1024, 768);
    const RR = rng(9); for (let i = 0; i < 4000; i++) { gctx.fillStyle = `rgba(${RR() < 0.5 ? '60,40,20' : '220,190,150'},.05)`; gctx.fillRect(RR() * 1024, RR() * 768, 3, 3); }
    gctx.strokeStyle = 'rgba(70,48,28,.55)'; gctx.lineWidth = 3; for (let r = 1; r < 6; r++) { gctx.beginPath(); gctx.moveTo(30, r * 130 + 40); gctx.lineTo(994, r * 130 + 40); gctx.stroke(); }
    for (let i = 0; i < n; i++) {                                 // dấu hình nêm: đầu tam giác sâu, đuôi mảnh
      const [x, y, a] = MARKS[i]; gctx.save(); gctx.translate(x, y); gctx.rotate(a);
      gctx.fillStyle = 'rgba(50,32,18,.85)'; gctx.beginPath(); gctx.moveTo(-15, -18); gctx.lineTo(15, -18); gctx.lineTo(0, 6); gctx.fill();
      gctx.fillRect(-3, 0, 6, 55); gctx.fillStyle = 'rgba(240,215,175,.4)'; gctx.fillRect(4, -15, 4, 68); gctx.restore();
    }
    drawn = n; tabTex.needsUpdate = true;
  };
  drawMarks(0);
  const tabMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85, map: tabTex, bumpMap: tabTex, bumpScale: 0.8 });
  const tablet = new THREE.Mesh(tg, tabMat); tablet.castShadow = true; tablet.receiveShadow = true; desk.add(tablet);
  tg.computeBoundingBox();
  { const uv = tg.attributes.uv; for (let i = 0; i < tp.count; i++) uv.setXY(i, tp.getX(i) / 0.11 + 0.5, 0.5 - tp.getZ(i) / 0.08); uv.needsUpdate = true; }
  const stylus = new THREE.Mesh(new THREE.CylinderGeometry(0.0025, 0.004, 0.16, 8).translate(0, 0.08, 0), new THREE.MeshStandardMaterial({ color: '#b39a62', roughness: 0.7 }));
  desk.add(stylus);
  const table = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#5a4430', roughness: 0.9 }));
  table.position.y = -0.0125; table.receiveShadow = true; desk.add(table);
  const lamp = new THREE.PointLight('#ffb060', 0.6, 2, 1.5); lamp.position.set(0.12, 0.18, 0.1); lamp.castShadow = true; lamp.shadow.normalBias = 0.01;
  desk.add(lamp, new THREE.AmbientLight('#4a3a2a', 0.5));
  desk.position.set(0, 200, 0);                                  // tách xa khỏi thung lũng

  const rig = shotRig([
    { t: 0, f: k => [new THREE.Vector3(1.5 - k, 1.3, 3.5), new THREE.Vector3(-2, 0.9, 0)] },                                     // người gieo hạt
    { t: 5.5, f: k => [new THREE.Vector3(lerp(-14, -10, k), lerp(6, 14, k), lerp(16, 20, k)), new THREE.Vector3(0, 0, lerp(-3, 4, k))] },   // ruộng lan ra
    { t: 13, f: k => [new THREE.Vector3(lerp(-18, -24, k), lerp(14, 22, k), lerp(28, 46, k)), new THREE.Vector3(0, 0, lerp(8, 18, k))] },   // làng nhà sàn
    { t: 19, f: k => [new THREE.Vector3(lerp(-30, -46, k), lerp(26, 40, k), lerp(52, 66, k)), new THREE.Vector3(4, 0, 20)] },                // thành phố có tường
    { t: TABLET, cut: true, f: k => [new THREE.Vector3(lerp(0.05, 0.03, k), lerp(0.16, 0.12, k), lerp(0.16, 0.12, k)), new THREE.Vector3(0, 0, 0.005)].map(v => v.add(desk.position)) },
  ], LENGTH, 1.5);

  const fog = new THREE.Fog('#c9d3d6', 60, 260), background = new THREE.Color('#9fb6cc');
  const tip = new THREE.Vector3();

  function update(τ, camera) {
    const onDesk = τ >= TABLET;
    valley.visible = !onDesk; desk.visible = onDesk; fog.far = onDesk ? 1e5 : 260; fog.near = onDesk ? 1e5 : 60;

    // người gieo hạt: đi chậm, vung tay phải rải hạt
    const sw = Math.sin(τ * 2.2);
    man.group.position.x = -2 + τ * 0.25;
    man.pose({ phase: τ * 2.2, amp: 0.4, nod: 0.25, reach: man.group.position.clone().add(new THREE.Vector3(0.35 + 0.15 * sw, 1.0 + 0.1 * sw, -0.35 + 0.1 * sw)), reachW: 0.9, grip: 0.4 * (1 - Math.max(0, sw)) });
    man.gripPoint(hand, 'R', 0.01);
    const sa = seeds.geometry.attributes.position;
    for (let i = 0; i < 60; i++) { const life = (τ * 1.1 + i / 60) % 1, a = i * 2.4; sa.setXYZ(i, hand.x + 0.4 * life + Math.cos(a) * 0.2 * life, hand.y - life * hand.y + 0.02, hand.z + Math.sin(a) * 0.3 * life); }
    sa.needsUpdate = true; man.group.visible = seeds.visible = τ < 7;

    // ruộng, lúa chín
    uField.value = smooth((τ - 5.5) / 6); uRipe.value = smooth((τ - 10) / 2.5) * (1 - smooth((τ - 13) / 1.5)) * 0.9 + 0.1 * smooth((τ - 13) / 1.5);
    houses.forEach(({ h, t }) => { const k = smooth((τ - t) / 0.7); h.scale.set(1, Math.max(0.001, k), 1); h.visible = k > 0.001; });
    wallRing.children.forEach((s, i) => { const k = smooth((τ - 19.3 - (i % 24) * 0.06) / 1.2); s.scale.set(1, Math.max(0.001, k), 1); s.visible = k > 0.001; });
    smokes.forEach(({ s, k: [a, b, hi] }) => {
      const hs = houses[hi % houses.length]; if (!hs.h.visible) { s.material.opacity = 0; return; }
      const life = (τ * 0.4 + a) % 1; s.position.copy(hs.h.position).add(tip.set(0.3 + life * 2, 2.8 + life * 4, b - 0.5));
      s.scale.setScalar(0.6 + life * 2.4); s.material.opacity = 0.25 * (1 - life) * smooth((τ - 14) / 1);
    });

    // tấm đất sét: bút ấn từng dấu, mỗi dấu 0,13 s
    const n = Math.min(MARKS.length, Math.floor(Math.max(0, τ - TABLET - 0.5) / 0.13) + 22);
    drawMarks(τ < TABLET ? 0 : n);
    const [mx, my] = MARKS[Math.min(n, MARKS.length - 1)], press = Math.abs(Math.sin(((τ - TABLET) / 0.13) * Math.PI));
    tip.set((mx / 1024 - 0.5) * 0.11, 0.0125 + 0.004 * press, (my / 768 - 0.5) * 0.08);
    stylus.position.copy(tip); stylus.rotation.set(-0.55, 0, -0.35);

    rig(τ, camera);
    return { fade: dip(τ, TABLET, 0.7) };
  }
  return { scene, fog, background, update };
}

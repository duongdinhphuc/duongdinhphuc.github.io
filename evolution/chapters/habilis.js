/* Chương 3 · Công cụ đá (30 giây). Một người Homo habilis ngồi xổm bên suối ở Olduvai, ghè đá kiểu Oldowan:
   tay trái giữ hòn cuội (lõi), tay phải cầm đá búa đập vào mép để tách mảnh sắc. Không biến hình từ Lucy:
   đây là một cá thể khác, sống sau Lucy gần một triệu năm.
   0 – 12 s: ghè đều tay · 12,3 – 14,3 s: quay chậm cú đập tách mảnh lớn · 14 – 17 s: nâng lõi lên ngắm lưỡi sắc
   17 – 23 s: đặt lõi xuống, giữ khúc xương trên đá kê, đập lấy tuỷ · 23 – 30 s: máy quay lùi ra toàn cảnh bờ suối.
   Mọi chuyển động tính theo "thời gian hành động" a: chạy chậm lại 4 lần trong đoạn quay chậm. */
import * as THREE from 'three';
import { createSavanna, smoothNormals } from '../envs/savanna.js';
import { createHumanoid, BODY } from '../humanoid.js';
import { smooth, lerp, clamp01, rng } from '../film.js';

export const LENGTH = 30;
const SLOW0 = 12.3, SLOW1 = 14.3, SLOW = 0.25;
/* thời gian phim → thời gian hành động */
export const actionTime = τ => (τ < SLOW0 ? τ : τ < SLOW1 ? SLOW0 + (τ - SLOW0) * SLOW : SLOW0 + (SLOW1 - SLOW0) * SLOW + (τ - SLOW1));
const KEY = 12.5;                                            // cú đập tách mảnh lớn (thời gian hành động)
const STRIKES = Array.from({ length: 10 }, (_, i) => KEY - 1.25 * (9 - i));
const BONE_HITS = [19.3, 20.8];

/* đá: khối cầu méo; các mặt cắt phẳng (n, d) là vết ghè, tô màu đá mới vỡ */
function stoneGeo(r, sx, sy, sz, seed, cuts = [], cortex = '#6e6355', fresh = '#3d4045') {
  const g = new THREE.IcosahedronGeometry(r, 4), p = g.attributes.position, v = new THREE.Vector3(), R = rng(seed);
  const a = R() * 9, b = R() * 9, c0 = new THREE.Color(cortex), c1 = new THREE.Color(fresh), col = new Float32Array(p.count * 3), cc = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    v.multiplyScalar(1 + 0.07 * Math.sin(v.x / r * 3 + a) * Math.sin(v.y / r * 2.5 + b) + 0.03 * Math.sin(v.z / r * 7 + a) + 0.008 * Math.sin(v.x / r * 23 + b) * Math.sin(v.z / r * 19 + a)); // hình méo + mặt sần
    v.set(v.x * sx, v.y * sy, v.z * sz);
    let cut = false;
    for (const [n, d] of cuts) { const k = v.dot(n) - d; if (k > 0) { v.addScaledVector(n, -k); cut = true; } }
    p.setXYZ(i, v.x, v.y, v.z);
    cc.copy(cut ? c1 : c0).multiplyScalar(0.9 + 0.2 * Math.sin(v.x * 300 + v.z * 200));
    col.set([cc.r, cc.g, cc.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return smoothNormals(g);
}
const N = (x, y, z) => new THREE.Vector3(x, y, z).normalize();

export function createHabilis({ lite }) {
  const env = createSavanna({ lite, site: 'olduvai' });
  const man = createHumanoid({ lite });
  man.setBody(BODY.habilis);
  const scene = new THREE.Group();
  scene.add(env.group, man.group);
  const gy = (x, z) => env.height(x, z);
  man.group.position.set(0, gy(0, 0.2), 0.2);               // ngồi xổm trên bãi sỏi, quay lưng ra suối

  const stoneMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 });
  /* lõi bazan: hai vết ghè nhỏ có sẵn, cú đập chính tạo mặt vỡ lớn và một cạnh sắc */
  const preCuts = [[N(-0.7, 0.3, -0.4), 0.03], [N(-0.2, 0.4, 0.9), 0.034]];
  const coreA = stoneGeo(0.042, 1.25, 0.8, 1, 11, preCuts);
  const coreB = stoneGeo(0.042, 1.25, 0.8, 1, 11, [...preCuts, [N(-0.4, 0.25, 0.85), 0.014]]); // vết tách lớn ở mặt trước, sát mép bị đập
  const core = new THREE.Mesh(coreA, stoneMat); core.castShadow = true; scene.add(core);
  const hammer = new THREE.Mesh(stoneGeo(0.034, 1.15, 0.95, 1, 5, [], '#9d8f78'), stoneMat); // đá búa thạch anh tròn
  hammer.castShadow = true; scene.add(hammer);
  const flake = new THREE.Mesh(stoneGeo(0.03, 1.1, 0.24, 0.85, 3, [[N(0, -1, 0), 0.002]], '#6e6355', '#454950'), stoneMat); // mảnh tước: mỏng, sắc
  flake.castShadow = true; scene.add(flake);

  /* mảnh vụn bắn ra mỗi cú đập */
  const R = rng(21), CHIPS = 7, chipEvents = [...STRIKES.map(t => ({ t, bone: false })), ...BONE_HITS.map(t => ({ t, bone: true }))];
  const chipGeo = new THREE.TetrahedronGeometry(0.006);
  const chips = new THREE.InstancedMesh(chipGeo, new THREE.MeshStandardMaterial({ roughness: 0.6 }), chipEvents.length * CHIPS);
  chips.frustumCulled = false; scene.add(chips);
  const chipV = chipEvents.flatMap(() => Array.from({ length: CHIPS }, () => [(R() - 0.3) * 1.3, 0.6 + R() * 1.4, (R() - 0.2) * 1.2, R() * 20, 0.5 + R()]));
  chipEvents.forEach((e, i) => { for (let k = 0; k < CHIPS; k++) chips.setColorAt(i * CHIPS + k, new THREE.Color(e.bone ? '#e6dcc4' : k % 3 ? '#4a4d52' : '#7a6e60')); });

  /* khúc xương ống chân linh dương trên hòn đá kê; vỡ đôi lộ tuỷ đỏ */
  const anvil = new THREE.Mesh(stoneGeo(0.11, 1.25, 0.9, 1, 8, [[N(0, 1, 0), 0.06]], '#7a6c5a', '#7a6c5a'), stoneMat); // tảng đá kê mặt phẳng
  const AV = new THREE.Vector3(0.0, gy(0, 0.52) + 0.03, 0.52);
  anvil.position.copy(AV); anvil.receiveShadow = anvil.castShadow = true; scene.add(anvil);
  const boneMat = new THREE.MeshStandardMaterial({ color: '#c9bc9e', roughness: 0.7 }), marrowMat = new THREE.MeshStandardMaterial({ color: '#a24a3c', roughness: 0.4 });
  const half = s => {
    const h = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.0125, 0.13, 10, 4).rotateZ(Math.PI / 2).translate(s * 0.065, 0, 0), boneMat);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 8).scale(0.8, 0.75, 1.35).translate(s * 0.132, 0.002, 0), boneMat); // đầu khớp dẹt, không tròn như xương hoạt hình
    const marrow = new THREE.Mesh(new THREE.CylinderGeometry(0.0095, 0.0095, 0.004, 12).rotateZ(Math.PI / 2).translate(s * 0.0015, 0, 0), marrowMat);
    h.add(shaft, knob, marrow); h.traverse(o => { o.castShadow = true; });
    return h;
  };
  const boneL = half(1), boneR = half(-1);
  const BONE = new THREE.Vector3(AV.x, AV.y + 0.075, AV.z);
  scene.add(boneL, boneR);

  const atV = new THREE.Vector3(), focus = new THREE.Vector3(), tmp = new THREE.Vector3(), look = new THREE.Vector3();
  const hips = new THREE.Vector3(), C = new THREE.Vector3(), up = new THREE.Vector3(), hit = new THREE.Vector3(), rest = new THREE.Vector3();
  const tR = new THREE.Vector3(), tL = new THREE.Vector3(), corePos = new THREE.Vector3(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(1, 1, 1);
  const RC = 0.05, RH = 0.038;                              // nửa bề ngang lõi và đá búa
  const CORE_DOWN = new THREE.Vector3(0.2, 0, 0.5);           // chỗ đặt lõi xuống, bên trái
  CORE_DOWN.y = gy(CORE_DOWN.x, CORE_DOWN.z) + 0.03;

  /* tay phải cầm búa: nâng lên – bổ xuống (nhanh dần) – nảy lại sau mỗi cú đập */
  const swing = (a, times, from, top, contact) => {
    let prev = -1e9, next = 1e9;
    for (const t of times) { if (t <= a) prev = t; else if (next === 1e9) next = t; }
    rest.lerpVectors(contact, top, 0.35);
    const dp = a - prev, dn = a - next;
    if (dp < 0.5) return tR.lerpVectors(contact, rest, smooth(dp / 0.5));
    if (dn > -0.2) { const k = (dn + 0.2) / 0.2; return tR.lerpVectors(top, contact, k * k); }
    if (dn > -0.75) return tR.lerpVectors(rest, top, smooth((dn + 0.75) / 0.55));
    return tR.copy(prev < -1e8 ? from : rest);
  };

  /* máy quay: các cú máy nối mềm; mỗi cú trả về [vị trí, điểm nhìn] */
  let tau = 0;
  const shots = [
    { t: 0, f: k => [tmp.set(lerp(2.4, 1.7, k), lerp(1.15, 0.9, k), lerp(3.6, 2.7, k)), look.set(0, 0.42, 0.05)] },       // toàn cảnh bờ suối, đẩy vào
    { t: 5, f: () => [tmp.set(0.85, 0.62, 1.55), look.copy(C).setY(C.y + 0.05)] },                                      // trung cảnh trước mặt
    { t: 9, f: k => [tmp.set(C.x + 0.5 - 0.1 * k, C.y + 0.14, C.z + 0.42), look.copy(C)] },                              // cận đôi tay
    { t: 12.2, f: k => [tmp.set(C.x + 0.23 - 0.03 * k, C.y + 0.06, C.z + 0.2), look.copy(C).setY(C.y + 0.03)] },         // rất cận, quay chậm
    { t: 14.6, f: () => [tmp.set(0.32, hips.y + 0.42, 1.0), look.copy(corePos)] },                                      // nâng lõi lên ngắm
    { t: 17.6, f: k => [tmp.set(0.95 - 0.15 * k, 0.8, 1.75 - 0.2 * k), look.set(-0.02, 0.38, 0.35)] },          // thấy cả người và khúc xương                                                // đập xương
    { t: 23.5, f: k => [tmp.set(lerp(1.4, 3.4, smooth(k)), lerp(0.7, 2.3, smooth(k)), lerp(2.2, 4.8, smooth(k))), look.set(0, 0.35, -0.3)] }, // lùi ra toàn cảnh
  ];
  const BLEND = 1.0;
  const shotPose = (i, τ) => {
    const s = shots[i], end = shots[i + 1] ? shots[i + 1].t : LENGTH;
    const [p, l] = s.f(clamp01((τ - s.t) / (end - s.t)));
    return [p.clone(), l.clone()];
  };

  function update(τ, camera) {
    tau = τ;
    const a = actionTime(τ);

    // tư thế ngồi xổm trước, rồi tính các điểm tay theo hông
    const crouch = 0.95, nod = lerp(0.5, 0.3, smooth((a - 13.4) / 0.8)) + 0.15 * smooth((a - 16) / 1);
    man.pose({ crouch, nod });
    man.bonePos('hips', hips);
    C.set(hips.x + 0.02, hips.y - 0.03, hips.z + 0.36);                       // tâm lõi khi đang ghè
    const lift = smooth((a - 13.3) / 1.2) * (1 - smooth((a - 15.6) / 1.1));     // nâng lõi lên trước mặt để ngắm
    corePos.copy(C).add(tmp.set(-0.03 * lift, 0.24 * lift, 0.04 * lift));
    corePos.y += 0.004 * Math.sin(a * 2) * (1 - lift);
    corePos.lerp(CORE_DOWN, smooth((a - 15.8) / 1.0));                         // đặt lõi xuống bên trái
    // tay trái: áp lòng bàn tay vào mặt trái của lõi; sau đó đè giữ đầu xương
    tL.copy(corePos).x += man.palmPad(RC);
    if (a > 16.8) tL.lerpVectors(tL, tmp.set(BONE.x + 0.1, BONE.y + 0.03, BONE.z - 0.01), smooth((a - 17) / 0.9));
    const gripL = a < 16.6 ? 0.6 : a < 17.4 ? 0.6 * (1 - smooth((a - 16.6) / 0.4)) : 0.35 * smooth((a - 17.6) / 0.4);

    // tay phải: tâm đá búa theo nhịp nâng – bổ – nảy; đích của tay là tâm búa lùi sang phải một bán kính
    up.copy(C).add(tmp.set(-0.14, 0.17, 0.03)); hit.copy(C).add(tmp.set(-(RC * 0.55 + RH * 0.8), 0.03, 0.005));
    if (a < 16.8) swing(a, STRIKES, rest, up, hit);
    else {
      const bt = tmp.set(BONE.x - 0.005, BONE.y + 0.012 + RH, BONE.z);
      const top = up.copy(bt).add(new THREE.Vector3(-0.08, 0.2, -0.02)), from = hit.copy(C).add(new THREE.Vector3(-(RC * 0.55 + RH * 0.8), 0.03, 0.005));
      swing(a, BONE_HITS, from, top, bt);
      if (a < BONE_HITS[0] - 0.75) tR.lerpVectors(from, top, smooth((a - 16.8) / 1.3));
    }
    hammer.position.copy(tR);
    tR.x -= man.palmPad(RH);
    man.pose({ crouch, nod, reach: tR, reachW: 1, grip: 0.6, reachL: tL, reachWL: 1, gripL });

    // đá theo tay (đặt lại theo lòng bàn tay thật sau khi giải tư thế)
    man.gripPoint(hammer.position, 'R', RH);
    if (a < 16.6) man.gripPoint(core.position, 'L', RC); else core.position.copy(corePos);
    const n = STRIKES.filter(t => t <= a).length;                              // xoay lõi sau mỗi cú để tìm mép mới
    core.rotation.set(0.2 * lift, a < KEY ? (9 - n) * 0.55 : 0, -0.25 * lift);
    core.geometry = a < KEY ? coreA : coreB;

    // mảnh tước bật ra từ mặt trước của lõi, bay theo đường parabol rồi nằm yên trên sỏi
    const tf = a - KEY;
    flake.visible = tf > 0;
    if (tf > 0) {
      const p0 = tmp.copy(C).add(new THREE.Vector3(-0.025, 0.0, 0.04)), v0 = [-0.25, 0.7, 0.6];
      const yG = gy(p0.x + v0[0] * 0.5, p0.z + v0[2] * 0.5) + 0.004;
      const tHit = (v0[1] + Math.sqrt(v0[1] * v0[1] + 2 * 9.8 * (p0.y - yG))) / 9.8, t = Math.min(tf, tHit);
      flake.position.set(p0.x + v0[0] * t, p0.y + v0[1] * t - 4.9 * t * t, p0.z + v0[2] * t);
      flake.rotation.set(t * 9, t * 4, t * 6.5);
      if (tf >= tHit) flake.rotation.set(0, tHit * 4, 0);
    }

    // mảnh vụn của từng cú đập
    chipEvents.forEach((ev, i) => {
      const dt = a - ev.t, at = (ev.bone ? atV.copy(BONE) : atV.copy(C)).setY((ev.bone ? BONE.y : C.y) + 0.03);
      for (let k = 0; k < CHIPS; k++) {
        const [vx, vy, vz, spin, life] = chipV[i * CHIPS + k], on = dt > 0 && dt < life * 0.6;
        const t = Math.max(0, dt);
        e.set(spin * t, spin * 0.7 * t, 0); q.setFromEuler(e);
        sc.setScalar(on ? (ev.bone ? 1.2 : 0.8 + (k % 3) * 0.3) : 0);
        m4.compose(tmp.set(at.x + vx * t * 0.6, Math.max(gy(at.x, at.z), at.y + vy * t * 0.6 - 4.9 * t * t), at.z + vz * t * 0.6), q, sc);
        chips.setMatrixAt(i * CHIPS + k, m4);
      }
    });
    chips.instanceMatrix.needsUpdate = true;

    // xương: vỡ đôi ở cú đập thứ hai, hai nửa lăn ra, lộ tuỷ
    const br = clamp01((a - BONE_HITS[1]) / 0.35), brk = br * br * (3 - 2 * br);
    boneL.position.set(BONE.x + 0.012 * brk, BONE.y - 0.008 * brk, BONE.z + 0.01 * brk); boneL.rotation.set(0, -0.35 * brk, -0.25 * brk);
    boneR.position.set(BONE.x - 0.03 * brk, BONE.y - 0.012 * brk, BONE.z - 0.01 * brk); boneR.rotation.set(0.3 * brk, 0.5 * brk, 0.3 * brk);
    if (a > 17.4 && a < BONE_HITS[1]) boneL.position.y += 0.003 * gripL;     // tay trái đè giữ xương

    // máy quay
    let i = 0; for (let k = 0; k < shots.length; k++) if (τ >= shots[k].t) i = k;
    const [e1, l1] = shotPose(i, τ);
    const kb = i > 0 ? smooth((τ - shots[i].t) / BLEND) : 1;
    if (kb < 1) { const [e0, l0] = shotPose(i - 1, Math.min(τ, shots[i].t - 0.001)); e1.lerpVectors(e0, e1, kb); l1.lerpVectors(l0, l1, kb); }
    camera.position.copy(e1); camera.lookAt(l1);
    camera.position.y = Math.max(camera.position.y, gy(e1.x, e1.z) + 0.06);

    focus.set(0, 0, 0.3); env.update(τ + 100, focus);
  }

  return { scene, fog: env.fog, update, length: LENGTH };
}

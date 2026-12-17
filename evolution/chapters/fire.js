/* Chương 4 · Lửa và những bước chân xa (40 giây).
   0 – 23 s: đêm trên đồng cỏ, một nhóm Homo erectus quanh đống lửa: một người ngồi xổm cời lửa bằng que,
   một người ngồi nướng miếng thịt, một người đứng canh. Lửa bập bùng soi sáng, tàn lửa bay lên.
   23 – 40 s: máy quay bay lên trời đêm, chuyển sang quả địa cầu: các vệt sáng rời châu Phi tới Dmanisi (Gruzia),
   Java và miền bắc Trung Quốc, mỗi nơi ghi tuổi hoá thạch.
   Lưu ý tư liệu: bằng chứng dùng lửa chắc chắn sớm nhất muộn hơn chuyến rời châu Phi đầu tiên
   (hang Wonderwerk, khoảng 1 triệu năm), nên cảnh lửa là cảnh của khoảng 1 triệu năm trước, không phải 1,8 triệu. */
import * as THREE from 'three';
import { createHumanoid, BODY } from '../humanoid.js';
import { createEarth, ll } from '../envs/earth.js';
import { smoothNormals } from '../envs/savanna.js';
import { createCampfire } from '../envs/campfire.js';
import { smooth, lerp, clamp01, rng } from '../film.js';
import { shotRig, glowDot, label, dip } from './rig.js';

export const LENGTH = 40;
const SWITCH = 23;                                              // chuyển sang bản đồ

export function createFire({ lite }) {
  const R = rng(31), scene = new THREE.Group();
  const night = new THREE.Group(), globe = new THREE.Group(); scene.add(night, globe);

  const camp = createCampfire({ lite }), { height } = camp; night.add(camp.group);

  /* ba người: cời lửa (ngồi xổm, que trong tay phải), ngồi nướng thịt, đứng canh */
  const people = [
    { body: BODY.erectus, at: [0.75, -0.25], face: 0 },                     // cời lửa
    { body: { ...BODY.erectus, h: 1.55, hip: 0.062 }, at: [-0.55, 0.65], face: 0 }, // nướng thịt
    { body: BODY.erectus, at: [-1.0, -1.1], face: 0 },                      // đứng canh, nhìn ra bóng tối
  ].map(o => {
    const h = createHumanoid({ lite }); h.setBody(o.body);
    h.group.position.set(o.at[0], height(o.at[0], o.at[1]), o.at[1]); night.add(h.group); return h;
  });
  const [poker, cook, guard] = people;
  poker.group.rotation.y = Math.atan2(-0.75, 0.25);                         // quay về bếp
  cook.group.rotation.y = Math.atan2(0.55, -0.65);
  guard.group.rotation.y = Math.atan2(-1, -1.3);                            // quay lưng lại bếp
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, 0.9, 6), new THREE.MeshStandardMaterial({ color: '#4a3424', roughness: 0.9 }));
  const meatStick = stick.clone(); meatStick.scale.set(1, 0.8, 1);
  const meat = new THREE.Mesh(smoothNormals(new THREE.IcosahedronGeometry(0.05, 2).scale(1.4, 0.8, 1)), new THREE.MeshStandardMaterial({ color: '#6a2c1c', roughness: 0.6 }));
  night.add(stick, meatStick, meat);

  /* ── quả địa cầu với các tuyến rời châu Phi ── */
  const E = createEarth({ lite }); globe.add(E.group);
  const SITES = [
    { from: [36.5, 2], to: [44.3, 41.3], text: 'Dmanisi (Gruzia) · khoảng 1,8 triệu năm' },
    { from: [44.3, 41.3], to: [109.5, 34.2], text: 'Lam Điền (Trung Quốc) · khoảng 1,6 triệu năm' },
    { from: [44.3, 41.3], to: [110.8, -7.4], text: 'Sangiran (Java) · khoảng 1,3 triệu năm' },
  ].map((s, i) => {
    const a = E.arc(s.from, s.to, { color: '#ffc46b', lift: 0.12 }), pin = E.pin(...s.to, '#ffe2a8', 0.05);
    const lb = label(s.text, { h: 0.042 }); lb.center.set(-0.04, 0.5); E.earth.add(lb);
    ll(...s.to, 1.02, lb.position);
    pin.material.opacity = 0; lb.material.opacity = 0;
    return { a, pin, lb, t0: 26 + i * 3.6 };
  });
  const origin = E.pin(36.5, 2, '#ffd27a', 0.07);

  /* máy quay */
  const rig = shotRig([
    { t: 0, f: k => [new THREE.Vector3(lerp(5.5, 3.2, k), lerp(1.6, 1.1, k), lerp(4.5, 2.8, k)), new THREE.Vector3(0, 0.45, 0)] },          // tiến lại từ bóng tối
    { t: 6, f: k => [new THREE.Vector3(1.2 + 0.2 * k, 0.55, 1.15 - 0.3 * k), new THREE.Vector3(0.3, 0.45, -0.1)] },                         // cận mặt người cời lửa qua ngọn lửa
    { t: 12, f: k => [new THREE.Vector3(0.55 - 0.2 * k, 0.62, 1.55), new THREE.Vector3(-0.5, 0.5, 0.45)] },                                // người nướng thịt
    { t: 17, f: k => [new THREE.Vector3(-0.4 - 0.4 * k, 1.5, 0.4), new THREE.Vector3(-1.6, 1.35, -1.9)] },                                  // người đứng canh nhìn vào đêm
    { t: 20, f: k => [new THREE.Vector3(2 - k, lerp(2, 14, smooth(k)), 3 - k), new THREE.Vector3(0, lerp(0.3, 20, smooth(k)), 0)] },        // bay lên trời
    { t: SWITCH, cut: true, f: k => [new THREE.Vector3(0.5 - 0.2 * k, 0.15, 2.9 - 0.4 * k), new THREE.Vector3(0.25, 0.12, 0)] },  // địa cầu, nhìn châu Phi – châu Á
  ], LENGTH, 1.4);

  const fog = new THREE.FogExp2('#0a0d16', 0.06), background = new THREE.Color('#020306');
  const tmp = new THREE.Vector3(), tip = new THREE.Vector3(), base = new THREE.Vector3();

  function update(τ, camera) {
    const onGlobe = τ >= SWITCH;
    night.visible = !onGlobe; globe.visible = onGlobe; fog.density = onGlobe ? 0 : 0.06;

    camp.update(τ, camera);

    // người cời lửa: que trong tay phải, đầu que chọc vào bếp theo nhịp
    const poke = 0.5 + 0.5 * Math.sin(τ * 1.1);
    tip.set(0.08 + 0.06 * poke, 0.08 + 0.06 * (1 - poke), -0.02);
    poker.pose({ crouch: 1, nod: 0.25, reach: tmp.set(0.42 - 0.05 * poke, 0.38, -0.08), reachW: 1, grip: 0.8, reachL: new THREE.Vector3(0.72, 0.35, 0.05), reachWL: 0.5 });
    poker.gripPoint(base, 'R', 0.01);
    stick.position.copy(base).lerp(tip, 0.5); stick.lookAt(tip); stick.rotateX(Math.PI / 2);
    stick.scale.y = base.distanceTo(tip) / 0.9 * 1.15;

    // người nướng thịt: que xiên miếng thịt chìa vào gần lửa
    cook.pose({ crouch: 1, nod: 0.2 + 0.05 * Math.sin(τ * 0.7), reach: tmp.set(-0.32, 0.42, 0.42), reachW: 1, grip: 0.8 });
    cook.gripPoint(base, 'R', 0.01);
    tip.set(-0.08, 0.38 + 0.02 * Math.sin(τ * 0.8), 0.12);
    meatStick.position.copy(base).lerp(tip, 0.5); meatStick.lookAt(tip); meatStick.rotateX(Math.PI / 2);
    meatStick.scale.y = base.distanceTo(tip) / 0.72; meat.position.copy(base).lerp(tip, 0.82); meat.rotation.y = τ * 0.3;

    // người đứng canh: đứng yên, thỉnh thoảng quay đầu
    guard.pose({ nod: -0.05 + 0.04 * Math.sin(τ * 0.5) });
    guard.group.rotation.y = Math.atan2(-1, -1.3) + 0.25 * Math.sin(τ * 0.4);

    // địa cầu: xoay chậm, các tuyến mọc dần
    const g = τ - SWITCH;
    E.earth.rotation.set(0.38, -THREE.MathUtils.degToRad(70) + 0.012 * g, 0);
    E.update(τ);
    origin.material.opacity = smooth(g / 1.5) * (0.7 + 0.3 * Math.sin(τ * 4));
    SITES.forEach(s => {
      const k = clamp01((τ - s.t0) / 3); s.a.set(smooth(k));
      s.pin.material.opacity = smooth((τ - s.t0 - 2.6) / 0.6); s.lb.material.opacity = s.pin.material.opacity;
    });

    rig(τ, camera);
    return { fade: Math.max(dip(τ, SWITCH, 0.8), smooth((τ - 21.5) / 1.5) * (τ < SWITCH ? 1 : 0)) };
  }
  return { scene, fog, background, update };
}

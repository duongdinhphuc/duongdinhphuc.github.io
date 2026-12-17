/* Chương 5 · Nhiều loài người (40 giây).
   0 – 17 s: cây phả hệ ba chiều trong không gian tối. Trục đứng là thời gian (dưới: 2 triệu năm trước, trên: ngày nay),
   mỗi loài là một thanh sáng kéo dài đúng khoảng tuổi hoá thạch đã biết. Đường đứt nét là quan hệ họ hàng chưa chắc chắn;
   vạch ngang ngắn là chỗ các loài có con chung (dấu vết trong ADN). Máy quay đi lên dọc trục thời gian.
   17 – 40 s: đêm bên bếp lửa, một người Neanderthal và một người tinh khôn ngồi đối diện. Người Neanderthal đưa
   mảnh đá ghè kiểu Mousterian, người tinh khôn đưa tay nhận. Cuối chương người Neanderthal mờ dần (ẩn dụ cho sự biến mất
   của loài, khoảng 40.000 năm trước), chỉ còn lại người tinh khôn bên lửa.
   Hai loài từng sống cạnh nhau ở châu Âu vài nghìn năm; một cuộc gặp như thế này là dựng lại, không phải một sự kiện cụ thể. */
import * as THREE from 'three';
import { createHumanoid, BODY } from '../humanoid.js';
import { createCampfire } from '../envs/campfire.js';
import { smoothNormals } from '../envs/savanna.js';
import { smooth, lerp, clamp01 } from '../film.js';
import { shotRig, label, dip, glowDot } from './rig.js';

export const LENGTH = 40;
const SWITCH = 17;

/* tuổi (triệu năm) → độ cao trên cây; căn bậc hai để giãn khoảng thời gian gần đây */
const TH = 6, yOf = ma => TH * (1 - Math.sqrt(ma / 2));

/* khoảng tuổi theo hoá thạch, khảo cổ (triệu năm trước). Nguồn ghi trong KICH-BAN.md */
const SPECIES = [
  { name: 'Người đứng thẳng · H. erectus', from: 1.9, to: 0.11, color: '#d9a35b', a: 2.6 },
  { name: 'Neanderthal', from: 0.43, to: 0.04, color: '#7fb0d9', a: 1.2 },
  { name: 'Denisova', from: 0.2, to: 0.05, color: '#a58bd9', a: 0.55 },
  { name: 'Người tinh khôn · H. sapiens', from: 0.315, to: 0, color: '#ffe08a', a: 0 },
  { name: 'Người Flores · H. floresiensis', from: 0.1, to: 0.05, color: '#8fd9a0', a: -1.0 },
  { name: 'Người Luzon · H. luzonensis', from: 0.067, to: 0.05, color: '#6fd0c8', a: -1.6 },
  { name: 'H. naledi', from: 0.335, to: 0.236, color: '#d98a8a', a: -2.3 },
];
const RAD = 1.7, posOf = (sp, ma, out = new THREE.Vector3()) => out.set(Math.sin(sp.a) * RAD, yOf(ma), Math.cos(sp.a) * RAD);

export function createSpecies({ lite }) {
  const scene = new THREE.Group(), tree = new THREE.Group(), camp = new THREE.Group(); scene.add(tree, camp);

  /* ── cây phả hệ ── */
  const marks = [[2, '2 triệu năm trước'], [1, '1 triệu'], [0.5, '500.000'], [0.3, '300.000'], [0.1, '100.000'], [0.04, '40.000'], [0, 'Ngày nay']];
  const ringMat = new THREE.LineBasicMaterial({ color: '#3a4560', transparent: true, opacity: 0.6 });
  for (const [ma, text] of marks) {
    const pts = []; for (let i = 0; i <= 96; i++) { const a = (i / 96) * Math.PI * 2; pts.push(new THREE.Vector3(Math.sin(a) * (RAD + 0.4), yOf(ma), Math.cos(a) * (RAD + 0.4))); }
    tree.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), ringMat));
    const lb = label(text, { h: 0.15, color: '#9fb0d0' }); lb.position.set(Math.sin(-0.5) * (RAD + 0.45), yOf(ma) + 0.08, Math.cos(-0.5) * (RAD + 0.45)); lb.center.set(0.5, 0); tree.add(lb);
  }
  const bars = SPECIES.map(sp => {
    const a = posOf(sp, sp.from), b = posOf(sp, sp.to), len = a.distanceTo(b);
    const mat = new THREE.MeshBasicMaterial({ color: sp.color, transparent: true, opacity: 0.95 });
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 10).translate(0, 0.5, 0), mat);
    m.position.copy(a); tree.add(m);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowDot(), color: sp.color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    glow.scale.setScalar(0.25); tree.add(glow);
    const lb = label(sp.name, { h: 0.17, color: sp.color }); lb.center.set(-0.06, 0.5); tree.add(lb);
    return { sp, m, a, b, len, glow, lb };
  });
  // quan hệ chưa chắc chắn (đứt nét): tổ tiên chung của sapiens với Neanderthal – Denisova khoảng 0,55 – 0,75 triệu năm
  const dashed = new THREE.LineDashedMaterial({ color: '#8090b0', dashSize: 0.06, gapSize: 0.05, transparent: true, opacity: 0.8 });
  const link = (p, q) => { const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints([p, q]), dashed); l.computeLineDistances(); tree.add(l); };
  const node = new THREE.Vector3(Math.sin(0.6) * RAD * 0.7, yOf(0.65), Math.cos(0.6) * RAD * 0.7);
  link(posOf(SPECIES[0], 0.9), node);
  link(node, posOf(SPECIES[1], 0.43)); link(node, posOf(SPECIES[3], 0.315));
  link(posOf(SPECIES[1], 0.43), posOf(SPECIES[2], 0.2));
  link(posOf(SPECIES[0], 1.0), posOf(SPECIES[4], 0.1)); link(posOf(SPECIES[0], 0.9), posOf(SPECIES[5], 0.067));
  const nodeLb = label('tổ tiên chung (chưa xác định)', { h: 0.13, color: '#8090b0' }); nodeLb.position.copy(node).y += 0.12; tree.add(nodeLb);
  // con chung: vạch sáng giữa sapiens với Neanderthal và Denisova, khoảng 50.000 – 60.000 năm trước
  const flows = [[3, 1, 0.055], [3, 2, 0.05]].map(([i, j, ma]) => {
    const g = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1, 8).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true }));
    const p = posOf(SPECIES[i], ma), q = posOf(SPECIES[j], ma);
    g.position.copy(p); g.scale.y = p.distanceTo(q); g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.clone().sub(p).normalize()); tree.add(g); return g;
  });
  const flowLb = label('có con chung (ADN)', { h: 0.13, color: '#ffffff' }); flowLb.position.copy(posOf(SPECIES[3], 0.05)).add(posOf(SPECIES[1], 0.05)).multiplyScalar(0.5).add(new THREE.Vector3(0, 0.12, 0)); tree.add(flowLb);
  // bụi sao nền
  const sp = new Float32Array(600 * 3); for (let i = 0; i < 600; i++) { const v = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().multiplyScalar(30); sp.set([v.x, v.y + 3, v.z], i * 3); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  tree.add(new THREE.Points(sg, new THREE.PointsMaterial({ size: 0.08, map: glowDot(), transparent: true, depthWrite: false, color: '#5a6a90' })));

  /* ── bếp lửa: Neanderthal và người tinh khôn ── */
  const fire = createCampfire({ lite, seed: 57, ground: '#4c4434', grassCol: '#6f6a48' }); camp.add(fire.group);
  const nea = createHumanoid({ lite }), sap = createHumanoid({ lite });
  nea.setBody({ ...BODY.neander, skin: '#9a6e55' });                                   // màu da là phỏng đoán
  sap.setBody({ ...BODY.sapiens, skin: '#5a3828' });                                    // người tinh khôn rời châu Phi: da sẫm (phỏng đoán)
  const NP = new THREE.Vector3(-0.58, 0, 0.5), SP = new THREE.Vector3(0.58, 0, 0.55);
  nea.group.position.copy(NP); sap.group.position.copy(SP);
  nea.group.rotation.y = Math.PI / 2; sap.group.rotation.y = -Math.PI / 2;
  camp.add(nea.group, sap.group);
  // mảnh đá Mousterian: hình giọt dẹt
  const flake = new THREE.Mesh(smoothNormals(new THREE.IcosahedronGeometry(0.035, 3).scale(1, 0.3, 1.5)), new THREE.MeshStandardMaterial({ color: '#6b6660', roughness: 0.5 }));
  camp.add(flake);
  const RF = 0.012, MID = new THREE.Vector3(0, 0.62, 0.92);

  const rig = shotRig([
    { t: 0, f: k => [new THREE.Vector3(Math.sin(1.9 + 0.8 * k) * 5.2, lerp(0.6, 4.4, smooth(k)), Math.cos(1.9 + 0.8 * k) * 5.2), new THREE.Vector3(0, lerp(1, 4.6, smooth(k)), 0)] }, // đi lên dọc thời gian
    { t: 12, f: k => [new THREE.Vector3(Math.sin(0.9 - 0.4 * k) * 4.6, 5.2, Math.cos(0.9 - 0.4 * k) * 4.6), new THREE.Vector3(0, 4.8, 0)] },                               // ngưng ở 100.000 – 40.000 năm
    { t: SWITCH, cut: true, f: k => [new THREE.Vector3(lerp(0.3, 0.1, k), 1.0, lerp(3.4, 2.7, k)), new THREE.Vector3(0, 0.55, 0)] },                                 // hai người bên lửa
    { t: 22, f: k => [new THREE.Vector3(0.6, 0.9, 1.6 + 0.1 * k), new THREE.Vector3(-0.58, 0.85, 0.5)] },                                                           // mặt Neanderthal qua vai người kia
    { t: 26, f: k => [new THREE.Vector3(0.12 + 0.05 * k, 0.78, 1.85), new THREE.Vector3(0, 0.62, 0.9)] },                                                               // trao mảnh đá
    { t: 31, f: k => [new THREE.Vector3(-0.6, 0.9, 1.65), new THREE.Vector3(0.58, 0.85, 0.55)] },                                                                     // mặt người tinh khôn
    { t: 35, f: k => [new THREE.Vector3(0, lerp(1.2, 2.6, smooth(k)), lerp(2.8, 3.8, k)), new THREE.Vector3(0, 0.5, 0)] },                                          // lùi ra, Neanderthal mờ dần
  ], LENGTH, 1.3);

  const fog = new THREE.FogExp2('#0a0d16', 0.0), background = new THREE.Color('#03040a');
  const hand = new THREE.Vector3(), tmp = new THREE.Vector3();

  function update(τ, camera) {
    const onCamp = τ >= SWITCH;
    tree.visible = !onCamp; camp.visible = onCamp; fog.density = onCamp ? 0.06 : 0;

    // cây: các thanh mọc lên theo máy quay (thời gian trôi lên)
    const ma = 2 * Math.pow(1 - clamp01(τ / 12) * 0.92, 2);        // thời điểm máy quay đang ở
    bars.forEach(b => {
      const grow = clamp01((b.sp.from - ma) / (b.sp.from - b.sp.to + 1e-6));
      const len = b.len * (b.sp.from >= ma ? Math.max(0.0001, grow) : 0.0001);
      b.m.scale.y = len; b.m.visible = b.sp.from >= ma - 0.001;
      b.m.lookAt(b.b); b.m.rotateX(Math.PI / 2);
      b.glow.position.copy(b.a).lerp(b.b, grow); b.glow.visible = b.m.visible && grow < 1;
      b.lb.position.copy(b.a).lerp(b.b, Math.min(grow, 0.5)).add(tmp.set(0.08, 0, 0)); b.lb.material.opacity = b.m.visible ? 1 : 0;
    });
    flows.forEach(f => { f.visible = ma < 0.06; }); flowLb.material.opacity = smooth((0.06 - ma) / 0.01);

    // bếp lửa
    fire.update(τ, camera);
    const give = smooth((τ - 26.5) / 1.6), take = smooth((τ - 28.2) / 0.8), back = smooth((τ - 29.2) / 1.4);
    // Neanderthal: ngồi xổm, cầm mảnh đá xoay xem rồi chìa ra
    nea.pose({ crouch: 1, nod: 0.25 - 0.15 * give, reach: tmp.set(-0.35, 0.5, 0.72).lerp(MID.clone().add(new THREE.Vector3(-0.07, 0, 0)), give * (1 - back)), reachW: 1, grip: 0.7 * (1 - take) });
    // người tinh khôn: tay đưa ra nhận rồi rút về xem
    sap.pose({ crouch: 1, nod: 0.2 - 0.1 * give + 0.2 * back, reach: tmp.set(0.36, 0.48, 0.75).lerp(MID.clone().add(new THREE.Vector3(0.07, 0, 0)), smooth((τ - 27.2) / 1.2) * (1 - back * 0.6)), reachW: smooth((τ - 26.8) / 1), grip: 0.7 * take });
    if (take < 0.5) nea.gripPoint(flake.position, 'R', RF); else sap.gripPoint(flake.position, 'R', RF);
    flake.rotation.set(0.4, τ * 0.2, 0.2);
    // biến mất
    const gone = smooth((τ - 36) / 3); nea.setOpacity(1 - gone);

    rig(τ, camera);
    return { fade: dip(τ, SWITCH, 0.7) };
  }
  return { scene, fog, background, update };
}

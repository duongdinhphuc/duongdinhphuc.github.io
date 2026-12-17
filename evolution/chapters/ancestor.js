/* Chương 1 · Tổ tiên chung (35 giây). Hai cá thể của một loài vượn trong rừng mưa châu Phi khoảng 7 triệu năm trước.
   Hình dáng là phỏng đoán (chưa có hoá thạch tổ tiên chung). Giữa chương, hai cá thể rẽ hai hướng như hình ảnh
   ẩn dụ cho hai nhánh: một con leo lên cây rồi khuất dần (nhánh dẫn tới tinh tinh), một con đi về phía bìa rừng
   sáng (nhánh dẫn tới chúng ta). Sự tách nhánh thật diễn ra qua hàng trăm nghìn năm, không phải trong một đời. */
import * as THREE from 'three';
import { createForest } from '../envs/forest.js';
import { createHumanoid, BODY } from '../humanoid.js';
import { smooth, lerp, clamp01 } from '../film.js';
import { shotRig } from './rig.js';

export const LENGTH = 35;
const CYC = 1.9 * BODY.ancestor.h * (BODY.ancestor.fem + BODY.ancestor.tib);

export function createAncestor({ lite }) {
  const env = createForest({ lite });
  const A = createHumanoid({ lite }), B = createHumanoid({ lite });
  A.setBody(BODY.ancestor); B.setBody(BODY.ancestor);
  const scene = new THREE.Group(); scene.add(env.group, A.group, B.group);
  const T = env.trunk, TB = new THREE.Vector3(T.curve.getPoint(0).x, 0, T.curve.getPoint(0).z);
  const climbBody = { ...BODY.ancestor, quad: 0, stoop: 0.15 };

  // đường đi: A dọc +x ra bìa rừng; B đi tới gốc cây lớn rồi leo
  const A0 = new THREE.Vector3(-7, 0, 0.3), B0 = new THREE.Vector3(-7.6, 0, -0.5);
  const toward = TB.clone().sub(B0).setY(0).normalize(), BSTAND = TB.clone().addScaledVector(toward, -(T.r + 0.32));
  const walkA = τ => (τ < 22 ? 0.42 * τ : 0.42 * 22 + 0.42 * (τ - 22) * 0.9);
  const posB = (τ, out) => {
    const d = Math.min(0.42 * τ, B0.distanceTo(BSTAND));
    return out.copy(B0).lerp(BSTAND, d / B0.distanceTo(BSTAND));
  };
  const pa = new THREE.Vector3(), pb = new THREE.Vector3(), hl = new THREE.Vector3(), hr = new THREE.Vector3(), side = new THREE.Vector3(), focus = new THREE.Vector3();

  const rig = shotRig([
    { t: 0, f: k => { const a = lerp(2.6, 1.2, k), r = lerp(5, 4.2, k); return [new THREE.Vector3(TB.x + Math.cos(a) * r, lerp(9, 1.3, smooth(k)), TB.z + Math.sin(a) * r), new THREE.Vector3(lerp(TB.x, pa.x, k), lerp(6, 0.5, smooth(k)), lerp(TB.z, 0, k))]; } }, // vòng quanh thân cây, hạ xuống
    { t: 9, f: k => [new THREE.Vector3(pa.x + 1.2, 0.75, 2.6 - 0.4 * k), new THREE.Vector3(pa.x + 0.2, 0.45, -0.1)] },                // đi cạnh hai cá thể
    { t: 17, f: k => [new THREE.Vector3(TB.x - 1.8, lerp(1.2, 2.6, k), TB.z + 3.2), new THREE.Vector3(pb.x, pb.y + 0.6, pb.z)] },        // nhìn con leo cây
    { t: 24, f: k => [new THREE.Vector3(pa.x - 2.2 + 0.8 * k, 0.9, 1.4), new THREE.Vector3(pa.x + 2, 0.6, 0)] },                      // theo con đi ra bìa rừng
  ], LENGTH, 1.6);

  function update(τ, camera) {
    // A: đi bốn chi về phía bìa rừng
    const da = walkA(τ); pa.copy(A0).x += da;
    A.group.position.copy(pa).setY(env.height(pa.x, pa.z)); A.group.rotation.y = Math.PI / 2;
    A.pose({ phase: (da / CYC) * Math.PI * 2, amp: 1 });

    // B: đi tới gốc cây, rồi bám thân cây leo lên, khuất dần trong tán
    const climbT = Math.max(0, τ - 17.5), climbing = climbT > 0;
    posB(τ, pb);
    B.setBody(climbing ? climbBody : BODY.ancestor);
    if (!climbing) {
      B.group.position.copy(pb).setY(env.height(pb.x, pb.z)); B.group.rotation.y = Math.atan2(toward.x, toward.z);
      const arrived = clamp01((0.42 * τ - B0.distanceTo(BSTAND)) / 0.3);
      B.pose({ phase: (Math.min(0.42 * τ, B0.distanceTo(BSTAND)) / CYC) * Math.PI * 2, amp: 1 - arrived });
      B.setOpacity(1);
    } else {
      const h = 0.38 * climbT, ph = (h / 0.45) * Math.PI * 2;
      B.group.position.copy(BSTAND).setY(env.height(BSTAND.x, BSTAND.z) + h);
      side.set(toward.z, 0, -toward.x);
      const onBark = TB.clone().addScaledVector(toward, -(T.r + 0.03));
      hl.copy(onBark).addScaledVector(side, 0.13).setY(B.group.position.y + 0.85 + 0.14 * Math.sin(ph));
      hr.copy(onBark).addScaledVector(side, -0.13).setY(B.group.position.y + 0.85 - 0.14 * Math.sin(ph));
      B.pose({ crouch: 0.35 + 0.15 * Math.sin(ph), reach: hr, reachW: 1, reachL: hl, reachWL: 1, grip: 0.8, gripL: 0.8, nod: -0.25 });
      B.group.position.y += 0;
      pb.copy(B.group.position);
      B.setOpacity(1 - 0.85 * smooth((τ - 21) / 6));
    }

    // càng ra gần bìa rừng, sương càng mỏng và trời càng sáng
    const out = smooth((pa.x - 2) / 8);
    env.fog.color.copy(FOG0).lerp(FOG1, out);
    focus.set(pa.x, 0, 0); env.update(τ, focus);
    rig(τ, camera);
    camera.position.y = Math.max(camera.position.y, env.height(camera.position.x, camera.position.z) + 0.15);
  }

  const fog = env.fog, FOG0 = fog.color.clone(), FOG1 = new THREE.Color('#b9b58c');
  return { scene, fog, update, background: fog.color };
}

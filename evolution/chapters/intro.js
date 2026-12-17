/* Chương 0 · Mở đầu (25 giây). Một chấm sáng trong đêm lớn dần thành Trái Đất, quả cầu xoay tới châu Phi,
   máy quay hạ dần xuống vùng xích đạo Đông Phi. */
import * as THREE from 'three';
import { createEarth, ll } from '../envs/earth.js';
import { smooth, lerp } from '../film.js';

export const LENGTH = 25;

export function createIntro({ lite }) {
  const E = createEarth({ lite });
  const scene = new THREE.Group(); scene.add(E.group);
  const AFRICA = [36, 1];                                     // Đông Phi, gần xích đạo
  const mark = E.pin(...AFRICA, '#ffd27a', 0.06);
  const target = new THREE.Vector3(), up = new THREE.Vector3(), eye = new THREE.Vector3();

  function update(τ, camera) {
    // quả cầu xoay để châu Phi quay về phía máy quay
    const spin = smooth((τ - 2) / 12);
    E.earth.rotation.y = lerp(2.4, -THREE.MathUtils.degToRad(AFRICA[0]) + 0.12, spin);
    E.earth.rotation.x = lerp(0.35, THREE.MathUtils.degToRad(AFRICA[1]) * 0.6 + 0.06, spin);
    E.update(τ);
    mark.material.opacity = smooth((τ - 17) / 2) * (0.75 + 0.25 * Math.sin(τ * 4));
    // từ rất xa (chấm sáng) tiến lại gần, rồi hạ xuống Đông Phi
    const dist = τ < 10 ? 3.3 * Math.pow(30, 1 - smooth(τ / 10)) : lerp(3.3, 2.45, smooth((τ - 13) / 10));
    E.earth.updateMatrixWorld(true);
    ll(...AFRICA, 1, target).applyMatrix4(E.earth.matrixWorld);
    up.copy(target).normalize();
    const k = smooth((τ - 13) / 10);
    eye.set(0.35 * (1 - k), 0.12 * (1 - k), 1).normalize().lerp(up, k).normalize().multiplyScalar(dist);
    camera.position.copy(eye);
    camera.lookAt(target.clone().multiplyScalar(k * 0.95));
    return { fade: τ < 1.5 ? 1 - smooth(τ / 1.5) : 0 };
  }
  return { scene, fog: null, update, background: new THREE.Color('#020306') };
}

/* Phần dùng chung cho các chương: máy quay nhiều cú nối mềm, chữ nổi trong cảnh. */
import * as THREE from 'three';
import { smooth, clamp01 } from '../film.js';

/* shots: [{ t, f(k, τ) → [vị trí, điểm nhìn] }], k chạy 0 → 1 trong suốt cú máy.
   cut: true thì cắt thẳng sang cú máy đó, không nối mềm. */
export function shotRig(shots, length, blend = 1.2) {
  const pose = (i, τ) => {
    const s = shots[i], end = shots[i + 1] ? shots[i + 1].t : length;
    const [p, l] = s.f(clamp01((τ - s.t) / (end - s.t)), τ);
    return [p.clone(), l.clone()];
  };
  return (τ, camera) => {
    let i = 0; for (let k = 0; k < shots.length; k++) if (τ >= shots[k].t) i = k;
    const [e1, l1] = pose(i, τ);
    const kb = i > 0 && !shots[i].cut ? smooth((τ - shots[i].t) / blend) : 1;
    if (kb < 1) { const [e0, l0] = pose(i - 1, Math.min(τ, shots[i].t - 0.001)); e1.lerpVectors(e0, e1, kb); l1.lerpVectors(l0, l1, kb); }
    camera.position.copy(e1); camera.lookAt(l1);
    return i;
  };
}

/* độ tối màn hình khi chuyển cảnh trong chương: tối dần trước mốc t, sáng dần sau mốc */
export const dip = (τ, t, half = 0.6) => 1 - smooth(Math.abs(τ - t) / half);

/* chữ trên mặt phẳng luôn quay về máy quay; cao h mét */
export function label(text, { h = 0.3, color = '#fff6e0', font = '600 64px "Be Vietnam Pro", system-ui, sans-serif', glow = 'rgba(0,0,0,.6)' } = {}) {
  const c = document.createElement('canvas'), g = c.getContext('2d');
  g.font = font; const w = Math.ceil(g.measureText(text).width) + 40;
  c.width = w; c.height = 96;
  g.font = font; g.textBaseline = 'middle'; g.shadowColor = glow; g.shadowBlur = 12;
  g.fillStyle = color; g.fillText(text, 20, 50);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }));
  s.scale.set(h * w / 96, h, 1);
  return s;
}

/* chấm sáng tròn mờ viền dùng cho đốm lửa, sao, hạt sáng */
let dotTex = null;
export function glowDot() {
  if (dotTex) return dotTex;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return (dotTex = new THREE.CanvasTexture(c));
}

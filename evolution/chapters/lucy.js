/* Chương 2 · Đứng thẳng (40 giây). Mọi thứ tính từ τ = giây tính từ đầu chương.
   Lucy đi thẳng ngay từ đầu chương: không dựng cảnh "bò rồi đứng dậy", vì tiến hoá không diễn ra trong một đời
   và tổ tiên chung chưa chắc đã đi bằng mu bàn tay như tinh tinh.
   0 – 34 s: đi trên dải tro, để lại dấu chân (gợi dấu chân Laetoli của cùng loài)
   31,5 – 33,5 s: chậm lại, dừng · 33,5 – 36 s: nhìn xuống, khuỵu gối, với tay phải tới hòn đá, nắm lại
   36 – 40 s: đứng lên, đưa hòn đá lên trước ngực ngắm (nối sang chương công cụ đá). */
import * as THREE from 'three';
import { createSavanna, smoothNormals } from '../envs/savanna.js';
import { createHumanoid, BODY } from '../humanoid.js';
import { smooth, lerp, clamp01 } from '../film.js';

export const LENGTH = 40;
const X0 = -31, V = 0.82, STOP = 31.5, BRAKE = 2;

/* quãng đường đã đi ở thời điểm τ: đều V, rồi hãm đều tới dừng */
export function walkDist(τ) {
  if (τ <= STOP) return V * τ;
  const s = Math.min(τ - STOP, BRAKE);
  return V * (STOP + s - (s * s) / (2 * BRAKE));
}
/* một chu kỳ bước (2 bước) theo chiều dài chân: Lucy khoảng 1 m, tức mỗi bước khoảng 0,5 m như dấu chân Laetoli */
const cycle = b => 1.9 * b.h * (b.fem + b.tib);
export const walkSpeed = τ => (τ <= STOP ? V : V * Math.max(0, 1 - (τ - STOP) / BRAKE));

export function createLucy({ lite }) {
  const env = createSavanna({ lite });
  const man = createHumanoid({ lite });
  const scene = new THREE.Group();
  scene.add(env.group, man.group);
  man.group.rotation.y = Math.PI / 2;                       // đi theo hướng +x

  /* dấu chân: tính trước vị trí mọi bước, hiện dần khi bàn chân đã đặt xuống */
  const steps = [];
  for (let d = 0.3; d < walkDist(LENGTH); d += cycle(BODY.lucy) / 2) steps.push({ d, side: steps.length % 2 ? 1 : -1 });
  /* vết chân vẽ trên canvas: gót, vòm, đệm bàn chân, ngón cái và các ngón nhỏ; giữa tối (lõm), viền sáng (tro đùn lên) */
  const fc = document.createElement('canvas'); fc.width = 64; fc.height = 128;
  const fx = fc.getContext('2d');
  const pad = (x, y, rx, ry, a = 0) => {
    fx.save(); fx.translate(x, y); fx.rotate(a); fx.scale(rx, ry);
    const gr = fx.createRadialGradient(0, 0, 0, 0, 0, 1);
    gr.addColorStop(0, 'rgba(30,25,20,0.95)'); gr.addColorStop(0.7, 'rgba(50,43,36,0.7)'); gr.addColorStop(0.92, 'rgba(210,200,185,0.35)'); gr.addColorStop(1, 'rgba(210,200,185,0)');
    fx.fillStyle = gr; fx.beginPath(); fx.arc(0, 0, 1, 0, Math.PI * 2); fx.fill(); fx.restore();
  };
  pad(32, 104, 13, 18); pad(30, 76, 9, 16); pad(33, 48, 17, 13);                 // gót, vòm ngoài, đệm trước
  pad(24, 22, 7, 9, -0.1);                                                        // ngón cái
  [[35, 24], [42, 27], [48, 32], [53, 38]].forEach(([x, y]) => pad(x, y, 3.6, 4.6)); // ngón nhỏ
  const printTex = new THREE.CanvasTexture(fc);
  const printGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const prints = new THREE.InstancedMesh(printGeo, new THREE.MeshStandardMaterial({ map: printTex, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, side: THREE.DoubleSide }), steps.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(0.085, 1, 0.19), p = new THREE.Vector3();
  steps.forEach((s, i) => {
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), -Math.PI / 2 + s.side * 0.07);   // mũi chân hướng +x
    m.compose(p.set(X0 + s.d + 0.06, 0.004, s.side * 0.065), q, sc);
    if (s.side < 0) m.multiply(new THREE.Matrix4().makeScale(-1, 1, 1));          // chân phải là ảnh gương của chân trái
    prints.setMatrixAt(i, m);
  });
  prints.count = 0; prints.frustumCulled = false; scene.add(prints);       // số vết thay đổi nên không để Three.js tự loại theo vùng bao

  /* hòn đá Lucy sẽ nhặt */
  const XS = X0 + walkDist(LENGTH);                        // chỗ Lucy dừng
  const STONE = new THREE.Vector3(XS + 0.24, 0.028, 0.15);  // trước mặt, lệch về bên tay phải (+z)
  const LIFT = new THREE.Vector3(XS + 0.24, 0.66, 0.07);    // đưa lên trước ngực để ngắm
  const sg = new THREE.IcosahedronGeometry(0.045, 2), sp = sg.attributes.position, sv = new THREE.Vector3();
  for (let i = 0; i < sp.count; i++) { sv.fromBufferAttribute(sp, i); sv.multiplyScalar(1 + 0.3 * Math.sin(sv.x * 60) * Math.sin(sv.y * 50 + 1) * Math.sin(sv.z * 55 + 2) + 0.08 * Math.sin(sv.x * 200 + sv.z * 150)); if (sv.x > 0.01) sv.x = 0.01 + (sv.x - 0.01) * 0.4; sp.setXYZ(i, sv.x, sv.y, sv.z); } // một mặt vát phẳng như đá cuội vỡ
  smoothNormals(sg);
  const stone = new THREE.Mesh(sg, new THREE.MeshStandardMaterial({ color: '#5f5850', roughness: 0.9 }));
  stone.scale.set(1.25, 0.72, 1); stone.castShadow = true; scene.add(stone);

  let lead = 0.6;                                          // nhìn trước mặt nhân vật một chút; màn hình dọc thì nhìn thẳng vào
  const focus = new THREE.Vector3(), eye = new THREE.Vector3(), look = new THREE.Vector3(), tmp = new THREE.Vector3();

  /* máy quay: nhiều cú máy nối mềm với nhau; mỗi cú trả về [vị trí, điểm nhìn] theo vị trí nhân vật x */
  const shots = [
    { t: 0, f: (x, k) => [tmp.set(x - 4 + 6 * k, lerp(9, 1.6, smooth(k)), lerp(14, 4.5, smooth(k))), look.set(x + 1.5, lerp(0.2, 0.7, k), 0)] }, // cẩu xuống từ trên cao
    { t: 10, f: (x, k) => [tmp.set(x + 0.4 * k, 0.95, 3.1), look.set(x + lead, 0.75, 0)] },                             // đi song song
    { t: 21, f: (x, k) => [tmp.set(x + lerp(3.4, 2.2, k), 1.0, lerp(1.6, 0.9, k)), look.set(x, 0.95, 0)] },              // phía trước, đẩy vào gương mặt
    { t: 29, f: (x, k) => [tmp.set(X0 + walkDist(26) - 0.6, 0.28, -0.7), look.set(lerp(X0 + walkDist(26) + 1, x, k), 0.05 + 0.3 * k, 0)] }, // sát đất nhìn dấu chân, Lucy đi xa dần
    { t: 32.5, f: () => [tmp.set(XS + 1.25, lerp(0.75, 0.55, smooth((tau - 32.5) / 2)), 1.3),                      // máy thấp phía trước bên phải:
      look.set(XS + 0.2, lerp(lerp(0.6, 0.15, smooth((tau - 33.2) / 2)), 0.62, smooth((tau - 36.2) / 1.8)), 0.08)] }, // lia xuống tay rồi theo hòn đá lên
  ];
  const BLEND = 1.4;                                        // giây nối giữa hai cú máy
  const shotPose = (i, τ, x) => {
    const s = shots[i], e = shots[i + 1] ? shots[i + 1].t : LENGTH;
    const [a, b] = s.f(x, clamp01((τ - s.t) / (e - s.t)));
    return [a.clone(), b.clone()];
  };

  let tau = 0;
  const target = new THREE.Vector3(), SR = 0.035;              // SR: nửa bề dày hòn đá
  function update(τ, camera) {
    tau = τ;
    lead = camera.aspect < 1 ? 0.15 : 0.6;
    const d = walkDist(τ), x = X0 + d, spd = walkSpeed(τ) / V;
    // biến hình: đứng dậy trong lúc đi
    man.setBody(BODY.lucy);
    const cyc = cycle(BODY.lucy);
    // nhặt đá: khuỵu xuống, với tay, nắm, đứng lên và đưa đá lên ngắm
    const down = smooth((τ - 34.2) / 1.5), up = smooth((τ - 36.2) / 1.6);
    const crouch = down * (1 - 0.85 * up);
    const grip = smooth((τ - 35.7) / 0.35);
    target.lerpVectors(STONE, LIFT, up); target.z += man.palmPad(SR);   // tay phải ở phía +z của hòn đá, lòng bàn tay áp vào đá
    target.y += 0.012 * Math.sin(τ * 1.3) * up;                // tay khẽ xoay xoay hòn đá
    const nod = 0.35 * smooth((τ - 33.4) / 0.8) + 0.15 * up;      // nhìn xuống hòn đá, rồi cúi ngắm nó trong tay
    man.pose({ phase: (d / cyc) * Math.PI * 2, amp: spd, crouch, reach: target, reachW: smooth((τ - 34.5) / 1.2), grip: grip * 0.6, nod });
    man.group.position.set(x, 0, 0);

    prints.count = steps.filter(s => s.d + 0.25 < d).length;

    // đá: nằm dưới đất, từ 38,6 s thì nằm trong tay
    // đá nằm trên đất cho tới khi các ngón nắm lại, sau đó đi theo lòng bàn tay
    if (grip > 0.6) man.gripPoint(stone.position, 'R', SR); else stone.position.copy(STONE);

    // máy quay
    let i = 0; for (let k = 0; k < shots.length; k++) if (τ >= shots[k].t) i = k;
    const [e1, l1] = shotPose(i, τ, x);
    const kb = i > 0 ? smooth((τ - shots[i].t) / BLEND) : 1;
    if (kb < 1) {
      const [e0, l0] = shotPose(i - 1, Math.min(τ, shots[i].t - 0.001), x);
      e1.lerpVectors(e0, e1, kb); l1.lerpVectors(l0, l1, kb);
    }
    eye.copy(e1); camera.position.copy(eye); camera.lookAt(l1);
    camera.position.y = Math.max(camera.position.y, env.height(eye.x, eye.z) + 0.12);

    focus.set(x, 0, 0); env.update(τ, focus);
  }

  return { scene, fog: env.fog, update };
}

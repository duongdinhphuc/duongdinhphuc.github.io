/* Người đạp xe: thân tròn mềm, tay chân nối khớp và bám theo ghi đông, bàn đạp (IK hai đoạn).
   Chuyển động: bẻ lái theo khúc cua, nghiêng người vào cua, lắc vai theo nhịp đạp, đầu ngó nghiêng,
   quai nón và tóc bay theo gió, dừng xe thì nghiêng xe chống một chân xuống đất. */
import * as THREE from 'three';

const PI = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const sph = new THREE.SphereGeometry(1, 20, 14), cylG = new THREE.CylinderGeometry(1, 1, 1, 12);
const _q = new THREE.Quaternion(), _d = new THREE.Vector3(), UP = V(0, 1, 0);

export const LOOK = {
  shirt: ['#e9564a', '#f4f1e8', '#3f7fd0', '#f2b631', '#5aa05a', '#d97bb0'],
  bike: ['#2f7c86', '#d9443a', '#2a2a2e', '#f3eee2', '#e8a23a', '#6b5bb5'],
  hat: ['non', 'mu', 'toc'],
};

export function makeRider(look) {
  const root = new THREE.Group(), bike = new THREE.Group();
  root.add(bike);
  // vật liệu có độ nhám/kim loại: crôm sáng bóng phản chiếu trời, cao su và vải thì nhám
  const CHROME = ['#b0b0b0', '#bdbdbd', '#cfcfcf', '#e0e0e0', '#9a9a9a', '#8a8a8a'], RUBBER = ['#262626', '#2a2a2a', '#333'];
  const mats = {}, M = c => (mats[c] = mats[c] || new THREE.MeshStandardMaterial({ color: c,
    metalness: CHROME.includes(c) ? .9 : 0, roughness: CHROME.includes(c) ? .25 : RUBBER.includes(c) ? .92 : .75 }));
  const frameM = new THREE.MeshStandardMaterial({ metalness: .35, roughness: .32 }), shirtM = new THREE.MeshStandardMaterial({ roughness: .95 });
  const mesh = (g, m, parent = bike) => { const o = new THREE.Mesh(g, m); o.castShadow = true; parent.add(o); return o; };
  const ball = (r, m, parent = bike) => { const o = mesh(sph, m, parent); o.scale.setScalar(r); return o; };
  const rod = (a, b, r, m, parent = bike) => { const o = mesh(cylG, m, parent); place(o, a, b, r, r); return o; };
  /* đoạn chi: trụ thon (to ở gốc, nhỏ ở ngọn), tự đặt lại mỗi khung hình */
  const limb = (r0, r1, m) => mesh(new THREE.CylinderGeometry(r1, r0, 1, 14), m);

  /* ---------- xe ---------- */
  const R = .34, rear = V(0, R, -.52), bb = V(0, .3, -.04);
  const seatTop = V(0, .84, -.24), headTop = V(0, .9, .42), headLow = V(0, .64, .47);
  function wheel(parent, c) {
    const w = new THREE.Group(); w.position.copy(c); parent.add(w);
    const tyre = mesh(new THREE.TorusGeometry(R - .025, .03, 10, 36), M('#262626'), w); tyre.rotation.y = PI / 2;
    const rim = mesh(new THREE.TorusGeometry(R - .06, .012, 6, 32), M('#cfcfcf'), w); rim.rotation.y = PI / 2;
    for (let k = 0; k < 8; k++) { const s = mesh(cylG, M('#bdbdbd'), w); s.scale.set(.004, (R - .06) * 2, .004); s.rotation.x = k / 8 * PI; }
    const hub = mesh(cylG, M('#8a8a8a'), w); hub.scale.set(.035, .1, .035); hub.rotation.z = PI / 2;
    return w;
  }
  const rearW = wheel(bike, rear);
  rod(bb, seatTop, .02, frameM); rod(bb, V(0, .52, .2), .022, frameM); rod(V(0, .52, .2), headLow, .022, frameM);
  rod(bb, rear, .015, frameM); rod(V(0, .74, -.22), rear, .013, frameM); rod(headLow, headTop, .028, frameM);
  rod(V(0, .62, -.62), V(0, .62, -.3), .012, M('#9a9a9a'));
  const rf = mesh(new THREE.TorusGeometry(R + .05, .012, 4, 20, PI * .55), M('#bdbdbd')); rf.position.copy(rear); rf.rotation.set(0, PI / 2, PI * .3);
  const seat = ball(1, M('#3a2e28')); seat.scale.set(.085, .04, .14); seat.position.set(0, .875, -.25);
  // cụm tay lái quay quanh trục cổ xe: càng trước, bánh trước, ghi đông, giỏ hoa, chuông
  const steer = new THREE.Group(); steer.position.copy(headLow); bike.add(steer);
  const axis = headTop.clone().sub(headLow).normalize();
  const frontW = wheel(steer, V(0, R - headLow.y, .56 - headLow.z));
  rod(V(0, 0, 0), frontW.position, .016, frameM, steer);
  rod(V(0, .26, -.05), V(0, .37, -.1), .016, M('#b0b0b0'), steer);
  const bar = mesh(cylG, M('#b0b0b0'), steer); bar.scale.set(.014, .5, .014); bar.rotation.z = PI / 2; bar.position.set(0, .37, -.1);
  const grips = [1, -1].map(s => { const g = mesh(cylG, M('#2a2a2a'), steer); g.scale.set(.022, .1, .022); g.rotation.z = PI / 2; g.position.set(s * .27, .37, -.11); return g; });
  const bell = ball(1, M('#e0e0e0'), steer); bell.scale.set(.034, .022, .034); bell.position.set(-.15, .4, -.08);
  const ff = mesh(new THREE.TorusGeometry(R + .05, .012, 4, 20, PI * .5), M('#bdbdbd'), steer); ff.position.copy(frontW.position); ff.rotation.set(0, PI / 2, PI * .25);
  const basket = new THREE.Group(); basket.position.set(0, .27, .25); steer.add(basket);
  const wicker = (() => {                         // vân đan mây cho giỏ
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    g.fillStyle = '#7a5a30'; g.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      const o = (x + y) % 2, gr = g.createLinearGradient(x * 16, y * 16, x * 16 + (o ? 16 : 0), y * 16 + (o ? 0 : 16));
      gr.addColorStop(0, '#b58a4e'); gr.addColorStop(.5, '#e0bf86'); gr.addColorStop(1, '#a37840'); g.fillStyle = gr;
      g.beginPath(); g.roundRect(x * 16 + 1, y * 16 + 1, 14, 14, o ? [7, 2, 7, 2] : [2, 7, 2, 7]); g.fill();
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(6, 1.6); return t;
  })();
  const bk = mesh(new THREE.CylinderGeometry(.16, .13, .2, 20, 1, true), new THREE.MeshStandardMaterial({ map: wicker, roughness: .85 }), basket); bk.scale.set(1, 1, .8); bk.material.side = THREE.DoubleSide;
  const bkb = mesh(new THREE.CircleGeometry(.13, 16), M('#a87d42'), basket); bkb.rotation.x = -PI / 2; bkb.position.y = -.095; bkb.scale.set(1, .8, 1);
  const brim = mesh(new THREE.TorusGeometry(.16, .016, 6, 20), M('#a87d42'), basket); brim.rotation.x = PI / 2; brim.position.y = .1; brim.scale.set(1, .8, 1);
  const flowers = ['#f06d8c', '#ffd34a', '#ffffff', '#ff8a3d', '#b77de0'], blooms = [];
  for (let k = 0; k < 13; k++) {                 // bó hoa nhỏ, lá xanh lấp ló
    const a = k * 2.4, d = .02 + (k % 4) * .025, x = Math.cos(a) * d, z = Math.sin(a) * d * .8;
    // bông hoa: năm cánh dẹt quanh nhụy vàng, ngửa mặt lên hơi nghiêng ra ngoài
    const fl = new THREE.Group(), pr = .022 + (k % 3) * .005; fl.position.set(x, .13 + (k % 3) * .025, z); fl.rotation.set(Math.sin(a) * .5, 0, -Math.cos(a) * .5); basket.add(fl); blooms.push(fl);
    for (let j = 0; j < 5; j++) { const pe = new THREE.Mesh(sph, M(flowers[k % 5])); const ang = j / 5 * PI * 2; pe.scale.set(pr * .55, pr * .18, pr * .32); pe.position.set(Math.cos(ang) * pr * .5, 0, Math.sin(ang) * pr * .5); pe.rotation.y = -ang; fl.add(pe); }
    const cen = new THREE.Mesh(sph, M(k % 5 === 1 ? '#c9781e' : '#f2c230')); cen.scale.set(pr * .3, pr * .2, pr * .3); cen.position.y = pr * .08; fl.add(cen);
    if (k % 2) { const lf = ball(1, M('#5c9a42'), basket); lf.scale.set(.035, .012, .02); lf.position.set(x * 1.3, .1, z * 1.3); lf.rotation.y = a; }
  }
  // giò đạp
  const crank = new THREE.Group(); crank.position.copy(bb); bike.add(crank);
  const ring = mesh(cylG, M('#9a9a9a'), crank); ring.scale.set(.09, .012, .09); ring.rotation.z = PI / 2;
  const pedals = [1, -1].map(s => {
    const arm = mesh(cylG, M('#9a9a9a'), crank); arm.scale.set(.012, .17, .012); arm.position.set(s * .07, s * .08, 0);
    const p = ball(1, M('#333'), crank); p.scale.set(.05, .014, .035); p.position.set(s * .12, s * .16, 0);
    return p;
  });

  /* ---------- người ---------- */
  const skin = new THREE.MeshStandardMaterial({ color: '#e8b48c', roughness: .6 }), pants = M('#34405a'), shoeM = M('#3a2a22'), hairM = M('#2a2220');
  const body = new THREE.Group(); body.position.set(0, .95, -.2); bike.add(body);           // xương chậu
  const pelvis = ball(1, pants, body); pelvis.scale.set(.16, .1, .12);
  const torso = mesh(new THREE.CapsuleGeometry(.15, .26, 8, 18), shirtM, body);
  torso.scale.set(1.12, 1, .82); torso.position.set(0, .25, .1); torso.rotation.x = .46;
  const neck = rod(V(0, .46, .2), V(0, .56, .25), .05, skin, body);
  const head = new THREE.Group(); head.position.set(0, .66, .28); body.add(head);
  const eye = new THREE.Object3D(); eye.position.set(0, .1, -.36); head.add(eye);        // chỗ đặt máy quay khi nhìn bằng mắt
  ball(.125, skin, head).scale.set(.12, .13, .125);
  for (const s of [-1, 1]) {
    ball(.016, M('#2a2220'), head).position.set(s * .045, .01, .113);
    const ch = ball(.022, M('#f2a0a0'), head); ch.position.set(s * .07, -.035, .095); ch.scale.set(.025, .016, .01);
  }
  const hair = ball(1, hairM, head); hair.scale.set(.128, .105, .13); hair.position.set(0, .035, -.02);
  const non = mesh(new THREE.ConeGeometry(.34, .21, 32, 1, true), M('#ecdca6'), head); non.position.y = .16; non.material.side = THREE.DoubleSide;
  const cap = new THREE.Group(); head.add(cap);
  const capTop = ball(1, M('#e45b3a'), cap); capTop.scale.set(.132, .085, .135); capTop.position.y = .065;
  const capBrim = ball(1, M('#e45b3a'), cap); capBrim.scale.set(.1, .012, .1); capBrim.position.set(0, .06, .13);
  // đuôi tóc buộc: lắc như lò xo
  const tail = new THREE.Group(); tail.position.set(0, .03, -.12); head.add(tail);
  const tb = ball(1, hairM, tail); tb.scale.set(.05, .13, .05); tb.position.y = -.1;
  // quai nón lụa bay sau lưng
  const NR = 9, ribG = new THREE.BufferGeometry(), ribP = new Float32Array((NR + 1) * 2 * 3), idx = [];
  for (let i = 0; i < NR; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  ribG.setIndex(idx); ribG.setAttribute('position', new THREE.BufferAttribute(ribP, 3));
  const ribbon = new THREE.Mesh(ribG, new THREE.MeshLambertMaterial({ color: '#ef7fa0', side: THREE.DoubleSide }));
  ribbon.frustumCulled = false; ribbon.castShadow = true; head.add(ribbon);

  // tay chân: các đoạn đặt trong hệ toạ độ của xe
  const arm = [1, -1].map(s => ({ s, up: limb(.048, .04, shirtM), lo: limb(.038, .032, skin), sh: ball(.05, shirtM), el: ball(.04, shirtM), hand: makeHand(s) }));
  /* bàn tay nắm tay lái: lòng bàn tay, bốn ngón quấn qua trên và trước tay nắm, ngón cái vòng phía trong */
  function makeHand(s) {
    const h = new THREE.Group(); bike.add(h);
    const part = (sx, sy, sz, x, y, z, rx = 0) => { const o = mesh(sph, skin, h); o.scale.set(sx, sy, sz); o.position.set(x, y, z); o.rotation.x = rx; return o; };
    part(.045, .028, .05, 0, .03, -.03, -.5);                              // mu bàn tay, nằm trên và sau tay nắm
    for (let k = 0; k < 4; k++) {
      const x = s * (-.03 + k * .02) , len = k === 0 || k === 3 ? .9 : 1;
      part(.011, .011, .022 * len, x, .022, .02, .9);                     // đốt ngón trên mặt tay nắm
      part(.0105, .0105, .02 * len, x, -.005, .032, 2.1);                 // đốt ngón quặp xuống phía trước
    }
    part(.012, .012, .026, -s * .045, .012, .012, .5).rotation.y = -s * .6;   // ngón cái
    h.userData.wrist = part(.032, .028, .075, s * .004, .045, -.1, -.35);      // cổ tay thuôn về phía người (khi nhìn bằng mắt thay cho cẳng tay)
    return h;
  }
  const leg = [1, -1].map(s => ({ s, th: limb(.075, .055, pants), sn: limb(.055, .042, pants), hip: ball(.075, pants), kn: ball(.056, pants), shoe: ball(1, shoeM) }));

  function setLook(l) {
    frameM.color.set(l.bike); shirtM.color.set(l.shirt);
    non.visible = ribbon.visible = l.hat === 'non'; cap.visible = l.hat === 'mu'; tail.visible = l.hat === 'toc';
  }
  setLook(look);

  /* ---------- IK hai đoạn: khớp giữa nằm về phía "pole" ---------- */
  const tA = new THREE.Vector3(), tN = new THREE.Vector3();
  function ik(a, target, L1, L2, pole, out) {
    tA.subVectors(target, a); let d = tA.length(); tA.divideScalar(d || 1);
    d = clamp(d, Math.abs(L1 - L2) + .01, L1 + L2 - .002);
    const c = clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1), sn = Math.sqrt(1 - c * c);
    tN.copy(pole).addScaledVector(tA, -pole.dot(tA)).normalize();
    out.copy(a).addScaledVector(tA, L1 * c).addScaledVector(tN, L1 * sn);
    target.copy(a).addScaledVector(tA, d);
    return out;
  }

  /* ---------- trạng thái chuyển động ---------- */
  let crankA = 0, omega = 0, lean = 0, steerA = 0, stopK = 1, effort = 0, lastV = 0, accel = 0, t = 0;
  let headYaw = 0, headTarget = 0, headT = 0, tailVX = 0, tailX = 0, tailZ = 0, tailVZ = 0;
  const L1 = .45, L2 = .46, A1 = .27, A2 = .27;
  const P = V(0, 0, 0), K = V(0, 0, 0), S = V(0, 0, 0), H = V(0, 0, 0), E = V(0, 0, 0), G = V(0, 0, 0), ground = V(0, 0, 0);
  const pole = V(0, 0, 0);

  function update(dt, v, pedaling, turn, brake) {
    t += dt;
    accel = damp(accel, (v - lastV) / Math.max(dt, 1e-3), 4, dt); lastV = v;
    stopK = damp(stopK, v < .25 && !pedaling ? 1 : 0, 5, dt);
    effort = damp(effort, pedaling ? 1 : 0, 6, dt);

    // bánh xe lăn đúng quãng đường; giò đạp tăng tốc êm, thả thì xoay về ngang
    const roll = v * dt / R; rearW.rotation.x += roll; frontW.rotation.x += roll;
    const wantW = pedaling ? Math.max(v, 1.2) / 4.6 * PI * 2 : 0;
    omega = damp(omega, wantW, 5, dt);
    if (pedaling || omega > .3) crankA += omega * dt;
    else { const lvl = Math.round((crankA - PI / 2) / PI) * PI + PI / 2; crankA = damp(crankA, lvl, 3, dt); }
    crank.rotation.x = crankA; pedals.forEach(p => { p.rotation.x = -crankA; });

    // bẻ lái theo độ cua, đi chậm thì tay lái lắc nhẹ theo nhịp đạp
    const want = Math.atan(turn * 1.08 / Math.max(v, 1.5)) * 1.4 + Math.sin(crankA) * .05 * effort * clamp(1 - v / 5, 0, 1);
    steerA = damp(steerA, clamp(want, -.6, .6) * (1 - stopK * .6), 8, dt);
    steer.quaternion.setFromAxisAngle(axis, steerA);

    // nghiêng xe vào cua; dừng thì nghiêng sang trái để chống chân
    const leanWant = clamp(-turn * v * .09, -.38, .38) * (1 - stopK) - .13 * stopK + Math.sin(crankA) * .025 * effort;
    lean = damp(lean, leanWant, 5, dt); bike.rotation.z = lean;

    // thân: cúi theo sức đạp và gia tốc, lắc vai ngược nhịp chân, thở nhẹ; phanh thì ngả ra sau
    body.rotation.x = damp(body.rotation.x, .02 + effort * .1 + clamp(accel, -2, 2) * .03 - (brake ? .08 : 0) - stopK * .06, 4, dt);
    body.rotation.z = Math.sin(crankA) * .045 * effort - lean * .35;
    body.rotation.y = Math.sin(crankA) * .06 * effort;
    body.position.y = .95 + Math.abs(Math.cos(crankA)) * .012 * effort + stopK * .02;
    torso.scale.y = 1 + Math.sin(t * 2.2) * .012;

    // đầu: nhìn vào cua, gật nhẹ theo nhịp, thỉnh thoảng ngó quanh (đứng yên thì ngó nhiều hơn)
    headT -= dt; if (headT < 0) { headTarget = (Math.random() - .5) * (stopK > .5 ? 1.4 : .6); headT = 1.5 + Math.random() * 3; }
    headYaw = damp(headYaw, headTarget + steerA * 1.2, 2.2, dt);
    head.rotation.set(Math.sin(crankA * 2) * .025 * effort - body.rotation.x * .6, headYaw, -body.rotation.z * .7 - lean * .4);

    // đuôi tóc: lò xo theo gia tốc và nhịp đạp
    const gx = -.3 - clamp(v / 7, 0, 1) * .7 + clamp(accel, -2, 2) * .12;
    tailVX += ((gx - tailX) * 60 - tailVX * 8) * dt; tailX += tailVX * dt;
    tailVZ += ((Math.sin(crankA) * .2 * effort - head.rotation.y * .3 - tailZ) * 50 - tailVZ * 6) * dt; tailZ += tailVZ * dt;
    tail.rotation.set(tailX, 0, tailZ);

    // quai nón: dải lụa từ dưới vành nón buông ra sau, gió càng mạnh càng bay ngang
    if (ribbon.visible) {
      const k = .15 + clamp(v / 6, 0, 1) * .85, seg = .062;
      let x = .09, y = -.02, z = -.12;
      for (let i = 0; i <= NR; i++) {
        const w = .032 * (1 - i / NR * .4), sw = Math.sin(t * 7 - i * .9) * .18 * k + Math.sin(t * 2.3 + i) * .05;
        ribP.set([x - w * .3, y - w, z, x + w * .3, y + w, z], i * 6);   // dải lụa dựng đứng để nhìn ngang vẫn thấy
        const dx = sw * .5 + .15, dy = -.9 + k * .6 + Math.sin(t * 9 - i * 1.2) * .12 * k, dz = -.55 - k * .9;
        const l = Math.hypot(dx, dy, dz); x += dx / l * seg; y += dy / l * seg; z += dz / l * seg;
      }
      ribG.attributes.position.needsUpdate = true; ribG.computeVertexNormals();
    }
    for (let i = 0; i < blooms.length; i++) blooms[i].position.y = .13 + (i % 3) * .025 + Math.sin(t * 6 + i) * .004 * (v + 1);

    // tay: vai theo thân, bàn tay bám tay nắm ghi đông (đã bẻ lái)
    body.updateMatrix(); steer.updateMatrix();
    for (const a of arm) {
      S.set(a.s * .19, .47, .2).applyMatrix4(body.matrix);
      H.set(a.s * .25, .37, -.1).applyMatrix4(steer.matrix);
      pole.set(a.s * .9, -.5, -.4);
      ik(S, H, A1, A2, pole, E);
      a.sh.position.copy(S); a.el.position.copy(E); a.hand.position.copy(H); a.hand.quaternion.copy(steer.quaternion);
      place(a.up, S, E, 1, 1); place(a.lo, E, H, 1, 1);
    }
    // chân: hông theo thân; chân phải luôn trên bàn đạp, chân trái hạ xuống đất khi dừng
    for (const g of leg) {
      H.set(g.s * .1, 0, 0).applyMatrix4(body.matrix);
      const a = crankA + (g.s > 0 ? 0 : PI);
      P.set(bb.x + g.s * .14, bb.y + Math.cos(a) * .16 + .035, bb.z + Math.sin(a) * .16);
      if (g.s > 0 && stopK > .01) {
        // điểm chạm đất trong hệ toạ độ xe đang nghiêng
        ground.set(.36, 0, -.02); const c = Math.cos(lean), sn = Math.sin(lean);
        ground.y = (.035 - ground.x * sn) / c;
        P.lerp(ground, stopK);
      }
      pole.set(g.s * .2, .1, 1);
      ik(H, P, L1, L2, pole, K);
      g.hip.position.copy(H); g.kn.position.copy(K);
      place(g.th, H, K, 1, 1); place(g.sn, K, P, 1, 1);
      g.shoe.position.set(P.x, P.y - .01, P.z + .04); g.shoe.scale.set(.055, .045, .11);
    }
  }
  update(0, 0, false, 0, false);
  /* nhìn bằng mắt: giấu đầu (vẫn đổ bóng), thân chỉ để đổ bóng để khỏi che tầm nhìn xuống ghi đông */
  let fp = false;
  function setFirstPerson(on) {
    fp = on;
    const hide = o => o.traverse(m => { if (m.isMesh) { m.layers.set(on ? 1 : 0); } });
    hide(head); hide(neck); torso.layers.set(on ? 1 : 0);
    for (const a of arm) for (const m of [a.up, a.sh, a.el, a.lo]) m.layers.set(on ? 1 : 0);   // vai và cánh tay trên sát mắt quá, chỉ để cẳng tay và bàn tay
  }
  return { root, update, setLook, bike, eye, setFirstPerson };
}

/* đặt khối dài (trụ) nối hai điểm a → b, bề ngang sx, sz */
function place(o, a, b, sx, sz) {
  _d.subVectors(b, a); const len = _d.length() || 1e-4;
  o.position.addVectors(a, b).multiplyScalar(.5);
  o.quaternion.copy(_q.setFromUnitVectors(UP, _d.divideScalar(len)));
  o.scale.set(sx, len, sz);
}

/* Nhân vật 3D có da thịt (mô hình CC0 của Quaternius) thay cho hình nhân ghép khối.
   Động cơ vẫn tính vị trí các khớp như cũ; ở đây chỉ xoay xương mô hình theo các khớp đó.
   Quần áo thể thao được tô thẳng lên thân trong shader theo vị trí trên cơ thể. */
(function () {
  'use strict';
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const Q = () => new THREE.Quaternion();
  const BASE = 'models/';
  const MODELS = { m: ['male', 'hair_simpleparted'], f: ['female', 'hair_buns'] };
  const src = {};

  const loader = new THREE.GLTFLoader();
  const load = u => new Promise((ok, no) => loader.load(BASE + u + '.gltf', ok, null, no));

  /* ---------- quần áo: tô theo vị trí trên thân ở tư thế gốc (chữ T) ---------- */
  const VERT_HEAD = 'attribute float hl;\nvarying float vHl;\nvarying vec3 vBind;\n';
  const FRAG_HEAD = 'uniform vec3 uShirt, uShorts, uHl, uHlE;\nuniform vec4 uY, uX;\nvarying float vHl;\nvarying vec3 vBind;\n';
  // uY: mắt cá, đầu gối, eo, gốc cổ; uX: vai, gấu tay áo, z của gốc cổ, chỗ cắt cẳng tay (cảnh cận bàn tay)
  const FRAG_CLOTH = `
    {
      vec3 b = vBind; float ax = abs(b.x);
      if (uX.w > 0. && b.x > -uX.w) discard;
      // cổ áo tròn quanh gốc cổ, khoét sâu hơn ở phía trước
      float rz = b.z - uX.z, cr = length(vec2(b.x, rz * (rz > 0. ? .8 : 1.2)));
      float collar = smoothstep(.0, .004, cr - .068) + step(b.y, uY.w - .045 - .02 * smoothstep(.0, .08, rz));
      float wy = uY.z + .05;                                                     // cạp quần cao, che kín hông
      float shirt = step(wy, b.y) * step(b.y, uY.w + .1) * step(ax, uX.y) * clamp(collar, 0., 1.);
      float shorts = step(uY.y + .09, b.y) * step(b.y, wy) * step(ax, .3);
      float sock = step(b.y, uY.x + .075);
      vec3 c = diffuseColor.rgb;
      c = mix(c, vec3(.93), sock);
      c = mix(c, uShirt, shirt);
      c = mix(c, uShorts, shorts);
      // viền đậm ở gấu áo, gấu quần, cổ áo cho dễ nhận ra
      float edge = shorts * (1. - smoothstep(.0, .025, wy - b.y)) + shirt * (1. - smoothstep(.0, .012, cr - .068)) * step(uY.w - .045, b.y)
                 + shirt * (1. - smoothstep(.0, .012, uX.y - ax)) + shorts * (1. - smoothstep(.0, .012, b.y - uY.y - .09));
      c *= 1. - .22 * clamp(edge, 0., 1.);
      diffuseColor.rgb = mix(c, uHl, vHl * .85);
    }`;

  function clothMat(m0, info, col) {
    const m = m0.clone();
    if (m.map) m.map.encoding = THREE.LinearEncoding;
    m.roughness = .78; m.metalness = 0;
    const U = {
      uShirt: { value: new THREE.Color(col.shirt || 0xe0573a) }, uShorts: { value: new THREE.Color(col.shorts || 0x27344d) },
      uHl: { value: new THREE.Color(0xffc23d) }, uHlE: { value: new THREE.Color(0x7a4b00) },
      uY: { value: info.y }, uX: { value: info.x.clone() }
    };
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = VERT_HEAD + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvBind = position; vHl = hl;');
      sh.fragmentShader = FRAG_HEAD + sh.fragmentShader
        .replace('#include <map_fragment>', '#include <map_fragment>\n' + FRAG_CLOTH)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += uHlE * vHl;');
    };
    m.customProgramCacheKey = () => 'bd-cloth';
    m.userData.U = U;
    return m;
  }

  /* ---------- bộ phận để tô sáng (cùng tên với hình nhân cũ) ---------- */
  const FING = ['index', 'middle', 'ring', 'pinky', 'thumb'];
  const SEG = {
    upR: ['upperarm_r'], foR: ['lowerarm_r'], upL: ['upperarm_l'], foL: ['lowerarm_l'],
    haR: ['hand_r'].concat(...FING.map(f => [1, 2, 3].map(i => f + '_0' + i + '_r'))),
    haL: ['hand_l'].concat(...FING.map(f => [1, 2, 3].map(i => f + '_0' + i + '_l'))),
    thR: ['thigh_r'], thL: ['thigh_l'], shinR: ['calf_r'], shinL: ['calf_l'],
    ftR: ['foot_r', 'ball_r'], ftL: ['foot_l', 'ball_l'],
    hips: ['pelvis'], torso: ['spine_01', 'spine_02', 'spine_03', 'clavicle_l', 'clavicle_r'],
    // cảnh cận bàn tay cầm vợt
    thumb: ['thumb_01_r', 'thumb_02_r', 'thumb_03_r'], index: ['index_01_r', 'index_02_r', 'index_03_r'],
    vshape: ['thumb_01_r', 'thumb_02_r', 'index_01_r'], palm: ['hand_r'],
    fingers: [].concat(...['middle', 'ring', 'pinky'].map(f => [1, 2, 3].map(i => f + '_0' + i + '_r')))
  };
  const TONES = { hi: [0xffc23d, 0x7a4b00], bad: [0xff5a52, 0x6a0a06], good: [0x3fcf8e, 0x0b4a2c] };

  /* giày: phần trên trắng, đế xám; trục z hướng mũi giày, gốc ở mặt sàn dưới gót */
  const SHOE = (() => {
    const up = new THREE.SphereGeometry(1, 20, 12); up.scale(.05, .042, .15); up.translate(0, .045, .072);
    const sole = new THREE.CylinderGeometry(1, 1, 1, 24); sole.scale(.053, .02, .155); sole.translate(0, .01, .072);
    return { up, sole, mu: new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: .6 }), ms: new THREE.MeshStandardMaterial({ color: 0x9aa0a8, roughness: .8 }) };
  })();

  /* ---------- toán: hướng trong khung thân người ---------- */
  // vị trí/hướng của một nút trong khung của nhóm người chơi (pl.g), tính tay để không phụ thuộc ma trận thế giới
  function frame(node, stop) {
    if (node === stop) return { q: Q(), p: V(0, 0, 0) };
    const f = frame(node.parent, stop);
    return { q: f.q.clone().multiply(node.quaternion), p: node.position.clone().applyQuaternion(f.q).add(f.p) };
  }
  function setWorldQ(bone, q, stop) { bone.quaternion.copy(frame(bone.parent, stop).q.invert().multiply(q)); }
  const basisQ = (x, y, z) => Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  const perp = (v, a) => v.clone().sub(a.clone().multiplyScalar(v.dot(a)));

  function instance(kind, col) {
    const S = src[kind];
    const root = THREE.SkeletonUtils.clone(S.body.scene);
    const hair = THREE.SkeletonUtils.clone(S.hair.scene);
    const bones = {};
    root.traverse(o => { if (o.isBone) bones[o.name] = o; });
    let body = null; const meshes = [];
    root.traverse(o => {
      if (!o.isMesh) return;
      o.castShadow = true; o.frustumCulled = false; meshes.push(o);
      if (o.material.map) o.material.map.encoding = THREE.LinearEncoding;
      if (/Hair/.test(o.material.name)) { o.material = o.material.clone(); o.material.color.set(S.hairCol); }
      if (/Superhero/i.test(o.name)) body = o;
    });
    // tóc: gắn vào bộ xương của thân
    hair.traverse(o => {
      if (!o.isSkinnedMesh) return;
      const sk = new THREE.Skeleton(o.skeleton.bones.map(b => bones[b.name]), o.skeleton.boneInverses);
      const m = o.clone(); m.bind(sk, o.bindMatrix); m.castShadow = true; m.frustumCulled = false;
      m.material = m.material.clone(); m.material.color.set(S.hairCol);
      if (m.material.map) m.material.map.encoding = THREE.LinearEncoding;
      body.parent.add(m); meshes.push(m);
    });
    body.material = clothMat(body.material, S.info, col);
    // giày: khối bầu dục gắn vào xương bàn chân, che ngón chân trần của mô hình gốc
    for (const sd of ['r', 'l']) {
      const f = bones['foot_' + sd], c = S.info.shoe[sd];
      const g = new THREE.Group(); g.quaternion.copy(c.q); g.position.copy(c.p); f.add(g);
      const up = new THREE.Mesh(SHOE.up, SHOE.mu), sole = new THREE.Mesh(SHOE.sole, SHOE.ms);
      up.castShadow = sole.castShadow = true; g.add(up, sole);
    }
    // trọng số xương → độ sáng khi tô bộ phận
    const geo = body.geometry = body.geometry.clone(), n = geo.attributes.position.count;   // mỗi người một bản: tô sáng riêng
    geo.setAttribute('hl', new THREE.BufferAttribute(new Float32Array(n), 1));
    const names = body.skeleton.bones.map(b => b.name);

    const wrap = new THREE.Group(); wrap.rotation.y = Math.PI; wrap.add(root);   // mô hình nhìn về +z, động cơ nhìn về -z
    const rest = {};
    for (const k in bones) rest[k] = { q: bones[k].quaternion.clone(), p: bones[k].position.clone() };
    const restW = k => S.restW[k];

    function hl(on, tone) {
      const set = new Set(); (on || []).forEach(p => (SEG[p] || []).forEach(b => set.add(names.indexOf(b))));
      const a = geo.attributes.hl, ji = geo.attributes.skinIndex, jw = geo.attributes.skinWeight;
      for (let i = 0; i < n; i++) {
        let w = 0;
        for (let c = 0; c < 4; c++) if (set.has(ji.array[i * 4 + c])) w += jw.array[i * 4 + c];
        a.array[i] = w;
      }
      a.needsUpdate = true;
      const [c, e] = TONES[tone || 'hi'], U = body.material.userData.U;
      U.uHl.value.set(c); U.uHlE.value.set(e);
    }

    /* tay/chân hai đốt: xương trên nhìn về khớp giữa, trục +z của nó là phía gập */
    function limb(a, b, S0, T, hint, lenA, lenB, stop) {
      const [M, W] = BD._t.ik(S0, T, lenA, lenB, hint);
      const y1 = M.clone().sub(S0).normalize();
      let z1 = perp(W.clone().sub(M), y1);
      if (z1.lengthSq() < 1e-6) z1 = perp(hint, y1).negate();
      z1.normalize();
      const x1 = y1.clone().cross(z1);
      setWorldQ(bones[a], basisQ(x1, y1, z1), stop);
      const y2 = W.clone().sub(M).normalize(), z2 = x1.clone().cross(y2);
      setWorldQ(bones[b], basisQ(x1, y2, z2), stop);
      return W;
    }

    function pose(s) {
      const stop = wrap.parent;
      for (const k in rest) { bones[k].quaternion.copy(rest[k].q); bones[k].position.copy(rest[k].p); }
      // thân: hông xoay một phần, ngực xoay đủ theo động cơ
      const R = basisQ(s.right, s.up, s.right.clone().cross(s.up));
      const yawOnly = (() => { const f = perp(s.right, V(0, 1, 0)).normalize(); return basisQ(f, V(0, 1, 0), f.clone().cross(V(0, 1, 0))); })();
      const part = (k, w) => setWorldQ(bones[k], Q().slerp(R, w).multiply(restW(k)), stop);
      part('pelvis', .35);
      // đặt hông sao cho giữa hai khớp đùi trùng với hông của động cơ
      const pf = frame(bones.pelvis, stop), tr = frame(bones.thigh_r, stop), tl = frame(bones.thigh_l, stop);
      const mid = tr.p.clone().add(tl.p).multiplyScalar(.5), want = s.P.clone().add(V(0, -.05, 0));
      const pw = pf.p.clone().add(want.sub(mid));
      const par = frame(bones.pelvis.parent, stop);
      bones.pelvis.position.copy(pw.sub(par.p).applyQuaternion(par.q.clone().invert()));
      part('spine_01', .6); part('spine_02', .85); part('spine_03', 1);
      setWorldQ(bones.neck_01, Q().copy(R).slerp(yawOnly, .3).multiply(restW('neck_01')), stop);
      setWorldQ(bones.Head, Q().copy(R).slerp(yawOnly, .55).multiply(restW('Head')), stop);

      // chân: mắt cá đặt đúng chỗ bàn chân của động cơ, bàn chân phẳng
      const I = S.info;
      for (const [sd, f, kn] of [['r', s.ftR, s.knR], ['l', s.ftL, s.knL]]) {
        const hip = frame(bones['thigh_' + sd], stop).p;
        const ank = V(f.x, f.y - BD._t.B.ankle + I.ankle, f.z);
        const hint = kn.clone().sub(hip.clone().add(ank).multiplyScalar(.5));
        limb('thigh_' + sd, 'calf_' + sd, hip, ank, hint, I.len['calf_' + sd], I.len['foot_' + sd], stop);
        setWorldQ(bones['foot_' + sd], yawOnly.clone().slerp(Q(), .5).multiply(restW('foot_' + sd)), stop);
      }

      // tay phải: lòng bàn tay ôm cán vợt, vợt giữ nguyên chỗ động cơ đặt
      const d = s.rk.d.clone();
      const shR = frame(bones.upperarm_r, stop).p;
      let fore = s.wrR.clone().sub(s.elR).normalize(), T = s.wrR.clone();
      for (let it = 0; it < 2; it++) {
        const hy = perp(fore, d).normalize(), hx = hy.clone().cross(d);
        T = s.rk.o.clone().add(d.clone().multiplyScalar(.035)).sub(hy.clone().multiplyScalar(I.palm)).add(hx.clone().multiplyScalar(.028));
        const hint = s.elR.clone().sub(s.shR.clone().add(s.wrR).multiplyScalar(.5));
        const W = limb('upperarm_r', 'lowerarm_r', shR, T, hint, I.len.lowerarm_r, I.len.hand_r, stop);
        fore = T.clone().sub(frame(bones.lowerarm_r, stop).p).normalize();
        const y = perp(fore, d).normalize();
        setWorldQ(bones.hand_r, basisQ(y.clone().cross(d), y, d), stop);
        T = W;
      }
      for (const f of FING) for (let i = 1; i <= 3; i++) {
        const b = bones[f + '_0' + i + '_r'];
        if (b) b.quaternion.multiply(Q().setFromAxisAngle(V(1, 0, 0), f === 'thumb' ? .35 : i === 1 ? 1.15 : 1.25));
      }
      // tay trái
      const shL = frame(bones.upperarm_l, stop).p;
      const hintL = s.elL.clone().sub(s.shL.clone().add(s.wrL).multiplyScalar(.5));
      limb('upperarm_l', 'lowerarm_l', shL, s.wrL, hintL, I.len.lowerarm_l, I.len.hand_l, stop);
      for (const f of FING) for (let i = 1; i <= 3; i++) {
        const b = bones[f + '_0' + i + '_l'];
        if (b) b.quaternion.multiply(Q().setFromAxisAngle(V(1, 0, 0), f === 'thumb' ? .15 : .45));
      }
    }
    return { g: wrap, pose, hl, meshes, bones, body, rest, S };
  }

  /* gắn vào một người chơi của động cơ: khi mô hình tải xong thì ẩn hình nhân khối, chỉ giữ cây vợt.
     Trước đó (hoặc nếu tải lỗi) hình nhân cũ vẫn hiện bình thường. */
  let ready = false;
  const pending = [];
  function deferred(build) {
    const st = { on: false, hl: null, inst: null };
    const go = () => { st.inst = build(); if (st.hl) st.inst.hl(...st.hl); };
    if (ready) go(); else pending.push(go);
    return st;
  }
  window.BD_SKIN = function (pl, col) {
    col = col || {};
    let fem = false;
    const hide = () => { for (const [k, m] of Object.entries(pl.parts)) if (k !== 'rk') m.visible = false; };
    const st = deferred(() => {
      const inst = { m: instance('m', col), f: instance('f', col) };
      pl.g.add(inst.m.g, inst.f.g); hide();
      const set = on => { inst.m.g.visible = !on; inst.f.g.visible = on; };
      set(fem);
      return { female: set, pose: s => { hide(); (fem ? inst.f : inst.m).pose(s); }, hl: (on, tone) => (fem ? inst.f : inst.m).hl(on, tone) };
    });
    return {
      female(on) { fem = !!on; if (st.inst) st.inst.female(fem); },
      pose(s) { if (st.inst) st.inst.pose(s); },
      hl(on, tone) { st.hl = [on, tone]; if (st.inst) st.inst.hl(on, tone); }
    };
  };

  /* cảnh cận bàn tay cầm vợt: dùng bàn tay của mô hình, các đốt ngón đi theo vị trí khớp động cơ tính sẵn.
     Khung bàn tay của động cơ: ngón tay hướng +y, lòng bàn tay hướng +z (về phía cán), ngón trỏ ở phía +x. */
  window.BD_SKIN_GRIP = function (rig) {
    const KEEP = ['hdl', 'stripe'];
    const st = deferred(() => {
      const it = instance('m', {}), { bones, body, rest } = it;
      it.meshes.forEach(m => { if (m !== body) m.visible = false; });
      bones.foot_r.children.concat(bones.foot_l.children).forEach(c => { if (!c.isBone) c.visible = false; });
      body.material.userData.U.uX.value.w = it.S.info.cut;
      body.castShadow = false;
      it.g.rotation.set(0, 0, 0); rig.hand.add(it.g);
      for (const [k, m] of Object.entries(rig.parts)) if (!KEEP.includes(k)) m.visible = false;
      const Qt = basisQ(V(0, 0, -1), V(0, 1, 0), V(1, 0, 0)), O = V(0, -.068, -.002);
      const stop = rig.hand;
      return {
        hl: it.hl,
        pose(J) {
          for (const k in rest) { bones[k].quaternion.copy(rest[k].q); bones[k].position.copy(rest[k].p); }
          it.g.position.set(0, 0, 0); it.g.quaternion.identity();
          // cả cánh tay duỗi thẳng theo hướng bàn tay, rồi dời mô hình cho cổ tay về đúng chỗ
          for (const k of ['upperarm_r', 'lowerarm_r', 'hand_r']) setWorldQ(bones[k], Qt, stop);
          it.g.position.copy(O.clone().sub(frame(bones.hand_r, stop).p));
          for (const n of FING) for (let i = 0; i < 3; i++) {
            const b = bones[n + '_0' + (i + 1) + '_r'], a = J[n][i], c = J[n][i + 1];
            const d = V(c[0] - a[0], c[1] - a[1], c[2] - a[2]).normalize(), cq = frame(b, stop).q;
            setWorldQ(b, Q().setFromUnitVectors(V(0, 1, 0).applyQuaternion(cq), d).multiply(cq), stop);
          }
        }
      };
    });
    return {
      pose(J) { if (st.inst) st.inst.pose(J); },
      hl(on, tone) { st.hl = [on, tone]; if (st.inst) st.inst.hl(on, tone); }
    };
  };

  /* nạp mô hình, đo chiều dài xương ở tư thế gốc */
  function measure(gl) {
    const scene = gl.scene, bones = {};
    scene.traverse(o => { if (o.isBone) bones[o.name] = o; });
    const wrap = new THREE.Group(); wrap.rotation.y = Math.PI; wrap.add(scene); wrap.updateMatrixWorld(true);
    const restW = {}, wp = {};
    for (const k in bones) { restW[k] = frame(bones[k], wrap.parent).q; wp[k] = frame(bones[k], wrap.parent).p; }
    wrap.remove(scene); scene.updateMatrixWorld(true);
    const shoe = {};
    for (const sd of ['r', 'l']) {
      const f = bones['foot_' + sd], fp = new THREE.Vector3().setFromMatrixPosition(f.matrixWorld);
      const M = new THREE.Matrix4().compose(V(fp.x, 0, fp.z), Q(), V(1, 1, 1));
      const L = new THREE.Matrix4().copy(f.matrixWorld).invert().multiply(M), p = V(0, 0, 0), q = Q(), sc = V(0, 0, 0);
      L.decompose(p, q, sc); shoe[sd] = { p, q };
    }
    const len = {}; for (const k in bones) len[k] = bones[k].position.length();
    const y = new THREE.Vector4(wp.foot_r.y, wp.calf_r.y, wp.pelvis.y + .06, wp.neck_01.y);
    const x = new THREE.Vector4(Math.abs(wp.upperarm_r.x), Math.abs(wp.upperarm_r.x) + .1, -wp.neck_01.z, 0);   // z lật vì khung có xoay 180°
    const cut = Math.abs(wp.lowerarm_r.x) + .01;                                    // cảnh cận: chỉ giữ cẳng tay và bàn tay
    return { restW, len, ankle: wp.foot_r.y, palm: .085, y, x, shoe, cut };
  }
  window.BD_SKIN_READY = Promise.all(Object.entries(MODELS).map(([k, [b, h]]) =>
    Promise.all([load(b), load(h)]).then(([body, hair]) => { src[k] = { body, hair, info: null, hairCol: k === 'f' ? 0x2b1a12 : 0x2a1d17 }; src[k].info = measure(body); src[k].restW = src[k].info.restW; })))
    .then(() => { ready = true; pending.splice(0).forEach(f => f()); })
    .catch(e => { console.warn('Không tải được nhân vật 3D, dùng hình nhân đơn giản', e); });
})();

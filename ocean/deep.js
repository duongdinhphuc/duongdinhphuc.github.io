/* Các tầng sâu của chuyến lặn: vách 40 m, rồi cột nước x = 200 từ 200 m tới đáy rãnh Mariana.
   Mỗi tầng là một nhóm riêng, chỉ hiện khi camera ở gần (đỡ nặng máy). Mọi sinh vật dựng bằng code.
   ctx: { THREE, scene, std, U, UNI, R, mobile, noise3, fbm, floorY } lấy từ scene.js. */
export function buildDeep(ctx) {
  const { THREE, scene, std, U, UNI, R, mobile, noise3, fbm, floorY } = ctx;
  const Q = mobile ? .5 : 1;
  const zones = [];
  const zone = (depth, x = 200, z = 0) => {
    const g = new THREE.Group(); g.position.set(x, -depth, z); g.visible = false; g.userData.zone = true; scene.add(g);
    const zn = { depth, g, ups: [] }; zones.push(zn); return zn;
  };
  const rr = (a, b) => a + R() * (b - a);

  /* ---------- hình khối dùng chung ---------- */
  // ống dọc trục z (đầu ở +z). prof(u) trả [cao, rộng, lệch y, mũ siêu elip]; u = 0 ở đuôi, 1 ở mũi
  function tube(L, prof, NZ = 40, NA = 24) {
    const P = [], I = [];
    for (let i = 0; i <= NZ; i++) {
      const u = i / NZ, z = (u - .5) * L, [h, w, cy = 0, n = 2] = prof(u);
      for (let j = 0; j < NA; j++) {
        const a = j / NA * Math.PI * 2, s = Math.sin(a), c = Math.cos(a);
        P.push(Math.sign(s) * Math.pow(Math.abs(s), 2 / n) * w / 2, cy + Math.sign(c) * Math.pow(Math.abs(c), 2 / n) * h / 2, z);
      }
    }
    for (let i = 0; i < NZ; i++) for (let j = 0; j < NA; j++) {
      const a = i * NA + j, b = i * NA + (j + 1) % NA, c = a + NA, d = b + NA;
      I.push(a, c, b, b, c, d);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
    return g;
  }
  // tấm phẳng từ đường viền; plane 'yz' (vây đứng) hoặc 'xz' (vây nằm)
  function flat(pts, plane = 'yz', off = [0, 0, 0]) {
    const g = new THREE.ShapeGeometry(new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, b))), 6), p = g.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const a = p.getX(k), b = p.getY(k);
      if (plane === 'yz') p.setXYZ(k, off[0], b + off[1], a + off[2]); else p.setXYZ(k, a + off[0], off[1], b + off[2]);
    }
    g.computeVertexNormals(); return g;
  }
  // gộp nhiều hình (kèm thuộc tính aPart để tô màu riêng từng phần)
  function join(list) {
    const parts = list.map(([g, part]) => { const n = g.index ? g.toNonIndexed() : g; if (!n.attributes.normal) n.computeVertexNormals(); return [n, part]; });
    let n = 0; for (const [g] of parts) n += g.attributes.position.count;
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3), A = new Float32Array(n); let o = 0;
    for (const [g, part] of parts) { P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3); A.fill(part, o, o + g.attributes.position.count); o += g.attributes.position.count; }
    const m = new THREE.BufferGeometry();
    m.setAttribute('position', new THREE.BufferAttribute(P, 3)); m.setAttribute('normal', new THREE.BufferAttribute(N, 3)); m.setAttribute('aPart', new THREE.BufferAttribute(A, 1));
    return m;
  }
  function inst(geo, mat, items, parent) {
    const m = new THREE.InstancedMesh(geo, mat, items.length), o = new THREE.Object3D();
    items.forEach((it, i) => {
      o.position.set(...it.p); o.rotation.set(...(it.r || [0, 0, 0])); const s = it.s ?? 1;
      Array.isArray(s) ? o.scale.set(...s) : o.scale.setScalar(s); o.updateMatrix(); m.setMatrixAt(i, o.matrix);
      if (it.c) m.setColorAt(i, new THREE.Color(...it.c));
    });
    parent.add(m); return m;
  }
  const LOC = { v: 'attribute float aPart;\nvarying vec3 vLoc; varying float vPart;', vb: 'vLoc = position; vPart = aPart;', f: 'varying vec3 vLoc; varying float vPart;' };
  const NOISE = `
    float hs(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7)))*43758.5453); }
    float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f);
      return mix(mix(mix(hs(i), hs(i + vec3(1,0,0)), f.x), mix(hs(i + vec3(0,1,0)), hs(i + vec3(1,1,0)), f.x), f.y),
                 mix(mix(hs(i + vec3(0,0,1)), hs(i + vec3(1,0,1)), f.x), mix(hs(i + vec3(0,1,1)), hs(i + vec3(1,1,1)), f.x), f.y), f.z); }
    float fb(vec3 p){ return .5*vn(p) + .25*vn(p*2.03) + .125*vn(p*4.1) + .0625*vn(p*8.3); }
    vec2 cel(vec2 p){ vec2 i = floor(p), f = fract(p); float d1 = 8., d2 = 8.;
      for (int y=-1; y<=1; y++) for (int x=-1; x<=1; x++) { vec2 g = vec2(x,y); vec2 o = fract(sin(vec2(dot(i+g, vec2(127.1,311.7)), dot(i+g, vec2(269.5,183.3))))*43758.5453);
        float d = length(g + o - f); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
      return vec2(d1, d2 - d1); }`;
  // nền đáy biển: đĩa gồ ghề quanh tâm tầng. col(x, z, n) trả màu [r, g, b]
  function seabed(parent, y0, rad, rough, col, key, extra = {}) {
    const N = mobile ? 90 : 140, g = new THREE.PlaneGeometry(rad * 2, rad * 2, N, N); g.rotateX(-Math.PI / 2);
    const p = g.attributes.position, c = new Float32Array(p.count * 3);
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k), z = p.getZ(k), n = fbm(x * .07 + y0, z * .07), d = Math.hypot(x, z);
      p.setY(k, y0 + (n - .5) * rough + (extra.h ? extra.h(x, z) : 0) - Math.max(0, d - rad * .7) * .3);
      const cc = col(x, z, n); c[k * 3] = cc[0]; c[k * 3 + 1] = cc[1]; c[k * 3 + 2] = cc[2];
    }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, std({ vertexColors: true, roughness: 1 }, { key, f: NOISE + (extra.f || ''), fc: extra.fc || '', fn: extra.fn || '' }));
    parent.add(m); return m;
  }
  const heightAt = (mesh, x, z) => {   // độ cao đáy gần đúng (đọc lại hàm đã dựng)
    const p = mesh.geometry.attributes.position, N = Math.sqrt(p.count) - 1, rad = -p.getX(0);
    const i = Math.round((z + rad) / (2 * rad) * N), j = Math.round((x + rad) / (2 * rad) * N);
    return p.getY(Math.max(0, Math.min(N, i)) * (N + 1) + Math.max(0, Math.min(N, j)));
  };

  /* ---------- đốm sáng sinh học trôi quanh người xem (mọi tầng tối) ---------- */
  const GL = { uGlow: { value: 0 }, uProj: ctx.U2.uProj };
  {
    const n = mobile ? 260 : 520, pos = new Float32Array(n * 3), a = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { pos[i * 3] = rr(-14, 14); pos[i * 3 + 1] = rr(-14, 14); pos[i * 3 + 2] = rr(-14, 14); a[i * 2] = R(); a[i * 2 + 1] = R(); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aR', new THREE.BufferAttribute(a, 2));
    const pts = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: Object.assign(GL, U), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: UNI + `uniform float uProj, uGlow; attribute vec2 aR; varying float vB; varying vec3 vC;
        void main(){
          vec3 p = position + vec3(sin(uTime*.2 + aR.x*30.), sin(uTime*.15 + aR.y*20.), cos(uTime*.17 + aR.x*12.))*.6;
          vec3 w = uCam + mod(p - uCam + 14., 28.) - 14.;
          vec4 mv = viewMatrix*vec4(w, 1.); gl_Position = projectionMatrix*mv;
          float ph = fract(uTime*(.05 + aR.y*.12) + aR.x*7.);
          vB = pow(max(0., 1. - abs(ph - .5)*14.), 2.)*uGlow;               // loé lên rồi tắt
          vC = mix(vec3(.15,.75,1.), vec3(.3,1.,.6), aR.y);
          gl_PointSize = clamp(uProj*.05/max(-mv.z, .3), 1.5, 12.); }`,
      fragmentShader: `varying float vB; varying vec3 vC;
        void main(){ float d = length(gl_PointCoord - .5); if (d > .5) discard;
          gl_FragColor = vec4(vC*vB*(exp(-d*9.)*2.2 + .2), 1.); }`,
    }));
    pts.frustumCulled = false; pts.userData.always = true; scene.add(pts);
  }

  /* ================= 40 m: vách đá, quạt biển, cá đuối manta ================= */
  {
    const zn = zone(0, 0, 0); zn.y = -40; const g = zn.g;
    // quạt biển và hải miên thùng trên vách
    const cv = document.createElement('canvas'); cv.width = cv.height = 256; const x = cv.getContext('2d');
    x.strokeStyle = '#fff'; x.lineCap = 'round';
    const br = (px, py, a, l, w, d) => { const qx = px + Math.cos(a) * l, qy = py - Math.sin(a) * l; x.lineWidth = w; x.beginPath(); x.moveTo(px, py); x.lineTo(qx, qy); x.stroke(); if (d > 0) { br(qx, qy, a + .32 + R() * .25, l * .8, w * .75, d - 1); br(qx, qy, a - .32 - R() * .25, l * .8, w * .75, d - 1); } };
    br(128, 256, Math.PI / 2, 50, 8, 8);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const fg = new THREE.PlaneGeometry(2.4, 2.4); fg.translate(0, 1.1, 0);
    const fans = [], sponges = [];
    for (let i = 0; i < 60 * Q + 14; i++) {
      const z = rr(-28, 9), y = rr(-56, -27);
      let xw = 46; for (let k = 0; k < 30; k++) { if (floorY(xw, z) < y) break; xw += .5; }   // điểm trên mặt vách ở độ cao y
      const big = R() < .7;
      if (Math.hypot(xw - 58, y + 40, z - 7) < 4) continue;
      (big ? fans : sponges).push({ p: [xw - .2, y, z], r: big ? [0, rr(-.4, .4), -rr(.5, 1.1)] : [0, 0, -1 + rr(-.3, .3)], s: big ? rr(.6, 1.6) : rr(.6, 1.2), c: big ? [[.75, .18, .35], [.85, .55, .15], [.55, .2, .6]][i % 3] : [.62, .38, .26] });
    }
    inst(fg, std({ map: tex, alphaTest: .45, side: THREE.DoubleSide }), fans, g);
    const sp = []; for (let k = 0; k <= 10; k++) { const v = k / 10; sp.push(new THREE.Vector2(.22 + .28 * Math.sin(v * 2.4) - .05 * v, v * .8)); }
    sp.push(new THREE.Vector2(.3, .8), new THREE.Vector2(.26, .5));   // mép miệng cuộn vào trong
    const sg = new THREE.LatheGeometry(sp, 22);
    inst(sg, std({ side: THREE.DoubleSide, roughness: .95 }, { key: 'barrel', v: 'varying vec3 vLoc;', vb: 'vLoc = position;', f: 'varying vec3 vLoc;',
      fn: 'normal = normalize(normal + vec3(sin(atan(vLoc.x, vLoc.z)*11.)*.45, 0., 0.));',
      fc: 'diffuseColor.rgb *= .75 + .25*sin(atan(vLoc.x, vLoc.z)*11.);' }), sponges, g);
    // cá đuối manta: tấm phẳng có đường viền hình cánh, vỗ cánh chậm
    const mg = new THREE.PlaneGeometry(2, 1.6, 60, 40); mg.rotateX(-Math.PI / 2);
    const mp = mg.attributes.position;
    for (let k = 0; k < mp.count; k++) {   // thân dày ở giữa
      const x = mp.getX(k), z = mp.getZ(k), b = Math.max(0, 1 - Math.pow(x / .3, 2)) * Math.max(0, 1 - Math.pow((z - .05) / .6, 2));
      mp.setY(k, b * .09);
    }
    mg.computeVertexNormals();
    const mantaM = std({ side: THREE.DoubleSide, roughness: .55 }, {
      key: 'manta', v: 'varying vec3 vLoc;',
      vb: `vLoc = position; float ax = abs(position.x);
           transformed.y += sin(uTime*1.25 - ax*1.6)*.42*pow(ax, 1.5) + sin(uTime*1.25)*.03;
           transformed.z += -.05*pow(ax, 2.)*sin(uTime*1.25 - ax*1.6 + 1.2);`,
      f: NOISE + `varying vec3 vLoc;
        // đường viền: cánh tam giác cong, hai vây đầu cuộn, đuôi ngắn
        float inside(vec2 q){
          float ax = abs(q.x), lead = .55 - ax*.62 - ax*ax*.05, trail = -.5 + ax*.42 + pow(max(0., ax - .55), 1.5)*.9;
          float wing = step(ax, 1.) * step(trail, q.y) * step(q.y, lead);
          float lobe = step(length((vec2(ax, q.y) - vec2(.2, .63))*vec2(1.6, 1.)), .12);   // vây đầu
          return max(wing, lobe);
        }`,
      fc: `{ vec2 q = vLoc.xz; if (inside(q) < .5) discard;
             if (gl_FrontFacing) {   // lưng đen, hai mảng trắng hình chữ V ở vai
               float sh = smoothstep(.05,.0, abs(q.y - .18 + abs(q.x)*.35) - .1)*smoothstep(.15,.3,abs(q.x))*smoothstep(.75,.5,abs(q.x));
               diffuseColor.rgb = mix(vec3(.04,.045,.05), vec3(.8,.82,.8), sh*.8);
             } else {                // bụng trắng, đốm đen riêng mỗi con, mép cánh sẫm
               float sp = step(.9, vn(vec3(q*9., 1.)));
               diffuseColor.rgb = mix(vec3(.9,.9,.88), vec3(.08), max(sp*.8, smoothstep(.75,1.,abs(q.x))*.6));
             } }`,
    });
    const manta = new THREE.Mesh(mg, mantaM); manta.scale.setScalar(2.1); g.add(manta);
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(.004, .025, 1.4, 6), std({ color: 0x111111 })); tail.rotation.x = Math.PI / 2; tail.position.set(0, .02, -1.2); manta.add(tail);
    zn.ups.push(t => {
      const a = t * .13, c = [64, -35.5, -7];
      manta.position.set(c[0] + Math.cos(a) * 7, c[1] + Math.sin(t * .23) * 1.2, c[2] + Math.sin(a) * 6);
      manta.lookAt(c[0] + Math.cos(a + .05) * 7, manta.position.y, c[2] + Math.sin(a + .05) * 6);
      manta.rotateZ(-.25);
    });
  }

  /* ================= 200 m: tầng chạng vạng, sứa và cá đèn lồng ================= */
  const JELLY_V = UNI + `attribute vec4 aJ; varying vec3 vN, vW; varying float vPulse, vY; varying vec4 vJ;
    void main(){
      float pulse = pow(.5 + .5*sin(uTime*(1.2 + aJ.w) + aJ.z*20.), 2.);
      vec3 p = position; p.xz *= 1. - .16*pulse*smoothstep(.0,.35,-p.y + .4); p.y *= 1. + .08*pulse;
      vec4 w = modelMatrix*instanceMatrix*vec4(p, 1.);
      vN = normalize(mat3(modelMatrix*instanceMatrix)*normal); vW = w.xyz; vPulse = pulse; vY = position.y; vJ = aJ;
      gl_Position = projectionMatrix*viewMatrix*w; }`;
  const JELLY_F = UNI + `varying vec3 vN, vW; varying float vPulse, vY; varying vec4 vJ; uniform vec3 uTint, uGlowC; uniform float uRing;
    void main(){
      vec3 V = normalize(uCam - vW); float r = length(uCam - vW), f = 1. - abs(dot(normalize(vN), V));
      vec3 dir = -V; float cd = dot(dir, uFwd);
      float lit = uTorch*mix(smoothstep(.8,.97,cd), smoothstep(.3,.82,cd), uSub)/(1. + .01*r*r);
      vec3 c = uTint*(pow(f, 2.)*1.8 + .18)*lit*exp(-(uK + uS)*r*.6) + uGlowC*pow(f, 2.5)*.06;                                      // thân trong suốt dưới đèn
      float ring = smoothstep(.06,.0, abs(vY - .08))*uRing;                                               // vòng phát sáng ở mép chuông
      float flash = .35 + .65*pow(.5 + .5*sin(uTime*2.3 + vJ.z*40. + atan(vN.x, vN.z)*3.), 6.);
      c += uGlowC*(ring*flash*1.6 + pow(f, 3.)*.08)*exp(-(uK*.3 + uS*.6)*r);
      gl_FragColor = vec4(c, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;
  function jellies(parent, n, tint, glow, ring, area, sizes) {
    const prof = [];
    for (let i = 0; i <= 16; i++) { const a = i / 16 * Math.PI * .52; prof.push(new THREE.Vector2(Math.sin(a) * .5 * (1 + .1 * Math.sin(a * 3)), Math.cos(a) * .42)); }
    prof.push(new THREE.Vector2(.46, .02), new THREE.Vector2(.4, .06));
    const bell = new THREE.LatheGeometry(prof, 36);
    const aj = new Float32Array(n * 4), items = [];
    for (let i = 0; i < n; i++) { aj[i * 4 + 3] = R() * .6; aj[i * 4 + 2] = R(); items.push({ p: [rr(-area, area), rr(-area * .5, area * .5), rr(-area, area * .3)], s: rr(sizes[0], sizes[1]), r: [rr(-.3, .3), R() * 6, rr(-.3, .3)] }); }
    bell.setAttribute('aJ', new THREE.InstancedBufferAttribute(aj, 4));
    const mat = new THREE.ShaderMaterial({ uniforms: Object.assign({ uTint: { value: new THREE.Color(...tint) }, uGlowC: { value: new THREE.Color(...glow) }, uRing: { value: ring } }, U),
      vertexShader: JELLY_V, fragmentShader: JELLY_F, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    const m = inst(bell, mat, items, parent);
    // xúc tu: đường mảnh rủ xuống, lượn sóng
    const T = 10, S = 14, pos = new Float32Array(n * T * S * 2 * 3), seg = new Float32Array(n * T * S * 2 * 2);
    let o = 0;
    items.forEach((it, i) => {
      for (let t = 0; t < T; t++) {
        const a = t / T * 6.283;
        for (let s = 0; s < S; s++) for (const e of [s, s + 1]) {
          pos[o * 3] = it.p[0] + Math.cos(a) * .42 * it.s; pos[o * 3 + 1] = it.p[1]; pos[o * 3 + 2] = it.p[2] + Math.sin(a) * .42 * it.s;
          seg[o * 2] = e / S * it.s * rr(2.2, 4.2); seg[o * 2 + 1] = i + t * .37; o++;
        }
      }
    });
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); lg.setAttribute('aT', new THREE.BufferAttribute(seg, 2));
    const lm = new THREE.ShaderMaterial({ uniforms: Object.assign({ uTint: { value: new THREE.Color(...tint) }, uGlowC: { value: new THREE.Color(...glow) } }, U), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: UNI + `attribute vec2 aT; varying float vA; varying vec3 vW;
        void main(){ vec3 p = position; float d = aT.x;
          p.y -= d; p.x += sin(uTime*.9 + d*2.5 + aT.y)*.12*d; p.z += cos(uTime*.7 + d*2. + aT.y*1.3)*.1*d;
          vec4 w = modelMatrix*vec4(p, 1.); vW = w.xyz; vA = 1. - smoothstep(0., 4.5, d);
          gl_Position = projectionMatrix*viewMatrix*w; }`,
      fragmentShader: UNI + `uniform vec3 uTint, uGlowC; varying float vA; varying vec3 vW;
        void main(){ float r = length(uCam - vW); vec3 dir = normalize(vW - uCam); float cd = dot(dir, uFwd);
          float lit = uTorch*mix(smoothstep(.8,.97,cd), smoothstep(.3,.82,cd), uSub)/(1. + .01*r*r);
          gl_FragColor = vec4((uTint*lit*.55 + uGlowC*.05)*vA*exp(-(uK + uS)*r*.8), 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` });
    const lines = new THREE.LineSegments(lg, lm); lines.frustumCulled = false; parent.add(lines);
    return m;
  }
  {
    const zn = zone(200); const g = zn.g;
    jellies(g, mobile ? 9 : 14, [.75, .85, 1.], [.25, .65, 1.], 1, 6, [.3, .75]);
    // cá đèn lồng: thân nhỏ sẫm bạc, hàng đốm phát sáng xanh dọc bụng
    const lg = join([[tube(1, u => [.24 * Math.pow(Math.sin(Math.PI * Math.pow(u, 1.2)), .7) + .03 * Math.pow(1 - u, 3), .1 * Math.pow(Math.sin(Math.PI * u), .8) + .01], 24, 12), 0],
      [flat([[-.47, .02], [-.66, .14], [-.6, 0], [-.66, -.14], [-.47, -.02]]), 1]]);
    const n = Math.round(90 * Q), ph = new Float32Array(n); for (let i = 0; i < n; i++) ph[i] = R();
    lg.setAttribute('aPh', new THREE.InstancedBufferAttribute(ph, 1));
    const lm = std({ roughness: .35, metalness: .6, side: THREE.DoubleSide }, {
      key: 'lantern', v: LOC.v + '\nattribute float aPh;', vb: LOC.vb + `transformed.x += sin(uTime*8. + aPh*6.28 - position.z*6.)*.06*smoothstep(.3,-.6,position.z);`, f: LOC.f,
      fc: `diffuseColor.rgb = mix(vec3(.55,.6,.68), vec3(.12,.14,.2), smoothstep(-.02,.08,vLoc.y)); if (vPart > .5) diffuseColor.rgb = vec3(.3);
           if (length(vec2(vLoc.z - .33, vLoc.y - .03)) < .045) diffuseColor.rgb = vec3(.02);`,
      fe: `{ float row = step(abs(vLoc.y + .07 + .02*vLoc.z), .016)*step(.5, fract(vLoc.z*14.))*step(-.4, vLoc.z)*step(vLoc.z, .3);
             totalEmissiveRadiance += vec3(.25,.65,1.)*row*6.*step(vPart, .5); }`,
    });
    const fm = new THREE.InstancedMesh(lg, lm, n); fm.frustumCulled = false; g.add(fm);
    const off = []; for (let i = 0; i < n; i++) off.push([R() * 6.28, rr(.8, 2.6), rr(-1, 1), rr(.8, 1.2)]);
    const o = new THREE.Object3D(), p = new THREE.Vector3();
    zn.ups.push(t => {
      off.forEach(([a0, r, h, sp], i) => {
        const a = a0 + t * .3 * sp, cx = -.5 + Math.sin(t * .05) * 1.2;
        p.set(cx + Math.cos(a) * r, h + Math.sin(t * .4 + a0) * .3, 3.5 + Math.sin(a) * r * .7);
        o.position.copy(p); o.lookAt(cx + Math.cos(a + .1) * r, p.y, 3.5 + Math.sin(a + .1) * r * .7); o.scale.setScalar(.12 * sp);
        o.updateMatrix(); fm.setMatrixAt(i, o.matrix);
      });
      fm.instanceMatrix.needsUpdate = true;
    });
  }

  /* ================= 1.000 m: cá cần câu và sứa lược ================= */
  {
    const zn = zone(1000); const g = zn.g;
    // cá cần câu (con cái, dài ~18 cm): thân tròn đen, miệng rộng đầy răng nhọn, cần câu phát sáng
    const angler = new THREE.Group(); g.add(angler);
    const body = tube(.2, u => {
      const head = Math.pow(Math.sin(Math.PI * Math.pow(u, .8)), .55);
      return [.15 * head + .012 * Math.pow(1 - u, 3), .12 * head + .008, -.01 * u, 2.2];
    }, 48, 32);
    const bp = body.attributes.position;
    for (let k = 0; k < bp.count; k++) {   // khoét miệng: hàm dưới chìa ra, khe miệng sẫm
      const x = bp.getX(k), y = bp.getY(k), z = bp.getZ(k);
      if (z > .04 && y < .01) bp.setY(k, y - .012 * (z - .04) / .06);
    }
    body.computeVertexNormals();
    const skinM = std({ roughness: .3 }, {
      key: 'angler', v: 'varying vec3 vLoc;', vb: 'vLoc = position;', f: NOISE + 'varying vec3 vLoc;',
      fc: `{ float n = fb(vLoc*90.); vec3 c = mix(vec3(.035,.025,.022), vec3(.11,.07,.05), n);
             float mouth = smoothstep(.006,.0, abs(vLoc.y + .004 - .02*(vLoc.z - .06)))*step(.045, vLoc.z);
             c = mix(c, vec3(.25,.03,.03), mouth);
             diffuseColor.rgb = c; }`,
      fn: `normal = normalize(normal + (fb(vLoc*160.) - .5)*.5);`,
    });
    angler.add(new THREE.Mesh(body, skinM));
    // miệng há rộng: khoang miệng sẫm, răng nhọn trong mờ xếp quanh mép, chĩa vào trong
    const mouth = new THREE.Mesh(new THREE.SphereGeometry(.05, 20, 14), std({ color: 0x1a0606, roughness: .4 }));
    mouth.scale.set(1.05, .62, .35); mouth.position.set(0, -.018, .086); angler.add(mouth);
    const teeth = [];
    for (let i = 0; i < 30; i++) {
      const a = i / 30 * Math.PI * 2, x = Math.cos(a) * .05, y = -.018 + Math.sin(a) * .031;
      const L = (Math.abs(Math.sin(a)) > .5 ? rr(.9, 1.6) : rr(.4, .8)) * (i % 3 === 0 ? 1.3 : 1);
      teeth.push({ p: [x, y, .093], r: [0, 0, Math.atan2(-Math.sin(a), -Math.cos(a)) - Math.PI / 2], s: [1, L, 1] });
    }
    inst(new THREE.ConeGeometry(.0024, .022, 5).translate(0, .011, 0), std({ color: 0xece6da, roughness: .2, transparent: true, opacity: .9 }), teeth, angler);
    // cần câu: thân cong từ trán, đầu cần phát sáng
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, .07, .05), new THREE.Vector3(0, .13, .07), new THREE.Vector3(0, .14, .13), new THREE.Vector3(0, .11, .17)]);
    angler.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 24, .0025, 6), std({ color: 0x1a120c, roughness: .6 })));
    const lure = new THREE.Mesh(new THREE.SphereGeometry(.012, 16, 12), std({ color: 0x9fe8ff, emissive: 0x7fe0ff, emissiveIntensity: 5, roughness: .2 }));
    lure.position.set(0, .105, .175); angler.add(lure);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0x5fd8ff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
      map: (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.25, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })() }));
    halo.scale.setScalar(.07); lure.add(halo);
    // mắt nhỏ, vây ngực, đuôi
    const eye = new THREE.Mesh(new THREE.SphereGeometry(.006, 10, 8), std({ color: 0x0a0a0a, roughness: .1 }));
    [-1, 1].forEach(sd => { const e = eye.clone(); e.position.set(sd * .05, .04, .06); angler.add(e); });
    const finM = std({ color: 0x241812, side: THREE.DoubleSide, roughness: .6, transparent: true, opacity: .9 });
    const tailF = new THREE.Mesh(flat([[-.09, .006], [-.14, .04], [-.15, 0], [-.14, -.04], [-.09, -.006]]), finM); angler.add(tailF);
    const pect = flat([[0, 0], [-.03, .02], [-.045, 0], [-.03, -.018]]);
    const pects = [-1, 1].map(sd => { const m = new THREE.Mesh(pect, finM); m.position.set(sd * .055, -.01, .0); m.rotation.y = sd * .7; angler.add(m); return m; });
    angler.rotation.y = -.35;
    zn.ups.push(t => {
      angler.position.set(Math.sin(t * .2) * .02, Math.sin(t * .5) * .012, 0);
      tailF.rotation.y = Math.sin(t * 3) * .35; pects.forEach((m, i) => { m.rotation.z = Math.sin(t * 4 + i) * .4; });
      lure.material.emissiveIntensity = 4 + Math.sin(t * 1.7) * 1.5 + (Math.sin(t * 9) > .97 ? 3 : 0);
    });
    // sứa lược: thân trong suốt, 8 hàng lông tán xạ cầu vồng dưới đèn
    const combs = [];
    for (let i = 0; i < 4; i++) combs.push([rr(-2.5, 2.5), rr(-.8, 1.4), rr(-4, -1), rr(.12, .22), R() * 6]);
    const N = 8 * 40, cp = new Float32Array(combs.length * N * 3), ca = new Float32Array(combs.length * N * 2);
    combs.forEach(([x, y, z, s], j) => {
      for (let r = 0; r < 8; r++) for (let k = 0; k < 40; k++) {
        const a = r / 8 * 6.283, v = k / 39, th = .25 + v * 2.6, i = j * N + r * 40 + k;
        cp[i * 3] = x + Math.sin(th) * Math.cos(a) * s * .55; cp[i * 3 + 1] = y + Math.cos(th) * s; cp[i * 3 + 2] = z + Math.sin(th) * Math.sin(a) * s * .55;
        ca[i * 2] = v; ca[i * 2 + 1] = r + j * 8;
      }
    });
    const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.BufferAttribute(cp, 3)); cg.setAttribute('aC', new THREE.BufferAttribute(ca, 2));
    const cm = new THREE.Points(cg, new THREE.ShaderMaterial({
      uniforms: Object.assign({ uProj: ctx.U2.uProj }, U), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: UNI + `uniform float uProj; attribute vec2 aC; varying vec3 vC; varying float vL;
        void main(){ vec4 w = modelMatrix*vec4(position + vec3(0., sin(uTime*.4 + aC.y)*.05, 0.), 1.); vec4 mv = viewMatrix*w; gl_Position = projectionMatrix*mv;
          float wave = .5 + .5*sin(aC.x*28. - uTime*9. + aC.y);
          vC = .55 + .45*cos(6.2831*(aC.x*1.5 - uTime*.6 + aC.y*.13 + vec3(0., .33, .67)));   // dải cầu vồng chạy dọc
          vec3 dir = normalize(w.xyz - uCam); float r = length(w.xyz - uCam), cd = dot(dir, uFwd);
          vL = wave*uTorch*mix(smoothstep(.8,.97,cd), smoothstep(.3,.82,cd), uSub)/(1. + .02*r*r)*exp(-.05*r);
          gl_PointSize = clamp(uProj*.012/max(-mv.z, .2), 1., 10.); }`,
      fragmentShader: `varying vec3 vC; varying float vL; void main(){ float d = length(gl_PointCoord - .5); if (d > .5) discard; gl_FragColor = vec4(vC*vL*(1. - d*2.)*1.6, 1.); }`,
    }));
    cm.frustumCulled = false; g.add(cm);
    jellies(g, 3, [.9, .45, .55], [.2, .45, 1.], 1, 3, [.12, .2]);   // sứa vương miện đỏ, vòng sáng xanh
  }

  /* ================= 2.000 m: cá nhà táng ================= */
  {
    const zn = zone(2000); const g = zn.g;
    const L = 13;
    const prof = u => {
      // u: 0 đuôi → 1 mũi. Đầu vuông vức chiếm 1/3 thân, lưng có gù và các mấu nhỏ
      const head = sm01((u - .6) / .12), nose = 1 - Math.pow(sm01((u - .925) / .075), 1.6) * .6;
      let h = (.32 + 2.45 * Math.pow(Math.sin(Math.PI * Math.min(1, u * .95 + .03)), .65)) * (1 - head) + 2.75 * head;
      let w = (.25 + 2.1 * Math.pow(Math.sin(Math.PI * Math.min(1, u * .95 + .03)), .7)) * (1 - head) + 2.15 * head;
      h *= nose; w *= .85 + .15 * nose;
      const hump = Math.exp(-Math.pow((u - .36) / .04, 2)) * .32 + [.27, .22, .17, .12].reduce((s, c) => s + Math.exp(-Math.pow((u - c) / .012, 2)) * .1, 0);
      return [Math.max(.08, h + hump), Math.max(.08, w), hump * .5 + head * .15 - (1 - u) * .2, 2 + head * 2.2];
    };
    const wb = tube(L, prof, 80, 36);
    const jaw = tube(4.4, u => [.32 * Math.pow(Math.sin(Math.PI * Math.min(1, u * .9 + .1)), .6), .42 * Math.pow(Math.sin(Math.PI * Math.min(1, u * .9 + .1)), .6), 0, 2.3], 20, 16);
    jaw.translate(0, -1.32, 3.35);
    const fluke = flat([[0, .3], [1.1, .7], [2.1, .4], [2.25, -.15], [1.5, -.05], [.25, -.4], [0, -.3]], 'xz');
    const fl2 = fluke.clone(); fl2.scale(-1, 1, 1);
    [fluke, fl2].forEach(f => f.translate(0, -.1, -L / 2 - .2));
    const flipper = flat([[0, .2], [.9, .05], [1.1, -.15], [.6, -.3], [0, -.2]], 'xz');
    const flL = flipper.clone(); flL.rotateZ(-.5); flL.translate(1.05, -.95, 1.6);
    const flR = flipper.clone(); flR.scale(-1, 1, 1); flR.rotateZ(.5); flR.translate(-1.05, -.95, 1.6);
    const whaleG = join([[wb, 0], [jaw, 1], [fluke, 2], [fl2, 2], [flL, 2], [flR, 2]]);
    const whaleM = std({ roughness: .7, side: THREE.DoubleSide }, {
      key: 'whale', v: LOC.v, f: NOISE + LOC.f,
      vb: LOC.vb + `{ float tw = smoothstep(1.5, -6.6, position.z);   // đuôi đập lên xuống
              transformed.y += sin(uTime*1.1 - position.z*.35)*.55*tw*tw; }`,
      fc: `{ vec3 p = vLoc; float n = fb(p*vec3(.8, 1.6, .5));
             vec3 c = mix(vec3(.08,.075,.07), vec3(.15,.14,.13), n);
             c *= .93 + .07*sin(p.z*7. + fb(p*2.)*6.);                                   // nếp da nhăn ngang thân
             vec2 sc = cel(p.zy*1.3 + p.x*.3); c = mix(c, vec3(.5,.48,.45), smoothstep(.045,.02,abs(sc.x - .2))*step(.66, fb(p*.7))*.45);   // vài sẹo tròn do giác mực
             c = mix(c, vec3(.45,.43,.4), smoothstep(.03,.0,abs(fract(p.z*.8 + p.y*.25 + fb(p*1.5)*.6) - .5) - .47)*step(.6, fb(p*.5 + 7.))*.5); // vết cào dài
             if (vPart > .5 && vPart < 1.5) c = mix(c, vec3(.6,.58,.55), .45);           // hàm dưới nhạt màu
             c = mix(c, vec3(.55,.53,.5), smoothstep(-.6,-1.3,p.y)*step(1.8, p.z)*.35);   // quanh miệng sáng hơn
             diffuseColor.rgb = c; }`,
      fn: `normal = normalize(normal + vec3(0., (fb(vLoc*vec3(.5,6.,1.)) - .5)*.35, (fb(vLoc*vec3(1.,6.,.5)) - .5)*.35));`,
    });
    const whale = new THREE.Mesh(whaleG, whaleM); g.add(whale);
    // mắt nhỏ ở góc hàm
    [-1, 1].forEach(sd => { const e = new THREE.Mesh(new THREE.SphereGeometry(.07, 10, 8), std({ color: 0x050505, roughness: .1 })); e.position.set(sd * 1.0, -.95, 1.35); whale.add(e); });
    zn.ups.push(t => {
      const s = ((zn.tz * 1.3 + 8) % 56) - 28;   // tính từ lúc tới tầng: lướt chậm ngang qua trước mặt
      whale.position.set(s, -.6 + Math.sin(t * .2) * .4, 1 + s * .35);
      whale.rotation.set(Math.sin(t * .55) * .04, Math.PI / 2 - .34, Math.sin(t * .3) * .05);
    });
  }

  /* ================= 2.500 m: miệng phun thủy nhiệt ================= */
  {
    const zn = zone(2500); const g = zn.g, Y0 = -5.5;
    const vents = [[0, 0, 8.5], [-4.5, -3, 5.5], [3.8, -4.5, 6.5], [-1.5, 3.5, 3.5]];
    const bed = seabed(g, Y0, 40, 1.6, (x, z, n) => {
      const near = Math.max(...vents.map(([vx, vz]) => Math.exp(-((x - vx) ** 2 + (z - vz) ** 2) / 10)));
      const v = .08 + .08 * n;
      return [v + near * .35, v * .95 + near * .3, v * .9 + near * .12];   // bazan đen, gần miệng phun có thảm vi khuẩn vàng trắng
    }, 'vent', { h: (x, z) => .5 * Math.abs(Math.sin(x * .9 + Math.sin(z * .7) * 1.5) * Math.sin(z * .8)) });   // dung nham gối
    // ống khói: tròn xoay, bề mặt sần, có gờ
    const chM = std({ roughness: .95 }, {
      key: 'chimney', v: 'varying vec3 vLoc;', vb: 'vLoc = position;', f: NOISE + 'varying vec3 vLoc;',
      fc: `{ float n = fb(vLoc*vec3(3., 1.2, 3.)); vec3 c = mix(vec3(.06,.05,.045), vec3(.2,.17,.14), n);
             c = mix(c, vec3(.62,.38,.12), smoothstep(.62,.8, fb(vLoc*vec3(2.,6.,2.) + 4.))*.8);     // vệt lưu huỳnh, sắt
             c = mix(c, vec3(.75,.72,.6), smoothstep(.7,.85, fb(vLoc*5. + 9.))*.5);                   // đốm khoáng trắng
             diffuseColor.rgb = c; }`,
      fn: `normal = normalize(normal + (vec3(fb(vLoc*7.), fb(vLoc*7. + 3.), fb(vLoc*7. + 6.)) - .5)*.6);`,
    });
    const smokes = [];
    vents.forEach(([x, z, h], i) => {
      const prof = [];
      for (let k = 0; k <= 24; k++) {
        const v = k / 24, r = (.95 - .6 * v) * (1 + .35 * (noise3(v * 5, i * 3.1, 1) - .5) + .12 * Math.sin(v * 23 + i * 2)) + (R() < .18 ? rr(.1, .25) : 0);
        prof.push(new THREE.Vector2(Math.max(.12, r * (h / 8 + .3)), v * h));
      }
      prof.push(new THREE.Vector2(.1, h));
      const cg = new THREE.LatheGeometry(prof, 22);
      const p = cg.attributes.position;
      for (let k = 0; k < p.count; k++) { const yy = p.getY(k); p.setX(k, p.getX(k) + Math.sin(yy * .5 + i) * .15); }
      cg.computeVertexNormals();
      const m = new THREE.Mesh(cg, chM); m.position.set(x, heightAt(bed, x, z) - .3, z); g.add(m);
      smokes.push([x, m.position.y + h, z]);
    });
    // khói đen: hạt cuộn lên, nở dần
    {
      const per = mobile ? 70 : 140, n = per * smokes.length, pos = new Float32Array(n * 3), a = new Float32Array(n * 2);
      smokes.forEach(([x, y, z], j) => { for (let i = 0; i < per; i++) { const k = j * per + i; pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z; a[k * 2] = i / per; a[k * 2 + 1] = R(); } });
      const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); sg.setAttribute('aS', new THREE.BufferAttribute(a, 2));
      const sm = new THREE.Points(sg, new THREE.ShaderMaterial({
        uniforms: Object.assign({ uProj: ctx.U2.uProj }, U), transparent: true, depthWrite: false,
        vertexShader: UNI + NOISE + `uniform float uProj; attribute vec2 aS; varying float vA, vL;
          void main(){ float life = fract(aS.x + uTime*.06), up = pow(life, .8)*12.;
            vec3 w = (modelMatrix*vec4(position, 1.)).xyz + vec3((fb(vec3(life*3., aS.y*9., 0.)) - .5)*life*7. + life*life*1.5, up, (fb(vec3(aS.y*9., life*3., 2.)) - .5)*life*7.);
            vec4 mv = viewMatrix*vec4(w, 1.); gl_Position = projectionMatrix*mv;
            vec3 dir = normalize(w - uCam); float r = length(w - uCam), cd = dot(dir, uFwd);
            vL = .08 + uTorch*mix(smoothstep(.8,.97,cd), smoothstep(.3,.82,cd), uSub)/(1. + .01*r*r)*exp(-(.33*.45)*r);
            vA = smoothstep(0., .05, life)*(1. - life)*.55;
            gl_PointSize = clamp(uProj*(.3 + life*3.2)/max(-mv.z, .5), 2., 220.); }`,
        fragmentShader: `varying float vA, vL; void main(){ float d = length(gl_PointCoord - .5); if (d > .5) discard;
            gl_FragColor = vec4(vec3(.34,.31,.28)*vL, vA*smoothstep(.5,.1,d)); }`,
      }));
      sm.frustumCulled = false; sm.renderOrder = 4; g.add(sm);
    }
    // giun ống: ống trắng, chùm mang đỏ lay động
    const tubes = [], plumes = [];
    vents.forEach(([x, z, h], j) => {
      for (let i = 0; i < (mobile ? 50 : 110) / (j + 1) + 12; i++) {
        const a = R() * 6.28, d = rr(.8, 1.9) * (R() < .7 ? 1 : 1.4), tx = x + Math.cos(a) * d, tz = z + Math.sin(a) * d, ty = heightAt(bed, tx, tz) - .1, L = rr(.5, 1.8), lean = [rr(-.25, .25), 0, rr(-.25, .25)];
        tubes.push({ p: [tx, ty, tz], r: lean, s: [1, L, 1] });
        const top = new THREE.Vector3(0, L, 0).applyEuler(new THREE.Euler(...lean));
        plumes.push({ p: [tx + top.x, ty + top.y, tz + top.z], r: lean, s: rr(.8, 1.2) });
      }
    });
    const tg = new THREE.CylinderGeometry(.045, .055, 1, 8, 1, true); tg.translate(0, .5, 0);
    inst(tg, std({ color: 0xe8e4d8, roughness: .7, side: THREE.DoubleSide }), tubes, g);
    const pg = new THREE.SphereGeometry(.085, 12, 8); pg.scale(1, 2.4, 1); pg.translate(0, .16, 0);
    const pm = std({ color: 0xd8182a, roughness: .5 }, { key: 'plume', vb: 'transformed.x += sin(uTime*1.3 + position.y*20.)*.012;', fn: 'normal = normalize(normal + vec3(sin(vViewPosition.y*400.)*.25, 0., 0.));' });
    inst(pg, pm, plumes, g);
    // trai, cua trắng rải rác quanh chân ống khói
    const crabs = [];
    for (let i = 0; i < 80 * Q; i++) { const [x, z] = vents[i % 4], a = R() * 6.28, d = rr(.8, 4), cx = x + Math.cos(a) * d, cz = z + Math.sin(a) * d; crabs.push({ p: [cx, heightAt(bed, cx, cz) + .02, cz], r: [0, R() * 6, 0], s: [rr(.06, .12), .04, rr(.05, .09)] }); }
    inst(new THREE.SphereGeometry(1, 10, 6), std({ color: 0xd9d2c0, roughness: .6 }), crabs, g);
  }

  /* ================= 3.800 m: mũi tàu Titanic ================= */
  {
    const zn = zone(3800); const g = zn.g;
    const MUD = -11;
    const B = s => 13.6 * (1 - Math.pow(1 - Math.min(1, s / 46), 2.3));   // nửa bề rộng theo khoảng cách từ mũi
    // vỏ tàu: hai mạn, từ mũi (z = 0) lùi về sau tới z = -64
    const hull = (sd) => {
      const NS = 64, NV = 18, P = [], I = [];
      for (let i = 0; i <= NS; i++) {
        const s = i, z = -s;
        for (let j = 0; j <= NV; j++) {
          const v = j / NV, y = MUD - 2 + v * (2 - MUD + (s > 37 ? -3 : 0)) * 1, flare = .86 + .14 * v;
          const stemRake = (1 - v) * 1.6 * Math.max(0, 1 - s / 6);   // sống mũi hơi xiên
          P.push(sd * B(s + 1.2 * (1 - v)) * flare, y, z - stemRake);
        }
      }
      for (let i = 0; i < NS; i++) for (let j = 0; j < NV; j++) { const a = i * (NV + 1) + j, b = a + NV + 1; sd > 0 ? I.push(a, b, a + 1, a + 1, b, b + 1) : I.push(a, a + 1, b, a + 1, b + 1, b); }
      const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); gg.setIndex(I); gg.computeVertexNormals(); return gg;
    };
    const hullM = std({ roughness: .9, side: THREE.DoubleSide }, {
      key: 'hull', v: 'varying vec3 vLoc;', vb: 'vLoc = position;', f: NOISE + 'varying vec3 vLoc;',
      fc: `{ vec3 p = vLoc;
             float streak = fb(vec3(p.z*1.7, p.y*.12, abs(p.x)*.3));                                 // vệt gỉ chảy dọc
             vec3 c = mix(vec3(.13,.09,.07), vec3(.5,.24,.1), smoothstep(.45,.75,streak));
             c = mix(c, vec3(.7,.4,.18), smoothstep(.78,.9, fb(p*vec3(2.,.5,2.) + 3.))*.6);
             c *= 1. - .35*smoothstep(.05,.0, abs(fract(p.y/2.3) - .5) - .47);                       // đường nối các tấm thép
             c *= 1. - .25*smoothstep(.04,.0, abs(fract(p.z/9.) - .5) - .47);
             vec2 ph = vec2(fract(p.z/2.2) - .5, (p.y + 3.4)/.4);                                     // hai hàng cửa sổ tròn
             vec2 ph2 = vec2(fract(p.z/2.2 + .5) - .5, (p.y + 5.9)/.4);
             float port = step(length(vec2(ph.x*5.5, ph.y)), .55)*step(p.z, -9.) + step(length(vec2(ph2.x*5.5, ph2.y)), .55)*step(p.z, -11.);
             c = mix(c, vec3(.01), min(port, 1.));
             c = mix(c, vec3(.42,.38,.32), smoothstep(${(MUD + 1.6).toFixed(1)}, ${(MUD - .2).toFixed(1)}, p.y)*.7); // bùn bám chân
             diffuseColor.rgb = c; }`,
      fn: `normal = normalize(normal + (vec3(fb(vLoc*3.), fb(vLoc*3. + 5.), fb(vLoc*3. + 9.)) - .5)*.35);`,
    });
    g.add(new THREE.Mesh(hull(1), hullM), new THREE.Mesh(hull(-1), hullM));
    // boong mũi (0 → 37 m) và boong giếng thấp hơn 3 m phía sau
    const deck = (s0, s1, y) => {
      const pts = []; for (let s = s0; s <= s1; s += 1) pts.push([B(s), -s]); for (let s = s1; s >= s0; s -= 1) pts.push([-B(s), -s]);
      return flat(pts, 'xz', [0, y, 0]);
    };
    const deckM = std({ roughness: .95, side: THREE.DoubleSide }, {
      key: 'deck', v: 'varying vec3 vLoc;', vb: 'vLoc = position;', f: NOISE + 'varying vec3 vLoc;',
      fc: `{ vec3 p = vLoc; float plank = smoothstep(.04,.0, abs(fract(p.x/.32) - .5) - .44);            // ván gỗ đã mục, lộ khung thép
             vec3 c = mix(vec3(.3,.17,.1), vec3(.48,.3,.16), fb(p*1.3));
             c = mix(c, vec3(.06,.04,.03), plank*.7 + smoothstep(.6,.75, fb(p*vec3(.5,1.,4.)))*.6);
             c = mix(c, vec3(.45,.42,.36), smoothstep(.55,.8, fb(p*.4 + 2.))*.5);                     // trầm tích phủ
             diffuseColor.rgb = c; }`,
    });
    g.add(new THREE.Mesh(deck(.5, 37, 0), deckM), new THREE.Mesh(deck(37, 64, -3), deckM));
    // vách ngăn giữa hai boong
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(B(37) * 2, 3), hullM); wall.position.set(0, -1.5, -37); g.add(wall);
    // lan can: cột và 3 thanh ngang chạy dọc mép boong, gặp nhau ở mũi
    const posts = [], rails = [];
    for (const sd of [-1, 1]) {
      let prev = null;
      for (let s = .6; s <= 36.5; s += 1.15) {
        const x = sd * (B(s) - .15), z = -s; posts.push({ p: [x, 0, z] });
        if (prev) for (const h of [.38, .75, 1.12]) {
          const dx = x - prev[0], dz = z - prev[1], L = Math.hypot(dx, dz);
          rails.push({ p: [(x + prev[0]) / 2, h, (z + prev[1]) / 2], r: [0, Math.atan2(dx, dz), 0], s: [1, 1, L] });
        }
        prev = [x, z];
      }
    }
    const railM = std({ color: 0x4a2a16, roughness: .8 });
    const pg = new THREE.CylinderGeometry(.035, .04, 1.15, 6); pg.translate(0, .575, 0);
    inst(pg, railM, posts, g);
    inst(new THREE.BoxGeometry(.05, .05, 1), railM, rails, g);
    // nhũ gỉ rủ xuống từ lan can và mép boong
    const rust = [];
    for (let i = 0; i < 520 * Q + 120; i++) {
      const onRail = R() < .45, s = rr(.8, 36), sd = R() < .5 ? -1 : 1;
      if (onRail) rust.push({ p: [sd * (B(s) - .15), rr(.3, 1.1), -s], s: [1, rr(.06, .3), 1] });
      else { const v = rr(0, 1); rust.push({ p: [sd * (B(s) * (.86 + .14 * v) + .05), -v * 5, -s], s: [rr(1, 2.2), rr(.2, 1.3), rr(1, 2.2)] }); }
    }
    const rg = new THREE.ConeGeometry(.05, 1, 6); rg.rotateX(Math.PI); rg.translate(0, -.5, 0);
    inst(rg, std({ color: 0x9a4a1c, roughness: .9 }, { key: 'rusticle', fn: 'normal = normalize(normal + vec3(sin(vViewPosition.y*90.)*.3, 0., 0.));' }), rust, g);
    // tời neo, cọc buộc dây, cột cẩu neo, cột buồm trước đổ xuống boong
    const ironM = std({ color: 0x3a2418, roughness: .85 }, { key: 'iron', f: NOISE, fc: 'diffuseColor.rgb *= .7 + .6*fb(vViewPosition*2.);' });
    [[-2.2, -9], [2.2, -9], [0, -13]].forEach(([x, z]) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(.45, .55, .7, 16), ironM); c.position.set(x, .35, z); g.add(c); });
    [[-4, -16], [4, -16], [-6.5, -24], [6.5, -24]].forEach(([x, z]) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(.18, .2, .6, 10), ironM); c.position.set(x, .3, z); g.add(c); });
    const crane = new THREE.Group(); crane.position.set(0, 0, -4.5); g.add(crane);
    { const m = new THREE.Mesh(new THREE.CylinderGeometry(.18, .25, 2.6, 10), ironM); m.position.y = 1.3; crane.add(m); }
    const jib = new THREE.Mesh(new THREE.BoxGeometry(.22, .22, 3.2), ironM); jib.position.set(0, 2.4, 1.2); jib.rotation.x = .35; crane.add(jib);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(.32, .42, 28, 12), ironM); mast.position.set(1.2, 2.2, -27); mast.rotation.set(Math.PI / 2 - .12, 0, .05); g.add(mast);
    // neo bên mạn trái gần mũi
    const anchor = new THREE.Group(); anchor.position.set(B(8) + .25, -4.2, -8); anchor.rotation.y = .1; g.add(anchor);
    anchor.add(new THREE.Mesh(new THREE.BoxGeometry(.35, 3.2, .5), ironM));
    const fl = new THREE.Mesh(new THREE.BoxGeometry(.4, .5, 2.6), ironM); fl.position.set(0, -1.4, 0); anchor.add(fl);
    // đáy bùn, đùn thành gờ quanh mũi tàu cắm vào
    seabed(g, MUD, 55, 1.2, (x, z, n) => { const v = .32 + .12 * n; return [v * 1.05, v, v * .88]; }, 'mudT', { h: (x, z) => {
      const inHull = z < 2 && z > -66 ? Math.max(0, 1 - Math.abs(x) / (B(-z) + 2.5)) : 0;
      return 2.6 * Math.exp(-Math.pow(Math.abs(x) - B(Math.max(0, -z)) - 1.5, 2) / 6) * (z < 3 ? 1 : 0) - inHull * 2;
    } });
  }

  /* ================= 5.000 m: đồng bằng biển thẳm ================= */
  {
    const zn = zone(5000); const g = zn.g, Y0 = -1.3;
    const bed = seabed(g, Y0, 45, .5, (x, z, n) => { const v = .36 + .1 * n; return [v * 1.08, v * .97, v * .8]; }, 'abyss', {
      f: '',
      fc: `{ vec3 p = vWPos;   // vệt bò của sinh vật và lỗ hang
             float trail = smoothstep(.05,.0, abs(sin(p.x*.9 + sin(p.z*.5)*2.)*1.2 - p.z*.0 - fb(vec3(p.xz*.2, 1.))*2. + 1.) - .02);
             diffuseColor.rgb *= 1. - trail*.25*step(.55, fb(vec3(p.xz*.15, 4.)));
             vec2 h = cel(p.xz*1.1); diffuseColor.rgb *= 1. - .6*smoothstep(.07,.03,h.x)*step(.8, fract(sin(dot(floor(p.xz*1.1), vec2(12.9,78.2)))*437.5)); }`,
    });
    // quặng mangan
    const nod = [];
    for (let i = 0; i < 420 * Q + 80; i++) { const x = rr(-20, 20), z = rr(-22, 8); nod.push({ p: [x, heightAt(bed, x, z) + .01, z], r: [R(), R() * 6, R()], s: [rr(.03, .09), rr(.025, .06), rr(.03, .08)] }); }
    const ng = new THREE.IcosahedronGeometry(1, 2), np = ng.attributes.position;
    for (let k = 0; k < np.count; k++) { const f = .8 + .4 * noise3(np.getX(k) * 2, np.getY(k) * 2, np.getZ(k) * 2); np.setXYZ(k, np.getX(k) * f, np.getY(k) * f, np.getZ(k) * f); }
    ng.computeVertexNormals();
    inst(ng, std({ color: 0x15110e, roughness: .6, metalness: .2 }), nod, g);
    // heo biển: thân hồng trong mờ, chân ống bên dưới, 2 cặp gai trên lưng
    const pigParts = [[tube(.16, u => [.065 * Math.pow(Math.sin(Math.PI * u), .6) + .01, .07 * Math.pow(Math.sin(Math.PI * u), .5) + .01, 0, 2.4], 20, 16), 0]];
    for (let i = 0; i < 5; i++) for (const sd of [-1, 1]) { const c = new THREE.ConeGeometry(.01, .045, 6); c.rotateX(Math.PI); c.rotateZ(sd * .5); c.translate(sd * .03, -.045, .05 - i * .025); pigParts.push([c, 1]); }
    for (const [x, z, L] of [[.014, .05, .07], [-.014, .05, .07], [.012, .03, .045], [-.012, .03, .045]]) { const c = new THREE.ConeGeometry(.007, L, 6); c.translate(x, .03 + L / 2, z); c.rotateX(-.3); pigParts.push([c, 2]); }
    const pigG = join(pigParts);
    const pigM = std({ roughness: .35, transparent: true, opacity: .92 }, { key: 'seapig', ...LOC,
      vb: LOC.vb + 'if (aPart > .5 && aPart < 1.5) transformed.z += sin(uTime*2. + position.z*60.)*.006;',
      fc: 'diffuseColor.rgb = mix(vec3(.92,.62,.62), vec3(.98,.8,.78), smoothstep(-.02,.04,vLoc.y)); if (vPart > 1.5) diffuseColor.rgb = vec3(.95,.7,.7);' });
    const pigs = []; for (let i = 0; i < 9; i++) pigs.push({ x: rr(-2.5, 2.5), z: rr(-5, -.5), a: R() * 6.28, s: rr(1.2, 1.8) });
    const pigI = new THREE.InstancedMesh(pigG, pigM, pigs.length); g.add(pigI);
    const o = new THREE.Object3D();
    zn.ups.push((t, dt) => {
      pigs.forEach((p, i) => {
        p.a += Math.sin(t * .1 + i) * dt * .1; p.x += Math.sin(p.a) * dt * .02; p.z += Math.cos(p.a) * dt * .02;
        o.position.set(p.x, heightAt(bed, p.x, p.z) + .06 * p.s, p.z); o.rotation.set(Math.sin(t * 2 + i) * .03, p.a, 0); o.scale.setScalar(p.s); o.updateMatrix(); pigI.setMatrixAt(i, o.matrix);
      });
      pigI.instanceMatrix.needsUpdate = true;
    });
    // cá ba chân: đứng trên ba tia vây dài, quay mặt vào dòng chảy
    const tri = (x, z, rot) => {
      const f = new THREE.Group(), y = heightAt(bed, x, z); f.position.set(x, y, z); f.rotation.y = rot; f.scale.setScalar(1.5); g.add(f);
      const fishM = std({ roughness: .4, metalness: .3 }, { key: 'tripod', v: 'varying vec3 vLoc;', vb: 'vLoc = position;', f: 'varying vec3 vLoc;', fc: 'diffuseColor.rgb = mix(vec3(.62,.6,.6), vec3(.3,.29,.3), smoothstep(-.01,.02,vLoc.y)); if (length(vec2(vLoc.z - .1, vLoc.y - .008)) < .006) diffuseColor.rgb = vec3(.01);' });
      const b = new THREE.Mesh(tube(.3, u => [.045 * Math.pow(Math.sin(Math.PI * Math.pow(u, 1.3)), .7) + .006, .035 * Math.pow(Math.sin(Math.PI * u), .8) + .004, 0, 2.2], 30, 14), fishM);
      b.position.set(0, .3, 0); f.add(b);
      const rayM = std({ color: 0x8a8a8c, roughness: .5 });
      const ray = (from, to, r = .0025) => { const a = new THREE.Vector3(...from), c = new THREE.Vector3(...to), m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, a.distanceTo(c), 5), rayM); m.position.copy(a).add(c).multiplyScalar(.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), c.clone().sub(a).normalize()); f.add(m); };
      ray([.02, .28, .03], [.07, 0, .07]); ray([-.02, .28, .03], [-.07, 0, .07]); ray([0, .29, -.14], [0, 0, -.25]);
      ray([.02, .31, .05], [.16, .36, .3], .0015); ray([-.02, .31, .05], [-.16, .36, .3], .0015);   // vây ngực như râu, đưa ra trước
      const tailF = new THREE.Mesh(flat([[-.15, 0], [-.21, .04], [-.21, -.03]]), std({ color: 0x303032, side: THREE.DoubleSide })); tailF.position.y = .3; f.add(tailF);
    };
    tri(-1.3, -2.2, .9); tri(1.9, -4, .6); tri(-.2, -7, .7);
    // sao biển giòn
    const bs = [];
    for (let i = 0; i < 26 * Q + 6; i++) { const x = rr(-8, 8), z = rr(-10, 3); bs.push({ p: [x, heightAt(bed, x, z) + .008, z], r: [0, R() * 6, 0], s: rr(.7, 1.3) }); }
    const arms = []; for (let k = 0; k < 5; k++) { const a = k / 5 * 6.283, c = new THREE.CylinderGeometry(.002, .005, .16, 5); c.rotateZ(Math.PI / 2); c.translate(.09, 0, 0); c.rotateY(a); arms.push([c, 1]); }
    arms.push([new THREE.CylinderGeometry(.016, .016, .008, 12), 0]);
    inst(join(arms), std({ color: 0xc9b9a6, roughness: .7 }), bs, g);
  }

  /* ================= 8.300 m: cá ốc quanh máy thả mồi ================= */
  {
    const zn = zone(8300); const g = zn.g, Y0 = -1.5;
    const bed = seabed(g, Y0, 40, 1.4, (x, z, n) => { const v = .3 + .1 * n; return [v * 1.08, v * .98, v * .85]; }, 'trench', { h: (x, z) => -z * .15 });
    // máy thả mồi: khung vàng, phao cam, hộp máy quay, túi mồi
    const lander = new THREE.Group(); lander.position.set(0, heightAt(bed, 0, 0), 0); g.add(lander);
    const yel = std({ color: 0xe0b020, roughness: .5, metalness: .3 }), org = std({ color: 0xe85a14, roughness: .4 }), dark = std({ color: 0x222222, roughness: .3, metalness: .6 });
    const bar = (a, b, r = .03) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, A.distanceTo(B), 8), yel); m.position.copy(A).add(B).multiplyScalar(.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()); lander.add(m); };
    const c = [[-.6, -.6], [.6, -.6], [.6, .6], [-.6, .6]];
    c.forEach(([x, z], i) => { const [x2, z2] = c[(i + 1) % 4]; bar([x, 0, z], [x * .6, 1.6, z * .6]); bar([x, .05, z], [x2, .05, z2]); bar([x * .6, 1.6, z * .6], [x2 * .6, 1.6, z2 * .6]); });
    [[-.22, 1.85, 0], [.22, 1.85, 0], [0, 1.85, .3], [0, 1.85, -.3]].forEach(p => { const s = new THREE.Mesh(new THREE.SphereGeometry(.2, 20, 14), org); s.position.set(...p); lander.add(s); });
    const cam = new THREE.Mesh(new THREE.CylinderGeometry(.08, .08, .4, 16), dark); cam.rotation.x = Math.PI / 2; cam.position.set(0, .9, .45); lander.add(cam);
    const bait = new THREE.Mesh(new THREE.SphereGeometry(.16, 14, 10), std({ color: 0x6a5030, roughness: .9 }, { key: 'bait', fc: 'diffuseColor.rgb *= .6 + .8*step(.5, fract(vViewPosition.x*30.)*fract(vViewPosition.y*30.));' }));
    bait.scale.set(1, 1.3, 1); bait.position.set(0, .3, 1.05); lander.add(bait); bar([0, .55, .55], [0, .45, 1.05], .01);
    // cá ốc: đầu to tròn, thân thon dần thành đuôi có viền vây mềm, hồng trong mờ
    const sf = tube(.22, u => {
      const head = Math.pow(Math.sin(Math.PI * Math.min(1, Math.pow(u, 1.6) * 1.1)), .5);
      return [.075 * head + .02 * (1 - u) + .045 * Math.max(0, .55 - u), .06 * head + .004, 0, 2 - .8 * Math.max(0, .6 - u)];
    }, 40, 20);
    const ph = new Float32Array(9); for (let i = 0; i < 9; i++) ph[i] = R();
    sf.setAttribute('aPh', new THREE.InstancedBufferAttribute(ph, 1));
    const sfM = std({ roughness: .3, transparent: true, opacity: .9 }, {
      key: 'snail', v: 'attribute float aPh;\nvarying vec3 vLoc;', f: 'varying vec3 vLoc;',
      vb: 'vLoc = position; transformed.x += sin(uTime*3. + aPh*6.28 - position.z*28.)*.018*smoothstep(.05,-.11,position.z);',
      fc: `{ vec3 c = mix(vec3(.95,.8,.78), vec3(.88,.6,.6), smoothstep(.0,.06,abs(vLoc.y)));
             c = mix(c, vec3(.45,.25,.22), smoothstep(.02,.0, length(vLoc*vec3(1.,1.4,.7) - vec3(0.,-.01,.03)) - .015)*.6);   // nội tạng thấy qua da
             if (length(vec2(vLoc.z - .085, vLoc.y - .012)) < .006 && abs(vLoc.x) > .01) c = vec3(.05);
             diffuseColor.rgb = c; }`,
    });
    const sfI = new THREE.InstancedMesh(sf, sfM, 9); sfI.frustumCulled = false; g.add(sfI);
    // tôm amphipod bu quanh túi mồi
    const n = mobile ? 120 : 260, amp = new THREE.InstancedMesh(tube(.02, u => [.006 * Math.sin(Math.PI * u) + .001, .004 * Math.sin(Math.PI * u) + .001, .002 * Math.sin(Math.PI * u), 2], 8, 6), std({ color: 0xf0e2d0, roughness: .4 }), n);
    amp.frustumCulled = false; g.add(amp);
    const ao = []; for (let i = 0; i < n; i++) ao.push([R() * 6.28, rr(.12, .7), rr(-.2, .5), rr(.5, 2)]);
    const o = new THREE.Object3D(), bp = new THREE.Vector3();
    zn.ups.push(t => {
      bait.getWorldPosition(bp); g.worldToLocal(bp);
      for (let i = 0; i < 9; i++) {
        const a = t * (.12 + i * .015) + i * .7, r = .6 + (i % 3) * .35;
        o.position.set(bp.x + Math.cos(a) * r, bp.y - .15 + Math.sin(t * .3 + i) * .15 + (i % 2) * .2, bp.z + Math.sin(a) * r);
        o.lookAt(bp.x + Math.cos(a + .2) * r, o.position.y, bp.z + Math.sin(a + .2) * r); o.scale.setScalar(.85 + (i % 4) * .12);
        o.updateMatrix(); sfI.setMatrixAt(i, o.matrix);
      }
      sfI.instanceMatrix.needsUpdate = true;
      ao.forEach(([a0, r, h, sp], i) => {
        const a = a0 + t * sp;
        o.position.set(bp.x + Math.cos(a) * r + Math.sin(t * 7 + i) * .01, bp.y + h + Math.sin(t * 2 + a0) * .05, bp.z + Math.sin(a) * r);
        o.lookAt(bp.x + Math.cos(a + .3) * r, o.position.y, bp.z + Math.sin(a + .3) * r); o.scale.setScalar(1); o.updateMatrix(); amp.setMatrixAt(i, o.matrix);
      });
      amp.instanceMatrix.needsUpdate = true;
    });
  }

  /* ================= 10.935 m: đáy Challenger ================= */
  {
    const zn = zone(10935); const g = zn.g, Y0 = -1.1;
    const bed = seabed(g, Y0, 40, .35, (x, z, n) => { const v = .55 + .08 * n; return [v * 1.02, v * .95, v * .82]; }, 'deepest', {
      fc: `{ vec2 h = cel(vWPos.xz*1.3 + fb(vWPos*.8)*1.5); diffuseColor.rgb *= .95 + .05*smoothstep(.0,.25,h.y); diffuseColor.rgb *= .85 + .3*fb(vWPos*3.); }`,
    });
    // tôm amphipod bò trên bùn
    const n = mobile ? 50 : 110, items = [];
    for (let i = 0; i < n; i++) { const x = rr(-3, 3), z = rr(-5, 1); items.push({ p: [x, heightAt(bed, x, z) + .008, z], r: [0, R() * 6, 0], s: rr(2, 3.4) }); }
    inst(tube(.02, u => [.006 * Math.sin(Math.PI * u) + .001, .005 * Math.sin(Math.PI * u) + .001, .002 * Math.sin(Math.PI * u), 2], 8, 6), std({ color: 0xf2e6d6, roughness: .4 }), items, g);
    // hải sâm bơi trong mờ (tím nhạt)
    const cuke = new THREE.Mesh(tube(.25, u => [.07 * Math.pow(Math.sin(Math.PI * u), .5) + .01, .09 * Math.pow(Math.sin(Math.PI * u), .5) + .01, 0, 2], 20, 16),
      std({ color: 0xd090c0, roughness: .2, transparent: true, opacity: .8, emissive: 0x401838 }));
    g.add(cuke);
    // túi ni-lông nhàu
    const bagG = new THREE.PlaneGeometry(.35, .45, 14, 14), bp = bagG.attributes.position;
    for (let k = 0; k < bp.count; k++) bp.setZ(k, (noise3(bp.getX(k) * 9, bp.getY(k) * 9, 3) - .5) * .12);
    bagG.computeVertexNormals();
    const bag = new THREE.Mesh(bagG, std({ color: 0xf4f4f0, roughness: .3, side: THREE.DoubleSide, transparent: true, opacity: .8 }));
    bag.rotation.set(-Math.PI / 2 + .25, 0, .6); bag.position.set(1.6, heightAt(bed, 1.6, -2.5) + .05, -2.5); g.add(bag);
    zn.ups.push(t => { cuke.position.set(-.9 + Math.sin(t * .05) * .5, -.45 + Math.sin(t * .4) * .08, -2.6); cuke.rotation.set(.3, t * .05, Math.sin(t * .8) * .05); });
  }

  return {
    update(t, dt, camY) {
      const depth = -camY;
      GL.uGlow.value = Math.min(1, Math.max(0, (depth - 120) / 200));
      for (const z of zones) {
        const y = z.y ?? -z.depth, on = Math.abs(camY - y) < (z.depth ? 90 : 45);
        if (on && !z.g.visible) z.t0 = t;
        z.g.visible = on; z.tz = t - (z.t0 || 0);
        if (on) for (const f of z.ups) f(t, dt);
      }
    },
  };
  function sm01(x) { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); }
}

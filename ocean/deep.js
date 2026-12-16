/* Các tầng sâu của chuyến lặn: vách 40 m, rồi cột nước x = 200 từ 200 m tới đáy rãnh Mariana.
   Mỗi tầng là một nhóm riêng, chỉ hiện khi camera ở gần (đỡ nặng máy). Mọi sinh vật dựng bằng code.
   ctx: { THREE, scene, std, U, UNI, R, mobile, noise3, fbm, floorY } lấy từ scene.js. */
export function buildDeep(ctx) {
  const { THREE, scene, std, U, UNI, R, mobile, noise3, fbm, floorY, tag } = ctx;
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

  /* ---------- tôm amphipod (giáp xác chân khác, dài ~3 cm): thân dẹt hai bên, cong hình chữ C, chia đốt,
     7 cặp chân, 2 cặp râu, chân đuôi chẻ. aPart: 0 thân, 1 chân, 2 râu ---------- */
  function amphipodGeo() {
    const L = .03, parts = [];
    const b = tube(L, u => { const seg = .82 + .18 * Math.abs(Math.sin(u * Math.PI * 7)); return [(.0062 * Math.pow(Math.sin(Math.PI * Math.min(1, u * 1.05 + .05)), .6) + .001) * seg, .0034 * Math.pow(Math.sin(Math.PI * u), .5) + .0008, 0, 2.2]; }, 36, 10);
    const bp = b.attributes.position;
    for (let k = 0; k < bp.count; k++) { const z = bp.getZ(k); bp.setY(k, bp.getY(k) + 18 * (L * L / 4 - z * z) - .002); }   // lưng cong
    b.computeVertexNormals(); parts.push([b, 0]);
    for (let i = 0; i < 7; i++) for (const sd of [-1, 1]) {
      const z = .011 - i * .0036, c = new THREE.CylinderGeometry(.00035, .0006, .009, 4);
      c.translate(0, -.0045, 0); c.rotateX(i < 3 ? .5 : -.45); c.rotateZ(sd * .35); c.translate(sd * .002, -.0005 + 18 * (L * L / 4 - z * z) - .004, z); parts.push([c, 1]);
    }
    for (const [sd, len, up] of [[-1, .016, .5], [1, .016, .5], [-1, .01, .1], [1, .01, .1]]) {
      const c = new THREE.CylinderGeometry(.0002, .0005, len, 4); c.translate(0, len / 2, 0); c.rotateX(1.2 - up); c.rotateZ(sd * .25); c.translate(sd * .0012, .001, .0145); parts.push([c, 2]);
    }
    for (const sd of [-1, 1]) { const c = new THREE.ConeGeometry(.0007, .006, 4); c.rotateX(-1.9); c.rotateZ(sd * .4); c.translate(sd * .001, -.002, -.016); parts.push([c, 1]); }
    return join(parts);
  }
  const amphM = () => std({ roughness: .35, transparent: true, opacity: .93 }, { key: 'amphipod', ...LOC, f: NOISE + LOC.f,
    vb: LOC.vb + 'if (aPart > .5 && aPart < 1.5) transformed.z += sin(uTime*14. + position.z*900.)*.0012;',
    fc: `{ vec3 c = mix(vec3(.96,.88,.78), vec3(.98,.75,.6), smoothstep(.0,.006,vLoc.y));   // trắng ngà, lưng ửng cam
           c *= .9 + .1*sin(vLoc.z*1300.);                                                     // ngấn đốt
           if (vPart > .5) c = vec3(.95,.88,.82);
           if (length(vec2(vLoc.z - .013, vLoc.y - .0035)) < .0012 && abs(vLoc.x) > .0015) c = vec3(.08,.04,.03);   // mắt
           diffuseColor.rgb = c; }` });

  /* ---------- cá dựng theo tham số. Toạ độ hình tính theo chiều dài L (mũi ở +z).
     o.prof(u) → [cao, rộng, lệch y, mũ] theo tỉ lệ L; o.fins: vây lẻ (đường viền [z, y]); o.tail: vây đuôi dọc;
     o.flukes: đuôi nằm ngang (cá heo); o.pect: { pts [x, z], x, y, z, droop }.
     aPart: 0 thân, 1 vây lẻ, 2 vây ngực trái, 3 phải, 4 đuôi. o.fc: GLSL tô màu, dùng q = vLoc/L ---------- */
  function fishX(o) {
    const L = o.L, S = pts => pts.map(([a, b]) => [a * L, b * L]);
    const parts = [[tube(L, u => { const [h, w, cy = 0, n = 2.2] = o.prof(u); return [h * L, w * L, cy * L, n]; }, o.nz || 44, o.na || 20), 0]];
    for (const f of o.fins || []) parts.push([flat(S(f)), 1]);
    if (o.tail) parts.push([flat(S(o.tail)), 4]);
    if (o.flukes) for (const sd of [-1, 1]) { const g = flat(S(o.flukes.map(([x, z]) => [x * sd, z])), 'xz'); parts.push([g, 4]); }
    if (o.pect) for (const sd of [-1, 1]) {
      const g = flat(S(o.pect.pts.map(([x, z]) => [x * sd, z])), 'xz'); g.rotateZ(-sd * (o.pect.droop ?? .5)); g.translate(sd * o.pect.x * L, o.pect.y * L, o.pect.z * L);
      parts.push([g, sd < 0 ? 2 : 3]);
    }
    for (const [g, k] of o.extra || []) parts.push([g, k]);
    const geo = join(parts), n = o.n || 1, ph = new Float32Array(n); for (let i = 0; i < n; i++) ph[i] = R();
    geo.setAttribute('aPh', new THREE.InstancedBufferAttribute(ph, 1));
    const vert = o.vertical;   // thú biển vẫy đuôi lên xuống
    const mat = std({ roughness: o.rough ?? .45, metalness: o.metal ?? .1, side: THREE.DoubleSide, transparent: !!o.alpha, opacity: o.alpha || 1 }, {
      key: o.key, v: LOC.v + '\nattribute float aPh;', f: NOISE + LOC.f + `\n#define FL ${L.toFixed(4)}\n` + (o.f || ''),
      vb: LOC.vb + `{ float zl = position.z/${L.toFixed(4)}, tw = smoothstep(${(o.bendFrom ?? .25).toFixed(2)}, -.5, zl), ph = uTime*${(o.speed || 5).toFixed(2)} + aPh*6.2831;
              float sw = (sin(ph - zl*${(o.k || 6).toFixed(2)})*${(o.amp || .08).toFixed(3)}*tw*tw - sin(ph)*.01)*${L.toFixed(4)};
              ${vert ? 'transformed.y += sw;' : 'transformed.x += sw;'}
              if (aPart > 1.5 && aPart < 3.5) transformed.y += sin(uTime*${(o.flap || 3).toFixed(2)} + aPh*9.)*abs(position.x)*.25; }   // vây ngực vẫy` + (o.vb || ''),
      fc: `{ vec3 q = vLoc/FL; ${o.fc} }`, fe: o.fe ? `{ vec3 q = vLoc/FL; ${o.fe} }` : '',
    });
    return { geo, mat, n };
  }
  /* một đàn (hoặc một con) bơi theo hàm đường đi path(i, t, out); hướng thân theo vận tốc */
  function swim(zn, parent, f, path, key, scale = () => 1) {
    const m = new THREE.InstancedMesh(f.geo, f.mat, f.n); m.frustumCulled = false; parent.add(tag(m, key));
    const o = new THREE.Object3D(), p = new THREE.Vector3(), q = new THREE.Vector3();
    zn.ups.push(t => {
      for (let i = 0; i < f.n; i++) {
        path(i, t, p); path(i, t - .1, q); q.subVectors(p, q); if (q.lengthSq() < 1e-8) q.set(0, 0, 1);
        o.position.copy(p); o.lookAt(p.x + q.x, p.y + q.y, p.z + q.z); o.scale.setScalar(scale(i)); o.updateMatrix(); m.setMatrixAt(i, o.matrix);
      }
      m.instanceMatrix.needsUpdate = true;
    });
    return m;
  }
  /* mực / bạch tuộc: áo (mantle) ống, vây, 8 tay (+2 xúc tu dài), mắt; o.web: màng nối các tay */
  function cephalo(o) {
    const parts = [[tube(o.mantle, u => { const [h, w, n = 2] = o.mprof(u); return [h, w, 0, n]; }, 30, 20), 0]];
    for (const f of o.fins || []) parts.push([f, 1]);
    const arm = (len, r0, a, tilt, k) => {
      const pts = []; for (let j = 0; j <= 8; j++) { const v = j / 8, rr2 = r0 + v * len * Math.sin(tilt), z = -o.mantle / 2 - o.head - v * len * Math.cos(tilt);
        pts.push(new THREE.Vector3(Math.cos(a) * rr2 + Math.sin(v * 5 + a) * len * .05, Math.sin(a) * rr2, z)); }
      const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, o.armR, 6), p = g.attributes.position;
      parts.push([g, k]);
    };
    for (let i = 0; i < 8; i++) arm(o.armL * (.85 + .15 * Math.sin(i * 2.1)), o.armBase, i / 8 * 6.283 + .2, o.spread ?? .35, 2);
    if (o.tentL) for (const sd of [-1, 1]) arm(o.tentL, o.armBase * .6, sd > 0 ? 1.3 : -1.3 + 3.14, .12, 3);
    const head = new THREE.SphereGeometry(1, 20, 14); head.scale(o.headR, o.headR, o.head); head.translate(0, 0, -o.mantle / 2 - o.head * .4); parts.push([head, 0]);
    for (const sd of [-1, 1]) { const e = new THREE.SphereGeometry(o.eye, 14, 10); e.translate(sd * o.headR * .92, o.headR * .15, -o.mantle / 2 - o.head * .4); parts.push([e, 5]); }
    if (o.web) {   // màng: mặt nón nối các tay tới 60% chiều dài
      const wl = o.armL * o.web, g = new THREE.CylinderGeometry(o.armBase, o.armBase + wl * Math.sin(o.spread ?? .35), wl * Math.cos(o.spread ?? .35), 24, 6, true);
      g.rotateX(Math.PI / 2); g.translate(0, 0, -o.mantle / 2 - o.head - wl * Math.cos(o.spread ?? .35) / 2); parts.push([g, 4]);
    }
    return join(parts);
  }
  /* tôm (decapod): thân cong đốt, chân bò, chân bơi, 2 râu dài; dài ~L */
  function shrimpGeo(L) {
    const parts = [[tube(L, u => { const seg = .85 + .15 * Math.abs(Math.sin(u * Math.PI * 6)); return [(.16 * Math.pow(Math.sin(Math.PI * Math.min(1, u * 1.1 + .02)), .6) + .02) * L * seg, .12 * Math.pow(Math.sin(Math.PI * u), .55) * L + .004 * L, 0, 2.2]; }, 30, 12), 0]];
    const bp = parts[0][0].attributes.position; for (let k = 0; k < bp.count; k++) { const z = bp.getZ(k) / L; bp.setY(k, bp.getY(k) - .5 * L * Math.max(0, -z - .1) * Math.max(0, -z - .1)); }
    parts[0][0].computeVertexNormals();
    for (let i = 0; i < 5; i++) for (const sd of [-1, 1]) { const c = new THREE.CylinderGeometry(.006 * L, .01 * L, .3 * L, 4); c.translate(0, -.15 * L, 0); c.rotateZ(sd * .5); c.rotateX(.2); c.translate(sd * .05 * L, -.06 * L, (.25 - i * .08) * L); parts.push([c, 1]); }
    for (const sd of [-1, 1]) { const c = new THREE.CylinderGeometry(.003 * L, .008 * L, 1.4 * L, 4); c.translate(0, .7 * L, 0); c.rotateX(1.35); c.rotateZ(sd * .3); c.translate(sd * .03 * L, .02 * L, .45 * L); parts.push([c, 2]); }
    const r = new THREE.ConeGeometry(.02 * L, .25 * L, 5); r.rotateX(Math.PI / 2); r.translate(0, .03 * L, .58 * L); parts.push([r, 0]);   // mũi nhọn
    const tf = flat([[-.42 * L, 0], [-.6 * L, .1 * L], [-.62 * L, -.06 * L]], 'xz'); tf.translate(0, -.1 * L, 0); parts.push([tf, 1]);
    return join(parts);
  }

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
    // quạt biển (gorgonian): lưới nhánh nhỏ đan nhau, mọc vuông góc với vách, mép có lông polyp; 3 mẫu khác nhau
    function fanTexture(seed) {
      const S = 512, cv = document.createElement('canvas'); cv.width = cv.height = S; const x = cv.getContext('2d');
      const r = (() => { let a = seed; return () => (a = (a * 16807) % 2147483647) / 2147483647; })();
      x.lineCap = 'round'; x.lineJoin = 'round';
      const pts = [];
      const grow = (px, py, a, l, w, d) => {
        let cx = px, cy = py;
        const n = 6, bend = (r() - .5) * .25;
        x.lineWidth = w; x.strokeStyle = '#fff'; x.beginPath(); x.moveTo(cx, cy);
        for (let k = 0; k < n; k++) { a += bend; cx += Math.cos(a) * l / n; cy -= Math.sin(a) * l / n; x.lineTo(cx, cy); if (d < 5) pts.push([cx, cy]); }
        x.stroke();
        if (d <= 0 || cy < 18 || cx < 18 || cx > S - 18) return;
        const kids = r() < .3 ? 3 : 2;
        for (let k = 0; k < kids; k++) {
          const na = a + (k - (kids - 1) / 2) * (.42 + r() * .3) + (Math.PI / 2 - a) * .12;
          grow(cx, cy, Math.max(.18, Math.min(Math.PI - .18, na)), l * (.72 + r() * .2), Math.max(1.1, w * .72), d - 1);
        }
      };
      grow(S / 2, S, Math.PI / 2, 70, 11, 8);
      // nhánh nhỏ nối ngang các nhánh gần nhau: thành tấm lưới như quạt thật
      x.lineWidth = .9;
      for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < Math.min(pts.length, i + 40); j++) {
        const d = Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]);
        if (d > 6 && d < 18 && r() < .22) { x.beginPath(); x.moveTo(...pts[i]); x.quadraticCurveTo((pts[i][0] + pts[j][0]) / 2 + (r() - .5) * 6, (pts[i][1] + pts[j][1]) / 2 + (r() - .5) * 6, ...pts[j]); x.stroke(); }
      }
      // polyp: chấm li ti dọc nhánh
      x.fillStyle = 'rgba(255,255,255,.85)';
      for (const [px, py] of pts) if (r() < .6) { x.beginPath(); x.arc(px + (r() - .5) * 4, py + (r() - .5) * 4, .7 + r() * .8, 0, 6.3); x.fill(); }
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
    }
    const fg = new THREE.PlaneGeometry(2.4, 2.4, 8, 8); fg.translate(0, 1.15, 0);
    { const p = fg.attributes.position; for (let k = 0; k < p.count; k++) { const u = p.getX(k) / 1.2; p.setZ(k, .22 * u * u + .05 * Math.sin(p.getY(k) * 2.1)); } fg.computeVertexNormals(); }   // hơi khum như quạt thật
    const fanM = tex => std({ map: tex, alphaTest: .4, alphaToCoverage: true, side: THREE.DoubleSide, roughness: .8 }, {
      key: 'fan',
      vb: `{ vec3 ip = vec3(instanceMatrix[3]); float h = max(0., position.y);
             transformed.z += sin(uTime*.9 + ip.x*.7 + ip.z*.5)*.06*h*h; }`,   // đung đưa theo sóng ngầm
    });
    const fans = [[], [], []], sponges = [], softs = [];
    for (let i = 0; i < 120 * Q + 20; i++) {
      const z = rr(-20, 9), y = rr(-50, -29);
      let xw = 38; for (let k = 0; k < 60; k++) { if (floorY(xw, z) < y) break; xw += .4; }   // điểm trên mặt vách ở độ cao y
      if (Math.hypot(xw - 58, y + 40, z - 7) < 4 || floorY(xw, z) > y + .5) continue;
      const kind = R();
      // màu quạt thật (đỏ thẫm, cam, tím, vàng đất); dưới nước 40 m chỉ hiện rõ khi rọi đèn
      if (kind < .48) fans[i % 3].push({ p: [xw - .25, y, z], r: [0, rr(-.35, .35), -rr(.45, 1.05)], s: rr(.6, 1.5),
        c: [[.62, .1, .14], [.78, .36, .1], [.42, .14, .46], [.68, .52, .16], [.55, .08, .2]][(i * 7) % 5].map(v => v * rr(.8, 1.05)) });
      else if (kind < .78) sponges.push({ p: [xw - .2, y, z], r: [0, 0, -.85 + rr(-.3, .3)], s: rr(.35, .75), c: [[.78, .5, .34], [.85, .62, .4], [.7, .42, .45]][i % 3] });
      else softs.push({ p: [xw - .15, y, z], r: [0, 0, -.9 + rr(-.3, .3)], s: rr(.4, .9), c: [[.95, .55, .7], [.95, .8, .5], [.8, .4, .9]][i % 3] });
    }
    fans.forEach((list, k) => list.length && tag(inst(fg, fanM(fanTexture(9137 + k * 7919)), list, g), 'quat-bien'));
    // san hô mềm (dạng cây súp lơ) bám vách: thân trong mờ, ngọn bông
    {
      const parts = [];
      const stalk = new THREE.CylinderGeometry(.05, .09, .35, 8); stalk.translate(0, .17, 0); parts.push([stalk, 0]);
      for (let k = 0; k < 9; k++) {
        const a = k / 9 * 6.28, h = .25 + R() * .2, b = new THREE.IcosahedronGeometry(.09 + R() * .05, 1);
        b.translate(Math.cos(a) * .12, h, Math.sin(a) * .12); parts.push([b, 1]);
      }
      const sg = join(parts);
      inst(sg, std({ roughness: .9 }, { key: 'soft', ...LOC, fn: 'if (vPart > .5) normal = normalize(normal + (vec3(sin(vLoc.x*160.), sin(vLoc.y*170.), sin(vLoc.z*150.)))*.35);',
        fc: 'if (vPart < .5) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.9), .45);' }), softs, g); tag(g.children[g.children.length - 1], 'san-ho-mem');
    }
    const sp = []; for (let k = 0; k <= 12; k++) { const v = k / 12; sp.push(new THREE.Vector2(.16 + .2 * Math.sin(v * 2.2) + .06 * v, v * 1.05)); }
    sp.push(new THREE.Vector2(.3, 1.08), new THREE.Vector2(.25, .7));   // mép miệng cuộn vào trong
    const sg = new THREE.LatheGeometry(sp, 22);
    inst(sg, std({ side: THREE.DoubleSide, roughness: .95 }, { key: 'barrel', v: 'varying vec3 vLoc;', vb: 'vLoc = position;',
      f: NOISE + 'varying vec3 vLoc;', fn: 'normal = normalize(normal + vec3(sin(atan(vLoc.x, vLoc.z)*13. + fb(vLoc*6.)*3.)*.18, 0., 0.) + (fb(vLoc*25.) - .5)*.5);',
      fc: 'diffuseColor.rgb *= (.82 + .18*sin(atan(vLoc.x, vLoc.z)*13. + fb(vLoc*6.)*3.))*(.7 + .5*fb(vLoc*12.)); if (dot(vLoc.xz, vLoc.xz) < .07 && vLoc.y > .7) diffuseColor.rgb *= .35;' }), sponges, g); tag(g.children[g.children.length - 1], 'hai-mien-thung');
    // cá đuối manta: thân có độ dày thật (giữa dày, mỏng dần ra mép cánh), hai vây đầu cuộn chìa ra trước miệng,
    // 5 cặp khe mang dưới bụng, lưng đen có mảng trắng hình chữ T ở vai, bụng trắng lấm tấm đốm đen
    const lead = ax => .55 - ax * .62 - ax * ax * .05, trail = ax => -.5 + ax * .42 + Math.pow(Math.max(0, ax - .55), 1.5) * .9;
    const thick = (x, z) => {
      const ax = Math.abs(x), d = Math.min(lead(ax) - z, z - trail(ax), (1 - ax) * .5);
      const body = Math.max(0, 1 - Math.pow(x / .3, 2)) * Math.max(0, 1 - Math.pow((z - .02) / .55, 2));
      return d <= 0 ? 0 : .035 * Math.sqrt(Math.min(d, .3) / .3) + .11 * Math.pow(body, .8);
    };
    const half = sign => {
      const gp = new THREE.PlaneGeometry(2, 1.6, 90, 72); gp.rotateX(-Math.PI / 2);
      const p = gp.attributes.position;
      for (let k = 0; k < p.count; k++) { const x = p.getX(k), z = p.getZ(k); p.setY(k, sign > 0 ? thick(x, z) : -thick(x, z) * .55); }
      if (sign < 0) { const ix = gp.index.array; for (let k = 0; k < ix.length; k += 3) { const t = ix[k]; ix[k] = ix[k + 1]; ix[k + 1] = t; } }
      gp.computeVertexNormals(); return gp;
    };
    const lobe = sd => {   // vây đầu: dải thịt cuộn, chìa ra trước rồi cong vào trong
      const c = tube(.2, u => [.05 * (1 - .4 * u) + .008, .022, 0, 2.2], 16, 10);
      c.rotateY(sd * .18); c.rotateX(.25); c.translate(sd * .2, -.015, .66); return c;
    };
    const mg = join([[half(1), 0], [half(-1), 1], [lobe(1), 2], [lobe(-1), 2]]);
    const mantaM = std({ roughness: .5 }, {
      key: 'manta2', v: 'attribute float aPart; varying vec3 vLoc; varying float vPart;',
      vb: `vLoc = position; vPart = aPart; float ax = abs(position.x);
           transformed.y += sin(uTime*1.15 - ax*1.5)*.42*pow(ax, 1.6) + sin(uTime*1.15)*.03;
           transformed.z += -.05*pow(ax, 2.)*sin(uTime*1.15 - ax*1.5 + 1.2);
           if (aPart > 1.5) transformed.x += sign(position.x)*sin(uTime*.7)*.02*smoothstep(.6,.76,position.z);`,
      f: NOISE + `varying vec3 vLoc; varying float vPart;
        float inside(vec2 q){
          float ax = abs(q.x), lead = .55 - ax*.62 - ax*ax*.05, trail = -.5 + ax*.42 + pow(max(0., ax - .55), 1.5)*.9;
          return step(ax, 1.) * step(trail, q.y) * step(q.y, lead);
        }`,
      fc: `{ vec2 q = vLoc.xz;
             if (vPart < 1.5 && inside(q) < .5) discard;
             if (vPart < .5 || vPart > 1.5) {   // lưng: đen bóng, hai mảng trắng ở vai, mép cánh sẫm
               float sh = smoothstep(.06,.0, abs(q.y - .2 + abs(q.x)*.32) - .09)*smoothstep(.12,.3,abs(q.x))*smoothstep(.72,.45,abs(q.x));
               vec3 c = mix(vec3(.025,.028,.032), vec3(.78,.8,.8), sh*.85*step(vPart, 1.5));
               diffuseColor.rgb = c*(.85 + .3*fb(vec3(q*14., 2.)));
             } else {           // bụng: trắng, đốm đen riêng mỗi con, mép cánh xám, khe mang, miệng
               float sp = smoothstep(.62,.66, vn(vec3(q*11., 1.)))*smoothstep(.45,.1,abs(q.x));
               float gill = 0.; for (int i = 0; i < 5; i++) { float z = .2 - float(i)*.055; gill += smoothstep(.006,.0, abs(q.y - z + (abs(q.x) - .2)*.15))*step(.15,abs(q.x))*step(abs(q.x),.27); }
               float mouth = smoothstep(.012,.0, abs(q.y - .5))*step(abs(q.x), .17);
               vec3 c = mix(vec3(.92,.92,.9), vec3(.35,.36,.38), smoothstep(.6,.95,abs(q.x)));
               c = mix(c, vec3(.05), max(max(sp*.85, gill*.7), mouth*.8));
               diffuseColor.rgb = c;
             } }`,
    });
    const manta = new THREE.Mesh(mg, mantaM); manta.scale.setScalar(2.1); manta.frustumCulled = false; g.add(tag(manta, 'ca-duoi-manta'));
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(.003, .018, .9, 6), std({ color: 0x111111 })); tail.rotation.x = Math.PI / 2; tail.position.set(0, .01, -.92); manta.add(tail);
    zn.ups.push(t => {
      const a = t * .14, c = [62.5, -38.2, -2.5];
      manta.position.set(c[0] + Math.cos(a) * 6, c[1] + Math.sin(t * .23) * .8, c[2] + Math.sin(a) * 5.5);
      manta.lookAt(c[0] + Math.cos(a + .05) * 6, manta.position.y, c[2] + Math.sin(a + .05) * 5.5);
      manta.rotateZ(-.25);
    });
    // đàn cá anthias cam hồng lượn sát vách (loài hay gặp ở vách dốc)
    {
      const fgeo = join([[tube(.1, u => [.034 * Math.pow(Math.sin(Math.PI * Math.pow(u, 1.15)), .75) + .004, .013 * Math.pow(Math.sin(Math.PI * u), .8) + .002, 0, 2.2], 20, 12), 0],
        [flat([[-.045, .003], [-.072, .028], [-.064, 0], [-.072, -.026], [-.045, -.003]]), 1],
        [flat([[-.02, .02], [.0, .03], [.025, .022]]), 2]]);
      const n = Math.round(70 * Q) + 10, ph = new Float32Array(n); for (let i = 0; i < n; i++) ph[i] = R();
      fgeo.setAttribute('aPh', new THREE.InstancedBufferAttribute(ph, 1));
      const fm = std({ roughness: .4, side: THREE.DoubleSide }, { key: 'anthias', v: LOC.v + '\nattribute float aPh;', f: LOC.f,
        vb: LOC.vb + 'transformed.x += sin(uTime*11. + aPh*6.28 - position.z*40.)*.006*smoothstep(.02,-.07,position.z);',
        fc: `diffuseColor.rgb = mix(vec3(.98,.5,.25), vec3(1.,.72,.5), smoothstep(.0,-.02,vLoc.y));
             if (vPart > .5) diffuseColor.rgb = vec3(.95,.45,.6);
             if (length(vec2(vLoc.z - .033, vLoc.y - .004)) < .005) diffuseColor.rgb = vec3(.05);` });
      const fish = new THREE.InstancedMesh(fgeo, fm, n); fish.frustumCulled = false; g.add(tag(fish, 'ca-anthias'));
      const off = []; for (let i = 0; i < n; i++) off.push([R() * 6.28, rr(.4, 2.2), rr(-1.4, 1.4), rr(.8, 1.25), rr(-.6, .6)]);
      const o = new THREE.Object3D();
      zn.ups.push(t => {
        off.forEach(([a0, r, h, sp, dx], i) => {
          const a = a0 + t * .35 * sp, cx = 55.2 + dx, cz = 1.5 + Math.sin(t * .07) * 1.5, cy = -40.5 + h;
          o.position.set(cx + Math.sin(a * .5) * .3, cy + Math.sin(t * .6 + a0) * .2, cz + Math.cos(a) * r);
          o.lookAt(cx + Math.sin((a + .05) * .5) * .3, o.position.y, cz + Math.cos(a + .05) * r);
          o.scale.setScalar(sp); o.updateMatrix(); fish.setMatrixAt(i, o.matrix);
        });
        fish.instanceMatrix.needsUpdate = true;
      });
    }
  }

  /* ================= 200 m: tầng chạng vạng, sứa và cá đèn lồng ================= */
  /* Sứa: chuông trong suốt (mép lượn sóng, 4 tuyến sinh dục hình móng ngựa, ống tỏa tia), 4 tay miệng xếp nếp và xúc tu mảnh.
     Ánh sáng: chỉ thấy khi lọt vào đèn (tán xạ trong mờ) + vòng phát sáng sinh học ở mép chuông. */
  const JELLY_V = UNI + `attribute vec4 aJ; varying vec3 vN, vW, vL; varying vec4 vJ; varying float vPulse;
    void main(){
      float pulse = pow(.5 + .5*sin(uTime*(1.1 + aJ.w) + aJ.z*20.), 3.);
      vec3 p = position; float a = atan(p.x, p.z), rim = smoothstep(.15, .42, -p.y + .42);
      p.xz *= 1. + .05*sin(a*16.)*rim*smoothstep(.3, .46, length(p.xz));           // mép chuông lượn sóng
      p.xz *= 1. - .2*pulse*rim; p.y *= 1. + .1*pulse;                                // co bóp
      vec4 w = modelMatrix*instanceMatrix*vec4(p, 1.);
      vN = normalize(mat3(modelMatrix*instanceMatrix)*normal); vW = w.xyz; vL = position; vJ = aJ; vPulse = pulse;
      gl_Position = projectionMatrix*viewMatrix*w; }`;
  const JELLY_F = UNI + `varying vec3 vN, vW, vL; varying vec4 vJ; varying float vPulse; uniform vec3 uTint, uGlowC, uGonad; uniform float uRing;
    void main(){
      vec3 V = normalize(uCam - vW); float r = length(uCam - vW), f = 1. - abs(dot(normalize(vN), V));
      float cd = dot(-V, uFwd);
      vec3 lit = uTorch*mix(smoothstep(.8,.97,cd), smoothstep(.3,.82,cd), uSub)/(1. + .008*r*r)*exp(-(uK + uS)*r*.6);
      float a = atan(vL.x, vL.z), rr = length(vL.xz);
      float canal = smoothstep(.035, .0, abs(fract(a/6.2831*16.) - .5)*rr)*.5;                 // ống tỏa tia
      float gon = smoothstep(.05,.0, abs(length(vec2(fract(a/6.2831*4.) - .5, (rr - .16)*2.)) - .17))*step(vL.y, .38)*step(.2, vL.y);
      vec3 c = uTint*(pow(f, 1.5)*2.6 + .22 + canal*.8)*lit + uGonad*gon*(lit*2. + .05);
      float ring = smoothstep(.05,.0, abs(vL.y - .03))*uRing;
      float flash = .3 + .7*pow(.5 + .5*sin(uTime*2.1 + vJ.z*40. + a*3.), 5.);
      c += uGlowC*(ring*flash*1.4 + pow(f, 3.)*.05)*exp(-(uK*.3 + uS*.6)*r);
      gl_FragColor = vec4(c, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;
  // dải mỏng rủ xuống (xúc tu, tay miệng): mỗi đoạn là 2 tấm chéo nhau nên nhìn góc nào cũng có độ dày
  const RIB_V = UNI + `attribute vec3 aO; attribute vec3 aT; varying float vA, vE; varying vec3 vW;
    void main(){ vec3 p = position; float d = aT.x, k = aT.z;
      float ph = floor(aT.y/10.)*10., sp = aT.y - ph;   // pha chung cả con sứa + lệch nhỏ từng sợi
      p.y -= d; p.x += sin(uTime*.8 - d*1.6 + ph)*.12*d*d/(k + .01) + sin(uTime*1.3 - d*3. + sp*9.)*.02*d; p.z += cos(uTime*.65 - d*1.4 + ph*1.3)*.1*d*d/(k + .01) + cos(uTime*1.1 - d*2.6 + sp*7.)*.02*d;
      p += aO*(1. - .7*d/max(k, .01))*(1. + .4*sin(d*30. + aT.y*7.));   // mép xếp nếp
      vec4 w = modelMatrix*vec4(p, 1.); vW = w.xyz; vA = 1. - smoothstep(k*.6, k, d); vE = aT.y;
      gl_Position = projectionMatrix*viewMatrix*w; }`;
  const RIB_F = UNI + `uniform vec3 uTint, uGlowC; uniform float uK2; varying float vA, vE; varying vec3 vW;
    void main(){ float r = length(uCam - vW); vec3 dir = normalize(vW - uCam); float cd = dot(dir, uFwd);
      float lit = uTorch*mix(smoothstep(.8,.97,cd), smoothstep(.3,.82,cd), uSub)/(1. + .008*r*r);
      gl_FragColor = vec4((uTint*lit*uK2 + uGlowC*.03)*vA*exp(-(uK + uS)*r*.7), 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;
  function ribbons(parent, list, tint, glow, bright) {
    // list: [{ p:[x,y,z] gốc, len, w, ph }]
    const S = 16, P = [], O = [], T = [], I = [];
    for (const rb of list) for (const side of [[1, 0, 0], [0, 0, 1]]) {
      const base = P.length / 3;
      for (let s = 0; s <= S; s++) for (const e of [-1, 1]) {
        P.push(...rb.p); O.push(side[0] * rb.w * e, 0, side[2] * rb.w * e); T.push(s / S * rb.len, rb.ph, rb.len);
      }
      for (let s = 0; s < S; s++) { const a = base + s * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aO', new THREE.Float32BufferAttribute(O, 3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(T, 3)); g.setIndex(I);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: Object.assign({ uTint: { value: new THREE.Color(...tint) }, uGlowC: { value: new THREE.Color(...glow) }, uK2: { value: bright } }, U),
      vertexShader: RIB_V, fragmentShader: RIB_F, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    m.frustumCulled = false; parent.add(m); return m;
  }
  function jellies(parent, n, tint, glow, ring, area, sizes, gonad = [.9, .5, .7], tent = 3.4) {
    const prof = [];
    for (let i = 0; i <= 20; i++) { const a = i / 20 * Math.PI * .5; prof.push(new THREE.Vector2(Math.sin(a) * .48 * (1 + .06 * Math.sin(a * 2)), .42 * Math.pow(Math.cos(a), .8))); }
    prof.push(new THREE.Vector2(.47, .0), new THREE.Vector2(.42, .03), new THREE.Vector2(.36, .1));   // màng mép cuộn vào trong
    const bell = new THREE.LatheGeometry(prof, 48);
    const aj = new Float32Array(n * 4), items = [];
    for (let i = 0; i < n; i++) { aj[i * 4 + 3] = R() * .5; aj[i * 4 + 2] = R(); items.push({ p: [rr(-area, area), rr(-area * .5, area * .5), rr(-area, area * .3)], s: rr(sizes[0], sizes[1]), r: [rr(-.25, .25), R() * 6, rr(-.25, .25)] }); }
    bell.setAttribute('aJ', new THREE.InstancedBufferAttribute(aj, 4));
    const mat = new THREE.ShaderMaterial({ uniforms: Object.assign({ uTint: { value: new THREE.Color(...tint) }, uGlowC: { value: new THREE.Color(...glow) }, uGonad: { value: new THREE.Color(...gonad) }, uRing: { value: ring } }, U),
      vertexShader: JELLY_V, fragmentShader: JELLY_F, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    const m = inst(bell, mat, items, parent);
    const tents = [], arms = [];
    const limbs = (it, i, T, A) => {
      const nt = 16;
      for (let t = 0; t < nt; t++) { const a = t / nt * 6.283; T.push({ p: [it.p[0] + Math.cos(a) * .44 * it.s, it.p[1] + .02 * it.s, it.p[2] + Math.sin(a) * .44 * it.s], len: it.s * rr(tent * .6, tent), w: .0025 * it.s + .0012, ph: i * 10 + t * .37 }); }
      for (let t = 0; t < 4; t++) { const a = t / 4 * 6.283 + .4; A.push({ p: [it.p[0] + Math.cos(a) * .05 * it.s, it.p[1] + .08 * it.s, it.p[2] + Math.sin(a) * .05 * it.s], len: it.s * rr(1.1, 1.7), w: .05 * it.s, ph: i * 10 + t * 1.7 + .5 }); }
    };
    items.forEach((it, i) => limbs(it, i, tents, arms));
    // khung xem trong thẻ: dựng riêng xúc tu và tay miệng cho đúng con sứa thứ k
    m.userData.extra = k => { const tmp = new THREE.Group(), T = [], A = []; limbs(items[k], k, T, A); ribbons(tmp, T, tint, glow, .16); ribbons(tmp, A, gonad.map(v => v * .6 + .3), glow, .1); return [...tmp.children]; };
    ribbons(parent, tents, tint, glow, .16);
    ribbons(parent, arms, gonad.map(v => v * .6 + .3), glow, .1);
    return m;
  }
  {
    const zn = zone(200); const g = zn.g;
    tag(jellies(g, mobile ? 9 : 14, [.75, .85, 1.], [.25, .65, 1.], 1, 6, [.3, .75]), 'sua');
    // cá đèn lồng: thân nhỏ sẫm bạc, hàng đốm phát sáng xanh dọc bụng
    const lg = join([[tube(1, u => [.22 * Math.pow(Math.sin(Math.PI * Math.min(1, Math.pow(u, 1.15) * 1.04)), .6) + .025, .09 * Math.pow(Math.sin(Math.PI * u), .7) + .012, 0, 2.2], 32, 14), 0],
      [flat([[-.47, .02], [-.66, .14], [-.6, 0], [-.66, -.14], [-.47, -.02]]), 1]]);
    const n = Math.round(90 * Q), ph = new Float32Array(n); for (let i = 0; i < n; i++) ph[i] = R();
    lg.setAttribute('aPh', new THREE.InstancedBufferAttribute(ph, 1));
    const lm = std({ roughness: .5, metalness: .2, side: THREE.DoubleSide }, {
      key: 'lantern', v: LOC.v + '\nattribute float aPh;', vb: LOC.vb + `transformed.x += sin(uTime*8. + aPh*6.28 - position.z*6.)*.06*smoothstep(.3,-.6,position.z);`, f: LOC.f,
      fc: `diffuseColor.rgb = mix(vec3(.32,.36,.42), vec3(.06,.07,.1), smoothstep(-.03,.06,vLoc.y)); if (vPart > .5) diffuseColor.rgb = vec3(.3);
           { float e = length(vec2(vLoc.z - .36, vLoc.y - .03)); if (e < .07) diffuseColor.rgb = e < .045 ? vec3(.01) : vec3(.6,.62,.66); }   // mắt to: đồng tử đen, viền bạc
           diffuseColor.rgb *= .85 + .3*step(.5, fract(vLoc.z*18. + vLoc.y*9.));                         // vảy bạc lấp lánh`,
      fe: `{ float row = step(abs(vLoc.y + .07 + .02*vLoc.z), .016)*step(.5, fract(vLoc.z*14.))*step(-.4, vLoc.z)*step(vLoc.z, .3);
             totalEmissiveRadiance += vec3(.25,.65,1.)*row*6.*step(vPart, .5); }`,
    });
    const fm = new THREE.InstancedMesh(lg, lm, n); fm.frustumCulled = false; g.add(tag(fm, 'ca-den-long'));
    const off = []; for (let i = 0; i < n; i++) off.push([R() * 6.28, rr(.8, 2.6), rr(-1, 1), rr(.8, 1.2)]);
    const o = new THREE.Object3D(), p = new THREE.Vector3();
    zn.ups.push(t => {
      off.forEach(([a0, r, h, sp], i) => {
        const a = a0 + t * .3 * sp, cx = -.5 + Math.sin(t * .05) * 1.2;
        p.set(cx + Math.cos(a) * r, h + Math.sin(t * .4 + a0) * .3, 3.5 + Math.sin(a) * r * .7);
        o.position.copy(p); o.lookAt(cx + Math.cos(a + .1) * r, p.y, 3.5 + Math.sin(a + .1) * r * .7); o.scale.setScalar(.07 * sp);   // dài ~8 cm như cá thật
        o.updateMatrix(); fm.setMatrixAt(i, o.matrix);
      });
      fm.instanceMatrix.needsUpdate = true;
    });
  }

  /* ================= 1.000 m: cá cần câu và sứa lược ================= */
  {
    const zn = zone(1000); const g = zn.g;
    // cá cần câu (con cái, dài ~18 cm): thân tròn đen, miệng rộng đầy răng nhọn, cần câu phát sáng
    const angler = new THREE.Group(); g.add(tag(angler, 'ca-can-cau'));
    // thân: đầu to tròn chiếm gần hết, cuống đuôi ngắn; phía trước khoét thành cái miệng há rộng (hàm dưới chìa ra)
    const body = tube(.2, u => {
      const h = u > .55 ? Math.sqrt(Math.max(0, 1 - Math.pow((u - .55) / .45, 2.4))) : Math.pow(u / .55, 1.6) * .85 + .15;
      return [.15 * h + .006, .115 * h + .005, -.008 * u, 2.1];
    }, 64, 40);
    const bp = body.attributes.position, mk = new Float32Array(bp.count);
    for (let k = 0; k < bp.count; k++) {
      let x = bp.getX(k), y = bp.getY(k), z = bp.getZ(k);
      const e = Math.pow(x / .052, 2) + Math.pow((y + .006) / .042, 2);
      if (z > .045 && e < 1) { const zz = .035 + .062 * Math.pow(e, 1.4); if (z > zz) { z = zz; mk[k] = 1 - e; } }   // lòng miệng
      if (y < -.03 && z > .05) z += .014 * Math.min(1, (z - .05) / .04);   // hàm dưới chìa ra
      bp.setXYZ(k, x, y, z);
    }
    body.setAttribute('aM', new THREE.BufferAttribute(mk, 1)); body.computeVertexNormals();
    const skinM = std({ roughness: .38 }, {
      key: 'angler', v: 'attribute float aM; varying vec3 vLoc; varying float vM;', vb: 'vLoc = position; vM = aM;', f: NOISE + 'varying vec3 vLoc; varying float vM;',
      fc: `{ float n = fb(vLoc*70.), sp = smoothstep(.72,.8, fb(vLoc*220.));
             vec3 c = mix(vec3(.012,.01,.01), vec3(.04,.028,.024), n) + vec3(.015,.012,.01)*sp;     // da nhung đen, lấm tấm gai nhỏ
             c = mix(c, mix(vec3(.12,.02,.025), vec3(.03,.005,.008), smoothstep(.1,.7,vM)), smoothstep(.0,.08,vM));   // lòng miệng đỏ sẫm
             diffuseColor.rgb = c; }`,
      fn: `normal = normalize(normal + (vec3(fb(vLoc*150.), fb(vLoc*150. + 3.), fb(vLoc*150. + 7.)) - .5)*.7*(1. - step(.01, vM)));`,
    });
    angler.add(new THREE.Mesh(body, skinM));
    // răng: kim dài cong vào trong, hàm dưới dài hơn hàm trên
    const teeth = [];
    for (let i = 0; i < 34; i++) {
      const a = i / 34 * Math.PI * 2, lower = Math.sin(a) < 0, x = Math.cos(a) * .049, y = -.006 + Math.sin(a) * .039;
      const L = (lower ? rr(1.1, 2) : rr(.6, 1.1)) * (i % 4 === 0 ? 1.4 : 1) * (Math.abs(Math.cos(a)) > .85 ? .5 : 1);
      teeth.push({ p: [x, y, lower ? .1 : .094], r: [lower ? .5 : -.4, 0, a + Math.PI / 2], s: [1, L, 1] });
    }
    inst(new THREE.ConeGeometry(.0022, .02, 5).translate(0, .01, 0), std({ color: 0xe6e0d4, roughness: .15, transparent: true, opacity: .85 }), teeth, angler);
    // cần câu: thân cong từ trán, đầu cần phát sáng
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, .075, .045), new THREE.Vector3(0, .14, .07), new THREE.Vector3(0, .15, .14), new THREE.Vector3(0, .115, .18)]);
    angler.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 24, .0025, 6), std({ color: 0x1a120c, roughness: .6 })));
    const lure = new THREE.Mesh(new THREE.SphereGeometry(.012, 16, 12), std({ color: 0x9fe8ff, emissive: 0x7fe0ff, emissiveIntensity: 5, roughness: .2 }));
    lure.position.set(0, .108, .185); angler.add(lure);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0x5fd8ff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
      map: (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.25, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })() }));
    halo.scale.setScalar(.07); lure.add(halo);
    // mắt nhỏ, vây ngực, đuôi
    const eye = new THREE.Mesh(new THREE.SphereGeometry(.006, 10, 8), std({ color: 0x0a0a0a, roughness: .1 }));
    [-1, 1].forEach(sd => { const e = eye.clone(); e.position.set(sd * .052, .05, .05); angler.add(e); });
    const finM = std({ color: 0x241812, side: THREE.DoubleSide, roughness: .6, transparent: true, opacity: .9 });
    const tailF = new THREE.Mesh(flat([[-.09, .006], [-.14, .04], [-.15, 0], [-.14, -.04], [-.09, -.006]]), finM); angler.add(tailF);
    const pect = flat([[0, 0], [-.03, .02], [-.045, 0], [-.03, -.018]]);
    const pects = [-1, 1].map(sd => { const m = new THREE.Mesh(pect, finM); m.position.set(sd * .055, -.01, .0); m.rotation.y = sd * .7; angler.add(m); return m; });
    angler.rotation.y = -.35; angler.scale.setScalar(.85);   // thân 17 cm như cá cái trưởng thành
    zn.ups.push(t => {
      angler.position.set(Math.sin(t * .2) * .02, Math.sin(t * .5) * .012, 0);
      tailF.rotation.y = Math.sin(t * 3) * .35; pects.forEach((m, i) => { m.rotation.z = Math.sin(t * 4 + i) * .4; });
      lure.material.emissiveIntensity = 4 + Math.sin(t * 1.7) * 1.5 + (Math.sin(t * 9) > .97 ? 3 : 0);
    });
    // sứa lược: thân trong suốt, 8 hàng lông tán xạ cầu vồng dưới đèn
    const combs = [];
    for (let i = 0; i < 4; i++) combs.push([rr(-1.6, 1.6), rr(-.5, 1.), rr(-2.6, -.8), rr(.04, .08), R() * 6]);   // sứa lược thật chỉ cỡ 8–15 cm
    const N = 8 * 70, cp = new Float32Array(combs.length * N * 3), ca = new Float32Array(combs.length * N * 2);
    combs.forEach(([x, y, z, s], j) => {
      for (let r = 0; r < 8; r++) for (let k = 0; k < 70; k++) {
        const a = r / 8 * 6.283, v = k / 69, th = .3 + v * 2.5, i = j * N + r * 70 + k;
        cp[i * 3] = x + Math.sin(th) * Math.cos(a) * s * .57; cp[i * 3 + 1] = y + Math.cos(th) * s; cp[i * 3 + 2] = z + Math.sin(th) * Math.sin(a) * s * .57;
        ca[i * 2] = v; ca[i * 2 + 1] = r + j * 8;
      }
    });
    const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.BufferAttribute(cp, 3)); cg.setAttribute('aC', new THREE.BufferAttribute(ca, 2));
    const cm = new THREE.Points(cg, new THREE.ShaderMaterial({
      uniforms: Object.assign({ uProj: ctx.U2.uProj }, U), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: UNI + `uniform float uProj; attribute vec2 aC; varying vec3 vC; varying float vL;
        void main(){ vec4 w = modelMatrix*vec4(position + vec3(0., sin(uTime*.4 + floor(aC.y/8.)*2.)*.05, 0.), 1.); vec4 mv = viewMatrix*w; gl_Position = projectionMatrix*mv;
          float wave = .5 + .5*sin(aC.x*28. - uTime*9. + aC.y);
          vC = .55 + .45*cos(6.2831*(aC.x*1.5 - uTime*.6 + aC.y*.13 + vec3(0., .33, .67)));   // dải cầu vồng chạy dọc
          vec3 dir = normalize(w.xyz - uCam); float r = length(w.xyz - uCam), cd = dot(dir, uFwd);
          vL = wave*uTorch*mix(smoothstep(.8,.97,cd), smoothstep(.3,.82,cd), uSub)/(1. + .02*r*r)*exp(-.05*r);
          gl_PointSize = clamp(uProj*.008/max(-mv.z, .2), 1., 7.); }`,
      fragmentShader: `varying vec3 vC; varying float vL; void main(){ float d = length(gl_PointCoord - .5); if (d > .5) discard; gl_FragColor = vec4(vC*vL*(1. - d*2.)*1.6, 1.); }`,
    }));
    cm.frustumCulled = false; g.add(cm);
    // thân sứa lược: khối trong suốt hình quả trứng, chỉ thấy viền khi lọt vào đèn
    {
      const bg = new THREE.SphereGeometry(1, 32, 24); bg.scale(.55, 1, .55);
      const ph = new Float32Array(combs.length); combs.forEach((c, j) => { ph[j] = j * 2; });
      bg.setAttribute('aPh', new THREE.InstancedBufferAttribute(ph, 1));
      const bm = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        vertexShader: UNI + `attribute float aPh; varying vec3 vN, vW, vP;
          void main(){ vec4 w = modelMatrix*instanceMatrix*vec4(position, 1.); w.y += sin(uTime*.4 + aPh)*.05;
            vN = normalize(mat3(modelMatrix*instanceMatrix)*normal); vW = w.xyz; vP = position; gl_Position = projectionMatrix*viewMatrix*w; }`,
        fragmentShader: UNI + `varying vec3 vN, vW, vP;
          void main(){ vec3 V = normalize(uCam - vW); float r = length(uCam - vW), f = 1. - abs(dot(normalize(vN), V)), cd = dot(-V, uFwd);
            float lit = uTorch*mix(smoothstep(.8,.97,cd), smoothstep(.3,.82,cd), uSub)/(1. + .02*r*r);
            float gut = smoothstep(.2,.0, length(vP.xz))*smoothstep(.9,.3,abs(vP.y));   // ruột ở giữa hơi đục
            gl_FragColor = vec4(vec3(.7,.85,.95)*(pow(f, 2.5)*.55 + .04 + gut*.08)*lit*exp(-.05*r), 1.);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }` });
      tag(inst(bg, bm, combs.map(([x, y, z, s]) => ({ p: [x, y, z], s: [s, s, s] })), g), 'sua-luoc');
    }
    tag(jellies(g, 3, [.9, .45, .55], [.2, .45, 1.], 1, 3, [.12, .2]), 'sua-vuong-mien');   // sứa vương miện đỏ, vòng sáng xanh
  }

  /* ================= 2.000 m: cá nhà táng ================= */
  {
    const zn = zone(2000); const g = zn.g;
    const L = 13;
    const prof = u => {
      // u: 0 đuôi → 1 mũi. Cuống đuôi mảnh, dẹt hai bên; thân phình dần; đầu vuông vức chiếm 1/3, mõm tròn; lưng có gù và các mấu nhỏ
      const head = sm01((u - .6) / .12), nose = 1 - Math.pow(sm01((u - .93) / .07), 1.5) * .55;
      const b = Math.pow(sm01(u / .62), 1.15);
      let h = (.26 + 2.5 * b) * (1 - head) + 2.75 * head;
      let w = (.13 + 2.05 * Math.pow(sm01(u / .6), 1.5)) * (1 - head) + 2.2 * head;
      const cap = Math.sqrt(Math.max(0, 1 - Math.pow(sm01((u - .95) / .05), 2)));   // khép kín mõm thành vòm tròn
      h *= nose * cap; w *= (.82 + .18 * nose) * cap;
      const hump = Math.exp(-Math.pow((u - .36) / .045, 2)) * .3 + [.29, .24, .19, .14].reduce((s, c) => s + Math.exp(-Math.pow((u - c) / .012, 2)) * .07 * (.4 + b), 0);
      return [Math.max(.08, h + hump), Math.max(.06, w), hump * .5 + head * .18 - (1 - b) * .25, 2 + head * 1.6 + (1 - b) * .4];
    };
    const wb = tube(L, prof, 80, 36);
    const jaw = tube(4.4, u => [.32 * Math.pow(Math.sin(Math.PI * Math.min(1, u * .9 + .1)), .6), .42 * Math.pow(Math.sin(Math.PI * Math.min(1, u * .9 + .1)), .6), 0, 2.3], 20, 16);
    jaw.translate(0, -1.32, 3.35);
    const fluke = flat([[0, .35], [.9, .55], [1.9, .15], [2.3, -.55], [1.6, -.35], [.7, -.5], [.12, -.62], [0, -.5]], 'xz');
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
    const whale = new THREE.Mesh(whaleG, whaleM); g.add(tag(whale, 'ca-nha-tang'));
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
    const vents = zn.vents = [[0, 0, 8.5], [-4.5, -3, 5.5], [3.8, -4.5, 6.5], [-1.5, 3.5, 3.5]];
    const bed = zn.bed = seabed(g, Y0, 40, 1.6, (x, z, n) => {
      const near = Math.max(...vents.map(([vx, vz]) => Math.exp(-((x - vx) ** 2 + (z - vz) ** 2) / 10)));
      const v = .08 + .08 * n;
      return [v + near * .35, v * .95 + near * .3, v * .9 + near * .12];   // bazan đen, gần miệng phun có thảm vi khuẩn vàng trắng
    }, 'vent', { h: (x, z) => .5 * Math.abs(Math.sin(x * .9 + Math.sin(z * .7) * 1.5) * Math.sin(z * .8)) });   // dung nham gối
    // ống khói: tròn xoay, bề mặt sần, có gờ
    const chM = std({ roughness: .95 }, {
      key: 'chimney', v: 'varying vec3 vLoc;', vb: 'vLoc = position;', f: NOISE + 'varying vec3 vLoc;',
      fc: `{ float n = fb(vLoc*vec3(3., 1.2, 3.)); vec3 c = mix(vec3(.05,.045,.04), vec3(.17,.15,.13), n);
             c = mix(c, vec3(.55,.3,.12), smoothstep(.55,.75, fb(vLoc*vec3(4.,1.5,4.) + 2.))*smoothstep(.2,2.,vLoc.y)*.55);   // gỉ sắt cam
             c = mix(c, vec3(.62,.38,.12), smoothstep(.62,.8, fb(vLoc*vec3(2.,6.,2.) + 4.))*.8);     // vệt lưu huỳnh, sắt
             c = mix(c, vec3(.75,.72,.6), smoothstep(.7,.85, fb(vLoc*5. + 9.))*.5);                   // đốm khoáng trắng
             diffuseColor.rgb = c; }`,
      fn: `normal = normalize(normal + (vec3(fb(vLoc*7.), fb(vLoc*7. + 3.), fb(vLoc*7. + 6.)) - .5)*.6);`,
    });
    const smokes = [];
    const spire = (h, r0, seed, mound = false) => {   // một ống khói: thân sần sùi, thu nhỏ dần, vài gờ chìa ra như mái hiên
      const prof = [], flanges = [];
      if (!mound) for (let k = 0; k < 1 + (seed % 3); k++) flanges.push(rr(.3, .85));
      for (let k = 0; k <= 40; k++) {
        const v = k / 40; let r = (mound ? r0 * Math.sqrt(Math.max(0, 1 - v * v)) : r0 * (1 - .62 * Math.pow(v, .9))) * (1 + .22 * (noise3(v * 6, seed, 2) - .5));
        for (const f of flanges) r += r0 * rr(.18, .3) * Math.exp(-Math.pow((v - f) / .025, 2));
        prof.push(new THREE.Vector2(Math.max(.05, r), v * h));
      }
      if (!mound) prof.push(new THREE.Vector2(r0 * .25, h), new THREE.Vector2(.02, h - .15));   // miệng ống lõm xuống
      const cg = new THREE.LatheGeometry(prof, 28), p = cg.attributes.position;
      for (let k = 0; k < p.count; k++) {   // nhiễu 3D: cục, u, nứt
        const x = p.getX(k), y = p.getY(k), z = p.getZ(k), rad = Math.hypot(x, z) || 1;
        const d = (noise3(x * 2.2 + seed, y * 1.4, z * 2.2) - .5) * .35 * rad + (noise3(x * 6, y * 5 + seed, z * 6) - .5) * .08;
        p.setXYZ(k, x + x / rad * d + Math.sin(y * .45 + seed) * .12, y, z + z / rad * d);
      }
      cg.computeVertexNormals(); return cg;
    };
    vents.forEach(([x, z, h], i) => {
      const base = new THREE.Group(); base.position.set(x, heightAt(bed, x, z) - .3, z); g.add(tag(base, 'ong-khoi-den'));
      // gò khoáng chất ở chân, ống chính và vài chóp phụ mọc cạnh
      const mound = new THREE.Mesh(spire(h * .2, h * .26 + .5, 50 + i, true), chM); base.add(mound);
      base.add(new THREE.Mesh(spire(h, .42 + h * .05, i * 7 + 1), chM));
      const nSub = 1 + (i % 3);
      for (let k = 0; k < nSub; k++) {
        const a = R() * 6.28, d = rr(.5, .9) * (h * .08 + .3), sh = h * rr(.35, .7), m = new THREE.Mesh(spire(sh, .22, i * 13 + k * 5 + 3), chM);
        m.position.set(Math.cos(a) * d, 0, Math.sin(a) * d); m.rotation.set(rr(-.12, .12), 0, rr(-.12, .12)); base.add(m);
        if (k === 0) smokes.push([x + Math.cos(a) * d, base.position.y + sh, z + Math.sin(a) * d]);
      }
      smokes.push([x, base.position.y + h, z]);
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
            vL = .12 + uTorch*mix(smoothstep(.8,.97,cd), smoothstep(.3,.82,cd), uSub)/(1. + .01*r*r)*exp(-(.33*.45)*r);
            vA = smoothstep(0., .05, life)*(1. - life)*.8;
            gl_PointSize = clamp(uProj*(.3 + life*3.2)/max(-mv.z, .5), 2., 220.); }`,
        fragmentShader: `varying float vA, vL; void main(){ float d = length(gl_PointCoord - .5); if (d > .5) discard;
            gl_FragColor = vec4(vec3(.34,.31,.28)*vL, vA*smoothstep(.5,.1,d)); }`,
      }));
      sm.frustumCulled = false; sm.renderOrder = 4; g.add(sm);
    }
    // giun ống khổng lồ (Riftia): mọc thành bụi dày quanh chân ống khói; ống trắng ngà hơi cong, có vân tăng trưởng,
    // chân bám bẩn nâu; ở miệng ống là cổ áo trắng và chùm mang đỏ tươi xếp lá như lông vũ
    const tubes = [], collars = [], plumes = [];
    const o3 = new THREE.Object3D(), up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), tip = new THREE.Vector3(), tan = new THREE.Vector3();
    vents.forEach(([x, z, h], j) => {
      const nc = mobile ? 2 + (j % 2) : 4 + (j % 3), mr = h * .26 + .5;   // mr: bán kính gò khoáng ở chân
      for (let c = 0; c < nc; c++) {
        const ca = R() * 6.28, cd = mr * rr(1, 1.4), cx = x + Math.cos(ca) * cd, cz = z + Math.sin(ca) * cd, nw = Math.round(rr(14, 30) * (mobile ? .6 : 1));
        for (let i = 0; i < nw; i++) {
          const a = R() * 6.28, d = Math.sqrt(R()) * .38, tx = cx + Math.cos(a) * d, tz = cz + Math.sin(a) * d, ty = heightAt(bed, tx, tz) - .08;
          const L = rr(.45, 1.5) * (1 - d * .8), lean = .1 + d * .9;
          o3.position.set(tx, ty, tz); o3.rotation.set(0, 0, 0); o3.rotateY(-a); o3.rotateZ(-lean * .5); o3.rotateY(R() * .6 - .3); o3.scale.set(1, L, 1); o3.updateMatrix();
          tubes.push({ m: o3.matrix.clone() });
          // đỉnh ống và hướng tiếp tuyến (ống uốn: x = .2*y²)
          tip.set(.2, 1, 0).applyMatrix4(o3.matrix); tan.set(.4, L, 0).normalize().applyQuaternion(o3.quaternion).normalize();
          q.setFromUnitVectors(up, tan);
          const ps = rr(.8, 1.25);
          o3.position.copy(tip); o3.quaternion.copy(q); o3.scale.setScalar(ps); o3.updateMatrix(); plumes.push({ m: o3.matrix.clone() });
          o3.scale.setScalar(1); o3.updateMatrix(); collars.push({ m: o3.matrix.clone() });
        }
      }
    });
    const instM = (geo, mat, list) => { const m = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((it, i) => m.setMatrixAt(i, it.m)); g.add(tag(m, 'giun-ong')); return m; };
    const tg = new THREE.CylinderGeometry(.048, .03, 1, 10, 14, true); tg.translate(0, .5, 0);
    { const p = tg.attributes.position; for (let k = 0; k < p.count; k++) { const y = p.getY(k); p.setX(k, p.getX(k) + .2 * y * y); } tg.computeVertexNormals(); }
    instM(tg, std({ roughness: .65, side: THREE.DoubleSide }, { key: 'tubeworm', v: 'varying vec3 vLoc;', vb: 'vLoc = position;', f: NOISE + 'varying vec3 vLoc;',
      fc: `{ vec3 c = vec3(.86,.83,.74)*(.9 + .1*sin(vLoc.y*140. + fb(vLoc*30.)*4.));                 // vân tăng trưởng
             c = mix(c, vec3(.38,.3,.2), smoothstep(.45,.0,vLoc.y)*(.5 + .5*fb(vLoc*12.)));          // chân ống bám bẩn
             diffuseColor.rgb = c; }`,
      fn: `normal = normalize(normal + vec3(0., sin(vLoc.y*140.)*.12, 0.));` }), tubes);
    const cg = new THREE.CylinderGeometry(.056, .052, .05, 12, 1, true); cg.translate(0, .01, 0);
    instM(cg, std({ color: 0xf2efe6, roughness: .5, side: THREE.DoubleSide }), collars);
    const pp = []; for (let k = 0; k <= 14; k++) { const v = k / 14; pp.push(new THREE.Vector2(.046 + .02 * Math.sin(v * Math.PI * .9) - .04 * v * v * v, v * .3)); }
    pp.push(new THREE.Vector2(.0, .3));
    const pg = new THREE.LatheGeometry(pp, 36); pg.translate(0, .02, 0);
    instM(pg, std({ roughness: .45 }, { key: 'plume', v: 'varying vec3 vLoc;', vb: `vLoc = position;
        { vec3 ip = vec3(instanceMatrix[3]); float h = position.y/.32; transformed.x += sin(uTime*1.4 + ip.x*3. + ip.z*2.)*.012*h*h; transformed.xz *= 1. + .06*sin(uTime*.9 + ip.x*5.)*h; }`,
      f: 'varying vec3 vLoc;',
      fc: `{ float a = atan(vLoc.x, vLoc.z), lam = abs(fract(a/6.2831*30.) - .5)*2.;          // 30 lá mang xếp quanh
             diffuseColor.rgb = mix(vec3(.55,.02,.04), vec3(.95,.1,.12), smoothstep(.9,.2,lam))*(.75 + .25*smoothstep(.0,.3,vLoc.y)); }`,
      fn: `{ float a = atan(vLoc.x, vLoc.z); normal = normalize(normal + (viewMatrix*vec4(cos(a)*sin(a*30.)*.5, 0., -sin(a)*sin(a*30.)*.5, 0.)).xyz); }` }), plumes);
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
    g.add(tag(new THREE.Mesh(hull(1), hullM), 'titanic'), tag(new THREE.Mesh(hull(-1), hullM), 'titanic'));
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
    g.add(tag(new THREE.Mesh(deck(.5, 37, 0), deckM), 'titanic'), tag(new THREE.Mesh(deck(37, 64, -3), deckM), 'titanic'));
    // vách ngăn giữa hai boong
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(B(37) * 2, 3), hullM); wall.position.set(0, -1.5, -37); g.add(tag(wall, 'titanic'));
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
    tag(inst(pg, railM, posts, g), 'titanic');
    tag(inst(new THREE.BoxGeometry(.05, .05, 1), railM, rails, g), 'titanic');
    // nhũ gỉ rủ xuống từ lan can và mép boong
    const rust = [];
    for (let i = 0; i < 520 * Q + 120; i++) {
      const onRail = R() < .45, s = rr(.8, 36), sd = R() < .5 ? -1 : 1;
      if (onRail) rust.push({ p: [sd * (B(s) - .15), rr(.3, 1.1), -s], s: [1, rr(.06, .3), 1] });
      else { const v = rr(0, 1); rust.push({ p: [sd * (B(s) * (.86 + .14 * v) + .05), -v * 5, -s], s: [rr(1, 2.2), rr(.2, 1.3), rr(1, 2.2)] }); }
    }
    const rg = new THREE.ConeGeometry(.05, 1, 6); rg.rotateX(Math.PI); rg.translate(0, -.5, 0);
    tag(inst(rg, std({ color: 0x9a4a1c, roughness: .9 }, { key: 'rusticle', fn: 'normal = normalize(normal + vec3(sin(vViewPosition.y*90.)*.3, 0., 0.));' }), rust, g), 'nhu-gi');
    // tời neo, cọc buộc dây, cột cẩu neo, cột buồm trước đổ xuống boong
    const ironM = std({ color: 0x3a2418, roughness: .85 }, { key: 'iron', f: NOISE, fc: 'diffuseColor.rgb *= .7 + .6*fb(vViewPosition*2.);' });
    [[-2.2, -9], [2.2, -9], [0, -13]].forEach(([x, z]) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(.45, .55, .7, 16), ironM); c.position.set(x, .35, z); g.add(c); });
    [[-4, -16], [4, -16], [-6.5, -24], [6.5, -24]].forEach(([x, z]) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(.18, .2, .6, 10), ironM); c.position.set(x, .3, z); g.add(c); });
    const crane = new THREE.Group(); crane.position.set(0, 0, -4.5); g.add(tag(crane, 'titanic'));
    { const m = new THREE.Mesh(new THREE.CylinderGeometry(.18, .25, 2.6, 10), ironM); m.position.y = 1.3; crane.add(m); }
    const jib = new THREE.Mesh(new THREE.BoxGeometry(.22, .22, 3.2), ironM); jib.position.set(0, 2.4, 1.2); jib.rotation.x = .35; crane.add(jib);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(.32, .42, 28, 12), ironM); mast.position.set(1.2, 2.2, -27); mast.rotation.set(Math.PI / 2 - .12, 0, .05); g.add(tag(mast, 'titanic'));
    // neo bên mạn trái gần mũi
    const anchor = new THREE.Group(); anchor.position.set(B(8) + .25, -4.2, -8); anchor.rotation.y = .1; g.add(tag(anchor, 'titanic'));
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
    const bed = zn.bed = seabed(g, Y0, 45, .5, (x, z, n) => { const v = .27 + .08 * n; return [v * 1.12, v * .98, v * .78]; }, 'abyss', {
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
    tag(inst(ng, std({ color: 0x15110e, roughness: .6, metalness: .2 }), nod, g), 'quang-mangan');
    // heo biển: thân hồng trong mờ, chân ống bên dưới, 2 cặp gai trên lưng
    const pigParts = [[tube(.16, u => [.075 * Math.pow(Math.sin(Math.PI * Math.pow(u, .9)), .45) + .012, .082 * Math.pow(Math.sin(Math.PI * u), .4) + .012, .004 * u, 2.2], 28, 20), 0]];   // thân mập tròn
    for (let i = 0; i < 5; i++) for (const sd of [-1, 1]) { const c = new THREE.CylinderGeometry(.006, .011, .03, 8); c.rotateZ(sd * .45); c.translate(sd * .036, -.04, .05 - i * .025); pigParts.push([c, 1]); }
    for (const [x, z, L] of [[.016, .045, .075], [-.016, .045, .075], [.013, .022, .04], [-.013, .022, .04]]) { const c = new THREE.ConeGeometry(.008, L, 8); c.translate(0, L / 2, 0); c.rotateX(.45); c.rotateZ(-x * 14); c.translate(x, .04, z); pigParts.push([c, 2]); }
    const pigG = join(pigParts);
    const pigM = std({ roughness: .25, transparent: true, opacity: .88 }, { key: 'seapig', ...LOC, f: NOISE + LOC.f,
      vb: LOC.vb + 'if (aPart > .5 && aPart < 1.5) transformed.z += sin(uTime*2. + position.z*60.)*.006;',
      fc: 'diffuseColor.rgb = mix(vec3(.55,.2,.27), vec3(.72,.4,.45), smoothstep(-.03,.05,vLoc.y))*(.85 + .3*fb(vLoc*60.)); if (vPart > .5) diffuseColor.rgb = vec3(.68,.33,.4);' });
    const pigs = []; for (let i = 0; i < 9; i++) pigs.push({ x: rr(-1.6, 1.4), z: rr(-4.6, -2.4), a: R() * 6.28, s: rr(.8, 1.05) });
    const pigI = new THREE.InstancedMesh(pigG, pigM, pigs.length); g.add(tag(pigI, 'heo-bien'));
    const o = new THREE.Object3D();
    zn.ups.push((t, dt) => {
      pigs.forEach((p, i) => {
        p.a += Math.sin(t * .1 + i) * dt * .1; p.x += Math.sin(p.a) * dt * .02; p.z += Math.cos(p.a) * dt * .02;
        o.position.set(p.x, heightAt(bed, p.x, p.z) + .06 * p.s, p.z); o.rotation.set(Math.sin(t * 2 + i) * .03, p.a, 0); o.scale.setScalar(p.s); o.updateMatrix(); pigI.setMatrixAt(i, o.matrix);
      });
      pigI.instanceMatrix.needsUpdate = true;
    });
    // cá ba chân (Bathypterois grallator): thân thon màu nâu xám, miệng rộng, mắt tí hon; đứng trên 2 tia vây bụng và
    // tia dưới vây đuôi dài như cà kheo, quay mặt vào dòng nước; vây ngực là chùm tia dài vươn ra trước như ăng-ten
    const tri = (x, z, rot) => {
      const f = new THREE.Group(), y = heightAt(bed, x, z); f.position.set(x, y, z); f.rotation.y = rot; f.scale.setScalar(1.05); g.add(tag(f, 'ca-ba-chan'));
      const fishM = std({ roughness: .35, metalness: .15, side: THREE.DoubleSide }, { key: 'tripod2', ...LOC, f: NOISE + LOC.f,
        fc: `{ vec3 c = mix(vec3(.42,.38,.36), vec3(.16,.14,.14), smoothstep(-.012,.016,vLoc.y))*(.85 + .3*fb(vLoc*90.));
               c = mix(c, vec3(.55,.52,.5), smoothstep(.003,.0,abs(vLoc.y - .002))*.4);                          // đường bên
               if (length(vec2(vLoc.z - .118, vLoc.y - .01)) < .0035 && abs(vLoc.x) > .006) c = vec3(.01);      // mắt nhỏ
               if (vLoc.z > .118 && vLoc.y < -.002 && vLoc.y > -.008) c *= .3;                                  // khe miệng
               if (vPart > .5) c = vec3(.22,.2,.2)*(.8 + .2*sin(vLoc.z*600.));
               diffuseColor.rgb = c; diffuseColor.a = vPart > .5 ? .85 : 1.; }` });
      const body = tube(.28, u => [.04 * Math.pow(Math.sin(Math.PI * Math.pow(u, 1.25)), .65) + .005, .028 * Math.pow(Math.sin(Math.PI * Math.pow(u, 1.1)), .75) + .003, .004 * u, 2.3], 40, 16);
      const fin = (pts) => flat(pts);
      const fg = join([[body, 0],
        [fin([[.02, .03], [.035, .055], [.0, .06], [-.03, .045], [-.04, .025]]), 1],          // vây lưng
        [fin([[-.07, -.02], [-.08, -.035], [-.11, -.03], [-.11, -.012]]), 1],                // vây hậu môn
        [fin([[-.13, .004], [-.17, .03], [-.165, .0], [-.13, -.004]]), 1]]);                 // vây đuôi (thùy trên)
      const b = new THREE.Mesh(fg, fishM); b.position.set(0, .3, 0); f.add(b);
      const rayM = std({ color: 0x6e6a68, roughness: .5 });
      const ray = (pts, r = .0022) => { const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))); f.add(new THREE.Mesh(new THREE.TubeGeometry(c, 16, r, 5), rayM)); };
      ray([[.012, .285, .03], [.03, .15, .05], [.06, .01, .07], [.07, 0, .075]]);           // 2 tia vây bụng
      ray([[-.012, .285, .03], [-.03, .15, .05], [-.06, .01, .07], [-.07, 0, .075]]);
      ray([[0, .29, -.15], [0, .2, -.2], [0, .05, -.24], [0, 0, -.25]], .0026);             // tia dưới vây đuôi
      const ant = [];
      for (const sd of [-1, 1]) for (let k = 0; k < 4; k++) ant.push([[sd * .015, .305, .07], [sd * (.05 + k * .02), .33 + k * .012, .17], [sd * (.09 + k * .035), .36 + k * .02, .27 + k * .01]]);
      ant.forEach(p => ray(p, .0011));                                                       // vây ngực như chùm ăng-ten
    };
    tri(-1, -3.3, .9); tri(1.2, -4.4, .6); tri(-.3, -6.5, .7);
    // sao biển giòn: đĩa giữa hình ngũ giác, 5 tay dài mảnh chia đốt, cong lượn và ngoe nguẩy chậm
    const bs = [];
    for (let i = 0; i < 26 * Q + 6; i++) { const x = rr(-8, 8), z = rr(-10, 3); bs.push({ p: [x, heightAt(bed, x, z) + .006, z], r: [0, R() * 6, 0], s: rr(.8, 1.4) }); }
    const arms = [];
    for (let k = 0; k < 5; k++) {
      const a = k / 5 * 6.283, w = (R() - .5) * 1.4, pts = [];
      for (let j = 0; j <= 6; j++) { const r = .012 + j / 6 * .15, aa = a + w * Math.sin(j / 6 * 2.2) * .5 + (j > 3 ? (R() - .5) * .3 : 0); pts.push(new THREE.Vector3(Math.cos(aa) * r, .004 * Math.sin(j) + .002, Math.sin(aa) * r)); }
      const tg = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 30, .004, 5), p = tg.attributes.position;
      for (let v = 0; v < p.count; v++) { const r = Math.hypot(p.getX(v), p.getZ(v)), sc = 1 - .7 * r / .17; const cx = pts[0].x, cz = pts[0].z; p.setY(v, p.getY(v) * sc); }
      tg.computeVertexNormals(); arms.push([tg, 1]);
    }
    { const d = new THREE.CylinderGeometry(.017, .019, .007, 5); d.rotateY(Math.PI / 10); arms.push([d, 0]); }
    inst(join(arms), std({ roughness: .6 }, { key: 'brittle', ...LOC, f: NOISE + LOC.f,
      vb: LOC.vb + `{ float r = length(position.xz); vec3 ip = vec3(instanceMatrix[3]);
              float a = sin(uTime*.5 + ip.x*3. + atan(position.z, position.x)*2.)*.35*r*r/.03;
              transformed.xz = mat2(cos(a), -sin(a), sin(a), cos(a))*transformed.xz; }`,
      fc: `{ float r = length(vLoc.xz);
             vec3 c = mix(vec3(.78,.66,.52), vec3(.62,.46,.34), .5 + .5*sin(r*260.));      // đốt tay xen màu
             if (vPart < .5) c = mix(vec3(.72,.58,.45), vec3(.5,.36,.27), smoothstep(.006,.016,r))*(.85 + .3*fb(vLoc*300.));
             diffuseColor.rgb = c; }`,
      fn: `normal = normalize(normal + vec3(sin(length(vLoc.xz)*260.)*.25, 0., 0.));` }), bs, g); tag(g.children[g.children.length - 1], 'sao-bien-gion');
  }

  /* ================= 8.300 m: cá ốc quanh máy thả mồi ================= */
  {
    const zn = zone(8300); const g = zn.g, Y0 = -1.5;
    const bed = zn.bed = seabed(g, Y0, 40, 1.4, (x, z, n) => { const v = .3 + .1 * n; return [v * 1.08, v * .98, v * .85]; }, 'trench', { h: (x, z) => -z * .15 });
    // máy thả mồi (kiểu lander của các đoàn lặn rãnh Mariana): khung nhôm xám bám bùn, khối phao xốp vàng,
    // hai quả cầu kính nổi trong vỏ mũ cam, ống máy quay bằng titan có mắt kính và đèn, tay đòn treo túi mồi
    const lander = new THREE.Group(); lander.position.set(0, heightAt(bed, 0, 0), 0); g.add(tag(lander, 'may-tha-moi'));
    const alu = std({ color: 0x8d9296, roughness: .55, metalness: .35 }, { key: 'landerAlu', f: NOISE,
      fc: 'diffuseColor.rgb *= .78 + .3*fb(vWPos*9.); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42,.38,.3), smoothstep(.25,.0, vWPos.y - ' + (heightAt(bed, 0, 0) + g.position.y).toFixed(3) + ')*.7);' });   // chân khung lấm bùn
    const foam = std({ color: 0xd6a21c, roughness: .8 }, { key: 'landerFoam', f: NOISE, fc: 'diffuseColor.rgb *= .8 + .25*fb(vWPos*6.);' });
    const org = std({ color: 0xd2531a, roughness: .45 }), ti = std({ color: 0x6a7075, roughness: .35, metalness: .55 }), glass = std({ color: 0x05080a, roughness: .05, metalness: .2 });
    const bar = (a, b, r = .022) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), m = new THREE.Mesh(new THREE.BoxGeometry(r * 2, A.distanceTo(B), r * 2), alu); m.position.copy(A).add(B).multiplyScalar(.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()); lander.add(m); };
    const c = [[-.55, -.55], [.55, -.55], [.55, .55], [-.55, .55]];
    c.forEach(([x, z], i) => { const [x2, z2] = c[(i + 1) % 4]; bar([x, 0, z], [x * .75, 1.5, z * .75]); bar([x, .06, z], [x2, .06, z2]); bar([x * .88, .8, z * .88], [x2 * .88, .8, z2 * .88], .015); bar([x * .75, 1.5, z * .75], [x2 * .75, 1.5, z2 * .75]);
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(.09, .1, .025, 12), alu); pad.position.set(x, .01, z); lander.add(pad); });
    const fb1 = new THREE.Mesh(new THREE.BoxGeometry(.9, .32, .62, 1, 1, 1), foam); fb1.position.set(0, 1.68, 0); lander.add(fb1);   // khối phao xốp
    for (const sd of [-1, 1]) {   // cầu kính nổi trong mũ bảo vệ
      const hat = new THREE.Mesh(new THREE.SphereGeometry(.2, 20, 12, 0, Math.PI * 2, 0, Math.PI * .55), org); hat.position.set(sd * .3, 1.86, 0); lander.add(hat);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(.19, .015, 6, 24), org); rim.rotation.x = Math.PI / 2; rim.position.set(sd * .3, 1.82, 0); lander.add(rim);
    }
    const cam = new THREE.Mesh(new THREE.CylinderGeometry(.065, .065, .42, 18), ti); cam.rotation.x = Math.PI / 2; cam.position.set(0, .95, .38); lander.add(cam);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(.045, .045, .02, 18), glass); lens.rotation.x = Math.PI / 2; lens.position.set(0, .95, .6); lander.add(lens);
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, .2, 12), ti); lamp.rotation.x = Math.PI / 2; lamp.position.set(.2, 1.1, .4); lander.add(lamp);
    const led = new THREE.Mesh(new THREE.CircleGeometry(.032, 14), new THREE.MeshBasicMaterial({ color: 0x9ab0b8 })); led.position.set(.2, 1.1, .502); lander.add(led);
    bar([0, .8, .5], [0, .8, 1.05], .012); bar([0, .8, 1.05], [0, .64, 1.05], .004);   // tay đòn và dây treo mồi
    // túi mồi: lưới nilon thắt miệng, bên trong là cá thu cắt khúc (mặt cắt hồng, da bạc)
    const bg = new THREE.SphereGeometry(.16, 28, 20), bgp = bg.attributes.position;
    for (let k = 0; k < bgp.count; k++) { const x = bgp.getX(k), y = bgp.getY(k), z = bgp.getZ(k), f = (.82 + .35 * noise3(x * 14, y * 14, z * 14)) * (1 - .55 * Math.max(0, y / .16 - .55)); bgp.setXYZ(k, x * f, y, z * f); }
    bg.computeVertexNormals();
    const bait = new THREE.Mesh(bg, std({ roughness: .45 }, { key: 'bait', f: NOISE + 'varying vec3 vLoc;', v: 'varying vec3 vLoc;', vb: 'vLoc = position;',
      fc: `{ float n = fb(vLoc*38.), cut = smoothstep(.45,.6, fb(vLoc*22. + 3.));
             vec3 c = mix(vec3(.62,.64,.66)*(.7 + .5*n), vec3(.72,.42,.4)*(.8 + .3*n), cut);        // da bạc / thịt hồng
             c *= .55 + .45*smoothstep(.0,.3, fb(vLoc*60.));                                        // kẽ hở giữa các khúc cá
             float a = atan(vLoc.x, vLoc.z)*3.18, u = fract(a + vLoc.y*28.), w = fract(a - vLoc.y*28.);
             float net = 1. - smoothstep(.05,.11, min(min(u, 1. - u), min(w, 1. - w)));            // mắt lưới hình thoi
             diffuseColor.rgb = mix(c, vec3(.1,.16,.12), net*.9); }` }));
    bait.scale.set(1, 1.3, 1); bait.position.set(0, .48, 1.05); lander.add(bait);
    // cá ốc Mariana (Pseudoliparis swirei, ~22 cm): đầu to tròn, thân như nòng nọc, da hồng trong mờ thấy cả gan ruột,
    // vây lưng và vây hậu môn chạy dài nối liền vây đuôi, vây ngực to xòe như cánh; không có vảy
    const sf = join([
      [tube(.22, u => {
        const head = u > .62 ? Math.sqrt(Math.max(0, 1 - Math.pow((u - .62) / .38, 2.2))) : Math.pow(u / .62, 1.3);
        return [.07 * head + .006 * (1 - u) + .003, .056 * head * (.6 + .4 * Math.min(1, u * 1.6)) + .003, -.006 * (1 - u), 2.1];
      }, 56, 24), 0],
      [flat([[-.11, .004], [-.09, .02], [-.03, .03], [.02, .04], [.035, .036], [.03, .02], [-.11, .0]]), 1],
      [flat([[-.11, -.004], [-.08, -.02], [-.02, -.028], [.015, -.03], [.02, -.022], [-.11, -.0]]), 1],
      [flat([[0, 0], [-.035, .03], [-.055, .012], [-.06, -.012], [-.04, -.03]], 'yz', [.03, -.018, .045]), 2],
      [flat([[0, 0], [-.035, .03], [-.055, .012], [-.06, -.012], [-.04, -.03]], 'yz', [-.03, -.018, .045]), 2],
    ]);
    { const ph = new Float32Array(9); for (let i = 0; i < 9; i++) ph[i] = R(); sf.setAttribute('aPh', new THREE.InstancedBufferAttribute(ph, 1)); }
    const sfM = std({ roughness: .22, transparent: true, opacity: .86, side: THREE.DoubleSide }, {
      key: 'snail2', v: LOC.v + '\nattribute float aPh;', f: NOISE + LOC.f,
      vb: LOC.vb + `{ float tail = smoothstep(.06,-.11,position.z);
              transformed.x += sin(uTime*2.6 + aPh*6.28 - position.z*30.)*.02*tail*tail;          // uốn đuôi chậm, mềm
              if (aPart > 1.5) transformed.x += sign(position.x)*sin(uTime*4. + aPh*6.)*.012*smoothstep(.04,-.02,position.z); }`,
      fc: `{ float th = smoothstep(.0,.05,abs(vLoc.y)) + smoothstep(.02,.055,abs(vLoc.x));
             vec3 c = mix(vec3(.74,.48,.5), vec3(.62,.3,.36), clamp(th, 0., 1.));
             c = mix(c, vec3(.52,.27,.25), smoothstep(.022,.0, length((vLoc - vec3(0.,-.012,.035))*vec3(1.,1.3,.65)) - .014)*.55);   // gan ruột thấy qua da
             c *= .93 + .07*fb(vLoc*120.);
             if (length(vec2(vLoc.z - .088, vLoc.y - .018)) < .0055 && abs(vLoc.x) > .012 && vPart < .5) c = vec3(.04);    // mắt nhỏ
             if (vPart > .5) c = vec3(.72,.5,.54)*(.85 + .15*sin(vLoc.z*700.));       // vây có tia mảnh
             diffuseColor.rgb = c; diffuseColor.a = vPart > .5 ? .55 : .9; }`,
    });
    const sfI = new THREE.InstancedMesh(sf, sfM, 9); sfI.frustumCulled = false; g.add(tag(sfI, 'ca-oc'));
    // tôm amphipod bu quanh túi mồi
    const n = mobile ? 120 : 260, amp = new THREE.InstancedMesh(amphipodGeo(), amphM(), n);
    amp.frustumCulled = false; g.add(tag(amp, 'tom-amphipod'));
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
    const bed = zn.bed = seabed(g, Y0, 40, .35, (x, z, n) => { const v = .33 + .06 * n; return [v * 1.08, v * .97, v * .8]; }, 'deepest', {
      fc: `{ vec2 h = cel(vWPos.xz*1.3 + fb(vWPos*.8)*1.5); diffuseColor.rgb *= .95 + .05*smoothstep(.0,.25,h.y); diffuseColor.rgb *= .85 + .3*fb(vWPos*3.); }`,
    });
    // tôm amphipod bò trên bùn
    const n = mobile ? 50 : 110, items = [];
    for (let i = 0; i < n; i++) { const x = rr(-1.6, 1.6), z = rr(-3.4, -.7); items.push({ p: [x, heightAt(bed, x, z) + .006, z], r: [0, R() * 6, rr(-.2, .2)], s: rr(1.1, 1.9) }); }
    tag(inst(amphipodGeo(), amphM(), items, g), 'tom-amphipod');
    // hải sâm bơi trong mờ (tím nhạt)
    const cuke = new THREE.Mesh(tube(.25, u => [.07 * Math.pow(Math.sin(Math.PI * u), .5) + .01, .09 * Math.pow(Math.sin(Math.PI * u), .5) + .01, 0, 2], 20, 16),
      std({ color: 0xd090c0, roughness: .2, transparent: true, opacity: .8, emissive: 0x401838 }));
    g.add(tag(cuke, 'hai-sam-boi'));
    // túi ni-lông nhàu
    const bagG = new THREE.PlaneGeometry(.35, .45, 14, 14), bp = bagG.attributes.position;
    for (let k = 0; k < bp.count; k++) bp.setZ(k, (noise3(bp.getX(k) * 9, bp.getY(k) * 9, 3) - .5) * .12);
    bagG.computeVertexNormals();
    const bag = new THREE.Mesh(bagG, std({ color: 0xf4f4f0, roughness: .3, side: THREE.DoubleSide, transparent: true, opacity: .8 }));
    bag.rotation.set(-Math.PI / 2 + .25, 0, .6); bag.position.set(1, heightAt(bed, 1, -2.4) + .05, -2.4); g.add(tag(bag, 'tui-nilon'));
    zn.ups.push(t => { cuke.position.set(-.55 + Math.sin(t * .05) * .3, -.65 + Math.sin(t * .4) * .06, -1.9); cuke.rotation.set(.3, t * .05, Math.sin(t * .8) * .05); });
  }

  /* ================= gần mặt biển và rạn san hô (thêm sinh vật) ================= */
  {
    const zn = zone(0, 0, 0); zn.y = -8; const g = zn.g;
    // cá heo mũi chai: đàn 3 con lướt ngang ngay dưới mặt nước, vẫy đuôi lên xuống
    {
      const f = fishX({ key: 'dolphin', L: 2.5, n: 3, vertical: true, speed: 3.2, k: 3, amp: .06, bendFrom: .1, rough: .35, metal: .05, flap: 1.2,
        prof: u => { const m = Math.pow(Math.sin(Math.PI * Math.min(1, u / .92)), .6), b = u > .88 ? .042 * (1 - (u - .88) / .12 * .5) : 0;
          return [.19 * m + b + .012, .16 * m + b * .9 + .01, .022 * Math.exp(-Math.pow((u - .84) / .04, 2)) - (u > .88 ? .03 : 0), 2.1]; },
        fins: [[[.04, .09], [-.03, .21], [-.1, .2], [-.08, .09]]],
        flukes: [[0, -.45], [.1, -.5], [.2, -.6], [.12, -.585], [0, -.545]],
        pect: { pts: [[0, 0], [.1, -.05], [.15, -.13], [.05, -.07]], x: .07, y: -.05, z: .23, droop: .55 },
        fc: `vec3 belly = vec3(.86,.86,.85), flank = vec3(.5,.54,.58), back = vec3(.24,.27,.31);
             vec3 c = mix(belly, flank, smoothstep(-.07,-.01, q.y + .01*sin(q.z*9.)));
             c = mix(c, back, smoothstep(.0,.08, q.y + .025*sin(q.z*6. + 1.)));
             if (vPart > .5) c = back*.9;
             if (length(vec2(q.z - .385, q.y - .005)) < .009 && abs(q.x) > .03) c = vec3(.02);
             diffuseColor.rgb = c*(.92 + .08*fb(vLoc*8.));` });
      swim(zn, g, f, (i, t, out) => out.set(-38 + ((t * 2.6 + i * 2.2) % 78), -2.6 + i * .7 + Math.sin(t * .9 + i * 2) * .45, 13 + i * 1.8 + Math.sin(t * .2 + i) * .5), 'ca-heo');
    }
    // cá mập vây đen: một con tuần tra vòng quanh rạn
    {
      const f = fishX({ key: 'blacktip', L: 1.5, n: 1, speed: 3, k: 4, amp: .1, rough: .55,
        prof: u => { const m = Math.pow(Math.sin(Math.PI * Math.min(1, u / .97)), .62); return [.15 * m + .012, .14 * m + .01, -.012 * Math.max(0, u - .8), 2.15]; },
        fins: [[[.08, .07], [-.02, .21], [-.07, .19], [-.09, .07]], [[-.3, .045], [-.33, .085], [-.36, .04]], [[-.3, -.045], [-.33, -.08], [-.36, -.04]]],
        tail: [[-.45, .02], [-.6, .22], [-.62, .19], [-.54, .02], [-.59, -.11], [-.56, -.12], [-.46, -.02]],
        pect: { pts: [[0, .02], [.17, -.1], [.2, -.17], [.05, -.07]], x: .06, y: -.05, z: .17, droop: .3 },
        fc: `vec3 c = mix(vec3(.9,.9,.88), vec3(.5,.47,.42), smoothstep(-.03,.02, q.y));
             float gill = 0.; for (int i = 0; i < 5; i++) gill += smoothstep(.003,.0, abs(q.z - .3 + float(i)*.016))*step(abs(q.y), .045);
             c = mix(c, vec3(.2), gill*step(.05, abs(q.x)));
             float tip = 0.;
             if (vPart > .5 && vPart < 1.5 && q.y > .15) tip = 1.;                       // chóp vây lưng đen
             if (vPart > 3.5 && (q.y < -.075 || (q.y > .14))) tip = 1.;                  // chóp đuôi
             if (vPart > 1.5 && vPart < 3.5 && abs(q.x) > .16) tip = 1.;
             c = mix(c, vec3(.03), tip);
             if (length(vec2(q.z - .4, q.y - .03)) < .01 && abs(q.x) > .03) c = vec3(.02);
             diffuseColor.rgb = c*(.9 + .1*fb(vLoc*30.));` });
      swim(zn, g, f, (i, t, out) => { const a = t * .1; return out.set(Math.cos(a) * 9, -9.6 + Math.sin(t * .23) * .6, Math.sin(a) * 8); }, 'ca-map-vay-den');
    }
    const onReef = (x, z) => [x, floorY(x, z), z];
    // trai tai tượng: vỏ gợn sóng sâu, màng áo xanh tím lấp lánh phơi ra nắng
    {
      const shell = new THREE.SphereGeometry(1, 40, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
      { const p = shell.attributes.position; for (let k = 0; k < p.count; k++) { const x = p.getX(k), z = p.getZ(k), a = Math.atan2(z, x), r = 1 + .12 * Math.cos(a * 7) * Math.min(1, -p.getY(k) * 3 + .2); p.setXYZ(k, x * r, p.getY(k), z * r); } }
      shell.scale(.5, .22, .3); shell.computeVertexNormals();
      const mant = new THREE.CircleGeometry(1, 48); mant.rotateX(-Math.PI / 2);
      { const p = mant.attributes.position; for (let k = 0; k < p.count; k++) { const x = p.getX(k), z = p.getZ(k), a = Math.atan2(z, x), d = Math.hypot(x, z); p.setXYZ(k, x * (1 + .1 * Math.cos(a * 7)), .06 * (1 - d * d) + .02 * Math.sin(a * 14) * d, z * (1 + .1 * Math.cos(a * 7))); } }
      mant.scale(.52, 1, .27); mant.computeVertexNormals();
      const geo = join([[shell, 0], [mant, 1]]);
      const items = [[2.6, 6.4, .3], [-1.3, 8, 2.1], [4.2, 3.6, 1.2]].map(([x, z, r]) => ({ p: onReef(x, z).map((v, k) => k === 1 ? v + .07 : v), r: [rr(-.25, .25), r, rr(-.2, .2)], s: rr(.5, .8) }));
      tag(inst(geo, std({ roughness: .4, side: THREE.DoubleSide }, { key: 'clam', ...LOC, f: NOISE + LOC.f,
        fc: `{ vec3 c;
               if (vPart < .5) { float a = atan(vLoc.z, vLoc.x); c = vec3(.78,.75,.66)*(.75 + .25*cos(a*7.)) *(.8 + .3*fb(vLoc*20.)); }
               else { float n = fb(vLoc*14.), sp = smoothstep(.66,.72, fb(vLoc*40.));
                      c = mix(vec3(.05,.25,.55), vec3(.1,.6,.55), n); c = mix(c, vec3(.55,.85,.95), sp);
                      c = mix(c, vec3(.02,.05,.08), smoothstep(.03,.0, abs(vLoc.z))*smoothstep(.3,.1,abs(vLoc.x))); }
               diffuseColor.rgb = c; }`,
        fe: `if (vPart > .5) totalEmissiveRadiance += diffuseColor.rgb*.12;` }), items, g), 'trai-khong-lo');
    }
    // cầu gai đen: thân tròn nhỏ, gai dài mảnh toả mọi hướng
    {
      const parts = [[new THREE.SphereGeometry(.05, 14, 10), 0]];
      for (let k = 0; k < 70; k++) {
        const y = 1 - (k + .5) / 70 * 1.6, r = Math.sqrt(Math.max(0, 1 - y * y)), a = k * 2.399, dir = new THREE.Vector3(Math.cos(a) * r, Math.max(-.3, y), Math.sin(a) * r).normalize();
        const c = new THREE.ConeGeometry(.0035, rr(.14, .26), 4); c.translate(0, c.parameters.height / 2 + .04, 0);
        c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir)); parts.push([c, 1]);
      }
      const geo = join(parts), items = [];
      for (let i = 0; i < 16; i++) { const a = R() * 6.28, d = rr(3, 9), x = Math.cos(a) * d, z = Math.sin(a) * d; if (Math.hypot(x - 5, z - 12) < 3) continue; items.push({ p: onReef(x, z).map((v, k) => k === 1 ? v + .03 : v), r: [rr(-.2, .2), R() * 6, 0], s: rr(.8, 1.3) }); }
      tag(inst(geo, std({ roughness: .5 }, { key: 'urchin', ...LOC, fc: 'diffuseColor.rgb = vPart < .5 ? vec3(.05,.04,.06) : mix(vec3(.06,.05,.08), vec3(.25,.18,.3), smoothstep(.04,.25,length(vLoc)));',
        vb: LOC.vb + '{ vec3 ip = vec3(instanceMatrix[3]); if (aPart > .5) transformed.xz += sin(uTime*.7 + ip.x*5.)*.01*length(position); }' }), items, g), 'cau-gai');
    }
    // cá lịch (moray) thò đầu ra khỏi hốc đá, miệng há ra khép vào để thở
    {
      const [rx, ry, rz] = onReef(-2.2, 5.6);
      const rock = new THREE.IcosahedronGeometry(.75, 3), p = rock.attributes.position;
      for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k), f = .8 + .35 * noise3(x * 2.5, y * 2.5, z * 2.5); p.setXYZ(k, x * f * 1.3, Math.max(-.2, y * f * .8), z * f); }
      rock.computeVertexNormals();
      const rm = new THREE.Mesh(rock, std({ roughness: 1 }, { key: 'mrock', v: 'varying vec3 vLoc;', vb: 'vLoc = position;', f: NOISE + 'varying vec3 vLoc;',
        fc: 'diffuseColor.rgb = mix(vec3(.32,.3,.26), vec3(.5,.42,.35), fb(vLoc*4.))*(.7 + .4*fb(vLoc*16.)) + vec3(.15,.05,.1)*smoothstep(.65,.8,fb(vLoc*7.));' }));
      rm.position.set(rx, ry + .1, rz); g.add(rm);
      const eel = fishX({ key: 'moray', L: .9, n: 1, speed: 1.2, k: 2, amp: .03, rough: .5, bendFrom: .5,
        prof: u => { const m = Math.pow(Math.sin(Math.PI * Math.min(1, u * .55 + .45)), .4); return [.1 * m + .01, .075 * m + .01, 0, 2.2]; },
        fins: [[[.3, .055], [-.5, .07], [-.5, .055], [.3, .045]]],
        vb: `{ float jaw = .5 + .5*sin(uTime*1.3); if (position.z > .3 && position.y < -.003) transformed.y -= (position.z - .3)*.35*jaw; }`,
        fc: `vec3 c = mix(vec3(.38,.36,.2), vec3(.2,.2,.1), fb(vLoc*35.)); c *= .7 + .5*step(.55, fb(vLoc*60.));
             if (q.z > .36 && abs(q.y + .004) < .006) c = vec3(.25,.05,.05);
             if (length(vec2(q.z - .42, q.y - .035)) < .012 && abs(q.x) > .02) c = vec3(.75,.7,.3)*step(.006, length(vec2(q.z - .42, q.y - .035)));
             diffuseColor.rgb = c;` });
      const em = new THREE.InstancedMesh(eel.geo, eel.mat, 1); em.frustumCulled = false; g.add(tag(em, 'ca-chinh-moray'));
      const o = new THREE.Object3D();
      zn.ups.push(t => { o.position.set(rx + .55, ry + .12, rz + .55); o.rotation.set(-.08, .9 + Math.sin(t * .4) * .25, Math.sin(t * .6) * .05); o.updateMatrix(); em.setMatrixAt(0, o.matrix); em.instanceMatrix.needsUpdate = true; });
    }
  }
  /* ================= 40 m: đàn cá nhồng xoáy và cá mập rạn xám ================= */
  {
    const zn = zone(0, 0, 0); zn.y = -40; const g = zn.g;
    {
      const n = mobile ? 34 : 70;
      const f = fishX({ key: 'barracuda', L: 1, n, speed: 6, k: 5, amp: .06, metal: .55, rough: .3,
        prof: u => { const m = Math.pow(Math.sin(Math.PI * Math.min(1, u / .985)), .55); return [.1 * m + .008, .075 * m + .006, -.012 * Math.max(0, u - .88) * 5, 2.2]; },
        fins: [[[.04, .05], [-.0, .1], [-.05, .05]], [[-.22, .045], [-.25, .085], [-.28, .04]], [[-.22, -.045], [-.25, -.08], [-.28, -.04]]],
        tail: [[-.44, .012], [-.59, .12], [-.53, 0], [-.59, -.12], [-.44, -.012]],
        pect: { pts: [[0, 0], [.05, -.03], [.06, -.07]], x: .035, y: -.02, z: .2, droop: .6 },
        fc: `vec3 c = mix(vec3(.85,.87,.88), vec3(.38,.44,.5), smoothstep(-.02,.04,q.y));
             float bar = smoothstep(.22,.0, abs(fract(q.z*9. + q.y*3.) - .5))*smoothstep(-.02,.03,q.y)*step(-.38, q.z)*step(q.z, .3);
             c = mix(c, vec3(.12,.14,.17), bar*.75);
             if (vPart > 3.5) c = vec3(.3,.3,.2);
             if (length(vec2(q.z - .42, q.y - .015)) < .012 && abs(q.x) > .02) c = vec3(.02);
             diffuseColor.rgb = c;` });
      const off = []; for (let i = 0; i < n; i++) off.push([R() * 6.28, rr(1.8, 3.4), rr(-3.2, 3.2), rr(.85, 1.15), R() * 6]);
      swim(zn, g, f, (i, t, out) => { const [a0, r, h, sp, p] = off[i], a = a0 + t * .32 * sp; return out.set(61.5 + Math.cos(a) * r, -36 + h + Math.sin(t * .4 + p) * .3, -10 + Math.sin(a) * r); }, 'ca-nhong', i => .85 + off[i][3] * .2);
    }
    {
      const f = fishX({ key: 'greyreef', L: 1.75, n: 1, speed: 2.8, k: 4, amp: .1, rough: .55,
        prof: u => { const m = Math.pow(Math.sin(Math.PI * Math.min(1, u / .97)), .6); return [.155 * m + .012, .145 * m + .01, -.012 * Math.max(0, u - .8), 2.15]; },
        fins: [[[.06, .07], [-.03, .2], [-.08, .18], [-.1, .07]], [[-.3, .045], [-.33, .08], [-.36, .04]], [[-.3, -.045], [-.33, -.075], [-.36, -.04]]],
        tail: [[-.45, .02], [-.6, .22], [-.62, .19], [-.54, .02], [-.59, -.11], [-.56, -.12], [-.46, -.02]],
        pect: { pts: [[0, .02], [.17, -.1], [.2, -.17], [.05, -.07]], x: .06, y: -.05, z: .17, droop: .3 },
        fc: `vec3 c = mix(vec3(.88,.88,.86), vec3(.4,.43,.47), smoothstep(-.035,.02, q.y));
             if (vPart > 3.5) c = mix(c, vec3(.06), smoothstep(-.5,-.62, q.z + abs(q.y)*.3));           // viền sau đuôi đen
             if (vPart > 1.5 && vPart < 3.5) c = mix(c, vec3(.1), smoothstep(.12,.2,abs(q.x))*.8);
             float gill = 0.; for (int i = 0; i < 5; i++) gill += smoothstep(.003,.0, abs(q.z - .3 + float(i)*.016))*step(abs(q.y), .045);
             c = mix(c, vec3(.22), gill*step(.05, abs(q.x)));
             if (length(vec2(q.z - .4, q.y - .03)) < .01 && abs(q.x) > .03) c = vec3(.02);
             diffuseColor.rgb = c*(.9 + .1*fb(vLoc*30.));` });
      swim(zn, g, f, (i, t, out) => { const a = -t * .085 + 2; return out.set(62 + Math.cos(a) * 10, -42.5 + Math.sin(t * .17) * 1.2, -2 + Math.sin(a) * 9); }, 'ca-map-ran-xam');
    }
  }

  /* ================= 200 m: cá rìu bạc, sứa ống ================= */
  {
    const zn = zone(200); const g = zn.g;
    {
      const n = mobile ? 16 : 30;
      const f = fishX({ key: 'hatchet', L: .075, n, speed: 7, k: 4, amp: .05, metal: .85, rough: .22, bendFrom: -.15,
        prof: u => { const deep = Math.pow(sm01((u - .12) / .45), 1.3), m = Math.pow(Math.sin(Math.PI * Math.min(1, u / .985)), .4);
          return [(.12 + .62 * deep) * m + .02, .13 * m + .01, -.2 * deep * sm01((u - .2) / .5) + .06 * deep, 2.4]; },
        fins: [[[-.05, .16], [-.1, .24], [-.18, .15]], [[-.12, -.3], [-.2, -.34], [-.26, -.22]]],
        tail: [[-.42, .02], [-.54, .1], [-.5, 0], [-.54, -.1], [-.42, -.02]],
        fc: `vec3 c = mix(vec3(.42,.45,.5), vec3(.08,.09,.12), smoothstep(.1,.22,q.y))*(.8 + .4*step(.5, fract(q.z*14. + q.y*6.)));
             float e = length(vec2(q.z - .33, q.y - .13)); if (e < .085) c = e < .055 ? vec3(.01) : vec3(.5,.55,.6);   // mắt to nhìn lên
             diffuseColor.rgb = c;`,
        fe: `{ float row = step(abs(q.y + .26 + q.z*.25), .02)*step(.5, fract(q.z*22.))*step(-.3, q.z)*step(q.z, .3);
               totalEmissiveRadiance += vec3(.3,.6,1.)*row*4.*step(vPart, .5); }` });
      const off = []; for (let i = 0; i < n; i++) off.push([R() * 6.28, rr(.4, 1.3), rr(-.6, .6), rr(.8, 1.2)]);
      swim(zn, g, f, (i, t, out) => { const [a0, r, h, sp] = off[i], a = a0 + t * .22 * sp; return out.set(1.4 + Math.cos(a) * r, .6 + h + Math.sin(t * .5 + a0) * .1, 5.2 + Math.sin(a) * r * .6); }, 'ca-riu-bac', i => off[i][3]);
    }
    {   // sứa ống: một sợi thân dài trong suốt, chùm chuông bơi ở đầu, dọc thân là các cụm xúc tu rủ xuống phát sáng
      const top = [-3.2, 3.5, -3.5], list = [];
      list.push({ p: top, len: 9, w: .006, ph: 0 });
      for (let k = 1; k < 34; k++) list.push({ p: [top[0], top[1] - k * .26, top[2]], len: rr(.35, .8), w: .002, ph: k * 1.7 });
      tag(ribbons(g, list, [.75, .85, 1.], [.3, .7, 1.], .5), 'sua-ong');
      const bells = []; for (let k = 0; k < 8; k++) bells.push({ p: [top[0] + Math.cos(k * 2.4) * .05, top[1] + .1 + k * .07, top[2] + Math.sin(k * 2.4) * .05], s: .09, r: [Math.PI, k, 0] });
      const bm = new THREE.Mesh(new THREE.CapsuleGeometry(.25, 9, 4, 8), new THREE.MeshBasicMaterial({ visible: false }));   // vùng bấm vô hình
      bm.position.set(top[0], top[1] - 4.5, top[2]); g.add(tag(bm, 'sua-ong'));
      const bg = new THREE.SphereGeometry(1, 16, 12); bg.scale(.6, 1, .6);
      tag(inst(bg, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        vertexShader: UNI + `varying vec3 vN, vW; void main(){ vec4 w = modelMatrix*instanceMatrix*vec4(position, 1.); w.x += sin(uTime*1.5 + w.y*8.)*.01; vN = normalize(mat3(modelMatrix*instanceMatrix)*normal); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
        fragmentShader: UNI + `varying vec3 vN, vW; void main(){ vec3 V = normalize(uCam - vW); float r = length(uCam - vW), f = 1. - abs(dot(normalize(vN), V)), cd = dot(-V, uFwd);
          float lit = uTorch*mix(smoothstep(.8,.97,cd), smoothstep(.3,.82,cd), uSub)/(1. + .01*r*r);
          gl_FragColor = vec4(vec3(.7,.85,1.)*(pow(f, 2.)*1.4 + .08)*lit + vec3(.1,.3,.6)*pow(f, 3.)*.1, 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` }), bells, g), 'sua-ong');
    }
  }
  /* ================= 1.000 m: mực ma cà rồng, cá răng nanh ================= */
  {
    const zn = zone(1000); const g = zn.g;
    {
      const fins = [-1, 1].map(sd => { const f = flat([[0, 0], [.05 * sd, .02], [.055 * sd, -.02], [.01 * sd, -.03]], 'xz'); f.translate(sd * .045, 0, .035); return f; });
      const geo = cephalo({ mantle: .11, mprof: u => [.06 * Math.pow(Math.sin(Math.PI * Math.min(1, u * .8 + .2)), .6) + .01, .06 * Math.pow(Math.sin(Math.PI * Math.min(1, u * .8 + .2)), .6) + .01], fins,
        head: .03, headR: .045, eye: .017, armL: .13, armBase: .03, armR: .006, spread: .75, web: .85 });
      const f = { geo, n: 1, mat: std({ roughness: .5, side: THREE.DoubleSide }, { key: 'vampire', ...LOC, f: NOISE + LOC.f,
        vb: LOC.vb + `if (aPart > 1.5 && aPart < 4.5) { float d = max(0., -position.z - .08); transformed.xy *= 1. + (.25*sin(uTime*1.6) + .1)*d*6.; }`,
        fc: `{ vec3 c = mix(vec3(.08,.015,.025), vec3(.16,.035,.05), fb(vLoc*60.)) * (.75 + .35*fb(vLoc*260.));   // đỏ rượu vang sẫm, da nhung lấm tấm
               if (vPart > 3.5 && vPart < 4.5) {                                       // áo choàng: mép lượn giữa các tay, sẫm hơn
                 float a = atan(vLoc.y, vLoc.x), v = (-vLoc.z - .085)/.08;
                 if (v > .62 + .38*pow(abs(cos(a*4. - .8)), 6.)) discard;
                 c = vec3(.06,.005,.015); }
               if (vPart > 4.5) c = vec3(.12,.25,.55);                                  // mắt xanh lam
               diffuseColor.rgb = c; }`,
        fe: `if (vPart > 4.5) totalEmissiveRadiance += vec3(.05,.12,.3);` }) };
      swim(zn, g, f, (i, t, out) => out.set(-.3 + Math.sin(t * .15) * .06, .27 + Math.sin(t * .4) * .03, .02 + Math.cos(t * .15) * .05), 'muc-ma-ca-rong', () => 1.3);   // hình dựng dài 24 cm → 31 cm như mực thật   // cách camera ~2,3 m như cá cần câu
    }
    {
      const L = .3, teeth = [];
      for (let k = 0; k < 4; k++) { const c = new THREE.ConeGeometry(.003, k < 2 ? .07 : .045, 5); c.translate(0, c.parameters.height / 2, 0); c.rotateX(k < 2 ? -.15 : .3); c.translate((k % 2 ? 1 : -1) * .008, k < 2 ? -.006 : .004, .145); teeth.push([c, 5]); }
      const lure = new THREE.CylinderGeometry(.0012, .0012, .09, 4); lure.translate(0, .045, 0); lure.rotateX(.9); lure.translate(0, .022, .06); teeth.push([lure, 1]);
      const f = fishX({ key: 'viper', L, n: 1, speed: 2.4, k: 5, amp: .06, metal: .3, rough: .35,
        prof: u => { const m = Math.pow(Math.sin(Math.PI * Math.min(1, u / .97)), .5); return [.1 * m + .01, .07 * m + .008, 0, 2.2]; },
        fins: [[[-.33, .05], [-.38, .08], [-.4, .04]], [[-.33, -.05], [-.38, -.08], [-.4, -.04]]],
        tail: [[-.45, .01], [-.55, .08], [-.52, 0], [-.55, -.08], [-.45, -.01]],
        extra: teeth,
        fc: `vec3 c = mix(vec3(.03,.035,.045), vec3(.1,.13,.17), fb(vLoc*90.)*.8);   // thân đen ánh xanh bạc
             c += vec3(.03,.06,.09)*pow(fb(vLoc*40.), 2.);
             if (vPart > 4.5) c = vec3(.85,.85,.8);
             if (length(vec2(q.z - .44, q.y - .02)) < .022 && abs(q.x) > .02 && vPart < .5) c = vec3(.02,.05,.08);
             diffuseColor.rgb = c;`,
        fe: `{ float row = step(abs(q.y + .04), .008)*step(.5, fract(q.z*30.))*step(-.4, q.z)*step(q.z, .4)*step(vPart, .5);
               totalEmissiveRadiance += vec3(.2,.5,1.)*row*3.;
               if (vPart > .5 && vPart < 1.5 && q.z > .15) totalEmissiveRadiance += vec3(.4,.8,1.)*2.; }` });
      swim(zn, g, f, (i, t, out) => out.set(.22 + Math.sin(t * .12) * .12, -.27 + Math.sin(t * .3) * .03, -.02 + Math.cos(t * .12) * .08), 'ca-rang-nanh');
    }
  }
  /* ================= 2.000 m: mực khổng lồ ================= */
  {
    const zn = zone(2000); const g = zn.g;
    const fin = flat([[0, .25], [.32, -.05], [0, -.35], [-.32, -.05]], 'xz'); fin.translate(0, 0, .8);
    const geo = cephalo({ mantle: 2, mprof: u => { const m = Math.pow(Math.sin(Math.PI * Math.min(1, u * .6 + .4)), .7); return [.32 * m * (1 - .7 * Math.pow(1 - u, 3)) + .03, .32 * m * (1 - .7 * Math.pow(1 - u, 3)) + .03]; },
      fins: [fin], head: .35, headR: .24, eye: .13, armL: 3, armBase: .15, armR: .045, spread: .12, tentL: 7.5 });
    const f = { geo, n: 1, mat: std({ roughness: .35, side: THREE.DoubleSide }, { key: 'giantsquid', ...LOC, f: NOISE + LOC.f,
      vb: LOC.vb + `if (aPart > 1.5) { float d = max(0., -position.z - 1.3); transformed.x += sin(uTime*1.1 + d*1.4 + position.y*3.)*.12*d; transformed.y += cos(uTime*.9 + d*1.2 + position.x*3.)*.1*d; }`,
      fc: `{ vec3 c = mix(vec3(.5,.16,.12), vec3(.75,.35,.28), fb(vLoc*3.));
             c = mix(c, vec3(.3,.05,.05), smoothstep(.6,.75, fb(vLoc*14.)));            // đốm sắc tố
             if (vPart > 4.5) c = vec3(.04,.05,.06);                                    // mắt to đen bóng
             diffuseColor.rgb = c; }` }) };
    swim(zn, g, f, (i, t, out) => { const s = (((t - (zn.t0 || 0)) * .6 + 6) % 40) - 20; return out.set(-s * .8 - 2, 2.2 + Math.sin(t * .2) * .4, -8 + s * .3); }, 'muc-khong-lo');   // tính theo t để hướng bơi đúng
  }

  /* ================= thêm sinh vật cho các tầng đáy ================= */
  const ZN = d => zones.find(z => z.depth === d);
  /* cua: mai dẹt, 8 chân hai khúc, 2 càng */
  function crabGeo(W) {
    const parts = [], c = new THREE.SphereGeometry(1, 24, 14); c.scale(W * .5, W * .2, W * .42); c.translate(0, W * .14, 0); parts.push([c, 0]);
    const limb = (pts, r0, r1, k) => {
      const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p.map(v => v * W)))), 16, r0 * W, 6), p = g.attributes.position;
      parts.push([g, k]);
    };
    for (const sd of [-1, 1]) for (let i = 0; i < 4; i++) {   // 4 cặp chân bò: chìa ra, gập gối, mũi chân chống xuống đất
      const z = .16 - i * .13, out = .62 + .06 * Math.sin(i * 1.3);
      limb([[sd * .4, .14, z], [sd * out, .32, z + .02], [sd * (out + .25), .2, z - .02 * i], [sd * (out + .36), .0, z - .05 * i]], .035, .02, 1);
    }
    for (const sd of [-1, 1]) {   // càng: cánh tay gập ra trước, cuối là hai ngón kẹp
      limb([[sd * .3, .14, .3], [sd * .5, .22, .45], [sd * .38, .2, .66]], .045, .04, 2);
      const palm = new THREE.SphereGeometry(1, 12, 8); palm.scale(W * .08, W * .065, W * .17); palm.translate(sd * .33 * W, .2 * W, .78 * W); parts.push([palm, 2]);
      for (const f of [1, -1]) { const fg = new THREE.ConeGeometry(W * .03, W * .16, 6); fg.rotateX(Math.PI / 2); fg.translate(sd * .32 * W, (.2 + f * .03) * W, .96 * W); parts.push([fg, 2]); }
    }
    for (const sd of [-1, 1]) { const e = new THREE.SphereGeometry(W * .025, 8, 6); e.translate(sd * .1 * W, .3 * W, .42 * W); parts.push([e, 3]); }   // mắt (đã thoái hoá, chỉ còn cục nhỏ)
    return join(parts);
  }
  {   // miệng phun: cua trắng có chân càng thật, tôm miệng phun bu đặc quanh chân ống khói, bãi vẹm vàng nâu
    const zn = ZN(2500), g = zn.g, bed = zn.bed, vents = zn.vents;
    const crabs = [];
    for (let i = 0; i < 70 * Q + 10; i++) { const [x, z] = vents[i % 4], a = R() * 6.28, d = rr(1.2, 4), cx = x + Math.cos(a) * d, cz = z + Math.sin(a) * d; crabs.push({ x: cx, z: cz, a: R() * 6.28, s: rr(.8, 1.3), sp: rr(.02, .08) }); }
    const cm = new THREE.InstancedMesh(crabGeo(.1), std({ roughness: .55 }, { key: 'ventcrab', ...LOC, f: NOISE + LOC.f,
      vb: LOC.vb + 'if (aPart > .5 && aPart < 1.5) transformed.y += sin(uTime*9. + position.z*60.)*.004;',
      fc: 'diffuseColor.rgb = vec3(.9,.87,.8)*(.85 + .2*fb(vLoc*90.)); if (vPart > 1.5) diffuseColor.rgb = vec3(.95,.92,.86);' }), crabs.length);
    g.add(tag(cm, 'cua-mieng-phun'));
    const o = new THREE.Object3D();
    zn.ups.push((t, dt) => {
      crabs.forEach((c, i) => { c.a += Math.sin(t * .3 + i) * dt * .6; c.x += Math.sin(c.a) * dt * c.sp; c.z += Math.cos(c.a) * dt * c.sp;
        o.position.set(c.x, heightAt(bed, c.x, c.z) + .01, c.z); o.rotation.set(0, c.a + Math.PI / 2, 0); o.scale.setScalar(c.s); o.updateMatrix(); cm.setMatrixAt(i, o.matrix); });
      cm.instanceMatrix.needsUpdate = true;
    });
    // tôm miệng phun: hàng trăm con nhỏ màu kem bu sát dòng nước nóng ở chân các ống khói
    const ns = mobile ? 120 : 260, shr = [];
    for (let i = 0; i < ns; i++) { const [x, z, h] = vents[i % 4]; shr.push([x, z, h * .26 + .55, R() * 6.28, rr(0, 1.2), rr(.5, 1.6), rr(.8, 1.2)]); }
    const sm = new THREE.InstancedMesh(shrimpGeo(.05), std({ roughness: .35, transparent: true, opacity: .95 }, { key: 'ventshrimp', ...LOC,
      vb: LOC.vb + 'if (aPart > .5) transformed.x += sin(uTime*14. + position.z*200.)*.002;',
      fc: 'diffuseColor.rgb = mix(vec3(.95,.86,.72), vec3(.85,.6,.45), smoothstep(.0,.01,vLoc.y));' }), ns);
    sm.frustumCulled = false; g.add(tag(sm, 'tom-mieng-phun'));
    zn.ups.push(t => {
      shr.forEach(([x, z, mr, a0, h, sp, sc], i) => { const a = a0 + t * .25 * sp, r = mr + Math.sin(t * .7 + a0) * .15, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
        o.position.set(px, heightAt(bed, px, pz) + .02 + h * .3 + Math.max(0, Math.sin(a0 * 3)) * h, pz); o.rotation.set(-.6 * Math.max(0, Math.sin(a0 * 3)), -a, 0); o.scale.setScalar(sc); o.updateMatrix(); sm.setMatrixAt(i, o.matrix); });
      sm.instanceMatrix.needsUpdate = true;
    });
    // vẹm miệng phun: bãi vỏ dài vàng nâu chen nhau ở chỗ nước ấm rỉ ra
    const mu = [], mg = new THREE.SphereGeometry(1, 12, 8); mg.scale(.028, .018, .07);
    for (let b = 0; b < 4; b++) { const [x, z, h] = vents[(b + 1) % 4], a = R() * 6.28, d = h * .26 + rr(1.2, 2.2), bx = x + Math.cos(a) * d, bz = z + Math.sin(a) * d;
      for (let i = 0; i < 90 * Q + 20; i++) { const r = Math.sqrt(R()) * .6, aa = R() * 6.28, mx = bx + Math.cos(aa) * r, mz = bz + Math.sin(aa) * r;
        mu.push({ p: [mx, heightAt(bed, mx, mz) + .02, mz], r: [rr(-.6, .6), R() * 6.28, rr(-.4, .4)], s: rr(.7, 1.3), c: [rr(.55, .75), rr(.45, .55), rr(.22, .3)] }); } }
    tag(inst(mg, std({ roughness: .35 }, { key: 'mussel', v: 'varying vec3 vLoc;', vb: 'vLoc = position;', f: 'varying vec3 vLoc;', fc: 'diffuseColor.rgb *= .8 + .25*sin(length(vLoc.xz)*900.);' }), mu, g), 'vem-mieng-phun');
  }
  /* cá đuôi chuột: đầu to mắt lớn, thân thon dần thành cái đuôi nhọn, bơi chúc đầu xuống sát đáy */
  const grenadier = n => fishX({ key: 'grenadier', L: .6, n, speed: 2, k: 5, amp: .07, rough: .45, metal: .25, bendFrom: .3,
    prof: u => { const head = Math.pow(sm01((u - .55) / .3), .8), m = Math.pow(Math.sin(Math.PI * Math.min(1, u / .97)), .45);
      return [(.035 + .17 * head) * m + .006 * (1 - u) + .004, (.03 + .14 * head) * m + .004, -.02 * head, 2.2]; },
    fins: [[[.18, .07], [.12, .19], [.07, .08]], [[.05, .05], [-.48, .012], [-.48, .006], [.05, .035]], [[.0, -.05], [-.48, -.012], [-.48, -.006], [.0, -.035]]],
    pect: { pts: [[0, 0], [.08, -.06], [.1, -.12], [.03, -.08]], x: .07, y: -.02, z: .18, droop: .4 },
    fc: `vec3 c = mix(vec3(.55,.52,.5), vec3(.32,.28,.26), smoothstep(-.03,.05,q.y))*(.85 + .3*fb(vLoc*50.));
         if (q.z > .22) c = mix(c, vec3(.7,.72,.75), .35);                                 // đầu ánh bạc
         float e = length(vec2(q.z - .38, q.y - .05)); if (e < .055 && abs(q.x) > .04 && vPart < .5) c = e < .035 ? vec3(.02) : vec3(.55,.6,.6);
         if (vPart > .5) c = vec3(.3,.27,.26);
         diffuseColor.rgb = c;` });
  {
    const zn = ZN(3800), g = zn.g;
    swim(zn, g, grenadier(2), (i, t, out) => { const a = t * .12 + i * 3; return out.set(2.5 + Math.cos(a) * 3, -9.6 + Math.sin(t * .3 + i) * .3 + i * .5, 6 + Math.sin(a) * 2.5); }, 'ca-duoi-chuot');
  }
  {   // đồng bằng biển thẳm: bạch tuộc Dumbo, hải miên thuỷ tinh, cá đuôi chuột
    const zn = ZN(5000), g = zn.g, bed = zn.bed;
    swim(zn, g, grenadier(2), (i, t, out) => { const a = -t * .12 + i * 2.5; return out.set(Math.cos(a) * 2.2, heightAt(bed, 0, -4.5) + .3 + i * .12, -4.8 + Math.sin(a) * 1.4); }, 'ca-duoi-chuot');
    {
      const parts = [], bell = new THREE.SphereGeometry(1, 28, 20); bell.scale(.075, .09, .075); bell.translate(0, .05, 0); parts.push([bell, 0]);
      for (const sd of [-1, 1]) { const e = flat([[0, 0], [.05, .03], [.07, .0], [.045, -.025]], 'xz'); e.rotateX(Math.PI / 2); e.rotateY(sd > 0 ? 0 : Math.PI); e.translate(sd * .065, .09, 0); parts.push([e, 1]); }
      const web = new THREE.CylinderGeometry(.06, .17, .12, 40, 4, true); web.translate(0, -.04, 0);
      { const p = web.attributes.position; for (let k = 0; k < p.count; k++) { const x = p.getX(k), z = p.getZ(k), y = p.getY(k), a = Math.atan2(z, x), d = (-.02 - y) / .12; if (d > 0) p.setY(k, y + .03 * Math.max(0, d) * Math.pow(Math.abs(Math.cos(a * 4)), 3)); } }
      web.computeVertexNormals(); parts.push([web, 2]);
      for (const sd of [-1, 1]) { const e = new THREE.SphereGeometry(.012, 10, 8); e.translate(sd * .05, .05, .055); parts.push([e, 3]); }
      const geo = join(parts);
      const mat = std({ roughness: .3, transparent: true, opacity: .9, side: THREE.DoubleSide }, { key: 'dumbo', ...LOC, f: NOISE + LOC.f,
        vb: LOC.vb + `if (aPart > .5 && aPart < 1.5) transformed.y += sin(uTime*3.)*.03*abs(position.x);
                      if (aPart > 1.5 && aPart < 2.5) transformed.xz *= 1. + .12*sin(uTime*1.5)*smoothstep(.0,-.1,position.y);`,
        fc: `{ vec3 c = mix(vec3(.95,.78,.74), vec3(.85,.55,.55), fb(vLoc*40.));
               if (vPart > 1.5 && vPart < 2.5) c *= .85 + .15*sin(atan(vLoc.z, vLoc.x)*8.);
               if (vPart > 2.5) c = vec3(.04);
               diffuseColor.rgb = c*.7; }` });
      const dm = new THREE.InstancedMesh(geo, mat, 1); dm.frustumCulled = false; g.add(tag(dm, 'bach-tuoc-dumbo'));
      const o = new THREE.Object3D();
      zn.ups.push(t => { const x = .5 + Math.sin(t * .12) * .6, z = -3.2 + Math.cos(t * .1) * .4; o.position.set(x, heightAt(bed, x, z) + .45 + Math.sin(t * 1.5) * .04, z); o.rotation.set(Math.sin(t * .5) * .1, t * .1, 0); o.scale.setScalar(.85); o.updateMatrix(); dm.setMatrixAt(0, o.matrix); dm.instanceMatrix.needsUpdate = true; });   // cao ~30 cm như Dumbo thật
    }
    {   // hải miên thuỷ tinh: ống lưới silic trong suốt, đầu có nắp sàng, chân là chùm sợi
      const tg = new THREE.CylinderGeometry(.075, .035, .32, 24, 12, true); tg.translate(0, .16, 0);
      { const p = tg.attributes.position; for (let k = 0; k < p.count; k++) { const y = p.getY(k); p.setX(k, p.getX(k) + .02 * Math.sin(y * 6)); } tg.computeVertexNormals(); }
      const items = []; for (let i = 0; i < 7; i++) { const x = rr(-2.2, 2.2), z = rr(-5.5, -2.6); items.push({ p: [x, heightAt(bed, x, z) - .01, z], r: [rr(-.15, .15), R() * 6, rr(-.15, .15)], s: rr(.5, .8) }); }   // cao 15–25 cm
      tag(inst(tg, std({ roughness: .2, transparent: true, side: THREE.DoubleSide, depthWrite: false }, { key: 'glass', v: 'varying vec3 vLoc;', vb: 'vLoc = position;', f: 'varying vec3 vLoc;',
        fc: `{ float a = atan(vLoc.z, vLoc.x)/6.2831*24., y = vLoc.y*70.;
               float grid = max(smoothstep(.12,.0, abs(fract(a) - .5) - .38), smoothstep(.12,.0, abs(fract(y) - .5) - .38));
               float diag = smoothstep(.1,.0, abs(fract((a + y)*.5) - .5) - .42);
               float m = max(grid, diag*.7); if (m < .05) discard;
               diffuseColor.rgb = vec3(.72,.7,.62); diffuseColor.a = .2 + .55*m; }` }), items, g), 'hai-mien-thuy-tinh');
    }
  }
  {   // 8.300 m: tôm đỏ biển sâu quanh mồi
    const zn = ZN(8300), g = zn.g, bed = zn.bed;
    const n = 7, rm = new THREE.InstancedMesh(shrimpGeo(.12), std({ roughness: .4 }, { key: 'redprawn', ...LOC,
      vb: LOC.vb + 'if (aPart > .5) transformed.x += sin(uTime*10. + position.z*60.)*.004;',
      fc: 'diffuseColor.rgb = mix(vec3(.55,.06,.05), vec3(.8,.2,.12), smoothstep(-.01,.02,vLoc.y)); if (vPart > 1.5) diffuseColor.rgb = vec3(.7,.15,.1);' }), n);
    rm.frustumCulled = false; g.add(tag(rm, 'tom-do'));
    const o = new THREE.Object3D(), off = []; for (let i = 0; i < n; i++) off.push([R() * 6.28, rr(.25, .7), rr(.15, .45)]);
    zn.ups.push(t => {
      off.forEach(([a0, r, sp], i) => { const a = a0 + t * sp, x = Math.cos(a) * r, z = 1.05 + Math.sin(a) * r * .8; o.position.set(x, heightAt(bed, x, z) + .05 + .3 * (i % 3) * .3, z); o.rotation.set(0, -a, 0); o.updateMatrix(); rm.setMatrixAt(i, o.matrix); });
      rm.instanceMatrix.needsUpdate = true;
    });
  }
  {   // 10.935 m: xenophyophore, những “cục đá xốp” là một tế bào khổng lồ
    const zn = ZN(10935), g = zn.g, bed = zn.bed;
    const xg = new THREE.IcosahedronGeometry(.08, 3), p = xg.attributes.position;
    for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k), f = .7 + .5 * noise3(x * 30, y * 30, z * 30); p.setXYZ(k, x * f * 1.3, Math.max(-.01, y * f * .8), z * f * 1.3); }
    xg.computeVertexNormals();
    const items = []; for (let i = 0; i < 18; i++) { const x = rr(-2.4, 2.4), z = rr(-4.4, -1); items.push({ p: [x, heightAt(bed, x, z), z], r: [0, R() * 6, 0], s: rr(.6, 1.6) }); }
    tag(inst(xg, std({ roughness: 1 }, { key: 'xeno', v: 'varying vec3 vLoc;', vb: 'vLoc = position;', f: NOISE + 'varying vec3 vLoc;',
      fc: `{ vec2 h = cel(vLoc.xz*90. + vLoc.y*40.); diffuseColor.rgb = vec3(.62,.56,.46)*(.6 + .5*smoothstep(.0,.25,h.y))*(.8 + .3*fb(vLoc*60.)); }` }), items, g), 'xenophyophore');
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

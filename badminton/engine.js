/* =========================================================
   BỘ DỰNG HOẠT HÌNH CẦU LÔNG (Three.js r128)
   - Người chơi là ma-nơ-canh khối. Mỗi động tác là chuỗi tư thế chính (keys),
     máy nội suy mượt giữa các tư thế (Catmull-Rom).
   - Tay và chân tính bằng IK hai đoạn: chỉ cần ghi vị trí bàn tay, bàn chân,
     khuỷu tay và đầu gối tự gập đúng chiều.
   - Toạ độ tư thế ghi theo thân người: nhìn về phía lưới là -z, bên phải là +x, đơn vị mét.
   - Toạ độ sân: lưới ở z = 0, người chơi ở nửa sân z > 0.
   - Quả cầu bay theo vật lý có sức cản không khí (vận tốc rơi giới hạn ~6,8 m/s).
   ========================================================= */
(function () {
  'use strict';
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const D2R = Math.PI / 180;

  /* ---------- kích thước cơ thể ---------- */
  const B = { thigh: .45, shin: .45, ankle: .07, hipW: .1, spine: .5, shW: .19, upper: .29, fore: .26, head: .11 };
  /* vợt: tính từ điểm cầm (bàn tay) dọc theo cán */
  const RK = { butt: -.06, gripEnd: .16, shaftEnd: .43, head: .58, hw: .115, hh: .145 };

  /* ---------- nội suy tư thế ---------- */
  const FIELDS = ['pos', 'yaw', 'py', 'pc', 'tw', 'ln', 'sb', 'rh', 'rd', 'rf', 're', 'lh', 'ld', 'le', 'fl', 'fr'];
  const DEF = {
    pos: [0, 3.5], yaw: 0, py: .86, pc: [0, 0], tw: 0, ln: 10, sb: 0,
    rh: [.26, 1.12, -.36], rd: [.15, .85, -.5], rf: [0, 0, -1], re: [1, -1, .3],
    lh: [-.24, 1.05, -.32], ld: null, le: [-1, -1, .2],
    fl: [-.27, 0, -.06], fr: [.27, 0, .06]
  };
  /* mỗi tư thế chỉ cần ghi phần thay đổi, phần còn lại lấy từ tư thế trước */
  function fill(keys, def) {
    let prev = Object.assign({}, def || DEF);
    return keys.map(k => { const o = Object.assign({}, prev, k); prev = o; return o; });
  }
  /* Nội suy Hermite theo thời gian thật giữa các tư thế (không giật tốc độ khi qua một tư thế),
     tiếp tuyến kiểu "đơn điệu": ở tư thế cực điểm (đổi chiều, đứng yên) tốc độ về 0 cho êm, không vọt quá. */
  function slope(a, b, c, ta, tb, tc) {
    const d0 = (b - a) / (tb - ta), d1 = (c - b) / (tc - tb);
    if (d0 * d1 <= 0) return 0;
    const m = (d0 * (tc - tb) + d1 * (tb - ta)) / (tc - ta), lim = 3 * Math.min(Math.abs(d0), Math.abs(d1));
    return Math.sign(m) * Math.min(Math.abs(m), lim);
  }
  function tangents(keys) {
    const n = keys.length;
    keys.forEach((k, i) => {
      k._m = {};
      for (const f of Object.keys(k)) {
        if (f === 't' || f[0] === '_') continue;
        const v = k[f]; if (v == null) continue;
        if (i === 0 || i === n - 1) { k._m[f] = typeof v === 'number' ? 0 : v.map(() => 0); continue; }
        const a = keys[i - 1], c = keys[i + 1];
        if (a[f] == null || c[f] == null) { k._m[f] = typeof v === 'number' ? 0 : v.map(() => 0); continue; }
        k._m[f] = typeof v === 'number' ? slope(a[f], v, c[f], a.t, k.t, c.t) : v.map((x, j) => slope(a[f][j], x, c[f][j], a.t, k.t, c.t));
      }
    });
    return keys;
  }
  function herm(p1, p2, m1, m2, h, u) {
    const u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * p1 + (u3 - 2 * u2 + u) * h * m1 + (-2 * u3 + 3 * u2) * p2 + (u3 - u2) * h * m2;
  }
  /* chuỗi động lực: chân, hông đi trước; thân theo sau; cổ tay và vợt vung trễ một nhịp */
  const LAG = { pos: .04, py: .04, pc: .04, fl: .04, fr: .04, yaw: .02, tw: .02, ln: .02, sb: .02, rd: -.025, rf: -.025 };
  function field(keys, f, t) {
    const n = keys.length;
    if (t <= keys[0].t) return keys[0][f];
    if (t >= keys[n - 1].t) return keys[n - 1][f];
    let i = 0; while (i < n - 2 && keys[i + 1].t <= t) i++;
    const k1 = keys[i], k2 = keys[i + 1], h = k2.t - k1.t, u = (t - k1.t) / h;
    const a = k1[f], b = k2[f];
    if (a == null || b == null) return u < .5 ? a : b;
    if (typeof a === 'number') return herm(a, b, k1._m[f], k2._m[f], h, u);
    return a.map((x, j) => herm(x, b[j], k1._m[f][j], k2._m[f][j], h, u));
  }
  function poseAt(keys, t) {
    const o = {};
    for (const f of FIELDS) o[f] = field(keys, f, t + (LAG[f] || 0));
    return o;
  }

  /* ---------- IK hai đoạn: vai/hông S, đích T, độ dài a, b, hướng gợi ý của khớp giữa ---------- */
  function ik(S, T, a, b, hint) {
    const d = T.clone().sub(S); let L = d.length();
    const u = L > 1e-6 ? d.clone().divideScalar(L) : V(0, -1, 0);
    L = Math.min(Math.max(L, Math.abs(a - b) + 1e-3), a + b - 1e-4);
    const c = (a * a + L * L - b * b) / (2 * a * L), s = Math.sqrt(Math.max(0, 1 - c * c));
    const h = hint.clone().sub(u.clone().multiplyScalar(hint.dot(u)));
    if (h.lengthSq() < 1e-8) h.set(0, 0, -1); h.normalize();
    const M = S.clone().add(u.clone().multiplyScalar(a * c)).add(h.multiplyScalar(a * s));
    return [M, S.clone().add(u.multiplyScalar(L))];
  }

  /* ---------- tính vị trí các khớp trong khung thân người ---------- */
  function skeleton(p) {
    const P = V(p.pc[0], p.py, p.pc[1]);
    // chân không với tới bàn chân (lao lên lưới, bước dài): hạ hông xuống vừa đủ, như người thật khi lunge,
    // thay vì để bàn chân bị kéo lê theo hông. Tay vẫn giữ nguyên vị trí nên điểm chạm cầu không đổi.
    let drop = 0;
    const Lm = B.thigh + B.shin - .004;
    for (const [hx, f] of [[B.hipW, p.fr], [-B.hipW, p.fl]]) {
      const vx = P.x + hx - f[0], vz = P.z - f[2], vy = P.y - .05 - (f[1] + B.ankle), r2 = Lm * Lm - vx * vx - vz * vz;
      if (r2 > 0) drop = Math.max(drop, vy - Math.sqrt(r2));
    }
    P.y -= Math.min(drop, .14);
    const e = new THREE.Euler(-p.ln * D2R, p.tw * D2R, -p.sb * D2R, 'YXZ');
    const up = V(0, 1, 0).applyEuler(e), right = V(1, 0, 0).applyEuler(e);
    const neck = P.clone().add(up.clone().multiplyScalar(B.spine));
    const shR = neck.clone().add(up.clone().multiplyScalar(-.05)).add(right.clone().multiplyScalar(B.shW));
    const shL = neck.clone().add(up.clone().multiplyScalar(-.05)).add(right.clone().multiplyScalar(-B.shW));
    const head = neck.clone().add(up.clone().multiplyScalar(.17));
    const hipR = P.clone().add(V(B.hipW, -.05, 0)), hipL = P.clone().add(V(-B.hipW, -.05, 0));
    const hR = V(...p.rh), hL = V(...p.lh);
    const [elR, wrR] = ik(shR, hR, B.upper, B.fore, V(...(p.swR || p.re)));
    const [elL, wrL] = ik(shL, hL, B.upper, B.fore, V(...(p.swL || p.le)));
    const anR = V(p.fr[0], p.fr[1] + B.ankle, p.fr[2]), anL = V(p.fl[0], p.fl[1] + B.ankle, p.fl[2]);
    const [knR, ftR] = ik(hipR, anR, B.thigh, B.shin, V(.25, 0, -1));
    const [knL, ftL] = ik(hipL, anL, B.thigh, B.shin, V(-.25, 0, -1));
    // vợt: cán theo rd, mặt vợt vuông góc với cán và gần với rf nhất
    const d = V(...p.rd).normalize(), f = V(...p.rf);
    const n = f.sub(d.clone().multiplyScalar(f.dot(d)));
    if (n.lengthSq() < 1e-6) n.set(0, 0, -1); n.normalize();
    const rk = { o: wrR.clone().add(d.clone().multiplyScalar(.05)), d, n, b: d.clone().cross(n) };
    const lr = p.ld ? (() => { const d2 = V(...p.ld).normalize(); return d2; })() : null;
    return { P, up, right, neck, head, shR, shL, elR, wrR, elL, wrL, hipR, hipL, knR, knL, ftR, ftL, rk, lr };
  }
  const headPt = s => s.rk.o.clone().add(s.rk.d.clone().multiplyScalar(RK.head));
  const heldPt = s => s.wrL.clone().add(V(0, -.06, -.03));            // quả cầu cầm ở tay trái (giao cầu)
  /* khung thân → toạ độ sân */
  function toCourt(p, v) {
    const y = p.yaw * D2R, c = Math.cos(y), s = Math.sin(y);
    return V(p.pos[0] + v.x * c + v.z * s, v.y, p.pos[1] - v.x * s + v.z * c);
  }

  /* ---------- quả cầu: vật lý có sức cản ---------- */
  const G = -9.81, K = 9.81 / (6.8 * 6.8), DT = 1 / 240;
  function fly(p0, v0, T) {
    const p = p0.clone(), v = v0.clone(), out = [];
    for (let t = 0; t <= T + 1e-9; t += DT) {
      out.push(p.clone());
      const sp = v.length();
      v.x += -K * sp * v.x * DT; v.y += (G - K * sp * v.y) * DT; v.z += -K * sp * v.z * DT;
      p.addScaledVector(v, DT);
    }
    return out;
  }
  /* cầu phải qua lưới (cao 1,524 m giữa sân): độ cao lúc cắt mặt phẳng lưới z = 0 */
  const NET = 1.62;
  function netY(arr) {
    for (let i = 1; i < arr.length; i++) { const a = arr[i - 1], b = arr[i]; if ((a.z > 0) !== (b.z > 0)) { const u = a.z / (a.z - b.z); return { y: a.y + (b.y - a.y) * u, i: i - 1 + u }; } }
    return null;
  }
  /* đường bay từ C tới điểm rơi L trong T giây; nếu xuyên lưới thì sửa cho thật:
     cú đánh từ trên cao (đập, chụp) → đẩy điểm rơi sâu hơn; cú đánh từ dưới lên → cầu bay vồng cao hơn */
  function overNet(C, L, T) {
    let arr = fly(C, aim(C, L, T), T), h = netY(arr);
    if (!h || h.y >= NET) return { arr, L, T };
    if (C.y > 1.8) {
      const d = V(L.x - C.x, 0, L.z - C.z).normalize();
      for (let k = 1; k <= 40; k++) {
        const L2 = L.clone().addScaledVector(d, .1 * k);
        if (Math.abs(L2.z) > 6.55 || Math.abs(L2.x) > 2.95) break;
        const a2 = fly(C, aim(C, L2, T), T), h2 = netY(a2);
        if (h2 && h2.y >= NET) return { arr: a2, L: L2, T };
      }
    }
    for (let k = 1; k <= 30; k++) {
      const T2 = T * (1 + .05 * k), a2 = fly(C, aim(C, L, T2), T2), h2 = netY(a2);
      if (h2 && h2.y >= NET) return { arr: a2, L, T: T2 };
    }
    return { arr, L, T };
  }
  /* tìm vận tốc ban đầu để sau T giây cầu tới đúng điểm đích */
  function aim(p0, p1, T) {
    const v = p1.clone().sub(p0).divideScalar(T); v.y -= .5 * G * T;
    for (let i = 0; i < 40; i++) {
      const path = fly(p0, v, T), end = path[path.length - 1];
      const err = p1.clone().sub(end); if (err.length() < .002) break;
      v.addScaledVector(err, 1 / T);
    }
    return v;
  }

  /* ---------- đặt chân: bàn chân bám sàn, khi di chuyển thì nhấc từng chân một (không trượt như đi patin) ---------- */
  const FPS = 60;
  function plantFeet(keys, dur) {
    const N = Math.ceil(dur * FPS) + 1, raw = { fl: [], fr: [] };
    for (let i = 0; i < N; i++) {
      const p = poseAt(keys, i / FPS);
      for (const f of ['fl', 'fr']) raw[f].push(toCourt(p, V(...p[f])));
    }
    const hd = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
    const mov = [];
    for (let i = 0; i < N; i++) {
      const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1);
      mov.push(['fl', 'fr'].some(f => hd(raw[f][a], raw[f][b]) * FPS / (b - a) > .4));
    }
    // các đoạn đang di chuyển (gộp khoảng nghỉ ngắn, nới rộng hai đầu)
    const segs = [];
    for (let i = 0; i < N; i++) if (mov[i]) {
      let j = i; while (j + 1 < N && mov[j + 1]) j++;
      const a = Math.max(0, i - 3), b = Math.min(N - 1, j + 3);
      if (segs.length && a - segs[segs.length - 1][1] < 10) segs[segs.length - 1][1] = b; else segs.push([a, b]);
      i = j;
    }
    const out = { fl: raw.fl.map(v => v.clone()), fr: raw.fr.map(v => v.clone()) };
    const ss = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
    let prevB = -1;
    for (const [a0, b] of segs) {
      const D = { fl: hd(raw.fl[a0], raw.fl[b]), fr: hd(raw.fr[a0], raw.fr[b]) };
      // bước một chân (lao lên lưới, bước chéo): cho bước kéo dài tối thiểu ~0,2–0,3 s, nhấc chân sớm hơn
      // để bàn chân không "giật" tới chỗ mới
      const one = !(D.fl > .08 && D.fr > .08), mD = Math.max(D.fl, D.fr);
      const need = Math.round(FPS * (one ? Math.max(.2, mD / 3.2) : Math.max(.3, mD / 2.2)));
      const a = Math.max(prevB + 1, Math.min(a0, b - need)), L = b - a; prevB = b;
      const both = D.fl > .08 && D.fr > .08, lead = D.fr >= D.fl ? 'fr' : 'fl';
      // quãng dài thì chia thành nhiều bước, hai chân luân phiên, mỗi bước tối đa ~0,5 m
      const S = both ? Math.max(2, Math.ceil(Math.max(D.fl, D.fr) / .5) * 2) : 1, wl = L / S;
      for (const f of ['fl', 'fr']) {
        if (D[f] <= .02 && !both) continue;
        const wins = [];
        if (!both) wins.push([a, b, b]);
        else for (let j = (f === lead ? 0 : 1); j < S; j += 2) {
          const s0 = a + j * wl - .45 * wl, s1 = a + (j + 1) * wl + .45 * wl;
          wins.push([Math.max(a, s0), Math.min(b, s1), Math.min(b, Math.round(a + (j + 1) * wl + (j >= S - 2 ? L : 0)))]);
        }
        let from = raw[f][a].clone(), wi = 0;
        for (let i = a; i <= b; i++) {
          while (wi < wins.length && i > wins[wi][1]) { const e = raw[f][wins[wi][2]]; from = V(e.x, 0, e.z); wi++; }
          const v = out[f][i];
          let x = from.x, z = from.z, y = raw[f][i].y;
          if (wi < wins.length && i >= wins[wi][0]) {
            const [s0, s1, e] = wins[wi], to = raw[f][e], ul = (i - s0) / Math.max(1, s1 - s0), u = ss(ul);
            const d = Math.hypot(to.x - from.x, to.z - from.z);
            x = from.x + (to.x - from.x) * u; z = from.z + (to.z - from.z) * u;
            y += Math.min(.1, d * .3) * Math.sin(Math.PI * Math.min(1, Math.max(0, ul)));
          }
          v.x = x; v.z = z; v.y = y;
        }
      }
    }
    return out;
  }
  /* vết chân: mỗi lần một bàn chân đặt xuống chỗ mới */
  function footprints(res, keys) {
    const out = [], last = {};
    for (const f of ['fl', 'fr']) {
      const A = res.feet[f];
      for (let i = 1; i < A.length; i++) {
        const v = A[i], sp = Math.hypot(v.x - A[i - 1].x, v.z - A[i - 1].z) * FPS;
        if (v.y > .015 || sp > .05) continue;
        const L = last[f];
        if (L && Math.hypot(v.x - L.x, v.z - L.z) < .12) continue;
        const p = poseAt(keys, i / FPS); last[f] = { x: v.x, z: v.z };
        const y = p.yaw * D2R; out.push({ t: i / FPS, x: v.x - .07 * Math.sin(y), z: v.z - .07 * Math.cos(y), yaw: p.yaw, f });
      }
    }
    return out.sort((a, b) => a.t - b.t).slice(0, 40).map((p, i) => p);
  }
  /* khuỷu tay: khi bàn tay đi sát vai hoặc hướng gợi ý trùng hướng cánh tay, công thức IK cho khuỷu
     "lật" sang phía kia trong một khung hình. Tính sẵn hướng khuỷu 120 lần/giây rồi giới hạn tốc độ xoay
     (tối đa 720°/giây) để khuỷu xoay qua liền mạch. */
  const SW = 120, SWMAX = 6 * D2R;
  function swivel(c, dur) {
    const N = Math.ceil(dur * SW) + 1, out = { R: [], L: [] };
    let prev = { R: null, L: null };
    for (let i = 0; i < N; i++) {
      const p = frameAt(c, (c.t0 || 0) + i / SW, true), s = skeleton(p);
      for (const [k, sh, el, wr] of [['R', s.shR, s.elR, s.wrR], ['L', s.shL, s.elL, s.wrL]]) {
        const u = wr.clone().sub(sh).normalize(), e = el.clone().sub(sh);
        let h = e.sub(u.clone().multiplyScalar(e.dot(u)));
        h = h.lengthSq() < 1e-10 ? (prev[k] ? prev[k].clone() : V(0, -1, 0)) : h.normalize();
        if (prev[k]) {
          const q = prev[k].clone().sub(u.clone().multiplyScalar(prev[k].dot(u)));
          if (q.lengthSq() > 1e-10) {
            q.normalize(); const ang = Math.acos(Math.max(-1, Math.min(1, q.dot(h))));
            if (ang > SWMAX) {                                   // xoay từ hướng cũ về hướng mới, quanh trục cánh tay
              let ax = q.clone().cross(h); if (ax.lengthSq() < 1e-10) ax = u.clone(); ax.normalize();
              h = q.applyAxisAngle(ax, SWMAX);
            }
          }
        }
        prev[k] = h; out[k].push([h.x, h.y, h.z]);
      }
    }
    return out;
  }
  /* tư thế đầy đủ ở thời điểm t (đã đặt chân bám sàn) */
  function frameAt(c, t, raw) {
    const p = poseAt(c.keys, t), F = c.feet;
    if (c.sw && !raw) {
      const A = c.sw.R, x = Math.min(A.length - 1, Math.max(0, (t - (c.t0 || 0)) * SW)), i = Math.floor(x), j = Math.min(A.length - 1, i + 1), u = x - i;
      for (const k of ['R', 'L']) { const a = c.sw[k][i], b = c.sw[k][j]; p['sw' + k] = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u]; }
    }
    if (!F) return p;
    const x = Math.min(F.fl.length - 1, Math.max(0, (t - (c.t0 || 0)) * FPS)), i = Math.floor(x), j = Math.min(F.fl.length - 1, i + 1), u = x - i;
    const y = p.yaw * D2R, cs = Math.cos(y), sn = Math.sin(y);
    for (const f of ['fl', 'fr']) {
      const w = F[f][i].clone().lerp(F[f][j], u), dx = w.x - p.pos[0], dz = w.z - p.pos[1];
      p[f] = [dx * cs - dz * sn, w.y, dx * sn + dz * cs];
    }
    return p;
  }

  /* ---------- người chơi phụ: đối thủ tự đánh cầu sang (sau này dùng cho cả đồng đội khi đánh đôi) ----------
     Tư thế ghi theo thân người như người chính; yaw 180 là quay mặt sang sân bên này. */
  function oppKeys(kind, th) {
    const R = { rh: [.27, 1.14, -.38], rd: [.15, .9, -.4], rf: [0, .2, -1], re: [1, -1, .3], lh: [-.26, 1.06, -.32], le: [-1, -1, .2], fl: [-.28, 0, -.06], fr: [.28, 0, .07], py: .85, ln: 12, tw: 0, yaw: 180 };
    if (kind === 'drive') return [                                   // tạt ngang ngang vai
      Object.assign({ t: th - .6 }, R),
      { t: th - .22, yaw: 150, py: .8, fr: [.55, 0, -.1], rh: [.5, 1.35, .05], rd: [.55, .55, .6], rf: [1, 0, .2], re: [1, -.3, .4] },
      { t: th, yaw: 165, rh: [.52, 1.35, -.38], rd: [.6, .15, -.78], rf: [0, 0, -1], re: [1, -.5, .2] },
      { t: th + .22, yaw: 178, rh: [.12, 1.3, -.48], rd: [-.55, .25, -.8], rf: [-1, 0, -.2] },
      Object.assign({ t: th + .8 }, R)
    ];
    if (kind === 'lift') return [
      Object.assign({ t: th - .7 }, R),
      { t: th - .28, py: .74, ln: 22, fr: [.3, 0, -.62], rh: [.4, .95, -.15], rd: [.45, -.1, .9], rf: [0, 1, .2], re: [1, -.4, .3] },
      { t: th, rh: [.32, .82, -.55], rd: [.15, .25, -1], rf: [0, .6, -.8], re: [1, -.6, .2] },
      { t: th + .25, py: .8, ln: 14, rh: [.12, 1.4, -.5], rd: [-.15, .9, -.35], rf: [0, .4, -1] },
      Object.assign({ t: th + .9, fr: [.28, 0, .07] }, R)
    ];
    return [
      Object.assign({ t: th - .7 }, R),
      { t: th - .32, yaw: 120, tw: -15, ln: -4, rh: [.34, 1.47, .14], rd: [.25, .85, .45], rf: [1, .2, 0], re: [1, .1, .35], lh: [-.46, 1.72, -.36], le: [-1, -.5, 0], fr: [.32, 0, .14] },
      { t: th - .12, rh: [.3, 1.4, .2], rd: [.12, -.85, .45], rf: [1, 0, .2], re: [.5, 1, .3] },
      { t: th, yaw: 150, tw: 10, ln: 6, rh: [.22, 2.13, -.16], rd: [.04, .98, -.22], rf: [0, .55, -1], re: [1, -.1, .3], lh: [-.24, 1.22, .06], le: [-1, -1, .5] },
      { t: th + .3, yaw: 170, tw: 16, ln: 16, rh: [-.26, 1.12, -.36], rd: [-.55, -.55, -.6], rf: [-.5, 0, -1], re: [1, -.6, 0], lh: [-.26, 1.0, .12], fr: [.15, 0, -.2] },
      Object.assign({ t: th + .9 }, R)
    ];
  }
  /* đặt đối thủ sao cho đầu vợt chạm cầu đúng chỗ (x, z) ghi trong dữ liệu; trả về điểm chạm thật */
  /* đối thủ đứng chờ đỡ giao cầu: tư thế sẵn sàng, nhún bật đúng lúc người chính giao cầu */
  function idleOpp(pos, th, dur) {
    const R = { pos, yaw: 180, py: .84, ln: 14, rh: [.27, 1.2, -.36], rd: [.1, .92, -.35], rf: [0, .2, -1], lh: [-.26, 1.12, -.3], fl: [-.27, 0, .12], fr: [.27, 0, -.12] };
    const keys = tangents(fill([Object.assign({ t: 0 }, R), { t: th - .2 }, { t: th - .08, py: .9, fl: [-.27, .06, .12], fr: [.27, .06, -.12] },
      { t: th + .06, py: .8, fl: [-.33, 0, .14], fr: [.33, 0, -.14] }, { t: th + .5, py: .83 }, { t: Math.max(dur, th + 1) }]));
    return { keys, feet: plantFeet(keys, Math.max(dur, th + 1)), t0: 0 };
  }
  function makeOpp(s, th, dur) {
    const kind = s.kind || (s.from[1] > 1.6 ? 'over' : 'lift');
    const ks = oppKeys(kind, th); ks.forEach(k => { if (k.pos === undefined) k.pos = [0, 0]; });
    let keys = tangents(fill(ks));
    const p = poseAt(keys, th), H = toCourt(p, headPt(skeleton(p)));
    const dx = s.from[0] - H.x, dz = s.from[2] - H.z;
    keys.forEach(k => { k.pos = [k.pos[0] + dx, k.pos[1] + dz]; });
    keys = tangents(keys);
    const t0 = Math.min(0, keys[0].t), d = Math.max(dur, keys[keys.length - 1].t) - t0;
    // đặt chân tính từ t0 (có thể âm): dịch thời gian cho bảng mẫu
    const sh = keys.map(k => Object.assign({}, k, { t: k.t - t0 })), feet = plantFeet(tangents(sh), d);
    return { keys, feet, t0, hit: V(H.x + dx, H.y, H.z + dz) };
  }

  /* ---------- dòng thời gian: nếu đối thủ đánh cầu trước lúc bắt đầu thì lùi điểm bắt đầu cho thấy cú đánh đó ---------- */
  function timeline(tech) {
    const a = tech.anim, s = a.shuttle;
    const th = s ? (s.noHit ? s.t0 : s.tc - s.tin) : 0;
    const pre = s && !s.serve && a.opp !== false ? Math.max(0, Math.ceil((.45 - th) * 20) / 20) : 0;
    return {
      pre, pi: pre ? 1 : 0, dur: a.dur + pre,
      phases: pre ? [[0, pre, 'Đối thủ đánh sang']].concat(a.phases.map(p => [p[0] + pre, p[1] + pre, p[2]])) : a.phases
    };
  }
  function shifted(a, pre) {
    if (!pre) return a;
    const sh = Object.assign({}, a.shuttle);
    if (sh.noHit) sh.t0 += pre; else sh.tc += pre;
    return Object.assign({}, a, {
      dur: a.dur + pre, shuttle: sh,
      keys: a.keys.map(k => Object.assign({}, k, { t: k.t + pre })),
      focus: (a.focus || []).map(f => Object.assign({}, f, { t: [f.t[0] + pre, f.t[1] + pre] }))
    });
  }

  /* ---------- dựng sẵn một động tác: chuẩn hoá tư thế, tính đường bay cầu, vệt vợt ---------- */
  /* phiên bản so sánh một lỗi: mode 'sai' sửa tư thế theo bad.edit, 'dung' giữ nguyên; cả hai tô cùng bộ phận */
  function variant(tech, vr) {
    const A = tech.anim; if (!vr) return A;
    const bad = tech.err[vr.err][2], sai = vr.mode === 'sai';
    let keys = A.keys, shuttle = A.shuttle, rally = A.rally;
    if (sai) {
      keys = fill(A.keys, A.grip ? GDEF : DEF).map(k => { const o = JSON.parse(JSON.stringify(k)); bad.edit && bad.edit(o); return o; });
      if (bad.shuttle) shuttle = Object.assign({}, A.shuttle, bad.shuttle);
      if (bad.rally) rally = Object.assign({}, A.rally, bad.rally);
    }
    // tự kiểm tra: chỉ tô bộ phận cần nhìn, không lộ đáp án
    if (vr.quiz) return Object.assign({}, A, { keys, shuttle, rally, focus: [{ t: [-1, A.dur + 1], part: bad.part, label: 'Đúng hay sai?', still: true }] });
    return Object.assign({}, A, { keys, shuttle, rally, focus: [{ t: [-1, A.dur + 1], part: bad.part, label: (sai ? '✗ ' + bad.sai : '✓ ' + bad.dung), tone: sai ? 'bad' : 'good', still: true }] });
  }
  function prepare(tech, vr) {
    if (tech.anim.grip) {
      const a = variant(tech, vr), keys = tangents(fill(a.keys, GDEF));
      const tg = V(.24, GR.C[1], GR.C[2]).applyAxisAngle(V(0, 0, 1), GR.tilt).add(V(0, 1, 3.5));
      return { grip: true, keys, dur: a.dur, phases: a.phases, focus: a.focus, pre: 0, shuttle: null, path: null, rkTrail: [], target: tg };
    }
    const TL = timeline(tech), a = shifted(variant(tech, vr), TL.pre), keys = tangents(fill(a.keys));
    const res = { keys, female: !!a.female, dur: a.dur, phases: TL.phases, pre: TL.pre, focus: a.focus, shuttle: null, path: null, rkTrail: [], feet: plantFeet(keys, a.dur) };
    const step = 1 / 60;
    for (let t = 0; t <= a.dur + 1e-9; t += step) { const p = poseAt(keys, t); res.rkTrail.push(toCourt(p, headPt(skeleton(p)))); }
    // đánh đôi: đồng đội và hai đối thủ, mỗi người có tư thế riêng (toạ độ trên sân)
    if (a.team) res.team = a.team.map(m => { const ks = tangents(fill(m.keys)); return { who: m.who, female: !!m.female, keys: ks, feet: plantFeet(ks, a.dur), t0: 0 }; });
    if (a.rally) { res.shuttle = rallyPrep(a.rally, res, keys); res.path = res.shuttle.segs.reduce((o, g) => o.concat(g.arr), []); }
    if (a.shuttle && a.shuttle.serve) {                             // giao cầu: cầu cầm ở tay trái, thả ra rồi đánh
      const s = a.shuttle, L1 = V(...s.to);
      if (a.opp !== false) res.opp = idleOpp((a.opp && a.opp.pos) || [-.9, -3.1], s.tc, a.dur);
      const pd = poseAt(keys, s.td), H = toCourt(pd, heldPt(skeleton(pd)));
      const pc = poseAt(keys, s.tc), C = toCourt(pc, headPt(skeleton(pc))), T = s.tc - s.td;
      const inc = fly(H, aim(H, C, T), T), o = overNet(C, L1, s.tout), out = o.arr;
      res.shuttle = { t0: s.td, tc: s.tc, inc, out, land: o.L, C, held: true };
      res.path = out;
    } else if (a.shuttle) {
      const s = a.shuttle, L1 = V(...s.to);
      const th = s.noHit ? s.t0 : s.tc - s.tin;                      // lúc đối thủ đánh cầu
      if (a.opp !== false) res.opp = makeOpp(s, th, a.dur);
      const S0 = res.opp ? res.opp.hit : V(...s.from);
      if (s.noHit) {                                                 // cầu chỉ bay sang, người chính không đánh
        const inc = fly(S0, aim(S0, L1, s.tin), s.tin);
        res.shuttle = { t0: th, tc: th + s.tin, inc, out: [L1], land: L1, noHit: true };
        res.path = inc;
      } else {
        const pc = poseAt(keys, s.tc), C = toCourt(pc, headPt(skeleton(pc)));
        const inc = fly(S0, aim(S0, C, s.tin), s.tin), o = overNet(C, L1, s.tout), out = o.arr;
        res.shuttle = { t0: th, tc: s.tc, inc, out, land: o.L, C, spin: !!s.spin };
        res.path = inc.concat(out);
      }
    }
    if (a.prints) res.prints = footprints(res, keys);
    // điểm nhìn của máy quay: giữa các vị trí đứng
    const xs = keys.map(k => k.pos[0]), zs = keys.map(k => k.pos[1]);   // tâm vùng di chuyển (và điểm chạm cầu) để người, vợt luôn trong khung
    if (res.shuttle && res.shuttle.C) { xs.push(res.shuttle.C.x); zs.push(res.shuttle.C.z); }
    res.target = a.target ? V(...a.target) : V((Math.min(...xs) + Math.max(...xs)) / 2, 1.05, (Math.min(...zs) + Math.max(...zs)) / 2 - .25);
    // khuỷu tay xoay liền mạch cho mọi người trên sân
    for (const c of [res, res.opp].concat(res.team || [])) if (c && c.keys) c.sw = swivel(c, a.dur - (c.t0 || 0) + .05);
    return res;
  }
  /* cầu qua nhiều người: hits = [[t, người], ...], người 0 là người chính, 1.. là team[người - 1] */
  function rallyPrep(R, res, keys) {
    const ks = i => i === 0 ? keys : res.team[i - 1].keys;
    const H = R.hits.map(([t, i]) => { const p = poseAt(ks(i), t); return { t, i, C: toCourt(p, headPt(skeleton(p))) }; });
    const segs = [];
    for (let j = 0; j + 1 < H.length; j++) {
      const A = H[j], B = H[j + 1], T = B.t - A.t, arr = fly(A.C, aim(A.C, B.C, T), T), h = netY(arr);
      // hai điểm chạm và thời gian đã cố định: nếu xuyên lưới thì nâng vồng đường bay vừa đủ qua lưới
      if (h && h.y < NET) { const n = arr.length - 1, ic = Math.min(n - 1, Math.max(1, h.i)), b = NET - h.y; arr.forEach((p, i) => { p.y += b * Math.sin(Math.PI / 2 * (i <= ic ? i / ic : (n - i) / (n - ic))); }); }   // nâng nhiều nhất đúng chỗ qua lưới
      segs.push({ t0: A.t, t1: B.t, arr });
    }
    const L = H[H.length - 1], o = overNet(L.C, V(...R.to), R.tout), L1 = o.L;
    segs.push({ t0: L.t, t1: L.t + o.T, arr: o.arr });
    const main = H.find(h => h.i === 0) || H[0];
    return { rally: true, segs, hits: H, land: L1, t0: H[0].t, tc: main.t, C: main.C, heldBy: R.held ? H[0].i : -1 };
  }
  /* vị trí trên đường bay tính sẵn: nội suy giữa hai mẫu để xem chậm vẫn mượt */
  function pickPath(arr, tt) {
    const n = arr.length - 1, x = Math.min(n, Math.max(0, tt / DT)), i = Math.min(n, Math.floor(x)), j = Math.min(n, i + 1);
    return [arr[i].clone().lerp(arr[j], x - i), arr[Math.max(0, i - 2)], arr[Math.min(n, j + 2)]];
  }
  function shuttleAt(sh, t) {
    if (!sh || t < sh.t0) return null;
    if (sh.rally) {
      const g = sh.segs.find(g => t <= g.t1);
      if (!g) { const p = sh.land.clone(); p.y = .02; return { p, dir: V(1, -.15, .3), rest: true }; }
      const [p, a, b] = pickPath(g.arr, t - g.t0); return { p, dir: b.clone().sub(a) };
    }
    if (t <= sh.tc) { const [p, a, b] = pickPath(sh.inc, t - sh.t0); return { p, dir: b.clone().sub(a) }; }
    const tt = t - sh.tc, T = (sh.out.length - 1) * DT;
    if (tt <= T) { const [p, a, b] = pickPath(sh.out, tt); return { p, dir: b.clone().sub(a) }; }
    const p = sh.land.clone(); p.y = .02; return { p, dir: V(1, -.15, .3), rest: true };   // nằm trên sàn
  }

  /* ---------- sân ---------- */
  function court(scene, col) {
    const g = new THREE.Group();
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshLambertMaterial({ color: col.floor }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; g.add(floor);
    const cm = new THREE.Mesh(new THREE.PlaneGeometry(6.1 + .8, 13.4 + 1.2), new THREE.MeshLambertMaterial({ color: col.court }));
    cm.rotation.x = -Math.PI / 2; cm.position.y = .002; cm.receiveShadow = true; g.add(cm);
    const lm = new THREE.MeshBasicMaterial({ color: 0xf4f4ee });
    const line = (x0, z0, x1, z1) => {
      const w = .04, m = new THREE.Mesh(new THREE.PlaneGeometry(Math.abs(x1 - x0) || w, Math.abs(z1 - z0) || w), lm);
      m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, .004, (z0 + z1) / 2); g.add(m);
    };
    const W = 3.05, w = 2.59, L = 6.7;
    for (const s of [-1, 1]) {
      line(-W, s * L, W, s * L);             // biên cuối
      line(-W, s * 5.94, W, s * 5.94);       // biên giao cầu xa (đánh đôi)
      line(-W, s * 1.98, W, s * 1.98);       // vạch giao cầu gần
      line(0, s * 1.98, 0, s * L);           // vạch giữa
    }
    for (const x of [-W, -w, w, W]) line(x, -L, x, L);
    // lưới
    const post = new THREE.MeshLambertMaterial({ color: 0x2a2f38 });
    for (const x of [-W - .05, W + .05]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.025, .025, 1.55, 10), post); p.position.set(x, .775, 0); p.castShadow = true; g.add(p); }
    const net = new THREE.Mesh(new THREE.PlaneGeometry(2 * W + .1, .76), new THREE.MeshBasicMaterial({ color: col.net, transparent: true, opacity: .55, side: THREE.DoubleSide, depthWrite: false }));
    net.position.set(0, 1.55 - .38, 0); g.add(net);
    const tape = new THREE.Mesh(new THREE.BoxGeometry(2 * W + .1, .04, .01), new THREE.MeshBasicMaterial({ color: 0xffffff })); tape.position.set(0, 1.53, 0); g.add(tape);
    scene.add(g);
    return { floor, cm, g };
  }

  /* ---------- người chơi ---------- */
  function player(parent, col) {
    col = col || {};
    const M = c => new THREE.MeshLambertMaterial({ color: c });
    const mat = { shirt: M(col.shirt || 0xe0573a), shorts: M(col.shorts || 0x27344d), skin: M(0xf0c39a), shoe: M(0xf5f5f5), hair: M(0x2a1d17), frame: M(0x1f2430), grip: M(0xf2f2f2), acc: M(0xd9342b) };
    const g = new THREE.Group(); parent.add(g);
    const cyl = new THREE.CylinderGeometry(1, 1, 1, 14), sph = new THREE.SphereGeometry(1, 18, 12);
    const mk = (geo, m) => { const x = new THREE.Mesh(geo, m); x.castShadow = true; g.add(x); return x; };
    const bone = (r, m) => { const x = mk(cyl, m); x.userData.r = r; return x; };
    const ball = (r, m) => { const x = mk(sph, m); x.scale.setScalar(r); return x; };
    const parts = {
      torso: mk(new THREE.CylinderGeometry(.17, .13, 1, 16), mat.shirt), hips: mk(new THREE.CylinderGeometry(.15, .16, .2, 16), mat.shorts),
      head: ball(B.head, mat.skin), hair: ball(B.head * .99, mat.hair), tail: ball(1, mat.hair), neckB: bone(.045, mat.skin),
      shR: ball(.07, mat.shirt), shL: ball(.07, mat.shirt), upR: bone(.055, mat.shirt), upL: bone(.055, mat.shirt),
      elR: ball(.045, mat.skin), elL: ball(.045, mat.skin), foR: bone(.04, mat.skin), foL: bone(.04, mat.skin),
      haR: ball(.045, mat.skin), haL: ball(.042, mat.skin),
      thR: bone(.075, mat.shorts), thL: bone(.075, mat.shorts), knR: ball(.06, mat.skin), knL: ball(.06, mat.skin),
      shinR: bone(.052, mat.skin), shinL: bone(.052, mat.skin),
      ftR: mk(new THREE.BoxGeometry(.1, .07, .27), mat.shoe), ftL: mk(new THREE.BoxGeometry(.1, .07, .27), mat.shoe)
    };
    // vợt: trục y dọc cán, trục z là pháp tuyến mặt vợt
    const rk = new THREE.Group(); g.add(rk);
    const rmk = (geo, m, y) => { const x = new THREE.Mesh(geo, m); x.position.y = y; x.castShadow = true; rk.add(x); return x; };
    rmk(new THREE.CylinderGeometry(.016, .018, RK.gripEnd - RK.butt, 10), mat.grip, (RK.gripEnd + RK.butt) / 2);
    rmk(new THREE.CylinderGeometry(.005, .005, RK.shaftEnd - RK.gripEnd, 6), mat.frame, (RK.shaftEnd + RK.gripEnd) / 2);
    const ring = rmk(new THREE.TorusGeometry(1, .07, 8, 40), mat.acc, RK.head); ring.scale.set(RK.hw, RK.hh, RK.hw);
    const str = rmk(new THREE.CircleGeometry(1, 32), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .28, side: THREE.DoubleSide, depthWrite: false }), RK.head);
    str.scale.set(RK.hw, RK.hh, 1); str.castShadow = false;
    // mặt vợt có lưới đan: vẽ vài dây cho dễ thấy mặt vợt nghiêng thế nào
    const sm = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: .55 }), pts = [];
    for (let i = -3; i <= 3; i++) { const x = i / 4 * RK.hw, h = RK.hh * Math.sqrt(1 - (x / RK.hw) ** 2); pts.push(V(x, RK.head - h, 0), V(x, RK.head + h, 0)); }
    for (let i = -4; i <= 4; i++) { const y = i / 5 * RK.hh, w = RK.hw * Math.sqrt(1 - (y / RK.hh) ** 2); pts.push(V(-w, RK.head + y, 0), V(w, RK.head + y, 0)); }
    rk.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), sm));
    parts.rk = rk; parts.tail.userData.r = .048; parts.tail.visible = false;   // tóc buộc đuôi ngựa: nhân vật nữ
    const res = { g, parts, female(on) { parts.tail.visible = !!on; if (res.skin) res.skin.female(!!on); } };
    if (window.BD_SKIN) res.skin = window.BD_SKIN(res, col);         // nhân vật 3D có da thịt (nếu trang đã nạp mô hình)
    return res;
  }
  const Y = V(0, 1, 0), tmpQ = new THREE.Quaternion();
  function place(m, a, b) {
    const d = b.clone().sub(a), L = d.length();
    m.position.copy(a).add(b).multiplyScalar(.5);
    m.quaternion.setFromUnitVectors(Y, d.divideScalar(L || 1));
    const r = m.userData.r; m.scale.set(r, L, r);
  }
  function basis(m, x, y, z) { m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); }
  function pose(pl, s) {
    const q = pl.parts, fwd = s.right.clone().cross(s.up);   // hướng mặt người (-z khi đứng thẳng)
    const tmid = s.P.clone().add(s.neck).multiplyScalar(.5);
    q.torso.position.copy(s.P.clone().add(s.up.clone().multiplyScalar(.22)).lerp(tmid, .5));
    basis(q.torso, s.right, s.up, fwd.clone().negate()); q.torso.scale.set(1, .44, .62);
    q.hips.position.copy(s.P).add(V(0, -.04, 0)); basis(q.hips, V(1, 0, 0), V(0, 1, 0), V(0, 0, 1)); q.hips.scale.set(1, 1, .7);
    q.head.position.copy(s.head);
    q.hair.position.copy(s.head).add(s.up.clone().multiplyScalar(.03)).add(fwd.clone().multiplyScalar(.04));   // fwd thực ra hướng ra sau lưng
    if (q.tail.visible) place(q.tail, s.head.clone().add(fwd.clone().multiplyScalar(.1)).add(s.up.clone().multiplyScalar(.02)), s.head.clone().add(fwd.clone().multiplyScalar(.15)).add(s.up.clone().multiplyScalar(-.13)));
    place(q.neckB, s.neck.clone().add(s.up.clone().multiplyScalar(-.03)), s.head);
    q.shR.position.copy(s.shR); q.shL.position.copy(s.shL);
    place(q.upR, s.shR, s.elR); place(q.upL, s.shL, s.elL); q.elR.position.copy(s.elR); q.elL.position.copy(s.elL);
    place(q.foR, s.elR, s.wrR); place(q.foL, s.elL, s.wrL); q.haR.position.copy(s.wrR); q.haL.position.copy(s.wrL);
    place(q.thR, s.hipR, s.knR); place(q.thL, s.hipL, s.knL); q.knR.position.copy(s.knR); q.knL.position.copy(s.knL);
    place(q.shinR, s.knR, s.ftR); place(q.shinL, s.knL, s.ftL);
    for (const [m, a] of [[q.ftR, s.ftR], [q.ftL, s.ftL]]) {
      m.position.set(a.x, Math.max(.035, a.y - B.ankle + .035), a.z - .07);
      m.quaternion.identity();
    }
    basis(q.rk, s.rk.b, s.rk.d, s.rk.n); q.rk.position.copy(s.rk.o);
    if (pl.skin) pl.skin.pose(s);
  }

  /* quả cầu: đầu bấc tròn, váy lông hình nón (phóng to 2 lần cho dễ nhìn) */
  function shuttleMesh(parent) {
    const g = new THREE.Group();
    const cork = new THREE.Mesh(new THREE.SphereGeometry(.026, 14, 10), new THREE.MeshLambertMaterial({ color: 0xf2efe6 }));
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(.034, .013, .06, 16, 1, true), new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide }));
    skirt.position.y = -.04; cork.castShadow = skirt.castShadow = true;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(.015, .015, .008, 14), new THREE.MeshLambertMaterial({ color: 0xd9342b })); band.position.y = -.012;
    g.add(cork, skirt, band); g.scale.setScalar(2); parent.add(g); return g;
  }

  /* =========================================================
     CẢNH CẬN BÀN TAY CẦM VỢT (bài cầm vợt)
     Khung cảnh: cán vợt nằm dọc trục x (đầu vợt về +x), lòng bàn tay quay về +z, ngón tay duỗi về +y.
     Trường tư thế: ap tay xa cán (0 cầm, 1 mở ra xa) · cu ngón tay cuộn (0 duỗi, 1 ôm cán)
       th ngón cái (0 vòng qua cán: thuận tay, 1 áp phẳng dọc cán: trái tay) · rl xoay cán (độ)
       lo cầm lỏng (0 chặt, 1 lỏng) · ix ngón trỏ duỗi dọc cán (0 không, 1 có) · gx tay trượt dọc cán (m)
     ========================================================= */
  const GDEF = { ap: 1, cu: 0, th: 0, rl: 0, lo: .6, ix: 0, gx: 0 };
  const gposeAt = (keys, t) => { const o = {}; for (const f of Object.keys(GDEF)) o[f] = field(keys, f, t); return o; };
  const GR = { R: .016, Rw: .029, C: [0, .056, .029], tilt: 1.15 };       // tilt: xoay cả cảnh cho vợt dựng chéo lên          // bán kính cán, vòng ôm của ngón, tâm cán (y, z)
  function gripRig(parent) {
    const M = c => new THREE.MeshLambertMaterial({ color: c });
    const skin = M(0xf0c39a), g = new THREE.Group(); parent.add(g);
    const cyl = new THREE.CylinderGeometry(1, 1, 1, 12), sph = new THREE.SphereGeometry(1, 14, 10);
    const hand = new THREE.Group(); g.add(hand);
    const mk = (geo, m, par) => { const x = new THREE.Mesh(geo, m); x.castShadow = true; (par || hand).add(x); return x; };
    // lòng bàn tay, cổ tay, cẳng tay
    const palm = mk(new THREE.BoxGeometry(.088, .1, .026), skin); palm.position.set(0, 0, 0);
    const heel = mk(sph, skin); heel.scale.set(.046, .03, .016); heel.position.set(0, -.045, 0);
    const fore = mk(new THREE.CylinderGeometry(.03, .035, .2, 14), M(0xe0573a)); fore.position.set(0, -.16, -.004);
    const wrist = mk(new THREE.CylinderGeometry(.034, .034, .06, 14), skin); wrist.position.set(0, -.07, 0);
    // ngón tay: mỗi ngón 3 đốt
    const F = { index: { x: .03, L: [.044, .027, .022], r: .0095 }, middle: { x: .0095, L: [.048, .03, .024], r: .0098 },
      ring: { x: -.011, L: [.045, .028, .022], r: .0094 }, pinky: { x: -.031, L: [.036, .022, .019], r: .0085 },
      thumb: { L: [.04, .032, .027], r: .011 } };
    const fingers = {};
    for (const [n, f] of Object.entries(F)) {
      fingers[n] = { segs: f.L.map(() => { const m = mk(cyl, skin); m.userData.r = f.r; return m; }), knu: [0, 1, 2, 3].map(() => { const m = mk(sph, skin); m.scale.setScalar(f.r * 1.04); return m; }), f };
    }
    // vợt: cán bát giác, một mặt rộng tô sọc để thấy cán xoay
    const rk = new THREE.Group(); g.add(rk);
    const R = GR.R, C = GR.C;
    rk.position.set(0, C[1], C[2]);
    const hdl = new THREE.Mesh(new THREE.CylinderGeometry(R, R, .22, 8), M(0xf2f2f2)); hdl.rotation.z = -Math.PI / 2; hdl.position.x = .05; hdl.castShadow = true; rk.add(hdl);
    const butt = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.12, R * 1.12, .012, 8), M(0x1f2430)); butt.rotation.z = -Math.PI / 2; butt.position.x = -.066; rk.add(butt);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(.2, .012, .002), new THREE.MeshBasicMaterial({ color: 0xd9342b }));
    const sg = new THREE.Group(); sg.add(stripe); stripe.position.z = R * Math.cos(Math.PI / 8) + .0005; sg.rotation.x = Math.PI / 4; sg.position.x = .05; rk.add(sg);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(.0045, .0045, .2, 8), M(0x1f2430)); shaft.rotation.z = -Math.PI / 2; shaft.position.x = .26; rk.add(shaft);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1, .065, 8, 44), M(0xd9342b)); ring.scale.set(RK.hh, RK.hw, RK.hw); ring.position.x = .36 + RK.hh; rk.add(ring);
    const str = new THREE.Mesh(new THREE.CircleGeometry(1, 32), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .3, side: THREE.DoubleSide, depthWrite: false }));
    str.scale.set(RK.hh, RK.hw, 1); str.position.copy(ring.position); rk.add(str);
    const parts = { palm, heel, fore, wrist, hdl, stripe };
    for (const [n, o] of Object.entries(fingers)) { o.segs.forEach((m, i) => parts[n + 's' + i] = m); o.knu.forEach((m, i) => parts[n + 'k' + i] = m); }
    const res = { g, hand, rk, fingers, parts };
    if (window.BD_SKIN_GRIP) res.skin = window.BD_SKIN_GRIP(res);    // bàn tay có da thịt (nếu trang đã nạp mô hình)
    return res;
  }
  /* vị trí khớp ngón tay theo tư thế */
  function gripJoints(p) {
    const C = GR.C, Rw = GR.Rw + p.lo * .006, out = {};
    const lerpP = (a, b, u) => a.map((x, i) => x + (b[i] - x) * u);
    for (const n of ['index', 'middle', 'ring', 'pinky']) {
      const x = { index: .03, middle: .0095, ring: -.011, pinky: -.031 }[n], L = { index: [.044, .027, .022], middle: [.048, .03, .024], ring: [.045, .028, .022], pinky: [.036, .022, .019] }[n];
      const B = [x, .05, .004];
      // duỗi thẳng
      const open = [B]; let y = B[1]; for (const l of L) { y += l; open.push([x, y, .004 + (y - B[1]) * .08]); }
      // ôm quanh cán: đi theo vòng tròn quanh tâm cán
      const th0 = Math.atan2(B[2] - C[2], B[1] - C[1]); let s = 0; const wrap = [B];
      for (const l of L) { s += l; const a = th0 + s / Rw; wrap.push([x, C[1] + Rw * Math.cos(a), C[2] + Rw * Math.sin(a)]); }
      let J = open.map((o, i) => lerpP(o, wrap[i], p.cu));
      if (n === 'index' && p.ix > 0) {                               // ngón trỏ duỗi dọc theo cán
        const ext = [B, [x + .02, C[1] + .012, C[2] + .022], [x + .045, C[1] + .004, C[2] + .028], [x + .066, C[1], C[2] + .03]];
        J = J.map((o, i) => lerpP(o, ext[i], p.ix));
      }
      out[n] = J;
    }
    const TB = [.044, -.012, .006];
    const tOpen = [TB, [.062, .008, .012], [.082, .024, .016], [.1, .038, .018]];
    const tWrap = [TB, [.047, .024, .03], [.032, .044, .05], [.012, .054, .058]];   // vòng qua mặt trước cán, gặp ngón giữa
    const tFlat = [TB, [.05, .03, .042], [.074, .05, .054], [.1, .056, .057]];       // áp phẳng dọc cán, chỉ về đầu vợt
    const tGrip = tWrap.map((w, i) => lerpP(w, tFlat[i], p.th));
    out.thumb = tOpen.map((o, i) => lerpP(o, tGrip[i], Math.min(1, p.cu * 1.15)));
    return out;
  }
  function gripPose(rig, p) {
    const J = rig.J = gripJoints(p);
    for (const [n, o] of Object.entries(rig.fingers)) {
      const j = J[n].map(a => V(...a));
      o.segs.forEach((m, i) => place(m, j[i], j[i + 1]));
      o.knu.forEach((m, i) => m.position.copy(j[i]));
    }
    rig.hand.position.set(p.gx, -.012 * p.ap, -.11 * p.ap);
    rig.hand.rotation.set(-.35 * p.ap, 0, 0);
    rig.rk.rotation.set(p.rl * D2R, 0, 0);
    if (rig.skin) rig.skin.pose(J);
  }
  const GPARTS = {
    thumb: { m: ['thumbs0', 'thumbs1', 'thumbs2', 'thumbk1', 'thumbk2', 'thumbk3'], c: J => J.thumb[2] },
    index: { m: ['indexs0', 'indexs1', 'indexs2', 'indexk1', 'indexk2', 'indexk3'], c: J => J.index[2] },
    vshape: { m: ['thumbs0', 'thumbs1', 'thumbk1', 'indexs0', 'indexk1'], c: J => J.thumb[1].map((x, i) => (x + J.index[1][i]) / 2) },
    fingers: { m: ['middles0', 'middles1', 'middles2', 'rings0', 'rings1', 'rings2', 'pinkys0', 'pinkys1', 'pinkys2', 'middlek1', 'middlek2', 'ringk1', 'ringk2', 'pinkyk1', 'pinkyk2'], c: J => J.ring[2] },
    palm: { m: ['palm', 'heel'], c: () => [0, 0, .014] },
    handle: { m: ['hdl'], c: () => [.1, GR.C[1], GR.C[2]] }
  };

  /* =========================================================
     TRÌNH XEM: một bộ dựng hình WebGL dùng chung cho cả trang
     ========================================================= */
  function Viewer(box) {
    const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    box.appendChild(r.domElement);
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(40, 1, .05, 120);
    const world = new THREE.Group(); scene.add(world);
    const hemi = new THREE.HemisphereLight(0xffffff, 0x445544, .75); scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xffffff, .85); sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 30 });
    scene.add(sun, sun.target);
    const fill = new THREE.DirectionalLight(0xffffff, .45); fill.position.set(-2, 5, -8); scene.add(fill);
    const pal = { dark: { bg: 0x14171d, floor: 0x1d2a24, court: 0x2f6e55, net: 0xdde3e8 }, light: { bg: 0xe8eee9, floor: 0xb9c9bd, court: 0x3f8a6a, net: 0x2b2f36 } };
    let theme = document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
    const ct = court(world, pal[theme]);
    const pl = player(world), sh = shuttleMesh(world);
    const op = player(world, { shirt: 0x3a7bd5, shorts: 0x2b2f36 }); op.g.visible = false;
    const mate = player(world, { shirt: 0xf2c230, shorts: 0x27344d }), op2 = player(world, { shirt: 0x3a7bd5, shorts: 0x2b2f36 });
    mate.g.visible = op2.g.visible = false;
    const prints = [];
    for (let i = 0; i < 40; i++) {
      const g = new THREE.Group(), m = new THREE.Mesh(new THREE.CircleGeometry(1, 20), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false }));
      m.rotation.x = -Math.PI / 2; m.scale.set(.045, .11, 1); g.add(m); g.visible = false; world.add(g); prints.push(g);
    }
    /* ---------- điểm nhấn: tô sáng bộ phận cần chú ý, mũi tên chỉ chiều xoay, nhãn chữ ---------- */
    const PARTS = {
      wrist: { m: ['haR', 'foR'], c: s => s.wrR }, elbow: { m: ['elR', 'upR'], c: s => s.elR },
      armR: { m: ['upR', 'elR', 'foR', 'haR'], c: s => s.elR }, armL: { m: ['upL', 'elL', 'foL', 'haL'], c: s => s.wrL },
      hips: { m: ['hips', 'torso'], c: s => s.P.clone().add(s.up.clone().multiplyScalar(.12)) },
      legR: { m: ['thR', 'knR', 'shinR', 'ftR'], c: s => s.knR }, legL: { m: ['thL', 'knL', 'shinL', 'ftL'], c: s => s.knL },
      legs: { m: ['thR', 'knR', 'shinR', 'thL', 'knL', 'shinL'], c: s => s.knR.clone().add(s.knL).multiplyScalar(.5) },
      feet: { m: ['ftR', 'ftL'], c: s => s.ftR.clone().add(s.ftL).multiplyScalar(.5) }
    };
    const hlMats = {
      hi: new THREE.MeshLambertMaterial({ color: 0xffc23d, emissive: 0x7a4b00 }),
      bad: new THREE.MeshLambertMaterial({ color: 0xff5a52, emissive: 0x6a0a06 }),
      good: new THREE.MeshLambertMaterial({ color: 0x3fcf8e, emissive: 0x0b4a2c })
    };
    const TONE = { hi: ['#ffd84a', '#1a1a1a'], bad: ['#ff5a52', '#fff'], good: ['#2fb57a', '#fff'] };
    function mkArrow(parent) {
      const a = new THREE.Group(), inn = new THREE.Group(); a.add(inn); parent.add(a); a.visible = false;
      const m = new THREE.MeshBasicMaterial({ color: 0xffd84a, transparent: true, depthTest: false, depthWrite: false }), A = Math.PI * 1.45, R = .13;
      const pts = []; for (let i = 0; i <= 24; i++) { const t = i / 24 * A; pts.push(V(Math.cos(t) * R, 0, Math.sin(t) * R)); }
      const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 32, .017, 6), m);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(.04, .085, 12), m);
      cone.position.set(Math.cos(A) * R, 0, Math.sin(A) * R); cone.quaternion.setFromUnitVectors(Y, V(-Math.sin(A), 0, Math.cos(A)));
      tube.renderOrder = cone.renderOrder = 5; inn.add(tube, cone);
      return [a, inn];
    }
    const [arrow, arrowIn] = mkArrow(pl.g);
    // cảnh cận bàn tay cầm vợt
    const rig = gripRig(world); rig.g.visible = false; rig.g.position.set(0, 1, 3.5); rig.g.rotation.z = GR.tilt;
    const [gArrow, gArrowIn] = mkArrow(rig.g);
    // nhãn chữ: lớp HTML nằm trên khung hình
    box.style.position = box.style.position || 'relative';
    const ov = document.createElement('div');
    ov.style.cssText = 'position:absolute;inset:0;pointer-events:none;opacity:0;transition:opacity .2s';
    ov.innerHTML = '<svg width="100%" height="100%" style="position:absolute;inset:0;overflow:visible"><line stroke="#ffd84a" stroke-width="2.5"/><circle r="5" fill="#ffd84a"/></svg>'
      + '<div style="position:absolute;left:0;top:0;background:#ffd84a;color:#1a1a1a;font-weight:800;font-size:15px;line-height:1.25;padding:.35em .85em;border-radius:999px;box-shadow:0 2px 10px rgba(0,0,0,.25);max-width:62%;white-space:normal;text-align:center"></div>';
    box.appendChild(ov);
    const ovLine = ov.querySelector('line'), ovDot = ov.querySelector('circle'), ovLab = ov.querySelector('div');
    let focus = null;
    function setFocus(f) {
      if (f === focus) return;
      focus = f || null;
      const grip = !!(st.cur && st.cur.grip), map = grip ? GPARTS : PARTS;
      const on = focus && map[focus.part] ? map[focus.part].m : [];
      for (const [set, act] of [[pl.parts, !grip], [rig.parts, grip]])
        for (const [k, m] of Object.entries(set)) {
          if (!m.material) continue;
          if (!m.userData.m0) m.userData.m0 = m.material;
          m.material = act && on.includes(k) ? hlMats[focus.tone || 'hi'] : m.userData.m0;
        }
      if (pl.skin) pl.skin.hl(grip ? [] : on, focus && focus.tone);
      if (rig.skin) rig.skin.hl(grip && focus ? [focus.part] : [], focus && focus.tone);
      if (focus) {
        const [bg, fg] = TONE[focus.tone || 'hi'];
        ovLab.textContent = focus.label || ''; ovLab.style.background = bg; ovLab.style.color = fg;
        ovLine.setAttribute('stroke', bg); ovDot.setAttribute('fill', bg);
      }
      ov.style.opacity = focus && focus.label ? 1 : 0;
    }
    const focusAt = (c, t) => (c.focus || []).find(f => t >= f.t[0] && t <= f.t[1]) || null;
    function drawFocus(s) {
      arrow.visible = gArrow.visible = false; st.fc = null;
      if (!focus) return;
      if (st.cur.grip) {
        const gp = GPARTS[focus.part]; if (!gp) return;
        rig.g.updateMatrix(); rig.hand.updateMatrix();
        const c = V(...gp.c(rig.J));
        if (focus.part !== 'handle') c.applyMatrix4(rig.hand.matrix);
        st.fc = c.applyMatrix4(rig.g.matrix);
        if (focus.spin) {                                            // mũi tên xoay quanh trục cán
          gArrow.visible = true; basis(gArrow, V(0, 1, 0), V(1, 0, 0), V(0, 0, -1));
          gArrow.position.set(.12, GR.C[1], GR.C[2]); gArrowIn.scale.set(.42, 1, .42 * focus.spin);
        }
        return;
      }
      pl.g.updateMatrix(); st.fc = PARTS[focus.part].c(s).clone().applyMatrix4(pl.g.matrix);
      if (focus.spin) {
        arrow.visible = true;
        const hip = focus.part === 'hips', ax = hip ? s.up.clone() : s.wrR.clone().sub(s.elR).normalize();
        const x = Math.abs(ax.y) < .9 ? V(0, 1, 0).cross(ax).normalize() : V(1, 0, 0).cross(ax).normalize();
        basis(arrow, x, ax, x.clone().cross(ax));
        arrow.position.copy(hip ? s.P.clone().add(s.up.clone().multiplyScalar(.12)) : s.elR.clone().lerp(s.wrR, .7));
        arrowIn.scale.set(hip ? 2.1 : 1, 1, (hip ? 2.1 : 1) * focus.spin);
      }
    }
    function placeLabel() {
      if (!focus || !focus.label || !st.fc) return;
      const v = st.fc.clone(); v.x *= st.mirror ? -1 : 1; v.project(cam);
      const x = (v.x + 1) / 2 * W, y = (1 - v.y) / 2 * H, lw = ovLab.offsetWidth, lh = ovLab.offsetHeight;
      // nhãn đặt ở khoảng trống phía trên (dưới tên giai đoạn), đường chỉ kéo xuống bộ phận
      const left = x < W / 2, bx = left ? 12 : W - lw - 12, by = y < 110 ? H - lh - 44 : 52;
      ovLab.style.transform = `translate(${bx}px,${by}px)`;
      ovLine.setAttribute('x1', x); ovLine.setAttribute('y1', y);
      ovLine.setAttribute('x2', Math.max(bx + 14, Math.min(bx + lw - 14, x))); ovLine.setAttribute('y2', by + lh / 2);
      ovDot.setAttribute('cx', x); ovDot.setAttribute('cy', y);
    }
    // đường bay của cầu và vệt đầu vợt
    const pathLine = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineDashedMaterial({ color: 0xffd25a, dashSize: .12, gapSize: .08, transparent: true, opacity: .8 }));
    const trail = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0x7fd3ff, transparent: true, opacity: .9 }));
    world.add(pathLine, trail);
    // bóng mờ của vợt khi vung nhanh: thấy rõ đường vung
    const ghosts = [];
    for (let i = 0; i < 5; i++) {
      const gp = new THREE.Group(), gr = new THREE.Group(); gp.add(gr); world.add(gp);
      const m = new THREE.MeshBasicMaterial({ color: 0x9fe0ff, transparent: true, opacity: .3, depthWrite: false });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1, .07, 6, 28), m); ring.scale.set(RK.hw, RK.hh, RK.hw); ring.position.y = RK.head;
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(.007, .007, RK.shaftEnd - RK.butt, 5), m); shaft.position.y = (RK.shaftEnd + RK.butt) / 2;
      gr.add(ring, shaft); gp.visible = false; ghosts.push({ gp, gr, m });
    }
    // vòng sáng ở điểm chạm cầu
    const flash = new THREE.Mesh(new THREE.RingGeometry(.08, .13, 32), new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
    flash.renderOrder = 2; world.add(flash);

    const st = { cur: null, t: 0, speed: 1, playing: true, mirror: false, az: 90, el: 14, dist: 5.4, trails: true, hold: 0, view: 'side', slow: true, opp: true };
    const VIEWS = { grip: [28, 22], wide: [14, 26], q: [38, 12], side: [90, 14], back: [0, 16], front: [180, 14], top: [90, 72] };
    let W = 0, H = 0;
    function resize() {
      const w = box.clientWidth, h = box.clientHeight; if (!w || !h || (w === W && h === H)) return;
      W = w; H = h; r.setSize(w, h, false); r.domElement.style.width = w + 'px'; r.domElement.style.height = h + 'px';
      cam.aspect = w / h; cam.updateProjectionMatrix();
    }
    function setTheme(t) {
      theme = t === 'light' ? 'light' : 'dark'; const p = pal[theme];
      scene.background = new THREE.Color(p.bg); ct.floor.material.color.set(p.floor); ct.cm.material.color.set(p.court);
    }
    setTheme(theme);

    function camUpdate() {
      if (!st.cur) return;
      const m = st.mirror ? -1 : 1, tg = (st.view === 'wide' ? (st.cur.team ? st.cur.target : V(st.cur.target.x * .5, .8, st.cur.target.z * .35)) : api.follow && st.fp ? st.fp : st.cur.target).clone(); tg.x *= m;
      const az = st.az * D2R * m, el = st.el * D2R;
      cam.position.set(tg.x + st.dist * Math.cos(el) * Math.sin(az), tg.y + st.dist * Math.sin(el), tg.z + st.dist * Math.cos(el) * Math.cos(az));
      cam.lookAt(tg);
      sun.position.set(tg.x + 3 * m, 8, tg.z + 4); sun.target.position.copy(tg);
    }
    function draw(t) {
      const c = st.cur; if (!c) return;
      const grip = !!c.grip;
      rig.g.visible = grip; pl.g.visible = !grip; ct.g.visible = !grip;
      if (grip) {                                                    // cảnh cận bàn tay: không có sân, người, cầu
        sh.visible = op.g.visible = mate.g.visible = op2.g.visible = trail.visible = pathLine.visible = flash.visible = false;
        ghosts.forEach(g => { g.gp.visible = false; });
        gripPose(rig, gposeAt(c.keys, t));
        setFocus(st.inPoster ? null : focusAt(c, t)); drawFocus(null);
        camUpdate(); r.render(scene, cam);
        if (!st.inPoster) placeLabel();
        return;
      }
      const p = frameAt(c, t), s = skeleton(p);
      pl.female(st.cur.female); pose(pl, s);
      pl.g.position.set(p.pos[0], 0, p.pos[1]); pl.g.rotation.y = p.yaw * D2R;
      st.fp = V(p.pos[0], 1.15, p.pos[1]);
      op.g.visible = !!(c.opp && st.opp && !st.inPoster);
      if (op.g.visible) {
        const po = frameAt(c.opp, t); pose(op, skeleton(po));
        op.g.position.set(po.pos[0], 0, po.pos[1]); op.g.rotation.y = po.yaw * D2R;
      }
      mate.g.visible = op2.g.visible = false;
      if (c.team) {
        const opps = [op, op2]; let k = 0;
        c.team.forEach(m => {
          const f = m.who === 'mate' ? mate : opps[k++]; if (!f) return;
          f.g.visible = m.who === 'mate' || st.opp || st.inPoster; if (!f.g.visible) return;
          const q = frameAt(m, t); f.female(m.female); pose(f, skeleton(q)); f.g.position.set(q.pos[0], 0, q.pos[1]); f.g.rotation.y = q.yaw * D2R;
        });
      }
      const sp = shuttleAt(c.shuttle, t);
      sh.visible = !!sp;
      if (sp) {
        let d = sp.dir.clone().normalize();
        const ts = c.shuttle.spin && !sp.rest ? t - c.shuttle.tc : -1;      // đánh lưới xoáy: cầu lộn vòng rồi mới ổn định lại
        if (ts > 0 && ts < .55) { const a = ts * 22, w = 1 - ts / .55; d = V(Math.sin(a) * .8, -Math.cos(a), .35).normalize().lerp(d, 1 - w).normalize(); }
        sh.position.copy(sp.p); sh.quaternion.setFromUnitVectors(V(0, -1, 0), d);
      }
      else if (c.shuttle && c.shuttle.rally && c.shuttle.heldBy >= 0 && t < c.shuttle.t0) {
        const hb = c.shuttle.heldBy, q = hb === 0 ? p : frameAt(c.team[hb - 1], t), qs = hb === 0 ? s : skeleton(q);
        sh.visible = true; sh.position.copy(toCourt(q, heldPt(qs))); sh.quaternion.identity();
      }
      else if (c.shuttle && c.shuttle.held && t < c.shuttle.t0) { sh.visible = true; sh.position.copy(toCourt(p, heldPt(s))); sh.quaternion.identity(); }
      // vết chân trên sàn (bài bước chân)
      prints.forEach((m, i) => {
        const pr = c.prints && c.prints[i]; m.visible = !!(pr && t >= pr.t && st.trails);
        if (!m.visible) return;
        m.position.set(pr.x, .006, pr.z); m.rotation.y = pr.yaw * D2R;
        m.children[0].material.opacity = Math.max(.18, .85 - (t - pr.t) * .22); m.children[0].material.color.set(pr.f === 'fr' ? 0xffd84a : 0xffffff);
      });
      // vệt đầu vợt trong 0,3 giây gần nhất
      if (st.trails) {
        const i1 = Math.min(c.rkTrail.length - 1, Math.round(t * 60)), i0 = Math.max(0, i1 - 18);
        trail.geometry.setFromPoints(c.rkTrail.slice(i0, i1 + 1));
      }
      trail.visible = pathLine.visible = st.trails;
      // bóng mờ vợt: chỉ hiện khi đầu vợt đi nhanh
      const hp = toCourt(p, headPt(s));
      ghosts.forEach((g, i) => {
        const tg = t - (i + 1) * .028;
        if (!st.trails || tg < 0) { g.gp.visible = false; return; }
        const pg = frameAt(c, tg), sg = skeleton(pg), hg = toCourt(pg, headPt(sg));
        const sp = hp.distanceTo(hg) / ((i + 1) * .028);
        if (sp < 6) { g.gp.visible = false; return; }
        g.gp.visible = true; g.gp.position.set(pg.pos[0], 0, pg.pos[1]); g.gp.rotation.y = pg.yaw * D2R;
        basis(g.gr, sg.rk.b, sg.rk.d, sg.rk.n); g.gr.position.copy(sg.rk.o);
        g.m.opacity = Math.min(1, (sp - 6) / 6) * .5 * (1 - i / 6);
      });
      // vòng sáng lúc chạm cầu
      const sc = c.shuttle, hh = sc && sc.rally ? sc.hits.filter(h => t >= h.t && t <= h.t + .3).pop() : null;
      const ft = hh ? (t - hh.t) / .3 : sc && !sc.noHit && !sc.rally ? (t - sc.tc) / .3 : -1;
      if (st.trails && ft >= 0 && ft <= 1) {
        flash.visible = true; flash.position.copy(hh ? hh.C : sc.C); flash.lookAt(cam.position);
        flash.scale.setScalar(1 + ft * 2.5); flash.material.opacity = .95 * (1 - ft);
      } else flash.visible = false;
      setFocus(st.inPoster ? null : focusAt(c, t)); drawFocus(s);
      camUpdate();
      r.render(scene, cam);
      if (!st.inPoster) placeLabel();
    }
    const sm = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
    let last = 0, raf = 0;
    function loop(now) {
      raf = requestAnimationFrame(loop);
      resize();
      const dt = last ? Math.min(.05, (now - last) / 1000) : 0; last = now;
      if (st.cur && st.playing) {
        if (st.hold > 0) st.hold -= dt;
        else {
          // chậm lại quanh lúc chạm cầu cho dễ nhìn
          const sc = st.cur.shuttle; let w = sc && !sc.noHit && st.slow ? 1 - .7 * Math.exp(-(((st.t - sc.tc) / .12) ** 2)) : 1;
          // và chậm lại trong lúc có điểm nhấn, đủ thời gian đọc nhãn
          if (st.slow) for (const f of st.cur.focus || []) { if (f.still) continue; const e = Math.min(sm((st.t - f.t[0] + .06) / .06), 1 - sm((st.t - f.t[1]) / .06)); w = Math.min(w, 1 - .62 * e); }
          st.t += dt * st.speed * w;
          if (st.loop && st.t >= st.loop[1]) { st.t = st.loop[1]; st.hold = .45; st.wrap = true; }   // lặp một bước
          else if (st.t >= st.cur.dur) { st.t = st.cur.dur; st.hold = .7; st.wrap = true; }
        }
        if (st.hold <= 0 && st.wrap) { st.wrap = false; st.t = st.loop ? st.loop[0] : 0; }
        api.onTime && api.onTime(st.t);
      }
      draw(st.t);
    }
    function start() { if (!raf) { last = 0; raf = requestAnimationFrame(loop); } }
    function stop() { cancelAnimationFrame(raf); raf = 0; }
    document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); else if (api.active) start(); });

    // kéo để xoay, chụm hai ngón hoặc lăn chuột để phóng to
    const zclamp = d => st.cur && st.cur.grip ? Math.min(1.4, Math.max(.22, d)) : Math.min(12, Math.max(2.2, d));
    const pts = new Map(); let drag = null, pinch = null;
    const el = r.domElement; el.style.touchAction = 'none';
    el.addEventListener('pointerdown', e => { el.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 1) drag = { x: e.clientX, y: e.clientY, az: st.az, el: st.el }; if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), dist: st.dist }; drag = null; } });
    el.addEventListener('pointermove', e => {
      if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pinch && pts.size === 2) { const [a, b] = [...pts.values()]; st.dist = zclamp(pinch.dist * pinch.d / Math.max(1, Math.hypot(a[0] - b[0], a[1] - b[1]))); api.onView && api.onView(null); return; }
      if (drag) { st.az = drag.az - (e.clientX - drag.x) * .45 * (st.mirror ? -1 : 1); st.el = Math.min(80, Math.max(2, drag.el + (e.clientY - drag.y) * .3)); api.onView && api.onView(null); }
    });
    const up = e => { pts.delete(e.pointerId); if (pts.size < 2) pinch = null; if (!pts.size) drag = null; };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    el.addEventListener('wheel', e => { e.preventDefault(); st.dist = zclamp(st.dist * Math.exp(e.deltaY * .001)); }, { passive: false });

    const cache = new Map();
    const api = {
      active: false,
      load(tech, vr) {
        const id = tech.id + (vr ? '|' + vr.err + vr.mode + (vr.quiz ? 'q' : '') : '');
        if (!cache.has(id)) cache.set(id, prepare(tech, vr));
        const keep = vr && !vr.quiz && st.cur && st.cur.tid === tech.id;            // đổi giữa sai / đúng: giữ thời điểm và góc nhìn
        st.cur = cache.get(id); st.cur.tid = tech.id; st.hold = 0; st.wrap = false;
        if (keep) { st.t = Math.min(st.t, st.cur.dur); } else {
          st.t = 0; st.playing = true;
          const v = tech.anim.view || 'side'; api.setView(v);
          st.dist = st.cur.dist0 = tech.anim.dist || 5.4;
        }
        st.cur.dist0 = tech.anim.dist || 5.4;
        pathLine.geometry.setFromPoints(st.cur.path || [V(0, -1, 0), V(0, -1, 0)]); pathLine.computeLineDistances();
        return st.cur;
      },
      show(on) { api.active = on; on ? start() : stop(); },
      play(on) { st.playing = on; if (on && st.t >= st.cur.dur) st.t = 0; st.hold = 0; },
      get playing() { return st.playing; }, get t() { return st.t; }, get view() { return st.view; },
      seek(t) { st.t = Math.max(0, Math.min(st.cur.dur, t)); st.hold = 0; st.wrap = false; },
      setSpeed(s) { st.speed = s; },
      setLoop(r) { st.loop = r ? [r[0], Math.min(r[1], st.cur ? st.cur.dur : r[1])] : null; },
      setView(v) { const a = VIEWS[v]; if (!a) return; if (st.view === 'wide' && v !== 'wide') st.dist = st.cur ? st.cur.dist0 : st.dist; st.az = a[0]; st.el = a[1]; st.view = v; if (v === 'wide') st.dist = st.cur && st.cur.team ? st.cur.dist0 : 10.5; api.onView && api.onView(v); },
      setMirror(m) { st.mirror = !!m; world.scale.x = m ? -1 : 1; },
      setTrails(on) { st.trails = !!on; },
      setSlow(on) { st.slow = !!on; },
      setOpp(on) { st.opp = !!on; },
      setTheme,
      /* ảnh xem trước cho danh sách: vẽ một khung hình rồi chụp lại */
      poster(tech, t, w, h, view) {
        const keep = { cur: st.cur, t: st.t, az: st.az, el: st.el, dist: st.dist, trails: st.trails }, w0 = W;
        const cb = api.onView; api.onView = null;
        api.load(tech); if (view) api.setView(view); st.trails = !!api.posterTrails; st.dist = (tech.anim.dist || 5.4) * .92;
        api.onView = cb;
        r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
        st.inPoster = true; draw(t); st.inPoster = false; const url = r.domElement.toDataURL('image/jpeg', .82);
        Object.assign(st, keep); W = H = 0; if (w0) { W = 0; resize(); }
        if (keep.cur) { pathLine.geometry.setFromPoints(keep.cur.path || [V(0, -1, 0), V(0, -1, 0)]); pathLine.computeLineDistances(); }
        return url;
      }
    };
    resize();
    return api;
  }
  window.BD = { Viewer, timeline, _t: { prepare, frameAt, skeleton, headPt, toCourt, shuttleAt, ik, B } };   // _t: cho trang kiểm tra
})();

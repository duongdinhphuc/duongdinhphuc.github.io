/* Hình người dựng bằng code: một lớp da liền có xương (SkinnedMesh), khớp uốn mềm, phủ lông nhiều lớp.
   Hình dáng sinh ra từ bộ tham số loài; khi tham số đổi (biến hình) thì sinh lại toạ độ đỉnh, còn số đỉnh
   và cách nối giữ nguyên. Hướng: mặt nhìn về +z, chân chạm mặt phẳng y = 0. */
import * as THREE from 'three';
import { lerp, smooth, clamp01 } from './film.js';

/* h: cao (m) · fem, tib, hum, rad: dài xương đùi, ống chân, cánh tay, cẳng tay (phần của chiều cao)
   hip: nửa bề rộng khớp háng (phần của chiều cao) · valgus: góc đầu gối chụm vào dưới thân (rad)
   cone: lồng ngực hình nón (hẹp trên, rộng dưới) · stoop: còng lưng (rad) · quad: 0 đứng, 1 đi bốn chi
   skull: cỡ hộp sọ · muzzle: mặt nhô · brow: gờ mày · fur: lông phủ (0 – 1)

   Lucy (AL 288-1) theo số đo xương: cao khoảng 1,1 m, xương đùi khoảng 28 cm, xương cánh tay khoảng 24 cm
   (chỉ số cánh tay/đùi khoảng 85: tay gần như người, chân ngắn hơn người) — Jungers, Nature 1982.
   Hông rộng, đầu gối chụm như người, lồng ngực hình nón như vượn — NHM London, Australian Museum.
   Tổ tiên chung chưa có hoá thạch đầy đủ: lấy tỉ lệ gần tinh tinh làm phỏng đoán. */
export const BODY = {
  ancestor: { h: 1.0, fem: 0.22, tib: 0.18, hum: 0.25, rad: 0.23, hip: 0.055, valgus: 0, cone: 1, stoop: 0.35, quad: 1, skull: 0.78, muzzle: 1, brow: 0.8, fur: 1 },
  lucy: { h: 1.1, fem: 0.255, tib: 0.215, hum: 0.215, rad: 0.19, hip: 0.072, valgus: 0.2, cone: 1, stoop: 0.03, quad: 0, skull: 0.84, muzzle: 0.8, brow: 0.5, fur: 0.75 },
  habilis: { h: 1.3, fem: 0.26, tib: 0.22, hum: 0.2, rad: 0.17, hip: 0.066, valgus: 0.17, cone: 0.7, stoop: 0.02, quad: 0, skull: 0.95, muzzle: 0.55, brow: 0.55, fur: 0.6 },
  erectus: { h: 1.7, fem: 0.27, tib: 0.225, hum: 0.19, rad: 0.15, hip: 0.058, valgus: 0.15, cone: 0.15, stoop: 0, quad: 0, skull: 1.05, muzzle: 0.35, brow: 0.8, fur: 0.3 },
  sapiens: { h: 1.7, fem: 0.27, tib: 0.22, hum: 0.19, rad: 0.145, hip: 0.056, valgus: 0.15, cone: 0, stoop: 0, quad: 0, skull: 1.18, muzzle: 0.1, brow: 0.15, fur: 0.12, scalp: 0.85 },
  /* Neanderthal: thấp, chắc, ngực thùng rộng, cẳng tay và ống chân ngắn (thích nghi khí hậu lạnh), hộp sọ dài và thấp
     nhưng to, gờ mày lớn, mặt giữa nhô ra, không có cằm rõ — theo Smithsonian Human Origins, NHM London */
  neander: { h: 1.62, fem: 0.27, tib: 0.205, hum: 0.195, rad: 0.135, hip: 0.064, valgus: 0.14, cone: 0, stoop: 0.03, quad: 0, skull: 1.2, muzzle: 0.3, brow: 1, fur: 0.1, scalp: 0.85 },
  /* người ngày nay mặc quần áo; cloth: 1 · shirt, pants: màu áo, quần */
  modern: { h: 1.7, fem: 0.27, tib: 0.22, hum: 0.19, rad: 0.145, hip: 0.056, valgus: 0.15, cone: 0, stoop: 0, quad: 0, skull: 1.18, muzzle: 0.05, brow: 0.1, fur: 0.01, scalp: 0.7, cloth: 1, shirt: 0x3e5c7a, pants: 0x2b2d33 },
};

export function mixBody(a, b, k) {
  const o = {};
  for (const key in a) o[key] = lerp(a[key], b[key], k);
  return o;
}

/* nội suy mềm qua các mốc [[s, giá trị], …] */
function key(s, list) {
  if (s <= list[0][0]) return list[0][1];
  for (let i = 1; i < list.length; i++) {
    if (s <= list[i][0]) { const [a, va] = list[i - 1], [b, vb] = list[i]; return va + (vb - va) * smooth((s - a) / (b - a)); }
  }
  return list[list.length - 1][1];
}
const ss = (e0, e1, x) => smooth((x - e0) / (e1 - e0));       // smoothstep, cho phép e0 > e1
const g2 = (d, c, w) => Math.exp(-((d.x - c[0]) ** 2 + (d.y - c[1]) ** 2 + (d.z - c[2]) ** 2) / w);

// chỉ số xương
const HIPS = 0, SPINE = 1, NECK = 2;
const ARM = { 1: 3, [-1]: 9 };                               // upper, fore, hand, thigh, shin, foot nối tiếp nhau
const NAMES = ['hips', 'spine', 'neck', 'upperL', 'foreL', 'handL', 'thighL', 'shinL', 'footL', 'upperR', 'foreR', 'handR', 'thighR', 'shinR', 'footR', 'fingL', 'fingR', 'fing2L', 'fing2R'];
const FING = { 1: 15, [-1]: 16 }, FING2 = { 1: 17, [-1]: 18 };                           // bốn ngón dài gập chung một khớp để nắm đồ

/* kích thước các đoạn cơ thể theo tham số loài */
function dims(B) {
  const H = B.h;
  const D = {
    H, thighL: H * B.fem, shinL: H * B.tib, footH: H * 0.03,
    sw: H * (0.1 - 0.012 * B.cone), hw: H * B.hip, shX: 0.9, shY: 0.85, rc: 0.066 * (B.skull / 0.84) * Math.pow(H / 1.1, 0.35),   // đầu không to theo tỉ lệ thân: Lucy khoảng 13 cm từ trán ra gáy
    upperL: H * B.hum, foreL: H * B.rad, handL: H * 0.1,
    ape: clamp01(B.muzzle), cone: B.cone, k: clamp01((B.skull - 0.78) / 0.4),
  };
  D.y0 = D.thighL + D.shinL + D.footH;
  D.torsoL = H * 0.97 - D.y0 - D.rc * 1.95;               // thân chiếm phần còn lại để tổng chiều cao đúng H
  return D;
}

/* ---------- sinh lưới ---------- */
const Z = new THREE.Vector3(0, 0, 1), Y = new THREE.Vector3(0, 1, 0);
const V = (x, y, z) => new THREE.Vector3(x, y, z);

function build(B) {
  const D = dims(B), { H, y0, rc } = D;
  const P = [], I = [], S = [], W = [], HA = [], AO = [];
  let n = 0;
  const vert = (x, y, z, b0, b1, w1, h, ao = 1) => { P.push(x, y, z); S.push(b0, b1, 0, 0); W.push(1 - w1, w1, 0, 0); HA.push(h); AO.push(ao); return n++; };

  /* ống thuôn dọc a→b; rad(s) → [bề ngang, bề dày, lệch về phía trước]; hai đầu bo tròn */
  function tube(a, b, rings, segs, rad, wfn, hair = 1, ext = [0.15, 0.15], up = Z) {
    const ax = V().subVectors(b, a), L = ax.length(); ax.normalize();
    const u = V().crossVectors(ax, up).normalize(), v = V().crossVectors(u, ax).normalize();
    const start = n;
    for (let r = 0; r <= rings; r++) {
      const s = -ext[0] + ((1 + ext[0] + ext[1]) * r) / rings;
      const cap = s < 0 ? Math.sqrt(Math.max(0, 1 - (s / ext[0]) ** 2)) : s > 1 ? Math.sqrt(Math.max(0, 1 - ((s - 1) / ext[1]) ** 2)) : 1;
      const [rx, rz, off = 0] = rad(clamp01(s));
      const [b0, b1, w1] = wfn(s);
      const c = V(a.x + ax.x * L * s + v.x * off, a.y + ax.y * L * s + v.y * off, a.z + ax.z * L * s + v.z * off);
      for (let k = 0; k < segs; k++) {
        const t = (k / segs) * Math.PI * 2, co = Math.cos(t) * rx * cap, si = Math.sin(t) * rz * cap;
        vert(c.x + u.x * co + v.x * si, c.y + u.y * co + v.y * si, c.z + u.z * co + v.z * si, b0, b1, w1, typeof hair === 'function' ? hair(s, t) : hair);
      }
    }
    for (let r = 0; r < rings; r++) for (let k = 0; k < segs; k++) {
      const a0 = start + r * segs + k, a1 = start + r * segs + ((k + 1) % segs);
      I.push(a0, a0 + segs, a1, a1, a0 + segs, a1 + segs);
    }
  }

  /* khối cầu biến dạng: fn(hướng) → [x, y, z] so với tâm */
  function blob(c, lat, lon, fn, bone, hair, aofn) {
    const start = n, d = V();
    for (let i = 0; i <= lat; i++) {
      const ph = (Math.PI * i) / lat;
      for (let j = 0; j < lon; j++) {
        const th = (j / lon) * Math.PI * 2;
        d.set(Math.sin(ph) * Math.sin(th), Math.cos(ph), Math.sin(ph) * Math.cos(th));
        const [x, y, z] = fn(d);
        vert(c.x + x, c.y + y, c.z + z, bone, bone, 0, typeof hair === 'function' ? hair(d) : hair, aofn ? aofn(d) : 1);
      }
    }
    for (let i = 0; i < lat; i++) for (let j = 0; j < lon; j++) {
      const a0 = start + i * lon + j, a1 = start + i * lon + ((j + 1) % lon);
      I.push(a0, a0 + lon, a1, a1, a0 + lon, a1 + lon);
    }
  }
  const blend = (b0, b1, f) => s => [b0, b1, clamp01(f(s))];

  /* thân: hông → vai. Lồng ngực hình nón (rộng dưới, hẹp trên, không có eo) và bụng tròn ở vượn người;
     hông rộng theo khớp háng */
  const ape = D.ape, cn = D.cone, pw = D.hw / H;
  tube(V(0, y0 - H * 0.07, 0), V(0, y0 + D.torsoL * 0.98, 0), 20, 22, s => [
    H * key(s, [[0, pw * 1.45], [0.2, pw * 1.5], [0.45, 0.086 + 0.022 * cn], [0.72, 0.097 - 0.01 * cn], [0.84, 0.098 - 0.016 * cn], [0.93, 0.08 - 0.012 * cn], [1, 0.055]]),
    H * key(s, [[0, 0.062], [0.32, 0.068 + 0.02 * ape], [0.6, 0.064 + 0.012 * cn], [0.85, 0.066 - 0.006 * cn], [1, 0.05]]),
    H * key(s, [[0, -0.006], [0.35, 0.012 * ape], [0.75, 0.004], [1, -0.012]]),
  ], blend(HIPS, SPINE, s => (s - 0.06) / 0.3),
  (s, t) => 1 - 0.8 * ss(0.1, 0.6, Math.sin(t)) * ss(0.12, 0.35, s) * ss(0.97, 0.75, s),   // ngực, bụng gần như trần, lưng nhiều lông
  [0.1, 0.18]);

  /* cổ */
  const N = V(0, y0 + D.torsoL, 0);
  tube(V(0, y0 + D.torsoL * 0.8, -H * 0.012), V(0, N.y + rc * 0.62, -rc * 0.12), 6, 16,
    s => [rc * key(s, [[0, 0.95], [0.35, 0.62], [1, 0.5]]), rc * key(s, [[0, 0.7], [0.35, 0.58], [1, 0.48]])],
    blend(SPINE, NECK, s => (s - 0.15) / 0.6), 1, [0.1, 0.1]);

  /* đầu: hộp sọ, mặt nhô, gờ mày, hốc mắt, mũi, cằm */
  const k = D.k, C = V(0, N.y + rc * 0.95, -rc * 0.08 - (1 - k) * rc * 0.12);
  /* đầu theo hộp sọ Australopithecus afarensis: sọ nhỏ, thấp và dài, trán xiên; mặt cao, hàm nhô mạnh nhất
     quanh miệng (dưới mũi); mũi rất tẹt; gờ mày mảnh ở cá thể cái; gò má rộng; không có cằm.
     Người hiện đại (muzzle ≈ 0, k ≈ 1): sọ tròn cao, trán đứng, sống mũi và cằm. */
  const ap = B.muzzle;
  const head = d => {
    let x = d.x * rc * 0.84, y = d.y * rc * (0.76 + 0.3 * k), z = d.z * rc * 1.04;
    const up = Math.max(0, d.y), fr = Math.max(0, d.z);
    y -= (1 - k) * rc * 0.34 * up * fr;                                             // trán xiên ra sau, đỉnh sọ thấp
    z -= (1 - k) * rc * 0.14 * up * ss(0.3, 0.9, d.z);
    const front = ss(0.15, 0.75, d.z) * ss(0.85, 0.35, Math.abs(d.x));
    const low = ss(0.12, -0.3, d.y), mouth = Math.exp(-((d.y + 0.5) ** 2) / 0.08);
    z += ap * rc * (0.2 * low + 0.5 * mouth) * front;                               // hàm nhô: nhiều nhất quanh miệng
    y -= ap * rc * 0.3 * ss(-0.15, -0.8, d.y) * ss(-0.2, 0.5, d.z);                 // mặt cao, hàm sâu xuống
    x *= 1 + 0.16 * ap * Math.exp(-((d.y + 0.12) ** 2) / 0.03) * ss(0.05, 0.55, d.z); // gò má rộng
    const br = Math.exp(-((d.y - 0.22) ** 2) / 0.01) * ss(0.55, 0.92, d.z) * ss(0.85, 0.35, Math.abs(d.x));
    z += B.brow * rc * 0.16 * br; y += B.brow * rc * 0.02 * br;                     // gờ mày
    for (const sx of [-1, 1]) z -= rc * 0.13 * g2(d, [sx * 0.34, 0.07, 0.93], 0.013); // hốc mắt sâu dưới gờ mày
    z += (1 - ap) * rc * 0.24 * g2(d, [0, -0.1, 1], 0.012);                         // sống mũi người
    for (const sx of [-1, 1]) z -= ap * rc * 0.05 * g2(d, [sx * 0.09, -0.26, 0.96], 0.003); // lỗ mũi trên mũi tẹt
    z += ap * rc * 0.035 * (Math.exp(-((d.y + 0.47) ** 2) / 0.002) + Math.exp(-((d.y + 0.6) ** 2) / 0.0025)) * front; // môi trên, môi dưới
    z -= rc * 0.045 * Math.exp(-((d.y + 0.53) ** 2) / 0.0015) * front;              // khe miệng
    for (const sx of [-1, 1]) {
      z += rc * 0.03 * g2(d, [sx * 0.34, 0.15, 0.92], 0.004);                       // mí trên
      z += rc * 0.022 * g2(d, [sx * 0.33, -0.03, 0.94], 0.003);                     // bọng dưới mắt
      z += ap * rc * 0.04 * g2(d, [sx * 0.3, -0.36, 0.9], 0.012);                   // má phồng hai bên mõm
    }
    z += (1 - ap) * rc * 0.12 * g2(d, [0, -0.72, 0.68], 0.03);                      // cằm (chỉ người)
    z -= ap * rc * 0.14 * ss(-0.62, -0.92, d.y) * front;                            // vượn người: hàm lẹm vào dưới môi
    if (d.y < -0.4) { const f = ss(-0.4, -1, d.y) * ss(0.2, -0.6, d.z); x *= 1 - 0.25 * f; z *= 1 - 0.2 * f; } // gáy thon vào cổ
    return [x, y, z];
  };
  const faceBare = d => (d.z > 0.1 && d.y < 0.38 ? 0.9 * (1 - ss(0.1, 0.4, d.z)) : 0.9);         // mặt trần, có lông viền má
  // độ tối ở chỗ lõm: hốc mắt, dưới gờ mày, lỗ mũi, khe miệng (ánh sáng khó lọt vào)
  const faceShade = d => {
    let a = 1;
    for (const sx of [-1, 1]) { a -= 0.5 * g2(d, [sx * 0.34, 0.07, 0.93], 0.01); a -= 0.6 * ap * g2(d, [sx * 0.09, -0.26, 0.96], 0.002); }
    a -= 0.55 * Math.exp(-((d.y + 0.53) ** 2) / 0.0015) * ss(0.4, 0.8, d.z);
    a -= 0.18 * Math.exp(-((d.y + 0.535) ** 2) / 0.012) * ss(0.5, 0.85, d.z);      // môi sẫm hơn da
    const ax = Math.abs(d.x), eye = ss(0.6, 0.2, Math.abs(ax - 0.33));
    a -= 0.4 * Math.exp(-((d.y + 0.07 + 0.25 * (ax - 0.33) ** 2) ** 2) / 0.0006) * eye;          // nếp mí dưới
    a -= 0.3 * Math.exp(-((d.y + 0.12 + 0.2 * (ax - 0.33) ** 2) ** 2) / 0.0005) * eye;            // nếp nhăn thứ hai dưới mắt
    a -= 0.3 * Math.exp(-((d.y - 0.17) ** 2) / 0.0008) * ss(0.55, 0.15, ax) * ss(0.7, 0.9, d.z);    // nếp dưới gờ mày, trên sống mũi
    const nl = d.y + 0.2 + 1.4 * (ax - 0.12);                                       // rãnh từ cánh mũi chéo xuống khoé miệng
    a -= ap * 0.4 * Math.exp(-(nl * nl) / 0.0012) * ss(-0.58, -0.45, d.y) * ss(-0.12, -0.2, d.y) * ss(0.08, 0.15, ax);
    for (const yy of [0.26, 0.31, 0.36]) a -= 0.12 * Math.exp(-((d.y - yy) ** 2) / 0.0002) * ss(0.5, 0.1, ax) * ss(0.6, 0.85, d.z); // nếp trán
    return Math.max(0.25, a);
  };
  blob(C, 72, 96, head, NECK, faceBare, faceShade);              // lưới dày để giữ được nếp da

  /* tai */
  for (const sx of [-1, 1]) {
    const e = V(C.x + sx * rc * 0.8, C.y - rc * 0.14, C.z - rc * 0.1), s = 1.05 - 0.2 * k; // tai nhỏ, áp sát đầu, ngang tầm mắt – mũi
    blob(e, 6, 10, d => [d.x * rc * 0.045, d.y * rc * 0.19 * s, d.z * rc * 0.13 * s], NECK, 0.05);
  }

  /* tay và chân hai bên */
  for (const s of [1, -1]) {
    const o = ARM[s], x = s * D.sw * D.shX, ys = y0 + D.torsoL * D.shY;
    const sh = V(x, ys, 0), el = V(x, ys - D.upperL, 0), wr = V(x, ys - D.upperL - D.foreL, 0);
    // tay: một ống liền từ vai tới cổ tay (không có đường nối ở khuỷu); khuỷu hơi nhô ra sau
    const ke = D.upperL / (D.upperL + D.foreL);
    tube(sh, wr, 26, 14, t => {
      if (t <= ke) { const u = t / ke; return [H * key(u, [[0, 0.03], [0.25, 0.033], [0.6, 0.03], [1, 0.025]]), H * key(u, [[0, 0.033], [0.4, 0.031], [1, 0.026]]), -H * 0.003 * Math.exp(-(((t - ke) / 0.04) ** 2))]; }
      const u = (t - ke) / (1 - ke);
      return [H * key(u, [[0, 0.025], [0.25, 0.029], [1, 0.017]]), H * key(u, [[0, 0.026], [0.3, 0.027], [1, 0.014]]), -H * 0.003 * Math.exp(-(((t - ke) / 0.04) ** 2))];
    }, t => (t < ke * 0.6 ? [SPINE, o, clamp01((t / ke + 0.15) / 0.4)] : [o, o + 1, clamp01((t - ke + 0.02) / 0.08)]), 1, [0.07, 0.06]);
    // bàn tay: lòng bàn tay quay vào thân, ngón hơi khum
    const pe = V(wr.x, wr.y - D.handL * 0.48, wr.z);
    tube(wr, pe, 5, 12, t => [H * 0.011, H * key(t, [[0, 0.016], [1, 0.022]])], blend(o + 1, o + 2, t => (t + 0.15) / 0.3), 0.06, [0.15, 0.15]);
    for (const f of [-1.5, -0.5, 0.5, 1.5]) {
      const a = V(pe.x, pe.y + H * 0.004, pe.z + f * H * 0.0118), len = D.handL * 0.54 * (1 - 0.13 * Math.abs(f));
      tube(a, V(a.x - s * len * 0.25, a.y - len, a.z + f * len * 0.04), 7, 8, t => [H * key(t, [[0, 0.0068], [0.35, 0.0062], [0.45, 0.0066], [1, 0.006]]), H * key(t, [[0, 0.0064], [1, 0.0058]])], t => (t < 0.42 ? [o + 2, FING[s], clamp01((t + 0.15) / 0.3)] : [FING[s], FING2[s], clamp01((t - 0.42) / 0.14)]), 0, [0.2, 0.6]); // ngón tay dày, đầu ngón tròn; hai đốt để quặp quanh vật
    }
    const ta = V(wr.x - s * H * 0.006, wr.y - D.handL * 0.15, wr.z + H * 0.016);
    tube(ta, V(ta.x - s * D.handL * 0.15, ta.y - D.handL * 0.27, ta.z + D.handL * 0.2), 6, 8, t => [H * key(t, [[0, 0.0078], [1, 0.0062]]), H * key(t, [[0, 0.007], [1, 0.0058]])], () => [o + 2, o + 2, 0], 0, [0.2, 0.35]);

    const hx = s * D.hw, hip = V(hx, y0, 0), knee = V(hx, y0 - D.thighL, 0), ank = V(hx, D.footH, 0);
    const kn = D.thighL / (D.thighL + D.shinL);
    tube(hip, ank, 30, 16, t => {
      const cap = H * 0.004 * Math.exp(-(((t - kn) / 0.035) ** 2));                 // bánh chè
      if (t <= kn) { const u = t / kn; return [H * key(u, [[0, 0.058], [0.3, 0.05], [1, 0.033]]), H * key(u, [[0, 0.062], [0.4, 0.048], [1, 0.035]]), H * key(u, [[0, -0.01], [0.5, 0.004], [1, 0]]) + cap]; }
      const u = (t - kn) / (1 - kn);
      return [H * key(u, [[0, 0.033], [0.3, 0.035], [0.8, 0.021], [1, 0.019]]), H * key(u, [[0, 0.035], [0.3, 0.04], [0.8, 0.023], [1, 0.02]]), -H * key(u, [[0, 0], [0.3, 0.009], [0.8, 0]]) + cap];
    }, t => (t < kn * 0.6 ? [HIPS, o + 3, clamp01((t / kn + 0.2) / 0.45)] : [o + 3, o + 4, clamp01((t - kn + 0.03) / 0.09)]), 1, [0.2, 0.08]);
    // bàn chân: gót sau mắt cá, mũi chân về +z; vượn có bàn chân dài hơn
    const fl = H * (0.12 + 0.012 * ape);
    tube(V(hx, D.footH * 0.85, -H * 0.03), V(hx, D.footH * 0.42, fl - H * 0.058), 10, 12,
      t => [H * key(t, [[0, 0.02], [0.6, 0.027], [1, 0.026]]), H * key(t, [[0, 0.026], [0.45, 0.02], [1, 0.01]])],
      blend(o + 4, o + 5, t => 0.6 + 0.4 * t / 0.3), 0.04, [0.25, 0.15], Y);
    for (const [k, w, r] of [[0, 0.019, 0.0078], [1, 0.0085, 0.0055], [2, 0.0015, 0.005], [3, -0.0055, 0.0046], [4, -0.012, 0.0042]]) {
      const tx = hx - s * w * H, tz = fl - H * 0.062 - k * H * 0.003, tl = H * (k ? 0.03 - 0.0025 * k : 0.034);
      const spread = k ? -s * (k - 2) * 0.0015 * H : s * 0.004 * H;               // ngón cái hơi tách vào trong
      tube(V(tx, D.footH * 0.45, tz), V(tx + spread, D.footH * 0.22, tz + tl), 6, 8, t => [r * H, r * H * 0.8], () => [o + 5, o + 5, 0], 0, [0.3, 0.7], Y);
    }
  }

  // mắt: vị trí trong hệ toạ độ xương cổ (gốc tại N)
  const eyes = [-1, 1].map(sx => {
    const d = V(sx * 0.34, 0.07, 0.93).normalize(), [x, y, z] = head(d);
    return V(C.x + x - N.x, C.y + y - N.y, C.z + z - N.z - rc * 0.04);
  });
  return { D, P, I, S, W, HA, AO, eyes };
}

/* ---------- lông: nhiều lớp vỏ đẩy dần ra theo pháp tuyến, mỗi lớp chỉ giữ lại các sợi ---------- */
function furMaterial(shell) {
  const m = new THREE.MeshStandardMaterial({ color: '#4a3221', roughness: 0.85 });
  const u = { uShell: { value: shell }, uLen: { value: 0.03 }, uDen: { value: 120 }, uFur: { value: 1 } };
  m.userData.u = u;
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = 'uniform float uShell, uLen, uFur; attribute float hair; varying vec3 vFP; varying float vHair;\n' +
      sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        float hl = uShell * uLen * hair * uFur;
        vec3 tg = vec3(0.0, -1.0, 0.0) + normal * normal.y;       // hướng xuôi xuống, nằm trên mặt da
        transformed += normal * hl * 0.45 + tg * hl * (0.5 + 0.7 * uShell); // lông nhô nhẹ rồi rủ xuôi, không đâm vào da
        vFP = position; vHair = hair * uFur;`);
    sh.fragmentShader = `uniform float uShell, uDen; varying vec3 vFP; varying float vHair;
      float hash3(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }\n` +
      sh.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        vec3 fq = vFP * uDen; vec3 fc = floor(fq);
        vec3 ff = fract(fq) - 0.5 - (vec3(hash3(fc + 1.3), hash3(fc + 2.7), hash3(fc + 5.1)) - 0.5) * 0.55; // lệch tâm sợi, xoá vân ô vuông
        if (vHair < 0.04 || hash3(fc + 9.0) < 0.3 || hash3(fc) < uShell * 0.8 + (1.0 - vHair) * 0.9 || length(ff.xz) > 0.36 - uShell * 0.26) discard;`)
        .replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb *= mix(0.4, 1.25, uShell) * (0.85 + 0.3 * hash3(fc + 7.0));`);
  };
  m.customProgramCacheKey = () => 'fur';
  return m;
}

const APE_SKIN = new THREE.Color('#7a5641'), MAN_SKIN = new THREE.Color('#7a4e36'), FUR = new THREE.Color('#3b2819');

export function createHumanoid({ lite = false } = {}) {
  const root = new THREE.Group();
  const bones = NAMES.map(name => Object.assign(new THREE.Bone(), { name }));
  const [hips, spine, neck] = bones;
  root.add(hips); hips.add(spine); spine.add(neck);
  const side = s => { const o = ARM[s]; return { s, upper: bones[o], fore: bones[o + 1], hand: bones[o + 2], thigh: bones[o + 3], shin: bones[o + 4], foot: bones[o + 5], fing: bones[FING[s]], fing2: bones[FING2[s]] }; };
  const L = side(1), R = side(-1);
  for (const S of [L, R]) { spine.add(S.upper); S.upper.add(S.fore); S.fore.add(S.hand); S.hand.add(S.fing); S.fing.add(S.fing2); hips.add(S.thigh); S.thigh.add(S.shin); S.shin.add(S.foot); }
  const skeleton = new THREE.Skeleton(bones);

  const geo = new THREE.BufferGeometry();
  const skinMat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.78, sheen: 0.5, sheenRoughness: 0.7, sheenColor: new THREE.Color('#6b4a33') });
  const body = new THREE.SkinnedMesh(geo, skinMat);
  body.castShadow = true;
  const meshes = [body];
  const SHELLS = lite ? 7 : 14;
  const furMats = [];
  for (let i = 1; i <= SHELLS; i++) {
    const fm = furMaterial(i / SHELLS); furMats.push(fm);
    meshes.push(new THREE.SkinnedMesh(geo, fm));
  }
  const ident = new THREE.Matrix4();
  for (const m of meshes) { m.frustumCulled = false; root.add(m); m.bind(skeleton, ident); }

    const eyeTex = (() => {                                       // mặt trước quả cầu (+z) nằm ở u = 0,25 của UV
    const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d');
    g.fillStyle = '#a08672'; g.fillRect(0, 0, 256, 128);
    g.fillStyle = '#4a2a14'; g.beginPath(); g.ellipse(64, 64, 25, 46, 0, 0, 7); g.fill();
    g.fillStyle = '#0c0705'; g.beginPath(); g.ellipse(64, 64, 9, 17, 0, 0, 7); g.fill();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const eyeMat = new THREE.MeshPhysicalMaterial({ map: eyeTex, roughness: 0.1, clearcoat: 1 });
  const eyes = [0, 1].map(() => { const e = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), eyeMat); neck.add(e); return e; });

  let B = null, D = null;
  const rootInv = new THREE.Matrix4(), col = new THREE.Color(), skin = new THREE.Color();

  function rebuild() {
    const r = build(B); D = r.D;
    if (B.scalp) for (let i = 0; i < r.HA.length; i++) if (r.S[i * 4] === NECK) r.HA[i] = r.HA[i] > 0.85 ? B.scalp / Math.max(B.fur, 0.01) : 0; else r.HA[i] = 0; // tóc trên đầu; thân gần như không lông
    const pos = new Float32Array(r.P);
    if (!geo.index) {
      geo.setIndex(r.I);
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(r.S, 4));
      geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(r.W, 4));
      geo.setAttribute('hair', new THREE.Float32BufferAttribute(r.HA, 1));
      geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(pos.length), 3));
    } else {
      geo.attributes.position.array.set(pos); geo.attributes.position.needsUpdate = true;
      geo.attributes.hair.array.set(r.HA); geo.attributes.hair.needsUpdate = true;   // lông, tóc đổi theo loài
    }
    geo.computeVertexNormals();
    // màu: da mặt, tay, chân; chỗ lông dày thì nền tối, chỗ lông thưa thấy da
    skin.copy(APE_SKIN).lerp(MAN_SKIN, 1 - D.ape); if (B.skin) skin.set(B.skin);              // màu da riêng (phỏng đoán) nếu có
    const ca = geo.attributes.color, ha = r.HA, f = Math.sqrt(B.fur);
    const shirt = new THREE.Color(B.shirt ?? 0), pants = new THREE.Color(B.pants ?? 0);
    for (let i = 0; i < ha.length; i++) {
      col.copy(skin).lerp(FUR, Math.min(1, ha[i] * ha[i] * f * 0.85)).multiplyScalar(r.AO[i]);
      if (B.cloth) {                                                       // quần áo theo xương: thân, tay → áo; hông, chân → quần; bàn chân → giày
        const b0 = r.S[i * 4];
        if ([1, 3, 4, 9, 10].includes(b0)) col.copy(shirt); else if ([0, 6, 7, 12, 13].includes(b0)) col.copy(pants); else if (b0 === 8 || b0 === 14) col.set('#1d1b19');
      }
      ca.setXYZ(i, col.r, col.g, col.b);
    }
    ca.needsUpdate = true;
    for (const m of furMats) { m.userData.u.uLen.value = D.H * 0.02; m.userData.u.uDen.value = 1 / (D.H * 0.0026); m.userData.u.uFur.value = B.fur; }

    // tư thế gốc (bind): mọi khớp thẳng, tính lại ma trận nghịch đảo của xương
    for (const b of bones) b.rotation.set(0, 0, 0);
    hips.position.set(0, D.y0, 0); spine.position.set(0, 0, 0); neck.position.set(0, D.torsoL, 0);
    for (const S of [L, R]) {
      S.upper.position.set(S.s * D.sw * D.shX, D.torsoL * D.shY, 0); S.fore.position.set(0, -D.upperL, 0); S.hand.position.set(0, -D.foreL, 0); S.fing.position.set(0, -D.handL * 0.48, 0); S.fing2.position.set(0, -D.handL * 0.25, 0);
      S.thigh.position.set(S.s * D.hw, 0, 0); S.shin.position.set(0, -D.thighL, 0); S.foot.position.set(0, -D.shinL, 0);
    }
    eyes.forEach((e, i) => { e.position.copy(r.eyes[i]); e.scale.setScalar(D.rc * 0.11); });
    root.updateMatrixWorld(true);
    rootInv.copy(root.matrixWorld).invert();
    bones.forEach((b, i) => skeleton.boneInverses[i].multiplyMatrices(rootInv, b.matrixWorld).invert());
  }

  /* mờ dần (0 – 1) */
  function setOpacity(a) {
    for (const m of [skinMat, eyeMat, ...furMats]) { m.transparent = a < 1; m.opacity = a; m.depthWrite = a > 0.5; }
    root.visible = a > 0.002;
  }
  /* thay da bằng vật liệu khác (ví dụ bóng hình ánh sáng); ẩn lông và mắt */
  function setSkin(mat) {
    body.material = mat || skinMat;
    meshes.slice(1).forEach(m => { m.visible = !mat; });
    eyes.forEach(e => { e.visible = !mat; });
  }

  function setBody(b) {
    if (B && Object.keys(b).every(k => b[k] === B[k] || Math.abs(b[k] - B[k]) < 1e-4)) return;
    B = { ...b }; rebuild();
  }
  setBody(BODY.lucy);

  /* o.phase: pha bước đi (rad) · o.amp: 0 đứng yên, 1 đang đi · o.crouch: khuỵu gối cúi xuống (0 – 1)
     o.reach: điểm (toạ độ thế giới) bàn tay phải cần với tới · o.reachW: mức với (0 – 1) · o.grip: nắm tay phải (0 – 1)
     o.nod: cúi đầu (rad) */
  const v1 = new THREE.Vector3(), DOWN = new THREE.Vector3(0, -1, 0), XAX = new THREE.Vector3(1, 0, 0);
  const qAim = new THREE.Quaternion(), qX = new THREE.Quaternion(), qIK = new THREE.Quaternion();
  function pose(o = {}) {
    const { H, thighL, shinL, upperL, foreL, torsoL, footH, handL } = D;
    const amp = o.amp ?? 0, ph = o.phase ?? 0, cr = o.crouch ?? 0, q = B.quad, armLen = upperL + foreL;

    // chân: đùi đưa trước là góc âm, gối gập ra sau là góc dương; khuỵu gối thì bàn chân vẫn bám đất
    let fz = 0;
    const legs = [[L, ph], [R, ph + Math.PI]].map(([S, p]) => {
      const t = -0.42 * amp * Math.sin(p) - 0.45 * q - 1.15 * cr - 0.08 * B.stoop;
      const k = amp * (0.1 + 0.62 * Math.max(0, Math.cos(p)) + 0.12 * Math.max(0, Math.sin(p))) + 0.9 * q + 2.0 * cr + 0.1 * B.stoop; // gối hơi gập khi tiếp đất (đỡ lực), gập nhiều khi đưa chân
      S.thigh.rotation.set(t, 0, -S.s * B.valgus * 0.5); S.shin.rotation.set(k, 0, S.s * B.valgus * 0.5); // đùi xiên vào, gối chụm dưới thân, ống chân thẳng đứng
      S.foot.rotation.set(-(t + k) - 0.25 * amp * Math.max(0, -Math.cos(p)) * Math.max(0, Math.sin(p)), 0, 0); // nhón gót khi đẩy chân
      fz += (-thighL * Math.sin(t) - shinL * Math.sin(t + k)) / 2;
      return thighL * Math.cos(t) + shinL * Math.cos(t + k);
    });
    const hipH = Math.max(...legs) + footH;
    hips.position.y = hipH + amp * H * 0.012 * Math.abs(Math.sin(ph * 2));
    hips.position.z = -fz * (1 - amp);                                               // đứng yên: giữ bàn chân đúng chỗ, hông lùi lại khi khuỵu
    hips.position.x = H * 0.014 * amp * Math.sin(ph + 0.4);                          // trọng tâm dồn sang chân trụ
    hips.rotation.set(0.03 * amp, 0.07 * amp * Math.sin(ph), 0.045 * amp * Math.cos(ph)); // hông xoay và hạ bên chân đang đưa

    const lean = B.stoop + q * 0.8 + cr * 0.75;                                      // đi bốn chi kiểu tinh tinh: lưng xiên khoảng 45°, tay dài chống đất
    spine.rotation.set(lean, -0.12 * amp * Math.sin(ph), -0.035 * amp * Math.cos(ph)); // vai xoay ngược hông
    neck.rotation.set(-lean * (0.75 + 0.25 * q) + (o.nod ?? 0), 0.12 * amp * Math.sin(ph), 0.07 * amp * Math.cos(ph)); // đầu giữ hướng nhìn, không lắc theo thân

    const shoulderH = hipH + torsoL * D.shY * Math.cos(lean);
    const reachGround = q > 0 ? Math.acos(Math.min(1, shoulderH / armLen)) : 0;
    [[L, ph + Math.PI], [R, ph]].forEach(([S, p]) => {
      const w = -0.35 * amp * Math.sin(p) * (1 - q) - q * (reachGround + 0.42 * amp * Math.sin(p));
      S.upper.rotation.set(w - lean * (1 - 0.5 * cr), 0, S.s * 0.08);
      S.fore.rotation.set(-(0.15 + amp * (1 - q) * (0.1 + 0.18 * Math.max(0, -Math.sin(p))) + 0.5 * cr), 0, 0); // khuỷu gập thêm khi tay vung ra trước
      S.hand.rotation.set(-0.1, 0, 0);
      S.fing.rotation.set(0, 0, -S.s * 0.3); S.fing2.rotation.set(0, 0, -S.s * 0.3); // ngón khum khi thả lỏng (xương ngón cong như vượn)
    });

    // với tay tới một điểm: giải tam giác vai – khuỷu – lòng bàn tay (luật cos), rồi trộn với tư thế thường
    // tay phải: o.reach / o.reachW / o.grip · tay trái: o.reachL / o.reachWL / o.gripL
    const ik = (S, target, w) => {
      if (!target || w <= 0) return;
      root.updateMatrixWorld(true);
      const L1 = upperL, L2 = foreL + handL * 0.6;
      const pt = spine.worldToLocal(v1.copy(target)).sub(S.upper.position);
      const dist = Math.min(pt.length(), (L1 + L2) * 0.995), dir = pt.normalize();
      const elbow = Math.PI - Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + L2 * L2 - dist * dist) / (2 * L1 * L2))));
      const alpha = Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist))));
      qIK.copy(qAim.setFromUnitVectors(DOWN, dir)).multiply(qX.setFromAxisAngle(XAX, alpha));
      S.upper.quaternion.slerp(qIK, w);
      S.fore.rotation.x = lerp(S.fore.rotation.x, -elbow, w);
      S.hand.rotation.x = lerp(S.hand.rotation.x, 0, w);
    };
    // bốn chi: đốt ngón tay chống đất dưới vai, bước theo nhịp chéo với chân
    const knuckle = {};
    if (q > 0) {
      root.updateMatrixWorld(true);
      for (const [S, p] of [[L, ph + Math.PI], [R, ph]]) {
        const sh = root.worldToLocal(S.upper.getWorldPosition(v1));
        sh.set(sh.x * 1.05, handL * 0.35 + H * 0.05 * amp * Math.max(0, Math.cos(p)), sh.z + H * 0.06 - H * 0.13 * amp * Math.sin(p));
        knuckle[S.s] = root.localToWorld(sh).clone();
      }
    }
    ik(R, o.reach ?? knuckle[-1], o.reach ? clamp01(o.reachW ?? 1) : q);
    ik(L, o.reachL ?? knuckle[1], o.reachL ? clamp01(o.reachWL ?? 1) : q);
    for (const [S, g] of [[R, o.grip ?? q], [L, o.gripL ?? q]]) { S.fing.rotation.z = -S.s * lerp(0.3, 0.95, g ?? 0); S.fing2.rotation.z = -S.s * lerp(0.3, 1.25, g ?? 0); } // nắm lại, hai đốt quặp quanh vật cầm
  }

  /* tâm vật đang cầm (toạ độ thế giới): áp vào lòng bàn tay, cách mặt lòng bàn tay một bán kính r;
     side: 'R' (mặc định) hoặc 'L' */
  const gripPoint = (out, side = 'R', r = 0) => {
    const S = side === 'L' ? L : R;
    root.updateMatrixWorld(true); return S.hand.localToWorld(out.set(-S.s * (D.H * 0.011 + r), -D.handL * 0.62, 0));
  };
  /* lòng bàn tay nằm về phía nào so với tâm vật: dùng để đặt đích với tay sao cho vật đúng chỗ */
  const palmPad = r => D.H * 0.011 + r;
  /* vị trí một xương trong thế giới, ví dụ 'hips' */
  const bonePos = (name, out) => { root.updateMatrixWorld(true); return bones.find(b => b.name === name).getWorldPosition(out); };

  return {
    group: root,
    gripPoint,
    palmPad,
    setOpacity,
    setSkin,
    geometry: geo,
    bonePos,
    setBody,
    get body() { return B; },
    pose,
  };
}

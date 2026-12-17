/* Bản đồ cánh đồng hoa: đồi thoai thoải, mạng đường (một vòng lớn và hai đường cắt ngang qua giữa),
   mỗi đoạn đường một loài hoa nở kín hai bên. Đơn vị là mét, trục x sang đông, z hướng nam. */
import * as THREE from 'three';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

function hash(x, z) { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); }
export function noise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function rng(seed) { let s = seed >>> 0 || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }

/* đồi cỏ lượn sóng, xa xa là núi xanh bao quanh */
export const HILL = { x: 40, z: -30, h: 9, r: 70 };            // đồi giữa đồng có cây cô đơn và xích đu
export function height(x, z) {
  let h = (noise(x * .004, z * .004) - .5) * 9 + (noise(x * .011 + 7, z * .011) - .5) * 5 + (noise(x * .04, z * .04) - .5) * .6;
  h += HILL.h * Math.exp(-((x - HILL.x) ** 2 + (z - HILL.z) ** 2) / (2 * HILL.r * HILL.r));
  const r = Math.hypot(x, z * 1.15);
  h += smooth(1700, 2600, r) * (60 + 140 * noise(x * .002 + 3, z * .002));   // đồng bằng rộng mênh mông, núi ở rất xa
  return h;
}

/* ---------- các loài hoa ---------- */
export const THEMES = {
  cai: { name: 'Cánh đồng cải vàng', icon: '💛', h: 1.1, carpet: '#ecd23a', text: 'Hoa cải nở vàng rực cả một vùng, cánh nhỏ li ti, gió thổi qua là cả biển vàng gợn sóng. Mùa cải thường vào cuối thu, đầu đông.' },
  tgm: { name: 'Đồi tam giác mạch', icon: '🌸', h: .95, carpet: '#e79bc0', text: 'Tam giác mạch có thân đỏ, lá hình trái tim, hoa li ti màu hồng phớt và trắng. Lúc mới nở hoa trắng, càng về sau càng chuyển hồng đậm.' },
  huong: { name: 'Cánh đồng hướng dương', icon: '🌻', h: 1.7, carpet: '#f0b52a', text: 'Hướng dương cao quá đầu người, bông to như cái đĩa. Khi còn non, bông hoa quay theo mặt trời từ đông sang tây.' },
  cuc: { name: 'Thảm cúc họa mi', icon: '🌼', h: .8, carpet: '#f3f1e6', text: 'Cúc họa mi trắng tinh, nhụy vàng, nở rộ vào đầu mùa đông. Cánh hoa mỏng manh mà thân lại rất dẻo dai trước gió lạnh.' },
  oai: { name: 'Đồng oải hương', icon: '💜', h: 1.05, carpet: '#9c7fd0', text: 'Oải hương mọc thành từng luống tím, mùi thơm dịu, người ta hay phơi khô để làm túi thơm. Ong bướm kéo về rất đông.' },
  coh: { name: 'Đồi cỏ hồng', icon: '🩷', h: .95, carpet: '#e7a4b8', text: 'Cỏ hồng là loài cỏ dại, ngọn trổ bông hồng phơn phớt như sương. Cả triền đồi ngả màu hồng khi nắng chiều chiếu xiên.' },
  daq: { name: 'Hàng dã quỳ', icon: '🏵️', h: 1.5, carpet: '#f2a72a', text: 'Dã quỳ là hướng dương dại, mọc thành bụi cao, nở vàng cam rực rỡ ven đường. Hoa nở báo hiệu mùa khô đã về.' },
  mix: { name: 'Vườn hoa trăm sắc', icon: '🌷', h: .85, carpet: '#e9787a', text: 'Một khu vườn trồng đủ loại hoa đỏ, cam, vàng, hồng, tím xen nhau thành từng dải như tấm thảm thêu.' },
};

/* ---------- mạng đường ---------- */
const N = { W: [-640, 10], N: [0, -500], E: [640, -10], S: [0, 500], C: [0, 40] };
export const NODES = { W: 'Ngã ba phía tây', N: 'Ngã ba phía bắc', E: 'Ngã ba phía đông', S: 'Ngã ba phía nam', C: 'Ngã tư giữa đồng' };
const RAW = [
  ['W', 'N', 'cai', [[-600, -260], [-430, -430], [-220, -520]]],
  ['N', 'E', 'tgm', [[230, -520], [450, -420], [610, -250]]],
  ['E', 'S', 'huong', [[600, 250], [430, 430], [220, 520]]],
  ['S', 'W', 'cuc', [[-220, 520], [-450, 420], [-610, 250]]],
  ['W', 'C', 'oai', [[-440, 70], [-260, -20], [-110, 60]]],
  ['C', 'E', 'mix', [[120, 20], [280, 80], [450, -50]]],
  ['N', 'C', 'coh', [[60, -360], [-50, -230], [-30, -100]]],
  ['C', 'S', 'daq', [[40, 160], [-40, 300], [30, 400]]],
];
export const WIDTH = 3.6;
const V3 = ([x, z]) => new THREE.Vector3(x, 0, z);
const crv = pts => new THREE.CatmullRomCurve3(pts.map(V3), false, 'centripetal');
/* đường chính trọn vẹn (để tính chỗ ghé, ghế, biển tên) */
export const ROADS = RAW.map(([a, b, theme, mid]) => { const curve = crv([N[a], ...mid, N[b]]); return { a, b, theme, curve, len: curve.getLength() }; });

/* mỗi đường chính có hai lối vòng nhỏ đi sâu vào giữa ruộng hoa: rẽ vào ở một ngã, tới khoảng sân dừng chân
   rồi đi tiếp một nhánh khác vòng ra lại đường chính ở ngã thứ hai cách đó 40 m (không có đường cụt).
   đường chính được cắt ra tại các ngã rẽ để thành các đoạn nối giữa các ngã */
export const SPUR_ENDS = [];
const EDGE_LIST = [];
ROADS.forEach((rd, ri) => {
  const cuts = [[.3, ri % 2 ? 1 : -1], [.7, ri % 2 ? -1 : 1]];
  let prevT = 0, prevNode = rd.a;
  cuts.forEach(([t, side], k) => {
    const half = 20 / rd.len, ta = t - half, tb = t + half;
    const ia = `J${ri}${k}a`, ib = `J${ri}${k}b`, pa = rd.curve.getPointAt(ta), pb = rd.curve.getPointAt(tb);
    const p = rd.curve.getPointAt(t), tg = rd.curve.getTangentAt(t);
    N[ia] = [pa.x, pa.z]; N[ib] = [pb.x, pb.z];
    EDGE_LIST.push({ a: prevNode, b: ia, theme: rd.theme, road: rd, t0: prevT, t1: ta });
    // vòng hình chữ U: ra thẳng góc khỏi đường, vào sâu 50–65 m thì chụm lại ở khoảng sân
    const L = 50 + ((ri * 7 + k * 5) % 4) * 5, nx = -tg.z * side, nz = tg.x * side;
    const X = [p.x + nx * L, p.z + nz * L], end = `X${ri}${k}`; N[end] = X;
    const at = (q, d, u) => [q.x + nx * d + tg.x * u, q.z + nz * d + tg.z * u];
    // nhánh vào rẽ chéo xuôi theo chiều đi, nhánh ra nhập chéo lại đường lớn, đạp qua không phải ngoặt gắt
    const lane = (q, sgn) => [[q.x, q.z], at(q, L * .3, -sgn * 7), at(p, L * .62, sgn * 11), at(p, L * .86, sgn * 5), X];
    EDGE_LIST.push({ a: ia, b: end, theme: rd.theme, spur: true, enter: true, pts: lane(pa, -1) });
    EDGE_LIST.push({ a: end, b: ib, theme: rd.theme, spur: true, enter: false, pts: lane(pb, 1).reverse() });
    EDGE_LIST.push({ a: ia, b: ib, theme: rd.theme, road: rd, t0: ta, t1: tb });
    SPUR_ENDS.push({ id: end, x: X[0], z: X[1], theme: rd.theme, dir: Math.atan2(nx, nz) });
    prevT = tb; prevNode = ib;
  });
  EDGE_LIST.push({ a: prevNode, b: rd.b, theme: rd.theme, road: rd, t0: prevT, t1: 1 });
});
export const EDGES = EDGE_LIST.map((d, i) => {
  let curve;
  if (d.spur) curve = crv(d.pts);
  else {                                                  // đoạn của đường chính: lấy lại điểm dày theo đường cong gốc
    const n = Math.max(4, Math.ceil((d.t1 - d.t0) * d.road.len / 12)), pts = [];
    for (let k = 0; k <= n; k++) { const q = d.road.curve.getPointAt(d.t0 + (d.t1 - d.t0) * k / n); pts.push([q.x, q.z]); }
    curve = crv(pts);
  }
  const th = THEMES[d.theme];
  return { i, a: d.a, b: d.b, theme: d.theme, spur: !!d.spur, main: !d.spur, kind: 'dat', curve, len: curve.getLength(), w: d.spur ? 2.2 : WIDTH,
    // tên hiện ở bảng chọn ngả: lối rẽ thì "vào giữa ruộng…", đường chính thì tên ngã ở cuối đường theo hướng đi
    // lối vòng: ngã nối với đường lớn, và tên báo khi sắp tới chỗ rẽ
    roadEnd: d.spur ? (d.enter ? d.a : d.b) : null, enter: !!d.enter,
    label: th.icon + ' Rẽ vào ' + th.name.charAt(0).toLowerCase() + th.name.slice(1),
    toB: d.spur ? (d.enter ? th.icon + ' Rẽ vào ' + th.name.charAt(0).toLowerCase() + th.name.slice(1) : 'Ra đường lớn') : NODES[d.road.b],
    toA: d.spur ? (d.enter ? 'Ra đường lớn' : 'Vào khoảng sân giữa ruộng') : NODES[d.road.a] };
});
export const AT = {};
EDGES.forEach(e => { (AT[e.a] = AT[e.a] || []).push(e); (AT[e.b] = AT[e.b] || []).push(e); });
export const NODE_POS = N;

/* khoảng cách tới mép đường gần nhất (tra nhanh bằng lưới 20 m, xét trong 40 m) */
const CELL = 20, grid = new Map(), key = (cx, cz) => cx * 100003 + cz;
EDGES.forEach(e => {
  const n = Math.ceil(e.len / 2.5);
  for (let k = 0; k <= n; k++) {
    const p = e.curve.getPointAt(k / n), kk = key(Math.floor(p.x / CELL), Math.floor(p.z / CELL));
    if (!grid.has(kk)) grid.set(kk, []); grid.get(kk).push(p.x, p.z, e.w / 2);
  }
});
export function roadDist(x, z) {
  const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL); let best = 40;
  for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
    const a = grid.get(key(cx + i, cz + j)); if (!a) continue;
    for (let k = 0; k < a.length; k += 3) { const d = Math.hypot(a[k] - x, a[k + 1] - z) - a[k + 2]; if (d < best) best = d; }
  }
  return best;
}
/* đoạn đường gần nhất (thưa, dùng để tô thảm hoa ở xa): trả về { e, d } */
const COARSE = EDGES.flatMap(e => e.curve.getSpacedPoints(Math.ceil(e.len / 20)).map(p => [p.x, p.z, e]));
export function nearestEdge(x, z) {
  let best = Infinity, be = null;
  for (const [px, pz, e] of COARSE) { const d = (px - x) ** 2 + (pz - z) ** 2; if (d < best) { best = d; be = e; } }
  return { e: be, d: Math.sqrt(best) };
}

/* ---------- những nơi ghé: giữa mỗi đoạn đường là một loài hoa, thêm đồi giữa đồng ---------- */
export const PLACES = ROADS.map(rd => {
  const p = rd.curve.getPointAt(.5), t = THEMES[rd.theme];
  return { id: rd.theme, x: p.x, z: p.z, r: 90, icon: t.icon, name: t.name, text: t.text };
});
PLACES.unshift({ id: 'doi', x: HILL.x, z: HILL.z, r: 75, icon: '🌳', name: 'Cây cô đơn trên đồi', text: 'Một cây to đứng một mình giữa đồng, cành có treo chiếc xích đu. Ngồi đây nhìn ra bốn phía toàn hoa là hoa.' });

export const MAP = { x0: -760, x1: 760, z0: -640, z1: 640 };

/* ---------- lòng đường được đi (lái tự do nhưng hai bên có rào) ----------
   mỗi đoạn đường lấy mẫu dày theo tim đường; tra theo lưới 20 m rồi chiếu lên đoạn thẳng nối hai mẫu */
const STEP = 1.5, LANE = new Map(), SAMPLES = EDGES.map(e => {
  const n = Math.max(2, Math.ceil(e.len / STEP)), xs = new Float32Array(n + 1), zs = new Float32Array(n + 1);
  for (let k = 0; k <= n; k++) {
    const p = e.curve.getPointAt(k / n); xs[k] = p.x; zs[k] = p.z;
    const kk = key(Math.floor(p.x / CELL), Math.floor(p.z / CELL)); if (!LANE.has(kk)) LANE.set(kk, []); LANE.get(kk).push(e.i, k);
  }
  return { xs, zs, n };
});
export const RAIL = .35;                                   // xe giữ cách rào chừng này
export const CLEAR_R = 5.8;                                // sân cuối lối rẽ: bán kính được đi
export const JUNC_R = 5.2;                                 // sân đất nhỏ ở mỗi ngã rẽ: rào hở rộng, rẽ cho dễ
export const PLAZAS = [
  ...SPUR_ENDS.map(sp => ({ x: sp.x, z: sp.z, r: CLEAR_R })),
  ...Object.keys(NODE_POS).filter(id => id[0] === 'J').map(id => ({ x: NODE_POS[id][0], z: NODE_POS[id][1], r: JUNC_R })),
];
/* các đoạn đường quanh (x, z) trong vòng 20 m: mỗi đoạn một bản ghi điểm gần nhất trên tim đường */
export function roadsNear(x, z) {
  const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL), best = new Map();
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
    const a = LANE.get(key(cx + i, cz + j)); if (!a) continue;
    for (let q = 0; q < a.length; q += 2) {
      const ei = a[q], k = a[q + 1], S = SAMPLES[ei], d2 = (S.xs[k] - x) ** 2 + (S.zs[k] - z) ** 2;
      const b = best.get(ei); if (!b || d2 < b.d2) best.set(ei, { d2, k });
    }
  }
  const out = [];
  for (const [ei, { k }] of best) {
    const S = SAMPLES[ei]; let r = null;
    for (const k0 of [k - 1, k]) {                          // chiếu lên hai đoạn thẳng kề mẫu gần nhất
      if (k0 < 0 || k0 >= S.n) continue;
      const ax = S.xs[k0], az = S.zs[k0], dx = S.xs[k0 + 1] - ax, dz = S.zs[k0 + 1] - az, L2 = dx * dx + dz * dz || 1;
      const u = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / L2)), px = ax + dx * u, pz = az + dz * u, d = Math.hypot(x - px, z - pz);
      if (!r || d < r.d) { const L = Math.sqrt(L2); r = { e: EDGES[ei], d, px, pz, tx: dx / L, tz: dz / L, s: (k0 + u) / S.n * EDGES[ei].len }; }
    }
    if (r) out.push(r);
  }
  return out;
}
/* điểm (x, z) có trong lòng đường / sân không; nếu không thì trả về điểm hợp lệ gần nhất để xe trượt dọc rào */
export function keepInside(x, z) {
  const near = roadsNear(x, z);
  let bestR = null, bestM = -Infinity;
  for (const r of near) { const m = r.e.w / 2 - RAIL - r.d; if (m > bestM) { bestM = m; bestR = r; } }
  for (const pz of PLAZAS) {
    const d = Math.hypot(x - pz.x, z - pz.z);
    if (d < 20) { const m = pz.r - d; if (m > bestM) { bestM = m; bestR = { clear: pz, d }; } }
  }
  if (bestM >= 0) return { ok: true, road: near.sort((a, b) => a.d - b.d)[0] || null };
  if (!bestR) return { ok: false, x, z, road: null };
  if (bestR.clear) { const sp = bestR.clear, k = (sp.r - .01) / bestR.d; return { ok: false, x: sp.x + (x - sp.x) * k, z: sp.z + (z - sp.z) * k, road: null }; }
  const lim = bestR.e.w / 2 - RAIL - .01, k = lim / Math.max(bestR.d, 1e-4);
  return { ok: false, x: bestR.px + (x - bestR.px) * k, z: bestR.pz + (z - bestR.pz) * k, road: bestR };
}

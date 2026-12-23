/* Sân thi đủ 11 bài. Kích thước từng bài tính theo QCVN 40:2024/BGTVT, mục 2.1.15 (a là chiều dài xe, b là chiều rộng xe).
   Số đo tính ở mép trong của vạch giới hạn; vạch rộng 0,1 m; bó vỉa cách vạch 0,1 m (mục 2.1.9).
   Cách nối các bài thành một vòng là do trang tự bố trí: mỗi trung tâm có mặt bằng riêng.
   Mỗi bài có hệ trục riêng: gốc ở vạch hoặc cửa vào, trục x theo hướng xe chạy, trục y về bên trái. */
import { CAR } from './car.js';
/* Sân xây cố định cho cỡ xe này; đổi xe tập thì sân vẫn giữ nguyên, như ở trung tâm. */
const a = 4.43, b = 1.73, TURN = 5.1, TIRE = .185, PI = Math.PI;

export const LINE_W = .1, KERB_GAP = .2, KERB_H = .15, HALF = 3.5;          // mỗi làn 3,5 m
export const DOC = { L: a + 1, R: b + .6, E: 1.2 * a };                      // Hình 12
export const NGANG = { L: 1.5 * a, R: 1.25 * b, road: 7 };                   // Hình 13
export const TRACK = { B: TIRE + .2, L: a, x: 3, y: 1 };                // Hình 9: vệt bánh xe, tâm vệt cách mép phải 1 m
export const VUONG = { S: 1.5 * a, L: 2 * a, B: 2.2 * b, X: 13.5 };          // Hình 9: đường vuông góc, X là chỗ rẽ đầu
const Rn = TURN + 1.2, Bq = 2.2 * b;
export const QUANH = { B: Bq, Rn, Rtr: Rn - Bq, S: 2 * Rn - Bq, Rm: Rn - Bq / 2 };   // Hình 11
export const DOCLEN = { up: 15, top: 10, foot: 52, slope: .1, line: 7 };     // Hình 8: dốc lên 15 m, 10 %, vạch dừng cách chân dốc 7 m
export const LIMIT_KMH = 24, TOTAL = 18 * 60, PASS = 80;

/* ---------- đổi trục ---------- */
export const place = (x, y, r = 0) => ({ x, y, r, c: Math.cos(r), s: Math.sin(r) });
export const toWorld = (P, [p, q]) => [P.x + P.c * p - P.s * q, P.y + P.s * p + P.c * q];
export const toLocal = (P, [x, y]) => { const dx = x - P.x, dy = y - P.y; return [P.c * dx + P.s * dy, -P.s * dx + P.c * dy]; };
export const poseLocal = (P, c) => { const [x, y] = toLocal(P, [c.x, c.y]); return { ...c, x, y, h: c.h - P.r }; };
export const poseWorld = (P, c) => { const [x, y] = toWorld(P, [c.x, c.y]); return { ...c, x, y, h: c.h + P.r }; };

/* ---------- hình cơ bản ---------- */
const rect = (x0, y0, x1, y1) => ({ x0, y0, x1, y1 });
const box = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
/* dời chuỗi điểm sang phải một quãng d (nhìn theo chiều đi của chuỗi) */
function shift(pts, d) {
  const n = pts.slice(1).map(([x, y], i) => { const dx = x - pts[i][0], dy = y - pts[i][1], l = Math.hypot(dx, dy); return [dy / l, -dx / l]; });
  return pts.map(([x, y], i) => { const u = n[Math.max(0, i - 1)], v = n[Math.min(n.length - 1, i)], k = d / (1 + u[0] * v[0] + u[1] * v[1]); return [x + (u[0] + v[0]) * k, y + (u[1] + v[1]) * k]; });
}
/* vạch giới hạn dọc theo chuỗi điểm, vạch nằm bên phải chuỗi */
const linesAlong = pts => { const o = shift(pts, LINE_W); return pts.slice(1).map((p, i) => [pts[i], p, o[i + 1], o[i]]); };
/* bo tròn các góc của chuỗi điểm */
export function round(pts, r) {
  const out = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const [px, py] = pts[i - 1], [x, y] = pts[i], [nx, ny] = pts[i + 1], R = pts[i][2] ?? r;
    const l1 = Math.hypot(x - px, y - py), l2 = Math.hypot(nx - x, ny - y), u = [(x - px) / l1, (y - py) / l1], v = [(nx - x) / l2, (ny - y) / l2];
    const cr = u[0] * v[1] - u[1] * v[0]; if (Math.abs(cr) < 1e-6 || !R) { out.push([x, y]); continue; }
    const th = Math.atan2(cr, u[0] * v[0] + u[1] * v[1]), t = R * Math.tan(Math.abs(th) / 2), sg = Math.sign(th), s0 = [x - u[0] * t, y - u[1] * t], c = [s0[0] - u[1] * R * sg, s0[1] + u[0] * R * sg], n = Math.max(4, Math.ceil(Math.abs(th) * R / .25));
    for (let k = 0; k <= n; k++) { const A = th * k / n, dx = s0[0] - c[0], dy = s0[1] - c[1]; out.push([c[0] + dx * Math.cos(A) - dy * Math.sin(A), c[1] + dx * Math.sin(A) + dy * Math.cos(A)]); }
  }
  const e = pts.at(-1); out.push([e[0], e[1]]); return out;
}
/* đường viền phải và trái của một lối đi: ra vạch giới hạn và mặt đường */
const lane = (right, left) => ({ lines: [...linesAlong(right), ...linesAlong([...left].reverse())], road: [...shift(right, KERB_GAP), ...shift([...left].reverse(), KERB_GAP)] });

/* ---------- các bài ---------- */
function vuong() {
  const { S, L, B, X } = VUONG, r = .9, right = round([[0, 0], [X + B, 0], [X + B, L], [X + S, L]], r), left = round([[0, B], [X, B], [X, L + B], [X + S, L + B]], r), full = lane(right, left);
  // theo hình vẽ, vạch giới hạn bắt đầu ngay trước chỗ rẽ, đoạn có vệt bánh xe chỉ có bó vỉa
  const from = X - 4, cut = p => p.slice(p.findIndex(q => q[0] > from)); const mk = pts => [[from, pts[0][1]], ...cut(pts)];
  return { road: full.road, lines: [...linesAlong(mk(right)), ...linesAlong(mk(left).reverse())] };
}
function quanh() {
  const { Rn, Rtr, S, Rm } = QUANH, d = S * Math.SQRT1_2, O1 = [0, Rm], O2 = [d, Rm + d], arc = (O, R, a0, a1) => Array.from({ length: 41 }, (_, i) => { const t = a0 + (a1 - a0) * i / 40; return [O[0] + R * Math.cos(t), O[1] + R * Math.sin(t)]; });
  const A = -PI / 2, M = PI / 4, C = -3 * PI / 4, D = -3 * PI / 2;
  const right = [...arc(O1, Rn, A, M), ...arc(O2, Rtr, C, D).slice(1)], left = [...arc(O1, Rtr, A, M), ...arc(O2, Rn, C, D).slice(1)];
  return { ...lane(right, left), mid: [...arc(O1, Rm, A, M), ...arc(O2, Rm, C, D).slice(1)], end: [d, 2 * Rm + d] };
}
function chuongDoc() {
  const { L, R, E } = DOC, W = 2 * E + R, pts = [[0, 0], [E, 0], [E, -L], [E + R, -L], [E + R, 0], [W, 0], [W, E], [0, E]];
  return { lines: linesAlong(pts), road: shift(pts, KERB_GAP), bay: rect(E, -L, E + R, 0), zone: rect(0, -L, W, E) };
}
function chuongNgang() {
  const { L, R, road } = NGANG, A = 12, W = 2 * A + L, right = [[0, 0], [A, 0], [A, -R], [A + L, -R], [A + L, 0], [W, 0]], left = [[0, road], [W, road]];
  return { ...lane(right, left), bay: rect(A, -R, A + L, 0), zone: rect(0, -R, W, road) };
}
export const SQ = quanh();
const mk = (id, no, kind, name, short, P, start, o) => {
  const { road, lines = [], ...rest } = o;
  return { id, no, kind, name, short, P, start, gate: 0, side: [-3.4, 0], tips: [], ...rest, roadPoly: road && road.map(p => toWorld(P, p)), lines: lines.map(l => l.map(p => toWorld(P, p))) };
};
const R1 = -HALF / 2;                 // giữa làn phải khi trục x nằm ở tim đường
const Vq = VUONG, stopTips = why => [[-99, `Đi chậm, dừng khi cản trước còn cách vạch chưa tới nửa mét. ${why}`], [-.5, 'Dừng hẳn, rồi nhả phanh đi tiếp.']];
export const EXERCISES = [
  mk('xuat-phat', 1, 'start', 'Xuất phát', 'Dây an toàn, xi nhan trái, qua vạch trong 20 giây', place(12, 0), { x: -.5 - CAR.front, y: R1 }, {
    gate: -20, view: rect(-8, -3.5, 14, 3.5), way: '', belt: false,
    tips: [[-99, 'Thắt dây an toàn, giữ phanh, chuyển sang D. Có lệnh xuất phát thì bật xi nhan trái rồi mới đi.'], [.1, 'Qua vạch 5 mét thì tắt xi nhan trái.'], [5, 'Đèn xanh đã tắt: tắt xi nhan trái ngay.']] }),
  mk('di-bo', 2, 'stop', 'Dừng nhường đường cho người đi bộ', 'Dừng cách vạch chưa tới 50 cm', place(36, 0), { x: -12, y: R1 }, { gate: -10, end: 4, view: rect(-13, -3.5, 8, 3.5), way: 'Đi thẳng', tips: stopTips('') }),
  mk('ngang-doc', 3, 'hill', 'Dừng và khởi hành ngang dốc', 'Dừng đúng vạch trên dốc, đi tiếp trong 30 giây, không tụt', place(DOCLEN.foot + DOCLEN.line, 0), { x: -14, y: R1 }, { gate: -8, end: 36, view: rect(-15, -3.5, 12, 3.5), way: 'Đi thẳng lên dốc',
    tips: [[-99, 'Lên dốc phải mớm ga. Dừng khi cản trước còn cách vạch chưa tới nửa mét, không được quá vạch.'], [-.5, 'Giữ phanh cho xe đứng yên. Chuyển chân sang ga thật nhanh, thêm ga đều để xe đi lên mà không tụt.'], [1, 'Qua đỉnh dốc thì rà phanh khi xuống.']] }),
  mk('vuong-goc', 4, 'track', 'Vệt bánh xe và đường vuông góc', 'Hai bánh bên phải đi lọt vệt, rồi rẽ hai góc vuông', place(125.5, 12, PI / 2), { x: -8, y: TRACK.y + CAR.half }, { ...vuong(), gate: 0, side: [0, 4], limit: 120, view: rect(-2, -1.5, Vq.X + Vq.S + 1, Vq.L + Vq.B + 1), way: 'Hết đường thì rẽ trái',
    tips: [[-99, 'Canh hai bánh bên phải đi lọt vào vệt giữa hai vạch sát lề phải. Giữ vô lăng thật thẳng.'], [TRACK.x + a + .5, 'Đi chậm. Khi đầu xe tới sát vạch trước mặt thì đánh hết lái trái.'], [Vq.X + Vq.B - .9, 'Trả lái, đi thẳng, rồi đánh lái phải ở góc thứ hai. Chừa khoảng rộng bên phải vì bánh sau cắt vào trong.']] }),
  mk('nga-tu-1', 5, 'cross', 'Ngã tư: đi thẳng', 'Đèn đỏ thì dừng trước vạch, đèn xanh qua trong 20 giây', place(69, 60, PI), { x: -16, y: R1 }, { gate: -12, turn: null, view: rect(-14, -11, 22, 11), way: 'Tới ngã ba thì rẽ trái',
    tips: [[-99, 'Đèn đỏ: dừng cách vạch chưa tới nửa mét. Đèn xanh hoặc vàng: được đi.'], [0, 'Đi thẳng, qua hết ngã tư trong 20 giây kể từ lúc đèn xanh.']] }),
  mk('quanh-co', 6, 'curve', 'Đường vòng quanh co', 'Đường chữ S, không đè vạch, trong 2 phút', place(38, 61.6, PI), { x: -9, y: 0 }, { road: SQ.road, lines: SQ.lines, side: [-2, 2], limit: 120, view: rect(-3, -4, 14, 19), way: 'Đi thẳng vào chữ S',
    tips: [[-99, 'Đi thật chậm. Vào cua trái, giữ đầu xe bám phía ngoài (bên phải) vì bánh sau cắt vào trong.']] }),
  mk('doc', 7, 'park', 'Ghép xe dọc', 'Lùi vuông góc vào chuồng bên phải', place(-8, 48.3, PI), { x: -7, y: 1.7 }, { ...chuongDoc(), side: [0, DOC.E], limit: 120, exit: c => c.x < -1, view: rect(-5, -DOC.L - 1.6, 2 * DOC.E + DOC.R + 2.5, DOC.E + 1.6), way: 'Đi thẳng qua ngã ba vào khu ghép xe dọc' }),
  mk('ngang', 8, 'park', 'Ghép xe ngang', 'Lùi vào chỗ đỗ dọc lề phải', place(3.5, 58, PI / 2), { x: -6, y: 1.75 }, { ...chuongNgang(), side: [0, 7], limit: 120, exit: c => c.x - CAR.rear > 24 + NGANG.L, view: rect(-5, -NGANG.R - 1.6, 24 + NGANG.L + 2.5, 8.6), way: 'Ra khỏi khu ghép dọc thì rẽ trái' }),
  mk('duong-sat', 9, 'stop', 'Tạm dừng ở đường sắt', 'Dừng cách vạch chưa tới 50 cm', place(20, 100), { x: -12, y: R1 }, { gate: -10, end: 12, view: rect(-13, -3.5, 14, 3.5), way: 'Hết đường thì rẽ phải', tips: stopTips('') }),
  mk('doi-so', 10, 'gear', 'Thay đổi số trên đường bằng', '25 m đầu lên trên 24 km/h, 25 m sau giảm lại', place(52, 100), { x: -18, y: R1 }, { gate: 0, limit: 120, view: rect(-20, -6, 56, 6), way: 'Đi thẳng, chuẩn bị tăng tốc ở biển thứ nhất',
    tips: [[-99, 'Tới biển “bắt đầu tăng số, tăng tốc độ” thì đạp ga.'], [0, 'Đạp ga vượt 24 km/h trước biển thứ hai.'], [25, 'Phanh, giảm xuống dưới 24 km/h trước biển thứ ba.']] }),
  mk('nga-tu-2', 5, 'cross', 'Ngã tư: rẽ trái', 'Xi nhan trái, đúng đèn, qua trong 20 giây', place(69, 60, PI), { x: -16, y: R1 }, { gate: -12, turn: 'L', view: rect(-14, -11, 22, 16), way: 'Hết đường rẽ phải, rồi rẽ phải lần nữa',
    tips: [[-99, 'Bật xi nhan trái. Đèn đỏ thì dừng cách vạch chưa tới nửa mét.'], [0, 'Rẽ trái vào làn bên phải của đường mới.']] }),
  mk('ket-thuc', 11, 'finish', 'Kết thúc', 'Xi nhan phải khi qua vạch', place(60, 28, -PI / 2), { x: -14, y: R1 }, { gate: -10, view: rect(-15, -3.5, 8, 3.5), way: 'Đi thẳng tới vạch kết thúc', tips: [[-99, 'Bật xi nhan phải trước khi qua vạch kết thúc.']] }),
];
/* tập riêng tình huống nguy hiểm trên đoạn đường thẳng */
export const DANGER = mk('nguy-hiem', 0, 'danger', 'Tình huống nguy hiểm', 'Dừng trong 3 giây, bật đèn khẩn cấp trong 5 giây', place(60, 100), { x: -26, y: R1 }, { view: rect(-28, -6, 60, 6), way: '',
  tips: [[-99, 'Lái bình thường. Nghe báo nguy hiểm: phanh dừng hẳn, bật đèn khẩn cấp. Hết báo: tắt đèn khẩn cấp rồi mới đi.']] });
/* Những đoạn khó tập riêng được. at: chỗ bắt đầu (vị trí theo trục của bài, hoặc chặng của đường mẫu bài ghép xe vừa lái xong);
   until(L, parked): xong đoạn, bỏ trống là lái tới hết bài; has(L, parked): lỗi ở đây thuộc đoạn này */
const corner2 = L => L.y > 5, cua2 = L => L.y > SQ.end[1] / 2;
export const PARTS = {
  'ngang-doc': [{ name: 'Khởi hành giữa dốc', at: { x: -.3 - CAR.front, y: R1, h: 0 }, has: L => L.x + CAR.front > -1 }],
  'vuong-goc': [{ name: 'Góc thứ nhất', at: { x: 7, y: VUONG.B / 2, h: 0 }, until: corner2, has: L => L.x > 6 && !corner2(L) }, { name: 'Góc thứ hai', at: { x: VUONG.X + VUONG.B / 2 + .1, y: 4.2, h: PI / 2 }, has: corner2 }],
  'quanh-co': [{ name: 'Cua trái', at: { x: -5, y: 0, h: 0 }, until: L => L.y > SQ.end[1] / 2 + 1.5, has: L => !cua2(L) }, { name: 'Cua phải', at: { x: SQ.end[0] / 2, y: SQ.end[1] / 2, h: 3 * PI / 4 }, has: cua2 }],
  doc: [{ name: 'Lùi vào chuồng', at: 1, until: (L, parked) => parked, has: (L, parked) => !parked }, { name: 'Ra khỏi chuồng', at: 3, has: (L, parked) => parked }],
  ngang: [{ name: 'Lùi vào chỗ đỗ', at: 0, until: (L, parked) => parked, has: (L, parked) => !parked }, { name: 'Ra khỏi chỗ đỗ', at: 4, has: (L, parked) => parked }],
};
export const byId = id => id === 'nguy-hiem' ? DANGER : EXERCISES.find(e => e.id === id);
export const startPose = ex => poseWorld(ex.P, { h: 0, ...ex.start });

/* ---------- đường trong sân ---------- */
const H = HALF, O = .05;
/* bo góc bó vỉa ở chỗ rẽ: (x, y) là góc, (sx, sy) là phía cỏ */
const fil = (x, y, sx, sy, r) => { const c = [x + sx * r, y + sy * r], pts = [[x - sx * O, y - sy * O]], n = 8; for (let i = 0; i <= n; i++) { const t = PI / 2 * i / n; pts.push([c[0] - sx * r * Math.sin(t), c[1] - sy * r * Math.cos(t)]); } return pts; };
export const SOUTH = box(-6, -H, 125.5, H);
export const ROADS = [
  SOUTH, box(118.5, H - O, 125.5, 12 + O), box(109.5, 12 + VUONG.X + VUONG.S - O, 116.5, 57), box(38 - O, 60 - H, 143.5, 60 + H), box(136.5, 60 - H, 143.5, 103.5),
  box(-3.5, 96.5, 143.5, 103.5), box(-3.5, 41.35, 3.5, 103.5), box(0, 41.35, 38 - SQ.end[0] + O, 48.35), box(-8 - O, 48.3 - DOC.E - KERB_GAP, 0, 48.3 + KERB_GAP), box(56.5, 10, 63.5, 100),
  fil(118.5, H, -1, 1, 4), fil(109.5, 56.5, -1, -1, 4), fil(116.5, 56.5, 1, -1, 4), fil(136.5, 63.5, -1, 1, 5), fil(136.5, 96.5, -1, -1, 5), fil(3.5, 96.5, 1, -1, 5), fil(3.5, 48.35, 1, 1, 4), fil(-3.5, 48.5, -1, 1, 2), fil(-3.5, 42.784, -1, -1, 1),
  ...[[56.5, 63.5, -1, 1], [63.5, 63.5, 1, 1], [56.5, 56.5, -1, -1], [63.5, 56.5, 1, -1], [56.5, 96.5, -1, -1], [63.5, 96.5, 1, -1]].map(q => fil(...q, 4)),
  ...EXERCISES.map(e => e.roadPoly).filter(Boolean),
].map(p => p.reduce((s, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return s + x * v - u * y; }, 0) > 0 ? p : [...p].reverse());
const boxes = ROADS.map(p => { const x = p.map(q => q[0]), y = p.map(q => q[1]); return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)]; });
function inPoly(p, x, y) { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; }
export const onRoad = (x, y, skip = -1) => { for (let i = 0; i < ROADS.length; i++) { const b = boxes[i]; if (i !== skip && x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3] && inPoly(ROADS[i], x, y)) return true; } return false; };
export const onKerb = pts => pts.some(([x, y]) => !onRoad(x, y));
/* các đoạn mép đường có bó vỉa, mỗi đoạn dài khoảng 25 cm */
export function kerbs() {
  const out = [];
  ROADS.forEach((p, k) => p.forEach((A, i) => {
    const B = p[(i + 1) % p.length], l = Math.hypot(B[0] - A[0], B[1] - A[1]); if (l < 1e-6) return;
    const n = Math.max(1, Math.round(l / .25)), nx = (B[1] - A[1]) / l, ny = -(B[0] - A[0]) / l, P = t => [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t];
    for (let j = 0; j < n; j++) { const m = P((j + .5) / n); if (!onRoad(m[0] + nx * .03, m[1] + ny * .03, k)) out.push([P(j / n), P((j + 1) / n), nx, ny]); }
  }));
  return out;
}
/* độ cao mặt đường: chỉ có con dốc trên đường phía nam */
export function height(x, y) {
  const { foot, up, top, slope } = DOCLEN; if (Math.abs(y) > 5) return 0;
  const d = x - foot; return slope * Math.max(0, Math.min(up, d, 2 * up + top - d));
}
export const LINES = EXERCISES.flatMap(e => e.lines.map(p => ({ p, ex: e.id })));
export const LINE_POLYS = LINES.map(l => l.p);

/* ---------- đèn ngã tư ---------- */
const CYCLE = 50;
export function lamp(t, cross = false) {               // hướng đông tây trước, hướng nam bắc là cross
  const s = ((t % CYCLE) + CYCLE) % CYCLE;
  if (!cross) return s < 24 ? 'green' : s < 27 ? 'yellow' : 'red';
  return s < 28 ? 'red' : s < 45 ? 'green' : s < 48 ? 'yellow' : 'red';
}
export const lampLeft = t => { const s = ((t % CYCLE) + CYCLE) % CYCLE; return Math.ceil(s < 24 ? 24 - s : s < 27 ? 27 - s : CYCLE - s); };

/* Bài lái mẫu. Hai bài ghép xe: các chặng [vô lăng −1…1 (dương là trái), quãng đường mét (âm là lùi), lời nhắc].
   Quãng của từng chặng do trang tự tính cho đúng cỡ xe đang chọn và sân ở đây, không phải điểm căn cho xe ngoài đời. */
import { CAR, R_MIN, MAX_ANGLE, newCar, roll, clamp, wheelPatches, bodyCorners, polyHit } from './car.js';
import { byId, startPose, toWorld, poseLocal, round, SQ, VUONG, NGANG } from './course.js';

const Q = Math.PI / 2 * R_MIN, mid = (CAR.front - CAR.rear) / 2;     // Q: quãng để xe quay đúng 90° khi hết lái
/* lái thử theo các chặng rồi tính khe hở nhỏ nhất (gần đúng) từ lốp tới vạch; đỗ mà thân xe chưa lọt chuồng thì trả về −1 */
function slack(id, segs) {
  const ex = byId(id), c = newCar(startPose(ex)), free = [.3, .24, .18, .12, .07, .03, 0]; let k = 0;
  for (const [s, d, , park] of segs) {
    c.steer = s * CAR.lock; const n = Math.max(1, Math.ceil(Math.abs(d) / .2));
    for (let i = 0; i < n; i++) { roll(c, d / n); while (k < free.length && wheelPatches(c, free[k]).some(p => ex.lines.some(l => polyHit(p, l)))) k++; if (k === free.length) return -1; }
    const b = ex.bay; if (park && !bodyCorners(poseLocal(ex.P, c)).every(([x, y]) => x > b.x0 + .02 && x < b.x1 - .02 && y > b.y0 + .02 && y < b.y1 - .02)) return -1;
  }
  return free[k];
}
/* thử nhiều góc, lấy góc cho khe hở lớn nhất; bằng nhau thì lấy góc gần từ lúc đầu */
function best(id, make, from, to) {
  let top = null, gap = -2;
  for (let i = 0; i <= 24; i++) { const s = make(from + (to - from) * i / 24); if (!s) continue; const g = slack(id, s); if (g > gap) { gap = g; top = s; } }
  return top;
}
/* ghép dọc: tiến tới, hết lái trái một góc t, lùi hết lái phải cho đủ 90°, lùi thẳng vào chuồng */
function planDoc(t) {
  const { start: S, bay: b } = byId('doc'), R = R_MIN, x = (b.x0 + b.x1) / 2, turn = 2 * R * Math.sin(t) - R;    // xe dịch theo trục x trong lúc quay
  const go = x - S.x - turn, y0 = S.y + R * (1 - Math.cos(t)) - R * Math.cos(t), y1 = (b.y0 + b.y1) / 2 - mid, back = y0 - y1;
  if (go < 1 || back < .3) return null;
  return [
    [0, go, 'Đi thẳng, chậm, cách lề phải chưa tới một mét. Dừng khi bánh sau vừa qua mép gần của chuồng.'],
    [1, t * R, 'Đánh hết lái trái, bò lên cho đầu xe chéo khỏi chuồng rồi dừng.'],
    [-1, t * R - Q, 'Về số R, đánh hết lái phải, lùi. Nhìn gương phải canh bánh sau với góc chuồng.'],
    [0, -back, 'Xe đã song song với chuồng: trả thẳng lái, lùi thẳng tới khi cả xe nằm trong chuồng.', true],
    [0, back, 'Về số D, đi thẳng ra tới khi bánh sau gần hết chuồng.'],
    [1, Q, 'Đánh hết lái trái để quay ra cửa.'],
    [0, 9.6, 'Trả thẳng lái, đi ra khỏi khu ghép xe.'],
  ];
}
/* ghép ngang: vượt qua chỗ đỗ, lùi hết lái phải một góc t, lùi chéo, hết lái trái cho song song với lề, rồi nhích lên */
function planNgang(t) {
  const { start: S, bay: b } = byId('ngang'), R = R_MIN, fix = .19, drop = S.y - (b.y0 + b.y1) / 2, d = (drop - 2 * R * (1 - Math.cos(t))) / Math.sin(t);
  if (d < 0) return null;
  const x = (b.x0 + b.x1) / 2 - mid - fix, go = x - S.x + 2 * R * Math.sin(t) + d * Math.cos(t);
  return [
    [0, go, 'Đi thẳng, chậm, cách lề phải chưa tới một mét. Vượt qua chỗ đỗ rồi dừng.'],
    [-1, -t * R, 'Về số R, đánh hết lái phải, lùi cho đuôi xe chéo vào chỗ đỗ.'],
    [0, -d, 'Trả thẳng lái, lùi chéo vào. Nhìn gương phải canh góc chuồng.'],
    [1, -t * R, 'Đánh hết lái trái, lùi tới khi xe song song với lề.'],
    [0, fix, 'Trả thẳng lái, nhích lên cho cả xe nằm gọn trong vạch rồi dừng.', true],
  ];
}
/* ra khỏi chỗ đỗ: lùi thẳng về phía sau lấy khoảng trống, hết lái trái một góc u, tiến chéo, hết lái phải cho thẳng lại giữa làn */
const outNgang = (enter, rise) => u => {
  const { start: S, bay: b } = byId('ngang'), R = R_MIN, out = (S.y - (b.y0 + b.y1) / 2 + rise - 2 * R * (1 - Math.cos(u))) / Math.sin(u);
  const room = (b.x1 - b.x0 - CAR.a) / 2 - .35, x = (b.x0 + b.x1) / 2 - mid - room + 2 * R * Math.sin(u) + out * Math.cos(u), end = 24 + NGANG.L + CAR.rear + .4 - x;
  if (out < 0 || end < 1) return null;
  return [...enter,
    [0, -room, 'Về số R, lùi thẳng cho đuôi gần vạch sau để đầu xe có khoảng trống mà ra.'],
    [1, u * R, 'Về số D, đánh hết lái trái để ra.'],
    [0, out, 'Trả thẳng lái, tiến chéo ra làn.'],
    [-1, u * R, 'Đánh hết lái phải cho xe thẳng lại theo làn.'],
    [0, end, 'Trả thẳng lái, đi tiếp ra khỏi khu ghép xe.'],
  ];
};
export const SAMPLES = { doc: best('doc', planDoc, .45, 1.1), ngang: best('ngang', outNgang(best('ngang', planNgang, .4, .85), .3), .6, 1.1) };
/* toàn bộ vị trí xe dọc đường mẫu của bài ghép xe, cách nhau khoảng 0,1 m */
export function samplePath(id) {
  const c = newCar(startPose(byId(id))), out = [];
  SAMPLES[id].forEach(([s, d, , park], k) => {
    c.steer = s * CAR.lock; const n = Math.ceil(Math.abs(d) / .1);
    for (let i = 0; i <= n; i++) { if (i) roll(c, d / n); out.push({ x: c.x, y: c.y, h: c.h, steer: c.steer, back: d < 0, seg: k, end: i === n, park: !!park && i === n }); }
  });
  return out;
}
/* chỗ bắt đầu khi tập riêng một đoạn */
export function partPose(id, part) {
  if (typeof part.at !== 'number') return startPose({ P: byId(id).P, start: part.at });
  const { x, y, h } = samplePath(id).find(p => p.seg === part.at && p.end); return { x, y, h };
}

/* ---------- đường mẫu nối cả vòng thi: vị trí giữa cầu sau ---------- */
const W = (id, p) => toWorld(byId(id).P, p), tail = samplePath('doc').at(-1);
const DOC_CUT = 6.5;                                              // ra khỏi chuồng dọc thì cắt ngắn đoạn cuối để kịp rẽ trái
const outX = tail.x - DOC_CUT, corner = [VUONG.X + VUONG.B / 2 + .25, 1.77];
export const LEGS = {
  dau: round([[W('xuat-phat', [-4, 0])[0], -1.75], [W('vuong-goc', corner)[0], -1.75, 5], [...W('vuong-goc', corner), 4.1], [...W('vuong-goc', [VUONG.X + VUONG.B / 2 - .25, VUONG.L + VUONG.B / 2]), 4.1], [W('vuong-goc', [0, VUONG.L + VUONG.B / 2])[0], 61.75, 5], [W('quanh-co', [0, 0])[0], 61.6]], 5)
    .concat(SQ.mid.slice(1).map(p => W('quanh-co', p)), [W('doc', [-7, 1.7])]),
  giua: round([[outX, tail.y], [1.75, tail.y, 4.6], [1.75, 52]], 4.6),
  cuoi: round([[1.75, samplePath('ngang').at(-1).y], [1.75, 98.25, 5.5], [138.25, 98.25, 5.5], [138.25, 61.75, 5.5], [58.25, 61.75, 6], [58.25, 20]], 5),
};
/* rải điểm cách nhau 0,1 m, kèm quãng đường s và độ cong */
function dense(pts) {
  const out = []; let s = 0;
  pts.slice(1).forEach((p, i) => { const a = pts[i], l = Math.hypot(p[0] - a[0], p[1] - a[1]); if (l < 1e-6) return; const n = Math.max(1, Math.round(l / .1)); for (let k = 0; k < n; k++) out.push({ x: a[0] + (p[0] - a[0]) * k / n, y: a[1] + (p[1] - a[1]) * k / n, s: s + l * k / n }); s += l; });
  const e = pts.at(-1); out.push({ x: e[0], y: e[1], s });
  out.forEach((q, i) => { const a = out[Math.max(0, i - 8)], b = out[Math.min(out.length - 1, i + 8)], h1 = Math.atan2(q.y - a.y, q.x - a.x), h2 = Math.atan2(b.y - q.y, b.x - q.x); q.k = i > 8 && i < out.length - 9 ? Math.abs(Math.atan2(Math.sin(h2 - h1), Math.cos(h2 - h1))) / Math.max(.1, (b.s - a.s) / 2) : 0; });
  return out;
}
export const PATHS = Object.fromEntries(Object.entries(LEGS).map(([k, p]) => [k, dense(p)]));
const LEG = { 'xuat-phat': 'dau', 'di-bo': 'dau', 'ngang-doc': 'dau', 'vuong-goc': 'dau', 'nga-tu-1': 'dau', 'quanh-co': 'dau', 'duong-sat': 'cuoi', 'doi-so': 'cuoi', 'nga-tu-2': 'cuoi', 'ket-thuc': 'cuoi', 'nguy-hiem': 'cuoi' };
const RUN = { 'xuat-phat': 24, 'di-bo': 20, 'ngang-doc': 52, 'vuong-goc': 42, 'nga-tu-1': 38, 'quanh-co': 48, 'duong-sat': 30, 'doi-so': 78, 'nga-tu-2': 44, 'ket-thuc': 22, 'nguy-hiem': 64 };
const near = (path, p, from = 0) => { let best = from, d = 1e9; for (let i = from; i < path.length; i++) { const e = Math.hypot(path[i].x - p.x, path[i].y - p.y); if (e < d - 1e-9) { d = e; best = i; } } return best; };
/* đoạn đường mẫu của một bài đi tới */
export function pathOf(id) { const path = PATHS[LEG[id]], i = near(path, startPose(byId(id))); return path.slice(i, i + Math.round(RUN[id] * 10)); }

/* ---------- người lái mẫu ---------- */
function parkDriver(id, car, onSeg, cut = 0) {
  const segs = SAMPLES[id].map(s => [...s]); if (cut) segs.at(-1)[1] -= cut;
  let k = -1, left = 0, wait = .8, turn = 0;
  return function update(dt) {                                    // dừng hẳn, đánh lái, rồi mới cho xe chạy
    if (left <= 0) {
      car.v = 0;
      if (wait > 0) { wait -= dt; return true; }
      if (k + 1 >= segs.length) return false;
      k++; left = Math.abs(segs[k][1]); turn = 1; car.gear = segs[k][1] < 0 ? 'R' : 'D'; onSeg(k);
    }
    const goal = segs[k][0] * CAR.lock;
    if (turn) { const d = goal - car.steer; car.steer += clamp(d, -330 * dt, 330 * dt); if (Math.abs(d) < 1) { car.steer = goal; turn = 0; } return true; }
    const dir = Math.sign(segs[k][1]), v = Math.min(1.5, Math.abs(car.v) + 1.2 * dt, .12 + Math.sqrt(2 * .9 * left)), ds = Math.min(left, v * dt);
    car.v = v * dir; roll(car, ds * dir); left -= ds;
    if (left <= 1e-6) { left = 0; wait = segs[k][3] ? 2.5 : k === segs.length - 1 ? .1 : .9; }
    return true;
  };
}
/* những việc phải làm dọc đường, theo vị trí cản trước tính từ gốc của bài */
const DO = [
  ['xuat-phat', -.5, { stop: 'go' }], ['xuat-phat', 5.3, { sig: null }], ['di-bo', -.3, { stop: 1.2 }], ['ngang-doc', -.3, { stop: 1.5 }], ['nga-tu-1', -.3, { stop: 'lamp' }],
  ['duong-sat', -.3, { stop: 1.2 }], ['doi-so', .5, { fast: 7.4 }], ['doi-so', 22, { fast: 0 }], ['doi-so', 48, { slow: 5.4 }], ['nga-tu-2', -9, { sig: 'L' }], ['nga-tu-2', -.3, { stop: 'lamp' }], ['nga-tu-2', 16, { sig: null }], ['ket-thuc', -9, { sig: 'R' }],
];
function roadDriver(leg, from, to, car, judge) {
  const path = PATHS[leg], at = i => path[Math.min(path.length - 1, Math.max(0, i))]; let i = from, vmax = 3.2, wait = 0;
  const jobs = DO.filter(([id]) => LEG[id] === leg).map(([id, fx, act]) => { const [x, y] = W(id, [fx - CAR.front, -1.75]); return { id, i: near(path, { x, y }), act }; }).filter(j => j.i >= from - 1 && j.i <= to).sort((a, b) => a.i - b.i);
  return function update(dt) {
    car.gear = 'D'; const st = judge.st;
    if (st.danger) {                                              // gặp báo nguy hiểm: dừng, bật đèn, chờ hết báo rồi tắt đèn
      car.v = Math.max(0, car.v - 4 * dt); if (st.danger.on) car.haz = car.haz || st.danger.t > 1.2; else if (car.haz && (wait += dt) > 1) { car.haz = false; wait = 0; }
      roll(car, car.v * dt); return true;
    }
    for (let k = i; k < Math.min(path.length, i + 40); k++) if (Math.hypot(path[k].x - car.x, path[k].y - car.y) < Math.hypot(at(i).x - car.x, at(i).y - car.y)) i = k;
    if (i >= to - 2) return false;
    let v = vmax; for (let k = 0; k < 90; k += 3) { const q = at(i + k), lim = q.k > .17 ? 1.05 : q.k > .1 ? 1.7 : 9; v = Math.min(v, Math.sqrt(lim * lim + 2 * .9 * k / 10)); }
    const s = at(i).s;
    while (jobs.length && jobs[0].i <= i + (jobs[0].act.stop ? 1 : 0)) {
      const j = jobs[0], a = j.act;
      if (a.stop) {
        car.v = 0; wait += dt;
        if (a.stop === 'go') { car.belt = true; if (st.phase === 'in' && st.t > 3.3) car.sig = 'L'; if (!(st.t > 4.6)) return true; }
        else if (a.stop === 'lamp') { if (judge.lamp() !== 'green' && judge.ex && judge.ex.kind === 'cross') return true; }
        else if (wait < a.stop) return true;
        wait = 0;
      } else if ('sig' in a) car.sig = a.sig; else if (a.fast != null) vmax = a.fast || 3.2; else if (a.slow) vmax = 3.2;
      jobs.shift();
    }
    for (const j of jobs) { const d = Math.max(0, at(j.i).s - s); if (j.act.stop && !(j.act.stop === 'lamp' && judge.lamp() === 'green' && d > .5)) { v = Math.min(v, .08 + Math.sqrt(2 * .9 * d)); break; } if (j.act.slow) v = Math.min(v, Math.sqrt(j.act.slow ** 2 + 2 * 2.4 * d)); }
    // nhắm vào một điểm phía trước trên đường mẫu
    let t = i; const ahead = 1.5 + car.v * .35; while (t < path.length - 1 && at(t).s < s + ahead) t++;
    let q = at(t); if (t === path.length - 1) { const p = at(t - 5), over = ahead - (q.s - s), l = q.s - p.s; q = { x: q.x + (q.x - p.x) / l * over, y: q.y + (q.y - p.y) / l * over }; }
    const dx = q.x - car.x, dy = q.y - car.y, al = Math.atan2(dy, dx) - car.h, goal = clamp(Math.atan(2 * Math.sin(al) / Math.hypot(dx, dy) * CAR.wb) / MAX_ANGLE, -1, 1) * CAR.lock, e = goal - car.steer;
    car.steer += clamp(e, -420 * dt, 420 * dt); if (Math.abs(e) > 60) v = Math.min(v, Math.max(.25, 1.3 - Math.abs(e) / 260));
    car.v += clamp(v - car.v, -5 * dt, 2.6 * dt); roll(car, car.v * dt); return true;
  };
}
/* lái mẫu một bài (id) hoặc cả vòng thi (id = null) */
export function createDriver(id, car, judge, onSeg = () => {}) {
  const parts = []; let k = -1, go = null;
  const road = (leg, from = 0, to = PATHS[leg].length) => () => roadDriver(leg, from, to, car, judge);
  const park = (x, cut) => () => { Object.assign(car, startPose(byId(x)), { v: 0 }); return parkDriver(x, car, s => onSeg(x, s), cut); };
  if (!id) parts.push(road('dau'), park('doc', DOC_CUT), road('giua'), park('ngang'), road('cuoi'));
  else if (SAMPLES[id]) parts.push(park(id));
  else { const path = PATHS[LEG[id]], i = near(path, startPose(byId(id))); parts.push(road(LEG[id], i, Math.min(path.length, i + RUN[id] * 10))); }
  return function update(dt) { while (!go || !go(dt)) { if (++k >= parts.length) { car.v = 0; return false; } go = parts[k](); } return true; };
}

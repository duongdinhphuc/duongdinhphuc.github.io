/* Chấm điểm theo Phụ lục IV Thông tư 12/2025/TT-BCA (phần sát hạch lái xe trong hình, hạng B): thang 100, đạt từ 80, 18 phút, tối đa 24 km/h.
   Dùng chung cho thi thử (cả danh sách bài, theo thứ tự) và tập từng bài. Những chỗ văn bản không nói rõ được ghi ở phần giới thiệu của trang. */
import { CAR, WHEELS, wheelPatches, wheelBoxes, wheelCenters, bodyCorners, polyHit } from './car.js';
import { LINES, EXERCISES, TRACK, VUONG, SQ, LIMIT_KMH, TOTAL, PASS, onKerb, poseLocal, lamp } from './course.js';

const inside = (pts, r) => pts.every(([x, y]) => x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1);
const STILL = .05, KMH = 3.6;
/* khoảng cách từ thân xe tới bốn mép chuồng khi đã đỗ (theo hệ trục của bài) */
export function clearance(car, bay) {
  const c = bodyCorners(car), xs = c.map(p => p[0]), ys = c.map(p => p[1]);
  return { left: Math.min(...xs) - bay.x0, right: bay.x1 - Math.max(...xs), bottom: Math.min(...ys) - bay.y0, top: bay.y1 - Math.max(...ys) };
}

/* Mỗi kiểu bài: nhận trạng thái riêng m, vị trí xe theo trục của bài L, vị trí cản trước fx; trả về true khi xong bài */
const RULES = {
  start(m, L, fx, car, dt, api) {
    m.t = (m.t ?? -3) + dt;
    if (!m.go && (m.t >= 0 || fx > 0)) { m.go = true; m.t = Math.max(0, m.t); api.event('go'); }
    if (fx <= 0) {
      if (m.t > 20 && !m.slow) { m.slow = true; api.fault('late', 'Quá 20 giây chưa qua vạch xuất phát', 5); }
      if (m.t > 30) api.fail('Quá 30 giây chưa qua vạch xuất phát');
      return false;
    }
    if (!m.over) { m.over = true; if (!car.belt) api.fault('belt', 'Chưa thắt dây an toàn', 5); if (car.sig !== 'L') { m.nosig = true; api.fault('signal', 'Không bật xi nhan trái khi xuất phát', 5); } }
    if (fx >= 5 && !m.off) { m.off = true; api.event('lamp-off'); }
    if (fx < 8) return false;                                   // cho 3 m để kịp gạt tắt sau khi đèn xanh trên xe tắt
    if (car.sig === 'L') api.fault('signal', 'Không tắt xi nhan trái sau vạch xuất phát 5 mét', 5);
    return true;
  },
  stop(m, L, fx, car, dt, api, ex) { atLine(m, fx, car, api, 5); return fx > ex.end && m.judged; },
  hill(m, L, fx, car, dt, api, ex) {
    atLine(m, fx, car, api, 0);
    if (m.first != null && fx <= 0) {
      m.t = (m.t || 0) + dt; m.top = Math.max(m.top ?? fx, fx);
      if (m.t > 30) api.fail('Quá 30 giây chưa đi qua vạch dừng trên dốc');
      if (fx < m.top - .5) api.fail('Xe tụt dốc quá 50 cm');
    }
    return fx > ex.end && m.judged;
  },
  track(m, L, fx, car, dt, api) {
    const w = wheelCenters(L);
    for (const i of [1, 3]) if (w[i][0] >= TRACK.x && w[i][0] <= TRACK.x + TRACK.L && Math.abs(w[i][1] - TRACK.y) > TRACK.B / 2) api.fail(`Bánh ${WHEELS[i]} không đi qua vệt bánh xe`);
    return L.y > VUONG.L && L.x - CAR.rear > VUONG.X + VUONG.S;
  },
  curve(m, L) { return L.y > SQ.end[1] - 2 && L.x - CAR.rear > SQ.end[0] && Math.cos(L.h) > .7; },
  cross(m, L, fx, car, dt, api, ex) {
    const red = api.lamp() === 'red', fy = L.y + Math.sin(L.h) * CAR.front;
    if (!m.cross) {
      if (Math.abs(car.v) < STILL && red && fx > -6 && fx <= 0) m.gap = -fx;
      if (red) m.g = 0; else m.g = (m.g || 0) + dt;
      if (fx > 0) {
        m.cross = true; m.red = red;
        if (m.gap > .5) api.fault('short', 'Dừng chưa đến vạch', 5);
        if (ex.turn && car.sig !== ex.turn) api.fault('signal', 'Không bật xi nhan khi rẽ', 5);
      }
      return false;
    }
    if (m.red && !m.settled) {
      if (Math.abs(car.v) < STILL && fx < 2.5) { m.settled = true; m.g = 0; m.wait = true; api.fault('over', 'Dừng quá vạch', 5); }
      else if (fx >= 2.5) { m.settled = true; api.fault('red', 'Vượt đèn đỏ', 10); }
    }
    if (m.wait) { if (red) { if (fx >= 2.5) { m.wait = false; api.fault('red', 'Vượt đèn đỏ', 10); } return false; } m.wait = false; }
    m.g += dt;
    if (m.g > 20 && !m.slow) { m.slow = true; api.fault('late', 'Quá 20 giây chưa qua hết ngã tư', 5); }
    if (m.g > 30) api.fail('Quá 30 giây chưa qua hết ngã tư');
    const out = ex.turn === 'L' ? fy > 9 : fx > 18, wrong = ex.turn === 'L' ? fx > 19 || fy < -9 : Math.abs(fy) > 9;
    if (wrong) api.fail('Đi sai hướng ở ngã tư, không đúng trình tự bài thi');
    return out || wrong;
  },
  park(m, L, fx, car, dt, api, ex) {
    if (L.x > 0) m.deep = true;                                 // cầu sau đã vào khu thì mới xét chuyện đi ra
    if (!m.parked && inside(bodyCorners(L), ex.bay) && Math.abs(car.v) < .08) { m.parked = true; api.st.marks[api.st.i].parked = api.st.parked = { ...clearance(L, ex.bay), ex: ex.id, at: api.st.total }; api.event('parked', api.st.parked); }
    if (!m.deep || !ex.exit(L)) return false;
    if (!m.parked) api.fail('Ra khỏi khu ghép khi xe chưa vào hết chuồng');
    return true;
  },
  gear(m, L, fx, car, dt, api) {
    const v = Math.abs(car.v) * KMH;
    if (fx < 25) { if (v > LIMIT_KMH) m.hi = true; return false; }
    if (!m.mid) { m.mid = true; if (!m.hi) api.fault('speed-up', 'Chưa lên trên 24 km/h trong 25 m đầu', 5); }
    if (fx < 50) return false;
    if (v > LIMIT_KMH) api.fault('speed-down', 'Chưa giảm xuống 24 km/h trong 25 m sau', 5);
    return true;
  },
  finish(m, L, fx, car, dt, api) { if (fx <= 0) return false; if (car.sig !== 'R') api.fault('signal', 'Không bật xi nhan phải khi qua vạch kết thúc', 5); return true; },
  danger(m, L, fx, car, dt, api) {
    m.go ??= 6 + Math.random() * 22;
    if (!m.fired) { m.d = (m.d || 0) + Math.abs(car.v) * dt; if (m.d > m.go && Math.abs(car.v) > 1) { m.fired = true; api.alarm(); } return false; }
    return !api.st.danger;
  },
};
/* dừng trước vạch: cản trước cách vạch không quá 50 cm. overPts = 0 nghĩa là lỗi này bị loại (bài ngang dốc) */
function atLine(m, fx, car, api, overPts) {
  if (m.judged) return;
  if (Math.abs(car.v) < STILL && fx > -6 && fx <= 0) {
    m.first ??= fx; m.gap = -fx;
    if (!m.told && m.gap <= .5) { m.told = true; api.event('good', `Dừng đúng vạch, còn cách ${Math.round(m.gap * 100)} cm`); }
  }
  if (fx <= 0) return;
  const bad = t => { m.judged = true; overPts ? api.fault('line', t, overPts) : api.fail(t); };
  if (m.gap != null) { m.judged = true; if (m.gap > .5) api.fault('short', 'Dừng chưa đến vạch', 5); }
  else if (Math.abs(car.v) < STILL && fx < 2.5) bad('Dừng quá vạch dừng');
  else if (fx >= 2.5) bad('Không dừng ở vạch dừng');
}

/* part: chỉ tập một đoạn của bài, xe đã đứng sẵn trong bài. list: các bài theo thứ tự; rỗng là lái tự do. exam: lỗi bị loại thì dừng thi ngay */
export function createJudge(list = [], onEvent = () => {}, { exam = false, dangers = 2, lamp0 = 0, part = null } = {}) {
  const st = { list, exam, phase: list.length ? 'approach' : 'free', i: 0, t: 0, total: 0, lost: 0, faults: [], trail: [], parked: null, failed: null, moves: 0, lamp0, danger: null, marks: [] };
  const touch = [0, 0, 0, 0].map(() => ({ on: false, held: 0, off: 9 }));
  let lastRec = -1, overs = 0, lastDir = 0, kerb = false, m = {}, now = null, fast = 0, late = 0, since = 0;
  // chỗ có thể gặp tình huống nguy hiểm: ngay sau các bài này, trên đoạn đường nối
  const spots = exam ? ['ngang-doc', 'vuong-goc', 'ngang', 'doi-so'].map(k => [Math.random(), k]).sort((p, q) => p[0] - q[0]).slice(0, dangers).map(p => p[1]) : [];
  const cur = () => list[st.i];
  if (part) { st.phase = 'in'; st.marks[0] = { t0: 0, r0: 0 }; }
  const api = {
    st, event: onEvent, lamp: () => lamp(st.total + lamp0),
    fault(kind, text, points, wheel) {
      const e = cur(), f = { kind, text, points, t: st.t, at: st.total, x: now.x, y: now.y, h: now.h, wheel, ex: st.phase === 'in' ? e.id : null, i: st.i };
      st.faults.push(f); st.lost += points; onEvent('fault', f);
    },
    fail(text) { if (st.failed) return; st.failed = text; st.failAt = st.i; st.failPose = { x: now.x, y: now.y, h: now.h, at: st.total }; onEvent('fail', text); if (exam) finish(); },
    alarm() { st.danger = { t: 0, on: true }; onEvent('alarm'); },
  };
  /* bánh đã chạm bó vỉa (xe bị chặn lại) */
  function bump(car, wheel) {
    if (kerb || st.phase === 'done') return; kerb = true; now = car;
    api.fault('kerb', `Bánh ${WHEELS[wheel]} chạm bó vỉa`, 0, wheel); if (list.length) api.fail('Lái xe lên vỉa hè');
  }
  function record(car) { st.trail.push({ t: st.total, x: car.x, y: car.y, h: car.h, steer: car.steer, v: car.v, gear: car.gear, i: st.i, touch: touch.map(w => w.on) }); }
  function finish() {
    if (st.phase === 'done') return;
    if (exam && !st.failed && 100 - st.lost < PASS) { st.failed = `Còn ${Math.max(0, 100 - st.lost)} điểm, dưới mức đạt ${PASS}`; }
    st.phase = 'done'; record(now); onEvent('done', st);
  }
  function danger(car, dt) {
    const d = st.danger; if (!d) return; const still = Math.abs(car.v) < STILL;
    if (d.on) {
      d.t += dt; if (still) d.stopped = true; if (car.haz) d.haz = true;
      if (d.t > 3 && !d.stopped && !d.f1) { d.f1 = true; api.fault('danger', 'Không dừng xe trong 3 giây khi có báo nguy hiểm', 10); }
      if (d.t > 5 && !d.haz && !d.f2) { d.f2 = true; api.fault('danger', 'Không bật đèn khẩn cấp trong 5 giây', 10); }
      if (d.t >= 8) { d.on = false; onEvent('alarm-off'); }
    } else if (!car.haz && d.haz) st.danger = null;
    else if (Math.abs(car.v) > .3) { if (car.haz) api.fault('danger', 'Không tắt đèn khẩn cấp trước khi đi tiếp', 10); st.danger = null; }
  }
  const atGate = (ex, car) => { const L = poseLocal(ex.P, car), fx = L.x + Math.cos(L.h) * CAR.front, fy = L.y + Math.sin(L.h) * CAR.front; return Math.cos(L.h) > .6 && fx >= ex.gate && fx < ex.gate + 3 && fy > ex.side[0] - .3 && fy < ex.side[1] + .3; };
  function update(car, dt) {
    if (st.phase === 'done') return;
    now = car; st.total += dt; const ex = cur();
    // đè vạch: tính mỗi lần một bánh bắt đầu chạm, rồi thêm mỗi 5 giây còn đè; chỉ xét vạch của bài đang làm hoặc sắp vào
    wheelPatches(car).forEach((p, i) => {
      const w = touch[i], hit = LINES.some(l => (!ex || l.ex === ex.id) && Math.abs(l.p[0][0] - car.x) < 40 && polyHit(p, l.p));
      if (hit) {
        if (!w.on && w.off > .4) { w.held = 0; api.fault('touch', `Bánh ${WHEELS[i]} đè vạch`, 5, i); }
        w.on = true; w.off = 0; w.held += dt;
        if (w.held >= 5) { w.held -= 5; api.fault('hold', `Bánh ${WHEELS[i]} vẫn đè vạch thêm 5 giây`, 5, i); }
      } else { w.on = false; w.off += dt; }
    });
    if (kerb && !wheelBoxes(car, .16).some(onKerb) && Math.abs(car.v) > .3) kerb = false;
    const dir = Math.abs(car.v) > .05 ? Math.sign(car.v) : 0;
    if (dir && dir !== lastDir) { if (lastDir) st.moves++; lastDir = dir; }
    if (st.total - lastRec >= .1) { lastRec = st.total; record(car); if (!ex && st.trail.length > 6000) st.trail.shift(); }
    if (!ex) return;
    if (Math.abs(car.v) * KMH > LIMIT_KMH + .5 && !(st.phase === 'in' && ex.kind === 'gear')) { fast += dt; if (fast >= 3) { fast -= 3; api.fault('fast', 'Chạy quá 24 km/h, thêm 3 giây', 1); } }
    if (exam && st.total > TOTAL) { late += dt; if (late >= 3) { late -= 3; api.fault('total', 'Quá 18 phút, thêm 3 giây', 1); } }
    danger(car, dt); if (st.phase === 'done') return;
    if (st.phase === 'approach') {
      if (ex.kind === 'start' || ex.kind === 'danger' || atGate(ex, car)) { st.phase = 'in'; st.t = 0; overs = 0; m = {}; st.parked = null; st.marks[st.i] = { t0: st.total, r0: st.trail.length }; onEvent('enter', ex); }
      else {
        since += Math.abs(car.v) * dt;
        if (exam) {
          const prev = list[st.i - 1];
          if (prev && spots.includes(prev.id) && !st.danger && since > 3 && car.v > 1) { spots.splice(spots.indexOf(prev.id), 1); api.alarm(); }
          const lost = EXERCISES.find(e => e !== prev && !(e.P.x === ex.P.x && e.P.y === ex.P.y) && atGate(e, car));
          if (lost) return api.fail(`Vào nhầm bài “${lost.name}”, không đúng trình tự`);
        }
      }
    }
    if (st.phase !== 'in') return;
    st.t += dt;
    if (ex.limit) { const n = Math.floor(st.t / ex.limit); if (n > overs) { overs = n; api.fault('over', `Quá ${n * 2} phút trong bài`, 5); } }
    const L = poseLocal(ex.P, car), fx = L.x + Math.cos(L.h) * CAR.front;
    const done = RULES[ex.kind](m, L, fx, car, dt, api, ex) || !!(part && part.until && part.until(L, m.parked));
    if (st.phase === 'done') return;
    if (ex.limit && ex.kind !== 'park' && ex.kind !== 'gear' && fx > 6) m.deepIn = true;
    if (m.deepIn && !done && fx < 0 && ex.kind !== 'curve') api.fail('Lùi ra khỏi bài khi chưa đi hết hình');
    if (!done || st.phase === 'done') return;
    st.marks[st.i].t1 = st.total; st.marks[st.i].r1 = st.trail.length;
    if (st.i === list.length - 1) return finish();
    st.i++; st.phase = 'approach'; since = 0; st.t = 0; onEvent('next', cur());
  }
  return { st, update, bump, finish(car) { now = car; finish(); }, touching: () => touch.map(w => w.on), get ex() { return cur(); }, lamp: cross => lamp(st.total + lamp0, cross) };
}

/* những chỗ người lái đổi hướng vô lăng rõ rệt: nơi bắt đầu đánh lái và góc cuối cùng của lần đánh đó */
export function steerMarks(trail) {
  const out = []; let i = 0;
  while (i < trail.length - 1) {
    if (Math.abs(trail[i + 1].steer - trail[i].steer) < 4) { i++; continue; }
    const a = i, dir = Math.sign(trail[i + 1].steer - trail[i].steer); let j = i + 1, idle = 0, end = j;
    while (j < trail.length - 1 && idle < 5) { const d = (trail[j + 1].steer - trail[j].steer) * dir; j++; if (d > 2) { idle = 0; end = j; } else if (d < -4) break; else idle++; }
    if (Math.abs(trail[end].steer - trail[a].steer) > 60) out.push({ ...trail[a], to: trail[end].steer });
    i = Math.max(end, i + 1);
  }
  return out;
}

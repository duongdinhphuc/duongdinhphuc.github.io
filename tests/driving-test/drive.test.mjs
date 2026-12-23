import test from 'node:test';
import assert from 'node:assert/strict';
import { CAR, CREEP, R_MIN, newCar, roll, drive, wheelCenters, wheelBoxes, bodyCorners } from '../../driving-test/car.js';
import { DOC, NGANG, QUANH, VUONG, EXERCISES, DANGER, byId, startPose, poseWorld, onKerb, height } from '../../driving-test/course.js';
import { createJudge, steerMarks } from '../../driving-test/judge.js';
import { createDriver } from '../../driving-test/samples.js';

const near = (a, b, e = 1e-3) => assert.ok(Math.abs(a - b) < e, `${a} ≠ ${b}`), D = 1 / 60;
const run = (c, g, b, t, s = 0) => { for (let i = 0; i < t * 60; i++) drive(c, g, b, D, s); return c.v; };

test('kích thước theo QCVN 40:2024', () => {
  near(DOC.L, 5.43); near(DOC.R, 2.33); near(DOC.E, 5.316); near(NGANG.L, 6.645); near(NGANG.R, 2.1625);
  near(VUONG.L, 8.86); near(VUONG.S, 6.645); near(VUONG.B, 3.806); near(QUANH.Rn, 6.3); near(QUANH.Rtr, 2.494); near(QUANH.S, 8.794);
  near(height(67, 0), 1.5); near(height(77, 0), 1.5); near(height(92, 0), 0); near(height(59, 60), 0);
});
test('hết lái: bánh trước ngoài đi đúng bán kính 5,1 m, đi hết vòng về chỗ cũ', () => {
  const c = newCar({ steer: CAR.lock }), [, fr] = wheelCenters(c);
  near(Math.hypot(fr[0], fr[1] - R_MIN), CAR.turnR); roll(c, 2 * Math.PI * R_MIN); near(c.x, 0); near(c.y, 0);
});
test('số tự động: bò, phanh, P đứng yên; trên dốc 10 % thì N tụt, phanh giữ được, ga thì lên', () => {
  near(run(newCar({ gear: 'D' }), 0, 0, 8), CREEP, .02); near(run(newCar({ gear: 'R' }), 0, 0, 8), -CREEP, .02);
  assert.equal(run(newCar({ gear: 'D', v: 4 }), 0, 1, 2), 0); assert.equal(run(newCar(), 1, 0, 1), 0);
  assert.ok(run(newCar({ gear: 'N' }), 0, 0, 2, .1) < -1); near(run(newCar({ gear: 'D' }), 0, .5, 2, .1), 0); assert.ok(run(newCar({ gear: 'D' }), .6, 0, 2, .1) > 1);
});

const ride = (id, opt) => {
  const list = id ? [byId(id)] : EXERCISES, car = newCar({ ...startPose(list[0]), belt: !!id && id !== 'xuat-phat' }), log = [], j = createJudge(list, (t, d) => log.push([t, d]), opt), go = createDriver(id, car, j);
  let i = 0; for (; i < 60 * 1000 && j.st.phase !== 'done' && go(D); i++) { j.update(car, D); const k = wheelBoxes(car).some(onKerb); assert.ok(!k, `leo bó vỉa ở ${car.x.toFixed(1)}, ${car.y.toFixed(1)}`); }
  return { j, st: j.st, log, car };
};
for (const e of [...EXERCISES, DANGER]) test(`lái mẫu: ${e.name}`, () => {
  const { st, car } = ride(e.id);
  assert.deepEqual(st.faults.map(f => f.text), []); assert.equal(st.failed, null); assert.equal(st.phase, 'done', `dừng ở ${car.x}, ${car.y}`);
});
test('lái mẫu cả vòng thi: đủ 12 chặng, 100 điểm, có 2 tình huống nguy hiểm, trong 18 phút', () => {
  for (const lamp0 of [0, 13, 30]) {
    const { st, log } = ride(null, { exam: true, lamp0 });
    assert.deepEqual(st.faults.map(f => f.text), []); assert.equal(st.failed, null); assert.equal(st.phase, 'done'); assert.equal(st.marks.length, EXERCISES.length);
    assert.equal(log.filter(l => l[0] === 'alarm').length, 2); assert.ok(st.total < 1080, st.total);
  }
});

/* đặt xe vào một bài rồi cho chạy theo kịch bản [giây, tốc độ, thay đổi] */
function script(id, x, steps, y, opt) {
  const ex = byId(id), car = newCar({ ...poseWorld(ex.P, { x: x - CAR.front, y: y ?? ex.start.y, h: 0 }), gear: 'D' }), j = createJudge([ex], () => {}, opt);
  for (const [t, v, set] of steps) { Object.assign(car, set); car.v = v; for (let i = 0; i < Math.round(t * 60); i++) { roll(car, v * D); j.update(car, D); } }
  return { st: j.st, kinds: j.st.faults.map(f => f.kind), car };
}
test('dừng trước vạch: đúng, chưa đến, quá vạch, không dừng', () => {
  const kinds = (d, stop) => script('di-bo', -11, [[(11 + d) / 2, 2], ...(stop ? [[1, 0]] : []), [5, 2]]).st;
  assert.equal(kinds(-.3, 1).lost, 0); assert.equal(kinds(-1.5, 1).faults[0].text, 'Dừng chưa đến vạch'); assert.equal(kinds(.6, 1).faults[0].text, 'Dừng quá vạch dừng'); assert.equal(kinds(0, 0).faults[0].text, 'Không dừng ở vạch dừng'); assert.equal(kinds(0, 0).lost, 5);
});
test('ngang dốc: quá vạch, tụt hơn 50 cm, quá 30 giây đều bị loại', () => {
  const go = s => script('ngang-doc', -9, s).st.failed;
  assert.match(go([[4.35, 2], [2, 0], [20, 2]]) || 'ok', /ok/); assert.match(go([[4.8, 2], [1, 0]]), /quá vạch/); assert.match(go([[8, 2]]), /Không dừng/);
  assert.match(go([[4.35, 2], [1, 0], [1, -.7]]), /tụt/); assert.match(go([[4.35, 2], [31, 0]]), /30 giây/);
});
test('xuất phát: quên dây, quên xi nhan, chậm 20 giây; quên tắt xi nhan', () => {
  assert.deepEqual(script('xuat-phat', -.5, [[24, 0, { belt: false }], [6, 2]]).kinds, ['late', 'belt', 'signal']);
  assert.deepEqual(script('xuat-phat', -.5, [[4, 0, { sig: 'L' }], [6, 2]]).kinds, ['signal']);
  assert.match(script('xuat-phat', -.5, [[34, 0]]).st.failed, /30 giây/);
});
test('ngã tư: vượt đèn đỏ −10, quên xi nhan −5; đổi số: không đủ tốc độ, không giảm; kết thúc quên xi nhan phải', () => {
  assert.deepEqual(script('nga-tu-1', -13, [[20, 2]], undefined, { lamp0: 30 }).st.faults.map(f => f.points), [10]);
  assert.ok(script('nga-tu-2', -13, [[8, 2]], undefined, { lamp0: 0 }).kinds.includes('signal'));
  assert.deepEqual(script('doi-so', -1, [[12, 5]]).kinds, ['speed-up']); assert.deepEqual(script('doi-so', -1, [[8, 7.5]]).kinds, ['speed-down']);
  assert.deepEqual(script('ket-thuc', -12, [[8, 2]]).kinds, ['signal']);
});
test('tình huống nguy hiểm: không làm gì mất 20 điểm, quên tắt đèn mất 10', () => {
  const one = f => { const ex = DANGER, car = newCar({ ...startPose(ex), gear: 'D' }), j = createJudge([ex]); for (let i = 0; i < 60 * 90 && j.st.phase !== 'done'; i++) { f(car, j.st.danger); roll(car, car.v * D); j.update(car, D); } return j.st.lost; };
  assert.equal(one(c => { c.v = 2; }), 20); assert.equal(one((c, d) => { c.v = d && d.on ? 0 : 2; if (d) c.haz = true; }), 10); assert.equal(one((c, d) => { c.v = d ? 0 : 2; c.haz = !!d && d.on; }), 0);
});
test('vệt bánh xe lệch thì loại; đè vạch −5 mỗi bánh, thêm −5 mỗi 5 giây; ra chuồng khi chưa ghép thì loại', () => {
  assert.match(script('vuong-goc', -1, [[6, 2]], 2.2).st.failed, /vệt bánh xe/);
  const ex = byId('doc'), j = createJudge([ex]), c = newCar(poseWorld(ex.P, { x: -4, y: 1.7, h: 0 }));
  roll(c, .6); j.update(c, .1); roll(c, 1); j.update(c, .1); assert.equal(j.st.phase, 'in');
  Object.assign(c, poseWorld(ex.P, { x: 1, y: CAR.half - .05, h: 0 })); for (let i = 0; i < 55; i++) j.update(c, .1);
  assert.equal(j.st.faults.filter(f => f.kind === 'touch').length, 2); assert.equal(j.st.lost, 20);
  Object.assign(c, poseWorld(ex.P, { x: -6, y: 1.7, h: 0 })); j.update(c, .1); assert.equal(j.st.phase, 'done'); assert.ok(j.st.failed); assert.equal(bodyCorners(c).length, 4);
});
test('thi thử: vào nhầm bài thì dừng thi, dưới 80 điểm thì không đạt', () => {
  const j = createJudge(EXERCISES, () => {}, { exam: true }), c = newCar(poseWorld(EXERCISES[0].P, { x: 0, y: -1.75, h: 0 }));
  c.sig = 'L'; for (let i = 0; i < 60; i++) { roll(c, .1); if (i > 30) c.sig = null; j.update(c, .05); } assert.equal(j.st.i, 1);
  Object.assign(c, poseWorld(byId('duong-sat').P, { x: -13, y: -1.75, h: 0 })); j.update(c, .05); assert.match(j.st.failed, /không đúng trình tự/); assert.equal(j.st.phase, 'done');
  assert.ok(steerMarks(j.st.trail).length === 0);
});

test('đánh lái bằng phím: nhấp thì ít, giữ thì nhanh dần; vô lăng tự trả chỉ khi đang tiến', async () => {
  const { steerKey, selfCenter } = await import('../../driving-test/car.js'), H = 1 / 120;
  const hold = t => { let s = 0; for (let k = H; k <= t; k += H) s = steerKey(s, 1, k, H); return s; };
  assert.ok(hold(.08) > 5 && hold(.08) < 15); assert.ok(hold(2) === 540);
  const after = (gear, v) => { const c = { gear, v, steer: 200 }; for (let i = 0; i < 240; i++) c.steer = selfCenter(c, H); return c.steer; };
  assert.ok(after('D', 1.45) < 5); assert.equal(after('D', 0), 200); assert.equal(after('R', -1.45), 200);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { CARS, RANGE, customCar, newCar, roll, drive } from '../../driving-test/car.js';
import { PARTS, byId, onKerb, poseWorld } from '../../driving-test/course.js';
import { wheelBoxes } from '../../driving-test/car.js';
import { createJudge } from '../../driving-test/judge.js';
import { partPose, SAMPLES } from '../../driving-test/samples.js';
import { remember, advice } from '../../driving-test/coach.js';

const run = promisify(execFile), ride = fileURLToPath(new URL('./ride.mjs', import.meta.url)), D = 1 / 60;
const own = []; for (const a of RANGE.a) for (const b of RANGE.b) for (const turnR of RANGE.turnR) own.push({ a, b, wb: a < 4 ? 2.3 : 2.75, turnR });
test('mỗi xe, kể cả xe tự nhập ở hai đầu giới hạn: lái mẫu mọi bài không lỗi', async () => {
  const jobs = [...Object.keys(CARS).map(k => [k]), ...own.map(o => ['custom', JSON.stringify(o)])];
  const out = await Promise.all(jobs.map(async a => [a.join(' '), JSON.parse((await run('node', [ride, ...a])).stdout)]));
  assert.deepEqual(out.filter(o => o[1].length), []);
});
test('xe tự nhập: thiếu số, ngoài khoảng hoặc không khớp thì không nhận', () => {
  assert.ok(customCar({ a: 4.4, b: 1.7, wb: 2.6, turnR: 5.1 })); assert.equal(customCar(null), null);
  assert.equal(customCar({ a: 4.4, b: 1.7, wb: 2.6 }), null); assert.equal(customCar({ a: 44, b: 1.7, wb: 2.6, turnR: 5 }), null); assert.equal(customCar({ a: 3.4, b: 1.6, wb: 2.8, turnR: 5 }), null);
});
for (const id in PARTS) PARTS[id].forEach((p, i) => test(`đoạn khó ${id}: ${p.name}: chỗ xuất phát sạch, tính ngay trong bài`, () => {
  const c = newCar(partPose(id, p)), j = createJudge([byId(id)], () => {}, { part: p }); assert.ok(!wheelBoxes(c).some(onKerb));
  for (let k = 0; k < 30; k++) j.update(c, D);
  assert.equal(j.st.phase, 'in'); assert.deepEqual(j.st.faults, []); assert.equal(j.st.failed, null);
}));
test('tập riêng đoạn lùi: đỗ xong là hết đoạn; đoạn ra: chạy hết đường ra là xong', () => {
  const go = (id, i) => { const p = PARTS[id][i], c = newCar(partPose(id, p)), j = createJudge([byId(id)], () => {}, { part: p }); j.update(c, D); for (const [s, d] of SAMPLES[id].slice(p.at + 1)) { c.steer = s * 540; const n = Math.ceil(Math.abs(d) / .05); for (let k = 0; k < n && j.st.phase !== 'done'; k++) { roll(c, d / n); c.v = Math.sign(d); j.update(c, D); } c.v = 0; if (j.st.phase !== 'done') j.update(c, D); } return j.st; };
  for (const id of ['doc', 'ngang']) for (const i of [0, 1]) { const st = go(id, i); assert.equal(st.phase, 'done', id + i); assert.equal(st.lost, 0); assert.equal(st.failed, null); }
});
test('ôn lỗi: chọn đúng bài yếu và đoạn yếu, hết khi đã lái sạch hai lượt', () => {
  const doc = byId('doc'), bad = part => { const j = createJudge([doc], () => {}, part ? { part } : {}), c = newCar({ ...poseWorld(doc.P, { x: 1, y: .7, h: 0 }) }); j.st.phase = 'in'; j.st.marks[0] = { t0: 0, r0: 0 }; j.update(c, .1); return j.st; };
  let log = remember([], bad()); log = remember(log, bad()); const [w] = advice(log);
  assert.equal(w.e, 'doc'); assert.equal(w.part, 0); assert.equal(w.runs, 2); assert.match(w.text, /đè vạch/);
  const clean = { list: [doc], marks: [{ t0: 0, t1: 9 }], faults: [], failed: null, phase: 'done' };
  assert.equal(advice(remember(remember(log, clean, 1), clean, 1)).length, 1, 'sạch ở đoạn khác thì chưa tính');
  assert.equal(advice(remember(remember(log, clean, 0), clean, 0)).length, 0); assert.equal(advice([]).length, 0);
  assert.deepEqual(remember([], { ...clean, marks: [], phase: 'approach' }), []);
});
test('đường ướt phanh ăn kém hơn', () => { const v = wet => { const c = newCar({ gear: 'D', v: 6, wet }); drive(c, 0, 1, .5); return c.v; }; assert.ok(v(true) > v(false) + .5); });

/* Chạy lái mẫu mọi bài và cả vòng thi với một xe: node ride.mjs <mã xe> [số đo JSON]. In ra các lỗi, không lỗi thì in [] */
const [, , car, custom] = process.argv;
Object.defineProperty(globalThis, 'localStorage', { value: { getItem: k => k === 'driving-test.car' ? JSON.stringify(car) : k === 'driving-test.custom' ? custom || null : null } });
const { CAR_ID, newCar, wheelBoxes } = await import('../../driving-test/car.js'), { EXERCISES, DANGER, startPose, onKerb } = await import('../../driving-test/course.js');
const { createDriver } = await import('../../driving-test/samples.js'), { createJudge } = await import('../../driving-test/judge.js');
const bad = CAR_ID === car ? [] : [`không nhận xe ${car}`];
for (const e of [...EXERCISES, DANGER, null]) {
  const list = e ? [e] : EXERCISES, c = newCar({ ...startPose(list[0]), belt: !!e && e.id !== 'xuat-phat' }), j = createJudge(list, () => {}, { exam: !e }), go = createDriver(e ? e.id : null, c, j); let kerb = false;
  for (let i = 0; i < 60000 && j.st.phase !== 'done' && go(1 / 60); i++) { j.update(c, 1 / 60); kerb ||= wheelBoxes(c).some(onKerb); }
  if (kerb || j.st.lost || j.st.failed || j.st.phase !== 'done') bad.push([e ? e.id : 'cả vòng', kerb && 'leo bó vỉa', ...j.st.faults.map(f => f.text), j.st.failed].filter(Boolean).join(', '));
}
console.log(JSON.stringify(bad));

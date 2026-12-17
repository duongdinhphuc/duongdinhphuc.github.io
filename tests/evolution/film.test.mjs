import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fmtYears, timelinePos, chapterAt, yearsAt, lineTimes, subtitleAt, createClock } from '../../evolution/film.js';
import { CHAPTERS, DURATION } from '../../evolution/data.js';

test('fmtYears: kiểu số Việt', () => {
  assert.equal(fmtYears(3.2e6), '3,2 triệu năm trước');
  assert.equal(fmtYears(7e6), '7 triệu năm trước');
  assert.equal(fmtYears(300000), '300.000 năm trước');
  assert.equal(fmtYears(5234), '5.200 năm trước');
  assert.equal(fmtYears(0), 'Hôm nay');
  assert.equal(fmtYears(-1), 'Tương lai');
});

test('thanh thời gian: 7 triệu năm ở đầu, hôm nay ở cuối', () => {
  assert.equal(timelinePos(7e6), 0);
  assert.equal(timelinePos(0), 1);
  assert.ok(timelinePos(1e4) > timelinePos(1e6));
});

test('chương và số năm theo thời gian phim', () => {
  assert.equal(CHAPTERS[chapterAt(CHAPTERS, 70)].id, 'dung-thang');
  assert.ok(Math.abs(yearsAt(CHAPTERS, 60) - 3.2e6) < 1);
  const mid = yearsAt(CHAPTERS, 90);
  assert.ok(mid < 3.2e6 && mid > 2.4e6);
  assert.ok(CHAPTERS.every((c, i) => !i || c.t0 > CHAPTERS[i - 1].t0) && CHAPTERS.at(-1).t0 < DURATION);
});

test('phụ đề: câu nối tiếp, không chồng nhau, vừa trong chương', () => {
  for (const [i, c] of CHAPTERS.entries()) {
    if (!c.say) continue;
    const ls = lineTimes(c.say, c.t0 + 2);
    ls.forEach((l, k) => k && assert.ok(l.t0 >= ls[k - 1].t1));
    assert.ok(ls.at(-1).t1 < (CHAPTERS[i + 1]?.t0 ?? DURATION), c.id + ' lời dẫn dài quá chương');
  }
  const ls = lineTimes('Một hai. Ba bốn?', 0);
  assert.equal(subtitleAt(ls, 0.1), 'Một hai.');
});

test('đồng hồ: dừng ở cuối, tua trong giới hạn', () => {
  const c = createClock(10); c.play(); c.tick(0.05);
  assert.ok(c.t > 0);
  c.seek(99); assert.equal(c.t, 10);
  c.seek(9.99); c.play(); c.tick(0.1); assert.equal(c.playing, false);
});

test('mốc năm riêng theo cảnh', () => {
  const ch = [{ t0: 0, y: 1000, years: [[10, 100], [20, 100]] }, { t0: 30, y: 10 }];
  assert.ok(Math.abs(yearsAt(ch, 10) - 100) < 1e-6);
  assert.ok(yearsAt(ch, 5) < 1000 && yearsAt(ch, 5) > 100);
  assert.equal(yearsAt(ch, 25), 100);                             // sau mốc cuối: giữ nguyên
});

test('giọng đọc: đủ câu, đúng chương, không chồng nhau', async () => {
  const { CHAPTERS } = await import('../../evolution/data.js');
  const { CLIPS } = await import('../../evolution/voice.js');
  const { voiceSchedule } = await import('../../evolution/film.js');
  const v = voiceSchedule(CHAPTERS, CLIPS);
  const said = CHAPTERS.filter(c => c.say).reduce((n, c) => n + c.say.split(/(?<=[.?!…])\s+/).length, 0);
  assert.equal(v.length, said);                                                   // mọi câu đều có tiếng
  v.forEach((q, i) => {
    const c = CHAPTERS.find((c, k) => q.t0 >= c.t0 && q.t1 <= (CHAPTERS[k + 1]?.t0 ?? 1e9));
    assert.ok(c, `câu "${q.s}" tràn sang chương sau`);
    if (i) assert.ok(q.t0 >= v[i - 1].t1, `câu "${q.s}" đè câu trước`);
  });
});

test('mốc năm riêng vẫn chạy khi chương sau là tương lai', () => {
  const ch = [{ t0: 0, y: 257, years: [[10, 19]] }, { t0: 20, y: -1 }];
  assert.ok(Math.abs(yearsAt(ch, 10) - 19) < 1e-6);
  assert.equal(yearsAt(ch, 25), -1);
});

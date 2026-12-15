import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STOPS, LEVELS, BODIES, SCALE_NOTE, OUTRO } from '../../universe/data.js';
import { LY_KM } from '../../universe/fmt.js';

const IDS = ['trai-dat', 'mat-trang', 'mat-troi', 'sao-thuy', 'sao-kim', 'sao-hoa', 'sao-moc', 'sao-tho', 'sao-thien-vuong',
  'sao-hai-vuong', 'sao-diem-vuong', 'voyager-1', 'proxima-centauri', 'ngan-ha', 'andromeda', 'ria-vu-tru'];

test('16 điểm đúng thứ tự', () => assert.deepEqual(STOPS.map(s => s.id), IDS));

test('mỗi điểm thuộc một tầng có thật, có thiên thể có thật', () => STOPS.forEach(s => {
  assert.ok(LEVELS.some(l => l.id === s.level), s.id);
  assert.ok(BODIES[s.body], s.id);
}));

test('thứ tự tầng không đi lùi', () => {
  const i = STOPS.map(s => LEVELS.findIndex(l => l.id === s.level));
  i.reduce((a, b) => (assert.ok(b >= a), b));
});

test('khoảng cách các mốc xa', () => {
  const d = Object.fromEntries(STOPS.map(s => [s.id, s.distKm]));
  assert.equal(d['mat-trang'], 384400);
  assert.ok(Math.abs(d['proxima-centauri'] / LY_KM - 4.2465) < 0.01);
  assert.ok(Math.abs(d['andromeda'] / LY_KM - 2.5e6) < 1e5);
  assert.ok(Math.abs(d['ria-vu-tru'] / LY_KM - 46.5e9) < 1e8);
  assert.ok(d['voyager-1'] > d['sao-diem-vuong'] && d['proxima-centauri'] > d['voyager-1']);
});

test('thẻ ngắn: 2–3 câu, tối đa 3 con số', () => STOPS.forEach(s => {
  const n = s.text.split(/[.!?…](\s|$)/).filter(x => x && x.trim()).length;
  assert.ok(n >= 2 && n <= 3, s.id + ': ' + n + ' câu');
  assert.ok(s.facts.length <= 3, s.id);
}));

test('mọi điểm có body chọn được', () => STOPS.forEach(s => assert.equal(BODIES[s.body].pick, true, s.id)));

test('không có chữ Hán', () =>
  assert.ok(!/[㐀-鿿豈-﫿]/.test(JSON.stringify({ STOPS, BODIES, LEVELS, SCALE_NOTE, OUTRO }))));

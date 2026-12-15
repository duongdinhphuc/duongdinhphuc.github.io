import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTour } from '../../universe/tour.js';
import { createDwell } from '../../universe/dwell.js';
import { createGovernor } from '../../universe/quality.js';

test('tour: go, next tới cuối thì finish một lần', () => {
  const seen = []; let fin = 0;
  const t = createTour([{ id: 'a' }, { id: 'b' }], { stop: i => seen.push(i), finish: () => fin++ });
  assert.equal(t.index, -1);
  t.next(); t.next(); t.next(); t.next();
  assert.deepEqual(seen, [0, 1]); assert.equal(fin, 1);
});

test('tour: bấm next liên tục chỉ còn đích cuối', () => {
  const t = createTour(Array.from({ length: 5 }, (_, i) => ({ id: i })), { stop() {}, finish() {} });
  t.go(0); t.next(); t.next(); t.next();
  assert.equal(t.index, 3);
});

test('tour: go giới hạn chỉ số', () => {
  const t = createTour([{ id: 1 }, { id: 2 }], { stop() {}, finish() {} });
  t.go(9); assert.equal(t.index, 1);
  t.go(-3); assert.equal(t.index, 0);
});

test('tour: prev ở điểm đầu thì đứng yên', () => {
  const seen = [];
  const t = createTour([{ id: 1 }, { id: 2 }], { stop: i => seen.push(i), finish() {} });
  t.go(0); t.prev();
  assert.equal(t.index, 0); assert.deepEqual(seen, [0]);
});

test('dwell: không đếm lúc ẩn', () => {
  let ms = 0; const hit = [];
  const d = createDwell([60, 180], s => hit.push(s), () => ms);
  d.setVisible(true); ms = 50e3; d.tick();
  d.setVisible(false); ms = 500e3; d.tick();
  assert.deepEqual(hit, []);
  d.setVisible(true); ms = 511e3; d.tick();
  assert.deepEqual(hit, [60]);
});

test('governor: chậm kéo dài thì giảm, chạm đáy báo một lần, nhanh thì tăng lại', () => {
  let low = 0;
  const g = createGovernor({ min: 0.6, max: 2, onLow: () => low++ });
  let r = 2;
  for (let i = 0; i < 2000; i++) r = g.feed(40);
  assert.equal(r, 0.6); assert.equal(low, 1);
  for (let i = 0; i < 2000; i++) r = g.feed(10);
  assert.equal(r, 2);
  for (let i = 0; i < 2000; i++) r = g.feed(40);
  assert.equal(low, 1);
});

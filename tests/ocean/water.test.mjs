import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pressureAtm, lightPct, colorLeft, tempC, fmtDepth, fmtPressure, fmtLight, COLORS } from '../../ocean/water.js';

test('áp suất: 1 atm trên mặt, thêm ~1 atm mỗi 10 m', () => {
  assert.equal(pressureAtm(0), 1);
  assert.ok(Math.abs(pressureAtm(10.06) - 2) < 1e-9);
  assert.equal(pressureAtm(-3), 1);
});

test('ánh sáng còn 1% ở 200 m', () => {
  assert.equal(lightPct(0), 100);
  assert.ok(Math.abs(lightPct(200) - 1) < 1e-9);
});

test('đỏ tắt trước, lam đi sâu nhất', () => {
  const at = k => colorLeft(k, 15);
  for (let i = 1; i < COLORS.length; i++) assert.ok(at(COLORS[i].k) > at(COLORS[i - 1].k));
});

test('nhiệt độ nội suy giữa các mốc', () => {
  assert.equal(tempC(0), 28);
  assert.equal(tempC(150), 19);
  assert.equal(tempC(99999), 2.4);
});

test('định dạng tiếng Việt', () => {
  assert.equal(fmtDepth(0), 'Mặt biển');
  assert.equal(fmtDepth(10900), '10.900 m');
  assert.equal(fmtPressure(5), '1,5 atm');
  assert.equal(fmtLight(2000), 'gần như 0%');
});

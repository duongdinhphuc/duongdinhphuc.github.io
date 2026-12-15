import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fmtNum, fmtDistance, fmtLight, fmtClock, LY_KM, AU_KM } from '../../universe/fmt.js';

test('fmtNum', () => {
  assert.equal(fmtNum(384400), '384.400');
  assert.equal(fmtNum(4.2465, 2), '4,25');
  assert.equal(fmtNum(2.5, 1), '2,5');
  assert.equal(fmtNum(3.0, 1), '3');
});

test('fmtDistance theo bậc', () => {
  assert.equal(fmtDistance(0), 'Ngay tại đây');
  assert.equal(fmtDistance(384400), '384.400 km');
  assert.equal(fmtDistance(AU_KM), '149,6 triệu km');
  assert.equal(fmtDistance(165 * AU_KM), '24,7 tỷ km');
  assert.equal(fmtDistance(4.2465 * LY_KM), '4,25 năm ánh sáng');
  assert.equal(fmtDistance(150000 * LY_KM), '150 nghìn năm ánh sáng');
  assert.equal(fmtDistance(2.5e6 * LY_KM), '2,5 triệu năm ánh sáng');
  assert.equal(fmtDistance(46.5e9 * LY_KM), '46,5 tỷ năm ánh sáng');
});

test('fmtLight', () => {
  assert.equal(fmtLight(384400), '1,3 giây');
  assert.equal(fmtLight(AU_KM), '8 phút 19 giây');
  assert.equal(fmtLight(165 * AU_KM), '22,9 giờ');
  assert.equal(fmtLight(4.2465 * LY_KM), '4,25 năm');
  assert.equal(fmtLight(2.5e6 * LY_KM), '2,5 triệu năm');
});

test('fmtClock', () => {
  assert.equal(fmtClock(1.28), '1,3 giây');
  assert.equal(fmtClock(42.7), '42 giây');
  assert.equal(fmtClock(499), '8 phút 19 giây');
  assert.equal(fmtClock(19260), '5 giờ 21 phút');
});

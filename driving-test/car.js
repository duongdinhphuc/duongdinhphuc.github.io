/* Xe và cách xe chạy. Mặt sân là mặt phẳng (x, y) tính bằng mét, h là hướng đầu xe (radian, ngược chiều kim đồng hồ).
   Gốc của xe là giữa cầu sau: ở tốc độ thấp bánh không trượt nên cầu sau luôn đi đúng theo hướng xe. */
const PI = Math.PI, clamp = (x, a, b) => Math.min(b, Math.max(a, x));

export const CAR = {
  a: 4.43, b: 1.73,                    // dài, rộng toàn bộ (cỡ một chiếc sedan hạng B thông thường)
  wb: 2.55,                            // chiều dài cơ sở
  rear: .98, front: 3.45,              // từ cầu sau tới cản sau, tới cản trước
  half: .77,                           // nửa khoảng cách hai bánh trên một cầu
  tireW: .185, tireL: .2,              // vệt lốp chạm đất
  turnR: 5.1,                          // bán kính quay vòng nhỏ nhất, đo ở bánh trước phía ngoài
  lock: 540,                           // đánh hết lái: 1 vòng rưỡi mỗi bên
};
const rearOuter = Math.sqrt(CAR.turnR ** 2 - CAR.wb ** 2);
export const R_MIN = rearOuter - CAR.half;                 // bán kính nhỏ nhất của giữa cầu sau
export const MAX_ANGLE = Math.atan(CAR.wb / R_MIN);        // góc bánh trước khi hết lái
export const wheelAngle = steer => steer / CAR.lock * MAX_ANGLE;

export const CREEP = 1.45;                                 // xe số tự động nhả phanh thì tự bò, khoảng 5 km/h
export function newCar(p = {}) { return { x: 0, y: 0, h: 0, v: 0, steer: 0, gear: 'P', sig: null, haz: false, belt: true, ...p }; }

/* đi thêm quãng ds (âm là lùi) với góc vô lăng hiện tại */
export function roll(c, ds) {
  const k = Math.tan(wheelAngle(c.steer)) / CAR.wb, h2 = c.h + k * ds;
  if (Math.abs(k) < 1e-6) { c.x += Math.cos(c.h) * ds; c.y += Math.sin(c.h) * ds; }
  else { c.x += (Math.sin(h2) - Math.sin(c.h)) / k; c.y -= (Math.cos(h2) - Math.cos(c.h)) / k; }
  c.h = h2;
}
/* tốc độ mới sau dt giây; gas và brake từ 0 tới 1 */
/* grade là độ dốc theo hướng đầu xe: 0,1 là đang chĩa lên dốc 10 % */
export function drive(c, gas, brake, dt, grade = 0) {
  if (c.gear === 'P') { c.v = 0; return; }
  const dir = c.gear === 'R' ? -1 : 1, on = c.gear !== 'N';
  let v = c.v * dir;
  if (on && brake < .05 && v < CREEP) v = Math.min(CREEP, v + (.35 + 1.1 * (1 - v / CREEP)) * (grade * dir > .03 ? .66 : 1) * dt);
  if (on) v += gas * (c.gear === 'R' ? 1.8 : 2.6) * dt;
  if (v > CREEP && gas < .05) v = Math.max(CREEP, v - (.5 + v * .06) * dt);
  if (!on) v -= Math.sign(v) * Math.min(Math.abs(v), .15 * dt);
  if (grade) v -= 9.81 * grade * dir * dt;                 // trọng lực kéo xuống dốc; lực bò của số D chỉ đủ giữ xe gần như đứng yên
  v -= Math.sign(v) * Math.min(Math.abs(v), brake * 6.5 * dt);
  c.v = clamp(v, -4, c.gear === 'R' ? 4 : 16.7) * dir;
}

/* đánh lái bằng phím: nhấp thì nhích ít, giữ lâu mới quay nhanh; đang trả về thẳng thì quay nhanh ngay */
export function steerKey(steer, dir, held, dt) {
  const back = steer * dir < 0, rate = back ? 380 : 110 + 310 * Math.min(1, held / .6);
  return clamp(steer + dir * rate * dt, -CAR.lock, CAR.lock);
}
/* xe đang chạy tới mà không ai giữ vô lăng thì vô lăng tự trả dần về thẳng, càng nhanh càng mau; số lùi thì giữ nguyên */
export function selfCenter(c, dt) {
  if (c.gear !== 'D' || c.v < .4) return c.steer;
  const d = Math.min(320, 40 + 55 * c.v) * dt; return c.steer - clamp(c.steer, -d, d);
}
/* chân ga, chân phanh: nhấp nhẹ thì ăn ít, giữ thì tăng dần */
export const softGas = g => g ** 1.5, softBrake = b => b ** 1.4;

const local = (c, fx, fy) => { const C = Math.cos(c.h), S = Math.sin(c.h); return [c.x + C * fx - S * fy, c.y + S * fx + C * fy]; };
/* bốn bánh: trước trái, trước phải, sau trái, sau phải */
export const WHEELS = ['trước bên trái', 'trước bên phải', 'sau bên trái', 'sau bên phải'];
export function wheelCenters(c) { return [[CAR.wb, CAR.half], [CAR.wb, -CAR.half], [0, CAR.half], [0, -CAR.half]].map(([x, y]) => local(c, x, y)); }
export function wheelPatches(c, grow = 0) {
  const L = CAR.tireL / 2 + grow, W = CAR.tireW / 2 + grow, d = wheelAngle(c.steer);
  return wheelCenters(c).map(([x, y], i) => {
    const a = c.h + (i < 2 ? d : 0), C = Math.cos(a), S = Math.sin(a);
    return [[L, W], [L, -W], [-L, -W], [-L, W]].map(([p, q]) => [x + C * p - S * q, y + S * p + C * q]);
  });
}
/* ô vuông quanh tâm bánh, không phụ thuộc góc lái: dùng để biết bánh chạm bó vỉa */
export function wheelBoxes(c, r = .1) { return wheelCenters(c).map(([x, y]) => [[x - r, y - r], [x + r, y - r], [x + r, y + r], [x - r, y + r]]); }
export function bodyCorners(c) {
  const w = CAR.b / 2; return [[CAR.front, w], [CAR.front, -w], [-CAR.rear, -w], [-CAR.rear, w]].map(([x, y]) => local(c, x, y));
}
/* hai đa giác lồi có chạm nhau không */
export function polyHit(A, B) {
  for (const P of [A, B]) for (let i = 0; i < P.length; i++) {
    const [x1, y1] = P[i], [x2, y2] = P[(i + 1) % P.length], nx = y2 - y1, ny = x1 - x2;
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (const [x, y] of A) { const d = x * nx + y * ny; a0 = Math.min(a0, d); a1 = Math.max(a1, d); }
    for (const [x, y] of B) { const d = x * nx + y * ny; b0 = Math.min(b0, d); b1 = Math.max(b1, d); }
    if (a1 < b0 || b1 < a0) return false;
  }
  return true;
}
/* góc vô lăng thành lời: "hết lái trái", "nửa vòng phải" */
export function steerText(deg) {
  const t = Math.abs(deg) / 360, side = deg > 0 ? 'trái' : 'phải';
  if (Math.abs(deg) < 12) return 'thẳng lái';
  if (Math.abs(deg) > CAR.lock - 8) return 'hết lái ' + side;
  return t.toFixed(1).replace('.', ',') + ' vòng ' + side;
}
export { PI, clamp };

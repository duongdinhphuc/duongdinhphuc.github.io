/* Số liệu nước biển theo độ sâu (hàm thuần, không phụ thuộc trình duyệt, có kiểm thử trong tests/ocean).
   - Áp suất: cứ khoảng 10 m nước biển thêm 1 atm (10,06 m với nước biển 1025 kg/m³), cộng 1 atm không khí.
   - Ánh sáng: giảm theo hàm mũ; nước biển khơi trong, còn khoảng 1% ánh nắng ở 200 m (ranh giới vùng ánh sáng).
   - Màu: nước hút ánh đỏ mạnh nhất, rồi cam, vàng; xanh lam đi sâu nhất.
     Hệ số hút của nước tinh khiết theo bước sóng (1/m), làm tròn: Pope & Fry 1997, Smith & Baker 1981.
   - Nhiệt độ: hồ sơ điển hình biển nhiệt đới (lớp xáo trộn ấm, tầng nhiệt nêm, nước sâu 1–4 °C). */

export const M_PER_ATM = 10.06;
export const K_LIGHT = Math.log(100) / 200;          // 1% ở 200 m

/* đỏ 650 nm, cam 600 nm, vàng 580 nm, lục 530 nm, lam 470 nm */
export const COLORS = [
  { id: 'do', name: 'Đỏ', css: '#e5322d', k: 0.35 },
  { id: 'cam', name: 'Cam', css: '#f28c28', k: 0.22 },
  { id: 'vang', name: 'Vàng', css: '#f3d23a', k: 0.09 },
  { id: 'luc', name: 'Lục', css: '#3cbf5a', k: 0.05 },
  { id: 'lam', name: 'Lam', css: '#2f7bf0', k: 0.015 },
];

/* [độ sâu m, °C] — mặt biển nhiệt đới, đáy rãnh sâu khoảng 1–2,5 °C */
const TEMP = [[0, 28], [50, 27], [100, 23], [200, 15], [500, 8], [1000, 4.5], [2000, 3], [4000, 1.8], [11000, 2.4]];

export function pressureAtm(depth) {
  return 1 + Math.max(0, depth) / M_PER_ATM;
}

/* phần trăm ánh nắng ở mặt biển còn tới độ sâu này */
export function lightPct(depth) {
  return 100 * Math.exp(-K_LIGHT * Math.max(0, depth));
}

/* tỉ lệ còn lại của một màu sau quãng nước dài `path` mét */
export function colorLeft(k, path) {
  return Math.exp(-k * Math.max(0, path));
}

export function tempC(depth) {
  const d = Math.max(0, depth);
  for (let i = 1; i < TEMP.length; i++) {
    const [d1, t1] = TEMP[i];
    if (d <= d1) { const [d0, t0] = TEMP[i - 1]; return t0 + (t1 - t0) * (d - d0) / (d1 - d0); }
  }
  return TEMP[TEMP.length - 1][1];
}

const vi = (x, dec = 0) => x.toLocaleString('vi-VN', { minimumFractionDigits: dec, maximumFractionDigits: dec });

export function fmtDepth(depth) {
  return depth <= 0.05 ? 'Mặt biển' : vi(Math.round(depth)) + ' m';
}
export function fmtPressure(depth) {
  const p = pressureAtm(depth);
  return vi(p, p < 10 ? 1 : 0) + ' atm';
}
export function fmtLight(depth) {
  const p = lightPct(depth);
  return p >= 10 ? vi(Math.round(p)) + '%' : p >= 0.1 ? vi(p, 1) + '%' : 'gần như 0%';
}
export function fmtTemp(depth) {
  return vi(tempC(depth), 0) + ' °C';
}

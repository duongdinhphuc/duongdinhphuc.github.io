/* Định dạng khoảng cách và thời gian ánh sáng kiểu Việt Nam: "." ngăn hàng nghìn, "," phần thập phân. */
export const C_KMS = 299792.458;          // tốc độ ánh sáng, km/giây
export const LY_KM = 9.4607e12;           // một năm ánh sáng, km
export const AU_KM = 1.495978707e8;       // khoảng cách Trái Đất – Mặt Trời, km

/* số kiểu Việt, bỏ số 0 thừa sau dấu phẩy */
export function fmtNum(x, digits = 0) {
  const [i, d] = Number(x).toFixed(digits).split('.');
  const int = i.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const dec = (d || '').replace(/0+$/, '');
  return dec ? int + ',' + dec : int;
}

const big = (n, unit, two) => {
  if (n < 1e3) return fmtNum(n, two ? 2 : 1) + ' ' + unit;
  if (n < 1e6) return fmtNum(n / 1e3, 1) + ' nghìn ' + unit;
  if (n < 1e9) return fmtNum(n / 1e6, 1) + ' triệu ' + unit;
  return fmtNum(n / 1e9, 1) + ' tỷ ' + unit;
};

export function fmtDistance(km) {
  if (km < 1) return 'Ngay tại đây';
  if (km < 1e6) return fmtNum(km) + ' km';
  if (km < 1e9) return fmtNum(km / 1e6, 1) + ' triệu km';
  if (km < 0.05 * LY_KM) return fmtNum(km / 1e9, 1) + ' tỷ km';
  return big(km / LY_KM, 'năm ánh sáng', true);
}

/* ánh sáng đi hết quãng đường km mất bao lâu */
export function fmtLight(km) {
  const s = km / C_KMS;
  if (s < 60) return fmtNum(s, 1) + ' giây';
  if (s < 3600) { const m = Math.floor(s / 60), r = Math.round(s - m * 60); return m + ' phút ' + r + ' giây'; }
  if (s < 2 * 86400) return fmtNum(s / 3600, 1) + ' giờ';
  const y = km / LY_KM;
  if (y < 1) return fmtNum(s / 86400) + ' ngày';
  return big(y, 'năm', true);
}

/* thời lượng: "12 giây", "8 phút 19 giây", "5 giờ 20 phút" (đồng hồ chuyến bay tốc độ ánh sáng) */
export function fmtClock(sec) {
  if (sec < 10) return fmtNum(Math.max(0, sec), 1) + ' giây';
  const s = Math.floor(sec);
  if (s < 60) return s + ' giây';
  if (s < 3600) return Math.floor(s / 60) + ' phút ' + (s % 60) + ' giây';
  return Math.floor(s / 3600) + ' giờ ' + Math.floor(s % 3600 / 60) + ' phút';
}

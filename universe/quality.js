/* Tự chỉnh độ phân giải theo tốc độ khung hình: chậm kéo dài thì giảm, nhanh thì tăng lại.
   Lần đầu chạm mức thấp nhất thì gọi onLow (để đếm "máy yếu"). */
export function createGovernor({ min = 0.6, max = Math.min(globalThis.devicePixelRatio || 1, 2), onLow } = {}) {
  let ratio = max, sum = 0, n = 0, warned = false;
  const round = x => Math.round(x * 100) / 100;
  return {
    feed(frameMs) {
      sum += Math.min(frameMs, 200); n++;
      if (n < 30) return ratio;   // xét mỗi nửa giây để phản ứng nhanh khi máy bắt đầu giật
      const avg = sum / n; sum = 0; n = 0;
      if (avg > 28 && ratio > min) {
        ratio = round(Math.max(min, ratio - 0.15));
        if (ratio === min && !warned) { warned = true; onLow && onLow(); }
      } else if (avg < 18 && ratio < max) ratio = round(Math.min(max, ratio + 0.1));
      return ratio;
    },
  };
}

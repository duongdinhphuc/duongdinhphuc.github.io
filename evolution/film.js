/* Phần logic thuần của phim (không đụng tới Three.js hay DOM), để kiểm thử bằng node.
   Mọi thứ trong phim đều tính từ một con số duy nhất: thời gian phim t (giây). Nhờ vậy
   tua đi đâu cũng đúng, và lúc xuất video chỉ cần cho t tăng đều 1/60 giây mỗi khung. */

export const PAST = 7e6;                       // mốc xa nhất trên thanh thời gian (năm trước)

/* "3,2 triệu năm trước", "300.000 năm trước", "250 năm trước", "Hôm nay", "Tương lai" */
export function fmtYears(y) {
  if (y < 0) return 'Tương lai';
  if (y < 1) return 'Hôm nay';
  if (y >= 1e6) {
    const m = Math.round(y / 1e5) / 10;
    return String(m).replace('.', ',') + ' triệu năm trước';
  }
  const r = y >= 1e4 ? Math.round(y / 1e3) * 1e3 : y >= 1e3 ? Math.round(y / 100) * 100 : Math.round(y);
  return r.toLocaleString('de-DE') + ' năm trước';                 // dấu chấm phân nghìn kiểu Việt
}

/* vị trí trên thanh thời gian thang logarit: 0 = 7 triệu năm trước, 1 = hôm nay */
export function timelinePos(y) {
  if (y < 0) return 1;
  return 1 - Math.log10(y + 1) / Math.log10(PAST + 1);
}

/* chương đang chiếu ở thời điểm t */
export function chapterAt(chapters, t) {
  let i = 0;
  for (let k = 0; k < chapters.length; k++) if (t >= chapters[k].t0) i = k;
  return i;
}

/* số năm trước ở thời điểm t: trong mỗi chương, chạy dần (theo thang log) tới mốc của chương sau */
export function yearsAt(chapters, t) {
  const i = chapterAt(chapters, t), c = chapters[i], n = chapters[i + 1];
  if (c.y < 0) return c.y;
  if (c.years) {                                                  // mốc năm riêng theo cảnh: [[giây trong chương, năm], …]
    const τ = t - c.t0, keys = [[0, c.y], ...c.years];
    let j = 0; while (j < keys.length - 1 && τ >= keys[j + 1][0]) j++;
    if (j === keys.length - 1) return keys[j][1];
    const [t0, y0] = keys[j], [t1, y1] = keys[j + 1], k = clamp01((τ - t0) / (t1 - t0));
    return Math.pow(10, Math.log10(y0 + 1) + (Math.log10(y1 + 1) - Math.log10(y0 + 1)) * k) - 1;
  }
  if (!n || n.y < 0) return c.y;
  const k = clamp01((t - c.t0) / (n.t0 - c.t0));
  const a = Math.log10(c.y + 1), b = Math.log10(Math.max(n.y, 0) + 1);
  return Math.pow(10, a + (b - a) * k * k) - 1;                   // chậm đầu chương, nhanh dần về cuối
}

/* chia lời dẫn thành từng câu phụ đề, ước giờ theo số tiếng (đọc chậm kiểu phim tài liệu).
   Khi có file giọng đọc thật, giờ từng câu sẽ lấy theo file đó thay cho ước lượng này. */
export function lineTimes(text, start, rate = 2.8, gap = 0.5) {
  const out = []; let t = start;
  for (const s of sentences(text)) {
    const d = s.split(/\s+/).length / rate + 0.4;
    out.push({ s, t0: t, t1: t + d }); t += d + gap;
  }
  return out;
}

export function subtitleAt(lines, t) {
  for (const l of lines) if (t >= l.t0 && t < l.t1) return l.s;
  return '';
}

/* đồng hồ phim: chạy, dừng, tua; tick(dt) đẩy thời gian (dt thật khi xem, 1/60 khi xuất video) */
export function createClock(duration) {
  let t = 0, playing = false;
  return {
    get t() { return t; },
    get playing() { return playing; },
    get ended() { return t >= duration; },
    play() { if (t >= duration) t = 0; playing = true; },
    pause() { playing = false; },
    seek(x) { t = Math.max(0, Math.min(duration, x)); },
    tick(dt) {
      if (!playing) return t;
      t = Math.min(duration, t + Math.min(dt, 0.1));            // tab ẩn lâu quay lại thì không nhảy cóc
      if (t >= duration) playing = false;
      return t;
    },
  };
}

export const clamp01 = x => Math.max(0, Math.min(1, x));
export const smooth = x => { x = clamp01(x); return x * x * (3 - 2 * x); };
export const lerp = (a, b, k) => a + (b - a) * k;

/* số ngẫu nhiên có hạt giống: cảnh dựng ra giống hệt nhau mỗi lần, cần cho việc tua và xuất video */
export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

const sentences = text => text.split(/(?<=[.?!…])\s+/).map(x => x.trim()).filter(Boolean);

/* Lịch giọng đọc: mỗi câu là một đoạn [a, b] trong file của nó, phát ở [t0, t1] theo giờ phim.
   Câu đầu bắt đầu ở voice.at; câu sau nối tiếp sau một nhịp nghỉ, hoặc chờ tới mốc place. */
export function voiceSchedule(chapters, clips, pause = 0.45) {
  const out = [];
  for (const c of chapters) {
    if (!c.say || !c.voice) continue;
    const ss = sentences(c.say), cues = (c.voice.files || [c.id]).flatMap(f => (clips[f] || []).map(([a, b]) => ({ file: f, a, b })));
    if (cues.length !== ss.length) continue;                      // file chưa khớp lời: chương ấy dùng phụ đề ước lượng
    let end = -Infinity;
    cues.forEach((q, i) => {
      const want = c.voice.place?.[i] != null ? c.t0 + c.voice.place[i] : i ? -Infinity : c.t0 + c.voice.at;
      const t0 = Math.max(want, end + pause); end = t0 + q.b - q.a;
      out.push({ ...q, s: ss[i], t0, t1: end });
    });
  }
  return out;
}

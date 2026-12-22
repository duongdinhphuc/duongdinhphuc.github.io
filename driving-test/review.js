/* Xem lại một lượt: hình nhìn từ trên xuống, vệt bốn bánh, chỗ đè vạch, chỗ bắt đầu đánh lái và khung xe theo thời gian. */
import { wheelCenters, bodyCorners, steerText } from './car.js';
import { LINES, ROADS, EXERCISES, TRACK, toLocal, toWorld } from './course.js';
import { steerMarks } from './judge.js';
import { SAMPLES, samplePath, pathOf } from './samples.js';

const cm = m => Math.round(m * 100);
export const clock = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

/* view là một bài (vẽ theo trục của bài đó) hoặc null (cả sân); from..to là khoảng của vệt cần vẽ */
export function drawReview(cv, view, st, at, sample, from = 0, to = st.trail.length) {
  const dpr = Math.min(devicePixelRatio || 1, 2), W = cv.clientWidth, H = cv.clientHeight, g = cv.getContext('2d');
  cv.width = W * dpr; cv.height = H * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const z = view ? view.view : { x0: -24, x1: 146, y0: -8, y1: 108 }, L = view ? p => toLocal(view.P, p) : p => p;
  const k = Math.min(W / (z.x1 - z.x0), H / (z.y1 - z.y0)), X = x => (x - (z.x0 + z.x1) / 2) * k + W / 2, Y = y => H / 2 - (y - (z.y0 + z.y1) / 2) * k, xy = p => { const q = L(p); return [X(q[0]), Y(q[1])]; };
  const poly = (p, c) => { g.beginPath(); p.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](...xy(q))); g.closePath(); g.fillStyle = c; g.fill(); };
  g.fillStyle = '#7ea35a'; g.fillRect(0, 0, W, H);
  for (const r of ROADS) poly(r, '#5c6066');
  for (const l of LINES) poly(l.p, '#ffffff');
  if (view && 'no' in view) for (const e of EXERCISES) if (['start', 'stop', 'hill', 'cross', 'finish'].includes(e.kind)) poly([[0, -3.5], [.35, -3.5], [.35, 0], [0, 0]].map(p => toWorld(e.P, p)), '#fff');
  if (view && view.kind === 'track') { const { x, y, L: l, B } = TRACK; for (const s of [-1, 1]) poly([[x, y + s * B / 2 - .04], [x + l, y + s * B / 2 - .04], [x + l, y + s * B / 2 + .04], [x, y + s * B / 2 + .04]].map(p => toWorld(view.P, p)), '#fff'); }
  const path = (pts, c, w, dash = []) => { g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...xy(p))); g.strokeStyle = c; g.lineWidth = w; g.setLineDash(dash); g.stroke(); g.setLineDash([]); };
  if (sample && view) {
    if (SAMPLES[view.id]) { const p = samplePath(view.id).map(wheelCenters); for (const i of [2, 3]) path(p.map(w => w[i]), 'rgba(255,255,255,.75)', 1.5, [5, 5]); }
    else path(pathOf(view.id).map(q => [q.x, q.y]), 'rgba(255,255,255,.75)', 1.5, [5, 5]);
  }
  const tr = st.trail.slice(from, to);
  if (view) { const wh = tr.map(wheelCenters); for (let i = 0; i < 4; i++) path(wh.map(w => w[i]), i < 2 ? '#5cc8ff' : '#ffb04d', 1.6); tr.forEach((p, n) => p.touch.forEach((t, i) => { if (t) { g.fillStyle = '#ff2f2f'; g.beginPath(); g.arc(...xy(wh[n][i]), 3.5, 0, 7); g.fill(); } })); }
  else path(tr.map(p => [p.x, p.y]), '#ffd84d', 2.5);
  const dot = (p, t, c, ink, r) => { g.fillStyle = c; g.beginPath(); g.arc(p[0], p[1], r, 0, 7); g.fill(); g.fillStyle = ink; g.font = '800 11px Nunito, sans-serif'; g.textAlign = 'center'; g.fillText(t, p[0], p[1] + 4); }, put = [], nudge = p => { while (put.some(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < 17)) p[0] += 18; put.push(p); return p; };
  if (view) steerMarks(tr).forEach((m, i) => dot(nudge(xy([m.x, m.y])), i + 1, '#ffe14a', '#222', 9));
  else st.faults.forEach(f => dot(nudge(xy([f.x, f.y])), f.points || '!', '#d8301f', '#fff', 10));
  const p = st.trail[Math.min(st.trail.length - 1, at)]; if (!p) return;
  const c = bodyCorners(p); poly(c, 'rgba(255,255,255,.28)'); path([...c, c[0]], '#fff', 2); path([c[0], c[1]], '#5cff8a', 3.5);
  if (view) wheelCenters(p).forEach((q, i) => { g.fillStyle = p.touch[i] ? '#ff2f2f' : '#111'; g.beginPath(); g.arc(...xy(q), 3, 0, 7); g.fill(); });
}
/* các dòng chữ của phần xem lại */
export function summary(ex, st, from = 0, to = st.trail.length) {
  const out = { marks: (ex ? steerMarks(st.trail.slice(from, to)) : []).map(m => `${clock(m.t)} · ${m.gear === 'R' ? 'số R' : 'số ' + m.gear} · từ ${steerText(m.steer)} sang ${steerText(m.to)}`), faults: st.faults.map(f => ({ t: clock(f.at), text: f.text, points: f.points })), park: '' };
  const p = ex && (st.marks.find(m => m && m.parked && m.parked.ex === ex.id) || {}).parked;
  if (p) {
    // chuồng dọc: xe quay đầu ra ngoài; chuồng ngang: xe quay đầu về bên phải hình
    out.park = ex.id === 'doc' ? `Khi đỗ, thân xe cách vạch trái ${cm(p.left)} cm, vạch phải ${cm(p.right)} cm, đuôi cách vạch sau ${cm(p.bottom)} cm.` : `Khi đỗ, sườn phải cách vạch trong ${cm(p.bottom)} cm, sườn trái cách mép làn ${cm(p.top)} cm, đuôi cách vạch sau ${cm(p.left)} cm, đầu cách vạch trước ${cm(p.right)} cm.`;
  }
  return out;
}

/* Ôn lỗi hay mắc: rút gọn mỗi lượt lái thành vài dòng để lưu trong máy, rồi chọn bài và đoạn nên tập tiếp. */
import { PARTS, byId, poseLocal } from './course.js';

const KEEP = 80, LOOK = 5;           // giữ 80 dòng gần nhất; xét 5 lượt gần nhất của mỗi bài
/* mỗi bài đã vào trong lượt này thành một dòng: e bài, p đoạn (nếu tập riêng đoạn), out bị loại, lost điểm mất, f các lỗi [câu, đoạn] */
export function entries(st, part) {
  const out = [], partOf = (e, q, m) => { const L = poseLocal(e.P, q), i = (PARTS[e.id] || []).findIndex(p => p.has(L, !!(m.parked && m.parked.at <= q.at))); return i < 0 ? null : i; };
  st.list.forEach((e, i) => {
    const m = st.marks[i]; if (!m) return;
    const own = st.faults.filter(f => f.i === i && f.kind !== 'danger' && f.kind !== 'total'), row = { e: e.id, out: false, lost: own.reduce((s, f) => s + f.points, 0), f: own.filter(f => f.kind !== 'hold').map(f => [f.text, partOf(e, f, m)]) };
    if (part != null) row.p = part;
    if (st.failed && st.failAt === i) { row.out = true; if (!own.some(f => f.kind === 'kerb')) row.f.push([st.failed, partOf(e, st.failPose, m)]); }
    if (m.t1 != null || st.phase === 'done' || row.f.length) out.push(row);
  });
  const d = st.faults.filter(f => f.kind === 'danger'); if (d.length && !out.some(r => r.e === 'nguy-hiem' && r.f.length)) { const r = out.find(q => q.e === 'nguy-hiem') || out[out.push({ e: 'nguy-hiem', out: false }) - 1]; r.lost = d.reduce((s, f) => s + f.points, 0); r.f = d.map(f => [f.text, null]); }
  return out;
}
export const remember = (log, st, part) => [...log, ...entries(st, part)].slice(-KEEP);

const most = a => { const n = new Map(); a.forEach(x => n.set(x, (n.get(x) || 0) + 1)); return [...n].sort((p, q) => q[1] - p[1])[0] || [null, 0]; };
/* các bài yếu nhất, nặng nhất đứng trước. Bài đã lái sạch hai lượt liền thì coi như đã sửa được */
export function advice(log, top = 3) {
  const by = new Map(); for (const r of log) if (byId(r.e)) by.set(r.e, [...(by.get(r.e) || []), r]);
  const out = [];
  for (const [e, all] of by) {
    const runs = all.slice(-LOOK), faults = runs.flatMap(r => r.f); if (!faults.length) continue;
    const [part, hits] = most(faults.map(f => f[1]).filter(p => p != null)), weak = hits * 2 > faults.length ? part : null;
    if (runs.length > 1 && runs.slice(-2).every(r => !r.f.length && (r.p == null || r.p === weak))) continue;
    const [text, times] = most(faults.map(f => f[0]));
    out.push({ e, part: weak, runs: runs.length, outs: runs.filter(r => r.out).length, text, times, weight: runs.reduce((s, r) => s + (r.out ? 30 : Math.min(25, r.lost)), 0) / runs.length });
  }
  return out.sort((a, b) => b.weight - a.weight).slice(0, top);
}

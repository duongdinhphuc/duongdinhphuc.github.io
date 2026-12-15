/* Thu gọn mẫu san hô quét 3D (GLB của Smithsonian, CC0) thành file nhị phân nhỏ cho trang /ocean/.
   Chạy: node ocean/tools/pack-coral.mjs <vào.glb> <ra.bin> <số tam giác mong muốn> [xoayX] [xoayZ] [cắt đế]
   - cắt đế: bỏ phần dưới cùng theo tỉ lệ chiều cao (mẫu bảo tàng có đế trưng bày), vd. 0.23
   - gộp đỉnh theo lưới ô vuông (vertex clustering) tới khoảng số tam giác mong muốn,
   - bỏ ảnh texture (mẫu bảo tàng là xương san hô trắng, trang tự tô màu san hô sống),
   - đưa đáy về y = 0, cỡ ngang lớn nhất = 1,
   - tính độ hõm mỗi đỉnh (0 = khe sâu, 255 = mặt lồi) để làm tối khe.
   Định dạng ra (little-endian): 'CRL1', u32 số đỉnh, u32 số tam giác, f32×3 cỡ hộp bao,
   rồi vị trí u16×3, pháp tuyến i8×3, độ hõm u8, chỉ số u16×3 (hoặc u32 nếu >65535 đỉnh). */
import { readFileSync, writeFileSync } from 'node:fs';

const [, , inp, out, target = '14000', rx = '0', rz = '0', cut = '0'] = process.argv;
const b = readFileSync(inp);
const jl = b.readUInt32LE(12), J = JSON.parse(b.subarray(20, 20 + jl));
const bin = b.subarray(20 + jl + 8);
const prim = J.meshes[0].primitives[0];
const acc = i => {
  const a = J.accessors[i], v = J.bufferViews[a.bufferView], off = (v.byteOffset || 0) + (a.byteOffset || 0);
  const n = a.count * { SCALAR: 1, VEC2: 2, VEC3: 3 }[a.type];
  const buf = bin.buffer.slice(bin.byteOffset + off, bin.byteOffset + off + n * 4);
  return a.componentType === 5126 ? new Float32Array(buf) : a.componentType === 5125 ? new Uint32Array(buf) : null;
};
let P = acc(prim.attributes.POSITION);
const I = acc(prim.indices);

/* xoay cho đúng chiều đứng */
const rot = (ax, deg) => {
  const c = Math.cos(deg * Math.PI / 180), s = Math.sin(deg * Math.PI / 180);
  for (let i = 0; i < P.length; i += 3) {
    const x = P[i], y = P[i + 1], z = P[i + 2];
    if (ax === 'x') { P[i + 1] = y * c - z * s; P[i + 2] = y * s + z * c; } else { P[i] = x * c - y * s; P[i + 1] = x * s + y * c; }
  }
};
if (+rx) rot('x', +rx); if (+rz) rot('z', +rz);

/* lưới gộp đỉnh: thử dần cỡ ô tới khi số tam giác ~ mong muốn */
const nv = P.length / 3;
let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
for (let i = 0; i < nv; i++) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], P[i * 3 + k]); mx[k] = Math.max(mx[k], P[i * 3 + k]); }
const diag = Math.hypot(mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]);
function cluster(cell) {
  const key = new Map(), remap = new Int32Array(nv), sum = [];
  for (let i = 0; i < nv; i++) {
    const k = Math.floor((P[i * 3] - mn[0]) / cell) + ',' + Math.floor((P[i * 3 + 1] - mn[1]) / cell) + ',' + Math.floor((P[i * 3 + 2] - mn[2]) / cell);
    let id = key.get(k);
    if (id === undefined) { id = sum.length / 4; key.set(k, id); sum.push(0, 0, 0, 0); }
    remap[i] = id; sum[id * 4] += P[i * 3]; sum[id * 4 + 1] += P[i * 3 + 1]; sum[id * 4 + 2] += P[i * 3 + 2]; sum[id * 4 + 3]++;
  }
  const tris = [], seen = new Set();
  for (let t = 0; t < I.length; t += 3) {
    const a = remap[I[t]], c = remap[I[t + 1]], d = remap[I[t + 2]];
    if (a === c || c === d || a === d) continue;
    const s = [a, c, d].sort((x, y) => x - y).join(',');
    if (seen.has(s)) continue; seen.add(s); tris.push(a, c, d);
  }
  const V = new Float32Array(sum.length / 4 * 3);
  for (let i = 0; i < V.length / 3; i++) for (let k = 0; k < 3; k++) V[i * 3 + k] = sum[i * 4 + k] / sum[i * 4 + 3];
  return { V, T: tris };
}
let lo = diag / 2000, hi = diag / 20, best;
for (let it = 0; it < 18; it++) {
  const mid = Math.sqrt(lo * hi), r = cluster(mid);
  best = r;
  if (Math.abs(r.T.length / 3 - target) < target * .06) break;
  if (r.T.length / 3 > target) lo = mid; else hi = mid;
}
let { V, T } = best;

/* cắt đế trưng bày */
if (+cut) {
  let y0 = 1e9, y1 = -1e9;
  for (let i = 1; i < V.length; i += 3) { y0 = Math.min(y0, V[i]); y1 = Math.max(y1, V[i]); }
  const yc = y0 + (+cut) * (y1 - y0), keep = [];
  for (let t = 0; t < T.length; t += 3) if (Math.min(V[T[t] * 3 + 1], V[T[t + 1] * 3 + 1], V[T[t + 2] * 3 + 1]) >= yc) keep.push(T[t], T[t + 1], T[t + 2]);
  T = keep;
}

/* bỏ đỉnh không dùng */
{
  const used = new Int32Array(V.length / 3).fill(-1); let n = 0;
  for (const i of T) if (used[i] < 0) used[i] = n++;
  const V2 = new Float32Array(n * 3);
  for (let i = 0; i < used.length; i++) if (used[i] >= 0) V2.set(V.subarray(i * 3, i * 3 + 3), used[i] * 3);
  T = T.map(i => used[i]); V = V2;
}
const n = V.length / 3, nt = T.length / 3;

/* chuẩn hoá: đáy y = 0, tâm ngang ở 0, cỡ ngang lớn nhất = 1 */
mn = [1e9, 1e9, 1e9]; mx = [-1e9, -1e9, -1e9];
for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], V[i * 3 + k]); mx[k] = Math.max(mx[k], V[i * 3 + k]); }
const sc = 1 / Math.max(mx[0] - mn[0], mx[2] - mn[2]);
for (let i = 0; i < n; i++) {
  V[i * 3] = (V[i * 3] - (mn[0] + mx[0]) / 2) * sc; V[i * 3 + 1] = (V[i * 3 + 1] - mn[1]) * sc; V[i * 3 + 2] = (V[i * 3 + 2] - (mn[2] + mx[2]) / 2) * sc;
}
const size = [(mx[0] - mn[0]) * sc, (mx[1] - mn[1]) * sc, (mx[2] - mn[2]) * sc];

/* pháp tuyến mượt + độ hõm (đỉnh nằm sâu hơn trung bình láng giềng theo hướng pháp tuyến thì là khe) */
const N = new Float32Array(n * 3), C = new Float32Array(n * 3), deg = new Float32Array(n);
for (let t = 0; t < nt; t++) {
  const [a, c, d] = [T[t * 3], T[t * 3 + 1], T[t * 3 + 2]];
  const ux = V[c * 3] - V[a * 3], uy = V[c * 3 + 1] - V[a * 3 + 1], uz = V[c * 3 + 2] - V[a * 3 + 2];
  const vx = V[d * 3] - V[a * 3], vy = V[d * 3 + 1] - V[a * 3 + 1], vz = V[d * 3 + 2] - V[a * 3 + 2];
  const fx = uy * vz - uz * vy, fy = uz * vx - ux * vz, fz = ux * vy - uy * vx;
  for (const p of [a, c, d]) {
    N[p * 3] += fx; N[p * 3 + 1] += fy; N[p * 3 + 2] += fz;
    for (const q of [a, c, d]) if (q !== p) { C[p * 3] += V[q * 3]; C[p * 3 + 1] += V[q * 3 + 1]; C[p * 3 + 2] += V[q * 3 + 2]; deg[p]++; }
  }
}
const cav = new Float32Array(n); let cmax = 1e-9;
for (let i = 0; i < n; i++) {
  const l = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1; N[i * 3] /= l; N[i * 3 + 1] /= l; N[i * 3 + 2] /= l;
  const dx = V[i * 3] - C[i * 3] / deg[i], dy = V[i * 3 + 1] - C[i * 3 + 1] / deg[i], dz = V[i * 3 + 2] - C[i * 3 + 2] / deg[i];
  cav[i] = dx * N[i * 3] + dy * N[i * 3 + 1] + dz * N[i * 3 + 2]; cmax = Math.max(cmax, Math.abs(cav[i]));
}
/* làm mượt độ hõm 2 lượt cho đỡ lấm tấm */
for (let pass = 0; pass < 2; pass++) {
  const s = new Float32Array(n), c = new Float32Array(n);
  for (let t = 0; t < T.length; t += 3) for (let a = 0; a < 3; a++) for (let d = 0; d < 3; d++) { s[T[t + a]] += cav[T[t + d]]; c[T[t + a]]++; }
  for (let i = 0; i < n; i++) cav[i] = s[i] / c[i];
}
const sorted = Float32Array.from(cav).sort(), p05 = sorted[Math.floor(n * .05)], p95 = sorted[Math.floor(n * .95)];

const big = n > 65535, hdr = 4 + 4 + 4 + 12;
const outB = Buffer.alloc(hdr + n * 6 + n * 3 + n + nt * 3 * (big ? 4 : 2) + 4);
let o = 0;
outB.write('CRL1', 0); o = 4; outB.writeUInt32LE(n, o); o += 4; outB.writeUInt32LE(nt, o); o += 4;
for (const s of size) { outB.writeFloatLE(s, o); o += 4; }
for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { outB.writeUInt16LE(Math.round(Math.min(1, Math.max(0, (V[i * 3 + k] / size[k]) + (k === 1 ? 0 : .5))) * 65535), o); o += 2; }
for (let i = 0; i < n * 3; i++) { outB.writeInt8(Math.round(N[i] * 127), o); o += 1; }
for (let i = 0; i < n; i++) { outB.writeUInt8(Math.round(Math.min(1, Math.max(0, (cav[i] - p05) / (p95 - p05))) * 255), o); o += 1; }
o = Math.ceil(o / 4) * 4;
for (const i of T) { if (big) { outB.writeUInt32LE(i, o); o += 4; } else { outB.writeUInt16LE(i, o); o += 2; } }
writeFileSync(out, outB.subarray(0, o));
console.log(out, n, 'đỉnh', nt, 'tam giác', (o / 1024).toFixed(0) + ' KB', 'cỡ', size.map(x => x.toFixed(2)).join('×'));

/* Nặn khối mềm: ghép nhiều đoạn tròn thành một khối liền da (như nặn đất sét), dùng cho bàn tay và áo người lái.
   parts: [ax,ay,az, bx,by,bz, bán kính ở a, bán kính ở b] · k: độ hoà vào nhau ở chỗ tiếp giáp · flat: ép dẹt theo ba trục */
import * as THREE from 'three';

export function clay(parts, { k = .01, step = .005, bump = null } = {}) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const p of parts) for (let i = 0; i < 3; i++) { const r = Math.max(p[6], p[7]) + step * 2 + k * .6; lo[i] = Math.min(lo[i], p[i] - r, p[i + 3] - r); hi[i] = Math.max(hi[i], p[i] + r, p[i + 3] + r); }
  const n = lo.map((l, i) => Math.ceil((hi[i] - l) / step) + 1), [nx, ny, nz] = n;
  const field = (x, y, z) => {
    let d = 1e9;
    for (const [ax, ay, az, bx, by, bz, ra, rb] of parts) {
      const ux = bx - ax, uy = by - ay, uz = bz - az, vx = x - ax, vy = y - ay, vz = z - az;
      const t = Math.min(1, Math.max(0, (vx * ux + vy * uy + vz * uz) / (ux * ux + uy * uy + uz * uz || 1)));
      const e = Math.hypot(vx - ux * t, vy - uy * t, vz - uz * t) - (ra + (rb - ra) * t), h = Math.max(k - Math.abs(d - e), 0) / k;
      d = Math.min(d, e) - h * h * k * .25;
    }
    return bump ? d + bump(x, y, z) : d;
  };
  const F = new Float32Array(nx * ny * nz), id = (x, y, z) => x + nx * (y + ny * z);
  for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) F[id(x, y, z)] = field(lo[0] + x * step, lo[1] + y * step, lo[2] + z * step);
  // mỗi ô có mặt da đi qua cho một đỉnh, đặt ở trung bình các điểm cắt; mỗi cạnh bị cắt nối bốn đỉnh quanh nó
  const V = new Int32Array(F.length).fill(-1), pos = [], idx = [];
  for (let z = 0; z < nz - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) {
    let c = 0, sx = 0, sy = 0, sz = 0; const v = [];
    for (let i = 0; i < 8; i++) v.push(F[id(x + (i & 1), y + (i >> 1 & 1), z + (i >> 2))]);
    for (let i = 0; i < 8; i++) for (const b of [1, 2, 4]) if (!(i & b) && (v[i] < 0) !== (v[i | b] < 0)) {
      const t = v[i] / (v[i] - v[i | b]); c++; sx += (i & 1) + (b === 1 ? t : 0); sy += (i >> 1 & 1) + (b === 2 ? t : 0); sz += (i >> 2) + (b === 4 ? t : 0);
    }
    if (c) { V[id(x, y, z)] = pos.length / 3; pos.push(lo[0] + (x + sx / c) * step, lo[1] + (y + sy / c) * step, lo[2] + (z + sz / c) * step); }
  }
  for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) {
    const a = F[id(x, y, z)] < 0;
    for (const [q, A, B, C, D] of [[id(x + 1, y, z), id(x, y - 1, z - 1), id(x, y, z - 1), id(x, y, z), id(x, y - 1, z)], [id(x, y + 1, z), id(x - 1, y, z - 1), id(x - 1, y, z), id(x, y, z), id(x, y, z - 1)], [id(x, y, z + 1), id(x - 1, y - 1, z), id(x, y - 1, z), id(x, y, z), id(x - 1, y, z)]]) {
      if ((F[q] < 0) === a) continue;
      const w = [V[A], V[B], V[C], V[D]]; if (a) idx.push(w[0], w[1], w[2], w[0], w[2], w[3]); else idx.push(w[0], w[2], w[1], w[0], w[3], w[2]);
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

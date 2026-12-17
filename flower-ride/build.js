/* Gom nhiều khối nhỏ (hộp, trụ, nón…) thành một lưới lớn có màu theo đỉnh: cả cánh đồng chỉ còn vài trăm lần vẽ.
   Lưới được chia theo ô 160 m để phần ngoài tầm nhìn không phải vẽ. */
import * as THREE from 'three';

const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _c = new THREE.Color(), _nm = new THREE.Matrix3();
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();

export const GEO = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 8),
  cyl5: new THREE.CylinderGeometry(1, 1, 1, 5),
  cone: new THREE.ConeGeometry(1, 1, 8),
  cone4: new THREE.ConeGeometry(1, 1, 4),
  ico: new THREE.IcosahedronGeometry(1, 0),
  ico1: new THREE.IcosahedronGeometry(1, 1),
  sphere: new THREE.SphereGeometry(1, 10, 7),
  disc: new THREE.CircleGeometry(1, 10).rotateX(-Math.PI / 2),
};
/* mái dốc hai bên: gáy chạy theo trục x, mái xuôi về hai phía ±z; khung 1×1×1, chân mái ở y = 0 */
GEO.roof = (() => {
  const g = new THREE.BufferGeometry(), p = [
    -.5, 0, .5, .5, 0, .5, .5, 1, 0, -.5, 0, .5, .5, 1, 0, -.5, 1, 0,          // mái trước
    .5, 0, -.5, -.5, 0, -.5, -.5, 1, 0, .5, 0, -.5, -.5, 1, 0, .5, 1, 0,        // mái sau
    -.5, 0, -.5, -.5, 0, .5, -.5, 1, 0, .5, 0, .5, .5, 0, -.5, .5, 1, 0,        // hai đầu hồi
  ];
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g;
})();

/* ma trận từ vị trí, cỡ, góc quay */
export function mat(x, y, z, sx = 1, sy = 1, sz = 1, ry = 0, rx = 0, rz = 0) {
  return new THREE.Matrix4().compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), _s.set(sx, sy, sz));
}
export class Builder {
  constructor() { this.p = []; this.n = []; this.c = []; this.uv = null; }
  /* thêm một hình mẫu đã biến đổi bởi ma trận m, tô màu color */
  add(geo, m, color) {
    const pos = geo.attributes.position, nor = geo.attributes.normal, idx = geo.index;
    _nm.getNormalMatrix(m); _c.set(color);
    const n = idx ? idx.count : pos.count;
    for (let k = 0; k < n; k++) {
      const i = idx ? idx.getX(k) : k;
      _v.fromBufferAttribute(pos, i).applyMatrix4(m); this.p.push(_v.x, _v.y, _v.z);
      _n.fromBufferAttribute(nor, i).applyMatrix3(_nm).normalize(); this.n.push(_n.x, _n.y, _n.z);
      this.c.push(_c.r, _c.g, _c.b);
    }
  }
  /* tứ giác a b c d (theo chiều ngược kim đồng hồ khi nhìn từ phía mặt), uv tùy chọn */
  quad(a, b, c, d, color, uvs) {
    _c.set(color);
    // vật liệu của mặt phẳng là hai mặt nên chỉ cần pháp tuyến hướng lên cho mặt nằm ngang
    // xếp đỉnh ngược chiều kim đồng hồ khi nhìn từ trên xuống để mặt phải luôn hướng lên
    const nn = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a)).normalize();
    const flip = nn.y < 0, order = flip ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3], vs = [a, b, c, d];
    if (flip) nn.negate();
    for (const k of order) { const v = vs[k]; this.p.push(v.x, v.y, v.z); this.n.push(nn.x, nn.y, nn.z); this.c.push(_c.r, _c.g, _c.b); }
    if (uvs) { this.uv = this.uv || []; for (const k of order) this.uv.push(uvs[k * 2], uvs[k * 2 + 1]); }
  }
  get empty() { return !this.p.length; }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    if (this.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.computeBoundingSphere(); return g;
  }
}

/* nhiều Builder chia theo ô vuông; mỗi loại vật liệu một bộ */
export class Chunks {
  constructor(size = 160) { this.size = size; this.map = new Map(); }
  at(x, z, kind = 'solid') {
    const k = kind + ':' + Math.floor(x / this.size) + ':' + Math.floor(z / this.size);
    let b = this.map.get(k); if (!b) { b = new Builder(); b.kind = kind; this.map.set(k, b); }
    return b;
  }
  meshes(mats, shadow) {
    const out = [];
    for (const b of this.map.values()) {
      if (b.empty) continue;
      const m = new THREE.Mesh(b.geometry(), mats[b.kind]);
      m.matrixAutoUpdate = false;
      m.castShadow = shadow && (b.kind === 'solid' || b.kind === 'leaf' || b.kind === 'win');
      m.receiveShadow = shadow;
      out.push(m);
    }
    return out;
  }
}

/* đổi sắc độ một màu một chút để không cái nào giống hệt cái nào */
export function vary(hex, r, amt = .06) {
  return '#' + new THREE.Color(hex).offsetHSL((r() - .5) * amt * .4, (r() - .5) * amt, (r() - .5) * amt).getHexString();
}

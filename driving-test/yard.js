/* Dựng sân thi: mặt đường, bó vỉa, vạch kẻ, con dốc, biển báo, đèn tín hiệu, đường ray, cây cối. */
import * as THREE from 'three';
import { ROADS, SOUTH, LINE_POLYS, KERB_H, DOCLEN, NGANG, TRACK, VUONG, kerbs, onRoad, height, byId, toWorld } from './course.js';

const PI = Math.PI;
export function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
const geo = (pos, idx, extra = {}) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); for (const k in extra) g.setAttribute(k, new THREE.Float32BufferAttribute(...extra[k])); return g; };
/* lưới phẳng từ các đa giác lồi trên mặt sân, nằm sát mặt đường kể cả trên dốc */
export function flat(polys, y) {
  const pos = [], idx = [];
  for (const p of polys) { const b = pos.length / 3; p.forEach(([x, z]) => pos.push(x, y + height(x, z), -z)); const ccw = p.reduce((s, [x1, y1], i) => { const [x2, y2] = p[(i + 1) % p.length]; return s + x1 * y2 - x2 * y1; }, 0) > 0; for (let i = 1; i < p.length - 1; i++) ccw ? idx.push(b, b + i, b + i + 1) : idx.push(b, b + i + 1, b + i); }
  return geo(pos, idx, { normal: [pos.map((_, i) => i % 3 === 1 ? 1 : 0), 3] });
}
export const ribbon = (pts, w) => pts.slice(1).map((b, i) => { const a = pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l * w / 2, ny = (b[0] - a[0]) / l * w / 2; return [[a[0] - nx, a[1] - ny], [b[0] - nx, b[1] - ny], [b[0] + nx, b[1] + ny], [a[0] + nx, a[1] + ny]]; });
const bar = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const FONT = 'Nunito, sans-serif';

function roads(scene, tex) {
  const pos = [], idx = [], add = (pts, tris) => { const b = pos.length / 3; pts.forEach(([x, y]) => pos.push(x, height(x, y), -y)); tris.forEach(t => idx.push(...t.map(i => i + b))); };
  for (const p of ROADS) {
    if (p === ROADS[0]) { const { foot, up, top } = DOCLEN, xs = [SOUTH[0][0], foot, foot + up, foot + up + top, foot + 2 * up + top, SOUTH[1][0]]; xs.slice(1).forEach((x, i) => add(bar(xs[i], SOUTH[0][1], x, SOUTH[2][1]), [[0, 1, 2], [0, 2, 3]])); continue; }
    const v = p.map(q => new THREE.Vector2(...q)); add(p, THREE.ShapeUtils.triangulateShape(v, []));
  }
  const g = geo(pos, idx, { uv: [pos.flatMap((_, i) => i % 3 ? [] : [pos[i] / 4, pos[i + 2] / 4]), 2] }); g.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: .95 }), o = new THREE.Mesh(g, m); o.receiveShadow = true; scene.add(o); return m;
}
function kerbMesh(scene) {
  const pos = [], idx = [], col = [], red = [.55, .1, .07], white = [.8, .79, .74], grey = [.5, .5, .47]; let run = 0, last = null;
  for (const [A, B, nx, ny] of kerbs()) {
    if (last && Math.hypot(A[0] - last[0], A[1] - last[1]) > .01) run = 0; last = B; run += Math.hypot(B[0] - A[0], B[1] - A[1]);
    const c = Math.floor(run / .6) % 2 ? red : white, W = .25, hA = height(...A), hB = height(...B), at = (P, h, o, y) => [P[0] + nx * o, h + y, -(P[1] + ny * o)];
    const quad = (p, q, r, s, k) => { const b = pos.length / 3; pos.push(...p, ...q, ...r, ...s); col.push(...k, ...k, ...k, ...k); idx.push(b, b + 1, b + 2, b, b + 2, b + 3); };
    const down = P => [P[0] + nx * W, -.04, -(P[1] + ny * W)];
    quad(at(B, hB, 0, 0), at(A, hA, 0, 0), at(A, hA, 0, KERB_H), at(B, hB, 0, KERB_H), c); quad(at(B, hB, 0, KERB_H), at(A, hA, 0, KERB_H), at(A, hA, W, KERB_H), at(B, hB, W, KERB_H), c); quad(at(B, hB, W, KERB_H), at(A, hA, W, KERB_H), down(A), down(B), grey);
  }
  const g = geo(pos, idx, { color: [col, 3] }); g.computeVertexNormals(); const o = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, side: THREE.DoubleSide })); o.receiveShadow = true; scene.add(o);
}
/* vạch sơn trên đường, không tính là vạch giới hạn */
function paint() {
  const q = [], W = (e, polys) => polys.forEach(p => q.push(p.map(v => toWorld(byId(e).P, v)))), dash = (x0, y0, x1, y1) => { const l = Math.hypot(x1 - x0, y1 - y0), u = (x1 - x0) / l, v = (y1 - y0) / l; for (let s = 0; s + 1.5 < l; s += 4.5) q.push(...ribbon([[x0 + u * s, y0 + v * s], [x0 + u * (s + 1.5), y0 + v * (s + 1.5)]], .12)); };
  const zebra = (e, x) => W(e, [-3, -2.1, -1.2, -.3, .6, 1.5, 2.4].map(y => bar(x, y, x + 3, y + .5)));
  for (const e of ['xuat-phat', 'ket-thuc', 'di-bo', 'ngang-doc', 'duong-sat', 'nga-tu-1']) W(e, [bar(0, -3.5, .4, e === 'nga-tu-1' ? 0 : e === 'di-bo' || e === 'ngang-doc' ? 3.5 : 0)]);
  zebra('di-bo', 2); zebra('nga-tu-1', 1.5); zebra('nga-tu-1', 13.5);
  for (const y of [51.5, 65.5]) for (const x of [-3, -2.1, -1.2, -.3, .6, 1.5, 2.4]) q.push(bar(60 + x, y, 60 + x + .5, y + 3));
  q.push(bar(56.5, 69, 60, 69.4), bar(60, 50.6, 63.5, 51), bar(50.6, 56.5, 51, 60));
  dash(-5, 0, 11, 0); dash(14, 0, 34, 0); dash(42, 0, 116, 0); dash(122, 5, 122, 11); dash(113, 33.5, 113, 53); dash(76, 60, 107, 60); dash(119, 60, 134, 60); dash(140, 66, 140, 94); dash(66, 100, 134, 100); dash(6, 100, 18, 100); dash(28, 100, 54, 100); dash(0, 90, 0, 95); dash(0, 53, 0, 57); dash(60, 74, 60, 94); dash(60, 48, 60, 30); dash(6, 44.85, 28, 44.85);
  // vạch tim đường ở khu ghép ngang và hai vạch của vệt bánh xe
  const n = byId('ngang'); for (let x = 0; x < 30; x += 4) W('ngang', [bar(x, NGANG.road / 2 - .05, x + 2, NGANG.road / 2 + .05)]);
  const { x, y, L, B } = TRACK; W('vuong-goc', [bar(x, y - B / 2 - .08, x + L, y - B / 2), bar(x, y + B / 2, x + L, y + B / 2 + .08), bar(VUONG.X + VUONG.S - .3, VUONG.L, VUONG.X + VUONG.S, VUONG.L + VUONG.B)]);
  const head = (x, y, h) => { const c = Math.cos(h), s = Math.sin(h), T = ([p, r]) => [x + c * p - s * r, y + s * p + c * r]; q.push(bar(-1.4, -.08, .2, .08).map(T), [[.2, -.32], [1.2, 0], [.2, .32]].map(T)); };
  for (const [x, y, h] of [[24, -1.75, 0], [100, -1.75, 0], [113.6, -1.75, 0], [113, 40, PI / 2], [80, 61.75, PI], [22, 46.6, PI], [4.5, 46.6, PI], [1.75, 92, PI / 2], [34, 98.25, 0], [124, 98.25, 0], [138.25, 82, -PI / 2], [128, 61.75, PI], [58.25, 44, -PI / 2]]) head(x, y, h);
  return q;
}
/* mặt biển báo */
const tri = (g, W) => { g.beginPath(); g.moveTo(W / 2, 14); g.lineTo(W - 10, W - 40); g.lineTo(10, W - 40); g.closePath(); g.fillStyle = '#ffd21f'; g.fill(); g.lineWidth = 22; g.lineJoin = 'round'; g.strokeStyle = '#d0201a'; g.stroke(); g.fillStyle = '#111'; g.textAlign = 'center'; };
const FACE = {
  stop(g, W) { g.beginPath(); for (let i = 0; i < 8; i++) { const a = PI / 8 + i * PI / 4; g.lineTo(W / 2 + Math.cos(a) * W * .49, W / 2 + Math.sin(a) * W * .49); } g.closePath(); g.fillStyle = '#c8201c'; g.fill(); g.lineWidth = 8; g.strokeStyle = '#fff'; g.stroke(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = `800 82px ${FONT}`; g.fillText('STOP', W / 2, W / 2 + 28); },
  walk(g, W) { tri(g, W); g.lineWidth = 11; g.strokeStyle = '#111'; g.lineCap = 'round'; g.beginPath(); g.arc(130, 104, 12, 0, 7); g.fill(); g.beginPath(); g.moveTo(128, 124); g.lineTo(124, 160); g.lineTo(106, 194); g.moveTo(124, 160); g.lineTo(144, 192); g.moveTo(108, 142); g.lineTo(128, 128); g.lineTo(148, 146); g.stroke(); },
  up(g, W) { tri(g, W); g.beginPath(); g.moveTo(66, 196); g.lineTo(190, 196); g.lineTo(190, 132); g.closePath(); g.fill(); g.font = `800 34px ${FONT}`; g.fillText('10%', 118, 146); },
  down(g, W) { tri(g, W); g.beginPath(); g.moveTo(66, 132); g.lineTo(66, 196); g.lineTo(190, 196); g.closePath(); g.fill(); g.font = `800 34px ${FONT}`; g.fillText('10%', 142, 146); },
  rail(g, W) { tri(g, W); g.fillRect(84, 144, 70, 34); g.fillRect(146, 122, 26, 56); g.fillRect(92, 122, 14, 24); for (const x of [98, 126, 158]) { g.beginPath(); g.arc(x, 184, 11, 0, 7); g.fill(); } },
  light(g, W) { tri(g, W); ['#d0201a', '#f0a000', '#1b9a3a'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(W / 2, 108 + i * 37, 15, 0, 7); g.fill(); }); },
};
const board = (lines, bg = '#1560b8') => (g, W, H) => { g.fillStyle = bg; g.fillRect(0, 0, W, H); g.strokeStyle = '#fff'; g.lineWidth = 6; g.strokeRect(8, 8, W - 16, H - 16); g.fillStyle = '#fff'; g.textAlign = 'center'; const n = lines.length, big = Math.min(62, (H - 40) / n - 6); lines.forEach((t, i) => { g.font = `800 ${big}px ${FONT}`; g.fillText(t, W / 2, H / 2 + (i - (n - 1) / 2) * (big + 8) + big * .35, W - 36); }); };

function signs(scene, steel) {
  const back = new THREE.MeshStandardMaterial({ color: '#8b9198', roughness: .7 }), poles = [], cache = {};
  /* biển ở (x, y) theo trục của bài, quay mặt về phía xe đi tới; list: từ trên xuống [mặt, rộng, cao] */
  const put = (e, x, y, list) => {
    const P = byId(e).P, [wx, wy] = toWorld(P, [x, y]), g = new THREE.Group(); g.position.set(wx, 0, -wy); g.rotation.y = P.r - PI / 2; scene.add(g); let top = height(wx, wy) + 2.75; poles.push([wx, wy, top]);
    for (const [face, w = .8, h = w] of list) {
      const key = typeof face === 'string' ? face : null, tex = (key && cache[key]) || canvasTex(256, Math.round(256 * h / w), key ? (c, W) => FACE[key](c, W) : face); if (key) cache[key] = tex;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: .5, transparent: true, alphaTest: .5 })); m.position.set(0, top - h / 2, .05); g.add(m);
      if (!key) { const b = new THREE.Mesh(new THREE.PlaneGeometry(w, h), back); b.position.set(0, top - h / 2, .03); b.rotation.y = PI; g.add(b); }
      top -= h + .06;
    }
  };
  const name = (e, x, y) => { const k = byId(e); put(e, x, y, [[board([`BÀI ${k.no}`, ...{ 2: ['NHƯỜNG ĐƯỜNG', 'NGƯỜI ĐI BỘ'], 3: ['DỪNG, KHỞI HÀNH', 'NGANG DỐC'], 4: ['VỆT BÁNH XE', 'ĐƯỜNG VUÔNG GÓC'], 5: ['QUA NGÃ TƯ'], 6: ['ĐƯỜNG VÒNG', 'QUANH CO'], 7: ['GHÉP XE DỌC'], 8: ['GHÉP XE NGANG'], 9: ['TẠM DỪNG', 'ĐƯỜNG SẮT'], 10: ['THAY ĐỔI SỐ'] }[k.no]]), 1.5, .85]]); };
  const P = [(g, W, H) => { board([''])(g, W, H); g.font = `800 190px ${FONT}`; g.fillText('P', W / 2, 196); }, .7, .7];
  put('xuat-phat', .2, -4.3, [[board(['XUẤT PHÁT'], '#1d7a3c'), 1.7, .5]]); put('ket-thuc', .2, -4.3, [[board(['KẾT THÚC'], '#b3271e'), 1.7, .5]]);
  put('di-bo', .2, -4.2, [['stop'], ['walk']]); name('di-bo', -9, -4.6); put('ngang-doc', .2, -4.2, [['stop']]); put('ngang-doc', -8.5, -4.2, [['up']]); put('ngang-doc', 17.5, -4.2, [['down']]); name('ngang-doc', -12, -4.6);
  name('vuong-goc', 1, -1.1); put('nga-tu-1', -11, -4.2, [['light']]); name('nga-tu-1', -15, -4.6); name('quanh-co', -1.5, -3.4);
  put('doc', -.5, -1.6, [P]); name('doc', -1.8, DOCSIDE); put('ngang', 9.5, -1.1, [P]); name('ngang', -.5, -1.3);
  put('duong-sat', .2, -4.2, [['stop'], ['rail']]); name('duong-sat', -8, -4.6); name('doi-so', -9, -4.6);
  put('doi-so', 0, -4.3, [[board(['BẮT ĐẦU', 'TĂNG SỐ', 'TĂNG TỐC ĐỘ']), 1.3, .95]]); put('doi-so', 25, -4.3, [[board(['BẮT ĐẦU', 'GIẢM SỐ', 'GIẢM TỐC ĐỘ']), 1.3, .95]]); put('doi-so', 50, -4.3, [[board(['KẾT THÚC', 'GIẢM SỐ', 'GIẢM TỐC ĐỘ']), 1.3, .95]]);
  const m = new THREE.InstancedMesh(new THREE.CylinderGeometry(.03, .03, 1, 8).translate(0, .5, 0), steel, poles.length), M = new THREE.Matrix4(); poles.forEach(([x, y, h], i) => m.setMatrixAt(i, M.makeScale(1, h, 1).setPosition(x, 0, -y))); m.castShadow = true; m.frustumCulled = false; scene.add(m);
}
const DOCSIDE = -2.2;
function lights(scene, steel) {
  const off = { red: '#3a1210', yellow: '#3a2c0c', green: '#0f2f18' }, on = { red: '#ff2a1c', yellow: '#ffb912', green: '#24e05a' }, black = new THREE.MeshStandardMaterial({ color: '#15171a', roughness: .8 }), disc = new THREE.CircleGeometry(.12, 20), heads = { a: {}, b: {} };
  for (const k in heads) for (const c in on) heads[k][c] = new THREE.MeshBasicMaterial({ color: off[c] });
  // [x, y, hướng xe đi tới, nhóm đèn]
  for (const [x, y, dir, k] of [[68.6, 64.6, PI, 'a'], [51.6, 64.6, PI, 'a'], [51.4, 55.4, 0, 'a'], [68.4, 55.4, 0, 'a'], [55.4, 68.6, -PI / 2, 'b'], [64.6, 51.4, PI / 2, 'b']]) {
    const g = new THREE.Group(); g.position.set(x, 0, -y); g.rotation.y = dir - PI / 2; scene.add(g);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(.05, .06, 3.1, 10).translate(0, 1.55, 0), steel), box = new THREE.Mesh(new THREE.BoxGeometry(.36, 1.02, .22), black); box.position.set(0, 2.7, 0); post.castShadow = box.castShadow = true; g.add(post, box);
    ['red', 'yellow', 'green'].forEach((c, i) => { const d = new THREE.Mesh(disc, heads[k][c]); d.position.set(0, 3.01 - i * .31, .115); g.add(d); });
  }
  const last = {}; return (a, b) => { for (const [k, v] of [['a', a], ['b', b]]) if (last[k] !== v) { last[k] = v; for (const c in on) heads[k][c].color.set(c === v ? on[c] : off[c]); } };
}

export function buildYard(scene, mobile) {
  const noise = (base, amp, n) => canvasTex(256, 256, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h); for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${Math.random() > .5 ? '255,255,255' : '0,0,0'},${Math.random() * amp})`; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2); } });
  const tile = (t, x, y) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(x, y); return t; };
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(1100, 1100).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ map: tile(noise('#79a656', .13, 5000), 270, 270), roughness: 1 })); grass.position.set(60, -.04, -50); grass.receiveShadow = true; scene.add(grass);
  const road = roads(scene, tile(noise('#6d7075', .16, 9000), 1, 1)); kerbMesh(scene);
  const decal = (color, n) => new THREE.MeshStandardMaterial({ color, roughness: .8, polygonOffset: true, polygonOffsetFactor: -n, polygonOffsetUnits: -n });
  const marks = new THREE.Mesh(flat([...LINE_POLYS, ...paint()], .008), decal('#f6f6f2', 2)); marks.receiveShadow = true; scene.add(marks);
  /* chữ trên mặt đường */
  for (const [e, t] of [['xuat-phat', 'XUẤT PHÁT'], ['ket-thuc', 'KẾT THÚC']]) {
    const P = byId(e).P, m = new THREE.Mesh(new THREE.PlaneGeometry(3, 1.1).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ map: canvasTex(512, 188, g => { g.fillStyle = '#f6f6f2'; g.textAlign = 'center'; g.font = `800 96px ${FONT}`; g.fillText(t, 256, 126, 490); }), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })), [x, y] = toWorld(P, [1.6, -1.75]);
    m.position.set(x, .012, -y); m.rotation.y = P.r - PI / 2; scene.add(m);
  }
  /* đường sắt: hai thanh ray cách vạch dừng 5 m */
  const steel = new THREE.MeshStandardMaterial({ color: '#9aa0a6', roughness: .45, metalness: .6 }), wood = new THREE.MeshStandardMaterial({ color: '#5b4a3a', roughness: 1 }), R = byId('duong-sat').P;
  for (const x of [5.1, 6.1]) { const o = new THREE.Mesh(new THREE.BoxGeometry(.07, .03, 26), steel); o.position.set(R.x + x, .005, -R.y); scene.add(o); }
  const ties = new THREE.InstancedMesh(new THREE.BoxGeometry(1.7, .03, .2), wood, 36), M = new THREE.Matrix4(); let n = 0; for (let i = 0; i < 44; i++) { const y = -13 + i * .6; if (Math.abs(y) > 3.8 && n < 36) ties.setMatrixAt(n++, M.makeTranslation(R.x + 5.6, -.03, -(R.y + y))); } ties.count = n; ties.frustumCulled = false; scene.add(ties);
  /* cọc chuẩn cao 1,6 m, khoang trắng đỏ 15 cm (mục 2.1.11) */
  const poleT = canvasTex(4, 320, g => { for (let i = 0; i < 11; i++) { g.fillStyle = i % 2 ? '#f4f4f0' : '#d23a2c'; g.fillRect(0, i * 30, 4, 30); } }), at = [];
  for (const id of ['doc', 'ngang']) { const e = byId(id), b = e.bay, g = .35; for (const p of [[b.x0 - g, b.y1 - g], [b.x1 + g, b.y1 - g], [b.x0 - g, b.y0 - g], [b.x1 + g, b.y0 - g]]) at.push(toWorld(e.P, p)); }
  for (const p of [[VUONG.X - .5, VUONG.B + .5], [VUONG.X + VUONG.B + .5, VUONG.L - .5]]) at.push(toWorld(byId('vuong-goc').P, p));
  const poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(.0125, .0125, 1.6, 8).translate(0, .8 + KERB_H, 0), new THREE.MeshStandardMaterial({ map: poleT, roughness: .6 }), at.length); poles.castShadow = true; poles.frustumCulled = false; at.forEach(([x, y], i) => poles.setMatrixAt(i, M.makeTranslation(x, 0, -y))); scene.add(poles);
  signs(scene, steel); const setLamp = lights(scene, steel);
  /* cây, chỉ trồng ở chỗ cách đường đủ xa */
  const N = mobile ? 90 : 170, trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(.14, .2, 2.4, 6).translate(0, 1.2, 0), new THREE.MeshStandardMaterial({ color: '#6b5138', roughness: 1 }), N);
  const crown = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1.7, 1).translate(0, 3.5, 0), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, flatShading: true }), N), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), col = new THREE.Color();
  const free = (x, y) => !(x > 40 && x < 82 && y > 108 && y < 132) && ![[0, 0], [5, 0], [-5, 0], [0, 5], [0, -5], [3, 3], [-3, 3], [3, -3], [-3, -3]].some(([a, b]) => onRoad(x + a, y + b));
  for (let i = 0; i < N; i++) {
    let x, y; do { x = -55 + Math.random() * 235; y = -45 + Math.random() * 190; } while (!free(x, y));
    const s = .7 + Math.random() * .7; M.compose(new THREE.Vector3(x, 0, -y), q.setFromAxisAngle(up, Math.random() * 6), new THREE.Vector3(s, s * (.9 + Math.random() * .4), s));
    trunk.setMatrixAt(i, M); crown.setMatrixAt(i, M); crown.setColorAt(i, col.setHSL(.27 + Math.random() * .06, .38, .3 + Math.random() * .1));
  }
  trunk.castShadow = crown.castShadow = true; trunk.frustumCulled = crown.frustumCulled = false; scene.add(trunk, crown);
  /* nhà điều hành */
  const house = new THREE.Group(); house.position.set(60, 0, -118); scene.add(house);
  const wall = new THREE.Mesh(new THREE.BoxGeometry(24, 5.4, 8), new THREE.MeshStandardMaterial({ color: '#efe6cf', roughness: 1 })); wall.position.y = 2.7;
  const top = new THREE.Mesh(new THREE.BoxGeometry(25.4, .35, 9.4), new THREE.MeshStandardMaterial({ color: '#a94f3a', roughness: .9 })); top.position.y = 5.55; house.add(wall, top);
  const win = new THREE.InstancedMesh(new THREE.BoxGeometry(2, 1.3, .06), new THREE.MeshStandardMaterial({ color: '#33506a', roughness: .15, metalness: .4 }), 14); for (let i = 0; i < 14; i++) win.setMatrixAt(i, M.makeTranslation(-9.9 + (i % 7) * 3.3, i < 7 ? 1.5 : 4, 4.02)); house.add(win);
  return { setLamp, road };
}

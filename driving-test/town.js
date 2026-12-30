/* Quanh sân: tường rào, dãy nhà phố, nhà điều hành, bãi đỗ, cột đèn. Tất cả vẽ mới, không theo một trung tâm nào. */
import * as THREE from 'three';
import { onRoad } from './course.js';
import { ground } from './nature.js';

const PI = Math.PI, FONT = 'Nunito, sans-serif';
export const WALL = { x0: -30, y0: -32, x1: 172, y1: 134 }, APRON = [44, 104, 96, 113.5];
let seed = 4711; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, pick = l => l[Math.floor(rnd() * l.length)];
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const tex = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
/* vệt ố mưa và bụi trên tường */
function grime(g, x, y, w, h, n) { for (let i = 0; i < n; i++) { const X = x + rnd() * w, Y = y + rnd() * h * .6, L = 20 + rnd() * h * .3, k = g.createLinearGradient(0, Y, 0, Y + L); k.addColorStop(0, `rgba(60,55,45,${.05 + rnd() * .12})`); k.addColorStop(1, 'rgba(60,55,45,0)'); g.fillStyle = k; g.fillRect(X, Y, 2 + rnd() * 9, L); } const k = g.createLinearGradient(0, y + h * .8, 0, y + h); k.addColorStop(0, 'rgba(70,60,45,0)'); k.addColorStop(1, 'rgba(70,60,45,.35)'); g.fillStyle = k; g.fillRect(x, y + h * .8, w, h * .2); }
function pane(g, e, x, y, w, h, bars = 2, lit = rnd() > .62) {
  g.fillStyle = '#e9e6dc'; g.fillRect(x - 4, y - 4, w + 8, h + 8); const k = g.createLinearGradient(x, y, x + w * .6, y + h); k.addColorStop(0, '#5d7484'); k.addColorStop(.45, '#2b3a45'); k.addColorStop(1, '#1c262d'); g.fillStyle = k; g.fillRect(x, y, w, h);
  if (rnd() > .5) { g.fillStyle = pick(['rgba(230,220,200,.5)', 'rgba(170,190,200,.4)', 'rgba(200,150,120,.4)']); g.fillRect(x, y, w * (.2 + rnd() * .25), h); }
  g.fillStyle = '#d9d6cc'; for (let i = 1; i < bars; i++) g.fillRect(x + w * i / bars - 2, y, 4, h); g.fillRect(x, y + h * .28, w, 3); g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(x, y, w, 7);
  if (lit) { e.fillStyle = pick(['#ffd79a', '#ffe9c4', '#dfeaff']); e.fillRect(x, y, w, h); e.fillStyle = '#000'; for (let i = 1; i < bars; i++) e.fillRect(x + w * i / bars - 2, y, 4, h); }
}
/* tám mặt tiền nhà ống, mỗi ô 256 × 512; ô dưới cùng để trơn cho tường bên */
const SHOPS = [['TẠP HÓA', '#b32920'], ['QUÁN CƠM', '#1b6b3a'], ['CÀ PHÊ', '#5a3a22'], ['SỬA XE', '#1a4f94'], ['NHÀ THUỐC', '#1d7f5b'], ['PHÔ TÔ', '#8a5a10']];
function facades() {
  const [c, g] = canvas(2048, 1024), [d, e] = canvas(2048, 1024); e.fillStyle = '#000'; e.fillRect(0, 0, 2048, 1024);
  const cols = ['#e9d9ae', '#dcd6c8', '#e6c58c', '#cfdccf', '#e8e4da', '#d9b9a2', '#c9d4db', '#e3cf9b'];
  for (let i = 0; i < 8; i++) {
    const X = i * 256, col = cols[i], F = 3 + i % 2, fh = 512 / F; g.fillStyle = col; g.fillRect(X, 0, 256, 512);
    for (let f = 0; f < F; f++) {
      const Y = f * fh, ground = f === F - 1; g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(X, Y, 256, 8); g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(X, Y + 8, 256, 5);
      if (ground) {
        const shop = SHOPS[i]; if (shop) { g.fillStyle = shop[1]; g.fillRect(X + 10, Y + 14, 236, 34); g.fillStyle = '#fff'; g.font = `800 25px ${FONT}`; g.textAlign = 'center'; g.fillText(shop[0], X + 128, Y + 40, 220); }
        const open = rnd() > .5, x = X + 24, y = Y + 56, w = 208, h = fh - 62; g.fillStyle = open ? '#2a2723' : '#8f979c'; g.fillRect(x, y, w, h); if (open) { const k = g.createLinearGradient(0, y, 0, y + h); k.addColorStop(0, 'rgba(255,220,160,.35)'); k.addColorStop(1, 'rgba(80,60,40,.2)'); g.fillStyle = k; g.fillRect(x, y, w, h); for (let q = 0; q < 14; q++) { g.fillStyle = pick(['#a34', '#469', '#ba6', '#686', '#ddd']); g.fillRect(x + rnd() * (w - 26), y + h * (.35 + rnd() * .4), 10 + rnd() * 18, 10 + rnd() * 22); } e.fillStyle = '#ffdba6'; e.fillRect(x, y, w, h * .8); } else for (let q = y; q < y + h; q += 7) { g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(x, q, w, 2); }
      } else if (i % 3 === 1) { pane(g, e, X + 30, Y + 34, 82, fh * .5); pane(g, e, X + 144, Y + 34, 82, fh * .5); }
      else {
        pane(g, e, X + 60, Y + 30, 136, fh - 46, 4); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(X + 14, Y + fh - 8, 228, 8);
        g.strokeStyle = i % 2 ? '#e8e8e4' : '#3a3f42'; g.lineWidth = 3; g.beginPath(); for (let q = 0; q <= 19; q++) { g.moveTo(X + 16 + q * 11.8, Y + fh - 46); g.lineTo(X + 16 + q * 11.8, Y + fh - 6); } g.moveTo(X + 14, Y + fh - 46); g.lineTo(X + 242, Y + fh - 46); g.stroke();
        if (rnd() > .4) { g.fillStyle = '#3c6b2c'; for (let q = 0; q < 26; q++) { g.beginPath(); g.arc(X + 30 + rnd() * 90, Y + fh - 48 + rnd() * 14, 4 + rnd() * 6, 0, 7); g.fill(); } }
      }
      if (!ground && rnd() > .55) { g.fillStyle = '#dcdcd6'; g.fillRect(X + 206, Y + 40, 38, 28); g.fillStyle = '#777'; g.beginPath(); g.arc(X + 225, Y + 54, 10, 0, 7); g.fill(); }
    }
    grime(g, X, 0, 256, 512, 26);
    g.fillStyle = col; g.fillRect(X, 512, 256, 512); g.fillStyle = 'rgba(120,110,95,.25)'; g.fillRect(X, 512, 256, 512); grime(g, X, 512, 256, 512, 60);
  }
  return [tex(c), tex(d)];
}
/* gom nhiều mặt phẳng có ảnh vào một lưới */
class Quads {
  pos = []; nor = []; uv = []; idx = [];
  add(a, b, c, d, u) { const n = this.pos.length / 3, N = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(new THREE.Vector3(d[0] - a[0], d[1] - a[1], d[2] - a[2])).normalize(); for (const p of [a, b, c, d]) { this.pos.push(...p); this.nor.push(N.x, N.y, N.z); } this.uv.push(u[0], u[1], u[2], u[1], u[2], u[3], u[0], u[3]); this.idx.push(n, n + 1, n + 2, n, n + 2, n + 3); }
  mesh(m) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setIndex(this.idx); return new THREE.Mesh(g, m); }
}
/* khối nhà: mặt trước nhìn theo hướng (nx, nz) */
function block(q, x, z, nx, nz, w, d, h, front, side, y = 0) {
  const rx = nz, rz = -nx, P = (a, b, k) => [x + rx * a - nx * b, y + k, z + rz * a - nz * b], A = -w / 2, B = w / 2;
  q.add(P(A, 0, 0), P(B, 0, 0), P(B, 0, h), P(A, 0, h), front); q.add(P(B, 0, 0), P(B, d, 0), P(B, d, h), P(B, 0, h), side); q.add(P(A, d, 0), P(A, 0, 0), P(A, 0, h), P(A, d, h), side); q.add(P(B, d, 0), P(A, d, 0), P(A, d, h), P(B, d, h), side); q.add(P(A, 0, h), P(B, 0, h), P(B, d, h), P(A, d, h), side);
}
function houses(scene) {
  const [map, glow] = facades(), q = new Quads(), tanks = [], M = new THREE.Matrix4(), { x0, y0, x1, y1 } = WALL, gap = 13;
  const row = (len, at, nx, nz) => { for (let s = 0; s < len;) { const w = 4 + rnd() * 2.2; if (rnd() > .13) { const i = Math.floor(rnd() * 8), F = 3 + i % 2, h = F * 3.35 * (.94 + rnd() * .14), [x, z] = at(s + w / 2), back = rnd() * 1.6, X = x - nx * back, Z = z - nz * back; const u = i / 8, e = .002;
    block(q, X, Z, nx, nz, w - .04, 13, h, [u + e, .502, u + .125 - e, .998], [u + .02, .02, u + .1, .4]); if (rnd() > .35) block(q, X - nx * 4, Z - nz * 4, nx, nz, w * .6, 4, 2.5, [u + .02, .1, u + .1, .3], [u + .02, .02, u + .1, .4], h); if (rnd() > .4) tanks.push([X - nx * 9, h, Z - nz * 9]); } s += w; } };
  row(x1 - x0 + 40, s => [x0 - 20 + s, -y1 - gap], 0, 1); row(x1 - x0 + 40, s => [x0 - 20 + s, -y0 + gap], 0, -1); row(y1 - y0 + 10, s => [x0 - gap, -y0 + 5 - s], 1, 0); row(y1 - y0 + 10, s => [x1 + gap, -y0 + 5 - s], -1, 0);
  const m = new THREE.MeshStandardMaterial({ map, roughness: .9, emissiveMap: glow, emissive: '#fff', emissiveIntensity: 0 }); scene.add(q.mesh(m));
  const t = new THREE.InstancedMesh(new THREE.CylinderGeometry(.6, .6, 1.5, 14).rotateZ(PI / 2).translate(0, 1.5, 0), new THREE.MeshStandardMaterial({ color: '#c9ced2', metalness: .9, roughness: .3 }), tanks.length); tanks.forEach((p, i) => t.setMatrixAt(i, M.makeTranslation(...p))); t.frustumCulled = false; scene.add(t); return m;
}
function fence(scene) {
  const { x0, y0, x1, y1 } = WALL, m = ground(new THREE.MeshStandardMaterial({ color: '#ddd3ba' }), 'concrete'), cap = ground(new THREE.MeshStandardMaterial({ color: '#a9a496' }), 'concrete'), posts = [], M = new THREE.Matrix4();
  for (const [x, y, w, d] of [[(x0 + x1) / 2, y0, x1 - x0, .15], [(x0 + x1) / 2, y1, x1 - x0, .15], [x0, (y0 + y1) / 2, .15, y1 - y0], [x1, (y0 + y1) / 2, .15, y1 - y0]]) { const a = new THREE.Mesh(new THREE.BoxGeometry(w, 2.1, d), m), b = new THREE.Mesh(new THREE.BoxGeometry(w + .12, .1, d + .12), cap); a.position.set(x, 1.05, -y); b.position.set(x, 2.13, -y); a.receiveShadow = true; scene.add(a, b); for (let s = 0; s <= Math.max(w, d); s += 4) posts.push(w > d ? [x - w / 2 + s, y] : [x, y - d / 2 + s]); }
  const p = new THREE.InstancedMesh(new THREE.BoxGeometry(.32, 2.35, .32).translate(0, 1.17, 0), cap, posts.length); posts.forEach(([x, y], i) => p.setMatrixAt(i, M.makeTranslation(x, 0, -y))); p.frustumCulled = false; scene.add(p);
}
/* nhà điều hành hai tầng, có hiên và biển tên */
function office(scene) {
  const W = 28, H = 7.4, [c, g] = canvas(2048, 542), [d, e] = canvas(2048, 542), K = 2048 / W; e.fillStyle = '#000'; e.fillRect(0, 0, 2048, 542);
  g.fillStyle = '#efe3c2'; g.fillRect(0, 0, 2048, 542); g.fillStyle = '#c9b98f'; g.fillRect(0, 480, 2048, 62); g.fillStyle = '#fbf6e6'; g.fillRect(0, 250, 2048, 26); g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(0, 276, 2048, 8);
  for (let i = 0; i < 8; i++) { const x = 40 + i * 254; pane(g, e, x + 26, 96, 142, 122, 3); if (i === 3 || i === 4) { pane(g, e, x + 10, 318, 182, 206, 4, true); } else pane(g, e, x + 26, 322, 142, 122, 3); g.fillStyle = '#fbf6e6'; g.fillRect(x - 42, 0, 22, 542); g.fillStyle = 'rgba(0,0,0,.1)'; g.fillRect(x - 20, 0, 5, 542); }
  grime(g, 0, 0, 2048, 542, 70); const map = tex(c), glow = tex(d), m = new THREE.MeshStandardMaterial({ map, roughness: .9, emissiveMap: glow, emissive: '#fff', emissiveIntensity: 0 }), q = new Quads(), z = -118;
  block(q, 60, z + 4, 0, 1, W, 9, H, [0, 0, 1, 1], [.012, .1, .015, .9]); const o = q.mesh(m); o.castShadow = o.receiveShadow = true; scene.add(o);
  const slab = ground(new THREE.MeshStandardMaterial({ color: '#d8d2c2' }), 'concrete'), box = (w, h, dd, x, y, zz, mm = slab) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, dd), mm); b.position.set(x, y, zz); b.castShadow = b.receiveShadow = true; scene.add(b); return b; };
  box(W + 1.4, .3, 10.4, 60, H + .15, z - .5); box(W + 1.4, .7, .15, 60, H + .6, z + 4.6); box(W, .22, 2.6, 60, 3.7, z + 5.3); for (let i = 0; i < 9; i++) box(.3, 3.6, .3, 46.4 + i * 3.4, 1.8, z + 6.3); box(W, .16, 3, 60, .06, z + 5.4);
  const [s, k] = canvas(2048, 128); k.fillStyle = '#a81f1a'; k.fillRect(0, 0, 2048, 128); k.strokeStyle = '#f3d98a'; k.lineWidth = 6; k.strokeRect(8, 8, 2032, 112); k.fillStyle = '#ffe9a6'; k.textAlign = 'center'; k.font = `800 84px ${FONT}`; k.fillText('SÂN TẬP LÁI SA HÌNH', 1024, 94); const st = tex(s), sign = new THREE.Mesh(new THREE.PlaneGeometry(16, 1), new THREE.MeshStandardMaterial({ map: st, roughness: .5, emissiveMap: st, emissive: '#fff', emissiveIntensity: 0 })); sign.position.set(60, 4.35, z + 6.62); scene.add(sign); box(16.1, 1.1, .1, 60, 4.35, z + 6.55);
  return [m, sign.material];
}
/* cột đèn dọc đường; ban đêm có quầng sáng trên mặt đường */
function lampPosts(scene, steel) {
  const list = [], put = (x, y, r) => { if (!onRoad(x, y) && !onRoad(x + .5, y) && !onRoad(x - .5, y) && !onRoad(x, y + .5) && !onRoad(x, y - .5)) list.push([x, y, r]); };
  for (let x = 0; x < 124; x += 21) put(x + 3, 4.7, -PI / 2); for (let x = 10; x < 140; x += 21) put(x, 104.7, -PI / 2); for (let x = 74; x < 136; x += 20) put(x, 64.8, -PI / 2); for (const y of [18, 40, 76, 90]) put(64.7, y, PI); for (const y of [70, 88]) put(144.7, y, PI); for (const y of [28, 46]) put(108.3, y, 0); for (const y of [58, 76, 92]) put(-4.8, y, 0); put(20, 40.2, PI / 2); put(127, 20, PI);
  const M = new THREE.Matrix4(), post = new THREE.InstancedMesh(new THREE.CylinderGeometry(.05, .09, 7, 10).translate(0, 3.5, 0), steel, list.length), arm = new THREE.InstancedMesh(new THREE.CylinderGeometry(.035, .035, 1.7, 8).rotateZ(PI / 2 - .12).translate(.8, 7.05, 0), steel, list.length), headM = new THREE.MeshStandardMaterial({ color: '#d9dcdf', roughness: .4, emissive: '#ffe2b0', emissiveIntensity: 0 }), head = new THREE.InstancedMesh(new THREE.BoxGeometry(.62, .09, .24).translate(1.75, 7.14, 0), headM, list.length);
  const pc = canvas(128, 128), k = pc[1].createRadialGradient(64, 64, 0, 64, 64, 64); k.addColorStop(0, 'rgba(255,214,150,1)'); k.addColorStop(.35, 'rgba(255,200,130,.5)'); k.addColorStop(1, 'rgba(255,190,120,0)'); pc[1].fillStyle = k; pc[1].fillRect(0, 0, 128, 128);
  const pool = new THREE.InstancedMesh(new THREE.PlaneGeometry(17, 17).rotateX(-PI / 2).translate(1.8, .03, 0), new THREE.MeshBasicMaterial({ map: tex(pc[0]), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .2, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }), list.length);
  list.forEach(([x, y, r], i) => { M.makeRotationY(r).setPosition(x, 0, -y); for (const o of [post, arm, head, pool]) o.setMatrixAt(i, M); }); for (const o of [post, arm, head, pool]) { o.frustumCulled = false; scene.add(o); } post.castShadow = arm.castShadow = true; pool.visible = false; return { headM, pool };
}
export function buildTown(scene, steel) {
  const lit = [houses(scene), ...office(scene)], { headM, pool } = lampPosts(scene, steel); fence(scene);
  return on => { lit[0].emissiveIntensity = on ? .8 : 0; lit[1].emissiveIntensity = on ? .9 : 0; lit[2].emissiveIntensity = on ? .7 : 0; headM.emissiveIntensity = on ? 6 : 0; pool.visible = on; };
}
export const inTown = (x, y) => x > 42 && x < 98 && y > 101 && y < 134;

/* Hình chiếc xe: thân ngoài, khoang lái, vô lăng. Lớp 0 là cảnh chung, lớp 1 là thân xe (nhìn từ ngoài và trong gương), lớp 2 là khoang lái (chỉ ghế lái thấy).
   Vỏ xe là các mặt cắt ngang nối lại; cửa kính, đèn, khe cửa, lưới tản nhiệt vẽ thành ảnh rồi chiếu lên vỏ từ bên hông, trước, sau và trên. Kiểu dáng vẽ chung cho sedan nhỏ, không theo hãng nào. */
import * as THREE from 'three';
import { CAR, wheelAngle } from './car.js';
import { height } from './course.js';

export const EARS = 4;                               // vỏ gương: không vẽ trong ảnh gương vì máy quay của gương đặt ngay đó
const REAR = .98, PI = Math.PI, FX = CAR.b / 1.73, FZ = CAR.a / 4.43;       // hình vẽ theo xe dài 4,43 m, rộng 1,73 m rồi co giãn cho đúng dài, rộng của xe đang chọn
export const fit = (x, y, z) => new THREE.Vector3(x * FX, y, (z + REAR) * FZ - CAR.rear);
const back = z => (z + CAR.rear) / FZ - REAR;                               // ngược lại: từ số đo thật về hình vẽ
const FONT = 'Nunito, sans-serif', clamp01 = t => Math.max(0, Math.min(1, t));
const tex = (c, color = true) => { const t = new THREE.CanvasTexture(c); if (color) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };

/* đường cong trơn qua các điểm [z, giá trị], không vọt quá */
function curve(p) {
  p = [...p].sort((a, b) => a[0] - b[0]); const n = p.length, d = p.slice(1).map((q, i) => (q[1] - p[i][1]) / (q[0] - p[i][0])), m = p.map((_, i) => i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
  return z => { if (z <= p[0][0]) return p[0][1]; if (z >= p[n - 1][0]) return p[n - 1][1]; let i = 0; while (z > p[i + 1][0]) i++; const h = p[i + 1][0] - p[i][0], t = (z - p[i][0]) / h, t2 = t * t, t3 = t2 * t; return p[i][1] * (2 * t3 - 3 * t2 + 1) + m[i] * h * (t3 - 2 * t2 + t) + p[i + 1][1] * (3 * t2 - 2 * t3) + m[i + 1] * h * (t3 - t2); };
}
const NOSE = 3.45, TAIL = -.98;
const top = curve([[-.98, .84], [-.968, .93], [-.94, 1.0], [-.88, 1.045], [-.7, 1.062], [-.35, 1.055], [.1, 1.01], [1, .985], [1.95, .975], [2.3, .945], [2.76, .905], [3.08, .86], [3.26, .815], [3.37, .755], [3.43, .69], [3.45, .61]]);
const low = curve([[-.98, .47], [-.95, .36], [-.86, .28], [-.6, .215], [.2, .19], [2.8, .19], [3.2, .2], [3.36, .235], [3.43, .3], [3.45, .38]]);
const wide = curve([[-.98, .60], [-.965, .70], [-.92, .775], [-.8, .828], [-.5, .855], [.2, .865], [1.8, .865], [2.6, .86], [2.95, .842], [3.15, .805], [3.3, .735], [3.4, .62], [3.44, .5], [3.45, .42]]);
const roof = curve([[-.86, 1.05], [-.62, 1.175], [-.4, 1.305], [-.15, 1.405], [.2, 1.455], [.6, 1.47], [.95, 1.445], [1.2, 1.375], [1.45, 1.265], [1.75, 1.115], [2.04, .965]]);
const cabin = curve([[-.86, .62], [-.6, .72], [-.2, .785], [.5, .805], [1.2, .8], [1.7, .765], [2.04, .69]]);
/* nửa mặt cắt, từ giữa đáy vòng qua hông lên giữa nóc: [phần nửa bề rộng, phần chiều cao] */
const HULL = [[0, 0], [.62, 0], [.87, .012], [.955, .055], [.982, .15], [.995, .32], [1, .5], [.992, .62], [.996, .7], [.985, .77], [.945, .86], [.87, .93], [.7, .975], [.4, .995], [0, 1]];
const HOUSE = [[1, 0], [.985, .15], [.945, .4], [.89, .65], [.83, .82], [.755, .925], [.6, .975], [.3, .997], [0, 1]];
/* làm mượt mặt cắt rồi chép đối xứng */
function ring(half, n, closed) {
  const L = [0]; half.slice(1).forEach((p, i) => L.push(L[i] + Math.hypot(p[0] - half[i][0], p[1] - half[i][1]))); const fx = curve(half.map((p, i) => [L[i], p[0]])), fy = curve(half.map((p, i) => [L[i], p[1]])), right = Array.from({ length: n + 1 }, (_, i) => { const s = L.at(-1) * i / n; return [fx(s), fy(s)]; });
  return [...right, ...right.slice(closed ? 1 : 0, closed ? -1 : -1).reverse().map(([x, y]) => [-x, y])];
}
const HR = ring(HULL, 40, true), CR = ring(HOUSE, 20, false);
const stations = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, s = (1 - Math.cos(PI * t)) / 2; return a + (b - a) * (s * .8 + t * .2); });
/* nối các mặt cắt, z đi từ đầu xe về đuôi xe */
function loft(zs, sect, at, closed, cap) {
  const pos = [], idx = [], M = sect.length; for (const z of zs) for (const p of sect) { const [x, y] = at(z, p); pos.push(x, y, z); }
  for (let i = 0; i < zs.length - 1; i++) for (let k = 0; k < (closed ? M : M - 1); k++) { const a = i * M + k, b = i * M + (k + 1) % M; idx.push(a, a + M, b, b, a + M, b + M); }
  if (cap) for (const [i, f] of [[0, 1], [zs.length - 1, 0]]) { const c = pos.length / 3; pos.push(0, (low(zs[i]) + top(zs[i])) / 2, zs[i] + (f ? .012 : -.012)); for (let k = 0; k < M; k++) { const a = i * M + k, b = i * M + (k + 1) % M; f ? idx.push(c, a, b) : idx.push(c, b, a); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const hullAt = (z, [x, y]) => [x * wide(z) * (1 - .035 * Math.max(0, y - .75) * 4 * .5), low(z) + (top(z) - low(z)) * y], houseAt = (z, [x, y]) => { const h = roof(z) - .955; return [cabin(z) * (x + (1 - x) * clamp01(1 - h / .12) * .5), .955 + h * y]; };
const hull = (a = NOSE, b = TAIL, n = 120) => loft(stations(a, b, n), HR, hullAt, true, a === NOSE && b === TAIL), house = () => loft(stations(2.04, -.86, 60), CR, houseAt, false, false);

/* ---- ảnh vẽ chiếu lên vỏ ---- mỗi hình tô hai lần: màu, và chất liệu (đỏ: sơn xe, lục: bóng như kính, lam: chỗ phát sáng) */
const S = 455, Z0 = -1, Y0 = .15;
let art;
function drawArt() {
  if (art) return art;
  const board = (w, h, ox, oy) => { const a = canvas(w, h), b = canvas(w, h); for (const [, g] of [a, b]) { g.fillStyle = g === a[1] ? '#fff' : '#f00'; g.fillRect(0, 0, w, h); g.setTransform(S, 0, 0, -S, ox, oy); g.lineJoin = g.lineCap = 'round'; } return { a, b }; };
  const M = (paint, gloss, glow = 0) => `rgb(${paint * 255},${gloss * 255},${glow * 255})`, PAINT = M(1, 0), GLASS = M(0, 1), MATTE = M(0, 0), CHROME = M(0, .8), LAMP = M(0, 1, 1);
  const path = (pts, r = 0) => { const p = new Path2D(); if (!r) { pts.forEach(q => p.lineTo(...q)); p.closePath(); return p; } const n = pts.length; for (let i = 0; i < n; i++) { const a = pts[(i + n - 1) % n], b = pts[i], c = pts[(i + 1) % n], u = Math.min(r, Math.hypot(a[0] - b[0], a[1] - b[1]) / 2), v = Math.min(r, Math.hypot(c[0] - b[0], c[1] - b[1]) / 2), l = Math.hypot(a[0] - b[0], a[1] - b[1]), m = Math.hypot(c[0] - b[0], c[1] - b[1]); p.lineTo(b[0] + (a[0] - b[0]) * u / l, b[1] + (a[1] - b[1]) * u / l); p.quadraticCurveTo(b[0], b[1], b[0] + (c[0] - b[0]) * v / m, b[1] + (c[1] - b[1]) * v / m); } p.closePath(); return p; };
  const dot = (x, y, r) => { const p = new Path2D(); p.arc(x, y, r, 0, 7); return p; };
  const fill = (B, p, col, mat) => { B.a[1].fillStyle = col; B.a[1].fill(p); B.b[1].fillStyle = mat; B.b[1].fill(p); }, line = (B, p, w, col, mat) => { for (const [g, c] of [[B.a[1], col], [B.b[1], mat]]) { g.strokeStyle = c; g.lineWidth = w; g.stroke(p); } };
  const open = (...pts) => { const p = new Path2D(); pts.forEach(q => p.lineTo(...q)); return p; }, clip = (B, p, f) => { for (const [, g] of [B.a, B.b]) { g.save(); g.clip(p); } f(); for (const [, g] of [B.a, B.b]) g.restore(); };
  const SEAM = '#3a3d40', text = (B, t, x, y, size, col, mat, w) => { for (const [g, c] of [[B.a[1], col], [B.b[1], mat]]) { g.save(); g.translate(x, y); g.scale(1 / S, -1 / S); g.fillStyle = c; g.textAlign = 'center'; g.font = `800 ${size * S}px ${FONT}`; g.fillText(t, 0, size * S * .36, w && w * S); g.restore(); } };
  /* hông xe: ngang là z, đứng là y */
  const H = board(2048, 614, -Z0 * S, 614 + Y0 * S), win = path([[1.84, 1.012], [1.5, 1.165], [1.22, 1.272], [.95, 1.33], [.6, 1.352], [.15, 1.342], [-.15, 1.297], [-.42, 1.2], [-.66, 1.075], [-.64, 1.012]], .05), F = back(CAR.wb), R = back(0);
  fill(H, new Path2D('M-1 .15H3.5V.262H-1Z'), '#17191b', MATTE);
  line(H, win, .05, '#0c0d0e', MATTE); fill(H, win, '#10161b', GLASS); clip(H, win, () => { fill(H, path([[.47, .9], [.36, .9], [.33, 1.4], [.44, 1.4]]), '#0b0c0d', M(0, .6)); fill(H, path([[-.33, .9], [-.37, .9], [-.4, 1.4], [-.36, 1.4]]), '#0b0c0d', MATTE); });
  line(H, open([1.86, 1.0], [-.68, 1.0]), .014, '#c9cdd1', CHROME);
  for (const p of [open([1.78, .985], [1.74, .7], [1.72, .33], [1.6, .3], [.5, .3]), open([.42, .985], [.42, .42], [.44, .3]), open([.42, .3], [.12, .3], [.02, .38], [-.06, .6], [-.33, .74], [-.38, .985]), open([1.72, .33], [2.05, .3])]) line(H, p, .009, SEAM, M(.25, 0));
  line(H, open([2.85, .9], [2.98, .8]), .008, SEAM, M(.25, 0)); line(H, open([F + .37, .45], [3.02, .6], [3.05, .72]), .008, SEAM, M(.25, 0)); line(H, open([R - .37, .46], [-.6, .7], [-.62, .84]), .008, SEAM, M(.25, 0));
  for (const z of [.6, -.2]) { fill(H, path([[z - .1, .84], [z + .1, .84], [z + .1, .885], [z - .1, .885]], .02), '#8f9498', M(.75, 0)); }
  for (const z of [F, R]) { line(H, dot(z, .31, .372), .03, '#1a1c1e', MATTE); }
  const lampSide = path([[3.5, .71], [3.2, .725], [2.93, .82], [3.0, .85], [3.5, .81]], .02); fill(H, lampSide, '#20262b', GLASS); line(H, open([3.45, .765], [3.14, .785], [2.99, .83]), .014, '#ffffff', LAMP); fill(H, path([[3.0, .832], [2.95, .823], [3.07, .78], [3.09, .8]]), '#d9821c', GLASS);
  const tailSide = path([[-1.1, .86], [-.76, .885], [-.6, .985], [-.7, 1.005], [-1.1, .99]], .02); fill(H, tailSide, '#7d0d0c', GLASS); line(H, open([-1.0, .95], [-.8, .955], [-.68, .985]), .018, '#ff3a2a', LAMP);
  /* đầu xe và đuôi xe: ngang là x, đứng là y */
  const D = board(1024, 512, 512, 512 + Y0 * S), T = board(1024, 512, 512, 512 + Y0 * S), both = f => { f(1); f(-1); }, mir = (s, l) => l.map(([x, y]) => [x * s, y]);
  const grille = path([[-.5, .29], [.5, .29], [.565, .5], [.47, .61], [-.47, .61], [-.565, .5]], .05); fill(D, new Path2D('M-1 .1H1V.25H-1Z'), '#151718', MATTE); line(D, grille, .02, '#2a2d30', CHROME); fill(D, grille, '#0b0c0d', MATTE);
  clip(D, grille, () => { for (let y = .3; y < .62; y += .035) line(D, open([-.6, y], [.6, y]), .008, '#33373a', M(0, .4)); });
  fill(D, path([[-.46, .69], [.46, .69], [.44, .745], [-.44, .745]], .02), '#0d0e0f', M(0, .5)); line(D, open([-.44, .718], [.44, .718]), .014, '#d4d8db', CHROME); fill(D, dot(0, .722, .046), '#d4d8db', CHROME); fill(D, dot(0, .722, .032), '#5c6368', CHROME);
  both(s => {
    const l = path(mir(s, [[.42, .688], [.62, .682], [.95, .705], [.95, .835], [.7, .8], [.44, .748]]), .025); fill(D, l, '#1d2226', GLASS); clip(D, l, () => { for (const x of [.56, .68]) { fill(D, dot(s * x, .738 + (x - .56) * .08, .034), '#4b565e', GLASS); fill(D, dot(s * x, .738 + (x - .56) * .08, .02), '#9fb1be', M(0, 1, .3)); } line(D, open(...mir(s, [[.45, .738], [.66, .782], [.95, .815]])), .013, '#fff', LAMP); });
    fill(D, path(mir(s, [[.62, .33], [.74, .36], [.75, .5], [.64, .47]]), .03), '#0e0f10', MATTE); fill(D, dot(s * .685, .415, .028), '#cfd6da', GLASS);
    const t = path(mir(s, [[.36, .885], [.62, .855], [.95, .86], [.95, 1.0], [.6, .985], [.4, .95]]), .025); fill(T, t, '#7d0d0c', GLASS); clip(T, t, () => { line(T, open(...mir(s, [[.42, .93], [.62, .955], [.95, .962]])), .02, '#ff3a2a', LAMP); line(T, open(...mir(s, [[.44, .905], [.64, .892], [.95, .9]])), .02, '#ff3a2a', LAMP); fill(T, path(mir(s, [[.4, .9], [.52, .888], [.52, .925], [.42, .93]])), '#dfe3e4', GLASS); });
    fill(T, path(mir(s, [[.56, .36], [.72, .37], [.72, .4], [.56, .39]]), .01), '#8a1210', GLASS);
  });
  line(T, open([-.62, .85], [-.6, .62], [-.5, .59], [.5, .59], [.6, .62], [.62, .85]), .009, SEAM, M(.25, 0)); fill(T, path([[-.36, .655], [.36, .655], [.33, .82], [-.33, .82]], .03), '#8d9296', M(.7, 0)); fill(T, path([[-.5, .15], [.5, .15], [.56, .42], [-.56, .42]], .06), '#141618', MATTE); fill(T, dot(0, .9, .04), '#d4d8db', CHROME); line(T, open([-.3, .832], [.3, .832]), .016, '#d4d8db', CHROME);
  for (const [B, y] of [[D, .45], [T, .735]]) { fill(B, path([[-.245, y - .06], [.245, y - .06], [.245, y + .06], [-.245, y + .06]], .012), '#eef0ee', M(0, .3)); text(B, 'TẬP LÁI', 0, y, .085, '#a3141a', M(0, .3), .42); }
  /* nhìn từ trên: ngang là z, đứng là x */
  const U = board(2048, 819, -Z0 * S, 819 / 2);
  fill(U, path([[2.1, -.7], [2.1, .7], [1.96, .7], [1.96, -.7]], .03), '#121314', MATTE);
  const ws = path([[1.98, -.64], [1.98, .64], [1.7, .632], [1.24, .56], [1.2, .5], [1.2, -.5], [1.24, -.56], [1.7, -.632]], .05), rw = path([[-.17, -.5], [-.17, .5], [-.4, .555], [-.72, .56], [-.76, .5], [-.76, -.5], [-.72, -.56], [-.4, -.555]], .05); for (const w of [ws, rw]) { line(U, w, .03, '#0c0d0e', MATTE); fill(U, w, '#10161b', GLASS); }
  both(s => { line(U, open([2.08, s * .745], [2.7, s * .735], [3.1, s * .66]), .009, SEAM, M(.25, 0)); line(U, open([2.2, s * .3], [2.9, s * .24]), .02, '#e4e4e4', PAINT); line(U, open([-.84, s * .6], [-.9, s * .5]), .008, SEAM, M(.25, 0)); });
  line(U, open([-.84, -.6], [-.84, .6]), .009, SEAM, M(.25, 0));
  art = Object.fromEntries(Object.entries({ H, D, T, U }).flatMap(([k, B]) => [[k + 'c', { value: tex(B.a[0]) }], [k + 'm', { value: tex(B.b[0], false) }]])); return art;
}
/* sơn xe đọc các ảnh trên; arch: khoét hốc bánh */
function shellPaint(color, arch, lamps) {
  const m = new THREE.MeshPhysicalMaterial({ color, roughness: .42, metalness: .18, clearcoat: 1, clearcoatRoughness: .04 }), a = drawArt(), get = k => `texture2D(${k[0]}${k[1]},t${k[0]}).rgb`, mixArt = c => `mix(mix(${get('H'+c)},mix(${get('T'+c)},${get('D'+c)},step(1.,oP.z)),ends*face),${get('U'+c)},up)`;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, a, { lamps }, { hub: { value: new THREE.Vector2(back(CAR.wb), back(0)) } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 oP,oN;').replace('#include <begin_vertex>', '#include <begin_vertex>\noP=position;oN=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 oP,oN;uniform vec2 hub,lamps;float edge(float v,float t){return clamp((v-t)/max(fwidth(v),1e-4)+.5,0.,1.);}${Object.keys(a).map(k => `uniform sampler2D ${k};`).join('')}`)
      .replace('#include <map_fragment>', `${arch ? 'if(abs(oP.x)>.5&&min(length(vec2(oP.z-hub.x,oP.y-.31)),length(vec2(oP.z-hub.y,oP.y-.31)))<.358)discard;' : ''}
        vec2 tU=vec2((oP.z+1.)*455./2048.,oP.x*455./819.+.5),tD=vec2(oP.x*455./1024.+.5,(oP.y-.15)*455./512.),tT=vec2(1.-tD.x,tD.y),tH=vec2(tU.x,(oP.y-.15)*455./614.);
        /* bốn mặt chiếu hòa vào nhau trong khoảng một điểm ảnh, để đường ráp không răng cưa */
        vec3 N=normalize(oN);float ends=max(edge(oP.z,2.85),1.-edge(oP.z,-.8)),face=1.-edge(abs(N.x),.75),up=mix(edge(N.y,.63),edge(N.y,.88)*face,ends);
        vec3 col=${mixArt('c')},mk=${mixArt('m')};
        diffuseColor.rgb=mix(col,col*diffuseColor.rgb,mk.r);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(mix(.75,.08,mk.g),roughness,mk.r);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=mix(mk.g>.7&&mk.g<.9?.9:0.,metalness,mk.r);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=mk.b*(oP.z>1.?vec3(1.,.97,.9)*lamps.x:vec3(1.,.06,.03)*lamps.y);').replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat*=max(mk.r,mk.g);');
  };
  m.customProgramCacheKey = () => 'shell' + arch; return m;
}

/* ---- bánh xe: lốp, mâm đúc năm chấu đôi, đĩa phanh ---- */
let wheelParts;
function wheelGeo() {
  if (wheelParts) return wheelParts;
  const w = CAR.tireW, prof = [[.2, -.4], [.225, -.5], [.27, -.5], [.297, -.42], [.309, -.25], [.31, 0], [.309, .25], [.297, .42], [.27, .5], [.225, .5], [.2, .4]].map(([r, t]) => new THREE.Vector2(r, t * w)), tire = new THREE.LatheGeometry(prof, 40).rotateZ(PI / 2);
  const face = new THREE.Shape(); face.absarc(0, 0, .208, 0, PI * 2);
  for (let k = 0; k < 5; k++) for (const [a0, a1, r0] of [[.11, .52, .075], [.62, 1.147, .062]]) { const b = k * PI * 2 / 5, h = new THREE.Path(), q = (r, a) => [r * Math.cos(b + a), r * Math.sin(b + a)], sh = .35; h.moveTo(...q(r0, (a0 + a1) / 2)); h.lineTo(...q(.16, a0 + .02)); h.absarc(0, 0, .188, b + a0 + .04, b + a1 - .04, false); h.lineTo(...q(.16, a1 - .02)); h.closePath(); face.holes.push(h); }
  const rim = new THREE.ExtrudeGeometry(face, { depth: .018, bevelEnabled: true, bevelThickness: .006, bevelSize: .004, bevelSegments: 2, curveSegments: 28 }).rotateY(PI / 2), barrel = new THREE.CylinderGeometry(.205, .205, w * .8, 32, 1, true).rotateZ(PI / 2), disc = new THREE.CylinderGeometry(.135, .135, .02, 28).rotateZ(PI / 2), cap = new THREE.CylinderGeometry(.028, .03, .012, 16).rotateZ(PI / 2);
  return wheelParts = { tire, rim, barrel, disc, cap, mTire: new THREE.MeshStandardMaterial({ color: '#1b1c1e', roughness: .92 }), mRim: new THREE.MeshStandardMaterial({ color: '#c3c8cd', roughness: .25, metalness: .95 }), mDark: new THREE.MeshStandardMaterial({ color: '#2b2d30', roughness: .6, metalness: .5, side: THREE.DoubleSide }) };
}
/* các chi tiết gắn ngoài vỏ; trả về nhóm và các vật liệu đèn xi nhan */
function shell(color, lamps) {
  const g = new THREE.Group(), ears = [], add = (geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); g.add(o); return o; };
  const body = shellPaint(color, true, lamps), upper = shellPaint(color, false, lamps), plain = new THREE.MeshPhysicalMaterial({ color, roughness: .42, metalness: .18, clearcoat: 1, clearcoatRoughness: .04 }), black = new THREE.MeshStandardMaterial({ color: '#0c0d0e', roughness: .8, side: THREE.DoubleSide }), glassy = new THREE.MeshStandardMaterial({ color: '#99a4ac', roughness: .05, metalness: 1 });
  shell.hull ||= hull(); shell.house ||= house(); add(shell.hull, body); add(shell.house, upper);
  for (const z of [back(CAR.wb), back(0)]) for (const s of [-1, 1]) { add(new THREE.CylinderGeometry(.366, .366, .31, 24, 1, true, -.12, PI + .24).rotateZ(PI / 2), black, s * .665, .31, z); add(new THREE.CircleGeometry(.366, 24, -.12, PI + .24), black, s * .52, .31, z, 0, PI / 2); }
  const amber = { L: new THREE.MeshStandardMaterial({ color: '#c77a1e', roughness: .3, emissive: '#ff9a10', emissiveIntensity: 0 }), R: new THREE.MeshStandardMaterial({ color: '#c77a1e', roughness: .3, emissive: '#ff9a10', emissiveIntensity: 0 }) };
  for (const s of [-1, 1]) {
    const m = amber[s > 0 ? 'L' : 'R'], pod = new THREE.SphereGeometry(1, 20, 14);
    for (const [o, k] of [[add(pod, plain, s * .945, 1.035, 1.6, 0, s * -.12), [.105, .068, .062]], [add(pod, glassy, s * .945, 1.035, 1.575, 0, s * -.08), [.09, .056, .045]], [add(new THREE.BoxGeometry(.12, .025, .05), black, s * .83, 1.0, 1.61, 0, 0, s * .15), [1, 1, 1]], [add(pod, m, s * 1.03, 1.03, 1.615), [.02, .012, .035]]]) { o.scale.set(...k); ears.push(o); }
    add(new THREE.CapsuleGeometry(.013, .13, 4, 8).rotateX(PI / 2), plain, s * .868, .872, .6); add(new THREE.CapsuleGeometry(.013, .13, 4, 8).rotateX(PI / 2), plain, s * .862, .872, -.2);
     add(new THREE.BoxGeometry(.1, .034, .03), m, s * .69, .845, -.925, 0, -s * .3);
    add(new THREE.CylinderGeometry(.008, .008, .5, 6), black, s * .3 + .1, 1.0, 1.95, .12, 0, PI / 2 - .06);
  }
  add(new THREE.ConeGeometry(.05, .07, 4, 1).scale(.35, 1, 1.6), plain, 0, 1.455, -.08, -.35);
  const [c, k] = canvas(256, 72); k.fillStyle = '#f5c518'; k.fillRect(0, 0, 256, 72); k.fillStyle = '#b3141a'; k.font = `800 50px ${FONT}`; k.textAlign = 'center'; k.fillText('TẬP LÁI', 128, 54); const face = new THREE.MeshStandardMaterial({ map: tex(c), roughness: .4 }), side = new THREE.MeshStandardMaterial({ color: '#f5c518', roughness: .4 });
  add(new THREE.BoxGeometry(.56, .15, .16), [side, side, side, side, face, face], 0, 1.555, .45);
  return { g, amber, ears };
}
const wheelSpots = () => [[CAR.half, CAR.wb], [-CAR.half, CAR.wb], [CAR.half, 0], [-CAR.half, 0]];
/* xe của sân đậu trước nhà điều hành: [x, z, góc, màu sơn] */
export function parkCars(scene, list) {
  const W = wheelGeo(), off = { value: new THREE.Vector2() }, M = new THREE.Matrix4(), T = new THREE.Matrix4(), n = list.length * 4, parts = [[W.tire, W.mTire], [W.rim, W.mRim], [W.barrel, W.mDark]].map(([g, m]) => { const o = new THREE.InstancedMesh(g, m, n); o.frustumCulled = false; scene.add(o); return o; });
  list.forEach(([x, z, r, color], i) => { const root = new THREE.Group(), { g } = shell(color, off); g.scale.set(FX, 1, FZ); g.position.z = REAR * FZ - CAR.rear; root.add(g); root.position.set(x, 0, z); root.rotation.y = r; root.updateMatrixWorld(); g.children[0].castShadow = g.children[1].castShadow = true; scene.add(root);
    wheelSpots().forEach(([wx, wz], k) => { T.makeRotationY(wx > 0 ? 0 : PI).setPosition(wx, .31, wz); M.multiplyMatrices(root.matrixWorld, T); parts[0].setMatrixAt(i * 4 + k, M); parts[2].setMatrixAt(i * 4 + k, M); T.multiply(new THREE.Matrix4().makeTranslation(CAR.tireW * .32, 0, 0)); M.multiplyMatrices(root.matrixWorld, T); parts[1].setMatrixAt(i * 4 + k, M); }); });
}

/* ---- khoang lái ---- */
/* vân nhựa sần và vải */
function grain(size, amp) { const [c, g] = canvas(128, 128), d = g.createImageData(128, 128), n = new Float32Array(16384).map(() => Math.random()), at = (x, y) => (n[((y + 128) % 128) * 128 + (x + 128) % 128] + n[((y + 129) % 128) * 128 + (x + 128) % 128] + n[((y + 128) % 128) * 128 + (x + 129) % 128]); for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) { const i = (y * 128 + x) * 4; d.data[i] = 128 + (at(x + 1, y) - at(x - 1, y)) * amp; d.data[i + 1] = 128 + (at(x, y + 1) - at(x, y - 1)) * amp; d.data[i + 2] = 250; d.data[i + 3] = 255; } g.putImageData(d, 0, 0); const t = tex(c, false); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(size, size); return t; }
function buildCab(cab, body) {
  const add = (g, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, to = cab) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.receiveShadow = true; to.add(o); return o; }, box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const plastic = grain(3, 22), fabric = grain(5, 55), std = (color, roughness, normalMap = null, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, normalMap, ...o });
  const dark = std('#55524d', .8, plastic), mid = std('#77756f', .85, plastic), trim = std('#8f959a', .35, null, { metalness: .75 }), gloss = std('#0a0b0c', .12), seatM = std('#6d6a64', .95, fabric), liner = std('#c4c0b6', 1, fabric, { side: THREE.DoubleSide }), black = std('#0d0e0f', .7, null, { side: THREE.DoubleSide });
  /* nắp máy và cốp nhìn từ trong xe */
  add(loft(stations(NOSE, 1.9, 44), HR, hullAt, true, false), body); add(loft(stations(-.55, TAIL, 16), HR, hullAt, true, false), body); add(box(1.42, .02, .2), black, 0, .955, 2.03, -.1);
  /* táp lô: kéo dài một mặt cắt dọc từ trái sang phải */
  const prof = new THREE.Shape(); prof.moveTo(2.04, .4); prof.lineTo(2.04, .948); prof.quadraticCurveTo(1.8, .972, 1.66, .957); prof.quadraticCurveTo(1.585, .945, 1.578, .9); prof.lineTo(1.6, .845); prof.lineTo(1.575, .8); prof.quadraticCurveTo(1.56, .72, 1.64, .58); prof.lineTo(1.75, .4);
  add(new THREE.ExtrudeGeometry(prof, { depth: 1.5, bevelEnabled: false, curveSegments: 14 }).translate(0, 0, -.75).rotateY(-PI / 2), std('#5d5a55', .8, grain(26, 20), { side: THREE.DoubleSide }));
  add(box(1.5, .016, .012), trim, 0, .84, 1.592);
  /* cửa gió */
  for (const x of [-.66, -.155, .155, .66]) { add(box(.17, .066, .02), gloss, x, .888, 1.575); for (let i = 0; i < 4; i++) add(box(.15, .004, .012), trim, x, .866 + i * .014, 1.565, .5); }
  /* màn hình giữa */
  const [mc, mg] = canvas(512, 288); { const k = mg.createLinearGradient(0, 0, 512, 288); k.addColorStop(0, '#12263a'); k.addColorStop(1, '#0a1119'); mg.fillStyle = k; mg.fillRect(0, 0, 512, 288); mg.fillStyle = '#eaf2f8'; mg.font = `800 74px ${FONT}`; mg.fillText('FM 91,0', 40, 120); mg.font = `700 30px ${FONT}`; mg.fillStyle = '#8fb3cc'; mg.fillText('Giao thông', 42, 168); mg.fillStyle = '#2f79b5'; mg.fillRect(42, 214, 428, 6); mg.fillStyle = '#eaf2f8'; mg.beginPath(); mg.arc(230, 217, 11, 0, 7); mg.fill(); }
  const mt = tex(mc); add(box(.27, .165, .022), gloss, 0, .985, 1.605, -.12); add(new THREE.PlaneGeometry(.25, .142), new THREE.MeshStandardMaterial({ map: mt, emissiveMap: mt, emissive: '#fff', emissiveIntensity: .55, roughness: .2 }), 0, .985, 1.592, -.12 + 0, PI);
  /* cụm đồng hồ: số tốc độ và số đang gài là số thật của xe */
  const hood = new THREE.Shape(); hood.absellipse(0, 0, .197, .114, 0, PI, false); hood.absellipse(0, 0, .183, .1, PI, 0, true);
  add(new THREE.ExtrudeGeometry(hood, { depth: .17, bevelEnabled: true, bevelSize: .004, bevelThickness: .004, curveSegments: 26 }), std('#4d4a46', .8, grain(26, 20)), .36, .965, 1.5);
  const [gc, gg] = canvas(768, 288), gt = tex(gc), cluster = add(new THREE.PlaneGeometry(.342, .128), new THREE.MeshStandardMaterial({ map: gt, emissiveMap: gt, emissive: '#fff', emissiveIntensity: .8, roughness: .25 }), .36, .985, 1.6, .3, PI); let shown = '';
  const gauge = (kmh, gear, gas) => {
    const key = kmh + gear + Math.round(gas * 8); if (key === shown) return; shown = key; const g = gg; g.fillStyle = '#07090b'; g.fillRect(0, 0, 768, 288);
    const dial = (cx, max, step, v, unit) => { const A = t => PI * (.8 + 1.4 * t); g.lineWidth = 5; g.strokeStyle = '#3d6f95'; g.beginPath(); g.arc(cx, 158, 118, A(0), A(1)); g.stroke(); g.strokeStyle = '#e9eff3'; g.fillStyle = '#cfd9e0'; g.font = `700 21px ${FONT}`; g.textAlign = 'center'; for (let i = 0; i <= max; i += step) { const a = A(i / max), c = Math.cos(a), s = Math.sin(a); g.lineWidth = 4; g.beginPath(); g.moveTo(cx + c * 114, 158 + s * 114); g.lineTo(cx + c * 98, 158 + s * 98); g.stroke(); g.fillText(i, cx + c * 78, 166 + s * 78); } const a = A(Math.min(1, v / max)); g.strokeStyle = '#ff4a2e'; g.lineWidth = 7; g.beginPath(); g.moveTo(cx - Math.cos(a) * 14, 158 - Math.sin(a) * 14); g.lineTo(cx + Math.cos(a) * 100, 158 + Math.sin(a) * 100); g.stroke(); g.fillStyle = '#20262b'; g.beginPath(); g.arc(cx, 158, 16, 0, 7); g.fill(); g.fillStyle = '#7f929f'; g.font = `700 18px ${FONT}`; g.fillText(unit, cx, 222); };
    dial(140, 8, 1, .8 + gas * 2.6 + kmh / 40, 'x1000'); dial(628, 180, 20, kmh, 'km/h'); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = `800 92px ${FONT}`; g.fillText(kmh, 384, 172); g.font = `700 24px ${FONT}`; g.fillStyle = '#8fb3cc'; g.fillText('km/h', 384, 202); g.font = `800 50px ${FONT}`; g.fillStyle = gear === 'R' ? '#ff8d5c' : '#7fe08d'; g.fillText(gear, 384, 90); gt.needsUpdate = true;
  };
  /* bệ giữa, cần số */
  add(box(.24, .28, 1.0), mid, 0, .5, 1.12); add(box(.2, .012, .62), gloss, 0, .645, 1.3); add(new THREE.CylinderGeometry(.014, .02, .12, 10), trim, 0, .7, 1.27, -.2); add(new THREE.CapsuleGeometry(.026, .05, 6, 14), dark, 0, .785, 1.25, -.2);
  /* sàn, cánh cửa, cột, trần */
  add(box(1.58, .02, 3), std('#1d1e20', 1, fabric), 0, .3, .8); add(box(1.5, .6, .02), dark, 0, .55, 1.98);
  const tube = (a, b, r, m, flat = .6) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), o = add(new THREE.CylinderGeometry(r * .85, r, A.distanceTo(B), 14).scale(1, 1, flat), m); o.position.copy(A).lerp(B, .5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()); return o; };
  for (const s of [-1, 1]) {
    add(box(.05, .62, 2.5), mid, s * .79, .64, .85); add(new THREE.CapsuleGeometry(.036, 2.6, 6, 12).rotateX(PI / 2).scale(1.2, .75, 1), dark, s * .755, .95, .8); add(box(.09, .035, .5), dark, s * .73, .76, .95); add(box(.012, .02, .15), trim, s * .752, .85, 1.3);
    tube([s * .735, .945, 2.06], [s * .575, 1.385, 1.17], .04, mid); tube([s * .575, 1.385, 1.2], [s * .56, 1.4, .1], .036, liner); tube([s * .75, .95, .44], [s * .585, 1.395, .36], .05, mid); tube([s * .7, .97, -.5], [s * .55, 1.39, .02], .07, mid, .8);
  }
  add(box(1.17, .03, 1.24), liner, 0, 1.425, .6); add(new THREE.CapsuleGeometry(.022, 1.06, 6, 10).rotateZ(PI / 2), liner, 0, 1.395, 1.19); for (const x of [-.3, .3]) add(box(.44, .012, .15), liner, x, 1.392, 1.1, .12);
  const seat = (x, z, w) => { add(new THREE.CapsuleGeometry(.085, .42, 8, 18).scale(w / .2, 1, 1), seatM, x, .76, z, -.2).scale.x = .85; add(box(w, .14, .5), seatM, x, .45, z + .28); };
  seat(-.36, .58, .24); add(new THREE.CapsuleGeometry(.055, .13, 8, 14).rotateZ(PI / 2), seatM, -.36, 1.16, .48); add(box(1.25, .55, .14), seatM, 0, .74, -.42, -.25); add(box(1.25, .14, .5), seatM, 0, .45, -.12);
  /* vô lăng ba chấu */
  const wheel = new THREE.Group(), tilt = new THREE.Group(); tilt.position.set(.36, .79, 1.47); tilt.rotation.x = .42; tilt.add(wheel); cab.add(tilt); const leather = std('#2c2d2f', .5, grain(5, 26)), W = (g, m, ...p) => add(g, m, ...p, ...Array(6 - p.length).fill(0), wheel);
  W(new THREE.TorusGeometry(.18, .0155, 14, 60), leather); W(new THREE.SphereGeometry(.066, 24, 14).scale(1.12, .95, .42), leather, 0, -.004, -.008);
  for (const a of [.06, PI - .06]) { W(box(.12, .042, .016), leather, Math.cos(a) * .115, Math.sin(a) * .115, 0, 0, 0, a); W(box(.05, .022, .02), gloss, Math.cos(a) * .1, Math.sin(a) * .1, -.004, 0, 0, a); } W(box(.05, .12, .014), leather, 0, -.115, 0); W(box(.022, .11, .018), trim, 0, -.12, -.002); W(new THREE.TorusGeometry(.017, .003, 8, 24), trim, 0, 0, -.037);
  W(box(.03, .034, .034), std('#e8b23a', .6, null, { emissive: '#e8b23a', emissiveIntensity: .22 }), 0, .18, 0);                      // dấu vàng ở đỉnh vô lăng để biết đang lệch bao nhiêu
  return { wheel, gauge };
}

export function buildCar(color = '#cdd2d6') {
  const root = new THREE.Group(), cab = new THREE.Group(), lamps = { value: new THREE.Vector2() }, { g: out, amber, ears } = shell(color, lamps); root.add(out, cab); for (const g of [out, cab]) { g.scale.set(FX, 1, FZ); g.position.z = REAR * FZ - CAR.rear; }
  const { wheel, gauge } = buildCab(cab, shellPaint(color, true, lamps)), P = wheelGeo(), hubs = [], wheels = wheelSpots().map(([x, z]) => {
    const pivot = new THREE.Group(), spin = new THREE.Group(), s = Math.sign(x); pivot.position.set(x, .31, z); pivot.add(spin); root.add(pivot); hubs.push(pivot);
    for (const [g, m, dx] of [[P.tire, P.mTire, 0], [P.rim, P.mRim, .32], [P.barrel, P.mDark, 0], [P.disc, P.mDark, .1], [P.cap, P.mRim, .47]]) { const o = new THREE.Mesh(g, m); o.position.x = s * dx * CAR.tireW; if (s < 0) o.rotation.y = PI; spin.add(o); }
    return { pivot, spin };
  });
  /* bóng nắng của xe do khối vỏ này đổ, góc nhìn nào cũng có; bóng sát gầm là một vệt mờ */
  const caster = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide }); for (const g of [out.children[0].geometry, out.children[1].geometry]) { const o = new THREE.Mesh(g, caster); o.scale.copy(out.scale); o.position.copy(out.position); o.castShadow = true; root.add(o); }
  const [bc, bg] = canvas(128, 256); Object.assign(bg, { shadowColor: '#000', shadowBlur: 26, shadowOffsetX: 200 }); bg.fillRect(26 - 200, 24, 76, 208); const under = new THREE.Mesh(new THREE.PlaneGeometry(CAR.b * 1.55, CAR.a * 1.2).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ map: tex(bc), transparent: true, opacity: .8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8 })); under.position.set(0, .02, (CAR.front - CAR.rear) / 2); root.add(under);
  for (const g of [out, ...hubs, under]) g.traverse(o => o.layers.set(1)); cab.traverse(o => o.layers.set(2)); for (const o of ears) o.layers.set(EARS);

  root.rotation.order = 'YXZ';
  let spun = 0;
  return {
    root, cab, eye: fit(.36, 1.2, .98),
    sync(c, dt, night) {
      const hr = height(c.x, c.y), hf = height(c.x + Math.cos(c.h) * CAR.wb, c.y + Math.sin(c.h) * CAR.wb), lit = c.blink;
      root.position.set(c.x, hr, -c.y); root.rotation.y = c.h + PI / 2; root.rotation.x = -Math.atan2(hf - hr, CAR.wb);
      for (const k of ['L', 'R']) amber[k].emissiveIntensity = lit && (c.haz || c.sig === k) ? 5 : 0;
      lamps.value.set(night ? 6 : .25, (c.brk ? 3.2 : 0) + (night ? .9 : .12)); gauge(Math.round(Math.abs(c.v) * 3.6), c.gear, c.gas || 0);
      wheel.rotation.z = -c.steer * PI / 180; spun += c.v * dt / .31;
      wheels.forEach((w, i) => { if (i < 2) w.pivot.rotation.y = wheelAngle(c.steer); w.spin.rotation.x = spun; });
    },
  };
}

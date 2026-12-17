/* Dựng cánh đồng hoa: đồi cỏ, đường đất hai vệt bánh xe, hoa nở kín hai bên đường (mỗi đoạn một loài),
   thảm hoa trải xa tới chân núi, cây cô đơn có xích đu, hàng rào gỗ, ghế đá, mây, bướm và đom đóm. */
import * as THREE from 'three';
import { GEO, mat, Chunks, vary } from './build.js';
import { height, noise, rng, EDGES, ROADS, SPUR_ENDS, NODE_POS, roadDist, roadsNear, PLAZAS, JUNC_R, nearestEdge, THEMES, HILL, PLACES } from './map.js';

const PI = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z);
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const r = rng(5281);
const pick = a => a[Math.floor(r() * a.length)];
const U = { uTime: { value: 0 }, uRider: { value: new THREE.Vector3(0, -999, 0) } };
/* mùa và thời tiết: weather.js đổi các giá trị này, mọi vật liệu cùng đọc chung
   uWind: độ mạnh gió · uTint: nhân màu cỏ · uSnow: tuyết phủ · uAutumn: lá vàng đỏ · uWinter: cây trơ, hoa héo */
export const NATURE = { uWind: { value: 1 }, uTint: { value: new THREE.Color(1, 1, 1) }, uSnow: { value: 0 }, uAutumn: { value: 0 }, uWinter: { value: 0 } };
const NATURE_HEAD = 'uniform float uWind, uSnow, uAutumn, uWinter;\nuniform vec3 uTint;\n';
const natureUniforms = sh => Object.assign(sh.uniforms, NATURE);
/* đồ vật (gỗ, cột) và tán lá: tuyết đọng mặt trên; lá thì đổi màu theo mùa */
function seasonal(m, leaf) {
  m.onBeforeCompile = sh => {
    natureUniforms(sh);
    sh.vertexShader = 'varying vec3 vWN;\nvarying vec3 vWP;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.)).xyz;\nvWN = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader = NATURE_HEAD + 'varying vec3 vWN;\nvarying vec3 vWP;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      ${leaf ? `{ float h = fract(sin(dot(floor(vWP.xz * .7), vec2(12.99, 78.23))) * 43758.5);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.86, .36, .08), vec3(.97, .76, .2), h), uAutumn * .85);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.4, .36, .31), uWinter * .7); }` : ''}
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.93, .95, 1.), uSnow * smoothstep(.35, .8, vWN.y));`);
  };
  return m;
}

/* ---------- vẽ hoa trên canvas: mỗi loài 4 kiểu, xếp thành một dải ảnh ---------- */
const stem = (g, x0, y0, x1, y1, w, col, bend = 0) => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo((x0 + x1) / 2 + bend, (y0 + y1) / 2, x1, y1); g.stroke(); };
const leaf = (g, x, y, len, wid, ang, col) => { g.save(); g.translate(x, y); g.rotate(ang); g.fillStyle = col; g.beginPath(); g.ellipse(len / 2, 0, len / 2, wid / 2, 0, 0, PI * 2); g.fill(); g.restore(); };
const dot = (g, x, y, rr, col) => { g.fillStyle = col; g.beginPath(); g.arc(x, y, rr, 0, PI * 2); g.fill(); };
function bloom(g, x, y, rr, n, pc, cc, rot = 0, sx = 1) {
  g.save(); g.translate(x, y); g.scale(sx, 1);
  for (let i = 0; i < n; i++) { g.save(); g.rotate(rot + i / n * PI * 2); g.fillStyle = Array.isArray(pc) ? pc[i % pc.length] : pc; g.beginPath(); g.ellipse(rr * .55, 0, rr * .48, rr * .2, 0, 0, PI * 2); g.fill(); g.restore(); }
  if (cc) dot(g, 0, 0, rr * .28, cc);
  g.restore();
}
const P = (R, a) => a[Math.floor(R() * a.length)];
const DRAW = {
  cai(g, v, R) {
    for (let k = 0; k < 7; k++) {
      const x0 = 128 + (R() - .5) * 70, x1 = x0 + (R() - .5) * 80, y1 = 40 + R() * 70;
      stem(g, x0, 256, x1, y1, 3, '#5f9a3a', (R() - .5) * 30);
      leaf(g, x0 + (x1 - x0) * .2, 210 - R() * 40, 34, 12, -PI / 2 - .6 - R() * .5, '#6aa63f');
      for (let i = 0; i < 30; i++) dot(g, x1 + (R() - .5) * 50, y1 + (R() - .5) * 36, 5 + R() * 4.5, P(R, ['#f7dc3c', '#efca1e', '#fae86a']));
    }
  },
  tgm(g, v, R) {
    for (let k = 0; k < 7; k++) {
      const x0 = 128 + (R() - .5) * 60, x1 = x0 + (R() - .5) * 90, y1 = 60 + R() * 70;
      stem(g, x0, 256, x1, y1, 3, '#b54a5e', (R() - .5) * 40);
      leaf(g, (x0 + x1) / 2, 180 - R() * 40, 26, 22, -PI / 2 + (R() - .5) * 2, '#5d9a42');
      for (let i = 0; i < 34; i++) dot(g, x1 + (R() - .5) * 48, y1 + (R() - .5) * 34, 4.5 + R() * 3.5, P(R, v < 2 ? ['#fff3f7', '#f8c9da', '#f2a6c4'] : ['#f2a6c4', '#e9809f', '#fbd9e6']));
    }
  },
  huong(g, v, R) {
    const hx = 128 + (R() - .5) * 30, hy = 60 + R() * 20, s = .82 + R() * .18;
    stem(g, 128, 256, hx, hy + 30, 10, '#5c8f34', (R() - .5) * 30);
    for (let i = 0; i < 4; i++) leaf(g, 128 + (hx - 128) * (i / 4), 230 - i * 38, 50, 24, (i % 2 ? -PI + .5 : -.5) - R() * .3, P(R, ['#4f8a30', '#5c9a38']));
    bloom(g, hx, hy, 74 * s, 22, ['#f7c32c', '#f3b21f'], null, R(), v === 3 ? .7 : 1);
    bloom(g, hx, hy, 56 * s, 16, '#fad24a', null, R(), v === 3 ? .7 : 1);
    g.save(); g.translate(hx, hy); g.scale(v === 3 ? .7 : 1, 1); dot(g, 0, 0, 19 * s, '#6b3f1f');
    for (let i = 0; i < 30; i++) { const a = R() * PI * 2, d = R() * 16 * s; dot(g, Math.cos(a) * d, Math.sin(a) * d, 2, '#3d220e'); }
    g.restore();
  },
  cuc(g, v, R) {
    for (let k = 0; k < 6; k++) {
      const x0 = 128 + (R() - .5) * 60, x1 = x0 + (R() - .5) * 110, y1 = 80 + R() * 90;
      stem(g, x0, 256, x1, y1, 2.5, '#6fa246', (R() - .5) * 30);
      if (k % 2) leaf(g, x0, 220, 30, 8, -PI / 2 - .4, '#79ad4c');
      bloom(g, x1, y1, 46 + R() * 12, 16, '#ffffff', '#f2c230', R());
    }
  },
  oai(g, v, R) {
    for (let k = 0; k < 10; k++) {
      const x0 = 128 + (R() - .5) * 40, x1 = 128 + (k - 4.5) * 20 + (R() - .5) * 10, y1 = 30 + R() * 40;
      stem(g, x0, 256, x1, y1, 2.5, '#7d9a5e', (R() - .5) * 16);
      for (let i = 0; i < 12; i++) { const t = i / 12; dot(g, x1 + (x0 - x1) * t * .15 + (R() - .5) * 5, y1 + t * 80, 8 - t * 3.5, P(R, ['#8f6fd0', '#a98be0', '#7a5bbd', '#b49ae8'])); }
    }
  },
  coh(g, v, R) {
    for (let k = 0; k < 16; k++) { const x0 = 128 + (R() - .5) * 120; stem(g, x0, 256, x0 + (R() - .5) * 60, 130 + R() * 60, 2, P(R, ['#7fa35a', '#8fb36a']), (R() - .5) * 30); }
    for (let k = 0; k < 6; k++) {
      const x = 128 + (R() - .5) * 150, y = 60 + R() * 60;
      stem(g, x, y + 60, x + (R() - .5) * 10, y, 2, '#c58aa0');
      for (let i = 0; i < 40; i++) dot(g, x + (R() - .5) * 44, y + (R() - .5) * 80, 5 + R() * 6, P(R, ['#f4b6c8', '#eaa0b8', '#f9d2de', '#e58fab']));
    }
  },
  daq(g, v, R) {
    for (let k = 0; k < 30; k++) leaf(g, 128 + (R() - .5) * 180, 130 + R() * 120, 44, 22, R() * PI * 2, P(R, ['#3f7a2e', '#4f8a38', '#5a963e']));
    for (let k = 0; k < 6; k++) {
      const x = 128 + (R() - .5) * 170, y = 50 + R() * 100;
      stem(g, x, y + 50, x, y, 3, '#4f8a38');
      bloom(g, x, y, 44 + R() * 12, 12, ['#f6b21f', '#f8c43a'], '#b8651f', R());
    }
  },
  mix(g, v, R) {
    const pal = [['#e23d3d', '#c62a2a'], ['#f59a2a', '#f2c230'], ['#f07aa8', '#d94f86'], ['#9a63d8', '#7a45b8']][v];
    for (let k = 0; k < 5; k++) {
      const x0 = 128 + (R() - .5) * 60, x1 = x0 + (R() - .5) * 100, y1 = 70 + R() * 70, c = pal[k % 2];
      leaf(g, x0, 240, 70, 16, -PI / 2 + (R() - .5) * .8, '#5d9a42');
      stem(g, x0, 256, x1, y1 + 14, 4, '#4f8a38', (R() - .5) * 20);
      g.fillStyle = c; g.beginPath(); g.ellipse(x1, y1, 22, 30, 0, 0, PI * 2); g.fill();
      g.beginPath(); g.ellipse(x1 - 15, y1 - 6, 13, 26, -.3, 0, PI * 2); g.fill(); g.beginPath(); g.ellipse(x1 + 15, y1 - 6, 13, 26, .3, 0, PI * 2); g.fill();
      dot(g, x1, y1 - 6, 5, 'rgba(255,255,255,.35)');
    }
  },
  wild(g, v, R) {                                   // hoa dại mọc lẫn trong cỏ: anh túc đỏ, cúc xanh, cúc trắng, mao lương vàng
    for (let k = 0; k < 12; k++) { const x0 = 128 + (R() - .5) * 130; stem(g, x0, 256, x0 + (R() - .5) * 70, 120 + R() * 110, 2.5, P(R, ['#6fa23f', '#7fb84a', '#5d9a36']), (R() - .5) * 40); }
    for (let k = 0; k < 4; k++) {
      const x = 128 + (R() - .5) * 150, y = 70 + R() * 90;
      stem(g, x, 256, x + (R() - .5) * 20, y, 2.5, '#5d9a36', (R() - .5) * 20);
      if (v === 0) { bloom(g, x, y, 40, 4, ['#e8202a', '#f2382c'], '#2a1a1a', R()); }
      else if (v === 1) { bloom(g, x, y, 34, 9, ['#3f6ff0', '#5b8cff'], '#2a2a6a', R()); }
      else if (v === 2) { bloom(g, x, y, 32, 14, '#ffffff', '#f6c21a', R()); }
      else { bloom(g, x, y, 28, 5, ['#ffd21a', '#ffe14a'], '#e0a010', R()); }
    }
  },
  grass(g, v, R) {
    for (let k = 0; k < 22; k++) { const x0 = 128 + (R() - .5) * 140; stem(g, x0, 256, x0 + (R() - .5) * 90, 60 + R() * 150, 3, P(R, ['#6f9a3f', '#7fae4a', '#5d8a36', '#8cb85a']), (R() - .5) * 50); }
  },
};
function atlas(name) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const g = c.getContext('2d');
  for (let v = 0; v < 4; v++) { g.save(); g.translate(v * 256, 0); g.beginPath(); g.rect(4, 0, 248, 256); g.clip(); DRAW[name](g, v, rng(900 + v * 131 + name.length * 17 + name.charCodeAt(0))); g.restore(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
/* vật liệu hoa: đung đưa theo gió, ngả ra khi xe đi qua; mỗi bông lấy một trong 4 kiểu trong dải ảnh */
function flowerMat(tex, a2c) {
  const m = new THREE.MeshLambertMaterial({ map: tex, alphaTest: .45, alphaToCoverage: a2c });
  m.onBeforeCompile = sh => {
    sh.uniforms.uTime = U.uTime; sh.uniforms.uRider = U.uRider; natureUniforms(sh);
    sh.vertexShader = NATURE_HEAD + 'uniform float uTime;\nuniform vec3 uRider;\nattribute float aVar;\n' + sh.vertexShader
      .replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_MAP\nvMapUv.x = (vMapUv.x + aVar) * .25;\n#endif')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 ip = instanceMatrix[3].xyz;
        float hk = position.y * position.y;
        float sw = (sin(uTime * 1.7 * (.7 + uWind * .3) + ip.x * .13 + ip.z * .09) * .1 + sin(uTime * 3.3 + ip.x * .7 + ip.z * .4) * .035) * uWind + (uWind - 1.) * .05;
        vec2 wv = vec2(sw, sw * .45);
        vec2 dd = ip.xz - uRider.xz; float dl = length(dd);
        if (dl < 1.7 && abs(ip.y - uRider.y) < 3.) wv += normalize(dd + 1e-4) * (1.7 - dl) * .6;
        float s2 = dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz);
        transformed += transpose(mat3(instanceMatrix)) * vec3(wv.x, 0., wv.y) / s2 * hk;
        transformed.y -= length(wv) * hk * .2 / sqrt(s2);
        transformed.y *= 1. - uWinter * .45;`);
    sh.fragmentShader = NATURE_HEAD + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      { float l = dot(diffuseColor.rgb, vec3(.3, .59, .11));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(l) * vec3(1.15, .92, .62), uAutumn * .4);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.9, .93, .98), uWinter * .55); }`);
  };
  return m;
}
/* hai mặt phẳng cắt chéo, mỗi mặt dựng cả hai chiều (để khỏi bị tối mặt sau), gốc ở chân, pháp tuyến hướng lên để sáng đều */
const QUAD = (() => {
  const a = new THREE.PlaneGeometry(1, 1).translate(0, .5, 0), b = a.clone().rotateY(PI / 2);
  const g = new THREE.BufferGeometry(), pos = [], uv = [], idx = [];
  [a, b].forEach((q, k) => {
    pos.push(...q.attributes.position.array); uv.push(...q.attributes.uv.array);
    const ix = Array.from(q.index.array, i => i + k * 4); idx.push(...ix);
    for (let i = 0; i < ix.length; i += 3) idx.push(ix[i], ix[i + 2], ix[i + 1]);
  });
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(8).fill([0, 1, 0]).flat(), 3)); g.setIndex(idx);
  return g;
})();


/* ---------- vân chi tiết cho đất và đường: vẽ bằng canvas, dán theo tọa độ thế giới (không cần uv) ---------- */
function canvasTex(size, draw) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'); draw(g, size, rng(size + 7));
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.colorSpace = THREE.NoColorSpace;
  return t;
}
// giá trị quanh 128 (xám giữa): nhân vào màu đỉnh nên sáng hơn/tối hơn nhưng giữ sắc
const GRASS_TEX = canvasTex(512, (g, n, R) => {
  g.fillStyle = 'rgb(128,128,128)'; g.fillRect(0, 0, n, n);
  for (let i = 0; i < 9000; i++) {
    const x = R() * n, y = R() * n, l = 3 + R() * 9, a = -PI / 2 + (R() - .5) * 1.2, v = 95 + R() * 75, gg = v + (R() - .3) * 20;
    g.strokeStyle = `rgb(${v | 0},${Math.min(255, gg) | 0},${(v * .85) | 0})`; g.lineWidth = .8 + R() * 1.2;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(70,80,50,${.08 + R() * .12})`; g.beginPath(); g.arc(R() * n, R() * n, 4 + R() * 16, 0, PI * 2); g.fill(); }
});
const DIRT_TEX = canvasTex(512, (g, n, R) => {
  g.fillStyle = 'rgb(128,128,128)'; g.fillRect(0, 0, n, n);
  for (let i = 0; i < 400; i++) { const v = 100 + R() * 60; g.fillStyle = `rgba(${v | 0},${(v * .97) | 0},${(v * .9) | 0},.35)`; g.beginPath(); g.ellipse(R() * n, R() * n, 6 + R() * 22, 4 + R() * 12, R() * 3, 0, PI * 2); g.fill(); }
  for (let i = 0; i < 7000; i++) {                       // sỏi nhỏ: chấm sáng có bóng tối ở dưới
    const x = R() * n, y = R() * n, r = .6 + R() * R() * 3.2, v = 140 + R() * 90;
    g.fillStyle = 'rgba(60,55,45,.45)'; g.beginPath(); g.arc(x + .6, y + .8, r, 0, PI * 2); g.fill();
    g.fillStyle = `rgb(${v | 0},${(v * .96) | 0},${(v * .88) | 0})`; g.beginPath(); g.arc(x, y, r, 0, PI * 2); g.fill();
  }
  for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(80,70,55,.25)'; g.lineWidth = 1 + R() * 2; g.beginPath(); const x = R() * n, y = R() * n; g.moveTo(x, y); g.bezierCurveTo(x + 20, y + R() * 30, x + 40, y - 10, x + 60 + R() * 40, y + R() * 20); g.stroke(); }
});
/* vật liệu Lambert màu theo đỉnh, nhân thêm vân chi tiết ở hai cỡ để không lộ ô lặp; xa thì mờ dần vân */
function detailMat(tex, scale, amt, snowAmt = 1) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = sh => {
    sh.uniforms.uDet = { value: tex }; natureUniforms(sh);
    sh.vertexShader = 'varying vec3 vWP;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.)).xyz;');
    sh.fragmentShader = NATURE_HEAD + 'uniform sampler2D uDet;\nvarying vec3 vWP;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      { float fd = clamp(1. - length(vWP - cameraPosition) / 160., 0., 1.);
        vec3 d1 = texture2D(uDet, vWP.xz * ${scale.toFixed(4)}).rgb * 2.;
        vec3 d2 = texture2D(uDet, vWP.xz * ${(scale * .23).toFixed(4)} + .37).rgb * 2.;
        vec3 d = mix(vec3(1.), d1 * mix(vec3(1.), d2, .5), ${amt.toFixed(2)} * (.35 + .65 * fd));
        diffuseColor.rgb *= d * uTint;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.92, .94, .98), uSnow * ${snowAmt.toFixed(2)} * (.8 + .2 * d1.r)); }`);
  };
  return m;
}

/* ---------- cây, đồ gỗ ---------- */
const blockers = [];
const blockAt = (x, z, hw, y0, y1) => blockers.push({ x, z, ry: 0, hw, hd: hw, y0, y1 });
function roundTree(ch, x, z, s = 1, leafC = null) {
  const y = height(x, z), B = ch.at(x, z), L = ch.at(x, z, 'leaf'), h = (2.6 + r() * 1.6) * s;
  B.add(GEO.cyl, mat(x, y + h / 2 - .3, z, .25 * s, h + .6, .25 * s), '#6b4a32');
  const col = leafC || pick(['#4f9a38', '#62a842', '#3f8a33', '#74b44c']);
  blockAt(x, z, 2 * s, y + h + .2 * s, y + h + 3.6 * s);
  for (let i = 0; i < 4; i++) L.add(GEO.ico1, mat(x + (r() - .5) * 1.8 * s, y + h + (1 + r() * 1.5) * s, z + (r() - .5) * 1.8 * s, (1.6 + r()) * s, (1.4 + r() * .8) * s, (1.6 + r()) * s, r() * 3), vary(col, r, .1));
}
function poplar(ch, x, z) {                     // cây dáng thon cao, trồng thành hàng
  const y = height(x, z), B = ch.at(x, z), L = ch.at(x, z, 'leaf'), h = 9 + r() * 3;
  B.add(GEO.cyl, mat(x, y + 1.5, z, .2, 3.4, .2), '#6b4a32');
  L.add(GEO.ico1, mat(x, y + 2.5 + h / 2, z, 1.6, h / 2, 1.6, r() * 3), vary('#4f8f3a', r, .08));
  blockAt(x, z, 1.7, y + 2.5, y + 3 + h);
}

/* ---------- cảnh chính ---------- */
export function buildWorld(scene, { mobile }) {
  blockers.length = 0;
  const mats = {
    solid: seasonal(new THREE.MeshLambertMaterial({ vertexColors: true }), false),
    leaf: seasonal(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), true),
    win: new THREE.MeshLambertMaterial({ vertexColors: true }),
    road: detailMat(DIRT_TEX, .45, .9, .6),
  };
  const ch = new Chunks(160);
  const BAND = mobile ? 11 : 16;

  /* ---------- mặt đất: cỏ, dưới chân hoa ngả màu hoa, xa xa là những thảm hoa lớn ---------- */
  const grassA = new THREE.Color('#74c440'), grassB = new THREE.Color('#4fa036'), dryC = new THREE.Color('#b4c95a'), mtn = new THREE.Color('#5a8a52');
  const carpetC = {}; for (const k in THEMES) carpetC[k] = new THREE.Color(THEMES[k].carpet);
  function carpetK(x, z, d) {
    const n = noise(x * .008 + 3, z * .008 - 2);
    const far = smooth(.48, .6, n) * (1 - smooth(220, 340, d)) * .92;
    return Math.max(d < BAND + 2 ? .22 * (1 - smooth(BAND - 4, BAND + 2, d)) : 0, far);   // gần đường: đất cỏ xanh giữa các gốc hoa
  }
  /* thửa ruộng hoa nhiều màu xếp liền nhau phủ cả đồng bằng, có luống chạy dọc thửa; trả về [màu, độ đậm] */
  const PARCEL = ['#f2d02a', '#e8473a', '#9c7fd0', '#f49ac1', '#ffffff', '#f08a2a', '#e79bc0', '#f6b21f', '#c45cc8', '#ff6f61'].map(c => new THREE.Color(c));
  const hash2 = (a, b) => { const v = Math.sin(a * 91.7 + b * 47.3) * 43758.5; return v - Math.floor(v); };
  function parcel(x, z) {
    const reg = Math.floor(x / 420) * 7 + Math.floor(z / 420), ang = (hash2(reg, 3) - .5) * 1.2, ca = Math.cos(ang), sa = Math.sin(ang);
    const u = x * ca - z * sa, v = x * sa + z * ca, cu = Math.floor(u / 95), cv = Math.floor(v / 48), h = hash2(cu, cv);
    if (h > .72) return null;                                   // thửa cỏ xanh xen giữa
    const rows = .82 + .18 * Math.abs(Math.sin(u * 1.6));          // luống hoa
    const edge = Math.min(u - cu * 95, (cu + 1) * 95 - u, v - cv * 48, (cv + 1) * 48 - v);   // bờ thửa là dải cỏ
    return [PARCEL[Math.floor(hash2(cu + 11, cv - 5) * PARCEL.length)], rows * smooth(1, 4, edge)];
  }
  function terrain(x0, x1, z0, z1, step, hole) {
    const nx = Math.round((x1 - x0) / step), nz = Math.round((z1 - z0) / step);
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, nx, nz).rotateX(-PI / 2).translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
    const p = g.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i); let h = height(x, z);
      if (hole && x > hole[0] && x < hole[1] && z > hole[2] && z < hole[3]) h -= 6;
      p.setY(i, h);
      const n = noise(x * .05, z * .05), n2 = noise(x * .17 + 9, z * .17);
      c.copy(grassA).lerp(grassB, n * .7).lerp(dryC, Math.max(0, n2 - .6) * 1.2);
      const rr = Math.hypot(x, z * 1.15), plain = 1 - smooth(1500, 1800, rr);
      if (!hole && rr < 1000) { const ne = nearestEdge(x, z), k = carpetK(x, z, ne.d); if (k > 0) c.lerp(carpetC[ne.e.theme], k * (.85 + n2 * .3));
        if (ne.d > 45) { const pc = parcel(x, z); if (pc) c.lerp(pc[0], pc[1] * .9 * smooth(45, 110, ne.d)); } }
      else if (plain > 0) { const pc = parcel(x, z); if (pc) c.lerp(pc[0], pc[1] * .9 * plain); }
      if (h > 20) c.lerp(mtn, Math.min(1, (h - 20) / 40));
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, hole ? detailMat(GRASS_TEX, .35, 0) : detailMat(GRASS_TEX, .35, .85)); m.receiveShadow = true; m.matrixAutoUpdate = false;
    return m;
  }
  const IN = [-900, 900, -780, 780];
  scene.add(terrain(IN[0], IN[1], IN[2], IN[3], mobile ? 6 : 4.5, null));
  scene.add(terrain(-3600, 3600, -3600, 3600, mobile ? 60 : 36, [IN[0] + 45, IN[1] - 45, IN[2] + 45, IN[3] - 45]));

  /* ---------- đường đất hai vệt bánh xe, giữa là dải cỏ ---------- */
  for (const e of EDGES) {
    const n = Math.ceil(e.len / 2), lift = .07 + e.i * .002, lanes = [[-.62, -.5, '#a9a46c'], [-.5, -.12, '#c2aa80'], [-.12, .12, '#8aa955'], [.12, .5, '#c2aa80'], [.5, .62, '#a9a46c']];   // mép cỏ lấn, hai vệt bánh, dải cỏ giữa
    let prev = null;
    for (let k = 0; k <= n; k++) {
      const t = k / n, p = e.curve.getPointAt(t), tg = e.curve.getTangentAt(t), y = height(p.x, p.z) + lift;
      const row = lanes.map(([a, b]) => [V(p.x - tg.z * e.w * a, y, p.z + tg.x * e.w * a), V(p.x - tg.z * e.w * b, y + (a === -.12 ? .02 : 0), p.z + tg.x * e.w * b)]);
      if (prev) lanes.forEach((ln, i) => ch.at(p.x, p.z, 'road').quad(prev[i][0], prev[i][1], row[i][1], row[i][0], vary(ln[2], r, .05)));
      prev = row;
    }
  }
  for (const id in NODE_POS) { const [x, z] = NODE_POS[id], r0 = id[0] === 'X' ? 7.5 : id[0] === 'J' ? JUNC_R + .9 : 3.4; ch.at(x, z, 'road').add(GEO.disc, mat(x, height(x, z) + .065, z, r0, 1, r0), '#cdb487'); }

  /* ---------- đồ vật bên đường: ghế, biển gỗ, hàng rào; giữ chỗ để hoa không mọc đè ---------- */
  const keep = PLAZAS.filter(p => p.r === JUNC_R).map(p => [p.x, p.z, JUNC_R + 1.2]);
  const free = (x, z) => keep.every(k => (k[0] - x) ** 2 + (k[1] - z) ** 2 > k[2] * k[2]);
  for (const pl of PLACES) {
    if (pl.id === 'doi') continue;
    const e = ROADS.find(e => e.theme === pl.id), t = .5, p = e.curve.getPointAt(t), tg = e.curve.getTangentAt(t);
    const side = 1, ox = -tg.z * side, oz = tg.x * side, ry = Math.atan2(-ox, -oz);
    // ghế gỗ quay ra đường
    const bx = p.x + ox * (3.6 / 2 + 1.4), bz = p.z + oz * (3.6 / 2 + 1.4), by = height(bx, bz), B = ch.at(bx, bz), T = mat(bx, by, bz, 1, 1, 1, ry);
    const put = (g, x, y, z, sx, sy, sz, c, rx = 0) => B.add(g, T.clone().multiply(mat(x, y, z, sx, sy, sz, 0, rx)), c);
    put(GEO.box, 0, .45, 0, 1.8, .08, .45, '#9a6b42'); put(GEO.box, 0, .8, -.24, 1.8, .4, .06, '#9a6b42', -.15);
    for (const sx of [-.75, .75]) put(GEO.box, sx, .22, 0, .08, .45, .4, '#6e4a2e');
    keep.push([bx, bz, 1.8]);
    // biển gỗ tên cánh đồng
    const sx2 = p.x - ox * (3.6 / 2 + .9) + tg.x * 3, sz2 = p.z - oz * (3.6 / 2 + .9) + tg.z * 3, sy = height(sx2, sz2), S = ch.at(sx2, sz2);
    S.add(GEO.box, mat(sx2, sy + .8, sz2, .1, 1.6, .1), '#6e4a2e');
    S.add(GEO.box, mat(sx2, sy + 1.45, sz2, 1.2, .5, .06, Math.atan2(tg.x, tg.z) + PI / 2), '#b88a5a');
    S.add(GEO.box, mat(sx2, sy + 1.45, sz2, .9, .12, .07, Math.atan2(tg.x, tg.z) + PI / 2), THEMES[pl.id].carpet);
    keep.push([sx2, sz2, 1]);
  }
  /* hàng rào gỗ trắng hai bên mọi con đường và vòng quanh sân cuối lối rẽ; hở ở chỗ giao với đường khác */
  const FSTEP = mobile ? 3 : 2.4, RAILS = mobile ? [.62] : [.35, .72];
  const gapAt = (x, z, own) => roadsNear(x, z).some(r => r.e !== own && r.d < r.e.w / 2 + .25);
  function fence(pts, own, skip) {
    let prev = null;
    for (const [x, z] of pts) {
      if (gapAt(x, z, own) || (skip && skip(x, z))) { prev = null; continue; }
      const y = height(x, z), B = ch.at(x, z);
      B.add(GEO.box, mat(x, y + .45, z, .1, .9, .1), '#f1ead8');
      if (prev) for (const hy of RAILS) { const a = V(prev[0], prev[1] + hy, prev[2]), b = V(x, y + hy, z), d = b.clone().sub(a);
        B.add(GEO.box, mat((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2, .05, .07, d.length(), Math.atan2(d.x, d.z), -Math.atan2(d.y, Math.hypot(d.x, d.z))), '#f1ead8'); }
      prev = [x, y, z];
    }
  }
  const nearClearing = (x, z) => SPUR_ENDS.some(sp => Math.hypot(x - sp.x, z - sp.z) < 7.6) || PLAZAS.some(p => p.r === JUNC_R && Math.hypot(x - p.x, z - p.z) < JUNC_R + .6);
  for (const e of EDGES) for (const side of [-1, 1]) {
    const n = Math.ceil(e.len / FSTEP), pts = [], off = e.w / 2 + .25;
    for (let k = 0; k <= n; k++) { const t = k / n, p = e.curve.getPointAt(t), tg = e.curve.getTangentAt(t); pts.push([p.x - tg.z * off * side, p.z + tg.x * off * side]); }
    fence(pts, e, nearClearing);
  }
  for (const sp of SPUR_ENDS) {
    const pts = [], N = Math.ceil(2 * PI * 7.3 / FSTEP);
    for (let k = 0; k <= N; k++) { const a = k / N * PI * 2; pts.push([sp.x + Math.cos(a) * 7.3, sp.z + Math.sin(a) * 7.3]); }
    fence(pts, null, null);
  }

  /* ---------- cột đèn đường dọc các con đường chính: ban ngày tắt, tối thì sáng vàng ấm ---------- */
  const GLOW = (() => {                                    // chấm sáng tròn, mờ dần ra mép
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.25, 'rgba(255,255,255,.75)'); gr.addColorStop(.6, 'rgba(255,255,255,.18)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const lamps = [];
  for (const e of EDGES) if (e.main) {
    const off = e.w / 2 + .7;
    for (let s = 14; s < e.len - 8; s += 36) {
      const t = s / e.len, p = e.curve.getPointAt(t), tg = e.curve.getTangentAt(t), side = lamps.length % 2 ? 1 : -1;
      const x = p.x - tg.z * off * side, z = p.z + tg.x * off * side;
      if (gapAt(x, z, e) || nearClearing(x, z)) continue;
      const y = height(x, z), B = ch.at(x, z), ax = tg.z * side, az = -tg.x * side;     // tay đèn vươn ra giữa đường
      B.add(GEO.cyl, mat(x, y + 1.7, z, .11, 3.4, .11), '#3b4639');
      B.add(GEO.cyl, mat(x, y + .12, z, .22, .24, .22), '#3b4639');
      B.add(GEO.box, mat(x + ax * .45, y + 3.38, z + az * .45, .06, .06, .95, Math.atan2(ax, az)), '#3b4639');
      B.add(GEO.cone4, mat(x + ax * .9, y + 3.3, z + az * .9, .34, .2, .34, PI / 4), '#2f3830');
      lamps.push(new THREE.Vector3(x + ax * .9, y + 3.16, z + az * .9));
      keep.push([x, z, .9]);
    }
  }
  // bóng đèn: ban ngày màu kính trắng đục, tối thì vàng rực
  const bulbM = new THREE.MeshBasicMaterial({ color: '#e9e6dc', toneMapped: false });
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(.13, 10, 8), bulbM, lamps.length);
  lamps.forEach((v, i) => bulbs.setMatrixAt(i, new THREE.Matrix4().makeTranslation(v.x, v.y, v.z))); scene.add(bulbs);
  // quầng sáng quanh bóng và vũng sáng trên mặt đường
  const haloG = new THREE.BufferGeometry().setFromPoints(lamps);
  const haloM = new THREE.PointsMaterial({ map: GLOW, color: '#ffc964', size: 2.6, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const halos = new THREE.Points(haloG, haloM); halos.visible = false; scene.add(halos);
  const poolM = new THREE.MeshBasicMaterial({ map: GLOW, color: '#ffb84a', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4 });
  const pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(9, 9).rotateX(-PI / 2), poolM, lamps.length);
  lamps.forEach((v, i) => pools.setMatrixAt(i, new THREE.Matrix4().makeTranslation(v.x, height(v.x, v.z) + .14, v.z))); pools.visible = false; scene.add(pools);
  // vài bóng đèn thật đi theo người đạp xe để rọi sáng xe, rào và hoa gần đó
  const lampLights = [0, 1, 2].map(() => { const L = new THREE.PointLight('#ffc070', 0, 16, 1.6); L.visible = false; scene.add(L); return L; });
  let lampT = 0;
  /* cuối mỗi lối rẽ: khoảng sân nhỏ giữa ruộng hoa, ghế gỗ, khung ảnh gỗ và cột biển hình trái tim */
  for (const sp of SPUR_ENDS) {
    const { x, z } = sp, y = height(x, z), B = ch.at(x, z), ry = sp.dir;
    const T = mat(x, y, z, 1, 1, 1, ry), put = (g, a, b, c, sx, sy, sz, col, rx = 0, rz = 0) => B.add(g, T.clone().multiply(mat(a, b, c, sx, sy, sz, 0, rx, rz)), col);
    // ghế quay lưng về phía lối vào, nhìn ra ruộng hoa
    put(GEO.box, 0, .45, 6.3, 1.8, .08, .45, '#9a6b42'); put(GEO.box, 0, .8, 6.06, 1.8, .4, .06, '#9a6b42', .15);
    for (const k of [-.75, .75]) put(GEO.box, k, .22, 6.3, .08, .45, .4, '#6e4a2e');
    // khung ảnh gỗ lớn để đứng chụp hình
    for (const k of [-1.3, 1.3]) put(GEO.box, -6.3, 1.2, k, .14, 2.4, .14, '#f1ead8');
    put(GEO.box, -6.3, 2.4, 0, .14, .14, 2.74, '#f1ead8'); put(GEO.box, -6.3, .55, 0, .1, .1, 2.6, '#f1ead8');
    put(GEO.sphere, -6.3, 2.75, 0, .05, .22, .22, '#ef7fa0');
    // cột biển có trái tim
    put(GEO.box, 5.4, .9, 3.4, .1, 1.8, .1, '#6e4a2e');
    put(GEO.sphere, 5.4, 1.85, 3.48, .06, .16, .16, '#e9564a'); put(GEO.sphere, 5.4, 1.85, 3.3, .06, .16, .16, '#e9564a'); put(GEO.cone4, 5.4, 1.7, 3.39, .2, .22, .2, '#e9564a', PI);
    keep.push([x, z, 8]);
  }

  /* cây cô đơn trên đồi, có xích đu */
  const swing = new THREE.Group();
  {
    const x = HILL.x, z = HILL.z, y = height(x, z), B = ch.at(x, z), L = ch.at(x, z, 'leaf');
    B.add(GEO.cyl, mat(x, y + 3, z, .75, 6.4, .75), '#5e4632');
    B.add(GEO.cyl, mat(x + 2.6, y + 5.6, z, .22, 5.6, .22, 0, 0, PI / 2 - .15), '#5e4632');
    for (let i = 0; i < 9; i++) { const a = r() * PI * 2, d = 1 + r() * 4.5; L.add(GEO.ico1, mat(x + Math.cos(a) * d, y + 7.5 + r() * 3, z + Math.sin(a) * d, 3 + r() * 1.5, 2.4 + r(), 3 + r() * 1.5, r() * 3), vary('#4a8a36', r, .08)); }
    blockAt(x, z, 6, y + 6, y + 12); blockAt(x, z, .8, y - 1, y + 6);
    swing.position.set(x + 3.6, y + 5.5, z);
    const lam = c => new THREE.MeshLambertMaterial({ color: c });
    for (const s of [-.35, .35]) { const rope = new THREE.Mesh(GEO.cyl, lam('#d8c8a0')); rope.scale.set(.02, 4.6, .02); rope.position.set(0, -2.3, s); swing.add(rope); }
    const seat = new THREE.Mesh(GEO.box, lam('#9a6b42')); seat.scale.set(.4, .06, .9); seat.position.y = -4.6; seat.castShadow = true; swing.add(seat);
    scene.add(swing);
    keep.push([x, z, 7], [x + 3.6, z, 2]);
  }

  /* ---------- hoa ---------- */
  const buckets = new Map(), RR = rng(77);
  function addF(theme, x, z, sc) {
    if (!free(x, z)) return;
    const k = theme + ':' + Math.floor(x / 70) + ':' + Math.floor(z / 70);
    let b = buckets.get(k); if (!b) { b = { theme, a: [] }; buckets.set(k, b); }
    b.a.push(x, height(x, z) - .04, z, RR() * PI * 2, sc, Math.floor(RR() * 4), .88 + RR() * .26, RR() - .5, RR() - .5);
  }
  const DENS = mobile ? .8 : 1.5;
  for (const e of EDGES) {
    const th = THEMES[e.theme];
    for (let s = 0; s < e.len; s += 1) {
      const t = s / e.len, p = e.curve.getPointAt(t), tg = e.curve.getTangentAt(t);
      for (const side of [-1, 1]) {
        const cnt = Math.floor(DENS * BAND * .62 + RR());
        for (let i = 0; i < cnt; i++) {
          const o = e.w / 2 + (th.h > 1.2 ? 1.8 : .3) + BAND * Math.pow(RR(), 1.5), j = RR() - .5;
          const x = p.x - tg.z * side * o + tg.x * j, z = p.z + tg.x * side * o + tg.z * j;
          if (roadDist(x, z) < .25) continue;
          const g = RR() < .28, kind = !g ? e.theme : RR() < .45 ? 'wild' : 'grass';   // lẫn cỏ xanh và hoa dại đủ màu
          addF(kind, x, z, (kind === 'wild' ? .78 : g ? .5 : th.h) * (.75 + RR() * .5) * (1 - (o - e.w / 2) / BAND * .25));
        }
        if (!mobile) for (let i = 0; i < 4; i++) {          // thảm hoa lan ra xa hơn, theo từng mảng
          const o = e.w / 2 + BAND + RR() * 45, j = RR() - .5;
          const x = p.x - tg.z * side * o + tg.x * j, z = p.z + tg.x * side * o + tg.z * j;
          const ne = nearestEdge(x, z);
          if (carpetK(x, z, ne.d) < .35 || roadDist(x, z) < .3) continue;
          addF(ne.e.theme, x, z, THEMES[ne.e.theme].h * (.7 + RR() * .5));
        }
      }
    }
  }
  const tex = {}, fmats = {}, a2c = !mobile;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sv = new THREE.Vector3(), pv = new THREE.Vector3(), cc = new THREE.Color(), Y = V(0, 1, 0);
  const flowers = [];
  for (const b of buckets.values()) {
    if (!fmats[b.theme]) { tex[b.theme] = atlas(b.theme); fmats[b.theme] = flowerMat(tex[b.theme], a2c); }
    const n = b.a.length / 9, geo = QUAD.clone(), vars = new Float32Array(n);
    const im = new THREE.InstancedMesh(geo, fmats[b.theme], n);
    for (let i = 0; i < n; i++) {
      const o = i * 9, s = b.a[o + 4];
      m4.compose(pv.set(b.a[o], b.a[o + 1], b.a[o + 2]), q.setFromAxisAngle(Y, b.a[o + 3]), sv.set(s, s, s));
      im.setMatrixAt(i, m4); vars[i] = b.a[o + 5]; const br = b.a[o + 6]; im.setColorAt(i, cc.setRGB(br * (1 + b.a[o + 7] * .14), br, br * (1 + b.a[o + 8] * .14)));   // mỗi bông lệch sắc một chút
    }
    geo.setAttribute('aVar', new THREE.InstancedBufferAttribute(vars, 1));
    im.computeBoundingSphere(); im.receiveShadow = true; im.matrixAutoUpdate = false;
    scene.add(im); flowers.push(im);
  }

  /* ---------- cây ---------- */
  for (const e of EDGES) if (e.main && (e.theme === 'oai' || e.theme === 'daq')) {       // hàng cây thon hai bên một số đoạn
    for (let s = 20; s < e.len - 20; s += 16) for (const side of [-1, 1]) {
      const t = s / e.len, p = e.curve.getPointAt(t), tg = e.curve.getTangentAt(t), o = e.w / 2 + BAND + 2;
      const x = p.x - tg.z * side * o, z = p.z + tg.x * side * o;
      if (roadDist(x, z) > 3 && free(x, z)) poplar(ch, x, z);
    }
  }
  for (let i = 0; i < (mobile ? 220 : 420); i++) {                         // cây lẻ giữa đồng cỏ
    const x = (r() - .5) * 3000, z = (r() - .5) * 2600;
    if (roadDist(x, z) < BAND + 6 || height(x, z) > 25 || !free(x, z)) continue;
    const bloomC = r() < .45 ? pick(['#e8473a', '#f07a2a', '#a77fe0', '#f49ac1', '#f6c933', '#ffffff']) : null;   // phượng, bằng lăng, hoa hồng phấn, hoàng yến…
    roundTree(ch, x, z, .9 + r() * .8, bloomC); keep.push([x, z, 3]);
  }
  for (let i = 0; i < (mobile ? 260 : 520); i++) {                         // rừng trên núi xa
    const a = r() * PI * 2, d = 1900 + r() * 900, x = Math.cos(a) * d, z = Math.sin(a) * d / 1.15;
    if (height(x, z) < 15) continue;
    roundTree(ch, x, z, 4 + r() * 3, pick(['#3d6f30', '#4b7d38', '#365f2c']));
  }

  const parts = ch.meshes(mats, true);
  for (const m of parts) scene.add(m);

  /* ---------- mây ---------- */
  const cloudTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    for (let i = 0; i < 14; i++) { const x = 30 + Math.random() * 68, y = 50 + Math.random() * 30, rr = 16 + Math.random() * 20;
      const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const clouds = [], cloudM = new THREE.SpriteMaterial({ map: cloudTex, transparent: true, depthWrite: false, fog: false, opacity: .9 });
  for (let i = 0; i < 60; i++) {                       // mây trắng to, cao, trải khắp bầu trời rộng
    const s = new THREE.Sprite(cloudM); const k = 260 + r() * 420; s.scale.set(k * 2.2, k, 1);
    s.position.set((r() - .5) * 7000, 420 + r() * 520, (r() - .5) * 7000); scene.add(s); clouds.push(s);
  }

  /* ---------- bướm quanh người đạp xe ---------- */
  const wingTex = (() => {
    const c = document.createElement('canvas'); c.width = 64; c.height = 64; const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.beginPath(); g.ellipse(30, 22, 26, 18, .3, 0, PI * 2); g.fill(); g.beginPath(); g.ellipse(26, 46, 18, 14, -.3, 0, PI * 2); g.fill();
    g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.arc(34, 22, 6, 0, PI * 2); g.fill();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const wingG = new THREE.PlaneGeometry(.16, .16).translate(.08, 0, 0).rotateX(-PI / 2);
  const flies = [];
  for (let i = 0; i < (mobile ? 30 : 60); i++) {
    const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ map: wingTex, color: pick(['#f6d04a', '#ffffff', '#f39ac0', '#8fc3f2', '#f59a3a']), transparent: true, alphaTest: .4, side: THREE.DoubleSide });
    const w1 = new THREE.Mesh(wingG, m), w2 = new THREE.Mesh(wingG, m); w2.scale.x = -1; g.add(w1, w2);
    scene.add(g); flies.push({ g, w1, w2, ph: r() * 9, sp: .6 + r() * .8, home: V(0, -999, 0), rad: 1 + r() * 2 });
  }

  /* ---------- đom đóm ban đêm, bay quanh chỗ người đạp xe ---------- */
  const ff = []; for (let i = 0; i < (mobile ? 150 : 300); i++) ff.push((r() - .5) * 90, .4 + r() * 2.5, (r() - .5) * 90);
  const ffg = new THREE.BufferGeometry(); ffg.setAttribute('position', new THREE.Float32BufferAttribute(ff, 3));
  const ffm = new THREE.PointsMaterial({ map: GLOW, color: '#d8ff7a', size: .45, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const fireflies = new THREE.Points(ffg, ffm); fireflies.visible = false; fireflies.frustumCulled = false; scene.add(fireflies);
  const ffBase = ff.slice(); let nightK = 0;

  /* ---------- các lớp dãy núi xa, càng xa càng nhạt dần vào màu chân trời ---------- */
  const hazeU = { hor: { value: new THREE.Color('#cfe4ef') }, fog: { value: 0 } };
  const ranges = [[3300, 260, '#4f7a5a', .25], [4300, 420, '#5b7f96', .5], [5600, 700, '#7d97b8', .72]].map(([R0, H, col, haze], li) => {
    const N = 360, pos = [], hv = [], idx = [];
    for (let i = 0; i <= N; i++) {
      const a = i / N * PI * 2, n = noise(i * .09 + li * 13, li * 7) * .6 + noise(i * .31 + li * 5, 3) * .3 + noise(i * 1.1, li) * .1;
      const top = H * (.35 + n * .9), x = Math.cos(a) * R0, z = Math.sin(a) * R0;
      pos.push(x, -40, z, x, top, z); hv.push(0, 1);
      if (i < N) { const b = i * 2; idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('hv', new THREE.Float32BufferAttribute(hv, 1)); g.setIndex(idx);
    const m = new THREE.ShaderMaterial({ uniforms: { hor: hazeU.hor, fog: hazeU.fog, base: { value: new THREE.Color(col) }, haze: { value: haze } }, fog: false, side: THREE.DoubleSide, depthWrite: true,
      vertexShader: 'attribute float hv; varying float vH; void main(){ vH = hv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'uniform vec3 hor, base; uniform float haze, fog; varying float vH; void main(){ vec3 c = mix(base, hor, max(fog, clamp(haze + (1. - vH) * .45, 0., 1.))); gl_FragColor = vec4(c, 1.); }' });
    const mesh = new THREE.Mesh(g, m); mesh.renderOrder = -1 + li * 0; mesh.frustumCulled = false; scene.add(mesh); return mesh;
  });

  /* ---------- đàn chim bay ngang trời ---------- */
  const birdWing = new THREE.BufferGeometry();                 // một cánh chim: tam giác từ thân ra đầu cánh
  birdWing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, .3, 0, 0, -.2, 1, 0, -.05], 3));
  const birdM = new THREE.MeshBasicMaterial({ color: '#2a2e36', side: THREE.DoubleSide });
  const flocks = [];
  for (let f = 0; f < (mobile ? 3 : 5); f++) {
    const grp = new THREE.Group(), n = 7 + Math.floor(r() * 8), birds = [];
    for (let i = 0; i < n; i++) { const b = new THREE.Group(); b.add(new THREE.Mesh(birdWing, birdM), new THREE.Mesh(birdWing, birdM)); b.children[1].scale.x = -1; const row = Math.ceil(i / 2), side = i % 2 ? 1 : -1; b.position.set(side * row * 2.2, (r() - .5) * .8, -row * 2.4); b.scale.setScalar(.9 + r() * .4); grp.add(b); birds.push(b); }
    grp.position.set((r() - .5) * 1200, 70 + r() * 90, (r() - .5) * 1200); grp.rotation.y = r() * PI * 2; scene.add(grp);
    flocks.push({ grp, birds, sp: 9 + r() * 5, ph: r() * 9 });
  }

  /* ---------- cập nhật mỗi khung hình ---------- */
  let cullT = -1;
  function cull(cam) {
    const far = (scene.fog ? scene.fog.far : 1200) + 100, ff2 = mobile ? 200 : 300;
    for (const m of parts) { const b = m.geometry.boundingSphere; m.visible = Math.hypot(b.center.x - cam.position.x, b.center.z - cam.position.z) - b.radius < far; }
    for (const m of flowers) { const b = m.boundingSphere; m.visible = Math.hypot(b.center.x - cam.position.x, b.center.z - cam.position.z) - b.radius < ff2; }
  }
  function update(t, dt, cam, rider) {
    U.uTime.value = t; if (rider) U.uRider.value.copy(rider);
    if (t - cullT > .4) { cullT = t; cull(cam); }
    swing.rotation.z = Math.sin(t * 1.1) * .12;
    for (const f of flocks) {                                 // chim vỗ cánh, lượn chậm; bay xa quá thì quay lại gần người
      f.grp.rotation.y += Math.sin(t * .05 + f.ph) * dt * .04;
      f.grp.translateZ(f.sp * dt);
      if (rider && Math.hypot(f.grp.position.x - rider.x, f.grp.position.z - rider.z) > 1300) { f.grp.position.x = rider.x + (r() - .5) * 600; f.grp.position.z = rider.z + (r() - .5) * 600; }
      f.birds.forEach((b, i) => { const fl = Math.sin(t * 6 + i * .7 + f.ph) * .55 + .1; b.children[0].rotation.z = fl; b.children[1].rotation.z = -fl; });
      f.grp.visible = nightK < .5 && wx.rain < .3;
    }
    for (const c of clouds) { c.position.x += dt * 4 * NATURE.uWind.value; if (c.position.x > 3500) c.position.x = -3500; }
    if (rider) for (const f of flies) {
      if (f.home.distanceTo(rider) > 40) {               // bay ra phía trước, quanh hoa ven đường
        const a = r() * PI * 2, d = 6 + r() * 25; f.home.set(rider.x + Math.cos(a) * d, 0, rider.z + Math.sin(a) * d); f.home.y = height(f.home.x, f.home.z) + .8;
      }
      const tt = t * f.sp + f.ph, x = f.home.x + Math.sin(tt * .9) * f.rad + Math.sin(tt * 2.3) * .3, z = f.home.z + Math.cos(tt * .7) * f.rad;
      const y = f.home.y + Math.sin(tt * 1.7) * .4 + .3;
      f.g.rotation.y = Math.atan2(x - f.g.position.x, z - f.g.position.z) + PI / 2;
      f.g.position.set(x, y, z);
      const fl = Math.sin(t * 22 + f.ph) * 1.1; f.w1.rotation.z = fl; f.w2.rotation.z = -fl;
      f.g.visible = nightK < .6 && wx.rain < .3 && NATURE.uWinter.value < .5;
    }
    if (rider && nightK > .05 && (lampT -= dt) < 0) {       // chọn 3 cột đèn gần nhất để thắp đèn thật
      lampT = .4;
      const near = lamps.map(v => [v, (v.x - rider.x) ** 2 + (v.z - rider.z) ** 2]).sort((a, b) => a[1] - b[1]);
      lampLights.forEach((L, i) => { const n = near[i]; if (n) L.position.set(n[0].x, n[0].y - .3, n[0].z); });
    }
    if (fireflies.visible && rider) {
      fireflies.position.set(Math.round(rider.x / 30) * 30, 0, Math.round(rider.z / 30) * 30);
      const p = ffg.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const bx = ffBase[i * 3] + fireflies.position.x, bz = ffBase[i * 3 + 2] + fireflies.position.z;
        p.setXYZ(i, ffBase[i * 3] + Math.sin(t * .5 + i) * .8, height(bx, bz) + ffBase[i * 3 + 1] + Math.sin(t * .7 + i * 1.7) * .4, ffBase[i * 3 + 2] + Math.cos(t * .4 + i * .3) * .8);
      }
      p.needsUpdate = true; ffm.opacity = nightK * (.6 + .4 * Math.sin(t * 3));
    }
  }
  const BULB_DAY = new THREE.Color('#e9e6dc'), BULB_ON = new THREE.Color('#ffd27a').multiplyScalar(2.2);
  /* trời mây: mây xám và dày hơn; mưa thì chim, bướm, đom đóm đi trú */
  const wx = { cloud: 0, rain: 0, fog: 0 }, CLOUD_W = new THREE.Color('#ffffff'), CLOUD_G = new THREE.Color('#8e979f');
  function cloudLook() { cloudM.opacity = Math.min(1, .9 - nightK * .7 + wx.cloud * .1) * (1 - wx.fog * .85); cloudM.color.copy(CLOUD_W).lerp(CLOUD_G, wx.cloud); }
  function setWeather(c, rain, fog) { wx.cloud = c; wx.rain = rain; wx.fog = fog; hazeU.fog.value = Math.min(1, fog * 1.1 + rain * .5); cloudLook(); fireflies.visible = nightK > .05 && rain < .3 && NATURE.uWinter.value < .5; }
  function setNight(k) {
    nightK = k; fireflies.visible = k > .05 && wx.rain < .3 && NATURE.uWinter.value < .5; cloudLook();
    const on = THREE.MathUtils.smoothstep(k, .2, .6);      // chạng vạng thì đèn bật
    bulbM.color.copy(BULB_DAY).lerp(BULB_ON, on);
    halos.visible = pools.visible = on > 0; haloM.opacity = on * .9; poolM.opacity = on * .55;
    lampLights.forEach(L => { L.visible = on > 0; L.intensity = on * 14; });
  }
  function setHaze(hor) { hazeU.hor.value.copy(hor); }
  return { update, setNight, setHaze, setWeather, blockers };
}

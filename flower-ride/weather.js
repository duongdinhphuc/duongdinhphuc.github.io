/* Thời tiết và bốn mùa.
   Thời tiết: nắng, nhiều mây, mưa, sương mù, gió lộng. Tự đổi dần sau vài phút, hoặc người chơi chọn.
   Tạnh mưa lúc trời còn sáng thì hiện cầu vồng.
   Mùa: xuân cánh hoa bay, hạ bông bồ công anh trôi, thu lá vàng rơi, đông tuyết phủ trắng (đông mà mưa thì thành tuyết rơi dày). */
import * as THREE from 'three';
import { NATURE } from './world.js';

const PI = Math.PI;
export const WEATHERS = {
  nang: { name: 'Nắng đẹp', icon: '☀️', cloud: 0, rain: 0, fog: 0, wind: 1 },
  may: { name: 'Nhiều mây', icon: '☁️', cloud: .75, rain: 0, fog: .12, wind: 1.3 },
  mua: { name: 'Mưa', icon: '🌧️', cloud: .95, rain: 1, fog: .3, wind: 1.7 },
  suong: { name: 'Sương mù', icon: '🌫️', cloud: .3, rain: 0, fog: 1, wind: .5 },
  gio: { name: 'Gió lộng', icon: '🍃', cloud: .25, rain: 0, fog: 0, wind: 2.8 },
};
export const SEASONS = {
  xuan: { name: 'Mùa xuân', icon: '🌸', tint: [1.04, 1.1, .96], snow: 0, autumn: 0, winter: 0 },
  ha: { name: 'Mùa hạ', icon: '🌻', tint: [.94, 1.02, .86], snow: 0, autumn: 0, winter: 0 },
  thu: { name: 'Mùa thu', icon: '🍁', tint: [1.2, .98, .6], snow: 0, autumn: 1, winter: 0 },
  dong: { name: 'Mùa đông', icon: '❄️', tint: [.9, .94, .96], snow: .9, autumn: .3, winter: 1 },
};

/* hình nhỏ vẽ bằng canvas cho hạt rơi */
function sprite(draw) {
  const c = document.createElement('canvas'); c.width = c.height = 64; draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const TEX = {
  snow: sprite(g => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 30); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.5, 'rgba(255,255,255,.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }),
  petal: sprite(g => { g.fillStyle = '#fff'; g.beginPath(); g.ellipse(32, 32, 26, 14, .4, 0, PI * 2); g.fill(); }),
  leaf: sprite(g => { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(32, 4); g.quadraticCurveTo(60, 30, 32, 60); g.quadraticCurveTo(4, 30, 32, 4); g.fill(); g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 3; g.beginPath(); g.moveTo(32, 8); g.lineTo(32, 58); g.stroke(); }),
  fluff: sprite(g => { g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 2; for (let i = 0; i < 14; i++) { const a = i / 14 * PI * 2; g.beginPath(); g.moveTo(32, 32); g.lineTo(32 + Math.cos(a) * 26, 32 + Math.sin(a) * 26); g.stroke(); } g.fillStyle = '#fff'; g.beginPath(); g.arc(32, 32, 5, 0, PI * 2); g.fill(); }),
};

/* các hạt rơi quanh người chơi: vị trí tính trong shader, tự quấn quanh máy quay nên không cần cập nhật từng hạt */
const BOX = 70;
function fallers(n, { tex, size, speed, drift, spin, colors, opacity }) {
  const seed = new Float32Array(n * 3), col = new Float32Array(n * 3), c = new THREE.Color();
  for (let i = 0; i < n * 3; i++) seed[i] = Math.random();
  for (let i = 0; i < n; i++) { c.set(colors[i % colors.length]); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 3)); g.setAttribute('aCol', new THREE.BufferAttribute(col, 3));
  const m = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uCam: { value: new THREE.Vector3() }, uMap: { value: tex }, uOp: { value: 0 }, uWind: NATURE.uWind, uScale: { value: 500 }, uDay: { value: 1 } },
    transparent: true, depthWrite: false,
    vertexShader: `uniform float uT, uWind, uScale; uniform vec3 uCam; attribute vec3 aSeed; attribute vec3 aCol; varying vec3 vCol; varying float vRot, vFade;
      void main() {
        vec3 p = aSeed * ${BOX.toFixed(1)};
        float sp = ${speed.toFixed(2)} * (.7 + .6 * aSeed.x);
        p.y -= uT * sp;
        p.x += uT * uWind * ${(drift * .6).toFixed(2)} + sin(uT * .9 + aSeed.z * 30.) * ${drift.toFixed(2)};
        p.z += cos(uT * .7 + aSeed.x * 30.) * ${drift.toFixed(2)};
        vec3 o = uCam - ${(BOX / 2).toFixed(1)};
        p = mod(p - o, ${BOX.toFixed(1)}) + o;
        vec4 mv = viewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = ${size.toFixed(3)} * (.6 + .8 * aSeed.y) * uScale / max(.5, -mv.z);
        vCol = aCol; vRot = uT * ${spin.toFixed(2)} * (aSeed.z - .5) + aSeed.x * 6.28;
        vFade = smoothstep(${(BOX / 2).toFixed(1)}, ${(BOX / 2 - 12).toFixed(1)}, length(p - uCam));
      }`,
    fragmentShader: `uniform sampler2D uMap; uniform float uOp, uDay; varying vec3 vCol; varying float vRot, vFade;
      void main() {
        vec2 q = gl_PointCoord - .5; float c = cos(vRot), s = sin(vRot);
        vec4 t = texture2D(uMap, vec2(c * q.x - s * q.y, s * q.x + c * q.y) + .5);
        if (t.a < .05) discard;
        gl_FragColor = vec4(t.rgb * vCol * uDay, t.a * uOp * vFade);
      }`,
  });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.visible = false; pts.userData.op = opacity;
  return pts;
}
/* mưa: mỗi giọt là một vạch ngắn, xiên theo gió */
function rainLines(n) {
  const seed = new Float32Array(n * 6), end = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { const a = Math.random(), b = Math.random(), c = Math.random(); seed.set([a, b, c, a, b, c], i * 6); end[i * 2 + 1] = 1; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3));
  g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 3)); g.setAttribute('aEnd', new THREE.BufferAttribute(end, 1));
  const m = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uCam: { value: new THREE.Vector3() }, uOp: { value: 0 }, uWind: NATURE.uWind, uDay: { value: 1 } },
    transparent: true, depthWrite: false,
    vertexShader: `uniform float uT, uWind; uniform vec3 uCam; attribute vec3 aSeed; attribute float aEnd; varying float vA;
      void main() {
        float B = 50.; vec3 p = aSeed * B; vec3 vel = vec3(uWind * 1.6, -19. - aSeed.x * 6., .6);
        p += vel * uT; vec3 o = uCam - B * .5; p = mod(p - o, B) + o;
        p += normalize(vel) * aEnd * 1.7;
        vA = (1. - aEnd * .5) * smoothstep(25., 10., length(p - uCam));
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
      }`,
    fragmentShader: `uniform float uOp, uDay; varying float vA; void main() { gl_FragColor = vec4(vec3(.92, .95, 1.) * uDay, vA * uOp); }`,
  });
  const l = new THREE.LineSegments(g, m); l.frustumCulled = false; l.visible = false; return l;
}
/* cầu vồng: vòng cung lớn ở phía đối diện mặt trời */
function rainbow() {
  const g = new THREE.RingGeometry(1600, 1760, 96, 1, 0, PI);
  const m = new THREE.ShaderMaterial({
    uniforms: { uOp: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    vertexShader: 'varying float vR; void main() { vR = (length(position.xy) - 1600.) / 160.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float uOp; varying float vR;
      vec3 hue(float h) { return clamp(abs(mod(h * 6. + vec3(0., 4., 2.), 6.) - 3.) - 1., 0., 1.); }
      void main() { float e = smoothstep(0., .12, vR) * smoothstep(1., .88, vR); gl_FragColor = vec4(hue(.8 * (1. - vR)) * e * uOp * .55, 1.); }`,
  });
  const mesh = new THREE.Mesh(g, m); mesh.visible = false; mesh.renderOrder = -1; return mesh;
}

export function createWeather(scene, { mobile }) {
  const q = mobile ? .5 : 1;
  const P = {
    snow: fallers(Math.round(2600 * q), { tex: TEX.snow, size: .16, speed: 1.6, drift: 1.4, spin: 0, colors: ['#ffffff'], opacity: 1 }),
    petal: fallers(Math.round(500 * q), { tex: TEX.petal, size: .13, speed: .9, drift: 2.2, spin: 4, colors: ['#ffc4d8', '#ffd9e6', '#fff0f4', '#f7a8c4'], opacity: 1 }),
    fluff: fallers(Math.round(260 * q), { tex: TEX.fluff, size: .22, speed: .25, drift: 2.6, spin: 1, colors: ['#ffffff'], opacity: .85 }),
    leaf: fallers(Math.round(420 * q), { tex: TEX.leaf, size: .26, speed: 1.3, drift: 2, spin: 5, colors: ['#d9661c', '#e8a628', '#c2401e', '#b87a2a', '#f0c040'], opacity: 1 }),
  };
  for (const k in P) scene.add(P[k]);
  const rain = rainLines(Math.round(3000 * q)); scene.add(rain);
  const bow = rainbow(); scene.add(bow);

  const cur = { cloud: 0, rain: 0, fog: 0, wind: 1, bow: 0 };
  const sea = { t: new THREE.Color(1, 1, 1), snow: 0, autumn: 0, winter: 0 };
  let mode = null, kind = 'nang', season = 'xuan', nextAt = 120, bowUntil = -1, clock = 0, prevRain = 0;
  const target = () => WEATHERS[kind];

  /* tự đổi thời tiết: phần lớn là nắng, thỉnh thoảng mây, mưa, sương sớm, gió */
  function autoPick(hour) {
    const morning = hour > 4.5 && hour < 9;
    const bag = kind === 'mua' ? ['nang', 'nang', 'may'] : morning ? ['nang', 'suong', 'suong', 'may'] : ['nang', 'nang', 'nang', 'may', 'mua', 'gio'];
    let k = kind; for (let i = 0; i < 6 && k === kind; i++) k = bag[Math.floor(Math.random() * bag.length)];
    return k;
  }

  const api = {
    get kind() { return kind; }, get mode() { return mode; }, get season() { return season; },
    cur,
    /* null: tự đổi theo thời gian */
    set(k) { mode = k; if (k) kind = k; nextAt = clock + 60; },
    setSeason(s) { season = s; },
    /* nhảy thẳng tới trạng thái đích (dùng khi chụp ảnh) */
    settle() { Object.assign(cur, target(), { bow: cur.bow }); const S = SEASONS[season]; sea.t.fromArray(S.tint); Object.assign(sea, { snow: S.snow, autumn: S.autumn, winter: S.winter }); },
    showBow(on) { bowUntil = on ? clock + 1e6 : -1; },
    update(dt, t, cam, { hour, night, sunDir }) {
      clock += dt;
      if (mode === null && clock > nextAt) { kind = autoPick(hour); nextAt = clock + 110 + Math.random() * 120; }
      const T = target(), k = Math.min(1, dt / 7);
      for (const key of ['cloud', 'rain', 'fog', 'wind']) cur[key] += (T[key] - cur[key]) * k;
      // vừa tạnh mưa lúc trời sáng thì có cầu vồng chừng một phút
      if (prevRain > .5 && cur.rain <= .5 && night < .3 && season !== 'dong') bowUntil = clock + 70;
      prevRain = cur.rain;
      const bowOn = clock < bowUntil && night < .3 && cur.rain < .35 && sunDir.y > .04 && sunDir.y < .7;
      cur.bow += ((bowOn ? 1 : 0) - cur.bow) * Math.min(1, dt / 4);

      // mùa: đổi màu dần trong vài giây
      const S = SEASONS[season], ks = Math.min(1, dt / 2.5);
      sea.t.r += (S.tint[0] - sea.t.r) * ks; sea.t.g += (S.tint[1] - sea.t.g) * ks; sea.t.b += (S.tint[2] - sea.t.b) * ks;
      for (const key of ['snow', 'autumn', 'winter']) sea[key] += (S[key] - sea[key]) * ks;
      const wet = 1 - cur.rain * .18;                     // mưa thì đất cỏ sẫm lại
      NATURE.uTint.value.setRGB(sea.t.r * wet, sea.t.g * wet, sea.t.b * wet);
      NATURE.uSnow.value = sea.snow; NATURE.uAutumn.value = sea.autumn; NATURE.uWinter.value = sea.winter;
      NATURE.uWind.value = cur.wind;

      // hạt rơi: mưa (đông thì tuyết), cánh hoa xuân, bông bồ công anh mùa hạ, lá thu
      const day = 1 - night * .75, snowy = season === 'dong';
      const want = {
        snow: snowy ? .35 + cur.rain * .65 : 0,
        petal: season === 'xuan' ? (.5 + cur.wind * .2) * (1 - cur.rain) : 0,
        fluff: season === 'ha' ? (.6 + cur.wind * .2) * (1 - cur.rain) : 0,
        leaf: season === 'thu' ? (.55 + cur.wind * .25) * (1 - cur.rain * .5) : 0,
      };
      for (const key in P) {
        const p = P[key], u = p.material.uniforms, o = u.uOp.value + ((want[key] || 0) * p.userData.op - u.uOp.value) * Math.min(1, dt * 1.5);
        u.uOp.value = o; p.visible = o > .01;
        if (p.visible) { u.uT.value = t; u.uCam.value.copy(cam.position); u.uDay.value = day; u.uScale.value = innerHeight * .5 / Math.tan(cam.fov * PI / 360); }
      }
      const ru = rain.material.uniforms, ro = snowy ? 0 : cur.rain * .9;
      ru.uOp.value = ro; rain.visible = ro > .01;
      if (rain.visible) { ru.uT.value = t; ru.uCam.value.copy(cam.position); ru.uDay.value = day; }

      bow.visible = cur.bow > .01;
      if (bow.visible) {
        const ax = -sunDir.x, az = -sunDir.z, L = Math.hypot(ax, az) || 1;
        bow.position.set(cam.position.x + ax / L * 2200, cam.position.y - 2200 * sunDir.y * .9, cam.position.z + az / L * 2200);
        bow.lookAt(cam.position.x, bow.position.y, cam.position.z);
        bow.material.uniforms.uOp.value = cur.bow;
      }
    },
  };
  return api;
}

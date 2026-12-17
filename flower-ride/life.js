/* Người và vật trên cánh đồng: người đi dạo trên đường, nông dân đội nón lá làm cỏ giữa ruộng,
   đàn bò vàng gặm cỏ, trẻ con thả diều ở sân giữa ruộng. Bấm chuông thì người gần đó quay lại vẫy tay.
   Tối thì người về nhà; mưa thì người đi dạo che ô, trẻ con thôi thả diều.
   Mỗi người, mỗi con bò ghép từ các khúc tròn (thân, đùi, cẳng, cánh tay, cẳng tay…) nối bằng khớp,
   các chi tiết cứng trên cùng một khúc gộp thành một lưới để vẽ nhanh. */
import * as THREE from 'three';
import { EDGES, AT, SPUR_ENDS, HILL, height, roadDist, rng } from './map.js';
import { Builder, mat } from './build.js';

const PI = Math.PI, r = rng(7717), pick = a => a[Math.floor(r() * a.length)];
const SKIN = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .78, metalness: 0 });

/* hình mẫu dùng lại */
const CACHE = new Map();
const cap = (rad, len) => { const k = 'c' + rad + ':' + len; if (!CACHE.has(k)) CACHE.set(k, new THREE.CapsuleGeometry(rad, len, 4, 12)); return CACHE.get(k); };
const SPH = new THREE.SphereGeometry(1, 16, 12), CAPH = new THREE.SphereGeometry(1, 16, 8, 0, PI * 2, 0, PI * .56);
const CONE = new THREE.ConeGeometry(1, 1, 24), CYL = new THREE.CylinderGeometry(1, 1, 1, 14);
const lathe = pts => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 18);
// thân người: hông, eo, ngực, vai, cổ
const TORSO = lathe([[.001, -.02], [.15, 0], [.155, .1], [.138, .22], [.16, .36], [.185, .46], [.17, .52], [.09, .58], [.001, .6]]);
const SKIRT = lathe([[.15, .02], [.17, -.1], [.22, -.32], [.25, -.46], [.001, -.46]]);
const DEWLAP = lathe([[.001, .2], [.05, .1], [.06, -.08], [.001, -.2]]);

/* một khúc cứng: gộp nhiều hình có màu riêng vào một lưới */
function rigid(parent, parts, shadow = true) {
  const b = new Builder(); for (const [g, m, c] of parts) b.add(g, m, c);
  const mesh = new THREE.Mesh(b.geometry(), SKIN); mesh.castShadow = shadow; parent.add(mesh); return mesh;
}
function joint(parent, x, y, z) { const j = new THREE.Group(); j.position.set(x, y, z); parent.add(j); return j; }
const sh = (hex, k) => '#' + new THREE.Color(hex).multiplyScalar(k).getHexString();

/* người: hông, thân, cổ, đầu có mặt mũi tai tóc, hai tay hai chân có khuỷu và đầu gối */
const SKINS = ['#e9b48e', '#dba27a', '#c98f66', '#f0c3a0'];
function person({ shirt, pants, hat = null, scale = 1, girl = false, longSleeve = r() < .5 }) {
  const skin = pick(SKINS), hair = pick(['#1e1612', '#2a1d16', '#3a2a1e']), shoe = pick(['#3a2e26', '#5a4030', '#e8e2d6']);
  const root = new THREE.Group(), body = joint(root, 0, .93, 0);
  // thân và cổ
  const tp = [[TORSO, mat(0, 0, 0, 1, 1, .66), shirt], [cap(.045, .07), mat(0, .62, .01), skin]];
  if (girl) tp.push([SKIRT, mat(0, .02, 0, 1, 1, .8), pants]);
  else tp.push([CYL, mat(0, .01, 0, .152, .05, .1), sh(pants, .8)]);                  // cạp quần
  rigid(body, tp);
  // đầu
  const head = joint(body, 0, .68, .01), hp = [
    [SPH, mat(0, .1, 0, .105, .125, .112), skin],
    [SPH, mat(0, .015, .045, .07, .05, .065), skin],                                  // cằm
    [SPH, mat(0, .095, .107, .018, .024, .02), sh(skin, .95)],                         // mũi
    [CAPH, mat(0, .115, -.012, .112, .12, .118, 0, -.25), hair],                      // tóc
  ];
  for (const s of [-1, 1]) {
    hp.push([SPH, mat(s * .038, .118, .096, .014, .01, .008), '#1a1410']);           // mắt
    hp.push([SPH, mat(s * .04, .143, .098, .022, .005, .008, 0, 0, s * .15), hair]);  // lông mày
    hp.push([SPH, mat(s * .104, .1, -.005, .018, .03, .014), skin]);                  // tai
  }
  hp.push([SPH, mat(0, .055, .1, .026, .007, .01), sh(skin, .78)]);                  // môi
  if (girl) hp.push([cap(.05, .16), mat(0, -.02, -.1, 1, 1, .7), hair]);             // tóc dài sau gáy
  if (hat === 'non') { hp.push([CONE, mat(0, .29, 0, .3, .2, .3), '#e8d6a0'], [CYL, mat(0, .19, 0, .3, .004, .3), '#cdb67e']); }
  else if (hat) { hp.push([CYL, mat(0, .22, 0, .115, .07, .12), hat], [CYL, mat(0, .19, .06, .15, .012, .13), hat]); }
  rigid(head, hp);
  // tay: vai → khuỷu → bàn tay
  const arms = [], elbows = [], hands = [];
  for (const s of [-1, 1]) {
    const a = joint(body, s * .2, .5, 0); a.rotation.z = s * .08;
    rigid(a, [[SPH, mat(0, 0, 0, .06, .06, .06), shirt], [cap(.048, .2), mat(0, -.15, 0), shirt]]);
    const el = joint(a, 0, -.29, 0); el.rotation.x = -.25;
    const h = joint(el, 0, -.27, .01);
    rigid(el, [[cap(.04, .18), mat(0, -.13, 0), longSleeve ? shirt : skin], [SPH, mat(0, -.27, .01, .036, .05, .025), skin], [SPH, mat(s * -.03, -.25, .02, .014, .03, .014), skin]]);
    arms.push(a); elbows.push(el); hands.push(h);
  }
  // chân: hông → đầu gối → bàn chân
  const legs = [], knees = [];
  for (const s of [-1, 1]) {
    const l = joint(root, s * .085, .93, 0);
    rigid(l, [[cap(.072, .3), mat(0, -.21, 0), pants]]);
    const k = joint(l, 0, -.44, 0);
    rigid(k, [[cap(.056, .32), mat(0, -.2, 0), girl ? skin : pants], [SPH, mat(0, -.43, .045, .052, .04, .11), shoe]]);
    legs.push(l); knees.push(k);
  }
  // ô che mưa, cầm trên tay phải (ẩn khi tạnh)
  const umb = joint(body, .2, .3, .2); umb.visible = false;
  rigid(umb, [[CYL, mat(0, .6, 0, .012, 1.2, .012), '#3a3a3a'], [CONE, mat(0, 1.2, 0, .65, .3, .65), pick(['#d9443a', '#2f6fb5', '#e8b828', '#3f9a5a'])]]);
  root.scale.setScalar(scale);
  return { root, body, head, legs, knees, arms, elbows, hands, umb };
}

/* bò vàng: thân tròn dài, u vai, yếm dưới cổ, đầu có mõm, tai, sừng ngắn; bốn chân có khớp gối, đuôi có chùm lông */
function cow() {
  const col = pick(['#c68b4e', '#b8793e', '#d09a5c', '#a96d3a']), light = sh(col, 1.25), dark = sh(col, .55);
  const root = new THREE.Group();
  const bp = [
    [SPH, mat(0, 1.02, 0, .36, .4, .86), col],
    [SPH, mat(0, .92, .05, .33, .32, .66), light],                                     // bụng
    [SPH, mat(0, 1.05, -.6, .34, .38, .36), col],                                      // mông
    [SPH, mat(0, 1.3, .48, .2, .2, .28), col],                                         // u vai
    [SPH, mat(0, 1.06, .62, .3, .36, .32), col],                                       // vai
  ];
  for (const s of [-1, 1]) bp.push([SPH, mat(s * .17, 1.2, -.68, .08, .08, .08), col]);   // xương hông nhô
  if (r() < .5) bp.push([SPH, mat(0, .64, -.36, .13, .09, .13), '#e8a99a']);           // bầu vú
  rigid(root, bp);
  // cổ và đầu cùng một khúc, xoay ở gốc cổ để cúi gặm cỏ
  const neck = joint(root, 0, 1.16, .78), np = [
    [cap(.16, .3), mat(0, .04, .2, 1, 1, 1, 0, -1.05), col],
    [DEWLAP, mat(0, -.16, .16, .9, 1.3, 1.4), light],
    [SPH, mat(0, .12, .5, .15, .16, .22, 0, .35), col],                               // sọ
    [SPH, mat(0, -.03, .68, .13, .12, .13), sh(col, 1.35)],                            // mõm
    [SPH, mat(0, -.06, .78, .1, .07, .05), '#3a2a24'],                                // mũi ướt
  ];
  for (const s of [-1, 1]) {
    np.push([SPH, mat(s * .13, .17, .52, .025, .03, .025), '#16100c']);              // mắt
    np.push([SPH, mat(s * .2, .2, .42, .12, .035, .06, s * .4, 0, s * .3), col]);    // tai
    np.push([cap(.022, .1), mat(s * .12, .3, .42, 1, 1, 1, 0, 0, -s * .7), '#efe6d0']);  // sừng
  }
  rigid(neck, np);
  // chân
  const legs = [], knees = [];
  for (const [x, z, front] of [[-.2, .55, 1], [.2, .55, 1], [-.2, -.6, 0], [.2, -.6, 0]]) {
    const l = joint(root, x, .86, z);
    rigid(l, [[cap(.085, .26), mat(0, -.16, 0), col]]);
    const k = joint(l, 0, -.38, 0);
    rigid(k, [[cap(.05, .3), mat(0, -.18, 0), front ? col : col], [CYL, mat(0, -.42, .01, .065, .08, .07), dark]]);
    legs.push(l); knees.push(k);
  }
  const tail = joint(root, 0, 1.28, -.92); tail.rotation.x = .15;
  rigid(tail, [[cap(.025, .6), mat(0, -.34, 0), col], [SPH, mat(0, -.7, 0, .05, .11, .05), dark]], false);
  return { root, neck, legs, knees, tail };
}

export function createLife(scene, { mobile }) {
  const walkers = [], farmers = [], herds = [], kids = [];
  const mains = EDGES.filter(e => e.main);
  const tmp = new THREE.Vector3(), tan = new THREE.Vector3();
  const SHIRTS = ['#f2f0ea', '#e2574c', '#4f86c6', '#f2c84b', '#7fb069', '#c98bd6', '#f39a6b', '#7a9cc6'];
  const PANTS = ['#3c4a63', '#5b4a3a', '#2f2f35', '#7a6b5a', '#ece6da'];

  /* ---------- người đi dạo ---------- */
  for (let i = 0; i < (mobile ? 6 : 10); i++) {
    const girl = i % 2 === 1;
    const p = person({ girl, shirt: pick(SHIRTS), pants: girl ? pick(['#f2f0ea', '#e79bc0', '#3c4a63', '#9c7fd0']) : pick(PANTS), hat: r() < .5 ? 'non' : r() < .4 ? '#f4f0e4' : null, scale: (girl ? .93 : 1) + r() * .08 });
    scene.add(p.root);
    walkers.push({ p, e: pick(mains), s: 0, dir: r() < .5 ? 1 : -1, sp: .95 + r() * .35, lat: 0, ph: r() * 9, wave: 0, placed: false });
  }
  function placeWalker(w, rider) {
    // chọn một chỗ trên đường chính cách người chơi 40–180 m
    for (let k = 0; k < 30; k++) {
      const e = pick(mains), s = r() * e.len; e.curve.getPointAt(s / e.len, tmp);
      const d = Math.hypot(tmp.x - rider.x, tmp.z - rider.z);
      if (d > 40 && d < 180) { w.e = e; w.s = s; w.placed = true; return; }
    }
  }
  function stepWalker(w, ds) {
    w.s += ds * w.dir;
    if (w.s < 0 || w.s > w.e.len) {
      const node = w.s < 0 ? w.e.a : w.e.b, opts = (AT[node] || []).filter(e => e !== w.e && e.main);
      if (!opts.length) { w.dir *= -1; w.s = Math.min(w.e.len, Math.max(0, w.s)); return; }
      const e = pick(opts); w.dir = e.a === node ? 1 : -1; w.s = w.dir > 0 ? 0 : e.len; w.e = e;
    }
  }

  /* ---------- nông dân làm cỏ giữa ruộng hoa ---------- */
  for (let i = 0; i < (mobile ? 4 : 7); i++) {
    const e = mains[(i * 7 + 2) % mains.length], t = .2 + r() * .6, side = r() < .5 ? -1 : 1, off = e.w / 2 + 4 + r() * 6;
    e.curve.getPointAt(t, tmp); e.curve.getTangentAt(t, tan);
    const x = tmp.x - tan.z * off * side, z = tmp.z + tan.x * off * side;
    if (roadDist(x, z) < 3) continue;
    const p = person({ girl: i % 3 === 0, shirt: pick(['#5b7fa8', '#8a6d4a', '#e8e0cc', '#6a8a5a']), pants: '#2f2f35', hat: 'non', longSleeve: true });
    p.root.position.set(x, height(x, z), z); p.root.rotation.y = r() * PI * 2;
    const hoe = joint(p.hands[1], 0, 0, 0);
    rigid(hoe, [[CYL, mat(0, 0, .25, .018, 1.3, .018, 0, 1.25), '#8a6a42'], [CYL, mat(0, -.25, .85, .11, .02, .08), '#5a5a5a']]);
    scene.add(p.root); farmers.push({ p, ph: r() * 9, wave: 0 });
  }

  /* ---------- đàn bò ---------- */
  const spots = [[HILL.x + 30, HILL.z + 26]];
  for (let k = 0; spots.length < (mobile ? 2 : 4) && k < 400; k++) {
    const x = (r() - .5) * 900, z = (r() - .5) * 760;
    if (roadDist(x, z) > 22 && spots.every(s => Math.hypot(s[0] - x, s[1] - z) > 200)) spots.push([x, z]);
  }
  for (const [hx, hz] of spots) {
    const cows = [];
    for (let i = 0; i < 3 + Math.floor(r() * 3); i++) {
      const c = cow(); let x = hx, z = hz;
      for (let k = 0; k < 20; k++) { x = hx + (r() - .5) * 18; z = hz + (r() - .5) * 18; if (roadDist(x, z) > 6) break; }
      c.root.position.set(x, height(x, z), z); c.root.rotation.y = r() * PI * 2; c.root.scale.setScalar(.9 + r() * .2); scene.add(c.root);
      cows.push({ c, ph: r() * 9, walk: 0, turn: 0, hx, hz, gait: 0 });
    }
    herds.push(cows);
  }

  /* ---------- trẻ con thả diều ở sân giữa ruộng ---------- */
  for (const sp of [SPUR_ENDS[2], SPUR_ENDS[9], SPUR_ENDS[13]].filter(Boolean).slice(0, mobile ? 1 : 3)) {
    const p = person({ girl: r() < .5, shirt: pick(['#e2574c', '#f2c84b', '#4f86c6']), pants: '#3c4a63', scale: .62 });
    const fx = Math.sin(sp.dir), fz = Math.cos(sp.dir), x = sp.x + fx * 3 - fz * 3, z = sp.z + fz * 3 + fx * 3;   // đứng phía trong sân, xa hai lối vào
    p.root.position.set(x, height(x, z), z); scene.add(p.root);
    p.arms[1].rotation.x = -2.1; p.elbows[1].rotation.x = -.3;                         // giơ tay cầm dây
    const kite = new THREE.Group(), kc = pick(['#e8473a', '#2f6fb5', '#f2b21f', '#c45cc8']);
    const sail = new THREE.Mesh(new THREE.BufferGeometry().setFromPoints([V(0, .9, 0), V(-.6, 0, 0), V(0, -1.1, 0), V(0, .9, 0), V(0, -1.1, 0), V(.6, 0, 0)]), new THREE.MeshLambertMaterial({ color: kc, side: THREE.DoubleSide }));
    sail.geometry.computeVertexNormals(); kite.add(sail);
    const tailPts = []; for (let i = 0; i < 10; i++) tailPts.push(V(0, -1.1 - i * .35, 0));
    const tail = new THREE.Line(new THREE.BufferGeometry().setFromPoints(tailPts), new THREE.LineBasicMaterial({ color: '#ffffff' })); kite.add(tail);
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V(0, 0, 0), V(0, 1, 0)]), new THREE.LineBasicMaterial({ color: '#f4f0e4', transparent: true, opacity: .7 }));
    line.frustumCulled = false; kite.frustumCulled = false;
    scene.add(kite, line); kids.push({ p, kite, line, tail, ph: r() * 9, wave: 0, home: V(x, height(x, z), z) });
  }
  function V(x, y, z) { return new THREE.Vector3(x, y, z); }

  const hand = new THREE.Vector3();
  function faceTo(o, x, z, k) { const a = Math.atan2(x - o.position.x, z - o.position.z); let d = a - o.rotation.y; d = (d + 3 * PI) % (2 * PI) - PI; o.rotation.y += d * k; }
  /* vẫy tay: giơ cánh tay lên, cẳng tay lắc qua lại */
  function waveArm(p, i, t) {
    const s = i ? 1 : -1;
    p.arms[i].rotation.set(0, 0, -s * 2.5); p.elbows[i].rotation.set(0, 0, -s * (.25 + Math.sin(t * 9) * .45));
  }
  function rest(p, i) { p.arms[i].rotation.set(0, 0, (i ? 1 : -1) * .08); p.elbows[i].rotation.set(-.25, 0, 0); }
  /* dáng đi: hông đưa trước sau, gối gập khi nhấc chân, tay vung ngược chân, người nhấp nhô nhẹ */
  function walkPose(p, ph, amp) {
    const s0 = Math.sin(ph), c0 = Math.cos(ph);
    p.legs[0].rotation.x = s0 * .42 * amp; p.legs[1].rotation.x = -s0 * .42 * amp;
    p.knees[0].rotation.x = Math.max(0, -c0) * .85 * amp + .05; p.knees[1].rotation.x = Math.max(0, c0) * .85 * amp + .05;
    p.arms[0].rotation.set(-s0 * .38 * amp, 0, -.08); p.arms[1].rotation.set(s0 * .38 * amp, 0, .08);
    p.elbows[0].rotation.set(-.3 - Math.max(0, s0) * .3 * amp, 0, 0); p.elbows[1].rotation.set(-.3 - Math.max(0, -s0) * .3 * amp, 0, 0);
    p.body.position.y = .93 + Math.abs(c0) * .025 * amp; p.body.rotation.y = s0 * .07 * amp; p.head.rotation.y = -s0 * .06 * amp;
  }
  function standPose(p) {
    for (let i = 0; i < 2; i++) { p.legs[i].rotation.x = 0; p.knees[i].rotation.x = .04; }
    p.body.position.y = .93; p.body.rotation.y = 0;
  }

  return {
    /* bấm chuông: ai ở gần thì quay lại vẫy tay */
    bell(rider) {
      for (const g of [...walkers, ...farmers, ...kids]) {
        const o = g.p.root.position; if (Math.hypot(o.x - rider.x, o.z - rider.z) < 32 && g.p.root.visible) g.wave = 2.8;
      }
    },
    update(t, dt, rider, { night, rain, wind }) {
      const home = night > .55;
      // người đi dạo
      for (const w of walkers) {
        const o = w.p.root;
        if (!w.placed || Math.hypot(o.position.x - rider.x, o.position.z - rider.z) > 260) placeWalker(w, rider);
        o.visible = !home;
        if (!o.visible) { w.placed = false; continue; }
        o.visible = Math.hypot(o.position.x - rider.x, o.position.z - rider.z) < 170;   // xa quá thì không vẽ
        w.p.umb.visible = rain > .4;
        const waving = w.wave > 0; w.wave -= dt;
        if (!waving) stepWalker(w, w.sp * dt);
        const e = w.e, tt = Math.min(1, Math.max(0, w.s / e.len));
        e.curve.getPointAt(tt, tmp); e.curve.getTangentAt(tt, tan); if (w.dir < 0) tan.negate();
        // tránh xe: người chơi tới gần thì nép sát mép đường phía bên kia
        const rx = rider.x - tmp.x, rz = rider.z - tmp.z, rl = -rx * tan.z + rz * tan.x, rd = Math.hypot(rx, rz);
        const edge = e.w / 2 - .45, goal = rd < 7 ? (rl > 0 ? -edge : edge) : edge * .55;
        w.lat += (goal - w.lat) * Math.min(1, dt * 2.5);
        const x = tmp.x - tan.z * w.lat, z = tmp.z + tan.x * w.lat;
        o.position.set(x, height(x, z) + .08, z);
        if (rd > 140) continue;                                // xa thì khỏi cử động cho nhẹ máy
        if (waving) { faceTo(o, rider.x, rider.z, Math.min(1, dt * 6)); standPose(w.p); waveArm(w.p, 1, t); rest(w.p, 0); }
        else {
          o.rotation.y = Math.atan2(tan.x, tan.z);
          walkPose(w.p, t * w.sp * 5.4 + w.ph, 1);
          if (w.p.umb.visible) { w.p.arms[1].rotation.set(-.55, 0, .2); w.p.elbows[1].rotation.set(-1.3, 0, 0); }
        }
      }
      // nông dân: cúi làm cỏ, thỉnh thoảng đứng thẳng lưng nghỉ; nghe chuông thì đứng lên vẫy
      for (const f of farmers) {
        const o = f.p.root, fd = Math.hypot(o.position.x - rider.x, o.position.z - rider.z); o.visible = !home && rain < .6 && fd < 200; if (!o.visible) continue;
        const p = f.p;
        if (f.wave > 0) { f.wave -= dt; p.body.rotation.x += (0 - p.body.rotation.x) * Math.min(1, dt * 5); faceTo(o, rider.x, rider.z, Math.min(1, dt * 4)); waveArm(p, 0, t); continue; }
        const cyc = (t + f.ph) % 14, resting = cyc > 11, k = Math.min(1, dt * 3);
        p.body.rotation.x += ((resting ? -.05 : .8) - p.body.rotation.x) * k;
        for (let i = 0; i < 2; i++) { p.legs[i].rotation.x += ((resting ? 0 : -.35) - p.legs[i].rotation.x) * k; p.knees[i].rotation.x += ((resting ? .04 : .55) - p.knees[i].rotation.x) * k; }
        if (resting) { rest(p, 0); p.arms[1].rotation.set(0, 0, .08); p.elbows[1].rotation.set(-.4, 0, 0); p.head.rotation.x = -.1; }
        else {
          const hk = Math.sin(t * 2.6 + f.ph);                  // nhịp cuốc
          p.arms[1].rotation.set(-.9 + hk * .35, 0, .1); p.elbows[1].rotation.set(-.5 - hk * .25, 0, 0);
          p.arms[0].rotation.set(-.8 + hk * .3, 0, -.1); p.elbows[0].rotation.set(-.6, 0, 0); p.head.rotation.x = .2;
        }
      }
      // bò: cúi gặm cỏ, nhai, ve vẩy đuôi; thỉnh thoảng thong thả đi vài bước rồi đổi hướng
      for (const herd of herds) for (const b of herd) {
        const o = b.c.root, d = Math.hypot(o.position.x - rider.x, o.position.z - rider.z); o.visible = d < 260; if (!o.visible || d > 220) continue;
        const C = b.c;
        C.tail.rotation.z = Math.sin(t * 2.1 + b.ph) * .3 * Math.max(.6, wind) + Math.sin(t * 5.3 + b.ph) * .08;
        if (b.walk > 0) {
          b.walk -= dt; o.rotation.y += b.turn * dt; b.gait += dt * 2.6;
          const nx = o.position.x + Math.sin(o.rotation.y) * .6 * dt, nz = o.position.z + Math.cos(o.rotation.y) * .6 * dt;
          if (roadDist(nx, nz) > 5 && Math.hypot(nx - b.hx, nz - b.hz) < 16) { o.position.x = nx; o.position.z = nz; o.position.y = height(nx, nz); } else b.turn = 1.2;
          // bước bốn nhịp: sau trái, trước trái, sau phải, trước phải
          [.5, 0, .75, .25].forEach((off, i) => {
            const ph = (b.gait + off) * PI * 2, front = i < 2;
            C.legs[i].rotation.x = Math.sin(ph) * .32;
            C.knees[i].rotation.x = Math.max(0, Math.cos(ph)) * (front ? .7 : -.6);
          });
          C.neck.rotation.x += (.15 + Math.sin(b.gait * PI * 4) * .04 - C.neck.rotation.x) * Math.min(1, dt * 2);
        } else {
          for (let i = 0; i < 4; i++) { C.legs[i].rotation.x *= .9; C.knees[i].rotation.x *= .9; }
          C.neck.rotation.x += (.95 - C.neck.rotation.x) * Math.min(1, dt * 1.5);
          C.neck.rotation.z = Math.sin(t * 7 + b.ph) * .03;                            // nhai cỏ
          if (Math.random() < dt * .04) { b.walk = 3 + Math.random() * 4; b.turn = (Math.random() - .5) * .8; }
        }
      }
      // diều: bay cao theo gió, đuôi ve vẩy; tối hoặc mưa thì cất diều về
      for (const k of kids) {
        const out = !home && rain < .3; k.p.root.visible = k.kite.visible = k.line.visible = out; if (!out) continue;
        const o = k.p.root;
        if (k.wave > 0) { k.wave -= dt; faceTo(o, rider.x, rider.z, Math.min(1, dt * 5)); waveArm(k.p, 0, t); }
        else { rest(k.p, 0); o.rotation.y = -.6 + Math.sin(t * .3 + k.ph) * .2; }
        const h = 18 + wind * 5 + Math.sin(t * .4 + k.ph) * 2;
        k.kite.position.set(k.home.x - 12 - wind * 3 + Math.sin(t * .7 + k.ph) * 2.5, k.home.y + h, k.home.z + 8 + Math.cos(t * .5 + k.ph) * 2);
        k.kite.lookAt(o.position.x, k.kite.position.y - 4, o.position.z);
        k.kite.rotation.z += Math.sin(t * 1.6 + k.ph) * .25 * wind;
        const tp = k.tail.geometry.attributes.position;
        for (let i = 1; i < tp.count; i++) tp.setX(i, Math.sin(t * 4 + i * .7) * .12 * i * wind);
        tp.needsUpdate = true;
        k.p.hands[1].getWorldPosition(hand);
        const lp = k.line.geometry.attributes.position; lp.setXYZ(0, hand.x, hand.y, hand.z); lp.setXYZ(1, k.kite.position.x, k.kite.position.y - .9, k.kite.position.z); lp.needsUpdate = true;
      }
    },
  };
}

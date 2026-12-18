/* Trái Đất nhìn từ không gian: lục địa vẽ từ đường bờ biển giản lược (bản đồ ngày nay; 7 triệu năm qua các
   lục địa xê dịch không đáng kể ở tỉ lệ này), mây, quầng khí quyển, sao. Dùng cho mở đầu và các bản đồ di cư. */
import * as THREE from 'three';
import { rng } from '../film.js';
import { glowDot } from '../chapters/rig.js';

/* đường bờ biển (kinh độ, vĩ độ), giản lược bằng tay */
const LAND = {
  africa: [[-17, 21], [-16, 28], [-10, 30], [-6, 35.8], [10, 37], [11, 33], [20, 31], [25, 31.5], [32, 31], [34, 28], [37, 22], [39, 15], [43, 12], [51, 11.5], [48, 5], [41, -2], [40, -10], [40.5, -15], [35, -23], [32.5, -28], [27, -34], [20, -35], [18, -32], [14, -23], [12, -17], [13, -12], [9, -1], [9.5, 4], [4, 6.3], [-4, 5], [-8, 4.5], [-13, 8], [-16.5, 12], [-17, 15]],
  madagascar: [[44, -25], [47, -25], [50, -15], [49.5, -12], [47, -14], [44, -17]],
  eurasia: [[-9, 37], [-9, 43], [-2, 43.5], [-4.5, 48], [2, 51], [5, 53], [8.5, 54], [8, 57], [5, 61], [10, 64], [16, 69], [25, 71], [33, 69.5], [41, 67], [44, 68], [54, 68.5], [60, 69.5], [69, 73], [80, 73], [88, 75.5], [100, 77], [113, 73.5], [128, 72.5], [140, 72], [152, 71], [160, 70], [170, 70], [180, 66], [177, 62], [170, 60], [163, 56], [156, 51], [155, 57], [142, 59], [135, 54.5], [141, 52], [140, 48], [135, 43], [130, 42.5], [129, 35], [126.5, 34.5], [126, 37.7], [125, 40], [121.5, 40.5], [122, 37], [119, 35], [121, 32], [122, 30], [119.5, 26], [117, 23.5], [113, 22], [108.5, 21.5], [106, 20], [106.5, 17], [109, 12], [105, 8.6], [100.5, 13.5], [99, 10], [100.5, 7], [103.5, 1.5], [101, 2.5], [98.5, 8], [98, 16], [94.5, 17], [92, 21], [89, 22], [87, 21.5], [85, 19.5], [80.3, 15.8], [80, 10], [77.5, 8], [76, 10], [73, 17], [72.6, 21], [68.5, 23.5], [66.5, 25.4], [61.5, 25.2], [57, 25.7], [56.3, 27], [54, 26.7], [51.5, 27.9], [50, 29.5], [48, 30], [48.5, 28], [50, 26], [51.6, 24.3], [54, 24.1], [56, 24.9], [56.4, 26.3], [57.5, 23.7], [59.8, 22.5], [57.8, 19], [55, 17.5], [52, 16], [48.5, 14], [45, 12.7], [43.4, 12.7], [42.7, 15.5], [41, 19.5], [39, 21.5], [37.2, 24.8], [35.2, 28], [34.9, 29.5], [34.3, 28], [33.6, 28], [32.6, 29.9], [32.3, 31.2], [34.2, 31.3], [35, 33], [36, 35.5], [36, 36.8], [32, 36.2], [28, 36.6], [26.5, 38.5], [26, 40.3], [24, 40.8], [23, 39.5], [22.5, 36.5], [21.5, 37.5], [19.5, 40.5], [19.5, 42], [16, 43.5], [13.7, 45.6], [12.3, 45.2], [14, 42], [16, 41], [18.5, 40.2], [16, 38], [15.6, 38], [15.7, 40], [12, 41.8], [10.3, 43.5], [8.7, 44.4], [6.5, 43.1], [3.2, 43.3], [3.2, 42], [0.5, 40.6], [-0.5, 38.5], [-2, 36.7], [-5.6, 36], [-6.2, 36.5], [-7.5, 37.1]],
  britain: [[-5.7, 50], [1.5, 51], [1.7, 52.7], [0, 53.5], [-1.5, 55], [-2, 57], [-3.5, 58.6], [-5, 58.6], [-6, 57], [-5, 55], [-3, 54.5], [-4.5, 53.3], [-4.5, 52], [-5.3, 51.7]],
  ireland: [[-6, 52], [-6, 54], [-7.5, 55.3], [-10, 54], [-10, 52]],
  iceland: [[-24, 65.5], [-22, 64], [-18, 63.4], [-14, 64.3], [-13.5, 65.5], [-16, 66.5], [-22, 66.4]],
  honshu: [[130, 31], [131.5, 31.5], [132, 33.8], [135, 33.5], [137, 34.5], [139.8, 35], [141, 36], [141, 38.5], [142, 40], [141.4, 41.5], [140, 40.5], [139.8, 38.5], [138.5, 37.5], [137, 37], [136, 35.7], [133, 35.5], [130.9, 34.3]],
  hokkaido: [[140, 42], [141.5, 41.5], [143.5, 42], [145.5, 43.3], [142, 45.4], [141.5, 43.8]],
  srilanka: [[79.8, 6], [81.8, 7], [81, 9.5], [80, 9.6]],
  taiwan: [[120, 22], [121.8, 24.5], [121, 25.2], [120.1, 23.5]],
  hainan: [[108.6, 19], [110.5, 20], [111, 19.5], [109.5, 18.2]],
  sumatra: [[95.3, 5.6], [97.5, 5.2], [100.4, 2.1], [104.5, -1], [106, -3], [106, -5.8], [104.5, -5.9], [102, -4], [99, -0.5], [97.5, 2]],
  java: [[105.2, -6.8], [108, -6.3], [111, -6.4], [114.5, -7.7], [114.4, -8.7], [111, -8.2], [108, -7.8], [106, -7.4]],
  borneo: [[109, 1.5], [109.6, -1], [110.5, -3], [114.5, -4], [116.5, -3.5], [116.5, -1], [117.8, 1], [119, 5], [117, 7], [115.5, 5], [113, 3.2], [111, 1.6]],
  sulawesi: [[119.4, -5.5], [120.4, -5.6], [120.4, -2.5], [121.1, -2.8], [122, -4.5], [123.2, -5.4], [122.5, -3], [121.3, -1.5], [123.2, -1], [122.9, 0.5], [124.5, 0.4], [125.2, 1.5], [124, 1], [121, 1.3], [120, 0.5], [119.7, -0.8], [118.8, -2.6], [119.5, -3.5]],
  sunda: [[115, -8.3], [119, -8.2], [123, -8.1], [123, -8.9], [119, -8.9], [115, -8.9]],
  luzon: [[120, 16.5], [120.6, 18.5], [122.3, 18.5], [122, 16.5], [124, 13], [121.5, 13.8], [120.6, 14.4]],
  mindanao: [[122, 7], [124, 8.5], [126.5, 8.5], [126.2, 6], [125, 5.8], [123.5, 7.6]],
  newguinea: [[131, -1], [134, -0.8], [137.5, -1.5], [141, -2.6], [145, -4], [147.5, -6], [150, -10.5], [147, -10.2], [144, -7.8], [141, -9.2], [138, -8.4], [138.5, -6.8], [135, -4.4], [132.5, -3.6]],
  australia: [[114, -22], [113.5, -26], [115, -34], [118, -35], [123, -34], [129, -31.5], [132, -32], [135.5, -35], [138, -35.5], [140, -38], [144, -38.3], [146.5, -39], [150, -37.5], [151.2, -33.8], [153.6, -28.5], [153, -25], [150.8, -22.5], [146.3, -19], [145.4, -15], [143.6, -14], [142.4, -10.8], [141.6, -13], [141.5, -16.8], [140, -17.7], [136.7, -15.5], [136.8, -12.2], [132.6, -11.5], [130, -13], [129, -15], [126, -14], [123, -17], [121, -19.5], [117, -20.7]],
  tasmania: [[144.6, -40.7], [148.3, -40.9], [148, -43.2], [146, -43.6]],
  nzNorth: [[172.7, -34.5], [174.5, -36.8], [178.5, -37.7], [177, -39.5], [175, -41.5], [173.8, -39.3]],
  nzSouth: [[174, -41.3], [173, -43.8], [171, -44.5], [169, -46.6], [166.5, -46], [168, -44], [171.5, -41.7]],
  namerica: [[-168, 65.5], [-166, 68.8], [-156, 71.3], [-141, 69.6], [-128, 70.2], [-115, 68.5], [-108, 68.5], [-95, 68], [-94, 71], [-90, 69], [-85, 69.5], [-82, 66.5], [-86, 64], [-93, 61], [-94.5, 58.5], [-92, 57], [-87, 55.5], [-82.5, 55], [-79.5, 52], [-78.5, 56], [-77, 60], [-78, 62.4], [-73.5, 62.2], [-69.5, 61], [-65, 60], [-61, 56], [-56, 52], [-60, 50], [-66, 49.3], [-64.5, 47.5], [-61, 46], [-66, 45], [-70, 43.5], [-70.5, 41.7], [-74, 40.5], [-76, 38], [-75.5, 35.5], [-78, 33.8], [-81, 31.5], [-80.2, 27], [-80.4, 25.2], [-81.8, 26.7], [-82.8, 29], [-85, 29.7], [-89, 30.3], [-91, 29.2], [-94, 29.6], [-97.4, 27.5], [-97.5, 24], [-97.8, 22], [-95, 18.7], [-91.5, 18.5], [-90.3, 21], [-87, 21.5], [-87.5, 18.5], [-88.2, 16], [-84, 15.8], [-83.5, 11], [-81.5, 9], [-79.5, 9.5], [-77.5, 8.5], [-78.5, 7.5], [-80.5, 7.3], [-83, 8.3], [-85.7, 10], [-87.5, 13], [-91.5, 14], [-94.5, 16], [-97, 16], [-101, 17.3], [-105.5, 20], [-105.7, 22.5], [-109.4, 23.2], [-110, 24], [-112.5, 27], [-114.5, 30], [-117.1, 32.5], [-120.6, 34.5], [-122.5, 37.8], [-124.3, 40.5], [-124, 46], [-124.7, 48.4], [-127.5, 50.5], [-130.5, 54.5], [-134, 58], [-140, 59.8], [-146, 60.8], [-152, 59], [-158, 56.5], [-163, 55], [-158, 58.5], [-162, 60], [-165, 62.2], [-165, 64.5]],
  baffin: [[-80, 73.5], [-72, 71], [-66, 68], [-61.5, 66.5], [-64.5, 63.5], [-68, 62.5], [-72, 64], [-77, 65.3], [-75, 67.5], [-82, 69.5], [-89, 71]],
  greenland: [[-73, 78], [-66, 80.5], [-55, 82.2], [-30, 83.5], [-20, 82], [-18, 77], [-20, 73], [-22, 70.5], [-26, 68.5], [-32, 68], [-40, 65], [-43, 60], [-48, 61], [-51.5, 64.5], [-54, 67.5], [-55, 71], [-58, 75.5], [-66, 76.5]],
  cuba: [[-85, 21.8], [-82, 23.1], [-77, 22], [-74.2, 20.2], [-77.5, 19.9], [-80, 21.6]],
  hispaniola: [[-74.4, 18.4], [-72, 19.9], [-68.5, 18.6], [-71, 18]],
  samerica: [[-77.5, 8.5], [-75.5, 10.5], [-71.5, 12.3], [-68, 10.5], [-63, 10.7], [-60, 8.5], [-57, 6], [-52, 5], [-50, 1.8], [-48.5, -1], [-44, -2.5], [-38.5, -3.8], [-35, -5.5], [-35, -9], [-39, -13.5], [-39.5, -18], [-40.8, -22], [-44, -23], [-48.5, -26], [-50, -30], [-53.4, -34], [-58.4, -34.5], [-57, -37], [-62, -39], [-65, -41], [-64, -43], [-67.5, -46], [-66, -48], [-69, -51], [-68.5, -52.5], [-70.5, -55], [-74, -52], [-75.5, -47], [-73.5, -42], [-73.5, -37], [-71.5, -30], [-70.3, -18.5], [-75.5, -15], [-78.5, -9], [-81.2, -5.5], [-80, -2], [-80, 1], [-78.8, 1.8], [-77.3, 4], [-77.5, 7]],
};
const WATER = {                                               // biển nội địa nằm trong khối lục địa
  black: [[28, 41.2], [29, 41.2], [31, 41.1], [34, 42], [36, 41.7], [41.5, 41.5], [41.7, 42.5], [39.5, 44], [37.5, 45], [38, 47], [35, 45.3], [33.5, 44.5], [32.5, 45.5], [30, 46.5], [29.5, 45], [28.5, 43.5]],
  caspian: [[47, 45], [49, 46.5], [51.5, 47], [53, 45], [51, 44], [52.8, 41.5], [53, 40], [54, 37.5], [51, 36.7], [49, 37.6], [49.5, 40.5], [47.5, 42.5]],
  baltic: [[10, 54], [14, 54], [19, 54.5], [21, 55], [21, 57], [23.5, 59.5], [30, 60], [29, 61], [25, 60.5], [22, 61], [21.5, 63.5], [25, 65.5], [22, 65.8], [17.5, 62.5], [18.5, 60], [16.5, 57], [14.5, 56], [12.5, 56]],
};

export const ll = (lon, lat, r = 1, out = new THREE.Vector3()) => {
  const a = THREE.MathUtils.degToRad(lon), b = THREE.MathUtils.degToRad(lat);
  return out.set(r * Math.cos(b) * Math.sin(a), r * Math.sin(b), r * Math.cos(b) * Math.cos(a));
};

const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const win = (x, a, b, w = 4) => sstep(a - w, a + w, x) * (1 - sstep(b - w, b + w, x));

function mapTexture(W) {
  const H = W / 2, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'), X = lon => ((lon + 180) / 360) * W, Y = lat => ((90 - lat) / 180) * H;
  const poly = (pts, col) => { g.fillStyle = col; g.beginPath(); pts.forEach(([a, b], i) => (i ? g.lineTo(X(a), Y(b)) : g.moveTo(X(a), Y(b)))); g.closePath(); g.fill(); };
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  Object.values(LAND).forEach(p => poly(p, '#fff'));
  Object.values(WATER).forEach(p => poly(p, '#000'));
  g.fillStyle = '#fff'; g.fillRect(0, Y(-70), W, H - Y(-70));                       // châu Nam Cực
  const mask = g.getImageData(0, 0, W, H), d = mask.data, out = g.createImageData(W, H), o = out.data, R = rng(9);
  const noise = new Float32Array(64 * 32).map(() => R());
  // nhiễu tuần hoàn (ô cuối nối liền ô đầu) để lớp nhiễu nhỏ lặp lại không tạo đường nối trên quả cầu
  const nz = (u, v) => { const x = u * 64, y = v * 32, i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, at = (a, b) => noise[(b % 32) * 64 + (a % 64)];
    return (at(i, j) * (1 - fx) + at(i + 1, j) * fx) * (1 - fy) + (at(i, j + 1) * (1 - fx) + at(i + 1, j + 1) * fx) * fy; };
  for (let y = 0; y < H; y++) {
    const lat = 90 - (y / H) * 180, al = Math.abs(lat);
    for (let x = 0; x < W; x++) {
      const k = (y * W + x) * 4, lon = (x / W) * 360 - 180, n = nz(x / W, y / H) * 0.6 + nz(((x * 4) % W) / W, ((y * 4) % H) / H) * 0.4;
      let r, gg, b;
      if (d[k] > 127) {
        const belt = Math.exp(-(((al - 23) / 9) ** 2)) * (0.75 + 0.5 * n);
        // vùng hoang mạc chuyển dần theo kinh độ, không cắt thẳng
        const region = lat > 0 ? Math.max(0.15, win(lon, -18, 62) * 1, win(lon, 62, 75) * 0.7, win(lon, -118, -100) * 0.55) : Math.max(0.1, win(lon, 112, 145) * 0.9, win(lon, 14, 26) * 0.55, win(lon, -72, -68) * 0.6);
        const gobi = Math.exp(-(((lat - 43) / 5) ** 2) - (((lon - 102) / 14) ** 2));
        const dry = Math.min(1, belt * region * 1.3 + gobi * 0.8);
        const forest = Math.min(1, Math.max(0, (12 - al) / 6 + (n - 0.5)));
        r = 0.32 + 0.1 * n; gg = 0.42 + 0.1 * n; b = 0.22;                              // đồng cỏ, rừng ôn đới
        r += (0.12 + 0.05 * n - r) * forest; gg += (0.28 + 0.07 * n - gg) * forest; b += (0.12 - b) * forest; // rừng nhiệt đới
        r += (0.78 - r) * dry * (0.7 + 0.3 * n); gg += (0.64 - gg) * dry * (0.7 + 0.3 * n); b += (0.42 - b) * dry;
        const taiga = sstep(49, 61, al + (n - 0.5) * 6);                                    // rừng lá kim, chuyển dần
        r += (0.22 - r) * taiga; gg += (0.3 - gg) * taiga; b += (0.2 - b) * taiga;
        const ice = Math.max(sstep(64, 71, al + (n - 0.5) * 5), lon < -15 && lon > -75 && lat > 60 ? 1 : 0);   // băng (và Greenland)
        r += (0.85 - r) * ice; gg += (0.88 - gg) * ice; b += (0.9 - b) * ice;
      } else {
        const deep = 0.6 + 0.4 * n; r = 0.03 * deep; gg = 0.12 * deep; b = 0.3 * deep;
      }
      o[k] = r * 255; o[k + 1] = gg * 255; o[k + 2] = b * 255; o[k + 3] = 255;
    }
  }
  g.putImageData(out, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

export function createEarth({ lite = false } = {}) {
  const group = new THREE.Group();
  const globe = new THREE.Mesh(new THREE.SphereGeometry(1, lite ? 64 : 128, lite ? 32 : 64), new THREE.MeshStandardMaterial({ map: mapTexture(lite ? 1024 : 2048), roughness: 0.8, metalness: 0 }));
  globe.rotation.y = -Math.PI / 2;                            // để ll() khớp với ảnh bản đồ: kinh độ 0 hướng +z
  const earth = new THREE.Group(); earth.add(globe); group.add(earth);

  // mây: nhiễu thưa, trôi chậm
  const cc = document.createElement('canvas'); cc.width = 512; cc.height = 256;
  const cg = cc.getContext('2d'), R = rng(4);
  for (let i = 0; i < 420; i++) {
    const x = R() * 512, y = 30 + R() * 196, r = 2 + R() * 7;
    const gr = cg.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,.28)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    cg.fillStyle = gr; cg.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const clouds = new THREE.Mesh(new THREE.SphereGeometry(1.012, 64, 32), new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(cc), transparent: true, depthWrite: false, roughness: 1 }));
  earth.add(clouds);

  // quầng khí quyển xanh ở rìa
  const atm = new THREE.Mesh(new THREE.SphereGeometry(1.08, 64, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'varying vec3 vN; varying vec3 vV; void main(){ float f = pow(1. - abs(dot(vN, vV)), 2.2); gl_FragColor = vec4(vec3(.35, .6, 1.) * f * 1.4, f); }',
  }));
  group.add(atm);

  // sao
  const sp = new Float32Array(1500 * 3);
  for (let i = 0; i < 1500; i++) { const v = new THREE.Vector3(R() - 0.5, R() - 0.5, R() - 0.5).normalize().multiplyScalar(60 + R() * 40); sp.set([v.x, v.y, v.z], i * 3); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const stars = new THREE.Points(sg, new THREE.PointsMaterial({ size: 0.25, map: glowDot(), transparent: true, depthWrite: false, color: '#dfe8ff' }));
  group.add(stars);

  const sun = new THREE.DirectionalLight('#fff3e2', 3.0); sun.position.set(4, 1.5, 5);
  group.add(sun, new THREE.AmbientLight('#3a4a6a', 0.55));

  /* đường di cư: cung sáng trên mặt cầu, mọc dần theo k (0 → 1) */
  const arcs = [];
  function arc(from, to, { color = '#ffcf7a', lift = 0.08, r = 0.004 } = {}) {
    const a = ll(...from, 1), b = ll(...to, 1), pts = [];
    for (let i = 0; i <= 48; i++) { const t = i / 48, p = a.clone().lerp(b, t).normalize(); pts.push(p.multiplyScalar(1.003 + lift * Math.sin(Math.PI * t) * a.distanceTo(b) * 0.5)); }
    const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 64, r, 6, false);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    const dot = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowDot(), color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    dot.scale.setScalar(0.05); earth.add(m, dot);
    const total = geo.index.count, curve = geo.parameters.path, A = { mesh: m, dot, set(k) {
      m.geometry.setDrawRange(0, Math.floor((total * Math.max(0, Math.min(1, k))) / 36) * 36);
      dot.visible = k > 0; curve.getPoint(Math.max(0, Math.min(1, k)), dot.position);
    } };
    A.set(0); arcs.push(A); return A;
  }
  /* điểm đánh dấu có nhãn */
  function pin(lon, lat, color = '#ffe2a8', size = 0.035) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowDot(), color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    ll(lon, lat, 1.006, s.position); s.scale.setScalar(size); earth.add(s); return s;
  }

  return {
    group, earth, clouds, arc, pin,
    update(t) { clouds.rotation.y = t * 0.004; },
  };
}

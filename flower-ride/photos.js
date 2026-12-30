/* Ảnh chụp dùng trong cảnh: hoa (img/), còn trời, cỏ, cây, sỏi dùng chung với trang tập lái. Nguồn: img/NGUON.md */
import * as THREE from 'three';

const loader = new THREE.TextureLoader();
export const FLOWERS = ['huong', 'cai', 'tgm', 'cuc', 'oai', 'coh', 'daq', 'mix', 'wild', 'grass'];
const SHARED = ['grass', 'grass-n', 'asphalt', 'asphalt-n', 'tree', 'tree-n', 'sky-day', 'sky-rain', 'sky-night'];
/* mạng hỏng, ảnh không về: dùng một màu trơn (hoa và cây thì trong suốt) để vẫn đạp xe được */
const PLAIN = { grass: [92, 112, 58, 255], asphalt: [118, 118, 118, 255], 'grass-n': [128, 128, 255, 255], 'asphalt-n': [128, 128, 255, 255], 'tree-n': [128, 128, 255, 255], 'sky-day': [80, 110, 170, 255], 'sky-rain': [150, 155, 160, 255], 'sky-night': [0, 0, 0, 255] };
function plain(name) { const t = new THREE.DataTexture(new Uint8Array(PLAIN[name] || [0, 0, 0, 0]), 1, 1); t.needsUpdate = true; return t; }
async function photo(name, flower) {
  const u = new URL((flower ? './img/' : '../driving-test/img/') + name + '.webp', import.meta.url).href;
  const t = await loader.loadAsync(u).catch(() => loader.loadAsync(u + '?lai')).catch(() => plain(name));
  t.colorSpace = name.endsWith('-n') ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = THREE.RepeatWrapping;
  if (name.startsWith('sky')) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.anisotropy = 1; } else if (!flower) t.wrapT = THREE.RepeatWrapping;
  return t;
}
export const loadSky = name => photo(name, false);
export async function loadPhotos() {
  const names = SHARED.filter(n => n !== 'sky-night');          // ảnh trời đêm chỉ tải khi trời tối
  const [a, f] = await Promise.all([Promise.all(names.map(n => photo(n, false))), Promise.all(FLOWERS.map(n => photo(n, true)))]);
  return { ...Object.fromEntries(names.map((n, i) => [n, a[i]])), flowers: Object.fromEntries(FLOWERS.map((n, i) => [n, f[i]])) };
}

/* Cảnh riêng: so sánh kích thước. 1 đơn vị = bán kính Trái Đất. Các thiên thể xếp liền nhau từ trái sang phải,
   từ nhỏ tới lớn; mỗi bước camera lùi ra để thấy vật trước nhỏ đi bao nhiêu. */
import { COMPARE, BODIES } from '../data.js';

export function build(THREE, ctx) {
  const group = new THREE.Group(), targets = {};
  let x = 0, prev = 0;
  COMPARE.forEach((c, i) => {
    x += i ? prev + c.r * 1.08 : 0; prev = c.r;
    const color = (BODIES[c.id] || {}).color || '#ffffff';
    let mesh;
    if (c.star) {
      // ngôi sao: tự phát sáng, dùng ảnh bề mặt Mặt Trời nhuộm theo màu sao
      // lấy độ sáng tối của bề mặt Mặt Trời rồi tô theo màu của từng sao (sao xanh trắng không bị nhuộm cam)
      const m = new THREE.ShaderMaterial({
        uniforms: { map: { value: null }, uColor: { value: new THREE.Color(color) } },
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
        fragmentShader: `uniform sampler2D map; uniform vec3 uColor; varying vec2 vUv;
          void main(){ vec3 t = texture2D(map, vUv).rgb; float y = dot(t, vec3(.3, .55, .15));
            gl_FragColor = vec4(uColor * (.55 + 1.1 * y), 1.);
            #include <colorspace_fragment>
          }`,
      });
      ctx.skin(m, 'sun', 'map');
      mesh = new THREE.Mesh(new THREE.SphereGeometry(c.r, 64, 32), m);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: ctx.glow, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: .55 }));
      halo.scale.setScalar(c.r * 4); mesh.add(halo);
    } else {
      const m = new THREE.MeshStandardMaterial({ color, roughness: 1, metalness: 0 }); ctx.skin(m, c.tex);
      mesh = new THREE.Mesh(new THREE.SphereGeometry(c.r, 64, 32), m);
    }
    mesh.position.set(x, c.r, 0);   // cùng đứng trên một mặt sàn tưởng tượng
    group.add(mesh);
    targets[c.id] = { obj: mesh, viewDist: c.r * 3.6, radius: c.r, phi: 1.42 };
  });
  const light = new THREE.DirectionalLight('#ffffff', 2.4); light.position.set(-1, .6, 1); group.add(light);
  group.add(new THREE.AmbientLight('#8090c0', .25));

  return {
    group, targets, labels: [], unitKm: 6371, home: 'trai-dat', anchor: null, anchorScale: 1, leaveDist: 2e6, near: .01, far: 1e7, bgStars: .7,
    kmFrom: () => 0,
    update(dt, t, camera) {
      for (const k in targets) targets[k].obj.rotation.y += dt * .05;
      const d = camera.position.distanceTo(group.position) + 1;
      camera.near = Math.max(.01, d * 2e-4); camera.far = d * 40 + 1e5; camera.updateProjectionMatrix();
    },
  };
}

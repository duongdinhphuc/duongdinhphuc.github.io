/* Tầng 1: Trái Đất và Mặt Trăng, đúng tỉ lệ thật. 1 đơn vị = bán kính Trái Đất (6.371 km),
   nên Mặt Trăng ở xa 60 đơn vị: thấy rõ hai thiên thể cách nhau xa tới mức nào. */
export function build(THREE, ctx) {
  const group = new THREE.Group();
  const SUN = new THREE.Vector3(1, .18, .55).normalize();
  const seg = ctx.mobile ? 64 : 96;

  // Trái Đất: trộn ảnh ngày và đêm theo hướng Mặt Trời, có vệt sáng hoàng hôn
  const earthMat = new THREE.ShaderMaterial({
    uniforms: { map: { value: null }, night: { value: null }, clouds: { value: null }, uCloud: { value: 0 }, uSun: { value: SUN }, uBase: { value: new THREE.Color('#2f6fb5') } },
    vertexShader: `varying vec2 vUv; varying vec3 vN; void main(){ vUv = uv; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
    fragmentShader: `uniform sampler2D map, night, clouds; uniform float uCloud; uniform vec3 uSun, uBase; varying vec2 vUv; varying vec3 vN;
      void main(){ float l = dot(normalize(vN), uSun);
        vec3 day = texture2D(map, vUv).rgb; if (day == vec3(0.)) day = uBase;
        vec3 nit = texture2D(night, vUv).rgb; nit = nit * nit * vec3(1.6, 1.25, .8) * 1.8;
        float k = smoothstep(-.06, .1, l);
        vec3 c = mix(nit, day * (.04 + 1.05 * max(l, 0.)), k);
        // mây: chiếu sáng cùng một hướng với mặt đất, nên mặt tối có mây cũng tối theo
        float cl = texture2D(clouds, vUv).r * uCloud;
        c = mix(c, vec3(1.) * (.015 + 1.05 * max(l, 0.)), cl * .9);
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`,
  });
  ctx.skin(earthMat, 'earth', 'map'); ctx.skin(earthMat, 'earth-night', 'night');
  ctx.skin(earthMat, 'earth-clouds', 'clouds', false, () => { earthMat.uniforms.uCloud.value = 1; });
  const earth = new THREE.Mesh(new THREE.SphereGeometry(1, seg, seg / 2), earthMat);
  const tilt = new THREE.Group(); tilt.rotation.z = 23.4 * Math.PI / 180; tilt.add(earth); group.add(tilt);


  // viền khí quyển xanh
  const ATM = 1.035, limb = Math.sqrt(1 - 1 / (ATM * ATM));   // độ dày khí quyển; cos góc nhìn tại mép hành tinh
  const atmo = new THREE.Mesh(new THREE.SphereGeometry(ATM, seg, seg / 2), new THREE.ShaderMaterial({
    uniforms: { uSun: { value: SUN }, uLimb: { value: limb } },
    vertexShader: `varying vec3 vN, vW; void main(){ vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform vec3 uSun; uniform float uLimb; varying vec3 vN, vW; void main(){ vec3 v = normalize(cameraPosition - vW);
      float f = pow(clamp(abs(dot(v, vN)) / uLimb, 0., 1.), 2.5); float l = clamp(dot(vN, uSun) + .3, 0., 1.);
      gl_FragColor = vec4(vec3(.32, .58, 1.) * f * l * 1.4, f * l); }`,
    side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  group.add(atmo);

  // ánh sáng cho mây và Mặt Trăng
  const light = new THREE.DirectionalLight('#ffffff', 2.6); light.position.copy(SUN).multiplyScalar(100); group.add(light);
  group.add(new THREE.AmbientLight('#8090c0', .06));

  // Mặt Trăng: cách 60 đơn vị, bán kính 0,273
  const moonMat = new THREE.MeshStandardMaterial({ color: '#9a978f', roughness: 1, metalness: 0 }); ctx.skin(moonMat, 'moon');
  const moon = new THREE.Mesh(new THREE.SphereGeometry(.273, 48, 24), moonMat);
  const moonOrbit = new THREE.Group(); moonOrbit.rotation.x = 5.1 * Math.PI / 180; moon.position.set(60.3, 0, 0); moonOrbit.add(moon); group.add(moonOrbit);
  moonOrbit.rotation.y = 2.2;
  // quỹ đạo Mặt Trăng: vòng mảnh
  const ring = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 256 }, (_, i) => { const a = i / 256 * Math.PI * 2; return new THREE.Vector3(Math.cos(a) * 60.3, 0, Math.sin(a) * 60.3); })),
    new THREE.LineBasicMaterial({ color: '#7f9dff', transparent: true, opacity: .18 }));
  moonOrbit.add(ring);

  // Trạm vũ trụ quốc tế: một chấm sáng bay quanh ở độ cao 420 km
  const issMat = new THREE.SpriteMaterial({ map: ctx.glow, color: '#ffffff', blending: THREE.AdditiveBlending, depthWrite: false });
  const iss = new THREE.Sprite(issMat); iss.scale.setScalar(.03);
  const issOrbit = new THREE.Group(); issOrbit.rotation.x = 51.6 * Math.PI / 180; iss.position.set(1.066, 0, 0); issOrbit.add(iss); group.add(issOrbit);

  // Kính James Webb ở điểm L2: cách 1,5 triệu km, phía đối diện Mặt Trời. Vẽ phóng to rất nhiều để nhìn thấy được.
  const jw = new THREE.Group(); jw.position.copy(SUN).multiplyScalar(-235.4);
  // tấm chắn nắng 5 lớp hình thoi, ánh bạc tím
  const shieldMat = new THREE.MeshStandardMaterial({ color: '#c9bfe6', emissive: '#4a3f6e', metalness: .7, roughness: .3, side: THREE.DoubleSide });
  const shield = new THREE.Group();
  for (let k = 0; k < 5; k++) {
    const l = new THREE.Mesh(new THREE.CircleGeometry(.028, 4), shieldMat); l.scale.set(1.6, 1, 1); l.rotation.x = -Math.PI / 2; l.position.y = -k * .0012; shield.add(l);
  }
  // gương chính: 18 mảnh lục giác mạ vàng xếp thành tổ ong
  const mirror = new THREE.Group(), hexMat = new THREE.MeshStandardMaterial({ color: '#f0c860', emissive: '#7a5a14', metalness: 1, roughness: .2, side: THREE.DoubleSide });
  const h = .0034, hexGeo = new THREE.CircleGeometry(h * .96, 6);
  for (let q = -2; q <= 2; q++) for (let r = -2; r <= 2; r++) {
    if (Math.abs(q + r) > 2 || (!q && !r)) continue;
    const m = new THREE.Mesh(hexGeo, hexMat); m.rotation.z = Math.PI / 6;
    m.position.set(h * Math.sqrt(3) * (q + r / 2), h * 1.5 * r, 0); mirror.add(m);
  }
  mirror.position.set(0, .016, -.004); mirror.rotation.x = -.25;
  const jwGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: ctx.glow, color: '#ffd98a', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: .35 }));
  jwGlow.scale.setScalar(.09);
  jw.add(shield, mirror, jwGlow); jw.lookAt(0, 0, 0); group.add(jw);

  return {
    group, unitKm: 6371, home: 'trai-dat', anchor: null, anchorScale: 1, leaveDist: 320, near: .005, far: 3000, bgStars: 1,
    targets: { 'trai-dat': { obj: earth, viewDist: 4, radius: 1 }, 'mat-trang': { obj: moon, viewDist: 1.9, radius: .273 }, 'james-webb': { obj: jw, viewDist: .12, radius: .03 } },
    // James Webb: gương quay lưng lại Mặt Trời, nên nhìn từ phía khuất nắng mới thấy gương
    sunDir: (id, p, out) => !!(id === 'james-webb' ? out.copy(SUN).negate() : out.copy(SUN)),
    labels: [{ obj: iss, text: 'Trạm vũ trụ ISS', near: 6 }],
    kmFrom: p => Math.max(0, p.length() - 1) * 6371,
    update(dt) {
      earth.rotation.y += dt * .05;
      moonOrbit.rotation.y += dt * .004; moon.rotation.y += dt * .004;
      issOrbit.rotation.y += dt * .9;
    },
  };
}

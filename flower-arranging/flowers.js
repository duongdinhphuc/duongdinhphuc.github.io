/* Vẽ hoa, lá, bình, giấy gói bằng SVG 2D. Mỗi hàm trả về chuỗi SVG, tâm bông ở (0,0), bán kính khoảng 30. */
const FL = (() => {
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const toHex = a => '#' + a.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  /* t > 0: pha trắng, t < 0: pha tối */
  const sh = (h, t) => toHex(hex(h).map(v => t > 0 ? v + (255 - v) * t : v * (1 + t)));
  const mix = (a, b, t) => { const x = hex(a), y = hex(b); return toHex(x.map((v, i) => v + (y[i] - v) * t)); };
  let seed = 1; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const rs = s => { seed = s; };
  const P = (x, y) => `${x.toFixed(1)},${y.toFixed(1)}`;
  const pol = (r, a) => [Math.cos(a) * r, Math.sin(a) * r];
  /* chuyển màu: mỗi lần vẽ một bông tạo mã riêng để nhiều bông cùng trang không lẫn màu */
  let gN = 0;
  const stops = st => st.map(([o, c, op]) => `<stop offset="${o}" stop-color="${c}"${op != null ? ` stop-opacity="${op}"` : ''}/>`).join('');
  const rad = (st, r = 30, cx = 0, cy = 0) => { const id = 'fg' + (++gN); return [`url(#${id})`, `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="${r}">${stops(st)}</radialGradient>`]; };
  const lin = (st, x2 = 0, y2 = 1) => { const id = 'fg' + (++gN); return [`url(#${id})`, `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops(st)}</linearGradient>`]; };
  /* cánh hoa: gốc ở (0,0), mũi hướng lên, dài L rộng W */
  const petal = (L, W) => `M0,0 C${-W},${-L * .15} ${-W * 1.05},${-L * .78} ${-W * .45},${-L} Q0,${-L * 1.07} ${W * .45},${-L} C${W * 1.05},${-L * .78} ${W},${-L * .15} 0,0Z`;
  const pointed = (L, W) => `M0,0 C${W},${-L * .2} ${W * 1.1},${-L * .65} 0,${-L} C${-W * 1.1},${-L * .65} ${-W},${-L * .2} 0,0Z`;

  /* ---------- Hoa ---------- */
  /* màu rất sáng (trắng, kem): tối đi ít hơn và ngả ấm, để lòng hoa không thành màu xám */
  const lum = c => { const [r, g, b] = hex(c); return .3 * r + .59 * g + .11 * b; };
  const dk = (c, t) => lum(c) > 215 ? mix(c, '#b98a6a', -t * .7) : sh(c, t);
  function rose(c, o = {}) {
    const d = dk(c, -.3), dd = dk(c, -.5), l = sh(c, .3);
    const [g, gd] = rad([[0, dk(c, -.38)], [.42, dk(c, -.05)], [.8, c], [1, sh(c, .16)]], 31);
    let s = '<defs>' + gd + '</defs>';
    for (let i = 0; i < 6; i++) {                       // 6 cánh ngoài rộng, chồng nhau thành khối tròn, mép cuộn sáng
      s += `<g transform="rotate(${i * 60 + 10})"><path d="${petal(29, 21)}" fill="${g}" stroke="${d}" stroke-width=".7"/>
        <path d="M-11,-27 Q0,-32 11,-27" stroke="${l}" stroke-width="1.6" fill="none" stroke-linecap="round"/></g>`;
    }
    for (let i = 0; i < 5; i++) s += `<g transform="rotate(${i * 72 - 20})"><path d="${petal(22, 16)}" fill="${g}" stroke="${d}" stroke-width=".7"/><path d="M-8,-21 Q0,-25 8,-21" stroke="${l}" stroke-width="1.3" fill="none" stroke-linecap="round"/></g>`;
    for (let i = 0; i < 3; i++) s += `<g transform="rotate(${i * 120 + 40})"><path d="${petal(15, 12)}" fill="${g}" stroke="${d}" stroke-width=".65"/><path d="M-5.5,-14 Q0,-17 5.5,-14" stroke="${l}" stroke-width="1.1" fill="none" stroke-linecap="round"/></g>`;
    s += `<circle r="9.5" fill="${dd}"/>`;               // lòng hoa: các cánh cuộn chặt
    s += `<path d="M-8.5,2.5 C-9.5,-7 3,-10.5 8.5,-3 C5,-6.5 -3,-6.5 -5.5,1Z" fill="${dk(c, -.1)}" stroke="${d}" stroke-width=".6"/>`;
    s += `<path d="M8.5,-3 C10.5,4.5 2,9.5 -4.5,6.5 C2,6.5 6.5,3 5.5,-2Z" fill="${dk(c, -.02)}" stroke="${d}" stroke-width=".6"/>`;
    s += `<path d="M-4,2 C-4.5,-3 2,-4.5 3.5,-1 C4.5,2 1.5,3.5 -.5,2.5" fill="none" stroke="${dd}" stroke-width="1.3" stroke-linecap="round"/>`;
    s += `<path d="M-6.5,-3.5 C-5,-7.5 2,-8.5 5.5,-5.5" fill="none" stroke="${l}" stroke-width="1.1" stroke-linecap="round" opacity=".9"/>`;
    return s + (o.wax ? wax() : '');
  }
  function chrys(c) {
    rs(7); let s = '';
    const rings = [[28, 25, 11, 4.6], [24, 18.5, 9.5, 4.2], [20, 12.5, 8, 3.8], [14, 6.5, 6.5, 3.2], [8, 2, 4.5, 2.4]];
    rings.forEach(([n, r, len, w], k) => {
      const col = mix(sh(c, -.1), sh(c, .3), k / (rings.length - 1)), off = k * .35;
      for (let i = 0; i < n; i++) {
        const a = i / n * Math.PI * 2 + off, [x, y] = pol(r, a);
        s += `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="${w}" ry="${len / 2 + 1}" transform="rotate(${(a * 180 / Math.PI + 90).toFixed(0)} ${x.toFixed(1)} ${y.toFixed(1)})" fill="${col}" stroke="${sh(c, -.3)}" stroke-width=".4"/>`;
      }
    });
    return s;
  }
  function gerbera(c) {
    const d = sh(c, -.3);
    const [g, gd] = rad([[0, sh(c, -.35)], [.45, sh(c, -.08)], [.75, c], [1, sh(c, .18)]], 35);
    let s = '<defs>' + gd + '</defs>';
    for (let i = 0; i < 24; i++) s += `<g transform="rotate(${i / 24 * 360})"><path d="${petal(34, 4.4)}" fill="${g}" stroke="${d}" stroke-width=".5"/><path d="M0,-12 L0,-31" stroke="${d}" stroke-width=".35" opacity=".7"/></g>`;
    for (let i = 0; i < 24; i++) s += `<g transform="rotate(${(i + .5) / 24 * 360})"><path d="${petal(27, 3.8)}" fill="${g}" stroke="${d}" stroke-width=".5"/></g>`;
    const [cg, cgd] = rad([[0, '#2a1606'], [.6, '#4a2a10'], [1, sh(c, -.4)]], 13);
    s += `<defs>${cgd}</defs><circle r="13" fill="${cg}"/>`;
    for (let i = 0; i < 26; i++) { const [x, y] = pol(10.6, i / 26 * Math.PI * 2); s += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="1.15" fill="#f6d86f" stroke="#a8781c" stroke-width=".25"/>`; }
    for (let i = 0; i < 18; i++) { const [x, y] = pol(7.4, i / 18 * Math.PI * 2 + .2); s += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r=".7" fill="#c9a243"/>`; }
    return s;
  }
  function sunflower() {
    const [g, gd] = rad([[0, '#9a5d05'], [.45, '#e9a20c'], [.72, '#f8c52a'], [1, '#ffdc6a']], 37);
    let s = '<defs>' + gd + '</defs>';
    for (let i = 0; i < 22; i++) s += `<g transform="rotate(${(i + .5) / 22 * 360})"><path d="${pointed(35, 6)}" fill="${g}" stroke="#b9780a" stroke-width=".55"/></g>`;
    for (let i = 0; i < 22; i++) s += `<g transform="rotate(${i / 22 * 360})"><path d="${pointed(32, 5.8)}" fill="${g}" stroke="#c88a0a" stroke-width=".55"/><path d="M0,-17 L0,-29" stroke="#e39b0c" stroke-width=".5"/></g>`;
    const [cg, cgd] = rad([[0, '#2a1606'], [.7, '#5e3514'], [1, '#7a4a1c']], 17);
    s += `<defs>${cgd}</defs><circle r="17" fill="${cg}" stroke="#3a210c" stroke-width=".6"/>`;
    for (let i = 1; i < 120; i++) { const r = Math.sqrt(i) * 1.5, a = i * 2.39996; if (r > 15.8) break; const [x, y] = pol(r, a); s += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(.55 + r / 30).toFixed(2)}" fill="${i % 3 ? '#9a6328' : '#24130a'}"/>`; }
    return s;
  }
  function lily(c) {
    rs(11); const d = sh(mix(c, '#7a6a50', .25), -.3);
    const [g, gd] = rad([[0, '#d6df84'], [.22, mix(c, '#e8eaa0', .35)], [.45, c], [1, sh(c, .1)]], 40);
    let s = '<defs>' + gd + '</defs>';
    [30, 150, 270, 90, 210, 330].forEach((a, i) => {
      const back = i < 3;
      s += `<g transform="rotate(${a})${back ? ' scale(.94)' : ''}"><path d="${pointed(40, 11.5)}" fill="${g}" stroke="${d}" stroke-width=".75"${back ? ' opacity=".92"' : ''}/>
        <path d="M0,-5 Q1.2,-21 0,-35" stroke="${sh(c, .6)}" stroke-width="2.2" fill="none" stroke-linecap="round" opacity=".85"/>
        <path d="M0,-5 Q1.2,-21 0,-35" stroke="${d}" stroke-width=".4" fill="none" opacity=".5"/>`;
      for (let k = 0; k < 6; k++) s += `<circle cx="${(R() * 9 - 4.5).toFixed(1)}" cy="${(-7 - R() * 15).toFixed(1)}" r="${(.55 + R() * .55).toFixed(2)}" fill="${sh(c, -.6)}" opacity=".75"/>`;
      s += '</g>';
    });
    for (let i = 0; i < 6; i++) s += `<g transform="rotate(${i * 60 + 15})"><path d="M0,0 Q3,-10 0,-20" stroke="#9db062" stroke-width="1" fill="none"/><ellipse cx="0" cy="-21" rx="1.7" ry="3.4" fill="#8a3f16" stroke="#5c2a0e" stroke-width=".3"/></g>`;
    s += `<circle r="2.8" fill="#b8c873" stroke="#7d8c40" stroke-width=".4"/>`;
    return s;
  }
  function tulip(c) {
    const d = dk(c, -.32), l = sh(c, .3);
    const [g, gd] = lin([[0, sh(c, .2)], [.55, c], [1, dk(c, -.28)]]), [g2, gd2] = lin([[0, sh(c, .05)], [1, dk(c, -.38)]]);
    return `<defs>${gd}${gd2}</defs><g transform="translate(0,6) scale(1.3)">
      <path d="M-15,6 C-20,-8 -14,-22 -4,-26 C-4,-12 -6,0 -2,12 C-8,12 -12,10 -15,6Z" fill="${g2}" stroke="${d}" stroke-width=".7"/>
      <path d="M15,6 C20,-8 14,-22 4,-26 C4,-12 6,0 2,12 C8,12 12,10 15,6Z" fill="${g2}" stroke="${d}" stroke-width=".7"/>
      <path d="M-13,8 C-15,-6 -8,-22 0,-28 C8,-22 15,-6 13,8 C8,15 -8,15 -13,8Z" fill="${g}" stroke="${d}" stroke-width=".7"/>
      <path d="M-5.5,-19 C-8.5,-10 -8.5,0 -6.5,8" stroke="${l}" stroke-width="2.2" fill="none" stroke-linecap="round" opacity=".75"/>
      <path d="M2.5,-24 Q0,-14 1,10" stroke="${d}" stroke-width=".6" fill="none" opacity=".55"/></g>`;
  }
  function hydrangea(c) {
    rs(5); let s = '';
    const pts = [];
    for (let i = 0; i < 46; i++) { const r = Math.sqrt(i / 46) * 27, a = i * 2.39996; pts.push(pol(r, a)); }
    pts.sort((p, q) => p[1] - q[1]);                    // trên trước, dưới sau: phía dưới đè lên như mái vòm
    for (const [x, y] of pts) {
      const col = mix(sh(c, -.15), sh(c, .25), R() * .6 + (y + 27) / 54 * .4), rot = R() * 90;
      s += `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${rot.toFixed(0)})">`;
      for (let k = 0; k < 4; k++) { const [px, py] = pol(3.3, k * Math.PI / 2); s += `<ellipse cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" rx="3.4" ry="2.9" fill="${col}" stroke="${sh(c, -.35)}" stroke-width=".45"/>`; }
      s += `<circle r=".9" fill="${sh(c, -.4)}"/></g>`;
    }
    return s;
  }
  function carnation(c) {
    rs(9); let s = '';
    /* mép cánh lượn sóng nhỏ, nhiều lớp xếp chồng như cánh cẩm chướng */
    const frill = (r, n, j, rot) => { let d = ''; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2 + rot, rr = r * (1 + (R() - .5) * .08); const [x, y] = pol(rr, a);
      if (!i) { d = 'M' + P(x, y * .94); continue; } const am = (i - .5) / n * Math.PI * 2 + rot, [cx, cy] = pol(rr * (1 + j), am); d += 'Q' + P(cx, cy * .94) + ' ' + P(x, y * .94); } return d + 'Z'; };
    [[24, 18, .16, -.16], [20, 16, .17, -.04], [15.5, 13, .18, -.14], [11, 10, .2, 0], [6.5, 7, .22, -.12]].forEach(([r, n, j, t], k) => {
      s += `<path d="${frill(r, n, j, k * .4)}" fill="${sh(c, t)}" stroke="${sh(c, -.32)}" stroke-width=".6" stroke-linejoin="round"/>`;
      s += `<path d="${frill(r * .9, n, j, k * .4)}" fill="none" stroke="${sh(c, .5)}" stroke-width="1" opacity=".75"/>`;
    });
    return s;
  }
  function baby(c = '#fffdf8') {
    rs(13); let s = ''; const d = dk(c, -.18);
    const tips = [];
    for (let i = 0; i < 9; i++) { const a = -Math.PI / 2 + (R() - .5) * 2.6, r = 16 + R() * 14; tips.push(pol(r, a)); }
    for (const [x, y] of tips) {
      s += `<path d="M0,10 Q${P(x * .3, y * .5)} ${P(x, y)}" stroke="#7d9a5a" stroke-width=".8" fill="none"/>`;
      for (let k = 0; k < 5; k++) s += `<circle cx="${(x + (R() - .5) * 9).toFixed(1)}" cy="${(y + (R() - .5) * 9).toFixed(1)}" r="${(1.6 + R() * 1.1).toFixed(1)}" fill="${c}" stroke="${d}" stroke-width=".4"/>`;
    }
    return s;
  }
  /* bóng mờ phủ lên hoa sáp: bóng nhẹ như sáp */
  const wax = () => `<circle r="28" fill="url(#waxg)" style="mix-blend-mode:screen"/>`;

  /* ---------- Lá (vẽ dọc lên trên, gốc ở 0,0) ---------- */
  function fern(len = 70) {
    let s = `<path d="M0,0 Q4,${-len / 2} 0,${-len}" stroke="#3f7a3a" stroke-width="1.4" fill="none"/>`;
    for (let i = 1; i < 16; i++) {
      const t = i / 16, y = -len * t, w = 13 * (1 - t * .75), x = 4 * Math.sin(t * Math.PI) * .9;
      for (const sd of [-1, 1]) s += `<ellipse cx="${(x + sd * w / 2).toFixed(1)}" cy="${(y - 1).toFixed(1)}" rx="${(w / 2).toFixed(1)}" ry="2.3" transform="rotate(${sd * -25} ${(x + sd * w / 2).toFixed(1)} ${y.toFixed(1)})" fill="${i % 2 ? '#4f9446' : '#3f8439'}"/>`;
    }
    return s;
  }
  function eucalyptus(len = 70) {
    let s = `<path d="M0,0 Q-5,${-len / 2} 2,${-len}" stroke="#7b6b5a" stroke-width="1.2" fill="none"/>`;
    const n = Math.max(8, Math.round(len / 9));
    for (let i = 1; i < n; i++) {
      const t = i / n, y = -len * t, x = -5 * Math.sin(t * Math.PI) * .8 + (i % 2 ? -7 : 7), r = 7.5 - t * 2.5;
      s += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="#8fae9e" stroke="#6f8f80" stroke-width=".6"/><path d="M${P(x - r * .5, y - r * .2)}A${r * .6},${r * .6} 0 0 1 ${P(x + r * .3, y - r * .6)}" stroke="#b9d0c3" stroke-width="1" fill="none"/>`;
    }
    return s;
  }
  function pothos() {
    const [g, gd] = lin([[0, '#5fae5f'], [.6, '#3e8a45'], [1, '#2b6a33']], 1, 1);
    return `<defs>${gd}</defs><path d="M0,0 C-22,-10 -26,-38 -6,-48 C-2,-50 0,-46 0,-44 C0,-46 2,-50 6,-48 C26,-38 22,-10 0,0Z" transform="translate(0,-4)" fill="${g}" stroke="#245a2b" stroke-width=".7"/>
      <path d="M0,-4 Q-1,-26 0,-46" stroke="#9fd09a" stroke-width="1.1" fill="none"/>
      <path d="M-1,-16 Q-8,-20 -14,-20M-1,-28 Q-8,-32 -13,-34M1,-16 Q8,-20 14,-20M1,-28 Q8,-32 13,-34" stroke="#7cbf7c" stroke-width=".7" fill="none"/>`;
  }

  /* ---------- Hoa thêm ---------- */
  function lisianthus(c) {                       // cát tường: cánh rộng xoắn, loại trắng thì viền tím
    const two = lum(c) > 225, edge = two ? '#9a68c8' : dk(c, -.22), d = dk(c, -.3), l = sh(c, .35);
    const [g, gd] = rad([[0, mix(c, '#d9e6b0', .4)], [.45, c], [.82, two ? mix(c, edge, .12) : c], [1, two ? mix(c, edge, .75) : sh(c, .15)]], 30);
    let s = `<defs>${gd}</defs>`;
    for (let i = 0; i < 5; i++) s += `<g transform="rotate(${i * 72 + 8})"><path d="${petal(29, 21)}" fill="${g}" stroke="${d}" stroke-width=".7"/>
      <path d="M-12,-26 Q-6,-31 0,-28 Q6,-32 12,-26" stroke="${two ? edge : l}" stroke-width="1.3" fill="none" stroke-linecap="round" opacity=".8"/></g>`;
    for (let i = 0; i < 4; i++) s += `<g transform="rotate(${i * 90 + 44}) skewX(14)"><path d="${petal(19, 14)}" fill="${g}" stroke="${d}" stroke-width=".6"/></g>`;
    s += `<circle r="7" fill="${dk(c, -.12)}" stroke="${d}" stroke-width=".5"/><path d="M-4,1 C-4,-4 3,-5 4,-1 C5,3 0,4 -1,2" fill="none" stroke="${d}" stroke-width="1" stroke-linecap="round"/>`;
    return s;
  }
  function orchid(c) {                           // lan hồ điệp nhìn thẳng
    const white = lum(c) > 215, d = dk(c, -.3), lipc = white ? '#c2477a' : dk(c, -.38);
    const [g, gd] = rad([[0, white ? '#f1d3e2' : dk(c, -.18)], [.35, c], [1, sh(c, .15)]], 32);
    let s = `<defs>${gd}</defs>`;
    for (const a of [0, 130, -130]) s += `<g transform="rotate(${a})"><path d="${pointed(29, 10)}" fill="${g}" stroke="${d}" stroke-width=".6"/><path d="M0,-4 L0,-24" stroke="${d}" stroke-width=".35" opacity=".5"/></g>`;
    for (const a of [-66, 66]) s += `<g transform="rotate(${a})"><path d="${petal(31, 21)}" fill="${g}" stroke="${d}" stroke-width=".65"/><path d="M0,-3 L0,-27M-2,-4 Q-9,-15 -10,-24M2,-4 Q9,-15 10,-24" stroke="${d}" stroke-width=".35" fill="none" opacity=".45"/></g>`;
    s += `<path d="M-7,1 C-12,-2 -11,-8 -6,-7 M7,1 C12,-2 11,-8 6,-7" stroke="#f2c94c" stroke-width="2.8" fill="none" stroke-linecap="round"/>`;
    s += `<path d="M-7,2 C-13,6 -11,17 -4,18 C-2,23 2,23 4,18 C11,17 13,6 7,2 C4,6 -4,6 -7,2Z" fill="${lipc}" stroke="${sh(lipc, -.3)}" stroke-width=".5"/>`;
    s += `<path d="M-3,9 L-1,15M3,9 L1,15" stroke="${sh(lipc, .45)}" stroke-width=".8"/><ellipse cy="-2" rx="3" ry="4.6" fill="#fffaf2" stroke="${d}" stroke-width=".4"/>`;
    return s;
  }
  function peony(c) {                            // mẫu đơn: bông to, nhiều lớp cánh nhăn
    rs(21); const d = dk(c, -.28), l = sh(c, .35);
    const [g, gd] = rad([[0, dk(c, -.3)], [.5, dk(c, -.06)], [.85, c], [1, sh(c, .2)]], 34);
    let s = `<defs>${gd}</defs>`;
    for (let i = 0; i < 7; i++) s += `<g transform="rotate(${(i * 51.4 + 5).toFixed(1)})"><path d="${petal(34, 22)}" fill="${g}" stroke="${d}" stroke-width=".7"/><path d="M-12,-31 Q-6,-35 0,-32 Q6,-36 12,-31" stroke="${l}" stroke-width="1.4" fill="none" stroke-linecap="round"/></g>`;
    for (let i = 0; i < 6; i++) s += `<g transform="rotate(${i * 60 + 30})"><path d="${petal(26, 18)}" fill="${g}" stroke="${d}" stroke-width=".65"/><path d="M-8,-24 Q0,-28 8,-24" stroke="${l}" stroke-width="1.2" fill="none" stroke-linecap="round"/></g>`;
    for (let i = 0; i < 13; i++) { const a = R() * 360, L = 10 + R() * 8, W = 6 + R() * 4;
      s += `<g transform="rotate(${a.toFixed(0)}) translate(0,${(R() * 3).toFixed(1)})"><path d="${petal(L, W)}" fill="${i % 2 ? dk(c, -.12) : sh(c, .12)}" stroke="${d}" stroke-width=".5"/></g>`; }
    return s + `<circle r="2.6" fill="${dk(c, -.28)}"/>`;
  }
  function lotus(c) {                            // sen nhìn nghiêng: chóp đậm, gốc nhạt
    const d = dk(c, -.3);
    const [g, gd] = lin([[0, dk(c, -.12)], [.45, c], [1, sh(c, .78)]]), [g2, gd2] = lin([[0, dk(c, -.25)], [.5, dk(c, -.05)], [1, sh(c, .6)]]);
    const p = (a, L, W, f) => `<g transform="rotate(${a})"><path d="${pointed(L, W)}" fill="${f}" stroke="${d}" stroke-width=".6"/><path d="M0,-4 Q1,${-L * .5} 0,${-L * .85}" stroke="${sh(c, .6)}" stroke-width="1" fill="none" opacity=".7"/></g>`;
    return `<defs>${gd}${gd2}</defs><g transform="translate(0,20)">${p(-34, 44, 14, g2)}${p(34, 44, 14, g2)}${p(-12, 50, 15, g2)}${p(12, 50, 15, g2)}${p(-68, 34, 12, g)}${p(68, 34, 12, g)}${p(-24, 42, 14, g)}${p(24, 42, 14, g)}${p(0, 46, 15, g)}</g>`;
  }
  function daisy(c = '#ffffff') {                // cúc họa mi: nhỏ, cánh mảnh, nhụy vàng
    const d = dk(c, -.2); let s = '';
    for (let i = 0; i < 22; i++) s += `<g transform="rotate(${(i / 22 * 360).toFixed(1)})"><path d="${petal(19, 3.3)}" fill="${c}" stroke="${d}" stroke-width=".45"/></g>`;
    const [cg, cgd] = rad([[0, '#f7d24a'], [.7, '#e9a91c'], [1, '#c9861a']], 7);
    s += `<defs>${cgd}</defs><circle r="6.5" fill="${cg}" stroke="#b37812" stroke-width=".5"/>`;
    for (let i = 0; i < 12; i++) { const [x, y] = pol(4.3, i / 12 * Math.PI * 2); s += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r=".7" fill="#a8640f"/>`; }
    return s;
  }
  /* ---------- Hoa phụ ---------- */
  const tiny = (x, y, c, r) => { let s = `<g transform="translate(${x.toFixed(1)},${y.toFixed(1)})">`;
    for (let k = 0; k < 8; k++) s += `<ellipse cy="${-r * .55}" rx="${r * .28}" ry="${r * .55}" transform="rotate(${k * 45})" fill="${c}" stroke="${dk(c, -.25)}" stroke-width=".3"/>`;
    return s + `<circle r="${r * .3}" fill="#f2c94c"/></g>`; };
  function aster(c) {                            // thạch thảo: nhiều bông cúc nhỏ trên cành nhánh
    rs(17); let s = '';
    for (let i = 0; i < 7; i++) { const a = -Math.PI / 2 + (R() - .5) * 2.4, r = 14 + R() * 14, [x, y] = pol(r, a);
      s += `<path d="M0,12 Q${P(x * .25, y * .5)} ${P(x, y)}" stroke="#6d8f4f" stroke-width=".8" fill="none"/>`;
      for (let k = 0; k < 3; k++) s += tiny(x + (R() - .5) * 8, y + (R() - .5) * 8, c, 3.6 + R() * 1.2); }
    return s;
  }
  function statice(c) {                          // sao tím: chùm hoa giấy, đầu trắng li ti
    rs(23); let s = '';
    for (let i = 0; i < 6; i++) { const a = -Math.PI / 2 + (R() - .5) * 2.3, r = 15 + R() * 13, [x, y] = pol(r, a);
      s += `<path d="M0,12 Q${P(x * .3, y * .55)} ${P(x, y)}" stroke="#6f8f55" stroke-width="1.2" fill="none"/>`;
      for (let k = 0; k < 7; k++) { const px = x + (R() - .5) * 10, py = y + (R() - .5) * 8;
        s += `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="${(2.4 + R() * 1.3).toFixed(1)}" fill="${c}" stroke="${dk(c, -.25)}" stroke-width=".4"/>`;
        if (k % 2) s += `<circle cx="${px.toFixed(1)}" cy="${(py - .6).toFixed(1)}" r=".9" fill="#fffdf6"/>`; } }
    return s;
  }
  function pampas(c) {                           // cỏ lau: bông lông mềm, theo hướng cành
    rs(29); const [g, gd] = lin([[0, sh(c, .35)], [1, dk(c, -.12)]]);
    let s = `<defs>${gd}</defs><path d="M0,26 C-15,10 -17,-30 0,-48 C17,-30 15,10 0,26Z" fill="${g}" opacity=".9"/>`;
    for (let i = 0; i < 46; i++) { const t = R(), y = 24 - t * 70, w = 15 * Math.sin(Math.min(1, t * 1.15) * Math.PI) * .95, x = (R() - .5) * 2 * w;
      s += `<path d="M${P(x * .4, y + 6)} Q${P(x * .8, y + 2)} ${P(x, y - 4)}" stroke="${R() > .5 ? sh(c, .55) : dk(c, -.12)}" stroke-width=".8" fill="none" opacity=".8" stroke-linecap="round"/>`; }
    return s + `<path d="M0,26 L0,-42" stroke="${dk(c, -.3)}" stroke-width=".7" opacity=".45"/>`;
  }
  function lemonLeaf(len = 70) {                 // lá chanh (salal): lá bầu dục bóng, mọc so le
    const [g, gd] = lin([[0, '#64a052'], [1, '#2f6a34']], 1, 1);
    let s = `<defs>${gd}</defs><path d="M0,0 Q3,${-len / 2} 0,${-len}" stroke="#4d6b3a" stroke-width="1.3" fill="none"/>`;
    for (let i = 0; i < 6; i++) { const t = .22 + i * .13, y = -len * t, sd = i % 2 ? 1 : -1, L = Math.min(23, len * .34) - i * 1.6;
      s += `<g transform="translate(${(1.5 * Math.sin(t * Math.PI)).toFixed(1)},${y.toFixed(1)}) rotate(${sd * 52})"><path d="${pointed(L, L * .45)}" fill="${g}" stroke="#24502a" stroke-width=".6"/><path d="M0,-2 L0,${(-L * .85).toFixed(1)}" stroke="#a9d39a" stroke-width=".7"/></g>`; }
    return s + `<g transform="translate(0,${-len})"><path d="${pointed(17, 7.5)}" fill="${g}" stroke="#24502a" stroke-width=".6"/></g>`;
  }

  /* ---------- Bình, giỏ, hộp: miệng ở y=0, rộng 2w, cao H, đáy ở y=foot.
     back: vẽ sau lưng hoa (quai giỏ), body: thân và lòng miệng (vẽ trước cành),
     lip: mép trước (vẽ đè lên cành), clip: cành bị che dưới mức này. ---------- */
  const shade = (c, x2 = 1) => lin([[0, sh(c, .12)], [.45, c], [1, dk(c, -.18)]], x2, 0);
  function cLow(c) {
    const [g, gd] = shade(c);
    return { w: 60, H: 66, foot: 66, clip: 3, back: '',
      body: `<defs>${gd}</defs><path d="M-60,0 C-58,30 -46,58 -30,66 L30,66 C46,58 58,30 60,0Z" fill="${g}" stroke="${dk(c, -.25)}" stroke-width="1.2"/>
        <path d="M-44,12 C-42,32 -34,48 -24,56" stroke="${sh(c, .5)}" stroke-width="5" fill="none" stroke-linecap="round" opacity=".6"/>
        <ellipse rx="59" ry="6" fill="${dk(c, -.38)}"/>`,
      lip: `<path d="M-60,0 A60,6 0 0 0 60,0" stroke="${sh(c, .2)}" stroke-width="2.4" fill="none"/>` };
  }
  function cTall(c) {
    const [g, gd] = shade(c);
    return { w: 22, H: 160, foot: 160, clip: 2, back: '',
      body: `<defs>${gd}</defs><path d="M-22,0 C-24,20 -34,40 -34,80 C-34,120 -26,150 -22,160 L22,160 C26,150 34,120 34,80 C34,40 24,20 22,0Z" fill="${g}" stroke="${dk(c, -.3)}" stroke-width="1.2"/>
        <path d="M-24,60 C-27,90 -25,120 -19,146" stroke="${sh(c, .4)}" stroke-width="5" fill="none" stroke-linecap="round" opacity=".55"/>
        <ellipse rx="21" ry="4" fill="${dk(c, -.4)}"/>`,
      lip: `<path d="M-22,0 A22,4 0 0 0 22,0" stroke="${sh(c, .2)}" stroke-width="2" fill="none"/>` };
  }
  function cGlass() {                            // bình thủy tinh trụ: thấy cành và nước bên trong
    const H = 124;
    return { w: 34, H, foot: H, clip: 999, glass: true, back: '', body: '',
      lip: `<path d="M-34,0 L-34,${H - 8} Q-34,${H} -26,${H} L26,${H} Q34,${H} 34,${H - 8} L34,0" fill="#e6f6fa" fill-opacity=".16" stroke="#93bcc8" stroke-width="1.4"/>
        <path d="M-33,40 A33,4 0 0 0 33,40 L33,${H - 8} Q33,${H - 1} 26,${H - 1} L-26,${H - 1} Q-33,${H - 1} -33,${H - 8}Z" fill="#9fd6e6" fill-opacity=".3"/>
        <ellipse cy="40" rx="33" ry="4" fill="#c9eef7" fill-opacity=".45" stroke="#93bcc8" stroke-width=".6"/>
        <path d="M-26,10 L-26,${H - 14}" stroke="#fff" stroke-width="4" opacity=".55" stroke-linecap="round"/><path d="M-18,14 L-18,50" stroke="#fff" stroke-width="1.6" opacity=".5" stroke-linecap="round"/>
        <ellipse rx="34" ry="4.5" fill="none" stroke="#93bcc8" stroke-width="1.6"/><path d="M-30,${H - 3} L30,${H - 3}" stroke="#93bcc8" stroke-width="4" opacity=".6"/>` };
  }
  function cBasket(c) {                          // giỏ mây đan, có quai
    const H = 60, id = 'fg' + (++gN), d = dk(c, -.3);
    let weave = '';
    for (let r = 0; r < 7; r++) for (let x = -72 + (r % 2) * 6; x < 74; x += 12) weave += `<ellipse cx="${x}" cy="${6 + r * 8.6}" rx="6.4" ry="4" fill="${(r + Math.round(x / 12)) % 2 ? sh(c, .14) : dk(c, -.06)}" stroke="${d}" stroke-width=".5"/>`;
    return { w: 70, H, foot: H, clip: 4,
      back: `<path d="M-62,4 C-64,-108 64,-108 62,4" stroke="${d}" stroke-width="8" fill="none" stroke-linecap="round"/><path d="M-62,4 C-64,-108 64,-108 62,4" stroke="${sh(c, .1)}" stroke-width="5" fill="none" stroke-dasharray="7 3"/>`,
      body: `<defs><clipPath id="${id}"><path d="M-70,0 L-56,${H} L56,${H} L70,0Z"/></clipPath></defs><path d="M-70,0 L-56,${H} L56,${H} L70,0Z" fill="${c}"/><g clip-path="url(#${id})">${weave}</g>
        <path d="M-70,0 L-56,${H} L56,${H} L70,0" fill="none" stroke="${d}" stroke-width="1.2"/><path d="M-57,${H - 2} L57,${H - 2}" stroke="${d}" stroke-width="4"/><ellipse rx="69" ry="7" fill="${dk(c, -.45)}"/>`,
      lip: `<path d="M-70,0 A70,7 0 0 0 70,0" stroke="${d}" stroke-width="5.5" fill="none"/><path d="M-70,0 A70,7 0 0 0 70,0" stroke="${sh(c, .2)}" stroke-width="3" fill="none" stroke-dasharray="5 3"/>` };
  }
  const bandOf = c => lum(c) > 185 ? '#c9a45c' : '#f3e6c8';
  function cBoxSq(c) {                           // hộp vuông (hay dùng cho hoa sáp)
    const [g, gd] = shade(c);
    return { w: 56, H: 74, foot: 74, clip: 0, box: true, back: '',
      body: `<defs>${gd}</defs><path d="M-56,0 L-49,-8 L49,-8 L56,0Z" fill="${dk(c, -.42)}"/><rect x="-56" y="0" width="112" height="74" rx="2.5" fill="${g}" stroke="${dk(c, -.3)}" stroke-width="1.1"/>
        <rect x="-56" y="50" width="112" height="7" fill="${bandOf(c)}"/>`,
      lip: `<rect x="-57" y="-1.5" width="114" height="5" rx="1.5" fill="${sh(c, .1)}" stroke="${dk(c, -.3)}" stroke-width=".8"/>` };
  }
  function cBoxRound(c) {                        // hộp tròn kiểu hộp mũ
    const H = 64, [g, gd] = shade(c);
    return { w: 54, H, foot: H + 9, clip: 4, box: true, back: '',
      body: `<defs>${gd}</defs><path d="M-54,0 L-54,${H} A54,9 0 0 0 54,${H} L54,0Z" fill="${g}" stroke="${dk(c, -.3)}" stroke-width="1.1"/>
        <path d="M-54,44 A54,9 0 0 0 54,44 L54,51 A54,9 0 0 1 -54,51Z" fill="${bandOf(c)}"/><ellipse rx="53" ry="9" fill="${dk(c, -.42)}"/>`,
      lip: `<path d="M-54,0 A54,9 0 0 0 54,0" stroke="${sh(c, .15)}" stroke-width="3" fill="none"/>` };
  }
  function cBoxHeart(c) {                        // hộp trái tim nhìn chéo từ trên
    const H = 50, [g, gd] = shade(c), d = dk(c, -.3);
    const front = y => `M-60,${y} C-62,${y + 8} -30,${y + 12} 0,${y + 18} C30,${y + 12} 62,${y + 8} 60,${y}`;
    return { w: 60, H, foot: H + 14, clip: 9, box: true, back: '',
      body: `<defs>${gd}</defs><path d="M0,14 C-30,8 -62,4 -60,-4 C-58,-15 -34,-18 0,-7 C34,-18 58,-15 60,-4 C62,4 30,8 0,14Z" fill="${dk(c, -.42)}" stroke="${d}" stroke-width="1"/>
        <path d="M-60,-4 L-60,${H - 4} C-62,${H + 4} -30,${H + 8} 0,${H + 14} C30,${H + 8} 62,${H + 4} 60,${H - 4} L60,-4 C62,4 30,8 0,14 C-30,8 -62,4 -60,-4Z" fill="${g}" stroke="${d}" stroke-width="1.1"/>
        <path d="${front(30)}" stroke="${bandOf(c)}" stroke-width="6" fill="none"/>`,
      lip: `<path d="${front(-4)}" stroke="${sh(c, .15)}" stroke-width="3" fill="none"/>` };
  }

  /* ---------- Giấy gói: trả về cách tô {f, defs, st, op} ---------- */
  function paper(k, c) {
    const id = 'fg' + (++gN);
    switch (k) {
      case 'kraft': { const [f, dd] = lin([[0, dk(c, -.1)], [.5, sh(c, .12)], [1, dk(c, -.14)]], 1, 0); return { f, defs: dd, st: dk(c, -.32), op: 1 }; }
      case 'kinh': { const [f, dd] = lin([[0, sh(c, .55), .4], [.5, c, .2], [1, sh(c, .45), .36]], 1, 0); return { f, defs: dd, st: dk(c, -.15), op: 1, gloss: true }; }
      case 'luoi': return { f: `url(#${id})`, st: dk(c, -.2), op: 1, defs: `<pattern id="${id}" patternUnits="userSpaceOnUse" width="7" height="7" patternTransform="rotate(45)"><rect width="7" height="7" fill="${c}" fill-opacity=".14"/><path d="M0,0H7M0,0V7" stroke="${c}" stroke-width="1.2"/></pattern>` };
      case 'hoatiet': { const m = lum(c) > 170 ? dk(c, -.32) : sh(c, .6);
        const fl = [0, 72, 144, 216, 288].map(a => { const [x, y] = pol(2.4, a * Math.PI / 180); return `<circle cx="${(13.5 + x).toFixed(1)}" cy="${(13.5 + y).toFixed(1)}" r="1.4"/>`; }).join('');
        return { f: `url(#${id})`, st: dk(c, -.22), op: 1, defs: `<pattern id="${id}" patternUnits="userSpaceOnUse" width="18" height="18"><rect width="18" height="18" fill="${c}"/><g fill="${m}"><circle cx="4.5" cy="4.5" r="1.4"/>${fl}</g><circle cx="13.5" cy="13.5" r="1" fill="#f6d86f"/></pattern>` }; }
      case 'bo': return { f: `url(#${id})`, st: dk(c, -.3), op: 1, defs: `<pattern id="${id}" patternUnits="userSpaceOnUse" width="4" height="4"><rect width="4" height="4" fill="${c}"/><path d="M0,1H4M1,0V4" stroke="${dk(c, -.2)}" stroke-width=".8" opacity=".7"/></pattern>` };
      case 'bao': { const m = dk(c, -.38);
        return { f: `url(#${id})`, st: dk(c, -.28), op: 1, defs: `<pattern id="${id}" patternUnits="userSpaceOnUse" width="26" height="22"><rect width="26" height="22" fill="${c}"/><rect x="2" y="2" width="10" height="3" fill="${m}" opacity=".55"/><path d="M2,8H12M2,11H12M2,14H12M2,17H10M14,3H24M14,6H24M14,9H24M14,12H22M14,15H24M14,18H24" stroke="${m}" stroke-width=".7" opacity=".45"/></pattern>` }; }
      case 'nhu': { const [f, dd] = lin([[0, dk(c, -.14)], [.3, sh(c, .5)], [.55, c], [.8, sh(c, .38)], [1, dk(c, -.18)]], 1, .3);
        return { f, defs: dd, st: dk(c, -.3), op: 1, gloss: true }; }
      case 'ombre': { const [f, dd] = lin([[0, sh(c, .82)], [.55, sh(c, .25)], [1, c]], 0, 1); return { f, defs: dd, st: dk(c, -.18), op: .97, edge: sh(c, .6) }; }
      default: return { f: c, defs: '', st: dk(c, -.17), op: .97, edge: sh(c, .55) };      // giấy Hàn: mờ, mềm
    }
  }
  /* ---------- Ruy băng, nơ, thiệp ---------- */
  function ribbon(k, c) {
    if (k === 'day') return { c, cord: true, f: c, st: dk(c, -.35), op: 1, defs: '' };
    if (k === 'voan') return { c, f: c, st: dk(c, -.15), op: .55, defs: '' };
    if (k === 'cotton') return { c, f: c, st: dk(c, -.18), op: 1, defs: '', stitch: sh(c, .55) };
    if (k === 'nhung') { const [f, dd] = lin([[0, dk(c, -.32)], [.5, dk(c, -.05)], [1, dk(c, -.36)]]); return { c, f, st: dk(c, -.45), op: 1, defs: dd }; }
    if (k === 'ren') return { c, f: c, st: dk(c, -.12), op: .78, defs: '', stitch: dk(c, -.18) };
    if (k === 'kim') { const id = 'fg' + (++gN), m = lum(c) > 180 ? dk(c, -.35) : sh(c, .7);
      return { c, f: `url(#${id})`, st: dk(c, -.3), op: 1, defs: `<pattern id="${id}" patternUnits="userSpaceOnUse" width="6" height="6"><rect width="6" height="6" fill="${c}"/><circle cx="1.5" cy="1.5" r=".7" fill="${m}"/><circle cx="4.5" cy="4" r=".6" fill="#fff" opacity=".9"/></pattern>` }; }
    const [f, dd] = lin([[0, dk(c, -.18)], [.45, sh(c, .38)], [1, dk(c, -.22)]]);
    return { c, f, st: dk(c, -.32), op: 1, defs: dd };
  }
  function band(p, hw) {                         // dải quấn quanh cổ bó hoa, tâm (0,0)
    if (p.cord) return [-4, 0, 4].map(y => `<path d="M${-hw},${y} Q0,${y + 2} ${hw},${y}" stroke="${p.c}" stroke-width="2.3" fill="none"/><path d="M${-hw},${y} Q0,${y + 2} ${hw},${y}" stroke="${p.st}" stroke-width="2.3" fill="none" stroke-dasharray="1.4 2.2" opacity=".6"/>`).join('');
    return `${p.defs}<path d="M${-hw},-6 Q0,-3 ${hw},-6 L${hw},6 Q0,9 ${-hw},6Z" fill="${p.f}" fill-opacity="${p.op}" stroke="${p.st}" stroke-width=".7"/>` +
      (p.stitch ? `<path d="M${-hw + 1},-3 Q0,0 ${hw - 1},-3M${-hw + 1},3.5 Q0,6.5 ${hw - 1},3.5" stroke="${p.stitch}" stroke-width=".6" stroke-dasharray="2 1.6" fill="none"/>` : '');
  }
  const loop = (a, sc, p) => p.cord
    ? `<path d="M0,0 C-8,-7 -28,-11 -28,0 C-28,9 -8,6 0,0" transform="rotate(${a}) scale(${sc})" fill="none" stroke="${p.c}" stroke-width="2.6"/>`
    : `<path d="M0,0 C-9,-13 -34,-14 -32,0 C-34,14 -9,13 0,0Z" transform="rotate(${a}) scale(${sc})" fill="${p.f}" fill-opacity="${p.op}" stroke="${p.st}" stroke-width=".9"/><path d="M-4,-1 C-12,-7 -24,-8 -27,-2" transform="rotate(${a}) scale(${sc})" stroke="${sh(p.c, .45)}" stroke-width="1.1" fill="none" opacity=".6"/>`;
  const tails = (p, l = 44) => p.cord
    ? `<path d="M-1,2 C-6,${l * .4} -3,${l * .7} -10,${l}M1,2 C7,${l * .45} 3,${l * .75} 12,${l + 4}" stroke="${p.c}" stroke-width="2.4" fill="none" stroke-linecap="round"/>`
    : `<path d="M-3,3 L-16,${l} L-8,${l - 4} L-2,${l + 4}Z M3,3 L16,${l} L8,${l - 4} L2,${l + 4}Z" fill="${p.f}" fill-opacity="${p.op}" stroke="${p.st}" stroke-width=".7"/>`;
  const knot = p => p.cord ? `<circle r="3.6" fill="${p.c}" stroke="${p.st}" stroke-width=".6"/>` : `<ellipse rx="6.5" ry="7.5" fill="${p.f}" fill-opacity="${Math.min(1, p.op + .25)}" stroke="${p.st}" stroke-width=".9"/>`;
  function bow(k, p) {
    if (k === 'none') return '';
    if (k === 'that') return p.defs + tails(p, 54) + knot(p);
    if (k === 'hoa') return p.defs + tails(p, 36) + [0, 45, 90, 135, 180, 225, 270, 315].map(a => loop(a, .62, p)).join('') + [22, 112, 202, 292].map(a => loop(a, .45, p)).join('') + knot(p);
    if (k === 'duoi') return p.defs + tails(p, 78) + loop(0, .85, p) + loop(180, .85, p) + knot(p);
    if (k === 'vong') return p.defs + tails(p) + [[-8, 1], [32, .9], [148, .9], [188, 1], [-52, .75], [232, .75]].map(([a, s]) => loop(a, s, p)).join('') + knot(p);
    return p.defs + tails(p) + loop(0, 1, p) + loop(180, 1, p) + knot(p);           // nơ bướm
  }
  const esc = t => String(t).replace(/[&<>"]/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
  function card(text) {                          // thiệp nhỏ treo ở nơ
    const lines = [];                            // giữ xuống dòng người dùng gõ, dòng dài thì tự ngắt
    for (const para of String(text).trim().split(/\n+/)) {
      let L = null;
      for (const w of para.trim().split(/\s+/)) { if (L != null && (L + ' ' + w).length <= 15) L += ' ' + w; else { if (L != null) lines.push(L); L = w; } }
      if (L) lines.push(L);
    }
    const ls = lines.slice(0, 5), h = 22 + ls.length * 13;
    return `<path d="M0,0 Q14,14 30,22" stroke="#8a6a45" stroke-width=".8" fill="none"/><g transform="translate(30,22) rotate(7)"><rect x="0" y="0" width="92" height="${h}" rx="3" fill="#fffaf3" stroke="#d9c3b0"/><circle cx="6" cy="6" r="1.8" fill="#d9c3b0"/>` +
      ls.map((l, i) => `<text x="46" y="${22 + i * 13}" text-anchor="middle" font-family="'Dancing Script',cursive" font-size="11.5" fill="#7a3b3b">${esc(l)}</text>`).join('') + '</g>';
  }

  /* ---------- Phụ kiện (tâm ở 0,0) ---------- */
  function teddy(c = '#c8955f') {
    const d = dk(c, -.32), l = sh(c, .42);
    const ear = x => `<circle cx="${x}" cy="-20" r="8" fill="${c}" stroke="${d}" stroke-width=".8"/><circle cx="${x}" cy="-20" r="4.2" fill="${l}"/>`;
    const arm = sg => `<ellipse cx="${sg * 17}" cy="15" rx="6" ry="9.5" transform="rotate(${sg * -28} ${sg * 17} 15)" fill="${c}" stroke="${d}" stroke-width=".8"/>`;
    return `<ellipse cy="20" rx="19" ry="17" fill="${c}" stroke="${d}" stroke-width=".8"/><ellipse cy="24" rx="10.5" ry="9.5" fill="${l}"/>${arm(-1)}${arm(1)}
      ${ear(-16)}${ear(16)}<circle cy="-6" r="18.5" fill="${c}" stroke="${d}" stroke-width=".8"/>
      <ellipse cy="1" rx="8.5" ry="6.5" fill="${l}"/><ellipse cy="-1.5" rx="3" ry="2.2" fill="#3a2418"/><path d="M0,.5 L0,3.6M-3,4.6 Q0,6.8 3,4.6" stroke="#3a2418" stroke-width="1" fill="none" stroke-linecap="round"/>
      <circle cx="-7" cy="-10" r="2.2" fill="#2a1a12"/><circle cx="7" cy="-10" r="2.2" fill="#2a1a12"/><circle cx="-6.3" cy="-10.7" r=".7" fill="#fff"/><circle cx="7.7" cy="-10.7" r=".7" fill="#fff"/>
      <path d="M0,12 C-4,8 -10,9 -9,13 C-10,17 -4,17 0,13Z M0,12 C4,8 10,9 9,13 C10,17 4,17 0,13Z" fill="#d6334a" stroke="#9e2236" stroke-width=".6"/><circle cy="12.6" r="2" fill="#e24a60"/>`;
  }
  function choco() {                             // ba viên socola bọc giấy vàng trong cốc giấy nâu
    const [g, gd] = rad([[0, '#fff3c4'], [.35, '#f1c75a'], [.8, '#b8862a'], [1, '#8a6118']], 9, -2.5, -3);
    let s = `<defs>${gd}</defs>`;
    for (const [x, y] of [[-9, 4], [9, 4], [0, -7]]) s += `<g transform="translate(${x},${y})"><path d="M-8,4 L-6,10 L6,10 L8,4Z" fill="#6b3f22" stroke="#4a2814" stroke-width=".5"/><path d="M-8,4 L-7,7M-4,4 L-3.5,10M0,4 V10M4,4 L3.5,10M8,4 L7,7" stroke="#8a5a34" stroke-width=".5"/>
      <circle r="8" fill="${g}" stroke="#8a6118" stroke-width=".6"/><path d="M-5,-2 l2,1.5 l1.5,-2 l2,1.5 l1.8,-1.6M-5,2.5 l2,1 l2,-1.4 l2,1.2" stroke="#9a7020" stroke-width=".5" fill="none" opacity=".7"/></g>`;
    return s;
  }
  function pearls(c = '#fbf6ee') {               // ngọc trai cài hoa trên dây kim loại
    const [g, gd] = rad([[0, '#ffffff'], [.5, c], [1, dk(c, -.18)]], 4.5, -1.3, -1.5);
    let s = `<defs>${gd}</defs>`;
    for (const [x, y] of [[-12, -10], [-4, -18], [7, -14], [13, -2], [-14, 4], [2, -4]]) s += `<path d="M0,16 Q${x * .3},${(y + 16) / 2} ${x},${y}" stroke="#c9b48a" stroke-width=".8" fill="none"/>`;
    for (const [x, y] of [[-12, -10], [-4, -18], [7, -14], [13, -2], [-14, 4], [2, -4]]) s += `<circle cx="${x}" cy="${y}" r="3.8" fill="${g}" stroke="${dk(c, -.25)}" stroke-width=".4"/>`;
    return s;
  }
  function butterfly(c = '#f4a3b5') {
    const d = dk(c, -.35), l = sh(c, .5);
    const wing = sg => `<g transform="scale(${sg},1)"><path d="M0,-2 C6,-18 22,-20 20,-6 C19,2 8,2 0,0Z" fill="${c}" stroke="${d}" stroke-width=".7"/><path d="M0,1 C8,4 16,8 12,15 C8,19 2,12 0,3Z" fill="${sh(c, .2)}" stroke="${d}" stroke-width=".7"/>
      <circle cx="13" cy="-9" r="2.6" fill="${l}"/><circle cx="8" cy="9" r="1.6" fill="${l}"/></g>`;
    return `${wing(-1)}${wing(1)}<ellipse rx="1.7" ry="9" cy="2" fill="#3a2a2a"/><path d="M-1,-6 Q-4,-14 -7,-15M1,-6 Q4,-14 7,-15" stroke="#3a2a2a" stroke-width=".7" fill="none"/>`;
  }
  function lights(c = '#ffe680') {                // đèn LED dây quấn ngang
    let s = `<path d="M-78,0 C-60,-14 -40,14 -20,0 C0,-14 20,14 40,0 C56,-11 70,6 78,0" stroke="#5a5040" stroke-width=".9" fill="none"/>`;
    for (let i = 0; i <= 12; i++) { const t = i / 12, x = -78 + 156 * t, y = Math.sin(t * Math.PI * 4 + .3) * -6;
      s += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="5.5" fill="${c}" opacity=".3"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.1" fill="${sh(c, .5)}" stroke="${dk(c, -.3)}" stroke-width=".4"/>`; }
    return s;
  }


  /* ---------- Hoa thêm: mao lương, thược dược, hoa rum, hồng môn ---------- */
  function ranunculus(c) {                       // mao lương: nhiều lớp cánh tròn xếp khít
    const d = dk(c, -.3), [g, gd] = rad([[0, dk(c, -.25)], [.6, c], [1, sh(c, .25)]], 30);
    let s = `<defs>${gd}</defs>`;
    [[28, 17, 8], [23, 14, 8], [18, 11, 7], [13, 8.5, 6], [8, 6, 5]].forEach(([L, W, n], j) => {
      for (let i = 0; i < n; i++) s += `<g transform="rotate(${(i / n * 360 + j * 23).toFixed(1)})"><path d="${petal(L, W)}" fill="${g}" stroke="${d}" stroke-width=".55"/></g>`; });
    return s + `<circle r="3.4" fill="${mix(c, '#6f8f3a', .55)}" stroke="${d}" stroke-width=".4"/>`;
  }
  function dahlia(c) {                           // thược dược: cánh nhọn xếp vòng đều
    const d = dk(c, -.3), [g, gd] = rad([[0, dk(c, -.3)], [.5, dk(c, -.05)], [1, sh(c, .22)]], 34);
    let s = `<defs>${gd}</defs>`;
    [[33, 6.2, 16], [27, 5.6, 14], [21, 5, 12], [15, 4.4, 10], [9, 3.6, 8]].forEach(([L, W, n], j) => {
      for (let i = 0; i < n; i++) s += `<g transform="rotate(${((i + (j % 2) * .5) / n * 360).toFixed(1)})"><path d="${pointed(L, W)}" fill="${g}" stroke="${d}" stroke-width=".5"/></g>`; });
    return s + `<circle r="3" fill="${dk(c, -.4)}"/>`;
  }
  function calla(c) {                            // hoa rum nhìn nghiêng: mo hoa hình phễu, nhụy vàng
    const d = dk(c, -.3), [g, gd] = lin([[0, sh(c, .3)], [.6, c], [1, dk(c, -.22)]], 1, 0);
    return `<defs>${gd}</defs><g transform="translate(0,6) scale(1.15)">
      <path d="M-2,24 C-9,12 -16,-6 -15,-20 C-14,-32 2,-39 17,-35 C10,-28 8,-18 9,-8 C10,4 5,15 2,24Z" fill="${g}" stroke="${d}" stroke-width=".7"/>
      <path d="M-15,-20 C-6,-25 6,-30 17,-35 C12,-24 1,-18 -15,-20Z" fill="${dk(c, -.12)}" stroke="${d}" stroke-width=".6"/>
      <path d="M-1,6 Q-3,-8 0,-20" stroke="#e8b830" stroke-width="4.2" stroke-linecap="round" fill="none"/>
      <path d="M-9,-10 C-8,2 -5,12 -1,20" stroke="${sh(c, .5)}" stroke-width="1.6" fill="none" opacity=".7" stroke-linecap="round"/></g>`;
  }
  function anthurium(c) {                        // hồng môn: lá mo hình tim bóng, nhụy cong
    const d = dk(c, -.32), [g, gd] = rad([[0, sh(c, .18)], [.7, c], [1, dk(c, -.2)]], 32, -6, -8);
    return `<defs>${gd}</defs><path d="M0,24 C-32,8 -36,-26 -13,-29 C-5,-30 0,-24 0,-19 C0,-24 5,-30 13,-29 C36,-26 32,8 0,24Z" fill="${g}" stroke="${d}" stroke-width=".8"/>
      <path d="M0,22 L0,-18M0,8 Q-12,0 -22,-10M0,8 Q12,0 22,-10M0,-4 Q-9,-12 -16,-22M0,-4 Q9,-12 16,-22" stroke="${dk(c, -.15)}" stroke-width=".7" fill="none" opacity=".7"/>
      <ellipse cx="-12" cy="-14" rx="6" ry="3.5" transform="rotate(-30 -12 -14)" fill="#fff" opacity=".35"/>
      <path d="M2,-2 Q12,-14 8,-32" stroke="#f3e6a8" stroke-width="4.6" stroke-linecap="round" fill="none"/><path d="M2,-2 Q12,-14 8,-32" stroke="#d9c070" stroke-width="4.6" stroke-linecap="round" fill="none" stroke-dasharray=".8 1.6" opacity=".6"/>`;
  }
  /* ---------- Hoa phụ thêm: cúc tana, oải hương, cành đào, cành mai; lá monstera ---------- */
  function tana(c = '#ffffff') {                 // cúc tana: chùm cúc nhỏ nhụy vàng to
    rs(31); let s = '';
    for (let i = 0; i < 6; i++) { const a = -Math.PI / 2 + (R() - .5) * 2.4, r = 13 + R() * 15, [x, y] = pol(r, a);
      s += `<path d="M0,12 Q${P(x * .3, y * .5)} ${P(x, y)}" stroke="#6d8f4f" stroke-width=".8" fill="none"/>`;
      for (let k = 0; k < 2; k++) { const px = x + (R() - .5) * 10, py = y + (R() - .5) * 8; let f = `<g transform="translate(${P(px, py)})">`;
        for (let j = 0; j < 12; j++) f += `<ellipse cy="-3.4" rx="1.3" ry="2.6" transform="rotate(${j * 30})" fill="${c}" stroke="${dk(c, -.2)}" stroke-width=".3"/>`;
        s += f + `<circle r="2.3" fill="#f2c230" stroke="#c9961a" stroke-width=".3"/></g>`; } }
    return s;
  }
  function lavender(c = '#9b7fd0') {            // oải hương: bông dạng bông lúa nhỏ
    rs(37); let s = '';
    for (const [dx, h, a] of [[-6, 44, -10], [0, 52, 0], [6, 46, 9]]) {
      s += `<g transform="rotate(${a})"><path d="M${dx},14 L${dx},${-h}" stroke="#6f8a5a" stroke-width="1" fill="none"/>`;
      for (let i = 0; i < 9; i++) { const y = -h + 4 + i * 3.6, w = 2.6 - i * .08;
        for (const sd of [-1, 1]) s += `<ellipse cx="${(dx + sd * w * .7).toFixed(1)}" cy="${y.toFixed(1)}" rx="${w.toFixed(1)}" ry="2" fill="${i % 2 ? c : dk(c, -.12)}"/>`; }
      s += `</g>`; }
    return s;
  }
  function blossom(c, seed) {                    // cành hoa 5 cánh: đào, mai
    rs(seed); const d = dk(c, -.3), core = seed === 41 ? '#c23a5a' : '#c97a10';
    let s = `<path d="M0,14 C-2,0 -10,-8 -14,-22 M-6,-4 C2,-12 10,-16 16,-30 M2,-12 C0,-22 2,-30 -2,-40" stroke="#6b4a32" stroke-width="2.2" fill="none" stroke-linecap="round"/>`;
    const fl = (x, y, r) => { let f = `<g transform="translate(${P(x, y)}) rotate(${(R() * 72).toFixed(0)})">`;
      for (let i = 0; i < 5; i++) f += `<g transform="rotate(${i * 72})"><path d="${petal(r, r * .62)}" fill="${c}" stroke="${d}" stroke-width=".4"/></g>`;
      return f + `<circle r="${(r * .28).toFixed(1)}" fill="${core}"/></g>`; };
    for (const [x, y, r] of [[-14, -22, 6.5], [16, -30, 6.5], [-2, -40, 6], [-8, -8, 5.5], [8, -18, 6], [-4, -28, 5.5], [4, 2, 5]]) s += fl(x, y, r);
    for (const [x, y] of [[-11, -15], [12, -24], [0, -34]]) s += `<ellipse cx="${x}" cy="${y}" rx="2.2" ry="3" fill="${dk(c, -.15)}"/>`;
    return s;
  }
  const peach = (c = '#f4a3b5') => blossom(c, 41), apricot = (c = '#f6d34a') => blossom(c, 43);
  function monstera() {                          // lá monstera: lá to xẻ thùy
    const [g, gd] = lin([[0, '#4f9e57'], [.6, '#2f7a3c'], [1, '#225c2c']], 1, 1);
    return `<defs>${gd}</defs><g transform="translate(0,-4)"><path d="M0,0 C-28,-6 -34,-40 -10,-52 C-4,-55 0,-50 0,-48 C0,-50 4,-55 10,-52 C34,-40 28,-6 0,0Z" fill="${g}" stroke="#1f4f27" stroke-width=".7"/>
      <path d="M-21,-13 L-8,-14 M-25,-29 L-9,-27 M-18,-43 L-7,-38 M21,-13 L8,-14 M25,-29 L9,-27 M18,-43 L7,-38" stroke="#1c4724" stroke-width="1.3" stroke-linecap="round"/>
      <path d="M0,0 Q-1,-26 0,-48" stroke="#8fc58a" stroke-width="1.2" fill="none"/><ellipse cx="-9" cy="-30" rx="1.6" ry="2.4" fill="#1c4724"/><ellipse cx="9" cy="-30" rx="1.6" ry="2.4" fill="#1c4724"/></g>`;
  }
  /* ---------- Phụ kiện thêm ---------- */
  function balloon(c = '#e8475b') {              // bóng bay trái tim
    const [g, gd] = rad([[0, sh(c, .45)], [.5, c], [1, dk(c, -.25)]], 22, -6, -8);
    return `<defs>${gd}</defs><path d="M0,10 C2,22 -4,30 2,40" stroke="#9a8a7a" stroke-width=".8" fill="none"/>
      <path d="M0,8 C-26,-6 -26,-30 -12,-32 C-5,-33 0,-28 0,-24 C0,-28 5,-33 12,-32 C26,-30 26,-6 0,8Z" fill="${g}" stroke="${dk(c, -.3)}" stroke-width=".7"/>
      <path d="M-2,8 L0,12 L2,8Z" fill="${dk(c, -.2)}"/><ellipse cx="-11" cy="-22" rx="4" ry="2.4" transform="rotate(-35 -11 -22)" fill="#fff" opacity=".55"/>`;
  }
  function lollipop(c = '#f4a3b5') {             // kẹo mút xoắn
    let sp = ''; for (let i = 0; i < 40; i++) { const a = i * .45, r = 1 + i * .36, [x, y] = pol(r, a); sp += (i ? ' L' : 'M') + P(x, y - 6); }
    return `<path d="M0,8 L0,34" stroke="#cbb89f" stroke-width="3.4" stroke-linecap="round"/><path d="M0,8 L0,34" stroke="#fffaf3" stroke-width="2" stroke-linecap="round"/><circle cy="-6" r="16" fill="#fffaf3" stroke="${dk(c, -.3)}" stroke-width=".7"/>
      <path d="${sp}" stroke="${c}" stroke-width="3.2" fill="none" stroke-linecap="round"/><ellipse cx="-6" cy="-13" rx="4" ry="2.2" fill="#fff" opacity=".6"/>`;
  }
  function crown(c = '#f2c46d') {                // vương miện nhỏ
    const d = dk(c, -.35), [g, gd] = lin([[0, sh(c, .45)], [.5, c], [1, dk(c, -.2)]]);
    return `<defs>${gd}</defs><path d="M-20,10 L-22,-10 L-11,0 L0,-16 L11,0 L22,-10 L20,10Z" fill="${g}" stroke="${d}" stroke-width=".8"/>
      <rect x="-20" y="8" width="40" height="6" rx="1.5" fill="${g}" stroke="${d}" stroke-width=".7"/>
      <circle cx="0" cy="-17" r="2.4" fill="#fffaf3" stroke="${d}" stroke-width=".4"/><circle cx="-22" cy="-11" r="2" fill="#fffaf3" stroke="${d}" stroke-width=".4"/><circle cx="22" cy="-11" r="2" fill="#fffaf3" stroke="${d}" stroke-width=".4"/>
      <circle cx="0" cy="3" r="2.6" fill="#d6334a"/><circle cx="-10" cy="11" r="1.6" fill="#7fa7e0"/><circle cx="10" cy="11" r="1.6" fill="#7fa7e0"/>`;
  }
  function gradcap(c = '#f2c46d') {              // mũ tốt nghiệp, tua màu
    return `<path d="M-14,0 L-14,10 C-6,15 6,15 14,10 L14,0Z" fill="#2b2b2b" stroke="#111" stroke-width=".6"/>
      <path d="M0,-12 L28,-2 L0,8 L-28,-2Z" fill="#363636" stroke="#111" stroke-width=".7"/><circle cy="-2" r="1.8" fill="${c}"/>
      <path d="M0,-2 Q14,0 20,4 L20,16" stroke="${c}" stroke-width="1.4" fill="none"/><path d="M18,15 L22,15 L23,24 L17,24Z" fill="${c}" stroke="${dk(c, -.3)}" stroke-width=".4"/>`;
  }

  return { sh, mix, dk, lum, rose, chrys, gerbera, sunflower, lily, tulip, hydrangea, carnation, lisianthus, orchid, peony, lotus, daisy,
    baby, aster, statice, pampas, fern, eucalyptus, pothos, lemonLeaf, wax, teddy, choco, pearls, butterfly, lights,
    ranunculus, dahlia, calla, anthurium, tana, lavender, peach, apricot, monstera, balloon, lollipop, crown, gradcap,
    cLow, cTall, cGlass, cBasket, cBoxSq, cBoxRound, cBoxHeart, paper, ribbon, band, bow, card };
})();

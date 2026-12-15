/* Cô dâu chú rể mặc áo dài, vẽ bằng SVG cho cảnh chào ở màn mở thiệp.
   Chú rể: áo dài nam, khăn đóng. Cô dâu: áo dài, khăn vấn, hai tà áo bay.
   Mỗi người là một <svg> riêng để từng mẫu dàn cảnh tuỳ ý; các phần cử động có class:
   .up thân trên (cúi chào), .hd đầu (gật), .ta tà áo (bay), .arm tay phía ngoài (vẫy, chỉ: chú rể tay trái, cô dâu tay phải).
   Gốc xoay đặt sẵn trong style của từng phần nên CSS chỉ cần đặt animation.
   Tuỳ chọn thêm: cl lớp kiểu vẽ (line, sil, wc...), pl gắn pathLength để CSS cho nét tự vẽ,
   f bộ lọc SVG (cpWc màu nước loang, cpPn nét chì), bq cô dâu cầm bó hoa, x hình phụ (thuyền, dấu chân...). */
let coupleN = 0;
function couple(o) {
  const c = Object.assign({
    g: '#1f3a6b', gk: '#1f3a6b',      // áo, khăn đóng chú rể
    b: '#c0182a', bk: '#e2ab3c',      // áo, khăn vấn cô dâu
    m: '#f3c964',                     // hoa văn, viền cổ
    q: '#fffaf2',                     // quần
    s: '#f7d9c4', h: '#2e211e',       // da, tóc
  }, o || {});
  const k = 'cp' + (++coupleN);
  /* lớp đổ bóng phủ lên vải: tối ở hai mép, sáng ở giữa, nên áo màu gì cũng có khối */
  const defs = `<defs>
    <linearGradient id="${k}v"><stop offset="0" stop-color="#000" stop-opacity=".22"/><stop offset=".3" stop-color="#fff" stop-opacity=".06"/><stop offset=".55" stop-color="#fff" stop-opacity=".14"/><stop offset="1" stop-color="#000" stop-opacity=".26"/></linearGradient>
    <linearGradient id="${k}y" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".2"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".18"/></linearGradient>
    <radialGradient id="${k}f" cx=".45" cy=".4" r=".7"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset="1" stop-color="#c98a70" stop-opacity=".18"/></radialGradient></defs>`;
  const V = `url(#${k}v)`, Y = `url(#${k}y)`, F = `url(#${k}f)`;
  const cloth = (d, f) => `<path d="${d}" fill="${f}"/><path d="${d}" fill="${V}"/>`;
  const dots = (pts, r) => pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${r}"/><circle cx="${x}" cy="${y}" r="${r * 2}" fill="none" stroke="${c.m}" stroke-width=".5" opacity=".6"/>`).join('');
  const face = (x, y, rx, ry, lip) => `
      <ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${c.s}"/><ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${F}"/>
      <path d="M${x - 6.4} ${y + 1.2}q2.2-2.2 4.4 0M${x + 2} ${y + 1.2}q2.2-2.2 4.4 0" fill="none" stroke="#4a302a" stroke-width="1.25" stroke-linecap="round"/>
      <ellipse cx="${x - 6.5}" cy="${y + 5.2}" rx="2.6" ry="1.7" fill="#f2a0a0" opacity=".45"/><ellipse cx="${x + 6.5}" cy="${y + 5.2}" rx="2.6" ry="1.7" fill="#f2a0a0" opacity=".45"/>
      <path d="M${x - 2.6} ${y + 6.8}q2.6 2.4 5.2 0" fill="none" stroke="${lip}" stroke-width="1.4" stroke-linecap="round"/>`;

  const GL = 'M44.5 124C43.5 150 41.5 178 39.5 203C52 207.5 72 207.5 84.5 203C82.5 178 80.5 150 79.5 124Z';
  const groom = `<svg class="cp g" viewBox="30 14 64 222" aria-hidden="true">${defs}
    <ellipse class="gs" cx="62" cy="233" rx="24" ry="3.6" fill="rgba(0,0,0,.18)"/>
    <path d="M51 196C50.5 208 50.5 220 51 228H60.5C61 220 61 208 60.5 196ZM63.5 196C63 208 63 220 63.5 228H73C73.5 220 73.5 208 73 196Z" fill="${c.q}"/>
    <path d="M49.5 227.5C49.5 231 51 233 56 233S62 231.5 61.5 227.5ZM62.5 227.5C62 231.5 63.5 233 68 233S74.5 231 74.5 227.5Z" fill="${c.h}"/>
    ${cloth(GL, c.g)}
    <path d="M62 128C62.4 150 62.4 180 62 205" fill="none" stroke="rgba(0,0,0,.14)" stroke-width="1"/>
    <g fill="${c.m}" opacity=".7">${dots([[52, 148], [72, 144], [58, 170], [76, 176], [47, 186], [67, 192]], 1.6)}</g>
    <g class="up" style="transform-origin:62px 128px">
      <path d="M58 49Q62 52 66 49V59Q62 61 58 59Z" fill="${c.s}"/>
      ${cloth('M62 57C54 57 47 59 44.5 64.5C42.5 70 43 96 44.5 129H79.5C81 96 81.5 70 79.5 64.5C77 59 70 57 62 57Z', c.g)}
      <path d="M62 65C68 67.5 73.5 71 77 76.5" fill="none" stroke="${c.m}" stroke-width="1.1" stroke-linecap="round"/>
      <g fill="${c.m}"><circle cx="66" cy="67" r="1"/><circle cx="70.5" cy="69.5" r="1"/><circle cx="74.5" cy="73" r="1"/></g>
      <path d="M56 58.5C56 55.5 68 55.5 68 58.5V63.5C68 65 56 65 56 63.5Z" fill="${c.g}" stroke="${c.m}" stroke-width=".9"/>
      <g class="hd" style="transform-origin:62px 54px">
        <ellipse cx="50.6" cy="41.5" rx="2.2" ry="3.2" fill="${c.s}"/><ellipse cx="73.4" cy="41.5" rx="2.2" ry="3.2" fill="${c.s}"/>
        ${face(62, 41, 11, 12.8, '#a2574a')}
        <path d="M50.5 37.5C50 30 55 28 62 28S74 30 73.5 37.5C69 35 55 35 50.5 37.5Z" fill="${c.h}"/>
        <path d="M49 36C48.5 24.5 75.5 24.5 75 36C68 32.5 56 32.5 49 36Z" fill="${c.gk}"/><path d="M49 36C48.5 24.5 75.5 24.5 75 36C68 32.5 56 32.5 49 36Z" fill="${Y}"/>
        <path d="M50 32.5C57 29 67 29 74 32.5M51.5 29C58 26 66 26 72.5 29M57 34.5C59 31 61 29 62 27.5C63 29 65 31 67 34.5" fill="none" stroke="rgba(255,255,255,.3)" stroke-width=".9" stroke-linecap="round"/>
      </g>
      <g class="arm" style="transform-origin:48px 68px">${cloth('M46 63C38.5 69 36.5 91 39.5 107.5C41.5 115.5 50 118.5 57 116.5C58.5 113 57 110 53.5 108.5C48.5 104 47.5 91 50.5 75Z', c.g)}<ellipse cx="58.5" cy="114.5" rx="3.6" ry="4" fill="${c.s}"/></g>
      ${cloth('M78 63C85.5 69 87.5 91 84.5 107.5C82.5 115.5 74 118.5 67 116.5C65.5 113 67 110 70.5 108.5C75.5 104 76.5 91 73.5 75Z', c.g)}
        
      <path d="M56 113.5C56 109.5 68 109.5 68 113.5C68 118.5 56 118.5 56 113.5Z" fill="${c.s}"/><path d="M59 111.5V117M62 111V117.5M65 111.5V117" stroke="rgba(160,100,80,.35)" stroke-width=".7"/>
    </g></svg>`;

  const BP = 'M127 146C124.5 178 121.5 208 119.5 233H156.5C154.5 208 151.5 178 149 146Z',
    BB = 'M129.5 121C124 160 118.5 200 114 236C127 239.5 149 239.5 162 236C157.5 200 152 160 146.5 121Z',
    BF = 'M130 119H146C147 150 149.5 190 153.5 229C145 232.5 131 232.5 122.5 229C126.5 190 129 150 130 119Z',
    BK = 'M121 32.5C121 24.5 155 24.5 155 32.5C155 40 121 40 121 32.5Z';
  /* bó hoa nằm trong tay phải cô dâu: tay đưa lên vẫy thì bó hoa cũng giơ lên */
  const BQ = `<path d="M141 116L138 128M142 116L143 129M143 116L147 127" stroke="#6f8f5a" stroke-width="1.2" stroke-linecap="round"/>
        <path d="M135 110Q132 104 137 105M148 109Q152 104 147 104" fill="#7fa46a"/>
        <circle cx="138" cy="108" r="3.4" fill="#f4a3b5"/><circle cx="144.5" cy="107.5" r="3.6" fill="#fbe3d3"/><circle cx="141.5" cy="103.5" r="3.3" fill="#e57d93"/><circle cx="136.5" cy="103" r="2.6" fill="#fff3f5"/><circle cx="146.5" cy="102.5" r="2.4" fill="#f4a3b5"/>
        <circle cx="141.5" cy="103.5" r="1.2" fill="#b5405a"/><circle cx="144.5" cy="107.5" r="1.2" fill="#e09a75"/>`;
  const bride = `<svg class="cp b" viewBox="108 14 60 226" aria-hidden="true">${defs}
    <ellipse class="gs" cx="138" cy="236" rx="25" ry="3.6" fill="rgba(0,0,0,.18)"/>
    <path d="${BP}" fill="${c.q}"/><path d="${BP}" fill="${V}" opacity=".5"/>
    <g class="ta bk" style="transform-origin:138px 122px">${cloth(BB, c.b)}<path d="${BB}" fill="rgba(0,0,0,.16)"/></g>
    <g class="ta" style="transform-origin:138px 120px">${cloth(BF, c.b)}
      <g fill="${c.m}" opacity=".7">${dots([[134, 142], [143, 154], [132, 172], [145, 188], [135, 206], [146, 220]], 1.5)}</g></g>
    <g class="up" style="transform-origin:138px 122px">
      <path d="M124.5 40C123.5 27 152.5 27 151.5 40C152.5 51 150.5 59 146 62H130C125.5 59 123.5 51 124.5 40Z" fill="${c.h}"/>
      <path d="M134.5 50Q138 53 141.5 50V59Q138 61 134.5 59Z" fill="${c.s}"/>
      ${cloth('M138 57C132 57 127.5 59 126 64C124.5 71 126 91 128.5 103.5C129.8 110.5 130.2 116 129.5 123H146.5C145.8 116 146.2 110.5 147.5 103.5C150 91 151.5 71 150 64C148.5 59 144 57 138 57Z', c.b)}
      <path d="M138 64C143 66 147 69 149.5 73.5" fill="none" stroke="${c.m}" stroke-width="1.1" stroke-linecap="round"/>
      <path d="M133 58C133 55 143 55 143 58V62.5C143 64 133 64 133 62.5Z" fill="${c.b}" stroke="${c.m}" stroke-width=".9"/>
      <g class="hd" style="transform-origin:138px 54px">
        ${face(138, 42.5, 10.3, 12.2, '#c24a57')}
        <path d="M127.6 40C127.8 31.5 148.2 31.5 148.4 40C145.5 36.4 142 35.6 138 36.6C134 35.6 130.5 36.4 127.6 40Z" fill="${c.h}"/>
        <path d="M130 34.5C133 33 136 33.6 138 36.6" fill="none" stroke="rgba(255,255,255,.18)" stroke-width=".8"/>
        <path d="${BK}" fill="${c.bk}"/><path d="${BK}" fill="${Y}"/>
        <ellipse cx="138" cy="30.6" rx="10.5" ry="3.4" fill="${c.h}"/><ellipse cx="138" cy="30.6" rx="10.5" ry="3.4" fill="none" stroke="rgba(0,0,0,.25)" stroke-width="1"/>
        <path d="M123.5 34.5l3.5-6.5M128 37l4.5-8M133.5 38.2l3.5-6.5M139 38.4l3.5-6.6M144.5 37.6l3.8-7.6M149.5 35.6l3.5-6.4" fill="none" stroke="rgba(0,0,0,.18)" stroke-width="1" stroke-linecap="round"/>
        <path d="M123 30C129 26 147 26 153 30" fill="none" stroke="rgba(255,255,255,.45)" stroke-width=".9" stroke-linecap="round"/>
      </g>
      ${cloth('M126.5 62C119.5 69 118.5 92 121.5 106.5C123.5 113.5 129 116.5 134 115.5C135.5 112.5 134.5 109.5 131.5 108.5C128 104 127.5 90 129.5 74Z', c.b)}
      <g class="arm" style="transform-origin:148px 67px">${cloth('M149.5 62C156.5 69 157.5 92 154.5 106.5C152.5 113.5 147 116.5 142 115.5C140.5 112.5 141.5 109.5 144.5 108.5C148 104 148.5 90 146.5 74Z', c.b)}
        <ellipse cx="141.5" cy="113.5" rx="3.1" ry="3.6" fill="${c.s}"/>${c.bq ? BQ : ''}</g>
      <path d="M133 112.5C133 109 143 109 143 112.5C143 117 133 117 133 112.5Z" fill="${c.s}"/><path d="M135.8 110.6V116M138 110.2V116.3M140.2 110.6V116" stroke="rgba(160,100,80,.3)" stroke-width=".6"/>
    </g></svg>`;
  const FIL = `<svg width="0" height="0" style="position:absolute" aria-hidden="true">
    <filter id="cpWc" x="-15%" y="-10%" width="130%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".04" numOctaves="3" seed="4" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="7" xChannelSelector="R" yChannelSelector="G"/><feGaussianBlur stdDeviation=".5"/></filter>
    <filter id="cpPn" x="-10%" y="-5%" width="120%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="1" seed="2" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="1.8" xChannelSelector="R" yChannelSelector="G"/></filter></svg>`;
  /* bọc nét vẽ trong bộ lọc (thuộc tính SVG, chạy được cả trên Safari) và gắn pathLength cho kiểu nét tự vẽ */
  const fin = svg => {
    if (c.f) svg = svg.replace(/(<\/defs>)([\s\S]*)(<\/svg>)$/, `$1<g filter="url(#${c.f})">$2</g>$3`);
    if (c.pl) svg = svg.replace(/<(path|ellipse|circle|rect)\b/g, '<$1 pathLength="1"');
    return svg;
  };
  return `<div class="fx cpl ${c.cl || ''}" aria-hidden="true">${FIL}${fin(groom)}${fin(bride)}${c.x || ''}</div>`;
}

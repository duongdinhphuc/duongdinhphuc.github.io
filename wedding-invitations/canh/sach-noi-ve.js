/* Hình cho mẫu "Sách nổi": mỗi cảnh là một trang sách bật dựng, gồm n (trang sau, đục), a b c (ba lớp đứng, từ xa tới gần), t (vật bay), d (mặt đất nhìn từ trên).
   Cảnh 0 là trang bìa 300x420, cảnh 1–5 là các chương 420x300. Tên tấm = lớp + số cảnh. Lúc chạy: sach-noi.js. */
const THUONG = { tay: 1, thuong: 1, nam: '#4f8391', quan: '#efe2c6', kn: '#d0563f', nu: '#f0b54a', hu: '#fff6e0' };
const CUOI = { tay: 0, thuong: 0, nam: '#2f5668', hn: '#e6c98a', kn: '#254554', nu: '#c8392f', hu: '#f6d58c', ku: '#f0c25e' };
const SN = [
  { p: 'hoa-mau-nuoc', w: 300, h: 420, ao: CUOI, pal: { b: ['#fffaf0', '#f6dcc6'], r: ['#fbe6d2', '#fdf0e0', '#fffaf1'], co: '#8fb58c', duong: '#f6e4c8', x1: '#f3dcc4', x2: '#cfdcc0', x3: '#aecbae' } },
  { p: 'hoa-mau-nuoc', ao: THUONG, pal: { co: '#a4c793', x1: '#fbdcd8', x2: '#e3e2c4', x3: '#bcd6ac' } },
  { p: 'bien-xanh', ao: THUONG },
  { p: 'dem-sao', ao: THUONG, pal: { r: ['#232c6e', '#303b86', '#414da0'] } },
  { p: 'dong-que', ao: THUONG, pal: { co: '#b9b55a', b: ['#fff3d6', '#f7c98e'], r: ['#fbd49c', '#fde3b6', '#fff3d8'], x1: '#f3d29a', x2: '#e2bd78', x3: '#c5b162', ngoi: '#c4644a' } },
  { p: 'hong-nhung', ao: CUOI, pal: { co: '#9db491' } } ];
TG['sach-noi'] = { bo: '40,50,50', pal: { toi: '#1c3038', do: '#d0563f', do2: '#a8402e', do3: '#dd6a50', den: '#24404a', vang: '#f0c25e', vang2: '#d29a3c' }, ao: CUOI,
  hien() { net('M8 22Q180 62 352 22', K.den, 1.2); for (let i = 0; i < 13; i++) { const u = (i + .5) / 13, x = 8 + 344 * u, y = 22 + 40 * 2 * u * (1 - u); P(`M${x - 11} ${y - 1}H${x + 11}L${x} ${y + 21}Z`, [K.do3, K.kem, K.vang, '#4f8391'][i % 4], { d: 2.6 }) } for (const x of [8, 352]) at(x, 22, () => { sd = 5 + x; bui(0, 8, 17, 6) }) },
  d1() { day(45, 138); P('M45 96L75 122 45 178 15 122Z', K.do3, { d: 3 }); P('M45 96L75 122H15Z', K.vang, { d: 1 }); P('M45 96L55 122 45 178 35 122Z', K.kem, { d: 1 }) }, d2() { day(40, 120); trai(40, 134, 18, K.do3) } };

const nuiN = (w, y, a, f, col, h, d = 4) => { let q = `M-20 ${h + 20}V${y}`; for (let x = -20; x <= w + 20; x += 8) q += `L${x} ${(y - a * (.5 + .5 * Math.sin(x / w * 6.283 * f + a)) - a * .3 * Math.sin(x / w * 6.283 * f * 2.3)).toFixed(1)}`; P(q + `V${h + 20}Z`, col, { d, sa: .2, g: [y - a, h] }) };
const nenN = (w, h, x, y, R0) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, K.b[0]); g.addColorStop(1, K.b[1]); c.fillStyle = g; c.fillRect(0, 0, w, h); R0.forEach((r, i) => P(el(x, y, r), K.r[i], { d: 5, sa: .22 })) };
const de = (w, h0, h1, col = K.co) => { let d = `M-6 ${G + 9}V${G - h0}`; for (let x = -6; x <= w + 6; x += 14) { const u = Math.abs(x / w * 2 - 1); d += `L${x} ${(G - lp(h0, h1, u * u) - Math.sin(x * .09) * 2.4).toFixed(1)}` } P(d + `V${G + 9}Z`, col, { d: 4, g: [G - h1 - 4, G + 14] }) };
const doiN = (x, s, xa = 0, nhin = 1) => { AO.cach = xa; at(x, G - 3, () => { sd = 77; doi2(0, 0, 0, nhin) }, s); AO.cach = 0 };
const hoaN = (w, L) => L.forEach(([x, h, r, k]) => hoaTo(x, h, r, k));
const bo2 = (w, C) => { for (const x of [6, 34, w - 34, w - 6]) bui(x, G, 26, 9, C) };

const LOP = [
 { n() { nenN(300, 420, 150, 176, [214, 184, 156]); nuiN(300, 330, 30, 1.2, K.x1, 420); nuiN(300, 360, 26, 1.7, K.x2, 420); at(62, 52, () => may(), .5); at(196, 34, () => may(), .42);
     for (const [i, k] of [[14, K.kem], [9.5, '#d9a94e'], [7.5, '#28566a']]) P(`M0 0H300V420H0ZM${i} ${i}V${420 - i}H${300 - i}V${i}Z`, k, { d: 3, fr: 'evenodd' }) },
   a() { cay(22, 58, 38, [K.do3, K.hong, '#fde0e2']); nha(78, 62, 46, { m: 30 }); cay(278, 62, 40, [K.xanh2, K.xanh, K.xanh3]); nha(228, 58, 42, { m: 28, t: '#fdf0dc', n: K.xanh2 }); de(300, 12, 26, K.x3) }, ah: 142,
   b() { at(150, 0, () => congHoa(0)); doiN(150, .3); for (const x of [40, 262]) bui(x, G, 24, 8); de(300, 5, 9) }, bh: 150,
   c() { hoaN(300, [[16, 62, 20, K.do3], [48, 40, 15, K.vang], [284, 60, 20, '#c9a4dc'], [252, 38, 15, K.do3]]); bui(150, G, 40, 9); bui(92, G, 24, 7); bui(210, G, 24, 7); de(300, 5, 10, K.xanh2) }, ch: 92,
   t() { buom(66, 40, 11, K.do3); buom(236, 70, 9, '#c9a4dc'); chim(214, 26, .8); chim(96, 78, .6) }, th: 110 },
 { n() { nenN(420, 300, 210, 150, [214, 176, 138]); P(el(300, 84, 26), K.vang, { d: 4 }); at(92, 56, () => may(), .62); at(236, 30, () => may(), .5); nuiN(420, 214, 40, 1.3, K.x1, 300); nuiN(420, 244, 34, 1.9, K.x2, 300) },
   a() { cay(36, 84, 52, [K.do3, K.hong, '#fde0e2']); nhaong(118, 84, 118, '#fdf0dc', { la: '#5f9f9a' }); cay(330, 78, 50, [K.hong, '#fde0e2', K.kem]); nha(392, 78, 58, { m: 34 }); dendg(186, 104); de(420, 10, 18, K.x3) }, ah: 214,
   b() { ghe(66, K.do2); xedap(352, '#4f8391'); doiN(208, .37, 62, -1); de(420, 4, 7) }, bh: 158,
   c() { hoaN(420, [[18, 70, 22, K.do3], [60, 42, 16, K.vang], [402, 74, 23, '#c9a4dc'], [362, 44, 17, K.do3]]); camtu(120, 24, ['#c9a4dc', K.hong, '#b6bdea']); camtu(300, 24, [K.hong, '#b6bdea', '#c9a4dc']); de(420, 6, 12, K.xanh2) }, ch: 104,
   t() { buom(120, 60, 12, K.do3); buom(286, 92, 10, '#c9a4dc'); chim(330, 40, 1); chim(66, 34, .8); trai(208, 58, 13, K.do3) }, th: 130 },
 { n() { nenN(420, 300, 210, 140, [216, 176, 136]); P(el(210, 132, 46), K.vang, { d: 5 }); at(66, 44, () => may(), .6); at(300, 60, () => may(), .56); nuiN(420, 196, 26, 1.1, K.x2, 300); [[204, K.nuoc], [226, K.nuoc2], [252, K.nuoc]].forEach(([y, k], i) => { let d = `M-10 310V${y}`; for (let x = -10; x < 430; x += 28) d += `q7 ${-6 - i} 14 0t14 0`; P(d + 'V310Z', k, { d: 4 }) }); thuyenbuom(310, 226, .62) },
   a() { haidang(356, 156); cau(46, G - 3, 168, { t: 14, L: 48 }); cau(92, G - 3, 124, { t: -10, L: 40 }); cau(404, G - 3, 120, { t: -12, L: 38 }); de(420, 10, 26, K.duong) }, ah: 222,
   b() { dulu(96, K.do3, K.kem); doiN(222, .37); laucat(346); de(420, 5, 8, K.duong) }, bh: 158,
   c() { for (const x of [16, 400]) { colau(x, 74, 7, K.kem) } o(60, () => saobien(0, -16, 13, K.do3)); o(340, () => voso(0, -8, 11, K.hong)); o(372, () => saobien(0, -14, 10, K.vang)); o(116, () => voso(0, -6, 9, K.kem)); de(420, 6, 14, K.duong) }, ch: 92,
   t() { khicau(96, 54, 34, K.do3, K.kem); khicau(330, 80, 22, K.vang, '#4f8391'); chim(214, 34, .9); chim(258, 58, .6) }, th: 160 },
 { n() { nenN(420, 300, 210, 146, [214, 176, 138]); quang(296, 92, 90, '255,232,170', .6); { const p = el(296, 92, 40); P(p, K.vang, { d: 5 }) } sd = 4; for (let i = 0; i < 26; i++) sao(R(14, 406), R(12, 170), R(2, 5), i % 3 ? K.kem : K.vang); nuiN(420, 220, 46, 1.4, K.x1, 300); nuiN(420, 250, 34, 2.1, K.x2, 300) },
   a() { vongquay(94, 68); thong(330, 132); thong(376, 164); thong(408, 118); thong(14, 110); de(420, 10, 18, K.x3) }, ah: 216,
   b() { leu(64); dolua(330); doiN(206, .37); de(420, 4, 7) }, bh: 158,
   c() { thong(16, 88); thong(50, 58); thong(404, 90); thong(368, 60); for (const x of [120, 300]) colau(x, 34, 5, K.vang); de(420, 6, 13, K.xanh2) }, ch: 106,
   t() { for (const [x, y, r, k] of [[60, 60, 15, K.do3], [150, 34, 11, K.vang], [236, 66, 13, K.do3], [370, 44, 12, K.vang], [318, 100, 9, K.do3]]) den(x, y, r, k, { day: 0, dai: 1, quang: 2 }) }, th: 150 },
 { n() { nenN(420, 300, 210, 150, [214, 176, 138]); P(el(116, 96, 34), K.do3, { d: 5 }); at(250, 40, () => may(), .6); at(24, 34, () => may(), .5); nuiN(420, 214, 40, 1.2, K.x1, 300); nuiN(420, 246, 32, 1.8, K.x2, 300) },
   a() { cay(40, 76, 48, [K.vang2, K.vang, '#fbe49a']); at(210, 0, () => nha(0, 150, 98, { m: 62 })); cay(372, 84, 52, [K.do3, K.vang2, K.vang]); at(316, 0, () => nha(0, 64, 58, { m: 30, n: K.xanh2 })); de(420, 10, 18, K.x3) }, ah: 214,
   b() { hopthu(72); xeco(348, '#4f8391'); doiN(192, .37); de(420, 4, 7) }, bh: 158,
   c() { rao(-6, 128, 34); rao(292, 426, 34); hoaN(420, [[28, 64, 20, K.vang], [84, 48, 16, K.do3], [394, 66, 21, K.do3], [338, 48, 16, K.vang]]); de(420, 6, 12, K.xanh2) }, ch: 96,
   t() { dieu(86, 50, 22, K.do3, K.vang); dieu(338, 64, 17, '#4f8391', K.kem); chim(220, 30, .9); chim(262, 50, .6) }, th: 130 },
 { n() { nenN(420, 300, 210, 150, [214, 176, 138]); at(70, 46, () => may(), .58); at(276, 36, () => may(), .56); nuiN(420, 214, 40, 1.3, K.x1, 300); nuiN(420, 246, 32, 1.9, K.x2, 300) },
   a() { at(82, 0, () => laudai(0)); at(346, 0, () => laudai(0)); tung(10, 130); tung(410, 130); tung(150, 104); tung(276, 104); de(420, 10, 18, K.x3) }, ah: 222,
   b() { congHoa(210); doiN(210, .34); ban(76); ban(346); de(420, 4, 7) }, bh: 160,
   c() { for (const x of [14, 58, 362, 406]) bui(x, G - 4, 30, 14); camtu(112, 18, [K.hong, K.kem, K.do3]); camtu(308, 18, [K.do3, K.hong, K.kem]); for (const x of [30, 390]) dendg(x, 84); de(420, 6, 12, K.xanh2) }, ch: 104,
   t() { net('M-6 18Q104 74 210 24Q316 74 426 18', K.den, 1); for (let i = 0; i < 18; i++) { const u = (i % 9 + .5) / 9, x = (i < 9 ? 0 : 210) + 210 * u, y = 20 + 100 * u * (1 - u); P(`M${x - 9} ${y}H${x + 9}L${x} ${y + 18}Z`, [K.do3, K.kem, K.vang][i % 3], { d: 2.4 }) } trai(210, 32, 13, K.do3) }, th: 90 } ];
/* mặt đất: mép trên sát trang sau, mép dưới gần người xem; bóng đổ dưới chân từng lớp */
function matdat(i) { const S = SN[i], w = S.w || 420, z = S.h || 300, L = i ? [66, 124, 184] : [70, 130, 196], bien = i === 2; P(rc(0, 0, w, z), bien ? K.duong : K.co, { d: 0, e: 0 });
  const g = c.createLinearGradient(0, 0, 0, z); g.addColorStop(0, `rgba(${BO},.34)`); g.addColorStop(.3, `rgba(${BO},0)`); 
  if (bien) { let d = `M-5 -5V34`; for (let x = -5; x < w; x += 40) d += 'q10 -9 20 0t20 0'; P(d + 'V-5Z', K.nuoc, { d: 3 }) }
  P(`M${w * .43} -4C${w * .3} ${z * .35} ${w * .62} ${z * .55} ${w * .32} ${z + 6}H${w * .68}C${w * .84} ${z * .5} ${w * .5} ${z * .3} ${w * .57} -4Z`, bien ? K.kem2 : K.duong, { d: 3 });
  sd = 9; for (let k = 0; k < 150; k++) { const x = R(0, w), y = R(0, z); net(`M${x} ${y}h${R(3, 9)}`, k % 2 ? 'rgba(255,255,255,.3)' : `rgba(${BO},.12)`, 1) } if (!bien) for (let k = 0; k < 26; k++) { const x = R(0, 1), y = R(10, z - 12); if (x > .3 && x < .7) continue; hong(x * w, y, R(3, 5.5), [K.do3, K.kem, K.vang][k % 3]) }
  c.fillStyle = g; c.fillRect(0, 0, w, z); for (const y of L) { const q = c.createLinearGradient(0, y - 2, 0, y + 20); q.addColorStop(0, `rgba(${BO},.4)`); q.addColorStop(1, `rgba(${BO},0)`); c.fillStyle = q; c.fillRect(0, y - 2, w, 22) } }
/* bìa sách bọc vải, chữ do trang thiệp viết đè lên */
function bocvai() { const k = '#28566a'; c.fillStyle = k; c.fillRect(0, 0, 300, 420); sd = 3; for (let i = 0; i < 900; i++) { const x = R(0, 300), y = R(0, 420); net(i % 2 ? `M${x} ${y}h${R(4, 14)}` : `M${x} ${y}v${R(4, 14)}`, i % 3 ? 'rgba(255,255,255,.05)' : 'rgba(0,20,30,.12)', .8) }
  const g = c.createLinearGradient(0, 392, 0, 420); g.addColorStop(0, 'rgba(0,16,24,0)'); g.addColorStop(.3, 'rgba(0,16,24,.4)'); g.addColorStop(.55, 'rgba(255,255,255,.1)'); g.addColorStop(1, 'rgba(0,16,24,.3)'); c.fillStyle = g; c.fillRect(0, 392, 300, 28);
  const v = '#e6bd6c'; for (const [i, w] of [[14, 2.4], [20, .9]]) { c.strokeStyle = v; c.lineWidth = w; c.stroke(rc(i, i, 300 - 2 * i, 384 - 2 * i, 10)) }
  P(el(150, 178, 98, 118), '#1d4456', { d: 0, e: 1.4 }); P(el(150, 178, 92, 112), '#fdf5e4', { d: 5 }); net(el(150, 178, 85, 105), v, 1.2);
  const C = [K.do3, '#fff3e0', K.vang, '#f29f86']; voi({ xanh: '#7fae92', xanh2: '#4f8a78', xanh3: '#a9cdb2' }, () => { for (let i = 0; i < 15; i++) { const a = lp(.35, 2.79, i / 14); la(150 + Math.cos(a) * 94, 178 + Math.sin(a) * 114, a + (i % 2 ? 1 : -1), 24, [K.xanh, K.xanh2, K.xanh3][i % 3]) } for (let i = 0; i < 13; i++) { const a = lp(.45, 2.69, i / 12), r = 7 + 7 * Math.sin(i / 12 * 3.14); hong(150 + Math.cos(a) * 95, 178 + Math.sin(a) * 115, r, C[i % 4]) } for (const [x, y, r] of [[34, 36, .8], [266, 36, 2.3]]) { for (let i = 0; i < 5; i++) la(x, y, r - 1 + i * .5, 28, [K.xanh, K.xanh3][i % 2]); hong(x, y, 10, C[0]) } }) }

/* một tấm: a1 = lớp a của cảnh 1. bia: ghép phẳng cả trang bìa để làm ảnh đại diện */
function tamSach(t) { const lay = (i, k, X = 0) => { const S = SN[i], p = TG[S.p]; Object.assign(K, p.pal, S.pal); BO = p.bo; Object.assign(AO, S.ao); const w = S.w || 420, L = LOP[i]; sd = 11; if (k === 'n') { L.n(); return } if (k === 'd') { matdat(i); return } if (k === 't') { L.t(); return } at(0, X + L[k + 'h'] - G + 1, () => L[k]()) };
  if (t === 'vai') return sheet(300, 420, 2.4, bocvai);
  if (t === 'bia') return sheet(300, 420, 2.4, () => { lay(0, 'n'); c.save(); c.translate(0, 372); c.scale(1, .16); lay(0, 'd'); c.restore(); lay(0, 'a', 384 - LOP[0].ah); at(0, 16, () => lay(0, 't')); lay(0, 'b', 402 - LOP[0].bh); lay(0, 'c', 420 - LOP[0].ch) });
  if (t === 'xem') return sheet(1300, 1240, 1.15, () => { c.fillStyle = '#cfe0dc'; c.fillRect(0, 0, 1300, 1240); for (let i = 1; i < 6; i++) { c.save(); c.translate(10 + (i - 1) % 3 * 430, 10 + ((i - 1) / 3 | 0) * 400); lay(i, 'n'); c.save(); c.translate(0, 300); c.scale(1, .35); lay(i, 'd'); c.restore(); lay(i, 'a', 320 - LOP[i].ah); lay(i, 't'); lay(i, 'b', 345 - LOP[i].bh); lay(i, 'c', 375 - LOP[i].ch); c.restore() } at(900, 410, bocvai); at(20, 815, () => { lay(0, 'n'); lay(0, 'a', 384 - LOP[0].ah); lay(0, 'b', 402 - LOP[0].bh); lay(0, 'c', 420 - LOP[0].ch) }) });
  const k = t[0], i = +t[1], S = SN[i], w = S.w || 420; return sheet(w, k === 'n' ? S.h || 300 : k === 'd' ? (S.h || 300) : LOP[i][k + 'h'] + 1, k === 'd' ? 1.7 : i ? 2 : 2.4, () => lay(i, k)) }

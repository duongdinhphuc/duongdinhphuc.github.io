/* Mẫu thiệp cưới dùng chung cho trang chọn mẫu (index.html) và trang chi tiết (mau.html).
   Thêm mẫu mới: thêm 1 mục vào T (id, màu th, hiệu ứng nền amb, font, hàm draw vẽ bìa) và hiệu ứng mở trong mau.html. */
const esc=s=>s.replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
/* số ngẫu nhiên có hạt giống: hình vẽ giống nhau ở mọi lần mở */
const rng=s=>()=>((s=(s*16807)%2147483647)-1)/2147483646;
const F={vibes:"'Great Vibes',cursive",brush:"'Alex Brush',cursive",dance:"'Dancing Script',cursive",corm:"'Cormorant Garamond',serif",play:"'Playfair Display',serif",charm:"'Charm',cursive",viet:"'Be Vietnam Pro',sans-serif"};
/* chữ trên thiệp; w = bề ngang tối đa, tên dài tự thu nhỏ */
/* bề rộng ước lượng của chữ: chữ hoa và W, M, m rộng hơn (nhất là font viết tay), i, l, t hẹp hơn */
function span(s,font){const hw=/vibes|brush|dance/.test(font)?3:2.1;let n=0;for(const c of s.normalize('NFD').replace(/[\u0300-\u036f]/g,''))n+=/[WM]/.test(c)?(s===s.toUpperCase()?1.6:hw):/[mw]/.test(c)?1.55:/[A-ZĐ]/.test(c)&&s!==s.toUpperCase()?1.3:/[ijlItrf' .,]/.test(c)?.75:1;return n}
/* o.p = tên của người kia: hai tên luôn cùng cỡ chữ, theo tên dài hơn */
function tx(x,y,s,size,font,fill,o={}){const L=[...s].length,k=o.k||.46,w=o.w||250,fit=t=>Math.min(size,w/(span(t,font)*k)),fs=o.p===undefined?Math.min(size,w/(L*k+(o.ls||0)*L/size)):Math.min(fit(s),fit(o.p));
  return `<text class="wt" style="--n:${TN++}" x="${x}" y="${y}" text-anchor="${o.an||'middle'}" font-family="${F[font]}" font-size="${fs.toFixed(1)}" fill="${fill}" ${o.wt?`font-weight="${o.wt}"`:''} ${o.it?'font-style="italic"':''} ${o.ls?`letter-spacing="${o.ls}"`:''} ${o.x||''}>${esc(s)}</text>`}
let TN=0;
const svg=(id,body)=>{TN=0;return `<svg viewBox="0 0 300 420" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${body(id)}</svg>`};
const leaf=(x,y,r,l,w,f,op=1)=>`<path transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${r.toFixed(0)})" d="M0 0 Q${l*.45} ${-w} ${l} 0 Q${l*.45} ${w} 0 0Z" fill="${f}" opacity="${op}"/>`;
function sprig(x,y,ang,len,n,cols,R){let s='',a=ang*Math.PI/180,px=x,py=y,d=`M${x} ${y}`;
  for(let i=0;i<n;i++){a+=(R()-.45)*.12;px+=Math.cos(a)*len/n;py+=Math.sin(a)*len/n;d+=` L${px.toFixed(1)} ${py.toFixed(1)}`;
    const t=a*180/Math.PI,l=16*(1-i/n*.5);s+=leaf(px,py,t-48,l,l*.3,cols[(R()*cols.length)|0],.9)+leaf(px,py,t+48,l,l*.3,cols[(R()*cols.length)|0],.9)}
  return `<g class="fx-sp" style="transform-origin:${x}px ${y}px"><path d="${d}" fill="none" stroke="${cols[0]}" stroke-width="1"/>${s}</g>`}
/* hoa loang màu nước: nhiều lớp cánh mờ chồng nhau */
function bloom(x,y,r,cols,R){let s='';for(let k=0;k<3;k++){const rr=r*(1-k*.28),n=6-k;for(let i=0;i<n;i++){const a=i/n*360+k*25+R()*16;s+=`<ellipse cx="${x}" cy="${(y-rr*.5).toFixed(1)}" rx="${(rr*.48).toFixed(1)}" ry="${(rr*.56).toFixed(1)}" transform="rotate(${a.toFixed(0)} ${x} ${y})" fill="${cols[k%cols.length]}" opacity="${.5+k*.1}"/>`}}
  return `<g class="fx-bl" style="--n:${(x+y)/60|0};transform-origin:${x}px ${y}px">${s}<circle cx="${x}" cy="${y}" r="${(r*.13).toFixed(1)}" fill="${cols[cols.length-1]}"/></g>`}
function lotus(x,y,s,cols){let o='';[[-74,.82],[74,.82],[-50,.95],[50,.95],[-25,1.02],[25,1.02],[0,1.08]].forEach(([a,k],i)=>{o+=`<path class="fx-pt" style="--a:${a}deg;--k:${(s*k).toFixed(3)};transform:rotate(${a}deg) scale(${(s*k).toFixed(3)})" d="M0 0 C-19 -18 -15 -44 0 -62 C15 -44 19 -18 0 0Z" fill="${cols[i%cols.length]}" stroke="#fff" stroke-opacity=".55" stroke-width=".8"/>`});return `<g transform="translate(${x} ${y})">${o}</g>`}

const T=[
{id:'do-vang',amb:'foil',font:'charm',th:{'stage': '#4d060c', 'stage2': '#a3131f', 'bg': '#8a111b', 'ink': '#fdebc6', 'mut': '#efcfa5', 'acc': '#f3c964', 'on': '#7c0d17', 'card': 'rgba(60,0,6,.28)', 'line': 'rgba(243,201,100,.42)'},
 n:'Đỏ vàng truyền thống',e:'Hai cánh cổng đỏ mở ra, pháo giấy vàng rơi.',draw:d=>svg('t1',id=>{
  const corner=`<g fill="none" stroke="#f3c964" stroke-width="1.6"><path d="M18 62V18H62M26 62V26H62M18 62H34V46M62 18V34H46"/></g>`;
  let fan='';for(let i=0;i<9;i++)fan+=`<path d="M0 0 C-9 -22 -7 -42 0 -54 C7 -42 9 -22 0 0Z" transform="translate(150 112) rotate(${-80+i*20})" fill="${i%2?'#e2ab3c':'#f6d37b'}" opacity=".92"/>`;
  return `<defs><radialGradient id="${id}g"><stop offset="0" stop-color="#c8202d"/><stop offset="1" stop-color="#7c0d17"/></radialGradient></defs><rect width="300" height="420" fill="url(#${id}g)"/>
  ${corner}<g transform="translate(300 0) scale(-1 1)">${corner}</g><g transform="translate(0 420) scale(1 -1)">${corner}</g><g transform="translate(300 420) scale(-1 -1)">${corner}</g>
  <g class="fx-sun" style="transform-origin:150px 112px">${fan}</g><circle cx="150" cy="112" r="35" fill="#8e0f1a" stroke="#f6d37b" stroke-width="2.5"/>${tx(150,124,'Hỷ',36,'charm','#f9dc8e',{wt:700})}
  ${tx(150,186,'TRÂN TRỌNG KÍNH MỜI',11,'viet','#f6d9a0',{ls:2,w:220,k:.6})}
  ${tx(150,238,d.a,40,'charm','#fbe3a4',{p:d.b,wt:700,w:252})}${tx(150,272,'&',20,'play','#f3c964',{it:1})}${tx(150,312,d.b,40,'charm','#fbe3a4',{p:d.a,wt:700,w:252})}
  <path d="M100 334H136M164 334H200" stroke="#f3c964"/><path d="M150 327l7 7-7 7-7-7z" fill="#f3c964"/>${tx(150,368,d.dt,17,'play','#fbe3a4',{ls:2,w:200})}`})},
{id:'toi-gian',amb:'none',font:'corm',th:{'stage': '#d9ccb7', 'stage2': '#f1e9db', 'bg': '#f8f3ea', 'ink': '#3d352a', 'mut': '#75644b', 'acc': '#9c3b44', 'on': '#fff', 'card': '#fffdf8', 'line': '#dccfb8'},
 n:'Trắng kem tối giản',e:'Phong thư niêm phong sáp: dấu sáp nứt ra, thiệp trượt lên.',draw:d=>svg('t2',id=>{
  const i=s=>[...s.trim().split(/\s+/).pop()][0]?.toUpperCase()||'';
  let blob='';const R=rng(5);for(let k=0;k<24;k++){const a=k/24*6.283,r=33+R()*4;blob+=(k?'L':'M')+(150+Math.cos(a)*r).toFixed(1)+' '+(330+Math.sin(a)*r).toFixed(1)}
  return `<rect width="300" height="420" fill="#f8f3ea"/><rect x="11" y="11" width="278" height="398" fill="none" stroke="#c9b79c" stroke-width=".8"/>
  ${tx(150,70,'LỄ THÀNH HÔN',11,'viet','#8d7a5f',{ls:4,w:220,k:.6})}<path d="M130 88H170" stroke="#c9b79c"/>
  ${tx(150,146,d.a,42,'corm','#3d352a',{p:d.b,w:240})}${tx(150,180,'và',20,'corm','#a08c6d',{it:1})}${tx(150,226,d.b,42,'corm','#3d352a',{p:d.a,w:240})}
  ${tx(150,268,d.dt,15,'viet','#8d7a5f',{ls:3,w:200,k:.58})}
  <g class="fx-seal" style="transform-origin:150px 330px"><path d="${blob}Z" fill="#9c3b44" stroke="#8a2f39" stroke-width="5" stroke-linejoin="round"/><circle cx="150" cy="330" r="25" fill="#a8454e" stroke="#7d2832" stroke-width="1.5"/>
  ${tx(150,338,i(d.a)+' & '+i(d.b),22,'corm','#f6ded9',{wt:600,w:40,k:.5})}</g>`})},
{id:'hoa-mau-nuoc',amb:'petal',font:'vibes',th:{'stage': '#f4cdd1', 'stage2': '#fff1ee', 'bg': '#fffaf7', 'ink': '#5d3d46', 'mut': '#86666d', 'acc': '#b04a64', 'on': '#fff', 'card': '#fff', 'line': '#f3d5da'},
 n:'Hoa màu nước',e:'Hoa nở dần từ hai góc, cánh hoa rơi theo con trỏ.',draw:d=>svg('t3',id=>{const R=rng(21),g=['#8aa88a','#a9c0a0','#6f9078'],p=['#f6c9cf','#eda5b1','#d9798c'],q=['#fbe3d3','#f5c3a4','#e09a75'];
  const c=sprig(60,36,6,150,8,g,R)+sprig(34,60,86,128,7,g,R)+sprig(30,30,45,100,6,g,R)+bloom(52,50,46,p,R)+bloom(112,34,28,q,R)+bloom(36,116,30,q,R)+bloom(78,82,17,p,R);
  return `<rect width="300" height="420" fill="#fffaf7"/><g transform="scale(.86)">${c}</g><g transform="rotate(180 150 210) scale(.86)">${c}</g>
  ${tx(150,166,'CÙNG CHUNG VUI',10.5,'viet','#8a7370',{ls:3,w:170,k:.6})}${tx(150,214,d.a,44,'vibes','#9c4a5c',{p:d.b,w:214,k:.42})}${tx(150,243,'&',20,'vibes','#c98a97')}${tx(150,282,d.b,44,'vibes','#9c4a5c',{p:d.a,w:214,k:.42})}${tx(150,308,d.dt,14,'play','#8a7370',{ls:1.5,w:110})}`})},
{id:'dem-sao',amb:'star',font:'brush',th:{'stage': '#060a20', 'stage2': '#252a63', 'bg': '#141a40', 'ink': '#f2eeff', 'mut': '#c1bbe6', 'acc': '#ffe2a0', 'on': '#1b1f4a', 'card': 'rgba(255,255,255,.06)', 'line': 'rgba(255,226,160,.28)'},
 n:'Đêm sao',e:'Các ngôi sao nối thành trái tim, tên hai người sáng dần.',draw:d=>svg('t4',id=>{const R=rng(9);let st='';for(let i=0;i<110;i++)st+=`<circle ${i%3?'':`class="fx-tw" style="--n:${i%10}"`} cx="${(R()*300).toFixed(1)}" cy="${(R()*420).toFixed(1)}" r="${(.4+R()*1.1).toFixed(1)}" fill="#fff" opacity="${(.3+R()*.7).toFixed(2)}"/>`;
  const H=[[150,132],[122,104],[92,96],[72,62],[104,40],[134,52],[150,72],[168,50],[198,42],[228,66],[206,98],[178,108]];
  return `<defs><linearGradient id="${id}g" x2="0" y2="1"><stop stop-color="#0d1638"/><stop offset=".65" stop-color="#2b2a63"/><stop offset="1" stop-color="#6a4a80"/></linearGradient></defs><rect width="300" height="420" fill="url(#${id}g)"/>${st}
  <path d="M${H.map(h=>h.join(' ')).join('L')}Z" class="fx-con" pathLength="1" fill="rgba(255,226,160,.06)" stroke="#ffe2a0" stroke-width=".8" opacity=".8"/>${H.map(([x,y],i)=>`<circle cx="${x}" cy="${y}" r="6" fill="#ffe2a0" opacity=".2"/><circle cx="${x}" cy="${y}" r="${i%3?2:2.8}" fill="#fff4d6"/>`).join('')}
  ${tx(150,182,'DƯỚI TRỜI SAO',10.5,'viet','#c9c4ea',{ls:4,w:200,k:.6})}${tx(150,236,d.a,44,'brush','#ffe9b8',{p:d.b,w:256,k:.42})}${tx(150,264,'&',22,'brush','#c9c4ea')}${tx(150,306,d.b,44,'brush','#ffe9b8',{p:d.a,w:256,k:.42})}${tx(150,344,d.dt,15,'viet','#e8e2ff',{ls:3,w:200,k:.58})}
  <path d="M0 420V392Q50 370 104 388T206 380T300 392V420Z" fill="#141230"/>`})},
{id:'sen-viet',amb:'petal',font:'charm',th:{'stage': '#8dbfaa', 'stage2': '#e6f1e2', 'bg': '#eef4e8', 'ink': '#23493c', 'mut': '#4f7363', 'acc': '#b84e6d', 'on': '#fff', 'card': '#fffdf6', 'line': '#c5dccd'},
 n:'Sen Việt',e:'Búp sen nở bung, mặt nước gợn sóng.',draw:d=>svg('t5',id=>{
  const pad=(x,y,r,f)=>`<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r*.3}" fill="${f}"/><path d="M${x} ${y}L${x-r*.7} ${y-r*.1}M${x} ${y}L${x+r*.6} ${y+r*.16}M${x} ${y}L${x+r*.2} ${y-r*.25}" stroke="#fff" stroke-opacity=".3"/>`;
  let w='';for(let i=0;i<5;i++)w+=`<path d="M${30+i*14} ${372+i*9}H${150+i*22}" stroke="#fff" stroke-opacity=".4"/>`;
  return `<defs><linearGradient id="${id}g" x2="0" y2="1"><stop stop-color="#f7f3e3"/><stop offset=".6" stop-color="#e3efe0"/><stop offset="1" stop-color="#9cc7b4"/></linearGradient></defs><rect width="300" height="420" fill="url(#${id}g)"/>
  <circle cx="150" cy="138" r="132" fill="#fffaf0" opacity=".75"/>${tx(150,74,'TRĂM NĂM HẠNH PHÚC',10.5,'viet','#4e7a68',{ls:2,w:190,k:.62})}
  ${tx(150,122,d.a,38,'charm','#2f6653',{p:d.b,wt:700,w:222})}${tx(150,155,'&',18,'play','#d77f97',{it:1})}${tx(150,191,d.b,38,'charm','#2f6653',{p:d.a,wt:700,w:222})}${tx(150,220,d.dt,14,'viet','#4e7a68',{ls:2,w:130,k:.58})}
  ${w}${pad(70,366,58,'#4e947a')}${pad(236,374,66,'#3f8069')}${pad(150,400,74,'#5aa387')}${lotus(150,376,1.25,['#f3b3c6','#f3b3c6','#f7c8d5','#f7c8d5','#fbdde5','#fbdde5','#fff0f3'])}${lotus(58,360,.62,['#f3b3c6','#f3b3c6','#f7c8d5','#f7c8d5','#fbdde5','#fbdde5','#fff0f3'])}
  <path d="M246 372Q250 330 244 300" stroke="#3f8069" stroke-width="3" fill="none"/><path d="M244 304C230 290 234 262 246 248C258 264 258 290 244 304Z" fill="#f3a9c0"/>`})},
{id:'art-deco',amb:'foil',font:'play',th:{'stage': '#061412', 'stage2': '#163b35', 'bg': '#0f2a26', 'ink': '#f3e6c6', 'mut': '#c9bc95', 'acc': '#d9b25f', 'on': '#0f2a26', 'card': 'rgba(255,255,255,.045)', 'line': 'rgba(217,178,95,.4)'},
 n:'Art Deco',e:'Khung quạt vàng xoè mở như rèm sân khấu.',draw:d=>svg('t6',id=>{let r='';for(let i=0;i<=18;i++){const a=(180+i*10)*Math.PI/180;r+=`M150 126L${(150+Math.cos(a)*104).toFixed(1)} ${(126+Math.sin(a)*104).toFixed(1)}`}
  const fan=`<g fill="none" stroke="#d9b25f"><path d="${r}" class="fx-fan" pathLength="1" stroke-width=".9"/><path d="M46 126A104 104 0 0 1 254 126M78 126A72 72 0 0 1 222 126M110 126A40 40 0 0 1 190 126" stroke-width="1.6"/></g><path d="M132 126A18 18 0 0 1 168 126Z" fill="#d9b25f"/>`;
  return `<rect width="300" height="420" fill="#0f2a26"/><g fill="none" stroke="#d9b25f"><path d="M14 34V386L34 406H266L286 386V34L266 14H34Z" stroke-width="2"/><path d="M20 37V383L37 400H263L280 383V37L263 20H37Z" stroke-width=".7"/></g>${fan}
  ${tx(150,164,'LỄ CƯỚI',12,'viet','#d9b25f',{ls:7,w:200,k:.6})}${tx(150,216,d.a.toUpperCase(),32,'play','#f1dba4',{p:d.b.toUpperCase(),w:246,k:.66,wt:700})}<path d="M60 238H134M166 238H240" stroke="#d9b25f"/>${tx(150,245,'&',20,'play','#d9b25f',{it:1})}${tx(150,280,d.b.toUpperCase(),32,'play','#f1dba4',{p:d.a.toUpperCase(),w:246,k:.66,wt:700})}${tx(150,316,d.dt,16,'play','#d9b25f',{ls:3,w:200})}
  <g fill="none" stroke="#d9b25f"><path d="M150 342l26 22-26 22-26-22zM150 350l16 14-16 14-16-14z"/><path d="M70 364H118M182 364H230"/></g>`})},
{id:'bien-xanh',amb:'bubble',font:'dance',th:{'stage': '#1c7a90', 'stage2': '#8fd3d6', 'bg': '#f8eedb', 'ink': '#245566', 'mut': '#645338', 'acc': '#1f7488', 'on': '#fff', 'card': '#fffaf0', 'line': '#e2d2b1'},
 n:'Biển xanh',e:'Con sóng tràn vào rồi rút đi, để lại tên viết trên cát.',draw:d=>svg('t7',id=>{
  const wave=(y,f,o)=>`<path d="M-152 ${y}Q-114 ${y-16} -76 ${y}T0 ${y}T76 ${y}T152 ${y}T228 ${y}T304 ${y}T380 ${y}T456 ${y}T532 ${y}V-420H-152Z" class="fx-wv" fill="${f}" opacity="${o}"/>`;
  const star=(x,y,r,a,f)=>{let p='';for(let i=0;i<10;i++){const t=(a+i*36)*Math.PI/180,q=i%2?r*.42:r;p+=(i?'L':'M')+(x+Math.cos(t)*q).toFixed(1)+' '+(y+Math.sin(t)*q).toFixed(1)}return `<path d="${p}Z" fill="${f}" stroke="${f}" stroke-width="5" stroke-linejoin="round"/>`};
  const R=rng(4);let sand='';for(let i=0;i<90;i++)sand+=`<circle cx="${(R()*300).toFixed(0)}" cy="${(140+R()*280).toFixed(0)}" r=".9" fill="#c9a877" opacity=".5"/>`;
  return `<rect width="300" height="420" fill="#f5e6cb"/>${sand}${wave(150,'#fff',.9)}${wave(142,'#a5dcdc',1)}${wave(112,'#6cc3c9',1)}${wave(78,'#3aa2b1',1)}${wave(44,'#237f97',1)}
  ${tx(150,194,'HẸN NHAU BÊN BIỂN',10.5,'viet','#8c6e46',{ls:2,w:210,k:.62})}${tx(150,246,d.a,44,'dance','#2b7183',{p:d.b,wt:700,w:264})}${tx(150,276,'&',24,'dance','#d98a6a',{wt:700})}${tx(150,318,d.b,44,'dance','#2b7183',{p:d.a,wt:700,w:264})}${tx(150,354,d.dt,15,'viet','#8c6e46',{ls:3,w:180,k:.58})}
  ${star(48,378,17,12,'#e79a76')}<g transform="translate(246 380) rotate(-14)"><path d="M0 14C-24 10 -22 -16 0 -20C22 -16 24 10 0 14Z" fill="#fbd9cf" stroke="#e0a594"/><path d="M0 14L-13 -12M0 14L-6 -18M0 14V-20M0 14L6 -18M0 14L13 -12" stroke="#e0a594"/></g>`})},
{id:'thu-tay',amb:'dust',font:'dance',th:{'stage': '#7d5c38', 'stage2': '#c9a87c', 'bg': '#f7ecd7', 'ink': '#4f3426', 'mut': '#775a44', 'acc': '#a04f45', 'on': '#fff', 'card': '#fffaf0', 'line': '#e0cba5'},
 n:'Thư tay hoài cổ',e:'Cởi sợi dây gai, mở lá thư, chữ viết tay hiện dần.',draw:d=>svg('t8',id=>{const R=rng(13);let sp='';for(let i=0;i<60;i++)sp+=`<circle cx="${(R()*300).toFixed(0)}" cy="${(R()*420).toFixed(0)}" r="${(R()*1.2).toFixed(1)}" fill="#7a5532" opacity=".22"/>`;const g=['#7d8560','#969d78'];
  return `<rect width="300" height="420" fill="#c9a87c"/>${sp}<rect x="16" y="20" width="268" height="380" fill="#f7ecd7"/><rect x="16" y="20" width="268" height="380" fill="none" stroke="#e0cba5" stroke-width="3"/>
  <g transform="rotate(4 232 72)"><rect x="206" y="44" width="50" height="60" fill="#fffaf0" stroke="#d9c39c" stroke-dasharray="3 2.4" stroke-width="2"/><rect x="211" y="49" width="40" height="50" fill="#a8574c"/><path d="M231 88C212 74 220 60 231 68C242 60 250 74 231 88Z" fill="#f7ecd7"/></g>
  <g fill="none" stroke="#8a6a52" opacity=".55"><circle cx="192" cy="92" r="25"/><circle cx="192" cy="92" r="18"/><path d="M214 84q10 -5 20 0t20 0M214 94q10 -5 20 0t20 0"/></g>
  ${tx(38,78,'Thân gửi,',24,'dance','#6b4a33',{an:'start',wt:600,w:120})}
  ${tx(150,170,d.a,42,'dance','#5b3a29',{p:d.b,wt:700,w:240})}${tx(150,200,'và',22,'dance','#a8574c',{wt:600})}${tx(150,244,d.b,42,'dance','#5b3a29',{p:d.a,wt:700,w:240})}
  ${tx(150,276,'sẽ về chung một nhà',17,'corm','#6b4a33',{it:1,w:200})}${tx(150,308,d.dt,16,'corm','#6b4a33',{wt:600,ls:2,w:180})}
  <g class="fx-rope"><path d="M0 336C70 328 120 344 150 336S240 330 300 338" fill="none" stroke="#9a7446" stroke-width="3.5"/><path d="M0 336C70 328 120 344 150 336S240 330 300 338" fill="none" stroke="#dabb88" stroke-width="1.2" stroke-dasharray="4 3"/>
  ${sprig(150,338,62,64,5,g,R)}${sprig(150,338,116,64,5,g,R)}<g fill="none" stroke="#9a7446" stroke-width="3"><path d="M150 336C122 306 106 338 150 336C194 338 178 306 150 336"/></g><circle cx="150" cy="336" r="5" fill="#9a7446"/></g>`})},
{id:'cuon-phim',amb:'dust',font:'play',th:{'stage': '#0a090b', 'stage2': '#35313b', 'bg': '#1b1a1d', 'ink': '#f2ede4', 'mut': '#bab3b8', 'acc': '#f0a07f', 'on': '#2a1a16', 'card': '#262429', 'line': 'rgba(255,255,255,.15)'},
 n:'Cuộn phim',e:'Cuộn phim chạy qua, từng khung ảnh hiện dần như rửa ảnh.',draw:d=>svg('t9',id=>{let h='';for(let y=8;y<420;y+=20)h+=`<rect x="10" y="${y}" width="12" height="11" rx="2"/><rect x="278" y="${y}" width="12" height="11" rx="2"/>`;
  return `<defs><linearGradient id="${id}a" x2="0" y2="1"><stop stop-color="#f7c59f"/><stop offset=".55" stop-color="#ef8f7c"/><stop offset="1" stop-color="#6d5a83"/></linearGradient></defs><rect width="300" height="420" fill="#1b1a1d"/><g fill="#f2ede4">${h}</g>
  <g class="fx-ph"><rect x="28" y="22" width="244" height="188" rx="4" fill="url(#${id}a)"/><circle cx="150" cy="140" r="44" fill="#ffe7b3" opacity=".9"/><path d="M28 178Q90 158 150 172T272 166V206Q272 210 268 210H32Q28 210 28 206Z" fill="#3a3050"/>
  <g fill="#241d35"><circle cx="138" cy="126" r="9"/><path d="M127 178V150Q127 137 138 137T149 150V178Z"/><circle cx="162" cy="132" r="8.5"/><path d="M153 146Q156 141 162 141T171 148L184 182H144Z"/><path d="M169 128Q180 150 176 172L168 150Z"/></g></g>
  <rect x="28" y="224" width="244" height="174" rx="4" fill="#f6f1e7"/>${tx(38,240,'▶ 14A',8,'viet','#b0463c',{an:'start',w:60})}
  ${tx(150,280,d.a,30,'play','#2b2730',{p:d.b,w:224,k:.52})}${tx(150,306,'×',20,'viet','#b0463c')}${tx(150,338,d.b,30,'play','#2b2730',{p:d.a,w:224,k:.52})}${tx(150,374,d.dt,14,'viet','#6e6670',{ls:3,w:180,k:.58})}`})},
{id:'phong-bi-3d',amb:'petal',font:'vibes',th:{'stage': '#170b19', 'stage2': '#4a1d3a', 'bg': '#fcf6f1', 'ink': '#4a2a35', 'mut': '#7d5b66', 'acc': '#a8475f', 'on': '#fff', 'card': '#fff', 'line': '#eddccf'},
 n:'Phong bì 3D',e:'Phong bì lơ lửng trong không gian, dấu sáp bật ra, thiệp bay tới trước mặt.',draw:d=>svg('t10',id=>{
  const R=rng(11),I=s=>[...s.trim().split(/\s+/).pop()][0]?.toUpperCase()||'',G=`url(#${id}g)`;
  return `<defs><radialGradient id="${id}a" cx="50%" cy="34%" r="78%"><stop offset="0" stop-color="#fffbf6"/><stop offset="1" stop-color="#f3e2d6"/></radialGradient>
  <linearGradient id="${id}g" x2="1" y2="1"><stop offset="0" stop-color="#ecd08f"/><stop offset=".5" stop-color="#b8862e"/><stop offset="1" stop-color="#f1dba4"/></linearGradient></defs>
  <rect width="300" height="420" fill="url(#${id}a)"/><rect x="14" y="14" width="272" height="392" rx="6" fill="none" stroke="${G}" stroke-width="1.6"/><rect x="22" y="22" width="256" height="376" rx="4" fill="none" stroke="${G}" stroke-width=".7"/>
  ${sprig(30,392,-58,70,6,['#c9a24d','#d9a4a0'],R)}${sprig(270,392,-122,70,6,['#c9a24d','#d9a4a0'],R)}
  <circle cx="150" cy="96" r="35" fill="none" stroke="${G}" stroke-width="1.5"/><circle cx="150" cy="96" r="29" fill="none" stroke="${G}" stroke-width=".6"/>
  ${tx(150,106,I(d.a)+'&'+I(d.b),26,'vibes','#a8475f',{w:52})}
  ${tx(150,166,'TRÂN TRỌNG KÍNH MỜI',10.5,'viet','#8d6a6f',{ls:3,w:200,k:.6})}${tx(150,224,d.a,44,'vibes','#8f3550',{p:d.b,w:236,k:.42})}${tx(150,254,'&',22,'vibes','#c9a24d')}${tx(150,296,d.b,44,'vibes','#8f3550',{p:d.a,w:236,k:.42})}
  <path d="M104 322H138M162 322H196" stroke="${G}"/><path d="M150 316l6 6-6 6-6-6z" fill="${G}"/>${tx(150,352,d.dt,15,'play','#7d5b66',{ls:2,w:180})}`})}
];

/* ---------- Dữ liệu thiệp ----------
   Một thiệp = {m mẫu, a chú rể, b cô dâu, d ngày, p [cha mẹ trai, cha mẹ gái], w lời mời, c lời kết, e các lễ, s chuyện tình, gf mừng cưới, nf thông tin cho khách, sc lịch trình trong ngày}. Ba mục cuối có công tắc on, tắt thì không nằm trong thiệp.
   Bản nháp lưu trên máy người tạo. Thiệp gửi đi nằm trọn trong phần # của link nên không lên máy chủ nào. */
const WED=(function(){
  const KEY='wedDraft',LIM={a:22,b:22,p:40,w:140,c:160,k:24,t:40,pl:120,n:60,url:400,album:6,st:40,sx:160,ev:4,story:5,g:60,acc:19,hn:40,dn:80,pn:30,x:240,col:5,sch:8,sct:50,scg:3,evd:3};
  const DEF={a:'Hoàng Nam',b:'Thu Hà',d:'2027-02-14'};
  const EV=()=>[{k:'',t:'Đãi tiệc',h:'',d:'',n:'',pl:'',g:''},{k:'',t:'Lễ thành hôn',h:'',d:'',n:'',pl:'',g:''}];
  /* lễ gợi ý sẵn mà người tạo chưa điền gì thì không đưa vào thiệp */
  const TT=[...EV().map(v=>v.t),'Lễ vu quy','Tiệc mừng'],evOn=(v,d)=>!!(v.h||v.m.length||v.n||v.pl||v.g||v.d&&v.d!==d||v.t&&!TT.includes(v.t));
  const str=(v,n)=>typeof v==='string'?[...v.replace(/[\u0000-\u001f\u007f]+/g,' ').trim()].slice(0,n).join(''):'';
  const date=v=>{if(typeof v!=='string'||!/^\d{4}-\d\d-\d\d$/.test(v))return'';const[y,m,d]=v.split('-').map(Number),x=new Date(y,m-1,d);return y>=1900&&y<=2199&&x.getMonth()===m-1&&x.getDate()===d?v:''};
  const time=v=>typeof v==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(v)?v:'';
  const arr=v=>Array.isArray(v)?v:[];
  /* chỉ nhận link của Google Maps (dán cả đoạn chia sẻ cũng được); link khác trả về rỗng */
  function gmap(v){const m=/https:\/\/[^\s<>"']+/.exec(typeof v==='string'?v:'');if(!m)return'';let u;try{u=new URL(m[0])}catch(e){return''}
    if(u.protocol!=='https:'||u.username||u.password||u.port)return'';
    const h=u.hostname.toLowerCase(),ok=h==='maps.app.goo.gl'&&u.pathname.length>1||h==='goo.gl'&&u.pathname.startsWith('/maps/')||/^(www\.)?google\.(com|com\.vn)$/.test(h)&&/^\/maps(\/|$)/.test(u.pathname)||/^maps\.google\.(com|com\.vn)$/.test(h);
    if(!ok)return'';if(u.href.length>LIM.url){u.hash='';if(u.pathname.length>20)u.search=''}return u.href.length<=LIM.url?u.href:''}
  const route=v=>v.g||(v.n||v.pl?'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent([v.n,v.pl].filter(Boolean).join(', ')):'');
  /* ảnh: {c: phiên bản ảnh bìa hoặc 0, a: [[ô 1–6, phiên bản]…]}; bản thân ảnh nằm trên cơ sở dữ liệu */
  const ver=x=>Number.isInteger(x)&&x>0&&x<1e9?x:0;
  function photos(v){const a=[],seen=new Set();for(const x of arr(v&&v.a)){const k=arr(x)[0],n=ver(arr(x)[1]);if(Number.isInteger(k)&&k>=1&&k<=LIM.album&&n&&!seen.has(k)){seen.add(k);a.push([k,n])}}return{c:ver(v&&v.c),a}}
  /* mừng cưới: 2 tài khoản {w bên nào, b mã ngân hàng, n số tài khoản, h chủ tài khoản}; thông tin: {dc màu trang phục, dn ghi chú trang phục, ph 2 liên hệ {n, t}, x dặn dò} */
  const accNo=v=>str(v,40).replace(/[\s.-]/g,'').slice(0,LIM.acc),tel=v=>{const t=str(v,30).replace(/[^\d+]/g,'');return t.slice(0,15)};
  const accOk=v=>/^\d{6}$/.test(v.b)&&/^[0-9A-Za-z]{4,19}$/.test(v.n),telOk=t=>/^\+?\d{8,14}$/.test(t);
  function gift(v){v=v&&typeof v==='object'?v:{};const l=arr(v.l);return{on:v.on===true,l:[0,1].map(i=>{const x=l[i]||{};return{w:str(x.w===undefined?['Nhà trai','Nhà gái'][i]:x.w,LIM.k),b:/^\d{6}$/.test(x.b)?x.b:'',n:accNo(x.n),h:str(x.h,LIM.hn)}})}}
  function info(v){v=v&&typeof v==='object'?v:{};const p=arr(v.ph);return{on:v.on===true,dc:arr(v.dc).filter((c,i,a)=>typeof c==='string'&&/^#[0-9a-f]{6}$/.test(c)&&a.indexOf(c)===i).slice(0,LIM.col),dn:str(v.dn,LIM.dn),ph:[0,1].map(i=>({n:str(p[i]&&p[i].n,LIM.pn),t:tel(p[i]&&p[i].t)})),x:str(v.x,LIM.x)}}
  /* lịch trình: g = từng ngày {d ngày, rỗng = ngày cưới, n tên buổi, l [{h giờ, i biểu tượng, t việc}]}; mốc chưa có giờ thì không hiện */
  const ICON=['🚗','🌸','🙏','💍','🥂','🎂','📸','🍽️','🎤','💐','💃','👋'];
  function plan(v){v=v&&typeof v==='object'?v:{};return{on:v.on===true,g:arr(v.g).slice(0,LIM.scg).map(g=>({d:date(g&&g.d),n:str(g&&g.n,LIM.sct),l:arr(g&&g.l).slice(0,LIM.sch).map(x=>({h:time(x&&x.h),i:x&&Number.isInteger(x.i)&&x.i>=0&&x.i<ICON.length?x.i:0,t:str(x&&x.t,LIM.sct)}))}))}}
  const planOn=o=>{const r=o.sc.on?o.sc.g.map(g=>({d:g.d||o.d,n:g.n,l:g.l.filter(x=>x.h&&x.t).sort((a,b)=>a.h<b.h?-1:a.h>b.h?1:0)})).filter(g=>g.l.length).sort((a,b)=>a.d<b.d?-1:a.d>b.d?1:0):[];return r.length?r:null};
  /* các ngày của một lễ (lễ nhiều ngày có thêm v.m) và các ngày mời khách (chưa có lễ nào thì là ngày cưới) */
  const dates=(v,d)=>[{d:v.d||d,h:v.h},...v.m].filter(x=>x.d).sort((a,b)=>a.d<b.d?-1:a.d>b.d?1:0);
  const days=o=>{const l=o.e.filter(v=>evOn(v,o.d)).flatMap(v=>dates(v,o.d).map(x=>x.d));return[...new Set(l.length?l:[o.d])].filter(Boolean).sort()};
  /* phần thật sự hiện trên thiệp; null = không hiện mục đó */
  const giftOn=o=>{const l=o.gf.on?o.gf.l.filter(accOk):[];return l.length?l:null};
  const infoOn=o=>{const v=o.nf;if(!v.on)return null;const ph=v.ph.filter(x=>telOk(x.t));return v.dc.length||v.dn||ph.length||v.x?{...v,ph}:null};
  const tpl=id=>T.some(t=>t.id===id)?id:T[0].id;
  function norm(o){o=o&&typeof o==='object'?o:{};const p=arr(o.p);
    return{m:tpl(o.m),a:str(o.a,LIM.a),b:str(o.b,LIM.b),d:date(o.d),p:[0,1,2,3].map(i=>str(p[i],LIM.p)),w:str(o.w,LIM.w),c:str(o.c,LIM.c),
      e:(Array.isArray(o.e)?o.e:EV()).slice(0,LIM.ev).map(v=>({k:str(v&&v.k,LIM.k),t:str(v&&v.t,LIM.t),h:time(v&&v.h),d:date(v&&v.d),n:str(v&&v.n,LIM.n),pl:str(v&&v.pl,LIM.pl),g:gmap(v&&v.g),m:arr(v&&v.m).map(x=>({d:date(x&&x.d),h:time(x&&x.h)})).filter(x=>x.d).slice(0,LIM.evd-1)})),
      s:arr(o.s).slice(0,LIM.story).map(v=>({t:str(v&&v.t,LIM.st),x:str(v&&v.x,LIM.sx)})),ph:photos(o.ph),gf:gift(o.gf),nf:info(o.nf),sc:plan(o.sc)}}
  const load=()=>{let o={};try{o=JSON.parse(localStorage.getItem(KEY))||{}}catch(e){}return norm(o)};
  const save=o=>{try{localStorage.setItem(KEY,JSON.stringify(o))}catch(e){}};
  /* tên và ngày dự phòng khi chưa điền (để bìa luôn có chữ) */
  const fill=o=>({...o,a:o.a||DEF.a,b:o.b||DEF.b,d:o.d||DEF.d});
  /* thiệp mẫu: chỗ nào chưa điền thì thay bằng nội dung mẫu */
  function sample(o,one){const r=fill(o);r.gf={on:true,l:[{w:'Nhà trai',b:'970436',n:'0000000000',h:'NGUYEN HOANG NAM'},{w:'Nhà gái',b:'970407',n:'0000000000',h:'LE THU HA'}]};
    r.nf={on:true,dc:['#f3d9c6','#d9a5a0','#8a9a7b','#c9b79c'],dn:'Tông màu ấm, tránh màu trắng',ph:[{n:'Chú rể',t:'0900000000'},{n:'Cô dâu',t:'0900000000'}],x:'Có chỗ gửi xe miễn phí ở tầng hầm.'};
    const[yy,mm,dd]=r.d.split('-').map(Number),pv=new Date(Date.UTC(yy,mm-1,dd-1)).toISOString().slice(0,10);      // thiệp mẫu: đãi tiệc tối hôm trước, hôm sau thành hôn
    r.sc={on:true,g:[{d:pv,n:'Đãi tiệc',l:[{h:'17:00',i:9,t:'Đón khách, chụp ảnh lưu niệm'},{h:'18:00',i:7,t:'Khai tiệc'},{h:'19:30',i:8,t:'Văn nghệ cùng cô dâu / chú rể'}]},{d:'',n:'Lễ thành hôn',l:[{h:'09:00',i:9,t:'Đón khách'},{h:'10:00',i:7,t:'Khai tiệc'},{h:'11:00',i:0,t:'Đón dâu rể'}]}]};
    if(one){r.sc.g=[{d:'',n:'',l:[{h:'08:30',i:9,t:'Đón khách'},{h:'09:00',i:3,t:'Làm lễ, trao nhẫn'},{h:'10:30',i:7,t:'Khai tiệc'}]}]}
    const P=['Ông Nguyễn Văn A','Bà Trần Thị B','Ông Lê Văn C','Bà Phạm Thị D'];
    r.p=o.p.some(Boolean)?o.p:P;r.e=o.e.map((v,i)=>v.n||v.pl?v:({...v,h:v.h||(one?['10:30','09:00']:['17:30','09:00'])[i]||'',d:i||one?v.d:pv,n:['Nhà hàng tiệc cưới','Tư gia nhà trai'][i]||'',pl:'Địa chỉ mẫu'}));
    if(!o.s.length)r.s=[{t:'Lần đầu gặp nhau',x:'Một buổi chiều rất đỗi bình thường, rồi thành đặc biệt.'},{t:'Bắt đầu hẹn hò',x:'Cùng nhau đi qua những con phố quen, kể nhau nghe chuyện cũ.'},{t:'Lời cầu hôn',x:'Một câu hỏi run run và một cái gật đầu thật nhanh.'}];return r}
  const cover=o=>{const r=fill(o),v=r.d.split('-');return{a:r.a,b:r.b,dt:`${v[2]} · ${v[1]} · ${v[0]}`}};
  /* ---- link: JSON gọn -> UTF-8 -> base64url; tên khách nối sau dấu chấm ---- */
  const b64=t=>{let x='';new TextEncoder().encode(t).forEach(c=>x+=String.fromCharCode(c));return btoa(x).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')};
  const un=t=>new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(atob(t.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0)));
  function enc(o,guest){const n=norm(o),g=str(guest||'',LIM.g);
    const data=[1,n.m,n.a,n.b,n.d,n.p,n.w,n.c,n.e.filter(v=>evOn(v,n.d)).map(v=>{const x=[v.k,v.t,v.h,v.d===n.d?'':v.d,v.pl];if(v.n||v.g||v.m.length)x.push(v.n,v.g);if(v.m.length)x.push(v.m.map(y=>[y.d,y.h]));return x}),n.s.filter(v=>v.t||v.x).map(v=>[v.t,v.x])];
    const gl=giftOn(n),nf=infoOn(n),sc=planOn(n);data.push(n.ph.c||n.ph.a.length?[n.ph.c,n.ph.a]:0,gl?gl.map(v=>[v.w,v.b,v.n,v.h]):0,nf?[nf.dc.map(c=>c.slice(1)),nf.dn,nf.ph.map(x=>[x.n,x.t]),nf.x]:0,sc?sc.map(g=>[g.d===n.d?'':g.d,g.n,g.l.map(x=>[x.h,x.i,x.t])]):0);while(data[data.length-1]===0)data.pop();
    return b64(JSON.stringify(data))+(g?'.'+b64(g):'')}
  function dec(h){try{const[x,g]=h.replace(/^#/,'').split('.'),j=JSON.parse(un(x));if(!Array.isArray(j)||j[0]!==1)return null;
      const o=norm({m:j[1],a:j[2],b:j[3],d:j[4],p:j[5],w:j[6],c:j[7],e:arr(j[8]).map(v=>arr(v)).map(v=>({k:v[0],t:v[1],h:v[2],d:v[3],pl:v[4],n:v[5],g:v[6],m:arr(v[7]).map(y=>arr(y)).map(y=>({d:y[0],h:y[1]}))})),s:arr(j[9]).map(v=>arr(v)).map(v=>({t:v[0],x:v[1]})),ph:{c:arr(j[10])[0],a:arr(j[10])[1]},
        gf:{on:arr(j[11]).length>0,l:arr(j[11]).map(v=>arr(v)).map(v=>({w:v[0],b:v[1],n:v[2],h:v[3]}))},nf:{on:arr(j[12]).length>0,dc:arr(arr(j[12])[0]).map(c=>'#'+c),dn:arr(j[12])[1],ph:arr(arr(j[12])[2]).map(v=>arr(v)).map(v=>({n:v[0],t:v[1]})),x:arr(j[12])[3]},sc:{on:arr(j[13]).length>0,g:arr(j[13]).map(v=>arr(v)).map(v=>({d:v[0],n:v[1],l:arr(v[2]).map(y=>arr(y)).map(y=>({h:y[0],i:y[1],t:y[2]}))}))}});
      if(!o.a||!o.b||!o.d)return null;let guest='';try{guest=g?str(un(g),LIM.g):''}catch(e){}return{card:o,guest}}catch(e){return null}}
  /* link chứa sẵn nội dung thì không mang theo ảnh */
  const link=(o,g)=>new URL('mau.html',location.href.split(/[?#]/)[0]).href+'#'+enc({...o,ph:null},g);
  const unName=x=>{try{return str(un(x),LIM.g)}catch(e){return''}};
  return{LIM,DEF,norm,evOn,giftOn,infoOn,planOn,ICON,dates,days,accOk,accNo,telOk,tel,load,save,fill,sample,cover,enc,dec,link,str,gmap,route,unName,b64:x=>b64(str(x,LIM.g))};
})();

/* Giữ tạm thiệp đang làm (cả ảnh) trong IndexedDB của máy: 'd' = lúc ra ngoài chọn mẫu khác, dùng một lần, quá 2 giờ thì bỏ; 'n' = bản nháp tự lưu, quá 7 ngày thì bỏ */
const SWAP=(function(){
  const db=()=>new Promise((ok,no)=>{const r=indexedDB.open('wedSwap',1);r.onupgradeneeded=()=>r.result.createObjectStore('x');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
  const run=async(mode,f)=>{const d=await db();try{return await new Promise((ok,no)=>{const t=d.transaction('x',mode),q=f(t.objectStore('x'));t.oncomplete=()=>ok(q.result);t.onerror=t.onabort=()=>no(t.error)})}finally{d.close()}};
  const drop=(k='d')=>run('readwrite',x=>x.delete(k)).catch(()=>{});
  return{put:(v,k='d')=>run('readwrite',x=>x.put({...v,t:Date.now()},k)),drop,
    async get(k='d'){try{const v=await run('readonly',x=>x.get(k));if(!v)return null;if(Date.now()-v.t>(k==='n'?6048e5:72e5)){drop(k);return null}return v}catch(e){return null}},
    on:new URLSearchParams(location.search).get('doi')==='1'}})();

/* Mẫu thiệp cưới dùng chung cho trang chọn mẫu (index.html) và trang chi tiết (mau.html).
   Thêm mẫu mới: thêm 1 mục vào T (id, màu th, hiệu ứng nền amb, font, hàm draw vẽ bìa), cảnh giấy trong canh/the-gioi.js và hiệu ứng mở trong mau.html. */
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

/* Bìa cắt giấy: hình nền canh/<mẫu>/bia.webp, chữ nằm trong vầng sáng ở giữa. c = màu [lời mời, tên, dấu nối, ngày];
   o: va chữ nối, wt/k/s độ đậm, hệ số bề ngang và cỡ của tên, hoa in hoa, ls giãn chữ lời mời, y dời xuống khi có hình trên đầu (top), nhan màu nhãn giấy lót dưới ngày cưới khi đồi núi lấn tới dòng ngày */
function bia(id,d,l,f,c,o={}){const y=o.y||0,u=v=>o.hoa?v.toUpperCase():v,a=u(d.a),b=u(d.b),n={wt:o.wt,w:206,k:o.k||.42},s=o.s||40;
  return svg(id,()=>`<image href="canh/${id}/bia.webp" width="300" height="420"/>${o.top||''}${tx(150,108+y,l,9.5,'viet',c[0],{ls:o.ls||2.4,w:150,k:.62})}${tx(150,154+y,a,s,f,c[1],{...n,p:b})}${tx(150,180+y,o.va||'&',19,f==='play'?'corm':f,c[2])}${tx(150,214+y,b,s,f,c[1],{...n,p:a})}
  <path class="nhan" d="M104 ${230+y}H140M160 ${230+y}H196" stroke="${c[2]}" stroke-width=".9" stroke-opacity=".7"/><path class="nhan" d="M150 ${234.5+y}C143.5 ${230+y} 146.5 ${225.5+y} 150 ${228.4+y} 153.5 ${225.5+y} 156.5 ${230+y} 150 ${234.5+y}Z" fill="${c[1]}"/>${o.nhan?`<g class="nhan"><rect x="97" y="${240+y}" width="106" height="18" rx="9" fill="#40202a" opacity=".22" transform="translate(0 1.6)"/><rect x="97" y="${240+y}" width="106" height="18" rx="9" fill="${o.nhan}"/></g>`:''}${tx(150,(o.nhan?253.4:252)+y,d.dt,o.nhan?12:13,'play',c[3],{ls:1.4,w:o.nhan?92:130})}`)}
/* mẫu Đêm sao: chòm sao hình trái tim trên bìa */
const SAO=(()=>{const H=[[150,132],[122,104],[92,96],[72,62],[104,40],[134,52],[150,72],[168,50],[198,42],[228,66],[206,98],[178,108]].map(([x,y])=>[(150+(x-150)*.44).toFixed(1),(56+(y-40)*.44).toFixed(1)]);
  return `<path d="M${H.map(h=>h.join(' ')).join('L')}Z" class="fx-con" pathLength="1" fill="rgba(226,176,80,.22)" stroke="#b98a3e" stroke-width=".9"/>${H.map(([x,y],i)=>`<circle cx="${x}" cy="${y}" r="${i%3?1.6:2.4}" fill="#b07a2c"/>`).join('')}`})();

/* Mỗi mẫu: g = cảnh giấy ở đáy màn hình (L dài, E chỗ đứng cuối đường, bum = 1 có cầu ở đầu đường, d màu lớp sát đáy); cp = màu cánh hoa rơi */
const T=[
{id:'do-vang',amb:'foil',font:'charm',g:{d:'#7d8038'},th:{'stage': '#b3202b', 'stage2': '#8a111b', 'bg': '#8a111b', 'ink': '#fdebc6', 'mut': '#efcfa5', 'acc': '#f3c964', 'on': '#7c0d17', 'card': 'rgba(60,0,6,.28)', 'line': 'rgba(243,201,100,.42)'},
 n:'Đỏ vàng truyền thống',e:'Hai cánh cổng đỏ mở ra, đôi uyên ương rước dâu giữa phố đỏ rực.',draw:d=>bia('do-vang',d,'TRÂN TRỌNG KÍNH MỜI','charm',['#8a4a2a','#a5121e','#c98a2e','#80404a'],{nhan:'#fdebc6',wt:700,k:.46,y:8,top:`<g class="fx-sun" style="transform-origin:150px 78px"><circle cx="150" cy="78" r="20" fill="#b3161f" stroke="#e2ab3c" stroke-width="2"/>${tx(150,85,'Hỷ',20,'charm','#f9dc8e',{wt:700})}</g>`})},
{id:'toi-gian',amb:'none',font:'corm',g:{d:'#cdceb8'},th:{'stage': '#ecdfca', 'stage2': '#fbf6ed', 'bg': '#f8f3ea', 'ink': '#3d352a', 'mut': '#75644b', 'acc': '#9c3b44', 'on': '#fff', 'card': '#fffdf8', 'line': '#dccfb8'},
 n:'Trắng kem tối giản',e:'Dấu sáp nứt ra, thiệp trượt lên khỏi phong thư giữa vườn cổng vòm trắng.',draw:d=>bia('toi-gian',d,'LỄ THÀNH HÔN','corm',['#8d7a5f','#3d352a','#a08c6d','#75644b'],{va:'và',k:.46,s:42})},
{id:'hoa-mau-nuoc',amb:'petal',font:'vibes',g:{d:'#86aa84'},th:{'stage': '#f9d9d9', 'stage2': '#fff4f1', 'bg': '#fffaf7', 'ink': '#5d3d46', 'mut': '#86666d', 'acc': '#b04a64', 'on': '#fff', 'card': '#fff', 'line': '#f3d5da'},
 n:'Hoa màu nước',e:'Những đoá hoa giấy nở bung, dẫn lối qua khu vườn màu phấn.',draw:d=>bia('hoa-mau-nuoc',d,'CÙNG CHUNG VUI','vibes',['#8a6370','#b04a64','#d9798c','#86666d'])},
{id:'dem-sao',amb:'star',font:'brush',g:{d:'#1d2250'},th:{'stage': '#4d3f7a', 'stage2': '#141a4a', 'bg': '#141a40', 'ink': '#f2eeff', 'mut': '#c1bbe6', 'acc': '#ffe2a0', 'on': '#1b1f4a', 'card': 'rgba(255,255,255,.06)', 'line': 'rgba(255,226,160,.28)'},
 n:'Đêm sao',e:'Các ngôi sao nối thành trái tim, hai bạn đi dưới trời đêm đầy đom đóm.',draw:d=>bia('dem-sao',d,'DƯỚI TRỜI SAO','brush',['#6a5a8a','#2f2b6b','#b98a3e','#5a4f80'],{nhan:'#fff3d2',y:8,top:SAO})},
{id:'sen-viet',amb:'petal',font:'charm',g:{d:'#a9d3c4',bum:1},cp:['#f7c8d5','#f3b3c6'],th:{'stage': '#bcdcc8', 'stage2': '#f5f6e4', 'bg': '#eef4e8', 'ink': '#23493c', 'mut': '#4f7363', 'acc': '#b84e6d', 'on': '#fff', 'card': '#fffdf6', 'line': '#c5dccd'},
 n:'Sen Việt',e:'Búp sen nở bung, hai bạn qua cầu dạo quanh đầm sen.',draw:d=>bia('sen-viet',d,'TRĂM NĂM HẠNH PHÚC','charm',['#4e7a68','#2f6653','#d77f97','#4e7a68'],{wt:700,k:.46,y:10,top:lotus(150,96,.52,['#ec9db6','#ec9db6','#f3b3c6','#f3b3c6','#f7c8d5','#f7c8d5','#fde4ec'])})},
{id:'art-deco',amb:'foil',font:'play',g:{d:'#0f2e29'},th:{'stage': '#1d5449', 'stage2': '#0c2420', 'bg': '#0f2a26', 'ink': '#f3e6c6', 'mut': '#c9bc95', 'acc': '#d9b25f', 'on': '#0f2a26', 'card': 'rgba(255,255,255,.045)', 'line': 'rgba(217,178,95,.4)'},
 n:'Art Deco',e:'Rèm nhung kéo sang hai bên, thành phố lên đèn vàng rực.',draw:d=>bia('art-deco',d,'LỄ CƯỚI','play',['#d9b25f','#f1dba4','#d9b25f','#e0cd9c'],{nhan:'#0c2420',hoa:1,wt:700,k:.66,s:30,ls:6})},
{id:'bien-xanh',amb:'bubble',font:'dance',g:{d:'#f9ecd2'},th:{'stage': '#9bdade', 'stage2': '#dff5f4', 'bg': '#f8eedb', 'ink': '#245566', 'mut': '#645338', 'acc': '#1f7488', 'on': '#fff', 'card': '#fffaf0', 'line': '#e2d2b1'},
 n:'Biển xanh',e:'Con sóng rút đi để lại tên hai bạn, rồi cùng dạo dọc bờ cát.',draw:d=>bia('bien-xanh',d,'HẸN NHAU BÊN BIỂN','dance',['#7a6238','#1f7488','#e07a5c','#5f6a5c'],{wt:700,y:9})},
{id:'thu-tay',amb:'dust',font:'dance',g:{d:'#857d4a'},th:{'stage': '#e2c79a', 'stage2': '#f9eed8', 'bg': '#f7ecd7', 'ink': '#4f3426', 'mut': '#775a44', 'acc': '#a04f45', 'on': '#fff', 'card': '#fffaf0', 'line': '#e0cba5'},
 n:'Thư tay hoài cổ',e:'Cởi sợi dây gai, mở lá thư, theo chuyến tàu mùa thu về chung nhà.',draw:d=>bia('thu-tay',d,'THÂN GỬI BẠN','dance',['#8a6a4a','#7a3a2e','#c9804a','#775a44'],{wt:700,va:'và'})},
{id:'cuon-phim',amb:'dust',font:'play',g:{d:'#1d151f'},th:{'stage': '#8a5260', 'stage2': '#3c2a3c', 'bg': '#1b1a1d', 'ink': '#f2ede4', 'mut': '#bab3b8', 'acc': '#f0a07f', 'on': '#2a1a16', 'card': '#262429', 'line': 'rgba(255,255,255,.15)'},
 n:'Cuộn phim',e:'Cuộn phim chạy qua, hai bạn bước vào phố điện ảnh lúc hoàng hôn.',draw:d=>bia('cuon-phim',d,'CÙNG XEM MỘT CHUYỆN TÌNH','play',['#7a3f48','#4a2030','#c0483c','#6a3a48'],{nhan:'#ffe2bd',k:.52,s:34,ls:1.2})},
{id:'hong-nhung',amb:'petal',font:'vibes',g:{d:'#60735e'},cp:['#e59aa6','#b8405a','#f7d3d4'],th:{'stage': '#d99aa4', 'stage2': '#f7ddd6', 'bg': '#fcf6f1', 'ink': '#4a2a35', 'mut': '#7d5b66', 'acc': '#a8475f', 'on': '#fff', 'card': '#fff', 'line': '#eddccf'},
 n:'Hồng nhung',e:'Dấu sáp bật ra, thiệp bay tới trước mặt, mở ra khu vườn hồng bên lâu đài.',draw:d=>bia('hong-nhung',d,'TRÂN TRỌNG KÍNH MỜI','vibes',['#8d6a6f','#8f3550','#c9a24d','#7d5b66'],{nhan:'#fff8f1'})},
{id:'pho-co',amb:'petal',font:'vibes',g:{L:3600,E:3300,d:'#6f8568',bum:1},cp:['#a83443','#d98a86','#f2cdbf'],th:{'stage': '#eed9c3', 'stage2': '#fdf6ec', 'bg': '#faf0e3', 'ink': '#54262a', 'mut': '#7d5650', 'acc': '#8a2331', 'on': '#fff6e8', 'card': '#fffaf2', 'line': '#e8d0b9'},
 n:'Phố cổ giấy',e:'Vuốt tới đâu, cô dâu chú rể dắt nhau qua phố đèn lồng tới đó.',draw:d=>bia('pho-co',d,'TRÂN TRỌNG KÍNH MỜI','vibes',['#8c6054','#8a2331','#c08a5a','#7d5650'])},
{id:'dong-que',amb:'petal',font:'charm',g:{d:'#6d9746'},cp:['#f5cf5e','#fbe7a0','#e8a83c'],th:{'stage': '#f5dc8c', 'stage2': '#fff7d8', 'bg': '#fdf8e4', 'ink': '#46401f', 'mut': '#6f6639', 'acc': '#4f7a2c', 'on': '#fff', 'card': '#fffdf2', 'line': '#e6d9a6'},
 n:'Đồng quê',e:'Mặt trời lên sau luỹ tre, hai bạn đi giữa đồng lúa chín và cánh diều.',draw:d=>bia('dong-que',d,'TRÂN TRỌNG KÍNH MỜI','charm',['#7a6a34','#4f7a2c','#e0704a','#6f6639'],{wt:700,y:9,k:.46})},
{id:'da-lat',amb:'petal',font:'vibes',g:{d:'#587f74'},cp:['#c7b3e4','#eeb6cf','#a9b6ea'],th:{'stage': '#c6d4e4', 'stage2': '#f0f3f9', 'bg': '#f4f6fa', 'ink': '#2e3a55', 'mut': '#5d6a86', 'acc': '#3f6d62', 'on': '#fff', 'card': '#fff', 'line': '#d3dce9'},
 n:'Đà Lạt sương sớm',e:'Màn sương tan, hiện ra đồi thông, nhà thờ hồng và cẩm tú cầu.',draw:d=>bia('da-lat',d,'HẸN NHAU MÙA SƯƠNG','vibes',['#66738f','#345d74','#d97b86','#5d6a86'],{nhan:'#ffffff'})},
{id:'ha-noi',amb:'petal',font:'charm',g:{d:'#7d8544',bum:1},cp:['#f3c45c','#dca03e','#fbe49a'],th:{'stage': '#f3d492', 'stage2': '#fff5dc', 'bg': '#fdf5e2', 'ink': '#4c2c1c', 'mut': '#7a5a42', 'acc': '#a8372a', 'on': '#fff8e8', 'card': '#fffcf3', 'line': '#ecd6a8'},
 n:'Hà Nội mùa thu',e:'Lật mở tấm thiệp, qua cầu son, dạo phố cũ lá vàng rơi.',draw:d=>bia('ha-noi',d,'TRÂN TRỌNG KÍNH MỜI','charm',['#8a6040','#a8372a','#dca03e','#7a5a42'],{wt:700,k:.46})},
{id:'sai-gon',amb:'petal',font:'dance',g:{d:'#5f9670'},cp:['#e0527a','#f7a59a','#ea6a55'],th:{'stage': '#fbc9b4', 'stage2': '#fff3e6', 'bg': '#fff6ee', 'ink': '#4a2a2a', 'mut': '#7d5a56', 'acc': '#1f7472', 'on': '#fff', 'card': '#fffdf9', 'line': '#f3d8c8'},
 n:'Sài Gòn nắng hồng',e:'Mở cánh cửa sổ gỗ, xuống phố cùng xích lô, xe hoa và giàn hoa giấy.',draw:d=>bia('sai-gon',d,'CÙNG CHUNG VUI','dance',['#8a5a50','#d14d3c','#2f8583','#7d5a56'],{nhan:'#fffaf1',wt:700})},
{id:'sach-noi',amb:'petal',font:'play',sach:1,cp:['#f2a08c','#f0c25e','#a9cdb2'],th:{'stage': '#a9c9c6', 'stage2': '#eaf3ee', 'bg': '#faf4e6', 'ink': '#24404a', 'mut': '#55696f', 'acc': '#b8452f', 'on': '#fff', 'card': '#fffdf6', 'line': '#e6d9be'},
 n:'Sách nổi',e:'Mở cuốn sách, cảnh giấy dựng đứng dậy; cuộn tới đâu, chuyện hai bạn bật lên tới đó.',draw:d=>bia('sach-noi',d,'CHUYỆN CHÚNG MÌNH','play',['#5d7074','#24505f','#c9552f','#55696f'],{k:.52,s:33,ls:2,y:-14})}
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

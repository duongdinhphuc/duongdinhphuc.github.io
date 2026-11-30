/* Mã QR chuyển khoản (chuẩn VietQR) vẽ ngay trên máy người xem, không gửi số tài khoản cho dịch vụ nào */
const BANKS=[['970436','Vietcombank'],['970415','VietinBank'],['970418','BIDV'],['970405','Agribank'],['970407','Techcombank'],['970422','MB Bank'],['970416','ACB'],['970432','VPBank'],['970423','TPBank'],['970403','Sacombank'],['970437','HDBank'],['970441','VIB'],['970443','SHB'],['970426','MSB'],['970448','OCB'],['970431','Eximbank'],['970440','SeABank'],['970449','LPBank'],['970428','Nam A Bank'],['970412','PVcomBank'],['970409','Bac A Bank'],['970425','ABBANK'],['970427','VietABank'],['970419','NCB'],['970452','KienLongBank'],['970454','BVBank'],['970429','SCB'],['970400','SaigonBank'],['970438','BaoViet Bank'],['970430','PGBank'],['970433','VietBank'],['970414','MBV'],['970446','Co-opBank'],['546034','CAKE'],['546035','Ubank'],['963388','Timo'],['970424','Shinhan Bank'],['970457','Woori Bank'],['422589','CIMB'],['970434','Indovina Bank']];
const bankName=b=>(BANKS.find(x=>x[0]===b)||[])[1]||'';
const VQR=(function(){
  const F=(id,v)=>id+String(v.length).padStart(2,'0')+v;
  const crc=s=>{let c=0xffff;for(const ch of s){c^=ch.charCodeAt(0)<<8;for(let i=0;i<8;i++)c=c&0x8000?c<<1^0x1021:c<<1;c&=0xffff}return c.toString(16).toUpperCase().padStart(4,'0')};
  /* tài khoản ngân hàng, không kèm số tiền; nội dung chuyển khoản không dấu */
  function pay(bin,acc,msg){const s=F('00','01')+F('01','11')+F('38',F('00','A000000727')+F('01',F('00',bin)+F('01',acc))+F('02','QRIBFTTA'))+F('53','704')+F('58','VN')+(msg?F('62',F('08',msg)):'')+'6304';return s+crc(s)}
  /* ---- bộ mã hoá QR: kiểu byte, mức sửa lỗi M, phiên bản 1–10 ---- */
  const V=[0,[10,1,16,0,0],[16,1,28,0,0],[26,1,44,0,0],[18,2,32,0,0],[24,2,43,0,0],[16,4,27,0,0],[18,4,31,0,0],[22,2,38,2,39],[22,3,36,2,37],[26,4,43,1,44]],AL=[0,[],[6,18],[6,22],[6,26],[6,30],[6,34],[6,22,38],[6,24,42],[6,26,46],[6,28,50]];
  const EX=[],LG=[];for(let i=0,x=1;i<255;i++){EX[i]=x;LG[x]=i;x<<=1;if(x&256)x^=0x11d}const mul=(a,b)=>a&&b?EX[(LG[a]+LG[b])%255]:0;
  function ecc(d,n){let g=[1];for(let i=0;i<n;i++){const t=Array(g.length+1).fill(0);g.forEach((c,j)=>{t[j]^=c;t[j+1]^=mul(c,EX[i])});g=t}const r=[...d,...Array(n).fill(0)];for(let i=0;i<d.length;i++){const k=r[i];if(k)g.forEach((c,j)=>r[i+j]^=mul(c,k))}return r.slice(d.length)}
  const bch=(v,p,n)=>{let r=v<<n;const L=32-Math.clz32(p);while(32-Math.clz32(r)>=L)r^=p<<(32-Math.clz32(r)-L);return v<<n|r};
  const MK=[(r,c)=>(r+c)%2,(r,c)=>r%2,(r,c)=>c%3,(r,c)=>(r+c)%3,(r,c)=>((r>>1)+(c/3|0))%2,(r,c)=>r*c%2+r*c%3,(r,c)=>(r*c%2+r*c%3)%2,(r,c)=>((r+c)%2+r*c%3)%2];
  function matrix(text){const by=[...new TextEncoder().encode(text)];let v=1,cap=0;for(;v<=10;v++){const[,a,b,c,d]=V[v];cap=a*b+c*d;if(by.length+(v<10?2:3)<=cap)break}if(v>10)throw new Error('qr');
    let bits='0100'+by.length.toString(2).padStart(v<10?8:16,'0')+by.map(x=>x.toString(2).padStart(8,'0')).join('');bits+='0'.repeat(Math.min(4,cap*8-bits.length));bits+='0'.repeat((8-bits.length%8)%8);
    const data=bits.match(/.{8}/g).map(x=>parseInt(x,2));for(let i=0;data.length<cap;i++)data.push(i%2?17:236);
    const[en,a,b,c,d]=V[v],B=[];let p=0;for(let i=0;i<a+c;i++){const n=i<a?b:d;B.push(data.slice(p,p+=n))}const E=B.map(x=>ecc(x,en)),out=[];
    for(let i=0;i<Math.max(b,d);i++)B.forEach(x=>{if(i<x.length)out.push(x[i])});for(let i=0;i<en;i++)E.forEach(x=>out.push(x[i]));
    const S=17+4*v,m=Array.from({length:S},()=>Array(S).fill(null)),put=(r,c,x)=>{if(r>=0&&c>=0&&r<S&&c<S)m[r][c]=x?1:0};
    const fp=(R,C)=>{for(let r=-1;r<8;r++)for(let c=-1;c<8;c++){const k=Math.max(Math.abs(r-3),Math.abs(c-3));put(R+r,C+c,k!==2&&k!==4)}};fp(0,0);fp(0,S-7);fp(S-7,0);
    const al=AL[v];for(const R of al)for(const C of al){if(m[R][C]!==null)continue;for(let r=-2;r<=2;r++)for(let c=-2;c<=2;c++)put(R+r,C+c,Math.max(Math.abs(r),Math.abs(c))!==1)}
    for(let i=8;i<S-8;i++){if(m[6][i]===null)m[6][i]=i%2?0:1;if(m[i][6]===null)m[i][6]=i%2?0:1}
    const FP=[];for(let i=0;i<15;i++){const y=i<6?i:i<8?i+1:S-15+i,x=i<8?S-1-i:i<9?7:14-i;FP.push([y,8,i],[8,x,i])}FP.forEach(([r,c])=>m[r][c]=0);m[S-8][8]=1;
    if(v>6){const t=bch(v,0x1f25,12);for(let i=0;i<18;i++){const x=t>>i&1,q=i/3|0,w=S-11+i%3;m[q][w]=x;m[w][q]=x}}
    const free=m.map(r=>r.map(x=>x===null));let k=0;const stream=out.map(x=>x.toString(2).padStart(8,'0')).join('');
    for(let c=S-1,up=true;c>0;c-=2,up=!up){if(c===6)c--;for(let i=0;i<S;i++){const r=up?S-1-i:i;for(const q of [c,c-1])if(free[r][q])m[r][q]=+(stream[k++]||0)}}
    let best=null,bs=1e9;for(let M=0;M<8;M++){const z=m.map((row,r)=>row.map((x,q)=>free[r][q]&&MK[M](r,q)===0?x^1:x)),t=bch(M,0x537,10)^0x5412;FP.forEach(([r,q,i])=>z[r][q]=t>>i&1);
      let s=0;for(const L of [z,z[0].map((_,i)=>z.map(r=>r[i]))])for(const row of L){const u=row.join('');for(const g of u.match(/0{5,}|1{5,}/g)||[])s+=g.length-2;for(const w of ['10111010000','00001011101'])for(let i=u.indexOf(w);i>=0;i=u.indexOf(w,i+1))s+=40}
      for(let r=0;r<S-1;r++)for(let q=0;q<S-1;q++){const x=z[r][q];if(x===z[r][q+1]&&x===z[r+1][q]&&x===z[r+1][q+1])s+=3}
      s+=10*Math.floor(Math.abs(z.flat().reduce((x,y)=>x+y,0)*100/S/S-50)/5);if(s<bs){bs=s;best=z}}
    return best}
  function png(text,px=8){const m=matrix(text),q=4,S=(m.length+q*2)*px,c=document.createElement('canvas');c.width=c.height=S;const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,S,S);g.fillStyle='#111';m.forEach((r,y)=>r.forEach((x,i)=>{if(x)g.fillRect((i+q)*px,(y+q)*px,px,px)}));return c.toDataURL('image/png')}
  return{pay,matrix,png}})();

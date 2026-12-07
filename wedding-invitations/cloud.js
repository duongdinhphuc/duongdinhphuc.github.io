/* Lưu thiệp cưới trên Firestore (REST). Khách chỉ đọc, không cần đăng nhập; tạo/sửa/xoá dùng đăng nhập ẩn danh.
   Quyền sửa dựa vào mã bí mật trong link quản lý: Firestore chỉ giữ dấu vân tay SHA-256 của mã này. Luật: ../lunar-new-year/FIREBASE.md */
const CLOUD=(function(){
  const PID='birthday-b79b6',KEY='AIzaSyA0jD_7VODdDH0OCumKsjASYpt31Tmr1mo';
  const DOCS=`https://firestore.googleapis.com/v1/projects/${PID}/databases/(default)/documents`,NAME=`projects/${PID}/databases/(default)/documents/`;
  const ID=/^[A-Za-z0-9]{10}$/,SEC=/^[A-Za-z0-9]{24}$/;
  class Err extends Error{constructor(code){super(code);this.code=code}}
  /* quá hạn thì coi như mất mạng, để không bao giờ chờ mãi */
  const net=async(u,o,ms=15e3)=>{const c=new AbortController(),t=setTimeout(()=>c.abort(),ms);try{const r=await fetch(u,{...o,signal:c.signal}),b=await r.arrayBuffer();return new Response(r.status===204?null:b,{status:r.status,headers:r.headers})}catch(e){throw new Err('net')}finally{clearTimeout(t)}};
  const ls=k=>{try{return JSON.parse(localStorage.getItem(k)||'null')}catch(e){return null}},set=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
  const rid=n=>{const A='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';let s='';while(s.length<n)for(const b of crypto.getRandomValues(new Uint8Array(n)))if(b<248&&s.length<n)s+=A[b%62];return s};
  const sha=async t=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t)))].map(b=>b.toString(16).padStart(2,'0')).join('');
  const S=v=>({stringValue:v}),I=v=>({integerValue:String(v)}),day=()=>Math.floor((Date.now()+7*36e5)/864e5);
  let tok=null,exp=0,uid=null;
  async function auth(){
    if(tok&&Date.now()<exp-6e4)return;
    const sv=ls('tetAuth');                                  // dùng chung mã ẩn danh với trang Tết
    if(sv&&sv.rt){const r=await net(`https://securetoken.googleapis.com/v1/token?key=${KEY}`,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:'grant_type=refresh_token&refresh_token='+encodeURIComponent(sv.rt)});
      if(r.ok){const j=await r.json();tok=j.id_token;uid=j.user_id;exp=Date.now()+j.expires_in*1e3;set('tetAuth',{rt:j.refresh_token,uid});return}
      if(r.status>=500||r.status===429)throw new Err('net')}
    const r=await net(`https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${KEY}`,{method:'POST',headers:{'Content-Type':'application/json'},body:'{"returnSecureToken":true}'});
    if(!r.ok)throw new Err('net');const j=await r.json();tok=j.idToken;uid=j.localId;exp=Date.now()+j.expiresIn*1e3;set('tetAuth',{rt:j.refreshToken,uid});
  }
  async function commit(writes){await auth();const r=await net(DOCS+':commit',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+tok},body:JSON.stringify({writes})},9e4);
    if(r.ok)return;throw new Err(r.status===403?'denied':r.status===409||r.status===400||r.status===412?'conflict':'net')}
  /* bản thiệp xem gần nhất trên máy này: dùng khi mất mạng hoặc cơ sở dữ liệu trục trặc */
  const all=()=>(Array.isArray(ls('wedSeen'))?ls('wedSeen'):[]).filter(x=>Array.isArray(x)&&typeof x[1]==='string'),seen=(id,d)=>{const r=all().filter(x=>x[0]!==id);set('wedSeen',d?[[id,d],...r].slice(0,6):r)};
  const last=id=>{const x=all().find(y=>y[0]===id),c=x&&WED.dec(x[1]);return c?c.card:null};
  /* đọc thiệp: {card, n}; ném 'gone' nếu không có, 'net' nếu không tải được */
  async function read(id,ms){if(!ID.test(id))throw new Err('gone');const r=await net(`${DOCS}/wed_cards/${id}?key=${KEY}`,{cache:'no-store'},ms);
    if(r.status===404){seen(id,'');throw new Err('gone')}if(!r.ok)throw new Err('net');const f=(await r.json()).fields||{},x=WED.dec(f.d?.stringValue||'');if(!x)throw new Err('gone');return{card:x.card,d:f.d.stringValue,n:+(f.n?.integerValue||0)}}
  const cardWrite=(id,o,n,exists)=>({update:{name:NAME+'wed_cards/'+id,fields:{d:S(WED.enc(o)),n:I(n)}},currentDocument:{exists},updateTransforms:[{fieldPath:'up',setToServerValue:'REQUEST_TIME'}]});
  const proof=(id,n,sec)=>({update:{name:`${NAME}wed_proofs/${id}_${n}`,fields:{id:S(id),n:I(n),p:S(sec)}},currentDocument:{exists:false}});
  const clean=(id,n)=>commit([{delete:`${NAME}wed_proofs/${id}_${n}`}]).catch(()=>{});
  /* ---- ảnh: mỗi ảnh một document wed_photos/{mã thiệp}_{ô}, ghi cùng lúc với thiệp ---- */
  const b64=b=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result.slice(r.result.indexOf(',')+1));r.onerror=no;r.readAsDataURL(b)});
  const pname=(id,k)=>`${NAME}wed_photos/${id}_${k}`;
  const photoWrites=async(id,put)=>Promise.all(Object.entries(put||{}).map(async([k,b])=>({update:{name:pname(id,k),fields:{id:S(id),b:{bytesValue:await b64(b)}}}})));
  /* tải ảnh (Blob); nhớ trong bộ nhớ đệm theo phiên bản để lần sau khỏi tải lại */
  async function photo(id,k,ver){const key=new URL(`wed-photo/${id}/${k}/${ver}`,location.href.split(/[?#]/)[0]).href;let box=null;
    try{box=await caches.open('wed-photos');const h=await box.match(key);if(h)return await h.blob()}catch(e){}
    const r=await net(`${DOCS}/wed_photos/${id}_${k}?mask.fieldPaths=b&key=${KEY}`,{},4e4);if(!r.ok)throw new Err(r.status===404?'gone':'net');
    const x=atob((await r.json()).fields?.b?.bytesValue||''),u=Uint8Array.from(x,c=>c.charCodeAt(0));if(u.length<100)throw new Err('gone');
    const blob=new Blob([u],{type:u[0]===0x52&&u[1]===0x49?'image/webp':'image/jpeg'});try{box&&await box.put(key,new Response(blob,{headers:{'Content-Type':blob.type}}))}catch(e){}return blob}
  async function create(o,put){await auth();const q=`wed_quota/${uid}_${day()}`,r=await net(`${DOCS}/${q}`,{headers:{Authorization:'Bearer '+tok}});
    if(!r.ok&&r.status!==404)throw new Err(r.status===403?'denied':'net');const used=r.ok?+((await r.json()).fields?.n?.integerValue||0):0;if(used>=5)throw new Err('limit');
    const id=rid(10),sec=rid(24);
    await commit([cardWrite(id,o,1,false),{update:{name:NAME+'wed_keys/'+id,fields:{h:S(await sha(sec))}},currentDocument:{exists:false}},{update:{name:NAME+q,fields:{n:I(used+1),last:S(id)}},currentDocument:{exists:used>0}},...await photoWrites(id,put)]);
    return{id,sec,n:1}}
  async function update(c,o,put,del){const n=c.n+1;await commit([cardWrite(c.id,o,n,true),proof(c.id,n,c.sec),...await photoWrites(c.id,put),...(del||[]).map(k=>({delete:pname(c.id,k)}))]);clean(c.id,n);return n}
  async function remove(c,slots){const n=c.n+1;await commit([{delete:NAME+'wed_cards/'+c.id,currentDocument:{exists:true}},proof(c.id,n,c.sec),...(slots||[]).map(k=>({delete:pname(c.id,k)}))]);clean(c.id,n)}
  /* các thiệp tạo trên máy này (kèm mã bí mật), để lần sau mở ra sửa không cần dán link */
  const mine=()=>(Array.isArray(ls('wedMine'))?ls('wedMine'):[]).filter(x=>x&&ID.test(x.id)&&SEC.test(x.sec));
  const keep=(c,o)=>set('wedMine',[{id:c.id,sec:c.sec,a:o.a,b:o.b,d:o.d},...mine().filter(x=>x.id!==c.id)].slice(0,30));
  const forget=id=>{set('wedMine',mine().filter(x=>x.id!==id));guests(id,'')};
  /* danh sách khách của từng thiệp, chỉ nhớ trên máy người tạo */
  const gs=()=>{const x=ls('wedGs');return x&&typeof x==='object'&&!Array.isArray(x)?x:{}};
  const guests=(id,t)=>{const x=gs();if(t===undefined)return typeof x[id]==='string'?x[id]:'';delete x[id];if(t.trim())x[id]=t.slice(0,24e3);const k=Object.keys(x);while(k.length>30)delete x[k.shift()];set('wedGs',x)};
  const base=f=>new URL(f,location.href.split(/[?#]/)[0]).href;
  /* dùng chung cho sổ tay cưới (so-tay.js): đăng nhập ẩn danh, ghi nhiều document một lần */
  const fs={auth,commit,net,DOCS,NAME,KEY,day,S,I,uid:()=>uid,tok:()=>tok,Err};
  return{fs,read,last,seen,guests,create,update,remove,photo,mine,keep,forget,
    guestLink:(id,g)=>base('mau.html')+'#'+id+(g?'.'+WED.b64(g):''),manageLink:c=>base('tao.html')+'#'+c.id+'.'+c.sec,
    parseGuest:h=>{const m=/^#?([A-Za-z0-9]{10})(?:\.([\w-]+))?$/.exec(h);return m?{id:m[1],guest:m[2]?WED.unName(m[2]):''}:null},
    parseManage:t=>{const m=/tao\.html#([A-Za-z0-9]{10})\.([A-Za-z0-9]{24})(?![A-Za-z0-9])/.exec(t);return m?{id:m[1],sec:m[2],n:0}:null}};
})();

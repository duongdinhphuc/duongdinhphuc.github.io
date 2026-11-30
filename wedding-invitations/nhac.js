/* Nhạc trang cưới: "Canon in D Major" và "Canon in D for Two Harps" – Kevin MacLeod (incompetech.com), CC BY 4.0.
   Chạy qua Web Audio để to/nhỏ dần được cả trên iPhone; file chỉ tải khi bật nhạc.
   Nhớ chỗ đang nghe trong phiên để chuyển mẫu, chuyển trang thì nhạc chạy tiếp. */
function wedMusic(src,VOL){
  const K='wedPos:'+src;let ac=null,el=null,g=null,on=false,pt=0;
  const keep=()=>{if(el&&el.currentTime)try{sessionStorage.setItem(K,el.currentTime.toFixed(1))}catch(e){}};
  function setup(){ac=new (window.AudioContext||window.webkitAudioContext)();el=new Audio();el.preload='none';el.loop=true;let p=0;try{p=+sessionStorage.getItem(K)||0}catch(e){}
    if(p)el.addEventListener('loadedmetadata',()=>{if(p<el.duration-2)el.currentTime=p},{once:true});el.src=src;g=ac.createGain();g.gain.value=0;ac.createMediaElementSource(el).connect(g).connect(ac.destination)}
  function ramp(to,d){const n=ac.currentTime;g.gain.cancelScheduledValues(n);g.gain.setValueAtTime(g.gain.value,n);g.gain.linearRampToValueAtTime(to,n+d)}
  addEventListener('pagehide',keep);
  document.addEventListener('visibilitychange',()=>{if(!el||!on)return;if(document.hidden){keep();el.pause()}else{ac.resume();el.play().catch(()=>{})}});
  /* màn cảm ứng: lúc ngón tay vừa đặt xuống trình duyệt chưa cho phát, nên thử lại khi nhấc tay lên */
  let again=false;
  function play(){if(ac.state==='suspended')ac.resume();el.play().catch(e=>{if(e.name==='NotAllowedError'&&!again){again=true;const f=()=>{['click','touchend','keydown'].forEach(k=>removeEventListener(k,f,true));again=false;if(on)play()};['click','touchend','keydown'].forEach(k=>addEventListener(k,f,true))}})}
  /* tải bị đứng thì tải lại */
  let wt=0;function watch(n){clearTimeout(wt);wt=setTimeout(()=>{if(on&&n&&el.readyState===0){el.load();play();watch(n-1)}},5000)}
  return{start(){if(!ac)setup();on=true;clearTimeout(pt);play();ramp(VOL,3);watch(3)},
    stop(){if(!ac)return;on=false;ramp(0,.8);clearTimeout(pt);pt=setTimeout(()=>{if(!on){keep();el.pause()}},1000)}}}

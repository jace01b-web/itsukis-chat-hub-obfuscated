/* js/features/camera.js - v1.30.0: the built-in camera (message box > + > Take a Photo).
 *   ICH.Camera.open()   asks for the camera (Voice.ensurePerm explains it first, then the browser asks), shows it live, and puts the photos
 *                       next to the message like any attached picture (Chat.addFiles).
 * Photos only exist in this page's memory: nothing is written to the device, and nothing is uploaded until the message is sent. From there
 * they go the same way as every picture (made smaller, checked by js/features/safety.js). No sound is ever recorded (audio:false).
 * The camera is switched off when the window closes, when the tab is hidden, and when you go to another page. */
(function(){
'use strict';
const ICH=window.ICH,{$,$$,esc,icon}=Object.assign({},ICH,{icon:ICH.icon}),S=()=>ICH.Store,A=ICH.actions;
const MD=()=>navigator.mediaDevices,LS={get(k){try{return localStorage.getItem('ich-cam-'+k)}catch(_){return null}},set(k,v){try{localStorage.setItem('ich-cam-'+k,v)}catch(_){}}};
const FILTERS=[['none','Normal','none'],['vivid','Vivid','saturate(1.45) contrast(1.08)'],['warm','Warm','sepia(.28) saturate(1.3) brightness(1.04)'],['cool','Cool','saturate(1.1) hue-rotate(-14deg) brightness(1.04)'],
  ['rose','Rose','sepia(.22) hue-rotate(-32deg) saturate(1.35) brightness(1.05)'],['mono','Mono','grayscale(1) contrast(1.08)'],['noir','Noir','grayscale(1) contrast(1.5) brightness(.92)'],['faded','Faded','contrast(.82) brightness(1.1) saturate(.8)']];
/* Safari can't draw a filter into a picture on older versions: then there are no filters, rather than a photo that looks different */
const canFilter=(()=>{try{return 'filter' in CanvasRenderingContext2D.prototype}catch(_){return false}})();
const TIMERS=[0,3,10],W=1920,H=1080;
let cam=null;/* the open camera, or null */
const Cam=ICH.Camera={ok:()=>!!(MD()&&MD().getUserMedia&&ICH.Chat&&ICH.Chat.addFiles),isOpen:()=>!!cam};
const chatNow=()=>{try{return ICH.Chat.ctxInfo(ICH.route)}catch(_){return null}};
const where=c=>c.dm?(c.dm.type==='dm'?'@'+S().displayName(S().dmOther(c.dm)):S().dmTitle(c.dm)):c.ch?'#'+c.ch.name:'your message';
const PERM={why:'to take a photo for your message',note:'Photos aren’t saved on your device. They upload to ICH only when you send the message. No sound is recorded.'};

Cam.open=async function(){if(cam)return;const c=chatNow();if(!c||!c.id||!document.getElementById('composer'))return;
  if(c.ch&&!S().can(c.ch.serverId,S().meId(),'attachFiles'))return ICH.toast('You do not have permission to attach files here.','err');
  if(ICH.Chat.room()<1)return ICH.toast('You can attach up to 10 files. Remove one first.','err');
  if(ICH.Voice&&ICH.Voice.ensurePerm&&!await ICH.Voice.ensurePerm('camera',PERM))return;
  const now=chatNow();if(cam||!now||now.id!==c.id)return;show(c)};

function show(c){const me=cam={id:c.id,shots:[],at:0,run:0,stream:null,facing:LS.get('facing')==='environment'?'environment':'user',dev:null,devs:[],mirror:LS.get('mirror')!=='0',grid:LS.get('grid')==='1',timer:TIMERS.includes(+LS.get('timer'))?+LS.get('timer'):0,filter:'none',torch:false,count:0,busy:false,el:null,close:null};
  const tool=(k,ic,l)=>'<button type="button" class="cam-t" data-cam="'+k+'" aria-label="'+l+'" data-tip="'+l+'" data-tip-side="bottom">'+(ic?icon(ic,20):'')+'</button>';
  ICH.modal.open({raw:true,cls:'camw',dismissable:false,html:
    '<div class="cam-top"><div class="cam-ttl"><b>Take a Photo</b><small>'+esc(where(c))+'</small></div><div class="cam-tools">'+tool('torch','bolt','Flashlight')+'<button type="button" class="cam-t cam-tm" data-cam="timer" aria-label="Timer" data-tip="Timer" data-tip-side="bottom">'+icon('clock',20)+'<i></i></button>'+tool('grid','grid','Grid lines')+tool('mirror','','Mirror')+'</div><button type="button" class="cam-t cam-x" data-cam="close" aria-label="Close the camera">'+icon('x',22)+'</button></div>'+
    '<div class="cam-stage"><video class="cam-v" playsinline muted autoplay></video><div class="cam-grid" aria-hidden="true"></div><div class="cam-count" aria-live="assertive"></div><div class="cam-flash" aria-hidden="true"></div><img class="cam-img" alt="The photo you took" hidden><div class="cam-msg"></div></div>'+
    '<div class="cam-low cam-live">'+(canFilter?'<div class="cam-fs" role="group" aria-label="Filters">'+FILTERS.map(f=>'<button type="button" class="cam-f" data-cam="filter" data-f="'+f[0]+'"><span class="cam-fi" style="filter:'+f[2]+'"></span>'+f[1]+'</button>').join('')+'</div>':'')+
      '<div class="cam-ctl"><button type="button" class="cam-roll" data-cam="roll" aria-label="Look at the photos you took"></button><button type="button" class="cam-shut" data-cam="shoot" aria-label="Take the photo"><i></i></button><button type="button" class="cam-flip" data-cam="flip" aria-label="Switch camera" data-tip="Switch camera">'+icon('flip',24)+'</button></div></div>'+
    '<div class="cam-low cam-rev"><div class="cam-strip"></div><div class="cam-act"><button type="button" class="btn secondary" data-cam="retake">'+icon('trash',16)+' Retake</button><button type="button" class="btn secondary" data-cam="more">'+icon('camera',16)+' Take Another</button><button type="button" class="btn primary" data-cam="add"></button></div><p class="cam-note">'+icon('lock',12)+' Not saved on your device. It uploads when you send the message.</p></div>',
    mount:(el,close)=>{me.el=el;me.close=close;$('[data-cam=mirror]',el).innerHTML='<svg class="ic" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v18" stroke-dasharray="2.500 3"/><path d="M8.500 7 3 17h5.500z"/><path d="M15.500 7 21 17h-5.500z" fill="currentColor"/></svg>';
      el.addEventListener('click',e=>{const b=e.target.closest('[data-cam]');if(b&&cam===me&&!b.disabled)DO[b.dataset.cam]&&DO[b.dataset.cam](b)});
      paint();start()},
    onClose:()=>{if(cam!==me)return;cam=null;halt(me);clearInterval(me.cT);me.shots.forEach(s=>URL.revokeObjectURL(s.url));me.shots=[]}});
  const b=$('.cam-shut',me.el);b&&b.focus({preventScroll:true})}

function halt(m){m.run++;if(m.stream){m.stream.getTracks().forEach(t=>{t.onended=null;t.stop()});m.stream=null}m.torch=false;const v=m.el&&$('.cam-v',m.el);if(v)v.srcObject=null}
function say(html){if(!cam)return;const m=$('.cam-msg',cam.el);m.innerHTML=html||'';m.hidden=!html;cam.live=!html}
const failText=n=>/NotFound|DevicesNotFound|Overconstrained/.test(n)?['No camera found','Plug one in or turn it on, then try again.']:/NotReadable|TrackStart|Abort/.test(n)?['Your camera is busy','Another app or tab is using it. Close that, then try again.']:/NotAllowed|Security/.test(n)?['Camera blocked','Allow the camera with the icon next to the web address, then try again. A school can also block it.']:['The camera didn’t start','Try again. ('+esc(n||'error')+')'];
async function start(){const me=cam;if(!me)return;halt(me);const run=me.run;me.live=false;say('<span class="spin"></span><p>Starting your camera…</p>');paint();
  const size={width:{ideal:W},height:{ideal:H}},ask=me.dev?{deviceId:{exact:me.dev}}:{facingMode:{ideal:me.facing}};let st;
  try{st=await MD().getUserMedia({video:Object.assign(ask,size),audio:false})}
  catch(e){if(cam!==me||me.run!==run)return;const n=String(e&&e.name||'');if(me.dev&&/Overconstrained|NotFound/.test(n)){me.dev=null;return start()}/* the chosen camera was unplugged */
    const t=failText(n);say('<span class="cam-bad">'+icon('camera',34)+'</span><b>'+t[0]+'</b><p>'+t[1]+'</p><button type="button" class="btn primary" data-cam="retry">Try Again</button>');paint();return}
  if(cam!==me||me.run!==run){st.getTracks().forEach(t=>t.stop());return}/* closed or switched while the browser was asking */
  me.stream=st;if(ICH.Voice&&ICH.Voice.permOk)ICH.Voice.permOk('camera');const tr=st.getVideoTracks()[0],set=tr&&tr.getSettings?tr.getSettings():{};
  me.cur=set.deviceId||null;me.real=set.facingMode||'';let caps={};try{caps=tr.getCapabilities?tr.getCapabilities():{}}catch(_){}me.canTorch=!!caps.torch;
  if(tr)tr.onended=()=>{if(cam===me&&me.run===run){halt(me);say('<span class="cam-bad">'+icon('camera',34)+'</span><b>The camera was disconnected</b><button type="button" class="btn primary" data-cam="retry">Try Again</button>');paint()}};
  const v=$('.cam-v',me.el);v.srcObject=st;try{await v.play()}catch(_){}
  if(!v.videoWidth)await new Promise(r=>{v.addEventListener('loadeddata',r,{once:true});setTimeout(r,4000)});
  if(cam!==me||me.run!==run)return;say('');
  try{const l=(await MD().enumerateDevices()).filter(d=>d.kind==='videoinput');if(cam===me)me.devs=l}catch(_){}
  paint()}

/* the grid lines cover the picture itself, not the black bars around it */
function fitGrid(){const m=cam,v=m&&$('.cam-v',m.el),g=m&&$('.cam-grid',m.el);if(!v||!v.videoWidth)return;const W0=v.clientWidth,H0=v.clientHeight,k=Math.min(W0/v.videoWidth,H0/v.videoHeight),w=v.videoWidth*k,h=v.videoHeight*k;Object.assign(g.style,{inset:'auto',left:(W0-w)/2+'px',top:(H0-h)/2+'px',width:w+'px',height:h+'px'})}
window.addEventListener('resize',()=>{if(cam)fitGrid()});
/* a camera on the back of a phone is never mirrored */
const mirrored=()=>cam.mirror&&cam.real!=='environment';
function paint(){const m=cam;if(!m)return;const el=m.el,rev=m.at>0&&m.shots.length>0,sh=rev?m.shots[m.at-1]:null,room=ICH.Chat.room()-m.shots.length;
  el.classList.toggle('is-rev',rev);el.classList.toggle('is-grid',m.grid&&!rev&&m.live);fitGrid();el.classList.toggle('is-count',m.count>0);
  const v=$('.cam-v',el),im=$('.cam-img',el);v.style.transform=mirrored()?'scaleX(-1)':'';v.style.filter=(FILTERS.find(f=>f[0]===m.filter)||FILTERS[0])[2];v.style.visibility=rev||!m.live?'hidden':'';im.hidden=!rev;if(sh&&im.getAttribute('src')!==sh.url)im.src=sh.url;$('.cam-msg',el).style.display=rev?'none':'';
  const on=(k,x)=>{const b=$('[data-cam='+k+']',el);b.classList.toggle('on',!!x);b.setAttribute('aria-pressed',String(!!x))};on('grid',m.grid);on('mirror',m.mirror);on('torch',m.torch);on('timer',m.timer);$('.cam-tm i',el).textContent=m.timer?m.timer+'s':'';
  $('[data-cam=torch]',el).hidden=!m.canTorch;$('[data-cam=mirror]',el).hidden=m.real==='environment';$('.cam-tools',el).style.visibility=rev?'hidden':'';
  $$('.cam-f',el).forEach(b=>{const x=b.dataset.f===m.filter;b.classList.toggle('on',x);b.setAttribute('aria-pressed',String(x))});
  $('.cam-flip',el).style.visibility=m.devs.length>1?'':'hidden';$('.cam-flip',el).disabled=m.count>0;
  const s=$('.cam-shut',el);s.disabled=!m.live||m.busy;s.setAttribute('aria-label',m.count?'Stop the timer':'Take the photo');
  const last=m.shots[m.shots.length-1],roll=$('.cam-roll',el);roll.style.visibility=last?'':'hidden';roll.innerHTML=last?'<img src="'+last.url+'" alt=""><i>'+m.shots.length+'</i>':'';
  if(rev){$('.cam-strip',el).innerHTML=m.shots.length>1?m.shots.map((x,i)=>'<button type="button" class="'+(i===m.at-1?'on':'')+'" data-cam="pick" data-i="'+i+'" aria-label="Photo '+(i+1)+'"><img src="'+x.url+'" alt=""></button>').join(''):'';
    $('[data-cam=more]',el).disabled=room<1;$('[data-cam=add]',el).innerHTML=icon('check',16)+' Add '+(m.shots.length>1?m.shots.length+' Photos':'to Message')}}

async function snap(){const m=cam;if(!m||!m.live||m.busy||!m.stream)return;const v=$('.cam-v',m.el),w=v.videoWidth,h=v.videoHeight;if(!w||!h)return;m.busy=true;
  const cv=document.createElement('canvas');cv.width=w;cv.height=h;const x=cv.getContext('2d');if(mirrored()){x.translate(w,0);x.scale(-1,1)}const f=FILTERS.find(y=>y[0]===m.filter);if(canFilter&&f&&f[0]!=='none')x.filter=f[2];x.drawImage(v,0,0,w,h);
  const fl=$('.cam-flash',m.el);fl.classList.remove('go');void fl.offsetWidth;fl.classList.add('go');
  const blob=await new Promise(r=>cv.toBlob(r,'image/jpeg',.92));cv.width=cv.height=0;if(cam!==m)return;m.busy=false;if(!blob){ICH.toast('That photo didn’t work. Try again.','err');return paint()}
  m.shots.push({blob,url:URL.createObjectURL(blob)});m.at=m.shots.length;paint();const b=$('[data-cam=add]',m.el);b&&b.focus({preventScroll:true})}
function stopCount(){const m=cam;clearInterval(m.cT);m.count=0;$('.cam-count',m.el).textContent=''}
const live=()=>{cam.at=0;paint();if(!cam.stream)start();const b=$('.cam-shut',cam.el);b&&b.focus({preventScroll:true})};
const DO={
  close(){leave()},retry(){start()},
  shoot(){const m=cam;if(m.count){stopCount();return paint()}if(ICH.Chat.room()-m.shots.length<1)return ICH.toast('That’s 10 attachments, the most one message can have.');if(!m.timer)return snap();
    m.count=m.timer;const box=$('.cam-count',m.el),tick=()=>{box.innerHTML='<b>'+m.count+'</b>'};tick();paint();m.cT=setInterval(()=>{if(cam!==m)return clearInterval(m.cT);m.count--;if(m.count>0)return tick();stopCount();paint();snap()},1000)},
  async flip(){const m=cam;if(m.devs.length<2)return;if(m.real){m.dev=null;m.facing=m.real==='environment'?'user':'environment';LS.set('facing',m.facing)}else{const i=m.devs.findIndex(d=>d.deviceId===m.cur);m.dev=m.devs[(i+1)%m.devs.length].deviceId}start()},
  timer(){stopCount();cam.timer=TIMERS[(TIMERS.indexOf(cam.timer)+1)%TIMERS.length];LS.set('timer',cam.timer);paint()},
  grid(){cam.grid=!cam.grid;LS.set('grid',cam.grid?'1':'0');paint()},mirror(){cam.mirror=!cam.mirror;LS.set('mirror',cam.mirror?'1':'0');paint()},
  async torch(){const m=cam,t=m.stream&&m.stream.getVideoTracks()[0];if(!t)return;try{await t.applyConstraints({advanced:[{torch:!m.torch}]});m.torch=!m.torch}catch(_){ICH.toast('Your camera’s light didn’t turn on.','err')}if(cam===m)paint()},
  filter(b){cam.filter=b.dataset.f;paint()},
  roll(){if(cam.shots.length){if(cam.count)stopCount();cam.at=cam.shots.length;paint()}},pick(b){cam.at=+b.dataset.i+1;paint()},
  retake(){const s=cam.shots.splice(cam.at-1,1)[0];if(s)URL.revokeObjectURL(s.url);live()},more(){live()},
  add(){const m=cam,c=chatNow();if(!c||c.id!==m.id||!document.getElementById('composer')){m.close();return ICH.toast('You left that conversation, so the photo was thrown away.')}
    const d=new Date(),p=n=>String(n).padStart(2,'0'),base='photo-'+d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())+'-'+p(d.getHours())+p(d.getMinutes())+p(d.getSeconds());
    const files=m.shots.map((s,i)=>new File([s.blob],base+(m.shots.length>1?'-'+(i+1):'')+'.jpg',{type:'image/jpeg'}));m.close();ICH.Chat.addFiles(files);const t=document.getElementById('composer');t&&t.focus()}};
async function leave(){const m=cam;if(m.shots.length&&!await ICH.modal.confirm({title:'Throw away '+(m.shots.length>1?'these photos':'this photo')+'?',text:m.shots.length>1?'They aren’t saved anywhere.':'It isn’t saved anywhere.',ok:'Throw Away',danger:true,cancel:'Keep'}))return;if(cam===m)m.close()}
/* Escape asks first when there are photos (the window system would just close it) */
document.addEventListener('keydown',e=>{if(!cam||e.key!=='Escape')return;const r=document.getElementById('modalRoot'),top=r&&r.lastElementChild;if(!top||!top.contains(cam.el))return;e.preventDefault();e.stopImmediatePropagation();leave()},true);
/* the light next to the camera goes off when nobody is looking at this page */
document.addEventListener('visibilitychange',()=>{const m=cam;if(!m)return;if(document.hidden){if(m.count)stopCount();halt(m);m.live=false;paint()}else if(!m.stream&&!m.at)start()});
window.addEventListener('hashchange',()=>{if(cam)cam.close()});window.addEventListener('pagehide',()=>{if(cam)halt(cam)});
A.takePhoto=()=>Cam.open();
})();

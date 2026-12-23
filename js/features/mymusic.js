/* js/features/mymusic.js - v1.24.0 My Music (Settings > My Music): upload your own songs, saved to your account.
 *
 *   The songs are ordinary uploads (js/db/files.js: cut into pieces in the database, kept on this device after the first play),
 *   the list is ich2/prefs/<id>/music = {songs: [{id, n name, d seconds, s bytes}], vol, shuffle, rep}. Only you see the list.
 *   Limits: MAX_SONGS and MAX_MB below. Every upload counts towards the Firebase storage and download limits, so keep them small.
 *   It never starts by itself. The Christmas music steps aside while it plays (js/holiday/music.js sees any other sound), and it
 *   pauses while you're in a voice channel. */
(function(){
'use strict';
const ICH=window.ICH,{$,esc,icon}=ICH,S=()=>ICH.Store,A=ICH.actions,F=()=>ICH.Files;
const MAX_SONGS=15,MAX_MB=12;
const mmss=s=>{s=Math.max(0,Math.floor(s||0));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
const get=()=>{const v=S().pref('music',{})||{};const l=(Array.isArray(v.songs)?v.songs:Object.values(v.songs||{})).filter(x=>x&&typeof x.id==='string'&&F().FID.test(x.id));return {songs:l,vol:typeof v.vol==='number'?v.vol:60,shuffle:!!v.shuffle,rep:!!v.rep}};
const save=p=>S().setPref('music',Object.assign(get(),p));
let el=null,cur=null,loading=null,wantPlay=false,up=null,byVoice=false,order=[];
const IC={prev:'<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M6 5h2v14H6zM20 5v14L9 12z"/></svg>',next:'<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M16 5h2v14h-2zM4 5v14l11-7z"/></svg>',
  play:'<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M7 4.5v15l13-7.5z"/></svg>',pause:'<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M6 4.5h4v15H6zm8 0h4v15h-4z"/></svg>',
  shuf:'<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M3 7h3.5L16 17h5m-3-3 3 3-3 3M3 17h3.5l2.7-2.9M13 9.9 16 7h5m-3-3 3 3-3 3"/></svg>',
  rep:'<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3"/></svg>'};
const vol=()=>Math.pow(get().vol/100,1.6);
function audio(){if(el)return el;el=new Audio();el.preload='auto';el.addEventListener('ended',()=>{if(get().rep){el.currentTime=0;el.play().catch(()=>{})}else step(1,true)});
  ['playing','pause','emptied'].forEach(n=>el.addEventListener(n,draw));el.addEventListener('timeupdate',time);
  el.addEventListener('error',()=>{if(el.getAttribute('src')&&cur){ICH.toast('This browser can’t play “'+(song()||{n:'that song'}).n+'”.','err');wantPlay=false;draw()}});
  try{const m=navigator.mediaSession;if(m){m.setActionHandler('play',()=>toggle(true));m.setActionHandler('pause',()=>toggle(false));m.setActionHandler('nexttrack',()=>step(1));m.setActionHandler('previoustrack',()=>step(-1))}}catch(_){}
  return el}
const song=id=>get().songs.find(x=>x.id===(id||cur));
const playing=()=>!!el&&!el.paused&&!el.ended;
async function play(id){const x=song(id);if(!x)return;audio();cur=x.id;wantPlay=true;loading=x.id;el.pause();draw();
  let u;try{u=await F().url(x.id)}catch(e){if(loading===x.id){loading=null;wantPlay=false;draw();ICH.toast(e&&e.message||'Couldn’t load that song.','err')}return}
  if(loading!==x.id||cur!==x.id)return;loading=null;el.src=u;el.volume=vol();if(!wantPlay)return draw();
  try{await el.play()}catch(e){if(e&&e.name!=='AbortError')wantPlay=false}
  try{if(navigator.mediaSession)navigator.mediaSession.metadata=new MediaMetadata({title:x.n,artist:'My Music'})}catch(_){}draw()}
function toggle(on){if(!cur){const l=get().songs;if(l.length)play(l[0].id);return}if(on==null)on=!playing();wantPlay=on;byVoice=false;if(!on)el.pause();else if(!el.getAttribute('src'))play(cur);else el.play().catch(()=>{})}
function step(d,auto){const g=get(),l=g.songs;if(!l.length)return stop();if(d<0&&el&&el.currentTime>4){el.currentTime=0;return}
  if(g.shuffle){const ids=l.map(x=>x.id);order=order.filter(i=>ids.includes(i)&&i!==cur);if(d<0){play(cur);return}if(!order.length)order=ids.filter(i=>i!==cur).sort(()=>Math.random()-.5);return play(order.shift()||cur)}
  const i=l.findIndex(x=>x.id===cur),n=i+d;if(auto&&n>=l.length&&l.length===1){wantPlay=false;return draw()}play(l[(n+l.length)%l.length].id)}
function stop(){wantPlay=false;cur=null;loading=null;if(el){el.pause();el.removeAttribute('src');el.load()}draw()}
/* voice: pause while you're in a call, carry on after */
setInterval(()=>{const inV=!!(ICH.voice&&ICH.voice.channel);if(inV&&playing()&&!byVoice){byVoice=true;el.pause()}else if(!inV&&byVoice){byVoice=false;if(wantPlay)el.play().catch(()=>{})}},1500);
let gen=0;setInterval(()=>{const R=ICH.Remote;if(R&&R.gen!==gen){if(gen&&cur)stop();gen=R.gen}if(cur&&!S().meId())stop()},3000);

/* ---------- uploading ---------- */
const lenOf=f=>new Promise(res=>{const a=document.createElement('audio'),u=URL.createObjectURL(f),t=setTimeout(()=>fin(0),9000),fin=d=>{clearTimeout(t);URL.revokeObjectURL(u);res(d)};a.preload='metadata';a.muted=true;a.onloadedmetadata=()=>fin(isFinite(a.duration)?a.duration:1);a.onerror=()=>fin(0);a.src=u});
async function add(files){if(up)return ICH.toast('Wait for the current upload to finish.');const list=[...files];let left=MAX_SONGS-get().songs.length;if(left<=0)return ICH.toast('You have '+MAX_SONGS+' songs already. Delete one first.','err');
  let n=0;for(const f of list){if(left<=0){ICH.toast('Only '+MAX_SONGS+' songs fit. The rest weren’t added.','err');break}
    if(F().kindOf(f)!=='audio'){ICH.toast('“'+f.name+'” isn’t a sound file.','err');continue}if(f.size>MAX_MB*1048576){ICH.toast('“'+f.name+'” is over '+MAX_MB+' MB.','err');continue}
    const d=await lenOf(f);if(!d){ICH.toast('This browser can’t play “'+f.name+'”.','err');continue}
    const nm=f.name.replace(/\.[a-z0-9]{2,5}$/i,'').replace(/_/g,' ').trim().slice(0,80)||'Song';up={n:nm,p:0};draw(true);
    try{const typed=/^audio\//.test(f.type)?f:new File([f],f.name,{type:{mp3:'audio/mpeg',wav:'audio/wav',ogg:'audio/ogg',oga:'audio/ogg',opus:'audio/ogg',m4a:'audio/mp4',aac:'audio/aac',flac:'audio/flac',weba:'audio/webm'}[(/\.([a-z0-9]+)$/i.exec(f.name)||[])[1].toLowerCase()]||'audio/mpeg'});
      const id=await F().put(typed,{name:f.name},p=>{if(up){up.p=p;const b=$('#mmUp');if(b)b.style.width=Math.round(p*100)+'%'}});save({songs:get().songs.concat({id,n:nm,d:Math.round(d),s:f.size})});left--;n++}
    catch(e){ICH.toast('Couldn’t upload “'+f.name+'”. '+(/denied/i.test(e&&(e.code||e.message)||'')?'The database refused it.':'Try again.'),'err')}up=null;draw(true)}
  if(n)ICH.toast(n+' song'+(n===1?'':'s')+' added','ok')}
A.mmAdd=()=>{const i=document.createElement('input');i.type='file';i.multiple=true;i.accept='audio/*,.mp3,.wav,.ogg,.m4a,.flac,.opus,.aac';i.onchange=()=>add(i.files||[]);i.click()};
A.mmPlay=e=>{const id=e.dataset.id;if(id&&id!==cur)return play(id);toggle()};A.mmNext=()=>step(1);A.mmPrev=()=>step(-1);A.mmStop=()=>stop();
A.mmShuf=()=>{save({shuffle:!get().shuffle});order=[];draw(true)};A.mmRep=()=>{save({rep:!get().rep});draw(true)};
A.mmDel=async e=>{const x=song(e.dataset.id);if(!x||!await ICH.modal.confirm({title:'Delete song?',text:'“'+x.n+'” is removed from your account.',ok:'Delete',danger:true}))return;if(cur===x.id)stop();save({songs:get().songs.filter(y=>y.id!==x.id)});F().del(x.id);draw(true)};
A.mmName=async e=>{const x=song(e.dataset.id);if(!x)return;const n=await ICH.modal.prompt({title:'Rename song',label:'Name',value:x.n,max:80});if(!n||!n.trim())return;save({songs:get().songs.map(y=>y.id===x.id?Object.assign({},y,{n:n.trim().slice(0,80)}):y)});draw(true)};
A.mmMove=e=>{const l=get().songs.slice(),i=l.findIndex(x=>x.id===e.dataset.id);if(i<1)return;[l[i-1],l[i]]=[l[i],l[i-1]];save({songs:l});draw(true)};
document.addEventListener('input',e=>{const t=e.target;if(t.id==='mmVol'){if(el)el.volume=Math.pow(+t.value/100,1.6)}else if(t.id==='mmSeek'&&el&&isFinite(el.duration)){el.currentTime=el.duration*(+t.value/1000)}});
document.addEventListener('change',e=>{if(e.target.id==='mmVol')save({vol:+e.target.value})});

/* ---------- drawing ---------- */
function time(){const t=$('#mmTime');if(t&&el&&cur){const d=isFinite(el.duration)?el.duration:(song()||{}).d||0;t.textContent=mmss(el.currentTime)+' / '+mmss(d);const s=$('#mmSeek');if(s&&document.activeElement!==s||s&&!s.matches(':active'))s.value=d?Math.round(el.currentTime/d*1000):0}
  const b=$('#mmMini');if(b&&el&&el.duration)b.style.width=(el.currentTime/el.duration*100).toFixed(1)+'%'}
let dT=0;function draw(){if(dT)return;dT=requestAnimationFrame(()=>{dT=0;const h=$('#mmPanel');if(h)h.outerHTML=panel();try{if(ICH.ready)ICH.refresh(['music'])}catch(_){}
  const a=$('#userArea');if(a){const o=a.querySelector('.mm-bar'),n=bar();if(o&&n){const t=document.createElement('div');t.innerHTML=n;o.replaceWith(t.firstChild)}else if(o)o.remove();else if(n&&a.querySelector('.userpanel'))a.querySelector('.userpanel').insertAdjacentHTML('beforebegin',n)}time()})}
/* the little player above your name, only while a song is picked */
function bar(){const x=cur&&song();if(!x)return '';const on=playing()||loading===x.id;return '<div class="mm-bar"><i class="mm-line" id="mmMini"></i><button class="mm-t" data-act="go" data-to="settings/music" title="'+esc(x.n)+'">'+icon('music',14)+'<span>'+esc(x.n)+'</span></button><button class="ibtn sm" data-act="mmPrev" aria-label="Previous song">'+IC.prev+'</button><button class="ibtn sm" data-act="mmPlay" aria-label="'+(on?'Pause':'Play')+'">'+(on?IC.pause:IC.play)+'</button><button class="ibtn sm" data-act="mmNext" aria-label="Next song">'+IC.next+'</button><button class="ibtn sm" data-act="mmStop" aria-label="Close player">'+icon('x',14)+'</button></div>'}
function panel(){const g=get(),x=cur&&song(),on=playing()||(!!loading&&wantPlay),tot=g.songs.reduce((a,y)=>a+(+y.s||0),0);
  return '<div id="mmPanel"><div class="mm-now"><div class="mm-nt"><b>'+(x?esc(x.n):'Nothing playing')+'</b><small id="mmTime">'+(loading?'Loading…':x?'0:00 / '+mmss(x.d):'Pick a song below')+'</small></div><input type="range" id="mmSeek" min="0" max="1000" value="0" aria-label="Seek"'+(x?'':' disabled')+'>'+
      '<div class="mm-ctl"><button class="ibtn'+(g.shuffle?' on':'')+'" data-act="mmShuf" aria-pressed="'+g.shuffle+'" aria-label="Shuffle" data-tip="Shuffle">'+IC.shuf+'</button><button class="ibtn" data-act="mmPrev" aria-label="Previous song">'+IC.prev+'</button><button class="mm-pp" data-act="mmPlay" aria-label="'+(on?'Pause':'Play')+'"'+(g.songs.length?'':' disabled')+'>'+(on?IC.pause:IC.play)+'</button><button class="ibtn" data-act="mmNext" aria-label="Next song">'+IC.next+'</button><button class="ibtn'+(g.rep?' on':'')+'" data-act="mmRep" aria-pressed="'+g.rep+'" aria-label="Repeat this song" data-tip="Repeat this song">'+IC.rep+'</button>'+
      '<label class="mm-v">'+icon('speaker',16)+'<input type="range" id="mmVol" min="0" max="100" value="'+g.vol+'" aria-label="Volume"></label></div></div>'+
    '<div class="mm-top"><button class="btn primary" data-act="mmAdd"'+(up?' disabled':'')+'>'+icon('upload',16)+' Upload Songs</button><small>'+g.songs.length+' / '+MAX_SONGS+' songs · '+(tot/1048576).toFixed(1)+' MB</small></div>'+
    (up?'<div class="mm-up"><span>Uploading “'+esc(up.n)+'”…</span><div><i id="mmUp" style="width:'+Math.round(up.p*100)+'%"></i></div></div>':'')+
    (g.songs.length?'<div class="mm-list">'+g.songs.map((y,i)=>'<div class="mm-row'+(y.id===cur?' on':'')+'"><button class="mm-rp" data-act="mmPlay" data-id="'+esc(y.id)+'" aria-label="'+(y.id===cur&&on?'Pause':'Play')+' '+esc(y.n)+'">'+(y.id===cur&&on?IC.pause:IC.play)+'</button><span class="mm-rn"><b>'+esc(y.n)+'</b><small>'+mmss(y.d)+' · '+F().fmtSize(y.s)+'</small></span>'+
      '<button class="ibtn sm" data-act="mmMove" data-id="'+esc(y.id)+'" aria-label="Move up" data-tip="Move up"'+(i?'':' disabled')+'>'+icon('up',16)+'</button><button class="ibtn sm" data-act="mmName" data-id="'+esc(y.id)+'" aria-label="Rename" data-tip="Rename">'+icon('edit',16)+'</button><button class="ibtn sm" data-act="mmDel" data-id="'+esc(y.id)+'" aria-label="Delete" data-tip="Delete">'+icon('trash',16)+'</button></div>').join('')+'</div>':'<p class="muted">No songs yet. Upload MP3, M4A, WAV, OGG or FLAC files, up to '+MAX_MB+' MB each.</p>')+'</div>'}
if(ICH.settingsSections)ICH.settingsSections.music=()=>{setTimeout(time,0);return '<h2>My Music</h2><p class="muted">Your own songs, saved to your account, so they’re here on every device you sign in on. Only you hear them. Upload music you’re allowed to use.</p>'+panel()};
ICH.MyMusic={bar,play,stop,add,step,state:()=>({cur,playing:playing(),t:el?el.currentTime:0,err:el&&el.error&&el.error.message}),MAX_SONGS,MAX_MB};
})();

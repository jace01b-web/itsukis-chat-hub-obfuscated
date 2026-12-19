/* js/holiday/music.js - v1.21.3 holiday music: the active holiday's playlist (js/holiday/events.js) plays softly in the
 * background while that holiday is on.
 *
 *   shuffle      random order, and no song plays twice until every song has played (a "round"); a new round never
 *                starts with the song that just ended. The round is remembered, so a reload doesn't start it over.
 *   crossfade    the next song fades in over the last 4 seconds of the one playing (skipping: 1.2 s). The next song
 *                loads 12 s early so it starts on time.
 *   fades        fades out and pauses when you leave the browser tab, when another video or sound starts, or when you
 *                join a voice channel; fades back in, right where it stopped, when you come back.
 *   one tab      with the site open in two windows, only the last one you used plays.
 *   settings     on/off and volume per holiday, saved with your settings (ich2/prefs/<id>/hol, one rule for every
 *                holiday). Controls: Winterfest -> Settings, and Settings -> Appearance -> Holiday.
 *
 * Fades run on the audio thread (Web Audio gain curves), so they stay smooth on slow Chromebooks and cost the page
 * nothing; without Web Audio the element's own volume is stepped instead. */
(function(){
'use strict';
const ICH=window.ICH,H=ICH.Holidays;if(!H)return;
const S=()=>ICH.Store,esc=s=>ICH.esc?ICH.esc(s):String(s);
const XFADE=4,XSKIP=1.2,FIN=1.6,FOUT=0.9,PRELOAD=12,DEF={on:true,vol:35};
const M=ICH.HolidayMusic={XFADE,DEF};
const OURS=new WeakSet(),subs=new Set();
let ac=null,master=null,ev=null,deck=null,pre=null,st=null,playing=false,pauseT=0,unlockOn=false,lastSave=0,started=false;
const held=new Set();

/* ---------------- where the files come from ---------------- */
const REPO=()=>(ICH.Updater&&ICH.Updater.REPO)||{o:'jace01b-web',r:'itsukis-chat-hub-obfuscated',b:'main'};
/* the site's own copy first; the launcher (about:/blob: pages) can't use relative paths, so GitHub through jsDelivr, then raw */
function urls(id,f){const p='holiday/'+id+'/'+f,R=REPO(),out=[];
  if(/^https?:$/.test(location.protocol))out.push(new URL(p,location.href).href);
  out.push('https://cdn.jsdelivr.net/gh/'+R.o+'/'+R.r+'@'+R.b+'/'+p,'https://raw.githubusercontent.com/'+R.o+'/'+R.r+'/'+R.b+'/'+p);
  return out}
const songs=()=>(ev&&H.get(ev)&&H.get(ev).songs)||[];

/* ---------------- settings (per holiday) and the round (per browser) ---------------- */
function prefs(id){id=id||ev;let all={};try{all=(S()&&S().meId&&S().meId()&&S().pref('hol',{}))||{}}catch(_){}const p=(all&&all[id])||{};
  return {on:typeof p.on==='boolean'?p.on:DEF.on,vol:typeof p.vol==='number'&&p.vol>=0&&p.vol<=100?Math.round(p.vol):DEF.vol}}
function savePrefs(id,patch){if(!S()||!S().meId||!S().meId())return;let all={};try{all=Object.assign({},S().pref('hol',{})||{})}catch(_){}
  all[id]=Object.assign(prefs(id),patch);try{S().setPref('hol',all)}catch(_){}}
const KEY=()=>'ich-hol:'+ev;
function loadState(){let s=null;try{s=JSON.parse(localStorage.getItem(KEY())||'null')}catch(_){}const n=songs().length,ok=i=>Number.isInteger(i)&&i>=0&&i<n;
  s=s&&typeof s==='object'?s:{};st={bag:(Array.isArray(s.bag)?s.bag:[]).filter(ok),hist:(Array.isArray(s.hist)?s.hist:[]).filter(ok).slice(-30),cur:ok(s.cur)?s.cur:-1,pos:+s.pos||0,at:+s.at||0};
  st.bag=st.bag.filter((x,i,a)=>a.indexOf(x)===i&&x!==st.cur)}
function saveState(){if(!st||!ev)return;if(deck&&deck.el)st.pos=deck.el.currentTime||0;st.at=Date.now();lastSave=st.at;
  try{localStorage.setItem(KEY(),JSON.stringify(st))}catch(_){}}

/* ---------------- the shuffle: a "round" is every song once, in a random order ---------------- */
function shuffled(avoid){const n=songs().length,a=[...Array(n).keys()];for(let i=n-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));const x=a[i];a[i]=a[j];a[j]=x}
  if(n>1&&a[0]===avoid){const k=1+Math.floor(Math.random()*(n-1));const x=a[0];a[0]=a[k];a[k]=x}return a}
function peekNext(){if(!st.bag.length)st.bag=shuffled(st.cur);return st.bag[0]}
function takeNext(){const i=peekNext();st.bag.shift();return i}
M.round=()=>{const n=songs().length;return {n,played:st?n-st.bag.length-(st.bag.includes(st.cur)?1:0):0,left:st?st.bag.slice():[]}};

/* ---------------- sound ---------------- */
function ctx(){if(ac)return ac;const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return null;
  try{ac=new AC();master=ac.createGain();master.gain.value=level();master.connect(ac.destination)}catch(_){ac=null;master=null}return ac}
const level=()=>Math.pow(prefs().vol/100,1.6);   /* the slider feels even (ears hear loudness roughly logarithmically) */
/* an S-shaped fade from where the gain is now to v, over sec seconds */
function fadeTo(d,v,sec){if(!d||d.dead)return;d.v=v;
  if(d.g&&ac){const p=d.g.gain,t=ac.currentTime,from=p.value;try{if(p.cancelAndHoldAtTime)p.cancelAndHoldAtTime(t);else p.cancelScheduledValues(t);p.setValueAtTime(from,t);
      if(sec<=0.02||Math.abs(from-v)<.001){p.setValueAtTime(v,t+.01);return}
      const n=48,c=new Float32Array(n);for(let i=0;i<n;i++){const k=i/(n-1);c[i]=from+(v-from)*(0.5-0.5*Math.cos(Math.PI*k))}p.setValueCurveAtTime(c,t+.01,sec)}
    catch(_){try{p.setValueAtTime(v,ac.currentTime)}catch(__){}}return}
  /* no Web Audio: step the element's volume (iOS ignores this, but iOS always has Web Audio) */
  cancelAnimationFrame(d.raf);const el=d.el,from=d.cur||0,t0=performance.now(),dur=Math.max(1,sec*1000);
  const step=()=>{const k=Math.min(1,(performance.now()-t0)/dur),x=from+(v-from)*(0.5-0.5*Math.cos(Math.PI*k));d.cur=x;try{el.volume=Math.max(0,Math.min(1,x*level()))}catch(_){}if(k<1)d.raf=requestAnimationFrame(step)};step()}
function mkDeck(i){const s=songs()[i],U=urls(ev,s.f),el=new Audio();OURS.add(el);el.crossOrigin='anonymous';el.preload='auto';
  const d={i,el,g:null,src:null,v:0,cur:0,dead:false,handed:false,at:0,k:0,ev};
  el.addEventListener('error',()=>{if(d.dead)return;if(++d.k<U.length){d.at=el.currentTime||d.at;el.src=U[d.k];el.load();if(d===deck&&playing)el.play().catch(blocked)}
    else{d.dead=true;if(d===deck)setTimeout(()=>{if(d===deck&&playing)advance(XSKIP)},400)}});
  el.addEventListener('loadedmetadata',()=>{if(d.at>0&&isFinite(el.duration)&&d.at<el.duration-XFADE-1)try{el.currentTime=d.at}catch(_){}});
  el.addEventListener('timeupdate',()=>tick(d));
  el.addEventListener('ended',()=>{if(d===deck&&!d.handed&&playing){d.handed=true;advance(XSKIP)}});
  el.addEventListener('playing',()=>emit());
  if(ctx()){try{d.src=ac.createMediaElementSource(el);d.g=ac.createGain();d.g.gain.value=0;d.src.connect(d.g);d.g.connect(master)}catch(_){d.g=null}}
  if(!d.g)el.volume=0;
  el.src=U[0];return d}
function dispose(d){if(!d||d.done)return;d.done=d.dead=true;cancelAnimationFrame(d.raf);try{d.el.pause();d.el.removeAttribute('src');d.el.load()}catch(_){}
  try{d.src&&d.src.disconnect();d.g&&d.g.disconnect()}catch(_){}}
const retiring=new Set();
function retire(d,sec){if(!d)return;retiring.add(d);fadeTo(d,0,sec);setTimeout(()=>{retiring.delete(d);dispose(d)},sec*1000+200)}
/* near the end: load the next song early, then hand over with a crossfade */
function tick(d){if(d!==deck||d.handed||!playing)return;const el=d.el,left=el.duration-el.currentTime;if(!isFinite(left))return;
  if(Date.now()-lastSave>5000)saveState();
  if(left<=PRELOAD&&!pre&&songs().length>1){const n=peekNext();if(n!==d.i){pre=mkDeck(n);pre.el.load()}}
  if(left<=XFADE+.15){d.handed=true;advance(XFADE)}}
function advance(sec){go(takeNext(),sec,0,true)}
function blocked(e){if(e&&e.name==='AbortError')return;if(unlockOn)return;unlockOn=true;emit();
  const go2=()=>{unlockOn=false;['pointerdown','keydown','touchend'].forEach(n=>removeEventListener(n,go2,true));
    if(ac&&ac.state==='suspended')ac.resume().catch(()=>{});if(playing&&deck){deck.el.play().then(()=>{fadeTo(deck,1,FIN);hello()}).catch(()=>{})}emit()};
  ['pointerdown','keydown','touchend'].forEach(n=>addEventListener(n,go2,true))}
/* plays song i (fading in over sec), and fades whatever played before out over the same time */
function go(i,sec,at,toHist){if(!ev||i==null||i<0)return;const prev=deck;
  if(toHist&&st.cur>=0&&st.cur!==i){st.hist.push(st.cur);st.hist=st.hist.slice(-30)}
  st.bag=st.bag.filter(x=>x!==i);st.cur=i;st.pos=at||0;
  let d;if(pre&&pre.i===i&&!pre.dead){d=pre;pre=null}else{if(pre){dispose(pre);pre=null}d=mkDeck(i)}
  d.at=at||0;if(at>0&&d.el.readyState>=1)try{d.el.currentTime=at}catch(_){}
  deck=d;saveState();emit();
  if(!playing){if(prev)retire(prev,.05);return}
  if(ac&&ac.state==='suspended')ac.resume().catch(()=>{});
  let handed=false;const hand=()=>{if(handed)return;handed=true;if(prev&&prev!==d)retire(prev,sec)};
  const t=setTimeout(hand,6000);   /* a slow connection: don't keep the old song past 6 s waiting */
  d.el.play().then(()=>{clearTimeout(t);if(deck!==d)return;fadeTo(d,1,sec);hand();hello()}).catch(e=>{clearTimeout(t);hand();blocked(e)})}

/* ---------------- playing, pausing, holding ---------------- */
const wantPlay=()=>!!ev&&prefs().on&&!held.size&&!!(S()&&S().meId&&S().meId());
function apply(){const w=wantPlay();if(w&&!playing)resume();else if(!w&&playing)pauseOut();else emit()}
function resume(){playing=true;clearTimeout(pauseT);ctx();if(ac&&ac.state==='suspended')ac.resume().catch(()=>{});claim();
  if(!deck){const fresh=st.cur>=0&&Date.now()-st.at<6*3600e3&&st.pos>0;go(fresh?st.cur:takeNext(),FIN,fresh?st.pos:0,false);return}
  const d=deck;d.handed=false;d.el.play().then(()=>{if(deck===d&&playing)fadeTo(d,1,FIN)}).catch(blocked);emit()}
function pauseOut(sec){playing=false;const d=deck;sec=sec==null?FOUT:sec;
  retiring.forEach(x=>{retiring.delete(x);dispose(x)});if(pre){dispose(pre);pre=null}
  if(d){fadeTo(d,0,sec);clearTimeout(pauseT);pauseT=setTimeout(()=>{if(playing)return;try{d.el.pause()}catch(_){}saveState();
    if(ac&&ac.state==='running')ac.suspend().catch(()=>{})},sec*1000+120)}
  emit()}
function hold(why,on){const had=held.has(why);if(on)held.add(why);else held.delete(why);if(had!==!!on)apply()}
/* the first time it plays for a holiday, say where the switch is */
function hello(){const k='ich-hol-hi:'+ev;try{if(localStorage.getItem(k))return;localStorage.setItem(k,'1')}catch(_){return}
  const e=H.get(ev);ICH.toast&&ICH.toast('🎵 '+e.name+' music is on. Turn it off, change the volume or skip songs in Winterfest → Settings.','ok')}

/* leaving the tab */
document.addEventListener('visibilitychange',()=>{hold('hidden',document.hidden);if(!document.hidden)claim()});
/* another video or sound: wait for it. play() is wrapped because new Audio() elements never reach the document. */
const loud=new Set();
const longish=el=>!!el.srcObject||el.duration===Infinity||(isFinite(el.duration)&&el.duration>=8);   /* a ping or click sound doesn't pause the music */
const audible=el=>!el.paused&&!el.ended&&!el.muted&&el.volume>0&&longish(el);
function recheck(el){if(OURS.has(el))return;if(audible(el))loud.add(el);else loud.delete(el);hold('media',loud.size>0)}
const watched=new WeakSet();
function watch(el){if(!el||OURS.has(el)||watched.has(el))return;watched.add(el);['playing','pause','ended','volumechange','emptied','durationchange'].forEach(n=>el.addEventListener(n,()=>recheck(el)))}
try{const P=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(){const r=P.apply(this,arguments);try{if(!OURS.has(this)){watch(this);setTimeout(()=>recheck(this),0)}}catch(_){}return r}}catch(_){}
['play','playing','volumechange'].forEach(n=>document.addEventListener(n,e=>{const el=e.target;if(el instanceof HTMLMediaElement&&!OURS.has(el)){watch(el);recheck(el)}},true));
/* voice channels */
setInterval(()=>{const V=ICH.Voice&&ICH.Voice._state;hold('voice',!!(V&&V.ch))},2000);
/* one window at a time: the one you used last */
let bc=null;try{bc=new BroadcastChannel('ich-holiday-music')}catch(_){}
const TAB=Math.random().toString(36).slice(2);
function claim(){if(!document.hidden){hold('elsewhere',false);if(bc&&playing)try{bc.postMessage({t:'claim',tab:TAB})}catch(_){}}}
if(bc)bc.onmessage=e=>{const m=e.data||{};if(m.t==='claim'&&m.tab!==TAB)hold('elsewhere',true)};
addEventListener('focus',claim);addEventListener('pointerdown',()=>{if(held.has('elsewhere'))claim()},true);
addEventListener('pagehide',()=>saveState());

/* ---------------- which holiday, and settings arriving from the database ---------------- */
function check(){const id=H.current();if(id!==ev){if(deck){pauseOut(.6);const d=deck;setTimeout(()=>dispose(d),900)}deck=null;if(pre){dispose(pre);pre=null}
    ev=id;st=null;if(ev)loadState()}
  if(master&&ac)try{master.gain.setTargetAtTime(level(),ac.currentTime,.06)}catch(_){}
  if(document.hidden)held.add('hidden');else held.delete('hidden');apply()}
function start(){if(started)return;started=true;check();setInterval(check,60e3);
  try{ICH.IDB.onChange(s=>{if(s==='settings')setTimeout(check,0)})}catch(_){}}
(function boot(){if(ICH.ready&&S()&&S().meId&&S().meId())start();else setTimeout(boot,1000)})();

/* ---------------- controls ---------------- */
function emit(){subs.forEach(f=>{try{f()}catch(_){}});paint()}
M.on=f=>{subs.add(f);return ()=>subs.delete(f)};
M.event=()=>ev;M.prefs=prefs;M.playing=()=>playing&&!!deck;M.held=()=>[...held];M.needsTap=()=>unlockOn;
M.current=()=>deck?Object.assign({i:deck.i},songs()[deck.i]):null;
M.time=()=>deck?{t:deck.el.currentTime||0,d:isFinite(deck.el.duration)?deck.el.duration:(songs()[deck.i]||{}).d||0}:{t:0,d:0};
M.set=(patch,id)=>{id=id||ev||H.current();if(!id)return;savePrefs(id,patch);
  if('vol' in patch&&master&&ac)try{master.gain.setTargetAtTime(level(),ac.currentTime,.06)}catch(_){}
  if('vol' in patch&&deck&&!deck.g)fadeTo(deck,deck.v,0);
  if('on' in patch){ctx();if(patch.on&&ac&&ac.state==='suspended')ac.resume().catch(()=>{})}   /* the click is the gesture the browser wants */
  apply()};
M.volumeLive=v=>{/* while dragging: no save yet */if(master&&ac)try{master.gain.setTargetAtTime(Math.pow(v/100,1.6),ac.currentTime,.03)}catch(_){}
  if(deck&&!deck.g)try{deck.el.volume=Math.pow(v/100,1.6)*(deck.cur||0)}catch(_){}};
/* turning it on from a control: saved first (synchronously), then the song is chosen, then it plays, all inside the
   click, which browsers want before sound */
function ensureOn(){if(prefs().on)return false;savePrefs(ev,{on:true});ctx();if(ac&&ac.state==='suspended')ac.resume().catch(()=>{});return true}
M.next=()=>{if(!ev||!st)return;const turned=ensureOn();if(turned&&!deck){apply();return}if(deck)deck.handed=true;advance(XSKIP);apply()};
M.prev=()=>{if(!ev||!st)return;ensureOn();
  if(deck&&deck.el.currentTime>4){const d=deck;if(!playing){try{d.el.currentTime=0}catch(_){}apply();return}
    fadeTo(d,0,.25);setTimeout(()=>{if(deck!==d)return;try{d.el.currentTime=0}catch(_){}d.handed=false;if(playing)fadeTo(d,1,.6)},280);return}
  const i=st.hist.pop();if(i==null){if(deck)try{deck.el.currentTime=0}catch(_){}apply();return}
  if(st.cur>=0&&st.cur!==i&&!st.bag.includes(st.cur))st.bag.unshift(st.cur);   /* the song you left goes back in this round */
  go(i,XSKIP,0,false);apply()};
M.pick=i=>{if(!ev||!st||!songs()[i])return;ensureOn();if(!(deck&&deck.i===i))go(i,XSKIP,0,true);apply()};
M._seek=t=>{if(deck)try{deck.el.currentTime=t<0?deck.el.duration+t:t}catch(_){}};   /* tests: jump near the end */
M._debug=()=>({ev,playing,held:[...held],cur:st&&st.cur,bag:st&&st.bag.slice(),hist:st&&st.hist.slice(),ctx:ac&&ac.state,gain:deck&&deck.g?deck.g.gain.value:deck&&deck.cur,decks:retiring.size+(deck?1:0)+(pre?1:0),src:deck&&deck.el.currentSrc});

/* ---------------- the panel (Winterfest -> Settings; also used by Settings -> Appearance) ---------------- */
const IC={prev:'<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M6 5h2v14H6zM20 5v14L9 12z"/></svg>',
  next:'<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M16 5h2v14h-2zM4 5v14l11-7z"/></svg>',
  note:'<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M9 18.5A2.5 2.5 0 1 1 7 16V5l12-2v12.5a2.5 2.5 0 1 1-2-2.45V6.4L9 7.7z"/></svg>'};
const mmss=s=>{s=Math.max(0,Math.floor(s||0));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
function why(){if(unlockOn)return 'Click anywhere on the page to start the music (your browser asks for a click first).';
  if(held.has('voice'))return 'Paused while you’re in a voice channel.';if(held.has('media'))return 'Paused while another video or sound plays.';
  if(held.has('elsewhere'))return 'Playing in your other window.';return ''}
M.panel=()=>{const id=ev||H.current();if(!id)return '<p class="muted">Holiday music plays during holiday events.</p>';
  const e=H.get(id),p=prefs(id),c=M.current(),tm=M.time(),list=e.songs,r=M.round(),ui=ICH.ui,live=playing&&!!deck&&!held.size&&!unlockOn;
  return '<div class="hol-music'+(p.on?'':' off')+(live?' live':'')+'" id="holPanel">'+
    '<div class="hol-top"><span class="hol-ic">'+IC.note+'</span><span class="hol-tt"><b>'+esc(e.name)+' music</b><small>A random song at a time, no repeats until all '+list.length+' have played. Fades out when you leave the tab.</small></span>'+(ui&&ui.toggle?ui.toggle(p.on,'holToggle',id):'')+'</div>'+
    '<div class="hol-now"><div class="hol-eq'+(live?' on':'')+'" aria-hidden="true"><i></i><i></i><i></i></div><div class="hol-np"><b>'+(c?esc(c.t):'Nothing playing yet')+'</b><small id="holTime">'+(c?mmss(tm.t)+' / '+mmss(tm.d):(p.on?'Starting…':'Music is off'))+'</small>'+
      '<div class="hol-bar"><i id="holProg" style="width:'+(c&&tm.d?Math.min(100,tm.t/tm.d*100).toFixed(1):0)+'%"></i></div></div>'+
      '<div class="hol-ctl"><button class="hol-b" data-act="holPrev" aria-label="Previous song" title="Previous">'+IC.prev+'</button><button class="hol-b" data-act="holNext" aria-label="Next song" title="Next">'+IC.next+'</button></div></div>'+
    (why()?'<p class="hol-why">'+esc(why())+'</p>':'')+
    '<label class="hol-vol"><span>Volume</span><input type="range" id="holVol" min="0" max="100" step="1" value="'+p.vol+'" style="--fill:'+p.vol+'%" aria-label="Music volume"><b id="holVolOut">'+p.vol+'%</b></label>'+
    '<div class="hol-list-h"><b>Songs</b><small>This round: '+Math.min(r.played,r.n)+' of '+r.n+' played</small></div>'+
    '<div class="hol-list">'+list.map((s,i)=>{const on=c&&c.i===i,done=st&&ev===id&&!r.left.includes(i)&&!on;
      return '<button class="hol-song'+(on?' on':'')+(done?' done':'')+'" data-act="holPick" data-i="'+i+'"><span class="hol-n">'+(on?IC.note:(i+1))+'</span><span class="hol-st">'+esc(s.t)+'</span><small>'+mmss(s.d)+'</small></button>'}).join('')+'</div></div>'};
/* only the panel redraws (never the whole page), and its clock moves on its own */
function paint(){const el=document.getElementById('holPanel');if(!el)return;const vol=document.getElementById('holVol');if(vol&&document.activeElement===vol)return;
  const h=M.panel();if(el.outerHTML!==h){el.outerHTML=h;bindVol()}}
function bindVol(){const v=document.getElementById('holVol'),o=document.getElementById('holVolOut');if(!v||v.__b)return;v.__b=1;
  v.oninput=()=>{o&&(o.textContent=v.value+'%');v.style.setProperty('--fill',v.value+'%');M.volumeLive(+v.value)};v.onchange=()=>M.set({vol:+v.value})}
M.mount=bindVol;
setInterval(()=>{const pr=document.getElementById('holProg');if(!pr||document.hidden)return;const tm=M.time(),tx=document.getElementById('holTime');
  pr.style.width=(tm.d?Math.min(100,tm.t/tm.d*100):0).toFixed(1)+'%';if(tx&&deck)tx.textContent=mmss(tm.t)+' / '+mmss(tm.d)},500);
const A=ICH.actions;
if(A){A.holToggle=el=>{const id=(el&&el.dataset&&el.dataset.id)||ev||H.current();M.set({on:!prefs(id).on},id);setTimeout(()=>{paint();if(ICH.route&&ICH.route.page==='settings')ICH.render()},0)};
  A.holNext=()=>M.next();A.holPrev=()=>M.prev();A.holPick=el=>M.pick(+el.dataset.i)}
})();

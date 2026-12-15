/* js/features/pet.js - v1.20 Desktop Pet (Nitro): a little pet that lives along the bottom of the ICH window.
 * It wanders, sits, naps when you're idle, hops and shows a heart when you hold your cursor on it (it never blocks a click), and peeks at your cursor.
 * Original SVG art. Lag-free like the Fancy Cursor: moved with transforms only, a frame loop only while it's walking
 * (a few seconds at a time), and it holds still in away mode (ICH in the background / you're in a game).
 * Settings > Appearance > Desktop Pet. Saved to your account (pref "pet" = {on, kind, name}). */
(function(){
'use strict';
const ICH=window.ICH,{esc}=ICH,icon=ICH.icon,S=()=>ICH.Store,A=ICH.actions;
const K='#16161a';
const PETS={
  cat:{name:'Cat',c1:'#f3a95b',c2:'#fde2c4',svg:(c1,c2)=>'<g class="pt-body"><path class="pt-tail" d="M14 40 Q4 34 8 22 Q10 18 13 21 Q10 30 18 36Z" fill="'+c1+'" stroke="'+K+'" stroke-width="1.6"/>'+
    '<ellipse cx="30" cy="40" rx="15" ry="10" fill="'+c1+'" stroke="'+K+'" stroke-width="1.6"/><ellipse cx="31" cy="43" rx="8" ry="5" fill="'+c2+'"/>'+
    '<g class="pt-legs"><rect class="pt-leg l1" x="20" y="45" width="5" height="8" rx="2.5" fill="'+c1+'" stroke="'+K+'" stroke-width="1.4"/><rect class="pt-leg l2" x="35" y="45" width="5" height="8" rx="2.5" fill="'+c1+'" stroke="'+K+'" stroke-width="1.4"/></g>'+
    '<g class="pt-head"><path d="M37 16 L40 6 L46 14Z M50 14 L56 6 L58 17Z" fill="'+c1+'" stroke="'+K+'" stroke-width="1.6" stroke-linejoin="round"/><circle cx="47" cy="25" r="12" fill="'+c1+'" stroke="'+K+'" stroke-width="1.6"/>'+
    '<g class="pt-eyes"><ellipse cx="43" cy="24" rx="1.8" ry="2.4" fill="'+K+'"/><ellipse cx="52" cy="24" rx="1.8" ry="2.4" fill="'+K+'"/></g><path d="M46 28 l1.5 1.5 l1.5 -1.5" fill="none" stroke="'+K+'" stroke-width="1.2" stroke-linecap="round"/>'+
    '<path d="M36 27 h-5 M36 29.5 h-5 M58 27 h5 M58 29.5 h5" stroke="'+K+'" stroke-width=".9" stroke-linecap="round"/></g></g>'},
  puppy:{name:'Puppy',c1:'#c98a52',c2:'#f4e2cf',svg:(c1,c2)=>'<g class="pt-body"><path class="pt-tail" d="M15 36 Q6 30 9 23" fill="none" stroke="'+K+'" stroke-width="5" stroke-linecap="round"/><path class="pt-tail" d="M15 36 Q6 30 9 23" fill="none" stroke="'+c1+'" stroke-width="3" stroke-linecap="round"/>'+
    '<ellipse cx="30" cy="40" rx="15" ry="10" fill="'+c1+'" stroke="'+K+'" stroke-width="1.6"/><ellipse cx="30" cy="43" rx="8" ry="5" fill="'+c2+'"/>'+
    '<g class="pt-legs"><rect class="pt-leg l1" x="20" y="45" width="5" height="8" rx="2.5" fill="'+c1+'" stroke="'+K+'" stroke-width="1.4"/><rect class="pt-leg l2" x="35" y="45" width="5" height="8" rx="2.5" fill="'+c1+'" stroke="'+K+'" stroke-width="1.4"/></g>'+
    '<g class="pt-head"><circle cx="47" cy="25" r="12" fill="'+c1+'" stroke="'+K+'" stroke-width="1.6"/><ellipse cx="50" cy="30" rx="6" ry="4.5" fill="'+c2+'"/><path d="M37 17 Q31 22 35 32 Q39 30 40 21Z M57 17 Q63 22 59 32 Q55 30 54 21Z" fill="#7a4a26" stroke="'+K+'" stroke-width="1.4"/>'+
    '<g class="pt-eyes"><circle cx="43.5" cy="23" r="2" fill="'+K+'"/><circle cx="51.5" cy="23" r="2" fill="'+K+'"/></g><ellipse cx="50" cy="28" rx="2.2" ry="1.6" fill="'+K+'"/><path class="pt-tongue" d="M49 31 q1 4 2.5 0" fill="#ff7a8a"/></g></g>'},
  penguin:{name:'Penguin',c1:'#2b2f3a',c2:'#ffffff',svg:(c1,c2)=>'<g class="pt-body"><ellipse cx="34" cy="36" rx="14" ry="17" fill="'+c1+'" stroke="'+K+'" stroke-width="1.6"/><ellipse cx="34" cy="39" rx="9" ry="12" fill="'+c2+'"/>'+
    '<path class="pt-tail pt-flip" d="M21 34 Q14 40 19 46" fill="none" stroke="'+K+'" stroke-width="4" stroke-linecap="round"/>'+
    '<g class="pt-legs"><ellipse class="pt-leg l1" cx="29" cy="53" rx="4" ry="2" fill="#f5a524" stroke="'+K+'" stroke-width="1.2"/><ellipse class="pt-leg l2" cx="39" cy="53" rx="4" ry="2" fill="#f5a524" stroke="'+K+'" stroke-width="1.2"/></g>'+
    '<g class="pt-head"><g class="pt-eyes"><circle cx="30" cy="26" r="2" fill="'+K+'"/><circle cx="38" cy="26" r="2" fill="'+K+'"/></g><path d="M31.5 30 L34 33 L36.5 30Z" fill="#f5a524" stroke="'+K+'" stroke-width="1"/><path d="M22 20 Q34 12 46 20" fill="none" stroke="#e23d4f" stroke-width="3" stroke-linecap="round"/></g></g>'},
  slime:{name:'Slime',c1:'#57d38c',c2:'#b9f5d2',svg:(c1,c2)=>'<g class="pt-body pt-squish"><path d="M10 52 Q8 30 32 22 Q56 30 54 52Z" fill="'+c1+'" stroke="'+K+'" stroke-width="1.6"/><ellipse cx="24" cy="32" rx="5" ry="3" fill="'+c2+'" opacity=".8"/>'+
    '<g class="pt-head"><g class="pt-eyes"><ellipse cx="27" cy="40" rx="2.2" ry="3" fill="'+K+'"/><ellipse cx="38" cy="40" rx="2.2" ry="3" fill="'+K+'"/></g><path d="M30 45 q2.5 2 5 0" fill="none" stroke="'+K+'" stroke-width="1.3" stroke-linecap="round"/></g></g>'},
  fox:{name:'Fox',c1:'#ef7d32',c2:'#fff3e6',svg:(c1,c2)=>'<g class="pt-body"><path class="pt-tail" d="M16 38 Q0 36 6 22 Q12 28 18 30Z" fill="'+c1+'" stroke="'+K+'" stroke-width="1.6"/><path class="pt-tail" d="M6 22 Q4 27 8 28 Q8 25 6 22Z" fill="'+c2+'"/>'+
    '<ellipse cx="30" cy="40" rx="15" ry="10" fill="'+c1+'" stroke="'+K+'" stroke-width="1.6"/>'+
    '<g class="pt-legs"><rect class="pt-leg l1" x="20" y="45" width="5" height="8" rx="2.5" fill="#3a2a22" stroke="'+K+'" stroke-width="1.4"/><rect class="pt-leg l2" x="35" y="45" width="5" height="8" rx="2.5" fill="#3a2a22" stroke="'+K+'" stroke-width="1.4"/></g>'+
    '<g class="pt-head"><path d="M37 18 L39 5 L46 14Z M50 14 L57 5 L58 19Z" fill="'+c1+'" stroke="'+K+'" stroke-width="1.6" stroke-linejoin="round"/><path d="M35 24 Q47 14 59 24 Q55 36 47 37 Q39 36 35 24Z" fill="'+c1+'" stroke="'+K+'" stroke-width="1.6"/><path d="M40 29 Q47 38 54 29 Q50 35 47 35 Q44 35 40 29Z" fill="'+c2+'"/>'+
    '<g class="pt-eyes"><ellipse cx="43" cy="25" rx="1.6" ry="2.2" fill="'+K+'"/><ellipse cx="51" cy="25" rx="1.6" ry="2.2" fill="'+K+'"/></g><circle cx="47" cy="31" r="1.5" fill="'+K+'"/></g></g>'}};
const cfgOf=()=>{let v=null;try{v=S()&&S().meId()?S().pref('pet',null):null}catch(_){}return v&&typeof v==='object'?{on:v.on===true,kind:PETS[v.kind]?v.kind:'cat',name:String(v.name||'').slice(0,20)}:{on:false,kind:'cat',name:''}};
const allowed=()=>{try{return !!(S().hasPerk&&S().hasPerk('profileThemes'))||ICH.Entitlements&&ICH.Entitlements.tier(S().meId())==='nitro'}catch(_){return false}};
const reduced=()=>document.documentElement.classList.contains('reduce-motion')||matchMedia('(prefers-reduced-motion:reduce)').matches;
/* ---------------- the pet ---------------- */
const P={el:null,kind:null,x:80,dir:1,state:'idle',raf:0,t:0,goal:80,timer:0,last:0,lastAct:Date.now()};
function build(kind){if(P.el)P.el.remove();const p=PETS[kind];P.kind=kind;const el=document.createElement('div');el.id='ichPet';el.className='pet st-idle';el.setAttribute('role','img');el.setAttribute('aria-label','Your desktop pet: '+(cfgOf().name||p.name));
  el.innerHTML='<div class="pet-in"><svg viewBox="0 0 64 56" width="64" height="56">'+p.svg(p.c1,p.c2)+'</svg><span class="pet-z">z<i>z</i></span><span class="pet-heart">♥</span>'+(cfgOf().name?'<span class="pet-name">'+esc(cfgOf().name)+'</span>':'')+'</div>';
  document.body.appendChild(el);P.el=el;P.x=Math.min(innerWidth-90,Math.max(20,innerWidth*.62));place();
  return el}
/* it never blocks a click (it can stand right over the message box): hold your cursor on it for a moment to pet it */
let petAt=0,overSince=0;function maybePet(x,y){if(!P.el||P.state==='walk')return;const r=P.el.getBoundingClientRect();const inside=x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom;
  if(!inside){overSince=0;return}if(!overSince){overSince=Date.now();return}if(Date.now()-overSince>350&&Date.now()-petAt>2500){petAt=Date.now();overSince=0;set('hop');setTimeout(()=>{if(P.state==='hop')set('idle')},1000);schedule(2500)}}
const place=()=>{if(P.el){P.el.style.transform='translate3d('+P.x.toFixed(1)+'px,0,0) scaleX('+P.dir+')';P.el.style.setProperty('--fx',P.dir)}};
function set(st){P.state=st;if(P.el)P.el.className='pet st-'+st}
function walk(t){P.raf=0;const dt=Math.min(64,t-(P.last||t))||16;P.last=t;const sp=.055*dt;const d=P.goal-P.x;
  if(Math.abs(d)<=sp||ICH.away||document.hidden){P.x=Math.abs(d)<=sp?P.goal:P.x;P.last=0;place();set('idle');schedule();return}
  P.x+=Math.sign(d)*sp;P.dir=Math.sign(d)||P.dir;place();P.raf=requestAnimationFrame(walk)}
/* what next: mostly sit around, sometimes stroll, nap if you've been idle a while */
function schedule(ms){clearTimeout(P.timer);P.timer=setTimeout(next,ms!=null?ms:4000+Math.random()*7000)}
function next(){if(!P.el)return;if(ICH.away||document.hidden){schedule(8000);return}
  if(Date.now()-P.lastAct>90e3){set('sleep');schedule(15000);return}
  const r=Math.random();if(r<.55&&!reduced()){P.goal=Math.max(10,Math.min(innerWidth-80,P.x+(Math.random()-.5)*innerWidth*.6));set('walk');P.last=0;P.raf=requestAnimationFrame(walk);return}
  set(r<.8?'sit':'idle');schedule()}
/* it looks at the cursor (cheap: one check per move event, no frames) */
let lookT=0;addEventListener('pointermove',e=>{P.lastAct=Date.now();if(P.el)maybePet(e.clientX,e.clientY);if(!P.el||lookT)return;lookT=setTimeout(()=>{lookT=0},250);if(P.state==='sleep'){set('idle');schedule(800)}
  const rx=P.x+32;const want=e.clientX<rx?-1:1;if(P.state!=='walk'&&want!==P.dir){P.dir=want;place()}},{passive:true});
addEventListener('resize',()=>{if(!P.el)return;P.x=Math.min(P.x,innerWidth-80);place()});
function apply(){const c=cfgOf(),on=c.on&&allowed()&&ICH.ready;if(!on){if(P.el){P.el.remove();P.el=null;clearTimeout(P.timer);cancelAnimationFrame(P.raf)}return}
  if(!P.el||P.kind!==c.kind)build(c.kind);else{const n=P.el.querySelector('.pet-name');if((n?n.textContent:'')!==c.name){build(c.kind)}}if(!P.timer)schedule(1200)}
let sig='';setInterval(()=>{const c=cfgOf(),s=JSON.stringify(c)+allowed()+!!ICH.ready;if(s!==sig){sig=s;apply()}},2000);
/* ---------------- Settings > Appearance > Desktop Pet ---------------- */
function section(){const c=cfgOf(),ok=allowed();
  return '<h3>Desktop Pet '+(ok?'':'<span class="chip nitro-chip">'+icon('nitro',10)+' NITRO</span>')+'</h3><p class="muted">A little pet that lives along the bottom of ICH. It wanders, naps when you’re away, and loves being petted (rest your cursor on it). It shows on computers and tablets (phones are too small). It never gets in the way of a click. '+(ok?'':'A Nitro perk.')+'</p>'+
    '<div class="pet-pick">'+Object.entries(PETS).map(([k,p])=>'<button class="pet-opt'+(c.kind===k?' sel':'')+'" data-act="petKind" data-k="'+k+'"'+(ok?'':' disabled')+'><svg viewBox="0 0 64 56" width="56" height="49">'+p.svg(p.c1,p.c2)+'</svg><small>'+esc(p.name)+'</small></button>').join('')+'</div>'+
    '<div class="srow"><div><b>Show my pet</b><small>Only you see it.</small></div><div class="sctl">'+ICH.ui.toggle(c.on&&ok,'petToggle','on',!ok)+'</div></div>'+
    '<div class="srow"><div><b>Name</b><small>Shown when you hover it.</small></div><div class="sctl"><input class="input sm" id="petName" maxlength="20" placeholder="'+esc(PETS[c.kind].name)+'" value="'+esc(c.name)+'"'+(ok?'':' disabled')+'></div></div>'}
const save=p=>{const c=Object.assign(cfgOf(),p);S().setPref('pet',c);setTimeout(apply,50)};
A.petKind=el=>{if(!allowed())return ICH.noPayments?ICH.noPayments('Nitro (Desktop Pet)'):ICH.toast('Desktop pets are a Nitro perk.','err');save({kind:el.dataset.k,on:true});ICH.render()};
A.petToggle=()=>{if(!allowed())return;save({on:!cfgOf().on});ICH.render()};
document.addEventListener('change',e=>{if(e.target&&e.target.id==='petName'&&allowed()){save({name:e.target.value.trim().slice(0,20)})}});
if(ICH.settingsSections&&ICH.settingsSections.appearance){const SP=ICH.settingsSections,_ap=SP.appearance;SP.appearance=function(){let h=_ap.apply(this,arguments);try{h+=section()}catch(e){console.error('[pet]',e)}return h}}
ICH.Pet={PETS,apply,state:P};
})();

/* js/features/motion.js - v1.21.2 smooth animations on Chromebooks, without lag.
 *
 * Lite mode (automatic on Chromebooks) used to switch every decorative animation off. Now it keeps them and runs them the
 * cheap way (css/motion.css): in chat and lists cosmetics move when you point at or tap that row, in profiles, pickers, the
 * shop and your own panel they always move, profile effects play at ~25 fps.
 *
 * The lag watchdog makes sure that never costs smoothness. Every few seconds it counts frames for 2 s. If the page runs
 * under ~40 fps three times in a row (only while you're looking at it, not right after opening a page), it steps down:
 *   level 1  html.anim-calm   everything in lists holds still until hovered, the chat snowfall goes, effects ~25 fps
 *   level 2  html.anim-still  decorative animations stop (what Lite mode used to do)
 * The level is kept for this tab's session. Settings > Appearance > "Stop lag automatically" turns the watchdog off,
 * and "Turn them back on" there resets it. Reduce Motion still stops everything, as before. */
(function(){
'use strict';
const ICH=window.ICH,H=document.documentElement,KEY='ich_anim_lvl',WIN=2000,LOW=40,STRIKES=3;
let level=0,bad=0,quietUntil=performance.now()+8000,timer=0,running=false;
const on=()=>{try{return ICH.appearance().autoCalm!==false}catch(_){return true}};
function set(l,quiet){level=Math.max(0,Math.min(2,l|0));H.classList.toggle('anim-calm',level>=1);H.classList.toggle('anim-still',level>=2);
  try{level?sessionStorage.setItem(KEY,String(level)):sessionStorage.removeItem(KEY)}catch(_){}
  try{window.dispatchEvent(new CustomEvent('ich-motion',{detail:level}))}catch(_){}
  if(!quiet&&level)console.info('[ich] the page was stuttering, so animations were '+(level>1?'stopped':'calmed down')+' (Settings > Appearance to turn them back on)')}
try{const v=+sessionStorage.getItem(KEY);if(v>0)set(v,true)}catch(_){}
/* opening a page, switching channels or loading lots of messages is busy for a moment: that isn't animation lag */
const hush=ms=>{quietUntil=Math.max(quietUntil,performance.now()+ms)};
addEventListener('hashchange',()=>hush(3000));addEventListener('resize',()=>hush(1500));
document.addEventListener('visibilitychange',()=>hush(2500));addEventListener('ich-away',e=>{if(!e.detail)hush(2500)});
const idle=()=>document.hidden||ICH.away||H.classList.contains('reduce-motion')||performance.now()<quietUntil;
function later(ms){clearTimeout(timer);timer=setTimeout(sample,ms)}
function sample(){timer=0;if(!on()){if(level)set(0,true);running=false;return}running=true;
  if(level>=2)return later(60000);
  if(idle())return later(4000);
  let start=0,n=0;const f=ts=>{if(!start){start=ts;return requestAnimationFrame(f)}n++;
    if(ts-start<WIN)return requestAnimationFrame(f);
    if(idle())return later(4000);   /* something else happened while we counted: don't judge this one */
    const fps=n*1000/(ts-start);
    if(fps<LOW){if(++bad>=STRIKES){bad=0;set(level+1)}}else bad=Math.max(0,bad-1);
    later(bad?1500:7000)};
  requestAnimationFrame(f)}
ICH.Motion={level:()=>level,set:l=>set(l),reset(){bad=0;set(0,true);hush(4000);if(!running)later(4000)},
  start(){if(!running)later(1000)}};
if(ICH.actions)ICH.actions.motionReset=(el,e)=>{try{e&&e.preventDefault&&e.preventDefault()}catch(_){}ICH.Motion.reset();ICH.toast&&ICH.toast('Animations are back on','ok');ICH.render&&ICH.render()};
/* turning the switch back on (or Lite mode / Reduce Motion changing) starts fresh */
const _sa=ICH.setAppearance;if(_sa)ICH.setAppearance=function(p){const r=_sa.apply(this,arguments);if(p&&('autoCalm' in p||'lite' in p||'reduceMotion' in p)){bad=0;if(level)set(0,true);hush(3000);if(on())ICH.Motion.start()}return r};
later(3000);

/* ================= v1.21.2: nameplates on screen (phones and Lite mode: html.mo-smooth) =================
 * Nameplates on screen get .mo-vis and slide on the graphics card (css/motion.css), so they move all the time at almost no
 * cost. Each plate's slide is written with its own fixed distance (np-s-<id>), because a slide computed from a CSS variable
 * can't always be handed to the graphics card. Decorations and Winterfest name styles in lists still move when you point at
 * or tap the row (they redraw every frame; measured on a slowed-down Chromebook, six gold names alone kept it 90% busy).
 * On profile cards, in the shop and in pickers they always move. */
const smooth=()=>!H.classList.contains('reduce-motion')&&!H.classList.contains('anim-still')&&(H.classList.contains('lite')||matchMedia('(hover: none)').matches);
/* v1.21.3: the sliding nameplates are on for EVERY device (a computer with a mouse too: they only moved there when you pointed
   at a row). They cost almost nothing, so only Reduce Motion and the watchdog's last step turn them off. */
const plates=()=>!H.classList.contains('reduce-motion')&&!H.classList.contains('anim-still');
const vis=new Set();let pend=0,scrolling=0;
const io='IntersectionObserver' in window?new IntersectionObserver(es=>{es.forEach(e=>{const t=e.target;if(e.isIntersecting){vis.add(t);if(!scrolling)t.classList.add('mo-vis')}else{vis.delete(t);t.classList.remove('mo-vis')}})},{rootMargin:'40px 0px'}):null;
function soon(){if(!pend)pend=requestAnimationFrame(()=>{pend=0;if(!scrolling)pick()})}
const slides=new Set();let slideCss=null;
function slideFor(el){const m=/(?:^|\s)npbg-([a-z0-9_-]+)/.exec(el.className);if(!m||slides.has(m[1]))return;slides.add(m[1]);
  const w=parseFloat(getComputedStyle(el).getPropertyValue('--np-w'))||400;
  if(!slideCss){slideCss=document.createElement('style');slideCss.id='np-slides';document.head.appendChild(slideCss)}
  slideCss.textContent+='@keyframes np-s-'+m[1]+'{from{transform:translate3d(0,0,0)}to{transform:translate3d(-'+w+'px,0,0)}}html.mo-np .npbg-'+m[1]+'>.npm>b{animation-name:np-s-'+m[1]+'}\n'}
function watch(){if(!io)return;document.querySelectorAll('.npbg:not([data-mo])').forEach(el=>{el.setAttribute('data-mo','');slideFor(el);io.observe(el)})}
function pick(){H.classList.toggle('mo-smooth',smooth());H.classList.toggle('mo-np',plates());vis.forEach(el=>{if(!el.isConnected){vis.delete(el);return}if(!el.classList.contains('mo-vis'))el.classList.add('mo-vis')})}
/* while you scroll, the plates in that list hold still and rows coming into view wait until it stops (200 ms): scrolling
   stays as smooth as with no animations. Only the moving plates get .mo-hold, so starting and stopping restyles a handful of
   small elements, never the whole list. The list itself gets .mo-scroll, which only the hover code reads. */
let scEl=null;const held=new Set();
function hold(on){if(on){vis.forEach(el=>{if(el.isConnected&&el.classList.contains('mo-vis')){el.classList.add('mo-hold');held.add(el)}})}
  else{held.forEach(el=>el.classList.remove('mo-hold'));held.clear()}}
document.addEventListener('scroll',e=>{if(!H.classList.contains('mo-np'))return;const el=e.target&&e.target.nodeType===1?e.target:null;
  if(!scrolling)hold(true);if(el!==scEl){if(scEl)scEl.classList.remove('mo-scroll');scEl=el;if(el)el.classList.add('mo-scroll')}
  clearTimeout(scrolling);scrolling=setTimeout(()=>{scrolling=0;if(scEl)scEl.classList.remove('mo-scroll');scEl=null;hold(false);soon()},200)},{capture:true,passive:true});
/* new rows (a channel opened, messages arrived, the member list scrolled in more) */
let scanP=0;const mo=new MutationObserver(()=>{if(scanP)return;scanP=requestAnimationFrame(()=>{scanP=0;watch();soon()})});
const boot=()=>{H.classList.toggle('mo-smooth',smooth());H.classList.toggle('mo-np',plates());mo.observe(document.body,{childList:true,subtree:true});watch();soon()};
if(document.body)boot();else document.addEventListener('DOMContentLoaded',boot);
addEventListener('ich-motion',soon);addEventListener('ich-away',soon);document.addEventListener('visibilitychange',soon);
try{matchMedia('(hover: none)').addEventListener('change',soon)}catch(_){}
new MutationObserver(()=>{if(H.classList.contains('mo-smooth')!==smooth()||H.classList.contains('mo-np')!==plates())soon()}).observe(H,{attributes:true,attributeFilter:['class']});
/* ================= v1.21.2: decorations step at 20 frames a second on phones and Lite mode =================
 * A moving decoration is a little drawing whose parts each animate (a lights ring has dozens of bulbs). Every frame the
 * browser restyles and redraws all of them, which on a Chromebook cost more than everything else on a profile card together.
 * Here each live decoration's animations are taken over and moved forward 20 times a second (15 after the watchdog's first
 * step) instead of 60: the same motion at the same speed, about a third of the work. Hidden tabs, "away", scrolling (.mo-hold),
 * Reduce Motion and the watchdog's last step hold them still. Desktop with a mouse keeps normal 60 fps animations. */
const deco=new Map();let dRaf=0,dLast=0;
const dStill=sp=>document.hidden||ICH.away||H.classList.contains('anim-still')||H.classList.contains('reduce-motion')||!!sp.closest('.mo-hold');
function dCollect(){if(!H.classList.contains('mo-smooth')||false){dRelease();return}
  document.querySelectorAll('.deco.svgd>svg').forEach(sv=>{const sp=sv.parentNode,o=deco.get(sp);if(o&&o.sv===sv)return;
    let an=[];try{an=sv.getAnimations?sv.getAnimations({subtree:true}):[]}catch(_){}if(!an.length)return;
    an.forEach(a=>{try{a.pause()}catch(_){}});deco.set(sp,{sv,an})});
  if(deco.size&&!dRaf)dRaf=requestAnimationFrame(dFrame)}
function dFrame(ts){dRaf=0;if(!H.classList.contains('mo-smooth')){dRelease();return}
  const gap=H.classList.contains('anim-calm')||H.classList.contains('lite')?66:50;   /* 15 a second on Lite, 20 on phones */
  if(ts-dLast>=gap){const dt=dLast?Math.min(ts-dLast,200):gap;dLast=ts;
    deco.forEach((o,sp)=>{if(!sp.isConnected||o.sv.parentNode!==sp){deco.delete(sp);return}if(dStill(sp))return;
      o.an.forEach(a=>{try{a.currentTime=(a.currentTime||0)+dt}catch(_){}})})}
  if(deco.size)dRaf=requestAnimationFrame(dFrame)}
/* back to normal animations (Lite mode switched off on a desktop): fresh drawings pick up the page's own animation rules */
function dRelease(){if(!deco.size)return;deco.forEach((o,sp)=>{if(sp.isConnected&&o.sv.parentNode===sp)sp.innerHTML=sp.innerHTML});deco.clear()}
{let dP=0;new MutationObserver(()=>{if(dP)return;dP=requestAnimationFrame(()=>{dP=0;dCollect()})}).observe(document.documentElement,{childList:true,subtree:true});}
addEventListener('ich-motion',dCollect);new MutationObserver(dCollect).observe(H,{attributes:true,attributeFilter:['class']});
ICH.Motion.decos=()=>deco.size;
ICH.Motion.budget=()=>({smooth:smooth(),visible:vis.size,plates:document.querySelectorAll('.npbg.mo-vis').length,decos:deco.size});
})();

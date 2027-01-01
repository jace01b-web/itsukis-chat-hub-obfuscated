/* js/features/motion.js - v1.21.2 smooth animations on Chromebooks, without lag.
 *
 * Lite mode (automatic on Chromebooks) used to switch every decorative animation off. Now it keeps them and runs them the
 * cheap way (css/motion.css): in chat and lists cosmetics move when you point at or tap that row, in profiles, pickers, the
 * shop and your own panel they always move, profile effects play at ~25 fps.
 *
 * The lag watchdog makes sure that never costs smoothness. Every few seconds it watches 2 s of frames (only while you're
 * looking at the page, not right after opening one).
 * v1.21.4: it judges STUTTER, not frame rate. A steady 30 fps (Opera GX's frame limiter, a 30 Hz screen, screen sharing in
 * Zoom/Discord, battery saver) is smooth, and used to count as "lag" (under 40 fps): three of those and every animation
 * stopped for the rest of the tab's life, even on a fast PC. Now a window is bad only when frames hitch (8%+ of them take
 * over 50 ms) or the page crawls under 20 fps. Three bad windows in a row step down:
 *   level 1  html.anim-calm   everything in lists holds still until hovered, the chat snowfall goes, effects ~25 fps
 *   level 2  html.anim-still  decorative animations stop - only if it's still crawling (under 12 fps) while calm
 * and it steps back UP after a run of good windows (3 at first; more each time it has to step down again soon after).
 * Nothing is kept after a reload. Settings > Appearance > "Stop lag automatically" turns the watchdog off, and "Turn them
 * back on" there resets it. The site's Reduced Motion switch still stops everything. */
(function(){
'use strict';
const ICH=window.ICH,H=document.documentElement,KEY='ich_anim_lvl',WIN=2000,STRIKES=3,HITCH=50,HITCHES=.08,CRAWL=20,STILL=12;
let calmN=0;/* v1.26.1: smooth windows in a row. Counting frames keeps the page drawing at 60 fps, so once it's clearly smooth it looks for 1 s every 9 s instead of 2 s every 7 */
let level=0,bad=0,good=0,needGood=3,upAt=0,quietUntil=performance.now()+8000,timer=0,running=false;
const on=()=>{try{return ICH.appearance().autoCalm!==false}catch(_){return true}};
function set(l,quiet){const was=level;level=Math.max(0,Math.min(2,l|0));H.classList.toggle('anim-calm',level>=1);H.classList.toggle('anim-still',level>=2);
  try{window.dispatchEvent(new CustomEvent('ich-motion',{detail:level}))}catch(_){}
  if(!quiet&&level>was)console.info('[ich] the page was stuttering, so animations were '+(level>1?'stopped':'calmed down')+' for now (they come back when it runs smoothly)');
  if(!quiet&&level<was)console.info('[ich] running smoothly again: animations '+(level?'calmed':'back on'))}
/* v1.21.4: the old saved level (it survived reloads in the same tab, so animations could stay off for days) is dropped */
try{sessionStorage.removeItem(KEY)}catch(_){}
/* opening a page, switching channels or loading lots of messages is busy for a moment: that isn't animation lag */
const hush=ms=>{quietUntil=Math.max(quietUntil,performance.now()+ms)};
addEventListener('hashchange',()=>hush(3000));addEventListener('resize',()=>hush(1500));
document.addEventListener('visibilitychange',()=>hush(2500));addEventListener('ich-away',e=>{if(!e.detail)hush(2500)});
const idle=()=>document.hidden||ICH.away||H.classList.contains('reduce-motion')||performance.now()<quietUntil;
function later(ms){clearTimeout(timer);timer=setTimeout(sample,ms)}
/* one 2 s window: is it stuttering? */
function judge(fps,long,n){return fps<CRAWL||(n>0&&long/n>=HITCHES)}
function sample(){timer=0;if(!on()){if(level)set(0,true);running=false;return}running=true;
  if(idle())return later(4000);
  let start=0,last=0,n=0,long=0;const f=ts=>{if(!start){start=last=ts;return requestAnimationFrame(f)}n++;if(ts-last>HITCH)long++;last=ts;
    if(ts-start<(calmN>=3?1000:WIN))return requestAnimationFrame(f);
    if(idle())return later(4000);   /* something else happened while we counted: don't judge this one */
    const fps=n*1000/(ts-start),isBad=judge(fps,long,n);ICH.Motion.last={fps:Math.round(fps),hitches:long,frames:n,bad:isBad,level};
    calmN=isBad?0:calmN+1;
    if(isBad){good=0;
      /* calm already, and still crawling: stop. Calm but only hitching: stay calm. */
      const want=level===0?1:(level===1&&fps<STILL?2:level);
      if(want>level&&++bad>=STRIKES){bad=0;if(want===1&&upAt&&performance.now()-upAt<120e3)needGood=Math.min(24,needGood*2);set(want)}}
    else{bad=Math.max(0,bad-1);
      /* stopped -> calm after 3 good windows; calm -> full needs more if it keeps flip-flopping */
      if(level>0&&++good>=(level===2?STRIKES:needGood)){good=0;if(level===1)upAt=performance.now();set(level-1)}}
    later(bad?1500:level?4000:calmN>=3?9000:7000)};
  requestAnimationFrame(f)}
ICH.Motion={level:()=>level,set:l=>set(l),reset(){bad=0;good=0;needGood=3;set(0,true);hush(4000);if(!running)later(4000)},
  start(){if(!running)later(1000)}};
if(ICH.actions)ICH.actions.motionReset=(el,e)=>{try{e&&e.preventDefault&&e.preventDefault()}catch(_){}ICH.Motion.reset();ICH.toast&&ICH.toast('Animations are back on','ok');ICH.render&&ICH.render()};
/* turning the switch back on (or Lite mode / Reduce Motion changing) starts fresh */
const _sa=ICH.setAppearance;if(_sa)ICH.setAppearance=function(p){const r=_sa.apply(this,arguments);if(p&&('autoCalm' in p||'lite' in p||'reduceMotion' in p||'motionSync' in p)){bad=0;if(level)set(0,true);hush(3000);if(on())ICH.Motion.start()}return r};
later(3000);

/* ================= v1.21.2: nameplates on screen (phones and Lite mode: html.mo-smooth) =================
 * Nameplates on screen get .mo-vis and slide on the graphics card (css/motion.css), so they move all the time at almost no
 * cost. Each plate's slide is written with its own fixed distance (np-s-<id>), because a slide computed from a CSS variable
 * can't always be handed to the graphics card. Decorations and Winterfest name styles in lists still move when you point at
 * or tap the row (they redraw every frame; measured on a slowed-down Chromebook, six gold names alone kept it 90% busy).
 * On profile cards, in the shop and in pickers they always move. */
const smooth=()=>!H.classList.contains('reduce-motion')&&!H.classList.contains('anim-still')&&(H.classList.contains('lite')||H.classList.contains('in-halcyon')||matchMedia('(hover: none)').matches);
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
/* v1.26: this used to ask for a new frame 60 times a second, all the time, even when no decoration was on screen or moving. One crown in
 * the chat kept the whole page redrawing (that was most of the lag left on Chromebooks). Now it runs on a timer, only while a decoration
 * really moves: on screen, and in chat and lists only in the row you point at. Otherwise it looks once a second and draws nothing. */
const deco=new Map();let dTim=0,dLast=0;const ROW='.msg,.mrow,.dmrow,.frow,.chrow';
const dSee='IntersectionObserver' in window?new IntersectionObserver(es=>{let on=false;es.forEach(e=>{const o=deco.get(e.target);if(o){o.see=e.isIntersecting;on=on||o.see}});if(on)dGo(0)}):null;
const dStill=(sp,o)=>{if(document.hidden||ICH.away||!o.see||H.classList.contains('anim-still')||H.classList.contains('reduce-motion')||sp.closest('.mo-hold'))return true;const r=sp.closest(ROW);return !!r&&!r.matches(':hover')};
function dDrop(sp){deco.delete(sp);if(dSee)dSee.unobserve(sp)}
function dCollect(){if(!H.classList.contains('mo-smooth')){dRelease();return}let n=0;
  document.querySelectorAll('.deco.svgd>svg:not(.deco-i)').forEach(sv=>{const sp=sv.parentNode,o=deco.get(sp);if(o&&o.sv===sv)return;
    let an=[];try{an=sv.getAnimations?sv.getAnimations({subtree:true}):[]}catch(_){}if(!an.length)return;
    an.forEach(a=>{try{a.pause()}catch(_){}});deco.set(sp,{sv,an,see:!dSee});n++;if(dSee)dSee.observe(sp)});
  if(n)dGo(0)}
function dGo(ms){if(dTim&&ms)return;clearTimeout(dTim);dTim=setTimeout(dFrame,ms)}
function dFrame(){dTim=0;if(!H.classList.contains('mo-smooth')){dRelease();return}
  const gap=H.classList.contains('anim-calm')||H.classList.contains('lite')?66:50,now=performance.now(),dt=dLast?Math.min(now-dLast,200):gap;let any=false;   /* 15 a second on Lite, 20 on phones */
  deco.forEach((o,sp)=>{if(!sp.isConnected||o.sv.parentNode!==sp){dDrop(sp);return}if(dStill(sp,o))return;any=true;
    o.an.forEach(a=>{try{a.currentTime=(a.currentTime||0)+dt}catch(_){}})});
  dLast=any?now:0;if(deco.size&&!document.hidden)dGo(any?gap:1000)}
document.addEventListener('pointerover',e=>{if(deco.size&&e.target.closest&&e.target.closest(ROW))dGo(0)},{passive:true});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&deco.size)dGo(0)});
/* back to normal animations (Lite mode switched off on a desktop): fresh drawings pick up the page's own animation rules */
function dRelease(){if(!deco.size)return;deco.forEach((o,sp)=>{if(sp.isConnected&&o.sv.parentNode===sp)sp.innerHTML=sp.innerHTML});[...deco.keys()].forEach(dDrop)}
{let dP=0;new MutationObserver(()=>{if(dP)return;dP=requestAnimationFrame(()=>{dP=0;dCollect()})}).observe(document.documentElement,{childList:true,subtree:true});}
addEventListener('ich-motion',dCollect);new MutationObserver(dCollect).observe(H,{attributes:true,attributeFilter:['class']});
ICH.Motion.decos=()=>deco.size;
ICH.Motion.budget=()=>({smooth:smooth(),visible:vis.size,plates:document.querySelectorAll('.npbg.mo-vis').length,decos:deco.size});
})();

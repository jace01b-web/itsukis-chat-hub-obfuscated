/* js/ui/fx.js - profile effects (v1.2). One small <canvas> particle layer per `.fx.fx-<id>` element, clipped to
 * its card. A single shared requestAnimationFrame loop drives every visible layer; layers that are off-screen
 * (IntersectionObserver) or detached are skipped, and under reduced motion each layer paints ONE static frame.
 * All art is original and procedural. Add an effect by adding an entry to E (init / step / draw). */
(function(){
'use strict';
const ICH=window.ICH;
const TAU=Math.PI*2,R=(a,b)=>a+Math.random()*(b-a),pick=a=>a[Math.floor(Math.random()*a.length)];
/* v1.21.2: Lite mode (Chromebooks) plays effects too, just at ~25 fps on a 1x canvas; only the lag watchdog's last step
   (html.anim-still, js/features/motion.js) or Reduce Motion holds them still. */
const HC=document.documentElement.classList,reduced=()=>HC.contains('reduce-motion')||HC.contains('anim-still')||matchMedia('(prefers-reduced-motion: reduce)').matches,
  cheap=()=>HC.contains('lite')||HC.contains('anim-calm')||HC.contains('mo-smooth'),
  /* v1.21.2: a profile you have open (popout, full profile, DM side panel, shop preview) keeps its effect playing on phones and
     Chromebooks instead of stopping after 10 s, at most 2 at a time; anything else plays 10 s, like Discord */
  KEEP='.popout,.fullprofile,.dmside,.lp,.ed3,.esec-b',keepOk=()=>HC.contains('mo-smooth')&&!HC.contains('anim-calm');
/* cached soft glow sprites */
const SPR={};
function glow(color,size){const k=color+size;if(SPR[k])return SPR[k];const c=document.createElement('canvas');c.width=c.height=size*2;const x=c.getContext('2d'),g=x.createRadialGradient(size,size,0,size,size,size);
  g.addColorStop(0,color);g.addColorStop(.25,color);g.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g;x.fillRect(0,0,size*2,size*2);return SPR[k]=c}
function star4(x,c,cx,cy,r,a){x.save();x.globalAlpha=a;x.translate(cx,cy);x.fillStyle=c;x.beginPath();x.moveTo(0,-r);x.quadraticCurveTo(r*.12,-r*.12,r,0);x.quadraticCurveTo(r*.12,r*.12,0,r);x.quadraticCurveTo(-r*.12,r*.12,-r,0);x.quadraticCurveTo(-r*.12,-r*.12,0,-r);x.fill();x.restore()}
/* v1.3: sparse, Discord-like: few well-drawn particles, weighted to the card edges (see .fx mask in CSS) */
/* v1.21.2: phones and Lite mode draw ~60% as many particles (still at least 5) */
const dens=(w,h,per)=>Math.max(5,Math.min(40,Math.round(w*h/(per*2.6)*(cheap()?.6:1))));
const E={
  sparkle:{/* Stardust: twinkling four-point stars drifting upward */
    init(s){s.p=Array.from({length:dens(s.w,s.h,2600)},()=>({x:R(0,s.w),y:R(0,s.h),r:R(1.5,4.2),ph:R(0,TAU),sp:R(.6,1.6),v:R(4,10),c:pick(['#ffffff','#ffd6f5','#fff1b8','#cfe3ff'])}))},
    step(s,dt,t){s.p.forEach(p=>{p.y-=p.v*dt;if(p.y<-6){p.y=s.h+6;p.x=R(0,s.w)}})},
    draw(x,s,t){s.p.forEach(p=>{const a=.25+.75*Math.max(0,Math.sin(t*p.sp+p.ph));x.globalAlpha=a*.6;x.drawImage(glow(p.c,8),p.x-8,p.y-8);star4(x,p.c,p.x,p.y,p.r*(.6+.5*a),a)})}},
  shooting:{/* Shooting Stars: still sky + occasional streaks with long tails */
    init(s){s.st=Array.from({length:dens(s.w,s.h,1800)},()=>({x:R(0,s.w),y:R(0,s.h*.8),r:R(.4,1.3),ph:R(0,TAU)}));s.m=[];s.next=.4},
    step(s,dt){s.next-=dt;if(s.next<=0){s.next=R(1.2,2.8);const ang=R(2.45,2.75),sp=R(260,420);s.m.push({x:R(s.w*.3,s.w*1.1),y:R(-20,s.h*.35),vx:Math.cos(ang)*sp,vy:Math.sin(ang)*sp*-1*-1,life:0,max:R(.8,1.3),len:R(60,120)})}
      s.m.forEach(m=>{m.x+=m.vx*dt;m.y+=Math.abs(m.vy)*dt;m.life+=dt});s.m=s.m.filter(m=>m.life<m.max)},
    draw(x,s,t){x.fillStyle='#fff';s.st.forEach(p=>{x.globalAlpha=.3+.4*Math.abs(Math.sin(t*.8+p.ph));x.beginPath();x.arc(p.x,p.y,p.r,0,TAU);x.fill()});
      s.m.forEach(m=>{const a=Math.sin(Math.PI*m.life/m.max),n=Math.hypot(m.vx,m.vy),ux=m.vx/n,uy=Math.abs(m.vy)/n,tx=m.x-ux*m.len,ty=m.y-uy*m.len,g=x.createLinearGradient(m.x,m.y,tx,ty);
        g.addColorStop(0,'rgba(255,255,255,'+a+')');g.addColorStop(.3,'rgba(170,200,255,'+a*.5+')');g.addColorStop(1,'rgba(120,150,255,0)');x.globalAlpha=1;x.strokeStyle=g;x.lineWidth=2;x.lineCap='round';x.beginPath();x.moveTo(m.x,m.y);x.lineTo(tx,ty);x.stroke();
        x.globalAlpha=a;x.drawImage(glow('#ffffff',7),m.x-7,m.y-7)})}},
  embers:{/* Rising Embers: sparks float up from the bottom edge, wobbling and cooling */
    init(s){s.p=Array.from({length:dens(s.w,s.h,2200)},()=>E.embers.spawn(s,true))},
    spawn(s,any){return {x:R(0,s.w),y:any?R(0,s.h):s.h+R(0,20),v:R(18,42),r:R(1,2.6),ph:R(0,TAU),life:0,max:R(3,6)}},
    step(s,dt,t){s.p.forEach((p,i)=>{p.y-=p.v*dt;p.x+=Math.sin(t*2+p.ph)*12*dt;p.life+=dt;if(p.y<-8||p.life>p.max)s.p[i]=E.embers.spawn(s)})},
    draw(x,s){
      s.p.forEach(p=>{const k=1-p.life/p.max;x.globalAlpha=Math.max(0,k);x.drawImage(glow(k>.5?'#ffb347':'#ff5a1f',10),p.x-10,p.y-10);x.fillStyle='#fff3c4';x.beginPath();x.arc(p.x,p.y,p.r*.6,0,TAU);x.fill()})}},
  snow:{/* First Snow: layered flakes with depth (size, speed, blur) and gentle sway */
    init(s){s.p=Array.from({length:dens(s.w,s.h,1500)},()=>({x:R(0,s.w),y:R(0,s.h),z:R(.3,1),ph:R(0,TAU)}))},
    step(s,dt,t){s.p.forEach(p=>{p.y+=(10+28*p.z)*dt;p.x+=Math.sin(t*.9+p.ph)*10*p.z*dt;if(p.y>s.h+4){p.y=-4;p.x=R(0,s.w)}})},
    draw(x,s){s.p.forEach(p=>{x.globalAlpha=.35+.6*p.z;const sz=2+5*p.z;x.drawImage(glow('#ffffff',sz),p.x-sz,p.y-sz)})}},
  rain:{/* Neon Rain: slanted cyan / magenta streaks with tiny splashes */
    init(s){s.p=Array.from({length:dens(s.w,s.h,900)},()=>E.rain.spawn(s,true));s.sp=[]},
    spawn(s,any){return {x:R(-40,s.w),y:any?R(0,s.h):R(-60,-10),v:R(320,520),l:R(10,22),c:Math.random()<.7?'0,240,255':'255,60,200'}},
    step(s,dt){s.p.forEach((p,i)=>{p.y+=p.v*dt;p.x+=p.v*.18*dt;if(p.y>s.h){if(Math.random()<.35)s.sp.push({x:p.x,y:s.h-2,life:0,c:p.c});s.p[i]=E.rain.spawn(s)}});s.sp.forEach(q=>q.life+=dt);s.sp=s.sp.filter(q=>q.life<.3)},
    draw(x,s){
      x.lineCap='round';s.p.forEach(p=>{x.strokeStyle='rgba('+p.c+',.45)';x.lineWidth=1;x.beginPath();x.moveTo(p.x,p.y);x.lineTo(p.x-p.l*.18,p.y-p.l);x.stroke()});
      s.sp.forEach(q=>{x.globalAlpha=1-q.life/.3;x.strokeStyle='rgba('+q.c+',.8)';x.beginPath();x.ellipse(q.x,q.y,2+q.life*30,1+q.life*6,0,Math.PI,TAU);x.stroke()})}},
  petals:{/* Sakura Fall: tumbling petals with sway and spin */
    init(s){s.p=Array.from({length:dens(s.w,s.h,3200)},()=>E.petals.spawn(s,true))},
    spawn(s,any){return {x:R(-20,s.w),y:any?R(0,s.h):-10,v:R(16,34),r:R(3.5,6.5),rot:R(0,TAU),vr:R(-2,2),ph:R(0,TAU),c:pick(['#ffb7d5','#ff9ec7','#ffd1e3','#ffc0da'])}},
    step(s,dt,t){s.p.forEach((p,i)=>{p.y+=p.v*dt;p.x+=(Math.sin(t*1.2+p.ph)*22+10)*dt;p.rot+=p.vr*dt;if(p.y>s.h+10||p.x>s.w+20)s.p[i]=E.petals.spawn(s)})},
    draw(x,s,t){s.p.forEach(p=>{x.save();x.translate(p.x,p.y);x.rotate(p.rot);x.scale(1,.55+.45*Math.abs(Math.sin(t*2+p.ph)));x.globalAlpha=.9;x.fillStyle=p.c;x.beginPath();
      x.moveTo(0,-p.r);x.bezierCurveTo(p.r,-p.r,p.r,p.r*.6,0,p.r);x.bezierCurveTo(-p.r,p.r*.6,-p.r,-p.r,0,-p.r);x.fill();x.fillStyle='rgba(255,255,255,.45)';x.beginPath();x.ellipse(0,-p.r*.2,p.r*.25,p.r*.5,0,0,TAU);x.fill();x.restore()})}},
  fireflies:{/* Fireflies: warm dots wandering on smooth paths, pulsing */
    init(s){s.p=Array.from({length:Math.max(8,Math.round(dens(s.w,s.h,4200)))},()=>({cx:R(0,s.w),cy:R(s.h*.2,s.h),ax:R(10,40),ay:R(8,30),fx:R(.15,.45),fy:R(.2,.5),ph:R(0,TAU),pp:R(.8,1.8)}))},
    step(){},
    draw(x,s,t){s.p.forEach(p=>{const px=p.cx+Math.sin(t*p.fx+p.ph)*p.ax,py=p.cy+Math.cos(t*p.fy+p.ph*1.3)*p.ay,a=.25+.75*Math.pow(Math.max(0,Math.sin(t*p.pp+p.ph)),2);
      x.globalAlpha=a;x.drawImage(glow('#d9ff6b',14),px-14,py-14);x.fillStyle='#fbffd6';x.beginPath();x.arc(px,py,1.6,0,TAU);x.fill()})}},
  moon:{/* Moonlit: glowing crescent with halo and slow twinkles */
    init(s){s.st=Array.from({length:dens(s.w,s.h,2000)},()=>({x:R(0,s.w),y:R(0,s.h*.7),r:R(.5,1.4),ph:R(0,TAU),sp:R(.4,1.2)}))},
    step(){},
    draw(x,s,t){const mx=s.w*.84,my=Math.min(48,s.h*.16),mr=Math.max(12,Math.min(26,s.w*.06));
      const g=x.createRadialGradient(mx,my,mr*.5,mx,my,mr*4.5);g.addColorStop(0,'rgba(190,220,255,.22)');g.addColorStop(1,'rgba(190,220,255,0)');x.globalAlpha=1;x.fillStyle=g;x.fillRect(0,0,s.w,s.h);
      x.fillStyle='#eaf4ff';x.beginPath();x.arc(mx,my,mr,0,TAU);x.fill();x.globalCompositeOperation='destination-out';x.beginPath();x.arc(mx-mr*.45,my-mr*.2,mr*.92,0,TAU);x.fill();x.globalCompositeOperation='source-over';
      x.fillStyle='#fff';s.st.forEach(p=>{x.globalAlpha=.2+.6*Math.abs(Math.sin(t*p.sp+p.ph));x.beginPath();x.arc(p.x,p.y,p.r,0,TAU);x.fill()})}},
  bubbles:{/* Deep Sea: rising bubbles with highlights under soft light rays */
    init(s){s.p=Array.from({length:dens(s.w,s.h,3000)},()=>E.bubbles.spawn(s,true))},
    spawn(s,any){return {x:R(0,s.w),y:any?R(0,s.h):s.h+R(5,30),r:R(2,7),v:R(14,36),ph:R(0,TAU)}},
    step(s,dt,t){s.p.forEach((p,i)=>{p.y-=p.v*dt;p.x+=Math.sin(t*1.6+p.ph)*8*dt;if(p.y<-10)s.p[i]=E.bubbles.spawn(s)})},
    draw(x,s,t){
      s.p.forEach(p=>{x.globalAlpha=.75;x.strokeStyle='rgba(200,240,255,.8)';x.lineWidth=1;x.beginPath();x.arc(p.x,p.y,p.r,0,TAU);x.stroke();x.fillStyle='rgba(200,240,255,.12)';x.fill();x.fillStyle='rgba(255,255,255,.9)';x.beginPath();x.arc(p.x-p.r*.35,p.y-p.r*.35,p.r*.25,0,TAU);x.fill()})}},
};
const live=new Set();let raf=0,last=0;
const io='IntersectionObserver' in window?new IntersectionObserver(es=>es.forEach(e=>{const s=e.target.__fx;if(s){s.vis=e.isIntersecting;if(s.vis)kick()}}),{threshold:0}):null;
function idOf(el){const m=/(?:^|\s)fx-([a-z]+)/.exec(el.className);return m&&m[1]}
function size(s){const w=Math.max(1,s.el.clientWidth),h=Math.max(1,s.el.clientHeight);if(w===s.w&&h===s.h)return false;const d=Math.min(cheap()?1:2,window.devicePixelRatio||1);
  s.w=w;s.h=h;s.c.width=Math.round(w*d);s.c.height=Math.round(h*d);s.c.style.width=w+'px';s.c.style.height=h+'px';s.x.setTransform(d,0,0,d,0,0);return true}
function bind(el){const id=idOf(el),def=E[id];if(!def||el.__fx)return;
  const c=document.createElement('canvas');c.className='fx-canvas';c.setAttribute('aria-hidden','true');el.appendChild(c);
  const s={el,c,x:c.getContext('2d'),def,id,w:0,h:0,t:R(0,10),vis:!io,until:performance.now()+PLAY,keep:!!el.closest(KEEP),cost:0,n:0,skip:0};el.__fx=s;size(s);def.init(s);el.dataset.fxReady=id;live.add(s);io&&io.observe(el);
  /* v1.19.4: like Discord, an effect plays for a while when the profile shows up, then holds still until you hover the card */
  {const host=el.closest('.pcard,.fp-left,.dmside,.np-sample,.lp,.pick')||el,again=()=>{if(s.heavy)return;s.until=performance.now()+PLAY;kick()};host.addEventListener('pointerenter',again);host.addEventListener('pointerdown',again,{passive:true})}
  if(reduced()){paint(s,0);el.dataset.fxStatic='1'}else kick()}
function paint(s,dt){if(size(s))s.def.init(s);s.t+=dt;s.def.step(s,dt,s.t);s.x.setTransform(s.x.getTransform());s.x.clearRect(0,0,s.w,s.h);s.x.globalAlpha=1;s.x.globalCompositeOperation='source-over';s.def.draw(s.x,s,s.t);s.x.globalAlpha=1}
const PLAY=10000;let lastP=0;function loop(ts){raf=0;if(last&&ts-lastP<(cheap()?38:30)&&!reduced()){raf=requestAnimationFrame(loop);return}lastP=ts;const dt=Math.min(.1,last?(ts-last)/1000:.016);last=ts;if(reduced()){live.forEach(s=>{if(!s.el.dataset.fxStatic){paint(s,0);s.el.dataset.fxStatic='1'}});last=0;return}
  let any=false,kept=0;live.forEach(s=>{if(!s.el.isConnected){live.delete(s);io&&io.unobserve(s.el);return}
    if(s.keep&&s.vis&&!s.heavy&&keepOk()&&kept<2){kept++;s.until=ts+PLAY}
    if(!s.vis||document.hidden||ICH.away||ts>s.until)return;delete s.el.dataset.fxStatic;any=true;
    /* v1.21.2: each effect times itself. Over ~6 ms a frame (3.5 ms on phones / Lite) it draws every other frame; over ~14 ms
       (10 ms) it stops on a still frame (until the page is reloaded) rather than slow the site down */
    if(s.slow&&(s.skip=(s.skip+1)%2))return;
    const t0=performance.now();paint(s,s.slow?dt*2:dt);const c=performance.now()-t0;s.cost=s.n?s.cost*.9+c*.1:c;
    if(++s.n>20){const lo=cheap()?3.5:6,hi=cheap()?10:14;if(s.cost>hi){s.heavy=1;s.until=0;s.el.dataset.fxStatic='1'}else if(s.cost>lo)s.slow=1}});
  if(any)raf=requestAnimationFrame(loop);else last=0}
function kick(){if(!raf&&!reduced())raf=requestAnimationFrame(loop)}
function scan(root){(root||document).querySelectorAll('.fx').forEach(bind)}
let pend=0;const mo=new MutationObserver(()=>{if(pend)return;pend=requestAnimationFrame(()=>{pend=0;scan();kick()})});
document.addEventListener('DOMContentLoaded',()=>{mo.observe(document.body,{childList:true,subtree:true});scan()});
document.addEventListener('visibilitychange',kick);window.addEventListener('ich-away',e=>{if(!e.detail)kick()});
ICH.FX={effects:Object.keys(E),scan,kick,count:()=>live.size,
  /* v1.12: event effects (js/ui/xmas-art.js) are added here with the same helpers */
  add(id,def){E[id]=def;ICH.FX.effects=Object.keys(E)},h:{TAU,R,pick,glow,star4,dens,reduced}};
})();

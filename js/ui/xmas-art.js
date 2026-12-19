/* js/ui/xmas-art.js - Winterfest 2026 artwork (v1.12). All original, drawn in code in the same ink-outline + flat colour
 * style as decos.js: 6 avatar decorations, 3 profile effects, the event emoji pack and the snowflake badges. It also puts
 * the event items into the catalog (marked event:'wf26', so the shop never lists them and the profile editor only shows
 * them once you own them). Nameplates, name styles, the frame and the chat bubble are CSS (css/xmas.css). */
(function(){
'use strict';
const ICH=window.ICH,X=ICH.XMAS;if(!X||!ICH.Decos||!ICH.Decos.add)return;
const {W,K,pt,f,star}=ICH.Decos.h;
const RED='#c8102e',RED2='#e5394d',GREEN='#1f6b3a',GREEN2='#2f8a4f',GOLD='#e6b422',GOLD2='#a8790c',BROWN='#8a5a2b',GINGER='#b86a2c';

/* ---------------- avatar decorations (viewBox 120; the avatar is the r=50 circle in the middle) ---------------- */
const hollyLeaf=(x,y,rot,s)=>'<g transform="translate('+f(x)+' '+f(y)+') rotate('+f(rot)+') scale('+(s||1)+')"><path d="M0 0C3-4 5-6 7-4L9-7C10-5 12-5 14-6L15-3C17-3 19-3 22 0C19 3 17 3 15 3L14 6C12 5 10 5 9 7L7 4C5 6 3 4 0 0Z" fill="'+GREEN+'" stroke="'+K+'" stroke-width="1.3" stroke-linejoin="round"/><path d="M2 0H19" stroke="#7fd19b" stroke-width=".8" stroke-linecap="round"/></g>';
const berry=(x,y,r,d)=>'<g class="xb" style="animation-delay:'+(d||0)+'s"><circle cx="'+f(x)+'" cy="'+f(y)+'" r="'+r+'" fill="'+RED+'" stroke="'+K+'" stroke-width=".9"/><circle cx="'+f(x-r*.35)+'" cy="'+f(y-r*.35)+'" r="'+f(r*.3)+'" fill="'+W+'"/></g>';
const bow=(x,y,s)=>'<g transform="translate('+f(x)+' '+f(y)+') scale('+(s||1)+')"><path d="M-2 2L-7 12L-3 11L-1 14ZM2 2L7 12L3 11L1 14Z" fill="'+RED+'" stroke="'+K+'" stroke-width="1.1" stroke-linejoin="round"/><path d="M0 0C-4-6-12-6-11 0C-10 5-4 3 0 0ZM0 0C4-6 12-6 11 0C10 5 4 3 0 0Z" fill="'+RED2+'" stroke="'+K+'" stroke-width="1.2" stroke-linejoin="round"/><circle r="2.6" fill="'+RED+'" stroke="'+K+'" stroke-width="1.1"/></g>';
const DECO={
  /* Holly Crown: holly leaves across the top, berry clusters that glow */
  wfholly(){let s='<path d="M10 58A50 50 0 0 1 110 58" fill="none" stroke="'+K+'" stroke-width="5" stroke-linecap="round"/><path d="M10 58A50 50 0 0 1 110 58" fill="none" stroke="'+GREEN2+'" stroke-width="2" stroke-linecap="round"/>';
    /* leaves lie along the band in pairs, pointing outwards a little, so it reads as a crown and not a scatter */
    for(let a=-172,i=0;a<=-8;a+=11,i++){const [x,y]=pt(51,a);s+=hollyLeaf(x,y,a+(i%2?-38:-142),.62)}
    [-145,-90,-35].forEach((a,i)=>{const [x,y]=pt(54,a);s+=berry(x-2.8,y+.6,3.2,i*.4)+berry(x+2.8,y+.6,3,i*.4+.2)+berry(x,y-3.6,3,i*.4+.4)});
    return s+star(14,24,4.5)+star(108,30,3.5)},
  /* Gingerbread Pal: peeks in at the bottom right and waves */
  wfginger(){const iceLine=(d)=>'<path d="'+d+'" fill="none" stroke="'+W+'" stroke-width="1.4" stroke-linecap="round"/>';
    return '<g transform="translate(97 94)">'+
      '<g class="xwave"><path d="M7-7L16-14Q20-15 19-11L10-2Z" fill="'+GINGER+'" stroke="'+K+'" stroke-width="1.4" stroke-linejoin="round"/>'+iceLine('M14-12.5L17.5-12.2')+'</g>'+
      '<path d="M-7-7L-16-4Q-19-2-16 0L-7 1Z" fill="'+GINGER+'" stroke="'+K+'" stroke-width="1.4" stroke-linejoin="round"/>'+iceLine('M-16.5-3L-16.2 0')+
      '<path d="M-8-8Q0-11 8-8L8 4L11 16Q10 20 6 18L0 9L-6 18Q-10 20-11 16L-8 4Z" fill="'+GINGER+'" stroke="'+K+'" stroke-width="1.5" stroke-linejoin="round"/>'+
      iceLine('M-9.5 15.5Q-8 17.5-6.5 16')+iceLine('M6.5 16Q8 17.5 9.5 15.5')+
      '<circle cx="0" cy="-16" r="9" fill="'+GINGER+'" stroke="'+K+'" stroke-width="1.5"/>'+
      '<circle cx="-3.2" cy="-17.5" r="1.4" fill="'+K+'"/><circle cx="3.2" cy="-17.5" r="1.4" fill="'+K+'"/>'+iceLine('M-3.5-12.5Q0-9.5 3.5-12.5')+
      '<circle cx="0" cy="-3" r="1.6" fill="'+RED+'" stroke="'+K+'" stroke-width=".6"/><circle cx="0" cy="2.4" r="1.6" fill="#2fb36a" stroke="'+K+'" stroke-width=".6"/></g>'},
  /* Snow Globe: your avatar under glass, snow drifting down */
  wfglobe(){let fl='';[[30,30,1.6,0],[48,20,1.2,.7],[78,24,1.5,1.4],[92,40,1.1,.3],[24,52,1.2,1.9],[66,36,1.3,2.4],[100,60,1.4,1.1],[40,44,1,2.8],[84,52,1.1,.9],[56,28,1.4,1.7]].forEach(([x,y,r,d])=>{fl+='<circle class="xfall" style="animation-delay:-'+d+'s" cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+W+'" stroke="'+K+'" stroke-width=".5"/>'});
    return '<circle cx="60" cy="57" r="56" fill="rgba(190,225,255,.07)" stroke="'+K+'" stroke-width="3.6"/><circle cx="60" cy="57" r="56" fill="none" stroke="#dff1ff" stroke-opacity=".85" stroke-width="1.6"/>'+
      '<path d="M22 30A44 44 0 0 1 48 13" fill="none" stroke="'+W+'" stroke-opacity=".8" stroke-width="3" stroke-linecap="round"/><path d="M18 42A46 46 0 0 1 20 37" fill="none" stroke="'+W+'" stroke-opacity=".7" stroke-width="3" stroke-linecap="round"/>'+fl+
      '<path d="M28 104H92L99 119H21Z" fill="#3a2316" stroke="'+K+'" stroke-width="1.8" stroke-linejoin="round"/><path d="M26 108H94" stroke="'+GOLD+'" stroke-width="2.4"/><path d="M50 113H70" stroke="'+GOLD+'" stroke-width="1.4" stroke-linecap="round"/>'},
  /* Reindeer Antlers: antlers on top, a jingle bell collar */
  wfantlers(){const antler='<path d="M40 22C32 12 27 5 21-5M33 13C27 11 20 12 15 8M28 6C30 0 31-4 31-9M24 1C20-2 17-2 13-5" fill="none" stroke="'+K+'" stroke-width="6.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M40 22C32 12 27 5 21-5M33 13C27 11 20 12 15 8M28 6C30 0 31-4 31-9M24 1C20-2 17-2 13-5" fill="none" stroke="'+BROWN+'" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>'+
      '<path d="M30 30C22 27 16 30 14 34C20 37 27 36 32 33Z" fill="'+BROWN+'" stroke="'+K+'" stroke-width="1.4" stroke-linejoin="round"/><path d="M28 32C23 31 19 32 17 34" stroke="#d9a877" stroke-width="1.2" fill="none" stroke-linecap="round"/>';
    return antler+'<g transform="translate(120 0) scale(-1 1)">'+antler+'</g>'+
      '<path d="M22 92A50 50 0 0 0 98 92" fill="none" stroke="'+K+'" stroke-width="8" stroke-linecap="round"/><path d="M22 92A50 50 0 0 0 98 92" fill="none" stroke="'+RED+'" stroke-width="4.6" stroke-linecap="round"/>'+
      '<g class="xswing"><circle cx="60" cy="111" r="6.5" fill="'+GOLD+'" stroke="'+K+'" stroke-width="1.5"/><path d="M54 111H66" stroke="'+GOLD2+'" stroke-width="1.2"/><circle cx="60" cy="114" r="1.3" fill="'+K+'"/><circle cx="57.6" cy="108.6" r="1.4" fill="'+W+'" opacity=".8"/></g>'},
  /* Aurora Wreath: an evergreen wreath under polar light */
  wfwreath(){let n='';for(let a=0;a<360;a+=9){const [x1,y1]=pt(47,a+4),[x2,y2]=pt(59,a-4),[x3,y3]=pt(53,a);n+='<path d="M'+f(x1)+' '+f(y1)+'L'+f(x3)+' '+f(y3)+'L'+f(x2)+' '+f(y2)+'" fill="none" stroke="'+(a%18?GREEN2:GREEN)+'" stroke-width="3" stroke-linecap="round"/>'}
    let d='';[20,75,130,200,250,320].forEach((a,i)=>{const [x,y]=pt(54,a);d+='<circle cx="'+f(x)+'" cy="'+f(y)+'" r="2.4" fill="'+(i%2?GOLD:'#7fe3ff')+'" stroke="'+K+'" stroke-width=".7"/>'});
    return '<defs><linearGradient id="xmAur" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4dffb5"/><stop offset=".5" stop-color="#8a7dff"/><stop offset="1" stop-color="#35d0ff"/></linearGradient></defs>'+
      '<circle class="xaur" cx="60" cy="60" r="55" fill="none" stroke="url(#xmAur)" stroke-opacity=".55" stroke-width="15"/>'+
      '<circle cx="60" cy="60" r="53" fill="none" stroke="'+K+'" stroke-width="13"/>'+n+d+bow(60,108,1.15)},
  /* Santa's Sleigh: a tiny sleigh and reindeer flying round your avatar, sparkles behind */
  wfsleigh(){return '<g class="xorbit"><g transform="translate(60 5) scale(1.45)">'+
      star(-36,0,2.4,'#fff6c8')+star(-28,3,3.2,'#fff6c8')+star(-20,-1,4,'#ffe58a')+
      '<path d="M10-2L17-1" stroke="'+GOLD+'" stroke-width="1"/>'+
      '<ellipse cx="23" cy="-1" rx="6.5" ry="3.6" fill="#7a4a22" stroke="'+K+'" stroke-width="1.2"/><circle cx="29" cy="-5" r="2.8" fill="#7a4a22" stroke="'+K+'" stroke-width="1.1"/>'+
      '<path d="M27-7L25-11M25-9L23-10M30-7L31-11" stroke="'+K+'" stroke-width="1" stroke-linecap="round"/><path d="M19 2L18 6M22 2L22 6M25 2L26 6M28 1L29 5" stroke="'+K+'" stroke-width="1.1" stroke-linecap="round"/>'+
      '<circle class="tw" cx="31.6" cy="-4.6" r="1.2" fill="#ff3b3b"/>'+
      '<circle cx="-4" cy="-9" r="4.2" fill="'+BROWN+'" stroke="'+K+'" stroke-width="1.1"/>'+
      '<path d="M-11-6H6Q10-6 10-2V2H-12Q-15-5-11-6Z" fill="'+RED+'" stroke="'+K+'" stroke-width="1.3" stroke-linejoin="round"/><path d="M-11-3H8" stroke="'+GOLD+'" stroke-width="1"/>'+
      '<path d="M-13 5.5H9Q13 5.5 13 1.5" fill="none" stroke="'+K+'" stroke-width="2.2" stroke-linecap="round"/><path d="M-13 5.5H9Q13 5.5 13 1.5" fill="none" stroke="'+GOLD+'" stroke-width="1" stroke-linecap="round"/>'+
      '<path d="M-8 2V5.5M4 2V5.5" stroke="'+K+'" stroke-width="1"/></g></g>'},
};
Object.entries(DECO).forEach(([id,fn])=>ICH.Decos.add(id,fn));

/* ---------------- profile effects (canvas, drawn by fx.js; paused off-screen and in lite / reduced motion) ---------------- */
if(ICH.FX&&ICH.FX.add){const {TAU,R,glow,dens}=ICH.FX.h;
  ICH.FX.add('wfsnowdx',{/* Snowfall Deluxe: big soft flakes and a snowdrift */
    init(s){s.p=Array.from({length:dens(s.w,s.h,1500)},()=>({x:R(0,s.w),y:R(0,s.h),r:R(1.6,4.6),v:R(10,28),ph:R(0,TAU),sw:R(6,16)}))},
    step(s,dt,t){s.p.forEach(p=>{p.y+=p.v*dt;p.x+=Math.sin(t*.9+p.ph)*p.sw*dt;if(p.y>s.h+6){p.y=-6;p.x=R(0,s.w)}})},
    draw(x,s){const h=s.h,w=s.w,b=Math.min(22,h*.16);x.globalAlpha=1;
      const g=x.createLinearGradient(0,h-b*1.6,0,h);g.addColorStop(0,'rgba(235,245,255,0)');g.addColorStop(1,'rgba(235,245,255,.35)');x.fillStyle=g;
      x.beginPath();x.moveTo(0,h);x.lineTo(0,h-b*.7);x.bezierCurveTo(w*.2,h-b*1.3,w*.35,h-b*.4,w*.55,h-b*.9);x.bezierCurveTo(w*.75,h-b*1.4,w*.9,h-b*.6,w,h-b);x.lineTo(w,h);x.closePath();x.fill();
      s.p.forEach(p=>{x.globalAlpha=.85;x.drawImage(glow('rgba(255,255,255,.95)',Math.ceil(p.r*2.2)),p.x-p.r*2.2,p.y-p.r*2.2)})}});
  ICH.FX.add('wfnorth',{/* Northern Lights: ribbons of green and violet light */
    init(s){s.st=Array.from({length:dens(s.w,s.h,2200)},()=>({x:R(0,s.w),y:R(0,s.h),r:R(.4,1.2),ph:R(0,TAU)}))},
    step(){},
    draw(x,s,t){const w=s.w,h=s.h;x.fillStyle='#fff';s.st.forEach(p=>{x.globalAlpha=.25+.5*Math.abs(Math.sin(t*.7+p.ph));x.beginPath();x.arc(p.x,p.y,p.r,0,TAU);x.fill()});
      x.globalCompositeOperation='lighter';
      [['rgba(77,255,181,.20)','rgba(53,208,255,.10)',.26,0],['rgba(138,125,255,.16)','rgba(77,255,181,.08)',.40,1.7],['rgba(53,208,255,.12)','rgba(138,125,255,.08)',.18,3.1]].forEach(([c1,c2,yy,ph],k)=>{
        const g=x.createLinearGradient(0,0,w,0);g.addColorStop(0,c2);g.addColorStop(.5,c1);g.addColorStop(1,c2);x.strokeStyle=g;x.lineWidth=h*(.12+.04*k);x.lineCap='round';x.globalAlpha=1;
        x.beginPath();for(let i=0;i<=24;i++){const px=w*i/24,py=h*yy+Math.sin(i*.45+t*(.35+.1*k)+ph)*h*.07+Math.sin(i*.17-t*.2)*h*.04;i?x.lineTo(px,py):x.moveTo(px,py)}x.stroke()});
      x.globalCompositeOperation='source-over'}});
  ICH.FX.add('wfcandle',{/* Candle Glow: warm light and embers drifting up */
    init(s){s.p=Array.from({length:dens(s.w,s.h,2400)},()=>({x:R(0,s.w),y:R(0,s.h),v:R(8,20),r:R(1,2.6),ph:R(0,TAU)}))},
    step(s,dt,t){s.p.forEach(p=>{p.y-=p.v*dt;p.x+=Math.sin(t*1.3+p.ph)*5*dt;if(p.y<-6){p.y=s.h+6;p.x=R(0,s.w)}})},
    draw(x,s,t){const w=s.w,h=s.h,fl=.85+.15*Math.sin(t*7)*Math.sin(t*3.3);
      const g=x.createRadialGradient(w*.5,h*1.05,4,w*.5,h*1.05,Math.max(w,h)*.75);g.addColorStop(0,'rgba(255,170,60,'+(.28*fl).toFixed(3)+')');g.addColorStop(1,'rgba(255,120,30,0)');x.globalAlpha=1;x.fillStyle=g;x.fillRect(0,0,w,h);
      s.p.forEach(p=>{x.globalAlpha=(.35+.5*Math.abs(Math.sin(t*2+p.ph)))*Math.min(1,p.y/h+.2);x.drawImage(glow('#ffb347',Math.ceil(p.r*3)),p.x-p.r*3,p.y-p.r*3)})}});
}

/* ---------------- the event emoji pack (:wftree: and friends) ---------------- */
const o=(d,fill,sw)=>'<path d="'+d+'" fill="'+fill+'" stroke="'+K+'" stroke-width="'+(sw||1.4)+'" stroke-linejoin="round" stroke-linecap="round"/>';
const EMO={
  wftree:()=>o('M16 3L24 13H20L27 21H22L28 28H4L10 21H5L12 13H8Z',GREEN2)+o('M14 28H18V31H14Z',BROWN,1.2)+'<circle cx="13" cy="17" r="1.6" fill="'+RED+'"/><circle cx="19" cy="22" r="1.6" fill="'+GOLD+'"/><circle cx="12" cy="25" r="1.6" fill="#35d0ff"/>'+o('M16 .8L17 3.2L19.4 3.4L17.6 5L18.2 7.4L16 6.1L13.8 7.4L14.4 5L12.6 3.4L15 3.2Z',GOLD,1),
  wfsnowman:()=>o('M16 30A8 8 0 1 1 16.01 30Z','#f4f4f6')+o('M16 15A5.5 5.5 0 1 1 16.01 15Z','#f4f4f6')+o('M10 8H22M12 8V2H20V8',K)+'<circle cx="14" cy="9.8" r=".9" fill="'+K+'"/><circle cx="18" cy="9.8" r=".9" fill="'+K+'"/>'+o('M16 11.2L21 12.3L16 12.8Z','#ff8a1f',1)+o('M10 15.5H22L21 17.5H17V21H15V17.5H11Z',RED,1.1)+'<circle cx="16" cy="21" r=".9" fill="'+K+'"/><circle cx="16" cy="25" r=".9" fill="'+K+'"/>',
  wfcocoa:()=>o('M6 12H22V24Q22 29 17 29H11Q6 29 6 24Z',RED)+o('M22 15Q28 15 27 20Q26 24 22 23','none',1.8)+'<ellipse cx="14" cy="12.5" rx="7.4" ry="1.8" fill="#6b3a1e"/><rect x="9" y="10" width="3.4" height="3" rx="1" fill="#f4f4f6" stroke="'+K+'" stroke-width=".8"/><rect x="14.4" y="9.6" width="3.4" height="3" rx="1" fill="#f4f4f6" stroke="'+K+'" stroke-width=".8"/>'+
    '<path class="xsteam" d="M11 7Q9 5 11 3M15 7Q13 5 15 3M19 7Q17 5 19 3" fill="none" stroke="#c8c8cf" stroke-width="1.3" stroke-linecap="round"/><path d="M9 19H19" stroke="#f4f4f6" stroke-width="1.2"/>',
  wfstar:()=>o('M16 2L19.8 11.4L30 12.2L22.2 18.8L24.6 28.8L16 23.4L7.4 28.8L9.8 18.8L2 12.2L12.2 11.4Z',GOLD)+'<path d="M11.4 14.4L16 8" stroke="#fff6c8" stroke-width="1.6" stroke-linecap="round"/>',
  wfgift:()=>o('M4 13H28V30H4Z',RED)+o('M3 9H29V14H3Z',RED2)+o('M14 9H18V30H14Z',GOLD,1.1)+o('M16 9C12 2 6 4 8 8C9 10 13 9 16 9ZM16 9C20 2 26 4 24 8C23 10 19 9 16 9Z',GOLD,1.2),
  wfcookie:()=>o('M16 3A13 13 0 1 1 15.99 3Z','#d9a24f')+'<path d="M8 12Q16 7 24 12M8 20Q16 25 24 20" fill="none" stroke="#f4f4f6" stroke-width="1.6" stroke-linecap="round"/><circle cx="12" cy="16" r="1.6" fill="#5a2e14"/><circle cx="20" cy="15" r="1.6" fill="#5a2e14"/><circle cx="16" cy="18" r="1.4" fill="'+RED+'"/>',
  wfbell:()=>o('M16 5C10 5 8 10 8 16V21L5 25H27L24 21V16C24 10 22 5 16 5Z',GOLD)+o('M13 25A3 3 0 0 0 19 25',GOLD2,1.2)+o('M10 5C13 1 16 4 16 5C16 4 19 1 22 5C19 7 16 5 16 5C16 5 13 7 10 5Z',RED,1.1)+'<path d="M11 13Q12 9 15 8" fill="none" stroke="#fff6c8" stroke-width="1.5" stroke-linecap="round"/>',
  wfmitten:()=>o('M10 22V11Q10 4 16 4Q22 4 22 10V22Z',RED)+o('M10 14Q5 13 5 17Q5 21 10 20',RED)+o('M8 22H24V29H8Z','#f4f4f6')+'<path d="M13 9L15 11L17 9L19 11" fill="none" stroke="#f4f4f6" stroke-width="1.2"/>',
  wfcane:()=>'<path d="M20 30V10Q20 4 14 4Q8 4 8 10" fill="none" stroke="'+K+'" stroke-width="7" stroke-linecap="round"/><path d="M20 30V10Q20 4 14 4Q8 4 8 10" fill="none" stroke="#f4f4f6" stroke-width="4.4" stroke-linecap="round"/><path d="M20 30V10Q20 4 14 4Q8 4 8 10" fill="none" stroke="'+RED+'" stroke-width="4.4" stroke-dasharray="3 3" stroke-linecap="butt"/>',
  wfsock:()=>o('M10 3H22V17L25 21Q28 25 24 28Q21 31 17 28L10 22Z',RED)+o('M9 3H23V9H9Z','#f4f4f6')+'<path d="M12 14H20M12 18H20" stroke="'+GREEN2+'" stroke-width="1.6"/>',
  wfsled:()=>o('M4 18H24L27 13H7Z','#b5651d')+'<path d="M3 24H25Q30 24 29 19M7 18V24M21 18V24" fill="none" stroke="'+K+'" stroke-width="2" stroke-linecap="round"/><path d="M3 24H25Q30 24 29 19" fill="none" stroke="#c8c8cf" stroke-width=".9" stroke-linecap="round"/><path d="M10 15.5H23" stroke="'+RED+'" stroke-width="1.4"/>',
  wfmoon:()=>o('M20 4A12 12 0 1 0 28 22A10 10 0 1 1 20 4Z','#fff1b8')+star(8,8,2.4,'#fff6c8')+star(25,7,1.8,'#fff6c8'),
};
const emoCache={};
const emoji=(k,size)=>{if(!EMO[k])return '';const s=size||22;return '<svg class="wfemo" viewBox="0 0 32 32" width="'+s+'" height="'+s+'" role="img" aria-label=":'+k+':">'+(emoCache[k]||(emoCache[k]=EMO[k]()))+'</svg>'};

/* ---------------- badges ---------------- */
const flake=c=>'<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><g fill="none" stroke="'+c+'" stroke-width="1.6" stroke-linecap="round"><path d="M8 1v14M1.9 4.5l12.2 7M1.9 11.5l12.2-7"/><path d="M6.2 2.4L8 3.8l1.8-1.4M6.2 13.6L8 12.2l1.8 1.4M2.3 6.7l2-.5-.3-2M13.7 9.3l-2 .5.3 2M2.3 9.3l2 .5-.3 2M13.7 6.7l-2-.5.3-2" stroke-width="1.1"/></g></svg>';
const BADGE_COL={wf26:'#4fd18b',wf26gold:'#f0b232',wf26silver:'#c8d0db',wf26bronze:'#cd7f32',wf26top10:'#6fc3ff',wf26week:'#b98cff',wf26mvp:'#f4f8ff'};

/* ---------------- into the catalog ---------------- */
const C=ICH.Catalog,LIST={deco:C.DECOS,fx:C.EFFECTS,np:C.NAMEPLATES,ns:C.NAMESTYLES,fr:C.FRAMES};
Object.entries(X.ITEMS).forEach(([itemId,it])=>{
  const row={id:it.key,name:it.name,desc:it.desc,event:X.EVENT.id};
  if(LIST[it.type]&&!LIST[it.type].some(x=>x.id===it.key))LIST[it.type].push(row);
  else if(it.type==='th'&&!C.THEMES.some(x=>x.id===it.key))C.THEMES.push(Object.assign(row,{grad:it.grad,angle:180}));
  else if(it.type==='bd')C.BADGES[it.key]={name:it.name,color:BADGE_COL[it.key]||'#4fd18b',svg:flake(BADGE_COL[it.key]||'#4fd18b')};
});
/* what an item looks like, for the Pass track and Gift Inventory */
function preview(itemId,u,size){const it=X.ITEMS[itemId];if(!it)return '';size=size||56;
  if(it.type==='em')return '<span class="xm-pv xm-pv-em">'+emoji(it.key,Math.round(size*.7))+'</span>';
  if(it.type==='bd')return '<span class="xm-pv xm-pv-bd">'+flake(BADGE_COL[it.key]||'#4fd18b').replace(/width="14" height="14"/,'width="'+Math.round(size*.55)+'" height="'+Math.round(size*.55)+'"')+'</span>';
  const ui=ICH.ui,base=u||{id:'0',username:'you',deco:'none'};
  if(it.type==='deco')return '<span class="xm-pv">'+ui.avatar(Object.assign({},base,{deco:it.key}),Math.round(size*.78))+'</span>';
  if(it.type==='fr')return '<span class="xm-pv"><span class="xm-frame frame-'+it.key+'">'+ui.avatar(Object.assign({},base,{deco:'none'}),Math.round(size*.7))+'</span></span>';
  if(it.type==='np')return '<span class="xm-pv xm-pv-np np np-'+it.key+'">'+ui.nameplateBg(it.key)+'</span>';
  if(it.type==='fx')return '<span class="xm-pv xm-pv-fx"><span class="fx fx-'+it.key+'"></span></span>';
  if(it.type==='ns')return '<span class="xm-pv xm-pv-ns"><span class="nm ns-'+it.key+'">Aa</span></span>';
  if(it.type==='th')return '<span class="xm-pv xm-pv-th" style="background:linear-gradient(180deg,'+it.grad.join(',')+')"></span>';
  if(it.type==='bb')return '<span class="xm-pv xm-pv-bb"><i></i></span>';
  return ''}
ICH.XmasArt={emoji,EMO,preview,flake,DECO};
})();

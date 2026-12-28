/* js/ui/royal-art.js - v1.28.3: the Royal Sakura set, only for Sakura Royalty ($40 role, js/features/paid.js).
 * event:'royal' in the catalog = never in the shop, and the profile editor only shows it to people who own it (as for Winterfest).
 * Item ids carry _ry (deco_rytiara ...): the database rules refuse those to everybody but account 3000 (tools/rules_v1240.js, part 16).
 * The frame, nameplate and name style are in css/royal.css. */
(function(){
'use strict';
const ICH=window.ICH,C=ICH.Catalog,D=ICH.Decos,F=ICH.FX;
const add=(list,o)=>{if(!list.some(x=>x.id===o.id))list.push(Object.assign({event:'royal'},o))};
add(C.DECOS,{id:'rytiara',name:'Blossom Tiara',desc:'A gold tiara grown from cherry branches. The jewels glint.'});
add(C.FRAMES,{id:'rybough',name:'Golden Bough',desc:'Gold edging with blossoms in every corner.'});
add(C.EFFECTS,{id:'ryhanami',name:'Golden Hanami',desc:'Cherry petals and gold dust.'});
add(C.NAMEPLATES,{id:'rygarden',name:'Royal Garden',desc:'Blossoms under a golden moon.'});
add(C.NAMESTYLES,{id:'ryscript',name:'Royal Script',desc:'Rose gold lettering.'});
ICH.ROYAL_SET=[['deco','rytiara','deco','Avatar decoration'],['fr','rybough','frame','Profile frame'],['fx','ryhanami','effect','Profile effect'],['np','rygarden','nameplate','Nameplate'],['ns','ryscript','nameStyle','Name style']];

/* the tiara: two gold branches meeting at a rose jewel, blossoms on them, pearls between, two petals below */
D.add('rytiara',()=>{const {f,pt,star}=D.h,K='#4a1a10';
  const bl=(x,y,s,c)=>{let p='';for(let k=0;k<5;k++)p+='<path d="M0 0C-4.6-3-4-8.4-1.300-8.800L0-7.600L1.300-8.800C4-8.400 4.600-3 0 0Z" transform="rotate('+k*72+')" fill="'+(c||'#ffc1dc')+'" stroke="#8c2f5a" stroke-width=".9" stroke-linejoin="round"/>';
    return '<g transform="translate('+f(x)+' '+f(y)+') scale('+s+')">'+p+'<circle r="1.900" fill="#ffe08a" stroke="#a5671a" stroke-width=".6"/></g>'};
  const half='<path d="M9 50C8 34 20 17 40 11C49 8 55 9 60 4" fill="none" stroke="'+K+'" stroke-width="7" stroke-linecap="round"/><path d="M9 50C8 34 20 17 40 11C49 8 55 9 60 4" fill="none" stroke="url(#ryG)" stroke-width="4.200" stroke-linecap="round"/>'+
    '<path d="M20 25C16 19 17 12 21 7M34 13C32 7 35 2 39 0" fill="none" stroke="'+K+'" stroke-width="4.600" stroke-linecap="round"/><path d="M20 25C16 19 17 12 21 7M34 13C32 7 35 2 39 0" fill="none" stroke="url(#ryG)" stroke-width="2.400" stroke-linecap="round"/>'+
    '<circle cx="21" cy="6.500" r="2.800" fill="#fff7ef" stroke="'+K+'" stroke-width=".9"/><circle cx="39.500" cy="0" r="2.500" fill="#fff7ef" stroke="'+K+'" stroke-width=".9"/>'+bl(11,41,1.25)+bl(26.500,18.500,1.050,'#ff9cc6')+bl(45,9.500,.95);
  const [px,py]=pt(54,128),[qx,qy]=pt(55,50);
  return '<defs><linearGradient id="ryG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3c4"/><stop offset=".5" stop-color="#f0b83a"/><stop offset="1" stop-color="#b87514"/></linearGradient><linearGradient id="ryJ" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd3e7"/><stop offset="1" stop-color="#e0357f"/></linearGradient></defs>'+
    half+'<g transform="translate(120 0) scale(-1 1)">'+half+'</g><path d="M60-9L68 1L60 14L52 1Z" fill="url(#ryJ)" stroke="'+K+'" stroke-width="1.600" stroke-linejoin="round"/><path d="M60-9L57 1L60 14L63 1ZM52 1H68" fill="none" stroke="#fff" stroke-opacity=".65" stroke-width=".8"/>'+
    star(28,2,4,'#fff3c4')+star(94,10,3.4,'#fff3c4')+star(67,-5,3,'#ffffff')+
    '<ellipse class="petal" cx="'+f(px)+'" cy="'+f(py)+'" rx="3.600" ry="2.100" fill="#ffc1dc" stroke="#8c2f5a" stroke-width=".8"/><ellipse class="petal p2" cx="'+f(qx)+'" cy="'+f(qy)+'" rx="3.200" ry="1.900" fill="#ffe08a" stroke="#a5671a" stroke-width=".8"/>'});

/* Golden Hanami: petals sway down, gold dust rises */
if(F&&F.add){const {TAU,R,pick,glow,star4,dens}=F.h;const petal=(s,any)=>({x:R(-10,s.w),y:any?R(0,s.h):-10,v:R(16,34),r:R(3.4,6.200),rot:R(0,TAU),vr:R(-1.400,1.400),ph:R(0,TAU),c:pick(['#ffc1dc','#ff9cc6','#ffe0ec','#ffd98a'])});
  F.add('ryhanami',{init(s){s.p=Array.from({length:dens(s.w,s.h,3000)},()=>petal(s,true));s.g=Array.from({length:dens(s.w,s.h,3400)},()=>({x:R(0,s.w),y:R(0,s.h),v:R(5,13),r:R(1.300,3.200),ph:R(0,TAU),sp:R(.9,2)}))},
    step(s,dt,t){s.p.forEach((p,i)=>{p.y+=p.v*dt;p.x+=(Math.sin(t*1.100+p.ph)*20+8)*dt;p.rot+=p.vr*dt;if(p.y>s.h+10||p.x>s.w+14)s.p[i]=petal(s)});s.g.forEach(p=>{p.y-=p.v*dt;if(p.y<-6){p.y=s.h+6;p.x=R(0,s.w)}})},
    draw(x,s,t){s.p.forEach(p=>{x.save();x.globalAlpha=.9;x.translate(p.x,p.y);x.rotate(p.rot);x.scale(1,.55+.35*Math.sin(t*1.600+p.ph));x.fillStyle=p.c;x.beginPath();x.moveTo(0,p.r);x.bezierCurveTo(-p.r*1.200,p.r*.2,-p.r*.8,-p.r,-p.r*.2,-p.r);x.lineTo(0,-p.r*.72);x.lineTo(p.r*.2,-p.r);x.bezierCurveTo(p.r*.8,-p.r,p.r*1.200,p.r*.2,0,p.r);x.fill();x.restore()});
      s.g.forEach(p=>{const a=.15+.85*Math.max(0,Math.sin(t*p.sp+p.ph));x.globalAlpha=a*.55;x.drawImage(glow('#ffd36b',7),p.x-7,p.y-7);star4(x,'#fff0b8',p.x,p.y,p.r*(.6+.6*a),a)});x.globalAlpha=1}})}
})();

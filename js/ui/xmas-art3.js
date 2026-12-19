/* js/ui/xmas-art3.js - v1.18 Winterfest artwork: the Christmas Wheel, the new limited-time badges (each with its own
 * picture instead of a coloured snowflake), the wheel's two emoji and the winter role colours. All original, drawn in
 * code. Loaded after xmas-art2.js. */
(function(){
'use strict';
const ICH=window.ICH,X=ICH.XMAS,ART=ICH.XmasArt;if(!X||!ART||!X.WHEEL)return;
const K='#0e0e11';
const svg16=(body,size)=>'<svg viewBox="0 0 16 16" width="'+(size||14)+'" height="'+(size||14)+'" aria-hidden="true">'+body+'</svg>';
const wheelGlyph=(rim,fill,star)=>'<circle cx="8" cy="8" r="6.6" fill="'+fill+'" stroke="'+rim+'" stroke-width="1.6"/><g stroke="'+rim+'" stroke-width="1.1" stroke-linecap="round"><path d="M8 2.4V13.6M3.15 5.2L12.85 10.8M3.15 10.8L12.85 5.2"/></g>'+
  (star?'<path d="M8 5.6L8.7 7.3L10.5 7.4L9.1 8.5L9.6 10.3L8 9.3L6.4 10.3L6.9 8.5L5.5 7.4L7.3 7.3Z" fill="#fff6c8" stroke="'+rim+'" stroke-width=".5"/>':'<circle cx="8" cy="8" r="1.7" fill="#fff" stroke="'+rim+'" stroke-width=".7"/>');
/* ---------------- badges ---------------- */
const BADGE={
  wf26lucky:['#f0b232','<circle cx="8" cy="8.6" r="6.6" fill="#e3263d" stroke="#f0b232" stroke-width="1.5"/><path d="M8 8.6L8 2.6A6 6 0 0 1 14 8.6ZM8 8.6L8 14.6A6 6 0 0 1 2 8.6Z" fill="#1f8a48"/><circle cx="8" cy="8.6" r="1.8" fill="#fff1b8" stroke="'+K+'" stroke-width=".6"/><path d="M6 .4H10L8 3.4Z" fill="#fff" stroke="'+K+'" stroke-width=".5" stroke-linejoin="round"/>'],
  wf26bell:['#f0b232','<path d="M8 2.6C5.3 2.6 4.3 4.9 4.3 7.5V10L2.9 12.1H13.1L11.7 10V7.5C11.7 4.9 10.7 2.6 8 2.6Z" fill="#f0b232" stroke="#8d5f06" stroke-width=".8" stroke-linejoin="round"/><path d="M6 4.6C5.6 5.3 5.4 6.3 5.4 7.4" stroke="#fff6c8" stroke-width=".9" stroke-linecap="round" fill="none"/><circle cx="8" cy="13.4" r="1.3" fill="#8d5f06"/><path d="M8 2.6L5.4 1V4ZM8 2.6L10.6 1V4Z" fill="#e3263d" stroke="#7a0614" stroke-width=".5" stroke-linejoin="round"/>'],
  wf26elf:['#43c46b','<path d="M2.4 12.4C4.6 7.4 8 3.6 13.6 2.6C11.4 5.6 11.2 9.2 12.8 12.4Z" fill="#2fa35a" stroke="#0f5a2e" stroke-width=".8" stroke-linejoin="round"/><path d="M5.6 9.4C6.8 7.2 8.6 5.4 10.8 4.4" stroke="#7fe0a2" stroke-width=".8" stroke-linecap="round" fill="none"/><rect x="1.6" y="11.3" width="12" height="3.2" rx="1.4" fill="#e3263d" stroke="#7a0614" stroke-width=".6"/><circle cx="13.6" cy="2.6" r="1.7" fill="#f0b232" stroke="#8d5f06" stroke-width=".5"/>'],
  wf26spin10:['#c8d0db',wheelGlyph('#c8d0db','#2a3442',false)],
  wf26spin40:['#f0b232',wheelGlyph('#f0b232','#3a2a08',true)],
  wf26eve:['#ffd54a','<circle cx="8" cy="8" r="7.2" fill="#1b2a5e"/><path d="M10.2 3.2A5 5 0 1 0 13.4 10.6A4 4 0 1 1 10.2 3.2Z" fill="#ffd54a"/><path d="M4.4 3.4L4.8 4.4L5.8 4.8L4.8 5.2L4.4 6.2L4 5.2L3 4.8L4 4.4Z" fill="#fff"/><circle cx="5.2" cy="11" r=".6" fill="#fff"/>'],
  wf26day:['#43c46b','<path d="M8 1.8L12.4 7.2H10.4L13.8 11.8H2.2L5.6 7.2H3.6Z" fill="#2fa35a" stroke="#0f5a2e" stroke-width=".7" stroke-linejoin="round"/><rect x="7" y="11.8" width="2" height="2.6" fill="#8a5a2e"/><path d="M8 .2L8.6 1.4L9.9 1.5L8.9 2.3L9.2 3.6L8 2.9L6.8 3.6L7.1 2.3L6.1 1.5L7.4 1.4Z" fill="#ffd54a" stroke="#8d5f06" stroke-width=".4"/><circle cx="6.4" cy="9.6" r=".8" fill="#e3263d"/><circle cx="9.8" cy="10.2" r=".8" fill="#5fb3ff"/><circle cx="8.4" cy="6.4" r=".7" fill="#ffd54a"/>'],
  wf27ny:['#ff7eb6','<g stroke-linecap="round" stroke-width="1.3"><path d="M8 8L8 1.4" stroke="#ffd54a"/><path d="M8 8L13.7 4.7" stroke="#ff7eb6"/><path d="M8 8L13.7 11.3" stroke="#5fb3ff"/><path d="M8 8L8 14.6" stroke="#ffd54a"/><path d="M8 8L2.3 11.3" stroke="#ff7eb6"/><path d="M8 8L2.3 4.7" stroke="#5fb3ff"/></g><circle cx="8" cy="8" r="1.6" fill="#fff"/><circle cx="8" cy="1.4" r=".9" fill="#fff6c8"/><circle cx="13.7" cy="11.3" r=".9" fill="#d8ecff"/><circle cx="2.3" cy="4.7" r=".9" fill="#d8ecff"/>'],
};
const C=ICH.Catalog;
Object.entries(BADGE).forEach(([k,[col,body]])=>{const it=X.ITEMS['bd_'+k];if(it)C.BADGES[k]={name:it.name,color:col,svg:svg16(body)}});
ART.badgeSvg=(k,size)=>BADGE[k]?svg16(BADGE[k][1],size):'';
const _pv=ART.preview;
ART.preview=function(itemId,u,size){const it=X.ITEMS[itemId];if(it&&it.type==='bd'&&BADGE[it.key])return '<span class="xm-pv xm-pv-bd">'+svg16(BADGE[it.key][1],Math.round((size||56)*.66))+'</span>';return _pv.apply(this,arguments)};

/* ---------------- emoji ---------------- */
const o=(d,fill,w)=>'<path d="'+d+'" fill="'+fill+'" stroke="'+K+'" stroke-width="'+(w||1.4)+'" stroke-linejoin="round" stroke-linecap="round"/>';
ART.EMO.wfwheel=()=>{let s='<path d="M11 26L9 31H23L21 26Z" fill="#8a5a2e" stroke="'+K+'" stroke-width="1.3" stroke-linejoin="round"/><circle cx="16" cy="15" r="12.6" fill="#f4f4f6" stroke="'+K+'" stroke-width="1.6"/>';
  const cols=['#e3263d','#f4f4f6','#2fa35a','#f0b232','#e3263d','#f4f4f6','#2fa35a','#5865f2'];
  for(let i=0;i<8;i++){const a0=(i*45-90)*Math.PI/180,a1=((i+1)*45-90)*Math.PI/180,r=11;
    s+='<path d="M16 15L'+(16+r*Math.cos(a0)).toFixed(2)+' '+(15+r*Math.sin(a0)).toFixed(2)+'A'+r+' '+r+' 0 0 1 '+(16+r*Math.cos(a1)).toFixed(2)+' '+(15+r*Math.sin(a1)).toFixed(2)+'Z" fill="'+cols[i]+'"/>'}
  for(let i=0;i<8;i++){const a=(i*45-67.5)*Math.PI/180;s+='<circle cx="'+(16+12.6*Math.cos(a)).toFixed(2)+'" cy="'+(15+12.6*Math.sin(a)).toFixed(2)+'" r="1" fill="#fff6c8" stroke="'+K+'" stroke-width=".5"/>'}
  return s+'<circle cx="16" cy="15" r="2.6" fill="#f0b232" stroke="'+K+'" stroke-width="1.1"/>'+o('M13 0.8H19L16 5.4Z','#fff',1.1)};
ART.EMO.wfelf=()=>o('M3 25C7 15 14 7 27 5C22 11 21.5 18 24.5 25Z','#2fa35a',1.5)+'<path d="M9.5 19C12 14.5 16 10.5 21.5 8.2" stroke="#7fe0a2" stroke-width="1.5" stroke-linecap="round" fill="none"/>'+
  o('M1.5 23.4Q14 20.6 26.5 23.4L26.5 28.6Q14 26 1.5 28.6Z','#e3263d',1.4)+'<path d="M4 24.6Q14 22.6 24 24.6" stroke="#ff8a8a" stroke-width="1" fill="none"/>'+
  '<circle cx="27.2" cy="5" r="3" fill="#f0b232" stroke="'+K+'" stroke-width="1.3"/><circle cx="26.3" cy="4" r=".9" fill="#fff6c8"/><path d="M27.2 6.6V7.6" stroke="'+K+'" stroke-width="1"/>';

/* ---------------- the Christmas Wheel ---------------- */
const P=X.WHEEL_PRIZES;
function segColor(id,i){const p=P[id];
  if(p.o)return [p.o>=250?'#f0b232':i%2?'#4752c4':'#5865f2',p.o>=250?K:'#fff'];
  if(p.s)return [i%2?'#1f66b3':'#2a7fd4','#fff'];
  if(p.r)return [X.ROLES[p.r].color,K];
  if(p.b)return [id==='blucky'?'#e3263d':'#e6b422',id==='blucky'?'#fff':K];
  return ['#2f8a4f','#fff']}
function segLabel(id){const p=P[id];if(p.o)return p.o+' Orbs';if(p.s)return p.s+' ❄';if(p.r)return X.ROLES[p.r].name;if(p.i){const it=X.ITEMS[p.i];return it?(p.b?'★ '+it.name:it.name.replace(/ emoji$/,'')):''}return ''}
ART.wheelLabel=segLabel;ART.wheelColor=id=>segColor(id,0)[0];
/* one wedge per run of the same prize, clockwise from the top; returns {svg, seg} where seg[i] = the slot's centre angle */
ART.wheelSvg=function(){const N=X.EVENT.wheel.slots,step=360/N,c=160,r=150;let p='',slot=0,lights='';
  const pt=(a,rr)=>{const t=(a-90)*Math.PI/180;return [c+rr*Math.cos(t),c+rr*Math.sin(t)]};
  X.WHEEL.forEach(([id,n],i)=>{const a0=slot*step,a1=(slot+n)*step,[x0,y0]=pt(a0,r),[x1,y1]=pt(a1,r),mid=(a0+a1)/2,[fill,ink]=segColor(id,i),big=n>=3?1:0;
    p+='<path d="M'+c+' '+c+'L'+x0.toFixed(2)+' '+y0.toFixed(2)+'A'+r+' '+r+' 0 0 1 '+x1.toFixed(2)+' '+y1.toFixed(2)+'Z" fill="'+fill+'" stroke="#1e1f22" stroke-width="1.5"/>';
    const lab=segLabel(id);
    /* labels run along the radius; on the left half they're turned round so they never read upside down */
    const flip=mid>180,rot=flip?mid+90:mid-90;
    p+='<text transform="rotate('+rot.toFixed(2)+' '+c+' '+c+')" x="'+(flip?c-r+10:c+r-10)+'" y="'+c+'" text-anchor="'+(flip?'start':'end')+'" dominant-baseline="central" fill="'+ink+'" class="xw-lab'+(n<=1?' xs':n===2?' s':'')+'">'+ICH.esc(lab)+'</text>';
    slot+=n});
  for(let i=0;i<25;i++){const [x,y]=pt(i*14.4+3.6,r+4.5);lights+='<circle cx="'+x.toFixed(1)+'" cy="'+y.toFixed(1)+'" r="3" class="xw-bulb'+(i%2?' b':'')+'"/>'}
  return '<svg viewBox="0 0 320 320" class="wheel-svg xw-svg" aria-hidden="true"><circle cx="160" cy="160" r="159" fill="#7a0614"/><circle cx="160" cy="160" r="156" fill="#1e1f22"/>'+p+lights+'</svg>'};
/* the angle (clockwise from the top) of a slot's centre */
ART.wheelAngle=i=>(i+.5)*360/X.EVENT.wheel.slots;

/* ---------------- styles ---------------- */
let css='.xw-lab{font:800 11px var(--font,sans-serif);letter-spacing:.2px}.xw-lab.s{font-size:10px}.xw-lab.xs{font-size:8.5px}'+
  '.xw-bulb{fill:#fff1b8;stroke:#8d5f06;stroke-width:.8;animation:xwTw 1.2s steps(2,end) infinite}.xw-bulb.b{animation-delay:.6s}'+
  '@keyframes xwTw{0%{fill:#fff1b8}50%{fill:#8d5f06}}'+
  '.reduce-motion .xw-bulb,.anim-still .xw-bulb{animation:none}'+
  '.xm-role{display:inline-flex;align-items:center;gap:6px;padding:3px 10px 3px 8px;border-radius:999px;background:var(--bg-hover,rgba(255,255,255,.06));font-weight:700;font-size:13px;color:var(--text)}'+
  '.xm-role i{width:10px;height:10px;border-radius:50%;flex:none}.xm-role.off{opacity:.45}';
const st=document.createElement('style');st.id='xmas-art3';st.textContent=css;(document.head||document.documentElement).appendChild(st);
})();

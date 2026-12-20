/* js/ui/xmas-art5.js - v1.21.6 Winterfest artwork, second pass: the profile cosmetics redrawn bigger and richer, the way
 * Discord's shop items look. Decorations now wrap around the avatar (a main piece, a smaller piece on the other side and
 * a few sparkles) with soft shading, coloured outlines and a gentle loop. Loaded after xmas-art4.js and replaces its
 * decorations (and Snow Day / Santa's Sleigh from earlier years). Everything here is original and drawn in code.
 * All motion stops with Reduce Motion and in Lite mode's still step (the .deco svg * rules in css). */
(function(){
'use strict';
const ICH=window.ICH;if(!ICH||!ICH.Decos||!ICH.Decos.add)return;
const {pt,f}=ICH.Decos.h;
const R=Math.PI/180;
/* ---------- gradients (one <defs> per decoration; same ids everywhere, so the first copy on the page serves all) ---------- */
const st=s=>s.map(([o,c,a])=>'<stop offset="'+o+'" stop-color="'+c+'"'+(a!=null?' stop-opacity="'+a+'"':'')+'/>').join('');
const lg=(id,s,x1,y1,x2,y2)=>'<linearGradient id="'+id+'" x1="'+(x1||0)+'" y1="'+(y1||0)+'" x2="'+(x2==null?0:x2)+'" y2="'+(y2==null?1:y2)+'">'+st(s)+'</linearGradient>';
const rg=(id,s,cx,cy,r,fx,fy)=>'<radialGradient id="'+id+'" cx="'+(cx==null?.5:cx)+'" cy="'+(cy==null?.5:cy)+'" r="'+(r==null?.5:r)+'"'+(fx!=null?' fx="'+fx+'" fy="'+fy+'"':'')+'>'+st(s)+'</radialGradient>';
const DEFS='<defs>'+
  lg('w7Red',[[0,'#ff7a86'],[.35,'#f0283f'],[1,'#8a0718']])+lg('w7RedH',[[0,'#ff7a86'],[.5,'#e0182f'],[1,'#7a0614']],0,0,1,0)+
  lg('w7Grn',[[0,'#6ee39a'],[.45,'#23a457'],[1,'#0b5a2c']])+lg('w7GrnD',[[0,'#2c9d58'],[1,'#0a4022']])+
  lg('w7Gold',[[0,'#fff6c4'],[.35,'#ffd44d'],[.7,'#e19b12'],[1,'#8c5703']])+rg('w7GoldR',[[0,'#fffbe0'],[.35,'#ffd84d'],[.8,'#d48d0a'],[1,'#7a4a02']],.38,.32,.75)+
  lg('w7Snow',[[0,'#ffffff'],[.6,'#f1f6fc'],[1,'#c3d4ea']])+rg('w7Fur',[[0,'#ffffff'],[.65,'#f2f6fb'],[1,'#c7d5e6']],.4,.35,.8)+
  lg('w7Ice',[[0,'#ffffff'],[.3,'#d9f4ff'],[.7,'#7cc8f5'],[1,'#2c7cc4']])+lg('w7IceL',[[0,'#f5fcff'],[1,'#a9dcfa']],0,0,1,1)+lg('w7IceD',[[0,'#8fd2f7'],[1,'#2a6db0']],0,0,1,1)+
  rg('w7Glow',[[0,'#ffffff',.85],[.35,'#cfefff',.45],[1,'#9fdcff',0]])+rg('w7Warm',[[0,'#fffbe0'],[.4,'#ffd35a'],[1,'#f08a0c']],.5,.45,.65)+rg('w7WarmG',[[0,'#ffd35a',.9],[1,'#ff9a1a',0]])+
  lg('w7Ging',[[0,'#e7a35f'],[.5,'#c4732f'],[1,'#7e3e10']])+rg('w7GingR',[[0,'#eeb16e'],[.6,'#c4732f'],[1,'#7e3e10']],.4,.35,.8)+
  lg('w7Cocoa',[[0,'#9a603b'],[1,'#4a230d']])+lg('w7Mug',[[0,'#ff6878'],[.45,'#d8162d'],[1,'#7c0515']],0,0,1,0)+
  rg('w7BR',[[0,'#ffe3e7'],[.3,'#ff4058'],[1,'#6b0413']],.35,.3,.75)+rg('w7BG',[[0,'#fff6d0'],[.3,'#f5c22b'],[1,'#6e4500']],.35,.3,.75)+
  rg('w7BB',[[0,'#e2f3ff'],[.3,'#3f9bff'],[1,'#0c2f78']],.35,.3,.75)+rg('w7BP',[[0,'#f3e4ff'],[.3,'#a65bff'],[1,'#36107a']],.35,.3,.75)+
  rg('w7BGr',[[0,'#e0ffec'],[.3,'#2fc56c'],[1,'#07401f']],.35,.3,.75)+rg('w7BS',[[0,'#ffffff'],[.3,'#d7e4f1'],[1,'#58708c']],.35,.3,.75)+
  lg('w7Aur',[[0,'#53ffb8'],[.4,'#37d6ff'],[.75,'#9f7bff'],[1,'#ff7ad9']],0,0,1,0)+lg('w7AurV',[[0,'#53ffb8',0],[.35,'#53ffb8',.85],[.7,'#37d6ff',.55],[1,'#9f7bff',0]])+
  lg('w7Skin',[[0,'#ffd9bf'],[1,'#e9a27c']],0,0,1,1)+lg('w7Wood',[[0,'#a5652f'],[1,'#5a3212']])+
'</defs>';
/* ---------- the CSS for the moving parts (w7*) ---------- */
let css='.deco svg .w7tw,.deco svg .w7bob,.deco svg .w7sw,.deco svg .w7sw2,.deco svg .w7fall,.deco svg .w7stm,.deco svg .w7spin,.deco svg .w7glow,.deco svg .w7wig,.deco svg .w7flk,.deco svg .w7wave{transform-box:fill-box}'+
  '.deco svg .w7tw{transform-origin:50% 50%;animation:w7Tw 2.8s ease-in-out infinite}@keyframes w7Tw{0%,100%{transform:scale(.55);opacity:.55}50%{transform:scale(1.08);opacity:1}}'+
  '.deco svg .w7bob{animation:w7Bob 3.2s ease-in-out infinite}@keyframes w7Bob{50%{transform:translateY(-2px)}}'+
  '.deco svg .w7sw{transform-origin:50% 0;animation:w7Sw 3s ease-in-out infinite}@keyframes w7Sw{0%,100%{transform:rotate(-7deg)}50%{transform:rotate(7deg)}}'+
  '.deco svg .w7sw2{transform-origin:50% 0;animation:w7Sw2 3.6s ease-in-out infinite}@keyframes w7Sw2{0%,100%{transform:rotate(4deg)}50%{transform:rotate(-4deg)}}'+
  '.deco svg .w7fall{animation:w7Fall 4.2s linear infinite}@keyframes w7Fall{0%{transform:translate(0,-6px);opacity:0}15%{opacity:1}85%{opacity:1}100%{transform:translate(3px,10px);opacity:0}}'+
  '.deco svg .w7stm{transform-origin:50% 100%;animation:w7Stm 3.4s ease-in-out infinite}@keyframes w7Stm{0%{transform:translateY(4px) scaleY(.7);opacity:0}30%{opacity:.95}100%{transform:translateY(-6px) scaleY(1.05);opacity:0}}'+
  '.deco svg .w7spin{transform-origin:50% 50%;animation:w7Spin 14s linear infinite}.deco svg .w7spin.r{animation-direction:reverse}@keyframes w7Spin{to{transform:rotate(360deg)}}'+
  '.deco svg .w7roll{transform-box:view-box;transform-origin:60px 60px;animation:w7Spin 30s linear infinite}'+
  '.deco svg .w7glow{transform-origin:50% 50%;animation:w7Glow 2.6s ease-in-out infinite}@keyframes w7Glow{0%,100%{opacity:.55;transform:scale(.92)}50%{opacity:1;transform:scale(1.06)}}'+
  '.deco svg .w7blink{animation:w7Blink 5s steps(1) infinite}@keyframes w7Blink{0%,46%,50%,100%{opacity:1}47%,49%{opacity:0}}'+
  '.deco svg .w7wig{transform-origin:85% 85%;animation:w7Wig 2.4s ease-in-out infinite}@keyframes w7Wig{0%,60%,100%{transform:rotate(0)}70%{transform:rotate(-14deg)}80%{transform:rotate(8deg)}90%{transform:rotate(-6deg)}}'+
  '.deco svg .w7flk{transform-origin:50% 100%;animation:w7Flk .9s ease-in-out infinite alternate}@keyframes w7Flk{to{transform:scale(1.06,.94)}}'+
  '.deco svg .w7lit{animation:w7Lit 1.8s ease-in-out infinite}.deco svg .w7lit.b{animation-delay:-.6s}.deco svg .w7lit.c{animation-delay:-1.2s}@keyframes w7Lit{0%,100%{opacity:1}50%{opacity:.45}}'+
  '.deco svg .w7wave{animation:w7Wave 6s ease-in-out infinite}.deco svg .w7wave.b{animation-duration:7.5s;animation-direction:reverse}@keyframes w7Wave{0%,100%{transform:translateX(-3px) skewX(-4deg)}50%{transform:translateX(3px) skewX(4deg)}}'+
  '.deco svg .w7dash{animation:w7Dash 2.4s linear infinite}@keyframes w7Dash{to{stroke-dashoffset:-24}}';
/* ---------- small drawing helpers ---------- */
const INK='#1d1016';
const ol=(c,w)=>' stroke="'+(c||INK)+'" stroke-width="'+(w||1.5)+'" stroke-linejoin="round" stroke-linecap="round"';
const hi=(d,w,o)=>'<path d="'+d+'" fill="none" stroke="#fff" stroke-opacity="'+(o||.7)+'" stroke-width="'+(w||1.4)+'" stroke-linecap="round"/>';
const shadow=(cx,cy,rx,ry,o)=>'<ellipse cx="'+f(cx)+'" cy="'+f(cy)+'" rx="'+f(rx)+'" ry="'+f(ry)+'" fill="#000" opacity="'+(o||.22)+'"/>';
const spark=(x,y,r,c,d)=>'<g transform="translate('+f(x)+' '+f(y)+')"><path class="w7tw"'+(d!=null?' style="animation-delay:-'+d+'s"':'')+' d="M0 '+f(-r)+'Q'+f(r*.14)+' '+f(-r*.14)+' '+f(r)+' 0Q'+f(r*.14)+' '+f(r*.14)+' 0 '+f(r)+'Q'+f(-r*.14)+' '+f(r*.14)+' '+f(-r)+' 0Q'+f(-r*.14)+' '+f(-r*.14)+' 0 '+f(-r)+'Z" fill="'+(c||'#fff7cf')+'"/></g>';
const dot=(x,y,r,c,d)=>'<circle class="w7tw" style="animation-delay:-'+(d||0)+'s" cx="'+f(x)+'" cy="'+f(y)+'" r="'+r+'" fill="'+(c||'#fff')+'"/>';
const flake=(x,y,r,col,cls,d,w)=>{let a='';for(let i=0;i<6;i++)a+='<g transform="rotate('+i*60+')"><path d="M0 0V'+f(-r)+'M0 '+f(-r*.58)+'L'+f(-r*.3)+' '+f(-r*.84)+'M0 '+f(-r*.58)+'L'+f(r*.3)+' '+f(-r*.84)+'M0 '+f(-r*.3)+'L'+f(-r*.2)+' '+f(-r*.46)+'M0 '+f(-r*.3)+'L'+f(r*.2)+' '+f(-r*.46)+'"/></g>';
  const sw=w||Math.max(1.1,r*.16);
  return '<g transform="translate('+f(x)+' '+f(y)+')"><g'+(cls?' class="'+cls+'"':'')+(d!=null?' style="animation-delay:-'+d+'s"':'')+'><g fill="none" stroke="#1f4f86" stroke-width="'+f(sw+1.6)+'" stroke-linecap="round" stroke-linejoin="round">'+a+'</g><g fill="none" stroke="'+(col||'#eaf8ff')+'" stroke-width="'+f(sw)+'" stroke-linecap="round">'+a+'</g><circle r="'+f(r*.17)+'" fill="#fff" stroke="#1f4f86" stroke-width=".8"/></g></g>'};
/* a satin bow, centre at x,y */
const bow=(x,y,s,c1,c2)=>{c1=c1||'url(#w7Red)';const o=ol('#5a0712',1.3);
  return '<g transform="translate('+f(x)+' '+f(y)+') scale('+(s||1)+')"><path d="M-2 2L-9 16L-4.5 14L-2.5 18L1 4ZM2 2L9 16L4.5 14L2.5 18L-1 4Z" fill="'+c1+'"'+o+'/>'+
    '<path d="M0 0C-5-9-16-9-15 0C-14 7-5 4 0 0Z" fill="'+c1+'"'+o+'/><path d="M0 0C5-9 16-9 15 0C14 7 5 4 0 0Z" fill="'+c1+'"'+o+'/>'+
    '<path d="M-11-3C-9-6-6-5.5-3.5-2.5M11-3C9-6 6-5.5 3.5-2.5" fill="none" stroke="#ffc2ca" stroke-width="1.2" stroke-linecap="round" opacity=".9"/>'+
    '<path d="M-12 1C-9 3-6 2-3 0.5M12 1C9 3 6 2 3 0.5" fill="none" stroke="#5a0712" stroke-width=".8" opacity=".5"/>'+
    '<ellipse rx="3.6" ry="3.4" fill="'+(c2||'url(#w7Red)')+'"'+o+'/><ellipse cx="-1" cy="-1.2" rx="1.2" ry=".9" fill="#fff" opacity=".7"/></g>'};
const holly=(x,y,rot,s)=>'<g transform="translate('+f(x)+' '+f(y)+') rotate('+f(rot)+') scale('+(s||1)+')"><path d="M0 0C2.5-4 5-6 7-4L9-7C10-5 12-5 14-6L15-3C17-3 19-3 22 0C19 3 17 3 15 3L14 6C12 5 10 5 9 7L7 4C5 6 2.5 4 0 0Z" fill="url(#w7Grn)"'+ol('#0a3a1d',1.2)+'/><path d="M2 0H19" stroke="#b6f5cb" stroke-width=".9" stroke-linecap="round" opacity=".85"/></g>';
const berry=(x,y,r)=>'<circle cx="'+f(x)+'" cy="'+f(y)+'" r="'+r+'" fill="url(#w7BR)"'+ol('#4a0410',.9)+'/><circle cx="'+f(x-r*.35)+'" cy="'+f(y-r*.38)+'" r="'+f(r*.3)+'" fill="#fff" opacity=".9"/>';
const hollyCluster=(x,y,rot,s)=>'<g transform="translate('+f(x)+' '+f(y)+') rotate('+f(rot||0)+') scale('+(s||1)+')">'+holly(0,0,-150,1)+holly(0,0,-30,1)+holly(0,0,80,.85)+berry(-2,-2,3.2)+berry(3,-1,3)+berry(0.5,3,3.1)+'</g>';
/* a glass bauble: cap at x,y (top), radius r, gradient id g */
const bauble=(x,y,r,g,line)=>'<g>'+(line?'<path d="M'+f(x)+' '+f(y-line)+'V'+f(y)+'" stroke="#e8cf8f" stroke-width="1"/>':'')+
  '<circle cx="'+f(x)+'" cy="'+f(y+2.8+r)+'" r="'+r+'" fill="url(#'+g+')"'+ol('#1a1020',1.2)+'/>'+
  '<path d="M'+f(x-r*.92)+' '+f(y+2.8+r*1.1)+'Q'+f(x)+' '+f(y+2.8+r*1.55)+' '+f(x+r*.92)+' '+f(y+2.8+r*1.1)+'" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="1"/>'+
  '<path d="M'+f(x-r*.9)+' '+f(y+2.8+r*.75)+'Q'+f(x)+' '+f(y+2.8+r*.4)+' '+f(x+r*.9)+' '+f(y+2.8+r*.75)+'" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="1.2" stroke-dasharray="1.5 2"/>'+
  '<ellipse cx="'+f(x-r*.36)+'" cy="'+f(y+2.8+r*.62)+'" rx="'+f(r*.24)+'" ry="'+f(r*.4)+'" fill="#fff" opacity=".8" transform="rotate(-28 '+f(x-r*.36)+' '+f(y+2.8+r*.62)+')"/>'+
  '<rect x="'+f(x-2.8)+'" y="'+f(y-.6)+'" width="5.6" height="4" rx="1" fill="url(#w7Gold)"'+ol('#5a3a02',.8)+'/></g>';
/* candy cane: hook up, from (0,len) to the hook; ink-free, red outline */
const cane=(x,y,rot,s,len)=>{len=len||22;const d='M0 '+len+'V0C0-7 10-7 10 0';
  return '<g transform="translate('+f(x)+' '+f(y)+') rotate('+f(rot)+') scale('+(s||1)+')"><path d="'+d+'" fill="none" stroke="#6b0412" stroke-width="7.2" stroke-linecap="round"/><path d="'+d+'" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/>'+
    '<path d="'+d+'" fill="none" stroke="#e3263d" stroke-width="5" stroke-dasharray="2.6 2.6"/><path d="M-1.2 '+(len-2)+'V1C-1.2-4 3-6 6-5.2" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="1" stroke-linecap="round"/></g>'};
const mint=(x,y,r,cls)=>{let w='';for(let i=0;i<6;i++){const a=i*60;w+='<path d="M0 0Q'+f(Math.cos((a-30)*R)*r*.9)+' '+f(Math.sin((a-30)*R)*r*.9)+' '+f(Math.cos(a*R)*r)+' '+f(Math.sin(a*R)*r)+'A'+r+' '+r+' 0 0 1 '+f(Math.cos((a+30)*R)*r)+' '+f(Math.sin((a+30)*R)*r)+'Z" fill="#e3263d"/>'}
  return '<g transform="translate('+f(x)+' '+f(y)+')"><path d="M'+f(-r-5)+' -4L'+f(-r+1)+' 0L'+f(-r-5)+' 4ZM'+f(r+5)+' -4L'+f(r-1)+' 0L'+f(r+5)+' 4Z" fill="#f4f8ff" opacity=".9"'+ol('#9fb4cc',.8)+'/><g'+(cls?' class="'+cls+'"':'')+'><circle r="'+r+'" fill="#fff"/>'+w+'</g><circle r="'+r+'" fill="none"'+ol('#6b0412',1.2)+'/><ellipse cx="'+f(-r*.35)+'" cy="'+f(-r*.4)+'" rx="'+f(r*.3)+'" ry="'+f(r*.18)+'" fill="#fff" opacity=".85" transform="rotate(-35 '+f(-r*.35)+' '+f(-r*.4)+')"/></g>'};
const bell=(x,y,s,cls,d)=>'<g transform="translate('+f(x)+' '+f(y)+') scale('+(s||1)+')"><g class="'+(cls||'w7sw')+'"'+(d!=null?' style="animation-delay:-'+d+'s"':'')+'><path d="M0-15V-8" stroke="#8a0718" stroke-width="2.6" stroke-linecap="round"/>'+
  '<path d="M-10 9C-10-3-6-9 0-9C6-9 10-3 10 9L13.5 12.5H-13.5Z" fill="url(#w7Gold)"'+ol('#6b4103',1.5)+'/><path d="M-13.5 12.5H13.5" stroke="#6b4103" stroke-width="1.5"/>'+
  '<path d="M-9.5 6H9.5" stroke="#a86a06" stroke-width="1.2" opacity=".8"/><path d="M-9 3.6H9" stroke="#fff3b8" stroke-width=".8" opacity=".6"/><circle cy="15.5" r="3.2" fill="url(#w7GoldR)"'+ol('#6b4103',1.1)+'/>'+
  hi('M-6 6C-6 -1-4-5-1-6',1.6,.85)+'</g></g>';
/* snow lumps along a path */
const snowCap=(d)=>'<path d="'+d+'" fill="url(#w7Snow)"'+ol('#7b97bd',1.3)+'/>';

/* ======================= decorations ======================= */
const DECO={};
/* Candy Cane Halo: a striped candy-cane ring that slowly turns, a big satin bow top-left, crossed canes and holly bottom-right, peppermints */
DECO.wfcandyhalo=()=>{const c='<circle cx="60" cy="60" r="54.5" fill="none" ';
  return DEFS+c+'stroke="#6b0412" stroke-width="10"/>'+c+'stroke="#fff" stroke-width="7.4"/><g class="w7roll">'+c+'stroke="#e3263d" stroke-width="7.4" stroke-dasharray="6.2 6.2"/></g>'+
  c+'stroke="#fff" stroke-opacity=".55" stroke-width="1.2" style="transform:translate(-.6px,-.8px)"/>'+
  '<g transform="translate(98 98)">'+cane(-9,-6,-24,1.15,26)+cane(4,-8,26,1.15,26)+'</g>'+hollyCluster(97,102,10,1.25)+
  mint(104,24,8.5,'w7spin')+mint(13,88,7,'w7spin r')+
  '<g class="w7bob">'+bow(20,20,1.55)+'</g>'+spark(42,6,4.2)+spark(116,58,3.4,'#fff',.8)+spark(4,50,3,'#fff',1.4)+spark(64,116,2.8,'#ffd9de',.4)};
/* Gingerbread House: a big iced cottage bottom-right in a snow bank, glowing windows, lights on the eaves, smoke; a gingerbread man waves on the left */
DECO.wfgingerhouse=()=>{const lights=[[66,80,'#ff4d5e'],[72,74,'#ffd84d'],[78,68,'#4dd2ff'],[84,62,'#7dff8a'],[96,62,'#ff4d5e'],[102,68,'#ffd84d'],[108,74,'#4dd2ff'],[114,80,'#7dff8a']];
  return DEFS+
  '<g class="w7stm"><circle cx="102" cy="40" r="4.4" fill="#eef3fa"'+ol('#9fb4cc',1)+'/></g><g class="w7stm" style="animation-delay:-1.1s"><circle cx="106" cy="31" r="5.2" fill="#eef3fa"'+ol('#9fb4cc',1)+'/></g><g class="w7stm" style="animation-delay:-2.2s"><circle cx="101" cy="22" r="3.6" fill="#eef3fa"'+ol('#9fb4cc',1)+'/></g>'+
  '<rect x="97" y="44" width="10" height="16" fill="url(#w7Ging)"'+ol('#4a2207',1.4)+'/><path d="M95 45H109" stroke="#fff" stroke-width="4" stroke-linecap="round"/><path d="M95 45H109" stroke="#7b97bd" stroke-width=".8" stroke-linecap="round" opacity=".6" transform="translate(0 2)"/>'+
  shadow(90,112,30,4,.25)+
  '<path d="M68 82L90 60L112 82V110H68Z" fill="url(#w7Ging)"'+ol('#4a2207',1.8)+'/>'+
  '<path d="M68 92H112M68 101H112" stroke="#9b521c" stroke-width=".8" opacity=".55"/>'+
  /* frosted roof with drips */
  '<path d="M61 85L90 55L119 85" fill="none" stroke="#4a2207" stroke-width="10.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M61 85L90 55L119 85" fill="none" stroke="#fff" stroke-width="7.6" stroke-linecap="round" stroke-linejoin="round"/>'+
  '<path d="M64 87Q66 93 68 87Q70 91 72 85M108 85Q110 91 112 87Q114 93 116 87" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>'+
  '<path d="M63 83L90 57.5L117 83" fill="none" stroke="#c8d8ec" stroke-width="1.2" stroke-linecap="round" opacity=".9"/>'+
  /* gumdrops on the ridge */
  [[80,64,'#ff4d6d'],[90,54,'#ffd84d'],[100,64,'#4dd2a0']].map(([x,y,c])=>'<path d="M'+(x-4)+' '+y+'Q'+(x-4)+' '+(y-6)+' '+x+' '+(y-6)+'Q'+(x+4)+' '+(y-6)+' '+(x+4)+' '+y+'Z" fill="'+c+'"'+ol('#4a2207',1)+'/><circle cx="'+(x-1.4)+'" cy="'+(y-3.6)+'" r="1" fill="#fff" opacity=".8"/>').join('')+
  /* string of lights on the eaves */
  '<path d="M64 84Q72 77 78 70Q84 63 90 60Q96 63 102 70Q108 77 116 84" fill="none" stroke="#2a3a2a" stroke-width=".9"/>'+
  lights.map(([x,y,c],i)=>'<g class="w7lit '+('abc'[i%3])+'"><circle cx="'+x+'" cy="'+(y+3)+'" r="3.4" fill="'+c+'" opacity=".35"/><ellipse cx="'+x+'" cy="'+(y+3)+'" rx="1.6" ry="2.2" fill="'+c+'"'+ol('#1d1016',.6)+'/></g>').join('')+
  /* door + windows */
  '<path d="M84 110V98Q84 92 90 92Q96 92 96 98V110Z" fill="#6a2f0c"'+ol('#3a1804',1.3)+'/><path d="M84 110V98Q84 92 90 92Q96 92 96 98V110" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="2 2"/><circle cx="93.5" cy="102" r="1.1" fill="#ffd84d"/>'+
  [[73,90],[99,90]].map(([x,y],i)=>'<circle class="w7glow" style="animation-delay:-'+i+'s" cx="'+(x+4)+'" cy="'+(y+4)+'" r="9" fill="url(#w7WarmG)"/><rect x="'+x+'" y="'+y+'" width="8.5" height="8.5" rx="1.5" fill="url(#w7Warm)"'+ol('#4a2207',1.2)+'/><path d="M'+(x+4.25)+' '+y+'V'+(y+8.5)+'M'+x+' '+(y+4.25)+'H'+(x+8.5)+'" stroke="#8a4a14" stroke-width="1"/><path d="M'+(x-1)+' '+(y+9.4)+'H'+(x+9.5)+'" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>').join('')+
  mint(90,80,4.2)+
  /* snow bank across the bottom */
  snowCap('M38 113Q58 104 74 108Q92 103 106 107Q116 105 119 109Q118 116 100 117.5Q70 119.5 46 117.5Q37 116.5 38 113Z')+'<path d="M50 110Q60 107 70 110" fill="none" stroke="#fff" stroke-width="1.4" stroke-linecap="round"/>'+
  /* gingerbread man, waving */
  '<g transform="translate(18 96)">'+shadow(0,20,10,2.4,.22)+
    '<g class="w7wig" style="transform-origin:0 0"><path d="M6-2L14-10" stroke="#4a2207" stroke-width="7.4" stroke-linecap="round"/><path d="M6-2L14-10" stroke="url(#w7Ging)" stroke-width="5.2" stroke-linecap="round"/><path d="M11.5-9.5L13-11" stroke="#fff" stroke-width="1.2" stroke-linecap="round"/></g>'+
    '<path d="M-6-2L-14 4" stroke="#4a2207" stroke-width="7.4" stroke-linecap="round"/><path d="M-6-2L-14 4" stroke="url(#w7Ging)" stroke-width="5.2" stroke-linecap="round"/>'+
    '<path d="M-3 8L-7 18M3 8L7 18" stroke="#4a2207" stroke-width="7.4" stroke-linecap="round"/><path d="M-3 8L-7 18M3 8L7 18" stroke="url(#w7Ging)" stroke-width="5.2" stroke-linecap="round"/>'+
    '<ellipse cx="0" cy="3" rx="7.5" ry="9" fill="url(#w7GingR)"'+ol('#4a2207',1.4)+'/><circle cx="0" cy="-10" r="7.6" fill="url(#w7GingR)"'+ol('#4a2207',1.4)+'/>'+
    '<circle cx="-2.6" cy="-11" r="1.2" fill="#2a1204"/><circle cx="2.6" cy="-11" r="1.2" fill="#2a1204"/><path d="M-3-7.6Q0-5.2 3-7.6" fill="none" stroke="#fff" stroke-width="1.2" stroke-linecap="round"/>'+
    '<ellipse cx="-4.6" cy="-8.4" rx="1.4" ry=".9" fill="#ff8a8a" opacity=".7"/><ellipse cx="4.6" cy="-8.4" rx="1.4" ry=".9" fill="#ff8a8a" opacity=".7"/>'+
    '<circle cy="0" r="1.4" fill="#ff4d6d"'+ol('#4a2207',.6)+'/><circle cy="5" r="1.4" fill="#4dd2a0"'+ol('#4a2207',.6)+'/><path d="M-4-3.5Q0-1.5 4-3.5" fill="none" stroke="#fff" stroke-width="1" stroke-dasharray="1.2 1.2"/>'+
    '<path d="M-5.5 14L-9 15.4M5.5 14L9 15.4" stroke="#fff" stroke-width="1" stroke-linecap="round"/></g>'+
  spark(56,108,3)+spark(10,62,3.2,'#fff',1)+spark(36,72,2.4,'#ffe7b0',.5)};
/* Polar Pal: a polar bear cub in a knit hat hugging the bottom of the avatar, paws over the edge, scarf trailing */
DECO.wfpolarbear=()=>DEFS+
  snowCap('M2 110Q20 99 44 104Q70 98 96 105Q110 102 118 107Q117 115 98 117Q60 119.5 22 117.5Q3 116 2 110Z')+
  '<g transform="translate(28 86)">'+
    '<circle cx="-15" cy="-14" r="8" fill="url(#w7Fur)"'+ol('#6f86a6',1.5)+'/><circle cx="-15" cy="-14" r="4" fill="#ffc9d3"/>'+
    '<circle cx="15" cy="-14" r="8" fill="url(#w7Fur)"'+ol('#6f86a6',1.5)+'/><circle cx="15" cy="-14" r="4" fill="#ffc9d3"/>'+
    '<ellipse cx="0" cy="2" rx="23" ry="20" fill="url(#w7Fur)"'+ol('#6f86a6',1.7)+'/>'+
    /* knit hat */
    '<path d="M-19-6C-19-24 19-24 19-6Z" fill="url(#w7Grn)"'+ol('#0a3a1d',1.5)+'/><path d="M-14-16V-8M-7-20V-7M0-21V-7M7-20V-7M14-16V-8" stroke="#0e5a2c" stroke-width="1" opacity=".7"/>'+
    '<rect x="-21" y="-9" width="42" height="7" rx="3.5" fill="#fff"'+ol('#7b97bd',1.3)+'/><path d="M-17-5.5H17" stroke="#e3263d" stroke-width="2.2" stroke-dasharray="3 3"/>'+
    '<g class="w7bob"><circle cx="0" cy="-26" r="5.5" fill="url(#w7Fur)"'+ol('#7b97bd',1.2)+'/></g>'+
    /* face */
    '<ellipse cx="0" cy="9" rx="10" ry="7.6" fill="#fff"'+ol('#c3d4ea',1)+'/>'+
    '<path d="M-3.6 5.2Q0 3 3.6 5.2Q3 9 0 9Q-3 9-3.6 5.2Z" fill="#1d1016"/><ellipse cx="-1.2" cy="5" rx="1.2" ry=".6" fill="#fff" opacity=".7"/>'+
    '<path d="M0 9V11.4M-3.6 12.4Q0 15 3.6 12.4" stroke="#1d1016" stroke-width="1.3" fill="none" stroke-linecap="round"/>'+
    '<g class="w7blink"><ellipse cx="-8" cy="1" rx="2.4" ry="3" fill="#1d1016"/><ellipse cx="8" cy="1" rx="2.4" ry="3" fill="#1d1016"/><circle cx="-7.2" cy="-.2" r="1" fill="#fff"/><circle cx="8.8" cy="-.2" r="1" fill="#fff"/></g>'+
    '<ellipse cx="-14" cy="8" rx="3.6" ry="2.2" fill="#ffb0c0" opacity=".75"/><ellipse cx="14" cy="8" rx="3.6" ry="2.2" fill="#ffb0c0" opacity=".75"/>'+
    /* scarf */
    '<path d="M-19 17Q0 26 21 16L23 23Q0 34-21 24Z" fill="url(#w7Red)"'+ol('#5a0712',1.4)+'/><path d="M-13 21L-12 27M-5 23L-4.5 29M3 23.4L3 29.5M11 21.6L10.6 27.6" stroke="#fff" stroke-width="2.6"/>'+
    '<g class="w7sw2" style="transform-origin:18px 20px"><path d="M17 20L30 33L23 36L14 26Z" fill="url(#w7Red)"'+ol('#5a0712',1.3)+'/><path d="M29 34.5L30.5 38.5M26.4 35.6L27.4 39.6M23.8 36.6L24.4 40.4" stroke="#b8102a" stroke-width="1.6" stroke-linecap="round"/><path d="M21 27L26 32" stroke="#fff" stroke-width="2.2"/></g>'+
  '</g>'+
  /* paws over the edge */
  '<g transform="translate(66 106)"><ellipse rx="10" ry="6.4" fill="url(#w7Fur)"'+ol('#6f86a6',1.5)+'/><ellipse cy="1.2" rx="3.4" ry="2.4" fill="#ffc9d3"/><circle cx="-5.4" cy="-1.8" r="1.6" fill="#ffc9d3"/><circle cx="0" cy="-3.2" r="1.6" fill="#ffc9d3"/><circle cx="5.4" cy="-1.8" r="1.6" fill="#ffc9d3"/></g>'+
  '<g transform="translate(92 98) rotate(-24)"><ellipse rx="10" ry="6.4" fill="url(#w7Fur)"'+ol('#6f86a6',1.5)+'/><ellipse cy="1.2" rx="3.4" ry="2.4" fill="#ffc9d3"/><circle cx="-5.4" cy="-1.8" r="1.6" fill="#ffc9d3"/><circle cx="0" cy="-3.2" r="1.6" fill="#ffc9d3"/><circle cx="5.4" cy="-1.8" r="1.6" fill="#ffc9d3"/></g>'+
  flake(104,26,7,'#eaf8ff','w7spin',0)+flake(16,30,5,'#eaf8ff','w7spin r',2)+spark(112,62,3.4,'#fff',.6)+spark(56,6,3,'#fff',1.2)+
  '<g class="w7fall"><circle cx="40" cy="44" r="1.6" fill="#fff"/></g><g class="w7fall" style="animation-delay:-2s"><circle cx="86" cy="40" r="1.3" fill="#fff"/></g>';
/* Hot Cocoa: a big knit-pattern mug with whipped cream, a candy cane and marshmallows; steam curls into a heart; a star cookie */
DECO.wfcocoa=()=>{const st=(x,d)=>'<g class="w7stm" style="animation-delay:-'+d+'s"><path d="M'+x+' 64C'+(x-5)+' 58 '+(x+5)+' 53 '+x+' 47C'+(x-5)+' 41 '+(x+4)+' 37 '+(x+1)+' 33" fill="none" stroke="#fff" stroke-opacity=".9" stroke-width="2.6" stroke-linecap="round"/></g>';
  return DEFS+st(16,0)+st(30,1.4)+
  '<g class="w7glow" style="animation-delay:-.4s"><path d="M24 34C24 30 19 29 19 33C19 36 24 39 24 41C24 39 29 36 29 33C29 29 24 30 24 34Z" fill="#ff7a90"'+ol('#8a0718',1)+'/></g>'+
  shadow(28,117,26,3.6,.3)+
  '<path d="M50 84C64 82 66 106 50 106" fill="none" stroke="#5a0712" stroke-width="8" stroke-linecap="round"/><path d="M50 84C64 82 66 106 50 106" fill="none" stroke="url(#w7Mug)" stroke-width="5" stroke-linecap="round"/>'+
  '<path d="M4 74H52V106Q52 117 41 117H15Q4 117 4 106Z" fill="url(#w7Mug)"'+ol('#5a0712',1.8)+'/>'+
  /* knit band */
  '<path d="M4 88H52V99H4Z" fill="#fff" opacity=".95"/><path d="M4 88H52M4 99H52" stroke="#5a0712" stroke-width="1"/>'+
  '<path d="M5 96L9 91L13 96L17 91L21 96L25 91L29 96L33 91L37 96L41 91L45 96L49 91L52 94" fill="none" stroke="#1f8a48" stroke-width="1.8" stroke-linejoin="round"/>'+
  hi('M8 78V86M8 101V110',2,.45)+
  /* cream + toppings */
  '<path d="M2 76C2 64 12 66 14 62C17 56 26 55 30 60C34 56 44 58 45 64C52 64 56 70 54 76Z" fill="url(#w7Snow)"'+ol('#9fb4cc',1.5)+'/>'+
  '<path d="M10 70C14 68 18 71 22 68M30 66C34 64 39 67 42 65" fill="none" stroke="#7a3b16" stroke-width="2" stroke-linecap="round"/>'+
  [[16,63,'#ff4d6d'],[26,60,'#4dd2a0'],[38,62,'#ffd84d'],[46,68,'#4dd2ff'],[20,71,'#ffd84d'],[34,70,'#ff4d6d']].map(([x,y,c],i)=>'<rect x="'+x+'" y="'+y+'" width="3.6" height="1.5" rx=".75" fill="'+c+'" transform="rotate('+(i*37%90-40)+' '+x+' '+y+')"/>').join('')+
  '<rect x="6" y="70" width="7" height="6" rx="1.8" fill="#fffaf4"'+ol('#c9b8a8',.9)+' transform="rotate(-14 9 73)"/><rect x="42" y="70" width="7" height="6" rx="1.8" fill="#fffaf4"'+ol('#c9b8a8',.9)+' transform="rotate(12 45 73)"/>'+
  cane(40,46,18,1,26)+
  /* star cookie */
  '<g transform="translate(100 104) rotate(-12)">'+shadow(0,10,14,2.6,.25)+'<path d="M0-14L4-5L14-4L6.5 2.5L9 12L0 7L-9 12L-6.5 2.5L-14-4L-4-5Z" fill="url(#w7GingR)"'+ol('#4a2207',1.4)+' stroke-linejoin="round"/>'+
    '<path d="M0-9L2.6-3.4L9-2.8L4.2 1.4L5.8 7.6L0 4.4L-5.8 7.6L-4.2 1.4L-9-2.8L-2.6-3.4Z" fill="none" stroke="#fff" stroke-width="1.3" stroke-linejoin="round"/><circle r="1.6" fill="#ff4d6d"/></g>'+
  spark(110,72,3.4,'#fff',.4)+spark(66,112,3)+spark(4,52,2.6,'#fff',1.1)};
/* Jingle Bells: a satin ribbon over the top with a big bow top-right; two gold bells swing below it; holly top-left */
DECO.wfbellring=()=>{const a1=-168,a2=-14,r=54,[x1,y1]=pt(r,a1),[x2,y2]=pt(r,a2),arc='M'+f(x1)+' '+f(y1)+'A'+r+' '+r+' 0 0 1 '+f(x2)+' '+f(y2);
  return DEFS+'<path d="'+arc+'" fill="none" stroke="#5a0712" stroke-width="11" stroke-linecap="round"/><path d="'+arc+'" fill="none" stroke="url(#w7Red)" stroke-width="8.4" stroke-linecap="round"/>'+
  '<path d="'+arc+'" fill="none" stroke="#ffd44d" stroke-width="1.2" stroke-dasharray="3 3" class="w7dash"/>'+
  '<path d="M'+f(pt(55.5,-150)[0])+' '+f(pt(55.5,-150)[1])+'A55.5 55.5 0 0 1 '+f(pt(55.5,-60)[0])+' '+f(pt(55.5,-60)[1])+'" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="1.4" stroke-linecap="round"/>'+
  bell(88,42,1.15,'w7sw',0)+bell(108,50,.95,'w7sw',.8)+'<g class="w7bob">'+bow(98,22,1.45)+'</g>'+
  hollyCluster(20,26,-30,1.35)+spark(56,4,4)+spark(116,92,3.2,'#fff',.5)+spark(6,70,3,'#fff',1.3)+spark(70,20,2.4,'#fff7cf',.9)};
/* Christmas Stocking: a pine garland with lights over the top, a stuffed stocking hanging from its right end */
DECO.wfstocking=()=>{const g='M4 40Q24 14 60 10Q96 14 112 34',lights=[[12,31,'#ff4d5e'],[24,21,'#ffd84d'],[38,14,'#4dd2ff'],[52,11,'#7dff8a'],[68,11,'#ff4d5e'],[82,14,'#ffd84d'],[96,21,'#4dd2ff']];
  return DEFS+'<path d="'+g+'" fill="none" stroke="#06331a" stroke-width="12" stroke-linecap="round"/><path d="'+g+'" fill="none" stroke="url(#w7Grn)" stroke-width="9" stroke-linecap="round"/>'+
  '<path d="'+g+'" fill="none" stroke="#8be8ad" stroke-width="1.4" stroke-dasharray="1.6 3.2" stroke-linecap="round"/><path d="'+g+'" fill="none" stroke="#0b5a2c" stroke-width="2.4" stroke-dasharray="1 4" stroke-linecap="round" transform="translate(0 2.4)"/>'+
  lights.map(([x,y,c],i)=>'<g class="w7lit '+('abc'[i%3])+'"><circle cx="'+x+'" cy="'+(y+5)+'" r="4.2" fill="'+c+'" opacity=".35"/><ellipse cx="'+x+'" cy="'+(y+5)+'" rx="2" ry="2.8" fill="'+c+'"'+ol('#1d1016',.7)+'/><rect x="'+(x-1.3)+'" y="'+(y+1)+'" width="2.6" height="2" fill="#4a5a4a"/></g>').join('')+
  '<g transform="translate(104 36)"><g class="w7sw2">'+
    '<path d="M0-4V4" stroke="#c9a46a" stroke-width="1.8"/>'+
    /* stuff poking out: cane, gift, teddy ear */
    cane(-8,-4,-16,1,18)+'<g transform="translate(5 -2) rotate(10)"><rect x="-6" y="-6" width="12" height="11" rx="1.5" fill="url(#w7BB)"'+ol('#0c2f78',1.2)+'/><path d="M0-6V5M-6-1H6" stroke="#ffd44d" stroke-width="2.4"/></g>'+
    '<path d="M-9 10H11V44Q11 52 18 54Q26 56 24 64Q22 70 12 69L-7 64Q-13 62-12 54L-9 44Z" fill="url(#w7Red)"'+ol('#5a0712',1.8)+'/>'+
    '<path d="M-6 22H8M-6 30H8M-6 38H8" stroke="#fff" stroke-width="2.4" stroke-dasharray="2.6 2.6" opacity=".9"/>'+
    '<path d="M18 54Q26 56 24 64Q22 70 12 69L12 61Q16 59 18 54Z" fill="url(#w7Grn)"'+ol('#0a3a1d',1.3)+'/><path d="M-12 54Q-13 62-7 64L-5 56Z" fill="url(#w7Grn)"'+ol('#0a3a1d',1.3)+'/>'+
    '<g transform="translate(2 46)">'+flake(0,0,5,'#fff',null,null,1.2)+'</g>'+
    '<rect x="-12" y="2" width="26" height="12" rx="5" fill="url(#w7Snow)"'+ol('#7b97bd',1.5)+'/><path d="M-8 6Q-5 9-2 6T4 6T10 6" stroke="#c8d8ec" stroke-width="1.4" fill="none"/>'+
    hi('M-6 16V42',1.6,.4)+'</g></g>'+
  spark(92,98,3.4)+spark(10,62,3,'#fff',.7)+spark(60,116,2.6,'#fff',1.3)+spark(114,98,2.8,'#ffe7b0',.2)};
/* Ice Crown: a frozen band over the top with tall faceted ice shards, a glowing gem in the middle, frost along the bottom */
DECO.wficecrown=()=>{let sp='';const N=9;for(let i=0;i<N;i++){const a=-152+i*(124/(N-1)),[x,y]=pt(51,a),mid=Math.abs(i-4),h=[34,22,26,16,20][mid],w=[8,5.5,6.5,4.5,5][mid];
    sp+='<g transform="translate('+f(x)+' '+f(y)+') rotate('+f(a+90)+')"><path d="M'+(-w)+' 3L0 '+(-h)+'L0 3Z" fill="url(#w7IceL)"'+ol('#1f4f86',1.3)+'/><path d="M0 3L0 '+(-h)+'L'+w+' 3Z" fill="url(#w7IceD)"'+ol('#1f4f86',1.3)+'/><path d="M'+(-w*.45)+' 0L-.6 '+(-h*.7)+'" stroke="#fff" stroke-width="1.1" opacity=".9" stroke-linecap="round"/></g>'}
  const band='M'+f(pt(51,-160)[0])+' '+f(pt(51,-160)[1])+'A51 51 0 0 1 '+f(pt(51,-20)[0])+' '+f(pt(51,-20)[1]),bot='M'+f(pt(53,25)[0])+' '+f(pt(53,25)[1])+'A53 53 0 0 1 '+f(pt(53,155)[0])+' '+f(pt(53,155)[1]);
  return DEFS+'<circle class="w7glow" cx="60" cy="14" r="26" fill="url(#w7Glow)"/>'+sp+
  '<path d="'+band+'" fill="none" stroke="#1f4f86" stroke-width="10" stroke-linecap="round"/><path d="'+band+'" fill="none" stroke="url(#w7Ice)" stroke-width="7" stroke-linecap="round"/><path d="'+band+'" fill="none" stroke="#fff" stroke-width="1.2" stroke-dasharray="2 5" stroke-linecap="round"/>'+
  [-128,-52].map(a=>{const [x,y]=pt(51,a);return '<circle cx="'+f(x)+'" cy="'+f(y)+'" r="3.4" fill="#b98cff"'+ol('#3a1a7a',1)+'/><circle cx="'+f(x-1)+'" cy="'+f(y-1)+'" r="1" fill="#fff"/>'}).join('')+
  '<g transform="translate(60 11)"><path d="M0-8L7 0L0 8L-7 0Z" fill="#4fd8ff"'+ol('#1f4f86',1.4)+'/><path d="M0-8L0 8M-7 0H7" stroke="#bff3ff" stroke-width=".9"/><path d="M-3-3.6L-1-6" stroke="#fff" stroke-width="1.4" stroke-linecap="round"/></g>'+
  '<path d="'+bot+'" fill="none" stroke="#bfe6ff" stroke-width="3" stroke-linecap="round" opacity=".7" stroke-dasharray="1 6"/>'+
  [[40,112,5],[60,116,6.5],[80,112,5],[24,104,3.6],[96,104,3.6]].map(([x,y,r],i)=>flake(x,y,r,'#eaf8ff','w7spin'+(i%2?' r':''),i)).join('')+
  spark(60,-1,5,'#fff')+spark(12,40,3.6,'#e6f6ff',.4)+spark(108,40,3.8,'#e6f6ff',1.1)+spark(4,70,2.6,'#fff',.7)+spark(116,72,2.6,'#fff',1.6)};
/* Bauble Garland: a pine garland draped in swags over the top, glass baubles hanging from it, little bows at the knots */
DECO.wfbaubles=()=>{const P=[[6,52],[30,18],[60,8],[90,18],[114,52]];let path='M'+P[0][0]+' '+P[0][1];
  for(let i=1;i<P.length;i++){const [ax,ay]=P[i-1],[bx,by]=P[i],mx=(ax+bx)/2,my=(ay+by)/2+11;path+='Q'+f(mx)+' '+f(my+3)+' '+bx+' '+by}
  const B=[[17,42,8,'w7BR',14],[45,24,7,'w7BG',10],[75,24,7.5,'w7BB',10],[103,42,8,'w7BP',14],[60,8,0,'',0]];
  let g=DEFS+'<path d="'+path+'" fill="none" stroke="#06331a" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/><path d="'+path+'" fill="none" stroke="url(#w7Grn)" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>'+
    '<path d="'+path+'" fill="none" stroke="#8be8ad" stroke-width="1.4" stroke-dasharray="1.6 3" stroke-linecap="round"/>'+
    '<path d="'+path+'" fill="none" stroke="#ffd44d" stroke-width="1.2" stroke-dasharray=".1 7" stroke-linecap="round" class="w7dash" style="stroke-width:3"/>';
  B.forEach(([x,y,r,c,l],i)=>{if(!r)return;g+='<g transform="translate('+x+' '+(y-2)+')"><g class="'+(i%2?'w7sw2':'w7sw')+'">'+bauble(0,l,r,c,l)+'</g></g>'});
  g+=[[30,18,.8],[90,18,.8]].map(([x,y,s])=>bow(x,y,s)).join('')+
    '<g transform="translate(60 8)"><g class="w7glow"><path d="M0-9L2.6-2.8L9-2.4L4-1.6L5.6 6L0 2.4L-5.6 6L-4-1.6L-9-2.4L-2.6-2.8Z" fill="url(#w7Gold)"'+ol('#6b4103',1.2)+'/></g></g>'+
    spark(8,24,3)+spark(112,24,3.2,'#fff',.6)+spark(4,80,2.6,'#fff',1.2)+spark(116,84,2.8,'#ffe7b0',.3);
  return g};
/* Snowflake Crown: big crystal snowflakes slowly turning around the top in a frosty glow, small ones drifting down the sides */
DECO.wfflakecrown=()=>DEFS+'<path d="M8 60A52 52 0 0 1 112 60" fill="none" stroke="#bfe6ff" stroke-opacity=".55" stroke-width="3" stroke-dasharray="1 5" stroke-linecap="round"/>'+
  [[60,13,15],[28,24,11],[92,24,11],[10,52,8],[110,52,8]].map(([x,y,r],i)=>'<circle class="w7glow" style="animation-delay:-'+(i*.5)+'s" cx="'+x+'" cy="'+y+'" r="'+(r*1.5)+'" fill="url(#w7Glow)"/>'+flake(x,y,r,i%2?'#dff4ff':'#ffffff','w7spin'+(i%2?' r':''),i*2,r*.2)).join('')+
  '<g class="w7fall"><g transform="translate(6 80)">'+flake(0,0,4,'#fff',null,null,1)+'</g></g><g class="w7fall" style="animation-delay:-2.1s"><g transform="translate(114 82)">'+flake(0,0,4,'#fff',null,null,1)+'</g></g>'+
  '<g class="w7fall" style="animation-delay:-1s"><g transform="translate(14 104)">'+flake(0,0,3,'#fff',null,null,.9)+'</g></g><g class="w7fall" style="animation-delay:-3.1s"><g transform="translate(106 106)">'+flake(0,0,3,'#fff',null,null,.9)+'</g></g>'+
  spark(44,6,3,'#fff')+spark(76,6,3,'#fff',.7)+spark(60,36,2.4,'#e6f6ff',1.3);
/* Elf Hat: a tall green elf hat with a striped zig-zag cuff, the tip flopping over with a bell, holly on the cuff */
DECO.wfelfhat=()=>{const ear=(s)=>'<g transform="translate('+(s>0?119:1)+' 64) scale('+s+' 1)"><g class="w7wig" style="transform-origin:0 0;animation-duration:3.4s"><path d="M0-6C-10-8-20-16-26-26C-22-12-16-2-4 8Z" fill="url(#w7Skin)"'+ol('#8a4a2a',1.5)+'/><path d="M-3-2C-10-4-16-10-20-17" fill="none" stroke="#d98a66" stroke-width="2" stroke-linecap="round"/></g></g>';
  return DEFS+
  '<g class="w7sw2" style="transform-origin:60px 38px">'+
    '<path d="M18 36C24 10 52-2 78 2C96 5 108 14 112 26C104 20 94 18 88 22C94 26 96 32 94 38Z" fill="url(#w7Grn)"'+ol('#0a3a1d',1.8)+'/>'+
    '<path d="M30 30C36 14 54 6 74 6M86 10C96 12 104 16 110 22" fill="none" stroke="#9ff0bd" stroke-width="1.6" stroke-linecap="round" opacity=".6"/>'+
    '<path d="M40 34L48 10M58 34L62 4M76 34L76 6" stroke="#0e5a2c" stroke-width="1.2" opacity=".5"/>'+
    '<g transform="translate(112 30)"><g class="w7sw"><circle cy="5" r="6.4" fill="url(#w7GoldR)"'+ol('#6b4103',1.3)+'/><path d="M-3.4 6.4H3.4M0 6.4V9.6" stroke="#6b4103" stroke-width="1.1"/><circle cx="-2" cy="3" r="1.6" fill="#fff" opacity=".85"/></g></g></g>'+
  '<path d="M12 42Q60 20 108 42L108 50L102 44L96 52L90 44L84 52L78 44L72 51L66 43L60 50L54 43L48 51L42 44L36 52L30 44L24 52L18 44L12 50Z" fill="url(#w7Red)"'+ol('#5a0712',1.6)+'/>'+
  '<path d="M12 42Q60 20 108 42" fill="none" stroke="#fff" stroke-width="5.4" stroke-linecap="round"/><path d="M12 42Q60 20 108 42" fill="none" stroke="#7b97bd" stroke-width="1" stroke-linecap="round" transform="translate(0 2.8)" opacity=".7"/>'+
  hollyCluster(28,38,-20,.95)+
  spark(8,26,3.4)+spark(112,8,3,'#fff',.6)+spark(60,116,2.6,'#fff',1.1)};
/* Aurora Halo: curtains of northern light rippling around the top, a glowing ring, stars and a small moon */
DECO.wfaurorahalo=()=>{const band=(r1,r2,a1,a2,wob)=>{let o='',i2='';const N=28;for(let i=0;i<=N;i++){const a=a1+(a2-a1)*i/N,w=Math.sin(i*1.3)*wob,[x,y]=pt(r2+w,a);o+=(i?'L':'M')+f(x)+' '+f(y)}
    for(let i=N;i>=0;i--){const a=a1+(a2-a1)*i/N,[x,y]=pt(r1,a);i2+='L'+f(x)+' '+f(y)}return o+i2+'Z'};
  return DEFS+'<g class="w7wave"><path d="'+band(50,60,-200,20,2.2)+'" fill="url(#w7Aur)" opacity=".55"/></g><g class="w7wave b"><path d="'+band(50,57,-185,5,1.6)+'" fill="url(#w7Aur)" opacity=".7"/></g>'+
  '<circle cx="60" cy="60" r="52.5" fill="none" stroke="#120a30" stroke-width="5"/><circle cx="60" cy="60" r="52.5" fill="none" stroke="url(#w7Aur)" stroke-width="3.2"/>'+
  '<circle cx="60" cy="60" r="52.5" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width=".8" stroke-dasharray="1 7" class="w7dash"/>'+
  '<g transform="translate(98 16)"><circle class="w7glow" r="11" fill="url(#w7Glow)"/><path d="M4-7A8 8 0 1 0 4 7A6.2 6.2 0 1 1 4-7Z" fill="#fff6d6"'+ol('#7a6a3a',1)+'/></g>'+
  spark(24,10,3.8,'#fff')+spark(60,2,4.2,'#e7fff6',.5)+spark(8,36,2.8,'#bfffe7',1)+spark(10,92,3,'#fff',1.4)+spark(110,96,3.2,'#d8c8ff',.2)+spark(60,117,2.6,'#bfffe7',.9)+dot(42,4,1.2,'#fff',.3)+dot(78,4,1.1,'#fff',1.1)+dot(116,44,1.2,'#fff',.8)+dot(4,64,1.1,'#fff',.4)};
/* Snow Fox: an arctic fox curled round the bottom, big fluffy tail sweeping up the right side, a snowflake on its nose */
DECO.wfsnowfox=()=>DEFS+
  /* tail */
  '<g class="w7sw2" style="transform-origin:84px 108px"><path d="M80 110C98 113 113 102 116 86C118 74 116 62 110 52C106 46 101 42 98 44C100 50 101 55 100 60C104 66 106 76 103 86C99 96 90 102 78 103Z" fill="url(#w7Fur)"'+ol('#6f86a6',1.8)+'/>'+
  '<path d="M98 44C103 41 110 47 112 55C108 52 104 51 100 52Z" fill="#fff"'+ol('#6f86a6',1)+'/><path d="M108 62C111 72 110 84 104 94M112 70C113 78 112 86 109 92" fill="none" stroke="#b8cbe2" stroke-width="1.4" stroke-linecap="round"/>'+
  '<path d="M116 84L119 82M117 74L120 73M114 62L117 60" stroke="#6f86a6" stroke-width="1.2" stroke-linecap="round"/></g>'+
  /* body */
  '<path d="M14 108C26 120 70 122 92 108C88 100 70 100 52 102C36 102 22 102 14 108Z" fill="url(#w7Fur)"'+ol('#6f86a6',1.8)+'/>'+
  '<path d="M60 106C64 110 70 112 76 110" fill="none" stroke="#c3d4ea" stroke-width="1.4" stroke-linecap="round"/>'+
  /* scarf */
  '<path d="M30 100Q40 106 50 100L52 106Q40 113 28 106Z" fill="url(#w7BB)"'+ol('#0c2f78',1.3)+'/><path d="M46 104L54 114L49 116L43 107Z" fill="url(#w7BB)"'+ol('#0c2f78',1.2)+'/><path d="M34 103L35 108M40 104L40.5 109M46 102.5L46.6 107.6" stroke="#fff" stroke-width="1.6"/>'+
  /* head */
  '<g transform="translate(26 88)"><path d="M-14-6L-18-26L-4-14Z" fill="url(#w7Fur)"'+ol('#6f86a6',1.6)+'/><path d="M-13-10L-15.6-21L-7.4-14Z" fill="#ffc9d3"/>'+
  '<path d="M6-14L14-28L16-8Z" fill="url(#w7Fur)"'+ol('#6f86a6',1.6)+'/><path d="M8-14L13.4-23L14-10Z" fill="#ffc9d3"/>'+
  '<path d="M-20 0C-20-12-10-18 0-18C12-18 20-10 20 0C20 8 12 12 4 13L-2 18L-8 13C-14 12-20 8-20 0Z" fill="url(#w7Fur)"'+ol('#6f86a6',1.8)+'/>'+
  '<path d="M-8 8C-6 12-2 14 0 18C2 14 6 12 8 8" fill="#fff"/>'+
  '<g class="w7blink"><ellipse cx="-7.4" cy="-2" rx="2.6" ry="3.2" fill="#1d1016"/><ellipse cx="7.4" cy="-2" rx="2.6" ry="3.2" fill="#1d1016"/><circle cx="-6.5" cy="-3.2" r="1.1" fill="#fff"/><circle cx="8.3" cy="-3.2" r="1.1" fill="#fff"/></g>'+
  '<ellipse cx="0" cy="12.6" rx="2.6" ry="1.9" fill="#1d1016"/><path d="M-3 15.6Q0 17.4 3 15.6" fill="none" stroke="#1d1016" stroke-width="1" stroke-linecap="round"/>'+
  '<ellipse cx="-13" cy="5" rx="3.4" ry="2" fill="#ffb0c0" opacity=".75"/><ellipse cx="13" cy="5" rx="3.4" ry="2" fill="#ffb0c0" opacity=".75"/>'+
  '<g transform="translate(-2 -22)"><g class="w7spin">'+flake(0,0,4.4,'#dff4ff',null,null,1.1)+'</g></g></g>'+
  /* paws */
  '<ellipse cx="50" cy="112" rx="7" ry="4.4" fill="url(#w7Fur)"'+ol('#6f86a6',1.4)+'/><ellipse cx="64" cy="113" rx="7" ry="4.4" fill="url(#w7Fur)"'+ol('#6f86a6',1.4)+'/>'+
  spark(112,28,3.2,'#fff')+spark(6,58,3,'#e6f6ff',.8)+spark(72,96,2.4,'#fff',1.4)+
  '<g class="w7fall"><circle cx="20" cy="40" r="1.4" fill="#fff"/></g><g class="w7fall" style="animation-delay:-2.4s"><circle cx="110" cy="20" r="1.2" fill="#fff"/></g>';
/* Snow Day: a thick snow cap with icicles over the top, snowflakes drifting down both sides */
DECO.wfsnowfall=()=>{let ic='';[[18,34,10],[26,26,13],[36,19,8],[48,14,15],[60,12,10],[72,14,14],[84,19,9],[94,26,12],[102,34,8]].forEach(([x,y,h])=>ic+='<path d="M'+(x-2.8)+' '+y+'L'+x+' '+(y+h)+'L'+(x+2.8)+' '+y+'Z" fill="url(#w7IceL)"'+ol('#4f7fb3',1)+'/><path d="M'+(x-1)+' '+(y+1)+'L'+(x-.3)+' '+(y+h*.6)+'" stroke="#fff" stroke-width=".8"/>');
  return DEFS+ic+snowCap('M4 46C6 30 18 22 26 22C30 12 44 6 52 10C58 2 72 4 76 10C86 6 98 14 98 22C108 22 116 32 116 46C110 38 100 34 92 34C82 26 70 26 60 30C50 26 38 26 28 34C20 34 10 38 4 46Z')+
    '<path d="M16 34C22 28 30 26 36 28M54 16C60 12 68 12 72 16M86 24C92 24 98 28 102 32" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/>'+
    '<path d="M20 40C30 32 46 30 60 34C74 30 90 32 100 40" fill="none" stroke="#a9c3e0" stroke-width="1.2" stroke-linecap="round" opacity=".8"/>'+
    hollyCluster(88,14,20,.9)+
    [[6,66,5],[114,70,5.5],[12,92,4],[108,96,4],[30,112,3],[90,112,3.4]].map(([x,y,r],i)=>'<g class="w7fall" style="animation-delay:-'+(i*.7)+'s"><g transform="translate('+x+' '+y+')">'+flake(0,0,r,'#fff',null,null,r*.22)+'</g></g>').join('')+
    spark(60,2,3.4,'#fff')+spark(4,30,2.6,'#e6f6ff',.6)+spark(116,26,2.6,'#e6f6ff',1.2)};
/* Santa's Sleigh: the sleigh flying over the top right on a trail of gold sparkles, Rudolph's nose glowing in front */
DECO.wfsleigh=()=>{const trail='M4 76C10 50 28 34 48 30C58 28 64 30 70 32';
  return DEFS+'<path d="'+trail+'" fill="none" stroke="#ffd44d" stroke-width="3" stroke-linecap="round" stroke-dasharray=".1 6" class="w7dash" opacity=".95"/><path d="'+trail+'" fill="none" stroke="#fff1b0" stroke-opacity=".35" stroke-width="7" stroke-linecap="round"/>'+
  spark(14,52,3.4,'#ffe58a',.2)+spark(30,38,2.8,'#fff',.8)+spark(48,30,3.4,'#ffe58a',1.4)+spark(6,64,2.4,'#fff',.5)+
  '<g class="w7bob"><g transform="translate(80 34) rotate(-14) scale(.92)">'+
    /* reindeer */
    '<g transform="translate(26 -6)"><path d="M-12 4C-12-2-4-4 2-2L6 6C2 10-8 10-12 4Z" fill="#9a5a2a"'+ol('#3a1c08',1.2)+'/><path d="M-10 6L-12 12M-4 8L-5 13M2 6L4 11" stroke="#3a1c08" stroke-width="1.6" stroke-linecap="round"/>'+
    '<path d="M2-2L8-10" stroke="#3a1c08" stroke-width="4" stroke-linecap="round"/><path d="M2-2L8-10" stroke="#9a5a2a" stroke-width="2.4" stroke-linecap="round"/><circle cx="9" cy="-11" r="3.6" fill="#9a5a2a"'+ol('#3a1c08',1.1)+'/>'+
    '<path d="M7-14L4-20M4-20L1-21M4-20L5-23M10-14L12-20M12-20L10-22M12-20L15-21" stroke="#6a3a14" stroke-width="1.2" stroke-linecap="round"/>'+
    '<circle class="w7glow" cx="12.6" cy="-10.4" r="3.6" fill="#ff3b4f" opacity=".45"/><circle cx="12.6" cy="-10.4" r="1.7" fill="#ff3b4f"/></g>'+
    '<path d="M-4 2C6 0 14-4 22-6" stroke="#c9a46a" stroke-width=".9"/>'+
    /* sleigh */
    '<path d="M-24 4C-24-8-18-10-14-10H4C10-10 12-4 8 2C6 6 2 8-6 8H-18C-22 8-24 6-24 4Z" fill="url(#w7Red)"'+ol('#5a0712',1.4)+'/>'+
    '<path d="M-22 12H8C12 12 14 10 14 6" fill="none" stroke="#6b4103" stroke-width="3.6" stroke-linecap="round"/><path d="M-22 12H8C12 12 14 10 14 6" fill="none" stroke="url(#w7Gold)" stroke-width="2" stroke-linecap="round"/><path d="M-16 8V12M0 8V12" stroke="#6b4103" stroke-width="1.6"/>'+
    '<path d="M-20-2C-14 0-4 0 4-2" fill="none" stroke="#ffd44d" stroke-width="1.4" stroke-linecap="round"/>'+
    /* sack + santa */
    '<path d="M-22-8C-26-16-20-22-14-20C-10-24-4-20-6-12Z" fill="#8a5a2a"'+ol('#3a1c08',1.2)+'/><rect x="-21" y="-19" width="6" height="5" rx="1" fill="url(#w7BB)" transform="rotate(-14 -18 -16)"/>'+
    '<path d="M-6-10C-6-18 2-18 2-10Z" fill="url(#w7Red)"'+ol('#5a0712',1.1)+'/><circle cx="-2" cy="-20" r="4" fill="#ffd9bf"'+ol('#8a4a2a',1)+'/><path d="M-6-21C-6-28 2-30 4-24L-6-21Z" fill="url(#w7Red)"'+ol('#5a0712',1)+'/><circle cx="4.6" cy="-24.6" r="1.6" fill="#fff"/><path d="M-6.4-21.4H2" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/><path d="M-5-18C-4-14 0-14 1-18" fill="#fff"/>'+
  '</g></g>'+spark(112,56,3,'#fff',.4)+spark(70,8,2.6,'#fff',1)};
Object.entries(DECO).forEach(([id,fn])=>ICH.Decos.add(id,fn));
if(ICH.XmasArt)ICH.XmasArt.DECO=Object.assign(ICH.XmasArt.DECO||{},DECO);

/* ======================= nameplates: one wide scene each, like Discord's ======================= */
/* The scene (viewBox 320x48) sits at the right end of the row and fades out toward the name; a light moving layer (snow,
   sparkles or twinkling lights) goes on top. Rows pause it until hovered, like the other nameplates. */
const NSVG='http://www.w3.org/2000/svg';
const uri=svg=>'url("data:image/svg+xml,'+encodeURIComponent(svg)+'")';
const scene=(defs,body)=>'<svg xmlns="'+NSVG+'" viewBox="0 0 320 48" width="320" height="48" preserveAspectRatio="xMaxYMid slice"><defs>'+defs+'</defs>'+body+'</svg>';
const L=(id,s,x2,y2)=>lg(id,s,0,0,x2==null?0:x2,y2==null?1:y2),RG=(id,s,cx,cy,r)=>rg(id,s,cx,cy,r);
const sp4=(x,y,r,c,o)=>'<path d="M'+f(x)+' '+f(y-r)+'Q'+f(x+r*.15)+' '+f(y-r*.15)+' '+f(x+r)+' '+f(y)+'Q'+f(x+r*.15)+' '+f(y+r*.15)+' '+f(x)+' '+f(y+r)+'Q'+f(x-r*.15)+' '+f(y+r*.15)+' '+f(x-r)+' '+f(y)+'Q'+f(x-r*.15)+' '+f(y-r*.15)+' '+f(x)+' '+f(y-r)+'Z" fill="'+(c||'#fff')+'"'+(o!=null?' opacity="'+o+'"':'')+'/>';
const stars=(n,x0,x1,y0,y1,seed)=>{let o='',r=seed||7;const rnd=()=>{r=(r*9301+49297)%233280;return r/233280};for(let i=0;i<n;i++)o+='<circle cx="'+f(x0+rnd()*(x1-x0))+'" cy="'+f(y0+rnd()*(y1-y0))+'" r="'+f(.4+rnd()*.8)+'" fill="#fff" opacity="'+f(.35+rnd()*.6)+'"/>';return o};
const pine=(x,y,h,c,snow)=>{const w=h*.42;return '<path d="M'+f(x)+' '+f(y-h)+'L'+f(x+w*.55)+' '+f(y-h*.55)+'H'+f(x+w*.3)+'L'+f(x+w)+' '+f(y-h*.12)+'H'+f(x-w)+'L'+f(x-w*.3)+' '+f(y-h*.55)+'H'+f(x-w*.55)+'Z" fill="'+(c||'#0d3a24')+'"/>'+
  (snow?'<path d="M'+f(x)+' '+f(y-h)+'L'+f(x+w*.3)+' '+f(y-h*.7)+'Q'+f(x)+' '+f(y-h*.62)+' '+f(x-w*.3)+' '+f(y-h*.7)+'Z" fill="#fff" opacity=".9"/><path d="M'+f(x-w*.55)+' '+f(y-h*.55)+'Q'+f(x)+' '+f(y-h*.45)+' '+f(x+w*.55)+' '+f(y-h*.55)+'" stroke="#fff" stroke-width="1.2" fill="none" opacity=".85"/>':'')+'<rect x="'+f(x-1)+'" y="'+f(y-h*.12)+'" width="2" height="'+f(h*.12)+'" fill="#3a2410"/>'};
const pix=(x0,y0,rows,c,s)=>{let o='';rows.forEach((r,j)=>{for(let i=0;i<r.length;i++)if(r[i]==='#')o+='<rect x="'+f(x0+i*s)+'" y="'+f(y0+j*s)+'" width="'+f(s)+'" height="'+f(s)+'" fill="'+c+'"/>'});return o};
const house=(x,y,w,h,wall,roof)=>{const rx=x-3,rw=w+6;return '<rect x="'+x+'" y="'+(y-h)+'" width="'+w+'" height="'+h+'" fill="'+wall+'"/>'+
  '<path d="M'+rx+' '+(y-h)+'L'+(x+w/2)+' '+(y-h-w*.55)+'L'+(rx+rw)+' '+(y-h)+'Z" fill="'+(roof||'#2a2f4a')+'"/><path d="M'+(rx-1)+' '+(y-h+.5)+'L'+(x+w/2)+' '+(y-h-w*.55-1)+'L'+(rx+rw+1)+' '+(y-h+.5)+'Q'+(x+w*.8)+' '+(y-h-w*.12)+' '+(x+w/2)+' '+(y-h-w*.3)+'Q'+(x+w*.2)+' '+(y-h-w*.12)+' '+(rx-1)+' '+(y-h+.5)+'Z" fill="#f2f7fd" stroke="#9fb4cc" stroke-width=".6" stroke-linejoin="round"/>'+
  '<rect x="'+(x+w*.2)+'" y="'+(y-h*.72)+'" width="'+(w*.26)+'" height="'+(h*.3)+'" fill="#ffd36a"/><rect x="'+(x+w*.56)+'" y="'+(y-h*.72)+'" width="'+(w*.26)+'" height="'+(h*.3)+'" fill="#ffc24a"/>'+
  '<circle cx="'+(x+w*.5)+'" cy="'+(y-h*.55)+'" r="'+(w*.6)+'" fill="url(#gW)" opacity=".5"/>'};
const NP={
  wfsweater:{a:'#8e0d24',b:'#c3162f',fx:'spark',mask:'linear-gradient(90deg,transparent 0,transparent 22%,rgba(0,0,0,.35) 40%,#000 66%)',scene:()=>{const knit='<pattern id="kn" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M0 0L3 5.4L6 0" fill="none" stroke="#7a0a1d" stroke-width="1.4"/><path d="M.6 .2L3 4.4L5.4 .2" fill="none" stroke="#e0304a" stroke-width=".8" opacity=".7"/></pattern>'+
      '<pattern id="kg" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M0 0L3 5.4L6 0" fill="none" stroke="#0b4a24" stroke-width="1.4"/><path d="M.6 .2L3 4.4L5.4 .2" fill="none" stroke="#3cc070" stroke-width=".8" opacity=".7"/></pattern>';
    const tree=['...#...','..###..','.#####.','..###..','.#####.','#######','...#...'],fl=['#.#.#','.###.','##.##','.###.','#.#.#'],dia=['..#..','.#.#.','#...#','.#.#.','..#..'];
    let m='';for(let x=120,i=0;x<320;x+=26,i++)m+=i%2?pix(x,15.6,fl,'#fff',2.4):pix(x-2,14.4,tree,'#2fd174',2.4);
    let b='';for(let x=100;x<320;x+=12)b+=pix(x,3,dia,'#fff',1.4)+pix(x+6,38.4,dia,'#fff',1.4);
    return scene(knit,'<rect width="320" height="48" fill="#b3122e"/><rect width="320" height="48" fill="url(#kn)"/><rect y="11" width="320" height="26" fill="#0f5a2e"/><rect y="11" width="320" height="26" fill="url(#kg)" opacity=".8"/>'+
      '<rect y="10" width="320" height="2" fill="#fff"/><rect y="36" width="320" height="2" fill="#fff"/>'+m+b)}},
  wfvillage:{a:'#0a1733',b:'#1d3a6c',fx:'snow',scene:()=>scene(L('sky',[[0,'#0a1733'],[1,'#2a4f8a']])+RG('gW',[[0,'#ffd36a',.9],[1,'#ffd36a',0]])+RG('moon',[[0,'#fffbe8',1],[.5,'#fff2c0',.35],[1,'#fff2c0',0]]),
      '<rect width="320" height="48" fill="url(#sky)"/>'+stars(40,90,320,0,26,3)+'<circle cx="300" cy="11" r="18" fill="url(#moon)"/><circle cx="300" cy="11" r="6.5" fill="#fff8dc"/>'+
      '<path d="M90 36Q150 22 210 32T320 26V48H90Z" fill="#3d5f96" opacity=".7"/>'+pine(162,40,16,'#123a2e',1)+pine(312,38,18,'#123a2e',1)+
      house(176,40,20,14,'#8a4a2a','#3a2a4a')+house(206,40,16,11,'#5a6a8a','#2a2f4a')+
      /* church */
      '<rect x="230" y="22" width="22" height="18" fill="#6a5a7a"/><path d="M227 22L241 12L255 22Z" fill="#2a2f4a"/><path d="M226 23L241 11L256 23Q248 19 241 16Q234 19 226 23Z" fill="#f2f7fd" stroke="#9fb4cc" stroke-width=".6"/><rect x="238" y="6" width="6" height="10" fill="#6a5a7a"/><path d="M237 6L241 -2L245 6Z" fill="#2a2f4a"/><path d="M241 -2V-6M239 -4H243" stroke="#ffd36a" stroke-width="1"/>'+
      '<path d="M237 40V33Q241 29 245 33V40Z" fill="#ffc24a"/><circle cx="241" cy="28" r="9" fill="url(#gW)" opacity=".5"/>'+
      house(262,40,18,13,'#a0502a','#3a2a4a')+house(286,40,14,10,'#5a6a8a','#2a2f4a')+pine(274,42,12,'#0f3326',1)+
      '<path d="M90 42Q140 36 190 40T260 38T320 40V48H90Z" fill="#e8f1fb"/><path d="M90 44Q150 40 210 44T320 43" stroke="#b8cbe2" stroke-width="1" fill="none"/>')},
  wfreindeer:{a:'#140f33',b:'#2c2468',fx:'snow',scene:()=>scene(L('sky',[[0,'#0d0a26'],[1,'#3a2f7a']])+RG('moon',[[0,'#fffbe8',1],[.55,'#fff2c0',.3],[1,'#fff2c0',0]]),
      '<rect width="320" height="48" fill="url(#sky)"/>'+stars(46,90,320,0,30,11)+'<circle cx="246" cy="17" r="30" fill="url(#moon)"/><circle cx="246" cy="17" r="13" fill="#fff6d6"/><circle cx="242" cy="13" r="2.4" fill="#efe0b0"/><circle cx="251" cy="21" r="1.6" fill="#efe0b0"/>'+
      /* sleigh + team across the moon */
      '<g fill="#1a1030" transform="translate(212 14)">'+[0,13,26].map(x=>'<path transform="translate('+(x+18)+' -'+(x*.18)+')" d="M0 4C0 1 4 0 8 1L10-2L11-6L12-2L14-5L13-1C15 0 15 2 13 3L12 5L13 9H12L10 6H4L2 9H1L2 5Z"/>').join('')+
      '<path d="M-6 6C-6 2-4 0-1 0H8C10 0 11 3 9 6C8 8 6 9 2 9H-3C-5 9-6 8-6 6Z"/><path d="M-6 12H10C12 12 13 11 13 9" fill="none" stroke="#1a1030" stroke-width="1.4"/><path d="M8 4C16 3 22 1 30 -2" stroke="#1a1030" stroke-width=".6"/><circle cx="0" cy="-2" r="2.4"/><path d="M-2-3L0-8L3-3Z"/></g>'+
      '<circle cx="267" cy="5.6" r="1.1" fill="#ff3b4f"/><circle cx="267" cy="5.6" r="2.8" fill="#ff3b4f" opacity=".35"/>'+
      '<path d="M90 40Q160 30 230 38T320 34V48H90Z" fill="#dfe8f7"/>'+pine(170,42,15,'#0b1a2a',1)+pine(184,44,11,'#0b1a2a',1)+pine(296,40,17,'#0b1a2a',1)+pine(310,42,12,'#0b1a2a',1))},
  wfpeppermint:{a:'#a50f2a',b:'#ff8fa3',fx:'spark',scene:()=>{const mintS=(x,y,r)=>{let w='';for(let i=0;i<8;i++){const a=i*45;w+='<path d="M'+x+' '+y+'Q'+f(x+Math.cos((a-22)*R)*r*.9)+' '+f(y+Math.sin((a-22)*R)*r*.9)+' '+f(x+Math.cos(a*R)*r)+' '+f(y+Math.sin(a*R)*r)+'A'+r+' '+r+' 0 0 1 '+f(x+Math.cos((a+22.5)*R)*r)+' '+f(y+Math.sin((a+22.5)*R)*r)+'Z" fill="#e3263d"/>'}
      return '<circle cx="'+x+'" cy="'+(y+2)+'" r="'+r+'" fill="#000" opacity=".18"/><circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="#fff"/>'+w+'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="url(#gl)"/><circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="none" stroke="#8a0718" stroke-width="1.2"/><circle cx="'+x+'" cy="'+y+'" r="'+(r*.22)+'" fill="#fff"/>'};
    const cn=(x,y,rot)=>'<g transform="translate('+x+' '+y+') rotate('+rot+')"><path d="M0 30V0C0-8 11-8 11 0" fill="none" stroke="#8a0718" stroke-width="7.6" stroke-linecap="round"/><path d="M0 30V0C0-8 11-8 11 0" fill="none" stroke="#fff" stroke-width="5.4" stroke-linecap="round"/><path d="M0 30V0C0-8 11-8 11 0" fill="none" stroke="#e3263d" stroke-width="5.4" stroke-dasharray="3 3"/></g>';
    return scene(L('bg',[[0,'#ffd0da'],[1,'#ff8fa3']],1,0)+RG('gl',[[0,'#fff',.0],[.6,'#fff',0],[.85,'#fff',.25],[1,'#fff',0]],.4,.35,.7),
      '<rect width="320" height="48" fill="#c8173a"/><rect width="320" height="48" fill="url(#bg)" opacity=".55"/>'+
      '<g opacity=".25">'+[0,1,2,3,4,5,6,7,8,9,10,11,12,13].map(i=>'<path d="M'+(100+i*16)+' 0L'+(92+i*16)+' 48" stroke="#fff" stroke-width="5"/>').join('')+'</g>'+
      cn(186,10,-18)+mintS(214,32,11)+mintS(252,10,8)+mintS(288,26,19)+cn(262,20,24)+sp4(232,14,3)+sp4(306,6,2.6)+sp4(200,40,2.4))}},
  wficicles:{a:'#0c2a50',b:'#3a86c8',fx:'spark',scene:()=>{let ic='';[[150,12],[160,20],[168,9],[178,26],[188,14],[198,30],[208,11],[218,22],[228,34],[238,16],[248,26],[258,12],[268,30],[278,18],[288,36],[298,14],[308,24],[316,12]].forEach(([x,h])=>{const w=h>20?5:3.6;
      ic+='<path d="M'+(x-w)+' 3L'+x+' '+(3+h)+'L'+(x+w)+' 3Z" fill="url(#ice)"/><path d="M'+(x-w*.45)+' 4L'+(x-.4)+' '+(3+h*.75)+'" stroke="#fff" stroke-width=".9" opacity=".9"/><path d="M'+(x+w*.2)+' 4L'+(x+.6)+' '+(3+h*.6)+'" stroke="#2a6db0" stroke-width=".6" opacity=".6"/>'});
    return scene(L('bg',[[0,'#0a2448'],[1,'#3f8fd2']],1,0)+L('ice',[[0,'#ffffff'],[.5,'#c9ecff'],[1,'#6cb8ee']],1,0)+RG('fr',[[0,'#ffffff',.45],[1,'#ffffff',0]]),
      '<rect width="320" height="48" fill="url(#bg)"/><ellipse cx="250" cy="30" rx="90" ry="26" fill="url(#fr)"/>'+ic+
      '<path d="M120 0H320V4Q310 8 300 4Q290 8 280 4Q270 9 260 4Q250 8 240 4Q230 8 220 4Q210 9 200 4Q190 8 180 4Q170 8 160 4Q150 9 140 4Q130 7 120 4Z" fill="#f4faff"/>'+
      '<path d="M180 48Q230 36 280 42Q300 38 320 40V48Z" fill="#f4faff" opacity=".95"/>'+sp4(202,30,2.8)+sp4(266,40,2.4,'#dff4ff')+sp4(296,30,3.2))}},
  wfbaubles:{a:'#250c38',b:'#5c1a50',fx:'spark',scene:()=>{const bb=(x,l,r,c1,c2)=>'<path d="M'+x+' 4V'+(4+l)+'" stroke="#e8cf8f" stroke-width=".8"/><rect x="'+(x-2.2)+'" y="'+(3+l)+'" width="4.4" height="3" rx=".8" fill="#e6b422"/>'+
      '<circle cx="'+x+'" cy="'+(6+l+r)+'" r="'+r+'" fill="url(#'+c1+')"/><ellipse cx="'+(x-r*.35)+'" cy="'+(6+l+r*.6)+'" rx="'+(r*.24)+'" ry="'+(r*.38)+'" fill="#fff" opacity=".75" transform="rotate(-25 '+(x-r*.35)+' '+(6+l+r*.6)+')"/><path d="M'+(x-r*.9)+' '+(6+l+r*1.1)+'Q'+x+' '+(6+l+r*1.5)+' '+(x+r*.9)+' '+(6+l+r*1.1)+'" stroke="'+c2+'" stroke-width="1" fill="none" opacity=".6"/>';
    const G=c=>RG('b'+c[0],[[0,c[1]],[.35,c[2]],[1,c[3]]],.35,.3,.75);
    return scene(L('bg',[[0,'#1e0a30'],[1,'#5c1a50']],1,0)+G(['r','#ffe3e7','#ff4058','#6b0413'])+G(['g','#fff6d0','#f5c22b','#6e4500'])+G(['b','#e2f3ff','#3f9bff','#0c2f78'])+G(['p','#f3e4ff','#a65bff','#36107a'])+G(['e','#e0ffec','#2fc56c','#07401f'])+G(['s','#ffffff','#d7e4f1','#58708c']),
      '<rect width="320" height="48" fill="url(#bg)"/>'+[[170,30,10,'#ff6fae'],[230,40,14,'#ffd44d'],[300,36,12,'#8fd0ff'],[262,10,8,'#c48bff']].map(([x,y,r,c])=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'" opacity=".16"/>').join('')+
      '<path d="M130 2Q200 8 320 1" stroke="#06331a" stroke-width="8" fill="none" stroke-linecap="round"/><path d="M130 2Q200 8 320 1" stroke="#23884a" stroke-width="5.4" fill="none" stroke-linecap="round"/><path d="M130 1Q200 7 320 0" stroke="#7fe0a2" stroke-width="1" fill="none" stroke-dasharray="1 3" stroke-linecap="round"/>'+
      bb(160,6,6,'br','#fff')+bb(180,14,7.5,'bg','#fff')+bb(202,4,6.5,'bb','#fff')+bb(224,18,8.5,'bp','#fff')+bb(248,8,7,'be','#fff')+bb(270,20,9,'br','#fff')+bb(292,6,7.5,'bs','#fff')+bb(312,14,6.5,'bg','#fff')+sp4(190,38,2.6)+sp4(258,40,2.2)+sp4(300,40,2.8,'#ffe9a8'))}},
  wfgarland:{a:'#0a2416',b:'#1d4a2e',fx:'lights',scene:()=>{const P=[[110,2],[160,2],[210,2],[260,2],[310,2]];let path='M'+P[0].join(' ');for(let i=1;i<P.length;i++)path+='Q'+((P[i-1][0]+P[i][0])/2)+' 22 '+P[i].join(' ');
    const C=['#ff4d5e','#ffd84d','#4dd2ff','#7dff8a','#ff7ad9'];let lights='';for(let i=0;i<4;i++){const x0=P[i][0];[.2,.5,.8].forEach((t,j)=>{const x=x0+50*t,y=2+20*2*t*(1-t)*1.0+3,c=C[(i*3+j)%5];lights+='<circle cx="'+x+'" cy="'+(y+4)+'" r="6" fill="'+c+'" opacity=".28"/><ellipse cx="'+x+'" cy="'+(y+4)+'" rx="2.2" ry="3" fill="'+c+'"/><rect x="'+(x-1.4)+'" y="'+y+'" width="2.8" height="2" fill="#3a4a3a"/>'})}
    return scene(L('bg',[[0,'#0a2416'],[1,'#1f5534']],1,0),'<rect width="320" height="48" fill="url(#bg)"/>'+[[150,36,9,'#ffd84d'],[200,30,12,'#ff4d5e'],[255,38,10,'#4dd2ff'],[300,30,13,'#7dff8a']].map(([x,y,r,c])=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'" opacity=".12"/>').join('')+
      '<path d="'+path+'" stroke="#06331a" stroke-width="9" fill="none" stroke-linecap="round"/><path d="'+path+'" stroke="#2c9d58" stroke-width="6" fill="none" stroke-linecap="round"/><path d="'+path+'" stroke="#8be8ad" stroke-width="1.2" fill="none" stroke-dasharray="1.5 3"/>'+lights+
      P.slice(1,4).map(([x])=>'<g transform="translate('+x+' 3)"><path d="M0 0C-3-4-9-4-8 0C-7 3-3 2 0 0ZM0 0C3-4 9-4 8 0C7 3 3 2 0 0Z" fill="#e3263d"/><path d="M-1 1L-4 8M1 1L4 8" stroke="#e3263d" stroke-width="2"/><circle r="1.8" fill="#b8102a"/></g>').join(''))}},
  wfcookies:{a:'#3a1a08',b:'#8a4a1c',fx:'spark',scene:()=>{const gm=(x,y,s,r)=>'<g transform="translate('+x+' '+y+') rotate('+r+') scale('+s+')"><path d="M0-11A5 5 0 1 1 0-1A5 5 0 1 1 0-11ZM-4 0H4L10-2L11 2L5 3L6 12L2 12L0 7L-2 12L-6 12L-5 3L-11 2L-10-2Z" fill="#c4732f" stroke="#6a3410" stroke-width="1"/><circle cx="-1.8" cy="-7" r=".9" fill="#3a1804"/><circle cx="1.8" cy="-7" r=".9" fill="#3a1804"/><path d="M-2-4Q0-2.6 2-4M-8 0.4L-6 0M6 0L8 .4M-4 10.6L-2 10.6M2 10.6L4 10.6" stroke="#fff" stroke-width=".9" fill="none"/><circle cy="2" r=".9" fill="#ff4d6d"/><circle cy="5" r=".9" fill="#4dd2a0"/></g>';
    const starC=(x,y,r)=>'<path transform="translate('+x+' '+y+') rotate(-10)" d="M0-10L3-3.4L10-3L4.6 1.8L6.4 9L0 5L-6.4 9L-4.6 1.8L-10-3L-3-3.4Z" fill="#d68a3f" stroke="#6a3410" stroke-width="1"/><path transform="translate('+x+' '+y+') rotate(-10)" d="M0-6L1.8-2L6-1.8L2.8 1L3.8 5.4L0 3L-3.8 5.4L-2.8 1L-6-1.8L-1.8-2Z" fill="none" stroke="#fff" stroke-width="1"/>';
    const round=(x,y,r,c)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="#d9a066" stroke="#6a3410" stroke-width="1"/><circle cx="'+x+'" cy="'+y+'" r="'+(r*.72)+'" fill="'+c+'"/>'+[0,1,2,3,4].map(i=>'<rect x="'+(x-r*.4+i*r*.2)+'" y="'+(y-r*.3+(i%2)*r*.35)+'" width="2" height=".9" fill="'+['#ff4d6d','#4dd2a0','#ffd84d','#4dd2ff','#fff'][i]+'" transform="rotate('+(i*40)+' '+(x-r*.4+i*r*.2)+' '+(y-r*.3)+')"/>').join('');
    return scene(L('bg',[[0,'#3a1a08'],[1,'#8a4a1c']],1,0)+L('tray',[[0,'#e8eef5'],[1,'#8a98a8']]),
      '<rect width="320" height="48" fill="url(#bg)"/><g stroke="#2a1204" stroke-width=".8" opacity=".35" fill="none"><path d="M100 9Q200 6 320 10M100 22Q210 25 320 20M100 36Q200 33 320 38"/></g>'+
      '<rect x="176" y="5" width="150" height="42" rx="7" fill="#000" opacity=".25" transform="translate(2 2)"/><rect x="176" y="5" width="150" height="42" rx="7" fill="url(#tray)"/><rect x="180" y="9" width="146" height="34" rx="5" fill="#c9d4e0"/><path d="M182 11H320" stroke="#fff" stroke-width="1" opacity=".7"/>'+
      gm(198,26,1.1,-8)+starC(226,20,1)+round(250,31,9,'#fff3f6')+gm(276,24,1.05,10)+round(302,17,8,'#e3263d')+starC(306,37,1)+sp4(236,8,2)+sp4(284,40,2.2))}},
  wfnorthstar:{a:'#070f28',b:'#1a2f63',fx:'snow',scene:()=>scene(L('sky',[[0,'#070f28'],[1,'#22407a']])+RG('sg',[[0,'#fff7d0',1],[.25,'#ffe58a',.55],[1,'#ffe58a',0]])+RG('gW',[[0,'#ffd36a',.9],[1,'#ffd36a',0]]),
      '<rect width="320" height="48" fill="url(#sky)"/>'+stars(50,100,320,0,34,21)+
      '<circle cx="284" cy="12" r="22" fill="url(#sg)"/><path d="M284-6L286.4 9.6L302 12L286.4 14.4L284 30L281.6 14.4L266 12L281.6 9.6Z" fill="#fff7d0"/><path d="M284 2L285 11L294 12L285 13L284 22L283 13L274 12L283 11Z" fill="#fff"/>'+
      '<path d="M100 44Q170 30 230 38T320 32V48H100Z" fill="#cfdcf0"/><path d="M150 48Q210 38 260 44T320 42V48Z" fill="#eef4fb"/>'+
      '<rect x="228" y="30" width="16" height="10" fill="#6a3a1a"/><path d="M225 31L236 23L247 31Z" fill="#2a2f4a"/><path d="M224 31.6L236 22.6L248 31.6" fill="none" stroke="#fff" stroke-width="2.4"/><rect x="231" y="33" width="5" height="4" fill="#ffd36a"/><circle cx="233.5" cy="35" r="7" fill="url(#gW)" opacity=".55"/>'+
      pine(212,42,14,'#0b1a2a',1)+pine(256,40,16,'#0b1a2a',1)+pine(268,42,11,'#0b1a2a',1)+pine(310,40,15,'#0b1a2a',1))}
};
const FXT={snow:'<svg xmlns="'+NSVG+'" width="64" height="48" viewBox="0 0 64 48"><g fill="#fff"><circle cx="6" cy="8" r="1.3" opacity=".9"/><circle cx="22" cy="30" r="1" opacity=".7"/><circle cx="38" cy="14" r="1.6" opacity=".85"/><circle cx="52" cy="38" r="1.1" opacity=".6"/><circle cx="58" cy="4" r=".8" opacity=".7"/><circle cx="30" cy="44" r="1.3" opacity=".8"/></g></svg>',
  spark:'<svg xmlns="'+NSVG+'" width="80" height="48" viewBox="0 0 80 48">'+sp4(12,10,2.4,'#fff',.9)+sp4(46,34,1.8,'#fff',.7)+sp4(68,16,2.8,'#fff8d0',.9)+sp4(28,42,1.4,'#fff',.6)+'</svg>',
  lights:'<svg xmlns="'+NSVG+'" width="90" height="48" viewBox="0 0 90 48"><circle cx="14" cy="34" r="3" fill="#fff6c0" opacity=".55"/><circle cx="54" cy="40" r="2.2" fill="#fff" opacity=".45"/><circle cx="76" cy="28" r="2.6" fill="#ffe0f0" opacity=".5"/></svg>'};
css+='@keyframes w7npSnow{from{background-position:0 0,0 0}to{background-position:-32px 48px,-64px 96px}}@keyframes w7npSpark{0%,100%{opacity:.25}50%{opacity:1}}';
Object.entries(NP).forEach(([k,n])=>{const sel='.npbg.npbg-'+k;
  css+=sel+'{--np-a:'+n.a+';--np-b:'+n.b+';--np-glow:'+n.b+';background:linear-gradient(90deg,'+n.a+','+n.b+')}'+
    sel+'::before{display:block!important;background:'+uri(n.scene())+' right center/auto 100% no-repeat!important;opacity:1;animation:none!important;-webkit-mask:'+(n.mask||'linear-gradient(90deg,transparent 0,rgba(0,0,0,.2) 18%,#000 52%)')+';mask:'+(n.mask||'linear-gradient(90deg,transparent 0,rgba(0,0,0,.2) 18%,#000 52%)')+'}'+
    sel+'::after{background:linear-gradient(90deg,rgba(0,0,0,.38) 0,rgba(0,0,0,.12) 38%,rgba(0,0,0,0) 62%)}'+
    sel+'>.npm{display:block!important;position:absolute;inset:0;z-index:1;pointer-events:none;-webkit-mask:linear-gradient(90deg,transparent 0,#000 45%);mask:linear-gradient(90deg,transparent 0,#000 45%);opacity:.95;'+
      (n.fx==='snow'?'background:'+uri(FXT.snow)+' 0 0/64px 48px repeat,'+uri(FXT.snow)+' 20px 10px/42px 32px repeat;animation:w7npSnow 7s linear infinite':
       'background:'+uri(FXT[n.fx])+' 0 0/auto 100% repeat-x;animation:w7npSpark '+(n.fx==='lights'?'1.6':'2.6')+'s ease-in-out infinite')+'}'+
    sel+'>.npm>b{display:none!important}'});
css+=':is(.dmrow,.frow,.mrow,.userpanel)>.npbg>.npm{animation-play-state:paused}:is(.dmrow,.frow,.mrow,.userpanel):hover>.npbg>.npm{animation-play-state:running}'+
  '.reduce-motion .npbg>.npm,html.reduce-motion .npbg>.npm,.anim-still .npbg>.npm{animation:none!important}';

/* ======================= name styles: font + colours + a moving shine, outlined so they stay readable ======================= */
const TXT='-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-fill-color:transparent;';
const shineL=a=>'linear-gradient(105deg,transparent 0 38%,rgba(255,255,255,'+(a||.85)+') 47%,rgba(255,255,255,'+(a||.85)+') 50%,transparent 59% 100%)';
const NSX={
  wfholly:{font:"'Mountains of Christmas','Pacifico',cursive",w:700,bg:shineL(.7)+',linear-gradient(90deg,#43e08a 0%,#9dffc4 30%,#ff5a6c 55%,#ffd0d6 75%,#43e08a 100%)',sz:'250% 100%,220% 100%',anim:'w7Shine 5s linear infinite,w7Pan 9s linear infinite',f:'drop-shadow(0 1px 0 #06331a) drop-shadow(0 0 3px rgba(67,224,138,.45))',ls:'.02em'},
  wfcocoa:{font:"'Cherry Bomb One','Noto Sans',sans-serif",w:400,bg:shineL(.55)+',linear-gradient(180deg,#fffaf0 0%,#ffe6c4 38%,#d79a62 52%,#8a4f26 100%)',sz:'250% 100%,100% 100%',anim:'w7Shine 6s linear infinite',f:'drop-shadow(0 1px 0 #3a1804) drop-shadow(0 0 2px rgba(215,154,98,.5))',ls:'.02em'},
  wfsnowy:{font:"'Noto Sans',sans-serif",w:900,bg:shineL(1)+',linear-gradient(180deg,#ffffff 0%,#ffffff 45%,#cfeaff 60%,#8fcdf7 100%)',sz:'250% 100%,100% 100%',anim:'w7Shine 4s linear infinite',f:'drop-shadow(0 1px 0 #1f4f86) drop-shadow(0 0 4px rgba(170,220,255,.85))',ls:'.01em'},
  wfember:{font:"'Bangers','Noto Sans',sans-serif",w:400,bg:'linear-gradient(0deg,#ff2a00 0%,#ff7a1a 30%,#ffc23d 60%,#fff3c4 85%,#ffffff 100%)',sz:'100% 160%',anim:'w7Fire 1.4s ease-in-out infinite alternate',f:'drop-shadow(0 1px 0 #5a0d00) drop-shadow(0 0 5px rgba(255,110,30,.7))',ls:'.06em'},
  wfruby:{font:"'Noto Sans',sans-serif",w:900,bg:shineL(1)+',linear-gradient(135deg,#ffd0dd 0%,#ff4d7a 22%,#c80f4a 40%,#ff8fb0 52%,#a00a3a 70%,#ff4d7a 88%,#ffd0dd 100%)',sz:'250% 100%,100% 100%',anim:'w7Shine 3.6s linear infinite',f:'drop-shadow(0 1px 0 #4a0420) drop-shadow(0 0 4px rgba(255,60,120,.55))',ls:'.01em'},
  wfmidnight:{font:"'BioRhyme','Zilla Slab',serif",w:700,bg:shineL(.8)+',linear-gradient(90deg,#9fb4ff 0%,#ffffff 30%,#b8c6ff 50%,#7a8cff 75%,#e8ecff 100%)',sz:'250% 100%,220% 100%',anim:'w7Shine 6s linear infinite,w7Pan 12s linear infinite',f:'drop-shadow(0 1px 0 #10164a) drop-shadow(0 0 5px rgba(120,140,255,.6))',ls:'.01em'},
  wfmint:{font:"'Noto Sans',sans-serif",w:900,bg:shineL(.8)+',repeating-linear-gradient(120deg,rgba(255,255,255,.55) 0 3px,transparent 3px 9px),linear-gradient(180deg,#d8fff1 0%,#5ff0c4 50%,#13a57c 100%)',sz:'250% 100%,auto,100% 100%',anim:'w7Shine 5s linear infinite',f:'drop-shadow(0 1px 0 #04402e) drop-shadow(0 0 3px rgba(63,224,176,.55))',ls:'.01em'},
  wfstarlight:{font:"'Noto Sans',sans-serif",w:900,bg:shineL(1)+',linear-gradient(180deg,#fffbe6 0%,#ffe27a 40%,#e9a40e 70%,#a86a06 100%)',sz:'250% 100%,100% 100%',anim:'w7Shine 3.2s linear infinite',f:'drop-shadow(0 1px 0 #4a2c00) drop-shadow(0 0 5px rgba(255,214,90,.7))',ls:'.02em'},
  wfcandy:{font:"'Noto Sans',sans-serif",w:900,bg:shineL(.6)+',repeating-linear-gradient(120deg,rgba(255,255,255,.75) 0 3px,transparent 3px 9px),linear-gradient(180deg,#ff8a98 0%,#f0283f 55%,#a50f2a 100%)',sz:'250% 100%,auto,100% 100%',anim:'w7Shine 5s linear infinite',f:'drop-shadow(0 1px 0 #4a0410) drop-shadow(0 0 3px rgba(255,80,100,.5))',ls:'.01em'}};
Object.entries(NSX).forEach(([k,v])=>{css+='.ns-'+k+',.nm.ns-'+k+'{font-family:'+v.font+'!important;font-weight:'+v.w+'!important;letter-spacing:'+v.ls+';background:'+v.bg+';background-size:'+v.sz+';'+TXT+'animation:'+v.anim+';filter:'+v.f+';padding:0 .08em;-webkit-text-stroke:0}'});
css+='@keyframes w7Shine{0%{background-position:160% 0,0 0,0 0}60%,100%{background-position:-60% 0,0 0,0 0}}@keyframes w7Pan{to{background-position:-60% 0,-220% 0}}@keyframes w7Fire{from{background-position:0 0}to{background-position:0 100%}}'+
  Object.keys(NSX).map(k=>'.anim-still .ns-'+k+',.reduce-motion .ns-'+k+',html.reduce-motion .ns-'+k).join(',')+'{animation:none!important;background-position:200% 0,0 0,0 0!important}';

/* ======================= chat bubbles: a coloured wash, a patterned side bar and a small picture at the right ======================= */
const corner=b=>uri('<svg xmlns="'+NSVG+'" viewBox="0 0 120 40" width="120" height="40"><defs>'+(b.defs||'')+'</defs>'+b.art+'</svg>');
const BBX={
  wfgold:{wash:'linear-gradient(90deg,rgba(240,178,50,.2),rgba(240,178,50,.06) 55%,rgba(240,178,50,.12))',bar:'linear-gradient(180deg,#fff3b0,#f0b232 40%,#a86a06)',glow:'#f0b232',
    art:sp4(70,12,6,'#ffe58a',.9)+sp4(92,26,4,'#fff6c8',.8)+sp4(108,10,3,'#ffe58a',.7)+sp4(50,30,2.6,'#fff',.6)},
  wfpurple:{wash:'linear-gradient(90deg,rgba(168,85,247,.2),rgba(168,85,247,.06) 55%,rgba(168,85,247,.14))',bar:'linear-gradient(180deg,#f0dcff,#a855f7 45%,#5b1fa8)',glow:'#a855f7',
    art:'<g transform="translate(96 20)"><path d="M0-14L9-4L0 14L-9-4Z" fill="#c38bff" opacity=".55"/><path d="M0-14L0 14M-9-4H9" stroke="#f0dcff" stroke-width="1" opacity=".6"/></g>'+sp4(70,10,3.6,'#f0dcff',.8)+sp4(114,32,2.6,'#fff',.6)},
  wfcocoa:{wash:'linear-gradient(90deg,rgba(168,113,74,.24),rgba(168,113,74,.07) 55%,rgba(168,113,74,.14))',bar:'linear-gradient(180deg,#fff3e0,#d79a62 40%,#6b3a1c)',glow:'#d79a62',
    art:'<g opacity=".8" transform="translate(84 6)"><path d="M6 6C2 2 10-2 6-6M14 6C10 2 18-2 14-6" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".7"/><path d="M0 10H22V26Q22 32 16 32H6Q0 32 0 26Z" fill="#c8102e"/><path d="M22 14C29 14 29 24 22 24" fill="none" stroke="#c8102e" stroke-width="3"/><path d="M0 18H22" stroke="#fff" stroke-width="2.4" stroke-dasharray="2 2"/><ellipse cx="11" cy="10" rx="11" ry="3" fill="#6b3a1c"/></g>'},
  wfmint:{wash:'linear-gradient(90deg,rgba(63,224,176,.2),rgba(63,224,176,.06) 55%,rgba(63,224,176,.12))',bar:'repeating-linear-gradient(180deg,#3fe0b0 0 5px,#ffffff 5px 10px)',glow:'#3fe0b0',
    art:'<g opacity=".75" transform="translate(94 20)"><circle r="13" fill="#fff"/>'+[0,1,2,3,4,5].map(i=>'<path d="M0 0L'+f(Math.cos(i*60*R)*13)+' '+f(Math.sin(i*60*R)*13)+'A13 13 0 0 1 '+f(Math.cos((i*60+30)*R)*13)+' '+f(Math.sin((i*60+30)*R)*13)+'Z" fill="#3fe0b0"/>').join('')+'<circle r="13" fill="none" stroke="#13a57c" stroke-width="1.2"/></g>'+sp4(66,10,3,'#fff',.7)},
  wfruby:{wash:'linear-gradient(90deg,rgba(224,17,95,.2),rgba(224,17,95,.06) 55%,rgba(224,17,95,.13))',bar:'linear-gradient(180deg,#ffd0dd,#e0115f 45%,#7a0630)',glow:'#e0115f',
    art:'<g opacity=".8" transform="translate(94 20)"><path d="M-10-6L-5-12H5L10-6L0 12Z" fill="#e0115f"/><path d="M-10-6H10M-5-12L-3-6L0 12M5-12L3-6L0 12M-3-6H3" stroke="#ffb3cc" stroke-width=".9" fill="none"/></g>'+sp4(76,8,3.4,'#ffd0dd',.9)+sp4(112,30,2.6,'#fff',.7)},
  wfcandy:{wash:'linear-gradient(90deg,rgba(227,38,61,.2),rgba(227,38,61,.06) 55%,rgba(227,38,61,.12))',bar:'repeating-linear-gradient(180deg,#e3263d 0 5px,#ffffff 5px 10px)',glow:'#e3263d',
    art:'<g opacity=".8" transform="translate(88 4) rotate(18)"><path d="M0 32V6C0-2 12-2 12 6" fill="none" stroke="#fff" stroke-width="5.4" stroke-linecap="round"/><path d="M0 32V6C0-2 12-2 12 6" fill="none" stroke="#e3263d" stroke-width="5.4" stroke-dasharray="3 3"/></g>'+sp4(70,12,3,'#fff',.7)+sp4(112,30,2.4,'#ffd0d6',.7)},
  wfpine:{wash:'linear-gradient(90deg,rgba(47,154,85,.22),rgba(47,154,85,.06) 55%,rgba(47,154,85,.13))',bar:'linear-gradient(180deg,#a6f0c0,#2f9a55 45%,#0b4a24)',glow:'#2f9a55',
    art:'<g opacity=".85"><path d="M122 4Q96 10 70 30" stroke="#5a3a1a" stroke-width="2.4" fill="none" stroke-linecap="round"/>'+[[116,6],[108,8],[100,11],[92,15],[84,19],[77,24]].map(([x,y],i)=>[-60,-30,30,60,-90,90].map(a=>'<path d="M'+x+' '+y+'l'+f(Math.cos((a-25)*R)*7)+' '+f(Math.sin((a-25)*R)*7)+'" stroke="'+(i%2?'#2f9a55':'#3cc070')+'" stroke-width="1.6" stroke-linecap="round"/>').join('')).join('')+'<circle cx="88" cy="24" r="3.4" fill="#e3263d"/><circle cx="94" cy="23" r="3" fill="#e3263d"/><circle cx="91" cy="28" r="3" fill="#c8102e"/><circle cx="87" cy="23" r="1" fill="#fff" opacity=".8"/></g>'},
  wfnight:{wash:'linear-gradient(90deg,rgba(77,107,255,.22),rgba(77,107,255,.06) 55%,rgba(77,107,255,.14))',bar:'linear-gradient(180deg,#c0ccff,#4d6bff 45%,#1a2a8a)',glow:'#4d6bff',
    art:'<g opacity=".85"><path d="M102 9A12 12 0 1 0 102 31A9 9 0 1 1 102 9Z" fill="#fff6d6"/>'+sp4(70,10,3.4,'#fff',.9)+sp4(80,30,2.4,'#c0ccff',.8)+sp4(116,14,2.2,'#fff',.7)+'</g>'}};
css+='.bbprev{position:relative;display:flex;gap:10px;align-items:flex-start;padding:8px 12px 8px 16px;border-radius:6px;overflow:hidden;text-align:left;min-width:220px;isolation:isolate}'+
  '.bbprev::before{content:"";position:absolute;inset:0;z-index:-1;background:var(--bb-art) right 10px center/auto min(38px,86%) no-repeat,var(--bb-bg)}.bbprev::after{content:"";position:absolute;left:0;top:0;bottom:0;width:4px;background:var(--bb-bar);box-shadow:0 0 8px var(--bb-glow)}'+
  '.bbprev .bbp-av{flex:none}.bbprev .bbp-t{display:grid;gap:2px;min-width:0}.bbprev .bbp-t b{font-size:14px;color:#fff}.bbprev .bbp-t span{font-size:13px;color:var(--text);opacity:.9;white-space:nowrap}';
Object.entries(BBX).forEach(([k,b])=>{const art=corner(b);
  css+='.msg.bb-'+k+',.bbprev.bb-'+k+'{--bb-bg:'+b.wash+';--bb-bar:'+b.bar+';--bb-glow:color-mix(in srgb,'+b.glow+' 55%,transparent);--bb-art:'+art+'}'+
    '.msg.bb-'+k+'::before{background:'+art+' right 14px center/auto min(38px,86%) no-repeat,'+b.wash+'!important}'+
    '.msg.bb-'+k+'::after{background:'+b.bar+'!important;width:4px!important;box-shadow:0 0 8px color-mix(in srgb,'+b.glow+' 55%,transparent)!important}'});
/* shop / preview: a real-looking message */
if(ICH.XmasArt&&ICH.XmasArt.preview&&ICH.XMAS){const ART=ICH.XmasArt,prev=ART.preview,X=ICH.XMAS;
  ART.preview=function(itemId,u,size){const it=X.ITEMS[itemId];if(it&&it.type==='bb'&&BBX[it.key]){const base=u||{id:'0',username:'you'},nm=ICH.esc(base.display||base.username||'you');
      return '<span class="xm-mini bbprev bb-'+it.key+'"><span class="bbp-av">'+ICH.ui.avatar(Object.assign({},base,{deco:'none',effect:'none'}),28)+'</span><span class="bbp-t"><b>'+nm+'</b><span>Merry Christmas! \u2744\uFE0F</span></span></span>'}
    /* name styles: your avatar and the name big, like a profile header */
    if(it&&it.type==='ns'){const base=u||{id:'0',username:'you'},nm=ICH.esc(base.display||base.username||'you');
      return '<span class="xm-mini nsprev"><span class="nsp-av">'+ICH.ui.avatar(Object.assign({},base,{deco:'none',effect:'none'}),30)+'</span><span class="nm ns-'+it.key+'">'+nm+'</span></span>'}
    /* frames: drawn round a small profile card, the way they show on a real profile */
    if(it&&it.type==='fr'){const base=u||{id:'0',username:'you'};
      return '<span class="xm-mini xm-mini-card frprev has-pfr pfo-'+it.key+'"><span class="xm-mini-av">'+ICH.ui.avatar(Object.assign({},base,{deco:'none',effect:'none'}),24)+'</span><i></i><i class="s"></i>'+(ICH.ui.frameLayer?ICH.ui.frameLayer(it.key):'')+'</span>'}
    return prev.apply(this,arguments)}}

/* ======================= profile frames: a textured ring round the profile and art in the four corners ======================= */
const cornerSvg=(inner,rot)=>uri('<svg xmlns="'+NSVG+'" viewBox="0 0 40 40" width="40" height="40"><defs>'+DEFS.slice(6,-7)+'</defs><g transform="rotate('+rot+' 20 20)">'+inner+'</g></svg>');
const RING='-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask:linear-gradient(#000 0 0) content-box exclude,linear-gradient(#000 0 0)';
const FRX={
  wfcandy:{pfi:'inset 0 0 0 1px #3a0610,inset 0 0 22px 4px rgba(227,38,61,.32)',pfo:'0 0 0 1px rgba(90,7,18,.9),0 0 18px rgba(227,38,61,.5)',pad:6,
    ring:'repeating-linear-gradient(45deg,#e3263d 0 6px,#ffffff 6px 12px)',edge:'#6b0412',
    corner:'<g transform="translate(4 4)">'+cane(6,6,-40,.85,22)+cane(14,2,40,.85,22)+'</g>'+bow(13,12,.62)},
  wfwreath:{pfi:'inset 0 0 0 1px #06331a,inset 0 0 22px 4px rgba(47,191,106,.3)',pfo:'0 0 0 1px rgba(6,51,26,.9),0 0 16px rgba(47,191,106,.45)',pad:7,
    ring:'repeating-linear-gradient(60deg,#1f8a48 0 2px,#2fbf6a 2px 4px,#0f5a2e 4px 6px),repeating-linear-gradient(-60deg,transparent 0 3px,rgba(160,240,190,.35) 3px 4px)',edge:'#06331a',
    corner:hollyCluster(14,14,45,1.05)},
  wfruby:{pfi:'inset 0 0 0 1px #3a0218,inset 0 0 24px 5px rgba(224,17,95,.38)',pfo:'0 0 0 1px rgba(74,4,32,.9),0 0 22px 2px rgba(224,17,95,.55)',pad:5,
    ring:'conic-gradient(from 20deg,#ff4d7a,#8a0f2e,#ffd0dd,#e0115f,#6e0624,#ff8fb0,#c80f4a,#ff4d7a)',edge:'#4a0420',
    corner:'<g transform="translate(14 14) rotate(-45)"><path d="M-8-4L-4-9H4L8-4L0 9Z" fill="#e0115f"'+ol('#4a0420',1.1)+'/><path d="M-8-4H8M-4-9L-2-4L0 9M4-9L2-4L0 9" stroke="#ffb3cc" stroke-width=".8" fill="none"/><path d="M-5-6L-3-8" stroke="#fff" stroke-width="1.2" stroke-linecap="round"/></g>'+spark(28,10,3.4,'#ffd0dd')+spark(9,29,2.6,'#fff')},
  wfaurora:{pfi:'inset 0 0 0 1px #0a1a30,inset 0 0 24px 5px rgba(77,255,181,.3)',pfo:'0 0 0 1px rgba(10,26,48,.9),0 0 22px 2px rgba(77,255,181,.45)',pad:5,anim:'w7FrHue 6s ease-in-out infinite alternate',
    ring:'linear-gradient(135deg,#53ffb8,#37d6ff 30%,#9f7bff 60%,#ff7ad9 80%,#53ffb8)',edge:'#0a1a30',
    corner:spark(14,14,8,'#e7fff6')+spark(28,8,3.2,'#bfffe7',.5)+spark(8,28,2.6,'#d8c8ff',1)},
  wfsnowy:{pfi:'inset 0 0 0 1px #1f4f86,inset 0 0 22px 4px rgba(191,230,255,.35)',pfo:'0 0 0 1px rgba(31,79,134,.9),0 0 18px rgba(191,230,255,.55)',pad:6,
    ring:'linear-gradient(180deg,#ffffff,#d9f0ff 50%,#a9dcfa)',edge:'#1f4f86',top:1,
    corner:flake(15,15,9,'#ffffff',null,null,1.6)},
  wfstar:{pfi:'inset 0 0 0 1px #4a2c00,inset 0 0 22px 4px rgba(240,178,50,.35)',pfo:'0 0 0 1px rgba(74,44,0,.9),0 0 20px 2px rgba(240,178,50,.55)',pad:5,
    ring:'linear-gradient(135deg,#fff3b0,#e6b422 25%,#8d5f06 50%,#ffe27a 75%,#c99a1e)',edge:'#4a2c00',
    corner:'<g transform="translate(15 15)"><path d="M0-11L3-3.6L11-3.4L4.8 1.6L7 9.6L0 5L-7 9.6L-4.8 1.6L-11-3.4L-3-3.6Z" fill="url(#w7Gold)"'+ol('#6b4103',1.1)+'/><path d="M-2-5L-1-7" stroke="#fff" stroke-width="1.2" stroke-linecap="round"/></g>'+spark(30,8,3)+spark(7,30,2.6,'#fff')}};
const snowTop=uri('<svg xmlns="'+NSVG+'" viewBox="0 0 60 14" width="60" height="14" preserveAspectRatio="none"><path d="M0 0H60V6Q54 13 48 7Q42 13 36 7Q30 12 24 7Q18 13 12 7Q6 12 0 6Z" fill="#fff" stroke="#9fbfdf" stroke-width=".8"/><path d="M10 7L12 12L14 7M40 7L42 13L44 7" fill="#dff4ff" stroke="#9fbfdf" stroke-width=".6"/></svg>');
css+='@keyframes w7FrHue{to{filter:hue-rotate(70deg)}}.pf-wfaurora{animation:none!important}';
Object.entries(FRX).forEach(([k,o])=>{const C=[0,90,180,270].map(r=>cornerSvg(o.corner,r)),sz='var(--frc,40px)';
  css+='.pf-'+k+'{--pfi:'+o.pfi+'}.pfo-'+k+'{--pfo:'+o.pfo+'}'+
    '.pf-'+k+'::before{inset:2px;border-radius:inherit;padding:'+o.pad+'px;background:'+o.ring+';box-shadow:inset 0 0 0 1px '+o.edge+';'+RING+(o.anim?';animation:'+o.anim:'')+'}'+
    '.pf-'+k+'::after{inset:-3px;width:auto;height:auto;margin:0;background:'+(o.top?snowTop+' top 6px center/calc(100% - 40px) 12px no-repeat,':'')+C[0]+' top left/'+sz+' no-repeat,'+C[1]+' top right/'+sz+' no-repeat,'+C[2]+' bottom right/'+sz+' no-repeat,'+C[3]+' bottom left/'+sz+' no-repeat}'+
    '.frprev .pf-'+k+'::after{inset:-6px;--frc:20px}'});
css+='.frprev>i.pfr{position:absolute!important;inset:0!important;width:auto!important;height:auto!important;background:none!important;border-radius:10px;opacity:1!important}'+
  Object.keys(FRX).map(k=>'.reduce-motion .pf-'+k+'::before,html.reduce-motion .pf-'+k+'::before,.anim-still .pf-'+k+'::before').join(',')+'{animation:none!important}';

/* ---------- styles ---------- */
const el=document.createElement('style');el.id='xmas-art5';el.textContent=css;document.head.appendChild(el);
css+='.nsprev{display:flex;align-items:center;gap:8px;padding:8px 12px;border-radius:10px;background:#1e1f24;box-shadow:inset 0 0 0 1px rgba(255,255,255,.08);max-width:100%}.nsprev .nm{font-size:20px;line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:150px}'+
  '.frprev{overflow:visible!important;border-radius:10px}.frprev>.pfr{border-radius:10px}';
ICH.XmasArt5={css:()=>css,NP};
})();

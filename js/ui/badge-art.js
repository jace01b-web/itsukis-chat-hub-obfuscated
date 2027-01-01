/* js/ui/badge-art.js - v1.30.5: every profile badge, redrawn. Metal rims, enamel, real light and shadow, a different outline for each kind so
 * they can be told apart at 20 pixels. Each badge is its own little picture (<img> with an svg inside), so gradients can't clash between two
 * badges and a list with hundreds stays light. Also the text you see when you point at one (place, year, when it was given).
 * Loaded after xmas-art3.js. All original, drawn in code. */
(function(){
'use strict';
const ICH=window.ICH,C=ICH.Catalog,X=ICH.XMAS,ART=ICH.XmasArt||{};
const P=(d,f,x)=>'<path d="'+d+'" fill="'+f+'"'+(x?' '+x:'')+'/>',CI=(x,y,r,f,e)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+f+'"'+(e?' '+e:'')+'/>';
const lg=(id,c,v)=>'<linearGradient id="'+id+'" x1="0" y1="0" x2="'+(v?0:1)+'" y2="1">'+c.map((k,i)=>'<stop offset="'+(i/(c.length-1)).toFixed(2)+'" stop-color="'+k+'"/>').join('')+'</linearGradient>';
const rg=(id,c)=>'<radialGradient id="'+id+'" cx=".36" cy=".28" r=".85">'+c.map((k,i)=>'<stop offset="'+(i/(c.length-1)).toFixed(2)+'" stop-color="'+k+'"/>').join('')+'</radialGradient>';
const rot=(n,s,o)=>Array.from({length:n},(_,i)=>'<g transform="rotate('+((o||0)+i*360/n)+' 24 24)">'+s+'</g>').join('');
const GOLD=['#fff3b0','#f7c948','#b87a0c','#ffe08a'],SILVER=['#ffffff','#cfd8e6','#7f8ca3','#eef3fa'],BRONZE=['#ffdcb5','#dd8f4e','#8a4a1c','#f3b987'],ICE=['#ffffff','#9fe0ff','#3f8fe0','#d4f2ff'];
/* a flake arm pointing up from the middle */
const arm=(w,l)=>'<path d="M24 24V'+(24-l)+'M24 '+(24-l*.62)+'l'+(-l*.24)+' '+(-l*.22)+'M24 '+(24-l*.62)+'l'+(l*.24)+' '+(-l*.22)+'" stroke-width="'+w+'" fill="none" stroke-linecap="round"/>';
const flake=(c,w,l)=>'<g stroke="'+c+'">'+rot(6,arm(w,l))+'</g>';
const txt=(t,y,s,f,st)=>'<text x="24" y="'+y+'" text-anchor="middle" font-family="Arial Black,Arial,Helvetica,sans-serif" font-weight="900" font-size="'+s+'" fill="'+f+'"'+(st?' stroke="'+st+'" stroke-width="2.6" paint-order="stroke" stroke-linejoin="round"':'')+(String(t).length>2?' textLength="'+(s*1.95)+'" lengthAdjust="spacingAndGlyphs"':'')+'>'+t+'</text>';
const shine='<path d="M13 18A13 13 0 0 1 24 11" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="2.2" stroke-linecap="round"/>';
/* places: a metal snowflake with a coin and the number */
const place=(m,ink,n,deep)=>lg('m',m)+rg('c',[m[0],m[1],deep])+'<g stroke="'+ink+'" stroke-linejoin="round">'+rot(6,P('M22 15V10.600L16.800 7.600L18.400 4.600L22 6.600V2.800L24 .4L26 2.800V6.600L29.600 4.600L31.200 7.600L26 10.600V15Z','url(#m)','stroke-width="1.300"'))+'</g>'+
  '<g transform="translate(2.400 2.400) scale(.9)">'+CI(24,24,14.200,ink)+CI(24,24,12.900,'url(#m)')+CI(24,24,10.200,'url(#c)','stroke="'+ink+'" stroke-opacity=".55" stroke-width="1"')+txt(n,String(n).length>1?29.600:30.800,String(n).length>1?15:19,ink)+'<path d="M15.400 20.500A9.500 9.500 0 0 1 22 15" fill="none" stroke="#fff" stroke-opacity=".9" stroke-width="1.8" stroke-linecap="round"/></g>';
/* marks: a cut gem that gets richer with every step */
const HEX='M24 2.500L42.600 13.250V34.750L24 45.500L5.400 34.750V13.250Z',HEX2='M24 7L38.700 15.500V32.500L24 41L9.300 32.500V15.500Z';
const mark=(n,rim,g,ink,o)=>lg('r',rim)+lg('g',g)+((o&&o.rays)?'<g fill="url(#r)" stroke="'+ink+'" stroke-width="1">'+rot(6,P('M20 9L24 -.5L28 9Z','url(#r)'),30)+'</g>':'')+'<g'+((o&&o.rays)?' transform="translate(2.400 2.400) scale(.9)"':'')+'>'+P(HEX,'url(#r)','stroke="'+ink+'" stroke-width="1.8" stroke-linejoin="round"')+P(HEX2,'url(#g)','stroke="'+ink+'" stroke-opacity=".5" stroke-width="1"')+
  '<path d="M24 7L38.700 15.500L24 24Z" fill="#fff" fill-opacity=".2"/><path d="M24 7L9.300 15.500L24 24Z" fill="#fff" fill-opacity=".38"/><path d="M9.300 32.500L24 41L24 24Z" fill="#000" fill-opacity=".1"/><path d="M38.700 32.500L24 41L24 24Z" fill="#000" fill-opacity=".2"/>'+
  '<g transform="translate(12.500 4.200) scale(.48)">'+flake('#fff',4.400,17)+'</g>'+txt(n+'K',35.500,String(n).length>2?12.500:15,'#fff',ink)+'</g>';
/* a round enamel pin */
const pin=(rim,en,body,ink)=>lg('r',rim)+rg('e',en)+CI(24,24,22,'url(#r)','stroke="'+(ink||'#0e0e11')+'" stroke-width="1.6"')+CI(24,24,17.800,'url(#e)','stroke="#000" stroke-opacity=".35" stroke-width="1.2"')+body+shine;
const star=(x,y,r,f,e)=>{let d='';for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,q=i%2?r*.45:r;d+=(i?'L':'M')+(x+q*Math.cos(a)).toFixed(2)+' '+(y+q*Math.sin(a)).toFixed(2)}return P(d+'Z',f,e||'')};
const twk=(x,y,r,f)=>P('M'+x+' '+(y-r)+'Q'+x+' '+y+' '+(x+r)+' '+y+'Q'+x+' '+y+' '+x+' '+(y+r)+'Q'+x+' '+y+' '+(x-r)+' '+y+'Q'+x+' '+y+' '+x+' '+(y-r)+'Z',f);
const shield=(rim,en,body)=>lg('r',rim)+lg('e',en,1)+P('M24 2L42 8V23C42 34 34 42 24 46C14 42 6 34 6 23V8Z','url(#r)','stroke="#0e0e11" stroke-width="1.600" stroke-linejoin="round"')+P('M24 7L37.500 11.500V23C37.500 31.500 31.500 37.700 24 41C16.500 37.700 10.500 31.500 10.500 23V11.500Z','url(#e)','stroke="#000" stroke-opacity=".3"')+P('M24 7L10.500 11.500V23C10.500 31.500 16.500 37.700 24 41Z','#fff','fill-opacity=".16"')+body;
const wheel=(rim,a,b,mid)=>{let s='';for(let i=0;i<8;i++){const t=(i*45-90)*Math.PI/180,u=((i+1)*45-90)*Math.PI/180;s+=P('M24 24L'+(24+17.800*Math.cos(t)).toFixed(2)+' '+(24+17.800*Math.sin(t)).toFixed(2)+'A17.800 17.800 0 0 1 '+(24+17.800*Math.cos(u)).toFixed(2)+' '+(24+17.800*Math.sin(u)).toFixed(2)+'Z',i%2?a:b)}
  return pin(rim,[a,a],s+rot(8,CI(24,4.300,1.300,'#fff6c8'),22.500)+mid)};
const ART2={
  wf26gold:['#f7c948',place(GOLD,'#5f3c02',1,'#d8970f')],
  wf26silver:['#cfd8e6',place(SILVER,'#333d50',2,'#9aa7bd')],
  wf26bronze:['#dd8f4e',place(BRONZE,'#4d2509',3,'#b8682c')],
  wf26top10:['#7fd0ff',place(ICE,'#123e78',10,'#57a8ec')],
  wf26mvp:['#e9f5ff',pin(SILVER,['#8fc6ff','#2f6fd0','#173a80'],rg('s',['#ffffff','#e6f2ff','#a9c8ee'])+CI(26.500,26,10.500,'url(#s)','stroke="#173a80" stroke-width="1.400"')+'<path d="M9.500 15.500L15.500 19M8 24H14M10.500 32L15.500 29.500" stroke="#dff0ff" stroke-width="2.200" stroke-linecap="round"/>'+star(26.500,26.300,6.200,'#f7c948','stroke="#8a5a06" stroke-width="1"'))],
  wf26week:['#b98cff',shield(GOLD,['#c79bff','#6a3fd0'],P('M14 27.500L13 17.500L19 21.500L24 14L29 21.500L35 17.500L34 27.500Z','#ffe08a','stroke="#6b4304" stroke-width="1.400" stroke-linejoin="round"')+P('M14.500 29.500H33.500V32.500H14.500Z','#f7c948','stroke="#6b4304" stroke-width="1.200" stroke-linejoin="round"')+CI(24,24,1.700,'#e3263d'))],
  wf26s5k:['#9fe0ff',mark(5,['#f2f8ff','#a9bed6','#dfeaf7'],['#bfeaff','#5cb4e8'],'#1a4568')],
  wf26s10k:['#4fd8c8',mark(10,['#e8fffb','#86cfc6','#d4fbf5'],['#7ff0df','#149c93'],'#064a48')],
  wf26s25k:['#6f9bff',mark(25,SILVER,['#8fb4ff','#2f52d8'],'#14235f')],
  wf26s50k:['#c07bff',mark(50,GOLD,['#dfa6ff','#7a2fd6'],'#37106b')],
  wf26s75k:['#ff6f9f',mark(75,GOLD,['#ff9dbb','#d4145a'],'#5c0528',{rays:1})],
  wf26s100k:['#ffd76a',mark(100,['#fff7cf','#ffd257','#ff9ad5','#9fdcff','#fff3b0'],['#ffcf5a','#ff5fa8','#6a5cff'],'#3c0d52',{rays:1})],
  wf26:['#4fd18b',pin(GOLD,['#3fc07a','#16804a','#0b4d2b'],flake('#f4fffa',3,15)+CI(24,24,2.600,'#fff'))],
  wf26lucky:['#f0b232',wheel(GOLD,'#d81f38','#1c8f4c',CI(24,24,8.800,'#fff6d8','stroke="#6b4304" stroke-width="1.300"')+star(24,24.400,7.200,'#f7c948','stroke="#8a5a06" stroke-width="1"'))],
  wf26spin10:['#c8d0db',wheel(SILVER,'#3b6fd0','#dbe7f7',CI(24,24,6.200,'#fff','stroke="#333d50" stroke-width="1.300"')+CI(24,24,2.600,'#3b6fd0'))],
  wf26spin40:['#f0b232',wheel(GOLD,'#7a2fd6','#f7c948',CI(24,24,6.800,'#fff6d8','stroke="#5f3c02" stroke-width="1.300"')+star(24,24.300,5,'#7a2fd6'))],
  wf26bell:['#f0b232',pin(SILVER,['#e8485c','#b0122c','#6b0618'],lg('b',GOLD)+P('M24 12C18 12 16 17 16 22V28L12.800 33H35.200L32 28V22C32 17 30 12 24 12Z','url(#b)','stroke="#5f3c02" stroke-width="1.400" stroke-linejoin="round"')+CI(24,35,2.800,'#b87a0c','stroke="#5f3c02"')+P('M24 13L17 9V16.500ZM24 13L31 9V16.500Z','#1c8f4c','stroke="#06381c" stroke-width="1" stroke-linejoin="round"')+'<path d="M19.500 18.500C18.900 20 18.800 22 18.800 25" stroke="#fff8d8" stroke-width="2" stroke-linecap="round" fill="none"/>')],
  wf26elf:['#43c46b',pin(GOLD,['#ffe9c9','#f2c08a','#c98646'],P('M12 30C15 19 22 11.500 35.500 10.500C31 16 31.500 23 35 30Z','#1f9d55','stroke="#07401f" stroke-width="1.400" stroke-linejoin="round"')+'<path d="M19 24C21.500 19.500 24.500 16.500 29 14.500" stroke="#8ff0b5" stroke-width="2" stroke-linecap="round" fill="none"/>'+'<rect x="9.500" y="28" width="28" height="7" rx="3.500" fill="#d81f38" stroke="#5c0514" stroke-width="1.300"/>'+CI(35.500,10.800,3.600,'#f7c948','stroke="#5f3c02" stroke-width="1.200"'))],
  wf26eve:['#ffd54a',pin(GOLD,['#4b6be0','#1f2f86','#0c1342'],P('M29 11.500A13 13 0 1 0 36.500 29.500A11 11 0 1 1 29 11.500Z','#ffe58a','stroke="#8a5a06" stroke-width="1"')+twk(33,18,5,'#fff')+twk(27.500,26.500,2.800,'#fff')+CI(37,24.500,1,'#fff'))],
  wf26day:['#43c46b',pin(GOLD,['#ff8a94','#d81f38','#7c0a1e'],P('M24 10L31.500 19H28.500L34 26.500H30.500L36 34H12L17.500 26.500H14L19.500 19H16.500Z','#1f9d55','stroke="#07401f" stroke-width="1.300" stroke-linejoin="round"')+P('M21.800 34H26.200V38.500H21.800Z','#8a5a2e','stroke="#3d2208"')+star(24,10.500,4.600,'#ffe08a','stroke="#8a5a06" stroke-width=".9"')+CI(21,24.500,1.700,'#ffe08a')+CI(27.500,22.500,1.500,'#9fdcff')+CI(26.500,30,1.800,'#ff9ad5')+CI(19,31,1.500,'#9fdcff'))],
  wf27ny:['#ff7eb6',pin(GOLD,['#7c5cff','#35208a','#150a40'],'<g stroke-linecap="round" stroke-width="2.600">'+['#ffe08a','#ff7eb6','#7fd0ff','#ffe08a','#ff7eb6','#7fd0ff','#ffe08a','#8ff0b5'].map((c,i)=>'<g transform="rotate('+i*45+' 24 22)"><path d="M24 17V10.500" stroke="'+c+'"/><circle cx="24" cy="7.800" r="1.100" fill="'+c+'"/></g>').join('')+'</g>'+CI(24,22,2.400,'#fff')+txt('27',39.500,11,'#ffe08a','#150a40'))],
  owner:['#f0b232',shield(GOLD,['#ff7a6b','#b3122a'],P('M12.500 29L11.500 16.500L18.500 21.500L24 12.500L29.500 21.500L36.500 16.500L35.500 29Z','#ffe08a','stroke="#5f3c02" stroke-width="1.400" stroke-linejoin="round"')+P('M13 31H35V34H13Z','#f7c948','stroke="#5f3c02" stroke-width="1.200" stroke-linejoin="round"'))],
  mod:['#5865f2',shield(SILVER,['#58d88a','#137a43'],'<path d="M16.500 24L22 29.500L32 18" stroke="#06381c" stroke-opacity=".5" stroke-width="6.500" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M16.500 23.500L22 29L32 17.500" stroke="#fff" stroke-width="4.200" fill="none" stroke-linecap="round" stroke-linejoin="round"/>')],
  bug:['#23a55a',pin(SILVER,['#a6f08a','#3c9a2c','#1c5a14'],'<path d="M15 19L19 22M33 19L29 22M13.500 27H18M34.500 27H30M15.500 35L19.500 31.500M32.500 35L28.500 31.500M20.500 14L18.500 10.500M27.500 14L29.500 10.500" stroke="#10350b" stroke-width="2.200" stroke-linecap="round"/><ellipse cx="24" cy="27" rx="7" ry="9" fill="#e3263d" stroke="#3d0610" stroke-width="1.400"/><path d="M24 18.500V36" stroke="#3d0610" stroke-width="1.400"/><circle cx="24" cy="17" r="4" fill="#22252c"/><g fill="#3d0610"><circle cx="20.700" cy="25" r="1.500"/><circle cx="27.300" cy="25" r="1.500"/><circle cx="21" cy="30.500" r="1.400"/><circle cx="27" cy="30.500" r="1.400"/></g>')],
  dev:['#23a55a',pin(SILVER,['#5be39a','#178a50','#08452a'],'<path d="M18.500 16.500L11.500 24L18.500 31.500M29.500 16.500L36.500 24L29.500 31.500M26.200 14L21.800 34" stroke="#fff" stroke-width="3.400" fill="none" stroke-linecap="round" stroke-linejoin="round"/>')],
  contributor:['#3fd0c9',pin(GOLD,['#7ff5ee','#1d9c98','#0a4f50'],'<path d="M18.500 16.500L11.500 24L18.500 31.500M29.500 16.500L36.500 24L29.500 31.500" stroke="#fff" stroke-width="3.400" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'+P('M24 29.800C18.300 26 18.800 20.200 21.700 20.200C23.200 20.200 24 21.800 24 21.800C24 21.800 24.800 20.200 26.300 20.200C29.200 20.200 29.700 26 24 29.800Z','#ffe08a','stroke="#5f3c02" stroke-width=".9"'))],
  early:['#5865f2',pin(SILVER,['#9aa6ff','#4550d8','#1f2580'],star(24,24.800,13,'#ffe08a','stroke="#6b4304" stroke-width="1.400" stroke-linejoin="round"'))],
  quest:['#00b0f4',pin(SILVER,['#7fe3ff','#0a8fd0','#064a78'],P('M31.500 12.500L27 27L16.500 35.500L21 21Z','#fff','stroke="#064a78" stroke-width="1.200" stroke-linejoin="round"')+P('M31.500 12.500L27 27L21 21Z','#ff5a67')+CI(24,24,2,'#064a78'))],
  boost:['#f47fff',pin(SILVER,['#ffb0f7','#c03ad8','#5f1282'],P('M24 9.500L32.500 18V30L24 38.500L15.500 30V18Z','#fff','stroke="#5f1282" stroke-width="1.400" stroke-linejoin="round"')+P('M24 15.500L28.500 20V28L24 32.500L19.500 28V20Z','#f47fff','stroke="#c03ad8"')+P('M24 15.500V32.500L19.500 28V20Z','#ffd0fb'))],
};
const uri={};const src=k=>uri[k]||(uri[k]='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1 -1 50 50" width="96" height="96">'+ART2[k][1].replace(/(<(?:linear|radial)Gradient.*?<\/(?:linear|radial)Gradient>)/g,'<defs>$1</defs>')+'</svg>').replace(/'/g,'%27'));
const img=(k,z)=>'<img class="bdg-i" src="'+src(k)+'" width="'+z+'" height="'+z+'" alt="" draggable="false">';
Object.keys(ART2).forEach(k=>{const it=X&&X.ITEMS['bd_'+k],b=C.BADGES[k];if(!b&&!it)return;C.BADGES[k]=Object.assign({},b,{name:it?it.name:b.name,color:ART2[k][0]});
  let h;Object.defineProperty(C.BADGES[k],'svg',{enumerable:true,get:()=>h||(h=img(k,18))})});/* made when it's first shown */
if(X){const _bs=ART.badgeSvg;ART.badgeSvg=(k,z)=>ART2[k]?img(k,z||18):_bs?_bs(k,z):'';
  const _pv=ART.preview;ART.preview=function(id,u,size){const it=X.ITEMS[id];if(it&&it.type==='bd'&&ART2[it.key])return '<span class="xm-pv xm-pv-bd">'+img(it.key,Math.round((size||56)*.72))+'</span>';return _pv.apply(this,arguments)}}

/* ---------------- the text: what it is, which place, which year, when it was given ---------------- */
const day=t=>new Date(t).toLocaleDateString([],{month:'long',day:'numeric',year:'numeric',timeZone:'America/Chicago'});
const EV=X?X.EVENT.label:'';
ICH.badgeTip=(k,u)=>{const b=C.BADGES[k];if(!b)return '';const id=u&&u.id!=null?String(u.id):'',pod=ICH.Remote&&ICH.Remote.pod?ICH.Remote.pod():null,l=[b.name];let at=u&&u.badgeAt&&+u.badgeAt[k]||0;
  const it=X&&X.ITEMS['bd_'+k];if(!it)return b.name+(at?'\nAwarded '+day(at):'');
  if(/^wf26(gold|silver|bronze|top10)$/.test(k)){const r=pod&&pod.r&&pod.r[id];if(r&&r.p<=10){l.push('Placed #'+r.p+' in '+EV);at=+pod.at}else l.push(EV)}
  else if(k==='wf26mvp'){const r=pod&&pod.hits&&pod.hits[id];l.push('#1 in snowball hits, '+EV);if(r&&r.p===1)at=+pod.at}
  else if(k==='wf26week'){const w=pod&&pod.wk&&pod.wk[id],n=w?String(w.w).split(','):[];l.push('#1 in '+(n.length?'week '+n.join(', '):'a week')+' of '+EV);if(w)at=+w.at}
  else if(/^wf26s\d/.test(k))l.push('Earned in '+EV);
  else if(!/^(wf26|wf26eve|wf26day|wf27ny)$/.test(k))l.push(it.desc.replace(/ \(Winterfest 2026\)/,'').replace(/\.$/,'')+', '+EV);
  if(!at&&ICH.Store&&id&&id===String(ICH.Store.meId())){const r=ICH.IDB.get('inventory',id+':bd_'+k);if(r&&r.at)at=+r.at}
  if(at)l.push('Awarded '+day(at));return l.join('\n')};
})();

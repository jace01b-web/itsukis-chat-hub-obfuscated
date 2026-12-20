/* js/ui/xmas-art4.js - v1.21.6 Winterfest artwork: 57 new Christmas cosmetics (12 decorations, 11 profile effects,
 * 8 nameplates, 8 name styles, 6 frames, 6 chat bubbles; the 6 themes are just colours in the config). All original,
 * drawn in code, in the same style as xmas-art2.js (ink outlines, gradients, highlights). Moving parts use the shared
 * decoration classes plus a few w6* ones below; all of it stops in Lite mode's still step and with Reduce Motion.
 * Loaded after xmas-art3.js. */
(function(){
'use strict';
const ICH=window.ICH,X=ICH.XMAS,ART=ICH.XmasArt;if(!X||!ICH.Decos||!ICH.Decos.add||!ART)return;
const {K,pt,f}=ICH.Decos.h;
const lg=(id,stops,x2,y2)=>'<linearGradient id="'+id+'" x1="0" y1="0" x2="'+(x2==null?0:x2)+'" y2="'+(y2==null?1:y2)+'">'+stops.map(([o,c,a])=>'<stop offset="'+o+'" stop-color="'+c+'"'+(a!=null?' stop-opacity="'+a+'"':'')+'/>').join('')+'</linearGradient>';
const rg=(id,stops,cx,cy,r)=>'<radialGradient id="'+id+'" cx="'+(cx==null?.35:cx)+'" cy="'+(cy==null?.3:cy)+'" r="'+(r==null?.75:r)+'">'+stops.map(([o,c,a])=>'<stop offset="'+o+'" stop-color="'+c+'"'+(a!=null?' stop-opacity="'+a+'"':'')+'/>').join('')+'</radialGradient>';
const defs=s=>'<defs>'+s+'</defs>';
const P6=defs(
  lg('w6Red',[[0,'#ff5a6c'],[.5,'#d0142f'],[1,'#7c0617']])+lg('w6Green',[[0,'#4cc27a'],[.55,'#1f8a48'],[1,'#0f5a2e']],1,1)+
  rg('w6Gold',[[0,'#fff6c8'],[.4,'#f5c842'],[1,'#9c6a08']])+lg('w6GoldL',[[0,'#fff1a8'],[.5,'#e6b422'],[1,'#8d5f06']])+
  rg('w6Fur',[[0,'#ffffff'],[.7,'#eef3f8'],[1,'#c9d6e3']],.4,.35,.8)+lg('w6Ice',[[0,'#f2fbff'],[.5,'#9fdcff'],[1,'#3f8fd6']])+
  rg('w6Ginger',[[0,'#e8a462'],[.6,'#c2702e'],[1,'#7d3f12']],.4,.35,.85)+lg('w6Mug',[[0,'#ff4b5f'],[1,'#9a0d22']],1,0)+
  rg('w6Cocoa',[[0,'#8a5434'],[1,'#3d1d0c']],.5,.4,.7)+rg('w6Warm',[[0,'#fff3b0'],[.5,'#ffc94d'],[1,'#e08a12']],.5,.5,.6)+
  rg('w6BBlue',[[0,'#d8f0ff'],[.35,'#4aa3ff'],[1,'#123f8a']])+rg('w6BRed',[[0,'#ffd0d6'],[.35,'#ef2e4a'],[1,'#6e0614']])+
  rg('w6BGold',[[0,'#fff8d6'],[.35,'#f2c230'],[1,'#7a5200']])+rg('w6BGreen',[[0,'#d6ffe6'],[.35,'#2fbf6a'],[1,'#0b4a27']])+
  rg('w6BPurple',[[0,'#f0dcff'],[.35,'#a35bff'],[1,'#3d1580']])+lg('w6Aur',[[0,'#4dffb5'],[.35,'#35d0ff'],[.7,'#a07dff'],[1,'#4dffb5']],1,1));
const OL='stroke="'+K+'" stroke-linejoin="round" stroke-linecap="round"';
const shine=(d,w,o)=>'<path d="'+d+'" fill="none" stroke="#fff" stroke-opacity="'+(o||.75)+'" stroke-width="'+(w||1.4)+'" stroke-linecap="round"/>';
const sparkle=(x,y,r,c,cls,d)=>'<path class="'+(cls||'tw')+'"'+(d!=null?' style="animation-delay:'+d+'s"':'')+' d="M'+f(x)+' '+f(y-r)+'Q'+f(x+r*.16)+' '+f(y-r*.16)+' '+f(x+r)+' '+f(y)+'Q'+f(x+r*.16)+' '+f(y+r*.16)+' '+f(x)+' '+f(y+r)+'Q'+f(x-r*.16)+' '+f(y+r*.16)+' '+f(x-r)+' '+f(y)+'Q'+f(x-r*.16)+' '+f(y-r*.16)+' '+f(x)+' '+f(y-r)+'Z" fill="'+(c||'#fff6c8')+'"/>';
const bow=(x,y,s)=>'<g transform="translate('+f(x)+' '+f(y)+') scale('+(s||1)+')"><path d="M-2 2L-8 13L-3.5 11.5L-1 15ZM2 2L8 13L3.5 11.5L1 15Z" fill="url(#w6Red)" '+OL+' stroke-width="1.1"/><path d="M0 0C-4-7-13-7-12 0C-11 5.5-4 3.5 0 0ZM0 0C4-7 13-7 12 0C11 5.5 4 3.5 0 0Z" fill="url(#w6Red)" '+OL+' stroke-width="1.2"/><path d="M-9-2.5C-7.5-4.5-5-4-3-2M9-2.5C7.5-4.5 5-4 3-2" stroke="#ffb3bd" stroke-width="1" fill="none" stroke-linecap="round"/><circle r="2.6" fill="#c8102e" '+OL+' stroke-width="1"/></g>';
const leaf=(x,y,rot,s)=>'<g transform="translate('+f(x)+' '+f(y)+') rotate('+f(rot)+') scale('+(s||1)+')"><path d="M0 0C3-4.5 5.5-6.5 7.5-4.5L9.5-7.5C10.5-5.5 12.5-5.5 14.5-6.5L15.5-3.2C17.5-3.2 19.5-3.2 23 0C19.5 3.2 17.5 3.2 15.5 3.2L14.5 6.5C12.5 5.5 10.5 5.5 9.5 7.5L7.5 4.5C5.5 6.5 3 4.5 0 0Z" fill="url(#w6Green)" '+OL+' stroke-width="1.3"/><path d="M2 0H20" stroke="#a6f0c0" stroke-width=".9" stroke-linecap="round" opacity=".8"/></g>';
const berry=(x,y,r,d)=>'<g class="xb" style="animation-delay:'+(d||0)+'s"><circle cx="'+f(x)+'" cy="'+f(y)+'" r="'+r+'" fill="url(#w6BRed)" stroke="'+K+'" stroke-width=".9"/><circle cx="'+f(x-r*.35)+'" cy="'+f(y-r*.38)+'" r="'+f(r*.28)+'" fill="#fff" opacity=".9"/></g>';
/* a glass bauble hanging from (x,y) on a string of length l */
const bauble=(x,y,l,r,g,d)=>'<g class="xswing" style="animation-delay:-'+(d||0)+'s"><path d="M'+f(x)+' '+f(y)+'V'+f(y+l)+'" stroke="#d8c08a" stroke-width="1"/><rect x="'+f(x-2.6)+'" y="'+f(y+l-1)+'" width="5.2" height="3.6" rx="1" fill="url(#w6GoldL)" '+OL+' stroke-width=".8"/>'+
  '<circle cx="'+f(x)+'" cy="'+f(y+l+2.6+r)+'" r="'+r+'" fill="url(#'+g+')" '+OL+' stroke-width="1.2"/><ellipse cx="'+f(x-r*.38)+'" cy="'+f(y+l+2.6+r*.6)+'" rx="'+f(r*.28)+'" ry="'+f(r*.42)+'" fill="#fff" opacity=".75" transform="rotate(-25 '+f(x-r*.38)+' '+f(y+l+2.6+r*.6)+')"/>'+
  '<path d="M'+f(x-r*.85)+' '+f(y+l+2.6+r*1.05)+'Q'+f(x)+' '+f(y+l+2.6+r*1.45)+' '+f(x+r*.85)+' '+f(y+l+2.6+r*1.05)+'" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="1"/></g>';
/* a crystal snowflake (6 arms with branches) at x,y, radius r */
const crystal=(x,y,r,cls,d,col)=>{let a='';for(let i=0;i<6;i++){const t=i*60;a+='<g transform="rotate('+t+')"><path d="M0 0V'+f(-r)+'M0 '+f(-r*.55)+'L'+f(-r*.28)+' '+f(-r*.8)+'M0 '+f(-r*.55)+'L'+f(r*.28)+' '+f(-r*.8)+'M0 '+f(-r*.3)+'L'+f(-r*.18)+' '+f(-r*.45)+'M0 '+f(-r*.3)+'L'+f(r*.18)+' '+f(-r*.45)+'"/></g>'}
  return '<g transform="translate('+f(x)+' '+f(y)+')"><g class="'+(cls||'w6spin')+'"'+(d!=null?' style="animation-delay:-'+d+'s"':'')+'><g fill="none" stroke="'+K+'" stroke-width="'+f(r*.22+1.6)+'" stroke-linecap="round">'+a+'</g><g fill="none" stroke="'+(col||'#e6f6ff')+'" stroke-width="'+f(r*.12+.6)+'" stroke-linecap="round">'+a+'</g><circle r="'+f(r*.16)+'" fill="#fff" stroke="'+K+'" stroke-width=".8"/></g></g>'};
const candy=(x,y,rot,s)=>{const d='M0 13V-2C0-8 9-8 9-2';return '<g transform="translate('+f(x)+' '+f(y)+') rotate('+f(rot)+') scale('+(s||1)+')"><path d="'+d+'" fill="none" stroke="'+K+'" stroke-width="6.4" stroke-linecap="round"/><path d="'+d+'" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/><path d="'+d+'" fill="none" stroke="#e3263d" stroke-width="4" stroke-dasharray="2.4 2.4" stroke-linecap="butt"/><path d="M-1 10V-2" stroke="#fff" stroke-opacity=".6" stroke-width=".8"/></g>'};

/* ======================= decorations ======================= */
const DECO={
  /* Candy Cane Halo: canes all round the top, three bows, twinkles */
  wfcandyhalo(){let s=P6+'<path d="M9 62A51 51 0 0 1 111 62" fill="none" stroke="'+K+'" stroke-width="5.5" stroke-linecap="round"/><path d="M9 62A51 51 0 0 1 111 62" fill="none" stroke="url(#w6Green)" stroke-width="3" stroke-linecap="round"/>';
    for(let a=-168;a<=-12;a+=19.5){const [x,y]=pt(54,a);s+=candy(x,y,a+90-8,.95)}
    s+=bow(16,40,.85)+bow(60,5,1)+bow(104,40,.85)+sparkle(30,14,4.5)+sparkle(92,14,3.6,'#fff')+sparkle(6,72,3)+sparkle(114,74,3.4);return s},
  /* Gingerbread House: an iced cottage in the corner, warm windows and chimney smoke */
  wfgingerhouse(){return P6+'<g transform="translate(70 66)">'+
    '<g class="w6smoke"><circle cx="34" cy="-6" r="3.6" fill="#e9eef5" '+OL+' stroke-width=".9"/></g><g class="w6smoke" style="animation-delay:-1.2s"><circle cx="37" cy="-12" r="4.4" fill="#e9eef5" '+OL+' stroke-width=".9"/></g><g class="w6smoke" style="animation-delay:-2.4s"><circle cx="33" cy="-18" r="3" fill="#e9eef5" '+OL+' stroke-width=".9"/></g>'+
    '<rect x="29" y="3" width="9" height="14" fill="url(#w6Ginger)" '+OL+' stroke-width="1.4"/><path d="M27.5 3H39.5" stroke="#fff" stroke-width="3" stroke-linecap="round"/>'+
    '<path d="M6 26L26 8L46 26V52H6Z" fill="url(#w6Ginger)" '+OL+' stroke-width="1.8"/>'+
    '<path d="M1 29L26 5L51 29" fill="none" stroke="'+K+'" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/><path d="M1 29L26 5L51 29" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>'+
    '<path d="M4 29Q6 34 8 29T12 29M40 29Q42 34 44 29T48 29" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/>'+
    '<rect x="21" y="35" width="10" height="17" rx="5" fill="#7a3b16" '+OL+' stroke-width="1.3"/><circle cx="28" cy="44" r="1" fill="#ffd84d"/>'+
    '<g class="xb"><rect x="9" y="32" width="9" height="8" rx="1.4" fill="url(#w6Warm)" '+OL+' stroke-width="1.2"/></g><g class="xb" style="animation-delay:.8s"><rect x="34" y="32" width="9" height="8" rx="1.4" fill="url(#w6Warm)" '+OL+' stroke-width="1.2"/></g>'+
    '<path d="M13.5 32V40M9 36H18M38.5 32V40M34 36H43" stroke="#7a3b16" stroke-width="1"/>'+
    '<path d="M6 52H46" stroke="#fff" stroke-width="3" stroke-linecap="round"/><g>'+[[10,48,'#e3263d'],[17,49,'#2fbf6a'],[36,49,'#f5c842'],[42,48,'#4aa3ff']].map(([x,y,c])=>'<circle cx="'+x+'" cy="'+y+'" r="2" fill="'+c+'" stroke="'+K+'" stroke-width=".7"/>').join('')+'</g>'+
    '<path d="M-4 54Q22 46 50 54V56H-4Z" fill="#fff" '+OL+' stroke-width="1.4"/></g>'+sparkle(62,98,3)+sparkle(114,60,3.4,'#fff')},
  /* Polar Pal: a bear cub peeking up at the bottom, paws on the edge, a striped scarf */
  wfpolarbear(){const ear=(x)=>'<circle cx="'+x+'" cy="78" r="6.5" fill="url(#w6Fur)" '+OL+' stroke-width="1.6"/><circle cx="'+x+'" cy="78" r="3.2" fill="#f4c6cf"/>';
    return P6+'<g transform="translate(0 4)">'+ear(18)+ear(42)+
    '<ellipse cx="30" cy="94" rx="19" ry="17" fill="url(#w6Fur)" '+OL+' stroke-width="1.8"/>'+
    '<ellipse cx="30" cy="100" rx="8.5" ry="6.5" fill="#fff" stroke="#c9d6e3" stroke-width="1"/><path d="M27 96.5Q30 94.5 33 96.5Q32 99.5 30 99.5Q28 99.5 27 96.5Z" fill="'+K+'"/><path d="M30 99.5V102M27 103Q30 105 33 103" stroke="'+K+'" stroke-width="1.2" fill="none" stroke-linecap="round"/>'+
    '<g class="w6blink"><ellipse cx="22.5" cy="90" rx="2" ry="2.6" fill="'+K+'"/><ellipse cx="37.5" cy="90" rx="2" ry="2.6" fill="'+K+'"/></g><circle cx="23.2" cy="89" r=".7" fill="#fff"/><circle cx="38.2" cy="89" r=".7" fill="#fff"/>'+
    '<ellipse cx="18" cy="98" rx="3.2" ry="2" fill="#ffb3c4" opacity=".7"/><ellipse cx="42" cy="98" rx="3.2" ry="2" fill="#ffb3c4" opacity=".7"/>'+
    '<path d="M12 108Q30 116 50 107L52 113Q30 123 10 114Z" fill="url(#w6Red)" '+OL+' stroke-width="1.5"/><path d="M18 110.5L20 117M27 112.5L28 119M36 112L36 118.5M44 110L43 116.5" stroke="#fff" stroke-width="2.4"/>'+
    '<path d="M46 110L56 118L50 121L44 114Z" fill="url(#w6Red)" '+OL+' stroke-width="1.3"/></g>'+
    '<g><ellipse cx="62" cy="111" rx="9" ry="6" fill="url(#w6Fur)" '+OL+' stroke-width="1.6"/><path d="M57 109V113M61 108.5V113M65 109V113" stroke="#9aaabb" stroke-width="1" stroke-linecap="round"/></g>'+
    '<g><ellipse cx="88" cy="106" rx="9" ry="6" fill="url(#w6Fur)" '+OL+' stroke-width="1.6" transform="rotate(-18 88 106)"/><path d="M83.5 105V109M87.5 103.5V108M91.5 102.5V107" stroke="#9aaabb" stroke-width="1" stroke-linecap="round"/></g>'+
    sparkle(8,70,3.2,'#fff')+sparkle(104,92,3)},
  /* Hot Cocoa: a red mug with a snowflake, marshmallows, curling steam */
  wfcocoa(){const steam=(x,d)=>'<g class="w6steam" style="animation-delay:-'+d+'s"><path d="M'+x+' 72C'+(x-4)+' 66 '+(x+4)+' 62 '+x+' 56C'+(x-4)+' 50 '+(x+3)+' 47 '+(x+1)+' 43" fill="none" stroke="#fff" stroke-opacity=".85" stroke-width="2.4" stroke-linecap="round"/></g>';
    return P6+steam(18,0)+steam(28,1)+steam(38,2)+'<g transform="translate(0 0)">'+
    '<path d="M48 88C58 86 60 104 48 104" fill="none" stroke="'+K+'" stroke-width="6.5" stroke-linecap="round"/><path d="M48 88C58 86 60 104 48 104" fill="none" stroke="#d0142f" stroke-width="3.6" stroke-linecap="round"/>'+
    '<path d="M8 80H50V108Q50 116 42 116H16Q8 116 8 108Z" fill="url(#w6Mug)" '+OL+' stroke-width="1.8"/>'+
    '<ellipse cx="29" cy="80" rx="21" ry="5.4" fill="url(#w6Cocoa)" '+OL+' stroke-width="1.6"/>'+
    [[18,77,-10],[27,75,6],[36,77,-4],[24,80,14],[33,80,-14]].map(([x,y,r])=>'<rect x="'+(x-3.2)+'" y="'+(y-3)+'" width="6.4" height="5.8" rx="1.6" fill="#fffaf4" '+OL+' stroke-width=".9" transform="rotate('+r+' '+x+' '+y+')"/>').join('')+
    '<g transform="translate(29 98) scale(.9)"><g stroke="#fff" stroke-width="1.6" stroke-linecap="round"><path d="M0-8V8M-7-4L7 4M-7 4L7-4"/><path d="M-2-6L0-4L2-6M-2 6L0 4L2 6"/></g></g>'+
    shine('M12 86V104',1.6,.5)+'</g>'+sparkle(60,112,3,'#fff')},
  /* Jingle Bells: two gold bells under a bow, swinging */
  wfbellring(){const bell=(x,y,s,d)=>'<g transform="translate('+x+' '+y+') scale('+s+')"><g class="xswing" style="animation-delay:-'+d+'s"><path d="M0-14V-6" stroke="#b8102a" stroke-width="2.4"/>'+
      '<path d="M-10 10C-10-2-6-8 0-8C6-8 10-2 10 10L13 13H-13Z" fill="url(#w6Gold)" '+OL+' stroke-width="1.6"/><path d="M-13 13H13" stroke="'+K+'" stroke-width="1.6"/><circle cx="0" cy="15.5" r="3" fill="url(#w6GoldL)" '+OL+' stroke-width="1.2"/>'+
      shine('M-6 6C-6 0-4-4-1-5',1.4,.8)+'<path d="M-9 8H9" stroke="#8d5f06" stroke-width="1" opacity=".7"/></g></g>';
    return P6+leaf(70,8,-20,.75)+leaf(98,14,30,.75)+berry(84,12,3.2)+berry(90,14,2.8,.5)+bell(78,30,1.05,0)+bell(102,36,.9,.6)+bow(88,14,.75)+sparkle(64,40,3.2)+sparkle(114,58,3.4)+sparkle(110,10,2.6,'#fff')},
  /* Christmas Stocking: hangs from a hook on the right and sways */
  wfstocking(){return P6+'<g transform="translate(96 30)"><g class="xswing">'+
    '<path d="M0-4V4" stroke="#c9a46a" stroke-width="1.6"/><path d="M-8 12H10V48Q10 56 18 58Q26 60 24 68Q22 74 12 72L-6 66Q-12 64-11 56L-8 46Z" fill="url(#w6Red)" '+OL+' stroke-width="1.8"/>'+
    '<path d="M-10 4H12V15H-10Z" fill="#fff" '+OL+' stroke-width="1.6" rx="3"/><path d="M-8 8Q-5 11-2 8T4 8T10 8" stroke="#d8e2ec" stroke-width="1.4" fill="none"/>'+
    '<path d="M18 58Q26 60 24 68Q22 74 12 72L12 64Q16 62 18 58Z" fill="url(#w6Green)" '+OL+' stroke-width="1.3"/><path d="M-11 56Q-12 64-6 66L-4 58Z" fill="url(#w6Green)" '+OL+' stroke-width="1.3"/>'+
    '<path d="M-6 24H8M-6 34H8M-6 44H8" stroke="#fff" stroke-width="2" stroke-dasharray="2.5 2.5" opacity=".85"/>'+
    candy(-4,-12,-14,.9)+'</g></g>'+sparkle(86,22,3)+sparkle(114,104,3.2,'#fff')},
  /* Elf Hat: a pointy green hat with a red-and-white brim and a jingle bell on the tip */
  wfelfhat(){return P6+'<g class="xswing" style="transform-origin:60px 34px">'+
    '<path d="M24 32C34 8 70-2 98 2C104 3 108 8 104 12C86 10 68 14 92 30Z" fill="url(#w6Green)" '+OL+' stroke-width="1.8"/>'+
    shine('M34 26C44 12 62 6 82 5',1.6,.4)+
    '<g transform="translate(106 12)"><circle r="5.5" fill="url(#w6Gold)" '+OL+' stroke-width="1.3"/><path d="M-3 1H3M0 1V4" stroke="'+K+'" stroke-width="1"/><circle cx="-1.6" cy="-1.8" r="1.4" fill="#fff" opacity=".85"/></g></g>'+
    '<path d="M14 38Q60 18 106 38L104 48Q60 30 16 48Z" fill="#fff" '+OL+' stroke-width="1.8"/>'+
    '<path d="M16 43Q60 25 104 43" fill="none" stroke="#e3263d" stroke-width="3" stroke-dasharray="5 5"/>'+sparkle(10,26,3.2)+sparkle(112,28,3,'#fff')},
  /* Ice Crown: crystal spikes all along the top */
  wficecrown(){let sp='';const N=11;for(let i=0;i<N;i++){const a=-160+i*(140/(N-1)),[x,y]=pt(51,a),big=i%2===0,h=big?(i===5?26:18):11,w=big?6:4.5;
      sp+='<g transform="translate('+f(x)+' '+f(y)+') rotate('+f(a+90)+')"><path d="M-'+w+' 2L0 -'+h+'L'+w+' 2Z" fill="url(#w6Ice)" '+OL+' stroke-width="1.4"/><path d="M0 -'+(h-3)+'L-'+(w*.45)+' 0" stroke="#fff" stroke-width="1.1" opacity=".9"/></g>'}
    return P6+'<path d="M8 62A52 52 0 0 1 112 62" fill="none" stroke="'+K+'" stroke-width="8" stroke-linecap="round"/><path d="M8 62A52 52 0 0 1 112 62" fill="none" stroke="url(#w6Ice)" stroke-width="5" stroke-linecap="round"/>'+sp+
      '<circle cx="60" cy="9" r="3.6" fill="#bfe6ff" stroke="'+K+'" stroke-width="1"/><circle cx="58.8" cy="7.8" r="1.1" fill="#fff"/>'+sparkle(60,-2,5,'#fff')+sparkle(22,24,3.6,'#e6f6ff',null,.4)+sparkle(98,22,4,'#e6f6ff',null,1.1)+sparkle(112,50,3,'#fff',null,.7)+sparkle(8,48,3,'#fff',null,1.5)},
  /* Aurora Halo: a ring of shifting northern light, with stars */
  wfaurorahalo(){return P6+'<g class="xaur"><circle cx="60" cy="60" r="55" fill="none" stroke="'+K+'" stroke-width="9"/><circle cx="60" cy="60" r="55" fill="none" stroke="url(#w6Aur)" stroke-width="6"/>'+
    '<circle cx="60" cy="60" r="55" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="1" stroke-dasharray="1 9"/></g>'+
    sparkle(60,3,5,'#fff')+sparkle(10,34,3.6,'#bfffe7',null,.5)+sparkle(110,36,4,'#d8c8ff',null,1)+sparkle(16,92,3,'#fff',null,1.4)+sparkle(104,96,3.4,'#bfffe7',null,.2)},
  /* Bauble Garland: a pine garland over the top with glass baubles hanging off it */
  wfbaubles(){let g=P6+'<path d="M4 44Q30 14 60 12T116 44" fill="none" stroke="'+K+'" stroke-width="8" stroke-linecap="round"/><path d="M4 44Q30 14 60 12T116 44" fill="none" stroke="url(#w6Green)" stroke-width="5" stroke-linecap="round"/><path d="M4 44Q30 14 60 12T116 44" fill="none" stroke="#a6f0c0" stroke-width="1" stroke-dasharray="1.5 4" stroke-linecap="round"/>';
    [[12,34,8,6,'w6BRed',0],[30,20,12,6.5,'w6BGold',.4],[48,13,6,5.5,'w6BBlue',.9],[72,13,10,6.5,'w6BPurple',.2],[90,20,6,6,'w6BGreen',.7],[108,34,10,6,'w6BRed',1.1]].forEach(([x,y,l,r,c,d])=>g+=bauble(x,y,l,r,c,d));
    return g+bow(60,10,.8)+sparkle(20,8,3)+sparkle(100,8,3.2,'#fff')},
  /* Snowflake Crown: big crystal snowflakes turning slowly around the top half */
  wfflakecrown(){return P6+crystal(60,7,10,'w6spin',0)+crystal(22,22,8,'w6spin r',1)+crystal(98,22,8,'w6spin',2)+crystal(6,56,6,'w6spin r',3)+crystal(114,56,6,'w6spin',4)+
    sparkle(40,8,3,'#fff')+sparkle(80,8,3,'#fff',null,.6)+sparkle(12,40,2.4,'#e6f6ff',null,1.2)+sparkle(108,40,2.4,'#e6f6ff',null,.3)},
  /* Snow Fox: a sleepy white fox curled along the bottom, tail up the side, floating z's */
  wfsnowfox(){return P6+
    '<path d="M102 100C122 86 120 54 104 40C112 58 108 80 92 92Z" fill="url(#w6Fur)" '+OL+' stroke-width="1.8"/><path d="M104 40C112 48 114 56 113 62C108 56 106 50 104 40Z" fill="#fff"/>'+
    '<path d="M14 104C30 116 80 120 102 100C96 112 70 122 40 118C26 116 16 112 14 104Z" fill="url(#w6Fur)" '+OL+' stroke-width="1.8"/>'+
    '<path d="M6 98L4 82L16 90Z" fill="url(#w6Fur)" '+OL+' stroke-width="1.6"/><path d="M7 95L6 86L12 90Z" fill="#f4c6cf"/>'+
    '<path d="M26 96L30 80L36 94Z" fill="url(#w6Fur)" '+OL+' stroke-width="1.6"/><path d="M28.5 93L30.5 85L33.5 93Z" fill="#f4c6cf"/>'+
    '<path d="M4 102C4 92 12 88 22 90C32 92 38 100 36 106C30 112 12 112 4 102Z" fill="url(#w6Fur)" '+OL+' stroke-width="1.8"/>'+
    '<path d="M4 102L-2 104L4 106" fill="url(#w6Fur)" '+OL+' stroke-width="1.4"/><circle cx="-1" cy="104" r="1.8" fill="'+K+'"/>'+
    '<path d="M12 99Q15 101 18 99M24 100Q27 102 30 100" fill="none" stroke="'+K+'" stroke-width="1.4" stroke-linecap="round"/>'+
    '<ellipse cx="14" cy="104" rx="2.6" ry="1.5" fill="#ffb3c4" opacity=".7"/>'+
    '<g class="w6z"><text x="40" y="88" font-family="Arial,sans-serif" font-weight="700" font-size="9" fill="#fff" stroke="'+K+'" stroke-width=".6">z</text></g><g class="w6z" style="animation-delay:-1.3s"><text x="46" y="80" font-family="Arial,sans-serif" font-weight="700" font-size="7" fill="#fff" stroke="'+K+'" stroke-width=".5">z</text></g>'+
    sparkle(114,30,3,'#fff')+sparkle(70,112,2.6)},
};
Object.entries(DECO).forEach(([id,fn])=>ICH.Decos.add(id,fn));

/* ======================= profile effects ======================= */
if(ICH.FX&&ICH.FX.add){const {TAU,R,glow,dens}=ICH.FX.h;
  const flakePath=(x,cx,cy,r,rot)=>{x.save();x.translate(cx,cy);x.rotate(rot);x.beginPath();for(let i=0;i<6;i++){x.rotate(TAU/6);x.moveTo(0,0);x.lineTo(0,-r);x.moveTo(0,-r*.55);x.lineTo(-r*.28,-r*.8);x.moveTo(0,-r*.55);x.lineTo(r*.28,-r*.8);x.moveTo(0,-r*.3);x.lineTo(-r*.16,-r*.44);x.moveTo(0,-r*.3);x.lineTo(r*.16,-r*.44)}x.stroke();x.restore()};
  ICH.FX.add('wfsnowglobe',{/* Snow Globe Swirl: flakes caught in a slow whirl, a glass glint sweeping across */
    init(s){s.p=Array.from({length:dens(s.w,s.h,700)},()=>({a:R(0,TAU),rr:R(.15,.62),v:R(.25,.6)*(Math.random()<.5?-1:1),z:Math.random(),dy:R(-1,1)}))},
    step(s,dt){s.p.forEach(p=>{p.a+=p.v*dt*(1.2-p.rr)})},
    draw(x,s,t){const w=s.w,h=s.h,cx=w/2,cy=h*.55,R0=Math.max(w,h)*.8;
      s.p.forEach(p=>{const px=cx+Math.cos(p.a)*R0*p.rr,py=cy+Math.sin(p.a)*R0*p.rr*.55+p.dy*8+Math.sin(t+p.a)*4,r=1.5+p.z*3.6;x.globalAlpha=.55+p.z*.45;x.drawImage(glow('#ffffff',Math.ceil(r*2.4)),px-r*2.4,py-r*2.4)});
      const gx=((t*.12)%1.6-.3)*w;const g=x.createLinearGradient(gx-60,0,gx+60,h);g.addColorStop(0,'rgba(255,255,255,0)');g.addColorStop(.5,'rgba(255,255,255,.16)');g.addColorStop(1,'rgba(255,255,255,0)');x.globalAlpha=1;x.fillStyle=g;x.fillRect(0,0,w,h)}});
  ICH.FX.add('wfcandyrain',{/* Candy Cane Rain: striped canes tumbling down */
    init(s){s.p=Array.from({length:Math.max(8,Math.round(dens(s.w,s.h,1600)))},()=>({x:R(0,s.w),y:R(-s.h,s.h),v:R(26,48),r:R(0,TAU),vr:R(-1.6,1.6),s:R(.8,1.25)}))},
    step(s,dt){s.p.forEach(p=>{p.y+=p.v*dt;p.r+=p.vr*dt;if(p.y>s.h+24){p.y=-24;p.x=R(0,s.w)}})},
    draw(x,s){x.lineCap='round';s.p.forEach(p=>{x.save();x.translate(p.x,p.y);x.rotate(p.r);x.scale(p.s,p.s);x.globalAlpha=1;
      const path=()=>{x.beginPath();x.moveTo(0,10);x.lineTo(0,-3);x.arc(4.5,-3,4.5,Math.PI,0)};
      path();x.strokeStyle='#0e0e11';x.lineWidth=6.2;x.stroke();path();x.strokeStyle='#ffffff';x.lineWidth=4;x.stroke();
      x.setLineDash([2.4,2.4]);path();x.strokeStyle='#e3263d';x.lineWidth=4;x.lineCap='butt';x.stroke();x.setLineDash([]);x.lineCap='round';x.restore()})}});
  ICH.FX.add('wfbaubledrop',{/* Bauble Drop: ornaments lowering on ribbons from the top, swinging, then rising again */
    init(s){const C=[['#ef2e4a','#ffd0d6'],['#f2c230','#fff8d6'],['#4aa3ff','#d8f0ff'],['#2fbf6a','#d6ffe6'],['#a35bff','#f0dcff']],n=Math.max(4,Math.min(9,Math.round(s.w/55)));
      s.p=Array.from({length:n},(_,i)=>({x:(i+.5)*s.w/n+R(-8,8),ph:R(0,TAU),sp:R(.25,.45),len:R(.25,.6),r:R(7,11),c:C[i%C.length]}))},
    step(){},
    draw(x,s,t){s.p.forEach(p=>{const L=s.h*p.len*(.55+.45*Math.sin(t*p.sp+p.ph)),sw=Math.sin(t*1.6+p.ph)*.18,bx=p.x+Math.sin(sw)*L,by=Math.cos(sw)*L;
      x.globalAlpha=.85;x.strokeStyle='#d8c08a';x.lineWidth=1;x.beginPath();x.moveTo(p.x,0);x.lineTo(bx,by);x.stroke();
      x.globalAlpha=1;x.fillStyle='#e6b422';x.strokeStyle='#0e0e11';x.lineWidth=.8;x.fillRect(bx-3,by-1,6,4);x.strokeRect(bx-3,by-1,6,4);
      const cy=by+3+p.r,g=x.createRadialGradient(bx-p.r*.35,cy-p.r*.4,1,bx,cy,p.r);g.addColorStop(0,p.c[1]);g.addColorStop(.4,p.c[0]);g.addColorStop(1,'#1a0a14');
      x.fillStyle=g;x.beginPath();x.arc(bx,cy,p.r,0,TAU);x.fill();x.lineWidth=1.2;x.stroke();x.globalAlpha=.7;x.fillStyle='#fff';x.beginPath();x.ellipse(bx-p.r*.38,cy-p.r*.38,p.r*.2,p.r*.32,-.5,0,TAU);x.fill();
      x.globalAlpha=.4+.3*Math.sin(t*3+p.ph);x.drawImage(glow(p.c[0],p.r*2),bx-p.r*2,cy-p.r*2)})}});
  ICH.FX.add('wfstarfall',{/* Wishing Stars: golden shooting stars with sparkling tails, over a few faint stars */
    init(s){s.st=Array.from({length:dens(s.w,s.h,1500)},()=>({x:R(0,s.w),y:R(0,s.h),r:R(.4,1.2),ph:R(0,TAU)}));s.m=[];s.next=.2;s.tr=[];for(let i=0;i<40;i++)this.step(s,.05)},
    step(s,dt){s.next-=dt;if(s.next<=0){s.next=R(.5,1.3);const fromTop=Math.random()<.6;s.m.push({x:fromTop?R(-s.w*.1,s.w*.8):-10,y:fromTop?-10:R(0,s.h*.5),vx:R(150,230),vy:R(70,130),life:1})}
      s.m.forEach(m=>{m.x+=m.vx*dt;m.y+=m.vy*dt;m.life-=dt*.5;if(Math.random()<.7)s.tr.push({x:m.x-R(0,8),y:m.y-R(0,4),life:1,r:R(1,2.6)})});s.m=s.m.filter(m=>m.life>0&&m.x<s.w+40&&m.y<s.h+40);
      s.tr.forEach(p=>{p.life-=dt*1.3;p.y+=6*dt});s.tr=s.tr.filter(p=>p.life>0);if(s.tr.length>400)s.tr.splice(0,s.tr.length-400)},
    draw(x,s,t){x.fillStyle='#fff';s.st.forEach(p=>{x.globalAlpha=.2+.5*Math.abs(Math.sin(t*.8+p.ph));x.beginPath();x.arc(p.x,p.y,p.r,0,TAU);x.fill()});
      x.globalCompositeOperation='lighter';
      s.tr.forEach(p=>{x.globalAlpha=p.life*.8;x.drawImage(glow('#ffd76a',Math.ceil(p.r*2.2)),p.x-p.r*2.2,p.y-p.r*2.2)});
      s.m.forEach(m=>{const L=46,n=Math.hypot(m.vx,m.vy),ux=m.vx/n,uy=m.vy/n,g=x.createLinearGradient(m.x,m.y,m.x-ux*L,m.y-uy*L);g.addColorStop(0,'rgba(255,246,200,.95)');g.addColorStop(1,'rgba(255,200,80,0)');
        x.globalAlpha=Math.min(1,m.life*1.4);x.strokeStyle=g;x.lineWidth=2.4;x.lineCap='round';x.beginPath();x.moveTo(m.x,m.y);x.lineTo(m.x-ux*L,m.y-uy*L);x.stroke();x.drawImage(glow('#fff6c8',9),m.x-9,m.y-9)});
      x.globalCompositeOperation='source-over'}});
  ICH.FX.add('wfcrystal',{/* Crystal Flakes: big six-sided snowflakes turning as they drift down */
    init(s){s.p=Array.from({length:Math.max(6,Math.round(dens(s.w,s.h,2400)))},()=>({x:R(0,s.w),y:R(0,s.h),r:R(5,13),v:R(10,22),rot:R(0,TAU),vr:R(-.6,.6),sw:R(0,TAU)}))},
    step(s,dt,t){s.p.forEach(p=>{p.y+=p.v*dt;p.x+=Math.sin(t*.7+p.sw)*8*dt;p.rot+=p.vr*dt;if(p.y>s.h+16){p.y=-16;p.x=R(0,s.w)}})},
    draw(x,s){x.lineCap='round';s.p.forEach(p=>{x.globalAlpha=.85;x.strokeStyle='rgba(14,30,60,.55)';x.lineWidth=p.r*.2+1.4;flakePath(x,p.x,p.y,p.r,p.rot);x.strokeStyle='#e6f6ff';x.lineWidth=p.r*.11+.5;flakePath(x,p.x,p.y,p.r,p.rot);
      x.globalAlpha=.35;x.drawImage(glow('#bfe6ff',Math.ceil(p.r*1.4)),p.x-p.r*1.4,p.y-p.r*1.4)})}});
  ICH.FX.add('wffairy',{/* Fairy Lights: a sagging string of bulbs across the top (and the bottom), glowing in turns */
    init(s){s.C=['#ff4d5e','#ffd84d','#4dd2ff','#5dff8f','#c58bff','#ff9a3d']},
    step(){},
    draw(x,s,t){const w=s.w,h=s.h;[[h*.06,h*.16,0],[h*.92,h*.84,1]].forEach(([y0,sag,k])=>{const pts=[],N=Math.max(6,Math.round(w/34));
        x.globalAlpha=.9;x.strokeStyle='#1d3a26';x.lineWidth=1.6;x.beginPath();for(let i=0;i<=40;i++){const u=i/40,px=u*w,py=y0+(sag-y0)*Math.sin(u*Math.PI*2)**2*(k?1:1)+Math.sin(t*.8+u*4)*1.5;i?x.lineTo(px,py):x.moveTo(px,py)}x.stroke();
        for(let i=0;i<N;i++){const u=(i+.5)/N,px=u*w,py=y0+(sag-y0)*Math.sin(u*Math.PI*2)**2+Math.sin(t*.8+u*4)*1.5,c=s.C[(i+k*3)%s.C.length],on=.55+.45*Math.max(0,Math.sin(t*2.2-i*.9+k));
          x.globalAlpha=on*.8;x.drawImage(glow(c,14),px-14,py+4-14+(k?-6:0));x.globalAlpha=1;x.fillStyle='#555b66';x.fillRect(px-2,py-1+(k?-6:0),4,3);
          x.fillStyle=c;x.beginPath();x.ellipse(px,py+5+(k?-12:0),3.4,4.6,0,0,TAU);x.fill();x.strokeStyle='#0e0e11';x.lineWidth=.8;x.stroke();x.globalAlpha=.8*on;x.fillStyle='#fff';x.beginPath();x.ellipse(px-1,py+3.6+(k?-12:0),.9,1.6,0,0,TAU);x.fill()}})}});
  ICH.FX.add('wfgingerrun',{/* Gingerbread Parade: little gingerbread friends running along the bottom, over a snowbank */
    init(s){const n=Math.max(3,Math.min(6,Math.round(s.w/90)));s.p=Array.from({length:n},(_,i)=>({x:i*s.w/n+R(0,30),v:R(26,40),ph:R(0,TAU),s:R(.85,1.15)}))},
    step(s,dt){s.p.forEach(p=>{p.x+=p.v*dt;if(p.x>s.w+20)p.x=-20})},
    draw(x,s,t){const h=s.h,w=s.w,base=h-10;x.globalAlpha=1;const g=x.createLinearGradient(0,base-6,0,h);g.addColorStop(0,'rgba(255,255,255,.9)');g.addColorStop(1,'rgba(200,220,240,.9)');x.fillStyle=g;
      x.beginPath();x.moveTo(0,h);x.lineTo(0,base);for(let i=0;i<=20;i++){const px=i*w/20;x.lineTo(px,base-Math.sin(i*1.3)*2.5)}x.lineTo(w,h);x.closePath();x.fill();
      s.p.forEach(p=>{const run=Math.sin(t*10+p.ph),y=base-14*p.s-Math.abs(run)*3;x.save();x.translate(p.x,y);x.scale(p.s,p.s);x.strokeStyle='#2a1505';x.lineWidth=1.2;x.fillStyle='#c2702e';
        x.beginPath();x.arc(0,-8,5,0,TAU);x.fill();x.stroke();
        x.beginPath();x.moveTo(-5,-3);x.lineTo(5,-3);x.lineTo(5,4);x.lineTo(3+run*3,11);x.lineTo(0.5,11);x.lineTo(0,6);x.lineTo(-0.5,11);x.lineTo(-3-run*3,11);x.lineTo(-5,4);x.closePath();x.fill();x.stroke();
        x.lineCap='round';x.lineWidth=3.4;x.strokeStyle='#c2702e';x.beginPath();x.moveTo(-5,-1);x.lineTo(-9,2-run*4);x.moveTo(5,-1);x.lineTo(9,2+run*4);x.stroke();
        x.fillStyle='#fff';x.fillRect(-2.4,-9.5,1.2,1.2);x.fillRect(1.2,-9.5,1.2,1.2);x.strokeStyle='#fff';x.lineWidth=.9;x.beginPath();x.arc(0,-7.4,1.8,.2,Math.PI-.2);x.stroke();
        x.fillStyle='#ff4b5f';x.beginPath();x.arc(0,0,1.1,0,TAU);x.fill();x.fillStyle='#2fbf6a';x.beginPath();x.arc(0,3,1.1,0,TAU);x.fill();x.restore()})}});
  ICH.FX.add('wfhearth',{/* Cozy Hearth: a fire glowing along the bottom, flames licking up, sparks rising */
    init(s){s.p=Array.from({length:dens(s.w,s.h,900)},()=>({x:R(0,s.w),y:R(s.h*.4,s.h),v:R(18,40),r:R(1,2.6),ph:R(0,TAU),life:R(0,1)}))},
    step(s,dt,t){s.p.forEach(p=>{p.y-=p.v*dt;p.x+=Math.sin(t*2+p.ph)*10*dt;p.life-=dt*.35;if(p.life<=0||p.y<-6){p.y=s.h+R(0,6);p.x=R(0,s.w);p.life=1}})},
    draw(x,s,t){const w=s.w,h=s.h,fl=.85+.15*Math.sin(t*9)*Math.sin(t*4.3);const g=x.createLinearGradient(0,h,0,h*.45);g.addColorStop(0,'rgba(255,120,30,'+(.55*fl).toFixed(3)+')');g.addColorStop(.5,'rgba(255,80,20,'+(.16*fl).toFixed(3)+')');g.addColorStop(1,'rgba(255,60,10,0)');
      x.globalAlpha=1;x.fillStyle=g;x.fillRect(0,0,w,h);x.globalCompositeOperation='lighter';
      const N=Math.max(5,Math.round(w/40));for(let i=0;i<N;i++){const cx=(i+.5)*w/N,fh=h*(.16+.07*Math.sin(t*5+i*1.7)+.04*Math.sin(t*11+i)),fw=w/N*.55,gr=x.createLinearGradient(0,h,0,h-fh);gr.addColorStop(0,'rgba(255,240,170,.9)');gr.addColorStop(.4,'rgba(255,160,40,.7)');gr.addColorStop(1,'rgba(230,60,10,0)');
        x.fillStyle=gr;x.beginPath();x.moveTo(cx-fw,h);x.quadraticCurveTo(cx-fw*.6,h-fh*.6,cx+Math.sin(t*6+i)*fw*.3,h-fh);x.quadraticCurveTo(cx+fw*.6,h-fh*.6,cx+fw,h);x.closePath();x.fill()}
      s.p.forEach(p=>{x.globalAlpha=Math.max(0,p.life)*(.5+.5*Math.sin(t*12+p.ph));x.drawImage(glow('#ffb347',Math.ceil(p.r*3)),p.x-p.r*3,p.y-p.r*3)});x.globalCompositeOperation='source-over'}});
  ICH.FX.add('wfsleighride',{/* Sleigh Ride: a big moon; every few seconds Santa's sleigh and reindeer fly across, leaving sparkles */
    init(s){s.st=Array.from({length:dens(s.w,s.h,1400)},()=>({x:R(0,s.w),y:R(0,s.h*.7),r:R(.4,1.2),ph:R(0,TAU)}));s.k=R(0,.3);s.tr=[]},
    step(s,dt){s.k+=dt/9;if(s.k>1)s.k-=1;const w=s.w,h=s.h,u=s.k*1.4-.2,px=u*w*1.2-w*.1,py=h*.32-Math.sin(u*Math.PI)*h*.18;if(u>0&&u<1.1&&Math.random()<.8)s.tr.push({x:px-12,y:py+6,life:1,r:R(1,2.4)});s.tr.forEach(p=>{p.life-=dt*.8;p.y+=5*dt});s.tr=s.tr.filter(p=>p.life>0)},
    draw(x,s,t){const w=s.w,h=s.h;x.fillStyle='#fff';s.st.forEach(p=>{x.globalAlpha=.2+.5*Math.abs(Math.sin(t*.7+p.ph));x.beginPath();x.arc(p.x,p.y,p.r,0,TAU);x.fill()});
      const mx=w*.78,my=h*.22,mr=Math.min(w,h)*.16;x.globalAlpha=.5;x.drawImage(glow('#fff4d0',Math.ceil(mr*2.2)),mx-mr*2.2,my-mr*2.2);x.globalAlpha=.95;const mg=x.createRadialGradient(mx-mr*.3,my-mr*.3,mr*.1,mx,my,mr);mg.addColorStop(0,'#fffbe8');mg.addColorStop(1,'#e8dcb0');x.fillStyle=mg;x.beginPath();x.arc(mx,my,mr,0,TAU);x.fill();
      x.globalAlpha=.12;x.fillStyle='#b8a878';[[-.3,-.2,.22],[.25,.15,.16],[.05,.4,.12]].forEach(([a,b,c])=>{x.beginPath();x.arc(mx+a*mr,my+b*mr,c*mr,0,TAU);x.fill()});
      x.globalCompositeOperation='lighter';s.tr.forEach(p=>{x.globalAlpha=p.life*.8;x.drawImage(glow('#ffd76a',Math.ceil(p.r*2.4)),p.x-p.r*2.4,p.y-p.r*2.4)});x.globalCompositeOperation='source-over';
      const u=s.k*1.4-.2;if(u<-.05||u>1.15)return;const px=u*w*1.2-w*.1,py=h*.32-Math.sin(u*Math.PI)*h*.18,tilt=-Math.cos(u*Math.PI)*.25;
      x.save();x.translate(px,py);x.rotate(tilt);x.globalAlpha=.95;x.fillStyle='#0e0e11';x.strokeStyle='#0e0e11';x.lineWidth=1;
      for(let i=0;i<3;i++){const rx=16+i*13,b=Math.sin(t*12+i)*1.5;x.beginPath();x.ellipse(rx,b,5,2.6,0,0,TAU);x.fill();x.beginPath();x.moveTo(rx+4,b-1);x.lineTo(rx+7,b-4);x.lineTo(rx+8,b-2);x.fill();
        x.beginPath();x.moveTo(rx+6,b-4);x.lineTo(rx+7,b-8);x.moveTo(rx+6.5,b-6);x.lineTo(rx+9,b-7);x.stroke();x.beginPath();x.moveTo(rx-3,b+2);x.lineTo(rx-4,b+5);x.moveTo(rx+2,b+2);x.lineTo(rx+3,b+5);x.stroke()}
      x.beginPath();x.moveTo(-2,1);x.lineTo(14,0);x.stroke();x.beginPath();x.moveTo(-14,-4);x.lineTo(-2,-4);x.lineTo(-1,2);x.lineTo(-13,3);x.closePath();x.fill();x.beginPath();x.moveTo(-15,5);x.quadraticCurveTo(-6,7,1,4);x.stroke();
      x.beginPath();x.arc(-8,-7,2.6,0,TAU);x.fill();x.beginPath();x.moveTo(-10,-9);x.lineTo(-6,-13);x.lineTo(-5.5,-9);x.fill();x.restore()}});
  ICH.FX.add('wffrost',{/* Jack Frost: frost feathers growing in from the corners, glittering */
    init(s){const w=s.w,h=s.h;s.b=[];const corner=(cx,cy,ax,ay)=>{for(let i=0;i<7;i++){const a=Math.atan2(ay,ax)+R(-.7,.7);s.b.push({x:cx,y:cy,a,len:R(.18,.38)*Math.min(w,h)*1.2,ph:R(0,TAU)})}};
      corner(0,0,1,1);corner(w,0,-1,1);corner(0,h,1,-1);corner(w,h,-1,-1);s.gl=Array.from({length:dens(w,h,1400)},()=>({x:R(0,w),y:R(0,h),ph:R(0,TAU),r:R(1,2.4)}))},
    step(){},
    draw(x,s,t){const grow=.75+.25*Math.sin(t*.4);x.lineCap='round';
      s.b.forEach(b=>{const L=b.len*grow,ex=b.x+Math.cos(b.a)*L,ey=b.y+Math.sin(b.a)*L;x.globalAlpha=.55;x.strokeStyle='#dff3ff';x.lineWidth=1.4;x.beginPath();x.moveTo(b.x,b.y);x.lineTo(ex,ey);x.stroke();
        for(let k=1;k<6;k++){const u=k/6,px=b.x+Math.cos(b.a)*L*u,py=b.y+Math.sin(b.a)*L*u,bl=(1-u)*14+3;x.lineWidth=.9;x.globalAlpha=.45;[.7,-.7].forEach(d=>{x.beginPath();x.moveTo(px,py);x.lineTo(px+Math.cos(b.a+d)*bl,py+Math.sin(b.a+d)*bl);x.stroke()})}});
      const g=x.createRadialGradient(s.w/2,s.h/2,Math.min(s.w,s.h)*.3,s.w/2,s.h/2,Math.max(s.w,s.h)*.75);g.addColorStop(0,'rgba(220,240,255,0)');g.addColorStop(1,'rgba(220,240,255,.22)');x.globalAlpha=1;x.fillStyle=g;x.fillRect(0,0,s.w,s.h);
      x.globalCompositeOperation='lighter';s.gl.forEach(p=>{const k=Math.max(0,Math.sin(t*2.4+p.ph));x.globalAlpha=k*.9;x.drawImage(glow('#e6f6ff',Math.ceil(p.r*3)),p.x-p.r*3,p.y-p.r*3)});x.globalCompositeOperation='source-over'}});
  ICH.FX.add('wfbokeh',{/* Holiday Bokeh: big soft out-of-focus lights in red, green and gold, drifting */
    init(s){const C=['255,77,94','93,220,130','255,210,90','255,255,255'];s.p=Array.from({length:Math.max(8,Math.round(dens(s.w,s.h,1500)))},()=>({x:R(0,s.w),y:R(0,s.h),r:R(6,20),v:R(4,12),c:C[Math.floor(R(0,4))],ph:R(0,TAU)}))},
    step(s,dt){s.p.forEach(p=>{p.y-=p.v*dt;if(p.y<-p.r){p.y=s.h+p.r;p.x=R(0,s.w)}})},
    draw(x,s,t){x.globalCompositeOperation='lighter';s.p.forEach(p=>{const a=.18+.14*Math.sin(t*.9+p.ph);const g=x.createRadialGradient(p.x,p.y,0,p.x,p.y,p.r);g.addColorStop(0,'rgba('+p.c+','+a.toFixed(3)+')');g.addColorStop(.75,'rgba('+p.c+','+(a*.8).toFixed(3)+')');g.addColorStop(1,'rgba('+p.c+',0)');
      x.globalAlpha=1;x.fillStyle=g;x.beginPath();x.arc(p.x,p.y,p.r,0,TAU);x.fill();x.strokeStyle='rgba('+p.c+','+(a*.9).toFixed(3)+')';x.lineWidth=1;x.stroke()});x.globalCompositeOperation='source-over'}});
}

/* ======================= nameplates, name styles, frames, bubbles (CSS) ======================= */
const url=svg=>'url("data:image/svg+xml,'+encodeURIComponent(svg)+'")';
const SV=(w,b)=>'<svg xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none" width="'+w+'" height="56" viewBox="0 0 '+w+' 56">'+b+'</svg>';
const NP={
  wfsweater:{a:'#5a0c18',b:'#8e1426',size:'64px 56px',y:'50%',ink:'#fff',svg:SV(64,'<rect width="64" height="56" fill="none"/><g fill="#fff" fill-opacity=".85"><path d="M0 6h64v3H0zM0 47h64v3H0z"/></g><g fill="#2f9a55"><path d="M4 12l4 4-4 4-4-4zM20 12l4 4-4 4-4-4zM36 12l4 4-4 4-4-4zM52 12l4 4-4 4-4-4zM12 36l4 4-4 4-4-4zM28 36l4 4-4 4-4-4zM44 36l4 4-4 4-4-4zM60 36l4 4-4 4-4-4z"/></g><g transform="translate(32 28)" stroke="#fff" stroke-width="1.6" stroke-linecap="round" fill="none" opacity=".9"><path d="M0-7V7M-6-3.5L6 3.5M-6 3.5L6-3.5"/></g>')},
  wfvillage:{a:'#081530',b:'#14284d',size:'150px 56px',y:'100%',anim:'w6Win 3s ease-in-out infinite',svg:SV(150,'<g fill="#fff" fill-opacity=".7"><circle cx="12" cy="8" r="1"/><circle cx="70" cy="5" r="1.2"/><circle cx="128" cy="10" r=".9"/><circle cx="100" cy="16" r=".8"/></g>'+
    [[10,26,22,'#3a2a4a'],[38,18,20,'#2b2140'],[66,30,24,'#3d2a3a'],[98,22,22,'#2e2448'],[124,28,20,'#3a2a4a']].map(([x,y,w,c])=>'<path d="M'+x+' '+(y+10)+'L'+(x+w/2)+' '+y+'L'+(x+w)+' '+(y+10)+'V56H'+x+'Z" fill="'+c+'"/><path d="M'+(x-1)+' '+(y+10)+'L'+(x+w/2)+' '+(y-1)+'L'+(x+w+1)+' '+(y+10)+'" fill="none" stroke="#fff" stroke-width="2.2"/><rect x="'+(x+w/2-3)+'" y="'+(y+16)+'" width="6" height="6" fill="#ffd36b"/>').join('')+'<path d="M0 50Q75 44 150 50V56H0Z" fill="#eaf4ff"/>')},
  wfreindeer:{a:'#0a1430',b:'#24325e',size:'170px 56px',y:'100%',svg:SV(170,'<circle cx="130" cy="18" r="11" fill="#fff4d0" fill-opacity=".95"/><circle cx="126" cy="15" r="2" fill="#e8dcb0"/><path d="M0 48Q85 40 170 48V56H0Z" fill="#dfeaf7"/>'+
    [[30,1],[64,.85]].map(([x,s])=>'<g transform="translate('+x+' 46) scale('+s+')" fill="#0b0c12"><ellipse cx="0" cy="-10" rx="9" ry="5"/><path d="M6-12l5-8 2 1-4 8z"/><circle cx="12" cy="-20" r="3"/><path d="M13-23l2-6M15-26l3-1M11-23l-3-5M9-27l-3 0" stroke="#0b0c12" stroke-width="1.2"/><path d="M-6-6v6M-3-6v6M3-6v6M6-6v6" stroke="#0b0c12" stroke-width="1.6"/></g>').join('')+'<circle cx="43" cy="26" r="1.6" fill="#ff3b4e"/>')},
  wfpeppermint:{a:'#3a0710',b:'#6e0f1e',size:'56px 56px',y:'50%',anim:'w6Spin 8s linear infinite',svg:SV(56,'<g transform="translate(28 28)"><circle r="14" fill="#fff" stroke="#0e0e11" stroke-width="1.2"/>'+[0,60,120,180,240,300].map(a=>'<path d="M0 0L14 0A14 14 0 0 1 '+(14*Math.cos(Math.PI/6)).toFixed(2)+' '+(14*Math.sin(Math.PI/6)).toFixed(2)+'Z" fill="#e3263d" transform="rotate('+a+')"/>').join('')+'<circle r="3" fill="#fff"/><circle cx="-5" cy="-6" r="2.2" fill="#fff" fill-opacity=".7"/></g>')},
  wficicles:{a:'#0b2340',b:'#1c4a78',size:'60px 56px',y:'0',anim:'w6Glint 2.6s ease-in-out infinite',svg:SV(60,'<rect width="60" height="4" fill="#eaf6ff"/><g fill="#cdeaff" stroke="#ffffff" stroke-width=".6"><path d="M2 4l3 14 3-14zM12 4l2.5 22 2.5-22zM24 4l3 10 3-10zM34 4l3 18 3-18zM46 4l2.5 26 2.5-26zM55 4l2 9 2-9z"/></g>')},
  wfbaubles:{a:'#14081f',b:'#2c1442',size:'84px 56px',y:'0',svg:SV(84,'<path d="M0 0Q21 6 42 0T84 0" fill="none" stroke="#2f9a55" stroke-width="3"/>'+[[14,22,'#ef2e4a'],[42,30,'#f2c230'],[70,20,'#4aa3ff']].map(([x,l,c])=>'<path d="M'+x+' 2V'+l+'" stroke="#d8c08a" stroke-width=".8"/><rect x="'+(x-2)+'" y="'+(l-1)+'" width="4" height="3" fill="#e6b422"/><circle cx="'+x+'" cy="'+(l+7)+'" r="6" fill="'+c+'" stroke="#0e0e11" stroke-width=".8"/><circle cx="'+(x-2)+'" cy="'+(l+5)+'" r="1.6" fill="#fff" fill-opacity=".8"/>').join(''))},
  wfcookies:{a:'#3b1d0c',b:'#6b3a1c',size:'96px 56px',y:'50%',svg:SV(96,'<g transform="translate(18 28)"><circle r="11" fill="#d99a5b" stroke="#2a1505" stroke-width="1"/><path d="M-7-3Q0-8 7-3" stroke="#fff" stroke-width="1.6" fill="none"/><circle cx="-3" cy="3" r="1.4" fill="#e3263d"/><circle cx="3" cy="4" r="1.4" fill="#2fbf6a"/></g>'+
    '<g transform="translate(50 28)"><path d="M0-11l3 7 8 1-6 5 2 8-7-4-7 4 2-8-6-5 8-1z" fill="#e6b06a" stroke="#2a1505" stroke-width="1"/><circle r="2" fill="#fff"/></g><g transform="translate(80 28)"><circle cx="0" cy="-6" r="5" fill="#c2702e" stroke="#2a1505" stroke-width="1"/><path d="M-5 0h10v8l-3 4h-4l-3-4z" fill="#c2702e" stroke="#2a1505" stroke-width="1"/><path d="M-2-7h.1M2-7h.1" stroke="#fff" stroke-width="1.4" stroke-linecap="round"/></g>')},
  wfnorthstar:{a:'#050a1f',b:'#1d1747',size:'200px 56px',y:'50%',anim:'w6Glint 3s ease-in-out infinite',svg:SV(200,'<g fill="#fff" fill-opacity=".7"><circle cx="20" cy="10" r=".8"/><circle cx="60" cy="20" r="1"/><circle cx="110" cy="8" r=".9"/><circle cx="180" cy="22" r="1"/></g><path d="M140 6l2.4 9 9 2.4-9 2.4-2.4 9-2.4-9-9-2.4 9-2.4z" fill="#fff6c8"/><path d="M140 0V34M124 17H156" stroke="#fff6c8" stroke-opacity=".35" stroke-width=".8"/><path d="M0 52Q50 40 100 50T200 46V56H0Z" fill="#dfe8f5" fill-opacity=".9"/>')},
};
let css='';
Object.entries(NP).forEach(([k,n])=>{const w=parseInt(n.size,10);css+='.npbg-'+k+'{--np-a:'+n.a+';--np-b:'+n.b+';--np-size:'+n.size+';'+(n.y?'--np-y:'+n.y+';':'')+'--np-w:'+w+'px;--np-dur:'+(w/10)+'s;--np-pat:'+url(n.svg)+'}'+
  '.npbg-'+k+'::before{-webkit-mask:linear-gradient(90deg,rgba(0,0,0,.35) 0,#000 45%);mask:linear-gradient(90deg,rgba(0,0,0,.35) 0,#000 45%);opacity:1'+(n.anim?';animation:np-drift var(--np-dur) linear infinite,'+n.anim:'')+'}'+
  (n.ink?'.np-'+k+' .nps-n,.np-'+k+' .nm{color:'+n.ink+'!important}':'')});
css+='@keyframes w6Win{50%{filter:brightness(1.25)}}@keyframes w6Glint{50%{filter:brightness(1.35) drop-shadow(0 0 2px #fff)}}@keyframes w6Spin{to{filter:hue-rotate(0deg)}}';
/* name styles */
const txt='-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-fill-color:transparent;';
const NS={
  wfholly:'font-weight:800;background:linear-gradient(90deg,#2fbf6a 0%,#bfffd6 18%,#2fbf6a 34%,#e3263d 50%,#ff9aa8 64%,#e3263d 78%,#2fbf6a 100%);background-size:300% 100%;'+txt+'animation:xmTwk 6s linear infinite;filter:drop-shadow(0 0 3px rgba(47,191,106,.35))',
  wfcocoa:'font-weight:800;background:linear-gradient(180deg,#fff3e0 0%,#f1c9a0 40%,#a8714a 60%,#6b3a1c 100%);'+txt+'filter:drop-shadow(0 1px 0 rgba(0,0,0,.35))',
  wfsnowy:'font-weight:800;background:linear-gradient(90deg,#ffffff 0%,#dff3ff 30%,#ffffff 50%,#bfe6ff 70%,#ffffff 100%);background-size:300% 100%;'+txt+'animation:xmTwk 5s linear infinite;filter:drop-shadow(0 0 4px rgba(191,230,255,.75))',
  wfember:'font-weight:800;background:linear-gradient(0deg,#ff3d00 0%,#ff9a3d 40%,#ffe08a 75%,#fff6d8 100%);background-size:100% 200%;'+txt+'animation:w6Flick 1.6s ease-in-out infinite alternate;filter:drop-shadow(0 0 4px rgba(255,120,40,.5))',
  wfmint:'font-weight:800;background:repeating-linear-gradient(135deg,#3fe0b0 0 6px,#ffffff 6px 12px);'+txt+'-webkit-text-stroke:.35px rgba(0,80,60,.55)',
  wfstarlight:'font-weight:800;background:linear-gradient(90deg,#c99a1e 0%,#fff6c8 15%,#ffffff 22%,#f5c842 35%,#c99a1e 50%,#fff6c8 65%,#ffffff 72%,#f5c842 85%,#c99a1e 100%);background-size:300% 100%;'+txt+'animation:xmTwk 4s linear infinite;filter:drop-shadow(0 0 4px rgba(255,214,90,.55))',
  wfruby:'font-weight:800;background:linear-gradient(90deg,#8a0f2e 0%,#ff4d7a 25%,#ffd0dc 35%,#e0115f 50%,#8a0f2e 70%,#ff4d7a 100%);background-size:300% 100%;'+txt+'animation:xmTwk 6s linear infinite;filter:drop-shadow(0 0 3px rgba(224,17,95,.45))',
  wfmidnight:'font-weight:800;background:linear-gradient(90deg,#7f9cff 0%,#e8eeff 20%,#4d6bff 40%,#c0ccff 60%,#7f9cff 80%,#ffffff 100%);background-size:300% 100%;'+txt+'animation:xmTwk 7s linear infinite;filter:drop-shadow(0 0 4px rgba(90,120,255,.45))'};
Object.entries(NS).forEach(([k,v])=>css+='.ns-'+k+'{'+v+'}');
css+='@keyframes w6Flick{from{background-position:0 0}to{background-position:0 100%}}';
css+=Object.keys(NS).map(k=>'.anim-still .ns-'+k+',.reduce-motion .ns-'+k).join(',')+'{animation:none!important}';
/* frames: .pf-* = the border inside the profile card, .pfo-* = the glow outside it (components.js frameLayer), .frame-* = the shop's small preview */
const FR={
  wfcandy:{pfi:'inset 0 0 0 2px #0e0e11,inset 0 0 0 7px transparent,inset 0 0 0 8px #0e0e11,inset 0 0 16px 4px rgba(227,38,61,.3)',pfo:'0 0 16px rgba(227,38,61,.45)',stripe:'repeating-linear-gradient(45deg,#e3263d 0 7px,#ffffff 7px 14px)',ring:'0 0 0 2px #0e0e11,0 0 0 7px transparent,0 0 0 8px #0e0e11'},
  wfwreath:{pfi:'inset 0 0 0 2px #0e0e11,inset 0 0 0 6px #1f8a48,inset 0 0 0 7px #0e0e11,inset 0 0 18px 4px rgba(47,191,106,.32)',pfo:'0 0 16px rgba(47,191,106,.45)',dots:['#e3263d','#f5c842','#e3263d'],ring:'0 0 0 2px #0e0e11,0 0 0 6px #1f8a48,0 0 0 7px #0e0e11,0 0 10px 2px rgba(47,191,106,.35)'},
  wfruby:{pfi:'inset 0 0 0 2px #0e0e11,inset 0 0 0 5px #e0115f,inset 0 0 0 6px #6e0624,inset 0 0 22px 5px rgba(224,17,95,.42)',pfo:'0 0 22px 3px rgba(224,17,95,.55)',ring:'0 0 0 2px #0e0e11,0 0 0 5px #e0115f,0 0 0 6px #6e0624,0 0 16px 3px rgba(224,17,95,.55)'},
  wfaurora:{pfi:'inset 0 0 0 2px #0e0e11,inset 0 0 0 5px #4dffb5,inset 0 0 20px 4px rgba(77,255,181,.35)',pfo:'0 0 20px 2px rgba(77,255,181,.5)',anim:1,ring:'0 0 0 2px #0e0e11,0 0 0 5px #4dffb5,0 0 14px 3px rgba(77,255,181,.5)'},
  wfsnowy:{pfi:'inset 0 0 0 2px #0e0e11,inset 0 0 0 6px #f4f9ff,inset 0 0 0 7px #9fbfdf,inset 0 0 18px 4px rgba(255,255,255,.3)',pfo:'0 0 18px rgba(255,255,255,.45)',snow:1,ring:'0 0 0 2px #0e0e11,0 0 0 6px #f4f9ff,0 0 0 7px #9fbfdf,0 0 12px 2px rgba(255,255,255,.45)'},
  wfstar:{pfi:'inset 0 0 0 2px #0e0e11,inset 0 0 0 5px #e6b422,inset 0 0 0 6px #8d5f06,inset 0 0 18px 4px rgba(240,178,50,.35)',pfo:'0 0 18px 2px rgba(240,178,50,.5)',stars:1,ring:'0 0 0 2px #0e0e11,0 0 0 5px #e6b422,0 0 0 6px #8d5f06,0 0 12px 2px rgba(240,178,50,.45)'}};
const MASK='-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask:linear-gradient(#000 0 0) content-box exclude,linear-gradient(#000 0 0)';
const starSvg=url('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><path d="M10 1Q11.2 8.8 19 10Q11.2 11.2 10 19Q8.8 11.2 1 10Q8.8 8.8 10 1Z" fill="#fff3c4" stroke="#b07d0a" stroke-width=".6"/></svg>');
const snowSvg=url('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 14" preserveAspectRatio="none"><path d="M0 0H60V5Q55 12 50 6Q45 13 38 6Q32 12 26 6Q20 13 13 6Q7 12 0 6Z" fill="#f4f9ff" stroke="#9fbfdf" stroke-width=".8"/></svg>');
const berrySvg=c=>url('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 18"><path d="M2 12C6 4 12 3 15 8C18 3 24 4 28 12C23 10 19 12 15 9C11 12 7 10 2 12Z" fill="#1f8a48" stroke="#0e0e11" stroke-width="1"/><circle cx="12" cy="12" r="3.4" fill="'+c+'" stroke="#0e0e11" stroke-width=".9"/><circle cx="18" cy="12" r="3.4" fill="'+c+'" stroke="#0e0e11" stroke-width=".9"/><circle cx="11" cy="11" r="1" fill="#fff"/></svg>');
Object.entries(FR).forEach(([k,o])=>{css+='.pf-'+k+'{--pfi:'+o.pfi+(o.anim?';animation:w6PfAur 6s ease-in-out infinite':'')+'}.pfo-'+k+'{--pfo:'+o.pfo+'}';
  css+='.xm-frame.frame-'+k+'{box-shadow:'+o.ring+'!important;position:relative'+(o.anim?';animation:w6Aur 6s ease-in-out infinite':'')+'}';
  if(o.stripe)css+='.pf-'+k+'::before{inset:2px;border-radius:inherit;padding:5px;background:'+o.stripe+';'+MASK+'}.xm-frame.frame-'+k+'::before{content:"";position:absolute;inset:-7px;border-radius:50%;padding:5px;background:'+o.stripe+';'+MASK+';pointer-events:none}';
  if(o.dots)css+='.pf-'+k+'::after{top:2px;left:50%;width:48px;height:29px;margin-left:-24px;background:'+berrySvg(o.dots[0])+' center/contain no-repeat}';
  if(o.snow)css+='.pf-'+k+'::after{top:2px;left:6px;right:6px;height:12px;background:'+snowSvg+' 0 0/100% 100% no-repeat}';
  if(o.stars)css+='.pf-'+k+'::after{inset:2px;background:'+starSvg+' 10px 8px/14px 14px no-repeat,'+starSvg+' calc(100% - 10px) 8px/12px 12px no-repeat,'+starSvg+' 10px calc(100% - 8px)/12px 12px no-repeat,'+starSvg+' calc(100% - 10px) calc(100% - 8px)/14px 14px no-repeat}'});
css+='@keyframes w6Aur{0%,100%{box-shadow:0 0 0 2px #0e0e11,0 0 0 5px #4dffb5,0 0 14px 3px rgba(77,255,181,.5)}33%{box-shadow:0 0 0 2px #0e0e11,0 0 0 5px #35d0ff,0 0 14px 3px rgba(53,208,255,.5)}66%{box-shadow:0 0 0 2px #0e0e11,0 0 0 5px #a07dff,0 0 14px 3px rgba(160,125,255,.5)}}'+
  '@keyframes w6PfAur{0%,100%{--pfi:inset 0 0 0 2px #0e0e11,inset 0 0 0 5px #4dffb5,inset 0 0 20px 4px rgba(77,255,181,.35)}33%{--pfi:inset 0 0 0 2px #0e0e11,inset 0 0 0 5px #35d0ff,inset 0 0 20px 4px rgba(53,208,255,.35)}66%{--pfi:inset 0 0 0 2px #0e0e11,inset 0 0 0 5px #a07dff,inset 0 0 20px 4px rgba(160,125,255,.35)}}'+
  '.pf-wfaurora{box-shadow:var(--pfi)}.anim-still .pf-wfaurora,.reduce-motion .pf-wfaurora,.anim-still .frame-wfaurora,.reduce-motion .frame-wfaurora{animation:none!important}';
/* chat bubbles */
const BB={wfcocoa:['168,113,74','#a8714a','#f1c9a0'],wfmint:['63,224,176','#3fe0b0','#d6fff3'],wfruby:['224,17,95','#e0115f','#ffb3cc'],wfcandy:['227,38,61','#e3263d','#ffffff'],wfpine:['47,154,85','#2f9a55','#a6f0c0'],wfnight:['77,107,255','#4d6bff','#c0ccff']};
Object.entries(BB).forEach(([k,[rgb,bar,bar2]])=>{css+='.msg.bb-'+k+'{--bb-bg:linear-gradient(90deg,rgba('+rgb+',.16),rgba('+rgb+',.05) 60%,transparent 92%);--bb-bar:'+bar+';--bb-bar2:'+bar2+'}'});
css+='.msg.bb-wfcandy{--bb-bar:repeating-linear-gradient(180deg,#e3263d 0 6px,#ffffff 6px 12px)}';
/* decoration motion */
css+='.deco .w6smoke{transform-box:fill-box;transform-origin:50% 50%;animation:w6Smoke 3.6s ease-out infinite}@keyframes w6Smoke{0%{transform:translate(0,4px) scale(.6);opacity:0}25%{opacity:1}100%{transform:translate(4px,-10px) scale(1.25);opacity:0}}'+
  '.deco .w6steam{transform-box:fill-box;transform-origin:50% 100%;animation:w6Steam 3s ease-in-out infinite}@keyframes w6Steam{0%{transform:translateY(6px) scaleY(.7);opacity:0}30%{opacity:.9}100%{transform:translateY(-6px) scaleY(1.1);opacity:0}}'+
  '.deco .w6spin{transform-box:fill-box;transform-origin:50% 50%;animation:d-spin 14s linear infinite}.deco .w6spin.r{animation-direction:reverse}'+
  '.deco .w6blink{transform-box:fill-box;transform-origin:50% 50%;animation:w6Blink 4.5s ease-in-out infinite}@keyframes w6Blink{0%,92%,100%{transform:scaleY(1)}95%{transform:scaleY(.1)}}'+
  '.deco .w6z{transform-box:fill-box;animation:w6Z 2.6s ease-out infinite}@keyframes w6Z{0%{transform:translate(0,4px);opacity:0}30%{opacity:1}100%{transform:translate(6px,-10px);opacity:0}}';
const st=document.createElement('style');st.id='xmas-art4';st.textContent=css;(document.head||document.documentElement).appendChild(st);

/* previews: new bubbles with their own colours (xmas-art2's preview only knows the older ones) */
const prev=ART.preview;
if(prev)ART.preview=function(itemId,u,size){const it=X.ITEMS[itemId];if(it&&it.type==='bb'&&BB[it.key]){const b=BB[it.key],base=u||{id:'0',username:'you',deco:'none'},nm=ICH.esc(base.display||base.username||'you');
    return '<span class="xm-mini xm-mini-bb" style="background:linear-gradient(90deg,rgba('+b[0]+',.36),rgba('+b[0]+',.08) 70%);box-shadow:inset 3px 0 0 '+b[1]+'">'+ICH.ui.avatar(Object.assign({},base,{deco:'none',effect:'none'}),18)+'<span><b>'+nm+'</b><i></i><i class="s"></i></span></span>'}
  return prev.apply(this,arguments)};
ART.DECO=Object.assign(ART.DECO||{},DECO);
})();

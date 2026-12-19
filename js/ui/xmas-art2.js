/* js/ui/xmas-art2.js - Winterfest artwork, v1.14: every decoration and emoji redrawn with shading, gradients and
 * highlights, 10 new decorations, 4 new profile effects (and brighter versions of the first 3), 20 new emoji, and the
 * nameplates / name styles / frames / chat bubbles as generated CSS. All original, drawn in code. Loaded after
 * xmas-art.js, whose ids it overrides. Animations use the shared classes (paused in Lite mode and reduced motion). */
(function(){
'use strict';
const ICH=window.ICH,X=ICH.XMAS;if(!X||!ICH.Decos||!ICH.Decos.add||!ICH.XmasArt)return;
const {W,K,pt,f}=ICH.Decos.h;
const lg=(id,stops,x2,y2)=>'<linearGradient id="'+id+'" x1="0" y1="0" x2="'+(x2==null?0:x2)+'" y2="'+(y2==null?1:y2)+'">'+stops.map(([o,c,a])=>'<stop offset="'+o+'" stop-color="'+c+'"'+(a!=null?' stop-opacity="'+a+'"':'')+'/>').join('')+'</linearGradient>';
const rg=(id,stops,cx,cy,r)=>'<radialGradient id="'+id+'" cx="'+(cx==null?.35:cx)+'" cy="'+(cy==null?.3:cy)+'" r="'+(r==null?.75:r)+'">'+stops.map(([o,c,a])=>'<stop offset="'+o+'" stop-color="'+c+'"'+(a!=null?' stop-opacity="'+a+'"':'')+'/>').join('')+'</radialGradient>';
const defs=s=>'<defs>'+s+'</defs>';
/* shared paints */
const PAINT=defs(
  lg('wfLeaf',[[0,'#4cc27a'],[.55,'#1f8a48'],[1,'#0f5a2e']],1,1)+lg('wfLeaf2',[[0,'#3aa866'],[1,'#0b4726']],1,1)+
  rg('wfBerry',[[0,'#ff8a8a'],[.35,'#e3263d'],[1,'#7a0614']])+rg('wfGold',[[0,'#fff6c8'],[.4,'#f5c842'],[1,'#9c6a08']])+
  lg('wfGoldL',[[0,'#fff1a8'],[.5,'#e6b422'],[1,'#8d5f06']])+lg('wfRed',[[0,'#ff4b5f'],[.5,'#d0142f'],[1,'#7c0617']])+lg('wfRedH',[[0,'#ff4b5f'],[1,'#a50d22']],1,0)+
  rg('wfSnow',[[0,'#ffffff'],[.6,'#eef6ff'],[1,'#b8d4ee']],.35,.3,.8)+lg('wfWood',[[0,'#a8673a'],[1,'#5a3018']])+lg('wfBrown',[[0,'#b07a46'],[1,'#5e3518']])+
  rg('wfGinger',[[0,'#e39b55'],[.6,'#c2702e'],[1,'#874515']],.4,.35,.8)+rg('wfGlass',[[0,'#ffffff',.18],[.7,'#bfe3ff',.06],[1,'#7fc4ff',.22]],.5,.45,.6)+
  lg('wfFur',[[0,'#ffffff'],[1,'#d9e4ef']])+lg('wfBlack',[[0,'#3a3d4a'],[1,'#0f1015']],1,1)+lg('wfIce',[[0,'#e9f7ff'],[1,'#7cc7ff']])+
  rg('wfPink',[[0,'#ffe2ee'],[.6,'#ff9cc4'],[1,'#d4588e']])+lg('wfPine',[[0,'#2f8a4f'],[1,'#123d24']]));
const OL='stroke="'+K+'" stroke-linejoin="round" stroke-linecap="round"';
const shine=(d,w,o)=>'<path d="'+d+'" fill="none" stroke="#fff" stroke-opacity="'+(o||.75)+'" stroke-width="'+(w||1.4)+'" stroke-linecap="round"/>';
const sparkle=(x,y,r,c,cls)=>'<path class="'+(cls||'tw')+'" d="M'+f(x)+' '+f(y-r)+'Q'+f(x+r*.16)+' '+f(y-r*.16)+' '+f(x+r)+' '+f(y)+'Q'+f(x+r*.16)+' '+f(y+r*.16)+' '+f(x)+' '+f(y+r)+'Q'+f(x-r*.16)+' '+f(y+r*.16)+' '+f(x-r)+' '+f(y)+'Q'+f(x-r*.16)+' '+f(y-r*.16)+' '+f(x)+' '+f(y-r)+'Z" fill="'+(c||'#fff6c8')+'"/>';
const leaf=(x,y,rot,s,g)=>'<g transform="translate('+f(x)+' '+f(y)+') rotate('+f(rot)+') scale('+(s||1)+')"><path d="M0 0C3-4.5 5.5-6.5 7.5-4.5L9.5-7.5C10.5-5.5 12.5-5.5 14.5-6.5L15.5-3.2C17.5-3.2 19.5-3.2 23 0C19.5 3.2 17.5 3.2 15.5 3.2L14.5 6.5C12.5 5.5 10.5 5.5 9.5 7.5L7.5 4.5C5.5 6.5 3 4.5 0 0Z" fill="url(#'+(g||'wfLeaf')+')" '+OL+' stroke-width="1.3"/><path d="M2 0H20" stroke="#a6f0c0" stroke-opacity=".8" stroke-width=".9" stroke-linecap="round"/></g>';
const berry=(x,y,r,d)=>'<g class="xb" style="animation-delay:'+(d||0)+'s"><circle cx="'+f(x)+'" cy="'+f(y)+'" r="'+r+'" fill="url(#wfBerry)" stroke="'+K+'" stroke-width=".9"/><circle cx="'+f(x-r*.35)+'" cy="'+f(y-r*.38)+'" r="'+f(r*.28)+'" fill="#fff" opacity=".9"/></g>';
const bow=(x,y,s)=>'<g transform="translate('+f(x)+' '+f(y)+') scale('+(s||1)+')"><path d="M-2 2L-8 13L-3.5 11.5L-1 15ZM2 2L8 13L3.5 11.5L1 15Z" fill="url(#wfRed)" '+OL+' stroke-width="1.1"/><path d="M0 0C-4-7-13-7-12 0C-11 5.5-4 3.5 0 0ZM0 0C4-7 13-7 12 0C11 5.5 4 3.5 0 0Z" fill="url(#wfRed)" '+OL+' stroke-width="1.2"/><path d="M-9-2.5C-7.5-4.5-5-4-3-2M9-2.5C7.5-4.5 5-4 3-2" stroke="#ffb3bd" stroke-width="1" fill="none" stroke-linecap="round"/><circle r="2.8" fill="url(#wfRed)" stroke="'+K+'" stroke-width="1.1"/></g>';
const bulb=(x,y,rot,c,d)=>'<g transform="translate('+f(x)+' '+f(y)+') rotate('+f(rot)+')"><rect x="-2" y="-4.5" width="4" height="3.4" rx=".8" fill="#5b6270" stroke="'+K+'" stroke-width=".8"/><g class="xb" style="animation-delay:'+(d||0)+'s"><ellipse cx="0" cy="3" rx="3.6" ry="5" fill="'+c+'" stroke="'+K+'" stroke-width="1"/><ellipse cx="-1.1" cy="1.4" rx="1" ry="1.8" fill="#fff" opacity=".8"/><circle cx="0" cy="3" r="7.5" fill="'+c+'" opacity=".22"/></g></g>';
const flakeP=(x,y,r,cls,d)=>'<g class="'+(cls||'xfall')+'" style="animation-delay:-'+(d||0)+'s"><circle cx="'+f(x)+'" cy="'+f(y)+'" r="'+r+'" fill="#fff" stroke="#a9c7e6" stroke-width=".5"/></g>';
const gift=(x,y,w,h,body,rib,tilt)=>'<g transform="translate('+f(x)+' '+f(y)+') rotate('+(tilt||0)+')"><rect x="'+f(-w/2)+'" y="'+f(-h)+'" width="'+w+'" height="'+h+'" rx="1.6" fill="'+body+'" '+OL+' stroke-width="1.4"/><rect x="'+f(-w/2-1.5)+'" y="'+f(-h-4)+'" width="'+(w+3)+'" height="5" rx="1.2" fill="'+body+'" '+OL+' stroke-width="1.3"/><path d="M0 '+f(-h-4)+'V0" stroke="'+rib+'" stroke-width="3.2"/><path d="M0 '+f(-h-4)+'V0" stroke="'+K+'" stroke-width="3.2" stroke-opacity=".18"/><path d="M0 '+f(-h-4)+'C-4 '+f(-h-11)+' -9 '+f(-h-9)+' -7 '+f(-h-5)+'C-5 '+f(-h-3)+' -2 '+f(-h-4)+' 0 '+f(-h-4)+'ZM0 '+f(-h-4)+'C4 '+f(-h-11)+' 9 '+f(-h-9)+' 7 '+f(-h-5)+'C5 '+f(-h-3)+' 2 '+f(-h-4)+' 0 '+f(-h-4)+'Z" fill="'+rib+'" '+OL+' stroke-width="1"/>'+shine('M'+f(-w/2+2)+' '+f(-h+2.5)+'V'+f(-h/2),1.2,.55)+'</g>';

const DECO={
  /* Holly Crown: a garland across the top, leaves, glowing berries and a gold star */
  wfholly(){let s=PAINT+'<path d="M12 54A49 49 0 0 1 108 54" fill="none" stroke="'+K+'" stroke-width="9" stroke-linecap="round"/><path d="M12 54A49 49 0 0 1 108 54" fill="none" stroke="url(#wfPine)" stroke-width="6" stroke-linecap="round"/>';
    for(let a=-170,i=0;a<=-10;a+=10,i++){const [x,y]=pt(50,a);s+=leaf(x,y,a+(i%2?-40:-140),.66,i%3?'wfLeaf':'wfLeaf2')}
    [-150,-118,-62,-30].forEach((a,i)=>{const [x,y]=pt(53,a);s+=berry(x-3,y+.8,3.4,i*.35)+berry(x+3,y+.8,3.2,i*.35+.2)+berry(x,y-3.8,3.2,i*.35+.4)});
    s+='<g transform="translate(60 4)"><circle r="10" fill="#ffe58a" opacity=".25" class="xb"/><path d="M0-8L2.4-2.6L8.2-2.2L3.8 1.6L5.2 7.4L0 4.2L-5.2 7.4L-3.8 1.6L-8.2-2.2L-2.4-2.6Z" fill="url(#wfGold)" '+OL+' stroke-width="1.3"/>'+shine('M-2.5-1.5L-.6-5',1.1,.9)+'</g>';
    return s+sparkle(14,22,4.2)+sparkle(106,24,3.6)+sparkle(24,10,2.6,'#fff')+sparkle(96,10,2.4,'#fff')},
  /* Gingerbread Pal: a cookie friend peeking in at the bottom right, waving */
  wfginger(){const ice=d=>'<path d="'+d+'" fill="none" stroke="#fff" stroke-width="1.5" stroke-linecap="round"/>';
    return PAINT+'<g transform="translate(97 90) scale(1.3)"><ellipse cx="0" cy="22" rx="14" ry="3" fill="#000" opacity=".25"/>'+
      '<g class="xwave"><path d="M7-7L17-15Q22-16 20.5-11L10-2Z" fill="url(#wfGinger)" '+OL+' stroke-width="1.4"/>'+ice('M15-13L18.5-12.4')+'</g>'+
      '<path d="M-7-7L-17-4Q-20.5-2-17 .5L-7 1Z" fill="url(#wfGinger)" '+OL+' stroke-width="1.4"/>'+ice('M-17.5-3L-17 .2')+
      '<path d="M-8.5-8Q0-11.5 8.5-8L8.5 4L11.5 17Q10.5 21.5 6 19L0 10L-6 19Q-10.5 21.5-11.5 17L-8.5 4Z" fill="url(#wfGinger)" '+OL+' stroke-width="1.5"/>'+
      ice('M-10 16.5Q-8.5 18.5-7 17')+ice('M7 17Q8.5 18.5 10 16.5')+ice('M-6-1.5Q0 1 6-1.5')+
      '<circle cx="0" cy="-17" r="9.5" fill="url(#wfGinger)" stroke="'+K+'" stroke-width="1.5"/>'+
      '<circle cx="-3.4" cy="-18.4" r="1.5" fill="'+K+'"/><circle cx="3.4" cy="-18.4" r="1.5" fill="'+K+'"/><circle cx="-3" cy="-18.9" r=".5" fill="#fff"/><circle cx="3.8" cy="-18.9" r=".5" fill="#fff"/>'+
      '<circle cx="-6" cy="-14.5" r="1.8" fill="#ff7a9a" opacity=".65"/><circle cx="6" cy="-14.5" r="1.8" fill="#ff7a9a" opacity=".65"/>'+ice('M-3.5-13.2Q0-10.2 3.5-13.2')+
      '<path d="M-4-26.5Q0-28.5 4-26.5" stroke="#fff" stroke-width="1.4" fill="none" stroke-linecap="round"/>'+
      '<circle cx="0" cy="-3.5" r="1.9" fill="url(#wfBerry)" stroke="'+K+'" stroke-width=".7"/><circle cx="0" cy="2.4" r="1.9" fill="#2fb36a" stroke="'+K+'" stroke-width=".7"/>'+
      '<path d="M-5-8.5L-1-6.5L-5-4.5ZM5-8.5L1-6.5L5-4.5Z" fill="url(#wfRed)" stroke="'+K+'" stroke-width=".8"/></g>'},
  /* Snow Globe: your avatar under glass with a snowy floor, drifting snow and a carved wooden base */
  wfglobe(){let fl='';[[30,30,1.8,0],[48,18,1.3,.7],[78,22,1.7,1.4],[92,40,1.2,.3],[24,52,1.4,1.9],[66,34,1.5,2.4],[100,60,1.5,1.1],[40,44,1.1,2.8],[84,52,1.2,.9],[56,26,1.6,1.7],[18,70,1.2,2.2],[102,74,1.3,.5]].forEach(([x,y,r,d])=>{fl+=flakeP(x,y,r,'xfall',d)});
    return PAINT+'<circle cx="60" cy="56" r="57" fill="url(#wfGlass)" stroke="'+K+'" stroke-width="3.6"/><circle cx="60" cy="56" r="55" fill="none" stroke="#e6f5ff" stroke-opacity=".9" stroke-width="1.6"/>'+
      '<path d="M8 76Q34 66 60 70Q86 66 112 76A56 56 0 0 1 8 76Z" fill="url(#wfSnow)" stroke="#9fc3e4" stroke-width="1"/>'+
      '<path d="M20 28A46 46 0 0 1 46 11" fill="none" stroke="#fff" stroke-opacity=".9" stroke-width="3.4" stroke-linecap="round"/><path d="M15 41A48 48 0 0 1 17 35" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="3.4" stroke-linecap="round"/>'+fl+
      '<path d="M26 102H94L101 119H19Z" fill="url(#wfWood)" '+OL+' stroke-width="1.8"/><path d="M24 107H96" stroke="url(#wfGoldL)" stroke-width="2.8"/><path d="M23 107H97" stroke="'+K+'" stroke-width=".6" stroke-opacity=".5"/>'+
      '<path d="M48 113H72" stroke="url(#wfGoldL)" stroke-width="1.8" stroke-linecap="round"/>'+sparkle(60,113,2.4,'#fff6c8')},
  /* Reindeer Antlers: velvety antlers with a sprig of holly, and a jingle-bell collar */
  wfantlers(){const ant='<path d="M40 22C32 12 27 5 21-5M33 13C27 11 20 12 15 8M28 6C30 0 31-4 31-9M24 1C20-2 17-2 13-5" fill="none" stroke="'+K+'" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><path d="M40 22C32 12 27 5 21-5M33 13C27 11 20 12 15 8M28 6C30 0 31-4 31-9M24 1C20-2 17-2 13-5" fill="none" stroke="url(#wfBrown)" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M38 19C32 12 28 6 23-2" fill="none" stroke="#e2b98a" stroke-width="1.1" stroke-linecap="round"/>'+
      '<path d="M30 30C22 26.5 15 30 13 34.5C19.5 38 27 37 32 33Z" fill="url(#wfBrown)" '+OL+' stroke-width="1.4"/><path d="M27.5 31.6C23 30.6 19 31.8 16.8 34" stroke="#f0c9a0" stroke-width="1.3" fill="none" stroke-linecap="round"/>';
    return PAINT+ant+'<g transform="translate(120 0) scale(-1 1)">'+ant+'</g>'+leaf(86,22,-150,.55)+leaf(86,22,-100,.55,'wfLeaf2')+berry(88,19,2.6,0)+berry(92,22,2.4,.3)+
      '<path d="M20 91A50 50 0 0 0 100 91" fill="none" stroke="'+K+'" stroke-width="9" stroke-linecap="round"/><path d="M20 91A50 50 0 0 0 100 91" fill="none" stroke="url(#wfRed)" stroke-width="5.8" stroke-linecap="round"/><path d="M24 94A47 47 0 0 0 96 94" fill="none" stroke="#ff8a96" stroke-width="1" stroke-linecap="round" stroke-opacity=".7"/>'+
      '<g class="xswing"><circle cx="60" cy="110" r="7.5" fill="url(#wfGold)" stroke="'+K+'" stroke-width="1.5"/><path d="M53 110H67" stroke="#8d5f06" stroke-width="1.2"/><circle cx="60" cy="113.6" r="1.5" fill="'+K+'"/><circle cx="57.2" cy="107.4" r="1.7" fill="#fff" opacity=".85"/></g>'+
      '<circle cx="36" cy="104" r="4" fill="url(#wfGold)" stroke="'+K+'" stroke-width="1.1"/><circle cx="84" cy="104" r="4" fill="url(#wfGold)" stroke="'+K+'" stroke-width="1.1"/>'},
  /* Aurora Wreath: a full evergreen wreath with glass baubles under polar light */
  wfwreath(){let n='';for(let a=0;a<360;a+=7.5){const [x1,y1]=pt(46,a+4),[x2,y2]=pt(60,a-4),[x3,y3]=pt(53,a);n+='<path d="M'+f(x1)+' '+f(y1)+'L'+f(x3)+' '+f(y3)+'L'+f(x2)+' '+f(y2)+'" fill="none" stroke="'+(a%15?'#2f9a55':'#18683a')+'" stroke-width="3.2" stroke-linecap="round"/>'}
    let d='';[[20,'#7fe3ff'],[62,'#f5c842'],[108,'#ff5b7a'],[150,'#7fe3ff'],[200,'#f5c842'],[245,'#b49bff'],[290,'#ff5b7a'],[332,'#f5c842']].forEach(([a,c],i)=>{const [x,y]=pt(54,a);d+='<g class="xb" style="animation-delay:'+(i*.25)+'s"><circle cx="'+f(x)+'" cy="'+f(y)+'" r="3.4" fill="'+c+'" stroke="'+K+'" stroke-width=".9"/><circle cx="'+f(x-1.1)+'" cy="'+f(y-1.2)+'" r="1" fill="#fff" opacity=".9"/></g>'});
    return PAINT+defs(lg('wfAur',[[0,'#4dffb5'],[.5,'#8a7dff'],[1,'#35d0ff']],1,1))+
      '<circle class="xaur" cx="60" cy="60" r="56" fill="none" stroke="url(#wfAur)" stroke-opacity=".6" stroke-width="16"/><circle cx="60" cy="60" r="53" fill="none" stroke="'+K+'" stroke-width="15"/><circle cx="60" cy="60" r="53" fill="none" stroke="url(#wfPine)" stroke-width="11"/>'+n+d+bow(60,108,1.25)},
  /* Santa's Sleigh: a red sleigh and a red-nosed reindeer flying round your avatar */
  wfsleigh(){return PAINT+'<g class="xorbit"><g transform="translate(60 5) scale(1.5)">'+
      sparkle(-40,1,2.2,'#fff6c8')+sparkle(-32,4,3,'#fff6c8')+sparkle(-24,-1,3.8,'#ffe58a')+
      '<path d="M10-2L17-1" stroke="url(#wfGoldL)" stroke-width="1.2"/>'+
      '<ellipse cx="23" cy="-1" rx="6.5" ry="3.8" fill="url(#wfBrown)" stroke="'+K+'" stroke-width="1.2"/><circle cx="29" cy="-5" r="3" fill="url(#wfBrown)" stroke="'+K+'" stroke-width="1.1"/>'+
      '<path d="M27-7.5L25-11.5M25-9.5L23-10.5M30-7.5L31-11.5" stroke="'+K+'" stroke-width="1.1" stroke-linecap="round"/><path d="M19 2L18 6M22 2L22 6M25 2L26 6M28 1L29 5" stroke="'+K+'" stroke-width="1.1" stroke-linecap="round"/>'+
      '<circle cx="32" cy="-4.6" r="3.2" fill="#ff3b3b" opacity=".35" class="xb"/><circle class="tw" cx="32" cy="-4.6" r="1.3" fill="#ff3b3b"/>'+
      '<circle cx="-4" cy="-9.5" r="4.4" fill="url(#wfGift2)"/>'+defs(rg('wfGift2',[[0,'#8b5cf6'],[1,'#4c1d95']]))+'<circle cx="-4" cy="-9.5" r="4.4" fill="none" stroke="'+K+'" stroke-width="1.1"/><path d="M-8.4-9.5H.4" stroke="url(#wfGoldL)" stroke-width="1.2"/>'+
      '<path d="M-11.5-6H6Q10.5-6 10.5-2V2.2H-12.5Q-15.5-5-11.5-6Z" fill="url(#wfRed)" '+OL+' stroke-width="1.3"/><path d="M-11.5-3H8.5" stroke="url(#wfGoldL)" stroke-width="1.1"/>'+
      '<path d="M-13.5 5.8H9Q13.5 5.8 13.5 1.6" fill="none" stroke="'+K+'" stroke-width="2.4" stroke-linecap="round"/><path d="M-13.5 5.8H9Q13.5 5.8 13.5 1.6" fill="none" stroke="url(#wfGoldL)" stroke-width="1.2" stroke-linecap="round"/>'+
      '<path d="M-8 2.2V5.8M4 2.2V5.8" stroke="'+K+'" stroke-width="1"/></g></g>'},
  /* NEW: Cozy Scarf: a chunky knitted scarf wrapped round the bottom, tassels swinging */
  wfscarf(){let k='';for(let a=28;a<=152;a+=8){const [x,y]=pt(51,a);k+='<path d="M'+f(x-2)+' '+f(y-2.5)+'L'+f(x)+' '+f(y+1)+'L'+f(x+2)+' '+f(y-2.5)+'" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="1"/>'}
    return PAINT+defs(lg('wfScarfG',[[0,'#ff4b5f'],[.5,'#d0142f'],[1,'#8a0a1c']],0,1))+
      '<path d="M16 82A50 50 0 0 0 104 82" fill="none" stroke="'+K+'" stroke-width="17" stroke-linecap="round"/><path d="M16 82A50 50 0 0 0 104 82" fill="none" stroke="url(#wfScarfG)" stroke-width="13.5" stroke-linecap="round"/>'+
      '<path d="M16 82A50 50 0 0 0 104 82" fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="7 9" stroke-linecap="round" opacity=".85"/>'+k+
      '<g class="xswing" style="transform-origin:86px 98px"><path d="M80 96L94 98L97 117L84 116Z" fill="url(#wfScarfG)" '+OL+' stroke-width="1.6"/><path d="M82 103L95 105M83 110L96 111" stroke="#fff" stroke-width="2.2" opacity=".85"/>'+
      '<path d="M85 116.5V120M88 116.8V120.3M91 117V120.6M94 117.2V120.6" stroke="#ffd2d8" stroke-width="1.6" stroke-linecap="round"/></g>'},
  /* NEW: Fluffy Earmuffs */
  wfearmuffs(){const puff=(cx)=>'<g transform="translate('+cx+' 58)"><circle r="15" fill="url(#wfPink)" stroke="'+K+'" stroke-width="1.6"/>'+[0,60,120,180,240,300].map(a=>{const [x,y]=[Math.cos(a*Math.PI/180)*12,Math.sin(a*Math.PI/180)*12];return '<circle cx="'+f(x)+'" cy="'+f(y)+'" r="5.2" fill="url(#wfPink)"/>'}).join('')+'<circle r="9" fill="#ffd1e3" opacity=".7"/><ellipse cx="-4" cy="-5" rx="3.6" ry="2.4" fill="#fff" opacity=".85"/></g>';
    return PAINT+'<path d="M12 60A48 48 0 0 1 108 60" fill="none" stroke="'+K+'" stroke-width="8" stroke-linecap="round"/><path d="M12 60A48 48 0 0 1 108 60" fill="none" stroke="url(#wfIce)" stroke-width="4.5" stroke-linecap="round"/><path d="M17 49A47 47 0 0 1 41 17" fill="none" stroke="#fff" stroke-width="1.2" stroke-opacity=".8" stroke-linecap="round"/>'+puff(13)+puff(107)+sparkle(28,14,2.6,'#fff')},
  /* NEW: Snowman Buddy: peeks in from the bottom left with a scarf and a waving twig arm */
  wfsnowman(){return PAINT+'<g transform="translate(22 84) scale(1.45)"><ellipse cx="0" cy="25" rx="18" ry="3.4" fill="#000" opacity=".22"/>'+
      '<g class="xwave" style="transform-origin:10px -2px"><path d="M10-2L24-12M19-8.5L22-15" stroke="#5a3018" stroke-width="2.4" stroke-linecap="round"/></g>'+
      '<circle cx="0" cy="12" r="13" fill="url(#wfSnow)" stroke="'+K+'" stroke-width="1.5"/><circle cx="0" cy="-8" r="9.5" fill="url(#wfSnow)" stroke="'+K+'" stroke-width="1.5"/>'+
      '<path d="M-10-14H10M-6.5-14V-26H6.5V-14" fill="url(#wfBlack)" stroke="'+K+'" stroke-width="1.4" stroke-linejoin="round"/><rect x="-6.5" y="-18" width="13" height="2.6" fill="url(#wfRed)"/>'+
      '<circle cx="-3.2" cy="-9.5" r="1.2" fill="'+K+'"/><circle cx="3.2" cy="-9.5" r="1.2" fill="'+K+'"/><path d="M0-7L7-5.8L0-5.2Z" fill="#ff8a1f" stroke="'+K+'" stroke-width=".7"/>'+
      '<path d="M-3-3.6Q0-1.8 3-3.6" stroke="'+K+'" stroke-width=".9" fill="none" stroke-linecap="round"/>'+
      '<path d="M-9-1.5Q0 2.5 9-1.5L8.5 2Q0 5.5-8.5 2Z" fill="url(#wfLeaf)" '+OL+' stroke-width="1.1"/><path d="M4 2L6 11L10 10L7 1.5Z" fill="url(#wfLeaf)" '+OL+' stroke-width="1"/>'+
      '<circle cx="0" cy="9" r="1.2" fill="'+K+'"/><circle cx="0" cy="14" r="1.2" fill="'+K+'"/><circle cx="0" cy="19" r="1.2" fill="'+K+'"/></g>'},
  /* NEW: String Lights: a twinkling string of colour wrapped round your avatar */
  wflightsring(){let w='M',b='';for(let a=0;a<=360;a+=6){const [x,y]=pt(54+Math.sin(a*Math.PI/30)*2.2,a);w+=(a?'L':'')+f(x)+' '+f(y)}
    const C=['#ff4b5f','#ffd84d','#4dff9a','#5bc8ff','#c38bff'];
    for(let i=0,a=8;a<360;a+=24,i++){const [x,y]=pt(55,a);b+=bulb(x,y,a-90,C[i%5],(i%4)*.3)}
    return PAINT+'<path d="'+w+'Z" fill="none" stroke="'+K+'" stroke-width="2.4"/><path d="'+w+'Z" fill="none" stroke="#2c5a3a" stroke-width="1.1"/>'+b},
  /* NEW: Penguin Pal: a penguin in a red beanie, bottom right */
  wfpenguin(){return PAINT+'<g transform="translate(98 88) scale(1.3)"><ellipse cx="0" cy="23" rx="15" ry="3.2" fill="#000" opacity=".22"/>'+
      '<path d="M-5 21L-11 24L-1 24ZM5 21L11 24L1 24Z" fill="#ff9a1f" '+OL+' stroke-width="1"/>'+
      '<path d="M0-22C-12-22-14-6-13 6C-12 17-7 23 0 23C7 23 12 17 13 6C14-6 12-22 0-22Z" fill="url(#wfBlack)" '+OL+' stroke-width="1.5"/>'+
      '<path d="M0-12C-7-12-8-2-8 6C-8 15-4 20 0 20C4 20 8 15 8 6C8-2 7-12 0-12Z" fill="url(#wfSnow)"/>'+
      '<g class="xwave" style="transform-origin:12px -2px"><path d="M12-3C18 0 20 8 18 12C15 8 13 4 11 2Z" fill="url(#wfBlack)" '+OL+' stroke-width="1.2"/></g>'+
      '<path d="M-12-3C-18 0-19 8-17 11C-14 8-12 4-11 2Z" fill="url(#wfBlack)" '+OL+' stroke-width="1.2"/>'+
      '<circle cx="-4" cy="-13" r="2.2" fill="#fff"/><circle cx="4" cy="-13" r="2.2" fill="#fff"/><circle cx="-3.6" cy="-12.6" r="1.2" fill="'+K+'"/><circle cx="4.4" cy="-12.6" r="1.2" fill="'+K+'"/>'+
      '<path d="M-3.5-9L0-5.5L3.5-9Z" fill="#ff9a1f" '+OL+' stroke-width=".9"/><circle cx="-7" cy="-8" r="1.7" fill="#ff7a9a" opacity=".6"/><circle cx="7" cy="-8" r="1.7" fill="#ff7a9a" opacity=".6"/>'+
      '<path d="M-12-17C-12-29 12-29 12-17Z" fill="url(#wfRed)" '+OL+' stroke-width="1.3"/><rect x="-13" y="-19.5" width="26" height="5" rx="2.5" fill="url(#wfFur)" stroke="'+K+'" stroke-width="1.2"/>'+
      '<circle cx="0" cy="-28.5" r="3.6" fill="url(#wfFur)" stroke="'+K+'" stroke-width="1.1"/></g>'},
  /* NEW: Star Halo: a glowing golden halo with stars circling it */
  wfstarhalo(){let st='';[[-60,4.2],[-30,3],[0,4.6],[30,3],[60,4.2]].forEach(([dx,r],i)=>{st+=sparkle(60+dx*.75,14+Math.abs(dx)*.06,r,i%2?'#fff':'#ffe58a')});
    return PAINT+defs(rg('wfHaloG',[[0,'#fff6c8',.9],[.6,'#f5c842',.35],[1,'#f5c842',0]],.5,.5,.5))+
      '<ellipse cx="60" cy="12" rx="40" ry="11" fill="url(#wfHaloG)" class="xb"/><ellipse cx="60" cy="12" rx="30" ry="7" fill="none" stroke="'+K+'" stroke-width="6"/><ellipse cx="60" cy="12" rx="30" ry="7" fill="none" stroke="url(#wfGoldL)" stroke-width="3.6"/>'+
      '<path d="M36 10Q48 5 62 5.5" fill="none" stroke="#fff" stroke-width="1.2" stroke-opacity=".9" stroke-linecap="round"/>'+'<g class="xorbit">'+st+'</g>'},
  /* NEW: Snow Day: a thick cap of snow on your avatar and flakes drifting past */
  wfsnowfall(){let fl='';[[14,10,2,0],[30,2,1.6,.6],[92,6,2.1,1.2],[108,20,1.6,.3],[6,40,1.5,1.8],[114,48,1.8,2.3],[20,30,1.3,1],[100,34,1.4,2.7]].forEach(([x,y,r,d])=>{fl+=flakeP(x,y,r,'xfall',d)});
    return PAINT+fl+'<path d="M17 32C22 14 38 5 60 5C82 5 98 14 103 32C99 29 95 31 93 35C90 30 85 29 82 33C78 28 72 29 69 33C65 28 57 28 54 33C50 28 44 29 41 34C38 29 31 29 29 35C26 30 20 29 17 32Z" fill="url(#wfSnow)" '+OL+' stroke-width="1.6"/>'+
      '<path d="M28 18C36 11 47 9 58 9" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/><circle cx="93" cy="39" r="2.2" fill="url(#wfSnow)" stroke="'+K+'" stroke-width=".8" class="xfall"/>'},
  /* NEW: Gift Pile: a stack of presents at your feet */
  wfpresents(){return PAINT+defs(lg('wfGiftB',[[0,'#5fb8ff'],[1,'#1d5fb3']])+lg('wfGiftG',[[0,'#4cc27a'],[1,'#13633a']])+lg('wfGiftP',[[0,'#c99bff'],[1,'#6a3fc4']]))+
      '<g transform="translate(60 118) scale(1.3) translate(-60 -118)"><ellipse cx="60" cy="117" rx="44" ry="3" fill="#000" opacity=".25"/>'+gift(30,116,22,20,'url(#wfGiftG)','url(#wfGoldL)',-6)+gift(90,116,24,22,'url(#wfGiftB)','#fff',5)+gift(60,118,28,15,'url(#wfRed)','url(#wfGoldL)',0)+gift(76,104,14,11,'url(#wfGiftP)','#ffe58a',8)+'</g>'+sparkle(16,96,3)+sparkle(106,92,2.6,'#fff')},
  /* NEW: Santa Hat */
  wfsantahat(){const band="M15 40Q60 20 105 40";
    return PAINT+
      '<path d="M20 36C22 16 38 2 60 1C80 0 96 8 105 20C110 27 112 36 110 45L101 43C100 36 97 31 92 28C80 22 64 22 50 25C38 27 28 31 20 36Z" fill="url(#wfRed)" '+OL+' stroke-width="1.8"/>'+
      '<path d="M36 12C46 6 58 4 70 4" fill="none" stroke="#ff8a96" stroke-width="2.2" stroke-linecap="round" stroke-opacity=".85"/><path d="M84 14C92 18 98 24 102 30" fill="none" stroke="#8a0a1c" stroke-width="2" stroke-linecap="round" stroke-opacity=".6"/>'+
      '<g class="xswing" style="transform-origin:105px 45px"><circle cx="106" cy="50" r="8" fill="url(#wfFur)" stroke="'+K+'" stroke-width="1.6"/><circle cx="103.5" cy="47.5" r="2.4" fill="#fff"/></g>'+
      '<path d="'+band+'" fill="none" stroke="'+K+'" stroke-width="15" stroke-linecap="round"/><path d="'+band+'" fill="none" stroke="url(#wfFur)" stroke-width="11.5" stroke-linecap="round"/>'+
      '<path d="M22 35Q44 26 60 25" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>'+
      [[26,35],[40,30],[55,28],[70,28],[85,31],[97,35]].map(([x,y])=>'<circle cx="'+x+'" cy="'+(y+1.5)+'" r="1.3" fill="#cfd9e4"/>').join('')},
  /* v1.18.6 Star of Christmas (the Christmas Day present): a big gold star over your head with light rays, and a ring of tiny stars */
  wfxstar(){const star=(cx,cy,R,r)=>{let d='';for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,q=i%2?r:R;d+=(i?'L':'M')+f(cx+q*Math.cos(a))+' '+f(cy+q*Math.sin(a))}return d+'Z'};
    let rays='';for(let i=0;i<12;i++){const a=i*30;rays+='<path d="M60 14L'+f(60+30*Math.cos((a-4)*Math.PI/180))+' '+f(14+30*Math.sin((a-4)*Math.PI/180))+'L'+f(60+30*Math.cos((a+4)*Math.PI/180))+' '+f(14+30*Math.sin((a+4)*Math.PI/180))+'Z" fill="#fff3b0" opacity="'+(i%2?.18:.32)+'"/>'}
    let ring='';for(let a=-200,i=0;a<=20;a+=20,i++){const [x,y]=pt(54,a);ring+=sparkle(x,y,i%2?2.4:3.4,i%3?'#fff6c8':'#ffffff')}
    return PAINT+defs(rg('wfXGlow',[[0,'#fff6c8',.9],[.5,'#f5c842',.35],[1,'#f5c842',0]],.5,.5,.5))+
      '<g class="xb">'+rays+'<circle cx="60" cy="14" r="22" fill="url(#wfXGlow)"/></g>'+ring+
      '<path d="'+star(60,14,15,6.4)+'" fill="url(#wfGoldL)" '+OL+' stroke-width="1.8"/>'+
      '<path d="'+star(60,14,9,3.8)+'" fill="#fff6c8" opacity=".55"/>'+shine('M54 8L58 6',1.6,.9)+
      '<path d="M48 30Q60 36 72 30" fill="none" stroke="url(#wfRed)" stroke-width="3" stroke-linecap="round"/>'+
      sparkle(36,8,3,'#fff')+sparkle(86,6,2.6)+sparkle(92,22,2,'#fff')+sparkle(28,22,2.2)},
  /* NEW: Mistletoe: a sprig hanging over your head */
  wfmistletoe(){return PAINT+'<g transform="translate(60 0) scale(1.35) translate(-60 0)"><path d="M60 0V18" stroke="#c9a46a" stroke-width="1.6"/>'+bow(60,18,.9)+
      leaf(60,24,30,.8,'wfLeaf2')+leaf(60,24,150,.8)+leaf(60,24,75,.72)+leaf(60,24,105,.72,'wfLeaf2')+
      '<g class="xb"><circle cx="56" cy="30" r="2.6" fill="#f4fbff" stroke="'+K+'" stroke-width=".8"/><circle cx="62" cy="31" r="2.6" fill="#f4fbff" stroke="'+K+'" stroke-width=".8"/><circle cx="59" cy="34" r="2.4" fill="#f4fbff" stroke="'+K+'" stroke-width=".8"/></g>'+
      sparkle(40,12,2.6)+sparkle(80,14,2.2,'#fff')+'</g>'},
};
Object.entries(DECO).forEach(([id,fn])=>ICH.Decos.add(id,fn));

/* ---------------- profile effects ---------------- */
if(ICH.FX&&ICH.FX.add){const {TAU,R,glow,dens}=ICH.FX.h;
  ICH.FX.add('wfsnowdx',{/* Snowfall Deluxe: three depths of soft flakes, a sparkly drift */
    init(s){s.p=Array.from({length:dens(s.w,s.h,900)},()=>{const z=Math.random();return {x:R(0,s.w),y:R(0,s.h),z,r:1.2+z*4.2,v:8+z*30,ph:R(0,TAU),sw:4+z*14}})},
    step(s,dt,t){s.p.forEach(p=>{p.y+=p.v*dt;p.x+=Math.sin(t*.8+p.ph)*p.sw*dt;if(p.y>s.h+8){p.y=-8;p.x=R(0,s.w)}})},
    draw(x,s,t){const h=s.h,w=s.w,b=Math.min(26,h*.18);
      const g=x.createLinearGradient(0,h-b*1.8,0,h);g.addColorStop(0,'rgba(235,245,255,0)');g.addColorStop(1,'rgba(235,245,255,.55)');x.globalAlpha=1;x.fillStyle=g;
      x.beginPath();x.moveTo(0,h);x.lineTo(0,h-b*.7);x.bezierCurveTo(w*.2,h-b*1.4,w*.35,h-b*.4,w*.55,h-b*.95);x.bezierCurveTo(w*.75,h-b*1.5,w*.9,h-b*.6,w,h-b);x.lineTo(w,h);x.closePath();x.fill();
      s.p.forEach(p=>{x.globalAlpha=.35+p.z*.6;x.drawImage(glow('rgba(255,255,255,1)',Math.ceil(p.r*2.4)),p.x-p.r*2.4,p.y-p.r*2.4)});
      for(let i=0;i<8;i++){const px=(i*137.5%1)*w||((i*0.618)%1)*w,py=h-b*.5+Math.sin(i*2.1)*4;x.globalAlpha=.4+.6*Math.abs(Math.sin(t*2+i));x.drawImage(glow('#ffffff',3),((i*0.618)%1)*w-3,py-3)}}});
  ICH.FX.add('wfnorth',{/* Northern Lights: soft, flowing curtains of green, teal and violet across the top, over a starry sky */
    init(s){s.st=Array.from({length:dens(s.w,s.h,1600)},()=>({x:R(0,s.w),y:R(0,s.h*.9),r:R(.4,1.3),ph:R(0,TAU)}))},
    step(){},
    draw(x,s,t){const w=s.w,h=s.h;x.fillStyle='#fff';s.st.forEach(p=>{x.globalAlpha=.25+.5*Math.abs(Math.sin(t*.7+p.ph));x.beginPath();x.arc(p.x,p.y,p.r,0,TAU);x.fill()});
      x.globalCompositeOperation='lighter';
      [[[77,255,181],.10,0,.36],[[53,208,255],.17,1.9,.28],[[160,120,255],.05,3.4,.24]].forEach(([c,yy,ph,a],k)=>{
        const N=24,top=[];for(let i=0;i<=N;i++){const px=w*i/N;top.push([px,h*yy+Math.sin(i*.42+t*(.35+.08*k)+ph)*h*.07+Math.sin(i*.17-t*.22+k)*h*.05])}
        const len=h*(.34+.06*Math.sin(t*.5+k));
        const g=x.createLinearGradient(0,h*yy-h*.08,0,h*yy+len);g.addColorStop(0,'rgba('+c+',0)');g.addColorStop(.18,'rgba('+c+','+a+')');g.addColorStop(.5,'rgba('+c+','+(a*.45).toFixed(3)+')');g.addColorStop(1,'rgba('+c+',0)');
        x.globalAlpha=1;x.fillStyle=g;x.beginPath();x.moveTo(top[0][0],top[0][1]);
        for(let i=1;i<top.length;i++){const [x0,y0]=top[i-1],[x1,y1]=top[i];x.quadraticCurveTo(x0,y0,(x0+x1)/2,(y0+y1)/2)}
        for(let i=top.length-1;i>=0;i--){const [px,py]=top[i];x.lineTo(px,py+len*(.75+.25*Math.sin(i*.6+t*.8+k)))}x.closePath();x.fill();
        /* the bright lower edge of the curtain */
        x.strokeStyle='rgba('+c+','+(a*1.6).toFixed(3)+')';x.lineWidth=1.6;x.beginPath();top.forEach(([px,py],i)=>{i?x.lineTo(px,py):x.moveTo(px,py)});x.stroke()});
      x.globalCompositeOperation='source-over'}});
  ICH.FX.add('wfcandle',{/* Candle Glow: a warm flickering glow and embers floating up */
    init(s){s.p=Array.from({length:dens(s.w,s.h,1000)},()=>({x:R(0,s.w),y:R(0,s.h),v:R(12,30),r:R(1.6,3.6),ph:R(0,TAU)}))},
    step(s,dt,t){s.p.forEach(p=>{p.y-=p.v*dt;p.x+=Math.sin(t*1.3+p.ph)*6*dt;if(p.y<-6){p.y=s.h+6;p.x=R(0,s.w)}})},
    draw(x,s,t){const w=s.w,h=s.h,fl=.82+.18*Math.sin(t*7)*Math.sin(t*3.3);
      const g=x.createRadialGradient(w*.5,h*1.05,4,w*.5,h*1.05,Math.max(w,h)*.8);g.addColorStop(0,'rgba(255,190,80,'+(.6*fl).toFixed(3)+')');g.addColorStop(.5,'rgba(255,130,40,'+(.22*fl).toFixed(3)+')');g.addColorStop(1,'rgba(255,90,20,0)');x.globalAlpha=1;x.fillStyle=g;x.fillRect(0,0,w,h);
      s.p.forEach(p=>{x.globalAlpha=(.45+.55*Math.abs(Math.sin(t*2+p.ph)))*Math.min(1,p.y/h+.25);x.drawImage(glow('#ffb347',Math.ceil(p.r*3.2)),p.x-p.r*3.2,p.y-p.r*3.2)})}});
  ICH.FX.add('wffireworks',{/* New Year Fireworks: rockets rise and burst into colour around the edges of the card */
    /* starts mid-show (2 s already run), so the still frame used in Lite mode and reduced motion has bursts in it too */
    init(s){s.b=[];s.r=[];s.next=.15;for(let i=0;i<55;i++)this.step(s,.04)},
    step(s,dt){s.next-=dt;if(s.next<=0){s.next=R(.45,1.1);const side=Math.random();const cx=side<.5?R(s.w*.05,s.w*.95):(side<.75?R(s.w*.04,s.w*.22):R(s.w*.78,s.w*.96)),cy=side<.5?R(s.h*.08,s.h*.3):R(s.h*.15,s.h*.6);
        s.r.push({x:cx,y:s.h+6,ty:cy,v:R(260,360),c:['#ff5b7a','#ffd84d','#5bc8ff','#7dff9a','#c38bff','#ffffff','#ff9a3d'][Math.floor(R(0,7))]})}
      s.r.forEach(r=>{r.y-=r.v*dt;if(r.y<=r.ty){r.done=1;const n=Math.round(R(26,40)),c2=Math.random()<.5?'#ffffff':r.c;for(let i=0;i<n;i++){const a=TAU*i/n+R(-.05,.05),sp=R(55,95);s.b.push({x:r.x,y:r.ty,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp,life:1,c:i%3?r.c:c2,tw:R(0,TAU)})}}});s.r=s.r.filter(r=>!r.done);
      s.b.forEach(p=>{p.px=p.x;p.py=p.y;p.vy+=30*dt;p.vx*=.982;p.vy*=.982;p.x+=p.vx*dt;p.y+=p.vy*dt;p.life-=dt*.55});s.b=s.b.filter(p=>p.life>0);if(s.b.length>700)s.b.splice(0,s.b.length-700)},
    draw(x,s,t){x.globalCompositeOperation='lighter';x.lineCap='round';
      s.r.forEach(r=>{x.globalAlpha=.9;x.strokeStyle=r.c;x.lineWidth=1.6;x.beginPath();x.moveTo(r.x,r.y);x.lineTo(r.x,r.y+14);x.stroke();x.drawImage(glow(r.c,5),r.x-5,r.y-5)});
      s.b.forEach(p=>{const a=Math.max(0,p.life);x.globalAlpha=a*.85;x.strokeStyle=p.c;x.lineWidth=2;x.beginPath();x.moveTo(p.px,p.py);x.lineTo(p.x-p.vx*.06,p.y-p.vy*.06);x.stroke();
        x.globalAlpha=a*(p.life<.4?.5+.5*Math.sin(t*20+p.tw):1);x.drawImage(glow(p.c,7),p.x-7,p.y-7);x.fillStyle='#fff';x.globalAlpha=a*.9;x.beginPath();x.arc(p.x,p.y,1.1,0,TAU);x.fill()});
      x.globalCompositeOperation='source-over'}});
  ICH.FX.add('wfgifts',{/* Present Rain: wrapped presents tumbling down */
    init(s){const C=[['#e3263d','#ffd84d'],['#2f9a55','#ffffff'],['#3d8bff','#ffe58a'],['#9b6bff','#ffd84d'],['#ff7ab3','#ffffff']];s.p=Array.from({length:Math.max(10,Math.round(dens(s.w,s.h,1700)))},()=>({x:R(0,s.w),y:R(-s.h,s.h),v:R(22,44),r:R(0,TAU),vr:R(-1.2,1.2),s:R(13,19),c:C[Math.floor(R(0,5))],sw:R(0,TAU)}))},
    step(s,dt,t){s.p.forEach(p=>{p.y+=p.v*dt;p.x+=Math.sin(t+p.sw)*8*dt;p.r+=p.vr*dt;if(p.y>s.h+20){p.y=-20;p.x=R(0,s.w)}})},
    draw(x,s){s.p.forEach(p=>{x.save();x.translate(p.x,p.y);x.rotate(p.r);const z=p.s,h=z/2;x.globalAlpha=1;
      x.fillStyle='rgba(0,0,0,.25)';x.fillRect(-h+1.5,-h+2,z,z);
      const g=x.createLinearGradient(-h,-h,h,h);g.addColorStop(0,p.c[0]);g.addColorStop(1,'rgba(0,0,0,.35)');x.fillStyle=p.c[0];x.fillRect(-h,-h,z,z);x.fillStyle=g;x.globalAlpha=.3;x.fillRect(-h,-h,z,z);x.globalAlpha=1;
      x.strokeStyle='#0e0e11';x.lineWidth=1.2;x.strokeRect(-h,-h,z,z);
      x.fillStyle=p.c[1];x.fillRect(-z*.1,-h,z*.2,z);x.fillRect(-h,-z*.1,z,z*.2);
      x.beginPath();x.ellipse(-z*.2,-h-z*.12,z*.2,z*.13,-.5,0,TAU);x.ellipse(z*.2,-h-z*.12,z*.2,z*.13,.5,0,TAU);x.fill();x.strokeStyle='#0e0e11';x.lineWidth=.9;x.stroke();
      x.fillStyle='rgba(255,255,255,.55)';x.fillRect(-h+2,-h+2,z*.12,z*.4);x.restore()})}});
  ICH.FX.add('wfsparkle',{/* Golden Sparkle: glitter that twinkles and drifts upward */
    init(s){s.p=Array.from({length:dens(s.w,s.h,1100)},()=>({x:R(0,s.w),y:R(0,s.h),v:R(4,14),r:R(1.5,4.5),ph:R(0,TAU),sp:R(1.5,4)}))},
    step(s,dt){s.p.forEach(p=>{p.y-=p.v*dt;if(p.y<-8){p.y=s.h+8;p.x=R(0,s.w)}})},
    draw(x,s,t){x.globalCompositeOperation='lighter';s.p.forEach(p=>{const k=Math.abs(Math.sin(t*p.sp+p.ph));x.globalAlpha=.25+.75*k;const r=p.r*(.6+.6*k);
      x.drawImage(glow('#ffd76a',Math.ceil(r*2)),p.x-r*2,p.y-r*2);x.fillStyle='#fff6c8';x.beginPath();x.moveTo(p.x,p.y-r*1.8);x.lineTo(p.x+r*.3,p.y-r*.3);x.lineTo(p.x+r*1.8,p.y);x.lineTo(p.x+r*.3,p.y+r*.3);x.lineTo(p.x,p.y+r*1.8);x.lineTo(p.x-r*.3,p.y+r*.3);x.lineTo(p.x-r*1.8,p.y);x.lineTo(p.x-r*.3,p.y-r*.3);x.closePath();x.fill()});
      x.globalCompositeOperation='source-over'}});
  ICH.FX.add('wfblizzard',{/* Blizzard: driving snow in gusts, close and far */
    init(s){s.p=Array.from({length:dens(s.w,s.h,500)},()=>{const z=Math.random();return {x:R(0,s.w),y:R(0,s.h),z,l:3+z*12,v:60+z*160}})},
    step(s,dt,t){const gust=1+.6*Math.sin(t*.8);s.p.forEach(p=>{p.x+=p.v*.7*gust*dt;p.y+=p.v*.45*dt;if(p.x>s.w+14||p.y>s.h+14){if(Math.random()<.5){p.x=-14;p.y=R(0,s.h)}else{p.x=R(0,s.w);p.y=-14}}})},
    draw(x,s,t){const g=x.createLinearGradient(0,0,s.w,0);g.addColorStop(0,'rgba(220,235,255,'+(.08+.06*Math.sin(t)).toFixed(3)+')');g.addColorStop(1,'rgba(220,235,255,0)');x.globalAlpha=1;x.fillStyle=g;x.fillRect(0,0,s.w,s.h);
      x.strokeStyle='#ffffff';x.lineCap='round';s.p.forEach(p=>{x.globalAlpha=.25+p.z*.6;x.lineWidth=.8+p.z*1.8;x.beginPath();x.moveTo(p.x,p.y);x.lineTo(p.x-p.l*.84,p.y-p.l*.54);x.stroke()})}});
}

/* ---------------- emoji (32x32): the first 12 redrawn, 20 new ---------------- */
const o=(d,fill,sw)=>'<path d="'+d+'" fill="'+fill+'" '+OL+' stroke-width="'+(sw||1.4)+'"/>';
/* v1.18.12: the emoji's colours (eRed, eGreen...) used to sit inside EVERY emoji. Same ids many times over: the browser takes
   the first copy, and when that copy was inside something hidden (lite mode on Chromebooks hides a few things) every
   Winterfest emoji lost its colours and only the outlines / dots were drawn. Now one copy lives in a zero-size (never
   display:none) box at the top of the page, and the emoji just point at it. */
const EP='';
const EPDEFS=defs(lg('eRed',[[0,'#ff5a6c'],[1,'#a50d22']])+lg('eGreen',[[0,'#46c276'],[1,'#13633a']])+rg('eGold',[[0,'#fff6c8'],[.5,'#f5c842'],[1,'#a8730a']],.35,.3,.8)+lg('eBrown',[[0,'#c0844e'],[1,'#6e3c18']])+
  rg('eSnow',[[0,'#ffffff'],[.7,'#eef6ff'],[1,'#b9d3ec']],.35,.3,.8)+lg('eBlue',[[0,'#6fc8ff'],[1,'#1d5fb3']])+lg('eWhite',[[0,'#ffffff'],[1,'#d6e1ec']])+lg('eBlack',[[0,'#3a3d4a'],[1,'#101116']])+
  rg('eGlass',[[0,'#ffffff',.5],[.6,'#bfe3ff',.15],[1,'#7fc4ff',.35]],.4,.35,.7)+lg('ePurple',[[0,'#c99bff'],[1,'#6a3fc4']])+rg('eFire',[[0,'#fff3b0'],[.45,'#ffb020'],[1,'#e04a10']],.5,.7,.7));
const hl=(d,w)=>'<path d="'+d+'" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="'+(w||1.3)+'" stroke-linecap="round"/>';
const EMO2={
  wftree:()=>EP+o('M16 3.5L25 14H20.5L28 22H22.5L29 29H3L9.5 22H4L11.5 14H7Z','url(#eGreen)')+o('M13.5 29H18.5V31.5H13.5Z','url(#eBrown)',1.1)+'<path d="M9 21Q16 24 23 20M7 27.5Q16 30 25 26" fill="none" stroke="#f5c842" stroke-width="1.1" stroke-linecap="round"/><circle cx="12.5" cy="17" r="1.7" fill="#ff4b5f" stroke="'+K+'" stroke-width=".6"/><circle cx="19.5" cy="22.6" r="1.7" fill="#5bc8ff" stroke="'+K+'" stroke-width=".6"/><circle cx="11.5" cy="25.5" r="1.7" fill="#f5c842" stroke="'+K+'" stroke-width=".6"/><circle cx="21" cy="15.5" r="1.4" fill="#c38bff" stroke="'+K+'" stroke-width=".6"/>'+o('M16 .6L17.1 3.2L19.8 3.4L17.7 5.1L18.4 7.8L16 6.4L13.6 7.8L14.3 5.1L12.2 3.4L14.9 3.2Z','url(#eGold)',.9),
  wfsnowman:()=>EP+o('M16 30.5A8.5 8.5 0 1 1 16.01 30.5Z','url(#eSnow)')+o('M16 16A6 6 0 1 1 16.01 16Z','url(#eSnow)')+o('M9.5 7.6H22.5M12 7.6V1.6H20V7.6','url(#eBlack)',1.2)+'<rect x="12" y="5" width="8" height="1.6" fill="#e3263d"/><circle cx="13.8" cy="9.6" r="1" fill="'+K+'"/><circle cx="18.2" cy="9.6" r="1" fill="'+K+'"/>'+o('M16 11.1L21.6 12.2L16 12.9Z','#ff8a1f',.9)+o('M9.6 15.6H22.4L21.4 17.8H17.6V22H15V17.8H10.6Z','url(#eRed)',1)+'<circle cx="16" cy="22.5" r="1" fill="'+K+'"/><circle cx="16" cy="26" r="1" fill="'+K+'"/>'+hl('M11 21.5Q11.5 19.5 13 18.6',1.1),
  wfcocoa:()=>EP+o('M5.5 12H22.5V24Q22.5 29.5 17 29.5H11Q5.5 29.5 5.5 24Z','url(#eRed)')+o('M22.5 15Q28.5 15 27.5 20.5Q26.5 24.5 22.5 23.5','none',1.8)+'<ellipse cx="14" cy="12.6" rx="7.8" ry="1.9" fill="#6b3a1e"/><rect x="8.6" y="9.8" width="3.6" height="3.2" rx="1.1" fill="#fff" stroke="'+K+'" stroke-width=".8"/><rect x="14.4" y="9.3" width="3.6" height="3.2" rx="1.1" fill="#ffd1e3" stroke="'+K+'" stroke-width=".8"/>'+
    '<path class="xsteam" d="M10.5 7Q8.5 5 10.5 3M15 7Q13 5 15 3M19.5 7Q17.5 5 19.5 3" fill="none" stroke="#c8c8cf" stroke-width="1.3" stroke-linecap="round"/><path d="M8.5 19H19.5M8.5 23H19.5" stroke="#fff" stroke-width="1.3" stroke-dasharray="2 2"/>'+hl('M8 15V25',1.2),
  wfstar:()=>EP+o('M16 1.8L20 11.2L30.4 12L22.4 18.8L24.9 29L16 23.5L7.1 29L9.6 18.8L1.6 12L12 11.2Z','url(#eGold)')+hl('M11.4 14.6L16 8',1.6)+'<circle cx="26" cy="5" r="1.2" fill="#fff6c8"/><circle cx="5" cy="25" r="1" fill="#fff6c8"/>',
  wfgift:()=>EP+o('M4 13.5H28V30H4Z','url(#eRed)')+o('M2.8 9H29.2V14.5H2.8Z','url(#eRed)')+o('M14 9H18V30H14Z','url(#eGold)',1.1)+o('M16 9C12 1.5 5.5 3.5 7.5 7.8C8.6 10 13 9 16 9ZM16 9C20 1.5 26.5 3.5 24.5 7.8C23.4 10 19 9 16 9Z','url(#eGold)',1.2)+hl('M6 16V27',1.2),
  wfcookie:()=>EP+o('M16 2.6A13.4 13.4 0 1 1 15.99 2.6Z','url(#eBrown)')+'<path d="M7.5 12Q16 6.5 24.5 12M7.5 20Q16 25.5 24.5 20" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/><circle cx="12" cy="16" r="1.7" fill="#3a1d0c"/><circle cx="20" cy="15" r="1.7" fill="#3a1d0c"/><circle cx="16" cy="18.4" r="1.5" fill="#ff4b5f"/>'+hl('M7 9Q9 5.5 13 4.5',1.2),
  wfbell:()=>EP+o('M16 5C10 5 8 10 8 16V21L5 25H27L24 21V16C24 10 22 5 16 5Z','url(#eGold)')+o('M13 25A3 3 0 0 0 19 25','#a8730a',1.2)+o('M10 5C13 .6 16 4 16 5C16 4 19 .6 22 5C19 7 16 5 16 5C16 5 13 7 10 5Z','url(#eRed)',1.1)+hl('M11 14Q11.6 9 15 8',1.6),
  wfmitten:()=>EP+o('M10 22V11Q10 4 16 4Q22 4 22 10V22Z','url(#eRed)')+o('M10 14Q5 13 5 17Q5 21 10 20','url(#eRed)')+o('M8 22H24V29.5H8Z','url(#eWhite)')+'<path d="M13 9L15 11L17 9L19 11M13 14L15 16L17 14L19 16" fill="none" stroke="#fff" stroke-width="1.2"/>'+hl('M12.5 7.5Q14 5.5 16 5.5',1.1),
  wfcane:()=>'<path d="M20 30V10Q20 4 14 4Q8 4 8 10" fill="none" stroke="'+K+'" stroke-width="7.4" stroke-linecap="round"/><path d="M20 30V10Q20 4 14 4Q8 4 8 10" fill="none" stroke="#fff" stroke-width="4.8" stroke-linecap="round"/><path d="M20 30V10Q20 4 14 4Q8 4 8 10" fill="none" stroke="#e3263d" stroke-width="4.8" stroke-dasharray="3 3"/><path d="M18.6 28V11" stroke="#fff" stroke-opacity=".5" stroke-width="1"/>',
  wfsock:()=>EP+o('M10 3H22V17L25.5 21Q28.5 25 24.5 28.5Q21 31.5 17 28.5L10 22.5Z','url(#eRed)')+o('M9 3H23V9.5H9Z','url(#eWhite)')+'<path d="M12 14H20M12 18H20" stroke="#2fb36a" stroke-width="1.8"/><circle cx="16" cy="6.2" r="1.3" fill="#f5c842"/>',
  wfsled:()=>EP+o('M4 18H24L27 13H7Z','url(#eBrown)')+'<path d="M3 24H25Q30 24 29 19M7 18V24M21 18V24" fill="none" stroke="'+K+'" stroke-width="2.2" stroke-linecap="round"/><path d="M3 24H25Q30 24 29 19" fill="none" stroke="#d6e1ec" stroke-width="1" stroke-linecap="round"/><path d="M10 15.5H23" stroke="#e3263d" stroke-width="1.6"/>'+hl('M8.5 14.6H14',1),
  wfmoon:()=>EP+o('M20 3.5A12.5 12.5 0 1 0 28.5 22A10.5 10.5 0 1 1 20 3.5Z','url(#eGold)')+'<circle cx="11" cy="20" r="1.6" fill="#e8b93a" opacity=".7"/><circle cx="14" cy="25" r="1.1" fill="#e8b93a" opacity=".7"/>'+o('M7 7L7.7 8.6L9.4 9.3L7.7 10L7 11.7L6.3 10L4.6 9.3L6.3 8.6Z','#fff6c8',.6)+o('M25 6L25.5 7.2L26.7 7.7L25.5 8.2L25 9.4L24.5 8.2L23.3 7.7L24.5 7.2Z','#fff6c8',.6),
  /* new */
  wfpenguin:()=>EP+o('M16 3C8.5 3 7 12 7 19C7 26 11 30 16 30C21 30 25 26 25 19C25 12 23.5 3 16 3Z','url(#eBlack)')+'<path d="M16 9C11.5 9 11 15 11 19C11 25 13 28 16 28C19 28 21 25 21 19C21 15 20.5 9 16 9Z" fill="url(#eSnow)"/><circle cx="13" cy="9.5" r="1.7" fill="#fff"/><circle cx="19" cy="9.5" r="1.7" fill="#fff"/><circle cx="13.3" cy="9.8" r=".9" fill="'+K+'"/><circle cx="19.3" cy="9.8" r=".9" fill="'+K+'"/>'+o('M13.5 12L16 15L18.5 12Z','#ff9a1f',.8)+o('M11 30L8 31.5H14ZM21 30L24 31.5H18Z','#ff9a1f',.8)+'<circle cx="10.5" cy="13" r="1.3" fill="#ff7a9a" opacity=".55"/><circle cx="21.5" cy="13" r="1.3" fill="#ff7a9a" opacity=".55"/>',
  wfreindeer:()=>EP+'<path d="M9 9C7 5 5 3 3 2M7 6L4 6.5M23 9C25 5 27 3 29 2M25 6L28 6.5" fill="none" stroke="'+K+'" stroke-width="3" stroke-linecap="round"/><path d="M9 9C7 5 5 3 3 2M7 6L4 6.5M23 9C25 5 27 3 29 2M25 6L28 6.5" fill="none" stroke="#b07a46" stroke-width="1.6" stroke-linecap="round"/>'+o('M16 7C9.5 7 7.5 12 7.5 17C7.5 24 11 30 16 30C21 30 24.5 24 24.5 17C24.5 12 22.5 7 16 7Z','url(#eBrown)')+'<ellipse cx="16" cy="23" rx="5.5" ry="4.8" fill="#e8c49a"/><circle cx="12.5" cy="15" r="1.4" fill="'+K+'"/><circle cx="19.5" cy="15" r="1.4" fill="'+K+'"/><circle cx="12.9" cy="14.6" r=".5" fill="#fff"/><circle cx="19.9" cy="14.6" r=".5" fill="#fff"/><circle cx="16" cy="20.5" r="3.4" fill="#ff3b3b" stroke="'+K+'" stroke-width="1"/><circle cx="15" cy="19.4" r="1" fill="#fff" opacity=".85"/>'+o('M6 12L8.5 14L7.5 9Z','url(#eBrown)',.9)+o('M26 12L23.5 14L24.5 9Z','url(#eBrown)',.9),
  wfsantahat:()=>EP+o('M5 23C7 11 13 4 21 4C26 4 29 8 29 13L26 15C25 11 22.5 9 20 10C16 11 14 17 14 23Z','url(#eRed)')+o('M2.5 23.5H27.5V29.5H2.5Z','url(#eWhite)',1.3)+'<circle cx="27.5" cy="16" r="3.6" fill="url(#eWhite)" stroke="'+K+'" stroke-width="1.2"/>'+hl('M9 18Q11 10 17 7',1.3),
  wfwreath:()=>{let s=EP;for(let a=0;a<360;a+=30){const r=a*Math.PI/180;s+='<circle cx="'+f(16+10*Math.cos(r))+'" cy="'+f(16+10*Math.sin(r))+'" r="4.6" fill="url(#eGreen)" stroke="'+K+'" stroke-width=".9"/>'}
    return s+'<circle cx="16" cy="16" r="5.4" fill="#2b2d31" opacity="0"/>'+[[30,'#ff4b5f'],[120,'#f5c842'],[200,'#5bc8ff'],[300,'#ff4b5f']].map(([a,c])=>{const r=a*Math.PI/180;return '<circle cx="'+f(16+10*Math.cos(r))+'" cy="'+f(16+10*Math.sin(r))+'" r="1.6" fill="'+c+'" stroke="'+K+'" stroke-width=".5"/>'}).join('')+o('M16 26C13.5 23 9 23.5 10 26.5C11 28.5 14 27.5 16 26ZM16 26C18.5 23 23 23.5 22 26.5C21 28.5 18 27.5 16 26Z','url(#eRed)',1)},
  wfornament:()=>EP+o('M12.5 4H19.5V8H12.5Z','url(#eGold)',1.1)+'<path d="M16 4V1.5" stroke="'+K+'" stroke-width="1.3"/>'+o('M16 7.5A11.5 11.5 0 1 1 15.99 7.5Z','url(#eBlue)')+'<path d="M5.5 16Q16 21 26.5 16" fill="none" stroke="#fff" stroke-width="1.6"/><path d="M6.5 23Q16 27 25.5 23" fill="none" stroke="#f5c842" stroke-width="1.4"/><circle cx="11" cy="13" r="2.6" fill="#fff" opacity=".7"/>',
  wfcandle:()=>EP+'<circle cx="16" cy="7" r="6" fill="#ffd76a" opacity=".3" class="xb"/>'+o('M16 2C19 6 19.5 9 16 11.5C12.5 9 13 6 16 2Z','url(#eFire)',1)+o('M10.5 12H21.5V29H10.5Z','url(#eRed)')+o('M8 29H24V31H8Z','url(#eGold)',1)+'<path d="M16 11.5V12.5" stroke="'+K+'" stroke-width="1"/><path d="M12.5 16V24" stroke="#fff" stroke-opacity=".6" stroke-width="1.3" stroke-linecap="round"/><path d="M21.5 15Q19.5 17 21.5 19" fill="none" stroke="#ff8a96" stroke-width="1.6"/>',
  wfflake:()=>'<g stroke="'+K+'" stroke-width="4" stroke-linecap="round"><path d="M16 2V30M3.9 9L28.1 23M3.9 23L28.1 9"/></g><g stroke="#bfe6ff" stroke-width="2.2" stroke-linecap="round"><path d="M16 2V30M3.9 9L28.1 23M3.9 23L28.1 9"/><path d="M12.5 4.5L16 7.5L19.5 4.5M12.5 27.5L16 24.5L19.5 27.5M4.6 13.5L8.6 12.2L7.8 8M27.4 18.5L23.4 19.8L24.2 24M4.6 18.5L8.6 19.8L7.8 24M27.4 13.5L23.4 12.2L24.2 8" stroke="#fff" stroke-width="1.5"/></g><circle cx="16" cy="16" r="2.4" fill="#fff" stroke="'+K+'" stroke-width="1"/>',
  wfpresents:()=>EP+o('M2.5 17H16V30H2.5Z','url(#eGreen)')+o('M8 17H10.5V30H8Z','url(#eGold)',.8)+o('M14 12H30V30H14Z','url(#eBlue)')+o('M20.8 12H23.2V30H20.8Z','#fff',.8)+o('M14 20H30V22.4H14Z','#fff',.8)+o('M22 12C19 6 14.5 7.5 16 10.5C17 12 20 11.8 22 12ZM22 12C25 6 29.5 7.5 28 10.5C27 12 24 11.8 22 12Z','url(#eRed)',1)+o('M9.2 17C7 13 4 14 5 16C5.6 17 7.6 17 9.2 17Z','url(#eGold)',.8),
  wfhouse:()=>EP+o('M4 14L16 4L28 14V30H4Z','url(#eBrown)')+o('M2 15L16 3L30 15','none',2.4)+'<path d="M2 15L16 3L30 15" fill="none" stroke="#fff" stroke-width="2.2" stroke-dasharray="2.6 1.8" stroke-linecap="round"/>'+o('M13 21H19V30H13Z','url(#eRed)',1.1)+o('M7 18H11V22H7ZM21 18H25V22H21Z','#ffe58a',1)+'<circle cx="9" cy="26" r="1.4" fill="#ff4b5f"/><circle cx="23" cy="26" r="1.4" fill="#2fb36a"/><circle cx="16" cy="11" r="1.6" fill="#5bc8ff" stroke="'+K+'" stroke-width=".6"/><path d="M4 30H28" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>',
  wfpolar:()=>EP+'<circle cx="7.5" cy="8" r="4.2" fill="url(#eSnow)" stroke="'+K+'" stroke-width="1.3"/><circle cx="24.5" cy="8" r="4.2" fill="url(#eSnow)" stroke="'+K+'" stroke-width="1.3"/><circle cx="7.5" cy="8" r="1.9" fill="#ffd1e3"/><circle cx="24.5" cy="8" r="1.9" fill="#ffd1e3"/>'+o('M16 5C8 5 4.5 11 4.5 17.5C4.5 25 9.5 30 16 30C22.5 30 27.5 25 27.5 17.5C27.5 11 24 5 16 5Z','url(#eSnow)')+'<ellipse cx="16" cy="22" rx="6.4" ry="5" fill="#fff" stroke="#c9d9ea" stroke-width=".8"/><circle cx="11.5" cy="15.5" r="1.5" fill="'+K+'"/><circle cx="20.5" cy="15.5" r="1.5" fill="'+K+'"/>'+o('M13.5 19.5Q16 18 18.5 19.5Q16 22.5 13.5 19.5Z',K,.6)+'<path d="M16 21.5V23.5M13.5 24Q16 26 18.5 24" fill="none" stroke="'+K+'" stroke-width="1" stroke-linecap="round"/>',
  wfskate:()=>EP+o('M7 3H18V15L26 18Q28.5 19 28.5 21.5V23H7Z','url(#eWhite)')+'<path d="M10 7H15M10 10.5H15" stroke="'+K+'" stroke-width="1.2" stroke-linecap="round"/>'+o('M7 21H28.5V23.5H7Z','url(#eRed)',1)+'<path d="M5 27.5H27Q30.5 27.5 30 24" fill="none" stroke="'+K+'" stroke-width="2.6" stroke-linecap="round"/><path d="M5 27.5H27Q30.5 27.5 30 24" fill="none" stroke="#d6e1ec" stroke-width="1.2" stroke-linecap="round"/><path d="M10 23.5V27.5M24 23.5V27.5" stroke="'+K+'" stroke-width="1.6"/>',
  wfmistletoe:()=>EP+'<path d="M16 1V9" stroke="#c9a46a" stroke-width="1.4"/>'+o('M16 12C11 6 3 8 4.5 14C6 18.5 12 16 16 12Z','url(#eGreen)')+o('M16 12C21 6 29 8 27.5 14C26 18.5 20 16 16 12Z','url(#eGreen)')+o('M16 13C13 18 13 24 16 28C19 24 19 18 16 13Z','url(#eGreen)',1.2)+'<circle cx="13" cy="15.5" r="2.4" fill="#f4fbff" stroke="'+K+'" stroke-width=".8"/><circle cx="18.6" cy="15.5" r="2.4" fill="#f4fbff" stroke="'+K+'" stroke-width=".8"/><circle cx="15.8" cy="18.6" r="2.2" fill="#f4fbff" stroke="'+K+'" stroke-width=".8"/>'+o('M16 9C14 6.5 11 7.5 12 9.5C12.6 10.6 14.6 10.2 16 9ZM16 9C18 6.5 21 7.5 20 9.5C19.4 10.6 17.4 10.2 16 9Z','url(#eRed)',.9),
  wfpinecone:()=>EP+o('M16 3C10 7 8 14 8.5 20C9 26 12 30 16 30C20 30 23 26 23.5 20C24 14 22 7 16 3Z','url(#eBrown)')+'<path d="M10 12Q16 15 22 12M8.8 17.5Q16 21 23.2 17.5M9.2 23Q16 26.5 22.8 23M13 8Q16 10 19 8" fill="none" stroke="#3a1d0c" stroke-width="1.2"/><path d="M12.5 13.5L14 16M17.5 13.5L19 16M11.5 19.5L13 22M16 19.5L17.5 22M20 19.5L21 21.5" stroke="#e8b47e" stroke-width="1" stroke-linecap="round"/>'+o('M16 3C14 1.5 13 2 12.5 3.5','none',1.1),
  wflights:()=>EP+'<path d="M1 7Q9 16 16 9T31 9" fill="none" stroke="'+K+'" stroke-width="1.6"/>'+[[5,11,'#ff4b5f',15],[11,13.5,'#ffd84d',-5],[17,9.5,'#4dff9a',10],[23,9.5,'#5bc8ff',-10],[28.5,10.5,'#c38bff',8]].map(([x,y,c,r])=>'<g transform="translate('+x+' '+y+') rotate('+r+')"><rect x="-1.6" y="-1" width="3.2" height="2.4" fill="#5b6270" stroke="'+K+'" stroke-width=".6"/><ellipse cx="0" cy="5" rx="2.9" ry="4" fill="'+c+'" stroke="'+K+'" stroke-width=".9"/><ellipse cx="-.9" cy="3.6" rx=".8" ry="1.4" fill="#fff" opacity=".8"/></g>').join(''),
  wfglobe:()=>EP+o('M16 2.5A12 12 0 1 1 15.99 2.5Z','url(#eGlass)')+'<path d="M5 18Q10 15 16 16.5Q22 15 27 18A12 12 0 0 1 5 18Z" fill="url(#eSnow)"/>'+o('M16 9L19.5 15H17.5L20.5 19.5H11.5L14.5 15H12.5Z','url(#eGreen)',.9)+'<circle cx="9" cy="10" r=".9" fill="#fff"/><circle cx="22" cy="8" r=".9" fill="#fff"/><circle cx="24" cy="13" r=".7" fill="#fff"/>'+o('M7 25H25L27 30.5H5Z','url(#eBrown)',1.2)+'<path d="M6.5 27.4H25.5" stroke="#f5c842" stroke-width="1.2"/>'+hl('M8 8Q11 4.5 15 4',1.6),
  wffirework:()=>{let s='';const C=['#ff4b5f','#ffd84d','#5bc8ff','#4dff9a','#c38bff','#ff9a3d'];for(let i=0;i<12;i++){const a=i*Math.PI/6,x1=16+Math.cos(a)*5,y1=16+Math.sin(a)*5,x2=16+Math.cos(a)*13,y2=16+Math.sin(a)*13;s+='<path d="M'+f(x1)+' '+f(y1)+'L'+f(x2)+' '+f(y2)+'" stroke="'+C[i%6]+'" stroke-width="2.2" stroke-linecap="round"/><circle cx="'+f(x2)+'" cy="'+f(y2)+'" r="1.5" fill="'+C[(i+2)%6]+'"/>'}return s+'<circle cx="16" cy="16" r="3" fill="#fff6c8" stroke="'+K+'" stroke-width=".8"/>'},
  wfscarf:()=>EP+o('M4 8Q16 15 28 8L28 14Q16 21 4 14Z','url(#eRed)')+o('M18 15L22 30L28 28.5L24 13.5Z','url(#eRed)',1.3)+'<path d="M7 11Q16 16 25 11M20.5 20L26 18.5M21.6 24.5L27 23" stroke="#fff" stroke-width="1.6" stroke-linecap="round" fill="none"/><path d="M22.6 30.6V32M24.6 30.1V31.5M26.6 29.6V31" stroke="#ffb3bd" stroke-width="1.2" stroke-linecap="round"/>',
  wfmilk:()=>EP+o('M4 12H13L14 30H5Z','url(#eWhite)')+'<path d="M4.5 18H13.4" stroke="#bcd3ea" stroke-width="1"/>'+o('M21.5 15A8.5 8.5 0 1 1 21.49 15Z','url(#eBrown)')+'<circle cx="18.5" cy="21" r="1.3" fill="#3a1d0c"/><circle cx="23.5" cy="20" r="1.3" fill="#3a1d0c"/><circle cx="21" cy="26" r="1.3" fill="#3a1d0c"/><circle cx="25" cy="25" r="1.1" fill="#3a1d0c"/>'+hl('M6.5 14V26',1.3),
  wfsnowball:()=>EP+o('M16 4A12 12 0 1 1 15.99 4Z','url(#eSnow)')+'<path d="M8 12Q11 9 15 9M20 24Q23 22 24 19" fill="none" stroke="#a9c7e6" stroke-width="1.2" stroke-linecap="round"/><circle cx="12" cy="20" r="1.2" fill="#c9dcef"/><circle cx="20" cy="13" r="1" fill="#c9dcef"/>'+hl('M9 10Q11 7 14 6.5',1.8)+'<path d="M27 6L30 3M28.5 9.5L31 9M24 3.5L25 1" stroke="#bfe6ff" stroke-width="1.4" stroke-linecap="round"/>',
  wfpopper:()=>EP+o('M3 29L9 13L19 23Z','url(#ePurple)')+'<path d="M5.4 22.6L12 25.8M7.4 17.4L15.6 21.4" stroke="#ffd84d" stroke-width="1.4"/>'+'<path d="M14 12L17 5M18 15L25 10M20 19L28 19" stroke="#ff4b5f" stroke-width="1.8" stroke-linecap="round"/><circle cx="22" cy="5" r="1.6" fill="#5bc8ff"/><circle cx="28" cy="13" r="1.4" fill="#ffd84d"/><circle cx="12" cy="6" r="1.2" fill="#4dff9a"/><path d="M25 25L27 27M24 2L25 3.5" stroke="#c38bff" stroke-width="1.6" stroke-linecap="round"/>',
};
/* the art module's emoji() and preview() use these */
const ART=ICH.XmasArt;Object.assign(ART.EMO,EMO2);
const emoCache={};
function epDefs(){try{if(document.getElementById('wfEmoDefs'))return;const host=document.body||document.documentElement;if(!host)return;
  const d=document.createElement('div');d.id='wfEmoDefs';d.setAttribute('aria-hidden','true');d.style.cssText='position:absolute;left:0;top:0;width:0;height:0;overflow:hidden;pointer-events:none';
  d.innerHTML='<svg width="0" height="0" focusable="false">'+EPDEFS+'</svg>';host.insertBefore(d,host.firstChild)}catch(_){}}
epDefs();if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',epDefs);
const emoji=(k,size)=>{if(!ART.EMO[k])return '';epDefs();const s=size||22;return '<svg class="wfemo" viewBox="0 0 32 32" width="'+s+'" height="'+s+'" role="img" aria-label=":'+k+':">'+(emoCache[k]||(emoCache[k]=ART.EMO[k]()))+'</svg>'};
ART.emoji=emoji;
/* reactions and anything else that draws an emoji code: :wfxxx: becomes the picture */
if(ICH.emojiHtml){const _eh=ICH.emojiHtml;ICH.emojiHtml=function(v){const m=/^:(wf[a-z]{2,14}):$/.exec(String(v||''));if(m&&ART.EMO[m[1]])return emoji(m[1],20);return _eh.apply(this,arguments)}}

/* ---------------- nameplates, name styles, frames, bubbles (CSS, built here so the SVG stays readable) ---------------- */
const url=svg=>'url("data:image/svg+xml,'+encodeURIComponent(svg)+'")';
const NP={
  wfaurora:{a:'#03121c',b:'#0d2a3d',size:'160px 56px',y:'50%',anim:'xmAurNp 6s ease-in-out infinite alternate',svg:'<svg xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none" width="160" height="56" viewBox="0 0 160 56"><defs><linearGradient id="a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4dffb5" stop-opacity=".0"/><stop offset=".45" stop-color="#4dffb5" stop-opacity=".55"/><stop offset="1" stop-color="#8a7dff" stop-opacity="0"/></linearGradient></defs><path d="M0 20Q20 8 40 20T80 20T120 20T160 20V44Q140 36 120 44T80 44T40 44T0 44Z" fill="url(#a)"/><path d="M0 20Q20 8 40 20T80 20T120 20T160 20" fill="none" stroke="#aaffd9" stroke-opacity=".55" stroke-width="1.2"/><g fill="#fff" fill-opacity=".8"><circle cx="12" cy="6" r=".9"/><circle cx="66" cy="5" r=".7"/><circle cx="118" cy="8" r=".9"/><circle cx="150" cy="50" r=".7"/></g></svg>'},
  wfginger:{a:'#2e1407',b:'#7a421b',size:'120px 56px',y:'100%',svg:'<svg xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none" width="120" height="56" viewBox="0 0 120 56"><path d="M0 46Q7.5 43 15 46T30 46T45 46T60 46T75 46T90 46T105 46T120 46" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="1.6"/><g transform="translate(86 27) scale(.78)"><circle cx="0" cy="-12" r="7" fill="#c2702e" stroke="#2a1505" stroke-width="1.2"/><path d="M-7-5Q0-8 7-5V5L9 15Q8 18 5 16L0 9-5 16Q-8 18-9 15L-7 5Z" fill="#c2702e" stroke="#2a1505" stroke-width="1.2"/><path d="M-7-3L-14 0M7-3L14 0" stroke="#c2702e" stroke-width="5" stroke-linecap="round"/><path d="M-3-13H-2.9M3-13H3.1M-2.5-9.5Q0-7.5 2.5-9.5M-5 0Q0 2 5 0" stroke="#fff" stroke-width="1.3" stroke-linecap="round" fill="none"/><circle cx="0" cy="3" r="1.4" fill="#ff4b5f"/></g><g fill="#ffd1dc" fill-opacity=".7"><circle cx="30" cy="12" r="1.3"/><circle cx="52" cy="30" r="1"/><circle cx="112" cy="10" r="1.1"/></g></svg>'},
  wffire:{a:'#1a0904',b:'#5a1b08',size:'90px 56px',y:'100%',anim:'xmFireNp 1.4s ease-in-out infinite alternate',svg:'<svg xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none" width="90" height="56" viewBox="0 0 90 56"><defs><radialGradient id="f" cx=".5" cy=".9" r=".7"><stop offset="0" stop-color="#fff3b0"/><stop offset=".4" stop-color="#ffb020"/><stop offset="1" stop-color="#e04a10" stop-opacity="0"/></radialGradient></defs><path d="M20 56C10 46 14 36 20 28C22 38 28 36 26 26C34 34 38 46 30 56Z" fill="url(#f)"/><path d="M62 56C54 48 56 40 62 34C64 42 70 40 68 32C76 40 78 50 72 56Z" fill="url(#f)"/><rect x="0" y="50" width="90" height="6" fill="#3a1d0c"/><path d="M0 50H90" stroke="#7a4a22" stroke-width="1.5"/></svg>'},
  wfsnowdrift:{a:'#0b1f3a',b:'#2f5f92',size:'130px 56px',y:'100%',svg:'<svg xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none" width="130" height="56" viewBox="0 0 130 56"><path d="M0 46Q32.5 38 65 46T130 46V56H0Z" fill="#eaf4ff" fill-opacity=".95"/><path d="M0 51Q32.5 46 65 51T130 51V56H0Z" fill="#c4dcf5"/><g fill="#fff"><circle cx="18" cy="12" r="1.8"/><circle cx="52" cy="6" r="1.3"/><circle cx="90" cy="18" r="1.9"/><circle cx="118" cy="8" r="1.2"/><circle cx="70" cy="28" r="1.1"/><circle cx="34" cy="32" r="1"/></g></svg>'},
  wfgarland:{a:'#0c2416',b:'#1d4a2e',size:'80px 56px',y:'0',svg:'<svg xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none" width="80" height="56" viewBox="0 0 80 56"><path d="M0 2Q20 16 40 2T80 2" fill="none" stroke="#2f9a55" stroke-width="5" stroke-linecap="round"/><path d="M0 2Q20 16 40 2T80 2" fill="none" stroke="#6fd99a" stroke-opacity=".7" stroke-width="1.2" stroke-dasharray="2 3"/><circle cx="20" cy="12" r="3" fill="#ff4b5f" stroke="#0b0b0b" stroke-width=".8"/><circle cx="60" cy="12" r="3" fill="#f5c842" stroke="#0b0b0b" stroke-width=".8"/><circle cx="19" cy="11" r=".9" fill="#fff"/><circle cx="59" cy="11" r=".9" fill="#fff"/></svg>'},
};
let css='';
Object.entries(NP).forEach(([k,n])=>{const w=parseInt(n.size,10);css+='.npbg-'+k+'{--np-a:'+n.a+';--np-b:'+n.b+';--np-size:'+n.size+';'+(n.y?'--np-y:'+n.y+';':'')+'--np-w:'+w+'px;--np-dur:'+(w/10)+'s;--np-pat:'+url(n.svg)+'}'+
  '.npbg-'+k+'::before{-webkit-mask:linear-gradient(90deg,rgba(0,0,0,.35) 0,#000 45%);mask:linear-gradient(90deg,rgba(0,0,0,.35) 0,#000 45%);opacity:1'+(n.anim?';animation:np-drift var(--np-dur) linear infinite,'+n.anim:'')+'}'+
  (n.ink?'.np-'+k+' .nps-n,.np-'+k+' .nm{color:'+n.ink+'!important}':'')});
css+='@keyframes xmAurNp{from{filter:hue-rotate(0)}to{filter:hue-rotate(40deg) brightness(1.15)}}@keyframes xmFireNp{from{filter:brightness(.9)}to{filter:brightness(1.25)}}';
/* name styles */
css+='.ns-wfgold{font-weight:800;background:linear-gradient(90deg,#b07d12 0%,#ffe58a 20%,#fff8d8 30%,#e6b422 45%,#b07d12 60%,#ffe58a 80%,#b07d12 100%);background-size:300% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-fill-color:transparent;animation:xmTwk 5s linear infinite;filter:drop-shadow(0 0 3px rgba(240,178,50,.45))}'+
  '.ns-wfcandy{font-weight:800;background:repeating-linear-gradient(135deg,#ff3550 0 6px,#ffffff 6px 12px);-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-fill-color:transparent;-webkit-text-stroke:.35px rgba(120,0,20,.55)}'+
  '.ns-wfaurora{font-weight:800;background:linear-gradient(90deg,#4dffb5,#35d0ff,#8a7dff,#4dffb5);background-size:300% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-fill-color:transparent;animation:xmTwk 7s linear infinite;filter:drop-shadow(0 0 4px rgba(77,255,181,.4))}';
/* frames */
css+='.frame-wfholly{box-shadow:0 0 0 3px #1f8a48,0 0 0 5px #0e0e11,0 0 0 2px #0e0e11 inset!important;background-image:radial-gradient(circle at 15% 15%,#e3263d 0 3px,transparent 3.5px),radial-gradient(circle at 85% 85%,#e3263d 0 3px,transparent 3.5px)!important}'+
  '.frame-wfgold{box-shadow:0 0 0 2px #0e0e11,0 0 0 5px #e6b422,0 0 0 6px #8d5f06,0 0 14px 2px rgba(240,178,50,.55)!important}'+
  '.frame-wfice{box-shadow:0 0 0 2px #0e0e11,0 0 0 5px #bfe6ff,0 0 0 6px #4a9be0,0 0 14px 2px rgba(127,199,255,.6)!important}';
/* chat bubbles */
/* v1.20.1 Gold bonus-tier name styles */
css+='.ns-wfice{font-weight:800;background:linear-gradient(90deg,#9fdcff 0%,#ffffff 22%,#6fc3ff 40%,#e6f7ff 60%,#9fdcff 80%,#ffffff 100%);background-size:300% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-fill-color:transparent;animation:xmTwk 6s linear infinite;filter:drop-shadow(0 0 4px rgba(127,199,255,.45))}'+
  '.ns-wfrose{font-weight:800;background:linear-gradient(90deg,#ff8fb3 0%,#fff0f5 25%,#ff6f9f 45%,#ffd6e4 65%,#ff8fb3 85%,#fff0f5 100%);background-size:300% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-fill-color:transparent;animation:xmTwk 7s linear infinite;filter:drop-shadow(0 0 4px rgba(255,111,159,.4))}';
css+=/* v1.18.7: the bubbles' look lives in css/xmas.css now */'.anim-still .ns-wfgold,.anim-still .ns-wfaurora,.reduce-motion .ns-wfgold,.reduce-motion .ns-wfaurora,.anim-still .ns-wfice,.anim-still .ns-wfrose,.reduce-motion .ns-wfice,.reduce-motion .ns-wfrose{animation:none!important}';
const st=document.createElement('style');st.id='xmas-art2';st.textContent=css;(document.head||document.documentElement).appendChild(st);

/* ---------------- catalog (new items) and previews ---------------- */
const C=ICH.Catalog,LIST={deco:C.DECOS,fx:C.EFFECTS,np:C.NAMEPLATES,ns:C.NAMESTYLES,fr:C.FRAMES};
Object.entries(X.ITEMS).forEach(([itemId,it])=>{const row={id:it.key,name:it.name,desc:it.desc,event:X.EVENT.id};
  if(LIST[it.type]&&!LIST[it.type].some(x=>x.id===it.key))LIST[it.type].push(row);
  else if(it.type==='th'&&!C.THEMES.some(x=>x.id===it.key))C.THEMES.push(Object.assign(row,{grad:it.grad,angle:180}))});
const BADGE_COL={wf26:'#4fd18b',wf26gold:'#f0b232',wf26silver:'#c8d0db',wf26bronze:'#cd7f32',wf26top10:'#6fc3ff',wf26week:'#b98cff',wf26mvp:'#f4f8ff'};
/* v1.14.1: previews that look like the real thing in a small card: a member-list row for nameplates, a profile card for
   themes and effects, a chat line for bubbles, your own name for name styles */
const BB={wfpurple:['linear-gradient(90deg,rgba(168,85,247,.36),rgba(168,85,247,.08) 70%)','#a855f7'],wfxmas:['linear-gradient(90deg,rgba(200,16,46,.34),rgba(31,138,72,.22) 70%)','#e3263d'],wfsnow:['linear-gradient(90deg,rgba(127,199,255,.32),rgba(127,199,255,.08) 70%)','#7fc7ff'],wfgold:['linear-gradient(90deg,rgba(240,178,50,.34),rgba(240,178,50,.08) 70%)','#f0b232'],wfrose:['linear-gradient(90deg,rgba(255,111,159,.34),rgba(255,111,159,.08) 70%)','#ff6f9f'],wfaurora:['linear-gradient(90deg,rgba(77,255,181,.28),rgba(138,125,255,.22) 70%)','#4dffb5']};
function preview(itemId,u,size){const it=X.ITEMS[itemId];if(!it)return '';size=size||56;const ui=ICH.ui,base=u||{id:'0',username:'you',deco:'none'},nm=ICH.esc(base.display||base.username||'you');
  const av=s=>ui.avatar(Object.assign({},base,{deco:'none',effect:'none'}),s);
  if(it.type==='em')return '<span class="xm-pv xm-pv-em">'+emoji(it.key,Math.round(size*.82))+'</span>';
  if(it.type==='bd')return '<span class="xm-pv xm-pv-bd">'+ART.flake(BADGE_COL[it.key]||'#4fd18b').replace(/width="14" height="14"/,'width="'+Math.round(size*.66)+'" height="'+Math.round(size*.66)+'"')+'</span>';
  if(it.type==='deco')return '<span class="xm-pv xm-pv-deco">'+ui.avatar(Object.assign({},base,{deco:it.key}),Math.round(size*.86))+'</span>';
  if(it.type==='fr')return '<span class="xm-pv"><span class="xm-frame frame-'+it.key+'">'+av(Math.round(size*.72))+'</span></span>';
  if(it.type==='np')return '<span class="xm-mini xm-mini-np np np-'+it.key+'">'+ui.nameplateBg(it.key)+'<span class="xm-mini-in">'+av(18)+'<b>'+nm+'</b></span></span>';
  if(it.type==='fx')return '<span class="xm-mini xm-mini-card"><span class="fx fx-'+it.key+'"></span><span class="xm-mini-av">'+av(24)+'</span><i></i><i class="s"></i></span>';
  if(it.type==='th')return '<span class="xm-mini xm-mini-card xm-mini-th" style="background:linear-gradient(180deg,'+it.grad.join(',')+')"><span class="xm-mini-av">'+av(24)+'</span><i></i><i class="s"></i></span>';
  if(it.type==='ns')return '<span class="xm-mini xm-mini-ns"><span class="nm ns-'+it.key+'">'+nm+'</span></span>';
  if(it.type==='bb'){const b=BB[it.key]||BB.wfxmas;return '<span class="xm-mini xm-mini-bb" style="background:'+b[0]+';box-shadow:inset 3px 0 0 '+b[1]+'">'+av(18)+'<span><b>'+nm+'</b><i></i><i class="s"></i></span></span>'}
  return ''}
ART.preview=preview;ART.DECO=Object.assign(ART.DECO||{},DECO);
})();

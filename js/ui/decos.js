/* js/ui/decos.js - avatar decorations (v1.4). Original inline-SVG artwork drawn at 1.2x the avatar, the same
 * ratio Discord uses (viewBox 120, the avatar circle is r=50 at the centre). Inline (not background images) so
 * parts can move: animations run in profiles, pickers and shop previews, and on hover in lists - like Discord.
 * Style: ink outlines + flat greys ("noir") with a few colour pieces. Add one = add a function to D. */
(function(){
'use strict';
const ICH=window.ICH;
const W='#f4f4f6',K='#0e0e11',G='#8e8e97',G2='#4b4b54',G3='#c8c8cf';
const R=Math.PI/180,pt=(r,a)=>[60+r*Math.cos(a*R),60+r*Math.sin(a*R)],f=n=>(+n).toFixed(1);
const star=(x,y,r,fill,cls)=>'<path class="'+(cls||'tw')+'" d="M'+f(x)+' '+f(y-r)+'Q'+f(x+r*.18)+' '+f(y-r*.18)+' '+f(x+r)+' '+f(y)+'Q'+f(x+r*.18)+' '+f(y+r*.18)+' '+f(x)+' '+f(y+r)+'Q'+f(x-r*.18)+' '+f(y+r*.18)+' '+f(x-r)+' '+f(y)+'Q'+f(x-r*.18)+' '+f(y-r*.18)+' '+f(x)+' '+f(y-r)+'Z" fill="'+(fill||W)+'" stroke="'+K+'" stroke-width=".8"/>';
const heart=(x,y,s,cls)=>'<g transform="translate('+f(x)+' '+f(y)+') scale('+s+')"><g class="'+(cls||'beat')+'"><path d="M0 3C0-1.5-6-2.5-6 2.2C-6 5.6 0 8.8 0 11C0 8.8 6 5.6 6 2.2C6-2.5 0-1.5 0 3Z" fill="'+K+'" stroke="'+W+'" stroke-width="1.1" stroke-linejoin="round"/><ellipse cx="-3" cy="1.6" rx="1.4" ry="2" fill="'+W+'" opacity=".85" transform="rotate(-30 -3 1.6)"/></g></g>';
const flower=(x,y,s,fill,core)=>{let p='';for(let k=0;k<5;k++){const a=k*72-90,px=Math.cos(a*R)*4.6,py=Math.sin(a*R)*4.6;p+='<ellipse cx="'+f(px)+'" cy="'+f(py)+'" rx="3.6" ry="2.6" transform="rotate('+(a+90)+' '+f(px)+' '+f(py)+')" fill="'+(fill||W)+'" stroke="'+K+'" stroke-width="1"/>'}
  return '<g transform="translate('+f(x)+' '+f(y)+') scale('+s+')">'+p+'<circle r="2.2" fill="'+(core||K)+'" stroke="'+K+'" stroke-width=".8"/></g>'};
const fly=(x,y,s,rot,d)=>{const wing='<path d="M0 0C5-13 21-17 20-4C19 4 8 3 0 0Z" fill="'+W+'" stroke="'+K+'" stroke-width="1.6" stroke-linejoin="round"/><path d="M0 0C9 4 13 13 6 15C2 16 0 8 0 0Z" fill="'+G3+'" stroke="'+K+'" stroke-width="1.6" stroke-linejoin="round"/><path d="M2-1C7-6 12-9 16-8M2 1C5 4 7 8 6 11" fill="none" stroke="'+K+'" stroke-width=".7"/><circle cx="13" cy="-7" r="1.6" fill="'+K+'"/>';
  return '<g transform="translate('+f(x)+' '+f(y)+') rotate('+rot+') scale('+s+')"><g class="wing" style="animation-delay:'+(d||0)+'s">'+wing+'</g><g transform="scale(-1 1)"><g class="wing" style="animation-delay:'+(d||0)+'s">'+wing+'</g></g><ellipse rx="1.7" ry="6.5" fill="'+K+'"/><path d="M-1-5Q-4-11-6-12M1-5Q4-11 6-12" fill="none" stroke="'+K+'" stroke-width=".9"/></g>'};
const skull=(x,y,s,rot)=>'<g transform="translate('+f(x)+' '+f(y)+') rotate('+f(rot)+') scale('+s+')"><path d="M-7 1C-7-7 7-7 7 1C7 4 5 5 4 6V9H-4V6C-5 5-7 4-7 1Z" fill="'+W+'" stroke="'+K+'" stroke-width="1.4" stroke-linejoin="round"/><circle cx="-2.8" cy="0.6" r="2" fill="'+K+'"/><circle cx="2.8" cy="0.6" r="2" fill="'+K+'"/><path d="M0 3.2l-.9 1.6h1.8z" fill="'+K+'"/><path d="M-2 7v2M0 7v2M2 7v2" stroke="'+K+'" stroke-width=".7"/></g>';
const D={
  /* Midnight Cat: inked cat ears + whiskers; ears twitch */
  ears(){const ear='<g class="ear"><path d="M12 44L17 2Q19-4 25 0L52 22Z" fill="'+K+'" stroke="'+W+'" stroke-width="2.4" stroke-linejoin="round"/><path d="M20 34L23 11L42 23Z" fill="'+G2+'"/><path d="M24 15L26 11" stroke="'+W+'" stroke-width="1.2" stroke-linecap="round"/></g>';
    let w='';[[64,61,0,60],[70,70,0,71],[76,80,2,84]].forEach(([y,cy,x2,y2])=>{const d='M17 '+y+'Q9 '+cy+' '+x2+' '+y2;w+='<path d="'+d+'" fill="none" stroke="'+K+'" stroke-width="4.2" stroke-linecap="round"/><path d="'+d+'" fill="none" stroke="'+W+'" stroke-width="1.8" stroke-linecap="round"/>'});
    return ear+'<g transform="translate(120 0) scale(-1 1)">'+ear.replace('class="ear"','class="ear r"')+w+'</g>'+w},
  /* Moth Waltz: inked butterflies circling the top-left, flapping */
  butterfly(){return fly(24,20,1.75,-24,0)+fly(6,58,1,-8,.35)+fly(104,100,.95,30,.7)+fly(42,110,.7,10,.2)+fly(104,24,.6,20,.5)+'<g fill="'+W+'" stroke="'+K+'" stroke-width=".8"><circle cx="50" cy="8" r="1.6"/><circle cx="112" cy="80" r="1.3"/><circle cx="16" cy="88" r="1.2"/></g>'},
  /* Thorn Crown: spiked dark band with crystal shards on top */
  crown(){let t='';for(let a=-172;a<=-8;a+=12){const big=Math.round((a+172)/12)%2===0,[x,y]=pt(52,a),h=big?15:8;t+='<path d="M-4.5 0L0 -'+h+'L4.5 0Z" transform="translate('+f(x)+' '+f(y)+') rotate('+(a+90)+')" fill="'+K+'" stroke="'+W+'" stroke-width="1" stroke-linejoin="round"/>'}
    const shard=(x,y,w,h)=>'<path d="M'+x+' '+(y-h)+'L'+(x+w)+' '+(y-h*.35)+'L'+x+' '+y+'L'+(x-w)+' '+(y-h*.35)+'Z" fill="'+W+'" stroke="'+K+'" stroke-width="1.4" stroke-linejoin="round"/><path d="M'+x+' '+(y-h)+'L'+x+' '+y+'M'+(x-w)+' '+(y-h*.35)+'L'+(x+w)+' '+(y-h*.35)+'" stroke="'+G+'" stroke-width=".8"/>';
    return '<path d="M8 60A52 52 0 0 1 112 60" fill="none" stroke="'+K+'" stroke-width="8" stroke-linecap="round"/><path d="M8 60A52 52 0 0 1 112 60" fill="none" stroke="'+W+'" stroke-width="1.2" stroke-dasharray="3 5" stroke-linecap="round"/>'+t+
      shard(38,14,7,18)+shard(82,14,7,18)+shard(60,10,10,24)+'<circle cx="60" cy="6" r="3" fill="#d33" stroke="'+K+'" stroke-width=".8"/>'+star(20,22,6)+star(102,26,4.5)+star(112,48,3.5)},
  /* Bone Garden: little skulls along the bottom, smoke curling up the sides */
  skulls(){let s='';[[34,1.3],[54,1.6],[72,1.8],[90,1.95],[108,1.8],[126,1.6],[146,1.3]].forEach(([a,k])=>{const [x,y]=pt(53,a);s+=skull(x,y,k,a-90)});
    const smoke='<path class="smoke" d="M10 78C2 66 12 58 6 46C2 38 10 30 8 22" fill="none" stroke="'+G+'" stroke-width="4.5" stroke-linecap="round" opacity=".85"/><path class="smoke s2" d="M16 84C10 72 18 66 14 56" fill="none" stroke="'+G3+'" stroke-width="2" stroke-linecap="round" opacity=".7"/>';
    return '<circle cx="60" cy="60" r="52.5" fill="none" stroke="'+K+'" stroke-width="2.4"/>'+smoke+'<g transform="translate(120 0) scale(-1 1)">'+smoke+'</g>'+s},
  /* Snow Fox Hood: a fur hood with ears and a tail wrapping the avatar */
  foxhood(){const ear='<g class="ear"><path d="M14 38L8-6L44 18" fill="'+W+'" stroke="'+K+'" stroke-width="2.2" stroke-linejoin="round"/><path d="M16 28L13 4L33 18Z" fill="'+G3+'"/><path d="M13 4L16 12" stroke="'+K+'" stroke-width="1"/></g>';
    let tufts='';for(let a=30;a<=150;a+=15){const [x,y]=pt(50,a);tufts+='<path d="M0 0l-3 5l3 -1l3 1z" transform="translate('+f(x)+' '+f(y)+') rotate('+(a-90)+')" fill="'+W+'" stroke="'+K+'" stroke-width="1" stroke-linejoin="round"/>'}
    return ear+'<g transform="translate(120 0) scale(-1 1)">'+ear+'</g>'+
      '<path fill-rule="evenodd" d="M12 90C3 72 4 46 15 31C26 18 44 13 60 13C76 13 94 18 105 31C116 46 117 72 108 90C98 108 82 116 60 116C38 116 22 108 12 90ZM108 62A48 48 0 1 0 12 62A48 48 0 1 0 108 62Z" fill="'+W+'" stroke="'+K+'" stroke-width="2"/>'+
      '<path d="M22 24C30 20 40 18 48 18M98 24C90 20 80 18 72 18M10 70C9 64 9 58 10 52M110 70C111 64 111 58 110 52" fill="none" stroke="'+G+'" stroke-width="1.2" stroke-linecap="round"/>'+tufts+
      '<g class="tail"><path d="M92 112C112 112 122 96 116 80C122 96 108 104 96 102Z" fill="'+W+'" stroke="'+K+'" stroke-width="2" stroke-linejoin="round"/><path d="M112 88C116 84 117 80 116 80C122 92 118 100 112 104Z" fill="'+G2+'"/></g>'},
  /* Love Garden: glossy ink hearts + outlined flowers */
  hearts(){return heart(16,88,2.7)+heart(38,104,1.8,'beat d2')+heart(6,66,1.4,'beat d3')+flower(100,14,1.7)+flower(114,38,1.2)+flower(80,4,.9)+star(26,24,5.5)+star(112,66,4)+star(74,114,3.5)},
  /* Seraph: floating gold halo with small feathered wings */
  halo(){const wing='<g class="wingw"><path d="M16 64C4 64-6 54-6 42C0 48 6 50 12 50C2 44-2 34 0 24C6 34 12 38 18 40C12 32 12 22 16 14C20 26 24 34 26 46C26 56 22 62 16 64Z" fill="'+W+'" stroke="'+K+'" stroke-width="1.8" stroke-linejoin="round"/><path d="M14 58C8 56 4 52 2 46M16 52C10 48 6 42 5 34M20 46C18 40 17 32 17 24" fill="none" stroke="'+G+'" stroke-width="1"/></g>';
    return wing+'<g transform="translate(120 0) scale(-1 1)">'+wing+'</g><g class="bob"><ellipse cx="60" cy="8" rx="30" ry="7.5" fill="none" stroke="#ffe9a6" stroke-opacity=".45" stroke-width="7"/><ellipse cx="60" cy="8" rx="30" ry="7.5" fill="none" stroke="#e9b730" stroke-width="3.4"/><ellipse cx="60" cy="7.2" rx="30" ry="7.5" fill="none" stroke="#fff3c6" stroke-width="1"/></g>'+star(22,16,5,'#fff1b0')+star(102,20,4,'#fff1b0')},
  /* Sakura Drift: inked branch with blossoms, a petal keeps falling */
  sakura(){const P='#ffc6dc';return '<path d="M3 104C20 98 32 110 52 116M18 101C14 88 18 74 10 62M34 108C40 100 50 102 58 98" fill="none" stroke="'+K+'" stroke-width="4" stroke-linecap="round"/><path d="M3 104C20 98 32 110 52 116M18 101C14 88 18 74 10 62" fill="none" stroke="#6b4337" stroke-width="2" stroke-linecap="round"/><path d="M98 4C102 18 112 22 117 34" fill="none" stroke="'+K+'" stroke-width="3" stroke-linecap="round"/>'+
    flower(10,62,1.7,P,'#ffd36b')+flower(24,100,2,P,'#ffd36b')+flower(50,114,1.5,P,'#ffd36b')+flower(60,100,1.2,P,'#ffd36b')+flower(100,12,1.6,P,'#ffd36b')+flower(114,34,1.2,P,'#ffd36b')+
    '<ellipse class="petal" cx="92" cy="40" rx="3.4" ry="2" fill="'+P+'" stroke="'+K+'" stroke-width=".8"/><ellipse class="petal p2" cx="106" cy="62" rx="3" ry="1.8" fill="'+P+'" stroke="'+K+'" stroke-width=".8"/>'},
  /* Hellfire: flames licking up the top half, flickering */
  flame(){let fl='<defs><linearGradient id="dfl" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#e2290f"/><stop offset=".55" stop-color="#ff8a1c"/><stop offset="1" stop-color="#ffe07a"/></linearGradient></defs><circle cx="60" cy="60" r="52" fill="none" stroke="#2a0b05" stroke-width="4"/><circle cx="60" cy="60" r="52" fill="none" stroke="#ff6a1a" stroke-width="1.6"/>';
    for(let i=0,a=-166;a<=-14;a+=13,i++){const h=11+7*Math.abs(Math.sin(i*1.9))+(a>-120&&a<-60?6:0),[x,y]=pt(51,a);fl+='<g transform="translate('+f(x)+' '+f(y)+') rotate('+(a+90)+')"><path class="flick" style="animation-delay:'+(i%5)*.13+'s" d="M0 1C-6-2-5-'+f(h*.55)+' 0-'+f(h)+'C5-'+f(h*.55)+' 6-2 0 1Z" fill="url(#dfl)" stroke="#2a0b05" stroke-width="1"/></g>'}return fl},
  /* Neon Sigil: double ring, the outer runes slowly turn */
  'neon-ring'(){let r='';for(let a=0;a<360;a+=45){const [x,y]=pt(57,a);r+='<rect x="'+f(x-2.2)+'" y="'+f(y-2.2)+'" width="4.4" height="4.4" transform="rotate(45 '+f(x)+' '+f(y)+')" fill="#04211f" stroke="#5ffff0" stroke-width="1.2"/>'}
    return '<circle cx="60" cy="60" r="52.5" fill="none" stroke="#1de9d6" stroke-opacity=".25" stroke-width="8"/><circle cx="60" cy="60" r="52.5" fill="none" stroke="#5ffff0" stroke-width="2.6"/><g class="spin">'+r+'<circle cx="60" cy="60" r="57" fill="none" stroke="#a6fff6" stroke-width=".8" stroke-dasharray="2 6"/></g>'},
  /* Signal Loss: split cyan / magenta ring with dropped pixels */
  glitch(){return '<g class="jit"><circle cx="62" cy="60" r="53" fill="none" stroke="#00f0ff" stroke-width="2.6" stroke-dasharray="40 9 14 6 60 12"/><circle cx="58" cy="60" r="53" fill="none" stroke="#ff2bd6" stroke-width="2.6" stroke-dasharray="22 14 50 8 30 10" stroke-dashoffset="18"/></g>'+
    [[104,30,9,4,'#00f0ff'],[110,38,6,3,'#ff2bd6'],[8,78,8,3,'#00f0ff'],[4,86,5,3,'#ff2bd6'],[96,98,7,3,W]].map(([x,y,w,h,c])=>'<rect class="px" x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+c+'"/>').join('')},
  /* Frostbite: crystalline shards growing off a frozen ring */
  ice(){let s='<circle cx="60" cy="60" r="52.5" fill="none" stroke="#0b2533" stroke-width="4"/><circle cx="60" cy="60" r="52.5" fill="none" stroke="#dff6ff" stroke-width="2"/>';
    [[-135,17],[-118,11],[-152,10],[45,16],[62,10],[30,8],[-40,7],[150,8]].forEach(([a,l])=>{const [x,y]=pt(52,a);s+='<path d="M0 0L3.4-'+f(l*.55)+'L0-'+l+'L-3.4-'+f(l*.55)+'Z" transform="translate('+f(x)+' '+f(y)+') rotate('+(a+90)+')" fill="#eefaff" stroke="#0b2533" stroke-width="1.1" stroke-linejoin="round"/>'});return s+star(22,22,3,'#dff6ff')+star(100,100,2.6,'#dff6ff')},
  /* Overgrowth: a leafy vine with two tiny blooms */
  vines(){let s='<path d="M60 7A53 53 0 1 1 18 92" fill="none" stroke="#0f2a10" stroke-width="5" stroke-linecap="round"/><path d="M60 7A53 53 0 1 1 18 92" fill="none" stroke="#4f9e3c" stroke-width="2.6" stroke-linecap="round"/>';
    for(let a=-80,i=0;a<140;a+=22,i++){const [x,y]=pt(53,a),sd=i%2?1:-1;s+='<ellipse cx="0" cy="-6" rx="3.6" ry="7" transform="translate('+f(x)+' '+f(y)+') rotate('+(a+90+sd*55)+')" fill="'+(sd>0?'#7bd25a':'#56b03f')+'" stroke="#0f2a10" stroke-width="1"/>'}
    return s+flower(18,92,.6,'#ffe27a','#b85b00')+flower(104,90,.5,'#ffb3cf','#7a2a4a')},
  /* Starfall: a slowly turning constellation */
  starfall(){const ps=[-100,-60,-20,30,95,150,200].map(a=>pt(55,a));return '<g class="spin slow"><path d="M'+ps.slice(0,4).map(p=>f(p[0])+' '+f(p[1])).join('L')+'" fill="none" stroke="#cfe0ff" stroke-opacity=".6" stroke-width="1"/>'+ps.map((p,i)=>star(p[0],p[1],i%2?4.5:7,i%3?W:'#ffe9a0')).join('')+'</g>'},
};
const cache={};let uid=0;
/* v1.21.2: every copy of a decoration gets its own gradient ids. They all used to share ids like #wfBrown, and the browser
   paints url(#wfBrown) with the FIRST element of that id on the page; when that copy sat in something hidden (the phone
   layout hides the side panels) the gradient painted as nothing, so antlers, hats and bells showed as black outlines. */
const own=s=>{if(s.indexOf(' id="')<0)return s;const n='-'+(++uid).toString(36);
  return s.replace(/(\s)id="([^"]+)"/g,'$1id="$2'+n+'"').replace(/url\(#([^)]+)\)/g,'url(#$1'+n+')').replace(/(\s(?:xlink:)?href)="#([^"]+)"/g,'$1="#$2'+n+'"')};
ICH.Decos={ids:Object.keys(D),svg(id){if(!D[id])return '';return own(cache[id]||(cache[id]='<svg viewBox="0 0 120 120" aria-hidden="true" focusable="false">'+D[id]()+'</svg>'))},
  /* v1.12: event art (js/ui/xmas-art.js) registers its decorations here, with the same drawing helpers */
  add(id,fn){D[id]=fn;delete cache[id];ICH.Decos.ids=Object.keys(D)},h:{W,K,G,G2,G3,pt,f,star}};
})();

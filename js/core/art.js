/* js/core/art.js - generated artwork (no external images): avatars, banners, promo art */
(function(){
'use strict';
const ICH=window.ICH;
const svgUri=s=>'data:image/svg+xml;utf8,'+encodeURIComponent(ICH.wf?ICH.wf(s):s).replace(/\(/g,'%28').replace(/\)/g,'%29').replace(/'/g,'%27');
function rng(seed){let s=ICH.hash(seed)||1;return()=>{s^=s<<13;s>>>=0;s^=s>>>17;s^=s<<5;s>>>=0;return s/4294967296}}
const GLYPH={
  bolt:'<path d="M55 15 30 55h16l-4 30 28-44H54z" fill="#fff" fill-opacity=".9"/>',
  moon:'<path d="M62 20a32 32 0 1 0 18 50A26 26 0 0 1 62 20z" fill="#fff" fill-opacity=".9"/>',
  leaf:'<path d="M25 75C25 40 45 22 78 22c0 34-18 54-46 54z" fill="#fff" fill-opacity=".9"/>',
  skull:'<path d="M50 18c-18 0-28 12-28 26 0 9 4 14 8 17v12h40V61c4-3 8-8 8-17 0-14-10-26-28-26z" fill="#fff" fill-opacity=".9"/><circle cx="39" cy="46" r="7" fill="#000" fill-opacity=".7"/><circle cx="61" cy="46" r="7" fill="#000" fill-opacity=".7"/>',
  bot:'<rect x="24" y="32" width="52" height="40" rx="10" fill="#fff" fill-opacity=".9"/><circle cx="39" cy="52" r="6" fill="#000" fill-opacity=".7"/><circle cx="61" cy="52" r="6" fill="#000" fill-opacity=".7"/><rect x="47" y="18" width="6" height="14" fill="#fff"/>',
  paw:'<ellipse cx="50" cy="62" rx="17" ry="14" fill="#fff" fill-opacity=".9"/><circle cx="29" cy="44" r="7" fill="#fff" fill-opacity=".9"/><circle cx="42" cy="32" r="7" fill="#fff" fill-opacity=".9"/><circle cx="58" cy="32" r="7" fill="#fff" fill-opacity=".9"/><circle cx="71" cy="44" r="7" fill="#fff" fill-opacity=".9"/>',
  star:'<path d="M50 14l10.5 21.3 23.5 3.4-17 16.6 4 23.4L50 67.6 29 78.7l4-23.4-17-16.6 23.5-3.4z" fill="#fff" fill-opacity=".9"/>',
  ghost:'<path d="M26 80V46a24 24 0 0 1 48 0v34l-8-7-8 7-8-7-8 7-8-7z" fill="#fff" fill-opacity=".9"/><circle cx="41" cy="46" r="5" fill="#000" fill-opacity=".7"/><circle cx="59" cy="46" r="5" fill="#000" fill-opacity=".7"/>',
};
function avatarSvg(a,name){
  a=a||{};const c1=a.c1||'#5865f2',c2=a.c2||'#eb459e';
  const g=a.glyph&&GLYPH[a.glyph];
  /* v1.19.1: the first whole character (charAt(0) cut an emoji in half and crashed the chat) */
  const t=((ICH.first?ICH.first(name||''):String(name||'').trim().charAt(0))||'?').toUpperCase();
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="'+c1+'"/><stop offset="1" stop-color="'+c2+'"/></linearGradient></defs><rect width="100" height="100" fill="url(#g)"/>'+
    (g||'<text x="50" y="66" text-anchor="middle" font-family="Arial,sans-serif" font-weight="700" font-size="48" fill="#fff" fill-opacity=".92">'+ICH.esc(t)+'</text>')+'</svg>';
}
const cache={};
function avatarUri(u){
  if(!u)return svgUri(avatarSvg({}, '?'));
  if(u.avatarImg)return u.avatarImg;
  const k=u.id+'|'+JSON.stringify(u.avatar)+u.display;
  return cache[k]||(cache[k]=svgUri(avatarSvg(u.avatar,u.display||u.username)));
}
function bannerCss(b){
  b=b||{};if(b.img)return 'background:center/cover url('+b.img+')';
  if(b.grad)return 'background:linear-gradient('+(b.angle||160)+'deg,'+b.grad.join(',')+')';
  return 'background:'+(b.color||'#000000');
}
/* v1.3 profile look (Discord rules): banner IMAGE = Nitro (profileBanner), banner COLOR = free,
   two-colour profile THEME = Nitro (profileThemes). Old data with banner.grad is read as a theme. */
/* the event (Winterfest) themes are free to wear for whoever owns one: [a,b] matches one of them? */
function isEventTheme(t){const C=ICH.Catalog;if(!Array.isArray(t)||!C||!C.THEMES)return false;const k=(String(t[0])+','+String(t[1]||t[0])).toLowerCase();
  return C.THEMES.some(x=>x.event&&Array.isArray(x.grad)&&(x.grad[0]+','+(x.grad[1]||x.grad[0])).toLowerCase()===k)}
/* v1.21.6: an avatar's main colour (Discord fills an empty banner with it). Drawn avatars: their two colours mixed. Pictures:
   read once, small, on a canvas (async; the open cards repaint through the 'ich-banner' event when it's ready). */
const TINT={},TBUSY={};
const hex2=x=>Math.max(0,Math.min(255,Math.round(x))).toString(16).padStart(2,'0');
const hsl2rgb=(h,sa,l)=>{sa/=100;l/=100;const k=n=>(n+h/30)%12,a=sa*Math.min(l,1-l),f=n=>l-a*Math.max(-1,Math.min(k(n)-3,9-k(n),1));return [f(0)*255,f(8)*255,f(4)*255]};
function mixHex(a,b,t){const p=h=>{h=String(h||'').trim();const m=/^hsla?\(\s*([\d.]+)[,\s]+([\d.]+)%[,\s]+([\d.]+)%/i.exec(h);if(m)return hsl2rgb(+m[1],+m[2],+m[3]);
    h=h.replace('#','');if(h.length===3)h=h.replace(/./g,'$&$&');if(!/^[0-9a-f]{6}$/i.test(h))return null;const n=parseInt(h,16);return [n>>16&255,n>>8&255,n&255]};const x=p(a),y=p(b)||x;if(!x)return null;return '#'+[0,1,2].map(i=>hex2(x[i]+(y[i]-x[i])*t)).join('')}
function tintOf(u){if(!u)return null;
  if(!u.avatarImg){const a=u.avatar||{};return mixHex(a.c1||'#5865f2',a.c2||'#eb459e',.35)}
  const src=String(u.avatarImg),k=src.length+':'+src.slice(-80);if(TINT[k])return TINT[k];if(TBUSY[k]||typeof document==='undefined')return null;TBUSY[k]=1;
  try{const im=new Image();im.crossOrigin='anonymous';im.onload=()=>{try{const c=document.createElement('canvas');c.width=c.height=24;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(im,0,0,24,24);
      const d=x.getImageData(0,0,24,24).data,bins={};let best=null;
      for(let i=0;i<d.length;i+=4){if(d[i+3]<128)continue;const r=d[i],g=d[i+1],bl=d[i+2],mx=Math.max(r,g,bl),mn=Math.min(r,g,bl);if(mx<24||(mn>235))continue;
        const key=(r>>4)+'.'+(g>>4)+'.'+(bl>>4),w=1+(mx-mn)/64,o=bins[key]||(bins[key]={n:0,r:0,g:0,b:0});o.n+=w;o.r+=r*w;o.g+=g*w;o.b+=bl*w;if(!best||o.n>best.n)best=o}
      TINT[k]=best?'#'+hex2(best.r/best.n)+hex2(best.g/best.n)+hex2(best.b/best.n):'#2b2d31';
      if(u.id)window.dispatchEvent(new CustomEvent('ich-banner',{detail:String(u.id)}))}catch(_){TINT[k]='#2b2d31'}};im.onerror=()=>{TINT[k]='#2b2d31'};im.src=src}catch(_){}
  return null}
function profileLook(u,preview){u=u||{};const b=u.banner||{},E=ICH.Entitlements,has=p=>preview||!!(E&&u.id&&E.has(u.id,p));
  /* v1.19.1: a Winterfest theme you won is shown without Nitro (the database only lets its owner save it) */
  const theme=u.themeColors||(b.grad?b.grad.slice(0,2):null),bgOn=!!(ICH.ProfileBg&&!u.limited&&ICH.ProfileBg.on(u)),/* v1.24.0: a profile background needs the light text a theme has */ownTheme=!!theme&&(has('profileThemes')||isEventTheme(theme)),themed=ownTheme||bgOn;
  const img=!!b.img&&has('profileBanner');
  const bc=b.color&&!/^#0{6}$/i.test(String(b.color))?b.color:null;/* #000000 was the old default, not a choice */
  const color=bc||(theme?theme[0]:null)||tintOf(u)||'#2b2d31';/* v1.21.6: no banner colour = the avatar's colour, like Discord (was black) */
  return {img,themed,a:ownTheme?theme[0]:bgOn?'#1b1c22':null,b:ownTheme?(theme[1]||theme[0]):bgOn?'#101116':null,banner:img?'background:center/cover no-repeat url('+b.img+')':'background:'+color,color}}
/* promo artwork: layered gradient + seeded shapes; opts {a,b,c,seed,title,sub,mood} */
function promo(o){
  const r=rng(o.seed||'x'),W=o.w||800,H=o.h||450;let sh='';
  const n=o.n||14;
  for(let i=0;i<n;i++){
    const x=r()*W,y=r()*H,s=20+r()*(Math.min(W,H)/3),op=.08+r()*.22,k=r();
    const col=[o.a,o.b,o.c||'#fff'][Math.floor(r()*3)];
    if(k<.4)sh+='<circle cx="'+x+'" cy="'+y+'" r="'+s/2+'" fill="'+col+'" fill-opacity="'+op+'"/>';
    else if(k<.7)sh+='<path d="M'+x+' '+y+'l'+s+' '+s*.4+'-'+s*.5+' '+s+'z" fill="'+col+'" fill-opacity="'+op+'"/>';
    else sh+='<rect x="'+x+'" y="'+y+'" width="'+s+'" height="'+s*.45+'" rx="'+s*.2+'" fill="'+col+'" fill-opacity="'+op+'" transform="rotate('+(r()*60-30)+' '+x+' '+y+')"/>';
  }
  const text=o.title?'<text x="'+(o.tx||40)+'" y="'+(o.ty||H-60)+'" font-family="Impact,Arial Black,sans-serif" font-size="'+(o.fs||64)+'" fill="#fff" font-style="italic" font-weight="900" letter-spacing="1">'+ICH.esc(o.title)+'</text>':'';
  return svgUri('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+W+' '+H+'" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="'+o.a+'"/><stop offset="1" stop-color="'+o.b+'"/></linearGradient><radialGradient id="v"><stop offset=".5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></radialGradient></defs><rect width="'+W+'" height="'+H+'" fill="url(#g)"/>'+sh+(o.glyph?'<g transform="translate('+(o.gx||W*.62)+' '+(o.gy||H*.1)+') scale('+(o.gs||3.2)+')" opacity=".9">'+(GLYPH[o.glyph]||'')+'</g>':'')+'<rect width="'+W+'" height="'+H+'" fill="url(#v)"/>'+text+'</svg>');
}
/* orb gem icon used in quests/wallet */
const ORB=svgUri('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><radialGradient id="o" cx=".35" cy=".3"><stop offset="0" stop-color="#9ef"/><stop offset="1" stop-color="#1f6fd6"/></radialGradient></defs><circle cx="50" cy="50" r="44" fill="#1b2a4a" stroke="#6fb6ff" stroke-width="4"/><path d="M50 18l10 22 22 10-22 10-10 22-10-22-22-10 22-10z" fill="url(#o)"/></svg>');
function emojiImg(){return ''}
ICH.Art={tintOf,isEventTheme,svgUri,avatarUri,bannerCss,profileLook,promo,ORB,GLYPH,rng,avatarSvg};
})();

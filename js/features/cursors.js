/* js/features/cursors.js - v1.19.4 custom cursors (Settings > Custom Cursor).
 *  - any picture, uploaded or from a link on another site, becomes your mouse cursor (only you see it)
 *  - v1.19.5: the picture is used as it is: no automatic background removal (it broke cursors that were already made
 *    see-through). Transparent PNG / GIF / WebP / SVG keep their transparency; empty edges are trimmed and it's shrunk to 40 px at most
 *  - two slots: Normal (everywhere) and Pointer (links and buttons; the Normal one is used when it's empty)
 *  - size 16-40 px (small on purpose), click point at the tip or the centre
 *  - Fancy Cursor: a small gold dot with a ring that glides after it (the Chauffeur look). Drawn by the page with
 *    transforms only, and it only moves while your mouse does, so it costs nothing while you're in a game
 *  - saved to your account: the PNGs go in the same file storage as chat attachments and pref "cursor" keeps their ids,
 *    so it works with the rules you already have (the v1.19.4 rules.json also checks the setting, Fancy Cursor included);
 *    this device keeps a copy so it shows instantly
 * Links whose site doesn't let a page edit its pictures are fetched through wsrv.nl (a free public image proxy). */
(function(){
'use strict';
const ICH=window.ICH,{$,esc,icon}=Object.assign({},ICH,{icon:ICH.icon}),S=()=>ICH.Store,A=ICH.actions;
const KEY='cursor',MAXPX=40,MINS=16,MAXS=40,DEF_SIZE=28;
const CSS_ID='ichCurCss';
/* ---------------- v1.20 cursor presets: drawn by the page (original art), each with a Normal, a Pointer (links and
   buttons) and a Text (where you type) cursor. Saved as just the preset's name; nothing is uploaded. ---------------- */
const P2=Math.PI*2;
function pathArrow(x,s){/* the classic arrow, tip at 0,0, height s */const k=s/20;x.beginPath();[[0,0],[0,15.6],[3.8,12.3],[6.3,18],[8.6,17],[6.1,11.4],[11,11.4]].forEach(([a,b],i)=>i?x.lineTo(a*k,b*k):x.moveTo(a*k,b*k));x.closePath()}
function pathHand(x,s){/* a pointing hand, fingertip at about (7,1) of 20 */const k=s/22,R=(a,b,w,h,r)=>{x.moveTo((a+r)*k,b*k);x.arcTo((a+w)*k,b*k,(a+w)*k,(b+h)*k,r*k);x.arcTo((a+w)*k,(b+h)*k,a*k,(b+h)*k,r*k);x.arcTo(a*k,(b+h)*k,a*k,b*k,r*k);x.arcTo(a*k,b*k,(a+w)*k,b*k,r*k);x.closePath()};
  x.beginPath();R(5.2,.6,4.2,13,2.1);R(9.1,7.6,3.6,7,1.8);R(12.4,8.4,3.6,6.4,1.8);R(15.6,9.4,3.2,5.6,1.6);R(4.4,10.6,14.4,9.6,3.2);R(5.6,18.6,11.8,3.2,1);
  x.moveTo(5.6*k,14.6*k);x.ellipse(3.4*k,13.6*k,3.1*k,1.9*k,.75,0,P2)}
function pathBeam(x,s){const k=s/20;x.beginPath();x.moveTo(5*k,1*k);x.lineTo(7*k,1*k);x.quadraticCurveTo(9*k,1*k,10*k,2.6*k);x.quadraticCurveTo(11*k,1*k,13*k,1*k);x.lineTo(15*k,1*k);
  x.moveTo(10*k,2.6*k);x.lineTo(10*k,17.4*k);x.moveTo(5*k,19*k);x.lineTo(7*k,19*k);x.quadraticCurveTo(9*k,19*k,10*k,17.4*k);x.quadraticCurveTo(11*k,19*k,13*k,19*k);x.lineTo(15*k,19*k);x.moveTo(7.6*k,10*k);x.lineTo(12.4*k,10*k)}
function flake(x,cx,cy,r,lw,col){x.save();x.translate(cx,cy);x.strokeStyle=col;x.lineWidth=lw;x.lineCap='round';for(let i=0;i<6;i++){x.rotate(P2/6);x.beginPath();x.moveTo(0,0);x.lineTo(0,-r);x.moveTo(0,-r*.55);x.lineTo(-r*.28,-r*.8);x.moveTo(0,-r*.55);x.lineTo(r*.28,-r*.8);x.stroke()}x.restore()}
/* a body drawn as an outline under a fill (the outline of the union of all its parts) */
function body(x,pathFn,s,o){x.lineJoin='round';x.lineCap='round';pathFn(x,s);
  if(o.glow){x.save();x.shadowColor=o.glow;x.shadowBlur=s*.22;x.strokeStyle=o.glow;x.lineWidth=s*.08;x.stroke();x.restore();pathFn(x,s)}
  x.strokeStyle=o.line;x.lineWidth=Math.max(1.5,s*.11);x.stroke();x.fillStyle=typeof o.fill==='function'?o.fill(x,s):o.fill;x.fill();
  if(o.shine){x.save();x.clip();const g=x.createLinearGradient(0,0,s*.6,s);g.addColorStop(0,'rgba(255,255,255,.55)');g.addColorStop(.45,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,s,s);x.restore()}}
function beam(x,s,o){pathBeam(x,s);x.lineCap='round';x.lineJoin='round';x.strokeStyle=o.line;x.lineWidth=Math.max(3,s*.2);x.stroke();pathBeam(x,s);x.strokeStyle=typeof o.fill==='function'?o.fill(x,s):o.fill;x.lineWidth=Math.max(1.4,s*.09);x.stroke()}
const stripes=(a,b)=>(x,s)=>{const c=document.createElement('canvas');c.width=c.height=8;const y=c.getContext('2d');y.fillStyle=a;y.fillRect(0,0,8,8);y.fillStyle=b;y.beginPath();y.moveTo(0,0);y.lineTo(4,0);y.lineTo(0,4);y.closePath();y.fill();y.beginPath();y.moveTo(8,0);y.lineTo(8,4);y.lineTo(4,8);y.lineTo(0,8);y.closePath();y.fill();return x.createPattern(c,'repeat')};
const grad=(a,b)=>(x,s)=>{const g=x.createLinearGradient(0,0,s*.5,s);g.addColorStop(0,a);g.addColorStop(1,b);return g};
/* kind: n (normal), p (pointer), t (text). Returns {w,h,hx,hy} after drawing into x (canvas of w x h) */
const PRESETS={
  gold:{name:'Champagne',d:{line:'#1b1712',fill:grad('#f3dfb0','#b8914a'),shine:1}},
  midnight:{name:'Midnight',d:{line:'#ffffff',fill:'#121214'}},
  snowwhite:{name:'Classic White',d:{line:'#111',fill:'#fff'}},
  neon:{name:'Neon',d:{line:'#06121a',fill:'#29f3ff',glow:'#29f3ff'},p:{line:'#1a0612',fill:'#ff3bd4',glow:'#ff3bd4'}},
  candy:{name:'Candy Cane',d:{line:'#4a0710',fill:stripes('#ffffff','#e3263b')}},
  frost:{name:'Frost',d:{line:'#0b2a44',fill:grad('#ffffff','#8fd3ff'),shine:1},flake:'#bfe8ff'},
  bubblegum:{name:'Bubblegum',d:{line:'#4a1236',fill:grad('#ffd1ec','#ff5fb7'),shine:1}},
  toxic:{name:'Toxic',d:{line:'#0d1a05',fill:grad('#d8ff6a','#3fd12b'),glow:'#7dff4a'}},
  sunset:{name:'Sunset',d:{line:'#2a0f05',fill:grad('#ffd86b','#ff4e50')}},
  royal:{name:'Royal',d:{line:'#f0c75e',fill:grad('#6c4bd8','#2b1572')}},
  cross:{name:'Crosshair',cross:true,d:{line:'#0b0b0d',fill:'#ffffff'},p:{line:'#0b0b0d',fill:'#ff5555'}},
  snowflake:{name:'Snowflake',snow:true,d:{line:'#0b2a44',fill:'#e8f7ff'}}};
function drawPreset(id,kind,size){const P=PRESETS[id];if(!P)return null;const o=Object.assign({},P.d,kind==='p'&&P.p||{});const pad=Math.ceil(size*.18)+2,W=size+pad*2,c=document.createElement('canvas');c.width=c.height=W;const x=c.getContext('2d');
  let hx=pad,hy=pad;x.translate(pad,pad);
  if(kind==='t'){beam(x,size,o);hx=pad+size/2;hy=pad+size/2}
  else if(P.cross){const m=size/2;x.lineCap='round';const ln=(w,col)=>{x.strokeStyle=col;x.lineWidth=w;x.beginPath();x.moveTo(m,0);x.lineTo(m,m-size*.16);x.moveTo(m,m+size*.16);x.lineTo(m,size);x.moveTo(0,m);x.lineTo(m-size*.16,m);x.moveTo(m+size*.16,m);x.lineTo(size,m);x.stroke();
      if(kind==='p'){x.beginPath();x.arc(m,m,size*.3,0,P2);x.stroke()}x.beginPath();x.arc(m,m,Math.max(1,size*.04),0,P2);x.stroke()};ln(Math.max(3.4,size*.13),o.line);ln(Math.max(1.5,size*.06),o.fill);hx=hy=pad+m}
  else if(P.snow){const m=size/2;flake(x,m,m,m*(kind==='p'?.98:.86),Math.max(3.2,size*.13),o.line);flake(x,m,m,m*(kind==='p'?.98:.86),Math.max(1.5,size*.06),o.fill);x.fillStyle=o.fill;x.beginPath();x.arc(m,m,Math.max(1.5,size*.07),0,P2);x.fill();hx=hy=pad+m}
  else if(kind==='p'){body(x,pathHand,size,o);hx=pad+size*7.3/22;hy=pad+size*.6/22;if(P.flake)flake(x,size*.82,size*.2,size*.16,Math.max(1,size*.04),P.flake)}
  else{body(x,pathArrow,size,o);if(P.flake)flake(x,size*.72,size*.22,size*.17,Math.max(1,size*.04),P.flake)}
  return {url:c.toDataURL('image/png'),w:W,h:W,hx:Math.round(hx),hy:Math.round(hy)}}
const presetCache=new Map();
/* v1.20.1: presets are drawn at the size of the normal cursor (the default slider spot = the same size as Chrome's own arrow);
   before, they came out about a third bigger. The slider still makes them bigger or smaller from there. */
const presetPx=v=>Math.max(14,Math.round(Math.max(MINS,Math.min(MAXS,+v||DEF_SIZE))*.75));
function presetImg(id,kind,size){const k=id+kind+size;if(!presetCache.has(k))presetCache.set(k,drawPreset(id,kind,size));return presetCache.get(k)}

/* ---------------- config: this device's copy + your account (newest wins) ----------------
   v1.19.4: no database-rule changes needed. The two little cursor PNGs are uploaded with the same file storage chat
   attachments use (ich2/files), and your account setting (pref "cursor", like your appearance settings) only holds their
   file ids. This device keeps the pictures themselves, so the cursor shows instantly; another device downloads them once. */
const meId=()=>{try{return S()&&S().meId&&S().meId()}catch(_){return null}};
const lsKey=me=>'ich-cursor:'+me;
const FIDRX=/^[A-Za-z0-9_-]{16,32}$/;
const okSrc=v=>typeof v==='string'&&/^data:image\/png;base64,/.test(v)&&v.length<=20000;
const SLOTS=['n','p','x'];/* v1.20: x = over text boxes (where you type) */
const PRX=/^[a-z0-9-]{1,20}$/;
function clean(c){c=c&&typeof c==='object'?c:{};const o={on:c.on!==false,size:Math.max(MINS,Math.min(MAXS,Math.round(+c.size||DEF_SIZE))),hot:c.hot==='c'?'c':'tl',t:+c.t||0,n:null,p:null,x:null,fancy:c.fancy===true,preset:typeof c.preset==='string'&&PRX.test(c.preset)&&PRESETS[c.preset]?c.preset:''};
  if(o.fancy)o.preset='';
  SLOTS.forEach(k=>{const v=c[k];if(!v||typeof v!=='object')return;const src=okSrc(v.src)?v.src:null,fid=FIDRX.test(String(v.fid||''))?String(v.fid):null;if(!src&&!fid)return;
    o[k]={from:v.from==='link'?'link':'file'};if(src)o[k].src=src;if(fid)o[k].fid=fid;if(v.from==='link'&&typeof v.url==='string'&&/^https?:\/\//.test(v.url))o[k].url=v.url.slice(0,500)});return o}
const readLocal=me=>{try{const v=JSON.parse(localStorage.getItem(lsKey(me))||'null');return v&&typeof v==='object'?clean(v):null}catch(_){return null}};
const writeLocal=(me,c)=>{try{localStorage.setItem(lsKey(me),JSON.stringify(c))}catch(_){}};
const readAcct=()=>{try{const v=S().pref(KEY,null);return v&&typeof v==='object'?clean(v):null}catch(_){return null}};
/* the best copy right now: the newest of the two; pictures this device already has are reused by file id */
function load(){const me=meId();if(!me)return null;const L=readLocal(me),A=readAcct();if(!A)return L;if(!L||(A.t>L.t)){
    const c=clean(A);SLOTS.forEach(k=>{if(c[k]&&!c[k].src&&L&&L[k]&&L[k].fid===c[k].fid&&L[k].src)c[k].src=L[k].src});
    if(SLOTS.some(k=>c[k]&&!c[k].src))fetchMissing(me,c);return c}
  return L}
/* another device set it: download the pictures once (they're tiny), keep them here, show them */
let fetching=null;
function fetchMissing(me,c){const key=c.t+':'+(c.n&&c.n.fid)+':'+(c.p&&c.p.fid)+':'+(c.x&&c.x.fid);if(fetching===key||!ICH.Files)return;fetching=key;
  Promise.all(SLOTS.map(async k=>{if(!c[k]||c[k].src||!c[k].fid)return;try{const u=await ICH.Files.url(c[k].fid);const buf=await (await fetch(u)).arrayBuffer();
      let bin='';const a=new Uint8Array(buf);for(let i=0;i<a.length;i+=0x8000)bin+=String.fromCharCode.apply(null,a.subarray(i,i+0x8000));const src='data:image/png;base64,'+btoa(bin);if(okSrc(src))c[k].src=src}catch(e){console.warn('[cursor] download',e&&e.message)}}))
  .then(()=>{fetching=null;if(meId()!==me)return;const A=readAcct();if(A&&A.t!==c.t)return;writeLocal(me,c);apply(c);rerender()})}
/* save: this device straight away, then your account (pictures uploaded first, the old ones deleted) */
let pushing=false,pushAgain=false,lastPushTry=0;
const pngBlob=src=>{const b=atob(src.slice(src.indexOf(',')+1)),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return new Blob([u],{type:'image/png'})};
async function push(){const me=meId();if(!me||!ICH.Files)return;if(pushing){pushAgain=true;return}pushing=true;lastPushTry=Date.now();
  try{let c=readLocal(me);if(!c)return;const A=readAcct();
    for(const k of SLOTS){const v=c[k];if(v&&v.src&&!v.fid){v.fid=await ICH.Files.put(pngBlob(v.src),{name:'cursor-'+k+'.png'});const cur=readLocal(me);if(cur&&cur.t===c.t){cur[k]=Object.assign({},cur[k],{fid:v.fid});writeLocal(me,cur)}}}
    c=readLocal(me)||c;
    const out={on:c.on,size:c.size,hot:c.hot,t:c.t,fancy:!!c.fancy};if(c.preset)out.preset=c.preset;SLOTS.forEach(k=>{if(c[k]&&c[k].fid){out[k]={fid:c[k].fid,from:c[k].from};if(c[k].url)out[k].url=c[k].url}});
    await S().setPref(KEY,out);
    const now=readAcct();if(!now||now.t!==c.t)throw new Error('not saved');
    /* pictures the account no longer uses */
    if(A)SLOTS.forEach(k=>{const old=A[k]&&A[k].fid;if(old&&!SLOTS.some(j=>out[j]&&out[j].fid===old))try{ICH.Files.del(old)}catch(_){}})}
  catch(e){console.warn('[cursor] account save',e&&e.message);if(ICH.MODE==='online'&&!warned){warned=true;ICH.toast('Your cursor is saved on this device. It’ll be saved to your account when the connection is back.','err')}}
  finally{pushing=false;if(pushAgain){pushAgain=false;push()}}}
let warned=false;
function save(cfg){const me=meId();if(!me)return;const c=clean(cfg);c.t=Date.now();writeLocal(me,c);apply(c);push()}
/* ---------------- the picture: load, trim, shrink ---------------- */
function loadImg(src,cors){return new Promise((res,rej)=>{const im=new Image();if(cors)im.crossOrigin='anonymous';im.referrerPolicy='no-referrer';im.decoding='async';
  const t=setTimeout(()=>{im.src='';rej(new Error('timeout'))},15000);im.onload=()=>{clearTimeout(t);res(im)};im.onerror=()=>{clearTimeout(t);rej(new Error('load'))};im.src=src})}
function readable(im){try{const c=document.createElement('canvas');c.width=c.height=1;const x=c.getContext('2d');x.drawImage(im,0,0,1,1);x.getImageData(0,0,1,1);return true}catch(_){return false}}
async function fromLink(raw){let u=String(raw||'').trim();if(!u)throw new Error('Paste a link to a picture first.');
  if(/^data:image\/(png|jpe?g|gif|webp|svg\+xml|bmp)[;,]/i.test(u))return loadImg(u,false);
  if(!/^https?:\/\//i.test(u))u='https://'+u.replace(/^\/+/,'');
  let ok=false;try{ok=/^https?:$/.test(new URL(u).protocol)}catch(_){}if(!ok)throw new Error('That doesn’t look like a link.');
  try{const im=await loadImg(u,true);if(readable(im))return im}catch(_){}
  /* the site doesn't let pages edit its pictures (no CORS): go through a public image proxy that does */
  try{const im=await loadImg('https://wsrv.nl/?url='+encodeURIComponent(u)+'&w=320&h=320&fit=inside&output=png',true);if(readable(im))return im}catch(_){}
  throw new Error('That link didn’t give us a picture we can use. Use a direct image link (it usually ends in .png, .jpg, .gif or .webp), or save the picture and upload it.')}
async function fromFile(f){if(!f)throw new Error('No file picked.');if(!/^image\//.test(f.type||'')&&!/\.(png|jpe?g|gif|webp|svg|bmp|ico|cur)$/i.test(f.name||''))throw new Error('That isn’t a picture.');
  if(f.size>8*1048576)throw new Error('That picture is over 8 MB. Pick a smaller one.');
  const u=URL.createObjectURL(f);try{return await loadImg(u,false)}catch(_){throw new Error('Couldn’t read '+(f.name||'that picture')+'.')}finally{setTimeout(()=>URL.revokeObjectURL(u),2000)}}
/* does the picture have see-through pixels? (only used for the message after saving) */
function seeThrough(img){const a=img.data;for(let i=3;i<a.length;i+=4)if(a[i]<250)return true;return false}
function process(im){const W=im.naturalWidth||im.width,H=im.naturalHeight||im.height;if(!W||!H)throw new Error('That picture is empty.');
  const k=Math.min(1,256/Math.max(W,H)),w=Math.max(1,Math.round(W*k)),h=Math.max(1,Math.round(H*k));
  const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d',{willReadFrequently:true});x.imageSmoothingQuality='high';x.drawImage(im,0,0,w,h);
  const d=x.getImageData(0,0,w,h);const how=seeThrough(d)?'clear':'solid';
  let x0=w,y0=h,x1=-1,y1=-1;const a=d.data;for(let y=0;y<h;y++)for(let xx=0;xx<w;xx++){if(a[(y*w+xx)*4+3]>12){if(xx<x0)x0=xx;if(xx>x1)x1=xx;if(y<y0)y0=y;if(y>y1)y1=y}}
  if(x1<0)throw new Error('That picture is completely see-through. Pick one with something in it.');
  const tw=x1-x0+1,th=y1-y0+1,s=MAXPX/Math.max(tw,th),o=document.createElement('canvas');o.width=Math.max(1,Math.round(tw*s));o.height=Math.max(1,Math.round(th*s));
  const ox=o.getContext('2d');ox.imageSmoothingEnabled=!(s>=2&&Math.max(tw,th)<=24);ox.imageSmoothingQuality='high';ox.drawImage(c,x0,y0,tw,th,0,0,o.width,o.height);
  let src=o.toDataURL('image/png');if(src.length>20000){const o2=document.createElement('canvas');o2.width=Math.max(1,Math.round(o.width*.8));o2.height=Math.max(1,Math.round(o.height*.8));o2.getContext('2d').drawImage(o,0,0,o2.width,o2.height);src=o2.toDataURL('image/png')}
  if(src.length>20000)throw new Error('That picture is too detailed to use as a cursor. Try a simpler one.');
  return {src,how}}
/* ---------------- applying it ---------------- */
const sized=new Map();/* src|size -> {url,w,h} */
function atSize(src,size){const k=src.length+':'+src.slice(-40)+'|'+size;if(sized.has(k))return Promise.resolve(sized.get(k));
  return loadImg(src,false).then(im=>{const W=im.naturalWidth||MAXPX,H=im.naturalHeight||MAXPX,s=size/Math.max(W,H),c=document.createElement('canvas');c.width=Math.max(1,Math.round(W*s));c.height=Math.max(1,Math.round(H*s));
    const x=c.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(im,0,0,c.width,c.height);const v={url:c.toDataURL('image/png'),w:c.width,h:c.height};if(sized.size>20)sized.clear();sized.set(k,v);return v})}
const KEEP=new Set(['text','vertical-text','not-allowed','no-drop','grab','grabbing','move','ew-resize','ns-resize','col-resize','row-resize','nwse-resize','nesw-resize','e-resize','w-resize','n-resize','s-resize','crosshair','wait','progress']);
function splitSel(t){const out=[];let d=0,cur='';for(const ch of t){if(ch==='('||ch==='[')d++;else if(ch===')'||ch===']')d--;if(ch===','&&d===0){out.push(cur.trim());cur=''}else cur+=ch}if(cur.trim())out.push(cur.trim());return out}
const okSel=x=>x&&x.length<300&&!/::|:-webkit-|:-moz-|:-ms-|&/.test(x);
/* every selector the site's own styles give a hand (or another special) cursor to. They go inside :where() (no weight of
   their own), and each layer gets a fixed weight: normal < hand < the site's special cursors < text boxes */
function harvest(){const ptr=['a[href]','button:not(:disabled)','[role="button"]','[role="link"]','[role="tab"]','[role="menuitem"]','[role="option"]','[data-act]','summary','select','label[for]','input[type="checkbox"]','input[type="radio"]','input[type="range"]','input[type="color"]','input[type="file"]','input[type="submit"]','input[type="button"]'],keep={};
  const walk=rules=>{for(const r of rules){if(r.selectorText!=null&&r.style){const c=String(r.style.cursor||'').trim();if(!c)continue;const sels=splitSel(r.selectorText).filter(okSel);if(!sels.length)continue;
      if(c==='pointer')ptr.push.apply(ptr,sels);else if(KEEP.has(c))(keep[c]=keep[c]||[]).push.apply(keep[c],sels)}
    else if(r.cssRules)walk(r.cssRules)}};
  for(const sh of document.styleSheets){if(sh.ownerNode&&sh.ownerNode.id===CSS_ID)continue;let rs=null;try{rs=sh.cssRules}catch(_){continue}if(rs)try{walk(rs)}catch(_){}}
  return {ptr:[...new Set(ptr)],keep}}
/* ---------------- Fancy Cursor (the Chauffeur look: champagne-gold dot + a ring that glides after it) ----------------
   v1.20: the dot IS your real mouse cursor now (a tiny gold picture the browser draws itself), so it can never lag or
   freeze, even when the page or a game is busy. Only the ring is drawn by the page: moved with transforms, eased by time
   (same speed at 30 or 144 fps), and only while it's still catching up. It grows over buttons and links, squeezes when
   you click, and turns into a slim bar over text boxes. Touch screens and away mode leave it alone. */
const FANCY_CSS_ID='ichFancyCss';
const Fancy=(()=>{let on=false,root=null,ring=null,x=-99,y=-99,rx=-99,ry=-99,raf=0,last=0,shown=false,ptr=false,down=false,txt=false,sel=null,selAt=0,dots=null;
  const fine=()=>{try{return matchMedia('(pointer:fine)').matches}catch(_){return true}};
  const TXT='textarea,input:not([type]),input[type="text"],input[type="search"],input[type="email"],input[type="password"],input[type="url"],input[type="number"],input[type="tel"],[contenteditable=""],[contenteditable="true"],[contenteditable="true"] *';
  function dot(r,col,edge){const c=document.createElement('canvas'),S=16;c.width=c.height=S;const x=c.getContext('2d');x.beginPath();x.arc(8,8,r+1.2,0,P2);x.fillStyle=edge;x.fill();x.beginPath();x.arc(8,8,r,0,P2);
    const g=x.createRadialGradient(7,6.6,0,8,8,r);g.addColorStop(0,'#fbefd2');g.addColorStop(1,col);x.fillStyle=g;x.fill();return c.toDataURL('image/png')}
  function css(){if(!dots)dots={n:dot(3,'#c9a35e','rgba(14,14,16,.7)'),p:dot(3.6,'#e2bd72','rgba(14,14,16,.75)')};
    return ':root:root:root:root,:root:root:root:root *{cursor:url("'+dots.n+'") 8 8,auto!important}\n:root:root:root:root:root :where('+ptrSel()+'){cursor:url("'+dots.p+'") 8 8,pointer!important}\n:root:root:root:root:root:root :where('+TXT+'){cursor:text!important}\n'}
  function ptrSel(){if(!sel||Date.now()-selAt>30000){try{sel=harvest().ptr.join(',')}catch(_){sel='a[href],button,[role="button"],[data-act]'}selAt=Date.now()}return sel}
  function build(){root=document.createElement('div');root.id='ichFancy';root.setAttribute('aria-hidden','true');root.innerHTML='<i class="fc-ring"></i>';ring=root.firstChild;document.body.appendChild(root)}
  function cls(){if(!root)return;root.classList.toggle('show',shown);root.classList.toggle('ptr',ptr);root.classList.toggle('down',down);root.classList.toggle('txt',txt)}
  function frame(t){raf=0;const dt=Math.min(64,t-(last||t))||16;last=t;const k=1-Math.pow(.0009,dt/1000*1.9);/* ~90% of the way in 0.12 s */
    rx+=(x-rx)*k;ry+=(y-ry)*k;if(Math.abs(x-rx)<.2&&Math.abs(y-ry)<.2){rx=x;ry=y}
    ring.style.transform='translate3d('+rx.toFixed(1)+'px,'+ry.toFixed(1)+'px,0)';if((rx!==x||ry!==y)&&!ICH.away)raf=requestAnimationFrame(frame);else last=0}
  function move(e){if(e.pointerType&&e.pointerType!=='mouse')return;x=e.clientX;y=e.clientY;
    if(!shown){shown=true;rx=x;ry=y;ring.style.transform='translate3d('+x+'px,'+y+'px,0)';cls()}if(!raf&&!ICH.away)raf=requestAnimationFrame(frame)}
  function over(e){const t=e.target;if(!(t instanceof Element))return;const n=!!t.closest(TXT),p=!n&&!!t.closest(ptrSel());if(n!==txt||p!==ptr){txt=n;ptr=p;cls()}}
  function out(e){const X=e.clientX,Y=e.clientY;if(X>0&&Y>0&&X<innerWidth-1&&Y<innerHeight-1)return;shown=false;cls()}
  function dn(){down=true;cls()}function up(){down=false;cls()}
  function hide(){if(document.hidden){shown=false;cls()}}
  return {on(){if(on||!fine())return;on=true;if(!root)build();root.hidden=false;
      let el=document.getElementById(FANCY_CSS_ID);if(!el){el=document.createElement('style');el.id=FANCY_CSS_ID;document.head.appendChild(el)}el.textContent=css();
      addEventListener('pointermove',move,{passive:true});document.addEventListener('mouseover',over,{passive:true});document.documentElement.addEventListener('mouseleave',out,{passive:true});
      addEventListener('pointerdown',dn,{passive:true});addEventListener('pointerup',up,{passive:true});addEventListener('blur',up);document.addEventListener('visibilitychange',hide)},
    off(){if(!on)return;on=false;if(raf)cancelAnimationFrame(raf);raf=0;shown=false;if(root){root.hidden=true;cls()}const el=document.getElementById(FANCY_CSS_ID);if(el)el.remove();
      removeEventListener('pointermove',move);document.removeEventListener('mouseover',over);document.documentElement.removeEventListener('mouseleave',out);
      removeEventListener('pointerdown',dn);removeEventListener('pointerup',up);removeEventListener('blur',up);document.removeEventListener('visibilitychange',hide)},
    get active(){return on}}})();
let applyN=0;
function clearCss(){const el=document.getElementById(CSS_ID);if(el)el.remove()}
const TEXT_SEL='textarea,input:not([type]),input[type="text"],input[type="search"],input[type="email"],input[type="password"],input[type="url"],input[type="number"],input[type="tel"],[contenteditable=""],[contenteditable="true"],[contenteditable="true"] *';
function writeCss(css){let el=document.getElementById(CSS_ID);if(!el){el=document.createElement('style');el.id=CSS_ID;document.head.appendChild(el)}if(el.textContent!==css)el.textContent=css}
/* N / P / X = {url,w,h,hx?,hy?}: normal, pointer (links and buttons), text (where you type) */
function cssFor(N,P,X,cfg){const hot=v=>v.hx!=null?v.hx+' '+v.hy:cfg.hot==='c'?Math.floor(v.w/2)+' '+Math.floor(v.h/2):'0 0',cur=(v,fb)=>'url("'+v.url+'") '+hot(v)+','+fb+'!important';
  const H=harvest();let css='';
  if(N)css+=':root,:root *{cursor:'+cur(N,'auto')+'}\n';
  const pv=P||N;if(pv)css+=':root:root :where('+H.ptr.join(',')+'){cursor:'+cur(pv,'pointer')+'}\n';
  Object.keys(H.keep).forEach(c=>{if(c!=='text'||!X)css+=':root:root:root :where('+[...new Set(H.keep[c])].join(',')+'){cursor:'+c+'!important}\n'});
  css+=':root:root:root:root :where('+TEXT_SEL+'){cursor:'+(X?cur(X,'text'):'text!important')+'}\n';return css}
function apply(cfg){const n=++applyN;cfg=cfg===undefined?load():cfg;
  if(cfg&&cfg.fancy){clearCss();Fancy.on();return Promise.resolve()}Fancy.off();
  if(cfg&&cfg.preset&&PRESETS[cfg.preset]){try{const sz=presetPx(cfg.size),N=presetImg(cfg.preset,'n',sz),P=presetImg(cfg.preset,'p',sz),X=presetImg(cfg.preset,'t',Math.max(14,Math.round(sz*.9)));writeCss(cssFor(N,P,X,cfg))}catch(e){console.warn('[cursor] preset',e)}return Promise.resolve()}
  if(!cfg||!cfg.on||!SLOTS.some(k=>cfg[k]&&cfg[k].src)){clearCss();return Promise.resolve()}
  return Promise.all(SLOTS.map(k=>cfg[k]&&cfg[k].src?atSize(cfg[k].src,cfg.size):null)).then(([N,P,X])=>{if(n!==applyN)return;writeCss(cssFor(N,P,X,cfg))}).catch(e=>console.warn('[cursor]',e))}
/* follow the account: sign in / out, another device changing it */
let lastSig=null;
function check(){const me=meId();let v=null;try{v=me?S().pref(KEY,null):null}catch(_){}const sig=(me||'')+'|'+(v&&typeof v==='object'?(+v.t||0):0);
  if(me&&!pushing&&Date.now()-lastPushTry>60000){const L=readLocal(me),A=readAcct();if(L&&(!A||L.t>A.t)&&ICH.ready)push()}
  if(sig===lastSig)return;lastSig=sig;apply()}
try{ICH.IDB&&ICH.IDB.onChange&&ICH.IDB.onChange((s,op,id)=>{if(s==='settings'||s==='meta'||s==='*'||s==='accounts')check()})}catch(_){}
setInterval(check,3000);setTimeout(check,0);setTimeout(()=>{lastSig=null;check()},6000);/* late styles (event themes) */
/* ---------------- Settings > Custom Cursor ---------------- */
let busy=null;
const draft=()=>load()||clean({});
function slotHtml(k,cfg,title,desc){const v=cfg[k],sz=cfg.size;
  return '<div class="cur-slot'+(busy===k||(v&&!v.src)?' busy':'')+'"><div class="cur-prev" aria-label="'+esc(title)+' cursor preview">'+(v&&v.src?'<img src="'+esc(v.src)+'" alt="" style="max-width:'+sz+'px;max-height:'+sz+'px">':'<span>'+icon('image',22)+'</span>')+(busy===k||(v&&!v.src)?'<i class="spin"></i>':'')+'</div>'+
    '<div class="cur-meta"><b>'+esc(title)+'</b><small>'+esc(desc)+'</small>'+(v&&v.from==='link'&&v.url?'<small class="cur-src" title="'+esc(v.url)+'">From '+esc((()=>{try{return new URL(v.url).hostname}catch(_){return 'a link'}})())+'</small>':'')+
    '<div class="cur-btns"><label class="btn primary sm">'+icon('upload',14)+' Upload<input type="file" accept="image/*" data-cur-file="'+k+'" hidden></label><button class="btn secondary sm" data-act="curLink" data-id="'+k+'">'+icon('link',14)+' Use a link</button>'+(v?'<button class="btn ghost sm danger" data-act="curClear" data-id="'+k+'">Remove</button>':'')+'</div></div></div>'}
function presetTile(id,c){const P=PRESETS[id],sel=!c.fancy&&c.preset===id;const im=k=>{const v=presetImg(id,k,28);return v?'<img src="'+v.url+'" alt="" width="'+Math.round(v.w*.9)+'" height="'+Math.round(v.h*.9)+'">':''};
  return '<button class="cur-pre'+(sel?' sel':'')+'" data-act="curPreset" data-v="'+id+'" aria-pressed="'+sel+'"><span class="cp-imgs">'+im('n')+im('p')+im('t')+'</span><b>'+esc(P.name)+'</b></button>'}
function sectionHtml(){const c=draft(),has=SLOTS.some(k=>c[k]),mode=c.fancy?'fancy':c.preset?'preset':c.on&&has?'pics':'none';
  return '<h2>Custom Cursor</h2><p class="muted">Pick a ready-made cursor, the Fancy Cursor, or use your own pictures. Every style has a Normal cursor, a Pointer (over links and buttons) and a Text cursor (where you type). It’s saved to your account so it follows you to other devices. Only you see it.</p>'+
    '<div class="srow cur-fancy"><div class="cur-fancy-l"><span class="fc-demo" aria-hidden="true"><i class="fc-ring"></i><i class="fc-dot"></i></span><div><b>Fancy Cursor</b><small>A gold dot (your real cursor, so it never lags) with a ring that glides after it, grows over buttons and links, squeezes when you click and turns into a slim bar over text boxes.</small></div></div><div class="sctl">'+ICH.ui.toggle(c.fancy,'curFancy','on')+'</div></div>'+
    '<h3>Presets</h3><div class="cur-pres">'+'<button class="cur-pre'+(mode==='none'?' sel':'')+'" data-act="curPreset" data-v="" aria-pressed="'+(mode==='none')+'"><span class="cp-imgs cp-none">'+icon('x',20)+'</span><b>Default</b></button>'+Object.keys(PRESETS).map(id=>presetTile(id,c)).join('')+'</div>'+
    '<h3>Your pictures</h3><div class="srow"><div><b>Use my pictures</b><small>Upload a picture or paste a link. For a see-through cursor use a PNG (or GIF / WebP) with a transparent background.</small></div><div class="sctl">'+ICH.ui.toggle(mode==='pics','curToggle','on')+'</div></div>'+
    '<div class="cur-slots">'+slotHtml('n',c,'Normal','Your cursor everywhere.')+slotHtml('p',c,'Pointer','Over links and buttons. Empty = your Normal one.')+slotHtml('x',c,'Text','Over text boxes, where you type. Empty = the normal text cursor.')+'</div>'+
    '<h3>Size</h3><p class="muted sm">Cursors stay small: '+MINS+' to '+MAXS+' px. Presets at the default ('+DEF_SIZE+') are the same size as the normal cursor. Over 32 px, Chrome may show the normal arrow right at the edge of the window.</p>'+
    '<div class="cur-size"><input type="range" id="curSize" min="'+MINS+'" max="'+MAXS+'" step="2" value="'+c.size+'" aria-label="Cursor size"><b id="curSizeV">'+c.size+' px</b></div>'+
    '<h3>Click point (your pictures)</h3><div class="opts">'+[['tl','Tip','The top-left corner clicks, like an arrow.'],['c','Centre','The middle clicks, like a crosshair.']].map(([v,l,d])=>'<button class="opt'+(c.hot===v?' sel':'')+'" data-act="curHot" data-v="'+v+'"><span><b>'+l+'</b><small>'+d+'</small></span><i class="radio"></i></button>').join('')+'</div>'+
    '<h3>Try it</h3><div class="cur-try"><span>Move your mouse around here.</span><button class="btn secondary sm" type="button" data-act="curTry">A button</button><input class="input sm" placeholder="A text box" aria-label="Test text box"></div>'}
if(ICH.settingsSections)ICH.settingsSections.cursor=sectionHtml;
function rerender(){if(ICH.route&&ICH.route.page==='settings')ICH.render()}
const rerender0=()=>{if(ICH.route&&ICH.route.page==='settings')ICH.render()};
async function useImage(k,get){if(busy)return;busy=k;rerender();
  try{const im=await get();const r=process(im);const c=draft();c[k]={src:r.src,from:get.from||'file'};if(get.url)c[k].url=get.url;c.on=true;c.fancy=false;c.preset='';save(c);
    ICH.toast(r.how==='clear'?'Cursor saved.':'Cursor saved. That picture has no transparent background, so it shows as a full square. Use a PNG with a transparent background for a cut-out cursor.','ok')}
  catch(e){ICH.toast((e&&e.message)||'Couldn’t use that picture.','err')}
  finally{busy=null;rerender()}}
document.addEventListener('change',e=>{const t=e.target;if(!t||!t.dataset||!t.dataset.curFile)return;const k=t.dataset.curFile==='p'?'p':t.dataset.curFile==='x'?'x':'n',f=t.files&&t.files[0];t.value='';try{t.blur()}catch(_){}if(!f)return;
  const get=()=>fromFile(f);get.from='file';useImage(k,get)});
document.addEventListener('input',e=>{const t=e.target;if(!t||t.id!=='curSize')return;const v=Math.max(MINS,Math.min(MAXS,+t.value||DEF_SIZE)),l=document.getElementById('curSizeV');if(l)l.textContent=v+' px';
  const c=draft();c.size=v;apply(c);document.querySelectorAll('.cur-prev img').forEach(im=>{im.style.maxWidth=im.style.maxHeight=v+'px'})});
document.addEventListener('change',e=>{const t=e.target;if(!t||t.id!=='curSize')return;const c=draft();c.size=Math.max(MINS,Math.min(MAXS,+t.value||DEF_SIZE));save(c);t.blur()});
A.curLink=async el=>{const k=el.dataset.id==='p'?'p':el.dataset.id==='x'?'x':'n';const v=await ICH.modal.prompt({title:'Use a picture from a link',label:'Link to a picture (PNG, JPG, GIF, WebP or SVG)',max:500,ok:'Use it'});if(!v)return;
  const u=String(v).trim(),get=()=>fromLink(u);get.from='link';get.url=/^https?:\/\//i.test(u)?u.slice(0,500):(/^data:/i.test(u)?'':('https://'+u).slice(0,500));if(!get.url){delete get.url}useImage(k,get)};
A.curClear=el=>{const k=el.dataset.id==='p'?'p':el.dataset.id==='x'?'x':'n',c=draft();c[k]=null;save(c);rerender()};
A.curToggle=()=>{const c=draft();if(!SLOTS.some(k=>c[k]))return ICH.toast('Upload a picture or use a link first.','err');const pics=c.on&&!c.fancy&&!c.preset;c.on=!pics;if(c.on){c.fancy=false;c.preset=''}save(c);rerender()};
A.curFancy=()=>{const c=draft();c.fancy=!c.fancy;if(c.fancy)c.preset='';save(c);rerender();ICH.toast(c.fancy?'Fancy Cursor on.':'Fancy Cursor off.','ok')};
A.curPreset=el=>{const v=el.dataset.v||'',c=draft();c.preset=PRESETS[v]?v:'';c.fancy=false;c.on=false;save(c);rerender();ICH.toast(c.preset?PRESETS[c.preset].name+' cursor on.':'Normal cursor back.','ok')};
A.curHot=el=>{const c=draft();c.hot=el.dataset.v==='c'?'c':'tl';save(c);rerender()};
A.curTry=()=>ICH.toast('Nice click.','ok');
ICH.Cursor={apply,load,process,fromLink,fromFile,harvest,Fancy,PRESETS,drawPreset};
})();
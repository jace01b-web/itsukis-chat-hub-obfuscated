/* js/features/cursors.js - v1.19.4 custom cursors (Settings > Custom Cursor).
 *  - any picture, uploaded or from a link on another site, becomes your mouse cursor (only you see it)
 *  - the background is removed automatically: the colour(s) around the edge are flood-filled away with soft edges
 *    (pictures that are already see-through are left alone), then the picture is trimmed and shrunk to 40 px at most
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
/* ---------------- config: this device's copy + your account (newest wins) ----------------
   v1.19.4: no database-rule changes needed. The two little cursor PNGs are uploaded with the same file storage chat
   attachments use (ich2/files), and your account setting (pref "cursor", like your appearance settings) only holds their
   file ids. This device keeps the pictures themselves, so the cursor shows instantly; another device downloads them once. */
const meId=()=>{try{return S()&&S().meId&&S().meId()}catch(_){return null}};
const lsKey=me=>'ich-cursor:'+me;
const FIDRX=/^[A-Za-z0-9_-]{16,32}$/;
const okSrc=v=>typeof v==='string'&&/^data:image\/png;base64,/.test(v)&&v.length<=20000;
function clean(c){c=c&&typeof c==='object'?c:{};const o={on:c.on!==false,size:Math.max(MINS,Math.min(MAXS,Math.round(+c.size||DEF_SIZE))),hot:c.hot==='c'?'c':'tl',t:+c.t||0,n:null,p:null,fancy:c.fancy===true};
  ['n','p'].forEach(k=>{const v=c[k];if(!v||typeof v!=='object')return;const src=okSrc(v.src)?v.src:null,fid=FIDRX.test(String(v.fid||''))?String(v.fid):null;if(!src&&!fid)return;
    o[k]={from:v.from==='link'?'link':'file'};if(src)o[k].src=src;if(fid)o[k].fid=fid;if(v.from==='link'&&typeof v.url==='string'&&/^https?:\/\//.test(v.url))o[k].url=v.url.slice(0,500)});return o}
const readLocal=me=>{try{const v=JSON.parse(localStorage.getItem(lsKey(me))||'null');return v&&typeof v==='object'?clean(v):null}catch(_){return null}};
const writeLocal=(me,c)=>{try{localStorage.setItem(lsKey(me),JSON.stringify(c))}catch(_){}};
const readAcct=()=>{try{const v=S().pref(KEY,null);return v&&typeof v==='object'?clean(v):null}catch(_){return null}};
/* the best copy right now: the newest of the two; pictures this device already has are reused by file id */
function load(){const me=meId();if(!me)return null;const L=readLocal(me),A=readAcct();if(!A)return L;if(!L||(A.t>L.t)){
    const c=clean(A);['n','p'].forEach(k=>{if(c[k]&&!c[k].src&&L&&L[k]&&L[k].fid===c[k].fid&&L[k].src)c[k].src=L[k].src});
    if(['n','p'].some(k=>c[k]&&!c[k].src))fetchMissing(me,c);return c}
  return L}
/* another device set it: download the pictures once (they're tiny), keep them here, show them */
let fetching=null;
function fetchMissing(me,c){const key=c.t+':'+(c.n&&c.n.fid)+':'+(c.p&&c.p.fid);if(fetching===key||!ICH.Files)return;fetching=key;
  Promise.all(['n','p'].map(async k=>{if(!c[k]||c[k].src||!c[k].fid)return;try{const u=await ICH.Files.url(c[k].fid);const buf=await (await fetch(u)).arrayBuffer();
      let bin='';const a=new Uint8Array(buf);for(let i=0;i<a.length;i+=0x8000)bin+=String.fromCharCode.apply(null,a.subarray(i,i+0x8000));const src='data:image/png;base64,'+btoa(bin);if(okSrc(src))c[k].src=src}catch(e){console.warn('[cursor] download',e&&e.message)}}))
  .then(()=>{fetching=null;if(meId()!==me)return;const A=readAcct();if(A&&A.t!==c.t)return;writeLocal(me,c);apply(c);rerender()})}
/* save: this device straight away, then your account (pictures uploaded first, the old ones deleted) */
let pushing=false,pushAgain=false,lastPushTry=0;
const pngBlob=src=>{const b=atob(src.slice(src.indexOf(',')+1)),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return new Blob([u],{type:'image/png'})};
async function push(){const me=meId();if(!me||!ICH.Files)return;if(pushing){pushAgain=true;return}pushing=true;lastPushTry=Date.now();
  try{let c=readLocal(me);if(!c)return;const A=readAcct();
    for(const k of ['n','p']){const v=c[k];if(v&&v.src&&!v.fid){v.fid=await ICH.Files.put(pngBlob(v.src),{name:'cursor-'+k+'.png'});const cur=readLocal(me);if(cur&&cur.t===c.t){cur[k]=Object.assign({},cur[k],{fid:v.fid});writeLocal(me,cur)}}}
    c=readLocal(me)||c;
    const out={on:c.on,size:c.size,hot:c.hot,t:c.t,fancy:!!c.fancy};['n','p'].forEach(k=>{if(c[k]&&c[k].fid){out[k]={fid:c[k].fid,from:c[k].from};if(c[k].url)out[k].url=c[k].url}});
    await S().setPref(KEY,out);
    const now=readAcct();if(!now||now.t!==c.t)throw new Error('not saved');
    /* pictures the account no longer uses */
    if(A)['n','p'].forEach(k=>{const old=A[k]&&A[k].fid;if(old&&old!==(out.n&&out.n.fid)&&old!==(out.p&&out.p.fid))try{ICH.Files.del(old)}catch(_){}})}
  catch(e){console.warn('[cursor] account save',e&&e.message);if(ICH.MODE==='online'&&!warned){warned=true;ICH.toast('Your cursor is saved on this device. It’ll be saved to your account when the connection is back.','err')}}
  finally{pushing=false;if(pushAgain){pushAgain=false;push()}}}
let warned=false;
function save(cfg){const me=meId();if(!me)return;const c=clean(cfg);c.t=Date.now();writeLocal(me,c);apply(c);push()}
/* ---------------- the picture: load, remove the background, trim, shrink ---------------- */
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
/* the colours around the edge are the background: flood-fill them away from the edges, with soft (anti-aliased) borders */
function removeBg(img,w,h){const a=img.data;const border=[];let clear=0;
  const add=i=>{border.push(i);if(a[i*4+3]<200)clear++};for(let x=0;x<w;x++){add(x);if(h>1)add((h-1)*w+x)}for(let y=1;y<h-1;y++){add(y*w);if(w>1)add(y*w+w-1)}
  if(clear/border.length>0.25)return 'kept';/* already see-through */
  const bins=new Map();border.forEach(i=>{const p=i*4,k=((a[p]>>4)<<8)|((a[p+1]>>4)<<4)|(a[p+2]>>4);let b=bins.get(k);if(!b)bins.set(k,b={n:0,r:0,g:0,b:0});b.n++;b.r+=a[p];b.g+=a[p+1];b.b+=a[p+2]});
  const cands=[...bins.values()].sort((x,y)=>y.n-x.n).slice(0,8).map(b=>[b.r/b.n,b.g/b.n,b.b/b.n]);
  const T=44,T2=T*T,near=(p,c)=>{const dr=a[p]-c[0],dg=a[p+1]-c[1],db=a[p+2]-c[2];return dr*dr+dg*dg+db*db};
  const bgs=[];let covered=new Set();
  for(const c of cands){if(bgs.length>=3)break;if(bgs.some(b=>(b[0]-c[0])**2+(b[1]-c[1])**2+(b[2]-c[2])**2<T2))continue;
    const got=border.filter(i=>!covered.has(i)&&near(i*4,c)<T2);if(got.length/border.length<(bgs.length?0.12:0.2))continue;bgs.push(c);got.forEach(i=>covered.add(i))}
  if(!bgs.length||covered.size/border.length<0.45)return 'none';/* no clear background (a photo that fills the frame) */
  const dmin=p=>{let m=1e9;for(const c of bgs){const d=near(p,c);if(d<m)m=d}return m};
  const N=w*h,bg=new Uint8Array(N),q=new Int32Array(N);let qh=0,qt=0;
  border.forEach(i=>{if(!bg[i]&&(a[i*4+3]<20||dmin(i*4)<T2)){bg[i]=1;q[qt++]=i}});
  while(qh<qt){const i=q[qh++],x=i%w,y=(i-x)/w;const nb=[x>0?i-1:-1,x<w-1?i+1:-1,y>0?i-w:-1,y<h-1?i+w:-1];
    for(const j of nb){if(j<0||bg[j])continue;if(a[j*4+3]<20||dmin(j*4)<T2){bg[j]=1;q[qt++]=j}}}
  for(let i=0;i<N;i++)if(bg[i])a[i*4+3]=0;
  /* soften the edge: pixels next to the removed area that are close to the background colour fade out */
  for(let i=0;i<N;i++){if(bg[i])continue;const x=i%w,y=(i-x)/w;if(!((x>0&&bg[i-1])||(x<w-1&&bg[i+1])||(y>0&&bg[i-w])||(y<h-1&&bg[i+w])))continue;
    const p=i*4,d=Math.sqrt(dmin(p));if(d>=T*2.2)continue;const al=Math.max(0,Math.min(1,(d-T)/(T*1.2)));
    if(al<1){let best=bgs[0],bd=1e9;for(const c of bgs){const dd=near(p,c);if(dd<bd){bd=dd;best=c}}
      if(al>0.05)for(let k=0;k<3;k++)a[p+k]=Math.max(0,Math.min(255,Math.round((a[p+k]-best[k]*(1-al))/al)));a[p+3]=Math.round(a[p+3]*al)}}
  return 'removed'}
function process(im){const W=im.naturalWidth||im.width,H=im.naturalHeight||im.height;if(!W||!H)throw new Error('That picture is empty.');
  const k=Math.min(1,256/Math.max(W,H)),w=Math.max(1,Math.round(W*k)),h=Math.max(1,Math.round(H*k));
  const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d',{willReadFrequently:true});x.imageSmoothingQuality='high';x.drawImage(im,0,0,w,h);
  const d=x.getImageData(0,0,w,h);const how=removeBg(d,w,h);x.putImageData(d,0,0);
  let x0=w,y0=h,x1=-1,y1=-1;const a=d.data;for(let y=0;y<h;y++)for(let xx=0;xx<w;xx++){if(a[(y*w+xx)*4+3]>12){if(xx<x0)x0=xx;if(xx>x1)x1=xx;if(y<y0)y0=y;if(y>y1)y1=y}}
  if(x1<0)throw new Error('Nothing was left after removing the background. Try a picture with a clearer subject.');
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
   Lag-free on purpose: two fixed elements moved with transform only (no layout, no paint of the page), a frame loop
   that runs only while the ring is still catching up, and the hover check is done on mouseover (not every move).
   Over text boxes and resize handles you get the normal cursor; touch screens and away mode leave it alone. */
const FANCY_CSS_ID='ichFancyCss';
const Fancy=(()=>{let on=false,root=null,dot=null,ring=null,x=-99,y=-99,rx=-99,ry=-99,raf=0,shown=false,ptr=false,down=false,native=false,sel=null,selAt=0;
  const fine=()=>{try{return matchMedia('(pointer:fine)').matches}catch(_){return true}};
  const TXT='textarea,input:not([type]),input[type="text"],input[type="search"],input[type="email"],input[type="password"],input[type="url"],input[type="number"],input[type="tel"],[contenteditable=""],[contenteditable="true"],[contenteditable="true"] *,iframe,select';
  function css(){return ':root:root:root:root,:root:root:root:root *{cursor:none!important}\n:root:root:root:root:root :where('+TXT+'){cursor:auto!important}\n:root:root:root:root:root :where(textarea,input:not([type]),input[type="text"],input[type="search"],input[type="email"],input[type="password"],input[type="url"],input[type="number"],input[type="tel"],[contenteditable=""],[contenteditable="true"],[contenteditable="true"] *){cursor:text!important}\n'}
  function ptrSel(){if(!sel||Date.now()-selAt>30000){try{sel=harvest().ptr.join(',')}catch(_){sel='a[href],button,[role="button"],[data-act]'}selAt=Date.now()}return sel}
  function build(){root=document.createElement('div');root.id='ichFancy';root.setAttribute('aria-hidden','true');root.innerHTML='<i class="fc-ring"></i><i class="fc-dot"></i>';ring=root.firstChild;dot=root.lastChild;document.body.appendChild(root)}
  function cls(){if(!root)return;root.classList.toggle('show',shown&&!native);root.classList.toggle('ptr',ptr);root.classList.toggle('down',down)}
  function frame(){raf=0;rx+=(x-rx)*.22;ry+=(y-ry)*.22;if(Math.abs(x-rx)<.15&&Math.abs(y-ry)<.15){rx=x;ry=y}
    ring.style.transform='translate3d('+rx+'px,'+ry+'px,0)';if(rx!==x||ry!==y)raf=requestAnimationFrame(frame)}
  function move(e){if(e.pointerType&&e.pointerType!=='mouse')return;x=e.clientX;y=e.clientY;dot.style.transform='translate3d('+x+'px,'+y+'px,0)';
    if(!shown){shown=true;rx=x;ry=y;cls()}if(!raf&&!ICH.away)raf=requestAnimationFrame(frame)}
  function over(e){const t=e.target;if(!(t instanceof Element))return;const n=!!t.closest(TXT),p=!n&&!!t.closest(ptrSel());if(n!==native||p!==ptr){native=n;ptr=p;cls()}}
  function out(e){const X=e.clientX,Y=e.clientY;if(X>0&&Y>0&&X<innerWidth-1&&Y<innerHeight-1)return;shown=false;cls()}/* only when the mouse really left the window (Chrome also fires this when the page redraws under the mouse) */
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
function apply(cfg){const n=++applyN;cfg=cfg===undefined?load():cfg;
  if(cfg&&cfg.fancy){clearCss();Fancy.on();return Promise.resolve()}Fancy.off();
  if(!cfg||!cfg.on||!((cfg.n&&cfg.n.src)||(cfg.p&&cfg.p.src))){clearCss();return Promise.resolve()}
  return Promise.all([cfg.n&&cfg.n.src?atSize(cfg.n.src,cfg.size):null,cfg.p&&cfg.p.src?atSize(cfg.p.src,cfg.size):null]).then(([N,P])=>{if(n!==applyN)return;
    const hot=v=>cfg.hot==='c'?Math.floor(v.w/2)+' '+Math.floor(v.h/2):'0 0',cur=(v,fb)=>'url("'+v.url+'") '+hot(v)+','+fb+'!important';
    const H=harvest();let css='';
    if(N)css+=':root,:root *{cursor:'+cur(N,'auto')+'}\n';
    const pv=P||N;if(pv)css+=':root:root :where('+H.ptr.join(',')+'){cursor:'+cur(pv,'pointer')+'}\n';
    Object.keys(H.keep).forEach(c=>{css+=':root:root:root :where('+[...new Set(H.keep[c])].join(',')+'){cursor:'+c+'!important}\n'});
    css+=':root:root:root:root :where(textarea,input:not([type]),input[type="text"],input[type="search"],input[type="email"],input[type="password"],input[type="url"],input[type="number"],input[type="tel"],[contenteditable=""],[contenteditable="true"],[contenteditable="true"] *){cursor:text!important}\n';
    let el=document.getElementById(CSS_ID);if(!el){el=document.createElement('style');el.id=CSS_ID;document.head.appendChild(el)}if(el.textContent!==css)el.textContent=css}).catch(e=>console.warn('[cursor]',e))}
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
function sectionHtml(){const c=draft(),has=!!(c.n||c.p);
  return '<h2>Custom Cursor</h2><p class="muted">Use any picture as your mouse cursor: upload one, or paste a link to a picture on another site. The background is removed for you, and it’s saved to your account so it follows you to other devices. Only you see it.</p>'+
    '<div class="srow"><div><b>Use my custom cursor</b><small>Turn it off to get the normal cursor back. Your pictures are kept.</small></div><div class="sctl">'+ICH.ui.toggle(c.on&&has,'curToggle','on')+'</div></div>'+
    '<div class="srow cur-fancy"><div class="cur-fancy-l"><span class="fc-demo" aria-hidden="true"><i class="fc-ring"></i><i class="fc-dot"></i></span><div><b>Fancy Cursor</b><small>A small gold dot with a ring that glides after it and grows over buttons and links. While it’s on, it’s used instead of your pictures.</small></div></div><div class="sctl">'+ICH.ui.toggle(c.fancy,'curFancy','on')+'</div></div>'+
    '<h3>Pictures</h3><div class="cur-slots">'+slotHtml('n',c,'Normal','Your cursor everywhere.')+slotHtml('p',c,'Pointer','Over links and buttons. Empty = your Normal one.')+'</div>'+
    '<h3>Size</h3><p class="muted sm">Cursors stay small: '+MINS+' to '+MAXS+' px. Over 32 px, Chrome may show the normal arrow right at the edge of the window.</p>'+
    '<div class="cur-size"><input type="range" id="curSize" min="'+MINS+'" max="'+MAXS+'" step="2" value="'+c.size+'" aria-label="Cursor size"><b id="curSizeV">'+c.size+' px</b></div>'+
    '<h3>Click point</h3><div class="opts">'+[['tl','Tip','The top-left corner clicks, like an arrow.'],['c','Centre','The middle clicks, like a crosshair.']].map(([v,l,d])=>'<button class="opt'+(c.hot===v?' sel':'')+'" data-act="curHot" data-v="'+v+'"><span><b>'+l+'</b><small>'+d+'</small></span><i class="radio"></i></button>').join('')+'</div>'+
    '<h3>Try it</h3><div class="cur-try"><span>Move your mouse around here.</span><button class="btn secondary sm" type="button" data-act="curTry">A button</button><input class="input sm" placeholder="A text box" aria-label="Test text box"></div>'}
if(ICH.settingsSections)ICH.settingsSections.cursor=sectionHtml;
function rerender(){if(ICH.route&&ICH.route.page==='settings')ICH.render()}
const rerender0=()=>{if(ICH.route&&ICH.route.page==='settings')ICH.render()};
async function useImage(k,get){if(busy)return;busy=k;rerender();
  try{const im=await get();const r=process(im);const c=draft();c[k]={src:r.src,from:get.from||'file'};if(get.url)c[k].url=get.url;c.on=true;save(c);
    ICH.toast(r.how==='removed'?'Background removed. Cursor saved.':r.how==='kept'?'Cursor saved (that picture was already see-through).':'Cursor saved. We couldn’t find a plain background to remove in that picture.','ok')}
  catch(e){ICH.toast((e&&e.message)||'Couldn’t use that picture.','err')}
  finally{busy=null;rerender()}}
document.addEventListener('change',e=>{const t=e.target;if(!t||!t.dataset||!t.dataset.curFile)return;const k=t.dataset.curFile==='p'?'p':'n',f=t.files&&t.files[0];t.value='';try{t.blur()}catch(_){}if(!f)return;
  const get=()=>fromFile(f);get.from='file';useImage(k,get)});
document.addEventListener('input',e=>{const t=e.target;if(!t||t.id!=='curSize')return;const v=Math.max(MINS,Math.min(MAXS,+t.value||DEF_SIZE)),l=document.getElementById('curSizeV');if(l)l.textContent=v+' px';
  const c=draft();c.size=v;apply(c);document.querySelectorAll('.cur-prev img').forEach(im=>{im.style.maxWidth=im.style.maxHeight=v+'px'})});
document.addEventListener('change',e=>{const t=e.target;if(!t||t.id!=='curSize')return;const c=draft();c.size=Math.max(MINS,Math.min(MAXS,+t.value||DEF_SIZE));save(c);t.blur()});
A.curLink=async el=>{const k=el.dataset.id==='p'?'p':'n';const v=await ICH.modal.prompt({title:'Use a picture from a link',label:'Link to a picture (PNG, JPG, GIF, WebP or SVG)',max:500,ok:'Use it'});if(!v)return;
  const u=String(v).trim(),get=()=>fromLink(u);get.from='link';get.url=/^https?:\/\//i.test(u)?u.slice(0,500):(/^data:/i.test(u)?'':('https://'+u).slice(0,500));if(!get.url){delete get.url}useImage(k,get)};
A.curClear=el=>{const k=el.dataset.id==='p'?'p':'n',c=draft();c[k]=null;save(c);rerender()};
A.curToggle=()=>{const c=draft();if(!(c.n||c.p))return ICH.toast('Upload a picture or use a link first.','err');c.on=!c.on;save(c);rerender()};
A.curFancy=()=>{const c=draft();c.fancy=!c.fancy;save(c);rerender();ICH.toast(c.fancy?'Fancy Cursor on.':'Fancy Cursor off.','ok')};
A.curHot=el=>{const c=draft();c.hot=el.dataset.v==='c'?'c':'tl';save(c);rerender()};
A.curTry=()=>ICH.toast('Nice click.','ok');
ICH.Cursor={apply,load,process,removeBg,fromLink,fromFile,harvest,Fancy};
})();
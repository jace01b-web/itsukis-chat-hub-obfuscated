/* js/features/safety.js - v1.11 sensitive-image blur.
 *
 * Every picture is checked before anyone has to look at it:
 *   - the SENDER's page checks its own pictures before they are sent and stores the verdict on the message
 *     (messages/<key>/<id>/scan = "c,n" - c clean, n nudity/sexual, d other sensitive), so other people don't have to
 *   - pictures without a verdict (sent from an old build or the old site) are checked by the viewer's page, one at a time,
 *     and the answer is remembered on this device
 *   - the author or ICH staff can mark any message's pictures as sensitive (ich2/flags/<key>/<id>)
 *   - a message whose text talks about drugs, gore or nudity gets its pictures blurred as well
 * Blurred pictures show "Sensitive content - Click to show". Settings > Data & Privacy > "Blur sensitive media" turns it off.
 *
 * v1.24.0: far fewer wrong marks, and it looks harder. The old check looked at each picture once, squashed square, with NSFWJS's
 * smallest model: on 1,000 ordinary photos it called 50 of them nudity (a robin, a basketball, a spaniel...). Now:
 *   - the mid-sized model (5.7 MB instead of 3.6), with the new rules below: about 2 in 100 ordinary photos wrong instead of 5
 *   - the whole picture AND square pieces of it are checked, so something small or off to one side in a tall / wide picture counts
 *   - GIFs and videos are checked at up to 5 moments, not just the first frame
 *   - words like "gun", "lean" or "weed" in a message don't blur its pictures any more; only sexual words and gore do
 *   - marks made by older versions are checked again by your page before a picture is hidden or shown
 *   - staff can press "Mark as Safe" when it's still wrong (ich2/flags = 'c')
 *
 * The checker is NSFWJS (MobileNet v2 mid, downloaded once from jsDelivr when the first picture needs it). It is good at
 * nudity and sexual images; it can't recognise drugs or weapons in a picture, which is what the text check and the
 * "Mark as sensitive" button are for. It runs entirely in the browser: pictures are never uploaded anywhere for this. */
(function(){
'use strict';
const ICH=window.ICH;const S=()=>ICH.Store,A=ICH.actions,{esc}=ICH,icon=ICH.icon;
const TF='https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js';
const MODEL='https://cdn.jsdelivr.net/npm/nsfwjs@4.4.0/dist/models/mobilenet_v2_mid/',SHARDS=['group1-shard1of2','group1-shard2of2'];
const CUT=Date.UTC(2026,11,23,12);/* messages from before this carry the old check's marks */
const ONLINE=ICH.MODE==='online';
let modelP=null,model=null,dead=false;
function script(src){return new Promise((res,rej)=>{const s=document.createElement('script');s.src=src;s.async=true;s.crossOrigin='anonymous';s.setAttribute('data-ich','safety');
  s.onload=()=>res();s.onerror=()=>rej(new Error('could not load '+src));document.head.appendChild(s)})}
function load(){if(modelP)return modelP;
  modelP=(async()=>{
    if(!window.tf)await script(TF);
    const tf=window.tf;if(!tf||!tf.loadLayersModel)throw new Error('tfjs missing');
    const hadModel=Object.prototype.hasOwnProperty.call(window,'model'),prev=window.model;
    await script(MODEL+'model.min.js');const mj=window.model;
    const b64=[];for(const f of SHARDS){await script(MODEL+f+'.min.js');const k=f.replace('-','_');b64.push(window[k]);try{delete window[k]}catch(_){window[k]=undefined}}
    if(hadModel)window.model=prev;else{try{delete window.model}catch(_){window.model=undefined}}
    if(!mj||!mj.modelTopology||b64.some(x=>typeof x!=='string'))throw new Error('model files missing');
    const specs=[];(mj.weightsManifest||[]).forEach(g=>specs.push.apply(specs,g.weights||[]));
    const bins=b64.map(x=>atob(x)),buf=new Uint8Array(bins.reduce((a,x)=>a+x.length,0));let at=0;for(const bin of bins)for(let i=0;i<bin.length;i++)buf[at++]=bin.charCodeAt(i);
    try{await tf.setBackend('webgl')}catch(_){}try{await tf.ready()}catch(_){await tf.setBackend('cpu');await tf.ready()}
    const m=await tf.loadGraphModel({load:async()=>({modelTopology:mj.modelTopology,format:mj.format,generatedBy:mj.generatedBy,convertedBy:mj.convertedBy,weightSpecs:specs,weightData:buf.buffer})});
    tf.tidy(()=>m.predict(tf.zeros([1,224,224,3])));model=m;return m})();
  modelP.catch(e=>{dead=true;console.warn('[safety] image checker unavailable:',e&&e.message)});
  return modelP}
/* v1.19: the checker runs in a background worker, so loading TensorFlow + the model and checking pictures never freezes
   the page (attaching a picture used to lag, badly on Chromebooks). If a worker can't start, the old in-page path runs. */
const WSRC="self.window=self;let m=null;"+
 "async function boot(TF,MODEL){importScripts(TF);const tf=self.tf;importScripts(MODEL+'model.min.js');const mj=self.model;const b64=[];for(const f of ['group1-shard1of2','group1-shard2of2']){importScripts(MODEL+f+'.min.js');b64.push(self[f.replace('-','_')])}"+
 "if(!mj||!mj.modelTopology||b64.some(x=>typeof x!=='string'))throw new Error('model files missing');const specs=[];(mj.weightsManifest||[]).forEach(g=>specs.push.apply(specs,g.weights||[]));"+
 "const bins=b64.map(x=>atob(x)),buf=new Uint8Array(bins.reduce((a,x)=>a+x.length,0));let at=0;for(const bin of bins)for(let i=0;i<bin.length;i++)buf[at++]=bin.charCodeAt(i);"+
 "try{await tf.setBackend('webgl');await tf.ready()}catch(_){await tf.setBackend('cpu');await tf.ready()}"+
 "m=await tf.loadGraphModel({load:async()=>({modelTopology:mj.modelTopology,format:mj.format,generatedBy:mj.generatedBy,convertedBy:mj.convertedBy,weightSpecs:specs,weightData:buf.buffer})});"+
 "tf.tidy(()=>m.predict(tf.zeros([1,224,224,3])))}"+
 "onmessage=async e=>{const d=e.data;try{if(d.boot){await boot(d.TF,d.MODEL);postMessage({id:d.id,ok:1});return}"+
 "const tf=self.tf,img=new ImageData(new Uint8ClampedArray(d.px),224,224);const out=tf.tidy(()=>m.predict(tf.browser.fromPixels(img).toFloat().div(255).reshape([1,224,224,3])));"+
 "const p=await out.data();out.dispose();postMessage({id:d.id,p:Array.from(p)})}catch(err){postMessage({id:d.id,err:String(err&&err.message||err)})}};";
let wk=null,wkP=null,wkN=0;const wkCb=new Map();
function wcall(msg,tr){return new Promise((res,rej)=>{const id=++wkN;wkCb.set(id,{res,rej});msg.id=id;wk.postMessage(msg,tr||[])})}
function wload(){if(wkP)return wkP;wkP=(async()=>{if(typeof Worker==='undefined'||typeof ImageData==='undefined')throw new Error('no workers');
    const url=URL.createObjectURL(new Blob([WSRC],{type:'text/javascript'}));wk=new Worker(url);
    wk.onmessage=e=>{const d=e.data,c=wkCb.get(d.id);if(!c)return;wkCb.delete(d.id);d.err?c.rej(new Error(d.err)):c.res(d)};
    wk.onerror=e=>{wkCb.forEach(c=>c.rej(new Error('worker')));wkCb.clear()};
    await wcall({boot:1,TF,MODEL});return wk})();
  wkP.catch(e=>{console.warn('[safety] background checker unavailable, using the page:',e&&e.message);try{wk&&wk.terminate()}catch(_){}wk=null});return wkP}
/* the parts of a picture to look at: all of it, then 2-3 square pieces along its long side (a square one: its middle) */
function partsOf(w,h){const s=Math.min(w,h),long=Math.max(w,h),out=[[0,0,w,h]];if(s<8)return out;
  if(long/s>1.05){const n=long/s>1.8?3:2;for(let i=0;i<n;i++){const o=(long-s)*i/(n-1);out.push(w>h?[o,0,s,s]:[0,o,s,s])}}else{const c=s*.7;out.push([(w-c)/2,(h-c)/2,c,c])}return out}
const sizeOf=im=>[im.naturalWidth||im.videoWidth||im.displayWidth||im.width||0,im.naturalHeight||im.videoHeight||im.displayHeight||im.height||0];
let cvs=null;function px224(im,r){if(!cvs){cvs=document.createElement('canvas');cvs.width=cvs.height=224}const g=cvs.getContext('2d',{willReadFrequently:true});g.imageSmoothingQuality='high';g.fillStyle='#fff';g.fillRect(0,0,224,224);g.drawImage(im,r[0],r[1],r[2],r[3],0,0,224,224);return g.getImageData(0,0,224,224)}
/* p = [drawing, hentai, neutral, porn, sexy]. "x" = explicit score of one part. Marked when: the whole picture looks explicit; or
   two of its pieces do; or one part clearly does; or it's mostly sexual with a good share explicit. A swimsuit alone isn't. */
const ex=p=>p[1]+p[3];
const verdictOf=ps=>{const x=ps.map(ex);return x[0]>=.65||x.slice(1).filter(v=>v>=.65).length>=2||x.some(v=>v>=.88)||ps.some(p=>ex(p)>=.3&&ex(p)+p[4]>=.8)?'n':'c'};
function imgOf(src){return new Promise((res,rej)=>{const im=new Image();if(!/^data:|^blob:/.test(src))im.crossOrigin='anonymous';im.decoding='async';im.onload=()=>res(im);im.onerror=()=>rej(new Error('image'));im.src=src})}
async function scores(id){
  let w=null;try{w=await wload()}catch(_){}
  if(w){const r=await wcall({px:id.data.buffer},[id.data.buffer]);model=model||true;return r.p}
  const m=await load(),tf=window.tf,out=tf.tidy(()=>m.predict(tf.browser.fromPixels(id).toFloat().div(255).reshape([1,224,224,3])));const p=await out.data();out.dispose();return Array.from(p)}
/* one picture (an address, an <img>, a canvas or a video frame) -> 'c' clean | 'n' nudity / sexual */
async function check(src){const im=typeof src==='string'?await imgOf(src):src,[w,h]=sizeOf(im);if(!w||!h)throw new Error('image');
  const ps=[];for(const r of partsOf(w,h)){ps.push(await scores(px224(im,r)));if(ps.length===1&&ex(ps[0])+ps[0][4]<.005)break;/* plainly fine */if(verdictOf(ps)==='n')return 'n'}
  return verdictOf(ps)}
/* up to 5 moments of a GIF or video, as small canvases */
const small=(im,w,h)=>{const k=Math.min(1,448/Math.max(w,h)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(w*k));c.height=Math.max(1,Math.round(h*k));c.getContext('2d').drawImage(im,0,0,c.width,c.height);return c};
const blobOf=async url=>(await fetch(url)).blob();
async function gifFrames(url,n){if(typeof ImageDecoder==='undefined'){const im=await imgOf(url),[w,h]=sizeOf(im);return [small(im,w,h)]}
  const b=await blobOf(url),d=new ImageDecoder({data:await b.arrayBuffer(),type:'image/gif'});try{await d.tracks.ready;await d.completed;const cnt=d.tracks.selectedTrack.frameCount||1,k=Math.min(n,cnt),out=[];
    for(let i=0;i<k;i++){const r=await d.decode({frameIndex:Math.floor(i*cnt/k)}),f=r.image;out.push(small(f,f.displayWidth,f.displayHeight));f.close()}return out}finally{d.close()}}
function videoFrames(url,n){return new Promise((res,rej)=>{const v=document.createElement('video'),out=[];v.muted=true;v.playsInline=true;v.preload='auto';let i=0,done=false;const fin=()=>{if(done)return;done=true;clearTimeout(t);v.removeAttribute('src');try{v.load()}catch(_){}out.length?res(out):rej(new Error('video'))},t=setTimeout(fin,10000);
    const next=()=>{if(i>=n)return fin();const d=isFinite(v.duration)?v.duration:1;v.currentTime=Math.min(d*(i+.5)/n,Math.max(0,d-.05));i++};
    v.onloadeddata=next;v.onseeked=()=>{try{if(v.videoWidth)out.push(small(v,v.videoWidth,v.videoHeight))}catch(_){}next()};v.onerror=fin;v.src=url})}
/* a GIF / video: marked when one moment clearly is, or two moments are */
async function checkMoving(kind,url){const fr=await(kind==='gif'?gifFrames(url,5):videoFrames(url,5));let hits=0;for(const c of fr){const ps=[],all=partsOf(c.width,c.height);/* the whole frame and its middle: enough over several moments, and much quicker */for(const r of all.length>3?[all[0],all[2]]:all.slice(0,2)){ps.push(await scores(px224(c,r)));if(ps.length===1&&ex(ps[0])+ps[0][4]<.005)break}
    if(verdictOf(ps)==='n'){if(ps.some(p=>ex(p)>=.88)||fr.length===1||++hits>=2)return 'n'}}return 'c'}
/* words that make a message's pictures sensitive even when the checker says they're fine */
const WORDS=/(?<!\bnot |\bisn['\u2019]t |\bno )\b(nsfw|nudes?|naked pics?|porn\w*|hentai|onlyfans|gore|gory|self[- ]?harm)\b/i;
const sensitiveText=t=>WORDS.test(String(t||''));
/* the sender: check pictures before sending. Resolves to "c,n,..." or null (couldn't check: the viewers will). */
async function scanList(srcs,text){if(!srcs||!srcs.length)return null;const words=sensitiveText(text);
  try{const work=(async()=>{const r=[];for(const s of srcs.slice(0,10)){const v=await check(s);r.push(v==='c'&&words?'d':v)}return r.join(',')})();
    return await Promise.race([work,new Promise(r=>setTimeout(()=>r(null),model?9000:20000))])}catch(_){return words?srcs.slice(0,10).map(()=>'d').join(','):null}}
/* GIFs and videos picked in the composer: list of {type, url, thumb} -> 'c,n,...' ('' = couldn't check) */
async function scanMoving(list,text){const words=sensitiveText(text),out=list.map(()=>words?'d':'');
  const work=(async()=>{for(let i=0;i<list.length;i++){const a=list[i];let v='';try{v=await checkMoving(a.type,a.url)}catch(_){if(a.thumb)try{v=await check(a.thumb)}catch(__){}}out[i]=v==='c'&&words?'d':v||out[i]}})().catch(()=>{});
  await Promise.race([work,new Promise(r=>setTimeout(r,model?20000:30000))]);return out.join(',')}
/* ---------- viewer side ---------- */
const CK='ich_imgscan_v2';try{localStorage.removeItem('ich_imgscan_v1')}catch(_){}
const cache=(()=>{try{return JSON.parse(localStorage.getItem(CK)||'{}')||{}}catch(_){return {}}})();
let saveT=0;const save=()=>{clearTimeout(saveT);saveT=setTimeout(()=>{const k=Object.keys(cache);if(k.length>3000)k.slice(0,k.length-2500).forEach(x=>delete cache[x]);try{localStorage.setItem(CK,JSON.stringify(cache))}catch(_){}},1500)};
const tmp=new Map(),shown=new Set(),queue=[],queued=new Set();let busy=false,redrawT=0;
const redraw=()=>{if(redrawT)return;redrawT=setTimeout(()=>{redrawT=0;ICH.refresh&&ICH.refresh(['messages'])},250)};
async function pump(){if(busy)return;busy=true;
  while(queue.length){const [key,src,moving,old]=queue.shift();try{const v=moving?await moving():await check(src);if(v)cache[key]=v}catch(_){/* couldn't look: keep the old mark this time, ask again next visit */const v=old||'c';tmp.set(key,dead?old||'?':v)}save();redraw();
    await new Promise(r=>(window.requestIdleCallback||setTimeout)(r,{timeout:400}))}
  busy=false}
const blurOn=()=>{try{return S().pref('privacy.blur',true)!==false}catch(_){return true}};
/* 'ok' | 'pending' | 'nsfw' */
const ask=(key,src,moving,old,front)=>{if(queued.has(key))return;queued.add(key);const x=[key,src,moving,old];front?queue.unshift(x):queue.push(x);setTimeout(pump,0)};
const lite=()=>{try{return !!(ICH.isLite&&ICH.isLite())}catch(_){return false}};
function state(m,i,src){if(!m||!blurOn())return 'ok';const key=m.id+':'+i;if(shown.has(key)||m.flag==='c')return 'ok';
  if(m.flag==='n'||m.flag==='d')return 'nsfw';if(sensitiveText(m.text))return 'nsfw';
  const sc=typeof m.scan==='string'?m.scan.split(',')[i]:null,old=m.at<CUT&&!dead,c=cache[key]||tmp.get(key);
  if(sc&&!old)return sc==='c'?'ok':'nsfw';
  if(c)return c==='n'||c==='d'?'nsfw':'ok';
  if(sc){/* an older version's mark: look again. Hidden ones stay hidden meanwhile, shown ones stay shown. */const bad=sc!=='c';if(bad||!lite())ask(key,src,null,bad?'n':'c',bad);return bad?'pending':'ok'}
  if(dead||m.failed||m.local)return 'ok';
  ask(key,src);return 'pending'}
/* the same for an uploaded GIF or video (a.sv = the sender's mark): true = hide it */
function movingBad(m,idx,a){if(m.flag==='c')return false;if(m.flag==='n'||m.flag==='d'||sensitiveText(m.text))return true;const key=m.id+':f'+idx,old=m.at<CUT&&!dead,sc=a.sv||'',c=cache[key]||tmp.get(key);
  if(sc&&!old)return sc!=='c';if(c)return c==='n'||c==='d';const bad=sc==='n'||sc==='d',F=ICH.Files;if(dead||!F||!a.fid)return bad;
  /* a hidden one is only looked at if that's cheap (a video's still, or a GIF under 4 MB); a shown one once it's loaded here */
  const u=F.cachedUrl(a.fid);
  if(a.type==='video'){if(bad||!sc)ask(key,null,async()=>{const u2=F.cachedUrl(a.fid);if(u2)return checkMoving('video',u2);const mt=await F.meta(a.fid);if(!mt||!mt.p)return bad?'n':'';return check(mt.p)},bad?'n':'c',bad)}
  else if(u||bad&&(+a.size||9e9)<4e6)ask(key,null,async()=>checkMoving('gif',u||await F.url(a.fid)),bad?'n':'c',bad);
  return bad}
A.unblur=el=>{const mid=el.dataset.mid,i=el.dataset.i;if(el.classList.contains('sens-pending'))return;shown.add(mid+':'+i);el.classList.remove('sens','sens-nsfw');el.dataset.act='lightbox';const c=el.querySelector('.sens-cover');if(c)c.remove()};
/* ---------- "Mark as sensitive" (author, ICH staff, or server staff with Manage Messages) ---------- */
function mayFlag(m){const me=S().meId();if(!m||m.sys||m.failed)return false;if(m.authorId===me)return true;const sid=S().channelServerId(m.chId);
  if(sid===((ICH.CONFIG||{}).OFFICIAL_SERVER||'ich'))return !!(ICH.ichRole&&ICH.ichRole(me));return !!(sid&&S().can(sid,me,'manageMessages'))}
const isStaffFor=m=>{const me=S().meId(),sid=S().channelServerId(m.chId);if(!sid)return false;if(sid===((ICH.CONFIG||{}).OFFICIAL_SERVER||'ich'))return !!(ICH.ichRole&&ICH.ichRole(me));const s=S().server(sid);return !!(s&&String(s.ownerId)===String(me))||S().can(sid,me,'manageMessages')};
async function setFlag(m,v){if(!ONLINE){ICH.IDB.put('messages',Object.assign({},m,{flag:v}));return}
  try{await ICH.Remote.update({['ich2/flags/'+m.chId+'/'+m.id]:v});ICH.toast(v==='c'?'Marked as safe. Its pictures show normally for everyone.':v?'Marked as sensitive. Its pictures are blurred for everyone.':'Mark removed','ok')}
  catch(e){ICH.toast(/denied/i.test(e&&e.message||'')?'The database refused that.':'Couldn’t change it','err')}}
if(ICH.ctx&&ICH.ctx.msg){const _m=ICH.ctx.msg;ICH.ctx.msg=function(id,e,el){const m=ICH.IDB.get('messages',id);
  const hasImg=m&&((m.attach||[]).some(a=>a.type==='image'||a.type==='gif'||a.type==='video')||!!(ICH.Embeds&&ICH.Embeds.hasMedia(m)));/* v1.17: link embeds too */
  if(!hasImg||!mayFlag(m))return _m.apply(this,arguments);
  const _open=ICH.menu.open;ICH.menu.open=function(items,x,y,cls){ICH.menu.open=_open;const bad=m.flag==='n'||m.flag==='d',add=[{sep:1},bad?{label:'Unmark as Sensitive',icon:'eye',onClick:()=>setFlag(m,null)}:{label:'Mark as Sensitive',icon:'eyeoff',onClick:()=>setFlag(m,'d')}];/* v1.24.0: staff can overrule a wrong blur */if(isStaffFor(m)&&!bad)add.push(m.flag==='c'?{label:'Remove Safe Mark',icon:'eyeoff',onClick:()=>setFlag(m,null)}:{label:'Mark as Safe',icon:'check',onClick:()=>setFlag(m,'c')});return _open(items.concat(add),x,y,cls)};
  try{return _m.apply(this,arguments)}finally{ICH.menu.open=_open}}}
/* warm the checker up after sign-in on capable devices, so the first picture isn't slow */
setTimeout(()=>{if(ICH.MODE==='online'&&!(ICH.isLite&&ICH.isLite()))try{(window.requestIdleCallback||setTimeout)(()=>load(),{timeout:8000})}catch(_){}},20000);
/* attaching a picture warms the checker up: in the background worker, once the browser is idle (never in the page first) */
const warm=()=>new Promise(res=>{const go=()=>res(wload().catch(()=>load()));(window.requestIdleCallback||(f=>setTimeout(f,300)))(go,{timeout:2000})});
ICH.Safety={state,movingBad,scanList,scanMoving,checkMoving,check,verdictOf,partsOf,load:warm,sensitiveText,shown};
})();

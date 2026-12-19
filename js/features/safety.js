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
 * The checker is NSFWJS (MobileNet v2, ~3.5 MB, downloaded once from jsDelivr when the first picture needs it). It is good at
 * nudity and sexual images; it can't recognise drugs or weapons in a picture, which is what the text check and the
 * "Mark as sensitive" button are for. It runs entirely in the browser: pictures are never uploaded anywhere for this. */
(function(){
'use strict';
const ICH=window.ICH;const S=()=>ICH.Store,A=ICH.actions,{esc}=ICH,icon=ICH.icon;
const TF='https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js';
const MODEL='https://cdn.jsdelivr.net/npm/nsfwjs@4.4.0/dist/models/mobilenet_v2/';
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
    await script(MODEL+'group1-shard1of1.min.js');const b64=window.group1_shard1of1;
    try{delete window.group1_shard1of1}catch(_){window.group1_shard1of1=undefined}
    if(hadModel)window.model=prev;else{try{delete window.model}catch(_){window.model=undefined}}
    if(!mj||!mj.modelTopology||typeof b64!=='string')throw new Error('model files missing');
    const specs=[];(mj.weightsManifest||[]).forEach(g=>specs.push.apply(specs,g.weights||[]));
    const bin=atob(b64),buf=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)buf[i]=bin.charCodeAt(i);
    try{await tf.setBackend('webgl')}catch(_){}try{await tf.ready()}catch(_){await tf.setBackend('cpu');await tf.ready()}
    const m=await tf.loadLayersModel({load:async()=>({modelTopology:mj.modelTopology,format:mj.format,generatedBy:mj.generatedBy,convertedBy:mj.convertedBy,weightSpecs:specs,weightData:buf.buffer})});
    tf.tidy(()=>m.predict(tf.zeros([1,224,224,3])));model=m;return m})();
  modelP.catch(e=>{dead=true;console.warn('[safety] image checker unavailable:',e&&e.message)});
  return modelP}
/* v1.19: the checker runs in a background worker, so loading TensorFlow + the model and checking pictures never freezes
   the page (attaching a picture used to lag, badly on Chromebooks). If a worker can't start, the old in-page path runs. */
const WSRC="self.window=self;let m=null;"+
 "async function boot(TF,MODEL){importScripts(TF);const tf=self.tf;importScripts(MODEL+'model.min.js');const mj=self.model;importScripts(MODEL+'group1-shard1of1.min.js');const b64=self.group1_shard1of1;"+
 "if(!mj||!mj.modelTopology||typeof b64!=='string')throw new Error('model files missing');const specs=[];(mj.weightsManifest||[]).forEach(g=>specs.push.apply(specs,g.weights||[]));"+
 "const bin=atob(b64),buf=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)buf[i]=bin.charCodeAt(i);"+
 "try{await tf.setBackend('webgl');await tf.ready()}catch(_){await tf.setBackend('cpu');await tf.ready()}"+
 "m=await tf.loadLayersModel({load:async()=>({modelTopology:mj.modelTopology,format:mj.format,generatedBy:mj.generatedBy,convertedBy:mj.convertedBy,weightSpecs:specs,weightData:buf.buffer})});"+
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
async function px224(src){const im=await imgOf(src);const cv=document.createElement('canvas');cv.width=cv.height=224;const g=cv.getContext('2d',{willReadFrequently:true});
  g.drawImage(im,0,0,224,224);return g.getImageData(0,0,224,224).data.buffer}
const verdict=p=>{const [,hentai,,porn,sexy]=p;return porn>0.3||hentai>0.4||porn+hentai>0.45||sexy>0.72?'n':'c'};
function imgOf(src){return new Promise((res,rej)=>{const im=new Image();if(!/^data:|^blob:/.test(src))im.crossOrigin='anonymous';im.decoding='async';im.onload=()=>res(im);im.onerror=()=>rej(new Error('image'));im.src=src})}
/* -> 'c' clean | 'n' nudity / sexual */
async function check(src){
  try{await wload();const buf=await px224(src);const r=await wcall({px:buf},[buf]);model=model||true;return verdict(r.p)}catch(e){if(wk)throw e}/* no worker: the in-page checker below */
  const m=await load(),tf=window.tf,im=await imgOf(src);
  const out=tf.tidy(()=>{const t=tf.browser.fromPixels(im).toFloat().div(255);return m.predict(tf.image.resizeBilinear(t,[224,224],true).reshape([1,224,224,3]))});
  const p=await out.data();out.dispose();const [,hentai,,porn,sexy]=p;
  return porn>0.3||hentai>0.4||porn+hentai>0.45||sexy>0.72?'n':'c'}
/* words that make a message's pictures sensitive even when the checker says they're fine */
const WORDS=/\b(nsfw|nudes?|porn\w*|hentai|onlyfans|weed|marijuana|cannabis|thc|vapes?|vaping|cocaine|crack pipe|meth|heroin|fentanyl|xanax|molly|mdma|ecstasy|lsd|acid tabs?|shrooms|edibles?|bong|blunt|dab pen|percs?|oxy|lean|gore|gory|blood ?bath|self ?harm|guns?|rifle|pistol)\b/i;
const sensitiveText=t=>WORDS.test(String(t||''));
/* the sender: check pictures before sending. Resolves to "c,n,..." or null (couldn't check: the viewers will). */
async function scanList(srcs,text){if(!srcs||!srcs.length)return null;const words=sensitiveText(text);
  try{const work=(async()=>{const r=[];for(const s of srcs.slice(0,10)){const v=await check(s);r.push(v==='c'&&words?'d':v)}return r.join(',')})();
    return await Promise.race([work,new Promise(r=>setTimeout(()=>r(null),model?6000:15000))])}catch(_){return words?srcs.slice(0,10).map(()=>'d').join(','):null}}
/* ---------- viewer side ---------- */
const CK='ich_imgscan_v1';
const cache=(()=>{try{return JSON.parse(localStorage.getItem(CK)||'{}')||{}}catch(_){return {}}})();
let saveT=0;const save=()=>{clearTimeout(saveT);saveT=setTimeout(()=>{const k=Object.keys(cache);if(k.length>3000)k.slice(0,k.length-2500).forEach(x=>delete cache[x]);try{localStorage.setItem(CK,JSON.stringify(cache))}catch(_){}},1500)};
const shown=new Set(),queue=[],queued=new Set();let busy=false,redrawT=0;
const redraw=()=>{if(redrawT)return;redrawT=setTimeout(()=>{redrawT=0;ICH.refresh&&ICH.refresh(['messages'])},250)};
async function pump(){if(busy)return;busy=true;
  while(queue.length){const [key,src]=queue.shift();try{cache[key]=await check(src)}catch(_){if(dead){cache[key]='?'}else cache[key]='c'}save();queued.delete(key);redraw();
    await new Promise(r=>(window.requestIdleCallback||setTimeout)(r,{timeout:400}))}
  busy=false}
const blurOn=()=>{try{return S().pref('privacy.blur',true)!==false}catch(_){return true}};
/* 'ok' | 'pending' | 'nsfw' */
function state(m,i,src){if(!m||!blurOn())return 'ok';const key=m.id+':'+i;if(shown.has(key))return 'ok';
  if(m.flag==='n'||m.flag==='d')return 'nsfw';
  const sc=typeof m.scan==='string'?m.scan.split(',')[i]:null;if(sc==='n'||sc==='d')return 'nsfw';if(sc==='c')return 'ok';
  if(sensitiveText(m.text))return 'nsfw';
  const c=cache[key];if(c==='n')return 'nsfw';if(c==='c'||c==='?')return 'ok';
  if(dead)return 'ok';
  if(m.failed||m.local)return 'ok';
  if(!queued.has(key)){queued.add(key);queue.push([key,src]);setTimeout(pump,0)}
  return 'pending'}
A.unblur=el=>{const mid=el.dataset.mid,i=el.dataset.i;if(el.classList.contains('sens-pending'))return;shown.add(mid+':'+i);el.classList.remove('sens','sens-nsfw');el.dataset.act='lightbox';const c=el.querySelector('.sens-cover');if(c)c.remove()};
/* ---------- "Mark as sensitive" (author, ICH staff, or server staff with Manage Messages) ---------- */
function mayFlag(m){const me=S().meId();if(!m||m.sys||m.failed)return false;if(m.authorId===me)return true;const sid=S().channelServerId(m.chId);
  if(sid===((ICH.CONFIG||{}).OFFICIAL_SERVER||'ich'))return !!(ICH.ichRole&&ICH.ichRole(me));return !!(sid&&S().can(sid,me,'manageMessages'))}
async function setFlag(m,on){if(!ONLINE){ICH.IDB.put('messages',Object.assign({},m,{flag:on?'d':null}));return}
  try{await ICH.Remote.update({['ich2/flags/'+m.chId+'/'+m.id]:on?'d':null});ICH.toast(on?'Marked as sensitive. Its pictures are blurred for everyone.':'No longer marked as sensitive','ok')}
  catch(e){ICH.toast(/denied/i.test(e&&e.message||'')?'The database refused that.':'Couldn’t change it','err')}}
if(ICH.ctx&&ICH.ctx.msg){const _m=ICH.ctx.msg;ICH.ctx.msg=function(id,e,el){const m=ICH.IDB.get('messages',id);
  const hasImg=m&&((m.attach||[]).some(a=>a.type==='image'||a.type==='gif')||!!(ICH.Embeds&&ICH.Embeds.hasMedia(m)));/* v1.17: link embeds too */
  if(!hasImg||!mayFlag(m))return _m.apply(this,arguments);
  const _open=ICH.menu.open;ICH.menu.open=function(items,x,y,cls){ICH.menu.open=_open;const add=[{sep:1},m.flag?{label:'Unmark as Sensitive',icon:'eye',onClick:()=>setFlag(m,false)}:{label:'Mark as Sensitive',icon:'eyeoff',onClick:()=>setFlag(m,true)}];return _open(items.concat(add),x,y,cls)};
  try{return _m.apply(this,arguments)}finally{ICH.menu.open=_open}}}
/* warm the checker up after sign-in on capable devices, so the first picture isn't slow */
setTimeout(()=>{if(ICH.MODE==='online'&&!(ICH.isLite&&ICH.isLite()))try{(window.requestIdleCallback||setTimeout)(()=>load(),{timeout:8000})}catch(_){}},20000);
/* attaching a picture warms the checker up: in the background worker, once the browser is idle (never in the page first) */
const warm=()=>new Promise(res=>{const go=()=>res(wload().catch(()=>load()));(window.requestIdleCallback||(f=>setTimeout(f,300)))(go,{timeout:2000})});
ICH.Safety={state,scanList,check,load:warm,sensitiveText,shown};
})();

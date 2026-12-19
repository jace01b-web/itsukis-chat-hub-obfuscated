/* js/db/files.js - v1.15 uploaded files (GIFs, videos, audio, anything else) without a file server.
 *
 * Files live in the Realtime Database, cut into 512 KB pieces, next to (not inside) the messages that use them:
 *   ich2/files/<fid>/m        {by, name, size, type, n, at, p?}   who uploaded it, its name / size / type, n pieces, p = a
 *                                                                small JPEG still (videos) so a thumbnail shows before playing
 *   ich2/files/<fid>/c/<i>    piece i, base64 (at most 700,000 characters)
 * A message only carries {url:'ich2f:<fid>', name, size, kind, preview}, so loading a channel never downloads the files:
 * a GIF loads when it scrolls into view, a video / song / file only when someone presses play or download.
 * <fid> is 20 random characters, and the folder itself can't be listed, so a file can only be opened from its message.
 * The rules check the uploader, the size (50 MB at most) and that the pieces arrive within 3 hours of the upload starting.
 *
 * Downloaded files are kept on this device (IndexedDB 'ich-files', up to ~300 MB, oldest dropped first) so opening the same
 * one again costs nothing. In ?mode=local (the offline preview) that same IndexedDB is the whole store. */
(function(){
'use strict';
const ICH=window.ICH;
const ONLINE=ICH.MODE==='online',R=()=>ICH.Remote;
const CHUNK=524288,MAX=52428800,MAX_PIECES=100,CACHE_MAX=300*1048576;
/* v1.21.3: the site owner (3000, hard-coded) uploads any size: up to 9,999 pieces (~5 GB, what the rules allow 3000) */
const OWNER=()=>{try{return String(ICH.Store.meId())===String(ICH.SUPER_ID||'3000')}catch(_){return false}},OWN_MAX=9999*CHUNK,
  /* ...everyone else: their plan's limit (20 MB / Nitro Basic 50 MB / Nitro 100 MB), never more than the rules allow (100 MB) */
  maxFor=()=>{if(OWNER())return OWN_MAX;let mb=50;try{mb=+ICH.Entitlements.limit(ICH.Store.meId(),'uploadMB')||50}catch(_){}return Math.min(mb,100)*1048576};
const FID=/^[A-Za-z0-9_-]{16,32}$/;

/* ---------- this device's copy ---------- */
const idb=(()=>{let p=null;
  const open=()=>p||(p=new Promise((res,rej)=>{try{const r=indexedDB.open('ich-files',1);r.onupgradeneeded=()=>r.result.createObjectStore('f');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)}catch(e){rej(e)}}));
  const run=(mode,fn)=>open().then(db=>new Promise((res,rej)=>{const t=db.transaction('f',mode),q=fn(t.objectStore('f'));t.oncomplete=()=>res(q&&q.result);t.onerror=()=>rej(t.error);t.onabort=()=>rej(t.error)}));
  return {get:k=>run('readonly',s=>s.get(k)).catch(()=>null),set:(k,v)=>run('readwrite',s=>s.put(v,k)).catch(()=>{}),del:k=>run('readwrite',s=>s.delete(k)).catch(()=>{})}})();
const LK='ich-files-idx';
const idx=(()=>{try{return JSON.parse(localStorage.getItem(LK)||'[]')||[]}catch(_){return []}})();/* [[fid,bytes,at],...] oldest first */
const saveIdx=()=>{try{localStorage.setItem(LK,JSON.stringify(idx))}catch(_){}};
function remember(fid,bytes){if(!ONLINE)return;const i=idx.findIndex(x=>x[0]===fid);if(i>=0)idx.splice(i,1);idx.push([fid,bytes,Date.now()]);
  let tot=idx.reduce((a,x)=>a+x[1],0);while(tot>CACHE_MAX&&idx.length>1){const [old,b]=idx.shift();tot-=b;idb.del(old)}saveIdx()}

/* ---------- helpers ---------- */
function newId(){const a=new Uint8Array(15);crypto.getRandomValues(a);return btoa(String.fromCharCode.apply(null,a)).replace(/\+/g,'-').replace(/\//g,'_')}
const b64Of=blob=>new Promise((res,rej)=>{const fr=new FileReader();fr.onload=()=>{const s=String(fr.result),i=s.indexOf(',');res(i>=0?s.slice(i+1):'')};fr.onerror=()=>rej(fr.error||new Error('read'));fr.readAsDataURL(blob)});
function bytesOf(b64){const bin=atob(b64),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return u}
/* only these types are ever handed to the browser as what they claim to be; everything else is a plain download */
const SAFE_TYPE=/^(image\/gif|video\/(mp4|webm|ogg|quicktime|x-m4v)|audio\/(mpeg|mp3|mp4|x-m4a|aac|ogg|opus|wav|x-wav|wave|webm|flac|x-flac))$/i;
const safeType=t=>SAFE_TYPE.test(String(t||''))?String(t).toLowerCase():'application/octet-stream';
async function pool(n,count,fn){let next=0;const run=async()=>{while(next<count){const i=next++;await fn(i)}};await Promise.all(Array.from({length:Math.min(n,count)},run))}
const meId=()=>ONLINE?(R()&&R().me):(ICH.Store&&ICH.Store.meId());

/* ---------- files picked in the composer, waiting to be sent ---------- */
const staged=new Map();/* key -> {file, url, prog} */
function stage(file){const key='up_'+newId().slice(0,12);staged.set(key,{file,url:URL.createObjectURL(file),prog:0});return key}
const stagedOf=key=>staged.get(key)||null;
const progListeners=new Set();
function setProg(key,v){const s=staged.get(key);if(!s)return;s.prog=v;progListeners.forEach(f=>{try{f(key,v)}catch(_){}})}

/* ---------- memory: object URLs + in-flight loads ---------- */
const urls=new Map(),metas=new Map(),loading=new Map();
const cachedUrl=fid=>{const u=urls.get(fid);if(u){urls.delete(fid);urls.set(fid,u)}return u||null};
const cachedMeta=fid=>metas.get(fid)||null;
/* v1.19.4: every GIF, video and file opened stayed in memory for the whole visit, so a long session in GIF-heavy chats kept
   growing. Now the 60 most recent stay; older ones that aren't on screen are let go (they reload from this device's
   cache, IndexedDB, if they come back into view). */
const KEEP_URLS=60;
function trimUrls(){if(urls.size<=KEEP_URLS)return;for(const [fid,u] of urls){if(urls.size<=KEEP_URLS)break;
    let shown=false;try{shown=!!document.querySelector('[data-fid="'+fid+'"] img[src],[data-fid="'+fid+'"] video,[src="'+u+'"]')||[...vidsOf()].some(v=>v&&v.src===u)}catch(_){shown=true}
    if(shown)continue;urls.delete(fid);try{URL.revokeObjectURL(u)}catch(_){}}}
const vidsOf=()=>document.querySelectorAll('video,audio');
function keepBlob(fid,blob,meta){if(!urls.has(fid)){urls.set(fid,URL.createObjectURL(blob));setTimeout(trimUrls,0)}else{const u=urls.get(fid);urls.delete(fid);urls.set(fid,u)}if(meta)metas.set(fid,meta);return urls.get(fid)}

/* upload one file -> its fid. info: {poster} (a small JPEG data URL for videos). onProg(0..1) */
async function put(blob,info,onProg){info=info||{};
  if(!blob||!blob.size)throw Object.assign(new Error('That file is empty.'),{file:true});
  if(blob.size>maxFor())throw Object.assign(new Error('Files can be '+Math.round(maxFor()/1048576)+' MB at most.'),{file:true});
  const fid=newId(),n=Math.max(1,Math.ceil(blob.size/CHUNK));
  const name=String(info.name||blob.name||'file').replace(/[\u0000-\u001f]/g,'').slice(0,120)||'file';
  const meta={by:Number(meId()),name,size:blob.size,type:String(blob.type||'application/octet-stream').slice(0,100),n};
  if(typeof info.poster==='string'&&/^data:image\/jpeg;base64,/.test(info.poster)&&info.poster.length<=60000)meta.p=info.poster;
  if(!ONLINE){meta.at=Date.now();await idb.set(fid,{m:meta,b:blob});keepBlob(fid,blob,meta);onProg&&onProg(1);return fid}
  const r=R();if(!r||!r.writeAny)throw Object.assign(new Error('Not connected.'),{file:true});
  /* the details and the first piece go in one write (the rules check the pieces against the details in the same write) */
  let done=0;const piece=async i=>{const b64=await b64Of(blob.slice(i*CHUNK,(i+1)*CHUNK));return b64};
  const first=await piece(0);
  await r.writeAny({['ich2/files/'+fid+'/m']:Object.assign({},meta,{at:{'.sv':'timestamp'}}),['ich2/files/'+fid+'/c/0']:first},60000);
  done=1;onProg&&onProg(done/n);
  await pool(3,n-1,async j=>{const i=j+1,b64=await piece(i);let err;
    for(let t=0;t<3;t++){try{await r.writeAny({['ich2/files/'+fid+'/c/'+i]:b64},60000);err=null;break}catch(e){err=e;if(/denied/i.test(e&&(e.code||e.message)||''))break;await new Promise(z=>setTimeout(z,1500*(t+1)))}}
    if(err)throw Object.assign(err,{file:true});done++;onProg&&onProg(done/n)});
  meta.at=Date.now();keepBlob(fid,blob,meta);
  if(blob.size<=CACHE_MAX/4){idb.set(fid,{m:meta,b:blob});remember(fid,blob.size)}
  return fid}
/* upload a file picked in the composer (the progress shows on the message while it sends) */
async function putStaged(key,info){const s=staged.get(key);if(!s)throw Object.assign(new Error('That file is no longer available. Pick it again.'),{file:true});
  if(s.fid)return s.fid;/* Retry after a failure that happened later than the upload */
  const fid=await put(s.file,Object.assign({name:s.file.name},info||{}),v=>setProg(key,v));s.fid=fid;setProg(key,1);return fid}

/* the details (name, size, type, still) */
function meta(fid){if(!FID.test(String(fid||'')))return Promise.reject(new Error('bad file'));
  if(metas.has(fid))return Promise.resolve(metas.get(fid));
  const k='m:'+fid;if(loading.has(k))return loading.get(k);
  const pr=(async()=>{const c=await idb.get(fid);if(c&&c.m){metas.set(fid,c.m);return c.m}
    if(!ONLINE)throw new Error('This file isn’t on this device.');
    const m=await R().get('ich2/files/'+fid+'/m');if(!m||typeof m!=='object')throw new Error('This file was deleted.');metas.set(fid,m);return m})();
  loading.set(k,pr);pr.then(()=>loading.delete(k),()=>loading.delete(k));return pr}
/* the whole file as an object URL. onProg(0..1) while it downloads */
function url(fid,onProg){if(!FID.test(String(fid||'')))return Promise.reject(new Error('bad file'));
  if(urls.has(fid))return Promise.resolve(urls.get(fid));
  const k='b:'+fid;if(loading.has(k)){const pr=loading.get(k);if(onProg)pr.__subs.add(onProg);return pr}
  const subs=new Set(onProg?[onProg]:[]);const tell=v=>subs.forEach(f=>{try{f(v)}catch(_){}});
  const pr=(async()=>{const c=await idb.get(fid);
    if(c&&c.b){const typed=c.b.type===safeType(c.m&&c.m.type)?c.b:new Blob([c.b],{type:safeType(c.m&&c.m.type)});remember(fid,c.b.size);tell(1);return keepBlob(fid,typed,c.m)}
    if(!ONLINE)throw new Error('This file isn’t on this device.');
    const m=await meta(fid),n=Math.min(String(m.by)===String(ICH.SUPER_ID||'3000')?9999:MAX_PIECES*2,/* Nitro files go to 200 pieces */Math.max(1,+m.n||1)),parts=new Array(n);let got=0;
    await pool(4,n,async i=>{let v=null,err=null;for(let t=0;t<3;t++){try{v=await R().get('ich2/files/'+fid+'/c/'+i);err=null;break}catch(e){err=e;await new Promise(z=>setTimeout(z,1200*(t+1)))}}
      if(err)throw err;if(typeof v!=='string')throw new Error('Part of this file is missing.');parts[i]=bytesOf(v);got++;tell(got/n)});
    const blob=new Blob(parts,{type:safeType(m.type)});
    if(blob.size<=CACHE_MAX/4){idb.set(fid,{m,b:blob});remember(fid,blob.size)}
    return keepBlob(fid,blob,m)})();
  pr.__subs=subs;loading.set(k,pr);pr.then(()=>loading.delete(k),()=>loading.delete(k));return pr}
/* the uploader (or a site owner) deleting the message deletes its files too */
function del(fid){if(!FID.test(String(fid||'')))return;idb.del(fid);metas.delete(fid);{const u=urls.get(fid);if(u){urls.delete(fid);setTimeout(()=>{try{URL.revokeObjectURL(u)}catch(_){}},5000)}}const i=idx.findIndex(x=>x[0]===fid);if(i>=0){idx.splice(i,1);saveIdx()}
  if(ONLINE&&R()&&R().update)R().update({['ich2/files/'+fid]:null}).catch(()=>{})}

const fmtSize=b=>{b=+b||0;if(b<1024)return b+' bytes';if(b<1048576)return (b/1024).toFixed(b<10240?1:0)+' KB';return (b/1048576).toFixed(2)+' MB'};
/* 'gif' | 'video' | 'audio' | 'file' from a picked File */
function kindOf(file){const t=String(file.type||'').toLowerCase(),n=String(file.name||'').toLowerCase();
  if(t==='image/gif'||/\.gif$/.test(n))return 'gif';
  if(/^video\/(mp4|webm|ogg|quicktime|x-m4v)$/.test(t)||/\.(mp4|webm|mov|m4v|ogv)$/.test(n))return 'video';
  if(/^audio\//.test(t)||/\.(mp3|wav|ogg|oga|opus|m4a|aac|flac|weba)$/.test(n))return 'audio';
  return 'file'}

ICH.Files={CHUNK,MAX,MAX_MB:MAX/1048576,maxFor,isOwner:OWNER,FID,stage,stagedOf,put,putStaged,meta,url,del,cachedUrl,cachedMeta,fmtSize,kindOf,safeType,
  onProgress:f=>{progListeners.add(f);return ()=>progListeners.delete(f)},newId};
})();

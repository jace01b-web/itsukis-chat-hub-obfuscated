/* js/features/media.js - v1.15 uploaded GIFs, videos, audio and files in chat (stored by js/db/files.js).
 *
 *   GIF    plays inline like a picture (loads when it scrolls into view; click for full size)
 *   video  a still with a play button; press it and it plays inline with the browser's controls
 *   audio  Discord's audio player: file icon, name, size, download button, then play / time / seek bar / volume.
 *          Any audio the browser can play (mp3, wav, ogg, opus, m4a, aac, flac, weba), not only mp3.
 *   file   anything else: icon with its extension, name, size and a download button
 * Players outlive the chat's redraws: an audio element isn't part of the page at all (the controls just show its state),
 * and a playing video is moved into the redrawn message before the browser notices it was taken out. */
(function(){
'use strict';
const ICH=window.ICH,{esc}=ICH,icon=ICH.icon,A=ICH.actions,F=()=>ICH.Files,S=()=>ICH.Store;
const ONLINE=ICH.MODE==='online';
const GIF_AUTO=15*1048576;/* bigger GIFs wait for a click instead of downloading for everyone who scrolls past */
const fmtT=s=>{s=Math.max(0,Math.floor(+s||0));const h=Math.floor(s/3600),m=Math.floor(s%3600/60),x=s%60;return (h?h+':'+String(m).padStart(2,'0'):m)+':'+String(x).padStart(2,'0')};
const PLAY='<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M8 5.6v12.8a1 1 0 0 0 1.5.86l10.6-6.4a1 1 0 0 0 0-1.72L9.5 4.74A1 1 0 0 0 8 5.6z"/></svg>';
const PAUSE='<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="4.5" width="4" height="15" rx="1.2" fill="currentColor"/><rect x="14" y="4.5" width="4" height="15" rx="1.2" fill="currentColor"/></svg>';
const VOL='<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M11.4 4.2 6.8 8H4a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.8l4.6 3.8a.6.6 0 0 0 1-.46V4.66a.6.6 0 0 0-1-.46z"/><path class="vw" d="M15.5 8.5a5 5 0 0 1 0 7M18.3 5.7a9 9 0 0 1 0 12.6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path class="vx" d="m16 9.5 5 5m0-5-5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
const BIGPLAY='<svg width="28" height="28" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M8 5.6v12.8a1 1 0 0 0 1.5.86l10.6-6.4a1 1 0 0 0 0-1.72L9.5 4.74A1 1 0 0 0 8 5.6z"/></svg>';

/* ---------- file icon with the extension on it (like Discord's) ---------- */
function fileIcon(name,kind){const ext=((/\.([a-z0-9]{1,5})$/i.exec(name||'')||[])[1]||'').toLowerCase();
  const col=kind==='audio'?'#8b5cf6':/^(zip|rar|7z|tar|gz|bz2|xz)$/.test(ext)?'#e59a1a':/^(js|ts|py|html?|css|json|java|c|cpp|h|cs|rb|go|rs|php|lua|sh|xml|ya?ml|md|sql)$/.test(ext)?'#23a55a':
    ext==='pdf'?'#e5484d':/^(docx?|txt|rtf|odt|pages)$/.test(ext)?'#4e8ef7':/^(xlsx?|csv|ods|numbers)$/.test(ext)?'#1f9d55':/^(pptx?|key|odp)$/.test(ext)?'#f26a3d':/^(exe|msi|apk|dmg|bat|jar)$/.test(ext)?'#6b7280':/^(png|jpe?g|webp|bmp|svg|psd|ico|tiff?)$/.test(ext)?'#d946ef':/^(mp4|mov|webm|mkv|avi|m4v)$/.test(ext)?'#ef4444':'#5865f2';
  return '<svg class="ficon" width="30" height="40" viewBox="0 0 30 40" aria-hidden="true"><path d="M4 1h15l10 10v25a3 3 0 0 1-3 3H4a3 3 0 0 1-3-3V4a3 3 0 0 1 3-3z" fill="'+col+'"/><path d="M19 1v7a3 3 0 0 0 3 3h7z" fill="#fff" fill-opacity=".38"/>'+
    (kind==='audio'?'<path d="M12.5 14.5v9.3a3.2 3.2 0 1 0 2 3V18.3l6-1.6v5.6a3.2 3.2 0 1 0 2 3v-12.5z" fill="#fff"/>':
      ext?'<text x="15" y="31.5" text-anchor="middle" font-size="'+(ext.length>3?7:8.5)+'" font-weight="800" font-family="Noto Sans,Arial,sans-serif" fill="#fff">'+esc(ext.toUpperCase().slice(0,4))+'</text>':'<path d="M8 18h14M8 23h14M8 28h9" stroke="#fff" stroke-width="2" stroke-linecap="round"/>')+'</svg>'}

/* ---------- sensitive-media blur (same rules as pictures: js/features/safety.js) ---------- */
function isSens(m,idx,a){const S2=ICH.Safety;if(!S2||!m||m.failed)return false;let on=true;try{on=S().pref('privacy.blur',true)!==false}catch(_){}if(!on)return false;
  if(S2.shown.has(m.id+':f'+idx))return false;return S2.movingBad(m,idx,a)}
const COVER='<span class="sens-cover"><span class="sens-pill">'+icon('eyeoff',16)+'Sensitive content</span><small>Click to show</small></span>';
/* fit w x h into maxW x maxH */
function box(a,maxW,maxH,dw,dh){const w=+a.w||dw,h=+a.h||dh,r=Math.min(1,maxW/w,maxH/h);return {w:Math.max(160,Math.round(w*r)),ar:w+'/'+h}}

/* ---------- the message attachment ---------- */
function html(a,m,idx){const f=F();if(!f)return '';
  const mk=esc((m&&m.id||'x')+':'+idx),src=a.fid?' data-fid="'+esc(a.fid)+'"':' data-up="'+esc(a.up||'')+'"',name=esc(a.name||'file'),size=f.fmtSize(a.size);
  const up=a.up&&!a.fid?'<span class="upbar"><i></i></span>':'',sens=(a.type==='gif'||a.type==='video')&&isSens(m,idx,a);
  if(a.type==='gif'){const b=box(a,400,350,300,220),big=a.fid&&(+a.size||0)>GIF_AUTO;
    return '<div class="att fgif'+(sens?' fsens':'')+(big?' fbig':'')+'" data-mk="'+mk+'"'+src+' data-name="'+name+'" data-act="'+(sens?'mUnblur':'mBox')+'" style="width:'+b.w+'px;aspect-ratio:'+b.ar+'"><img data-fimg alt="'+name+'"><span class="gtag">GIF</span>'+
      (big?'<span class="fg-big">'+icon('download',16)+' Load GIF · '+size+'</span>':'')+'<span class="fload"><i></i></span>'+(sens?COVER:'')+up+
      (a.fid&&m&&m.id&&!m.failed&&ICH.GifFavs?ICH.GifFavs.chatStar(a):'')+'</div>'}
  if(a.type==='video'){const b=box(a,400,300,16,9);
    return '<div class="att fvid'+(sens?' fsens':'')+'" data-mk="'+mk+'"'+src+' data-name="'+name+'" style="width:'+b.w+'px;aspect-ratio:'+b.ar+'"><div class="fv-face" data-act="'+(sens?'mUnblur':'mPlay')+'" role="button" aria-label="Play '+name+'"><span class="fv-poster" data-fposter></span><span class="fv-play">'+BIGPLAY+'</span>'+
      (a.dur?'<span class="fv-dur">'+fmtT(a.dur)+'</span>':'')+'<span class="fv-name">'+name+'</span><button class="fv-tdl" data-act="mDl" data-tip="Download" aria-label="Download '+name+'">'+icon('download',18)+'</button><span class="fload"><i></i></span></div>'+(sens?COVER:'')+up+'</div>'}
  /* v1.21: voice messages (recorded with the mic button) get a mic badge and say "Voice message" */
  if(a.type==='audio'){const vm=/^voice-message/i.test(String(a.name||''));return '<div class="att faud'+(vm?' fvoice':'')+'" data-mk="'+mk+'" data-ak="'+esc(a.fid||a.up||'')+'"'+src+' data-name="'+name+'"><div class="fa-top">'+(vm?'<span class="fv-mic">'+icon('mic',20)+'</span>':fileIcon(a.name,'audio'))+'<div class="fa-meta"><a class="fa-name" data-act="mDl" title="'+name+'">'+(vm?'Voice message':name)+'</a><small>'+(vm&&a.dur?fmtT(a.dur)+' · ':'')+size+'</small></div>'+
    '<button class="fa-dl" data-act="mDl" data-tip="Download" aria-label="Download '+name+'">'+icon('download',20)+'</button></div>'+
    '<div class="fa-ctl"><button class="fa-pp" data-act="aPlay" aria-label="Play">'+PLAY+'</button><span class="fa-time"><span class="fa-cur">0:00</span><span class="fa-sl">/</span><span class="fa-tot">'+(a.dur?fmtT(a.dur):'-:--')+'</span></span>'+
    '<div class="fa-track" role="slider" aria-label="Seek" tabindex="0"><i class="fa-buf"></i><i class="fa-prog"></i><i class="fa-knob"></i></div>'+
    '<div class="fa-vw"><button class="fa-vol" data-act="aMute" aria-label="Mute">'+VOL+'</button><div class="fa-vpop"><input type="range" class="fa-vr" min="0" max="1" step="0.01" aria-label="Volume"></div></div></div><span class="fload line"><i></i></span>'+up+'</div>'}
  return '<div class="att ffile" data-mk="'+mk+'"'+src+' data-name="'+name+'">'+fileIcon(a.name,'file')+'<div class="ff-meta"><a class="ff-name" data-act="mDl" title="'+name+'">'+name+'</a><small class="ff-size">'+size+'</small></div>'+
    '<button class="ff-dl" data-act="mDl" data-tip="Download" aria-label="Download '+name+'">'+icon('download',22)+'</button><span class="fload line"><i></i></span>'+up+'</div>'}

A.extOpen=A.extOpen||(el=>{const u=el.getAttribute('href');if(/^https?:\/\//.test(u||''))window.open(u,'_blank','noopener,noreferrer')});
/* v1.17: a video or audio file posted as a link (js/features/embeds.js) gets the same players. a = {type, url, name, w, h, poster} */
function linkHtml(a,mk){const u=String(a.url||'');if(!/^https:\/\//.test(u))return '';const name=esc(a.name||'file'),k=esc(mk||u);
  if(a.type==='video'){const b=box({w:a.w||400,h:a.h||225},400,300,16,9),pst=a.poster&&/^https:\/\//.test(a.poster)?' style="background-image:url(&quot;'+esc(a.poster.replace(/["\\()]/g,encodeURIComponent))+'&quot;)" data-pdone="1"':'';
    return '<div class="att fvid flink" data-mk="'+k+'" data-url="'+esc(u)+'" data-name="'+name+'" style="width:'+b.w+'px;aspect-ratio:'+b.ar+'"><div class="fv-face" data-act="mPlay" role="button" aria-label="Play '+name+'"><span class="fv-poster" data-fposter'+pst+'></span><span class="fv-play">'+BIGPLAY+'</span>'+
      '<span class="fv-name">'+name+'</span><a class="fv-tdl" href="'+esc(u)+'" target="_blank" rel="noopener noreferrer" data-act="extOpen" data-tip="Open original" aria-label="Open '+name+'">'+icon('download',18)+'</a><span class="fload"><i></i></span></div></div>'}
  return '<div class="att faud flink" data-mk="'+k+'" data-ak="'+esc('url:'+u)+'" data-url="'+esc(u)+'" data-name="'+name+'"><div class="fa-top">'+fileIcon(a.name,'audio')+'<div class="fa-meta"><a class="fa-name" href="'+esc(u)+'" target="_blank" rel="noopener noreferrer" title="'+name+'">'+name+'</a><small>'+esc((()=>{try{return new URL(u).hostname}catch(_){return ''}})())+'</small></div>'+
    '<a class="fa-dl" href="'+esc(u)+'" target="_blank" rel="noopener noreferrer" data-tip="Open original" aria-label="Open '+name+'">'+icon('download',20)+'</a></div>'+
    '<div class="fa-ctl"><button class="fa-pp" data-act="aPlay" aria-label="Play">'+PLAY+'</button><span class="fa-time"><span class="fa-cur">0:00</span><span class="fa-sl">/</span><span class="fa-tot">-:--</span></span>'+
    '<div class="fa-track" role="slider" aria-label="Seek" tabindex="0"><i class="fa-buf"></i><i class="fa-prog"></i><i class="fa-knob"></i></div>'+
    '<div class="fa-vw"><button class="fa-vol" data-act="aMute" aria-label="Mute">'+VOL+'</button><div class="fa-vpop"><input type="range" class="fa-vr" min="0" max="1" step="0.01" aria-label="Volume"></div></div></div><span class="fload line"><i></i></span></div>'}

/* the small preview in the composer before sending */
function pendThumb(a){const s=a.up&&F()?F().stagedOf(a.up):null;
  if(a.type==='gif'&&s)return '<img src="'+esc(s.url)+'" alt="">';
  if(a.type==='video')return a.poster?'<span class="pend-v"><img src="'+esc(a.poster)+'" alt=""><i>'+BIGPLAY+'</i></span>':'<span class="pend-v">'+icon('video',22)+'</span>';
  return '<span class="pend-f">'+fileIcon(a.name,a.type==='audio'?'audio':'file')+'</span>'}

/* ---------- reading what a picked file is (size, length, a still) ---------- */
function stillOf(el,w,h,maxW,maxLen){const r=Math.min(1,maxW/w),c=document.createElement('canvas');c.width=Math.max(1,Math.round(w*r));c.height=Math.max(1,Math.round(h*r));
  const x=c.getContext('2d');x.fillStyle='#000';x.fillRect(0,0,c.width,c.height);x.drawImage(el,0,0,c.width,c.height);let out=c.toDataURL('image/jpeg',.72);
  for(let q=.6;out.length>maxLen&&q>.2;q-=.1)out=c.toDataURL('image/jpeg',q);if(out.length>maxLen){c.width=Math.round(c.width/2);c.height=Math.round(c.height/2);c.getContext('2d').drawImage(el,0,0,c.width,c.height);out=c.toDataURL('image/jpeg',.5)}
  return out.length<=maxLen?out:null}
function probe(a){const s=a.up&&F()?F().stagedOf(a.up):null;if(!s)return Promise.resolve(a);
  const work=new Promise(res=>{
    if(a.type==='gif'){const im=new Image();im.onload=()=>{a.w=im.naturalWidth;a.h=im.naturalHeight;try{a.thumb=stillOf(im,a.w,a.h,320,60000)}catch(_){}res()};im.onerror=()=>res();im.src=s.url;return}
    if(a.type==='video'||a.type==='audio'){const v=document.createElement(a.type);v.preload='metadata';v.muted=true;v.playsInline=true;
      v.onloadedmetadata=()=>{a.dur=isFinite(v.duration)?v.duration:0;if(a.type==='audio')return res();a.w=v.videoWidth;a.h=v.videoHeight;if(!a.w)return res();try{v.currentTime=Math.min(0.5,(a.dur||1)/3)}catch(_){res()}};
      v.onseeked=()=>{try{a.poster=stillOf(v,a.w,a.h,480,56000);a.thumb=a.poster}catch(_){}res()};v.onerror=()=>res();v.src=s.url;return}
    res()});
  return Promise.race([work,new Promise(r=>setTimeout(r,9000))]).then(()=>a)}

/* ---------- loading into the page ---------- */
const urlNow=el=>{if(el.dataset.url)return el.dataset.url;const f=F();if(!f)return null;if(el.dataset.up){const s=f.stagedOf(el.dataset.up);return s?s.url:null}return f.cachedUrl(el.dataset.fid)};
const setLoad=(el,v)=>{const b=el.querySelector('.fload');if(!b)return;el.classList.toggle('loading',v!=null&&v<1);const i=b.firstChild;if(i)i.style.width=Math.round((v||0)*100)+'%'};
function fail(el,msg){el.classList.remove('loading');el.classList.add('fdead');el.setAttribute('data-tip',msg||'This file couldn’t be loaded.')}
function loadGif(el,force){if(el.__busy)return;if(el.classList.contains('fbig')&&!force)return;const fid=el.dataset.fid;if(!fid)return;el.__busy=true;setLoad(el,0);
  F().url(fid,v=>document.querySelectorAll('.fgif[data-fid="'+fid+'"]').forEach(x=>setLoad(x,v))).then(u=>{document.querySelectorAll('.fgif[data-fid="'+fid+'"]').forEach(x=>{const im=x.querySelector('img[data-fimg]');if(im&&!im.getAttribute('src'))im.src=u;x.classList.remove('fbig','loading');x.classList.add('ready');x.__busy=false})},
    e=>{el.__busy=false;fail(el,e&&e.message)})}
function loadPoster(el){const fid=el.dataset.fid,p=el.querySelector('[data-fposter]');if(!p||p.__done)return;p.__done=true;if(p.dataset.pdone)return;
  if(el.dataset.url){const v=document.createElement('video');v.muted=true;v.preload='metadata';v.playsInline=true;v.src=el.dataset.url+'#t=0.5';v.className='fv-prev';v.onerror=()=>v.remove();p.appendChild(v);return}
  if(el.dataset.up){const s=F().stagedOf(el.dataset.up);if(s){const v=document.createElement('video');v.muted=true;v.preload='metadata';v.playsInline=true;v.src=s.url+'#t=0.5';v.className='fv-prev';p.appendChild(v)}return}
  const set=m=>{if(m&&typeof m.p==='string'&&/^data:image\/jpeg;base64,/.test(m.p))p.style.backgroundImage='url("'+m.p+'")'};
  const c=F().cachedMeta(fid);if(c)return set(c);F().meta(fid).then(set,e=>{if(/deleted/i.test(e&&e.message||''))fail(el,'This file was deleted.')})}
const io='IntersectionObserver' in window?new IntersectionObserver(es=>es.forEach(e=>{if(!e.isIntersecting)return;io.unobserve(e.target);const el=e.target;
  if(el.classList.contains('fgif'))loadGif(el);else if(el.classList.contains('fvid'))loadPoster(el)}),{rootMargin:'400px 0px'}):null;

/* live players: videos (in the page) and audio (not in the page) */
const vids=new Map(),auds=new Map();
/* v1.21.3: while a video is full screen the page doesn't redraw (a redraw takes the video out of the page for a moment, and the
   browser leaves full screen when that happens). Everything that came in meanwhile is drawn the moment you leave full screen. */
{let later=0;const inFs=()=>{const f=fsEl();return !!(f&&f.classList&&f.classList.contains('fv-live'))};
  const wrap=()=>{const r=ICH.render;if(!r||r.__fsWrap)return;const w=function(full){if(inFs()){later=Math.max(later,full?2:1);return}return r.apply(this,arguments)};w.__fsWrap=true;ICH.render=w};
  wrap();document.addEventListener('DOMContentLoaded',wrap);setTimeout(wrap,0);
  /* leaving full screen: replay a held-back full redraw, and repaint the message list directly (the chat page's own quick
     redraw only draws what changed since its last look, so it would miss what came in meanwhile) */
  const out=()=>{if(fsEl())return;const m=document.getElementById('msgs'),lt=later,ml=!!(m&&m.__fsLater);later=0;if(m)m.__fsLater=false;if(!lt&&!ml)return;
    setTimeout(()=>{try{if(lt)ICH.render(lt===2)}catch(_){}try{const mm=document.getElementById('msgs'),C=ICH.Chat;if(mm&&C&&C.repaint&&C.ctxInfo){mm.__html='';C.repaint(mm,C.ctxInfo(ICH.route))}}catch(_){}},0)};
  document.addEventListener('fullscreenchange',out);document.addEventListener('webkitfullscreenchange',out)}
function hydrate(root){const r=root&&root.querySelectorAll?root:document;
  r.querySelectorAll('.fgif[data-mk]').forEach(el=>{const im=el.querySelector('img[data-fimg]');if(!im||im.getAttribute('src'))return;const u=urlNow(el);if(u){im.src=u;el.classList.remove('fbig');el.classList.add('ready')}else if(io)io.observe(el);else loadGif(el)});
  r.querySelectorAll('.fvid[data-mk]').forEach(el=>{const v=vids.get(el.dataset.mk);
    if(v&&v.parentNode!==el){el.appendChild(v);el.classList.add('playing');const vv=v.__v;if(vv.__want&&vv.paused)vv.play().catch(()=>{})}
    else if(!v){const p=el.querySelector('[data-fposter]');if(p&&!p.__done){if(p.dataset.pdone)p.__done=true;else if(el.dataset.up||(!el.dataset.url&&F()&&F().cachedMeta(el.dataset.fid)))loadPoster(el);else if(io)io.observe(el);else loadPoster(el)}}});
  r.querySelectorAll('.faud[data-ak]').forEach(el=>syncBox(el));
  r.querySelectorAll('[data-up]').forEach(el=>paintUp(el))}
function paintUp(el){const s=F()&&F().stagedOf(el.dataset.up),b=el.querySelector('.upbar');if(!b)return;const v=s?s.prog:0;b.firstChild.style.width=Math.round(v*100)+'%';b.classList.toggle('done',!s||v>=1)}

/* ---------- actions ---------- */
async function srcOf(el,onProg){if(el.dataset.url)return el.dataset.url;if(el.dataset.up){const s=F().stagedOf(el.dataset.up);if(!s)throw new Error('This file is no longer available.');return s.url}return F().url(el.dataset.fid,onProg)}
A.mBox=el=>{const box=el.closest('.fgif');if(!box)return;if(box.classList.contains('fbig'))return loadGif(box,true);const u=urlNow(box);if(!u)return loadGif(box,true);
  /* v1.15.3: the viewer (js/features/gifs.js): click off to close, star + Download underneath */
  const mk=box.dataset.mk||'',i=mk.lastIndexOf(':'),m=i>0?ICH.IDB.get('messages',mk.slice(0,i)):null,a=m?(m.attach||[])[+mk.slice(i+1)]:null;
  ICH.Viewer.open({src:u,kind:'gif',name:box.dataset.name||'GIF',a:a&&a.type==='gif'&&a.fid?a:null,m})};
A.mUnblur=el=>{const box=el.closest('[data-mk]');if(!box)return;ICH.Safety&&ICH.Safety.shown.add(box.dataset.mk.replace(/:(\d+)$/,':f$1'));box.classList.remove('fsens');const c=box.querySelector(':scope>.sens-cover');if(c)c.remove();
  if(box.classList.contains('fgif'))box.dataset.act='mBox';const face=box.querySelector('.fv-face');if(face)face.dataset.act='mPlay'};
/* ---------- the video player (Discord's: big play button, then a bar with play, time, seek, volume, fullscreen) ---------- */
const FS_IN='<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V5a1 1 0 0 1 1-1h4M15 4h4a1 1 0 0 1 1 1v4M20 15v4a1 1 0 0 1-1 1h-4M9 20H5a1 1 0 0 1-1-1v-4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>';
const FS_OUT='<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4v4a1 1 0 0 1-1 1H4M20 9h-4a1 1 0 0 1-1-1V4M15 20v-4a1 1 0 0 1 1-1h4M4 15h4a1 1 0 0 1 1 1v4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>';
const fsEl=()=>document.fullscreenElement||document.webkitFullscreenElement||null;
function buildPlayer(box,u){const v=document.createElement('video');v.className='fv-vid';v.playsInline=true;v.preload='auto';v.src=u;v.__want=true;v.volume=vol;v.muted=muted;
  const w=document.createElement('div');w.className='fv-live';w.tabIndex=0;w.__v=v;
  w.innerHTML='<span class="fv-spin" aria-hidden="true"></span><button class="fv-big" aria-label="Play">'+BIGPLAY+'</button>'+
    '<div class="fv-top"><span class="fv-tname"></span><button class="fv-tdl" data-act="mDl" data-tip="Download" aria-label="Download">'+icon('download',18)+'</button></div>'+
    '<div class="fv-ctl"><button class="fv-b fv-pp" aria-label="Pause">'+PAUSE+'</button>'+
    '<span class="fv-time"><span class="fv-cur">0:00</span><span class="fa-sl">/</span><span class="fv-tot">0:00</span></span>'+
    '<div class="fv-track" role="slider" aria-label="Seek" tabindex="-1"><i class="fv-buf"></i><i class="fv-prog"></i><i class="fv-knob"></i></div>'+
    '<div class="fv-vw"><button class="fv-b fv-vol" aria-label="Mute">'+VOL+'</button><div class="fv-vpop"><input type="range" class="fv-vr" min="0" max="1" step="0.01" aria-label="Volume"></div></div>'+
    '<button class="fv-b fv-fs" aria-label="Full screen">'+FS_IN+'</button></div>';
  w.insertBefore(v,w.firstChild);w.querySelector('.fv-tname').textContent=box.dataset.name||'';
  const $=c=>w.querySelector(c),pp=$('.fv-pp'),cur=$('.fv-cur'),tot=$('.fv-tot'),prog=$('.fv-prog'),knob=$('.fv-knob'),buf=$('.fv-buf'),tr=$('.fv-track'),vr=$('.fv-vr');
  let raf=0,idleT=0;
  const paint=()=>{const d=isFinite(v.duration)?v.duration:0,t=v.currentTime,r=d?Math.min(100,t/d*100):0;cur.textContent=fmtT(t);if(d)tot.textContent=fmtT(d);prog.style.width=r+'%';knob.style.left=r+'%';
    if(d&&v.buffered&&v.buffered.length)buf.style.width=Math.min(100,v.buffered.end(v.buffered.length-1)/d*100)+'%'};
  const loop=()=>{paint();raf=v.paused?0:requestAnimationFrame(loop)};
  const state=()=>{const on=!v.paused;w.classList.toggle('paused',!on);pp.innerHTML=on?PAUSE:PLAY;pp.setAttribute('aria-label',on?'Pause':'Play');if(on&&!raf)raf=requestAnimationFrame(loop);if(!on)paint();wake()};
  const wake=()=>{w.classList.remove('idle');clearTimeout(idleT);if(!v.paused)idleT=setTimeout(()=>{if(!v.paused&&!w.querySelector('.fv-vw:hover,.fv-ctl:hover,.fv-vr:focus')&&!tr.classList.contains('drag'))w.classList.add('idle')},2500)};
  w.__sync=()=>{v.volume=vol;v.muted=muted;if(document.activeElement!==vr)vr.value=muted?0:vol;volFill(vr);w.classList.toggle('muted',muted||vol===0)};w.__sync();
  const toggle=()=>{if(v.paused){pauseOthers(v);v.play().catch(()=>{})}else v.pause()};
  const fs=()=>{if(fsEl()===w){(document.exitFullscreen||document.webkitExitFullscreen).call(document)}else if(w.requestFullscreen||w.webkitRequestFullscreen)(w.requestFullscreen||w.webkitRequestFullscreen).call(w);else if(v.webkitEnterFullscreen)v.webkitEnterFullscreen()};
  ['play','pause','ended'].forEach(e=>v.addEventListener(e,state));
  ['timeupdate','loadedmetadata','durationchange','progress','seeked'].forEach(e=>v.addEventListener(e,paint));
  v.addEventListener('waiting',()=>w.classList.add('buffering'));['playing','canplay','pause'].forEach(e=>v.addEventListener(e,()=>w.classList.remove('buffering')));
  v.addEventListener('play',()=>{v.__want=true;pauseOthers(v)});v.addEventListener('pause',()=>{if(v.isConnected)v.__want=false});v.addEventListener('ended',()=>{v.__want=false});
  v.addEventListener('click',toggle);v.addEventListener('dblclick',fs);$('.fv-big').addEventListener('click',toggle);pp.addEventListener('click',toggle);$('.fv-fs').addEventListener('click',fs);
  $('.fv-vol').addEventListener('click',()=>A.aMute());
  vr.addEventListener('input',()=>setVol(+vr.value));
  w.addEventListener('pointermove',wake);w.addEventListener('pointerleave',()=>{if(!v.paused){clearTimeout(idleT);w.classList.add('idle')}});
  const seek=x=>{const d=v.duration;if(!isFinite(d))return;const r=tr.getBoundingClientRect();v.currentTime=Math.min(1,Math.max(0,(x-r.left)/r.width))*d;paint()};
  tr.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();tr.classList.add('drag');seek(e.clientX);const mv=ev=>seek(ev.clientX),up=()=>{tr.classList.remove('drag');document.removeEventListener('pointermove',mv);document.removeEventListener('pointerup',up);wake()};document.addEventListener('pointermove',mv);document.addEventListener('pointerup',up)});
  w.addEventListener('keydown',e=>{if(e.target===vr)return;const k=e.key;let hit=true;
    if(k===' '||k==='k'||k==='K')toggle();else if(k==='ArrowRight'||k==='l')v.currentTime=Math.min(v.duration||0,v.currentTime+5);else if(k==='ArrowLeft'||k==='j')v.currentTime=Math.max(0,v.currentTime-5);
    else if(k==='f'||k==='F')fs();else if(k==='m'||k==='M')A.aMute();else hit=false;if(hit){e.preventDefault();wake()}});
  /* v1.21.3: a full-screen video plays on repeat; leaving full screen stops the repeating */
  const fsc=()=>{const on=fsEl()===w;w.classList.toggle('fs',on);$('.fv-fs').innerHTML=on?FS_OUT:FS_IN;$('.fv-fs').setAttribute('aria-label',on?'Exit full screen':'Full screen');v.loop=on;if(on&&v.ended)v.play().catch(()=>{})};
  document.addEventListener('fullscreenchange',fsc);document.addEventListener('webkitfullscreenchange',fsc);
  v.addEventListener('error',()=>{fail(box,'This video can’t be played in your browser. Download it instead.');const b=w.closest('.fvid');if(b)b.classList.remove('playing');vids.delete(box.dataset.mk);w.remove()});
  state();return w}
A.mPlay=async el=>{const box=el.closest('.fvid');if(!box||box.__busy)return;const k=box.dataset.mk;let w=vids.get(k);
  if(w){if(w.parentNode!==box)box.appendChild(w);box.classList.add('playing');pauseOthers(w.__v);w.__v.play().catch(()=>{});return}
  box.__busy=true;setLoad(box,0);let u;try{u=await srcOf(box,p=>setLoad(box,p))}catch(e){box.__busy=false;fail(box,e&&e.message);return ICH.toast(e&&e.message||'Couldn’t load that video.','err')}
  box.__busy=false;setLoad(box,null);
  w=buildPlayer(box,u);vids.set(k,w);box.appendChild(w);box.classList.add('playing');pauseOthers(w.__v);w.__v.play().catch(()=>{});try{w.focus({preventScroll:true})}catch(_){}};
function pauseOthers(me){vids.forEach(w=>{const v=w.__v;if(v!==me&&!v.paused)v.pause()});auds.forEach(p=>{if(p.a&&p.a!==me&&!p.a.paused)p.a.pause()})}
A.mDl=async el=>{const box=el.closest('[data-mk]');if(!box||box.__dl)return;if(box.dataset.url){window.open(box.dataset.url,'_blank','noopener,noreferrer');return}const name=box.dataset.name||(box.querySelector('.ff-name,.fa-name')||{}).textContent||'file';
  box.__dl=true;setLoad(box,0);let u;try{u=await srcOf(box,p=>setLoad(box,p))}catch(e){box.__dl=false;setLoad(box,null);return ICH.toast(e&&e.message||'Couldn’t download that file.','err')}
  box.__dl=false;setLoad(box,null);const a=document.createElement('a');a.href=u;a.download=name;a.rel='noopener';a.style.display='none';document.body.appendChild(a);a.click();setTimeout(()=>a.remove(),100)};

/* ---------- the audio player ---------- */
const VK='ich-audio-vol';let vol=(()=>{const v=parseFloat(localStorage.getItem(VK));return isFinite(v)?Math.min(1,Math.max(0,v)):1})(),muted=false;
function syncAll(ak){document.querySelectorAll('.faud[data-ak="'+(window.CSS&&CSS.escape?CSS.escape(ak):ak)+'"]').forEach(syncBox)}
function syncBox(el){const p=auds.get(el.dataset.ak),a=p&&p.a,dur=a&&isFinite(a.duration)?a.duration:0,cur=a?a.currentTime:0;
  const pp=el.querySelector('.fa-pp');if(pp){const playing=!!(a&&!a.paused);if(pp.__p!==playing){pp.innerHTML=playing?PAUSE:PLAY;pp.__p=playing;pp.setAttribute('aria-label',playing?'Pause':'Play')}}
  el.classList.toggle('on',!!a);el.classList.toggle('loading',!!(p&&p.loading));
  const c=el.querySelector('.fa-cur');if(c)c.textContent=fmtT(cur);const t=el.querySelector('.fa-tot');if(t&&dur)t.textContent=fmtT(dur);
  const pr=dur?Math.min(100,cur/dur*100):0,pg=el.querySelector('.fa-prog'),kn=el.querySelector('.fa-knob');if(pg)pg.style.width=pr+'%';if(kn)kn.style.left=pr+'%';
  const bf=el.querySelector('.fa-buf');if(bf){let b=p&&p.loading?p.lp*100:0;if(a&&dur&&a.buffered&&a.buffered.length)b=a.buffered.end(a.buffered.length-1)/dur*100;bf.style.width=Math.min(100,b)+'%'}
  const vr=el.querySelector('.fa-vr');if(vr){if(document.activeElement!==vr)vr.value=muted?0:vol;volFill(vr)}el.classList.toggle('muted',muted||vol===0)}
/* the filled part of a volume slider (Chrome / Safari have no separate 'filled' part to style) */
function volFill(r){const x=Math.round((+r.value||0)*100);r.style.background='linear-gradient(to right,var(--vf) 0 '+x+'%,rgba(255,255,255,.3) '+x+'%) center/100% 4px no-repeat'}
A.aPlay=async el=>{const box=el.closest('.faud');if(!box)return;const ak=box.dataset.ak;let p=auds.get(ak);
  if(p&&p.a){if(p.a.paused){pauseOthers(p.a);p.a.play().catch(()=>{})}else p.a.pause();return}
  if(p&&p.loading)return;p={a:null,loading:true,lp:0};auds.set(ak,p);syncAll(ak);
  let u;try{u=await srcOf(box,v=>{p.lp=v;syncAll(ak)})}catch(e){auds.delete(ak);syncAll(ak);return ICH.toast(e&&e.message||'Couldn’t load that audio.','err')}
  const a=new Audio();a.preload='auto';a.src=u;a.volume=vol;a.muted=muted;p.a=a;p.loading=false;
  ['timeupdate','play','pause','ended','loadedmetadata','progress','durationchange','volumechange'].forEach(ev=>a.addEventListener(ev,()=>syncAll(ak)));
  a.addEventListener('ended',()=>{a.currentTime=0;syncAll(ak)});
  a.addEventListener('error',()=>{auds.delete(ak);syncAll(ak);ICH.toast('Your browser can’t play this audio file. Download it instead.','err')});
  pauseOthers(a);a.play().catch(()=>{});syncAll(ak)};
/* one volume for every player, like Discord (kept on this device) */
function volAll(){auds.forEach(p=>{if(p.a){p.a.muted=muted;p.a.volume=vol}});vids.forEach(w=>w.__sync&&w.__sync());document.querySelectorAll('.faud').forEach(syncBox)}
function setVol(x){vol=Math.min(1,Math.max(0,x));muted=false;try{localStorage.setItem(VK,String(vol))}catch(_){}volAll()}
A.aMute=()=>{muted=!muted&&vol>0;if(!muted&&vol===0)vol=1;volAll()};
document.addEventListener('input',e=>{const r=e.target;if(r.classList&&r.classList.contains('fa-vr'))setVol(+r.value)});
/* seeking: click or drag on the bar, or arrow keys */
function seekTo(tr,x){const box=tr.closest('.faud'),p=box&&auds.get(box.dataset.ak);if(!p||!p.a||!isFinite(p.a.duration))return false;const r=tr.getBoundingClientRect();p.a.currentTime=Math.min(1,Math.max(0,(x-r.left)/r.width))*p.a.duration;syncAll(box.dataset.ak);return true}
document.addEventListener('pointerdown',e=>{const tr=e.target.closest&&e.target.closest('.fa-track');if(!tr)return;
  const box=tr.closest('.faud'),p=box&&auds.get(box.dataset.ak);if(!p||!p.a){A.aPlay(tr);return}
  e.preventDefault();seekTo(tr,e.clientX);tr.classList.add('drag');
  const mv=ev=>seekTo(tr,ev.clientX),up=()=>{tr.classList.remove('drag');document.removeEventListener('pointermove',mv);document.removeEventListener('pointerup',up)};
  document.addEventListener('pointermove',mv);document.addEventListener('pointerup',up)});
document.addEventListener('keydown',e=>{const tr=e.target.closest&&e.target.closest('.fa-track');if(!tr||!/^Arrow(Left|Right)$/.test(e.key))return;const box=tr.closest('.faud'),p=auds.get(box.dataset.ak);if(!p||!p.a)return;
  e.preventDefault();p.a.currentTime=Math.max(0,p.a.currentTime+(e.key==='ArrowRight'?5:-5))});

/* ---------- keep players alive through redraws, drop ones that are gone ---------- */
let sweepT=0;function sweep(){clearTimeout(sweepT);sweepT=setTimeout(()=>{vids.forEach((w,k)=>{if(!w.isConnected){w.__v.pause();vids.delete(k)}});
  auds.forEach((p,k)=>{if(!document.querySelector('.faud[data-ak="'+(window.CSS&&CSS.escape?CSS.escape(k):k)+'"]')&&p.a){p.a.pause();auds.delete(k)}})},2500)}
new MutationObserver(ms=>{let hit=false,gone=false;for(const m of ms){for(const n of m.addedNodes){if(n.nodeType===1&&(n.matches&&n.matches('[data-mk]')||n.querySelector&&n.querySelector('[data-mk]'))){hit=true;break}}if(m.removedNodes.length)gone=true}
  if(hit)hydrate(document);if(gone&&(vids.size||auds.size))sweep()}).observe(document.documentElement,{childList:true,subtree:true});
F()&&F().onProgress(key=>document.querySelectorAll('[data-up="'+key+'"]').forEach(paintUp));

/* ---------- the offline preview: files go to this device's store when the message is sent ---------- */
async function commitLocal(m){if(ONLINE||!m||!(m.attach||[]).some(a=>a.up))return;
  try{const att=await Promise.all(m.attach.map(async a=>{if(!a.up)return a;const fid=await F().putStaged(a.up,{poster:a.poster});const o=Object.assign({},a,{fid});delete o.up;delete o.poster;return o}));
    const cur=ICH.IDB.get('messages',m.id);if(cur)ICH.IDB.put('messages',Object.assign({},cur,{attach:att}))}catch(e){ICH.toast(e&&e.message||'Couldn’t save that file.','err')}}

/* ---------- drag files onto the chat ---------- */
/* v1.23.2, redone. The old one counted dragenter / dragleave events: a message arriving while you dragged removed the element under
   the mouse, its dragleave never came, and the count was wrong from then on. A drop anywhere that wasn't the chat made the browser
   open the file instead of ICH, and a picture dragged from another site was ignored. Now the overlay shows for as long as the
   browser keeps saying a drag is over the page, a drop anywhere on the page counts, and web pictures are fetched. */
const chatEl=()=>document.getElementById('msgs')&&document.getElementById('composer');
const kinds=e=>[...((e.dataTransfer&&e.dataTransfer.types)||[])];let ownDrag=false;
const hasFiles=e=>!ownDrag&&(kinds(e).includes('Files')||kinds(e).includes('application/x-moz-file'));
const webPic=e=>!ownDrag&&kinds(e).includes('text/html')&&kinds(e).includes('text/uri-list');   /* a picture (or a link) from another page */
const onAi=e=>!!(e.target&&e.target.closest&&e.target.closest('#aiChat'));
let dT=0;const over=on=>{clearTimeout(dT);dT=0;if(on)dT=setTimeout(()=>over(false),400);if(document.body.classList.contains('fdrop')!==on)document.body.classList.toggle('fdrop',on)};
document.addEventListener('dragstart',()=>{ownDrag=true},true);document.addEventListener('dragend',()=>{ownDrag=false;over(false)},true);
/* dragend never comes if what you dragged was redrawn away; mouse moves only come when no drag is going on */document.addEventListener('mousemove',()=>{ownDrag=false},{passive:true,capture:true});
const dragging=e=>{const f=hasFiles(e);if(!f&&!(webPic(e)&&chatEl()))return;if(onAi(e))return;
  const tg=e.target&&e.target.closest?e.target:null;if(tg&&(tg.closest('input[type=file]')||(!f&&tg.closest('textarea,input'))))return;
  e.preventDefault();const ok=!!chatEl()&&!document.querySelector('.modal-back');try{e.dataTransfer.dropEffect=ok?'copy':'none'}catch(_){}over(ok&&f)};
window.addEventListener('dragenter',dragging,true);window.addEventListener('dragover',dragging,true);
/* folders come as empty files: leave them out */
function filesOf(dt){const out=[];let dirs=0;const items=[...(dt.items||[])].filter(i=>i.kind==='file');
  if(items.length)items.forEach(i=>{let en=null;try{en=i.webkitGetAsEntry&&i.webkitGetAsEntry()}catch(_){}if(en&&en.isDirectory){dirs++;return}const f=i.getAsFile();if(f)out.push(f)});
  if(!out.length&&!dirs)out.push(...(dt.files||[]));if(dirs&&!out.length)ICH.toast('Folders can’t be uploaded. Drop the files inside it instead.','err');return out}
async function fromWeb(html){const d=new DOMParser().parseFromString(html||'','text/html'),im=d.querySelector('img'),u=im&&im.getAttribute('src')||'';if(!/^(https?:|data:image\/)/i.test(u))return;
  try{const r=await fetch(u,{mode:'cors',credentials:'omit',referrerPolicy:'no-referrer'});if(!r.ok)throw 0;const b=await r.blob();if(!/^image\//.test(b.type))throw 0;
    let n='image';try{n=decodeURIComponent(new URL(u).pathname.split('/').pop())||n}catch(_){}if(!/\.\w{2,5}$/.test(n))n=n.slice(0,60)+'.'+b.type.split('/')[1].replace('jpeg','jpg').replace(/\W.*/,'');ICH.Chat.addFiles([new File([b],n.slice(-100),{type:b.type})])}
  catch(_){ICH.toast('That site doesn’t let its picture be copied. Save it first, then drop the saved file here.','err')}}
window.addEventListener('drop',e=>{over(false);const f=hasFiles(e),web=!f&&webPic(e);if(!f&&!web)return;if(onAi(e)||(e.target&&e.target.closest&&e.target.closest('input[type=file]')))return;
  if(web){/* a dragged link into the message box still pastes the link */if(!chatEl()||!/<img\b/i.test(e.dataTransfer.getData('text/html')))return;e.preventDefault();fromWeb(e.dataTransfer.getData('text/html'));return}
  e.preventDefault();if(document.querySelector('.modal-back'))return;
  if(!chatEl()||!ICH.Chat||!ICH.Chat.addFiles){ICH.toast(document.getElementById('msgs')?'You can’t send files here right now.':'Open a chat first, then drop the file.','err');return}
  const l=filesOf(e.dataTransfer);if(l.length)ICH.Chat.addFiles(l)},true);

ICH.Media={html,linkHtml,pendThumb,probe,hydrate,commitLocal,fileIcon,fmtT};
})();

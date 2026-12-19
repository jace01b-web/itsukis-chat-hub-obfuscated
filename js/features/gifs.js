/* js/features/gifs.js - v1.15.3 the picture / GIF viewer and GIF Favorites (like Discord).
 *
 * Viewer: a picture or GIF opens full size. There is no close button: click anywhere off the picture (or press Esc) to
 *   close it. Under it: the file name, a star (GIFs only) and Download.
 * Favorites: hover any GIF in chat (GIPHY or uploaded) and press the star in its top-right corner, or star it in the viewer
 *   or in the GIF picker. The GIF picker starts with a Favorites tile that opens them. They're kept with your account
 *   (pref "gifFavs" = ich2/prefs/<you>/gifFavs, which the rules already let you write), so they follow you to other devices.
 *   One favorite = {k, u | f, w, h, t, s?, sv?, at}:
 *     GIPHY     k = 'g:<giphy id>' (or 'u:<url>' for other links), u = the link the message used
 *     uploaded  k = 'f:<file id>',  f = the file id: the GIF itself stays where it was uploaded (ich2/files/<fid>)
 *   Sending an uploaded favorite points the new message at the same file (like forwarding). Those messages are marked
 *   ("r:1" in the file's preview) so deleting them never deletes the original upload (js/db/remote.js).
 */
(function(){
'use strict';
const ICH=window.ICH,{esc}=ICH,icon=ICH.icon,A=ICH.actions,S=()=>ICH.Store,F=()=>ICH.Files;
const KEY='gifFavs',MAX=200,BIG=15*1048576;
const STAR='<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8l2.82 5.72 6.31.92-4.57 4.45 1.08 6.29L12 17.21l-5.64 2.97 1.08-6.29-4.57-4.45 6.31-.92z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>';

/* ---------- what a GIF is ---------- */
const gid=u=>{const s=String(u||''),m=/giphy\.com\/media\/(?:v1\.[^/]+\/)?([A-Za-z0-9]{6,40})\//.exec(s)||/i\.giphy\.com\/(?:media\/)?([A-Za-z0-9]{6,40})(?:\/|\.(?:gif|webp))/.exec(s);return m?m[1]:null};
const okUrl=u=>typeof u==='string'&&u.length<800&&/^https:\/\//.test(u);
function keyOf(a){if(!a||a.type!=='gif')return null;if(a.fid&&F()&&F().FID.test(a.fid))return 'f:'+a.fid;
  if(okUrl(a.url)){const id=gid(a.url);return id?'g:'+id:'u:'+a.url}return null}
function list(){let l=S()?S().pref(KEY,[]):[];if(!Array.isArray(l))l=[];return l.filter(x=>x&&typeof x==='object'&&typeof x.k==='string'&&(x.u||x.f))}
const favSet=()=>new Set(list().map(x=>x.k));
const isFav=k=>!!k&&favSet().has(k);
function entryOf(a,m){const k=keyOf(a);if(!k)return null;
  const e={k,w:Math.round(+a.w||0)||0,h:Math.round(+a.h||0)||0,t:String(a.title||a.name||'GIF').replace(/[\u0000-\u001f]/g,'').slice(0,120)||'GIF',at:Date.now()};
  if(k[0]==='f'){e.f=a.fid;e.s=+a.size||0;const sv=m&&(m.flag==='n'||m.flag==='d')?'d':a.sv;if(/^[cnd]$/.test(sv||''))e.sv=sv}else e.u=a.url;
  return e}
/* add / remove. Returns true (added), false (removed) or null (couldn't) */
function setFav(k,entry,on){let l=list();const has=l.some(x=>x.k===k);if(on===undefined)on=!has;if(on===has)return on;
  if(on){if(!entry)return null;if(l.length>=MAX){ICH.toast('You can have up to '+MAX+' favorite GIFs. Remove a few first.','err');return null}l=[entry].concat(l)}
  else l=l.filter(x=>x.k!==k);
  S().setPref(KEY,l);paintSoon();return on}

/* ---------- the star (in chat, the viewer and the picker) ---------- */
const tipOf=on=>on?'Remove from Favorites':'Add to Favorites';
function starHtml(k,cls,on){if(!k)return '';if(on===undefined)on=isFav(k);
  return '<button type="button" class="'+(cls||'gfav')+(on?' on':'')+'" data-act="gifFav" data-gfk="'+esc(k)+'" data-tip="'+tipOf(on)+'" aria-pressed="'+on+'" aria-label="'+tipOf(on)+'">'+STAR+'</button>'}
/* the star for a message's GIF (only once it's really sent: an uploading GIF has no file yet) */
function chatStar(a){return a&&a.type==='gif'&&!a.up?starHtml(keyOf(a)):''}
let paintT=0;function paintSoon(){if(paintT)return;paintT=requestAnimationFrame(()=>{paintT=0;paint()})}
function paint(){const s=favSet();document.querySelectorAll('[data-gfk]').forEach(b=>{const on=s.has(b.dataset.gfk);if(b.classList.contains('on')===on&&b.dataset.tip===tipOf(on))return;
    b.classList.toggle('on',on);b.dataset.tip=tipOf(on);b.setAttribute('aria-label',tipOf(on));b.setAttribute('aria-pressed',on);const t=document.querySelector('.tip');if(t&&t.__t===b)t.textContent=tipOf(on)});
  document.querySelectorAll('.ex-grid[data-favs]').forEach(g=>{if(g.__favSig!==sig())drawFavs(g)});
  document.querySelectorAll('.gfav-tile').forEach(t=>t.replaceWith(tileEl()))}
const sig=()=>list().map(x=>x.k).join('|');
/* favorites changed on another device (or another tab) */
ICH.IDB.onChange(st=>{if(st==='settings')paintSoon()});

/* which GIF a star / viewer belongs to */
function msgAttach(el){const box=el&&el.closest&&el.closest('[data-mk]');if(!box)return null;const mk=box.dataset.mk,i=mk.lastIndexOf(':');if(i<0)return null;
  const m=ICH.IDB.get('messages',mk.slice(0,i)),a=m&&(m.attach||[])[+mk.slice(i+1)];return a?{a,m}:null}
A.gifFav=(el,e)=>{if(e){e.preventDefault();e.stopPropagation()}const k=el.dataset.gfk;if(!k)return;
  if(isFav(k)){setFav(k,null,false);return}
  let entry=null;
  const lb=el.closest('.lbx');if(lb&&lb.__a)entry=entryOf(lb.__a.a,lb.__a.m);
  if(!entry){const g=el.closest('[data-gphy]'),grid=g&&g.closest('.ex-grid');const x=grid&&(grid.__list||[]).find(y=>y.id===g.dataset.gphy);if(x)entry=entryOf({type:'gif',url:x.url,w:x.w,h:x.h,title:x.title})}
  if(!entry){const r=msgAttach(el);if(r)entry=entryOf(r.a,r.m)}
  if(!entry)return;if(entry.k!==k)return;
  const on=setFav(k,entry,true);if(on){el.classList.remove('pop');void el.offsetWidth;el.classList.add('pop')}};

/* ---------- the viewer ---------- */
const slug=s=>String(s||'').replace(/[^\w\- ]+/g,'').trim().replace(/\s+/g,'-').slice(0,60);
function nameFor(o){let n=String(o.name||'').replace(/[\\/:*?"<>|\u0000-\u001f]+/g,'').trim();
  const ext=o.kind==='gif'?'gif':(/^data:image\/(png|webp|gif)/.exec(o.src||'')||[])[1]||(/\.(png|webp|gif|jpe?g)(\?|$)/i.exec(o.src||'')||[])[1]||'jpg';
  if(!n||n.toLowerCase()==='image'||n.toLowerCase()==='gif')n=o.kind==='gif'?'gif':'image';
  if(o.kind==='gif'&&!/\.gif$/i.test(n))n=slug(n)||'gif';
  return /\.[a-z0-9]{2,5}$/i.test(n)?n:n+'.'+ext.toLowerCase().replace('jpeg','jpg')}
const proxy=id=>{const G=ICH.Guard,b=G&&G.bases&&G.bases()[0];return b?b+((ICH.CONFIG||{}).API_EP||'/api/z')+'?g='+encodeURIComponent(id):''};
async function blobOf(u){const id=gid(u),tries=[u];if(id){tries.push('https://i.giphy.com/media/'+id+'/giphy.gif');const p=proxy(id);if(p)tries.push(p)}
  for(const t of tries){try{const r=await fetch(t,{mode:'cors',credentials:'omit'});if(r.ok){const b=await r.blob();if(b.size)return b}}catch(_){}}
  throw new Error('fetch')}
function save(href,name){const a=document.createElement('a');a.href=href;a.download=name;a.rel='noopener';a.style.display='none';document.body.appendChild(a);a.click();setTimeout(()=>a.remove(),100)}
async function download(o,btn){if(btn&&btn.__busy)return;const name=nameFor(o);
  if(/^(data|blob):/.test(o.src||'')){save(o.src,name);return}
  if(btn){btn.__busy=true;btn.classList.add('busy')}
  try{const u=URL.createObjectURL(await blobOf(o.src));save(u,name);setTimeout(()=>URL.revokeObjectURL(u),60000)}
  catch(_){ICH.toast('Couldn’t download that. Opening it in a new tab instead.','err');try{window.open(o.src,'_blank','noopener')}catch(__){}}
  finally{if(btn){btn.__busy=false;btn.classList.remove('busy')}}}
/* o = {src, kind:'image'|'gif', name, a?, m?} (a = the message's attachment, for the star)
   v1.21.3: o.list = [{src,name,kind}] + o.index: a gallery like Discord's (arrows on the sides, ← → keys, swipe on a phone,
   "2 / 10" and a strip of the others to jump to). Download saves the picture you're looking at. */
function open(o){if(!o||!o.src)return;const list=Array.isArray(o.list)&&o.list.length>1?o.list:null;let idx=list?Math.max(0,Math.min(list.length-1,o.index|0)):0;
  const cur=()=>list?Object.assign({},o,list[idx],{a:null,m:null}):o;
  const label=x=>x.kind==='gif'?(x.name&&!/^gif$/i.test(x.name)?x.name:''):(x.name&&!/^image$/i.test(x.name)?x.name:'');
  const c0=cur(),shown=label(c0),k=!list&&o.kind==='gif'&&o.a?keyOf(o.a):null;
  return ICH.modal.open({raw:true,cls:'lightbox lbx'+(list?' lbx-gal':''),
    html:'<div class="lbx-media"><img src="'+esc(c0.src)+'" alt="'+esc(shown||(c0.kind==='gif'?'GIF':'Picture'))+'"></div>'+
      (list?'<button type="button" class="lbx-nav prev" data-lbxprev aria-label="Previous picture">'+icon('arrowl',22)+'</button><button type="button" class="lbx-nav next" data-lbxnext aria-label="Next picture">'+icon('arrowr',22)+'</button>'+
        '<div class="lbx-strip">'+list.map((x,i)=>'<button type="button" data-lbxgo="'+i+'" aria-label="Picture '+(i+1)+'"'+(i===idx?' class="on"':'')+'><img src="'+esc(x.src)+'" alt="" loading="lazy" decoding="async"></button>').join('')+'</div>':'')+
      '<div class="lbx-bar">'+(shown?'<span class="lbx-name" title="'+esc(shown)+'">'+esc(shown)+'</span>':'<span class="lbx-name"></span>')+'<span class="lbx-tools">'+
      (list?'<span class="lbx-count">'+(idx+1)+' / '+list.length+'</span>':'')+
      (k?starHtml(k,'lbx-b gstar'):'')+'<button type="button" class="lbx-b" data-lbxdl data-tip="Download" aria-label="Download">'+icon('download',20)+'</button></span></div>',
    mount:(el,close)=>{el.__a=o.a?{a:o.a,m:o.m}:null;el.querySelector('[data-lbxdl]').addEventListener('click',e=>{e.stopPropagation();download(cur(),e.currentTarget)});
      /* click off the picture (anywhere that isn't the picture or a button) closes it */
      el.addEventListener('mousedown',e=>{if(e.button!==0)return;if(e.target.closest('.lbx-media img,button,.lbx-strip'))return;close()});
      if(!list)return;
      const show=i=>{idx=(i+list.length)%list.length;const x=cur(),n=label(x),im=el.querySelector('.lbx-media img');im.src=x.src;im.alt=n||'Picture';
        const nm=el.querySelector('.lbx-name');nm.textContent=n;nm.title=n;el.querySelector('.lbx-count').textContent=(idx+1)+' / '+list.length;
        el.querySelectorAll('.lbx-strip button').forEach((b,j)=>b.classList.toggle('on',j===idx));const on=el.querySelector('.lbx-strip button.on');if(on&&on.scrollIntoView)on.scrollIntoView({block:'nearest',inline:'nearest'})};
      el.querySelector('[data-lbxprev]').addEventListener('click',e=>{e.stopPropagation();show(idx-1)});
      el.querySelector('[data-lbxnext]').addEventListener('click',e=>{e.stopPropagation();show(idx+1)});
      el.querySelector('.lbx-strip').addEventListener('click',e=>{const b=e.target.closest('[data-lbxgo]');if(b){e.stopPropagation();show(+b.dataset.lbxgo)}});
      const key=e=>{if(!el.isConnected){document.removeEventListener('keydown',key,true);return}
        if(e.key==='ArrowLeft'){e.preventDefault();e.stopPropagation();show(idx-1)}else if(e.key==='ArrowRight'){e.preventDefault();e.stopPropagation();show(idx+1)}};
      document.addEventListener('keydown',key,true);
      /* swipe left / right on a phone */
      let sx=null;el.addEventListener('touchstart',e=>{sx=e.touches.length===1?e.touches[0].clientX:null},{passive:true});
      el.addEventListener('touchend',e=>{if(sx==null)return;const dx=(e.changedTouches[0]||{}).clientX-sx;sx=null;if(Math.abs(dx)>50)show(idx+(dx<0?1:-1))},{passive:true})}})}
ICH.Viewer={open,download};

/* ---------- the GIF picker: a Favorites tile, then the favorites themselves ---------- */
const thumbOf=x=>{if(x.f)return '';const id=gid(x.u);return id?'https://i.giphy.com/media/'+id+'/200w.gif':x.u};
function tileEl(){const l=list(),t=document.createElement('button');t.type='button';t.className='gfav-tile';t.dataset.gfopen='1';t.setAttribute('aria-label','Favorites ('+l.length+')');
  const bg=l.find(x=>!x.f);t.innerHTML=(bg?'<img src="'+esc(thumbOf(bg))+'" alt="" loading="lazy">':'')+'<span class="gft-in">'+STAR+'<b>Favorites</b>'+(l.length?'<small>'+l.length+'</small>':'')+'</span>';
  return t}
/* put the tile first in a GIF grid (giphy.js calls this for the trending list; the offline preview's grid too) */
function addTile(grid){if(!grid||grid.querySelector('.gfav-tile'))return;grid.insertBefore(tileEl(),grid.firstChild)}
function favTile(x){const sz=x.s&&F()?F().fmtSize(x.s):'';
  return '<div class="gphy gfv'+(x.f?' gfv-up':'')+'" role="button" tabindex="0" data-gfsend="'+esc(x.k)+'" aria-label="Send '+esc(x.t)+'"'+(x.f?' data-gffid="'+esc(x.f)+'"':'')+'>'+
    (x.f?'<span class="gfv-name">'+esc(x.t)+(sz?'<small>'+sz+'</small>':'')+'</span><img alt="" hidden>':'<img src="'+esc(thumbOf(x))+'" alt="" loading="lazy">')+
    starHtml(x.k,'gfav',true)+'</div>'}
const io='IntersectionObserver' in window?new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){io.unobserve(e.target);loadUp(e.target)}}),{rootMargin:'200px 0px'}):null;
function loadUp(tile){const fid=tile.dataset.gffid,x=list().find(y=>y.f===fid);if(!fid||!F()||(x&&x.s>BIG))return;
  F().url(fid).then(u=>{const im=tile.querySelector('img');if(im){im.src=u;im.hidden=false;tile.classList.add('ready')}},err=>{tile.classList.add('gfv-dead');tile.dataset.tip=/deleted/i.test(err&&err.message||'')?'This GIF was deleted':'Couldn’t load this GIF'})}
function drawFavs(grid){const l=list();grid.__favSig=sig();
  grid.innerHTML='<div class="gfv-head"><button type="button" class="gfv-back" data-gfback aria-label="Back">'+icon('arrowl',18)+'</button>'+STAR+'<b>Favorites</b></div>'+
    (l.length?l.map(favTile).join(''):'<p class="muted pad gfv-empty">No favorite GIFs yet. Hover a GIF and press the star to add it here.</p>');
  grid.querySelectorAll('.gfv-up').forEach(t=>{const fid=t.dataset.gffid,u=F()&&F().cachedUrl(fid);if(u){const im=t.querySelector('img');im.src=u;im.hidden=false;t.classList.add('ready')}else if(io)io.observe(t);else loadUp(t)})}
function showFavs(grid){if(!grid)return;if(!grid.dataset.favs){grid.__prev=grid.innerHTML;grid.__prevList=grid.__list}grid.dataset.favs='1';grid.scrollTop=0;drawFavs(grid)}
function back(grid){delete grid.dataset.favs;grid.__favSig=null;
  if(ICH.Giphy&&grid.dataset.giphy){ICH.Giphy.fill(grid,'');return}
  grid.innerHTML=grid.__prev||'';grid.__list=grid.__prevList;addTile(grid)}
async function sendFav(k,tile){const x=list().find(y=>y.k===k);if(!x)return;const c=ICH.Chat&&ICH.Chat.ctxInfo(ICH.route);if(!c||!c.id)return;
  let a;
  if(x.f){if(tile){if(tile.__busy)return;tile.__busy=true}
    /* ask the database itself: this device may still have a copy of a file that has since been deleted */
    try{if(ICH.MODE==='online'&&ICH.Remote&&ICH.Remote.get){const m=await ICH.Remote.get('ich2/files/'+x.f+'/m');if(!m||typeof m!=='object')throw new Error('deleted')}else await F().meta(x.f)}
    catch(e){if(tile)tile.__busy=false;
      if(/deleted/i.test(e&&e.message||'')){setFav(k,null,false);return ICH.toast('That GIF was deleted, so it was removed from your Favorites.','err')}
      return ICH.toast('Couldn’t reach that GIF. Try again.','err')}
    if(tile)tile.__busy=false;
    a={type:'gif',fid:x.f,name:x.t,size:+x.s||0,w:x.w||0,h:x.h||0,mime:'image/gif'};if(x.sv)a.sv=x.sv}
  else a={type:'gif',url:x.u,w:x.w||300,h:x.h||220,title:x.t,src:'giphy'};
  ICH.popout.close();const rp=ICH.Chat.takeReply?ICH.Chat.takeReply(true):{};const r=S().sendMessage(c.id,Object.assign({text:'',attach:[a]},rp));if(!r.ok&&!r.undeliverable)return ICH.toast(r.error,'err');ICH.Chat.takeReply&&ICH.Chat.takeReply()}
document.addEventListener('click',e=>{const t=e.target.closest&&e.target.closest('.expick [data-gfopen],.expick [data-gfback],.expick [data-gfsend]');if(!t)return;
  if(e.target.closest('[data-act="gifFav"]'))return;/* the star on a favorite: handled by A.gifFav */
  e.preventDefault();e.stopPropagation();const grid=t.closest('.ex-grid');
  if(t.dataset.gfopen)showFavs(grid);else if(t.hasAttribute('data-gfback'))back(grid);else sendFav(t.dataset.gfsend,t)},true);
document.addEventListener('keydown',e=>{if(e.key!=='Enter'&&e.key!==' ')return;const t=e.target.closest&&e.target.closest('.expick [data-gfsend]');if(!t||e.target!==t)return;e.preventDefault();sendFav(t.dataset.gfsend,t)});

ICH.GifFavs={list,keyOf,isFav,entryOf,setFav,starHtml,chatStar,addTile,showFavs,paint,MAX};
})();

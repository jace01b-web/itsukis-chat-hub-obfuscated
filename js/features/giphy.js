/* js/features/giphy.js - GIF search powered by GIPHY (online only). The key allows 100 calls an hour, so every
 * search (and the trending list) is cached for the session and typing is debounced. */
(function(){
'use strict';
const ICH=window.ICH;if(ICH.MODE!=='online')return;
const {$,esc}=ICH,S=()=>ICH.Store;
const cache=(()=>{try{return JSON.parse(sessionStorage.getItem('ich-giphy')||'{}')}catch(_){return {}}})();
const save=()=>{try{sessionStorage.setItem('ich-giphy',JSON.stringify(cache))}catch(_){}};
/* v1.12: GIPHY blocked on this network (school filters)? Search goes through the ICH backend instead, and every GIF image
   that fails to load is retried from i.giphy.com and then from the backend's GIF fallback (GET /api/z?g=<id>). */
let viaProxy=false;
const proxyUrl=(id,small)=>{const G=ICH.Guard,b=G&&G.bases&&G.bases()[0];return b?b+(ICH.CONFIG.API_EP||'/api/z')+'?g='+encodeURIComponent(id)+(small?'&s=t':''):''};
const gifId=u=>{const m=/giphy\.com\/media\/(?:v1\.[^/]+\/)?([A-Za-z0-9]{6,40})\//.exec(String(u||''))||/i\.giphy\.com\/([A-Za-z0-9]{6,40})\.(gif|webp)/.exec(String(u||''));return m?m[1]:null};
async function direct(key,q){const k=ICH.CONFIG.GIPHY_KEY,u=key==='__trending'?'https://api.giphy.com/v1/gifs/trending?api_key='+k+'&limit=24&rating=pg-13':'https://api.giphy.com/v1/gifs/search?api_key='+k+'&q='+encodeURIComponent(q)+'&limit=24&rating=pg-13';
  const ctl=new AbortController(),t=setTimeout(()=>ctl.abort(),7000);
  try{const r=await fetch(u,{signal:ctl.signal});if(r.status===429)throw Object.assign(new Error('GIF search is busy (hourly limit). Try again in a bit.'),{busy:true});const j=await r.json();
    return (j.data||[]).map(g=>{const f=g.images&&(g.images.fixed_width||g.images.downsized)||{},o=g.images&&(g.images.downsized_medium||g.images.original)||f;return {id:g.id,title:g.title||'GIF',thumb:f.url,url:o.url||f.url,w:+(o.width||f.width)||300,h:+(o.height||f.height)||200}}).filter(g=>g.thumb)}
  finally{clearTimeout(t)}}
async function fetchGifs(q){const key=(q||'').trim().toLowerCase()||'__trending';if(cache[key])return cache[key];
  let list=null;
  if(!viaProxy){try{list=await direct(key,q)}catch(e){if(e.busy)throw e;viaProxy=true}}
  if(!list){const j=ICH.Guard?await ICH.Guard.call('gif',{body:{q:key==='__trending'?'':q},timeout:9000}):null;
    if(!j||!j.ok)throw new Error(j&&j.reason==='busy'?'GIF search is busy. Try again in a bit.':'GIFs are blocked on this network.');
    list=(j.list||[]).map(g=>Object.assign({},g,{thumb:proxyUrl(g.id,true)||g.thumb}))}
  cache[key]=list;save();return list}
/* any GIF picture that doesn't load: try i.giphy.com, then the backend */
document.addEventListener('error',e=>{const im=e.target;if(!im||im.tagName!=='IMG'||!im.closest('.gifimg,.gphy'))return;
  const id=im.dataset.gid||gifId(im.currentSrc||im.src);if(!id)return;im.dataset.gid=id;const n=+(im.dataset.gtry||0);im.dataset.gtry=n+1;
  const small=!!im.closest('.gphy');const next=n===0?'https://i.giphy.com/media/'+id+'/'+(small?'200w.gif':'giphy.gif'):n===1?proxyUrl(id,small):'';
  if(next)im.src=next;else{const box=im.closest('.gifimg');if(box)box.classList.add('gif-dead')}},true);
/* v1.15.3: each result has a star (GIF Favorites, js/features/gifs.js), and the trending list starts with the Favorites tile */
function render(grid,list,q){const GF=ICH.GifFavs;grid.dataset.giphy='1';delete grid.dataset.favs;
  grid.innerHTML=list.length?list.map(g=>{const k=GF&&GF.keyOf({type:'gif',url:g.url});return '<div class="gphy" role="button" tabindex="0" data-gphy="'+esc(g.id)+'" aria-label="'+esc(g.title)+'"><img src="'+esc(g.thumb)+'" alt="" loading="lazy">'+(k?GF.starHtml(k):'')+'</div>'}).join(''):'<p class="muted pad">No GIFs found.</p>';grid.__list=list;
  if(!(q||'').trim()&&GF)GF.addTile(grid)}
async function fill(grid,q){grid.dataset.giphy='1';delete grid.dataset.favs;grid.innerHTML='<p class="muted pad">Loading GIFs…</p>';try{const l=await fetchGifs(q);if(grid.dataset.favs)return;render(grid,l,q)}catch(e){if(grid.dataset.favs)return;grid.innerHTML='<p class="muted pad">'+esc(e.message||'GIFs unavailable.')+'</p>';if(!(q||'').trim()&&ICH.GifFavs)ICH.GifFavs.addTile(grid)}}
new MutationObserver(()=>{const g=document.querySelector('.expick .ex-grid.gifs:not([data-giphy])');if(g){const note=g.nextElementSibling;if(note&&note.tagName==='SMALL')note.innerHTML='Powered by GIPHY';fill(g,($('#exq')||{}).value||'')}}).observe(document.documentElement,{childList:true,subtree:true});
let t=null;document.addEventListener('input',e=>{if(e.target.id!=='exq')return;const g=document.querySelector('.expick .ex-grid.gifs');if(!g)return;e.stopImmediatePropagation();clearTimeout(t);t=setTimeout(()=>fill(g,e.target.value),450)},true);
const sendG=b=>{const grid=b.closest('.ex-grid');const g=(grid.__list||[]).find(x=>x.id===b.dataset.gphy);if(!g)return;
  const c=ICH.Chat.ctxInfo(ICH.route);ICH.popout.close();const rp=ICH.Chat.takeReply?ICH.Chat.takeReply(true):{};const r=S().sendMessage(c.id,Object.assign({text:'',attach:[{type:'gif',url:g.url,w:g.w,h:g.h,title:g.title,src:'giphy'}]},rp));if(!r.ok&&!r.undeliverable)return ICH.toast(r.error,'err');ICH.Chat.takeReply&&ICH.Chat.takeReply()};
document.addEventListener('click',e=>{const b=e.target.closest('[data-gphy]');if(!b||e.target.closest('[data-act="gifFav"]'))return;sendG(b)},true);
document.addEventListener('keydown',e=>{if(e.key!=='Enter'&&e.key!==' ')return;const b=e.target.closest&&e.target.closest('[data-gphy]');if(!b||e.target!==b)return;e.preventDefault();sendG(b)});
ICH.Giphy={fill,search:fetchGifs};/* v1.21.5: search is also used by the profile editor's Choose GIF */
})();

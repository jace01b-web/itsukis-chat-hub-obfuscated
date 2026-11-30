/* js/features/giphy.js - GIF search powered by GIPHY (online only). The key allows 100 calls an hour, so every
 * search (and the trending list) is cached for the session and typing is debounced. */
(function(){
'use strict';
const ICH=window.ICH;if(ICH.MODE!=='online')return;
const {$,esc}=ICH,S=()=>ICH.Store;
const cache=(()=>{try{return JSON.parse(sessionStorage.getItem('ich-giphy')||'{}')}catch(_){return {}}})();
const save=()=>{try{sessionStorage.setItem('ich-giphy',JSON.stringify(cache))}catch(_){}};
async function fetchGifs(q){const key=(q||'').trim().toLowerCase()||'__trending';if(cache[key])return cache[key];
  const k=ICH.CONFIG.GIPHY_KEY,u=key==='__trending'?'https://api.giphy.com/v1/gifs/trending?api_key='+k+'&limit=24&rating=pg-13':'https://api.giphy.com/v1/gifs/search?api_key='+k+'&q='+encodeURIComponent(q)+'&limit=24&rating=pg-13';
  const r=await fetch(u);if(r.status===429)throw new Error('GIF search is busy (hourly limit). Try again in a bit.');const j=await r.json();
  const list=(j.data||[]).map(g=>{const f=g.images&&(g.images.fixed_width||g.images.downsized)||{},o=g.images&&(g.images.downsized_medium||g.images.original)||f;return {id:g.id,title:g.title||'GIF',thumb:f.url,url:o.url||f.url,w:+(o.width||f.width)||300,h:+(o.height||f.height)||200}}).filter(g=>g.thumb);
  cache[key]=list;save();return list}
function render(grid,list){grid.dataset.giphy='1';grid.innerHTML=list.length?list.map(g=>'<button class="gphy" data-gphy="'+esc(g.id)+'" aria-label="'+esc(g.title)+'"><img src="'+esc(g.thumb)+'" alt="" loading="lazy"></button>').join(''):'<p class="muted pad">No GIFs found.</p>';grid.__list=list}
async function fill(grid,q){grid.dataset.giphy='1';grid.innerHTML='<p class="muted pad">Loading GIFs…</p>';try{render(grid,await fetchGifs(q))}catch(e){grid.innerHTML='<p class="muted pad">'+esc(e.message||'GIFs unavailable.')+'</p>'}}
new MutationObserver(()=>{const g=document.querySelector('.expick .ex-grid.gifs:not([data-giphy])');if(g){const note=g.nextElementSibling;if(note&&note.tagName==='SMALL')note.innerHTML='Powered by GIPHY';fill(g,($('#exq')||{}).value||'')}}).observe(document.documentElement,{childList:true,subtree:true});
let t=null;document.addEventListener('input',e=>{if(e.target.id!=='exq')return;const g=document.querySelector('.expick .ex-grid.gifs');if(!g)return;e.stopImmediatePropagation();clearTimeout(t);t=setTimeout(()=>fill(g,e.target.value),450)},true);
document.addEventListener('click',e=>{const b=e.target.closest('[data-gphy]');if(!b)return;const grid=b.closest('.ex-grid');const g=(grid.__list||[]).find(x=>x.id===b.dataset.gphy);if(!g)return;
  const c=ICH.Chat.ctxInfo(ICH.route);ICH.popout.close();const r=S().sendMessage(c.id,{text:'',attach:[{type:'gif',url:g.url,w:g.w,h:g.h,title:g.title,src:'giphy'}]});if(!r.ok&&!r.undeliverable)ICH.toast(r.error,'err')},true);
})();

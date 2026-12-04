/* js/core/boot.js - open IndexedDB, seed ONCE, then Log In / Register gate, then the app */
(function(){
'use strict';
const ICH=window.ICH,{$}=ICH;
ICH.initMeta=function(){if(!ICH.IDB.meta.get('questEpoch'))ICH.IDB.meta.set('questEpoch',Date.now());if(!ICH.IDB.meta.get('saleEnd'))ICH.IDB.meta.set('saleEnd',Date.now()+4*864e5+5*36e5)};
async function dropStaleCaches(){
  try{if(navigator.serviceWorker){const rs=await navigator.serviceWorker.getRegistrations();for(const r of rs)await r.unregister()}
      if(window.caches){const ks=await caches.keys();for(const k of ks)await caches.delete(k)}}catch(_){}
}
/* enter the app for the logged-in session user */
ICH.startApp=function(){
  const D=ICH.IDB;D.meta.set('me',D.meta.get('session'));
  document.body.classList.remove('auth-ready');ICH.applyAppearance();ICH.Shell.build();
  const last=D.meta.get('lastRoute'),h=(location.hash&&location.hash.length>2)?location.hash:(last&&!/^#\/(settings|serversettings)/.test(last)?last:'#/friends/online');
  const parts=h.replace(/^#\/?/,'').split('/').map(decodeURIComponent);ICH.route={page:parts[0]||'friends',a:parts[1]||null,b:parts[2]||null};
  if(!ICH.pages[ICH.route.page])ICH.route={page:'friends',a:'online',b:null};
  if(!/^#\/(settings|serversettings)/.test(h))ICH.lastMain=h;
  ICH.setHash(ICH.route.page==='friends'&&!parts[1]?'#/friends/online':h);
  try{ICH.render(true)}catch(e){console.error('[ich] first draw',e)}document.body.classList.add('ready');ICH.ready=true;
  startInDms(h);
};
/* v1.11.1: every launch opens your most recent DM (Discord-style), unless the address is an invite link.
   DMs arrive a moment after sign-in, so wait for them, and give up as soon as you go somewhere yourself. */
function startInDms(h){if(/^#\/invite\//.test(h||''))return;const S=ICH.Store,t0=Date.now();let seen=0;
  const pick=()=>{const l=(S.dms?S.dms():[]).filter(d=>d&&d.id);if(!l.length)return null;return l.slice().sort((a,b)=>(b.lastAt||0)-(a.lastAt||0))[0]};
  if(ICH.route.page!=='dm'){ICH.route={page:'friends',a:'online',b:null};ICH.setHash('#/friends/online');try{ICH.render(true)}catch(_){}}
  const here=location.hash;
  (function tick(){if(location.hash!==here||!ICH.ready)return;if(ICH.route.page==='dm')return;
    const d=pick();if(d){if(!seen)seen=Date.now();if(Date.now()-seen>=1200||Date.now()-t0>6000)return ICH.go('dm/'+d.id)}
    if(Date.now()-t0<8000)setTimeout(tick,250)})()}
async function boot(){
  dropStaleCaches();const loading=$('#boot');
  if(ICH.MODE==='online'){ICH.applyAppearance();return ICH.onlineBoot()}
  try{
    const D=await ICH.IDB.init();
    /* v1 demo data (burgundy build, no accounts/passwords) is refreshed once; imported data is NEVER touched */
    if(D.meta.get('seeded')&&D.meta.get('seedVersion',0)<ICH.SEED_VERSION&&D.meta.get('dataMode','demo')!=='imported'){await D.createBackup('Before demo data refresh');await D.wipeAll();}
    if(!D.meta.get('seeded')){ICH.seed();await ICH.Auth.afterSeed();D.meta.set('session',null)}
    ICH.initMeta();await D.flush();
    D.onChange(store=>{if(ICH.ready)ICH.refresh([store])});
    ICH.applyAppearance();
    window.addEventListener('hashchange',()=>{if(!/^#\/(settings|serversettings)/.test(location.hash))ICH.lastMain=location.hash});
    const sess=D.meta.get('session');
    if(sess&&ICH.Store.user(sess)&&!ICH.Store.user(sess).deleted)ICH.startApp();
    else ICH.Auth.show(D.all('credentials').length?'login':(D.all('accounts').length?'claim':'login'));
    if(loading)loading.remove();
  }catch(e){console.error(e);if(loading)loading.innerHTML='<div class="boot-err"><h2>Couldn\u2019t start</h2><p>'+ICH.esc(e.message)+'</p><p>IndexedDB is required. Private windows in some browsers disable it.</p></div>'}
}
const orig=ICH.render;ICH.render=function(f){document.body.dataset.page=ICH.route.page;return orig(f)};
document.addEventListener('DOMContentLoaded',boot);
window.addEventListener('error',e=>console.error('ICH error',e.message));
})();

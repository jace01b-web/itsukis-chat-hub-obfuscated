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
  /* v1.20.5: start where you were last time (saved per account in this browser); the very first time, on Online friends
     (on a phone: the Home list with your DMs, like Discord's app) */
  const meId=D.meta.get('session');let saved=null;try{saved=localStorage.getItem('ich-last:'+meId)}catch(_){}
  const okLast=x=>x&&x.length>2&&!/^#\/(settings|serversettings|invite)\b/.test(x),metaLast=D.meta.get('lastRoute'),last=okLast(saved)?saved:(okLast(metaLast)?metaLast:null);
  const hasHash=location.hash&&location.hash.length>2,h=hasHash?location.hash:(last||'#/friends/online');ICH.firstVisit=!hasHash&&!last;
  const parts=h.replace(/^#\/?/,'').split('/').map(decodeURIComponent);ICH.route={page:parts[0]||'friends',a:parts[1]||null,b:parts[2]||null};
  if(!ICH.pages[ICH.route.page])ICH.route={page:'friends',a:'online',b:null};
  if(!/^#\/(settings|serversettings)/.test(h))ICH.lastMain=h;
  ICH.setHash(ICH.route.page==='friends'&&!parts[1]?'#/friends/online':h);
  try{ICH.render(true)}catch(e){console.error('[ich] first draw',e)}document.body.classList.add('ready');ICH.ready=true;
  startHere(h);
};
/* v1.20.5 (replaces "every launch opens your most recent DM"): you start where you were. The first time: Online friends,
   and on a phone the Home list (friends and DMs) slides in, like Discord's app. */
function startHere(h){if(/^#\/invite\//.test(h||''))return;if(!ICH.firstVisit)return;
  if(ICH.route.page!=='friends'||ICH.route.a!=='online'){ICH.route={page:'friends',a:'online',b:null};ICH.setHash('#/friends/online');try{ICH.render(true)}catch(_){}}
  if(innerWidth<=900)setTimeout(()=>{try{ICH.actions.mobHome&&ICH.actions.mobHome()}catch(_){}},350)}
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

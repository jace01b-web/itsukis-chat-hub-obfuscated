/* ==========================================================================
 * js/loader.js - boots the app.
 *   1. imports the Firebase SDK once and exposes it as window.FB
 *   2. downloads every file in APP_MANIFEST.js in parallel and runs them in order
 * The build-version <meta> tag is appended as ?v= to every file so a new build is never served stale.
 * ========================================================================== */
(function(){
  'use strict';
  var M=window.APP_MANIFEST;
  var meta=document.querySelector('meta[name="build-version"]');
  var Q=meta&&meta.content?'?v='+encodeURIComponent(meta.content):'';

  function fail(msg){
    console.error('[loader]',msg);
    var h=document.getElementById('loadingHint'),r=document.getElementById('loadingRetry');
    if(h)h.textContent='Failed to start: '+String(msg).slice(0,200);
    if(r)r.classList.remove('hidden');
    try{window.ICHBoot.fail();window.ICHBoot.reveal()}catch(_){document.documentElement.classList.remove('booting')}
  }
  function backToLoader(){
    try{if(typeof show==='function'){show('loadingPage')}}catch(_){}
    try{
      ['authPage','homePage','chatPage'].forEach(function(id){var e=document.getElementById(id);if(e)e.classList.add('hidden')});
      var lp=document.getElementById('loadingPage');if(lp)lp.classList.remove('hidden','ld-gone');
      var m=document.getElementById('modalRoot');if(m)m.innerHTML='';
    }catch(_){}
  }
  var BOOT=window.ICHBoot||{prog:function(){},phase:function(){},step:function(){},done:function(){},fail:function(){},reveal:function(){}};

  // start downloading the app files right away, while the Firebase SDK is still loading.
  // v54.11.1: NOT when index.html's raw-link bootstrap is in charge (window.__ICH_RAW). It already
  // prefetches every file from GitHub, and a <link rel=preload href="js/..."> is not redirected
  // by it - in a launcher window that meant ~80 requests for js/... on the LAUNCHER's server
  // (all 404s), or invalid URLs in about:blank.
  if(!window.__ICH_RAW)M.js.forEach(function(f){
    var l=document.createElement('link');
    l.rel='preload';l.as='script';l.href='js/'+f+Q;
    document.head.appendChild(l);
  });

  var base='https://www.gstatic.com/firebasejs/'+M.firebase.version+'/';
  // Firebase Storage (file uploads) is loaded on the side: if it fails, chat still works, only uploads are off.
  // It is NOT merged into window.FB because it exports its own `ref`, which would clash with the database one.
  // (never waited for: a slow or blocked storage script must not be able to delay or break startup)
  var storageP=M.firebase.storage?import(base+M.firebase.storage+'.js').catch(function(e){console.warn('[loader] firebase-storage unavailable',e);return null}):Promise.resolve(null);
  storageP.then(function(st){window.FBS=st});
  /* v54.11.1: say WHAT failed. A blocked gstatic.com (school filter, ad blocker, offline) used to
     surface as the browser's raw "Failed to fetch dynamically imported module: https://...". */
  Promise.all(M.firebase.modules.map(function(n){return import(base+n+'.js').catch(function(e){
      throw new Error('Could not load the Firebase SDK ('+n+') from www.gstatic.com. A network filter, an ad blocker or being offline can cause this. ('+(e&&e.message||e)+')');
    })}))
    .then(function(mods){
      window.FB=Object.assign.apply(null,[{}].concat(mods));
      /* v54.11.1: no page but the loading screen until js/core/boot.js (always last) has run -
         an early auth callback used to show the sign-in page while later files were still
         loading, and then the page could be yanked away if one of them failed. boot.js clears it. */
      window.__ICH_LOADING=true;
      return new Promise(function(resolve,reject){
        var left=M.js.length,failed=null,total=M.js.length;
        BOOT.step('js');BOOT.phase('Starting the app — 0 of '+total);
        function tick(){if(!failed)BOOT.phase('Starting the app — '+(total-left)+' of '+total);BOOT.prog(90+Math.round(6*(total-left)/total))}
        M.js.forEach(function(f){
          var s=document.createElement('script');
          s.src='js/'+f+Q;
          s.async=false;                       // download in parallel, execute in insertion order
          s.onload=function(){left--;tick();if(left===0)failed?reject(failed):resolve()};
          /* v54.11.1: the scripts after a failed one still run (async=false keeps ORDER, it does
             not stop on errors), so without this the app used to boot half-wired - js/core/boot.js
             (always last) showed the sign-in page with a feature file missing. The flag tells
             boot.js to stay on the error instead. */
          s.onerror=function(){
            window.__ICH_LOAD_FAILED=window.__ICH_LOAD_FAILED||('js/'+f);
            failed=failed||new Error('Could not load js/'+f);
            /* Files that already ran may have shown a page in the meantime (the auth listener in
               chat/live-sync.js shows the sign-in page as soon as Firebase answers). Put the
               loading screen back over it and say what is missing - now, not after the rest. */
            backToLoader();fail(failed.message);
            left--;tick();if(left===0)reject(failed)};
          document.head.appendChild(s);
        });
      });
    })
    .catch(function(e){fail(e&&e.message||e)});
})();

/* ==========================================================================
 * js/core/boot.js
 * Boot: decide which page to show first
 * Loaded by js/loader.js (load order lives in js/manifest.js).
 * All js files share one global scope, so functions/consts here are visible to the others.
 * ========================================================================== */
'use strict';

/* ---------- Bridge to the self-contained modules ----------
 * js/features/voice-channel.js is a standalone IIFE - it is deliberately isolated from the rest
 * of the app and can only reach it through `window`. In the single-file build everything else
 * lives inside one module scope, so these functions are NOT on window unless we put them there.
 * Without this, the voice panel's settings button and its "View Profile" item do nothing in
 * production while working perfectly in the test harness. */
try{
  window.openSettings=openSettings;
  window.openUserProfile=openUserProfile;
  window.openAccount=openAccount;
}catch(e){console.warn('[boot] could not export UI entry points',e)}

/* ---------- Boot ---------- */
const BOOTUI=window.ICHBoot||{prog(){},phase(){},step(){},done(){},fail(){},reveal(){}};
(async function init(){
  window.__ICH_LOADING=false;     // every file before this one has run (js/loader.js)
  /* v54.11.1: a file listed before this one failed to load (js/loader.js records which). Every
     later file still ran, so the app would look normal while missing that piece. Stay on the
     loading screen's error instead - it already names the file and offers Reload. */
  if(window.__ICH_LOAD_FAILED){
    console.error('[boot] not starting: '+window.__ICH_LOAD_FAILED+' did not load');
    try{BOOTUI.fail();BOOTUI.reveal()}catch(_){}
    return;
  }
  let settled=false;
  BOOTUI.step('net');BOOTUI.prog(96);BOOTUI.phase('Connecting…');
  DB.settle().then(()=>settled=true);
  setTimeout(()=>{
    if(settled||view.page!=='loadingPage')return;
    // Diagnostic: report what this window can actually do (launcher/about:blank windows often lack storage)
    let dx=[];
    dx.push('page='+location.protocol);
    try{localStorage.setItem('_t','1');localStorage.removeItem('_t');dx.push('localStorage=ok')}catch(e){dx.push('localStorage=BLOCKED')}
    try{dx.push('indexedDB='+(window.indexedDB?'ok':'MISSING'))}catch(e){dx.push('indexedDB=BLOCKED')}
    dx.push('online='+navigator.onLine);
    $('#loadingHint').textContent="This is taking longer than expected. ["+dx.join(', ')+"]";
    $('#loadingRetry').classList.remove('hidden');
  },10000);
  /* v54.11.1: index.html wires the Reload button itself (window.ICHBoot.retry), because in an
     about:blank launcher window location.reload() lands on a BLANK page. Only fall back to a
     plain reload if that driver is somehow missing. */
  if(!(window.ICHBoot&&window.ICHBoot.retry))$('#loadingRetry').onclick=()=>location.reload();
  await DB.settle();
  /* settle() stops waiting after 12s. On a slow connection that used to land here with nobody
     "signed in yet" and show the sign-in page - which looked exactly like being logged out on
     reopen - even though the saved login came through a moment later. Keep the loading screen up
     and keep waiting; the saved login is only abandoned once Firebase has actually answered. */
  if(!DB.authResolved()){
    const hint=$('#loadingHint');if(hint)hint.textContent='Still reconnecting to your account\u2026';
    const retry=$('#loadingRetry');if(retry)retry.classList.remove('hidden');
    await Promise.race([DB.authReady,new Promise(r=>setTimeout(r,90000))]);
    await DB.settle();
  }
  ME=DB.currentUser();
  checkForcedVersion(); // re-evaluate now that ME (and so owner status) is actually known
  if(ME){
    // servers / channels / roles listeners, and restore the last server that was open
    try{
      DModel.start(ME.id);
      try{DBoost.start(ME.id)}catch(e){console.warn('[boot] boost model failed to start',e)}
      const last=localStorage.getItem(sidKey());
      view.sid=last||DModel.ICH_ID;
    }catch(e){console.warn('[boot] server model failed to start',e);view.sid=DModel.ICH_ID}
    applyStyle(document.documentElement,ME.settings);goHome();
    // somebody opened an invite link: offer to join once the shell is up
    try{setTimeout(()=>{try{handleInviteLink()}catch(e){console.warn('[boot] invite link',e)}},900)}catch(_){}
    // Browsers block audio until the user interacts with the page at least
    // once — so try immediately (works if this reload came from an in-app
    // navigation) and otherwise retry on the very first click/keypress.
    if(ME.settings.music&&ME.settings.music.enabled){
      MusicPlayer.applyPrefs(ME.settings.music);
      const retryOnce=()=>{MusicPlayer.applyPrefs(ME.settings.music);document.removeEventListener('click',retryOnce);document.removeEventListener('keydown',retryOnce)};
      document.addEventListener('click',retryOnce,{once:true});
      document.addEventListener('keydown',retryOnce,{once:true});
    }
  }
  else if(DB.hadSessionError()){
    // couldn't confirm the account (network) — do NOT ask for a username; offer a reload instead
    show('loadingPage');
    const pg=$('#loadingPage');if(pg)pg.classList.remove('ld-gone','hidden');
    BOOTUI.fail();
    $('#loadingHint').textContent="Couldn't reach the server to load your account.";
    $('#loadingRetry').classList.remove('hidden');
  }
  else if(DB.needsProfile()){
    show('authPage');modalPickUsername();
    /* Safety net: if the profile turns out to exist after all (it simply had not arrived yet), drop the
       box and go in, rather than leaving a username prompt over somebody who is already signed in. */
    const off=DB.onChange(()=>{
      if(DB.currentUser()){off();$('#modalRoot').innerHTML='';goHome()}
    });
  }
  else{
    show('authPage');
    /* A window that cannot store anything (some about:blank / sandboxed launcher windows) can never
       remember a login. Say so, instead of leaving it looking like the site forgot you. */
    try{localStorage.setItem('_t','1');localStorage.removeItem('_t')}
    catch(_){setTimeout(()=>{try{toast('This window blocks browser storage, so it cannot remember your login. Open the site in a normal tab to stay signed in.','bad')}catch(__){}},800)}
  }
  // Fade the loading screen out ON TOP of whichever page just appeared (the session-error branch
  // above deliberately keeps it up, so it is the one case that skips this).
  if(!(!ME&&DB.hadSessionError()))BOOTUI.done();
})();

/* ==========================================================================
 * js/core/state.js
 * Shared app state (ME, view), clipboard helper and toasts
 * Loaded by js/loader.js (load order lives in js/manifest.js).
 * All js files share one global scope, so functions/consts here are visible to the others.
 * ========================================================================== */
'use strict';

/* ---------- 3. Auth helpers ---------- */
let ME=null;
/* v54.11.1: the last server you had open is remembered PER ACCOUNT. It used to be one device-wide
   'ich.sid', so a second account signing in on the same browser was sent to the first account's
   last server (and learned its id). */
/* v54.11.1: reload that also works in a launcher window. In an about:blank window the launcher
   wrote this page into, location.reload() loads a BLANK page (or the launcher itself). There the
   raw-link bootstrap in index.html can fetch a fresh copy instead (ICHBoot.retry). */
function safeReload(){
  try{
    const B=window.ICHBoot;
    if(!B||!B.canReload||B.canReload()){location.reload();return}
    if(window.__ICH_RAW&&B.retry){try{toast('Reloading\u2026')}catch(_){}B.retry();return}
    try{toast('This window can\u2019t reload itself. Close it and open Itsukis Chat Hub again from your launcher.','bad')}catch(_){}
  }catch(_){try{location.reload()}catch(__){}}
}
function sidKey(){try{return (typeof ME!=='undefined'&&ME&&ME.id!=null)?'ich.sid.'+ME.id:'ich.sid'}catch(_){return 'ich.sid'}}
let view={page:'loadingPage',mode:null,section:null,roomKey:null,pending:[],pendingFiles:[],mentionSel:0,replyingTo:null,editingId:null};

/* ---------- Toasts ---------- */
// Copies text to the clipboard. Falls back to a hidden textarea when the async Clipboard API is
// unavailable (launcher / about:blank windows, older browsers, non-secure contexts).
async function copyText(t){
  try{if(navigator.clipboard&&navigator.clipboard.writeText){await navigator.clipboard.writeText(t);return true}}catch(_){}
  try{
    const ta=document.createElement('textarea');ta.value=t;ta.setAttribute('readonly','');
    ta.style.cssText='position:fixed;top:0;left:0;opacity:0;pointer-events:none';
    document.body.appendChild(ta);ta.select();ta.setSelectionRange(0,t.length);
    const ok=document.execCommand('copy');ta.remove();return ok;
  }catch(_){return false}
}
function toast(msg,type=''){
  const t=document.createElement('div');t.className='toast '+type;t.textContent=msg;
  $('#toasts').appendChild(t);setTimeout(()=>t.remove(),4000);
}

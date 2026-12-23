/* js/core/shield.js - the page's own defences (v1.10). Loaded FIRST.
 *
 * Be straight about what this is: anything that runs in a browser can be taken apart by the person sitting at it, so
 * this layer only makes casual tampering hard and noisy. The things that actually stop abuse are the database rules and
 * the Vercel backend (see SETUP_SECURITY.md) - they don't care what the page says.
 *
 *   - devtools: shortcuts and the right-click menu are blocked; an open developer-tools window is detected (debugger
 *     timing, a console getter, window size). Mode (sec/cfg/devtools): off | soft (cover the page until it's closed) |
 *     hard (cover the page, report it, sign the account out). Account 3000 is exempt. Default: hard.
 *   - a Content-Security-Policy in index.html refuses scripts from any host except Firebase (gstatic + the database) and jsDelivr
 *   - foreign <script> tags added after load are removed and reported
 *   - Shield / Guard are locked so a pasted snippet can't swap them out
 *   - a warning in the console against pasting code
 */
(function(){
'use strict';
if(window.__ICH_SHIELD)return;
const ICH=window.ICH=window.ICH||{};
const S={mode:'hard',released:false,open:false,covered:false,loggedIn:()=>!!(ICH.Remote&&ICH.Remote.ready)};
window.__ICH_SHIELD=1;
/* v1.24.2: test helpers (a fake database, window.ICH left open) only work on this computer's own address, never on a real site */
ICH.DEV=/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)||location.protocol==='file:';
/* v1.14.4: the database's long-polling fallback loads its replies as scripts from *.firebaseio.com (it does that inside a
   hidden frame, but allow it here too so it can never be mistaken for tampering) */
const ALLOWED=/^https:\/\/(www\.gstatic\.com|cdn\.jsdelivr\.net|fastly\.jsdelivr\.net|[a-z0-9-]+\.firebaseio\.com|[a-z0-9-]+\.[a-z0-9-]+\.firebasedatabase\.app)\//;
const log=console.log.bind(console),dbg=console.debug.bind(console),clr=console.clear.bind(console);

/* ---- 1. shortcuts + right-click ---- */
addEventListener('keydown',e=>{
  if(S.released||S.mode==='off')return;
  const k=String(e.key||'').toLowerCase(),c=e.ctrlKey||e.metaKey;
  if(e.key==='F12'||(c&&e.shiftKey&&(k==='i'||k==='j'||k==='c'))||(c&&k==='u')||(e.metaKey&&e.altKey&&(k==='i'||k==='u'||k==='j'||k==='c'))){e.preventDefault();e.stopPropagation()}
},true);
addEventListener('contextmenu',e=>{
  if(S.released||S.mode==='off')return;
  const t=e.target;if(t&&t.closest&&t.closest('input,textarea,[contenteditable="true"]'))return;
  e.preventDefault()},true);

/* ---- 2. detecting an open devtools window ---- */
const probe=new Image();let hit=false;
Object.defineProperty(probe,'id',{get(){hit=true;return ''}});
function devtoolsOpen(){
  let open=false;
  const t=performance.now();(function(){debugger})();                       // pauses only while devtools is open
  if(performance.now()-t>250)open=true;
  hit=false;dbg(probe);if(hit)open=true;                                     // formatted only when the console is visible
  try{clr()}catch(_){}
  const touch=('ontouchstart' in window)||navigator.maxTouchPoints>0;
  /* v1.18.8: a docked devtools panel takes room on ONE side only. Zooming the page (Ctrl + plus, common on Chromebooks)
     shrinks innerWidth AND innerHeight together, which used to look like devtools and signed people out. */
  const gw=outerWidth-innerWidth,gh=outerHeight-innerHeight;
  if(!touch&&((gw>480&&gh<200)||(gh>520&&gw<120)))open=true;
  return open}
function cover(on,msg){
  let el=document.getElementById('ichShieldCover');
  if(!on){if(el)el.remove();S.covered=false;return}
  S.covered=true;if(el)return;
  el=document.createElement('div');el.id='ichShieldCover';
  el.setAttribute('style','position:fixed;inset:0;z-index:2147483647;background:#1e1f22;color:#f2f3f5;display:flex;align-items:center;justify-content:center;text-align:center;font:600 16px/1.5 "Noto Sans",system-ui,sans-serif;padding:24px');
  el.innerHTML='<div><div style="font-size:42px;margin-bottom:8px">🛡️</div><div style="font-size:20px;font-weight:800;margin-bottom:6px">Developer tools are not allowed here</div><div style="opacity:.75;max-width:420px">'+msg+'</div></div>';
  (document.body||document.documentElement).appendChild(el)}
let streak=0;
function enforce(){
  if(S.released||S.mode==='off'||document.hidden)return;
  /* slow school laptops stall now and then: only act after 3 checks in a row (about 4.5 s) all say "open" */
  const open=devtoolsOpen();
  if(!open){streak=0;if(S.open){S.open=false;cover(false)}return}
  if(++streak<3)return;
  S.open=true;
  if(!S.loggedIn())return;                                                   // before sign-in the shortcuts are blocked, nothing else
  if(S.mode==='soft'){cover(true,'Close the developer tools and this page comes back by itself.');return}
  cover(true,'You were signed out. Close the developer tools and sign in again.');
  if(!S.reported){S.reported=true;try{ICH.Guard&&ICH.Guard.tamper('devtools open')}catch(_){}
    setTimeout(()=>{try{ICH.Auth&&ICH.Auth.logout&&ICH.Auth.logout()}catch(_){}},400)}}
if(window.top===window.self&&!window.ICH_NO_SHIELD)setInterval(enforce,1500);

/* ---- 3. scripts that weren't ours ---- */
try{new MutationObserver(ms=>{if(S.released)return;
  for(const m of ms)for(const n of m.addedNodes){if(!n||n.nodeType!==1)continue;
    const list=n.tagName==='SCRIPT'?[n]:(n.querySelectorAll?Array.from(n.querySelectorAll('script')):[]);
    for(const s of list){const src=s.getAttribute('src');
      if(src&&!ALLOWED.test(new URL(src,location.href).href)&&!/^(blob:|data:)/.test(src)&&new URL(src,location.href).origin!==location.origin){s.remove();try{ICH.Guard&&ICH.Guard.tamper('foreign script')}catch(_){}}
      else if(!src&&!s.hasAttribute('data-src')&&!s.hasAttribute('data-ich')&&S.loggedIn()){try{ICH.Guard&&ICH.Guard.tamper('inline script added')}catch(_){}}}}
}).observe(document.documentElement,{childList:true,subtree:true})}catch(_){}

/* ---- 4. the console warning ---- */
try{log('%cStop!','color:#ed4245;font:900 44px system-ui');
  log('%cThis is a browser feature for developers. If someone told you to paste something here, they are trying to steal your account or break the site. Nothing pasted here can give you anything - the real checks happen on the server - and abuse gets your network blocked.','font:600 14px system-ui')}catch(_){}

/* ---- API ---- */
S.setMode=m=>{if(m==='off'||m==='soft'||m==='hard'){S.mode=m;if(m==='off')cover(false)}};
S.release=()=>{S.released=true;cover(false)};          // account 3000: full devtools
S.ALLOWED=ALLOWED;
try{Object.defineProperty(ICH,'Shield',{value:S,writable:false,configurable:false})}catch(_){}
})();

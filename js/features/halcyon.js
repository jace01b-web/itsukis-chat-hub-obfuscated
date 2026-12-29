/* js/features/halcyon.js - v1.25: is Chat Hub open in Halcyon, the official OS (its Chat Hub app, same origin)? Then it gets the glass look
 * (css/halcyon.css, html.in-halcyon) and the account linking (js/features/sodium.js). Loads early so the loading text is glass too.
 * A page from another origin throws when read, so only a Halcyon that hosts this page itself is found. Saved in ich2/users/<id>/halcyon. */
(function(){
'use strict';
const ICH=window.ICH;const KEY='ich-hal-glass',root=document.documentElement;
let host=null,os=null;
/* Halcyon 10.1 renamed what it puts on its pages, so both are found by how the name ends (…ICHLink, …State) */
const named=(w,re,ok)=>{const k=Object.getOwnPropertyNames(w).find(n=>re.test(n)&&w[n]&&ok(w[n]));return k?w[k]:null},linkOf=w=>w.HalcyonICHLink||named(w,/^[A-Z][a-z]+ICHLink$/,o=>typeof o.get==='function'),stateOf=w=>w.HalcyonState||named(w,/^[A-Z][a-z]+State$/,o=>typeof o.get==='function'&&typeof o.applyVisuals==='function');
try{for(let w=window,i=0;i<4&&w!==w.parent;i++){w=w.parent;void w.document.body;
  const l=linkOf(w);if(!host&&l&&typeof l.get==='function')host=w;
  if(w.HalcyonVideo)os=w;else if(!os&&l&&l.os==='Halcyon')os=w}}catch(_){}   /* the auto-update page in between has the link too, but isn't Halcyon itself */
const H=ICH.Halcyon={on:!!os,host,link:()=>host&&linkOf(host),
  logo:()=>'<span class="hal-logo" aria-hidden="true"><svg viewBox="0 0 24 24" fill="currentColor"><path fill-rule="evenodd" d="M2.5 8.4 10.1 6.7C11.2 4.7 13.2 3.5 15.5 3.5c3.3 0 5.9 2.6 5.9 5.9 0 5.5-4.7 8.7-9.6 11.3.6-2.600.4-4.600-.6-6.300-.9-1.600-1.400-3-1.200-4.400L2.500 8.400ZM15.600 6.700a1.150 1.150 0 1 0 0 2.300 1.150 1.150 0 0 0 0-2.300Z"/></svg></span>',
  /* v1.29.0: what the Music app is doing (js/features/listening.js), or null */
  music:()=>{try{const m=os&&os.HalcyonMusic;return m&&typeof m.getState==='function'?m.getState():null}catch(_){return null}},
  glass(){try{return localStorage.getItem(KEY)!=='0'}catch(_){return true}},
  setGlass(v){try{localStorage.setItem(KEY,v?'1':'0')}catch(_){}sync()}};
if(!os)return;
root.classList.add('in-halcyon');
/* v1.25.2: a Halcyon window is being dragged right now. Chat Hub shares its thread, so redraws wait until it's dropped (js/core/app.js). */
H.busy=()=>{try{return os.document.documentElement.classList.contains('wm-dragging')}catch(_){return false}};
let was='';
function sync(){let mode='clear',acc='';try{mode=stateOf(os).get('glass')||'clear';acc=os.getComputedStyle(os.document.documentElement).getPropertyValue('--accent-rgb').trim()}catch(_){}
  const g=H.glass(),k=g+mode+acc;if(k===was)return;was=k;root.classList.toggle('hal-glass',g);root.dataset.halMode=mode;if(/^[\d\s,.]+$/.test(acc))root.style.setProperty('--hal',acc)}
sync();setInterval(()=>{if(!document.hidden)sync()},1500);
})();

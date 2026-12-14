/* js/core/app.js - action delegation, hash router, render orchestration, appearance */
(function(){
'use strict';
const ICH=window.ICH,{$,$$,esc}=ICH;
const actions=ICH.actions={}, ctx=ICH.ctx={}, pages=ICH.pages={};
ICH.route={page:'friends',a:'online',b:null};
const hist={back:[],fwd:[]};
/* ---- delegated events ---- */
document.addEventListener('click',e=>{
  const t=e.target.closest('[data-act]');
  if(t&&!t.disabled&&t.getAttribute('aria-disabled')!=='true'){const f=actions[t.dataset.act];if(f){if(t.tagName==='A')e.preventDefault();try{f(t,e)}catch(err){console.error('action '+t.dataset.act,err)}}}
});
document.addEventListener('contextmenu',e=>{
  const t=e.target.closest('[data-ctx]');if(!t)return;const [type,...rest]=t.dataset.ctx.split(':');
  if(ctx[type]){e.preventDefault();ICH.menu.close();ctx[type](rest.join(':'),e,t)}
});
ICH.on=(root,ev,sel,fn)=>root.addEventListener(ev,e=>{const t=e.target.closest(sel);if(t&&root.contains(t))fn(t,e)});
/* ---- routing: #/page/a/b ---- */
function parse(){const p=location.hash.replace(/^#\/?/,'').split('/').map(decodeURIComponent);return {page:p[0]||'friends',a:p[1]||null,b:p[2]||null}}
ICH.go=function(path){const h='#/'+path.split('/').map(encodeURIComponent).join('/');if(location.hash===h){ICH.render();return}location.hash=h};
window.addEventListener('hashchange',()=>{{const l=document.getElementById('layout');if(l)l.classList.remove('members-open')}ICH.route=parse();if(!pages[ICH.route.page])ICH.route={page:'friends',a:'online',b:null};
  ICH.IDB.meta.set('lastRoute',location.hash);ICH.render(true)});
actions.back=()=>history.back();actions.fwd=()=>history.forward();
actions.go=el=>ICH.go(el.dataset.to);
/* v1.19.4 panels are updated in place. The server list, sidebar (DMs / channels), user panel and member list used to be
   thrown away and rebuilt whenever anything in them changed (someone coming online, a new unread...). On a busy site that
   happened every few seconds, and every avatar, nameplate and decoration was made again, restyled and redrawn: the more
   people online and the longer the tab was open, the slower it got. Now a row whose html didn't change keeps its node;
   only rows that changed are swapped, and a row with the same outer tag is updated inside. Events are all delegated, so
   kept nodes need nothing re-bound. */
(function(){
  const attrKey=n=>{let s=n.tagName;for(const a of n.attributes)s+=' '+a.name+'="'+a.value+'"';return s};
  const sigOf=n=>n.nodeType===1?(n.__sig!=null?n.__sig:(n.__sig=n.outerHTML)):n.nodeType===3?'#t'+n.nodeValue:'#o';
  function sync(a,b){const olds=[...a.childNodes],pool=new Map(),used=new Set();
    olds.forEach(n=>{const k=sigOf(n);let l=pool.get(k);if(!l)pool.set(k,l=[]);l.push(n)});
    let ref=a.firstChild;
    for(const nn of [...b.childNodes]){if(nn.nodeType===1)nn.__sig=nn.outerHTML;const k=nn.nodeType===1?nn.__sig:nn.nodeType===3?'#t'+nn.nodeValue:'#o';
      let use=null;const l=pool.get(k);while(l&&l.length&&!use){const c=l.shift();if(!used.has(c))use=c}
      if(!use&&nn.nodeType===1&&nn.firstElementChild){const ak=attrKey(nn);for(const o of olds){if(!used.has(o)&&o.nodeType===1&&o.firstElementChild&&o.tagName===nn.tagName&&attrKey(o)===ak){sync(o,nn);o.__sig=nn.__sig;use=o;break}}}
      if(!use)use=nn;used.add(use);
      if(use!==ref)a.insertBefore(use,ref);ref=use.nextSibling}
    olds.forEach(n=>{if(!used.has(n)&&n.parentNode===a)n.remove()})}
  ICH.patchHTML=function(el,html){if(!el)return;if(!el.firstChild||html===''){el.innerHTML=html;return}const t=document.createElement('template');t.innerHTML=html;sync(el,t.content)};
})();
/* ---- render orchestration ---- */
let scheduled=null,changed=new Set(),fullNext=false,lastRun=0;
/* v1.14: keeps sideways scroll too (the Christmas Pass track), and the page's own scroll position */
function keepScroll(root,fn){const top=root.scrollTop,saved=$$('[data-keep]',root).map(e=>[e.dataset.keep,e.scrollTop,e.scrollLeft]);fn();
  saved.forEach(([k,v,l])=>{const e=$('[data-keep="'+k+'"]',root);if(e){e.scrollTop=v;e.scrollLeft=l}});if(root.scrollTop!==top)root.scrollTop=top}
/* v1.11.1: a part of the page that fails to draw shows what went wrong instead of leaving the screen blank */
ICH.renderError=function(what,e){console.error('[ich] could not draw '+what,e);ICH.lastRenderError={what,msg:String(e&&e.message||e),stack:String(e&&e.stack||'').split('\n').slice(0,4).join(' | '),at:Date.now(),v:ICH.BUILD_ID};
  return '<div class="render-err"><b>Couldn’t draw the '+esc(what)+'.</b><small>'+esc(ICH.lastRenderError.msg)+'</small><small class="re-st">'+esc(ICH.lastRenderError.stack.slice(0,300))+'</small><button class="btn secondary sm" onclick="location.reload()">Reload</button></div>'};
ICH.render=function(full){
  if(!document.getElementById('sbBody')||!ICH.Store.me())return;
  const R=ICH.route,pg=pages[R.page]||pages.friends;ICH.currentPage=pg;
  /* v1.11: pages that can patch themselves (Settings) do so for every redraw that isn't a navigation. Settings used to be
     torn down and rebuilt whenever anyone's presence, a read marker or a preference changed - every few seconds on a busy
     site - which reset sliders, dropped what you were typing and made the page look like it kept reloading. */
  if(!full&&pg.soft&&pg.soft(R))return;
  ICH.Shell.renderChrome();
  const page=$('#page');
  page.className='page page-'+R.page;page.dataset.page=R.page;
  const tryP=(what,fn,d)=>{try{return fn()}catch(e){return d!==undefined?(console.error('[ich] '+what,e),d):ICH.renderError(what,e)}};
  $('#topbar').innerHTML=tryP('top bar',()=>pg.top?pg.top(R):'','');
  keepScroll(page,()=>{page.innerHTML=tryP('page',()=>pg.main(R))});
  const aside=$('#aside'),a=tryP('side panel',()=>pg.aside?pg.aside(R):'','');aside.innerHTML=a;aside.__h=a;aside.hidden=!a;
  $('#main').classList.toggle('has-aside',!!a);
  $('#titlebarTitle').innerHTML=tryP('title',()=>pg.title?pg.title(R):'ICH','ICH');
  document.title=tryP('title',()=>(pg.docTitle?pg.docTitle(R):'Itsuki\u2019s Chat Hub')+' - ICH','Itsuki\u2019s Chat Hub');
  if(pg.mount)tryP('page setup',()=>pg.mount(R,page),null);
  ICH.Shell.closeDrawer&&ICH.Shell.closeDrawer();
};
/* v1.19.4 away mode. With ICH open next to a game, the page kept redrawing and animating at full speed and the game
   lost frames. When the window isn't focused (you clicked into a game or another app) or the tab is hidden:
   decorative animations pause (profile effects, nameplates, decorations, snow), and the page redraws at most
   about once a second instead of five times. Messages, notifications, sounds, voice and videos keep working.
   Click or move the mouse over ICH and everything is back at once. */
ICH.away=false;
(function(){let t=0,moved=0;const H=document.documentElement;
  const calc=()=>document.hidden||(!document.hasFocus()&&Date.now()-moved>4000);
  const upd=()=>{t=0;const a=calc();if(a===ICH.away)return;ICH.away=a;H.classList.toggle('ich-away',a);try{window.dispatchEvent(new CustomEvent('ich-away',{detail:a}))}catch(_){}
    if(!a&&changed.size&&ICH.refresh)ICH.refresh([])};
  const soon=ms=>{clearTimeout(t);t=setTimeout(upd,ms)};
  window.addEventListener('blur',()=>soon(1200));window.addEventListener('focus',()=>soon(0));document.addEventListener('visibilitychange',()=>soon(0));
  document.addEventListener('pointerdown',()=>{moved=Date.now();if(ICH.away)soon(0)},true);
  let lm=0;const nudge=()=>{const n=Date.now();if(n-lm<500)return;lm=n;moved=n;if(ICH.away)soon(0);else if(!document.hasFocus())soon(4200)};
  document.addEventListener('pointermove',nudge,{capture:true,passive:true});document.addEventListener('wheel',nudge,{capture:true,passive:true});
  setInterval(upd,5000);soon(1500)})();
ICH.refresh=function(stores){
  (stores||['*']).forEach(s=>changed.add(s));if(scheduled)return;
  /* v1.10: during a flood (messages arriving many times a second) redraw at most about 5 times a second (v1.19.4: once a second while away) */
  const gap=(ICH.away?1000:180)-(Date.now()-lastRun);
  if(gap>0&&!changed.has('*')){scheduled=setTimeout(()=>{scheduled=null;ICH.refresh([])},gap);return}
  scheduled=requestAnimationFrame(()=>{scheduled=null;lastRun=Date.now();const ch=changed;changed=new Set();if(!ICH.ready||!document.getElementById('sbBody')||!ICH.Store.me())return;
    const pg=ICH.currentPage;try{ICH.Shell.renderChrome(ch)}catch(e){console.error('[ich] chrome',e)}
    if(!pg)return;
    try{if(pg.update&&pg.update(ICH.route,ch))return}catch(e){console.error('[ich] update',e);return}
    const w=pg.watch||[];if(ch.has('*')||w.some(s=>ch.has(s)||(s==='users'&&ch.has('presence'))))ICH.render()});
};
ICH.IDB&&0;
/* ---- appearance (theme / density / accent / motion) ---- */
/* v1.10 lite mode: on by default for Chromebooks and other weak devices (few cores / little memory). Setting appearance.lite = true/false overrides. */
ICH.isLite=function(){if(window.ICH_FORCE_LITE!=null)return !!window.ICH_FORCE_LITE;const v=(ICH.Store&&ICH.Store.pref?ICH.Store.pref('appearance',{}):{}).lite;if(v===true||v===false)return v;
  const n=navigator;return /\bCrOS\b/.test(n.userAgent||'')||(n.hardwareConcurrency||8)<=4||(n.deviceMemory||8)<=4||!!(n.connection&&n.connection.saveData)};
const AP_DEFAULT={theme:'ash',density:'default',msgStyle:'cozy',accent:'#5865f2',reduceMotion:false,fontScale:100,saturation:100,contrast:false,sidebarCompact:false};
ICH.appearance=()=>Object.assign({},AP_DEFAULT,ICH.Store.pref('appearance',{}),ICH.Store.pref('appearance',{}).density==='cozy'?{density:'default'}:{});
ICH.applyAppearance=function(){
  const ap=ICH.appearance(),r=document.documentElement;let th=ap.theme;if(th==='system')th=matchMedia('(prefers-color-scheme: light)').matches?'light':'ash';if(th==='dark'&&ap.theme==='dark')th='dark';
  r.dataset.theme=th;r.dataset.density=ap.density;r.dataset.msgstyle=ap.msgStyle;r.style.setProperty('--accent',ap.accent);
  r.style.setProperty('--font-scale',ap.fontScale/100);r.style.setProperty('--sat',ap.saturation/100);
  r.classList.toggle('lite',ICH.isLite());
  r.classList.toggle('reduce-motion',!!ap.reduceMotion||matchMedia('(prefers-reduced-motion: reduce)').matches);
  r.classList.toggle('hi-contrast',!!ap.contrast);r.classList.toggle('compact-sidebar',!!ap.sidebarCompact);
  r.classList.toggle('ul-links',!!ap.underline);r.classList.toggle('no-gif-btn',ap.gifButton===false);r.classList.toggle('no-emoji-btn',ap.emojiButton===false);r.classList.toggle('no-name-styles',ap.nameStyles===false);
  r.classList.toggle('no-reactions',ap.showReactions===false);r.classList.toggle('streamer',!!ap.streamer);
  if(ap.colorTheme){const g=String(ap.colorTheme).split(',');r.style.setProperty('--ct1',g[0]);r.style.setProperty('--ct2',g[1]||g[0]);r.classList.add('ctheme')}else r.classList.remove('ctheme');
};
ICH.setAppearance=function(p){ICH.Store.setPref('appearance',Object.assign(ICH.appearance(),p));ICH.applyAppearance()};
document.addEventListener('keydown',e=>{
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();ICH.Search&&ICH.Search.open()}
  if(e.altKey&&e.key==='ArrowLeft'){history.back()}if(e.altKey&&e.key==='ArrowRight'){history.forward()}
});
})();

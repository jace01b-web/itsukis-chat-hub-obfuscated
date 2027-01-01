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
  /* v1.20: right-click in a text box (editing a message, the message box...) is the browser's own menu, so spelling
     suggestions work; it used to open the message's menu instead */
  if(e.target.closest&&e.target.closest('textarea,input,[contenteditable="true"],[contenteditable=""]'))return;
  const t=e.target.closest('[data-ctx]');if(!t)return;const [type,...rest]=t.dataset.ctx.split(':');
  if(ctx[type]){e.preventDefault();ICH.menu.close();ctx[type](rest.join(':'),e,t)}
});
ICH.on=(root,ev,sel,fn)=>root.addEventListener(ev,e=>{const t=e.target.closest(sel);if(t&&root.contains(t))fn(t,e)});
/* ---- routing: #/page/a/b ---- */
function parse(){const p=location.hash.replace(/^#\/?/,'').split('/').map(decodeURIComponent);return {page:p[0]||'friends',a:p[1]||null,b:p[2]||null}}
ICH.go=function(path){const h='#/'+path.split('/').map(encodeURIComponent).join('/');if(location.hash===h){ICH.render();return}location.hash=h};
window.addEventListener('hashchange',()=>{{const l=document.getElementById('layout');if(l)l.classList.remove('members-open')}ICH.route=parse();if(!pages[ICH.route.page])ICH.route={page:'friends',a:'online',b:null};
  /* v1.20.5: where you were, per account, kept in this browser (the next visit starts there) */
  if(!/^#\/(invite|settings|serversettings)\b/.test(location.hash)){const me=ICH.Store&&ICH.Store.meId&&ICH.Store.meId();ICH.IDB.meta.set('lastRoute',location.hash);try{if(me)localStorage.setItem('ich-last:'+me,location.hash)}catch(_){}}
  ICH.render(true)});
actions.back=()=>history.back();actions.fwd=()=>history.forward();
actions.go=el=>ICH.go(el.dataset.to);
/* v1.19.4 panels are updated in place. The server list, sidebar (DMs / channels), user panel and member list used to be
   thrown away and rebuilt whenever anything in them changed (someone coming online, a new unread...). On a busy site that
   happened every few seconds, and every avatar, nameplate and decoration was made again, restyled and redrawn: the more
   people online and the longer the tab was open, the slower it got. Now a row whose html didn't change keeps its node;
   only rows that changed are swapped, and a row with the same outer tag is updated inside. Events are all delegated, so
   kept nodes need nothing re-bound. */
/* v1.20: the patcher works on the html TEXT. v1.19.4 parsed the whole new html (every row of a 150-person member list, with
   their avatars and decorations) and serialised every new node again to compare it, on every update: on a busy site that
   was a 70-150 ms freeze every few seconds on a fast PC (300-600 ms on a Chromebook), the "lag every minute". Now the html
   is cut into its top-level pieces as text, a piece that's the same as before keeps its node without being parsed, an
   element whose opening tag didn't change is updated inside (same thing, one level down), and only pieces that really
   changed are parsed. Same result in the page; far less work. */
(function(){
  const VOID=/^(area|base|br|col|embed|hr|img|input|link|meta|param|source|track|wbr)$/i,RAW=/^(textarea|script|style|title)$/i;
  /* the end of the tag that starts at i (skips quoted attribute values) */
  const TE=/"[^"]*"|'[^']*'|>/g,NM=/<\/?([a-zA-Z][a-zA-Z0-9-]*)/y;
  function tagEnd(h,i){TE.lastIndex=i+1;let m;while((m=TE.exec(h))){if(m[0]==='>')return m.index}return -1}
  /* top-level pieces of an html string: [{s, el, st, inner}] (st = the opening tag, inner = what's inside). null if it isn't
     tidy html (then the caller parses it the old way) */
  function splitTop(h){const out=[];let i=0,depth=0,start=0,elStart=-1,stTag='',inStart=0;const n=h.length;
    while(i<n){const lt=h.indexOf('<',i);if(lt<0)break;
      if(depth===0&&lt>start){out.push({s:h.slice(start,lt),el:false});start=lt}
      if(h.startsWith('<!--',lt)){const e=h.indexOf('-->',lt+4);i=e<0?n:e+3;if(depth===0){out.push({s:h.slice(start,i),el:false,c:true});start=i}continue}
      const gt=tagEnd(h,lt);if(gt<0)return null;const close=h.charCodeAt(lt+1)===47;
      NM.lastIndex=lt;const nmm=NM.exec(h),name=nmm&&nmm[1];if(!name){i=lt+1;continue}
      if(close){depth--;if(depth<0)return null;i=gt+1;if(depth===0){out.push({s:h.slice(start,i),el:true,st:stTag,inner:h.slice(inStart,lt)});start=i}continue}
      const self=h.charCodeAt(gt-1)===47||VOID.test(name);
      if(depth===0){elStart=lt;stTag=h.slice(lt,gt+1);inStart=gt+1}
      if(self){i=gt+1;if(depth===0){out.push({s:h.slice(start,i),el:true,st:stTag,inner:null});start=i}continue}
      depth++;i=gt+1;
      if(RAW.test(name)){const e=h.toLowerCase().indexOf('</'+name.toLowerCase(),i);if(e<0)return null;i=e}}
    if(depth!==0)return null;if(start<n)out.push({s:h.slice(start),el:false});return out}
  ICH.splitTop=splitTop;
  const tpl=document.createElement('template');
  /* one piece of html -> its node (null if it doesn't make exactly one) */
  function one(s){tpl.innerHTML=s;const c=tpl.content;if(c.childNodes.length!==1)return null;const nd=c.firstChild;c.removeChild(nd);return nd}
  const IDA=/\sdata-(?:id|mid|uid)="([^"]*)"/,TAGN=/^<([a-zA-Z][a-zA-Z0-9-]*)/;
  const idKey=st=>{const m=IDA.exec(st),n=TAGN.exec(st);return m&&n?n[1].toLowerCase()+'#'+m[1]:null};
  const sigOf=n=>n.nodeType===1?(n.__sig!=null?n.__sig:(n.__sig=n.outerHTML)):n.nodeType===3?n.nodeValue:'#o';
  function stamp(el,pieces,d){/* after a plain innerHTML: remember each child's piece (a few levels down) */const kids=el.childNodes;if(kids.length!==pieces.length)return;d=d||0;
    for(let i=0;i<kids.length;i++){const k=kids[i],p=pieces[i];if(k.nodeType===1&&p.el){k.__sig=p.s;k.__st=p.st;k.__in=p.inner;if(d<3&&p.inner&&k.firstChild){const sub=splitTop(p.inner);if(sub)stamp(k,sub,d+1)}}}}
  /* v1.30.2: the inside of a drawing is never patched piece by piece: a piece of svg read on its own becomes an unknown html tag that
     paints nothing. Your panel's avatar decoration lost its gold and its jewel that way at the first redraw. A changed svg is made new. */
  const isSvg=p=>/^<svg[\s>]/i.test(p.st||'');
  function syncStr(a,pieces){const olds=[...a.childNodes],pool=new Map(),used=new Set();
    olds.forEach(n=>{const k=sigOf(n);let l=pool.get(k);if(!l)pool.set(k,l=[]);l.push(n)});
    let ref=a.firstChild;
    for(const p of pieces){let use=null;const key=p.el?p.s:p.c?'#o':p.s;
      const l=pool.get(key);while(l&&l.length&&!use){const c=l.shift();if(!used.has(c))use=c}
      if(!use&&p.el&&p.inner&&!isSvg(p)){/* same opening tag: update inside */for(const o of olds){if(!used.has(o)&&o.nodeType===1&&o.__st===p.st&&o.__in!=null){const sub=splitTop(p.inner);if(!sub)break;syncStr(o,sub);o.__sig=p.s;o.__in=p.inner;use=o;break}}}
      /* v1.21.9: the same row (same tag and data-id) whose classes changed, e.g. a DM row when someone comes online: update its
         attributes and its inside instead of throwing it away and drawing it again (that redrew every avatar, nameplate and
         emoji picture in it, so busy lists flashed) */
      if(!use&&p.el&&p.inner&&!isSvg(p)){const k=idKey(p.st);if(k)for(const o of olds){if(used.has(o)||o.nodeType!==1||o.__in==null||!o.__st||idKey(o.__st)!==k)continue;
        const sub=splitTop(p.inner),t=sub&&one(p.st+'</'+o.tagName.toLowerCase()+'>');if(!sub||!t||t.nodeType!==1)break;
        [...o.attributes].forEach(x=>{if(!t.hasAttribute(x.name))o.removeAttribute(x.name)});[...t.attributes].forEach(x=>{if(o.getAttribute(x.name)!==x.value)o.setAttribute(x.name,x.value)});
        syncStr(o,sub);o.__sig=p.s;o.__st=p.st;o.__in=p.inner;use=o;break}}
      if(!use){if(p.el){use=one(p.s);if(!use)return false;use.__sig=p.s;use.__st=p.st;use.__in=p.inner;if(use.nodeType===1&&p.inner&&use.childNodes.length){const sub=splitTop(p.inner);if(sub)stamp(use,sub)}}
        else if(p.c)use=document.createComment('');else if(p.s.indexOf('&')<0)use=document.createTextNode(p.s);else{use=one(p.s);if(!use)return false}}
      used.add(use);if(use!==ref)a.insertBefore(use,ref);ref=use.nextSibling}
    olds.forEach(n=>{if(!used.has(n)&&n.parentNode===a)n.remove()});return true}
  ICH.patchPieces=syncStr;ICH.stampPieces=stamp;ICH.htmlNode=one;
  ICH.patchHTML=function(el,html){if(!el)return;if(el.__ph===html&&el.firstChild)return;const pieces=html?splitTop(html):null;
    if(!el.firstChild||html===''||!pieces){el.innerHTML=html;el.__ph=html;if(pieces)stamp(el,pieces);return}
    /* drawn with innerHTML by someone else (a full render keeps its html in __h): learn its pieces once */
    if(el.__ph==null&&typeof el.__h==='string'&&el.__h){const op=splitTop(el.__h);if(op)stamp(el,op)}
    /* entities in text pieces: decoded above; anything odd -> the old full parse */
    if(!syncStr(el,pieces))el.innerHTML=html;el.__ph=html};
})();
/* ---- render orchestration ---- */
let scheduled=null,changed=new Set(),fullNext=false,lastRun=0;
/* v1.14: keeps sideways scroll too (the Christmas Pass track), and the page's own scroll position */
function keepScroll(root,fn){const top=root.scrollTop,saved=$$('[data-keep]',root).map(e=>[e.dataset.keep,e.scrollTop,e.scrollLeft]);fn();
  saved.forEach(([k,v,l])=>{const e=$('[data-keep="'+k+'"]',root);if(e){e.scrollTop=v;e.scrollLeft=l}});if(root.scrollTop!==top)root.scrollTop=top}
/* v1.11.1: a part of the page that fails to draw shows what went wrong instead of leaving the screen blank */
ICH.renderError=function(what,e){console.error('[ich] could not draw '+what,e);ICH.lastRenderError={what,msg:String(e&&e.message||e),stack:String(e&&e.stack||'').split('\n').slice(0,4).join(' | '),at:Date.now(),v:ICH.BUILD_ID};
  return '<div class="render-err"><b>Couldn’t draw the '+esc(what)+'.</b><small>'+esc(ICH.lastRenderError.msg)+'</small><small class="re-st">'+esc(ICH.lastRenderError.stack.slice(0,300))+'</small><button class="btn secondary sm" onclick="location.reload()">Reload</button></div>'};
let lastRK='',soft=false;
/* v1.26.1 a redraw because something in the DATA changed (someone came online, a Snowflake...), not because you did something. Friends,
   Winterfest, the Shop, Discover and Quests used to be thrown away and built again every 2-3 seconds that way: every avatar, decoration
   and animation from zero, a 150-300 ms freeze on a Chromebook each time. Pages with `patch` now only change the rows that changed, and
   a page whose html is the same isn't touched. What YOU do (clicks, opening a page) still draws it fresh. */
ICH.renderSoft=function(){soft=true;try{return ICH.render()}finally{soft=false}};
ICH.render=function(full){
  if(!document.getElementById('sbBody')||!ICH.Store.me())return;
  if(!full&&ICH.Halcyon&&ICH.Halcyon.busy&&ICH.Halcyon.busy())return ICH.refresh(['*']);
  const R=ICH.route,pg=pages[R.page]||pages.friends;ICH.currentPage=pg;
  /* v1.11: pages that can patch themselves (Settings) do so for every redraw that isn't a navigation. Settings used to be
     torn down and rebuilt whenever anyone's presence, a read marker or a preference changed - every few seconds on a busy
     site - which reset sliders, dropped what you were typing and made the page look like it kept reloading. */
  if(!full&&pg.soft&&pg.soft(R))return;
  if(ICH.Chat&&ICH.Chat.mdClear)ICH.Chat.mdClear();
  ICH.Shell.renderChrome();
  const page=$('#page');
  page.className='page page-'+R.page;page.dataset.page=R.page;
  const tryP=(what,fn,d)=>{try{return fn()}catch(e){return d!==undefined?(console.error('[ich] '+what,e),d):ICH.renderError(what,e)}};
  /* v1.20.1: a redraw of the SAME page (someone came online, a voice change, a setting) used to rebuild the message box from the
     draft saved a moment earlier: the last letters you typed vanished, the caret jumped to the start (letters landed in the
     wrong order) and, after sending, an old draft could come back. Whatever you're typing in now survives any redraw. */
  const rk=R.page+'|'+(R.a||'')+'|'+(R.b||'')+'|'+(R.c||''),same=rk===lastRK;lastRK=rk;
  const keep=same?$$('#page textarea[id],#page input[id]').filter(el=>el.type!=='file'&&el.type!=='checkbox'&&el.type!=='radio'&&el.type!=='range').map(el=>({id:el.id,v:el.value,f:document.activeElement===el,s:el.selectionStart,e:el.selectionEnd,h:el.style.height})):[];
  const focusedHere=keep.some(k=>k.f),na=ICH.noAutofocus;if(same&&!focusedHere)ICH.noAutofocus=true;
  const canPatch=soft&&!full&&same&&pg.patch&&(pg.patch===true||pg.patch(R))&&page.__rk===rk&&page.firstChild&&ICH.patchHTML;
  const tb=$('#topbar'),th=tryP('top bar',()=>pg.top?pg.top(R):'',''),ph=tryP('page',()=>pg.main(R));let samePage=false;
  if(canPatch){if(tb.__h!==th){ICH.patchHTML(tb,th);tb.__h=th}
    samePage=page.__h===ph;if(!samePage){keepScroll(page,()=>ICH.patchHTML(page,ph));page.__h=ph}}
  else{tb.innerHTML=th;tb.__ph=null;tb.__h=th;keepScroll(page,()=>{page.innerHTML=ph});page.__ph=null;page.__h=ph;page.__rk=rk}
  const aside=$('#aside'),a=tryP('side panel',()=>pg.aside?pg.aside(R):'','');if(canPatch){if(aside.__h!==a)ICH.patchHTML(aside,a)}else{aside.innerHTML=a;aside.__ph=null}aside.__h=a;aside.hidden=!a;
  $('#main').classList.toggle('has-aside',!!a);
  $('#titlebarTitle').innerHTML=tryP('title',()=>pg.title?pg.title(R):'ICH','ICH');
  document.title=tryP('title',()=>(pg.docTitle?pg.docTitle(R):'Itsuki\u2019s Chat Hub')+' - ICH','Itsuki\u2019s Chat Hub');
  try{if(pg.mount&&!samePage)tryP('page setup',()=>pg.mount(R,page),null)}finally{ICH.noAutofocus=na}
  keep.forEach(k=>{const el=document.getElementById(k.id);if(!el||!page.contains(el))return;if(el.value!==k.v)el.value=k.v;if(k.h)el.style.height=k.h;
    if(k.f){if(document.activeElement!==el)el.focus({preventScroll:true});try{el.setSelectionRange(k.s,k.e)}catch(_){}}});
  /* v1.20: only going somewhere closes the mobile drawer (a redraw because someone came online used to snap it shut) */
  if(full)ICH.Shell.closeDrawer&&ICH.Shell.closeDrawer();
};
/* v1.19.4 away mode. With ICH open next to a game, the page kept redrawing and animating at full speed and the game
   lost frames. When the window isn't focused (you clicked into a game or another app) or the tab is hidden:
   decorative animations pause (profile effects, nameplates, decorations, snow), and the page redraws at most
   about once a second instead of five times. Messages, notifications, sounds, voice and videos keep working.
   Click or move the mouse over ICH and everything is back at once. */
/* v1.23.2: the class that holds the animations still (html.ich-away) makes the browser restyle every element, up to half a second on
   a Chromebook, and alt+tab paid for it twice. A hidden page doesn't need it (nothing animates there), so it's only put on when the
   page has been in view but unfocused for 3 seconds (next to a game). Switching tabs or windows back and forth never touches it. */
ICH.away=false;
(function(){let t=0,moved=0,ct=0;const H=document.documentElement;
  const hold=a=>{clearTimeout(ct);ct=0;if(!a){if(H.classList.contains('ich-away'))H.classList.remove('ich-away');return}
    ct=setTimeout(()=>{ct=0;if(ICH.away&&!document.hidden)H.classList.add('ich-away')},3000)};
  const calc=()=>document.hidden||(!document.hasFocus()&&Date.now()-moved>4000);
  const upd=()=>{t=0;const a=calc();if(a===ICH.away){if(a&&!document.hidden&&!ct&&!H.classList.contains('ich-away'))hold(true);return}ICH.away=a;hold(a);try{window.dispatchEvent(new CustomEvent('ich-away',{detail:a}))}catch(_){}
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
  scheduled=requestAnimationFrame(()=>{scheduled=null;
    if(ICH.Halcyon&&ICH.Halcyon.busy&&ICH.Halcyon.busy()){scheduled=setTimeout(()=>{scheduled=null;ICH.refresh([])},120);return}   /* v1.25.2: what came in is drawn when the window is dropped */
    lastRun=Date.now();const ch=changed;changed=new Set();if(!ICH.ready||!document.getElementById('sbBody')||!ICH.Store.me())return;
    const pg=ICH.currentPage;try{ICH.Shell.renderChrome(ch)}catch(e){console.error('[ich] chrome',e)}
    if(!pg)return;
    try{if(pg.update&&pg.update(ICH.route,ch))return}catch(e){console.error('[ich] update',e);return}
    const w=pg.watch||[];if(ch.has('*')||w.some(s=>ch.has(s)||(s==='users'&&ch.has('presence'))))ICH.renderSoft()});
};
ICH.IDB&&0;
/* ---- appearance (theme / density / accent / motion) ---- */
/* v1.10 lite mode: on by default for Chromebooks and other weak devices (few cores / little memory). Setting appearance.lite = true/false overrides. */
ICH.isLite=function(){if(window.ICH_FORCE_LITE!=null)return !!window.ICH_FORCE_LITE;const v=(ICH.Store&&ICH.Store.pref?ICH.Store.pref('appearance',{}):{}).lite;if(v===true||v===false)return v;
  const n=navigator;return /\bCrOS\b/.test(n.userAgent||'')||(n.hardwareConcurrency||8)<=4||(n.deviceMemory||8)<=4||!!(n.connection&&n.connection.saveData)};
const AP_DEFAULT={theme:'ash',density:'default',msgStyle:'cozy',accent:'#5865f2',reduceMotion:false,fontScale:100,saturation:100,contrast:false,sidebarCompact:false};
ICH.appearance=()=>Object.assign({},AP_DEFAULT,ICH.Store.pref('appearance',{}),ICH.Store.pref('appearance',{}).density==='cozy'?{density:'default'}:{});
ICH.osReducedMotion=()=>{try{return matchMedia('(prefers-reduced-motion: reduce)').matches}catch(_){return false}};
try{matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',()=>ICH.applyAppearance&&ICH.applyAppearance())}catch(_){}
ICH.applyAppearance=function(){
  const ap=ICH.appearance(),r=document.documentElement;let th=ap.theme;if(th==='system')th=matchMedia('(prefers-color-scheme: light)').matches?'light':'ash';if(th==='dark'&&ap.theme==='dark')th='dark';
  r.dataset.theme=th;r.dataset.density=ap.density;r.dataset.msgstyle=ap.msgStyle;r.style.setProperty('--accent',ap.accent);
  r.style.setProperty('--font-scale',ap.fontScale/100);r.style.setProperty('--sat',ap.saturation/100);
  r.classList.toggle('lite',ICH.isLite());
  /* v1.21.4: the computer's "reduce animations" setting (Windows: Animation effects off / Adjust for best performance)
     only counts with Settings > Accessibility > "Sync with computer" on. It used to switch every animation off with no
     way to turn them back on from the site. */
  r.classList.toggle('reduce-motion',!!ap.reduceMotion||(!!ap.motionSync&&ICH.osReducedMotion()));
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

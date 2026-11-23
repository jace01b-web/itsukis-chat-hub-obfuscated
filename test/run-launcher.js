/* test/run-launcher.js  (v54.11.1)
 *
 *     node -r ./test/_pwbrowser.js test/run-launcher.js
 *
 * The REAL index.html (raw-link bootstrap + js/loader.js), opened the ways it is opened in
 * practice, against SIMULATED GitHub raw / jsDelivr / statically hosts.
 *
 * Nothing here talks to the internet. Every request the page makes is answered by Playwright's
 * router from files on disk:
 *   - "current"  = this working tree (the release being tested)
 *   - "previous" = a second tree passed as ICH_PREV_TREE (e.g. a clone of the live repo, which is
 *                  v54.10). When it is not given, a synthetic "previous release" is made by
 *                  altering the files the stale-mirror cases need, so those cases always run.
 * The Firebase SDK URLs on www.gstatic.com are answered with test/fake-firebase.js wrapped as an
 * ES module, so the app boots as far as the sign-in page without a real project.
 *
 * WHAT THIS IS AND IS NOT. The launcher itself is a separate site whose source is not in this
 * project. "Launcher" below is a minimal stand-in that does what a launcher does (fetch
 * index.html, write it into an about:blank window / open it as a blob: page / iframe it).
 * Cases 22-24 additionally drive the REAL public launcher (AniItsukiCoded/backups launcher.html)
 * when a copy is supplied with ICH_REAL_LAUNCHER=/path/to/launcher.html - its own Launch button,
 * in both of its modes. Everything is still on a simulated network: no real GitHub, CDN,
 * Firebase or Vercel is involved.
 *
 *     ICH_PREV_TREE=<checkout of the live repo>     enables case 20 and uses it for "previous release"
 *     ICH_OLD_INDEX=<an older index.html>           case 21 also shows the old page hanging on fonts
 *     ICH_REAL_LAUNCHER=<launcher.html>             enables cases 22-24
 *     ONLY=8a,12                                    run only those cases
 */
const {chromium}=require('playwright');
const fs=require('fs'),path=require('path'),vm=require('vm');
const I=require('../tools/build-integrity.js');

const ROOT=path.join(__dirname,'..');
const REPO='jace01b-web/itsukis-chat-hub-obfuscated';
const HOSTS={
  raw:'https://raw.githubusercontent.com/'+REPO+'/main/',
  jsd:'https://cdn.jsdelivr.net/gh/'+REPO+'@main/',
  stc:'https://cdn.statically.io/gh/'+REPO+'/main/'
};
let fails=0,total=0;
const ok=(name,cond,extra)=>{total++;if(!cond)fails++;console.log((cond?'  PASS  ':'  FAIL  ')+name+(cond?'':'   <- '+JSON.stringify(extra===undefined?null:extra).slice(0,400)))};
const group=t=>console.log('\n--- '+t+' ---');

/* ---------- file trees ---------- */
function diskTree(root){
  return {read(rel){const p=path.join(root,rel);if(!p.startsWith(root)||!fs.existsSync(p)||fs.statSync(p).isDirectory())return null;return fs.readFileSync(p,'utf8')}};
}
function overlay(base,over){return {read(rel){return Object.prototype.hasOwnProperty.call(over,rel)?over[rel]:base.read(rel)}}}
const CURRENT=diskTree(ROOT);
const PREV=process.env.ICH_PREV_TREE&&fs.existsSync(process.env.ICH_PREV_TREE)
  ? diskTree(path.resolve(process.env.ICH_PREV_TREE))
  : overlay(CURRENT,{
      /* a "previous release": two files differ and build.json belongs to another label */
      'js/core/config.js':CURRENT.read('js/core/config.js').replace("'use strict';","'use strict';\n/* previous release */window.__STALE_CONFIG=true;"),
      'css/33-v5411.css':null,
      'js/ui/v5411-ui.js':null,
      'build.json':null
    });

/* fake Firebase as an ES module; every SDK URL serves the same instance */
const FAKE=fs.readFileSync(path.join(ROOT,'test/fake-firebase.js'),'utf8');
const FB_KEYS=(()=>{const w={};const c={window:w,console,setTimeout,clearTimeout,Promise,Date,Math,JSON};vm.runInNewContext(FAKE,c);return Object.keys(w.FB)})();
const FB_MODULE='if(!window.__FFB){'+FAKE+'\nwindow.__FFB=window.FB;}\nconst F=window.__FFB;\nexport const {'+FB_KEYS.join(',')+'}=F;\n';

/* ---------- the stand-in launcher ---------- */
/* The REAL launcher, when a copy is supplied (it is a separate public file - AniItsukiCoded/backups
   launcher.html - and is not part of this project, so it is never fetched by the test itself):
       ICH_REAL_LAUNCHER=/path/to/launcher.html node -r ./test/_pwbrowser.js test/run-launcher.js */
const REAL_LAUNCHER=process.env.ICH_REAL_LAUNCHER&&fs.existsSync(process.env.ICH_REAL_LAUNCHER)?fs.readFileSync(process.env.ICH_REAL_LAUNCHER,'utf8'):null;
const LAUNCHER=`<!DOCTYPE html><html><head><title>Launcher (test stand-in)</title></head><body>
<button id="go">Launch</button>
<script>
const RAW=${JSON.stringify(HOSTS.raw)};
async function page(){const r=await fetch(RAW+'index.html?t='+Date.now());return r.text()}
window.launchBlank=async()=>{const w=window.open('about:blank','_blank');const h=await page();w.document.open();w.document.write(h);w.document.close();window.__w=w;return true};
window.launchBlob=async()=>{const h=await page();const u=URL.createObjectURL(new Blob([h],{type:'text/html'}));window.__w=window.open(u,'_blank');return true};
window.launchIframe=async(sandbox)=>{const h=await page();const f=document.createElement('iframe');f.style.cssText='width:1000px;height:700px';if(sandbox)f.setAttribute('sandbox',sandbox);f.srcdoc=h;document.body.appendChild(f);return true};
window.launchInPlace=async()=>{const h=await page();document.open();document.write(h);document.close();return true};
window.sendInvite=(code)=>{window.__w.postMessage({type:'ich:open',invite:code},'*')};
window.addEventListener('message',e=>{if(e.data&&e.data.type==='ich:ready')window.__gotReady=(window.__gotReady||0)+1});
</script></body></html>`;

/* ---------- the router ----------
   answer() decides what the simulated internet returns for one URL. It is used two ways:
   through Playwright's router (most cases), and through a real local HTTPS server (the
   about:blank cases - Playwright cannot intercept requests made by a window that was opened as
   about:blank and written with document.write, because that window never navigates). */
async function answer(u,cfg,log){
  /* the real launcher asks for .../refs/heads/main/index.html - the same branch */
  u=u.replace('https://raw.githubusercontent.com/'+REPO+'/refs/heads/main/',HOSTS.raw);
  const host=name=>{const base=HOSTS[name];return u.startsWith(base)?decodeURIComponent(u.slice(base.length).split('?')[0].split('#')[0]):null};
  for(const name of ['raw','jsd','stc']){
    const rel=host(name);if(rel==null)continue;
    const c=cfg[name]||{};
    log.push(name+':'+rel);
    if(c.delay)await new Promise(r=>setTimeout(r,c.delay));
    const mode=(c.per&&c.per[rel])||c.mode||'ok';
    if(mode==='abort')return {abort:true};
    if(mode==='hang')return {hang:true};
    if(mode==='404')return {status:404,ctype:'text/plain',body:'404: Not Found'};
    if(mode==='html200')return {status:200,ctype:'text/html',body:'<!DOCTYPE html><html><body>Rate limited</body></html>'};
    const body=(c.tree||CURRENT).read(rel);
    if(body==null)return {status:404,ctype:'text/plain',body:'404: Not Found'};
    return {status:200,ctype:'text/plain; charset=utf-8',body,nosniff:true};
  }
  if(u.startsWith('https://www.gstatic.com/firebasejs/')){
    if(cfg.gstatic==='abort')return {abort:true};
    return {status:200,ctype:'text/javascript',body:FB_MODULE};
  }
  if(u.startsWith('https://ich.test/'))return {status:200,ctype:'text/html',body:(cfg.siteIndex||CURRENT.read('index.html'))};
  if(u.startsWith('https://real-launcher.test/')&&REAL_LAUNCHER)return {status:200,ctype:'text/html',body:REAL_LAUNCHER};
  if(u.startsWith('https://launcher.test/'))return {status:200,ctype:'text/html',body:LAUNCHER};
  if(/fonts\.(googleapis|gstatic)\.com/.test(u)&&cfg.fonts==='hang')return {hang:true};
  if(/fonts\.(googleapis|gstatic)\.com|aniitsukicoded\.github\.io/.test(u))return {status:200,ctype:'text/css',body:''};
  return {abort:true};
}
function setupRoutes(context,cfg){
  const log=[];
  context.__log=log;
  return context.route('**/*',async route=>{
    const u=route.request().url();
    if(/^(blob|data|about):/.test(u))return route.continue();
    const a=await answer(u,cfg,log);
    if(a.abort)return route.abort('connectionrefused');
    if(a.hang){await new Promise(r=>setTimeout(r,60000));return route.abort('timedout').catch(()=>{})}
    const headers={'access-control-allow-origin':'*'};if(a.nosniff)headers['x-content-type-options']='nosniff';
    return route.fulfill({status:a.status,contentType:a.ctype,headers,body:a.body});
  });
}
/* the real-network variant: a local HTTPS server on 443 that every simulated host resolves to */
let NET=null;
async function netStart(){
  if(NET)return NET;
  const os=require('os'),cp=require('child_process'),https=require('https');
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ich-launcher-'));
  try{
    cp.execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-keyout',path.join(dir,'k.pem'),'-out',path.join(dir,'c.pem'),
      '-days','2','-subj','/CN=ich-test'],{stdio:'ignore'});
  }catch(e){return NET={skip:'openssl is not available to make a throwaway test certificate'}}
  const state={cfg:{},log:[]};
  const srv=https.createServer({key:fs.readFileSync(path.join(dir,'k.pem')),cert:fs.readFileSync(path.join(dir,'c.pem'))},async(req,res)=>{
    const u='https://'+req.headers.host+req.url;
    if(req.method==='OPTIONS'){res.writeHead(204,{'access-control-allow-origin':'*','access-control-allow-headers':'*'});return res.end()}
    const a=await answer(u,state.cfg,state.log);
    if(a.abort){req.socket.destroy();return}
    if(a.hang){setTimeout(()=>{try{req.socket.destroy()}catch(_){}},60000);return}
    const h={'content-type':a.ctype,'access-control-allow-origin':'*','cache-control':'no-store'};if(a.nosniff)h['x-content-type-options']='nosniff';
    res.writeHead(a.status,h);res.end(a.body);
  });
  try{await new Promise((ok,bad)=>{srv.once('error',bad);srv.listen(443,'127.0.0.1',ok)})}
  catch(e){return NET={skip:'cannot listen on 127.0.0.1:443 ('+e.code+')'}}
  const hostsList=['raw.githubusercontent.com','cdn.jsdelivr.net','cdn.statically.io','www.gstatic.com','launcher.test','real-launcher.test','ich.test','fonts.googleapis.com','fonts.gstatic.com','aniitsukicoded.github.io'];
  const browser=await chromium.launch({args:['--no-sandbox','--no-proxy-server','--ignore-certificate-errors',
    '--host-resolver-rules='+hostsList.map(h=>'MAP '+h+' 127.0.0.1').join(',')+',EXCLUDE localhost']});
  return NET={srv,browser,state};
}
async function netScenario(name,cfg,fn){
  if(process.env.ONLY&&!process.env.ONLY.split(',').some(o=>name.startsWith(o+'.')))return;
  group(name+'   [real local HTTPS, no interception]');
  const n=await netStart();
  if(n.skip){console.log('        (skipped: '+n.skip+')');return}
  n.state.cfg=cfg;n.state.log=[];
  const context=await n.browser.newContext({viewport:{width:1100,height:760}});
  context.__log=n.state.log;
  const errors=[];
  context.on('page',p=>{p.on('pageerror',e=>{errors.push(String(e.message||e));if(process.env.DBG)console.log('   [pageerror]',String(e.message||e).slice(0,200))});if(process.env.DBG)p.on('console',m=>{if(m.type()==='error')console.log('   [console.error]',m.text().slice(0,200))})});
  try{await fn(context,errors,n.state)}
  catch(e){ok('scenario ran without throwing',false,String(e&&e.stack||e))}
  finally{await context.close()}
}

const browserP=chromium.launch({args:['--no-sandbox']});
async function scenario(name,cfg,fn){
  /* ONLY=8a runs just that case while debugging */
  if(process.env.ONLY&&!process.env.ONLY.split(',').some(o=>name.startsWith(o+'.')))return;
  group(name);
  const browser=await browserP;
  const context=await browser.newContext({viewport:{width:1100,height:760}});
  await setupRoutes(context,cfg);
  const errors=[];
  const watch=p=>{if(process.env.DBG){p.on('console',m=>console.log('   [console '+m.type()+']',m.text().slice(0,200)))}p.on('pageerror',e=>errors.push(String(e.message||e)));p.on('console',m=>{if(m.type()==='error')errors.push('console: '+m.text())})};
  context.on('page',watch);
  try{await fn(context,errors)}
  catch(e){ok('scenario ran without throwing',false,String(e&&e.stack||e))}
  finally{await context.close()}
}
/* A window the launcher wrote into with document.write keeps the launcher's URL (document.open
   adopts the caller's URL) and Playwright's own handle on it can point at the discarded first
   document. The launcher can always see it, though, so evaluate THROUGH the opener. */
function via(L){
  return {
    evaluate:(fn,arg)=>L.evaluate(([src,a])=>new window.__w.Function('return ('+src+')')()(a),[fn.toString(),arg]),
    waitForFunction:async(fn,arg,o)=>{const end=Date.now()+((o&&o.timeout)||30000);
      while(Date.now()<end){try{if(await L.evaluate(([src,a])=>!!new window.__w.Function('return ('+src+')')()(a),[fn.toString(),arg]))return true}catch(_){}await new Promise(r=>setTimeout(r,250))}
      throw new Error('timeout')},
    click:sel=>L.evaluate(q=>window.__w.document.querySelector(q).click(),sel)
  };
}
/* Open the REAL launcher with its "open the Chat Hub in" setting already chosen (ichl.open in its
   own localStorage), then press its own Launch Chat Hub button - exactly what a person does. */
async function realLauncher(ctx,mode){
  const L=await ctx.newPage();
  await L.goto('https://real-launcher.test/');
  await L.evaluate(m=>{localStorage.setItem('ichl.open',JSON.stringify(m));localStorage.setItem('ichl.trouble','false')},mode);
  await L.reload();
  await L.waitForFunction(()=>!!document.querySelector('#mainGo'),null,{timeout:20000}).catch(()=>{});
  return L;
}
/* like via(), for any window the launcher page can reach: `expr` is evaluated in the launcher */
function viaExpr(L,expr){
  const run=(src,a)=>L.evaluate(([e,src,a])=>{const w=(0,eval)(e);if(!w)throw new Error('window not there yet');return new w.Function('return ('+src+')')()(a)},[expr,src,a]);
  return {
    evaluate:(fn,arg)=>run(fn.toString(),arg),
    waitForFunction:async(fn,arg,o)=>{const end=Date.now()+((o&&o.timeout)||30000);
      while(Date.now()<end){try{if(await run(fn.toString(),arg))return true}catch(_){}await new Promise(r=>setTimeout(r,300))}
      throw new Error('timeout')}
  };
}
/* wait until the app is up (auth page shown) or startup has visibly failed */
async function settle(page,ms=25000){
  try{
    await page.waitForFunction(()=>{
      const a=document.getElementById('authPage');
      const up=a&&!a.classList.contains('hidden');
      const lp=document.getElementById('loadingPage');
      const failed=lp&&lp.classList.contains('ld-failed');
      return up||failed;
    },null,{timeout:ms});
  }catch(_){}
  return page.evaluate(()=>{
    const a=document.getElementById('authPage'),lp=document.getElementById('loadingPage'),r=document.getElementById('loadingRetry');
    return {
      up:!!(a&&!a.classList.contains('hidden')),
      failed:!!(lp&&lp.classList.contains('ld-failed')),
      hint:(document.getElementById('loadingHint')||{}).textContent||'',
      retryShown:!!(r&&!r.classList.contains('hidden')),
      booting:document.documentElement.classList.contains('booting'),
      raw:window.__ICH_RAW?JSON.parse(JSON.stringify(window.__ICH_RAW)):null,
      href:location.href,origin:String(location.origin),
      stale:!!window.__STALE_CONFIG,loadFailed:window.__ICH_LOAD_FAILED||null,
      cssSlots:document.querySelectorAll('style[data-css]').length,
      cssEmpty:[...document.querySelectorAll('style[data-css]')].filter(s=>!s.textContent).map(s=>s.dataset.css),
      hasICHUrl:typeof window.__T!=='undefined'||true
    };
  });
}
const BUILD=I.buildLabel(CURRENT.read('index.html'));

(async()=>{
  ok('build.json is current for this tree',(()=>{try{const want=I.compute(ROOT);const have=JSON.parse(CURRENT.read('build.json'));return have.build===want.build&&JSON.stringify(have.files)===JSON.stringify(want.files)}catch(e){return false}})());
  ok('the previous-release tree differs from the current one',PREV.read('js/core/config.js')!==CURRENT.read('js/core/config.js'));

  await scenario('1. normal website launch (https://ich.test/)',{},async(ctx,errors)=>{
    const p=await ctx.newPage();await p.goto('https://ich.test/index.html');
    const s=await settle(p);
    ok('the app starts (sign-in page shown)',s.up,s);
    ok('build.json verified every file',s.raw&&s.raw.integrity==='verified',s.raw&&s.raw.integrity);
    ok('nothing mismatched or failed',s.raw&&!s.raw.mismatched.length&&!s.raw.failed.length,s.raw);
    ok('every file came from raw.githubusercontent',s.raw&&Object.keys(s.raw.sources).every(k=>s.raw.sources[k]==='raw.githubusercontent.com'),s.raw&&s.raw.sources);
    ok('all 32 stylesheets applied, in their slots',s.cssSlots===32&&!s.cssEmpty.length,s);
    ok('no page errors',!errors.length,errors);
    const log=ctx.__log;
    ok('no request went to a CDN',!log.some(x=>/^(jsd|stc):/.test(x)),log.filter(x=>/^(jsd|stc):/.test(x)).slice(0,5));
  });

  await netScenario('2. launcher -> about:blank window (opener origin inherited)',{},async(ctx,errors)=>{
    const L=await ctx.newPage();await L.goto('https://launcher.test/');
    await L.evaluate(()=>launchBlank());const pop=via(L);
    const s=await settle(pop);
    ok('the app starts inside the launcher-written window',s.up,s);
    ok('its address is NOT the ICH site (document.open gives it the launcher URL)',!/ich\.test/.test(s.href),s.href);
    ok('it inherited the launcher origin (Chromium)',s.origin==='https://launcher.test',s.origin);
    const nav=await pop.evaluate(()=>({nav:performance.getEntriesByType('navigation').map(e=>e.name),can:window.ICHBoot.canReload()}));
    ok('the page knows it cannot simply reload (it would load the launcher)',nav.can===false,nav);
    const sr=await pop.evaluate(()=>{const B=window.ICHBoot,orig=B.retry;let used=0;B.retry=()=>{used++};try{safeReload()}catch(e){return 'ERR '+e.message}B.retry=orig;return {used,href:location.href}});
    ok('the app’s Reload actions fetch a fresh copy there instead of location.reload()',sr&&sr.used===1,sr);
    ok('files verified against build.json',s.raw&&s.raw.integrity==='verified',s.raw&&s.raw.integrity);
    ok('no page errors',!errors.length,errors);
    ok('no request for js/... went to the launcher host',!ctx.__log.some(x=>/launcher\.test\/js\//.test(x)));
    /* the invite link must point at the ICH site, never at the launcher */
    const link=await pop.evaluate(()=>{try{return window.inviteUrl?window.inviteUrl('ABCD1234'):null}catch(e){return 'ERR '+e.message}});
    ok('invite links are built (or inviteUrl is module-scoped)',link===null||/#invite=ABCD1234$/.test(link),link);
    if(link)ok('the invite link does not use the launcher address',!/launcher\.test/.test(link),link);
  });

  await scenario('3. launcher -> blob: URL',{},async(ctx,errors)=>{
    const L=await ctx.newPage();await L.goto('https://launcher.test/');
    const [pop]=await Promise.all([ctx.waitForEvent('page'),L.evaluate(()=>launchBlob())]);
    const s=await settle(pop);
    ok('the app starts from a blob: URL',s.up,s);
    ok('its address is blob:',/^blob:/.test(s.href),s.href);
    ok('verified',s.raw&&s.raw.integrity==='verified');
    ok('no page errors',!errors.length,errors);
  });

  await scenario('4. launcher writes the page over itself (launcher host address)',{},async(ctx,errors)=>{
    const L=await ctx.newPage();await L.goto('https://launcher.test/');
    await L.evaluate(()=>launchInPlace());
    const s=await settle(L);
    ok('the app starts',s.up,s);
    ok('no page errors',!errors.length,errors);
    ok('no js/ request hit the launcher host (loader preload skipped)',!ctx.__log.some(x=>/launcher\.test\/js\//.test(x)));
  });

  await scenario('5. sandboxed iframe (opaque origin, about:srcdoc)',{},async(ctx,errors)=>{
    const L=await ctx.newPage();await L.goto('https://launcher.test/');
    await L.evaluate(()=>launchIframe('allow-scripts'));
    const f=await (await L.waitForSelector('iframe')).contentFrame();
    const s=await settle(f);
    ok('the loader finishes: app up OR a visible, explained failure (never a dead screen)',s.up||(s.failed&&s.retryShown),s);
    ok('origin is opaque',s.origin==='null',s.origin);
    console.log('        (observed: '+(s.up?'app started':'failed: '+s.hint.slice(0,120))+')');
  });

  await scenario('6. raw returns 404 for everything -> jsDelivr (same release) serves it',{raw:{mode:'404'}},async(ctx,errors)=>{
    const p=await ctx.newPage();await p.goto('https://ich.test/');
    const s=await settle(p);
    ok('the app starts',s.up,s);
    ok('verified',s.raw&&s.raw.integrity==='verified');
    ok('files came from jsDelivr',s.raw&&Object.values(s.raw.sources).every(v=>v==='cdn.jsdelivr.net'),s.raw&&s.raw.sources);
  });

  await scenario('7. raw unreachable, jsDelivr STALE (previous release), statically current',{raw:{mode:'abort'},jsd:{tree:PREV}},async(ctx,errors)=>{
    const p=await ctx.newPage();await p.goto('https://ich.test/');
    const s=await settle(p);
    ok('the app starts',s.up,s);
    ok('the stale config.js from jsDelivr was NOT used',!s.stale,s.raw&&s.raw.sources['js/core/config.js']);
    ok('config.js came from statically',s.raw&&s.raw.sources['js/core/config.js']==='cdn.statically.io',s.raw&&s.raw.sources);
    ok('unchanged files may come from jsDelivr (identical content is fine)',s.raw&&Object.values(s.raw.sources).some(v=>v==='cdn.jsdelivr.net'));
    ok('nothing marked mismatched',s.raw&&!s.raw.mismatched.length,s.raw&&s.raw.mismatched);
  });

  await scenario('8a. raw unreachable, both CDNs on the previous release WITHOUT build.json -> hold, do not mix',{raw:{mode:'abort'},jsd:{tree:PREV},stc:{tree:PREV}},async(ctx,errors)=>{
    const p=await ctx.newPage();await p.goto('https://ich.test/');
    await p.waitForFunction(()=>document.getElementById('loadingAnyway'),null,{timeout:30000}).catch(()=>{});
    const s=await settle(p,3000);
    ok('the app does NOT start on unverifiable files',!s.up,s);
    ok('the stale config.js was never executed',!s.stale);
    ok('it explains that GitHub could not be reached',/Could not reach GitHub/.test(s.hint),s.hint);
    ok('Reload and "Start anyway" are offered',s.retryShown&&await p.$('#loadingAnyway')!==null);
    ok('the app is not left hidden behind the loader',!s.booting);
    ok('integrity says unverifiable',s.raw&&/^unverifiable/.test(s.raw.integrity),s.raw&&s.raw.integrity);
  });

  await scenario('8b. raw unreachable, both CDNs on an OLDER release that has its own build.json -> version mismatch',(()=>{
    const old=overlay(PREV,{'build.json':JSON.stringify({build:'2026-11-15.01',files:{}})});
    return {raw:{mode:'abort'},jsd:{tree:old},stc:{tree:old}};
  })(),async(ctx,errors)=>{
    const p=await ctx.newPage();await p.goto('https://ich.test/');
    await p.waitForFunction(()=>document.getElementById('loadingAnyway'),null,{timeout:30000}).catch(()=>{});
    const s=await settle(p,3000);
    ok('the app does NOT start',!s.up,s);
    ok('the stale config.js was never executed',!s.stale);
    ok('it names both versions',/2026-11-22\.01/.test(s.hint)&&/2026-11-15\.01/.test(s.hint),s.hint);
  });

  await scenario('8c. a critical script cannot be fetched anywhere (build verified) -> no half-loaded app',{raw:{per:{'js/discord/ui.js':'404'}},jsd:{per:{'js/discord/ui.js':'404'}},stc:{per:{'js/discord/ui.js':'404'}}},async(ctx,errors)=>{
    const p=await ctx.newPage();await p.goto('https://ich.test/');
    /* sample the screen while the missing file is still being retried: the sign-in page must
       never flash up in that window either */
    let flashed=false;const t0=Date.now();
    while(Date.now()-t0<6000){if(await p.evaluate(()=>{const a=document.getElementById('authPage');return !!(a&&!a.classList.contains('hidden'))}).catch(()=>false)){flashed=true;break}await p.waitForTimeout(150)}
    ok('the sign-in page never appears while a file is still missing',!flashed);
    await p.waitForFunction(()=>document.getElementById('loadingPage').classList.contains('ld-failed'),null,{timeout:40000}).catch(()=>{});
    const s=await settle(p,1000);
    ok('the app does NOT show the sign-in page with a file missing',!s.up,s);
    ok('startup is marked failed and names the file',s.failed&&/discord\/ui\.js/.test(s.hint),s.hint);
    ok('Reload is offered',s.retryShown);
    ok('failed files are recorded',s.raw&&s.raw.failed.indexOf('js/discord/ui.js')>=0,s.raw&&s.raw.failed);
  });

  await scenario('9. every source unreachable',{raw:{mode:'abort'},jsd:{mode:'abort'},stc:{mode:'abort'}},async(ctx,errors)=>{
    const p=await ctx.newPage();await p.goto('https://ich.test/');
    const s=await settle(p,40000);
    ok('marked failed (not stuck on "Loading")',s.failed,s);
    ok('Reload is offered',s.retryShown);
    ok('the failure text is shown, not overwritten by "connection looks slow"',/Failed to start|Could not/.test(s.hint),s.hint);
    await p.waitForTimeout(13000);
    const later=await p.evaluate(()=>document.getElementById('loadingHint').textContent);
    ok('...and still shown after the 12-second slow-connection timer',/Failed to start|Could not/.test(later),later);
  });

  await scenario('10. raw answers 200 with an HTML error page for one script',{raw:{per:{'js/discord/model.js':'html200'}}},async(ctx,errors)=>{
    const p=await ctx.newPage();await p.goto('https://ich.test/');
    const s=await settle(p);
    ok('the app starts',s.up,s);
    ok('model.js was taken from a mirror instead',s.raw&&s.raw.sources['js/discord/model.js']==='cdn.jsdelivr.net',s.raw&&s.raw.sources['js/discord/model.js']);
    ok('no page errors',!errors.length,errors);
  });

  await scenario('11. repository holds a DIFFERENT build (build.json label differs)',{raw:{tree:overlay(CURRENT,{'build.json':JSON.stringify({build:'2099-01-01.01',files:{}})})},jsd:{mode:'404'},stc:{mode:'404'}},async(ctx,errors)=>{
    const p=await ctx.newPage();await p.goto('https://ich.test/');
    await p.waitForFunction(()=>document.getElementById('loadingAnyway'),null,{timeout:20000}).catch(()=>{});
    const s=await settle(p,3000);
    ok('it stops and says the versions differ',/different versions/.test(s.hint),s.hint);
    ok('Reload and "Start anyway" are offered',s.retryShown&&await p.$('#loadingAnyway')!==null);
    ok('nothing was started',!s.up);
    await p.click('#loadingAnyway');
    const s2=await settle(p);
    ok('"Start anyway" starts the app',s2.up,s2);
    ok('and records the override',s2.raw&&/^override/.test(s2.raw.integrity),s2.raw&&s2.raw.integrity);
  });

  await scenario('12. TODAY\'S SITUATION: new index.html, repository still on the previous release (no build.json, new files 404)',{raw:{tree:PREV},jsd:{tree:PREV},stc:{tree:PREV}},async(ctx,errors)=>{
    const p=await ctx.newPage();await p.goto('https://ich.test/');
    const s=await settle(p,40000);
    ok('it does not pretend to have started',!s.up,s);
    ok('it stops visibly and explains (different versions, or the missing file)',s.failed&&/different versions|v5411|Could not load/.test(s.hint),s.hint);
    ok('Reload is offered',s.retryShown);
    ok('integrity is reported as unverified / mismatch, never "verified"',s.raw&&s.raw.integrity!=='verified',s.raw&&s.raw.integrity);
  });

  await scenario('13. slow connection (1.5 s per file on raw)',{raw:{delay:1500}},async(ctx,errors)=>{
    const p=await ctx.newPage();await p.goto('https://ich.test/');
    const s=await settle(p,40000);
    ok('the app starts',s.up,s);
  });

  await scenario('14. one request hangs forever on raw (times out, falls back)',{raw:{per:{'js/chat/messages.js':'hang'}}},async(ctx,errors)=>{
    const p=await ctx.newPage();await p.goto('https://ich.test/');
    const s=await settle(p,45000);
    ok('the app starts after the timeout',s.up,s);
    ok('messages.js came from a mirror',s.raw&&s.raw.sources['js/chat/messages.js']==='cdn.jsdelivr.net',s.raw&&s.raw.sources['js/chat/messages.js']);
  });

  await scenario('15. Firebase SDK blocked (www.gstatic.com unreachable)',{gstatic:'abort'},async(ctx,errors)=>{
    const p=await ctx.newPage();await p.goto('https://ich.test/');
    const s=await settle(p,30000);
    ok('marked failed',s.failed,s);
    ok('the message says Firebase / gstatic',/Firebase SDK|gstatic/.test(s.hint),s.hint);
    ok('Reload is offered',s.retryShown);
  });

  await scenario('16. a file hand-edited on GitHub without re-running build:integrity',{raw:{tree:overlay(CURRENT,{'css/06-chat.css':CURRENT.read('css/06-chat.css')+'\n/* hand edit */\n'})},jsd:{per:{'css/06-chat.css':'404'}},stc:{per:{'css/06-chat.css':'404'}}},async(ctx,errors)=>{
    const p=await ctx.newPage();await p.goto('https://ich.test/');
    const s=await settle(p);
    ok('the app still starts',s.up,s);
    ok('the edited file is flagged as mismatched',s.raw&&s.raw.mismatched.indexOf('css/06-chat.css')>=0,s.raw&&s.raw.mismatched);
    ok('and was taken from raw (same commit as build.json), never a CDN',s.raw&&/raw\.githubusercontent\.com/.test(s.raw.sources['css/06-chat.css']||''));
  });

  await scenario('17. a missing stylesheet: app starts, slot kept in order, repaired in the background',{raw:{per:{'css/29-v54.css':'404'}},jsd:{per:{'css/29-v54.css':'404'}},stc:{per:{'css/29-v54.css':'404'}}},async(ctx,errors)=>{
    const p=await ctx.newPage();await p.goto('https://ich.test/');
    const s=await settle(p,40000);
    ok('the app starts',s.up,s);
    ok('the missing sheet is reported',s.cssEmpty.indexOf('29-v54.css')>=0,s.cssEmpty);
    const order=await p.evaluate(()=>[...document.querySelectorAll('style[data-css]')].map(x=>x.dataset.css));
    ok('its slot is still in manifest order (before 30-v547)',order.indexOf('29-v54.css')>=0&&order.indexOf('29-v54.css')<order.indexOf('30-v547.css'),order);
  });

  await netScenario('18. about:blank: startup fails, then Reload fetches a fresh copy',{},async(ctx,errors,state)=>{
    /* the launcher can still fetch index.html; every app file is unreachable */
    state.cfg={raw:{mode:'abort',per:{'index.html':'ok'}},jsd:{mode:'abort'},stc:{mode:'abort'}};
    const L=await ctx.newPage();await L.goto('https://launcher.test/');
    const [popPage]=await Promise.all([ctx.waitForEvent('page'),L.evaluate(()=>launchBlank())]);
    const pop=via(L);
    const s=await settle(pop,45000);
    ok('the launcher-written window shows the failure',s.failed&&s.retryShown,s);
    state.cfg={};                           /* GitHub is back */
    await pop.click('#loadingRetry');
    await popPage.waitForURL(/^blob:/,{timeout:20000}).catch(()=>{});
    const s2=await settle(popPage,30000);
    ok('Reload opened a fresh copy (blob:) instead of a blank page',/^blob:/.test(s2.href),s2.href);
    ok('and the app starts',s2.up,s2);
  });

  await netScenario('19. launcher handshake (CFG.LAUNCHER_ORIGINS set)',(()=>{
    const cfg=CURRENT.read('js/core/config.js').replace(/LAUNCHER_ORIGINS:\[[^\]]*\]/,"LAUNCHER_ORIGINS:['https://launcher.test']");
    const tree=overlay(CURRENT,{'js/core/config.js':cfg});
    /* rebuild build.json for the modified tree so the case is "properly released" */
    const bj=JSON.parse(CURRENT.read('build.json'));bj.files['js/core/config.js']=I.sig(cfg);
    return {raw:{tree:overlay(tree,{'build.json':JSON.stringify(bj)})}};
  })(),async(ctx,errors)=>{
    const L=await ctx.newPage();await L.goto('https://launcher.test/');
    await L.evaluate(()=>launchBlank());const pop=via(L);
    const s=await settle(pop);
    ok('the app starts',s.up,s);
    await L.waitForFunction(()=>window.__gotReady>0,null,{timeout:8000}).catch(()=>{});
    ok('the launcher received ich:ready',await L.evaluate(()=>window.__gotReady>0));
    /* forged messages: wrong origin, wrong shape, bad code - all must be ignored */
    await pop.evaluate(()=>{
      sessionStorage.removeItem('ich.invite');
      const send=(data,origin)=>window.dispatchEvent(new MessageEvent('message',{data,origin,source:window.opener}));
      send({type:'ich:open',invite:'EVIL1234'},'https://evil.test');
      send({type:'ich:open',invite:'<img src=x>'},'https://launcher.test');
      send({type:'something',invite:'ABCD1234'},'https://launcher.test');
      send('ich:open ABCD1234','https://launcher.test');
    });
    ok('forged / malformed messages are ignored',await pop.evaluate(()=>!sessionStorage.getItem('ich.invite')));
    await L.evaluate(()=>sendInvite('good5678'));
    await pop.waitForFunction(()=>sessionStorage.getItem('ich.invite'),null,{timeout:5000}).catch(()=>{});
    ok('a real ich:open from the launcher stashes the invite (upper-cased)',await pop.evaluate(()=>sessionStorage.getItem('ich.invite'))==='GOOD5678',await pop.evaluate(()=>sessionStorage.getItem('ich.invite')));
  });

  await scenario('21. fonts.googleapis.com filtered by dropping the connection (hangs)',{fonts:'hang'},async(ctx,errors)=>{
    const p=await ctx.newPage();await p.goto('https://ich.test/',{waitUntil:'commit'});
    const s=await settle(p,20000);
    ok('the app starts anyway (the font no longer blocks the loader)',s.up,s);
    if(process.env.ICH_OLD_INDEX&&fs.existsSync(process.env.ICH_OLD_INDEX)){
      const ctx2=await (await browserP).newContext();await setupRoutes(ctx2,{fonts:'hang',siteIndex:fs.readFileSync(process.env.ICH_OLD_INDEX,'utf8')});
      const p2=await ctx2.newPage();await p2.goto('https://ich.test/',{waitUntil:'commit'});
      const s2=await settle(p2,20000);
      ok('(before the fix) the old index.html did NOT start within 20 s - reproduces the bug',!s2.up,{up:s2.up,hint:s2.hint});
      await ctx2.close();
    }
  });

  await netScenario('22. REAL launcher (public launcher.html), "viewer" mode: ICH in an <iframe srcdoc> in the launcher page',{},async(ctx,errors)=>{
    if(!REAL_LAUNCHER){console.log('        (skipped: set ICH_REAL_LAUNCHER to a copy of the launcher)');return}
    const L=await realLauncher(ctx,'viewer');
    const started=await L.evaluate(()=>{const b=document.querySelector('#mainGo');if(!b)return 'no #mainGo button';b.click();return true});
    ok('the launcher\u2019s own "Launch Chat Hub" button was pressed (viewer mode)',started===true,started);
    const fr=viaExpr(L,"document.getElementById('appFrame')&&document.getElementById('appFrame').contentWindow");
    await fr.waitForFunction(()=>!!document.getElementById('loadingPage'),null,{timeout:30000}).catch(()=>{});
    const s=await settle(fr,40000);
    ok('ICH starts inside the launcher\u2019s iframe',s.up,s);
    ok('its address is about:srcdoc',s.href==='about:srcdoc',s.href);
    ok('files verified against build.json',s.raw&&s.raw.integrity==='verified',s.raw&&s.raw.integrity);
    const link=await fr.evaluate(()=>{try{return window.inviteUrl?window.inviteUrl('ABCD1234'):null}catch(e){return null}});
    ok('invite links never use the launcher window\u2019s address',link===null||!/real-launcher\.test|about:/.test(link),link);
    ok('no page errors',!errors.length,errors.slice(0,3));
  });

  await netScenario('23. REAL launcher, "new tab" mode: about:blank window -> splash -> <iframe srcdoc>',{},async(ctx,errors)=>{
    if(!REAL_LAUNCHER){console.log('        (skipped: set ICH_REAL_LAUNCHER to a copy of the launcher)');return}
    const L=await realLauncher(ctx,'tab');
    await L.evaluate(()=>{const o=window.open;window.open=function(){const w=o.apply(this,arguments);window.__w=w;return w}});
    const started=await L.evaluate(()=>{const b=document.querySelector('#mainGo');if(!b)return 'no #mainGo button';b.click();return true});
    ok('the launcher\u2019s own "Launch Chat Hub" button was pressed (new-tab mode)',started===true,started);
    const fr=viaExpr(L,"window.__w&&window.__w.document.getElementById('app')&&window.__w.document.getElementById('app').contentWindow");
    await fr.waitForFunction(()=>!!document.getElementById('loadingPage'),null,{timeout:30000}).catch(()=>{});
    const s=await settle(fr,40000);
    ok('ICH starts inside the iframe in the about:blank tab',s.up,s);
    ok('files verified against build.json',s.raw&&s.raw.integrity==='verified',s.raw&&s.raw.integrity);
    const can=await fr.evaluate(()=>window.ICHBoot.canReload());
    ok('it knows it cannot location.reload() itself',can===false,can);
  });

  await netScenario('24. REAL launcher + handshake: ich:ready reaches the launcher, ich:open reaches ICH (iframe parent)',(()=>{
    const cfg=CURRENT.read('js/core/config.js').replace(/LAUNCHER_ORIGINS:\[[^\]]*\]/,"LAUNCHER_ORIGINS:['https://real-launcher.test']");
    const bj=JSON.parse(CURRENT.read('build.json'));bj.files['js/core/config.js']=I.sig(cfg);
    return {raw:{tree:overlay(CURRENT,{'js/core/config.js':cfg,'build.json':JSON.stringify(bj)})}};
  })(),async(ctx,errors)=>{
    if(!REAL_LAUNCHER){console.log('        (skipped: set ICH_REAL_LAUNCHER to a copy of the launcher)');return}
    const L=await realLauncher(ctx,'viewer');
    /* the few lines the audit report asks the launcher to add, injected here: listen for ich:ready
       from the app frame and answer with the invite */
    await L.evaluate(()=>{window.__ready=0;addEventListener('message',e=>{const f=document.getElementById('appFrame');if(f&&e.source===f.contentWindow&&e.data&&e.data.type==='ich:ready'){window.__ready++;f.contentWindow.postMessage({type:'ich:open',invite:'live5678'},'*')}})});
    await L.evaluate(()=>document.querySelector('#mainGo').click());
    const fr=viaExpr(L,"document.getElementById('appFrame')&&document.getElementById('appFrame').contentWindow");
    const s=await settle(fr,40000);
    ok('ICH starts',s.up,s);
    await L.waitForFunction(()=>window.__ready>0,null,{timeout:10000}).catch(()=>{});
    ok('the launcher received ich:ready from the app frame',await L.evaluate(()=>window.__ready>0));
    await fr.waitForFunction(()=>sessionStorage.getItem('ich.invite')||document.querySelector('#modalRoot .dmodal'),null,{timeout:8000}).catch(()=>{});
    const got=await fr.evaluate(()=>sessionStorage.getItem('ich.invite'));
    ok('ICH accepted ich:open from its parent (invite stashed for after sign-in)',got==='LIVE5678',got);
  });

  await netScenario('25. PATCHED launcher: a real invite link (launcher/#invite=CODE) opens the hub and hands it the code by itself',(()=>{
    const cfg=CURRENT.read('js/core/config.js').replace(/LAUNCHER_ORIGINS:\[[^\]]*\]/,"LAUNCHER_ORIGINS:['https://real-launcher.test']");
    const bj=JSON.parse(CURRENT.read('build.json'));bj.files['js/core/config.js']=I.sig(cfg);
    return {raw:{tree:overlay(CURRENT,{'js/core/config.js':cfg,'build.json':JSON.stringify(bj)})}};
  })(),async(ctx,errors)=>{
    if(!REAL_LAUNCHER||REAL_LAUNCHER.indexOf('PENDING_INVITE')<0){console.log('        (skipped: set ICH_REAL_LAUNCHER to the PATCHED launcher.html)');return}
    let L=await ctx.newPage();
    await L.goto('https://real-launcher.test/');
    await L.evaluate(()=>{localStorage.setItem('ichl.open',JSON.stringify('tab'));localStorage.setItem('ichl.trouble','false')});
    /* a fresh tab, as when someone clicks the link (a hash change on an open page is not a load) */
    await L.close();L=await ctx.newPage();
    await L.goto('https://real-launcher.test/#invite=link9876');
    const fr=viaExpr(L,"document.getElementById('appFrame')&&document.getElementById('appFrame').contentWindow");
    await fr.waitForFunction(()=>!!document.getElementById('loadingPage'),null,{timeout:30000}).catch(()=>{});
    const s=await settle(fr,40000);
    ok('the hub opened by itself, inside the launcher (even with "new tab" mode chosen - no pop-up to block)',s.up,s);
    await fr.waitForFunction(()=>sessionStorage.getItem('ich.invite'),null,{timeout:10000}).catch(()=>{});
    const got=await fr.evaluate(()=>sessionStorage.getItem('ich.invite'));
    ok('the hub received the invite code',got==='LINK9876',got);
    ok('the launcher cleared #invite from its address afterwards',await L.evaluate(()=>!/invite=/.test(location.hash)));
    ok('no page errors',!errors.length,errors.slice(0,3));
  });

  await netScenario('26. PATCHED launcher, normal launch with no invite: unchanged behaviour',{},async(ctx,errors)=>{
    if(!REAL_LAUNCHER||REAL_LAUNCHER.indexOf('PENDING_INVITE')<0){console.log('        (skipped: set ICH_REAL_LAUNCHER to the PATCHED launcher.html)');return}
    const L=await ctx.newPage();await L.goto('https://real-launcher.test/');await L.waitForTimeout(2500);
    ok('the hub does not open by itself without an invite',await L.evaluate(()=>!document.getElementById('appFrame')));
    ok('the Launch Chat Hub button is there',await L.evaluate(()=>!!document.querySelector('#mainGo')));
  });

  await scenario('20. regression: the previous release (live repo) still boots with its own index.html',{raw:{tree:PREV},jsd:{tree:PREV},stc:{tree:PREV},siteIndex:PREV.read('index.html')},async(ctx,errors)=>{
    if(!process.env.ICH_PREV_TREE){console.log('        (skipped: set ICH_PREV_TREE to a checkout of the live repo)');return}
    const p=await ctx.newPage();await p.goto('https://ich.test/');
    const s=await settle(p,40000);
    ok('the live release boots in this harness too (sanity check of the harness)',s.up,s);
  });

  (await browserP).close();
  if(NET&&NET.browser){await NET.browser.close();NET.srv.close()}
  console.log('\nchecks run: '+total+'   passed: '+(total-fails)+'   FAILED: '+fails);
  console.log('Simulated: GitHub raw, jsDelivr, statically, Firebase SDK, the launcher. Not tested: the real launcher site, real CDNs, real Firebase.');
  process.exit(fails?1:0);
})();

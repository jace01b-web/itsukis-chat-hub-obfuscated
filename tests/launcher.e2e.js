/* tests/launcher.e2e.js - the real launcher.html loading the site from (simulated) GitHub.
 * Needs ../launcher.html next to the src folder. Run: node tests/launcher.e2e.js */
const {chromium}=require('playwright');const fs=require('fs');const path=require('path');
const ROOT=path.join(__dirname,'..'),LAUNCHER=process.env.LAUNCHER||path.join(ROOT,'..','launcher.html');
let pass=0,fail=0;const ok=(c,m)=>{if(!m)return;c?(pass++,console.log('  ok  ',m)):(fail++,console.log('  FAIL',m))};
const LAUNCH=fs.readFileSync(path.join(ROOT,'launch.html'),'utf8'),VER=JSON.parse(fs.readFileSync(path.join(ROOT,'version.json'),'utf8'));
const SHA='a'.repeat(40);
(async()=>{const b=await chromium.launch();
async function launcher(mode){/* mode: which sources work */
  const ctx=await b.newContext({viewport:{width:1400,height:860}});const hits=[];
  await ctx.addInitScript(()=>{try{localStorage.setItem('ichl.open','"viewer"');localStorage.setItem('ichl.tour','true')}catch(_){}if(location.href.startsWith('about:srcdoc')||location.protocol==='blob:')window.ICH_FORCE_LOCAL=true});
  await ctx.route('**/*',r=>{const u=r.request().url();
    if(u.startsWith('file:')||u.startsWith('data:')||u.startsWith('blob:'))return r.continue();
    hits.push(u.replace(/\?.*$/,''));
    const serve=(body,type)=>r.fulfill({status:200,contentType:type||'text/plain; charset=utf-8',body});
    if(/raw\.githubusercontent\.com\/jace01b-web\/itsukis-chat-hub-obfuscated\/(refs\/heads\/)?main\/launch\.html/.test(u))return mode.raw?serve(mode.page||LAUNCH):r.fulfill({status:429,body:'rate limited'});
    if(/raw\.githubusercontent\.com\/jace01b-web\/itsukis-chat-hub-obfuscated\/(refs\/heads\/)?main\/version\.json/.test(u))return serve(JSON.stringify(mode.ver||VER));
    if(/api\.github\.com/.test(u))return mode.api?serve(SHA):r.fulfill({status:403,body:'{"message":"API rate limit exceeded"}'});
    if(/data\.jsdelivr\.com.*resolved/.test(u))return mode.jsdr?serve(JSON.stringify({type:'gh',version:SHA}),'application/json'):r.fulfill({status:500,body:''});
    if(u.includes('cdn.jsdelivr.net/gh/jace01b-web/itsukis-chat-hub-obfuscated@'+SHA+'/launch.html'))return mode.pinned?serve(LAUNCH):r.fulfill({status:404,body:''});
    return r.abort()});
  const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(e.message));
  await pg.goto('file://'+LAUNCHER);await pg.waitForTimeout(2500);
  return {ctx,pg,hits,errs}}
const frameReady=async pg=>{for(let i=0;i<60;i++){const r=await pg.evaluate(()=>{const f=document.getElementById('appFrame');try{const w=f&&f.contentWindow;return !!(w&&w.ICH&&w.ICH.VERSION&&(w.document.querySelector('#rail')||w.document.querySelector('#authForm')))}catch(_){return false}});if(r)return true;await pg.waitForTimeout(250)}return false};
const signIn=async pg=>{await pg.evaluate(()=>{const w=document.getElementById('appFrame').contentWindow,d=w.document;if(d.querySelector('#rail'))return;d.querySelector('#auUser').value='aniitsuki';d.querySelector('#auPass').value='demo1234';d.querySelector('#authForm button[type=submit]').click()});
  for(let i=0;i<40;i++){if(await pg.evaluate(()=>{try{return !!document.getElementById('appFrame').contentWindow.document.querySelector('#rail')}catch(_){return false}}))return true;await pg.waitForTimeout(250)}return false};
const inFrame=(pg,fn)=>pg.evaluate(`(()=>{const w=document.getElementById('appFrame').contentWindow;return (${fn})(w)})()`);

console.log('# normal launch: raw GitHub');
let L=await launcher({raw:true});await L.pg.evaluate(()=>document.querySelector('#mainGo').click());
ok(await frameReady(L.pg),'the launcher loads launch.html and the site starts inside its frame');
ok(await inFrame(L.pg,w=>w.ICH.BUILD_ID)===VER.build,'it is the build from version.json ('+VER.build+')');
ok(await signIn(L.pg),'signing in works inside the frame');
ok(await inFrame(L.pg,w=>getComputedStyle(w.document.querySelector('#rail')).display!=='inline'&&w.document.querySelectorAll('style[data-src]').length>10),'styles are applied (inlined css)');
await inFrame(L.pg,w=>{w.ICH.go('settings/account');return 1});await L.pg.waitForTimeout(400);
ok(await inFrame(L.pg,w=>w.location.hash)==='#/settings/account','page addresses (#/…) work inside the frame');
await L.pg.screenshot({path:path.join(__dirname,'screenshots-launcher-1.png')});
ok(!L.hits.some(h=>/api\.github\.com/.test(h)),'the GitHub API is not used when raw works (saves the 60/hour limit)');
ok(L.errs.length===0,'no page errors ('+L.errs.slice(0,2).join(' | ')+')');
await L.ctx.close();

console.log('# raw GitHub down + API rate-limited: jsDelivr resolver + pinned jsDelivr');
L=await launcher({raw:false,api:false,jsdr:true,pinned:true});await L.pg.evaluate(()=>document.querySelector('#mainGo').click());
ok(await frameReady(L.pg),'still loads (commit id from jsDelivr, file from jsDelivr pinned to that commit)');
ok(L.hits.some(h=>/api\.github\.com/.test(h))&&L.hits.some(h=>/data\.jsdelivr\.com/.test(h))&&L.hits.some(h=>h.includes('@'+SHA+'/launch.html')),'tried raw, then the API, then the jsDelivr resolver');
console.log('# everything down: the saved copy');
await L.pg.evaluate(()=>{document.getElementById('appFrame').remove();document.getElementById('appBar').remove();document.documentElement.classList.remove('app-open')});
await L.ctx.route('**/*',r=>{const u=r.request().url();if(u.startsWith('file:')||u.startsWith('data:')||u.startsWith('blob:'))return r.continue();return r.abort()});
await L.pg.reload();await L.pg.waitForTimeout(2500);await L.pg.evaluate(()=>document.querySelector('#mainGo').click());
ok(await frameReady(L.pg),'offline: opens the last copy that loaded (saved in the browser)');
await L.ctx.close();

console.log('# a new release while the site is open');
const NEW_N=VER.n+1,NEW_B=VER.version+'+next';
const NEW_PAGE=LAUNCH.replace(/<meta name="ich-build" content="[^"]+">/,'<meta name="ich-build" content="'+NEW_B+'">').replace(/window\.ICH\.BUILD_ID='[^']+';/,"window.ICH.BUILD_ID='"+NEW_B+"';").replace(/window\.ICH\.BUILD_N=\d+;/,'window.ICH.BUILD_N='+NEW_N+';');
const mode={raw:true};L=await launcher(mode);await L.pg.evaluate(()=>document.querySelector('#mainGo').click());await frameReady(L.pg);
mode.page=NEW_PAGE;mode.ver=Object.assign({},VER,{n:NEW_N,build:NEW_B});
/* the frame runs in local (demo) mode in this test; the updater skips local mode, so switch it on for the check */
await inFrame(L.pg,w=>{w.ICH.MODE='online';w.ICH.Updater.check();return 1});await L.pg.waitForTimeout(1500);
ok(await inFrame(L.pg,w=>!!w.document.querySelector('.upd-bar.in')),'the site notices the new build and shows the update bar');
await L.pg.screenshot({path:path.join(__dirname,'screenshots-launcher-2.png')});
await inFrame(L.pg,w=>{w.document.querySelector('.upd-go').click();return 1});
let nb=null;for(let i=0;i<40&&nb!==NEW_B;i++){await L.pg.waitForTimeout(250);nb=await L.pg.evaluate(()=>{try{const w=document.getElementById('appFrame').contentWindow;return w.ICH&&w.ICH.BUILD_ID}catch(_){return null}})}
ok(nb===NEW_B,'Restart: the launcher loads the new build into the same frame');
ok(await frameReady(L.pg),'and it starts');
await L.ctx.close();

console.log('# an OLD launcher (doesn’t answer): the site updates itself');
const ctx=await b.newContext();await ctx.addInitScript(()=>{window.ICH_FORCE_LOCAL=true});
await ctx.route('**/*',r=>{const u=r.request().url();if(u.startsWith('file:')||u.startsWith('data:')||u.startsWith('blob:')||u.startsWith('about:'))return r.continue();
  if(/raw\.githubusercontent.*launch\.html/.test(u))return r.fulfill({status:200,contentType:'text/plain',body:NEW_PAGE});
  if(/raw\.githubusercontent.*version\.json/.test(u))return r.fulfill({status:200,contentType:'text/plain',body:JSON.stringify(mode.ver)});return r.abort()});
const pg=await ctx.newPage();await pg.goto('file://'+path.join(ROOT,'index.html'));await pg.waitForTimeout(300);
await pg.evaluate(t=>{document.open();document.write('<iframe id="appFrame" style="width:1200px;height:800px"></iframe>');document.close();document.getElementById('appFrame').srcdoc=t},LAUNCH);
for(let i=0;i<40;i++){if(await pg.evaluate(()=>{try{return !!document.getElementById('appFrame').contentWindow.ICH.ready}catch(_){return false}}))break;await pg.waitForTimeout(250)}
await pg.evaluate(()=>{const w=document.getElementById('appFrame').contentWindow;w.ICH.MODE='online';w.ICH.Updater.restart()});
let b2=null;for(let i=0;i<40&&b2!==NEW_B;i++){await pg.waitForTimeout(250);b2=await pg.evaluate(()=>{try{return document.getElementById('appFrame').contentWindow.ICH.BUILD_ID}catch(_){return null}})}
ok(b2===NEW_B,'no answer from the launcher: the page fetches the new launch.html and swaps to it');
await ctx.close();
await b.close();console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0)})();

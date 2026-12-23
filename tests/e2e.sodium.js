/* tests/e2e.sodium.js - v1.22 Chat Hub inside Sodium, end to end, with NO backend: the real Sodium page opens its Chat Hub
 * app, which loads THIS index.html (GitHub / jsDelivr requests are answered from this folder). Every database read and
 * write goes through firebase/rules.json (tests/rulesim.js).
 *   NODE_PATH=$(npm root -g) SODIUM_HTML=/path/to/sodium/index.html node tests/e2e.sodium.js
 * Checks: Sodium-only sign-up (name, DOB, profile), auto sign-in, Add Password, regular login with it, relink after the
 * password changed elsewhere, linking an existing account from another Sodium account, switching Sodium accounts, the badge
 * rule (new accounts only). */
'use strict';
const {chromium}=require('playwright');
const path=require('path'),fs=require('fs'),http=require('http');
const {makeSim}=require('./rulesim');
const ROOT=path.join(__dirname,'..');
const RULES=JSON.parse(fs.readFileSync(path.join(ROOT,'firebase','rules.json'),'utf8'));
const SODIUM=process.env.SODIUM_HTML;if(!SODIUM){console.log('set SODIUM_HTML');process.exit(2)}
const SODIUM_DIR=path.dirname(SODIUM),SODIUM_FILE=path.basename(SODIUM);
const OUT=path.join(__dirname,'screenshots');try{fs.mkdirSync(OUT,{recursive:true})}catch(_){}
let pass=0,fail=0;const fails=[];const ok=(c,n)=>{if(c){pass++;console.log('  ✓ '+n)}else{fail++;fails.push(n);console.log('  ✗ '+n)}};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const T0=Date.now(),DAY=864e5;
function seed(){const s={users:{},idToUid:{},uidToId:{},usernames:{},usernameLogin:{},owners:{},ich2:{private:{}},messages:{global:{}},sec:{cfg:{}},counters:{userId:200}};
  for(const [id,n] of Object.entries({3000:'suki',101:'alice'})){s.users[id]={username:n,createdAt:T0-90*DAY};s.idToUid[id]='u'+id;s.uidToId['u'+id]=Number(id);s.usernames[n]=Number(id);s.usernameLogin[n]={alias:n};s.ich2.private[id]={dob:'2008-05-05'}}
  return s}
const sim=makeSim(RULES,seed());const denials=[];
const CLOUD=new Map();   /* stands in for Sodium's backend: username -> locked link blob */
function query(v,cons){if(!v||typeof v!=='object'||!cons||!cons.length)return v;let ord=null,st=null,en=null,eq,first=null,last=null;
  for(const c of cons){if(c.t==='key')ord={k:'key'};else if(c.t==='child')ord={k:'child',c:c.k};else if(c.t==='value')ord={k:'value'};else if(c.t==='start')st=c.v;else if(c.t==='end')en=c.v;else if(c.t==='eq')eq=c.v;else if(c.t==='first')first=c.n;else if(c.t==='last')last=c.n}
  const kv=k=>!ord||ord.k==='key'?k:ord.k==='value'?v[k]:(v[k]&&v[k][ord.c]);
  let keys=Object.keys(v).sort((a,b)=>{const x=kv(a),y=kv(b);if(x===y)return a<b?-1:1;if(x==null)return -1;if(y==null)return 1;return x<y?-1:1});
  if(eq!==undefined)keys=keys.filter(k=>kv(k)===eq);if(st!=null)keys=keys.filter(k=>kv(k)!=null&&kv(k)>=st);if(en!=null)keys=keys.filter(k=>kv(k)!=null&&kv(k)<=en);
  if(first!=null)keys=keys.slice(0,first);if(last!=null)keys=keys.slice(-last);const o={};keys.forEach(k=>o[k]=v[k]);return Object.keys(o).length?o:null}
const get=p=>p.split('/').reduce((o,k)=>o&&o[k],sim.tree);
const pages=new Set();let pending=new Set(),nT=0;
function changed(paths){paths.forEach(p=>pending.add(p));if(!nT)nT=setTimeout(async()=>{nT=0;const ps=[...pending];pending.clear();
  for(const pg of pages)for(const fr of pg.frames())await fr.evaluate(x=>window.__fbNotify&&window.__fbNotify(x),ps).catch(()=>{})},25)}
/* one shared fake Auth user table per browser page: frames (Chat Hub runs in Sodium's frame) use the top page's */
const AUTH_SHARE='window.__FAKE_USERS=(function(){try{if(window.top!==window&&window.top.__FAKE_USERS)return window.top.__FAKE_USERS}catch(_){}return window.__SEED_USERS||{}})();';
const AUTH_PATCH='(function(){const F=window.__ICH_FAKE_FB;if(!F)return;const U=window.__FAKE_USERS;const bad=()=>{const e=new Error("auth/invalid-credential");e.code="auth/invalid-credential";return e};'+
  'F.EmailAuthProvider={credential:(e,pw)=>({e:String(e).toLowerCase(),pw})};F.reauthenticateWithCredential=async(u,c)=>{const r=U[String(u.email).toLowerCase()];if(!r||r.pw!==c.pw)throw bad()};'+
  'F.updatePassword=async(u,n)=>{U[String(u.email).toLowerCase()].pw=n}})();';
const VER=fs.readFileSync(path.join(ROOT,'version.json'),'utf8'),LAUNCH=fs.readFileSync(path.join(ROOT,'index.html'),'utf8');
async function newPage(b,seedUsers){const ctx=await b.newContext({viewport:{width:1400,height:950}});const p=await ctx.newPage();
  const errs=[];p.on('pageerror',e=>errs.push(e.message));p.__errs=errs;
  await p.exposeFunction('__fbGet',async(pth,cons,uid)=>{if(pth==='.info/serverTimeOffset')return 0;if(pth==='.info/connected')return true;
    if(!sim.read(uid,pth,Date.now()))return {__denied:true};return query(sim.get(pth),cons)});
  await p.exposeFunction('__fbWrite',async(up,uid)=>{const r=sim.update(uid,up,Date.now());if(!r.ok){denials.push(r.why+' :: '+Object.keys(up).join(','));return {denied:true,why:r.why}}changed(Object.keys(up));return true});
  await p.addInitScript({content:'window.__SEED_USERS='+JSON.stringify(seedUsers||{})+';'+AUTH_SHARE});
  await p.addInitScript({path:path.join(__dirname,'fakefb.browser.js')});
  await p.addInitScript({content:AUTH_PATCH});
  await p.exposeFunction('__cloudSave',async(u,s)=>{CLOUD.set(u,s);return true});
  await p.exposeFunction('__cloudLoad',async u=>CLOUD.get(u)||null);
  await p.addInitScript({content:'if(window.top===window)window.SodiumCloud={saveChatHubLink:(u,b)=>window.__cloudSave(u,JSON.stringify(b)),loadChatHubLink:async u=>{const s=await window.__cloudLoad(u);return s?JSON.parse(s):null}};'});
  await ctx.route('**/*',r=>{const u=r.request().url();
    if(/^http:\/\/127\.0\.0\.1/.test(u))return r.continue();
    const cors={'access-control-allow-origin':'*','access-control-expose-headers':'*'};
    if(/api\.github\.com\/repos\/[^/]+\/[^/]+\/commits\//.test(u))return r.fulfill({status:200,headers:Object.assign({'content-type':'text/plain','x-ratelimit-remaining':'50'},cors),body:'a'.repeat(40)});
    if(/\/version\.json/.test(u))return r.fulfill({status:200,headers:Object.assign({'content-type':'application/json'},cors),body:VER});
    if(/\/index\.html/.test(u))return r.fulfill({status:200,headers:Object.assign({'content-type':'text/html'},cors),body:LAUNCH});
    /* v1.24.0: index.html downloads the site's files itself */{const m=/itsukis-chat-hub-obfuscated(?:@[^\/]+|\/main)\/((?:js|css|holiday)\/[^?]+)/.exec(u);if(m&&fs.existsSync(path.join(ROOT,m[1])))return r.fulfill({status:200,headers:cors,body:fs.readFileSync(path.join(ROOT,m[1]))})}
    return r.abort()});
  pages.add(p);return p}
const ichFrame=p=>p.frames().find(f=>f!==p.mainFrame()&&/ICH|Itsuki/.test(f.name()+'')||false)||p.frames().find(f=>f.url()==='about:srcdoc');
async function frameReady(p,sel,ms){const t0=Date.now();while(Date.now()-t0<(ms||30000)){for(const f of p.frames().filter(f=>f.parentFrame()===p.mainFrame()&&f.url().startsWith('about:srcdoc'))){
  try{if(await f.evaluate(s=>!!window.ICH&&(s==='READY'?!!(ICH.ready&&ICH.Store.meId()):!!document.querySelector(s)),sel))return f}catch(_){}}await sleep(200)}return null}
async function openSodium(p,port,user){await p.goto('http://127.0.0.1:'+port+'/'+SODIUM_FILE);await p.waitForFunction(()=>window.WavedAccount&&window.WavedWM&&window.WavedICHLink,null,{timeout:30000});
  if(user)await p.evaluate(async u=>{const r=await WavedAccount.createAccount({username:u,password:'sodiumpw',displayName:u[0].toUpperCase()+u.slice(1)});if(!r.ok)await WavedAccount.signInWithToken({username:u,password:'sodiumpw'})},user);
  await p.evaluate(()=>{const b=document.getElementById('btn-unlock-guest');b&&b.click()});await sleep(800)}
const closeIch=p=>p.evaluate(()=>WavedWM.getWindows().filter(w=>w.app.id==='ich').forEach(w=>WavedWM.close(w.id)));
const openIch=async p=>{await closeIch(p);await sleep(300);await p.evaluate(()=>WavedWM.open('ich'))};
const fill=async(f,sel,v)=>{await f.fill(sel,v)};

(async()=>{
  const srv=http.createServer((q,s)=>{const u=decodeURIComponent(q.url.split('?')[0]);const f=/^\/__ich\//.test(u)?path.join(ROOT,u.slice(7)):path.join(SODIUM_DIR,u.replace(/^\/+/,''));
    fs.readFile(f,(e,d)=>{if(e){s.statusCode=404;return s.end()}s.setHeader('content-type',/\.html$/.test(f)?'text/html':/\.css$/.test(f)?'text/css':/\.js$/.test(f)?'text/javascript':'application/octet-stream');s.end(d)})});
  await new Promise(r=>srv.listen(0,'127.0.0.1',r));const port=srv.address().port;
  const b=await chromium.launch();console.log('Chat Hub in Sodium e2e (every database read/write checked by firebase/rules.json)');
  const p=await newPage(b,{'alice@itsuki.local':{uid:'u101',pw:'pw123456'}});await openSodium(p,port,'nova');
  ok(await p.evaluate(()=>WavedAccount.getInfo().username)==='nova','Sodium account nova signed in');

  /* A. Sodium-only sign-up */
  await openIch(p);let f=await frameReady(p,'.sd-welcome [data-sd=create]',40000);
  ok(!!f,'first launch shows the Sodium welcome screen');await p.screenshot({path:path.join(OUT,'sodium-1-welcome.png')});
  ok(await f.evaluate(()=>document.body.innerText.includes('@nova')),'welcome says which Sodium account is using it');
  await f.click('[data-sd=create]');await f.waitForSelector('#auUser');
  ok(await f.inputValue('#auUser')==='nova','username is suggested from the Sodium account');
  ok(await f.inputValue('#auDisp')==='Nova','display name comes from Sodium');
  await fill(f,'#auUser','alice');await f.selectOption('#auDobM','5');await f.selectOption('#auDobD','12');await f.selectOption('#auDobY','2007');
  await f.click('button[type=submit]');await sleep(1200);
  ok(/unavailable/i.test(await f.evaluate(()=>(document.querySelector('#l_auUser')||{}).dataset?.err||'')),'a taken username is refused before going on');
  await fill(f,'#auUser','novachat');await fill(f,'#auDisp','Nova ✨');await f.click('button[type=submit]');
  await f.waitForSelector('#sdBio',{timeout:15000});ok(true,'step 2 (profile) opens');
  await fill(f,'#sdPro','she/her');await fill(f,'#sdBio','hi from sodium');await f.click('.sd-swb[data-col="#eb459e"]');
  await f.setInputFiles('#sdFile',{name:'a.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFklEQVR42mP8z8DwnwEJMDIwMDAwAABAzgQBk6kG+AAAAABJRU5ErkJggg==','base64')});
  await f.waitForSelector('#sdAv img',{timeout:5000}).catch(()=>{});ok(await f.evaluate(()=>!!document.querySelector('#sdAv img')),'picture shows in the preview');
  await p.screenshot({path:path.join(OUT,'sodium-2-profile.png')});
  const st0=await p.evaluate(()=>WavedICHLink.status());ok(!st0.linked,'nothing is linked before Create');
  await f.click('button[type=submit]');const fprev=f;f=await frameReady(p,'READY',40000);ok(!!f,'account created and Chat Hub opened');
  if(!f){await p.screenshot({path:path.join(OUT,'sodium-dbg.png')});console.log(await fprev.evaluate(()=>document.body.innerText.slice(0,800)).catch(e=>e.message));console.log('DENIED',denials.slice(0,10));console.log('ERRS',p.__errs.slice(0,10));process.exit(1)}
  await sleep(3500);await p.screenshot({path:path.join(OUT,'sodium-3-welcome-modal.png')});
  ok(get('users/'+(await f.evaluate(()=>String(ICH.Store.meId())))+'/style/displayName')==='Nova ✨','display name saved to the database');
  const me=await f.evaluate(()=>{const m=ICH.Store.me();return {id:String(m.id),u:m.username,d:m.display,badges:m.badges}});
  ok(me.u==='novachat'&&me.d==='Nova ✨','username and display name are right');
  ok(await f.evaluate(()=>!!document.querySelector('.sd-hello')),'welcome window shows');
  const id=me.id;
  ok(typeof get('ich2/users/'+id+'/sodium')==='number','Sodium badge marker written (rules allowed it)');
  ok(get('ich2/private/'+id+'/sodium/pw')===false,'"no password yet" saved');
  ok(get('users/'+id+'/style/pronouns')==='she/her'&&get('users/'+id+'/style/description')==='hi from sodium','pronouns and about me saved');
  ok(get('ich2/users/'+id+'/bannerColor')==='#eb459e','banner colour saved');
  ok(/^data:image\/jpeg/.test(get('avatars/'+id+'/a')||''),'profile picture saved');
  ok(get('ich2/private/'+id+'/dob')==='2007-05-12','date of birth saved');
  ok((await f.evaluate(()=>ICH.Store.me().badges)).includes('sodium'),'"Joined via Sodium" badge shows on the profile');
  let st=await p.evaluate(()=>WavedICHLink.status());ok(st.linked&&st.username==='novachat'&&st.pwSet===false&&!st.pending,'Sodium saved the link (no password yet)');
  const raw=await p.evaluate(()=>localStorage.getItem('wavedos.ichlink.v1'));const sec0=(await p.evaluate(()=>WavedICHLink.get())).secret;
  ok(raw&&!raw.includes(sec0)&&/"ct"/.test(raw),'the saved password is encrypted in storage');

  /* B. auto sign-in */
  await openIch(p);f=await frameReady(p,'READY',30000);ok(!!f,'reopening Chat Hub signs in by itself');
  ok(f&&await f.evaluate(()=>String(ICH.Store.meId()))===id,'…as the same account');

  /* C. Add Password */
  await f.evaluate(()=>ICH.go('settings/account'));await sleep(1500);
  ok(await f.evaluate(()=>!!document.querySelector('[data-act=sodiumAddPw]')),'Settings: Password "Not set" with Add Password');
  ok(await f.evaluate(()=>document.body.innerText.includes('Sodium Badge')),'Settings: Sodium section with the badge');
  await p.screenshot({path:path.join(OUT,'sodium-4-settings.png')});
  await f.click('[data-act=sodiumAddPw]');await f.waitForSelector('#sdPw1');await fill(f,'#sdPw1','mypass123');await fill(f,'#sdPw2','mypass12');await f.click('[data-sdok]');await sleep(400);
  ok(/match/.test(await f.textContent('#sdPwErr')),'mismatched passwords refused');
  await fill(f,'#sdPw2','mypass123');await f.click('[data-sdok]');await sleep(1500);
  ok(get('ich2/private/'+id+'/sodium/pw')===true,'password marked as set');
  const lk=await p.evaluate(()=>WavedICHLink.get());ok(lk.secret==='mypass123'&&lk.pwSet===true,'Sodium now signs in with the new password');
  ok(await p.evaluate(()=>window.__FAKE_USERS['novachat@itsuki.local'].pw)==='mypass123','the account password changed');
  ok(await f.evaluate(()=>!document.querySelector('[data-act=sodiumAddPw]')&&!!document.querySelector('[data-act=changePw]')),'Settings shows the normal password row now');

  /* D. still auto */
  await openIch(p);f=await frameReady(p,'READY',30000);ok(!!f&&await f.evaluate(()=>String(ICH.Store.meId()))===id,'auto sign-in still works after adding a password');

  /* E. regular Chat Hub login with the password */
  const users=await p.evaluate(()=>JSON.parse(JSON.stringify(window.__FAKE_USERS)));
  {const q=await newPage(b,users);await q.goto('http://127.0.0.1:'+port+'/__ich/index.html');await q.waitForSelector('#auUser',{timeout:20000});
    ok(await q.evaluate(()=>!document.querySelector('.sd-auth')),'regular Chat Hub shows its normal login (no Sodium screens)');
    await q.fill('#auUser','novachat');await q.fill('#auPass','mypass123');await q.click('button[type=submit]');
    let me2=null;try{await q.waitForFunction(()=>window.ICH&&ICH.ready&&ICH.Store.meId(),null,{timeout:20000});me2=await q.evaluate(()=>String(ICH.Store.meId()))}catch(_){}
    ok(me2===id,'regular Chat Hub: log in as novachat with the added password');pages.delete(q);await q.context().close()}

  /* F. password changed elsewhere -> relink */
  await p.evaluate(()=>{window.__FAKE_USERS['novachat@itsuki.local'].pw='changed999'});
  await openIch(p);f=await frameReady(p,'.sd-relink #auPass',30000);ok(!!f,'password changed elsewhere: asks for it once');
  await fill(f,'#auPass','wrong');await f.click('button[type=submit]');await sleep(800);
  ok(/wrong/i.test(await f.evaluate(()=>(document.querySelector('#l_auPass')||{}).dataset?.err||'')),'wrong password refused');
  await fill(f,'#auPass','changed999');await f.click('button[type=submit]');f=await frameReady(p,'READY',30000);
  ok(!!f&&await f.evaluate(()=>String(ICH.Store.meId()))===id,'relinked and signed in');await sleep(800);
  ok((await p.evaluate(()=>WavedICHLink.get())).secret==='changed999','Sodium saved the new password');

  /* G. another Sodium account: link the existing Chat Hub account, then switch back */
  await p.evaluate(async()=>{WavedAccount.signOut();const r=await WavedAccount.createAccount({username:'orbit',password:'sodiumpw',displayName:'Orbit'})});await sleep(500);
  f=await frameReady(p,'.sd-welcome [data-sd=link]',30000);ok(!!f,'switching Sodium accounts reopens Chat Hub on the welcome screen');
  await f.click('[data-sd=link]');await f.waitForSelector('#auPass');await fill(f,'#auUser','novachat');await fill(f,'#auPass','changed999');await f.click('button[type=submit]');
  f=await frameReady(p,'READY',30000);ok(!!f&&await f.evaluate(()=>String(ICH.Store.meId()))===id,'linked the existing account from Sodium account orbit');await sleep(1200);
  st=await p.evaluate(()=>WavedICHLink.status());ok(st.linked&&st.username==='novachat'&&st.pwSet,'orbit has its own link');
  ok(!(await f.evaluate(()=>ICH.Store.me().badges)).includes('nothing'),'(sanity)');
  await p.evaluate(async()=>{WavedAccount.signOut();await WavedAccount.signInWithToken({username:'nova',password:'sodiumpw'})});await sleep(500);
  f=await frameReady(p,'READY',30000);ok(!!f&&await f.evaluate(()=>String(ICH.Store.meId()))===id,'switching back to nova signs in by itself');

  /* H. log out inside Sodium -> "Continue as" */
  await f.evaluate(()=>ICH.Auth.logout());f=await frameReady(p,'.sd-resume button[type=submit]',20000);ok(!!f,'Log Out in Sodium shows "Continue as @novachat"');
  await f.click('button[type=submit]');f=await frameReady(p,'READY',30000);ok(!!f,'Continue signs back in');

  /* J. another device: same Sodium account -> Chat Hub signs in by itself there too */
  ok(CLOUD.has('nova'),'the link was saved to Sodium’s backend');
  const blob=CLOUD.get('nova')||'';const curPw=(await p.evaluate(()=>WavedICHLink.get())).secret;
  ok(!blob.includes(curPw)&&!blob.includes('novachat@')&&/"ct"/.test(blob),'Sodium’s backend only gets a locked copy (no password, no email readable)');
  const dev2=await newPage(b,await p.evaluate(()=>JSON.parse(JSON.stringify(window.__FAKE_USERS))));
  await openSodium(dev2,port,'nova');
  await openIch(dev2);let f2=await frameReady(dev2,'READY',40000);
  ok(!!f2&&await f2.evaluate(()=>String(ICH.Store.meId()))===id,'new device: signing in to Sodium signs in to Chat Hub with no screens');
  ok(await dev2.evaluate(()=>WavedICHLink.status().syncs===true),'Sodium settings say it works on every device');
  /* a wrong Sodium password can't unlock it */
  const dev3=await newPage(b,{});await openSodium(dev3,port,null);
  await dev3.evaluate(async()=>{await WavedAccount.createAccount({username:'nova',password:'WRONGpw',displayName:'x'})});await sleep(1500);
  ok(!(await dev3.evaluate(()=>WavedICHLink.status().linked)),'the wrong Sodium password can’t unlock the link');
  pages.delete(dev3);await dev3.context().close();

  /* K. an existing Chat Hub account linked in Sodium gets the badge too */
  await p.evaluate(async()=>{WavedAccount.signOut();await WavedAccount.createAccount({username:'zed',password:'sodiumpw',displayName:'Zed'})});await sleep(500);
  f=await frameReady(p,'.sd-welcome [data-sd=link]',30000);await f.click('[data-sd=link]');await f.waitForSelector('#auPass');
  await fill(f,'#auUser','alice');await fill(f,'#auPass','pw123456');await f.click('button[type=submit]');
  f=await frameReady(p,'READY',30000);ok(!!f&&await f.evaluate(()=>String(ICH.Store.meId()))==='101','old account alice linked from Sodium');
  await sleep(3500);ok(typeof get('ich2/users/101/sodium')==='number','…and got the Sodium badge');
  ok((await f.evaluate(()=>ICH.Store.user('101').badges)).includes('sodium'),'badge shows on alice’s profile');

  /* L. unlinking on one device carries to the others */
  await dev2.evaluate(()=>WavedICHLink.forget());await sleep(800);
  ok(/"deleted":true/.test(CLOUD.get('nova')||''),'unlink saved to Sodium’s backend');
  await p.evaluate(async()=>{WavedAccount.signOut();await WavedAccount.signInWithToken({username:'nova',password:'sodiumpw'})});await sleep(2500);
  ok(!(await p.evaluate(()=>WavedICHLink.status().linked)),'the first device forgets the link too');
  pages.delete(dev2);await dev2.context().close();

  /* I. badge rules: only your own, only once */
  let r=sim.update('u101',{['ich2/users/'+id+'/sodium']:Date.now()},Date.now());ok(!r.ok,'rules: nobody can set someone else’s badge');
  r=sim.update('u'+get('idToUid/'+id).slice(1),{['ich2/users/'+id+'/sodium']:Date.now()},Date.now());ok(!r.ok,'rules: the badge time can’t be changed once set');
  r=sim.update('u3000',{['ich2/users/'+id+'/sodium']:Date.now()},Date.now());ok(r.ok,'rules: 3000 can change it');

  const errs=p.__errs.filter(e=>!/ResizeObserver|Failed to fetch|NetworkError|net::/.test(e));
  ok(errs.length===0,'no page errors'+(errs.length?': '+errs.slice(0,3).join(' | '):''));
  if(denials.length)console.log('  denied writes:\n    '+denials.slice(0,12).join('\n    '));
  await b.close();srv.close();
  console.log('\n'+pass+' passed, '+fail+' failed'+(fails.length?'\n  '+fails.join('\n  '):''));process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});

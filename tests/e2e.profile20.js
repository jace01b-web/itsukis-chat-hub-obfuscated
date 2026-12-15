/* tests/e2e.profile20.js - v1.20 profile: recent avatars, Select an Image, time zone, Contributor badge, notification toggles (harness from e2e.buylevel.js)
 * tests/e2e.buylevel.js - v1.19 Pass tab: buy a level for 350 Orbs; it counts on the leaderboard. (Harness copied from e2e.wheel.js:: the Christmas Wheel, winter roles, limited-time badges and DM pings, with NO
 * backend. The page talks to a fake Firebase whose every read and write goes through the real firebase/rules.json
 * (tests/rulesim.js), so anything the rules would refuse fails here too.
 *   NODE_PATH=$(npm root -g) ICH_URL=file:///path/to/site/ node tests/e2e.wheel.js     (or an http server, like e2e.fbonly.js)
 * Takes about two minutes: the 15 messages for the wheel are sent ~3.4 s apart, as a person would. */
'use strict';
const {chromium}=require('playwright');
const path=require('path'),fs=require('fs');
const {makeSim}=require('./rulesim');
const X=require('../api/_xmas_config.js'),E=X.EVENT,W=E.wheel;
const RULES=JSON.parse(fs.readFileSync(process.env.ICH_RULES||path.join(__dirname,'..','firebase','rules.json'),'utf8'));
const URL0=(process.env.ICH_URL||'http://127.0.0.1:8123/')+'index.html';
const OUT=path.join(__dirname,'screenshots');
let pass=0,fail=0;const fails=[];const ok=(c,n)=>{if(c)pass++;else{fail++;fails.push(n);console.log('  ✗ '+n)}};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const T0=Date.now(),DAY=864e5;
function seed(){const users={3000:'suki',101:'alice',102:'bob',103:'carol',104:'dan',105:'erin',106:'finn',107:'gus',67:'outsider'};
  const s={users:{},idToUid:{},uidToId:{},usernames:{},usernameLogin:{},owners:{103:1},customroles:{'Elite':{name:'Elite',color:'#ff0000',rank:5,members:{101:1}},'Old Timer':{name:'Old Timer',color:'#00ff00',rank:2,members:{},expires:{3000:1}}},roles:{3000:{gold:true}},ich2:{orbs:{101:{n:100},102:{n:100}},private:{}},messages:{global:{}},sec:{cfg:{}},counters:{userId:200}};
  for(const [id,n] of Object.entries(users)){s.users[id]={username:n,createdAt:T0-90*DAY};s.idToUid[id]='u'+id;s.uidToId['u'+id]=Number(id);s.usernames[n]=Number(id);s.usernameLogin[n]=n==='bob'?{email:'bob@itsuki.local'}:n==='carol'?{email:'carol@gmail.com'}:{alias:n};s.ich2.private[id]={dob:'2008-05-05'}}
  s.vip={102:{perm:true}};s.mvp={105:true};s.mods={106:1};s.ich2.nitroTrial={107:T0+DAY};
  const M=(k,id,t,txt)=>s.messages.global[k]={senderId:id,at:T0+t,text:txt};
  M('-E1',104,1e3,'@everyone plain member');M('-E2',102,2e3,'@everyone nitro basic');M('-E3',105,3e3,'@here nitro');
  M('-E4',103,4e3,'@everyone owner');M('-E5',106,5e3,'@everyone mod');M('-E6',107,6e3,'@everyone nitro trial');M('-E7',104,7e3,'@here plain again');
  s.friends={101:{102:true,103:true,104:true},102:{101:true},103:{101:true},104:{101:true}};
  s.messages.global={'-Sa1':{senderId:101,at:T0-60e3,text:'hi from alice'}};
  s.ich2.orbs=Object.assign(s.ich2.orbs||{},{101:{n:1000}});
  return s}
const sim=makeSim(RULES,seed());const denials=[];
function query(v,cons){if(!v||typeof v!=='object'||!cons||!cons.length)return v;let ord=null,st=null,en=null,eq,first=null,last=null;
  for(const c of cons){if(c.t==='key')ord={k:'key'};else if(c.t==='child')ord={k:'child',c:c.k};else if(c.t==='value')ord={k:'value'};else if(c.t==='start')st=c.v;else if(c.t==='end')en=c.v;else if(c.t==='eq')eq=c.v;else if(c.t==='first')first=c.n;else if(c.t==='last')last=c.n}
  const kv=k=>!ord||ord.k==='key'?k:ord.k==='value'?v[k]:(v[k]&&v[k][ord.c]);
  let keys=Object.keys(v).sort((a,b)=>{const x=kv(a),y=kv(b);if(x===y)return a<b?-1:1;if(x==null)return -1;if(y==null)return 1;return x<y?-1:1});
  if(eq!==undefined)keys=keys.filter(k=>kv(k)===eq);if(st!=null)keys=keys.filter(k=>kv(k)!=null&&kv(k)>=st);if(en!=null)keys=keys.filter(k=>kv(k)!=null&&kv(k)<=en);
  if(first!=null)keys=keys.slice(0,first);if(last!=null)keys=keys.slice(-last);const o={};keys.forEach(k=>o[k]=v[k]);return Object.keys(o).length?o:null}
const pages=new Set();let pending=new Set(),nT=0;
function changed(paths){paths.forEach(p=>pending.add(p));if(!nT)nT=setTimeout(async()=>{nT=0;const ps=[...pending];pending.clear();for(const pg of pages)await pg.evaluate(x=>window.__fbNotify&&window.__fbNotify(x),ps).catch(()=>{})},25)}
async function openPage(b,user){const ctx=await b.newContext({viewport:{width:1280,height:900}});const p=await ctx.newPage();
  const errs=[];p.on('pageerror',e=>errs.push(e.message));p.__errs=errs;
  await p.exposeFunction('__fbGet',async(pth,cons,uid)=>{if(pth==='.info/serverTimeOffset')return 0;if(pth==='.info/connected')return true;
    if(!sim.read(uid,pth,Date.now()))return {__denied:true};return query(sim.get(pth),cons)});
  await p.exposeFunction('__fbWrite',async(up,uid)=>{const r=sim.update(uid,up,Date.now());if(!r.ok){denials.push(user+': '+r.why+' :: '+Object.keys(up).join(','));return {denied:true,why:r.why}}changed(Object.keys(up));return true});
  await p.addInitScript({content:'window.__FAKE_USERS='+JSON.stringify({'alice@itsuki.local':{uid:'u101',pw:'pw123456'},'bob@itsuki.local':{uid:'u102',pw:'pw123456'},'suki@itsuki.local':{uid:'u3000',pw:'pw123456'}})+';'});
  await p.addInitScript({path:path.join(__dirname,'fakefb.browser.js')});
  await p.route(/\/api\/z/,r=>r.abort());await p.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.abort());
  pages.add(p);await p.goto(URL0);await p.waitForSelector('#auUser',{timeout:20000});
  await p.fill('#auUser',user);await p.fill('#auPass','pw123456');await p.click('button[type=submit]');
  await p.waitForFunction(()=>window.ICH&&ICH.ready&&ICH.Store.meId(),null,{timeout:25000});await sleep(1500);return p}
const go=async(p,h)=>{await p.evaluate(x=>location.hash=x,h);await sleep(900)};
/* every toast the page showed (they fade after a few seconds) */
const watchToasts=p=>p.evaluate(()=>{window.__toasts=[];new MutationObserver(()=>{document.querySelectorAll('.toast').forEach(t=>{const x=t.innerText;if(x&&!window.__toasts.includes(x))window.__toasts.push(x)})}).observe(document.body,{childList:true,subtree:true})});
const toasts=p=>p.evaluate(()=>(window.__toasts||[]).join(' | '));
async function open(b,user,id){const ctx=await b.newContext({viewport:{width:1280,height:900}});const p=await ctx.newPage();
  const errs=[];p.on('pageerror',e=>errs.push(e.message));p.__errs=errs;
  await p.exposeFunction('__fbGet',async(pth,cons,uid)=>{if(pth==='.info/serverTimeOffset')return 0;if(pth==='.info/connected')return true;
    if(!sim.read(uid,pth,Date.now()))return {__denied:true};return query(sim.get(pth),cons)});
  await p.exposeFunction('__fbWrite',async(up,uid)=>{const r=sim.update(uid,up,Date.now());if(!r.ok)return {denied:true,why:r.why};changed(Object.keys(up));return true});
  await p.addInitScript({content:'window.__FAKE_USERS='+JSON.stringify({[user+'@itsuki.local']:{uid:'u'+id,pw:'pw123456'}})+';'});
  await p.addInitScript({path:path.join(__dirname,'fakefb.browser.js')});
  await p.route(/\/api\/z/,r=>r.abort());await p.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.abort());
  pages.add(p);await p.goto(URL0);await p.waitForSelector('#auUser',{timeout:20000});
  await p.fill('#auUser',user);await p.fill('#auPass','pw123456');await p.click('button[type=submit]');
  await p.waitForFunction(()=>window.ICH&&ICH.ready&&ICH.Store.meId(),null,{timeout:25000});await sleep(1500);return p}
const PNG=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAIAAAAlC+aJAAAAP0lEQVR42u3OMQ0AAAgDsM2/aBDBQdIqaNJMR2+vu9fd6+51d7t73b3uXnfvu9fd6+51977rrrvXXXfvu9fd6+51d7t73ZnHHcsBYJp9AAAAAElFTkSuQmCC','base64');
(async()=>{const b=await chromium.launch();console.log('Profile v1.20 e2e');
  const p=await open(b,'alice',101);
  /* 1. upload an avatar through Select an Image, save */
  await p.evaluate(()=>ICH.actions.editProfile());await sleep(1200);
  await p.evaluate(()=>{const av=document.querySelector('.ed3-main .pc-av .av');av.dispatchEvent(new MouseEvent('click',{bubbles:true,clientX:400,clientY:300}))});await sleep(400);
  ok(await p.evaluate(()=>[...document.querySelectorAll('.menu button,.menu [role=menuitem]')].some(b=>/Change Avatar$/.test(b.innerText))),'avatar menu: Change Avatar');
  await p.evaluate(()=>[...document.querySelectorAll('.menu button,.menu [role=menuitem]')].find(b=>/Change Avatar$/.test(b.innerText)).click());await sleep(500);
  ok(await p.evaluate(()=>/Recent Avatars/.test((document.querySelector('.modal.selimg')||{}).innerText||'')),'Select an Image shows Recent Avatars');
  await p.setInputFiles('#siFile',{name:'a.png',mimeType:'image/png',buffer:PNG});await sleep(1500);
  ok(await p.evaluate(()=>!document.querySelector('.modal.selimg')),'picker closes after picking');
  /* time zone */
  await p.evaluate(()=>{const b=document.querySelector('[data-act="eSec"][data-id="about"]');b&&b.click()});await sleep(500);
  await p.selectOption('#eTz','America/Chicago');await sleep(300);
  await p.evaluate(()=>document.querySelector('[data-act="editorSave"]').click());await sleep(5000);
  ok(sim.get('ich2/users/101/tz')==='America/Chicago','time zone saved: '+sim.get('ich2/users/101/tz'));
  const av=sim.get('avatars/101/a');ok(typeof av==='string'&&av.startsWith('data:image/jpeg'),'avatar saved');
  const rec=(sim.get('ich2/prefs/101/recentAv')||{}).value;ok(rec&&Object.values(rec).length===1,'one recent avatar remembered ('+JSON.stringify(rec).slice(0,80)+')');
  const fid=rec&&Object.values(rec)[0].fid;ok(fid&&sim.get('ich2/files/'+fid+'/m'),'its picture is a stored file');
  /* 2. the profile card shows local time */
  await p.evaluate(()=>ICH.Profile&&ICH.Profile.openFull?ICH.Profile.openFull(ICH.Store.me()):0);await sleep(1200);
  ok(await p.evaluate(()=>/Local Time/.test(document.body.innerText)),'profile shows Local Time');
  await p.evaluate(()=>ICH.modal.closeAll());await sleep(300);
  /* 3. reopen the picker: the recent avatar loads */
  await p.evaluate(()=>ICH.actions.editProfile());await sleep(1200);
  await p.evaluate(()=>{const av=document.querySelector('.ed3-main .pc-av .av');av.dispatchEvent(new MouseEvent('click',{bubbles:true,clientX:400,clientY:300}))});await sleep(400);
  await p.evaluate(()=>[...document.querySelectorAll('.menu button,.menu [role=menuitem]')].find(b=>/Change Avatar$/.test(b.innerText)).click());await sleep(2500);
  ok(await p.evaluate(()=>!!document.querySelector('.si-ra img')),'recent avatar picture shown');
  await p.evaluate(()=>ICH.modal.closeAll());await sleep(300);
  /* 4. Contributor (3000 writes contributors/101) -> role + badge */
  { const r=sim.update('u3000',{'contributors/101':{at:Date.now(),note:'tester'}},Date.now());ok(r.ok,'3000 can add a contributor '+(r.why||''));changed(['contributors/101']);await sleep(1500);
    ok(await p.evaluate(()=>(ICH.Store.user('101').badges||[]).includes('contributor')),'contributor badge on the profile');
    ok(!sim.update('u102',{'contributors/102':{at:Date.now()}},Date.now()).ok,'nobody else can add contributors'); }
  /* 5. notification toggles: @everyone off */
  await p.evaluate(()=>ICH.Store.setPref('notif',{everyone:false}));
  ok(await p.evaluate(()=>(ICH.Store.pref('notif',{})||{}).everyone===false),'@everyone switch saved');
  /* 6. server tag rules */
  ok(!sim.update('u101',{'ich2/users/101/stag':'nosuchserver'},Date.now()).ok,'can’t wear a tag of a server you’re not in');
  ok(!p.__errs.length,'no page errors '+p.__errs.slice(0,2).join(' | '));
  ok(!denials.length,'no refused writes: '+denials.slice(0,3).join(' | '));
  await b.close();console.log('\n'+pass+' passed, '+fail+' failed');if(fail){console.log(fails.join('\n'));process.exit(1)}process.exit(0)})().catch(e=>{console.error(e);process.exit(1)});

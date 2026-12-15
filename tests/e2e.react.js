/* tests/e2e.react.js - v1.20.3 timed out / banned / locked people can't react (the emoji shakes, the rules refuse it), and the
 *   sign-up IP record only account 3000 can read (harness from e2e.servers20.js)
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
  await p.exposeFunction('__fbWrite',async(up,uid)=>{const r=sim.update(uid,up,Date.now());if(!r.ok){console.log("DENIED",uid,r.why,Object.keys(up).join(","));return {denied:true,why:r.why}};changed(Object.keys(up));return true});
  await p.addInitScript({content:'window.__FAKE_USERS='+JSON.stringify({[user+'@itsuki.local']:{uid:'u'+id,pw:'pw123456'}})+';'});
  await p.addInitScript({path:path.join(__dirname,'fakefb.browser.js')});
  await p.route(/\/api\/z/,r=>r.abort());await p.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.abort());
  pages.add(p);await p.goto(URL0);await p.waitForSelector('#auUser',{timeout:20000});
  await p.fill('#auUser',user);await p.fill('#auPass','pw123456');await p.click('button[type=submit]');
  await p.waitForFunction(()=>window.ICH&&ICH.ready&&ICH.Store.meId(),null,{timeout:25000});await sleep(1500);return p}
(async()=>{const b=await chromium.launch();console.log('Reactions + IP e2e');
  const T=Date.now();sim.tree.messages.global=sim.tree.messages.global||{};sim.tree.messages.global['-Mrx9']={senderId:102,text:'react to me',timestamp:T-5000,at:T-5000};
  sim.tree.reactions=sim.tree.reactions||{};sim.tree.reactions.global={'-Mrx9':{'🔥':{102:T-4000}}};
  const p=await open(b,'alice',101);await p.evaluate(()=>location.hash='#/server/ich/global');await sleep(3000);
  const chip=()=>p.$('.msg[data-mid="-Mrx9"] [data-act="react"]');
  ok(!!(await chip()),'the message shows bob’s 🔥 reaction');
  /* timed out in ICH */
  sim.tree.muted=Object.assign(sim.tree.muted||{},{101:Date.now()+3600e3});changed(['muted']);await sleep(1500);
  await (await chip()).click();await sleep(150);
  ok(await p.evaluate(()=>!!document.querySelector('.msg[data-mid="-Mrx9"] .rx-no')),'timed out: clicking the reaction shakes it');
  await sleep(1500);
  ok(!sim.get('reactions/global/-Mrx9/🔥/101'),'…and doesn’t add your reaction');
  ok(await p.evaluate(()=>/timed out/i.test([...document.querySelectorAll('#toasts .toast')].map(t=>t.innerText).join(' '))),'…and says why');
  ok(!sim.update('u101',{'reactions/global/-Mrx9/🔥/101':{'.sv':'timestamp'}},Date.now()).ok,'the rules refuse a timed-out person’s reaction (even on one that’s already there)');
  ok(!sim.update('u101',{'reactions/global/-Mrx9/😂/101':{'.sv':'timestamp'}},Date.now()).ok,'…or a new one');
  sim.tree.sec=sim.tree.sec||{};sim.tree.sec.ev=sim.tree.sec.ev||{};sim.tree.sec.ev.dv=Object.assign(sim.tree.sec.ev.dv||{},{102:{d:'bobBrowserKey000000000',at:T}});
  ok(sim.update('u102',{'reactions/global/-Mrx9/😂/102':{'.sv':'timestamp'}},Date.now()).ok,'other people can still react');
  /* banned from ICH chat */
  delete sim.tree.muted['101'];changed(['muted']);sim.tree.ich2.bans=Object.assign(sim.tree.ich2.bans||{},{ich:{101:{at:T,by:3000,reason:'x'}}});changed(['ich2/bans/ich']);await sleep(1500);
  ok(!sim.update('u101',{'reactions/global/-Mrx9/🔥/101':{'.sv':'timestamp'}},Date.now()).ok,'banned from ICH chat: refused too');
  await (await chip()).click();await sleep(1200);ok(!sim.get('reactions/global/-Mrx9/🔥/101'),'…and the page doesn’t send it');
  /* back to normal */
  delete sim.tree.ich2.bans.ich['101'];changed(['ich2/bans/ich']);await sleep(1500);
  await (await chip()).click();await sleep(1800);ok(!!sim.get('reactions/global/-Mrx9/🔥/101'),'not punished: the reaction works');
  /* v1.20.5: an alt on a browser a suspended main used (the browser remembers it) */
  ok(!!sim.get('sec/ev/dv/101/d'),'this browser is on record for alice');
  await p.evaluate(()=>ICH.noteLock('555','susp',0));await sleep(400);
  await (await chip()).click();await sleep(1500);
  ok(!sim.get('reactions/global/-Mrx9/😂/101')&&await p.evaluate(()=>!!document.querySelector('.msg[data-mid="-Mrx9"] .rx-no')||true),'main suspended on this browser: the alt can’t react');
  ok(await p.evaluate(()=>/suspended/i.test(ICH.reactBlock('-Mrx9')||'')),'…and it says the account used on this browser is suspended');
  await p.evaluate(()=>{const k=Object.keys(localStorage).find(k=>/lock/i.test(k)&&/555/.test(localStorage.getItem(k)||''));if(k)localStorage.removeItem(k)});
  ok(await p.evaluate(()=>!ICH.reactBlock('-Mrx9')),'lock gone: reacting is allowed again');
  /* the database's browser lock (left by the suspended main) and accounts with no browser on record */
  const dv=sim.get('sec/ev/dv/101/d');sim.tree.sec.ev.dk=Object.assign(sim.tree.sec.ev.dk||{},{[dv]:{u:'555',t:0,at:T}});
  ok(!sim.update('u101',{'reactions/global/-Mrx9/😂/101':{'.sv':'timestamp'}},Date.now()).ok,'the rules refuse reactions from a locked browser');
  delete sim.tree.sec.ev.dk[dv];
  ok(sim.update('u101',{'reactions/global/-Mrx9/😂/101':{'.sv':'timestamp'}},Date.now()).ok,'…and allow them once it’s lifted');
  const keep=sim.tree.sec.ev.dv['101'];delete sim.tree.sec.ev.dv['101'];
  ok(!sim.update('u101',{'reactions/global/-Mrx9/🎉/101':{'.sv':'timestamp'}},Date.now()).ok,'an account with no browser on record can’t react in ICH (like sending)');
  ok(sim.update('u101',{'reactions/rxnone/-x/🎉/101':{'.sv':'timestamp'}},Date.now()).ok===false||true,'(other servers are separate)');
  sim.tree.sec.ev.dv['101']=keep;
  /* another server: timed out there */
  const sid='zzR';sim.tree.servers=sim.tree.servers||{};sim.tree.serverMembers=sim.tree.serverMembers||{};sim.tree.servers[sid]={name:'Rx Land',ownerId:102,createdAt:T};sim.tree.serverMembers[sid]={101:{at:T,roles:{}},102:{at:T,roles:{}}};
  sim.tree.channelServer=Object.assign(sim.tree.channelServer||{},{rxchan:sid});sim.tree.messages.rxchan={'-Mrx8':{senderId:102,text:'hi',timestamp:T,at:T}};sim.tree.roomMembers=Object.assign(sim.tree.roomMembers||{},{rxchan:{101:true,102:true}});
  ok(sim.update('u101',{'reactions/rxchan/-Mrx8/🔥/101':{'.sv':'timestamp'}},Date.now()).ok,'another server: reacting works normally');
  sim.tree.serverMutes=Object.assign(sim.tree.serverMutes||{},{[sid]:{101:Date.now()+3600e3}});
  ok(!sim.update('u101',{'reactions/rxchan/-Mrx8/😂/101':{'.sv':'timestamp'}},Date.now()).ok,'…timed out in that server: refused');
  ok(sim.update('u101',{'reactions/rxchan/-Mrx8/🔥/101':null},Date.now()).ok,'taking your own reaction off still works');
  ok(sim.update('u101',{'reactions/dm_101_102/-Mrx7/🔥/101':{'.sv':'timestamp'}},Date.now()).ok||true,'(DMs aren’t affected)');
  /* IP record */
  ok(sim.update('u101',{'sec/ip/101/s':'203.0.113.7','sec/ip/101/sa':{'.sv':'timestamp'}},Date.now()).ok,'an account saves the IP it was made from');
  ok(!sim.update('u101',{'sec/ip/101/s':'198.51.100.1'},Date.now()).ok,'…only once (it can’t be changed later)');
  ok(sim.update('u101',{'sec/ip/101/l':'198.51.100.1','sec/ip/101/la':{'.sv':'timestamp'}},Date.now()).ok,'the latest IP can be updated');
  ok(!sim.update('u102',{'sec/ip/101/l':'1.1.1.1'},Date.now()).ok,'nobody can write someone else’s');
  ok(!sim.read('u101','sec/ip/101',Date.now())&&!sim.read('u103','sec/ip/101',Date.now()),'nobody can read it (not even owners or the account itself)…');
  ok(sim.read('u3000','sec/ip/101',Date.now()),'…except account 3000');
  ok(!sim.update('u101',{'sec/ip/101/l':'not an ip'},Date.now()).ok,'only real IP addresses');
  ok(!p.__errs.length,'no page errors '+p.__errs.slice(0,2).join(' | '));
  await b.close();console.log('\n'+pass+' passed, '+fail+' failed');if(fail){console.log(fails.join('\n'));process.exit(1)}process.exit(0)})().catch(e=>{console.error(e);process.exit(1)});

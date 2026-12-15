/* tests/e2e.sendflow.js - v1.20.1 sending: typing survives redraws, the text never comes back after sending, every message lands once without vanishing, a stuck live connection doesn't block sending (harness from e2e.servers20.js)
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
const sim=makeSim(RULES,seed());const HANG={on:false,n:0},REST={n:0},DEN=[];const denials=[];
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
  await p.exposeFunction('__fbWrite',async(up,uid)=>{if(HANG.on&&Object.keys(up).some(k=>k.startsWith('messages/'))){HANG.n++;return new Promise(()=>{})}const r=sim.update(uid,up,Date.now());if(!r.ok){DEN.push(r.why);return {denied:true,why:r.why}}changed(Object.keys(up));return true});
  await p.addInitScript({content:'window.__FAKE_USERS='+JSON.stringify({[user+'@itsuki.local']:{uid:'u'+id,pw:'pw123456'}})+';window.__ICH_TEST_REST=true;'});
  await p.route(/firebaseio\.com\//,async r=>{const q=r.request(),u=new URL(q.url());const pth=decodeURIComponent(u.pathname.replace(/^\//,'').replace(/\.json$/,''));const uid=(u.searchParams.get('auth')||'').replace(/^tok:/,'');REST.n++;
    if(q.method()==='PATCH'){const body=JSON.parse(q.postData()||'{}'),up={};Object.keys(body).forEach(k=>{up[(pth?pth+'/':'')+k]=body[k]});const x=sim.update(uid,up,Date.now());if(!x.ok)return r.fulfill({status:401,contentType:'application/json',body:JSON.stringify({error:'Permission denied'})});changed(Object.keys(up));return r.fulfill({status:200,contentType:'application/json',body:q.postData()})}
    if(!sim.read(uid,pth,Date.now()))return r.fulfill({status:401,contentType:'application/json',body:JSON.stringify({error:'Permission denied'})});const v=sim.get(pth);r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(v===undefined?null:v)})});
  await p.addInitScript({path:path.join(__dirname,'fakefb.browser.js')});
  await p.route(/\/api\/z/,r=>r.abort());await p.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.abort());
  pages.add(p);await p.goto(URL0);await p.waitForSelector('#auUser',{timeout:20000});
  await p.fill('#auUser',user);await p.fill('#auPass','pw123456');await p.click('button[type=submit]');
  await p.waitForFunction(()=>window.ICH&&ICH.ready&&ICH.Store.meId(),null,{timeout:25000});await sleep(1500);return p}
(async()=>{const b=await chromium.launch();console.log('Send flow e2e');
  const p=await open(b,'alice',101);await p.evaluate(()=>location.hash='#/server/ich/global');await sleep(2000);
  const box='#composer';const msgsIn=()=>Object.values(sim.get('messages/global')||{}).filter(m=>m.senderId===101).map(m=>m.text);
  /* 0. the page redraws itself while you type (someone comes online, a voice change...): nothing you typed is lost or reordered */
  await p.click(box);await p.keyboard.type('hello the',{delay:15});await p.evaluate(()=>ICH.render());await p.keyboard.type('re friends',{delay:15});
  await p.evaluate(()=>ICH.refresh(['*']));await sleep(300);await p.keyboard.type('!!',{delay:15});
  ok(await p.evaluate(()=>document.getElementById('composer').value)==='hello there friends!!','typing survives redraws (no lost or jumbled letters): '+await p.evaluate(()=>document.getElementById('composer').value));
  ok(await p.evaluate(()=>document.activeElement&&document.activeElement.id==='composer'),'…and the box keeps focus');
  await p.keyboard.press('Enter');await sleep(2000);
  /* 1. fast typing then Enter right away, five times, with redraws in between */
  for(let i=1;i<=5;i++){await p.click(box);await p.keyboard.type('quick message '+i,{delay:8});await p.keyboard.press('Enter');if(i%2)await p.evaluate(()=>ICH.render());await sleep(i===5?100:400)}
  await sleep(600);
  ok(await p.evaluate(()=>document.getElementById('composer').value)==='','the message box is empty after sending');
  await p.evaluate(()=>ICH.render());await sleep(1500);await p.evaluate(()=>ICH.render());
  ok(await p.evaluate(()=>document.getElementById('composer').value)==='','…and stays empty after more redraws (the sent text doesn’t come back)');
  ok(await p.evaluate(()=>!ICH.IDB.all('drafts').some(d=>d.text)),'no draft left behind');
  let got=[];for(let i=0;i<30;i++){await sleep(500);got=msgsIn();if([1,2,3,4,5].every(n=>got.includes('quick message '+n)))break}
  ok([1,2,3,4,5].every(i=>got.filter(t=>t==='quick message '+i).length===1),'all five reached the chat, once each: '+got.join(' / '));
  ok(!DEN.length,'none was refused by the send limit first (they wait their turn instead of vanishing and coming back): '+DEN.slice(0,2).join(' | '));
  await sleep(1500);
  const dom=await p.evaluate(()=>[...document.querySelectorAll('#msgs .mtext')].map(e=>e.textContent.trim()));
  ok([1,2,3,4,5].every(i=>dom.filter(t=>t==='quick message '+i).length===1),'each shows exactly once on screen');
  ok(await p.evaluate(()=>!document.querySelector('#msgs .failed,#msgs .sending')),'none stuck grey or failed');
  /* 2. nothing stale saved for the next visit */
  await sleep(600);ok(await p.evaluate(()=>{try{return !JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k=>/drafts$/.test(k))||'')||'[]').some(d=>d.text)}catch(_){return true}}),'no old draft saved for next time');
  /* 3. the live connection stops answering (laptop woke up, Wi-Fi changed): the message still goes out */
  HANG.on=true;const t0=Date.now();
  await p.click(box);await p.keyboard.type('sent while the connection is stuck');await p.keyboard.press('Enter');
  let landed=false;for(let i=0;i<40&&!landed;i++){await sleep(500);landed=msgsIn().includes('sent while the connection is stuck')}
  ok(landed,'a stuck connection doesn’t block the message (it went over HTTPS after '+(Date.now()-t0)+' ms)');
  await p.click(box);await p.keyboard.type('and the next one too');await p.keyboard.press('Enter');
  let l2=false;for(let i=0;i<40&&!l2;i++){await sleep(500);l2=msgsIn().includes('and the next one too')}
  ok(l2,'the next message isn’t stuck behind it');HANG.on=false;
  await sleep(2000);
  ok(await p.evaluate(()=>!document.querySelector('#msgs .failed')),'nothing marked failed');
  ok(!p.__errs.length,'no page errors '+p.__errs.slice(0,2).join(' | '));
  await b.close();console.log('\n'+pass+' passed, '+fail+' failed');if(fail){console.log(fails.join('\n'));process.exit(1)}process.exit(0)})().catch(e=>{console.error(e);process.exit(1)});

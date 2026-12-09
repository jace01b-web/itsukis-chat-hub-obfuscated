/* tests/e2e.gamenight.js - v1.19 #game-night: the Friday poll card, voting, results and opt-in pings. (Harness copied from e2e.wheel.js:: the Christmas Wheel, winter roles, limited-time badges and DM pings, with NO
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
const T0=Date.now(),DAY=864e5;let SHIFT=0;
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
  await p.exposeFunction('__fbWrite',async(up,uid)=>{const r=sim.update(uid,up,Date.now()+SHIFT);if(!r.ok){denials.push(user+': '+r.why+' :: '+Object.keys(up).join(','));return {denied:true,why:r.why}}changed(Object.keys(up));return true});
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
  await p.exposeFunction('__fbWrite',async(up,uid)=>{const r=sim.update(uid,up,Date.now()+SHIFT);if(!r.ok)return {denied:true,why:r.why};changed(Object.keys(up));return true});
  await p.addInitScript({content:'window.__FAKE_USERS='+JSON.stringify({[user+'@itsuki.local']:{uid:'u'+id,pw:'pw123456'}})+';'});
  await p.addInitScript({path:path.join(__dirname,'fakefb.browser.js')});
  await p.route(/\/api\/z/,r=>r.abort());await p.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.abort());
  pages.add(p);await p.goto(URL0);await p.waitForSelector('#auUser',{timeout:20000});
  await p.fill('#auUser',user);await p.fill('#auPass','pw123456');await p.click('button[type=submit]');
  await p.waitForFunction(()=>window.ICH&&ICH.ready&&ICH.Store.meId(),null,{timeout:25000});await sleep(1500);return p}
(async()=>{const b=await chromium.launch();console.log('Game night e2e');
  const pa=await open(b,'alice',101),pb=await open(b,'bob',102);
  /* the coming Friday's poll start, worked out by the page */
  const P=await pa.evaluate(()=>ICH.GameNight.fridayAt(Date.now()+86400000*7));
  ok(new Date(P).toLocaleString('en-US',{timeZone:'America/Chicago',weekday:'long',hour:'numeric',minute:'2-digit'})==='Friday 6:00 PM','the poll is on a Friday at 6:00 PM Central');
  ok(await pa.evaluate(()=>ICH.Store.channels('ich').some(c=>c.id==='gamenight'&&c.name==='game-night')),'#game-night is in the ICH server');
  /* before: the card counts down */
  SHIFT=P-60*60e3-Date.now();for(const p of [pa,pb])await p.evaluate(s=>{ICH.GameNight.shift=s},SHIFT);
  await pa.evaluate(()=>location.hash='#/server/ich/gamenight');await sleep(2500);
  ok(await pa.evaluate(()=>/Next game night/.test(document.getElementById('gnCard').innerText)),'an hour before: “Next game night” with a countdown');
  /* opt in to both pings */
  await pa.evaluate(()=>{window.Notification=undefined;document.querySelector('[data-k="pollPing"]').click();document.querySelector('[data-k="startPing"]').click()});await sleep(500);
  ok(await pa.evaluate(()=>ICH.Store.pref('gn.pollPing',false)===true&&ICH.Store.pref('gn.startPing',false)===true),'Alice turns on both pings');
  await pa.evaluate(()=>{window.__t=[];const t=ICH.toast;ICH.toast=function(m){window.__t.push(m);return t.apply(this,arguments)}});
  /* 6:05 PM: the poll is open */
  SHIFT=P+5*60e3-Date.now();for(const p of [pa,pb])await p.evaluate(s=>{ICH.GameNight.shift=s},SHIFT);
  await pb.evaluate(()=>location.hash='#/server/ich/gamenight');await sleep(23000);
  ok((await pa.evaluate(()=>window.__t.join(' | '))).includes('poll is open'),'Alice is pinged when the poll opens');
  ok(await pa.evaluate(()=>/What should we play tonight/.test(document.getElementById('gnCard').innerText)&&document.querySelectorAll('[data-act="gnVote"]').length===5),'the poll shows 5 choices');
  await pa.evaluate(()=>document.querySelector('[data-act="gnVote"][data-o="2"]').click());await sleep(1500);
  await pb.evaluate(()=>document.querySelector('[data-act="gnVote"][data-o="2"]').click());await sleep(1500);
  await pa.evaluate(()=>document.querySelector('[data-act="gnVote"][data-o="0"]').click());await sleep(1500);
  await pa.evaluate(()=>document.querySelector('[data-act="gnVote"][data-o="2"]').click());await sleep(2000);
  ok(sim.get('gamenight/'+P+'/101').o===2&&sim.get('gamenight/'+P+'/102').o===2,'both votes are saved (Alice changed hers back)');
  ok(await pb.evaluate(()=>/Minecraft\s*2/.test(document.getElementById('gnCard').innerText)),'Bob sees 2 votes for Minecraft live');
  /* 7:10 PM: closed, winner shown */
  SHIFT=P+70*60e3-Date.now();for(const p of [pa,pb])await p.evaluate(s=>{ICH.GameNight.shift=s},SHIFT);await sleep(21000);
  ok(await pb.evaluate(()=>/Tonight: Minecraft/.test(document.getElementById('gnCard').innerText)&&!document.querySelector('[data-act="gnVote"]')),'after 7 PM: “Tonight: Minecraft”, no more voting');
  ok(!(await pb.evaluate(async P=>{try{await ICH.Remote.update({['gamenight/'+P+'/102']:{w:P,o:1}});return true}catch(_){return false}},P)),'the database refuses a late vote');
  /* 7:31 PM: game night starts, Alice is pinged */
  SHIFT=P+91*60e3-Date.now();for(const p of [pa,pb])await p.evaluate(s=>{ICH.GameNight.shift=s},SHIFT);await sleep(21000);
  ok((await pa.evaluate(()=>window.__t.join(' | '))).includes('Game night is starting: Minecraft'),'Alice is pinged when game night starts');
  ok(await pa.evaluate(()=>/Game night is on: Minecraft/.test(document.getElementById('gnCard').innerText)),'the card says game night is on');
  ok(!(await pb.evaluate(()=>(window.__t||[]).join(' '))).includes('Game night is starting'),'Bob (pings off) isn’t pinged');
  ok(!pa.__errs.length&&!pb.__errs.length,'no page errors '+pa.__errs.concat(pb.__errs).slice(0,3).join(' | '));
  await b.close();console.log('\n'+pass+' passed, '+fail+' failed');if(fail){console.log(fails.join('\n'));process.exit(1)}process.exit(0)})().catch(e=>{console.error(e);process.exit(1)});

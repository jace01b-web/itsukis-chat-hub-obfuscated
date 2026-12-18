/* tests/e2e.reports.js - v1.20.6: anyone reports a message / server / person with a reason; they reach 3000 in Owner Tools >
 *   Reports (with a pop-up); 3000 deletes the message / server from there, dismisses, and deletes any server from Servers
 *   (harness from e2e.dmlist.js)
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
(async()=>{const b=await chromium.launch();console.log('Reports e2e (v1.20.6)');
  sim.tree.messages.global=Object.assign(sim.tree.messages.global||{},{'-R1':{senderId:102,at:Date.now()-60e3,text:'you are all losers'},'-R2':{senderId:104,at:Date.now()-50e3,text:'hello'}});
  const bob=await open(b,'bob',102);await sleep(1500);
  const sid=await bob.evaluate(()=>{const r=ICH.Store.createServer({name:'Bad Place'});return r&&r.server&&r.server.id});await sleep(2500);
  const sid2=await bob.evaluate(()=>{const r=ICH.Store.createServer({name:'Other Place'});return r&&r.server&&r.server.id});await sleep(2500);
  ok(!!sid&&!!sim.get('servers/'+sid)&&!!sim.get('servers/'+sid2),'bob made two servers');
  const a=await open(b,'alice',101);await watchToasts(a);await go(a,'#/server/ich/global');await sleep(2500);
  /* report a message from its menu */
  await a.click('[data-mid="-R1"]',{button:'right'});await sleep(300);
  const item=await a.evaluate(()=>[...document.querySelectorAll('.menu .mi, .menu button, .menu [role="menuitem"]')].map(e=>e.innerText.trim()).filter(Boolean));
  ok(item.some(t=>/Report Message/.test(t)),'the message menu has Report Message');
  await a.evaluate(()=>{const e=[...document.querySelectorAll('.menu .mi, .menu button, .menu [role="menuitem"]')].find(e=>/Report Message/.test(e.innerText));e&&e.click()});await sleep(500);
  ok(await a.evaluate(()=>!!document.querySelector('.rep-modal')&&/you are all losers/.test(document.querySelector('.rep-modal').innerText)),'the report dialog shows the message');
  await a.click('.rep-modal [data-ok]');await sleep(300);ok(/Pick a reason/.test(await toasts(a)),'a reason is required');
  await a.click('.rep-modal input[value="harass"]');await a.fill('#repD','insulting everyone in general');await a.click('.rep-modal [data-ok]');await sleep(1500);
  const r1=sim.get('reports/101_m_-R1');
  ok(!!r1&&r1.k==='m'&&/Harassment/.test(r1.r)&&/insulting everyone/.test(r1.r)&&r1.x==='you are all losers'&&r1.a==='102'&&r1.c==='global'&&r1.g==='ich','the report is saved with the reason, details and the message: '+JSON.stringify(r1));
  ok(/sent to the owner/.test(await toasts(a)),'alice is told it was sent');
  await a.evaluate(()=>ICH.Reports.open('m','-R1'));await sleep(300);await a.click('.rep-modal input[value="spam"]');await a.click('.rep-modal [data-ok]');await sleep(1200);
  ok(/already reported/.test(await toasts(a)),'reporting it again: “You’ve already reported this.”');await a.keyboard.press('Escape');
  /* a server and a person */
  await a.evaluate(sid=>ICH.Remote.peekServer(sid),sid);await sleep(1200);
  await a.evaluate(sid=>ICH.Reports.open('s',sid),sid);await sleep(300);await a.click('.rep-modal input[value="nsfw"]');await a.click('.rep-modal [data-ok]');await sleep(1200);
  ok(!!sim.get('reports/101_s_'+sid),'a server report is saved');
  await a.evaluate(()=>ICH.Reports.open('u','104'));await sleep(300);await a.click('.rep-modal input[value="other"]');await a.click('.rep-modal [data-ok]');await sleep(300);
  ok(/details/.test(await toasts(a)),'“Something else” needs details');await a.fill('#repD','keeps begging for orbs');await a.click('.rep-modal [data-ok]');await sleep(1200);
  ok(!!sim.get('reports/101_u_104'),'a person report is saved');
  ok(await a.evaluate(()=>!ICH.ownerParts.reports.only()),'alice has no Reports tab');
  /* 3000 */
  const s=await open(b,'suki',3000);await watchToasts(s);await go(s,'#/settings/owner');await sleep(2500);
  await s.evaluate(()=>{const t=document.querySelector('.ot-tab[data-k="reports"]');t&&t.click()});await sleep(800);
  ok(await s.evaluate(()=>/Reports \(3\)/.test((document.querySelector('.ot-tab[data-k="reports"]')||{}).innerText||'')),'3000 sees a Reports tab with 3 open reports');
  ok(await s.evaluate(()=>document.querySelectorAll('.rep-card').length===3&&/you are all losers/.test(document.querySelector('.rep-list').innerText)&&/keeps begging for orbs/.test(document.querySelector('.rep-list').innerText)),'each report shows its reason and what was reported');
  await s.screenshot({path:path.join(OUT,'reports-tab.png'),fullPage:false}).catch(()=>{});
  /* a new one pops up */
  sim.tree.reports=Object.assign(sim.tree.reports||{},{'105_u_102':{k:'u',by:105,at:Date.now(),r:'Spam or scam: sending links',t:'102',a:'102'}});changed(['reports/105_u_102']);await sleep(1500);
  ok(/New report/.test(await toasts(s)),'a new report pops up while 3000 is on the site: '+await toasts(s));
  ok(await s.evaluate(()=>document.querySelectorAll('.rep-card').length===4),'…and appears in the list');
  /* delete the reported message */
  const card=id=>'.rep-card [data-id="'+id+'"]';
  await s.click(card('101_m_-R1')+'[data-act="repDelMsg"]');await sleep(300);await s.click('.modal [data-ok]');await sleep(1500);
  ok(!sim.get('messages/global/-R1'),'Delete message: the message is gone from ICH');
  ok(!sim.get('reports/101_m_-R1'),'…and the report is dismissed');
  /* delete the reported server */
  await s.click(card('101_s_'+sid)+'[data-act="repDelSrv"]');await sleep(300);await s.click('.modal [data-ok]');await sleep(1500);
  ok(!sim.get('servers/'+sid),'Delete server: the server is gone');ok(!sim.get('reports/101_s_'+sid),'…and its report too');
  /* dismiss */
  await s.click(card('101_u_104')+'[data-act="repDismiss"]');await sleep(1200);ok(!sim.get('reports/101_u_104'),'Dismiss removes a report');
  /* Servers tab: delete any server */
  await s.evaluate(()=>{const t=document.querySelector('.ot-tab[data-k="servers"]');t&&t.click()});await sleep(2000);
  ok(await s.evaluate(sid2=>!!document.querySelector('[data-act="srvDel"][data-id="'+sid2+'"]'),sid2),'Servers lists every server with Delete');
  await s.click('[data-act="srvDel"][data-id="'+sid2+'"]');await sleep(300);await s.click('.modal [data-ok]');await sleep(1500);
  ok(!sim.get('servers/'+sid2),'deleting from the Servers tab works');
  ok(await s.evaluate(()=>ICH.Store.canDeleteMsg({id:'x',chId:'dm_101_102',authorId:'102'})),'3000 can delete anyone’s message, anywhere');
  ok(!a.__errs.length&&!s.__errs.length&&!bob.__errs.length,'no page errors '+a.__errs.concat(s.__errs,bob.__errs).slice(0,3).join(' | '));
  await b.close();console.log('\n'+pass+' passed, '+fail+' failed');if(fail){console.log(fails.join('\n'));process.exit(1)}process.exit(0)})().catch(e=>{console.error(e);process.exit(1)});

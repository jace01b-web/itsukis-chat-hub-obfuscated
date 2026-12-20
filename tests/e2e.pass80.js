/* tests/e2e.pass80.js - v1.20.1 the whole Christmas Pass to tier 80 on Gold: Claim All gets every tier on both tracks, also
 *   when you already own some of the items (that used to stop Claim All), and the Gold bonus tiers 51-80 have rewards.
 * (harness from e2e.shop.js)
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
(async()=>{const b=await chromium.launch();console.log('Christmas Pass to 80 e2e');
  Object.entries(X.SHOP).forEach(([k,v])=>sim.tree.xmas=Object.assign(sim.tree.xmas||{},{sp:Object.assign((sim.tree.xmas||{}).sp||{},{[k]:v})}));
  for(let n=51;n<=X.MAX_TIER;n++)ok(!!X.rewardOf('g',n),'Gold tier '+n+' has a reward');
  const p=await open(b,'alice',101);
  sim.tree.xmas.rw=await p.evaluate(()=>ICH.XmasFB.table());changed(['xmas/rw']);
  ok(Object.keys(sim.tree.xmas.rw).filter(k=>/^g\d+$/.test(k)&&+k.slice(1)<=X.MAX_TIER).length===X.MAX_TIER,'the reward table has all '+X.MAX_TIER+' Gold tiers');
  sim.tree.xmas.gold={101:{at:Date.now()}};changed(['xmas/gold/101']);
  /* she already has two of the items the free bonus tiers give (from Gold / the wheel) */
  sim.tree.ich2.inventory=Object.assign(sim.tree.ich2.inventory||{},{101:{em_wfpopper:{at:1,type:'em',ev:E.id,src:'pass'},deco_wfstarhalo:{at:1,type:'deco',ev:E.id,src:'pass'}}});changed(['ich2/inventory/101']);
  await p.evaluate(()=>location.hash='#/christmas');await sleep(4500);
  {const t=sim.tree.xmas.u['101'],add=X.needFor(X.MAX_TIER)+10;t.sg=(t.sg||0)+add;t.sf=(t.sf||0)+add}changed(['xmas/u/101']);await sleep(1500);
  const EXN=Object.keys(X.EXTRA.f).length+Object.keys(X.EXTRA.g).length;
  ok(Object.keys(sim.tree.xmas.rw).filter(k=>+k.slice(1)>X.EXTRA_OFF).length===EXN,'the reward table has the '+EXN+' NEW Pass cosmetics');
  ok(await p.evaluate(()=>ICH.XmasFB.claimable().length)===X.MAX_TIER*2+EXN,'top tier on Gold: '+(X.MAX_TIER*2+EXN)+' rewards to claim ('+await p.evaluate(()=>ICH.XmasFB.claimable().length)+')');
  const o0=sim.get('ich2/orbs/101/n')||0;
  await p.evaluate(()=>{ICH.Xmas.tab='pass';ICH.render()});await sleep(800);
  await p.click('[data-act="xmClaimAll"]');
  for(let i=0;i<120;i++){await sleep(1000);if(await p.evaluate(()=>ICH.XmasFB.claimable().length)===0)break}
  const left=await p.evaluate(()=>ICH.XmasFB.claimable());
  ok(left.length===0,'Claim All claimed every tier on both tracks (left: '+left.join(',')+')');
  const cls=sim.get('xmas/u/101/cls')||'';ok(cls.includes(',f80,')&&cls.includes(',g80,')&&cls.includes(',f62,')&&cls.includes(',f80,'),'tiers 62 and 80 (items she already owned) were claimed too');
  const inv=sim.get('ich2/inventory/101')||{};
  ok(['th_wfboreal','th_wfrose','th_wfember','th_wfsilver','bb_wfrose','bb_wfaurora','ns_wfice','ns_wfrose'].every(k=>inv[k]),'the Gold bonus rewards are in her inventory');
  ok(inv.np_wfstarry&&inv.deco_wfsnowfall&&inv.fr_wfornament,'free bonus rewards too');
  const gOrbs=Object.values(X.GOLD).concat(Object.values(X.FREE)).reduce((a,r)=>a+(r.o||0),0);
  ok((sim.get('ich2/orbs/101/n')||0)-o0>=gOrbs,'every Orb reward paid ('+((sim.get('ich2/orbs/101/n')||0)-o0)+' of at least '+gOrbs+')');
  /* the new Gold cosmetics can be worn */
  ok(sim.update('u101',{'ich2/users/101/nameStyle':'wfrose','ich2/users/101/bubble':'wfaurora'},Date.now()).ok,'she can wear the Gold name style and bubble');
  ok(await p.evaluate(()=>{const d=document.createElement('div');d.innerHTML='<span class="nm ns-wfice">x</span>';document.body.appendChild(d);const c=getComputedStyle(d.firstChild).backgroundImage;d.remove();return /gradient/.test(c)}),'the Glacier name style is drawn');
  /* ICH's tag is [SUKI] with a blossom, and anyone can wear it before an owner saves anything */
  ok(await p.evaluate(()=>{const s=ICH.Store.server('ich');return s&&s.tag==='SUKI'&&s.tagE==='🌸'}),'Itsuki’s Chat Hub’s tag is [SUKI] 🌸');
  ok(sim.update('u101',{'ich2/users/101/stag':'ich','ich2/users/101/stagT':'SUKI','ich2/users/101/stagE':'🌸'},Date.now()).ok,'she can wear [SUKI]');
  ok(!sim.update('u102',{'ich2/users/102/stag':'ich','ich2/users/102/stagT':'FAKE'},Date.now()).ok,'…but not a made-up ICH tag');
  ok(!p.__errs.length,'no page errors '+p.__errs.slice(0,2).join(' | '));
  await b.close();console.log('\n'+pass+' passed, '+fail+' failed');if(fail){console.log(fails.join('\n'));process.exit(1)}process.exit(0)})().catch(e=>{console.error(e);process.exit(1)});

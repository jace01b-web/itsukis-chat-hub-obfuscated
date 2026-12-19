/* tests/e2e.lbprizes.js - v1.21.3 Winterfest leaderboard prizes with NO backend: 3000's page pays the week and end-of-event
 * prizes (E.lbPrizes) through the real firebase/rules.json, once each, and winners get told.
 *   python3 -m http.server 8123   then:   NODE_PATH=$(npm root -g) node tests/e2e.lbprizes.js */
'use strict';
const {chromium}=require('playwright');
const path=require('path'),fs=require('fs');
const {makeSim}=require('./rulesim');
const X=require('../api/_xmas_config.js'),E=X.EVENT;
const RULES=JSON.parse(fs.readFileSync(process.env.ICH_RULES||path.join(__dirname,'..','firebase','rules.json'),'utf8'));
const URL0=(process.env.ICH_URL||'http://127.0.0.1:8123/')+(process.env.ICH_PAGE||'index.html');
const OUT=path.join(__dirname,'screenshots');
let pass=0,fail=0;const fails=[];const ok=(c,n)=>{if(c)pass++;else{fail++;fails.push(n);console.log('  ✗ '+n)}};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const T0=Date.now(),DAY=864e5;
function seed(){const users={3000:'suki',101:'alice',102:'bob',103:'carol'};
  const s={users:{},idToUid:{},uidToId:{},usernames:{},usernameLogin:{},owners:{103:1},ich2:{orbs:{101:{n:2000},102:{n:100}},private:{}},messages:{global:{'-Mold00000000001':{senderId:102,at:T0-3600e3,text:'hello from bob earlier today'}}},
    sec:{cfg:{}},counters:{userId:200}};
  for(const [id,n] of Object.entries(users)){s.users[id]={username:n,createdAt:T0-90*DAY};s.idToUid[id]='u'+id;s.uidToId['u'+id]=Number(id);s.usernames[n]=Number(id);s.usernameLogin[n]={alias:n};s.ich2.private[id]={dob:'2008-05-05'}}
  return s}
const W=X.weekKey(Date.now());
const S0=seed();S0.xmas={lb:{101:900,102:500,103:5000},lbw:{[W-1]:{102:300,101:200,103:999}},lbs:{102:40,101:10}};
const sim=makeSim(RULES,S0);
const denials=[];
/* queries on plain data, the way the SDK does them */
function query(v,cons){if(!v||typeof v!=='object'||!cons||!cons.length)return v;let ord=null,st=null,en=null,eq,first=null,last=null;
  for(const c of cons){if(c.t==='key')ord={k:'key'};else if(c.t==='child')ord={k:'child',c:c.k};else if(c.t==='value')ord={k:'value'};else if(c.t==='start')st=c.v;else if(c.t==='end')en=c.v;else if(c.t==='eq')eq=c.v;else if(c.t==='first')first=c.n;else if(c.t==='last')last=c.n}
  const kv=k=>!ord||ord.k==='key'?k:ord.k==='value'?v[k]:(v[k]&&v[k][ord.c]);
  let keys=Object.keys(v).sort((a,b)=>{const x=kv(a),y=kv(b);if(x===y)return a<b?-1:1;if(x==null)return -1;if(y==null)return 1;return x<y?-1:1});
  if(eq!==undefined)keys=keys.filter(k=>kv(k)===eq);if(st!=null)keys=keys.filter(k=>kv(k)!=null&&kv(k)>=st);if(en!=null)keys=keys.filter(k=>kv(k)!=null&&kv(k)<=en);
  if(first!=null)keys=keys.slice(0,first);if(last!=null)keys=keys.slice(-last);const o={};keys.forEach(k=>o[k]=v[k]);return Object.keys(o).length?o:null}
const pages=new Set();let pending=new Set(),nT=0;
function changed(paths){paths.forEach(p=>pending.add(p));if(!nT)nT=setTimeout(async()=>{nT=0;const ps=[...pending];pending.clear();for(const pg of pages)await pg.evaluate(x=>window.__fbNotify&&window.__fbNotify(x),ps).catch(()=>{})},25)}
async function openPage(b,user){const ctx=await b.newContext({viewport:{width:1280,height:900}});const p=await ctx.newPage();
  const errs=[];p.on('pageerror',e=>errs.push(e.message));p.__errs=errs;p.__user=user;
  await p.exposeFunction('__fbGet',async(pth,cons,uid)=>{if(pth==='.info/serverTimeOffset')return 0;if(pth==='.info/connected')return true;
    if(!sim.read(uid,pth,Date.now())){return {__denied:true}}return query(sim.get(pth),cons)});
  await p.exposeFunction('__fbWrite',async(up,uid)=>{const r=sim.update(uid,up,Date.now());if(!r.ok){denials.push(user+': '+r.why+' :: '+Object.keys(up).join(','));return {denied:true,why:r.why}}changed(Object.keys(up));return true});
  await p.addInitScript({content:'window.__FAKE_USERS='+JSON.stringify({'alice@itsuki.local':{uid:'u101',pw:'pw123456'},'bob@itsuki.local':{uid:'u102',pw:'pw123456'},'suki@itsuki.local':{uid:'u3000',pw:'pw123456'},'carol@itsuki.local':{uid:'u103',pw:'pw123456'}})+';'});
  await p.addInitScript({content:"window.__toasts=[];new MutationObserver(ms=>ms.forEach(m=>m.addedNodes.forEach(n=>{if(n.classList&&n.classList.contains('toast'))window.__toasts.push(n.innerText)}))).observe(document,{childList:true,subtree:true});"});
  await p.addInitScript({path:path.join(__dirname,'fakefb.browser.js')});
  let backendCalls=0;await p.route(/\/api\/z/,r=>{backendCalls++;return r.abort()});p.__backend=()=>backendCalls;
  pages.add(p);await p.goto(URL0);await p.waitForSelector('#auUser',{timeout:20000});
  await p.fill('#auUser',user);await p.fill('#auPass','pw123456');await p.click('button[type=submit]');
  await p.waitForFunction(()=>window.ICH&&ICH.ready&&ICH.Store.meId(),null,{timeout:25000});await sleep(1500);return p}
const X_week=()=>X.weekKey(Date.now());
const go=async(p,h)=>{await p.evaluate(x=>location.hash=x,h);await sleep(900)};
const toasts=p=>p.evaluate(()=>[...document.querySelectorAll('#toasts .toast')].map(t=>t.innerText).join(' | '));
(async()=>{const b=await chromium.launch();console.log('leaderboard prizes e2e (Firebase only, real rules)');
  const P=E.lbPrizes;
  const ps=await openPage(b,'suki');await sleep(2500);
  const orbs=id=>(sim.get('ich2/orbs/'+id)||{});
  /* last week: paid by 3000's page */
  await ps.evaluate(()=>ICH.XmasFB._prizes.payWeeks());await sleep(500);
  const wp=sim.get('xmas/wpay/'+(W-1))||{};
  ok(wp.paid===true,'last week is marked paid');
  ok(orbs(102).n===100+P.wk[0][2],'#1 of last week gets '+P.wk[0][2]+' Orbs (got '+orbs(102).n+')');
  ok(orbs(101).n===2000+P.wk[1][2],'#2 gets '+P.wk[1][2]+' (got '+orbs(101).n+')');
  ok(!(sim.get('ich2/orbs/103')||{}).n,'staff (an owner) isn’t ranked or paid');
  ok(sim.get('ich2/users/102/badges/wf26week')==='wf26week'&&sim.get('ich2/inventory/102/bd_wf26week'),'#1 of the week gets the Weekly Champion badge');
  ok(/^lb:w\d+:1:3000:/.test(orbs(102).last||''),'the winner’s wallet says why ('+orbs(102).last+')');
  ok(!sim.get('xmas/wpay/'+W),'this week isn’t paid yet (it isn’t over)');
  /* running again (or the hourly timer, or a 2nd tab) pays nothing twice */
  const n102=orbs(102).n;await ps.evaluate(()=>Promise.all([ICH.XmasFB._prizes.payWeeks(),ICH.XmasFB._prizes.payWeeks()]));await sleep(400);
  ok(orbs(102).n===n102,'a week is never paid twice');
  /* the end of the event */
  const end=Date.now()-3600e3;sim.update('u3000',{'xmas/cfgo/end':end},Date.now());changed(['xmas/cfgo']);await sleep(1500);
  ok(await ps.evaluate(()=>ICH.Xmas&&ICH.XMAS.phase(Date.now(),{end:Date.now()-3600e3})==='recap'),'the event is in its recap');
  await ps.evaluate(()=>ICH.XmasFB._prizes.payWeeks().then(()=>ICH.XmasFB._prizes.finalize()));await sleep(600);
  const fin=sim.get('xmas/final')||{};ok(fin.paid===true,'the end is marked paid');
  ok(orbs(101).n===2000+P.wk[1][2]+P.all[0][2]+P.hits[1][2],'#1 of the event and #2 snowballs (101) gets '+(P.all[0][2]+P.hits[1][2])+' (got '+(orbs(101).n-2000-P.wk[1][2])+')');
  ok(sim.get('ich2/users/101/badges/wf26gold')==='wf26gold','…and the Gold Snowflake');
  ok(orbs(102).n===n102+P.all[1][2]+P.hits[0][2],'#2 of the event and the Snowball MVP (102) gets both: '+(P.all[1][2]+P.hits[0][2])+' (got '+(orbs(102).n-n102)+')');
  ok(sim.get('ich2/users/102/badges/wf26silver')==='wf26silver'&&sim.get('ich2/users/102/badges/wf26mvp')==='wf26mvp','…with the Silver Snowflake and Snowball MVP badges');
  /* bob opens the site: he's told (and the leaderboard shows the prizes) */
  const pa=await openPage(b,'bob');await sleep(2000);
  const t=(await pa.evaluate(()=>window.__toasts)).join(' | ');ok(/placed #2 on the Winterfest leaderboard: \+17,000 Orbs and a badge/.test(t),'bob is told: '+t);
  ok(pa.__errs.length===0,'no page errors on bob’s page '+pa.__errs.join(' | '));
  ok(/^lb:e:2:17000:/.test(orbs(102).last||''),'the end-of-event notice is the last word ('+orbs(102).last+')');
  const n101=orbs(101).n;await ps.evaluate(()=>ICH.XmasFB._prizes.finalize());await sleep(400);ok(orbs(101).n===n101,'the end is never paid twice');
  ok(denials.length===0,'the rules refused nothing: '+denials.slice(0,3).join(' || '));
  ok(ps.__errs.length===0,'no page errors on 3000’s page '+ps.__errs.join(' | '));
  await b.close();console.log(pass+' passed, '+fail+' failed');if(fail)console.log(fails.join('\n'));process.exit(fail?1:0)})().catch(e=>{console.error(e);process.exit(1)});

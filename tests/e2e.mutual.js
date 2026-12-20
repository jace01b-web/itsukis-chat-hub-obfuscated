/* tests/e2e.mutual.js - v1.21.6 mutual friends (read through the new friends/<a>/<b> rule), the DM profile card and the full
 * profile without Activity. Harness from tests/e2e.profile20.js:
 * tests/e2e.profile20.js - v1.20 profile: recent avatars, Select an Image, time zone, Contributor badge, notification toggles (harness from e2e.buylevel.js)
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
  s.friends={101:{102:true,103:true,104:true},102:{101:true,103:true,105:true},103:{101:true,102:true},104:{101:true},105:{102:true}};for(let i=0;i<25;i++){const id=String(300+i);s.friends[101][id]=true;s.friends[102][id]=true;s.friends[id]={101:true,102:true};if(s.users&&!s.users[id])s.users[id]={username:'pal'+i,createdAt:T0-90*DAY};s.idToUid[id]='u'+id;s.uidToId['u'+id]=Number(id);s.usernames['pal'+i]=Number(id)}s.dmMembers=Object.assign(s.dmMembers||{},{});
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
(async()=>{const b=await chromium.launch();console.log('Mutual friends / DM profile v1.21.6 e2e');
  /* the rule itself */
  const rd=(uid,p)=>{try{return sim.read?sim.read(p,uid):null}catch(e){return 'ERR'}};
  const p=await open(b,'alice',101);watchToasts(p);
  const dm=await p.evaluate(()=>{const r=ICH.Store.openDm('102');return r.ok?r.dm.id:null});ok(!!dm,'alice opens a DM with bob');
  await go(p,'#/dm/'+dm);await sleep(3500);
  ok(await p.evaluate(()=>!!document.querySelector('.dmside .dmside-card .pcard.pc-side')),'the DM panel is one card');
  ok(await p.evaluate(()=>!!document.querySelector('.dmside-card .dmside-foot [data-act="viewFull"]')),'View Full Profile is inside the card');
  ok(await p.evaluate(()=>!document.querySelector('.dmside .pc-act')),'no activity in the DM panel');
  const mf=await p.evaluate(()=>ICH.Store.mutualFriends(ICH.Store.meId(),'102').map(String));
  ok(mf.length===26&&mf.includes('103'),'alice and bob share carol and 25 more ('+mf.length+')');
  ok(await p.evaluate(()=>/Mutual Friends — 26/.test((document.querySelector('.dmside .pc-rows')||{}).textContent||'')),'the DM panel shows Mutual Friends — 26');
  ok(!(await p.evaluate(()=>ICH.Store.mutualFriends(ICH.Store.meId(),'102').map(String))).includes('105'),'erin (bob’s friend, not alice’s) isn’t shown');
  await p.screenshot({path:path.join(OUT,'mutual-dmside.png')});
  await p.evaluate(()=>ICH.Profile.openFull('102'));await sleep(1500);
  const tabs=await p.evaluate(()=>[...document.querySelectorAll('.fp-tabs .tab')].map(t=>t.textContent));
  ok(!tabs.some(t=>/Activity/.test(t)),'no Activity tab ('+tabs.join(' | ')+')');
  ok(tabs[0]==='26 Mutual Friends','first tab: 26 Mutual Friends');
  const hs=await p.evaluate(()=>[...document.querySelectorAll('#fpBody .fp-mrow')].map(r=>r.getBoundingClientRect().height));ok(hs.length===26&&Math.min(...hs)>=56,'every row keeps its height (min '+Math.round(Math.min(...hs))+'px)');
  ok(await p.evaluate(()=>{const b=document.getElementById('fpBody');return b.scrollHeight>b.clientHeight}),'the long list scrolls');
  ok(await p.evaluate(()=>[...document.querySelectorAll('#fpBody .fp-mrow')].some(r=>r.dataset.id==='103')),'carol is listed');
  await p.screenshot({path:path.join(OUT,'mutual-full.png')});
  await p.click('.fp-tabs .tab[data-t="servers"]');await sleep(400);
  await p.screenshot({path:path.join(OUT,'mutual-full-servers.png')});
  await p.keyboard.press('Escape');await sleep(400);
  /* someone with no friends in common */
  await p.evaluate(()=>ICH.Profile.openFull('104','friends'));await sleep(1500);
  ok(await p.evaluate(()=>!!document.querySelector('#fpBody .fp-empty')),'no mutual friends: a friendly empty state');
  await p.keyboard.press('Escape');await sleep(300);
  /* own profile: just the card */
  await p.evaluate(()=>ICH.Profile.openFull(ICH.Store.meId()));await sleep(1000);
  ok(await p.evaluate(()=>!!document.querySelector('.fullprofile.fp-solo')&&!document.querySelector('.fp-tabs')),'your own full profile is just the card');
  await p.keyboard.press('Escape');
  ok(denials.filter(d=>/friends\/102\/103/.test(JSON.stringify(d))).length===0,'reading friends/102/103 is allowed for alice');
  /* a themed profile with a frame, an effect and a long bio (screenshot only) */
  await p.evaluate(()=>{const X=ICH.XMAS||{};const th=(X.ITEMS&&X.ITEMS.th_wfruby&&X.ITEMS.th_wfruby.grad)||['#5a0f2e','#b8324f'];Object.assign(ICH.Store.user('102'),{themeColors:th.slice(0,2),frame:'wfstar',effect:'wfsnowglobe',customStatus:'building snowmen all day',bio:'The best friend\nlikes hot cocoa\nand long walks\nline 4\nline 5\nline 6\nline 7 is long enough to be clamped by the panel'});ICH.render()});
  await go(p,'#/dm/'+dm);await sleep(1500);await p.screenshot({path:path.join(OUT,'mutual-dmside-themed.png')});
  await p.evaluate(()=>ICH.Profile.openFull('102'));await sleep(1500);await p.screenshot({path:path.join(OUT,'mutual-full-themed.png')});await p.keyboard.press('Escape');
  ok(p.__errs.length===0,'no page errors '+p.__errs.join(' | '));
  console.log(pass+' passed, '+fail+' failed');await b.close();process.exit(fail?1:0)})().catch(e=>{console.error(e);process.exit(1)});

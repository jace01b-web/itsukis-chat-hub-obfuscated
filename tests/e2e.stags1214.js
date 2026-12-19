/* tests/e2e.stags1214.js - v1.21.4 server tags: one server per tag (the existing duplicates keep theirs), and deleting a
 *   server gives its boosters their boosts back and takes its tag off everyone. Fake Firebase + the real rules.
 *   python3 -m http.server 8123   then   NODE_PATH=$(npm root -g) node tests/e2e.stags1214.js */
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
/* s1 (bob's, tag GOAT) and s2 (dan's, also GOAT: an old duplicate); alice boosts s1 with both her boosts and wears [GOAT] */
const S0=seed();Object.assign(S0,{mvp:Object.assign({},S0.mvp,{101:true,102:true})});
S0.servers={s1:{name:'Goat House',ownerId:102,createdAt:T0-9*DAY,tag:'GOAT',tagE:'🐐',tagC:'#f0b232'},s2:{name:'Goat Too',ownerId:104,createdAt:T0-5*DAY,tag:'goat'}};
S0.serverMembers={s1:{101:{at:T0-DAY,roles:{}},102:{at:T0-9*DAY,roles:{}}},s2:{104:{at:T0-5*DAY,roles:{}}}};S0.userServers={101:{s1:true},102:{s1:true},104:{s2:true}};
S0.ich2.boostSlots={101:{0:'s1',1:'s1'},102:{0:'s1'}};S0.ich2.boosts={s1:{'101_0':true,'101_1':true,'102_0':true}};
S0.ich2.users=Object.assign({},S0.ich2.users,{101:{stag:'s1',stagT:'GOAT',stagE:'🐐',stagC:'#f0b232'}});
const sim=makeSim(RULES,S0);const denials=[];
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
(async()=>{const b=await chromium.launch();console.log('server tags v1.21.4 e2e');
  /* 3000 registers the tags servers already had: GOAT -> the older server (s1) */
  const ps=await open(b,'suki',3000);
  await ps.evaluate(()=>ICH.Stags.registerTags());await sleep(800);
  ok(sim.get('stagOwn/GOAT')==='s1','3000’s page registers GOAT for the oldest server that had it');
  ok(sim.get('servers/s2/tag')==='goat','the old duplicate (s2) keeps its GOAT');
  /* dan (s2's owner) can still change s2's colour: his tag doesn't change */
  ok(sim.update('u104',{'servers/s2/tagC':'#57f287','servers/s2/tag':'GOAT'},Date.now()).ok,'the duplicate can still edit its tag’s look');
  /* carol makes a server, boosts it and tries GOAT */
  const pc=await open(b,'carol',103);
  const sid=await pc.evaluate(()=>{const r=ICH.Store.createServer({name:'Copycats'});return r&&r.server&&r.server.id});await sleep(3000);
  sim.tree.ich2.boostSlots[103]={0:sid,1:sid};sim.tree.ich2.boosts[sid]={'103_0':true,'103_1':true};sim.tree.mvp[103]=true;changed(['ich2/boostSlots/103','ich2/boosts/'+sid,'mvp/103']);await sleep(1500);
  await pc.evaluate(s=>location.hash='#/serversettings/'+s+'/tag',sid);await sleep(1500);
  await pc.fill('#stTag','goat');await pc.evaluate(()=>document.querySelector('[data-act="stSave"]').click());await sleep(2500);
  ok(!sim.get('servers/'+sid+'/tag'),'carol can’t take GOAT');
  ok(/already another server’s tag/.test((await pc.evaluate(()=>window.__toasts||[])).join('|')+await pc.evaluate(()=>document.querySelector('#toasts').innerText)),'…and is told it belongs to another server');
  await pc.fill('#stTag','cats');await pc.evaluate(()=>document.querySelector('[data-act="stSave"]').click());await sleep(2500);
  ok(sim.get('servers/'+sid+'/tag')==='CATS'&&sim.get('stagOwn/CATS')===sid,'a free tag (CATS) saves and is claimed');
  await pc.fill('#stTag','meow');await pc.evaluate(()=>document.querySelector('[data-act="stSave"]').click());await sleep(4500);
  ok(sim.get('servers/'+sid+'/tag')==='MEOW'&&sim.get('stagOwn/MEOW')===sid&&!sim.get('stagOwn/CATS'),'changing it frees the old one (CATS) for others');
  /* alice (wearing [GOAT], 2 boosts on s1) and dan (a stranger to s1, sees her tag) */
  const pa=await open(b,'alice',101);const pd=await open(b,'dan',104);
  const tagShown=p=>p.evaluate(()=>ICH.ui.tag(ICH.Store.user('101')).includes('GOAT'));
  await pd.evaluate(()=>ICH.ui.tag(ICH.Store.user('101')));await sleep(800);
  ok(await tagShown(pd),'before: dan sees alice’s [GOAT]');
  /* bob deletes his server */
  const pb=await open(b,'bob',102);
  const del=await pb.evaluate(()=>ICH.Store.deleteServer('s1'));await sleep(2500);
  ok(del&&del.ok!==false&&!sim.get('servers/s1'),'bob deletes Goat House');
  ok(!sim.get('stagOwn/GOAT'),'its tag claim is gone (GOAT is free… except the old duplicate still wears it)');
  ok(!(sim.get('ich2/boostSlots/102')||{})[0],'bob’s own boost came back at once');
  /* alice's page frees her boosts and her tag */
  await pa.evaluate(()=>ICH.Stags.heal());await sleep(2500);
  ok(!sim.get('ich2/boostSlots/101'),'alice’s 2 boosts came back (both slots free)');
  ok(!(sim.get('ich2/boosts/s1')||{})['101_0'],'…and the deleted server no longer lists them');
  ok(!sim.get('ich2/users/101/stag'),'alice no longer wears the deleted server’s tag');
  ok(/boosts are back/.test(await pa.evaluate(()=>(window.__toasts||[]).join('|')+document.querySelector('#toasts').innerText)),'alice is told her boosts are back');
  ok(await pa.evaluate(()=>!ICH.ui.tag(ICH.Store.user('101'))),'her own page shows no tag');
  /* dan's page: even before alice's page clears it, a deleted server's tag isn't shown */
  const pe=await open(b,'erin',105);await pe.evaluate(()=>{const u=ICH.Store.user('101');return ICH.ui.tag(Object.assign({},u,{stag:'s1',stagT:'GOAT'}))});await sleep(1200);
  ok(await pe.evaluate(()=>ICH.ui.tag(Object.assign({},ICH.Store.user('101')||{id:'101'},{stag:'s1',stagT:'GOAT'}))==='' ),'others stop showing a deleted server’s tag');
  /* now GOAT can be registered to the remaining duplicate */
  await ps.evaluate(()=>ICH.Stags.registerTags());await sleep(800);
  ok(sim.get('stagOwn/GOAT')==='s2','3000’s page hands GOAT to the server that still uses it (s2)');
  for(const p of [ps,pa,pb,pc,pd,pe])ok(p.__errs?p.__errs.length===0:true,'no page errors ('+(p.__errs||[]).join(' | ')+')');
  await b.close();console.log(pass+' passed, '+fail+' failed');if(fail)console.log(fails.join('\n'));process.exit(fail?1:0)})().catch(e=>{console.error(e);process.exit(1)});

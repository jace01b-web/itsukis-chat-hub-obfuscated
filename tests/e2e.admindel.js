/* tests/e2e.admindel.js - v1.19.2: an ICH admin gets Delete Message (and the database takes it), within the pecking order.
 *   python3 -m http.server 8123   then   NODE_PATH=$(npm root -g) node tests/e2e.admindel.js */
'use strict';
const {chromium}=require('playwright');const path=require('path'),fs=require('fs');const {makeSim}=require('./rulesim');
const RULES=JSON.parse(fs.readFileSync(process.env.ICH_RULES||path.join(__dirname,'..','firebase','rules.json'),'utf8'));
const URL0=(process.env.ICH_URL||'http://127.0.0.1:8123/')+'index.html';
let pass=0,fail=0;const fails=[];const ok=(c,n)=>{if(c)pass++;else{fail++;fails.push(n);console.log('  ✗ '+n)}};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));const T0=Date.now(),DAY=864e5;
function seed(){const users={3000:'suki',101:'eleven',102:'bob',104:'adam',106:'molly'};
  const s={users:{},idToUid:{},uidToId:{},usernames:{},usernameLogin:{},owners:{},admin:{101:1,104:1},mods:{106:1},sec:{cfg:{}},ich2:{private:{}},messages:{global:{}},counters:{userId:200}};
  for(const [id,n] of Object.entries(users)){s.users[id]={username:n,createdAt:T0-90*DAY};s.idToUid[id]='u'+id;s.uidToId['u'+id]=Number(id);s.usernames[n]=Number(id);s.usernameLogin[n]={alias:n};s.ich2.private[id]={dob:'2008-05-05'}}
  [['mB',102],['mM',106],['mA',104],['mO',3000]].forEach(([k,u],i)=>s.messages.global[k]={senderId:u,at:T0-60e3+i*1000,text:'message '+k});return s}
const sim=makeSim(RULES,seed());
function query(v,cons){if(!v||typeof v!=='object'||!cons||!cons.length)return v;let ord=null,st=null,en=null,eq,first=null,last=null;
  for(const c of cons){if(c.t==='key')ord={k:'key'};else if(c.t==='child')ord={k:'child',c:c.k};else if(c.t==='value')ord={k:'value'};else if(c.t==='start')st=c.v;else if(c.t==='end')en=c.v;else if(c.t==='eq')eq=c.v;else if(c.t==='first')first=c.n;else if(c.t==='last')last=c.n}
  const kv=k=>!ord||ord.k==='key'?k:ord.k==='value'?v[k]:(v[k]&&v[k][ord.c]);
  let keys=Object.keys(v).sort((a,b)=>{const x=kv(a),y=kv(b);if(x===y)return a<b?-1:1;if(x==null)return -1;if(y==null)return 1;return x<y?-1:1});
  if(eq!==undefined)keys=keys.filter(k=>kv(k)===eq);if(st!=null)keys=keys.filter(k=>kv(k)!=null&&kv(k)>=st);if(en!=null)keys=keys.filter(k=>kv(k)!=null&&kv(k)<=en);
  if(first!=null)keys=keys.slice(0,first);if(last!=null)keys=keys.slice(-last);const o={};keys.forEach(k=>o[k]=v[k]);return Object.keys(o).length?o:null}
const pages=new Set();let pending=new Set(),nT=0;
function changed(paths){paths.forEach(p=>pending.add(p));if(!nT)nT=setTimeout(async()=>{nT=0;const ps=[...pending];pending.clear();for(const pg of pages)await pg.evaluate(x=>window.__fbNotify&&window.__fbNotify(x),ps).catch(()=>{})},25)}
(async()=>{const b=await chromium.launch();console.log('Admin delete e2e');
  const ctx=await b.newContext({viewport:{width:1366,height:768}});const p=await ctx.newPage();const errs=[],denied=[];p.on('pageerror',e=>errs.push(e.message));
  await p.exposeFunction('__fbGet',async(pth,cons,uid)=>{if(pth==='.info/serverTimeOffset')return 0;if(pth==='.info/connected')return true;if(!sim.read(uid,pth,Date.now()))return {__denied:true};return query(sim.get(pth),cons)});
  await p.exposeFunction('__fbWrite',async(up,uid)=>{const r=sim.update(uid,up,Date.now());if(!r.ok){denied.push(Object.keys(up).join(','));return {denied:true,why:r.why}}changed(Object.keys(up));return true});
  await p.addInitScript({content:'window.__FAKE_USERS='+JSON.stringify({'eleven@itsuki.local':{uid:'u101',pw:'pw123456'}})+';'});
  await p.addInitScript({path:path.join(__dirname,'fakefb.browser.js')});await p.route(/\/api\/z/,r=>r.abort());await p.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.abort());
  pages.add(p);await p.goto(URL0);await p.waitForSelector('#auUser',{timeout:20000});await p.fill('#auUser','eleven');await p.fill('#auPass','pw123456');await p.click('button[type=submit]');
  await p.waitForFunction(()=>window.ICH&&ICH.ready&&ICH.Store.meId(),null,{timeout:25000});await sleep(1500);
  await p.evaluate(()=>location.hash='#/server/ich/global');await sleep(3000);
  const can=await p.evaluate(()=>Object.fromEntries(['mB','mM','mA','mO'].map(k=>[k,ICH.Store.canDeleteMsg(ICH.IDB.get('messages',k))])));
  ok(can.mB&&can.mM,'admin is offered Delete on a member’s and a mod’s message');
  ok(!can.mA&&!can.mO,'…not on another admin’s or the owner’s');
  /* the menu itself */
  await p.click('.msg[data-mid="mB"]',{button:'right'});await sleep(500);
  ok(await p.evaluate(()=>[...document.querySelectorAll('.ctx, .menu, [role=menu]')].some(e=>/Delete Message/.test(e.innerText))),'“Delete Message” is in the right-click menu');
  await p.keyboard.press('Escape');
  const r=await p.evaluate(()=>ICH.Store.deleteMessage('mB'));await sleep(1500);
  ok(r&&r.ok!==false&&!sim.get('messages/global/mB'),'deleting it works (gone from the database)');
  ok(!denied.length,'the database refused nothing ('+denied.join(' ; ')+')');
  ok(!errs.length,'no page errors ('+errs.slice(0,3).join(' | ')+')');
  await b.close();console.log('\n'+pass+' passed, '+fail+' failed');if(fail){console.log(fails.join('\n'));process.exit(1)}process.exit(0)})().catch(e=>{console.error(e);process.exit(1)});

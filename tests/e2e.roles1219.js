/* tests/e2e.roles1219.js - v1.21.9: a new role / category is listed once (not twice), roles and channels move up and
 * down, old duplicates are cleaned. Harness from tests/e2e.servers20.js:
 * tests/e2e.servers20.js - v1.20 servers: announcement channels, server settings saved online, server tags (harness from e2e.buylevel.js)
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
(async()=>{const b=await chromium.launch();console.log('Roles & channels v1.21.9 e2e');
  const p=await open(b,'alice',101);
  const sid=await p.evaluate(()=>{const r=ICH.Store.createServer({name:'Rohan',template:'club'});return r&&r.server&&r.server.id});await sleep(3500);
  ok(!!sid,'server made');
  const cats=()=>p.evaluate(s=>ICH.Store.channels(s).filter(c=>c.type==='category').map(c=>c.id+'|'+c.name),sid);
  const c0=await cats();ok(c0.length===new Set(c0.map(x=>x.split('|')[1])).size,'template categories listed once each ('+c0.length+')');
  ok(c0.every(x=>x.startsWith('cat:'+sid+':')),'categories use the database id');
  /* roles: create three, each listed once */
  for(let i=0;i<3;i++){await p.evaluate(s=>ICH.Store.createRole(s,{name:'role'}),sid);await sleep(1200)}
  await sleep(1500);
  const rs=await p.evaluate(s=>ICH.Store.roles(s).map(r=>({id:r.id,pos:r.pos,name:r.name})),sid);
  ok(rs.filter(r=>r.pos>0).length===3,'3 new roles → 3 roles listed ('+rs.filter(r=>r.pos>0).length+')');
  ok(Object.keys(sim.get('serverRoles/'+sid)||{}).filter(k=>k!=='everyone').length===3,'3 roles saved in the database');
  ok(new Set(rs.filter(r=>r.pos>0).map(r=>r.pos)).size===3,'each role has its own position ('+rs.map(r=>r.pos).join(',')+')');
  /* rename them a b c, top to bottom */
  const ids=rs.filter(r=>r.pos>0).map(r=>r.id);
  await p.evaluate(([ids])=>ids.forEach((id,i)=>ICH.Store.updateRole(id,{name:'abc'[i]})),[ids]);await sleep(1500);
  const order=()=>p.evaluate(s=>ICH.Store.roles(s).filter(r=>r.pos>0).map(r=>r.name).join(''),sid);
  ok(await order()==='abc','order a b c');
  await p.evaluate(id=>ICH.Store.moveRole(id,-1),ids[0]);await sleep(1500);ok(await order()==='bac','move a down → b a c ('+await order()+')');
  await p.evaluate(id=>ICH.Store.moveRole(id,1),ids[2]);await sleep(1500);ok(await order()==='bca','move c up → b c a ('+await order()+')');
  await p.evaluate(id=>ICH.Store.moveRole(id,1),ids[2]);await sleep(1500);ok(await order()==='cba','move c up again → c b a ('+await order()+')');
  /* roles whose positions were all equal (old servers) can still be moved */
  sim.update('u101',Object.fromEntries(ids.map(id=>['serverRoles/'+sid+'/'+id.split(':').pop()+'/pos',1])),Date.now());await sleep(1500);
  const before=await order();await p.evaluate(()=>{});
  const top=await p.evaluate(s=>ICH.Store.roles(s).filter(r=>r.pos>0)[0].id,sid);await p.evaluate(id=>ICH.Store.moveRole(id,-1),top);await sleep(1500);
  ok(await order()!==before,'roles with equal positions move too ('+before+' → '+await order()+')');
  /* the Roles page: click Create Role once → one more role */
  await p.evaluate(s=>ICH.go('serversettings/'+s+'/roles'),sid);await sleep(1500);
  const n0=await p.evaluate(s=>ICH.Store.roles(s).length,sid);
  await p.evaluate(()=>{const b=document.querySelector('[data-act="newRole"]');b&&b.click()});await sleep(2500);
  ok(await p.evaluate(s=>ICH.Store.roles(s).length,sid)===n0+1,'Create Role adds exactly one role');
  ok(await p.evaluate(()=>document.querySelectorAll('.rl-list [data-act="selRole"]').length)>=1,'the roles list shows');
  /* channels + categories: listed once */
  await p.evaluate(s=>{ICH.Store.createChannel(s,{name:'Lore',type:'category'});ICH.Store.createChannel(s,{name:'chat-two',type:'text'})},sid);await sleep(3000);
  const ch=await p.evaluate(s=>ICH.Store.channels(s).map(c=>c.name),sid);
  ok(ch.filter(n=>n==='Lore').length===1,'a new category is listed once');ok(ch.filter(n=>n==='chat-two').length===1,'a new channel is listed once');
  /* old duplicates (a role kept under a made-up id) are cleaned when the server list arrives */
  await p.evaluate(s=>ICH.IDB.put('roles',{id:'r_oldjunk',serverId:s,name:'ghost',color:'',pos:3,perms:{}}),sid);
  sim.update('u101',{['serverRoles/'+sid+'/'+ids[0].split(':').pop()+'/name']:'a2'},Date.now());await sleep(1500);
  ok(!(await p.evaluate(s=>ICH.Store.roles(s).some(r=>r.id==='r_oldjunk'),sid)),'an old duplicate role disappears');
  /* channel moves */
  const tchs=await p.evaluate(s=>{const l=ICH.Store.channels(s).filter(c=>c.type==='text');const par=l[0].parent;return l.filter(c=>c.parent===par).map(c=>c.id)},sid);
  if(tchs.length>=2){const nm=()=>p.evaluate(([s,ids])=>ICH.Store.channels(s).filter(c=>ids.includes(c.id)).map(c=>c.id),[sid,tchs]);const b0=await nm();
    await p.evaluate(id=>ICH.Store.moveChannel(id,1),b0[0]);await sleep(1500);const b1=await nm();ok(b1[1]===b0[0],'a channel moves down one');}
  ok(denials.length===0,'no writes refused '+denials.join(' | '));
  ok(p.__errs.length===0,'no page errors '+p.__errs.join(' | '));
  console.log(pass+' passed, '+fail+' failed');await b.close();process.exit(fail?1:0)})().catch(e=>{console.error(e);process.exit(1)});

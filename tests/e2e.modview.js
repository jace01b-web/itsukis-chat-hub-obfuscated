/* tests/e2e.modview.js - v1.21.9 Report Console: 3000 sees reported messages with the chat around them, watches a server
 * without joining it, reads a reported DM only while the report is open, opens profiles, deletes and dismisses.
 * Harness from tests/e2e.reports.js:
 * tests/e2e.reports.js - v1.20.6: anyone reports a message / server / person with a reason; they reach 3000 in Owner Tools >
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
  /* bob's server "Bad Place" with #general, carol is a member; 3000 is not */
  s.servers={srvbad:{name:'Bad Place',ownerId:102,createdAt:T0-DAY}};s.serverChannels={srvbad:{c1:{name:'general',key:'c_bad1',type:'text',pos:0},c2:{name:'memes',key:'c_bad2',type:'text',pos:1}}};
  s.channelServer={c_bad1:'srvbad',c_bad2:'srvbad'};s.serverMembers={srvbad:{102:{at:T0-DAY,roles:{}},103:{at:T0-DAY,roles:{}}}};s.roomMembers={c_bad1:{102:true,103:true},c_bad2:{102:true,103:true}};
  s.messages.c_bad1={'-B1':{senderId:102,at:T0-9e3,text:'welcome to the bad place'},'-B2':{senderId:103,at:T0-8e3,text:'hi bob'},'-B3':{senderId:102,at:T0-7e3,text:'buy my scam coins 💸 now',images:['/tests/fixtures/pic.png']},'-B4':{senderId:103,at:T0-6e3,text:'no thanks'},'-B5':{senderId:102,at:T0-5e3,text:'ok fine'}};
  s.messages.c_bad2={'-M1':{senderId:103,at:T0-4e3,text:'meme time'}};
  /* a DM between alice and bob */
  s.dmMembers={dm_101_102:{101:true,102:true}};s.messages.dm_101_102={'-D1':{senderId:101,at:T0-3e3,text:'hey bob'},'-D2':{senderId:102,at:T0-2e3,text:'send me your password or else'},'-D3':{senderId:101,at:T0-1e3,text:'no??'}};
  /* reports already filed (3 people on the scam message, one on the server, one on a person) */
  const RP=(by,k,t,o)=>Object.assign({k,by,at:T0-60e3,r:'Spam or scam: test',t},o||{});
  s.reports={'103_m_-B3':RP(103,'m','-B3',{c:'c_bad1',g:'srvbad',a:'102',x:'buy my scam coins 💸 now'}),'104_m_-B3':RP(104,'m','-B3',{c:'c_bad1',g:'srvbad',a:'102',x:'buy my scam coins 💸 now'}),'105_m_-B3':RP(105,'m','-B3',{c:'c_bad1',g:'srvbad',a:'102',x:'buy my scam coins 💸 now'}),
    '103_s_srvbad':RP(103,'s','srvbad',{a:'102',x:'Bad Place',r:'Something else: scams'}),'106_u_102':RP(106,'u','102',{a:'102',x:'@bob',r:'Harassment or bullying: rude'})};
  s.ich2.orbs=Object.assign(s.ich2.orbs||{},{101:{n:1000}});
  return s}
const sim=makeSim(RULES,seed());
async function shot(p,n){try{await p.screenshot({path:path.join(__dirname,'screenshots',n+'.png')})}catch(_){}}const denials=[];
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
(async()=>{const b=await chromium.launch();console.log('Report Console e2e (v1.21.9)');
  /* (the owner could already read any chat; the console adds no new access) */
  const a=await open(b,'alice',101);await go(a,'#/dm/dm_101_102');await sleep(2500);
  await a.evaluate(()=>ICH.Reports.open('m','-D2'));await sleep(600);
  await a.evaluate(()=>{const r=document.querySelector('input[name="repR"][value="harass"]');r&&r.click();const d=document.querySelector('#repD');if(d)d.value='threatening me';const k=document.querySelector('.rep-modal [data-ok],[data-ok]');k&&k.click()});await sleep(1500);
  ok(!!sim.get('reports/101_m_-D2'),'alice reports bob’s DM message');
  /* 3000 opens the console */
  const s=await open(b,'suki',3000);await sleep(2500);
  ok(await s.evaluate(()=>!!document.querySelector('.navrow [data-to="modview"],button.navrow[data-to="modview"]')||[...document.querySelectorAll('.navrow')].some(n=>/Reports/.test(n.textContent))),'the sidebar has Reports for the owner');
  await go(s,'#/modview');await sleep(2500);
  const rows=await s.evaluate(()=>[...document.querySelectorAll('.mv-row')].map(r=>({id:r.dataset.id,n:(r.querySelector('.mv-n')||{}).textContent||'1'})));
  ok(rows.length===4,'4 things reported (3 reports on one message are one row) ('+rows.length+')');
  ok(rows.some(r=>r.id==='m:-B3'&&r.n==='3'),'the message reported by 3 people shows 3');
  await s.evaluate(()=>{const r=document.querySelector('.mv-row[data-id="m:-B3"]');r&&r.click()});await sleep(2500);
  const d=await s.evaluate(()=>({msgs:[...document.querySelectorAll('.mv-chat .mv-msg')].map(m=>m.dataset.mid),hl:(document.querySelector('.mv-chat .mv-msg.hl')||{}).dataset?.mid,img:!!document.querySelector('.mv-chat .mv-msg.hl img'),where:(document.querySelector('.mv-where')||{}).textContent||'',reps:document.querySelectorAll('.mv-rep').length}));
  ok(d.msgs.length>=4&&d.hl==='-B3','the reported message shows highlighted with the messages around it ('+d.msgs.join(',')+')');
  ok(d.img,'its picture shows');ok(/general/.test(d.where)&&/Bad Place/.test(d.where),'where it was: #general in Bad Place ('+d.where.trim()+')');ok(d.reps===3,'all 3 reporters listed');
  await shot(s,'modview-message');
  /* watch the channel without joining */
  await s.evaluate(()=>{const b=document.querySelector('[data-act="mvOpen"]');b&&b.click()});await sleep(3000);
  const w=await s.evaluate(()=>({route:location.hash,msgs:[...document.querySelectorAll('.mv-mlist .mv-msg')].map(m=>m.dataset.mid),chans:[...document.querySelectorAll('.mv-mch')].map(c=>c.textContent.trim()),mem:document.querySelectorAll('.mv-mmem .mv-person').length}));
  ok(/modview\/srv\/srvbad/.test(w.route),'Watch channel opens the server read-only');ok(w.msgs.length===5,'the channel’s messages show ('+w.msgs.length+')');
  ok(w.chans.includes('general')&&w.chans.includes('memes'),'its channels are listed');ok(w.mem===2,'its members are listed');
  ok(!sim.get('serverMembers/srvbad/3000')&&!sim.get('roomMembers/c_bad1/3000'),'3000 never joined');
  await shot(s,'modview-watch');
  await s.evaluate(()=>{const b=[...document.querySelectorAll('.mv-mch')].find(c=>/memes/.test(c.textContent));b&&b.click()});await sleep(2000);
  ok(await s.evaluate(()=>[...document.querySelectorAll('.mv-mlist .mv-msg')].map(m=>m.dataset.mid).join())==='-M1','switching channel shows that channel');
  /* live: a new message appears */
  sim.update('u102',{'messages/c_bad2/-M2':{senderId:102,at:Date.now(),text:'live one'}},Date.now());changed(['messages/c_bad2']);await sleep(1500);
  ok(await s.evaluate(()=>document.querySelectorAll('.mv-mlist .mv-msg').length)===2,'new messages appear live');
  /* the DM report */
  await go(s,'#/modview');await sleep(1500);await s.evaluate(()=>{const r=document.querySelector('.mv-row[data-id="m:-D2"]');r&&r.click()});await sleep(2500);
  const dm=await s.evaluate(()=>({msgs:[...document.querySelectorAll('.mv-chat .mv-msg')].map(m=>m.dataset.mid),where:(document.querySelector('.mv-where')||{}).textContent||''}));
  ok(dm.msgs.join()==='-D1,-D2,-D3','the reported DM shows with the messages around it ('+dm.msgs.join()+')');ok(/DM between/.test(dm.where),'it says it’s a DM between alice and bob');
  /* profile from the console */
  await s.evaluate(()=>{const b=document.querySelector('[data-act="mvProfileT"]');b&&b.click()});await sleep(1500);
  ok(await s.evaluate(()=>!!document.querySelector('.fullprofile')),'Author’s profile opens their full profile');await s.keyboard.press('Escape');await sleep(400);
  /* dismiss the DM report: 3000 can't read that DM any more */
  await s.evaluate(()=>{const b=document.querySelector('[data-act="mvDismiss"]');b&&b.click()});await sleep(1500);
  ok(!sim.get('reports/101_m_-D2'),'Dismiss removes the report');
  /* delete the scam message (3 reports go at once) */
  await s.evaluate(()=>{const r=document.querySelector('.mv-row[data-id="m:-B3"]');r&&r.click()});await sleep(1500);
  s.once('dialog',dl=>dl.accept());await s.evaluate(()=>{const b=document.querySelector('[data-act="mvDelMsg"]');b&&b.click()});await sleep(600);
  await s.evaluate(()=>{const k=document.querySelector('.modal [data-ok]');k&&k.click()});await sleep(1500);
  ok(!sim.get('messages/c_bad1/-B3'),'Delete message deletes it');ok(!['103_m_-B3','104_m_-B3','105_m_-B3'].some(k=>sim.get('reports/'+k)),'and its 3 reports are dismissed');
  /* server report: details + watch */
  await s.evaluate(()=>{const r=document.querySelector('.mv-row[data-id="s:srvbad"]');r&&r.click()});await sleep(2500);
  ok(await s.evaluate(()=>/2 members/.test((document.querySelector('.mv-stats')||{}).textContent||'')),'a reported server shows its members count');
  await shot(s,'modview-server');
  /* person report: profile card */
  await s.evaluate(()=>{const r=document.querySelector('.mv-row[data-id="u:102"]');r&&r.click()});await sleep(1500);
  ok(await s.evaluate(()=>!!document.querySelector('.mv-pcard .pcard')),'a reported person shows their profile card');
  /* not for anyone else */
  await go(a,'#/modview');await sleep(1500);ok(await a.evaluate(()=>!document.querySelector('.mv-row')&&/Owner only/.test(document.body.textContent)),'other people can’t use the console');
  ok(s.__errs.length===0&&a.__errs.length===0,'no page errors '+s.__errs.concat(a.__errs).join(' | '));
  console.log(pass+' passed, '+fail+' failed');await b.close();process.exit(fail?1:0)})().catch(e=>{console.error(e);process.exit(1)});

/* tests/e2e.sidebar206.js - v1.20.6: the sidebar draws with several new friends (it crashed with 2+), the server / favorites
 *   sidebars survive odd data, and a reply whose original is deleted says so (live, your own delete, and an old original)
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
(async()=>{const b=await chromium.launch();console.log('Sidebar + deleted replies e2e (v1.20.6)');
  /* 70 messages in #global so the original at the start isn't loaded (only the newest 50 are) */
  const G=sim.tree.messages.global={},t0=Date.now()-3600e3;
  G['-AAold']={senderId:102,at:t0,text:'the very old original'};
  for(let i=0;i<70;i++)G['-AB'+String(i).padStart(3,'0')]={senderId:i%2?103:104,at:t0+60e3+i*1000,text:'filler '+i};
  G['-ACrecent']={senderId:102,at:t0+200e3,text:'recent original by bob'};
  G['-ACmine']={senderId:101,at:t0+201e3,text:'my own original'};
  G['-ADr1']={senderId:101,at:t0+300e3,text:'reply to the old one',replyTo:{id:'-AAold',senderId:102,preview:'the very old original'}};
  G['-ADr2']={senderId:104,at:t0+301e3,text:'reply to bob recent',replyTo:{id:'-ACrecent',senderId:102,preview:'recent original by bob'}};
  G['-ADr3']={senderId:104,at:t0+302e3,text:'reply to alice',replyTo:{id:'-ACmine',senderId:101,preview:'my own original'}};
  G['-ADr4']={senderId:103,at:t0+303e3,text:'reply to a message that never loaded and still exists',replyTo:{id:'-AB000',senderId:104,preview:'filler 0'}};
  const p=await open(b,'alice',101);
  /* three friends added recently, none messaged yet (this crashed the whole sidebar) */
  await p.evaluate(()=>{const n=Date.now();localStorage.setItem('ich-dmbump:101',JSON.stringify({102:n-3000,103:n-2000,104:n-1000}));});
  await p.evaluate(()=>location.hash='#/friends/online');await sleep(2500);await p.evaluate(()=>ICH.render(true));await sleep(800);
  const rows=()=>p.evaluate(()=>[...document.querySelectorAll('.dm-list .dmrow')].map(r=>r.classList.contains('ai-dm')?'AI':r.classList.contains('new-friend')?'NEW:'+r.dataset.id:'DM:'+r.dataset.id));
  ok(await p.evaluate(()=>!document.querySelector('#sbBody .render-err')),'Friends: the sidebar draws (no “Couldn’t draw the sidebar”) '+await p.evaluate(()=>(document.querySelector('#sbBody .render-err')||{}).innerText||''));
  let r0=await rows();ok(['102','103','104'].every(id=>r0.includes('NEW:'+id)),'all three new friends are in the DM list: '+r0.join(' '));
  ok(r0.filter(x=>x.startsWith('NEW:')).length===3,'each new friend appears once');
  ok(r0.indexOf('NEW:104')<r0.indexOf('NEW:102'),'newest friend first');
  /* a friend who already has a DM isn't doubled */
  await p.evaluate(()=>{const n=Date.now();localStorage.setItem('ich-dmbump:101',JSON.stringify({102:n-3000,103:n-2000,104:n-1000,106:n}));});
  await go(p,'#/favorites');ok(await p.evaluate(()=>!document.querySelector('#sbBody .render-err')),'Favorites sidebar draws');
  await go(p,'#/server/ich/global');await sleep(2500);
  ok(await p.evaluate(()=>!document.querySelector('#sbBody .render-err')&&document.querySelectorAll('#sbBody .chrow').length>0),'server sidebar draws its channels');
  ok(await p.evaluate(()=>!document.querySelector('#rail .render-err')&&document.querySelectorAll('#rail .rail-item.srv').length>0),'server list (rail) draws');
  await go(p,'#/friends/online');ok(await p.evaluate(()=>!document.querySelector('#sbBody .render-err')),'back on Friends: still fine');

  /* ---- replies to deleted messages ---- */
  await go(p,'#/server/ich/global');await sleep(2500);
  const rep=id=>p.evaluate(id=>{const m=document.querySelector('[data-mid="'+id+'"] .reply');return m?m.innerText.replace(/\s+/g,' ').trim():'(no reply line)'},id);
  ok(/recent original by bob/.test(await rep('-ADr2')),'before: reply shows bob’s original: '+await rep('-ADr2'));
  ok(/the very old original/.test(await rep('-ADr1')),'an old (not loaded) original shows its saved preview while it exists: '+await rep('-ADr1'));
  await sleep(2500);ok(/filler 0/.test(await rep('-ADr4')),'an old original that still exists keeps its preview after the check: '+await rep('-ADr4'));
  /* bob's message is deleted by someone else (mod): live update */
  delete sim.tree.messages.global['-ACrecent'];changed(['messages/global/-ACrecent']);await sleep(2500);
  ok(/Original message was deleted/.test(await rep('-ADr2')),'live: bob’s original deleted → the reply says so: '+await rep('-ADr2'));
  /* alice deletes her own message */
  await p.evaluate(()=>ICH.Store.deleteMessage('-ACmine'));await sleep(2500);
  ok(/Original message was deleted/.test(await rep('-ADr3')),'you delete the original → the reply says so: '+await rep('-ADr3'));
  /* the old original (outside the loaded window) is deleted while nobody watched: the page asks the database */
  delete sim.tree.messages.global['-AAold'];
  const p2=await open(b,'alice',101);await go(p2,'#/server/ich/global');await sleep(4000);
  const rep2=id=>p2.evaluate(id=>{const m=document.querySelector('[data-mid="'+id+'"] .reply');return m?m.innerText.replace(/\s+/g,' ').trim():'(no reply line)'},id);
  ok(/Original message was deleted/.test(await rep2('-ADr1')),'fresh load: an old original that was deleted shows as deleted: '+await rep2('-ADr1'));
  ok(/filler 0/.test(await rep2('-ADr4')),'fresh load: an old original that still exists keeps its preview: '+await rep2('-ADr4'));
  await watchToasts(p2);await p2.click('[data-mid="-ADr1"] .reply');await sleep(1200);
  ok(/Original message was deleted/.test(await toasts(p2)),'clicking it says “Original message was deleted” right away: '+await toasts(p2));
  ok(!p.__errs.length&&!p2.__errs.length,'no page errors '+p.__errs.concat(p2.__errs).slice(0,3).join(' | '));
  await b.close();console.log('\n'+pass+' passed, '+fail+' failed');if(fail){console.log(fails.join('\n'));process.exit(1)}process.exit(0)})().catch(e=>{console.error(e);process.exit(1)});

/* tests/e2e.vus.js - v1.20.6: VUS (VUS Unblocked Hub) is blocked: the rules refuse it, the page won't send / edit it, old ones
 *   and links whose embed says VUS are hidden and deleted, replies show them as deleted; the copyright line and notice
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
(async()=>{const b=await chromium.launch();console.log('VUS block + copyright e2e (v1.20.6)');
  const G=sim.tree.messages.global={},t0=Date.now()-600e3;
  G['-V1ok']={senderId:102,at:t0,text:'hello everyone'};
  G['-V2old']={senderId:102,at:t0+1000,text:'go play on vus hub its the best'};
  G['-V3rep']={senderId:104,at:t0+2000,text:'replying to that',replyTo:{id:'-V2old',senderId:102,preview:'go play on vus hub its the best'}};
  G['-V4ok']={senderId:104,at:t0+3000,text:'I was nervous, obviously. The virus is gone.'};
  /* ---- alice's page ---- */
  const a=await open(b,'alice',101);await watchToasts(a);
  ok(await a.evaluate(()=>ICH.Filter.isVus('VUS')&&ICH.Filter.isVus('www.vus.lol')&&!ICH.Filter.isVus('nervous obvious virus')),'page filter matches the rules');
  ok(await a.evaluate(()=>!!ICH.Auth&&!!ICH.Auth.validateUsername&&typeof ICH.Auth.validateUsername('vushub')==='string'&&ICH.Auth.validateUsername('vushub')!==''),'a username with VUS is refused: '+await a.evaluate(()=>ICH.Auth&&ICH.Auth.validateUsername?ICH.Auth.validateUsername('vushub'):'?'));
  await go(a,'#/server/ich/global');await sleep(2500);
  const shown=(p,id)=>p.evaluate(id=>!!document.querySelector('[data-mid="'+id+'"]'),id);
  ok(await shown(a,'-V1ok')&&await shown(a,'-V4ok'),'normal messages show');
  ok(!(await shown(a,'-V2old')),'an old VUS message is hidden');
  ok(await a.evaluate(()=>{const m=document.querySelector('[data-mid="-V3rep"] .reply');return !!m&&/Original message was deleted/.test(m.innerText)}),'a reply to it shows the original as deleted');
  ok(!!sim.tree.messages.global['-V2old'],'alice (not staff, not the author) can’t delete it, so it stays in the database for now');
  /* sending */
  await a.click('#composer');await a.keyboard.type('yo check out VUS unblocked');await a.keyboard.press('Enter');await sleep(2000);
  ok(!Object.values(sim.tree.messages.global).some(x=>/VUS unblocked/i.test(x.text||'')),'the page doesn’t send it');
  ok(/aren’t allowed/.test(await toasts(a)),'and says why: '+await toasts(a));
  await a.evaluate(()=>{const c=document.getElementById('composer');c.value=''});

  /* ---- bob's page: his old VUS message is deleted by his own page; a link whose embed says VUS too ---- */
  const bp=await open(b,'bob',102);await go(bp,'#/server/ich/global');await sleep(4500);
  ok(!sim.tree.messages.global['-V2old'],'the author’s page deletes his old VUS message');
  await bp.click('#composer');await bp.keyboard.type('fun games here https://totally-normal-games.example/play');await bp.keyboard.press('Enter');await sleep(2500);
  const lid=Object.keys(sim.tree.messages.global).find(k=>/totally-normal-games/.test(sim.tree.messages.global[k].text||''));
  ok(!!lid,'a link that doesn’t say VUS is sent');
  ok(await shown(a,lid),'alice sees it (its embed hasn’t loaded yet)');
  /* the link's embed turns out to be VUS Unblocked Hub */
  for(const p of [a,bp])await p.evaluate(()=>{const c=ICH.Embeds._cache();c['https://totally-normal-games.example/play']=[Date.now(),{site:'VUS Unblocked Hub',title:'VUS - Unblocked Games',url:'https://totally-normal-games.example/play'}];ICH.refresh(['messages'])});
  await sleep(1200);ok(!(await shown(a,lid)),'once the embed says VUS, it’s hidden');
  await sleep(4000);ok(!sim.tree.messages.global[lid],'and the author’s page deletes it');

  /* ---- copyright ---- */
  await go(a,'#/settings/account');await sleep(1200);
  ok(await a.evaluate(()=>{const e=document.querySelector('.snav-foot .legal-small');return !!e&&/© 20\d\d.*Itsuki.*All rights reserved/.test(e.textContent)}),'Settings shows the © line');
  await a.click('.snav-foot .legal-small');await sleep(600);
  ok(await a.evaluate(()=>{const m=document.querySelector('.legal-modal');return !!m&&/DMCA/.test(m.innerText)&&/fork/i.test(m.innerText)&&/rip/i.test(m.innerText)}),'clicking it opens the full notice (DMCA, forking, ripping assets)');
  await a.screenshot({path:path.join(OUT,'legal-modal.png')}).catch(()=>{});
  const ctx=await b.newContext({viewport:{width:1280,height:800}});const g=await ctx.newPage();await g.addInitScript({path:path.join(__dirname,'fakefb.browser.js')});await g.route(/\/api\/z/,r=>r.abort());await g.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.abort());
  await g.goto(URL0);await g.waitForSelector('#auUser',{timeout:20000});
  ok(await g.evaluate(()=>{const e=document.querySelector('.auth .legal-small');if(!e)return false;const r=e.getBoundingClientRect();return /All rights reserved/.test(e.textContent)&&r.width>0&&r.bottom<=innerHeight}),'the sign-in page shows the © line');
  await g.screenshot({path:path.join(OUT,'legal-auth.png')}).catch(()=>{});
  ok(!a.__errs.length&&!bp.__errs.length,'no page errors '+a.__errs.concat(bp.__errs).slice(0,3).join(' | '));
  await b.close();console.log('\n'+pass+' passed, '+fail+' failed');if(fail){console.log(fails.join('\n'));process.exit(1)}process.exit(0)})().catch(e=>{console.error(e);process.exit(1)});

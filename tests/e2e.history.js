/* tests/e2e.history.js - v1.20.6 older messages like Discord: scroll up to load (and it actually loads), jump to an old pin /
 *   search result / reply's original (only the messages around it load), scroll down from there, Jump To Present, your place
 *   is kept when you leave and come back, pins are saved and listed however old (harness from e2e.dmlist.js)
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
(async()=>{const b=await chromium.launch();console.log('Message history e2e (v1.20.6)');
  const G=sim.tree.messages.global={},t0=Date.now()-86400e3,N=400,id=i=>'-H'+String(i).padStart(4,'0');
  for(let i=0;i<N;i++)G[id(i)]={senderId:[102,103,104][i%3],at:t0+i*60e3,text:'history message number '+i+(i===30?' with the word pineapple':'')};
  G[id(20)].pin=t0+N*60e3;G[id(350)].pin=t0+N*60e3+1;
  G['-Hreply']={senderId:104,at:t0+N*60e3+5000,text:'replying to an old one',replyTo:{id:id(5),senderId:103,preview:'history message number 5'}};
  sim.tree.mods=Object.assign({},sim.tree.mods,{101:1});
  const p=await open(b,'alice',101);await watchToasts(p);
  await go(p,'#/server/ich/global');await sleep(3000);
  const ids=()=>p.evaluate(()=>[...document.querySelectorAll('#msgs > .msg[data-mid]')].map(e=>e.dataset.mid));
  const has=async x=>(await ids()).includes(x);
  const barShown=()=>p.evaluate(()=>{const b=document.getElementById('jumpPresent');return !!b&&!b.hidden});
  let l=await ids();ok(l.includes('-Hreply')&&!l.includes(id(0))&&l.length<=80,'opens on the newest messages ('+l.length+' drawn)');
  ok(!(await barShown()),'no Jump To Present bar at the bottom');
  /* scroll up: older messages load, gradually */
  const up=async()=>{await p.evaluate(()=>{const m=document.getElementById('msgs');m.dispatchEvent(new WheelEvent('wheel',{deltaY:-500}));m.scrollTop=0});await sleep(1300)};
  const firstNum=async()=>{const l=await ids();const f=l.find(x=>/^-H\d/.test(x));return f?+f.slice(2):1e9};
  const f0=await firstNum();await up();const f1=await firstNum();ok(f1<f0,'scrolling to the top loads older messages ('+f0+' → '+f1+')');
  ok(f0-f1<=60,'a page at a time, not everything at once ('+(f0-f1)+')');
  for(let k=0;k<12&&(await firstNum())>0;k++)await up();
  ok((await firstNum())===0,'keep scrolling: all the way back to the very first message');
  ok(await p.evaluate(()=>!!document.querySelector('#msgs .intro, #msgs [class*="intro"]')),'the channel’s beginning shows at the top');
  l=await ids();ok(l.length<=210,'never too many drawn at once ('+l.length+')');
  ok(await barShown(),'far up: the Jump To Present bar shows');
  ok(!l.includes('-Hreply'),'the newest messages were let go while you’re up here (kept smooth)');
  /* scroll down from the top: newer messages come back */
  const down=async()=>{await p.evaluate(()=>{const m=document.getElementById('msgs');m.dispatchEvent(new WheelEvent('wheel',{deltaY:500}));m.scrollTop=m.scrollHeight});await sleep(1000)};
  const lastNum=async()=>{const l=await ids();const f=[...l].reverse().find(x=>/^-H\d/.test(x));return f?+f.slice(2):-1};
  const L0=await lastNum();await down();ok((await lastNum())>L0,'scrolling down loads newer ones again ('+L0+' → '+await lastNum()+')');
  /* Jump To Present */
  await p.click('#jumpPresent button');await sleep(800);l=await ids();
  ok(l.includes('-Hreply')&&!(await barShown()),'Jump To Present: back at the newest, bar gone');
  ok(await p.evaluate(()=>{const m=document.getElementById('msgs');return m.scrollHeight-m.scrollTop-m.clientHeight<5}),'scrolled to the very bottom');
  /* smooth: drawing 50 more older messages (already loaded) takes a few milliseconds */
  const times=await p.evaluate(()=>{const out=[];for(let k=0;k<4;k++){const t=performance.now();ICH.Chat.loadUp();out.push(Math.round(performance.now()-t))}return out});
  console.log('    redraw times for +50 older messages (ms): '+times.join(', '));ok(Math.max(...times)<250,'each page of older messages draws quickly ('+Math.max(...times)+' ms max)');
  await p.click('#jumpPresent button');await sleep(500);

  /* a fresh page: pins list every pin (even ones far older than what's loaded) and jumping loads around it */
  const q=await open(b,'alice',101);await watchToasts(q);await go(q,'#/server/ich/global');await sleep(2500);
  const qids=()=>q.evaluate(()=>[...document.querySelectorAll('#msgs > .msg[data-mid]')].map(e=>e.dataset.mid));
  ok(!(await qids()).includes(id(20)),'message 20 isn’t loaded yet');
  await q.click('[data-act="showPins"]');await sleep(1800);
  const pins=await q.evaluate(()=>[...document.querySelectorAll('.pinpop .mcard')].map(e=>e.dataset.id));
  ok(pins.includes('-H0020')&&pins.includes('-H0350'),'Pinned Messages lists both pins, the old one too: '+pins.join(','));
  const t1=Date.now();await q.click('.pinpop .mcard[data-id="-H0020"]');await q.waitForSelector('#msgs .msg[data-mid="-H0020"]',{timeout:8000}).catch(()=>{});const dt=Date.now()-t1;
  let ql=await qids();ok(ql.includes(id(20)),'clicking it jumps to message 20 ('+dt+' ms)');
  ok(!ql.includes('-Hreply')&&ql.length<=70,'only the messages around it are loaded and drawn ('+ql.length+')');
  ok(await q.evaluate(()=>{const t=document.querySelector('#msgs .msg[data-mid="-H0020"]'),m=document.getElementById('msgs');const r=t.getBoundingClientRect(),mr=m.getBoundingClientRect();return r.top>=mr.top-2&&r.bottom<=mr.bottom+2}),'and it’s on screen');
  ok(await q.evaluate(()=>{const b=document.getElementById('jumpPresent');return !!b&&!b.hidden}),'Jump To Present shows (newer messages are still being sent)');
  /* someone posts meanwhile: you stay where you are */
  sim.tree.messages.global['-Hlive1']={senderId:102,at:Date.now(),text:'a brand new message'};changed(['messages/global/-Hlive1']);await sleep(1500);
  ok((await qids()).includes(id(20))&&!(await qids()).includes('-Hlive1'),'a new message arriving doesn’t pull you away');
  /* scroll down from the pin: newer messages load in, then up: older */
  const qdown=async()=>{await q.evaluate(()=>{const m=document.getElementById('msgs');m.dispatchEvent(new WheelEvent('wheel',{deltaY:500}));m.scrollTop=m.scrollHeight});await sleep(1300)};
  const qlast=async()=>{const l=await qids();const f=[...l].reverse().find(x=>/^-H\d/.test(x));return f?+f.slice(2):-1};
  const a0=await qlast();await qdown();const a1=await qlast();ok(a1>a0,'scrolling down from there loads newer messages ('+a0+' → '+a1+')');
  /* leave and come back: same place */
  const topMid=await q.evaluate(()=>{const m=document.getElementById('msgs'),t=m.getBoundingClientRect().top;for(const n of m.children){if(!n.dataset.mid)continue;if(n.getBoundingClientRect().bottom>t+1)return n.dataset.mid}});
  await go(q,'#/friends/online');await sleep(600);await go(q,'#/server/ich/global');await sleep(1200);
  const topMid2=await q.evaluate(()=>{const m=document.getElementById('msgs'),t=m.getBoundingClientRect().top;for(const n of m.children){if(!n.dataset.mid)continue;if(n.getBoundingClientRect().bottom>t+1)return n.dataset.mid}});
  ok(topMid&&topMid===topMid2,'leave the channel and come back: still at the same message ('+topMid+' / '+topMid2+')');
  ok(await q.evaluate(()=>{const b=document.getElementById('jumpPresent');return !!b&&!b.hidden}),'…with Jump To Present still offered');
  /* sending from back there takes you to the present */
  await q.click('#composer');await q.keyboard.type('hello from the past');await q.keyboard.press('Enter');await sleep(2500);
  ql=await qids();ok(ql.some(x=>!/^-H/.test(x))&&ql.includes('-Hlive1'),'sending a message takes you to the newest (yours is there)');
  /* a reply's original far back */
  await q.evaluate(()=>{const m=document.getElementById('msgs');m.scrollTop=m.scrollHeight});await sleep(400);
  await q.click('[data-mid="-Hreply"] .reply');await q.waitForSelector('#msgs .msg[data-mid="-H0005"]',{timeout:8000}).catch(()=>{});
  ok((await qids()).includes(id(5)),'clicking a reply jumps to its old original');
  ok(await q.evaluate(()=>!!document.querySelector('#msgs .msg[data-mid="-H0005"].hl')),'…and highlights it');
  /* search finds old messages that aren't loaded */
  await q.click('#jumpPresent button');await sleep(600);
  await q.fill('#chatSearch','pineapple');await q.press('#chatSearch','Enter');await q.waitForSelector('#srchPanel .mcard[data-id="-H0030"]',{timeout:10000}).catch(()=>{});
  ok(await q.evaluate(()=>!!document.querySelector('#srchPanel .mcard[data-id="-H0030"]')),'search finds an old message that wasn’t loaded');
  await q.click('#srchPanel .mcard[data-id="-H0030"]');await q.waitForSelector('#msgs .msg[data-mid="-H0030"]',{timeout:8000}).catch(()=>{});
  ok((await qids()).includes(id(30)),'clicking the result jumps there');
  /* pins are saved: alice (a mod) pins an old message from where she is */
  await q.evaluate(()=>ICH.Store.togglePin('-H0031'));await sleep(1500);
  ok(typeof sim.tree.messages.global['-H0031'].pin==='number','pinning saves it to the database');
  await q.evaluate(()=>ICH.Store.togglePin('-H0031'));await sleep(1500);
  ok(sim.tree.messages.global['-H0031'].pin===undefined,'and unpinning removes it');
  ok(!p.__errs.length&&!q.__errs.length,'no page errors '+p.__errs.concat(q.__errs).slice(0,3).join(' | '));
  await b.close();console.log('\n'+pass+' passed, '+fail+' failed');if(fail){console.log(fails.join('\n'));process.exit(1)}process.exit(0)})().catch(e=>{console.error(e);process.exit(1)});

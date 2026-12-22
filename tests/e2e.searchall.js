/* tests/e2e.searchall.js - v1.23.1: search finds every message of a channel (7,000 here, with deleted leftovers among them), as
 *   you type, and the second time without reading the database again.  LAG = ms per database read.
 *   NODE_PATH=$(npm root -g) ICH_URL=file:///path/to/site/ node tests/e2e.searchall.js */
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
  s.dmMembers={'dm_101_102':{101:true,102:true}};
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
    if(/^messages\//.test(pth)&&cons&&cons.some(c=>c.t==='end')){reads++;if(LAG)await sleep(LAG)}
    if(!sim.read(uid,pth,Date.now()))return {__denied:true};return query(sim.get(pth),cons)});
  await p.exposeFunction('__fbWrite',async(up,uid)=>{Object.entries(up).forEach(([k,x])=>{if(/^vsig\//.test(k)&&x&&x.d)noteMax=Math.max(noteMax,x.d.length)});const r=sim.update(uid,up,Date.now());if(!r.ok){denials.push(user+': '+r.why+' :: '+Object.keys(up).join(','));return {denied:true,why:r.why}}changed(Object.keys(up));return true});
  /* the screen to share: a moving canvas (headless Chrome has no screen picker) */
  await p.addInitScript({content:'navigator.mediaDevices&&(navigator.mediaDevices.getDisplayMedia=async()=>{const c=document.createElement("canvas");c.width=640;c.height=360;const x=c.getContext("2d");let n=0;setInterval(()=>{x.fillStyle="hsl("+(n++*7%360)+",70%,50%)";x.fillRect(0,0,640,360);x.fillStyle="#fff";x.font="40px sans-serif";x.fillText("SCREEN "+n,40,180)},66);return c.captureStream(15)});'});
  await p.addInitScript({content:'window.__FAKE_USERS='+JSON.stringify({[user+'@itsuki.local']:{uid:'u'+id,pw:'pw123456'}})+';'});
  await p.addInitScript({path:path.join(__dirname,'fakefb.browser.js')});
  await p.route(/\/api\/z/,r=>r.abort());await p.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.abort());
  pages.add(p);await p.goto(URL0);await p.waitForSelector('#auUser',{timeout:20000});
  await p.fill('#auUser',user);await p.fill('#auPass','pw123456');await p.click('button[type=submit]');
  await p.waitForFunction(()=>window.ICH&&ICH.ready&&ICH.Store.meId(),null,{timeout:25000});await sleep(1500);return p}
let noteMax=0;
const shot=(p,n)=>p.screenshot({path:path.join(OUT,n+'.png')}).catch(()=>{});
const waitFor=async(p,fn,arg,ms)=>{try{await p.waitForFunction(fn,arg,{timeout:ms||10000});return true}catch(_){return false}};
const panel=p=>p.evaluate(()=>{const e=document.getElementById('srchPanel');return e?e.innerText:''});
async function search(p,q){await p.click('#chatSearch',{clickCount:3});await p.keyboard.press('Control+A');await p.keyboard.type(q);await p.keyboard.press('Enter');await sleep(1500)}

var reads=0,LAG=0;const TOTAL=7000;
(async()=>{const b=await chromium.launch();console.log('Search everything e2e');const T=Date.now();
  const g=sim.tree.messages.global={};for(let i=0;i<TOTAL;i++){const k='-A'+String(i).padStart(6,'0');g[k]=i%97===50?{at:T-(TOTAL-i)*6e4}:{senderId:i%2?102:101,at:T-(TOTAL-i)*6e4,text:i===0?'the very first zebra here':i===3000?'middle zebra':i===TOTAL-5?'newest zebra':'chatter number '+i}}
  let p=await open(b,'alice',101);await p.evaluate(()=>ICH.go('server/ich/general'));await sleep(1500);
  const cnt=()=>p.evaluate(()=>{const e=document.querySelector('#srchPanel .srp-head b');return e?e.textContent:''}),done=()=>waitFor(p,()=>!ICH.MsgSearch._state.busy&&!!document.getElementById('srchPanel'),null,40000);
  LAG=150;let t0=Date.now();await p.click('#chatSearch');await p.keyboard.type('zebra');
  ok(await waitFor(p,()=>/newest/.test((document.querySelector('#srchPanel .srp-list')||{}).innerText||''),null,3000),'results show while typing, without pressing Enter ('+(Date.now()-t0)+' ms)');
  ok(await done(),'the whole channel gets read');console.log('  first time: '+(Date.now()-t0)+' ms, '+reads+' reads');
  ok(await cnt()==='3 Results','all 3 found, also the very first message ('+await cnt()+')');
  ok(await p.evaluate(()=>!document.querySelector('.sdrop')),'the filter menu doesn’t cover the results');
  if(process.env.SHOT)await p.screenshot({path:process.env.SHOT});
  /* another word: nothing is read again */
  await sleep(300);reads=0;t0=Date.now();await p.keyboard.press('Control+A');await p.keyboard.type('number 12');
  ok(await waitFor(p,()=>/\b11\d Results/.test(document.querySelector('#srchPanel .srp-head b').textContent)||/Results/.test(document.querySelector('#srchPanel .srp-head b').textContent)&&!/^3 /.test(document.querySelector('#srchPanel .srp-head b').textContent),null,3000),'another word');
  const n12=Object.values(g).filter(m=>m.text&&m.text.includes('number')&&m.text.includes('12')).length;await done();ok(await cnt()===n12+' Results','every match counted: '+await cnt()+' of '+n12);
  ok(await p.evaluate(()=>document.activeElement.id==='chatSearch'),'you can keep typing');
  const ms=await p.evaluate(async()=>{const i=document.getElementById('chatSearch');i.value='number 4';const t=performance.now();i.oninput();while(!/number 4/.test((document.querySelector('#srchPanel .srp-q')||{}).textContent||''))await new Promise(r=>setTimeout(r,4));return Math.round(performance.now()-t)});ok(ms<400,'searching 7,000 messages takes '+ms+' ms');await done();
  /* after a reload: instant from this device's copy, and only the newest page is read */
  {const n=sim.tree.messages.global;n['-Z1']={senderId:102,at:Date.now(),text:'a brand new zebra'};delete n['-A003000']}await sleep(800);
  await p.reload();if(await waitFor(p,()=>!!document.querySelector('#auUser'),null,6000)){await p.fill('#auUser','alice');await p.fill('#auPass','pw123456');await p.click('button[type=submit]')}await p.waitForFunction(()=>window.ICH&&ICH.ready&&ICH.Store.meId(),null,{timeout:25000});await p.evaluate(()=>ICH.go('server/ich/general'));await sleep(2000);
  LAG=1500;reads=0;t0=Date.now();await p.click('#chatSearch');await p.keyboard.type('very first zebra');
  ok(await waitFor(p,()=>/very first/.test((document.querySelector('#srchPanel .srp-list')||{}).innerText||''),null,1200),'after a reload the oldest message is there straight away, before the database answers ('+(Date.now()-t0)+' ms)');
  LAG=50;await done();ok(await p.evaluate(()=>[...ICH.MsgSearch._ix.values()].find(x=>x.ch==='global').read)<=400,'only new messages are read');
  await p.keyboard.press('Control+A');await p.keyboard.type('zebra');await done();await sleep(1200);const l=await p.evaluate(()=>document.querySelector('#srchPanel .srp-list').innerText);
  if(process.env.DBG)console.log(l,await p.evaluate(()=>{const x=[...ICH.MsgSearch._ix.values()].find(x=>x.ch==='global');return JSON.stringify([x.m.size,x.hi,x.lo,x.done,x.fresh,x.err,x.read,!!x.job,ICH.Store.messages('global').slice(-2).map(m=>m.text)])}));
  ok(/brand new/.test(l)&&!/middle/.test(l)&&await cnt()==='3 Results','the new one is found, and the one deleted meanwhile is gone ('+await cnt()+')');
  /* jump to the very first message */
  await p.evaluate(()=>{ICH.MsgSearch.run('first')});await sleep(500);await p.evaluate(()=>document.querySelector('#srchPanel .mc-jump').click());
  ok(await waitFor(p,()=>/very first zebra/.test((document.querySelector('#msgs .hl')||{}).innerText||''),null,9000),'Jump goes to it');
  await p.evaluate(()=>ICH.MsgSearch.forget());await sleep(500);ok(await p.evaluate(async()=>{const v=await ICH.Remote.KV.get('srch1:101:global');return v==null}),'logging out removes the copy');
  ok(!p.__errs.length,'no page errors '+p.__errs.slice(0,2).join(' | '));
  await b.close();console.log('\n'+pass+' passed, '+fail+' failed');if(fail){console.log(fails.join('\n'));process.exit(1)}process.exit(0)})().catch(e=>{console.error(e);process.exit(1)});
